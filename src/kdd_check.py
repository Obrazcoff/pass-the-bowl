"""Does a model beat simple rules at choosing which past donors to contact?

Written BEFORE looking at any result (22 Dec 2026):
- Data: KDD Cup 1998 (a national veterans organisation, one renewal mailing, 191,779 lapsed donors).
- Only fields any shelter can compute from its own list of gifts (dates and amounts).
- Everything is chosen on the learning file with 5-fold CV. The validation file is scored once.
- Main metric: share of all donated dollars collected when only the top 20% of donors are contacted
  ("list of the week"). Also reported: top 10% and the official contest profit at $0.68 per letter.
- PASS if the model beats the best simple rule (picked on the learning file) at 20% on the validation
  file and the 95% paired bootstrap interval of the difference is above zero.
"""
import json, sys, time
import numpy as np, pandas as pd, lightgbm as lgb
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

sys.stdout.reconfigure(encoding="utf-8")
T0 = time.time(); D = sys.argv[1]; COST = 0.68
RD = [f"RDATE_{i}" for i in range(3, 25)]; RA = [f"RAMNT_{i}" for i in range(3, 25)]
COLS = ["CONTROLN", "LASTDATE", "FISTDATE", "NEXTDATE", "NGIFTALL", "RAMNTALL", "AVGGIFT", "MINRAMNT",
        "MAXRAMNT", "LASTGIFT"] + RD + RA
NOW = 97 * 12 + 6


