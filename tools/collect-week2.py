"""Collect only the original 73 Week 2 page exports on this Mac."""
from pathlib import Path
import shutil
import sys

root = Path(__file__).resolve().parents[1]
dest = root / 'local-data' / '2026-12-28' / 'pages'
dest.mkdir(parents=True, exist_ok=True)
pending = []
for n in range(1, 74):
    name = f'course-plan-week2-{n:02}.png'
    source = Path.home() / 'Desktop' / name
    target = dest / name
    if source.is_symlink() or target.is_symlink():
        sys.exit(f'Unexpected link: {name}')
    if not source.exists():
        if not target.is_file():
            sys.exit(f'Missing page: {name}')
        continue
    if not target.exists():
        with target.open('xb') as out, source.open('rb') as inp:
            shutil.copyfileobj(inp, out)
    if not source.stat().st_size or target.read_bytes() != source.read_bytes():
        sys.exit(f'Copy mismatch: {name}')
    pending.append((source, target))
print(f'Verified 73 pages in {dest}. Desktop copies: {len(pending)}')
if sys.argv[1:] == ['--trash-verified']:
    for source, target in pending:
        trash = Path.home() / '.Trash' / source.name
        if trash.exists() or trash.is_symlink() or source.read_bytes() != target.read_bytes():
            sys.exit(f'Conflict: {source.name}')
        source.rename(trash)
    print(f'Moved {len(pending)} verified copies to Trash.')
