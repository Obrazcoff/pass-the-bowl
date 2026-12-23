"""One list that holds on two organisations: KDD Cup 1998 and Karlan-List 2007.

WRITTEN BEFORE THE FIRST RUN (22 Dec 2026). Known by then, from match_check.py: on Karlan-List "largest gift ever"
takes 61.4% of dollars at 20%, the old transfer model 59.5%. So the idea to mix that rule in comes from seen data;
everything below is arranged so that this cannot flatter the result.

Facts used (all computable from any shelter's table, all present in both files): months since last gift, months since
first gift, number of gifts, largest gift, last gift. Money is divided by the list's own median last gift.
(The old transfer check used raw dollars. The page never did. That was a flaw of the check.)
Karlan-List donors with "0 months since last gift" are left out: the new gift may already be inside that column.

Candidates, simplest first:
  A  learned on KDD only                      B  learned on both, each organisation weighs the same
  D  B times (largest gift)^0.25              E  B times (largest gift)^0.5
  F  like B, but every fact is a percentile inside its own list
  C  B plus bends (recent / old donors behave differently, very large gifts)
Choice: highest mean over the two organisations of "share of dollars from the top 20%" in cross-validation;
within 0.3 points of the best, the simplest wins.

Scoring:
  KDD          final model (learned on the KDD learning file + all Karlan-List) scored once on the 96,367 validation donors.
  Karlan-List  nested cross-fitting: the choice AND the learning never see the donors being scored. 6 random splits, averaged.
Opponents: the best simple rule of EACH organisation (KDD: dollars per month, Karlan-List: largest gift ever).

VERDICT 1 "holds on both":  KDD difference has its 95% interval above 0, and on Karlan-List the difference is >= 0
                            with the lower end above -2 points.
VERDICT 2 "better than any single rule": mean over the two organisations of (model - rule) has its 95% interval above 0
                            for EVERY simple rule that both files allow.
SHIP the new model if KDD validation share >= 30.4% (the page's model has 30.9%) and the Karlan-List difference is >= 0.
Otherwise the page keeps its model and we report both results.
Also shown, not used for any decision: top 10%, transfer in both directions, donors resting < 3 months removed.
"""
import os, pickle, tempfile
for v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"): os.environ[v] = "1"
import sys, time, warnings
import numpy as np, pandas as pd
from concurrent.futures import ProcessPoolExecutor
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.model_selection import StratifiedKFold
warnings.filterwarnings("ignore")
F = ["recency", "tenure", "n", "max", "last"]; ORDER = "ABDEFC"; NOW = 97 * 12 + 6


