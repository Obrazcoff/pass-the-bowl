# %% [markdown]
# # Pass the Bowl: who should a shelter write to this week?
#
# A small shelter has a spreadsheet of people who once helped and time for about 200 messages. This notebook builds
# the list that answers "which 200?", tests it on **two real organisations**, and exports the exact weights our web page runs.
#
# **What we found**
#
# | Write to 20% of past donors, chosen by | Organisation 1: share of all money | Organisation 2: share of all money |
# |---|--:|--:|
# | **Our list** | **29.7%** | **61.8%** |
# | Largest past gift first | 28.5% | 62.8% |
# | Most recent donors first | 23.5% | 32.5% |
# | Random people | 20% | 20% |
#
# *61.8% is the score of the version we chose. If the choice itself is repeated without the people being scored, it is 61.6% (section 5).*
#
# 1. The list clearly beats writing to the most recent donors, at both organisations.
# 2. It does **not** beat the best simple rule, "largest past gift first". On average over the two it is a tie. We tell users so on the page.
# 3. Our first model won at home and failed at the second organisation. Section 4 shows why, section 5 how we rebuilt it.
# 4. A sponsor's match raised the share of people who gave, but a model could not pick *who* should be offered it. So the product offers 1:1 to everyone.
#
# Every threshold was written down before the run that tested it. Only the first of our five checks passed in full. All five are in section 9.
#
# Three versions of the model appear below:
#
# | Version | Learned on | Organisation 1 | Organisation 2 | Where |
# |---|---|--:|--:|---|
# | First, seven facts | organisation 1 | 30.9% | cannot run, two facts are missing | section 3, was live on the page |
# | Its five-fact relative | organisation 1 | 29.5% | 53.6% | section 4, only for this test |
# | **Live version**, five facts | both | **29.7%** | **61.8%** | sections 5 and 6, live now |
#
# *Runs end to end in about six minutes on Kaggle, no GPU needed. Turn on Internet in the notebook settings, or attach the four data files.*

# %% [markdown]
# ## 1. Data: two organisations that asked their past donors for money
#
# There is no public table of Malaysian shelter donors, so we use two public ones in which we know who was asked **and** what each person gave.
#
# - **Organisation 1**, a US national veterans organisation: [KDD Cup 1998](https://doi.org/10.24432/C5401H), one mailing to 191,779 people who had stopped giving (CC BY 4.0).
# - **Organisation 2**, a US nonprofit: [Karlan and List 2007](https://doi.org/10.7910/DVN/27853), one mailing to 50,083 past donors, with a *randomised* matching offer (CC0).
#
# The code checks each file's fingerprint. In file 2 the last gift is recovered as "new gift minus change", the way its authors stored it; 118 people have no earlier gift at all, and none of them gave.
#
# We keep only what a shelter can compute from its own table of names, dates and amounts. No age, address, income or census fields, though the files have them.

# %%
import hashlib, json, os, tempfile, time, urllib.request, warnings
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.model_selection import StratifiedKFold

warnings.filterwarnings("ignore")
START = time.time()

FILES = {  # name: (address, MD5 of the file we used)
    "cup98lrn.zip": ("https://kdd.ics.uci.edu/databases/kddcup98/epsilon_mirror/cup98lrn.zip", "929c96c6a9c180f7b9c9574a6741bb11"),
    "cup98val.zip": ("https://kdd.ics.uci.edu/databases/kddcup98/epsilon_mirror/cup98val.zip", "53dff9cc68078eea1b349a1111fc7baa"),
    "valtargt.txt": ("https://kdd.ics.uci.edu/databases/kddcup98/epsilon_mirror/valtargt.txt", "678b47b93c9418f0d78caa796a7f31d5"),
    "AER_merged.dta": ("https://raw.githubusercontent.com/gsbDBI/ExperimentData/master/Charitable/RawData/AER%20merged.dta", "b593034c5509bf14601ea3d8446a4850"),
}


DOWNLOADS = Path(tempfile.gettempdir()) / "donor_data"  # outside the output folder, so the notebook does not republish the data


def get(name):
    """Find the file among attached data, or download it. Refuse anything that is not exactly the file we studied."""
    address, md5 = FILES[name]
    same = lambda p: hashlib.md5(p.read_bytes()).hexdigest() == md5
    for folder in [os.environ.get("DONOR_DATA", ""), "/kaggle/input", DOWNLOADS]:
        for p in Path(folder).rglob("*") if folder and Path(folder).exists() else []:
            if p.name.replace(" ", "_") == name and same(p):
                return p
    p = DOWNLOADS / name
    p.parent.mkdir(exist_ok=True)
    try:
        urllib.request.urlretrieve(address, p)
    except OSError as error:
        raise SystemExit(f"{name}: not attached and not downloaded ({error}). Turn on Internet in the notebook settings.")
    assert same(p), f"{name} differs from the file this analysis was made on"
    return p


paths = {name: get(name) for name in FILES}
print("all four files match their fingerprints")

# %%
FACTS = ["recency", "tenure", "gifts", "largest", "last"]  # months since last gift, months since first gift, number of gifts, two amounts
MAILING = 97 * 12 + 6  # organisation 1 wrote in June 1997


