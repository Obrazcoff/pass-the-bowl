"""The facts about one donor, computed from a plain list of gifts. app/core.js must give the same numbers."""
import datetime as dt


def ledger_features(gifts, today):
    """gifts: list of (date, amount) for one person; today: date."""
    g = sorted(gifts, key=lambda t: t[0]); ago = lambda d: (today.year - d.year) * 12 + today.month - d.month
    recent = [a for d, a in g if ago(d) <= 24]; total = sum(a for _, a in g)
    return {"recency": ago(g[-1][0]), "tenure": ago(g[0][0]), "n": len(g), "n24": len(recent),
            "sum24": sum(recent), "avg": total / len(g), "last": g[-1][1], "max": max(a for _, a in g)}