def ago(s): s = pd.to_numeric(s, errors="coerce"); s = s.where(s > 0); return NOW - ((s // 100) * 12 + s % 100)


def load(kdd, kl):
    use = ["CONTROLN", "LASTDATE", "FISTDATE", "NGIFTALL", "MAXRAMNT", "LASTGIFT", "RAMNTALL"]; out = {}
    l = pd.read_csv(f"{kdd}/cup98lrn.zip", usecols=use + ["TARGET_D"], low_memory=True)
    v = pd.read_csv(f"{kdd}/cup98val.zip", usecols=use, low_memory=True).merge(pd.read_csv(f"{kdd}/valtargt.txt"), on="CONTROLN", how="left", validate="1:1")
    for k, d in (("kdd", l), ("val", v)):
        x = pd.DataFrame({"recency": ago(d.LASTDATE), "tenure": ago(d.FISTDATE), "n": d.NGIFTALL, "max": d.MAXRAMNT, "last": d.LASTGIFT}).astype(float)
        out[k] = (x, d.TARGET_D.to_numpy(float), (d.RAMNTALL / x.tenure.clip(lower=6)).to_numpy(float))
    k = pd.read_stata(kl, convert_categoricals=False)
    x = pd.DataFrame({"recency": k.mrm2, "tenure": np.maximum(k.years * 12 + 6, k.mrm2), "n": k.freq, "max": k.hpa, "last": k.amount - k.amountchange}).astype(float)
    out["kl"] = (x, k.amount.to_numpy(float), None)
    for q, (x, y, r) in out.items():
        x["last"] = np.minimum(x["last"], x["max"]); s = x["last"].median(); x[["max", "last"]] /= s; x.attrs["usual"] = float(s)   # one record says last gift $200,412, highest $100
    return out


def shape(x, kind):
    """Facts -> model inputs. Uses only the list itself, never who gave."""
    x = x.fillna(x.median())
    if kind == "F": return (x.rank(pct=True) - .5).to_numpy() * 3.46
    z = np.log1p(x.clip(lower=0)); z = z.clip(z.quantile(.005), z.quantile(.995), axis=1)
    if kind == "C":
        r = x.recency.clip(0, 60)
        z = z.assign(r12=(r - 12).clip(lower=0) / 12, r24=(r - 24).clip(lower=0) / 12, last2=z["last"] ** 2, one=(x.n <= 1).astype(float))
    return z.to_numpy()


def fit(parts):
    """parts: list of (inputs, gifts), one per organisation; each organisation gets the same total weight and its own level."""
    X = np.vstack([np.column_stack([z, np.full(len(z), i - (len(parts) - 1) / 2)]) for i, (z, _) in enumerate(parts)])
    y = np.concatenate([y for _, y in parts]); g = y > 0; o = np.concatenate([np.full(len(y), i) for i, (_, y) in enumerate(parts)])
    w = np.select([o == i for i in range(len(parts))], [len(y) / len(parts) / (o == i).sum() for i in range(len(parts))])
    wg = np.select([o == i for i in range(len(parts))], [g.sum() / len(parts) / (g & (o == i)).sum() for i in range(len(parts))])[g]
    mu, sd = np.average(X, 0, w), None; sd = np.sqrt(np.average((X - mu) ** 2, 0, w)); sd[sd == 0] = 1; Z = (X - mu) / sd
    p = LogisticRegression(C=.1, max_iter=300).fit(Z, g, sample_weight=w); a = Ridge(10).fit(Z[g], np.log(y[g]), sample_weight=wg)
    return {"mu": mu, "sd": sd, "p": np.append(p.coef_[0], p.intercept_[0]), "a": np.append(a.coef_, a.intercept_)}


def predict(m, z):
    Z = (np.column_stack([z, np.zeros(len(z))]) - m["mu"]) / m["sd"]     # a new shelter: neither of the two levels
    return 1 / (1 + np.exp(-(Z @ m["p"][:-1] + m["p"][-1]))), np.exp(Z @ m["a"][:-1] + m["a"][-1])


def expected(m, z, x, name):
    c, a = predict(m, z); w = {"D": .25, "E": .5}.get(name, 0); return c * a * np.maximum(x["max"].fillna(1).to_numpy(), .01) ** w


def inside(score, k):
    """How much of each donor is in the top k; people tied at the edge share the remaining places."""
    s = np.nan_to_num(np.asarray(score, float), nan=-1e9); n = int(len(s) * k); edge = np.partition(-s, n - 1)[n - 1] * -1
    t = s == edge; return (s > edge) + t * (n - (s > edge).sum()) / t.sum()


def share(score, y, k): return float((inside(score, k) * y).sum() / y.sum())


def rules(x):
    q = lambda s: s.rank(pct=True)
    return {"most recent": -x.recency, "most gifts": x.n, "largest last gift": x["last"], "largest gift ever": x["max"], "RFM score": q(-x.recency) + q(x.n) + q(x["last"])}


def train(name, kdd, kl):
    """kdd, kl: (facts already shaped per kind, gifts)."""
    kind = name if name in "FC" else "B"
    return fit([(kdd[0][kind], kdd[1])] if name == "A" else [(kdd[0][kind], kdd[1]), (kl[0][kind], kl[1])])


def cut(d, i): return ({k: z[i] for k, z in d[0].items()}, d[1][i], d[2].iloc[i])


def choose(kdd, kl, seed):
    """Cross-validated share at 20% on both organisations -> name of the winner."""
    fk = list(StratifiedKFold(5, shuffle=True, random_state=seed).split(kdd[1], kdd[1] > 0)); fl = list(StratifiedKFold(5, shuffle=True, random_state=seed).split(kl[1], kl[1] > 0))
    S = {n: [np.zeros(len(kdd[1])), np.zeros(len(kl[1]))] for n in ORDER}
    for (a, b), (c, d) in zip(fk, fl):
        K, L, Kt, Lt = cut(kdd, a), cut(kl, c), cut(kdd, b), cut(kl, d); M = {n: train(n, K, L) for n in "ABFC"}
        for n in ORDER:
            kind = n if n in "FC" else "B"; m = M[n if n in M else "B"]
            S[n][0][b] = expected(m, Kt[0][kind], Kt[2], n); S[n][1][d] = expected(m, Lt[0][kind], Lt[2], n)
    r = {n: (share(S[n][0], kdd[1], .2), share(S[n][1], kl[1], .2)) for n in ORDER}; best = max(np.mean(v) for v in r.values())
    return next(n for n in ORDER if np.mean(r[n]) >= best - .003), r


def prepare(data):
    out = {}
    for q, (x, y, r) in data.items():
        keep = np.ones(len(x), bool) if q != "kl" else (x.recency > 0).to_numpy() | x.recency.isna().to_numpy()
        z = {k: shape(x, k)[keep] for k in "BFC"}; out[q] = (z, y[keep], x[keep].reset_index(drop=True))
    return out


def cached(args):
    """Read the big files once; helpers get the small prepared table (three readers at once ran out of memory)."""
    return pickle.load(open(args[2], "rb"))


def outer(job):
    """One 5-fold pass over Karlan-List: choice and learning are repeated without the scored fold."""
    args, seed = job; D = cached(args); kdd, kl = D["kdd"], D["kl"]; s = np.zeros(len(kl[1])); t = s.copy(); picks = ""
    for i, (a, b) in enumerate(StratifiedKFold(5, shuffle=True, random_state=seed).split(kl[1], kl[1] > 0)):
        L, T = cut(kl, a), cut(kl, b); n, _ = choose(kdd, L, seed * 10 + i); picks += n
        v = expected(train(n, kdd, L), T[0][n if n in "FC" else "B"], T[2], n)
        s[b] = pd.Series(v).rank(pct=True)                                   # folds may pick different candidates: compare by place in the list
    return s, picks


def boot(d, y, B=2000, seed=5):
    nz = np.flatnonzero(y); r = np.random.default_rng(seed); w = r.poisson(1, (B, len(nz))); return d[nz] @ w.T / (y[nz] @ w.T)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8"); T0 = time.time(); args = sys.argv[1:3]; raw = load(*args); D = prepare(raw)
    args.append(os.path.join(tempfile.mkdtemp(), "two_orgs.pkl")); pickle.dump({k: D[k] for k in ("kdd", "kl")}, open(args[2], "wb"))
    kdd, val, kl = D["kdd"], D["val"], D["kl"]; print("donors", {k: len(v[1]) for k, v in D.items()}, "givers", {k: int((v[1] > 0).sum()) for k, v in D.items()})
    with ProcessPoolExecutor(2) as ex:
        jobs = [ex.submit(outer, (args, s)) for s in range(1, 7)]
        win, table = choose(kdd, kl, 1); print("\ncross-validation, share of dollars at 20%: KDD / Karlan-List / mean")
        for n, v in table.items(): print(f"  {n}  {v[0]:.1%}  {v[1]:.1%}  {np.mean(v):.2%}")
        print("  picked:", win, "|", round(time.time() - T0), "s", flush=True); R = [j.result() for j in jobs]
    print("  picked inside the nested splits:", " ".join(p for _, p in R), "|", round(time.time() - T0), "s")
    kind = win if win in "FC" else "B"; m = train(win, kdd, kl); sv = expected(m, val[0][kind], val[2], win); S = [s for s, _ in R]
    pm = raw["val"][2]; rv, rk = rules(val[2]), rules(kl[2])
    for k in (.2, .1):
        iv, ik = inside(sv, k), np.mean([inside(s, k) for s in S], 0)
        print(f"\n=== top {k:.0%} of donors, share of dollars"); print(f"  {'':22s} KDD validation   Karlan-List")
        print(f"  {'NEW LIST (' + win + ')':22s} {(iv * val[1]).sum() / val[1].sum():10.1%} {(ik * kl[1]).sum() / kl[1].sum():14.1%}")
        print(f"  {'dollars per month':22s} {share(pm, val[1], k):10.1%} {'n/a':>14s}")
        for r in rv: print(f"  {r:22s} {share(rv[r], val[1], k):10.1%} {share(rk[r], kl[1], k):14.1%}")
        dk = boot((iv - inside(pm, k)) * val[1], val[1]); dl = boot((ik - inside(rk["largest gift ever"], k)) * kl[1], kl[1], seed=6)
        pk = ((iv - inside(pm, k)) * val[1]).sum() / val[1].sum(); pl = ((ik - inside(rk["largest gift ever"], k)) * kl[1]).sum() / kl[1].sum()
        q = lambda a: np.percentile(a, [2.5, 97.5])
        print("  minus dollars per month, KDD:            %+.1f points, 95%% %+.1f .. %+.1f" % (100 * pk, *100 * q(dk)))
        print("  minus largest gift ever, Karlan-List:    %+.1f points, 95%% %+.1f .. %+.1f" % (100 * pl, *100 * q(dl)))
        ok = []
        for r in rv:
            e = (boot((iv - inside(rv[r], k)) * val[1], val[1]) + boot((ik - inside(rk[r], k)) * kl[1], kl[1], seed=6)) / 2
            p = (((iv - inside(rv[r], k)) * val[1]).sum() / val[1].sum() + ((ik - inside(rk[r], k)) * kl[1]).sum() / kl[1].sum()) / 2
            ok.append(q(e)[0] > 0); print("  mean of both, minus %-20s %+.1f points, 95%% %+.1f .. %+.1f" % (r + ":", 100 * p, *100 * q(e)))
        if k == .2:
            print("VERDICT 1 holds on both:", "PASS" if q(dk)[0] > 0 and pl >= 0 and q(dl)[0] > -.02 else "NOT PROVEN")
            print("VERDICT 2 better than any single rule:", "PASS" if all(ok) else "NOT PROVEN")
            print("SHIP:", "YES" if share(sv, val[1], .2) >= .304 and pl >= 0 else "NO")
    print("\nnot used for decisions. By split, Karlan-List at 20%:", " ".join(f"{share(s, kl[1], .2):.1%}" for s in S))
    a, b = train("A", kdd, kl), fit([(kl[0]["B"], kl[1])])
    print(f"  learned on KDD only -> Karlan-List {share(expected(a, kl[0]['B'], kl[2], 'A'), kl[1], .2):.1%} | learned on Karlan-List only -> KDD validation {share(expected(b, val[0]['B'], val[2], 'A'), val[1], .2):.1%}")
    old = (kl[2].recency >= 3).to_numpy(); print(f"  Karlan-List donors resting 3+ months only: new {np.mean([share(s[old], kl[1][old], .2) for s in S]):.1%}, largest gift ever {share(rk['largest gift ever'][old], kl[1][old], .2):.1%}")
    os.remove(args[2]); os.rmdir(os.path.dirname(args[2])); print(round(time.time() - T0), "s")
