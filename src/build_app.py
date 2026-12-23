"""Pack app/ into three files that open with a double click: pass-the-bowl.html and fund.html (shelter), give.html (donor).
Scripts are allowed by hash only. Files have no server, so they may not connect anywhere."""
import base64, hashlib, json, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent; app = root / "app"


def build(source, target, pictures=()):
    page = (app / source).read_text("utf-8").replace("index.html#", "pass-the-bowl.html#"); hashes = []

    def script(m):
        code = (app / m[1]).read_text("utf-8"); assert "</script" not in code.lower(), m[1]
        code = "\n" + code.replace("index.html#", "pass-the-bowl.html#"); hashes.append("'sha256-" + base64.b64encode(hashlib.sha256(code.encode()).digest()).decode() + "'")
        return f"<script>{code}</script>"

    if pictures:  # a file has no folder next to it, so its drawings travel inside
        data = {f"img/{n}.webp": "data:image/webp;base64," + base64.b64encode((app / "img" / f"{n}.webp").read_bytes()).decode() for n in pictures}
        code = "window.PICS=" + json.dumps(data, separators=(",", ":")); hashes.append("'sha256-" + base64.b64encode(hashlib.sha256(code.encode()).digest()).decode() + "'")
        page = page.replace("<script src=", f"<script>{code}</script>\n<script src=", 1)
    page = re.sub(r'<script src="([\w.]+)"></script>', script, page)
    page = page.replace('<link rel="stylesheet" href="app.css">', "<style>\n" + (app / "app.css").read_text("utf-8") + "</style>")
    page = page.replace("script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:", f"script-src {' '.join(hashes)}; style-src 'unsafe-inline'; img-src data:")
    page = page.replace("connect-src 'self'", "connect-src 'none'")
    assert hashes and "<script src" not in page and "'self'" not in page and "stylesheet" not in page and "index.html" not in page
    (root / target).write_text(page, "utf-8", newline="\n"); print(target, len(page.encode()) // 1024, "KB,", len(hashes), "scripts")


ANIMALS = ["bruno", "kiki", "tompok", "oyen"]
build("index.html", "pass-the-bowl.html", ["shelter-desk"])
build("fund.html", "fund.html", [a + "-s" for a in ANIMALS])
build("give.html", "give.html", [a + end for a in ANIMALS for end in ("", "-happy", "-s", "-happy-s")] + ["luna-home", "toby-home", "mimi-well"])