def months_ago(yymm):
    yymm = pd.to_numeric(yymm, errors="coerce")
    yymm = yymm.where(yymm > 0)
    return MAILING - ((yymm // 100) * 12 + yymm % 100)


def organisation_1(path, answers=None):
    dates, sums = [f"RDATE_{i}" for i in range(3, 25)], [f"RAMNT_{i}" for i in range(3, 25)]
    columns = ["CONTROLN", "LASTDATE", "FISTDATE", "NGIFTALL", "MAXRAMNT", "LASTGIFT", "RAMNTALL", "AVGGIFT"] + dates + sums
    d = pd.read_csv(path, usecols=columns + ([] if answers else ["TARGET_D"]))
    if answers:
        d = d.merge(pd.read_csv(answers), on="CONTROLN", how="left", validate="1:1")
    x = pd.DataFrame({"recency": months_ago(d.LASTDATE), "tenure": months_ago(d.FISTDATE), "gifts": d.NGIFTALL,
                      "largest": d.MAXRAMNT, "last": d.LASTGIFT, "average": d.AVGGIFT}).astype(float)
    recent = np.column_stack([(months_ago(d[a]) <= 24) * pd.to_numeric(d[b], errors="coerce").fillna(0) for a, b in zip(dates, sums)])
    x["gifts_24m"], x["sum_24m"] = (recent > 0).sum(1).astype(float), recent.sum(1)
    x["per_month"] = d.RAMNTALL / x.tenure.clip(lower=6)
    return x, d.TARGET_D.to_numpy(float)


def organisation_2(path):
    d = pd.read_stata(path, convert_categoricals=False)
    x = pd.DataFrame({"recency": d.mrm2, "tenure": np.maximum(d.years * 12 + 6, d.mrm2), "gifts": d.freq, "largest": d.hpa,
                      "last": d.amount - d.amountchange}).astype(float)  # the file stores "new gift minus last gift"
    return x, d.amount.to_numpy(float), d


learn_x, learn_y = organisation_1(paths["cup98lrn.zip"])                          # used for learning
test_x, test_y = organisation_1(paths["cup98val.zip"], paths["valtargt.txt"])     # scored, never learned from
all2_x, all2_y, all2 = organisation_2(paths["AER_merged.dta"])

USUAL = {}  # the median last gift: "one usual gift" of that organisation
for name, x in (("learn", learn_x), ("test", test_x), ("org2", all2_x)):
    x["last"] = np.minimum(x["last"], x["largest"])  # one record has a last gift of $200,412 and a largest gift of $100
    USUAL[name] = x["last"].median()
    for c in [c for c in ("largest", "last") if c in x]:
        x[c] = x[c] / USUAL[name]

# In file 2, people with "0 months since last gift" gave 9.4% of the time, those with 1 month 3.7%.
# The new gift may already be inside that column, so we leave these 1,038 people out.
keep = ~(all2_x.recency <= 0).to_numpy()
org2_x, org2_y = all2_x[keep].reset_index(drop=True), all2_y[keep]

pd.DataFrame({
    "people": [len(learn_y), len(test_y), len(org2_y)],
    "gave after this letter": [f"{(y > 0).mean():.1%}" for y in (learn_y, test_y, org2_y)],
    "usual last gift": [f"${USUAL[k]:.0f}" for k in ("learn", "test", "org2")],
    "months since last gift (median)": [int(x.recency.median()) for x in (learn_x, test_x, org2_x)],
    "gifts so far (median)": [int(x.gifts.median()) for x in (learn_x, test_x, org2_x)],
}, index=["Organisation 1, learning part", "Organisation 1, test part", "Organisation 2"])

# %% [markdown]
# The two could hardly be more different. Organisation 1 wrote only to people who had gone quiet, almost all of them 1 to 2 years earlier.
# Organisation 2 wrote to everybody. A list that works at both has a better chance at a shelter we have never seen.
#
# Money is always divided by the organisation's own usual gift, so dollars of 1997 and ringgit of today look the same to the model.

# %%
BLUE, ORANGE, GREY, LIGHT, INK, MUTED = "#257de0", "#f47230", "#8a8f98", "#e3e6eb", "#191919", "#666666"
plt.rcParams.update({"figure.dpi": 110, "font.size": 11, "axes.edgecolor": LIGHT, "axes.labelcolor": MUTED, "text.color": INK, "xtick.color": MUTED,
                     "ytick.color": MUTED, "axes.spines.top": False, "axes.spines.right": False, "axes.axisbelow": True, "axes.grid.axis": "y",
                     "grid.color": LIGHT, "grid.linewidth": 1, "xtick.major.size": 0, "ytick.major.size": 0})
ORG = ("Organisation 1", "Organisation 2")


def headline(fig, title):
    fig.tight_layout()
    fig.suptitle(title, x=.01, y=1.01, ha="left", va="bottom", fontsize=14, fontweight="bold")


fig, axes = plt.subplots(1, 2, figsize=(10, 3), sharey=True)
for ax, name, x in zip(axes, ORG, (test_x, org2_x)):
    share = np.histogram(x.recency.dropna().clip(upper=47), bins=np.arange(0, 49, 3))[0] / len(x) * 100
    ax.bar(np.arange(0, 48, 3) + 1.5, share, width=2.6, color=BLUE)
    ax.set_title(name, loc="left", fontsize=11, color=INK)
    ax.set_xticks([0, 12, 24, 36, 46.5], ["0", "12", "24", "36", "45+"])
    ax.set_xlabel("months since last gift")
    ax.grid(axis="y")
axes[0].set_ylabel("% of people")
headline(fig, "Organisation 1 wrote only to people who had gone quiet")
plt.show()

# %% [markdown]
# ## 2. The rules of the game
#
# **Measure.** Write to the top 20% of the list. What share of *all* the money given did those people give? Random choice scores 20%.
# People tied at the edge of the list share the remaining places, so ties cannot be decided in our favour.
#
# **Opponents.** Simple rules anyone can apply by sorting a spreadsheet. We compare with *all* of them, not only with a weak one.
#
# **Error bars.** 95% intervals from 1,000 bootstrap resamples of *all* people, givers or not. Every resample cuts both lists again at 20%. Always on the *difference* between two lists scored on the same people.

# %%
def in_top(score, part=.2):
    """How much of each person is inside the top part of the list (1, 0, or a fraction for ties at the edge)."""
    s = np.nan_to_num(np.asarray(score, float), nan=-1e9)
    n = int(len(s) * part)
    edge = -np.partition(-s, n - 1)[n - 1]
    tied = s == edge
    return (s > edge) + tied * (n - (s > edge).sum()) / tied.sum()


def share(score, money, part=.2):
    return float((in_top(score, part) * money).sum() / money.sum())


def bootstrap(lists, money, seed, part=.2, times=1000):
    """Resample all people, cut every list again, return each list's share of the money: one row per resample."""
    plans = []
    for score in lists:
        v = np.nan_to_num(np.asarray(score, float), nan=-1e9)
        line = np.argsort(-v, kind="stable")
        plans.append((line, np.flatnonzero(np.append(np.diff(v[line]) != 0, True))))  # last place of every group of ties
    random, out = np.random.default_rng(seed), np.empty((times, len(lists)))
    for t in range(times):
        w = random.poisson(1, len(money)).astype(float)
        wm, target = w * money, part * w.sum()
        for j, (line, ends) in enumerate(plans):
            people, sums = w[line].cumsum()[ends], wm[line].cumsum()[ends]
            i = np.searchsorted(people, target)
            p0, s0 = (people[i - 1], sums[i - 1]) if i else (0., 0.)
            out[t, j] = s0 + (target - p0) / (people[i] - p0) * (sums[i] - s0)
        out[t] /= wm.sum()
    return out


def compare(ours, others, money, seed, part=.2, times=1000):
    """ours: one score, or several (then their average). Returns {rule: (difference in points, low, high, resamples)}."""
    ours = [ours] if np.ndim(ours) == 1 else list(ours)
    draws = bootstrap(ours + list(others.values()), money, seed, part, times)
    mine, base = draws[:, :len(ours)].mean(1), np.mean([share(o, money, part) for o in ours])
    out = {}
    for j, (rule, score) in enumerate(others.items()):
        d = (mine - draws[:, len(ours) + j]) * 100
        out[rule] = ((base - share(score, money, part)) * 100, *np.percentile(d, [2.5, 97.5]), d)
    return out


def simple_rules(x):
    place = lambda s: s.rank(pct=True)
    rules = {"largest gift first": x.largest, "largest last gift first": x["last"], "most gifts first": x.gifts, "most recent first": -x.recency,
             "RFM score": place(-x.recency) + place(x.gifts) + place(x["last"])}
    return {**rules, "most money per month first": x.per_month} if "per_month" in x else rules


pd.DataFrame({name: {rule: f"{share(s, y):.1%}" for rule, s in simple_rules(x).items()}
              for name, x, y in ((ORG[0], test_x, test_y), (ORG[1], org2_x, org2_y))}).fillna("not in the file")

# %% [markdown]
# "Largest gift first" is the strongest simple rule at both organisations. "Most recent first" is weak at both.
#
# Looking back, we first compared our model with "most money per month", because it was the best rule on the *learning* part.
# On the test part "largest gift first" is stronger, so that is the opponent we use everywhere below.
#
# ## 3. First model: a win at home
#
# Two small models. A logistic regression estimates the **chance** that a person gives. A ridge regression on the log of the gift estimates **how much**.
# Multiply the two and sort. Small on purpose: it runs inside the browser, costs nothing, and each number can be explained to a volunteer.

# %%
def fit(parts):
    """parts: [(inputs, gifts), ...], one per organisation. Each organisation weighs the same and gets its own level."""
    k = len(parts)
    org = np.concatenate([np.full(len(y), i) for i, (_, y) in enumerate(parts)])
    y = np.concatenate([y for _, y in parts])
    X = np.column_stack([np.vstack([z for z, _ in parts]), org - (k - 1) / 2])
    gave = y > 0
    size, givers = np.bincount(org), np.bincount(org[gave])
    w, wg = (len(y) / k / size)[org], (gave.sum() / k / givers)[org[gave]]
    mean = np.average(X, 0, w)
    sd = np.sqrt(np.average((X - mean) ** 2, 0, w))
    sd[sd == 0] = 1
    Z = (X - mean) / sd
    chance = LogisticRegression(C=.1, max_iter=300).fit(Z, gave, sample_weight=w)
    amount = Ridge(10).fit(Z[gave], np.log(y[gave]), sample_weight=wg)
    return {"mean": mean, "sd": sd, "chance": np.append(chance.coef_[0], chance.intercept_[0]), "amount": np.append(amount.coef_, amount.intercept_)}


def predict(model, z):
    """A new shelter is neither organisation, so its level is set to the middle (0)."""
    Z = (np.column_stack([z, np.zeros(len(z))]) - model["mean"]) / model["sd"]
    chance = 1 / (1 + np.exp(-(Z @ model["chance"][:-1] + model["chance"][-1])))
    return chance, np.exp(Z @ model["amount"][:-1] + model["amount"][-1])


FIRST = ["recency", "tenure", "gifts", "gifts_24m", "sum_24m", "average", "last"]  # chosen by cross-validation on the learning part only


def first_inputs(x, usual, borders=None):
    z = x[FIRST].copy()
    z[["sum_24m", "average"]] /= usual  # "last" is already divided
    for c in FIRST[1:]:
        z[c] = np.log1p(z[c].clip(lower=0))
    middle, low, high = borders or (z.median(), z.fillna(z.median()).quantile(.005), z.fillna(z.median()).quantile(.995))
    return z.fillna(middle).clip(low, high, axis=1).to_numpy(), (middle, low, high)


z, borders = first_inputs(learn_x, USUAL["learn"])
first = fit([(z, learn_y)])
chance, amount = predict(first, first_inputs(test_x, USUAL["test"], borders)[0])
first_order = chance * amount
first_versus = compare(first_order, simple_rules(test_x), test_y, seed=5)

print(f"first model, organisation 1, {len(test_y):,} people it has never seen: {share(first_order, test_y):.1%} of the money")
for rule, (d, low, high, _) in first_versus.items():
    print(f"   minus {rule:28s} {d:+5.1f} points   95% {low:+.1f} .. {high:+.1f}")

# %% [markdown]
# It beats every simple rule and every interval is above zero. Many projects would stop here.
#
# ## 4. Its five-fact relative away from home: a loss
#
# Organisation 2 does not record gifts of the last 24 months or the average gift, so we cannot run the seven-fact model there.
# We take its closest relative: same method, same learning data, only the five facts both files have.

# %%
def inputs(x, kind="plain"):
    """Facts to model inputs. Looks only at the list itself, never at who gave."""
    x = x[FACTS].fillna(x[FACTS].median())
    if kind == "places":  # every fact becomes the person's place in their own list
        return (x.rank(pct=True) - .5).to_numpy() * 3.46
    z = np.log1p(x.clip(lower=0))
    z = z.clip(z.quantile(.005), z.quantile(.995), axis=1)
    if kind == "bends":  # recent and old donors, one-time donors and very large gifts may behave differently
        months = x.recency.clip(0, 60)
        z = z.assign(after_12=(months - 12).clip(lower=0) / 12, after_24=(months - 24).clip(lower=0) / 12, last_squared=z["last"] ** 2, only_one=(x.gifts <= 1) * 1.)
    return z.to_numpy()


relative = fit([(inputs(learn_x), learn_y)])
rows = {}
for name, x, y, seed in ((ORG[0], test_x, test_y, 5), (ORG[1], org2_x, org2_y, 6)):
    c, a = predict(relative, inputs(x))
    d, low, high, _ = compare(c * a, {"rule": x.largest}, y, seed)["rule"]
    rows[name] = {"learned on organisation 1 only": f"{share(c * a, y):.1%}", "largest gift first": f"{share(x.largest, y):.1%}", "difference, points": f"{d:+.1f}", "95% interval": f"{low:+.1f} .. {high:+.1f}"}
away = d
pd.DataFrame(rows).T

# %% [markdown]
# At the second organisation the model loses to a rule that takes one click in a spreadsheet, and the loss is far outside chance. Which half fails?

# %%
Z2 = inputs(org2_x)
c1, a1 = predict(relative, Z2)
c2, a2 = np.zeros(len(org2_y)), np.zeros(len(org2_y))
for a, b in StratifiedKFold(5, shuffle=True, random_state=1).split(org2_y, org2_y > 0):  # learned on organisation 2 itself, never on the people it scores
    c2[b], a2[b] = predict(fit([(Z2[a], org2_y[a])]), Z2[b])
print("organisation 2, share of money at 20%")
for name, s in {"chance and amount from organisation 1": c1 * a1, "replace only the amount half": c1 * a2, "replace only the chance half": c2 * a1}.items():
    print(f"   {name:40s} {share(s, org2_y):.1%}")

bands, labels = [0, .75, 1.01, 2.01, 4.01, 1e9], ["under ¾", "about 1", "1 to 2", "2 to 4", "over 4"]
fig, ax = plt.subplots(figsize=(10, 3.6))
for name, x, y, colour in ((ORG[0], test_x, test_y, BLUE), (ORG[1], org2_x, org2_y, ORANGE)):
    gave = pd.Series(y > 0)
    band = pd.cut(x.largest, bands, labels=labels)
    rate, n = gave.groupby(band, observed=True).mean(), gave.groupby(band, observed=True).size()
    level = gave.mean()
    error = 1.96 * np.sqrt(rate * (1 - rate) / n) / level
    at = np.arange(5) + (-.05 if colour == BLUE else .05)
    ax.errorbar(at, rate / level, yerr=error, color=colour, lw=2, marker="o", ms=8, mec="white", mew=1.5, elinewidth=1.2, label=name)
ax.axhline(1, color=MUTED, lw=1.5, ls=(0, (6, 4)), zorder=0)
ax.text(4.45, 1.03, "average\n1.0", color=MUTED, fontsize=10, ha="right", va="bottom")
ax.set_xticks(range(5), labels)
ax.set_xlabel("largest past gift, in usual gifts of that organisation")
ax.set_ylabel("answers, times the average")
ax.set_ylim(0, 2.6)
ax.set_xlim(-.4, 4.5)
ax.grid(axis="y")
ax.legend(frameon=False, loc="upper left", ncols=2)
headline(fig, "Generous donors answer less often at one organisation, not at the other")
plt.show()

# %% [markdown]
# A local **amount** half changes nothing. A local **chance** half repairs most of the loss. So the chance is what did not travel.
#
# The chart shows the likely reason. At organisation 1, people who give small sums answer almost twice as often as generous ones, so the model learned "generous people rarely answer" and moved them down.
# At organisation 2 there is no such habit, and those are the people who bring the money. The model seems to have taken one organisation's habit for a law.
#
# ## 5. Rebuilding it on both organisations
#
# Six candidates, simplest first. We wrote the choice rule before running: highest cross-validated share, averaged over the two organisations;
# within 0.3 points of the best, the simplest wins. The idea to mix in the largest gift came *after* seeing organisation 2, so the scoring below has to make up for that.

# %%
CANDIDATES = {  # name: (inputs, learn on both organisations?, power of the largest gift)
    "A  organisation 1 only": ("plain", False, 0),
    "B  both organisations": ("plain", True, 0),
    "D  both, times largest gift ^ 0.25": ("plain", True, .25),
    "E  both, times largest gift ^ 0.5": ("plain", True, .5),
    "F  both, places instead of amounts": ("places", True, 0),
    "C  both, with bends": ("bends", True, 0),
}
KINDS = ("plain", "places", "bends")


def order(model, z, largest, power):
    c, a = predict(model, z)
    return c * a * np.maximum(np.nan_to_num(largest, nan=1), .01) ** power


def folds(y, seed):
    return list(StratifiedKFold(5, shuffle=True, random_state=seed).split(y, y > 0))


def choose(z1, y1, large1, z2, y2, large2, seed):
    """Cross-validate all candidates on both organisations at once. Returns the winner and the table."""
    scores = {n: (np.zeros(len(y1)), np.zeros(len(y2))) for n in CANDIDATES}
    for (a1, b1), (a2, b2) in zip(folds(y1, seed), folds(y2, seed)):
        models = {(kind, both): fit([(z1[kind][a1], y1[a1])] + ([(z2[kind][a2], y2[a2])] if both else []))
                  for kind, both in {(k, b) for k, b, _ in CANDIDATES.values()}}
        for n, (kind, both, power) in CANDIDATES.items():
            scores[n][0][b1] = order(models[kind, both], z1[kind][b1], large1[b1], power)
            scores[n][1][b2] = order(models[kind, both], z2[kind][b2], large2[b2], power)
    table = {n: (share(s1, y1), share(s2, y2)) for n, (s1, s2) in scores.items()}
    best = max(np.mean(v) for v in table.values())
    return next(n for n in CANDIDATES if np.mean(table[n]) >= best - .003), table


z1, z2 = {k: inputs(learn_x, k) for k in KINDS}, {k: inputs(all2_x, k)[keep] for k in KINDS}
large1, large2 = learn_x.largest.to_numpy(), org2_x.largest.to_numpy()
winner, table = choose(z1, learn_y, large1, z2, org2_y, large2, seed=1)
print("winner:", winner)
pd.DataFrame({n: {ORG[0]: f"{a:.1%}", ORG[1]: f"{b:.1%}", "mean": f"{(a + b) / 2:.2%}"} for n, (a, b) in table.items()}).T

# %% [markdown]
# **An honest score for organisation 2.** It has no separate test part, and we have looked at it before. So we repeat everything that looks at who gave, the choice between candidates included,
# without the people being scored: 5 folds, 6 different random splits, averaged. (Medians and cut-offs of the inputs come from the whole list, as they would at a shelter; they never see the answers.) This is the slow cell (1 to 2 minutes).

# %%
nested, picks = [], []
for seed in range(1, 7):
    place = np.zeros(len(org2_y))
    for i, (a, b) in enumerate(folds(org2_y, seed)):
        inner = {k: v[a] for k, v in z2.items()}
        name, _ = choose(z1, learn_y, large1, inner, org2_y[a], large2[a], seed=seed * 10 + i)
        kind, both, power = CANDIDATES[name]
        model = fit([(z1[kind], learn_y)] + ([(inner[kind], org2_y[a])] if both else []))
        place[b] = pd.Series(order(model, z2[kind][b], large2[b], power)).rank(pct=True)
        picks.append(name[0])
    nested.append(place)

kind, both, power = CANDIDATES[winner]
final = fit([(z1[kind], learn_y), (z2[kind], org2_y)])
test_order = order(final, inputs(test_x, kind), test_x.largest.to_numpy(), power)

home = compare(test_order, {"rule": test_x.per_month}, test_y, seed=5)["rule"]
guest = compare(nested, {"rule": org2_x.largest}, org2_y, seed=6)["rule"]
nested_share = np.mean([share(p, org2_y) for p in nested])
print("picked in the 30 inner choices:", {n: picks.count(n) for n in sorted(set(picks))})
print(f"organisation 1: {share(test_order, test_y):.1%}, minus most money per month {home[0]:+.1f} points, 95% {home[1]:+.1f} .. {home[2]:+.1f}")
print(f"organisation 2: {nested_share:.1%}, minus largest gift first {guest[0]:+.1f} points, 95% {guest[1]:+.1f} .. {guest[2]:+.1f}")
print("threshold 'holds on both' (written before the run):", "PASS" if home[1] > 0 and guest[0] >= 0 and guest[1] > -2 else "NOT PASSED")

# %% [markdown]
# Not passed. At organisation 2 the rebuilt list stays 1 point behind "largest gift first".
#
# By the rule we had written, that meant "do not ship". We shipped it anyway, and want to be open about that. Our rule compared the new list with the best simple rule and forgot to ask
# whether it is better than the model that was live at the time. The new list gives up about 1 point at organisation 1 and wins back about 8 at organisation 2. For a shelter we have never seen, that is the safer choice.
#
# ## 6. The list that is live on the page
#
# One technical change: odd values are cut at fixed borders stored with the model, because a shelter with 30 donors has no meaningful percentiles.
# At organisation 1 we score exactly the weights the page runs. At organisation 2 every person is scored by a copy of the same recipe that has not seen that person.

# %%
logs = lambda x: np.log1p(x[FACTS].fillna(x[FACTS].median()).clip(lower=0))
b1, b2 = logs(learn_x).quantile([.005, .995]), logs(org2_x).quantile([.005, .995])
LOW, HIGH = np.minimum(b1.iloc[0], b2.iloc[0]).to_numpy(), np.maximum(b1.iloc[1], b2.iloc[1]).to_numpy()
live = lambda x: np.clip(logs(x).to_numpy(), LOW, HIGH)

L1, L2, T1 = live(learn_x), live(org2_x), live(test_x)
model = fit([(L1, learn_y), (L2, org2_y)])
scores = {ORG[0]: [order(model, T1, test_x.largest.to_numpy(), .5)], ORG[1]: []}
chances = {ORG[0]: predict(model, T1)[0], ORG[1]: np.zeros(len(org2_y))}
for seed in range(1, 7):  # organisation 2: every person is scored by a model that has not seen them
    place = np.zeros(len(org2_y))
    for a, b in folds(org2_y, seed):
        m = fit([(L1, learn_y), (L2[a], org2_y[a])])
        place[b] = pd.Series(order(m, L2[b], large2[b], .5)).rank(pct=True)
        chances[ORG[1]][b] += predict(m, L2[b])[0] / 6
    scores[ORG[1]].append(place)

DATA = {ORG[0]: (test_x, test_y, 5), ORG[1]: (org2_x, org2_y, 6)}
top = lambda name, part=.2: np.mean([in_top(s, part) for s in scores[name]], 0)
OPPONENTS = ["largest gift first", "largest last gift first", "RFM score", "most recent first", "most gifts first"]
versus = {}
for name, (x, y, seed) in DATA.items():
    rules = simple_rules(x)
    for rule, result in compare(scores[name], {k: rules[k] for k in OPPONENTS}, y, seed).items():
        versus[name, rule] = result

fig, axes = plt.subplots(1, 2, figsize=(10, 3.4), sharey=True)
for ax, name in zip(axes, ORG):
    for i, rule in enumerate(OPPONENTS):
        d, low, high, _ = versus[name, rule]
        colour = ORANGE if i == 0 else BLUE
        ax.plot([low, high], [i, i], color=colour, lw=2, solid_capstyle="round")
        ax.plot(d, i, "o", color=colour, ms=9, mec="white", mew=1.5)
        ax.text(high + .8, i, f"{d:+.1f}", va="center", fontsize=10.5)
    ax.axvline(0, color=MUTED, lw=1.5, ls=(0, (6, 4)), zorder=0)
    ax.set_yticks(range(5), OPPONENTS)
    ax.set_ylim(4.6, -.6)
    ax.set_xlim(-6, 42)
    ax.set_title(name, loc="left", fontsize=11, color=INK)
    ax.set_xlabel("points of all money, our list minus the rule")
    ax.grid(axis="x")
axes[0].tick_params(axis="y", colors=INK)
headline(fig, "Clearly better than four habits, level with the fifth")
plt.show()

both_orgs = {rule: np.mean([versus[n, rule][3] for n in ORG], 0) for rule in OPPONENTS}
pd.DataFrame({rule: {"mean of both, points": f"{np.mean([versus[n, rule][0] for n in ORG]):+.1f}", "95% interval": "{:+.1f} .. {:+.1f}".format(*np.percentile(both_orgs[rule], [2.5, 97.5]))}
              for rule in OPPONENTS}).T

# %% [markdown]
# **Does the answer depend on choosing 20%?** We fixed 20% in advance. This look at other sizes came afterwards, so read it as a hint, not as a proof.

# %%
parts = np.arange(.05, .525, .025)
fig, axes = plt.subplots(1, 2, figsize=(10, 3.8), sharex=True)
for ax, name in zip(axes, ORG):
    x, y, _ = DATA[name]
    rules = simple_rules(x)
    ax.plot(parts * 100, parts * 100, color=GREY, lw=1.5, ls=(0, (6, 4)), label="random people")
    ax.plot(parts * 100, [share(rules["most recent first"], y, p) * 100 for p in parts], color=GREY, lw=2, label="most recent first")
    ax.plot(parts * 100, [share(rules["largest gift first"], y, p) * 100 for p in parts], color=ORANGE, lw=2, label="largest gift first")
    ax.plot(parts * 100, [(top(name, p) * y).sum() / y.sum() * 100 for p in parts], color=BLUE, lw=2, label="our list")
    ax.set_title(name, loc="left", fontsize=11, color=INK)
    ax.set_xlabel("% of past donors we write to")
    ax.set_ylim(0, 100)
    ax.set_xlim(5, 50)
    ax.grid(axis="y")
axes[0].set_ylabel("% of all money collected")
handles, names = axes[0].get_legend_handles_labels()
axes[0].legend(handles[::-1], names[::-1], frameon=False, loc="upper left")
headline(fig, "“Most recent first” is far behind at every mailing size")
plt.show()

sizes = {}
for name, (x, y, seed) in DATA.items():
    for p in (.05, .1, .2, .3, .5):
        d, low, high, _ = compare(scores[name], {"rule": x.largest}, y, seed, p, times=400)["rule"]
        sizes.setdefault(f"{p:.0%} of donors", {})[name] = f"{d:+.1f}   ({low:+.1f} .. {high:+.1f})"
pd.DataFrame(sizes).T.rename_axis("our list minus largest gift first, points")

# %% [markdown]
# At organisation 1 the two lists stay close at any size. At organisation 2 our list is ahead in very small and in large mailings and slightly behind around 15 to 20%.
# A likely reason: once the few generous donors are on both lists, "largest gift first" has little more to say, and our list still knows who tends to answer.
#
# **Does it survive the rules of the page, and the luck of a few big gifts?** Unless the shelter changes it, the page does not suggest people who gave in the last three months, so we drop them from every list.
# Then we take away the 1, 5 and 10 largest gifts that the mailing brought.

# %%
def shares(name, keep_people=None, without=0):
    x, y, _ = DATA[name]
    k = np.ones(len(y), bool) if keep_people is None else keep_people
    y = y.copy()
    y[np.argsort(-y)[:without]] = 0
    rules = simple_rules(x[k])
    return {"our list": np.mean([share(s[k], y[k]) for s in scores[name]]), **{r: share(rules[r], y[k]) for r in ("largest gift first", "most recent first")}}


rested = {name: ~(x.recency < 3).to_numpy() for name, (x, _, _) in DATA.items()}
tests = {"as above": {}, "three months of rest, as on the page": {"rest": True}, "without the largest gift": {"without": 1}, "without the 5 largest": {"without": 5}, "without the 10 largest": {"without": 10}}
stress = {(name, test): shares(name, rested[name] if how.get("rest") else None, how.get("without", 0)) for name in ORG for test, how in tests.items()}
k = rested[ORG[1]]
d, low, high, _ = compare([s[k] for s in scores[ORG[1]]], {"rule": org2_x.largest[k]}, org2_y[k], seed=6)["rule"]
print(f"organisation 2 with the rest rule: {k.sum():,} of {len(k):,} people stay; our list minus largest gift first {d:+.1f} points, 95% {low:+.1f} .. {high:+.1f}")
pd.DataFrame({key: {rule: f"{v:.1%}" for rule, v in row.items()} for key, row in stress.items()}).T

# %% [markdown]
# The conclusion stays the same in every row: far ahead of "most recent first", level with "largest gift first".

# %% [markdown]
# ## 7. Where the list is wrong
#
# **Is the "chance" we show true?** The page tells a volunteer "the chance of a gift is 1.4 times the average in your table". We sort people by that number, cut them into ten equal groups, and look at who really gave.

# %%
fig, axes = plt.subplots(1, 2, figsize=(10, 3.8), sharex=True, sharey=True)
calibration = {}
for ax, name in zip(axes, ORG):
    y = DATA[name][1]
    promised, group = chances[name] / chances[name].mean(), pd.qcut(pd.Series(chances[name]).rank(method="first"), 10, labels=False)
    said = pd.Series(promised).groupby(group).mean()
    rate, n = pd.Series(y > 0).groupby(group).mean(), len(y) / 10
    level = (y > 0).mean()
    calibration[name] = (said, rate / level)
    ax.plot([0, 3.5], [0, 3.5], color=MUTED, lw=1.5, ls=(0, (6, 4)), zorder=0)
    ax.errorbar(said, rate / level, yerr=1.96 * np.sqrt(rate * (1 - rate) / n) / level, color=BLUE, ls="none", marker="o", ms=8, mec="white", mew=1.5, elinewidth=1.2)
    ax.set_title(name, loc="left", fontsize=11, color=INK)
    ax.set_xlabel("what the page says, times the average")
    ax.set_xlim(0, 3.3)
    ax.set_ylim(0, 3.8)
    ax.grid(axis="y")
axes[0].set_ylabel("what happened, times the average")
axes[0].text(2.85, 3.0, "exactly right", color=MUTED, fontsize=10, ha="right")
headline(fig, "The chances are close to the truth, except for the most likely donors")
plt.show()
for name, (said, real) in calibration.items():
    print(f"{name}: lowest tenth promised {said.iloc[0]:.1f}, was {real.iloc[0]:.1f} | highest tenth promised {said.iloc[-1]:.1f}, was {real.iloc[-1]:.1f}")

# %% [markdown]
# For nine tenths of the people the page tells the truth within the error bars or close to it. For the most likely tenth it says too much at one organisation (1.9, was 1.6)
# and too little at the other (2.4, was 3.0). A shelter's own answers will show which way it goes there.
#
# **Whom do we miss?** For each group of people: their share of the list, of all money, and how much of *their* money the top 20% catches.

# %%
def groups(name):
    x, y, _ = DATA[name]
    ours, rule = top(name), in_top(x.largest)
    cuts = {"last gift": pd.cut(x.recency.fillna(x.recency.median()), [-1, 6, 12, 24, 1e4], labels=["up to 6 months ago", "7 to 12 months", "13 to 24 months", "over 2 years"]),
            "gifts so far": pd.cut(x.gifts, [-1, 1, 4, 9, 1e4], labels=["one", "2 to 4", "5 to 9", "10 or more"]),
            "largest gift": pd.cut(x.largest.fillna(1), [-1, 1.01, 2.01, 1e9], labels=["usual or less", "up to 2 usual", "over 2 usual"])}
    out = {}
    for what, cut in cuts.items():
        for label in cut.cat.categories:
            g = (cut == label).to_numpy()
            if y[g].sum() > 0:
                out[what, label] = {"people": f"{g.mean():.0%}", "money": f"{y[g].sum() / y.sum():.0%}",
                                    "caught by our list": f"{(ours * y)[g].sum() / y[g].sum():.0%}", "caught by largest gift": f"{(rule * y)[g].sum() / y[g].sum():.0%}"}
    return pd.DataFrame(out).T


pd.concat({name: groups(name) for name in ORG}, axis=1)

# %% [markdown]
# - **People who never gave more than the usual gift are almost invisible to both lists.** They hold 35% of the money at organisation 1 and 22% at organisation 2, and the top 20% catches about 1% of it. A shelter with time for more letters should send more: the page lets it set the number.
# - **At organisation 1 even the best list misses 70% of the money.** Dates and amounts say little about who will answer one particular letter. We do not promise more than that.
# - **Our list and the rule find different people.** Ours catches more from donors of the last six months (80% against 41%, and 65% against 57%). It loses generous donors who have been quiet for one to two years at organisation 2 (37% against 64%).
#
# **What it means for one small shelter.** Real gifts, simulated mailings: draw 1,000 people, write to 200, count the money. 4,000 times at each organisation.

# %%
bars, wins, mailings, givers = {}, {}, {}, {}
for name, (x, y, _) in DATA.items():
    draw = np.random.default_rng(11)
    lists = {"our list": None, "largest gift first": x.largest.fillna(-1).to_numpy(), "most recent first": (-x.recency).fillna(-999).to_numpy(), "random people": np.zeros(len(y))}
    money, givers[name] = {k: [] for k in lists}, []
    for j in range(4000):
        people, tie = draw.integers(0, len(y), 1000), draw.random(1000) * 1e-9
        for k, s in lists.items():
            s = scores[name][j % len(scores[name])] if s is None else s
            gifts = y[people[np.argpartition(-(s[people] + tie), 200)[:200]]]
            money[k].append(gifts.sum())
            if k == "our list": givers[name].append((gifts > 0).sum())
    mailings[name] = {k: np.array(v) for k, v in money.items()}
    bars[name] = {k: v.mean() for k, v in mailings[name].items()}
    ours = mailings[name]["our list"]
    wins[name] = {"against " + k: f"more {(ours > v).mean():.0%}, same {(ours == v).mean():.0%}, less {(ours < v).mean():.0%}" for k, v in mailings[name].items() if k != "our list"}

fig, axes = plt.subplots(1, 2, figsize=(10, 2.7), sharey=True)
for ax, name in zip(axes, ORG):
    values = list(bars[name].values())
    ax.barh(range(4), values, height=.58, color=[BLUE, ORANGE, GREY, GREY])
    for i, v in enumerate(values):
        ax.text(v + max(values) * .015, i, f"${v:,.0f}", va="center", fontsize=10.5)
    ax.set_yticks(range(4), list(bars[name]))
    ax.invert_yaxis() if ax is axes[0] else None
    ax.set_xlim(0, max(values) * 1.14)
    ax.set_xticks([])
    ax.spines[["bottom"]].set_visible(False)
    ax.set_title(name, loc="left", fontsize=11, color=INK)
axes[0].tick_params(axis="y", colors=INK)
headline(fig, "What 200 letters bring in, on average (simulated mailings, real gifts)")
plt.show()
pd.DataFrame(wins).rename_axis("our list collects, in 4,000 mailings")

# %% [markdown]
# These averages are the numbers on our page. One mailing is noisy, as the table shows, so a shelter should not judge any list by one week.
#
# ## 8. The sponsor's match: does it help, and whom should we offer it to?
#
# In the product a sponsor, for example a pet shop, can double gifts from a fixed budget. Organisation 2 offered a match to a random two thirds of its donors, so the effect can be measured without guessing.
# Here all 50,083 people are used, because the comparison is between random groups.

# %%
offered, ratio, money, gave = all2.treatment.to_numpy(int), all2.ratio.to_numpy(int), all2_y, (all2_y > 0) * 1.


def effect(a, b):
    d, e = a.mean() - b.mean(), 1.96 * np.sqrt(a.var(ddof=1) / len(a) + b.var(ddof=1) / len(b))
    return d, d - e, d + e


none = offered == 0
rows = {}
for name, g in {"any match (1:1, 2:1, 3:1)": offered == 1, "only 1:1, our offer": (offered == 1) & (ratio == 1)}.items():
    p, m = effect(gave[g], gave[none]), effect(money[g], money[none])
    rows[name] = {"share who gave": f"{gave[none].mean():.2%} → {gave[g].mean():.2%}", "95% of the change, points": f"{p[1] * 100:+.2f} .. {p[2] * 100:+.2f}",
                  "money per letter": f"${money[none].mean():.2f} → ${money[g].mean():.2f}", "95% of the change, $": f"{m[1]:+.2f} .. {m[2]:+.2f}"}
pd.DataFrame(rows).T

# %% [markdown]
# A match raises the share of people who give. The gain in money (+19%) sits right on the edge of chance, and for 1:1 alone neither change is proven. So we never promise more money.
#
# **Could a model save the sponsor's budget by picking who gets the offer?** Suppose the budget covers half of the donors. We train one model on people who saw the offer and one on people who did not,
# offer the match where the predicted gain is largest, and compare with a random half. One split can flatter, so we use 20.

# %%
import lightgbm as lgb

FACTS_2 = pd.DataFrame({"recency": all2.mrm2, "gifts": all2.freq, "largest": all2.hpa, "tenure": all2.years * 12 + 6}).astype(float)
settings = dict(objective="tweedie", tweedie_variance_power=1.4, n_estimators=120, learning_rate=.03, num_leaves=7, min_child_samples=500, reg_lambda=20, verbose=-1, n_jobs=4)
p = offered.mean()
gain_if_offered = money * offered / p - money * (1 - offered) / (1 - p)  # right on average for every person, because the offer was random
tie = np.random.default_rng(2).random(len(money))
gains = []
for run in range(30):  # 20 splits with all four facts, then 10 without the suspicious "months since last gift" (section 1)
    seed, Z = 100 + run % 20, FACTS_2 if run < 20 else FACTS_2.drop(columns="recency")
    uplift = np.zeros(len(money))
    for a, b in StratifiedKFold(5, shuffle=True, random_state=seed).split(Z, offered * 2 + (money > 0)):
        half = lambda g: lgb.LGBMRegressor(random_state=seed, **settings).fit(Z.iloc[a][g[a]], money[a][g[a]]).predict(Z.iloc[b])
        uplift[b] = half(offered == 1) - half(offered == 0)
    chosen = np.zeros(len(money), bool)
    chosen[np.lexsort((tie, -uplift))[:len(money) // 2]] = True
    v = gain_if_offered * (chosen - .5)
    gains.append((v.mean(), v.mean() - 1.96 * v.std(ddof=1) / np.sqrt(len(v))))
gains, no_recency = np.array(gains[:20]), np.array(gains[20:])
smallest = 2.8 * (gain_if_offered * .5).std(ddof=1) / np.sqrt(len(money))
print(f"extra dollars per donor over a random half: median {np.median(gains[:, 0]):+.3f}, from {gains[:, 0].min():+.3f} to {gains[:, 0].max():+.3f} over 20 splits")
print(f"without months since last gift: median {np.median(no_recency[:, 0]):+.3f}, from {no_recency[:, 0].min():+.3f} to {no_recency[:, 0].max():+.3f} over 10 splits")
print(f"splits in which the gain is proven: {(gains[:, 1] > 0).sum()} of 20 and {(no_recency[:, 1] > 0).sum()} of 10. This experiment could have noticed a gain of about ${smallest:.2f} per donor or more")

# %% [markdown]
# No better than a random half, with or without the suspicious column. **So the product has no model here**: every donor sees the same 1:1 offer, once a month, up to a cap, until the sponsor's budget is empty. That is simpler, fairer and easier to protect from abuse.
#
# ## 9. Every check we set ourselves
#
# | Check, threshold written before the run | Result |
# |---|---|
# | 1. A model beats the best simple rule of the learning part on organisation 1 | **Passed**: +3.0 points for the small model of section 3. The check was first written for a heavier blend, too heavy for a browser; it got +3.6 and is not repeated here |
# | 2. The same kind of model beats simple rules at organisation 2 without relearning | **Not passed**: 9 points behind "largest gift first" |
# | 3. A model chooses better than chance who should be offered the match | **Not passed**: no better than a random half over 20 splits |
# | 4. The rebuilt list holds at both organisations | **Not passed**: 1 point behind the rule at organisation 2 |
# | 5. The rebuilt list beats *every* simple rule on average over both | **Not passed** against "largest gift first" (a tie), passed against the other four |
#
# ## 10. What it costs and what it can raise
#
# The model is five multiplications per person and runs in the shelter's browser, so **inference costs nothing at any scale**. The only server keeps the shared fundraiser.
# The table below is arithmetic with stated assumptions, not a forecast. We take the simulated mailings of section 7 and scale the real gifts so that each organisation's usual gift ($15 and $35) becomes RM 30.
# The average gift comes out higher than RM 30, because the list moves generous donors up. The answer rates are the ones measured above for the top 20%; change the assumptions in the first lines.

# %%
USUAL_GIFT_RM = 30        # assumption: usual gift to a Malaysian shelter
RM_PER_USD = 4.2          # about the rate of December 2026
HOSTING_USD = 5           # one small always-on server for all shelters, Railway Hobby price, December 2026
WHATSAPP_USD = .086       # marketing message in Malaysia, January 2026, sleekflow.io/blog/whatsapp-business-price; e-mail is close to free
LETTERS = 200             # one mailing a month to 200 of 1,000 people
PAYMENT_FEE_RM = 1.25     # one online bank transfer in Malaysia, free plan, December 2026, main.billplz.com/pricing

server, letters = HOSTING_USD * RM_PER_USD, LETTERS * WHATSAPP_USD * RM_PER_USD
rows = {}
for name in ORG:
    rm = {k: v / USUAL["test" if name == ORG[0] else "org2"] * USUAL_GIFT_RM for k, v in mailings[name].items()}
    ours, count = rm["our list"], np.array(givers[name])
    email = server + PAYMENT_FEE_RM * count
    rows["if donors behave like " + name.lower()] = {
        "raised by 200 letters, average": f"RM {ours.mean():,.0f}", "a middle month": f"RM {np.median(ours):,.0f}",
        "8 months of 10 are between": "RM {:,.0f} and {:,.0f}".format(*np.percentile(ours, [10, 90])),
        "same letters, largest gift first": f"RM {rm['largest gift first'].mean():,.0f}", "same letters, most recent first": f"RM {rm['most recent first'].mean():,.0f}",
        "gifts, average": f"{count.mean():.1f}", "payment fees": f"RM {PAYMENT_FEE_RM * count.mean():,.0f}", "hosting": f"RM {server:,.0f}", "200 WhatsApp messages": f"RM {letters:,.0f}",
        "full cost by e-mail": f"RM {email.mean():,.0f}", "full cost by WhatsApp": f"RM {(email + letters).mean():,.0f}",
        "months that do not cover the e-mail cost": f"{(ours < email).mean():.0%}", "months that do not cover the WhatsApp cost": f"{(ours < email + letters).mean():.0%}",
        "pays off if this part of the gifts is extra": f"{email.mean() / ours.mean():.0%} by e-mail, {(email + letters).mean() / ours.mean():.0%} by WhatsApp"}
pd.DataFrame(rows).rename_axis("one month, 1,000 past donors")

# %% [markdown]
# These are gifts *after* a letter. Some would have come anyway, and neither file has a group without a letter, so we cannot say how many. That is why the last row matters: it shows how small the extra part may be before the letters stop paying for themselves.
#
# The hosting cost is the whole server; ten shelters would share it. By e-mail the cost is small next to the money raised. By WhatsApp it is not, which is why a list matters: 200 paid messages, not 1,000.
# A sponsor who matches 1:1 adds up to the same sum again from their own budget. It is not counted here.
#
# ## 11. The weights that the page runs
#
# The page stores 32 numbers. We rebuild them here and check them against the file that is live. The page's own JavaScript is tested separately: on 300 made-up donors it gives the same facts, chances and list scores as Python.

# %%
shift = np.mean([np.log(USUAL[k]) for k in ("learn", "org2")])  # gifts were learned in dollars, the page works in usual gifts
half = lambda w, move=0: {"coef": w[:5].tolist(), "bias": float(w[-1] - move - w[5] * model["mean"][5] / model["sd"][5])}
exported = {"features": FACTS, "low": LOW.tolist(), "high": HIGH.tolist(), "mean": model["mean"][:5].tolist(), "sd": model["sd"][:5].tolist(),
            "chance": half(model["chance"]), "amount": half(model["amount"], shift), "boost": .5}
Path("pass_the_bowl_model.json").write_text(json.dumps(exported, indent=1))

LIVE = json.loads("""__LIVE_MODEL__""")
flat = lambda m: np.array(m["lo"] + m["hi"] + m["chance"]["mean"] + m["chance"]["scale"] + m["chance"]["coef"] + [m["chance"]["bias"]] + m["amount"]["coef"] + [m["amount"]["bias"]])
rebuilt = np.array(exported["low"] + exported["high"] + exported["mean"] + exported["sd"] + exported["chance"]["coef"] + [exported["chance"]["bias"]] + exported["amount"]["coef"] + [exported["amount"]["bias"]])
gap = np.abs(rebuilt - flat(LIVE)).max()
print(f"largest difference between the {len(rebuilt)} rebuilt numbers and the page: {gap:.6f}")
assert gap < .01


def score_donor(gifts, usual):
    """gifts: [(months ago, amount), ...]. The same steps as app/core.js, written out."""
    months, amounts = [m for m, _ in gifts], [a for _, a in gifts]
    facts = [min(months), max(months), len(gifts), max(amounts) / usual, gifts[int(np.argmin(months))][1] / usual]
    z = (np.clip(np.log1p(facts), LIVE["lo"], LIVE["hi"]) - LIVE["chance"]["mean"]) / LIVE["chance"]["scale"]
    chance = 1 / (1 + np.exp(-(z @ LIVE["chance"]["coef"] + LIVE["chance"]["bias"])))
    amount = np.exp(z @ LIVE["amount"]["coef"] + LIVE["amount"]["bias"]) * usual
    return chance, amount, chance * amount * np.sqrt(max(amounts) / usual)


example = {"Aisha: six gifts, the last one 4 months ago": [(4, 50), (9, 50), (13, 30), (20, 50), (26, 50), (31, 50)],
           "Kumar: one gift 4 months ago": [(4, 50)],
           "Mei: two gifts, once gave RM 400": [(15, 50), (30, 400)],
           "Farid: one small gift 3 years ago": [(36, 20)]}
pd.DataFrame({who: dict(zip(["chance", "expected gift, RM", "list score"], (f"{v:.{d}f}" for v, d in zip(score_donor(g, 50), (3, 0, 2))))) for who, g in example.items()}).T

# %% [markdown]
# ## 12. What we do not know
#
# - **Malaysia.** Both organisations are American, from 1997 and 2005. We found no public data on donors of a Malaysian shelter. That is why the first real mailings should be a trial with three random groups: letters by our list, letters by "largest gift first", and no letter. The third group shows how much money the letters really add. One small mailing is too noisy for that, so several shelters would have to pool their results.
# - **The most likely donors.** For them the chance on the page can be a fifth too high or too low (section 7). A shelter's own answers should correct it after the first mailings.
# - **Money that would have come anyway.** Both files show gifts *after* a letter. Some of these people would have given without one, and without a group that gets no letter nobody can say how many.
# - **Tiredness.** Both files show one letter, not a year of letters. The page leaves people alone for three months after a gift; that number is our judgement, not a result.
# - **Both files have been looked at more than once.** The test part of organisation 1 scored three versions of the model, and organisation 2 was seen before the rebuild. Nested scoring removes most of that advantage, not all of it. A third organisation would be a cleaner test.
#
# **Sources.** Parsa, I. (1998). *KDD Cup 1998* [Dataset]. UCI Machine Learning Repository, [doi.org/10.24432/C5401H](https://doi.org/10.24432/C5401H), CC BY 4.0.
# Karlan, D. and List, J. A. (2007). *Does Price Matter in Charitable Giving?* American Economic Review 97(5); data: [doi.org/10.7910/DVN/27853](https://doi.org/10.7910/DVN/27853), CC0, copy from the [gsbDBI repository](https://github.com/gsbDBI/ExperimentData).
#
# **Use of AI.** The code and the text were written with Claude (Anthropic); GPT (OpenAI) criticised the plan and this notebook and drew the pictures on the site. The thresholds, the data checks and the failed results are reported as they came out.

# %%
CLAIMS = {  # every headline number in the text above, checked against this run
    "list, organisation 1": (29.7, share(scores[ORG[0]][0], test_y) * 100), "list, organisation 2": (61.8, (top(ORG[1]) * org2_y).sum() / org2_y.sum() * 100),
    "nested, organisation 2": (61.6, nested_share * 100), "five facts at home": (29.5, share(np.prod(predict(relative, inputs(test_x)), 0), test_y) * 100),
    "largest gift, organisation 1": (28.5, share(test_x.largest, test_y) * 100), "largest gift, organisation 2": (62.8, share(org2_x.largest, org2_y) * 100),
    "most recent, organisation 1": (23.5, share(-test_x.recency, test_y) * 100), "most recent, organisation 2": (32.5, share(-org2_x.recency, org2_y) * 100),
    "first model minus money per month": (3.0, first_versus["most money per month first"][0]), "first model away": (-9.1, away),
    "200 letters, organisation 1, $": (236.8, bars[ORG[0]]["our list"]), "200 letters, organisation 2, $": (549.8, bars[ORG[1]]["our list"]),
}
for what, (text, run) in CLAIMS.items():  # a little room for other library versions
    assert abs(text - run) < max(.4, abs(text) * .01), f"the text says {text} for '{what}', this run gives {run:.1f}"
print(f"all {len(CLAIMS)} headline numbers in the text match this run (largest difference {max(abs(a - b) for a, b in CLAIMS.values()):.2f}). Done in {time.time() - START:.0f} seconds")
