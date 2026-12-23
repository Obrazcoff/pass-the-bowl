"""REPLACED on 22 Dec 2026 by train_list.py. Kept for the record; `export` would overwrite the page's model.

Train the browser model (feature set picked by ship_cv.py), score it, export app/model.js and a parity test.

Usage: train_ship.py data/kdd98 export | interval | small     (three independent parts, can run side by side)
The validation file was already used by kdd_check.py; here it only describes the model that ships, nothing is tuned on it.
"""
import datetime as dt, math, random
src = open(__file__.replace("train_ship", "ship_cv"), encoding="utf-8").read()
exec(src.split('\nif __name__ == "__main__":')[0].replace('"ship_cv"', '"train_ship"'))
PART = sys.argv[2]; cols = SETS["7"]
xl, s = scaled(fl); m = fit(xl, yl / s, cols); xv, _ = scaled(fv); sc = score(m, xv, cols)
rule = rules(fv)["dollars per month"].to_numpy(float)
if PART == "interval":
    exec("def boot" + open(__file__.replace("train_ship", "kdd_check"), encoding="utf-8").read().split("def boot")[1].split("\nres = {}")[0])
    for k in (.1, .2):
        d, lo, hi = boot(sc, rule, k)
        print(f"top {k:.0%}: model {share(sc, yv, k, tv):.1%}, rule {share(rule, yv, k, tv):.1%}, difference {d:+.1%} (95% {lo:+.1%} .. {hi:+.1%})")
if PART == "small":
    r = np.random.default_rng(11); S = {k: [] for k in ("model", "rule", "largest last gift", "most recent", "random")}
    V = {"model": sc, "rule": np.nan_to_num(rule, nan=-1e9), "largest last gift": fv["last"].fillna(-1).to_numpy(), "most recent": -fv.recency.fillna(999).to_numpy()}
    for _ in range(3000):
        i = r.integers(0, len(yv), 1000)
        for k in S:
            v = r.random(1000) if k == "random" else V[k][i]; S[k].append(yv[i[np.argpartition(-v, 200)[:200]]].sum())
    for k, v in S.items(): print(f"  {k:18s} ${np.mean(v):6.1f}  model collects more in {np.mean(np.array(S['model']) > v):.0%}")
if PART == "export":
    from ledger import ledger_features
    p, a, lo, hi, med = m
    f = lambda v: [float(f"{x:.8g}") for x in v]
    M = {"features": cols, "log": [c != "recency" for c in cols], "money": [c in MONEY for c in cols], "median": f(med), "lo": f(lo), "hi": f(hi)}
    for name, q in (("chance", p), ("amount", a)):
        ss, lm = q[0], q[1]; M[name] = {"mean": f(ss.mean_), "scale": f(ss.scale_), "coef": f(np.ravel(lm.coef_)), "bias": float(np.ravel(lm.intercept_)[0])}
    root = __file__.replace("\\", "/").rsplit("/src/", 1)[0]
    open(root + "/app/model.js", "w", encoding="utf-8", newline="\n").write(
        "// Made by src/train_ship.py. Weights only, no donor data. Learned from 95,412 past donors of one US organisation (KDD Cup 1998).\n"
        "(function(g){g.MODEL=" + json.dumps(M) + ";if(typeof module!=='undefined')module.exports=g.MODEL})(typeof window!=='undefined'?window:globalThis);\n")
    R = random.Random(4); today = dt.date(2026, 12, 22); led = {}
    for i in range(300):
        base = R.choice([10, 20, 30, 50, 50, 100, 250])
        led[f"p{i}"] = [((today - dt.timedelta(days=R.randint(0, 2600))), round(base * R.choice([.5, 1, 1, 1, 2]) + R.choice([0, 0, .5]), 2)) for _ in range(min(60, 1 + int(R.expovariate(.4))))]
    # one gift per day per person, so "last gift" is never ambiguous
    led = {k: sorted({d: x for d, x in v}.items()) for k, v in led.items()}
    F = pd.DataFrame([ledger_features(v, today) for v in led.values()], index=list(led)); sl = F["last"].median()
    G = F.copy(); G[["sum24", "avg", "last"]] /= sl
    z = prep(G, cols, lo, hi, med)[0]; ch = p.predict_proba(z)[:, 1]; am = np.exp(a.predict(z)) * sl
    json.dump({"today": str(today), "median_last": float(sl), "rows": [[k, str(d), x] for k, v in led.items() for d, x in v],
               "expect": {k: {**{c: float(F.loc[k, c]) for c in cols}, "chance": float(ch[i]), "amount": float(am[i])} for i, k in enumerate(led)}},
              open(root + "/app/test/parity.json", "w"))
    print("scale", s); print(pd.DataFrame({"chance": M["chance"]["coef"], "amount": M["amount"]["coef"]}, index=cols).round(3).to_string())
    print("clip range", {c: (round(l if c == "recency" else math.expm1(l), 2), round(h if c == "recency" else math.expm1(h), 2)) for c, l, h in zip(cols, M["lo"], M["hi"])})
    print("chance on validation: mean", round(p.predict_proba(prep(xv, cols, lo, hi, med)[0])[:, 1].mean(), 4), "observed", round((yv > 0).mean(), 4))
