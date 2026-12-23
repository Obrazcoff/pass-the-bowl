"""Downloads the two open donor datasets into data/ and checks each file. About 80 MB, nothing is sent anywhere.

Usage: python src/get_data.py
KDD Cup 1998 (doi:10.24432/C5401H, CC BY 4.0) and Karlan and List 2007 (doi:10.7910/DVN/27853, CC0).
"""
import hashlib, pathlib, sys, urllib.request
UCI = "https://kdd.ics.uci.edu/databases/kddcup98/epsilon_mirror/"
FILES = {
    "kdd98/cup98lrn.zip": (UCI + "cup98lrn.zip", "929c96c6a9c180f7b9c9574a6741bb11"),
    "kdd98/cup98val.zip": (UCI + "cup98val.zip", "53dff9cc68078eea1b349a1111fc7baa"),
    "kdd98/valtargt.txt": (UCI + "valtargt.txt", "678b47b93c9418f0d78caa796a7f31d5"),
    "karlan_list/AER_merged.dta": ("https://raw.githubusercontent.com/gsbDBI/ExperimentData/master/Charitable/RawData/AER%20merged.dta", "b593034c5509bf14601ea3d8446a4850"),
}
root = pathlib.Path(__file__).resolve().parent.parent / "data"
same = lambda p, md5: p.exists() and hashlib.md5(p.read_bytes()).hexdigest() == md5
for name, (url, md5) in FILES.items():
    p = root / name; p.parent.mkdir(parents=True, exist_ok=True)
    if not same(p, md5):
        print("downloading", name, flush=True); part = p.with_suffix(p.suffix + ".part")
        with urllib.request.urlopen(url, timeout=120) as r, open(part, "wb") as f:
            while chunk := r.read(1 << 20): f.write(chunk)
        if not same(part, md5): part.unlink(); sys.exit(f"{name}: the downloaded file is not the expected one, nothing was kept")
        part.replace(p)
    print("ok", name)
