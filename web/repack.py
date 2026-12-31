"""Reproducibly repack reviewed client assets into the preserved Worker.

Only known static asset keys and their MIME mapping change. Server logic is preserved.
"""
import base64
import json
from pathlib import Path

root = Path(__file__).resolve().parent
worker = root / 'deployment' / '_worker.js'
marker = 'var server_default = createWorker('
before, after = worker.read_text(encoding='utf-8').split(marker, 1)
assets, end = json.JSONDecoder().raw_decode(after)
registered = {'/atlas-analysis.mjs':'text/javascript; charset=utf-8',
              '/atlas-panels.mjs':'text/javascript; charset=utf-8',
              '/atlas-panels.css':'text/css; charset=utf-8'}
# Type object is a fixed literal in the source snapshot; insert only missing audited keys.
key = 'var types = { '
if before.count(key) != 1:
    raise SystemExit('Static MIME declaration changed: manual review required')
head, tail = before.split(key, 1)
for name, mime in registered.items():
    if f'"{name}"' not in tail.split('};', 1)[0]:
        tail = f'{json.dumps(name)}: {json.dumps(mime)}, ' + tail
    assets.setdefault(name, '')
before = head + key + tail
special = {'/': 'boot/root.html', ':android34:/': 'boot/android34-root.html',
           ':android34:/index.html': 'boot/android34-index.html'}
for name in assets:
    path = root / 'client' / special.get(name, name.lstrip('/'))
    if path.suffix.lower() in {'.webp', '.png', '.ico'}:
        assets[name] = base64.b64encode(path.read_bytes()).decode('ascii')
    else:
        assets[name] = path.read_text(encoding='utf-8')
worker.write_text(before + marker + json.dumps(assets, ensure_ascii=False, separators=(',', ':')) + after[end:], encoding='utf-8')
