"""Repack edited client assets into the preserved Cloudflare Pages bundle."""
import base64
import json
from pathlib import Path

root = Path(__file__).resolve().parent
worker = root / 'deployment' / '_worker.js'
marker = 'var server_default = createWorker('
before, after = worker.read_text(encoding='utf-8').split(marker, 1)
assets, end = json.JSONDecoder().raw_decode(after)
special = {'/': 'boot/root.html', ':android34:/': 'boot/android34-root.html',
           ':android34:/index.html': 'boot/android34-index.html'}
for name in assets:
    path = root / 'client' / special.get(name, name.lstrip('/'))
    if path.suffix.lower() in {'.webp', '.png', '.ico'}:
        assets[name] = base64.b64encode(path.read_bytes()).decode('ascii')
    else:
        assets[name] = path.read_text(encoding='utf-8')
worker.write_text(before + marker + json.dumps(assets, ensure_ascii=False, separators=(',', ':')) + after[end:], encoding='utf-8')
