"""Two questions on the Karlan-List (2007) field experiment, 50,083 past donors, random assignment.

Written BEFORE the file was opened (22 Dec 2026):
A. TRANSFER. Train on KDD Cup 1998 with only the facts both files have (months since last gift, number of
   gifts, largest gift, months since first gift). Rank the Karlan-List donors without retraining.
   PASS if the top 20% by the model collect more dollars than the top 20% by the best simple rule picked
   on KDD ("dollars per month" is not computable here, so: recency, frequency, largest gift, RFM score),
   with the 95% bootstrap interval of the difference above zero.
B. MATCH. Offering a match to everyone versus nobody: dollars per letter, 95% interval.
   Then a limited sponsor budget: the match can be offered to half of the donors. Which half?
   Cross-fitted uplift model versus random half and versus simple rules (largest / smallest / most recent
   givers). PASS if the model beats a random half and the 95% interval is above zero.
   If not, the product uses the plain 1:1 rule for everybody and we say so.
"""
import sys, time
import numpy as np, pandas as pd, lightgbm as lgb
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

sys.stdout.reconfigure(encoding="utf-8"); T0 = time.time(); KDD, KL = sys.argv[1:3]
NOW = 97 * 12 + 6; F = ["recency", "n", "max", "tenure"]


def ago(s):
    s = pd.to_numeric(s, errors="coerce"); s = s.where(s > 0); return NOW - ((s // 100) * 12 + s % 100)


def kdd(p, extra=()):
    d = pd.read_csv(p, usecols=["CONTROLN", "LASTDATE", "FISTDATE", "NGIFTALL", "MAXRAMNT", *extra], low_memory=False)
    x = pd.DataFrame({"recency": ago(d.LASTDATE), "n": d.NGIFTALL, "max": d.MAXRAMNT, "tenure": ago(d.FISTDATE)}).astype(float)
    return d, x


d1, x1 = kdd(f"{KDD}/cup98lrn.zip", ["TARGET_D"]); d2, x2 = kdd(f"{KDD}/cup98val.zip")
y2 = d2.merge(pd.read_csv(f"{KDD}/valtargt.txt"), on="CONTROLN", how="left").TARGET_D
X, y = pd.concat([x1, x2], ignore_index=True), pd.concat([d1.TARGET_D, y2], ignore_index=True).to_numpy(float)

k = pd.read_stata(KL, convert_categoricals=False) if KL.endswith(".dta") else pd.read_csv(KL, sep="\t", low_memory=False)
print("experiment rows", len(k), "| columns:", ", ".join(k.columns[:40]))
Z = pd.DataFrame({"recency": k.mrm2, "n": k.freq, "max": k.hpa, "tenure": k.years * 12 + 6}).astype(float)
gift, t = k.amount.to_numpy(float), k.treatment.to_numpy(int)
print("given to match:", round(t.mean(), 3), "| gave:", round((gift > 0).mean(), 4), "| mean gift of givers:", round(gift[gift > 0].mean(), 2))
print(pd.concat({"KDD": X.describe().loc[["25%", "50%", "75%"]], "Karlan-List": Z.describe().loc[["25%", "50%", "75%"]]}).round(1).to_string())

lg = lambda x: pd.DataFrame({"recency": x.recency, "n": np.log1p(x.n), "max": np.log1p(x["max"]), "tenure": np.log1p(x.tenure.clip(lower=0))}).fillna(x.median())
g = y > 0
P = make_pipeline(StandardScaler(), LogisticRegression(C=.1, max_iter=500)).fit(lg(X), g)
A = make_pipeline(StandardScaler(), Ridge(10)).fit(lg(X)[g], np.log(y[g]))
model = P.predict_proba(lg(Z))[:, 1] * np.exp(A.predict(lg(Z)))
q = lambda s: s.rank(pct=True)
rules = {"most recent": -Z.recency, "most gifts": Z.n, "largest gift ever": Z["max"], "RFM score": q(-Z.recency) + q(Z.n) + q(Z["max"])}
kr = {"most recent": -X.recency, "most gifts": X.n, "largest gift ever": X["max"], "RFM score": q(-X.recency) + q(X.n) + q(X["max"])}
rng = np.random.default_rng(2); tie, tieX = rng.random(len(gift)), rng.random(len(y))


def top(s, frac, tb): s = np.nan_to_num(np.asarray(s, float), nan=-1e9); m = np.zeros(len(s), bool); m[np.lexsort((tb, -s))[:int(len(s) * frac)]] = True; return m


best = max(kr, key=lambda r: y[top(kr[r], .2, tieX)].sum())
print("\nA. TRANSFER: share of dollars from top 10% / 20% (rule picked on KDD:", best + ")")
for n, s in {"MODEL trained on KDD": model, **rules}.items():
    print(f"  {n:22s} {gift[top(s, .1, tie)].sum() / gift.sum():.1%}  {gift[top(s, .2, tie)].sum() / gift.sum():.1%}")
b = np.random.default_rng(5); nz = np.flatnonzero(gift)
for f in (.1, .2):
    d = (top(model, f, tie).astype(float) - top(rules[best], f, tie)) * gift
    o = [(d[nz] * w).sum() / (gift[nz] * w).sum() for w in (b.poisson(1, len(nz)) for _ in range(1000))]
    lo, hi = np.percentile(o, [2.5, 97.5]); print(f"  model minus rule at {f:.0%}: {d.sum() / gift.sum():+.1%}, 95% {lo:+.1%} .. {hi:+.1%}")
    if f == .2: print("  VERDICT A:", "PASS" if lo > 0 else "NOT PROVEN")

print("\nB. MATCH for everybody")
a1, a0 = gift[t == 1], gift[t == 0]; diff = a1.mean() - a0.mean(); se = (a1.var(ddof=1) / len(a1) + a0.var(ddof=1) / len(a0)) ** .5
print(f"  dollars per letter: no match {a0.mean():.3f}, match {a1.mean():.3f}, difference {diff:+.3f} ({diff / a0.mean():+.0%}), 95% {diff - 1.96 * se:+.3f} .. {diff + 1.96 * se:+.3f}")
r1, r0 = (a1 > 0).mean(), (a0 > 0).mean(); s2 = (r1 * (1 - r1) / len(a1) + r0 * (1 - r0) / len(a0)) ** .5
print(f"  share who gave: {r0:.2%} -> {r1:.2%} ({r1 / r0 - 1:+.0%}), difference 95% {(r1 - r0 - 1.96 * s2):+.2%} .. {(r1 - r0 + 1.96 * s2):+.2%}")
for r in (1, 2, 3): print(f"  ratio {r}:1  {gift[(k.ratio == r) & (t == 1)].mean() if (k.ratio == r).any() else float('nan'):.3f} dollars per letter")

print("\n   limited budget: match offered to half of the donors")
p = t.mean(); psi = gift * t / p - gift * (1 - t) / (1 - p)   # unbiased per-person effect under randomisation
up = np.zeros(len(gift)); LG = dict(n_estimators=120, learning_rate=.03, num_leaves=7, min_child_samples=500, reg_lambda=20, verbose=-1, n_jobs=4, random_state=7)
for tr, te in StratifiedKFold(5, shuffle=True, random_state=3).split(Z, t * 2 + (gift > 0)):
    fit = lambda m: lgb.LGBMRegressor(objective="tweedie", tweedie_variance_power=1.4, **LG).fit(Z.iloc[tr][m[tr]], gift[tr][m[tr]]).predict(Z.iloc[te])
    up[te] = fit(t == 1) - fit(t == 0)
for n, s in {"MODEL (uplift)": up, "largest givers": Z["max"], "smallest givers": -Z["max"], "most recent": -Z.recency, "most gifts": Z.n}.items():
    m = top(s, .5, tie); v = psi * (m - .5); e = v.mean(); h = 1.96 * v.std(ddof=1) / len(v) ** .5
    print(f"  {n:18s} extra dollars per donor over a random half: {e:+.4f}, 95% {e - h:+.4f} .. {e + h:+.4f}" + ("   VERDICT B: " + ("PASS" if e - h > 0 else "NOT PROVEN") if n.startswith("MODEL") else ""))
print(round(time.time() - T0), "s")
