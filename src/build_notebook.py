"""notebook/source.py -> notebook/pass-the-bowl.ipynb, run from start to end so that the file holds real outputs.

Usage: build_notebook.py [--dry]        --dry: only convert, do not run
The page's current weights (app/model.js) are placed into the notebook, which then has to reproduce them.
"""
import json, os, re, sys, tempfile, time
from pathlib import Path
import nbformat
from nbclient import NotebookClient
ROOT = Path(__file__).resolve().parent.parent; sys.stdout.reconfigure(encoding="utf-8")
text = (ROOT / "notebook/source.py").read_text(encoding="utf-8")
live = re.search(r"g\.MODEL=(\{.*\});if", (ROOT / "app/model.js").read_text(encoding="utf-8")).group(1)
assert text.count("__LIVE_MODEL__") == 1; text = text.replace("__LIVE_MODEL__", json.dumps(json.loads(live)))
cells = []
for part in re.split(r"^# %%", text, flags=re.M)[1:]:
    head, _, body = part.partition("\n")
    if "[markdown]" in head: cells.append(nbformat.v4.new_markdown_cell("\n".join(re.sub(r"^# ?", "", l) for l in body.strip().split("\n"))))
    else: cells.append(nbformat.v4.new_code_cell(body.strip()))
for i, c in enumerate(cells): c["id"] = f"cell-{i:02d}"
nb = nbformat.v4.new_notebook(cells=cells, metadata={"kernelspec": {"name": "python3", "display_name": "Python 3", "language": "python"}, "language_info": {"name": "python"}})
out = ROOT / "notebook/pass-the-bowl.ipynb"; t = time.time()
if "--dry" not in sys.argv:
    os.environ["DONOR_DATA"] = str(ROOT / "data")
    work = tempfile.mkdtemp(prefix="bowl_")
    try: NotebookClient(nb, timeout=900, kernel_name="python3", resources={"metadata": {"path": str(work)}}).execute()
    finally: nbformat.write(nb, out)
    for c in nb.cells: c.metadata.pop("execution", None)
nbformat.write(nb, out); print(len(cells), "cells,", round(out.stat().st_size / 1024), "KB,", round(time.time() - t), "s")
