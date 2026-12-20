"""Offline integrity test for Ren. Uses Python's standard library."""
from pathlib import Path
import json, gzip, math, base64
root=Path(__file__).resolve().parents[1]
d=json.loads(gzip.decompress((root/'Assets/Resources/Ren.bytes').read_bytes()))
assert len(d['textures'])>=3
for t in d['textures']:
    assert base64.b64decode(t).startswith(b'\x89PNG')
assert d['blade']!=d['handle']
for i,p in enumerate(d['parts']):
    assert -1<=p['parent']<i
    assert all(math.isfinite(x) for x in p['bind']+p['scale'])
for s in d['meshes']:
    assert 0<=min(s['idx'])<=max(s['idx'])<len(s['pos'])//3
    assert len(s['idx'])%3==0 and len(s['pos'])%3==0
    assert len(s['uv']) in (0,len(s['pos'])//3*2)
    assert all(math.isfinite(x) for x in s['pos']+s['uv'])
assert {c['key'] for c in d['clips']}=={'idle','guard','run','l1','l2','l3','dodge'}
stride=len(d['tracks'])*7
for c in d['clips']:
    data=c['data']
    assert len(data)%stride==0 and len(data)>stride
    assert all(math.isfinite(x) for x in data)
    for i in range(0,len(data),7):
        assert abs(sum(v*v for v in data[i+3:i+7])-1)<.002
    assert max(abs(a-b) for a,b in zip(data,data[stride:]))>.0001
    if c['key'].startswith('l'):
        assert 0<c['hit']<c['duration'] and c['reach']>0 and c['damage']>0
    print(c['key'],len(data)//stride,'frames')
print('Ren validated:',len(d['tracks']),'tracks,',sum(len(s['idx'])//3 for s in d['meshes']),'triangles')