def months_ago(s):
    s = pd.to_numeric(s, errors="coerce"); s = s.where(s > 0)
    return NOW - ((s // 100) * 12 + s % 100)


def features(d):
    f = pd.DataFrame(index=d.index)
    f["recency"] = months_ago(d.LASTDATE); f["tenure"] = months_ago(d.FISTDATE)
    f["gap12"] = f.tenure - months_ago(d.NEXTDATE)
    for a, b in dict(n="NGIFTALL", total="RAMNTALL", avg="AVGGIFT", min="MINRAMNT", max="MAXRAMNT", last="LASTGIFT").items():
        f[a] = pd.to_numeric(d[b], errors="coerce")
    ago = np.column_stack([months_ago(d[c]) for c in RD]); amt = d[RA].apply(pd.to_numeric, errors="coerce").to_numpy(float)
    got = np.nan_to_num(amt) * (ago <= 24)
    f["n24"] = (got > 0).sum(1); f["sum24"] = got.sum(1)
    f["last_vs_avg"] = f["last"] / f.avg.clip(lower=.5); f["per_month"] = f.total / f.tenure.clip(lower=6)
    return f


def rules(f):
    q = lambda s: s.rank(pct=True)
    return {"most recent": -f.recency, "most gifts": f.n, "largest last gift": f["last"], "largest gift ever": f["max"],
            "largest total": f.total, "largest average": f.avg, "RFM score": q(-f.recency) + q(f.n) + q(f["last"]),
            "dollars per month": f.per_month, "frequency x last gift": f.n / f.tenure.clip(lower=6) * f["last"]}


def lin(f):
    x = f.copy()
    for c in ("n", "total", "avg", "min", "max", "last", "sum24", "last_vs_avg", "per_month", "tenure"):
        x[c] = np.log1p(x[c].clip(lower=0))
    return x.fillna(x.median())


LG = dict(n_estimators=250, learning_rate=.03, num_leaves=15, min_child_samples=300, subsample=.8, subsample_freq=1,
          colsample_bytree=.7, reg_lambda=10, verbose=-1, n_jobs=4, random_state=7)


def fit_predict(xtr, ytr, xte):
    g = ytr > 0; ltr, lte = lin(xtr), lin(xte)
    am = make_pipeline(StandardScaler(), Ridge(10)).fit(ltr[g], np.log(ytr[g]))
    smear = ytr[g].mean() / np.exp(am.predict(ltr[g])).mean(); a = np.exp(am.predict(lte)) * smear
    p1 = make_pipeline(StandardScaler(), LogisticRegression(C=.1, max_iter=500)).fit(ltr, g).predict_proba(lte)[:, 1]
    p2 = lgb.LGBMClassifier(**LG).fit(xtr, g).predict_proba(xte)[:, 1]
    tw = lgb.LGBMRegressor(objective="tweedie", tweedie_variance_power=1.4, **LG).fit(xtr, ytr).predict(xte)
    return {"logistic x amount": p1 * a, "boosting x amount": p2 * a, "boosting tweedie": tw, "average of three": (p1 * a + p2 * a + tw) / 3}


def share(score, y, k, tie):
    n = int(len(y) * k); o = np.lexsort((tie, -np.nan_to_num(np.asarray(score, float), nan=-1e9)))
    return y[o[:n]].sum() / y.sum()


def load(p): return pd.read_csv(p, usecols=COLS, low_memory=False)


L = pd.read_csv(f"{D}/cup98lrn.zip", usecols=COLS + ["TARGET_D"], low_memory=False)
V = load(f"{D}/cup98val.zip").merge(pd.read_csv(f"{D}/valtargt.txt"), on="CONTROLN", how="left", validate="1:1")
fl, fv, yl, yv = features(L), features(V), L.TARGET_D.to_numpy(float), V.TARGET_D.to_numpy(float)
assert not np.isnan(yv).any() and len(V) == 96367 and len(L) == 95412
print("loaded", round(time.time() - T0), "s; mail-all profit on validation", round((yv - COST).sum(), 2))
rng = np.random.default_rng(1); tl, tv = rng.random(len(yl)), rng.random(len(yv))

cv = {}
for tr, te in StratifiedKFold(5, shuffle=True, random_state=3).split(fl, yl > 0):
    s = fit_predict(fl.iloc[tr], yl[tr], fl.iloc[te]); s.update({k: v.to_numpy()for k, v in rules(fl.iloc[te]).items()})
    for k, v in s.items(): cv.setdefault(k, []).append([share(v, yl[te], q, tl[te]) for q in (.1, .2)])
cv = {k: np.mean(v, 0) for k, v in cv.items()}
R = list(rules(fl.iloc[:10])); M = [k for k in cv if k not in R]
br, bm = max(R, key=lambda k: cv[k][1]), max(M, key=lambda k: cv[k][1])
print("\nlearning file, 5-fold CV: share of dollars from top 10% / 20%")
for k, v in sorted(cv.items(), key=lambda t: -t[1][1]): print(f"  {k:24s} {v[0]:.1%}  {v[1]:.1%}")
print("picked rule:", br, "| picked model:", bm, "|", round(time.time() - T0), "s")

sv = fit_predict(fl, yl, fv); rv = {k: v.to_numpy() for k, v in rules(fv).items()}; allv = {**rv, **sv}
print("\nvalidation file (scored once): top 10% / 20%")
for k, v in sorted(allv.items(), key=lambda t: -share(t[1], yv, .2, tv)):
    print(f"  {k:24s} {share(v, yv, .1, tv):.1%}  {share(v, yv, .2, tv):.1%}")
prof = {k: float((yv - COST)[v > COST].sum()) for k, v in sv.items()}
print("\nofficial profit (contact if predicted gift > $0.68):", {k: round(v) for k, v in prof.items()}, "| mail all 10560 | 1998 winner 14712")


def boot(a, b, k, B=1000):
    pick = lambda s: np.isin(np.arange(len(yv)), np.lexsort((tv, -np.nan_to_num(s, nan=-1e9)))[:int(len(yv) * k)])
    d = (pick(a).astype(float) - pick(b)) * yv; nz = np.flatnonzero(yv); r = np.random.default_rng(5); out = []
    for _ in range(B):
        w = r.poisson(1, len(nz)); out.append((d[nz] * w).sum() / (yv[nz] * w).sum())
    return d.sum() / yv.sum(), *np.percentile(out, [2.5, 97.5])


res = {}
for k in (.1, .2):
    m, lo, hi = boot(sv[bm], rv[br], k); res[k] = (m, lo, hi)
    print(f"model minus rule at top {k:.0%}: {m:+.1%} of dollars, 95% interval {lo:+.1%} .. {hi:+.1%}")
print("VERDICT:", "PASS" if res[.2][1] > 0 else "NOT PROVEN", "|", round(time.time() - T0), "s")
