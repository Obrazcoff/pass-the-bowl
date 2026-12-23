"""Which small model goes into the browser? Decided on the LEARNING file only (5-fold CV).

Written before looking at results (22 Dec 2026):
- Amounts are divided by the list's own median last gift, so ringgit and 1997 dollars look alike.
- Every feature is clipped to the 0.5-99.5% range seen in training, so odd donors cannot explode the score.
- Pick the SMALLEST feature set whose CV share of dollars at 20% is within 0.3 points of the best set.
"""
import sys, warnings
warnings.filterwarnings("ignore")
src = open(__file__.replace("ship_cv", "kdd_check"), encoding="utf-8").read()
exec(src.split("\ncv = {}")[0])
MONEY = ["total", "avg", "min", "max", "last", "sum24", "per_month"]
SETS = {"all 13": list(fl.columns), "7": ["recency", "tenure", "n", "n24", "sum24", "avg", "last"],
        "5": ["recency", "n", "n24", "avg", "last"], "4": ["recency", "n", "n24", "last"],
        "4a": ["recency", "n", "n24", "avg"], "3": ["recency", "n", "avg"]}


def scaled(f):
    x = f.copy(); s = x["last"].median(); x[MONEY] = x[MONEY] / s
    return x, s


def prep(x, cols, lo=None, hi=None, med=None):
    z = x[cols].copy()
    for c in cols:
        if c not in ("recency", "gap12"): z[c] = np.log1p(z[c].clip(lower=0))
    if lo is None: med = z.median(); z = z.fillna(med); lo, hi = z.quantile(.005), z.quantile(.995)
    return z.fillna(med).clip(lo, hi, axis=1), lo, hi, med


def fit(x, y, cols):
    z, lo, hi, med = prep(x, cols); g = y > 0
    p = make_pipeline(StandardScaler(), LogisticRegression(C=.1, max_iter=500)).fit(z, g)
    a = make_pipeline(StandardScaler(), Ridge(10)).fit(z[g], np.log(y[g]))
    return p, a, lo, hi, med


def score(m, x, cols):
    p, a, lo, hi, med = m; z = prep(x, cols, lo, hi, med)[0]
    return p.predict_proba(z)[:, 1] * np.exp(a.predict(z))


if __name__ == "__main__":
    xl, s = scaled(fl); print("median last gift, $:", s, "| responders", f"{(yl > 0).mean():.2%}")
    print(fl.quantile([0, .005, .05, .5, .95, .995, 1]).round(1).T.to_string())
    folds = list(StratifiedKFold(5, shuffle=True, random_state=3).split(fl, yl > 0)); out = {}
    for k, cols in SETS.items():
        v = [[share(score(fit(xl.iloc[tr], yl[tr] / s, cols), xl.iloc[te], cols), yl[te], q, tl[te]) for q in (.1, .2)] for tr, te in folds]
        out[k] = np.mean(v, 0); print(f"{k:8s} top 10% {out[k][0]:.1%}  top 20% {out[k][1]:.2%}", flush=True)
    best = max(v[1] for v in out.values()); ok = [k for k in SETS if out[k][1] >= best - .003]
    print("picked:", min(ok, key=lambda k: (len(SETS[k]), -out[k][1])), "|", round(time.time() - T0), "s")
