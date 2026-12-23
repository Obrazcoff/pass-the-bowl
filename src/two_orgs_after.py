"""After two_orgs.py failed its thresholds. EXPLORATORY: written after seeing that result, decides nothing by itself.
1. The model that is on the page now (weights kept in src/old/model_kdd_only.js) against "largest gift ever" on KDD validation.
2. A small shelter: 1000 donors, 200 letters, the same simulation as train_ship.py, with that rule added.
3. Karlan-List: list E (both organisations + largest gift) against list A (KDD only, closest relative of the page's model).
"""
import json, pickle, re, sys, time
import numpy as np, pandas as pd
import two_orgs as T
from sklearn.model_selection import StratifiedKFold
sys.stdout.reconfigure(encoding="utf-8"); T0 = time.time(); KDD, KL = sys.argv[1:3]; q = lambda a: 100 * np.percentile(a, [2.5, 97.5])
RD, RA = [f"RDATE_{i}" for i in range(3, 25)], [f"RAMNT_{i}" for i in range(3, 25)]
M = json.loads(re.search(r"g\.MODEL=(\{.*\});if", open("src/old/model_kdd_only.js", encoding="utf-8").read()).group(1))


def page_model():
    v = pd.read_csv(f"{KDD}/cup98val.zip", usecols=["CONTROLN", "LASTDATE", "FISTDATE", "NGIFTALL", "RAMNTALL", "AVGGIFT", "MAXRAMNT", "LASTGIFT"] + RD + RA)
    y = v[["CONTROLN"]].merge(pd.read_csv(f"{KDD}/valtargt.txt"), on="CONTROLN", how="left").TARGET_D.to_numpy(float)
    got = np.column_stack([(T.ago(v[d]) <= 24) * pd.to_numeric(v[a], errors="coerce").fillna(0) for d, a in zip(RD, RA)])
    f = pd.DataFrame({"recency": T.ago(v.LASTDATE), "tenure": T.ago(v.FISTDATE), "n": v.NGIFTALL, "n24": (got > 0).sum(1), "sum24": got.sum(1), "avg": v.AVGGIFT, "last": v.LASTGIFT}).astype(float)
    pm = (v.RAMNTALL / f.tenure.clip(lower=6)).to_numpy(float); s = f["last"].median(); a, b = M["chance"]["bias"], M["amount"]["bias"]
    for i, c in enumerate(M["features"]):
        x = f[c] / s if M["money"][i] else f[c]; x = np.log1p(x.clip(lower=0)) if M["log"][i] else x; x = x.fillna(M["median"][i]).clip(M["lo"][i], M["hi"][i])
        a = a + M["chance"]["coef"][i] * (x - M["chance"]["mean"][i]) / M["chance"]["scale"][i]; b = b + M["amount"]["coef"][i] * (x - M["amount"]["mean"][i]) / M["amount"]["scale"][i]
    return (np.exp(b) / (1 + np.exp(-a))).to_numpy(), v.MAXRAMNT.to_numpy(float), pm, f, y


sc, mx, pm, f, y = page_model(); print("1. page's model on KDD validation (should be 30.9% / 27.9%):", f"{T.share(sc, y, .2):.1%} / {T.share(pm, y, .2):.1%}")
for k in (.1, .2):
    d = (T.inside(sc, k) - T.inside(mx, k)) * y; lo, hi = q(T.boot(d, y)); print(f"   top {k:.0%}: model {T.share(sc, y, k):.1%}, largest gift ever {T.share(mx, y, k):.1%}, difference {100 * d.sum() / y.sum():+.1f} points, 95% {lo:+.1f} .. {hi:+.1f}")
print("2. small shelter, 1000 donors, 200 letters, 3000 repeats")
r = np.random.default_rng(11); V = {"model": sc, "largest gift ever": mx, "dollars per month": np.nan_to_num(pm, nan=-1e9), "most recent": -f.recency.fillna(999).to_numpy(), "random": None}; S = {k: [] for k in V}
for _ in range(3000):
    i = r.integers(0, len(y), 1000); t = r.random(1000) * 1e-9
    for k, v in V.items(): S[k].append(y[i[np.argpartition(-(t if v is None else v[i] + t), 200)[:200]]].sum())
for k, v in S.items(): print(f"   {k:20s} ${np.mean(v):6.1f}   model collects more in {np.mean(np.array(S['model']) > v):.0%}")
D = T.prepare(T.load(KDD, KL)); kdd, kl, yk = D["kdd"], D["kl"], D["kl"][1]; dif = []; got = {"A": [], "E": []}
A = T.expected(T.train("A", kdd, kl), kl[0]["B"], kl[2], "A"); ia = T.inside(A, .2)
for s in range(1, 7):
    e = np.zeros(len(yk))
    for a, b in StratifiedKFold(5, shuffle=True, random_state=s).split(yk, yk > 0): te = T.cut(kl, b); e[b] = pd.Series(T.expected(T.train("E", kdd, T.cut(kl, a)), te[0]["B"], te[2], "E")).rank(pct=True)
    dif.append(T.inside(e, .2) - ia); got["E"].append(T.share(e, yk, .2))
d = np.mean(dif, 0) * yk; lo, hi = q(T.boot(d, yk)); print(f"3. Karlan-List at 20%: KDD-only list {T.share(A, yk, .2):.1%}, list E {np.mean(got['E']):.1%}, difference {100 * d.sum() / yk.sum():+.1f} points, 95% {lo:+.1f} .. {hi:+.1f}")
d = (ia - T.inside(kl[2]["max"], .2)) * yk; lo, hi = q(T.boot(d, yk)); print(f"   KDD-only list minus largest gift ever: {100 * d.sum() / yk.sum():+.1f} points, 95% {lo:+.1f} .. {hi:+.1f}")
print(round(time.time() - T0), "s")
