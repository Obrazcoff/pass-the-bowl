"""How visible is the gain for a small shelter? Draw many random 1,000-donor lists from the KDD validation
file, contact 200 of them, compare the simple model (logistic x amount, the one that would ship) with the
rule picked in kdd_check.py. Loading code is taken from kdd_check.py, everything above its CV section."""
import sys
exec(open(__file__.replace("small_shelter", "kdd_check"), encoding="utf-8").read().split("\ncv = {}")[0])
g = yl > 0; a, b = lin(fl), lin(fv)
am = make_pipeline(StandardScaler(), Ridge(10)).fit(a[g], np.log(yl[g]))
m = make_pipeline(StandardScaler(), LogisticRegression(C=.1, max_iter=500)).fit(a, g).predict_proba(b)[:, 1] * np.exp(am.predict(b))
R = {k: np.nan_to_num(v.to_numpy(float), nan=-1e9) for k, v in rules(fv).items()}; r = np.random.default_rng(11)
for size in (1000, 5000):
    S = {"model": [], "dollars per month": [], "largest last gift": [], "most recent": [], "random": []}
    for _ in range(3000 if size == 1000 else 1500):
        i = r.integers(0, len(yv), size); n = size // 5
        for k in S:
            s = m[i] if k == "model" else r.random(size) if k == "random" else R[k][i]
            S[k].append(yv[i[np.argpartition(-s, n)[:n]]].sum())
    S = {k: np.array(v) for k, v in S.items()}
    print(f"\nlist of {size}, contact {size // 5}: dollars collected per mailing (mean)")
    for k, v in S.items(): print(f"  {k:20s} ${v.mean():6.1f}   model collects more in {np.mean(S['model'] > v):.0%} of lists")
