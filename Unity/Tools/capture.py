"""Bake Ren from the adjacent web project. No game saves are used."""
from pathlib import Path
import json,os,gzip
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as w:
    b=w.chromium.launch(executable_path=os.getenv('BROWSER_BIN'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    p=b.new_page()
    p.on('pageerror',lambda e:print(e))
    if os.getenv('THREE_JS'):
        p.route('**/three.min.js',lambda r:r.fulfill(path=os.environ['THREE_JS'],content_type='application/javascript'))
    p.route('https://fonts.googleapis.com/**',lambda r:r.abort())
    p.add_init_script("const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>cb.name==='frame'?0:raf(cb)")
    p.goto((root.parent/'index.html').as_uri())
    p.wait_for_function('window.__hb',timeout=120000)
    raw=p.evaluate((root/'Tools/capture.js').read_text())
    b.close()
data=json.loads(raw)
assert data['blade']!=data['handle'] and data['textures']
for m in data['meshes']:
    assert max(m['idx'])<len(m['pos'])//3 and len(m['idx'])%3==0
for c in data['clips']:
    size=len(data['tracks'])*7
    assert c['duration']>0 and len(c['data'])%size==0 and all(v is not None for v in c['data'])
    print(c['key'],c['duration'],len(c['data'])//size)
print(len(data['parts']),len(data['tracks']),len(data['meshes']),len(data['textures']))
out=root/'Assets/Resources'
out.mkdir(exist_ok=True,parents=True)
(out/'Ren.bytes').write_bytes(gzip.compress(raw.encode(),mtime=0))
