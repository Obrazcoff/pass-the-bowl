"""The list that is on the page: variant E of two_orgs.py, learned on two organisations. Put on the page on 22 Dec 2026
although it missed the pass mark of two_orgs.py: the model it replaced was much weaker at the second organisation.

Usage: train_list.py data/kdd98 data/karlan_list/AER_merged.dta
The only change against two_orgs.py: odd values are cut at fixed borders stored in the model, not at percentiles of the shelter's
own list, so a list of 30 people works too. Everything below scores exactly this version. Nothing is tuned here.
Order of the list = chance x amount x sqrt(largest gift / usual last gift of the list).
"""
import datetime as dt, json, random, sys, time
import numpy as np, pandas as pd
import two_orgs as T
from ledger import ledger_features
from sklearn.model_selection import StratifiedKFold
F = T.F; sys.stdout.reconfigure(encoding="utf-8"); T0 = time.time(); q = lambda a: 100 * np.percentile(a, [2.5, 97.5])
raw = T.load(*sys.argv[1:3]); D = {}
for k, (x, y, _) in raw.items(): keep = (x.recency.fillna(1) > 0).to_numpy() | (k != "kl"); D[k] = (x[keep].reset_index(drop=True), y[keep])
logs = lambda x: np.log1p(x[F].fillna(x[F].median()).clip(lower=0))
B = [logs(D[k][0]).quantile([.005, .995]) for k in ("kdd", "kl")]; lo, hi = np.minimum(B[0].iloc[0], B[1].iloc[0]).to_numpy(), np.maximum(B[0].iloc[1], B[1].iloc[1]).to_numpy()
Z = {k: np.clip(logs(x).to_numpy(), lo, hi) for k, (x, _) in D.items()}; Y = {k: y for k, (_, y) in D.items()}; X = {k: x for k, (x, _) in D.items()}


def order(m, z, x): c, a = T.predict(m, z); return c * a * np.sqrt(np.maximum(x["max"].fillna(1).to_numpy(), .01))


m = T.fit([(Z["kdd"], Y["kdd"]), (Z["kl"], Y["kl"])]); score = {"val": [order(m, Z["val"], X["val"])], "kl": []}
for s in range(1, 7):
    e = np.zeros(len(Y["kl"]))
    for a, b in StratifiedKFold(5, shuffle=True, random_state=s).split(e, Y["kl"] > 0):
        e[b] = pd.Series(order(T.fit([(Z["kdd"], Y["kdd"]), (Z["kl"][a], Y["kl"][a])]), Z["kl"][b], X["kl"].iloc[b])).rank(pct=True)
    score["kl"].append(e)
S20, W = {}, {}
for k, name in (("val", "FIRST organisation, 96,367 donors never used for learning"), ("kl", "SECOND organisation, 49,045 donors, each scored by a model that had not seen them")):
    y, r = Y[k], T.rules(X[k]); r = {n: r[n] for n in ("largest gift ever", "most recent", "RFM score")}; print("\n" + name)
    for c in (.2, .1):
        i = np.mean([T.inside(s, c) for s in score[k]], 0); print(f"  top {c:.0%}: list {(i * y).sum() / y.sum():.1%}", end="")
        for n, v in r.items():
            d = (i - T.inside(v, c)) * y; bo = T.boot(d, y, seed=5 if k == "val" else 6); l, h = q(bo); S20[k, c, n] = (d.sum() / y.sum(), bo); print(f" | {n} {T.share(v, y, c):.1%} ({100 * d.sum() / y.sum():+.1f}, 95% {l:+.1f} .. {h:+.1f})", end="")
        print()
    g = np.random.default_rng(11); V = {"list": None, "largest gift ever": r["largest gift ever"].fillna(-1).to_numpy(), "most recent": r["most recent"].fillna(-999).to_numpy(), "random": 0}; M = {n: [] for n in V}
    for j in range(4000):
        i = g.integers(0, len(y), 1000); t = g.random(1000) * 1e-9
        for n, v in V.items(): u = score[k][j % len(score[k])] if v is None else v; M[n].append(y[i[np.argpartition(-((0 if n == "random" else u[i]) + t), 200)[:200]]].sum())
    print("  small shelter, 1000 donors, 200 letters, 4000 repeats:", " | ".join(f"{n} ${np.mean(v):.1f}" for n, v in M.items())); L = np.array(M["list"])
    print("  list collects more (ties count half):", " | ".join(f"than {n} {((L > np.array(v)) + .5 * (L == np.array(v))).mean():.0%}" for n, v in M.items() if n != "list")); W[k] = M
for n in ("largest gift ever", "most recent", "RFM score"):
    e = (S20["val", .2, n][1] + S20["kl", .2, n][1]) / 2; l, h = q(e); print(f"mean of both at 20%, list minus {n}: {50 * (S20['val', .2, n][0] + S20['kl', .2, n][0]):+.1f}, 95% {l:+.1f} .. {h:+.1f}")

f = lambda v: [float(f"{x:.8g}") for x in v]                                    # the last input is the organisation's level: a new shelter gets 0
# gifts were learned in dollars; the page needs them in "usual last gifts" of the list: take out both organisations' own scale (same order)
shift = np.mean([np.log(raw[k][0].attrs["usual"]) for k in ("kdd", "kl")]); m["a"][-1] -= shift
part = lambda w: {"mean": f(m["mu"][:5]), "scale": f(m["sd"][:5]), "coef": f(w[:5]), "bias": float(w[-1] - w[5] * m["mu"][5] / m["sd"][5])}
OUT = {"features": F, "log": [True] * 5, "money": [c in ("max", "last") for c in F], "lo": f(lo), "hi": f(hi), "boost": .5, "chance": part(m["p"]), "amount": part(m["a"])}
root = __file__.replace("\\", "/").rsplit("/src/", 1)[0]
open(root + "/app/model.js", "w", encoding="utf-8", newline="\n").write(
    "// Made by src/train_list.py. Weights only, no donor data. Learned from 144,457 past donors of two US organisations (KDD Cup 1998; Karlan and List 2007).\n"
    "(function(g){g.MODEL=" + json.dumps(OUT) + ";if(typeof module!=='undefined')module.exports=g.MODEL})(typeof window!=='undefined'?window:globalThis);\n")
P = json.load(open(root + "/src/old/parity_kdd_only.json")); today = dt.date.fromisoformat(P["today"]); led = {}   # the same 300 made-up donors
for k, d, a in P["rows"]: led.setdefault(k, []).append((dt.date.fromisoformat(d), a))
G = pd.DataFrame([ledger_features(v, today) for v in led.values()], index=list(led))[F].astype(float); sl = G["last"].median(); g = G.copy(); g[["max", "last"]] /= sl
c, a = T.predict(m, np.clip(logs(g).to_numpy(), lo, hi)); w = c * a * np.sqrt(g["max"].to_numpy()) * sl
json.dump({"today": P["today"], "median_last": float(sl), "rows": P["rows"], "expect": {k: {**{n: float(G.loc[k, n]) for n in F}, "chance": float(c[i]), "amount": float(a[i] * sl), "worth": float(w[i])} for i, k in enumerate(led)}}, open(root + "/app/test/parity.json", "w"))
print("\nusual last gift, $:", {k: raw[k][0].attrs["usual"] for k in ("kdd", "kl")}); print("weights", {n: (round(m["p"][i], 2), round(m["a"][i], 2)) for i, n in enumerate(F)}, "(chance, amount) | borders", {n: (round(float(np.expm1(l)), 2), round(float(np.expm1(h)), 2)) for n, l, h in zip(F, lo, hi)}); print(round(time.time() - T0), "s")
