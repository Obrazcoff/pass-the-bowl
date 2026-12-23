"""Follow-up to match_check.py, written AFTER seeing its result. Exploratory: it can weaken a claim, never upgrade a verdict."""
import sys, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np, pandas as pd, lightgbm as lgb
from sklearn.model_selection import StratifiedKFold
sys.stdout.reconfigure(encoding="utf-8"); T0 = time.time()
k = pd.read_stata(sys.argv[1], convert_categoricals=False)
g, t = k.amount.to_numpy(float), k.treatment.to_numpy(int); gave = g > 0

print("1. LEAK: is the current gift already inside the 'past' columns?")
print("   givers whose gift is above their 'highest previous gift':", int((g > k.hpa)[gave].sum()), "of", int(gave.sum()))
print("   months since last gift = 0: givers", round((k.mrm2 == 0)[gave].mean(), 4), "others", round((k.mrm2 == 0)[~gave].mean(), 4))
print("   donors with zero past gifts:", int((k.freq == 0).sum()), "| zero highest gift:", int((k.hpa == 0).sum()))

print("2. BALANCE of the random groups (match vs none)")
print(k.groupby("treatment")[["mrm2", "freq", "hpa", "years"]].mean().round(2).to_string())

print("3. OUR OFFER is 1:1 only, against no match")
a, b = g[(t == 1) & (k.ratio == 1)], g[t == 0]
def ci(x, y): d = x.mean() - y.mean(); s = 1.96 * (x.var(ddof=1) / len(x) + y.var(ddof=1) / len(y)) ** .5; return d, d - s, d + s
print("   dollars per letter %.3f vs %.3f: %+.3f, 95%% %+.3f .. %+.3f" % (a.mean(), b.mean(), *ci(a, b)))
print("   share who gave %.2f%% vs %.2f%%: %+.2f pp, 95%% %+.2f .. %+.2f" % (100 * (a > 0).mean(), 100 * (b > 0).mean(), *[100 * v for v in ci((a > 0) * 1., (b > 0) * 1.)]))

print("4. WHO GETS THE MATCH: 20 other random splits, same model")
Z = pd.DataFrame({"recency": k.mrm2, "n": k.freq, "max": k.hpa, "tenure": k.years * 12 + 6}).astype(float)
P = dict(objective="tweedie", tweedie_variance_power=1.4, n_estimators=120, learning_rate=.03, num_leaves=7, min_child_samples=500, reg_lambda=20, verbose=-1, n_jobs=1)
p = t.mean(); psi = g * t / p - g * (1 - t) / (1 - p); tie = np.random.default_rng(2).random(len(g))
def run(seed, tt=t):
    pp = g * tt / p - g * (1 - tt) / (1 - p); up = np.zeros(len(g))
    for tr, te in StratifiedKFold(5, shuffle=True, random_state=seed).split(Z, tt * 2 + gave):
        f = lambda m: lgb.LGBMRegressor(random_state=seed, **P).fit(Z.iloc[tr][m[tr]], g[tr][m[tr]]).predict(Z.iloc[te])
        up[te] = f(tt == 1) - f(tt == 0)
    m = np.zeros(len(g), bool); m[np.lexsort((tie, -up))[:len(g) // 2]] = True
    v = pp * (m - .5); return v.mean(), v.mean() - 1.96 * v.std(ddof=1) / len(v) ** .5
with ThreadPoolExecutor(4) as ex: r = np.array(list(ex.map(run, range(100, 120))))
print(f"   gain over a random half: median {np.median(r[:, 0]):+.4f}, range {r[:, 0].min():+.4f} .. {r[:, 0].max():+.4f}; splits where the interval clears zero: {(r[:, 1] > 0).sum()} of 20")
se = (psi * .5).std(ddof=1) / len(g) ** .5
print(f"   smallest gain this experiment could reliably see (80% power): {2.8 * se:.3f} dollars per donor; the whole average effect of a match is {a.mean() * 0 + g[t == 1].mean() - g[t == 0].mean():.3f}")
print(round(time.time() - T0), "s")

print("5. IS '0 months' SUSPICIOUS? share who gave, by months since last gift")
print("  ", "  ".join(f"{m}: {gave[k.mrm2 == m].mean():.1%} ({int((k.mrm2 == m).sum())})" for m in range(0, 13)))
