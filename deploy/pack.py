"""Packs what goes to the server: pages, server, tests, settings. Donor tables and notes are never included."""
import io, pathlib, sys, tarfile
root = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(sys.argv[1])
TEXT = {'.js', '.html', '.css', '.json', '.sh', '.conf', '.service', ''}
files = [p for d in ('app', 'server', 'deploy') for p in sorted((root / d).rglob('*')) if p.is_file() and p.name != 'pack.py' and '__pycache__' not in p.parts]
with tarfile.open(out, 'w:gz') as t:
    for p in files:
        data = p.read_bytes()
        if p.suffix in TEXT: data = data.replace(b'\r\n', b'\n')
        i = tarfile.TarInfo(p.relative_to(root).as_posix()); i.size = len(data); i.mtime = int(p.stat().st_mtime)
        i.mode = 0o755 if p.name in ('install.sh', 'bowl-backup') else 0o644
        t.addfile(i, io.BytesIO(data))
print(len(files), 'files,', out.stat().st_size // 1024, 'KB')
