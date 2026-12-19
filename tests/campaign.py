"""Play the full Normal route using the actual simulation, without rendering each frame."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
w = sync_playwright().start()
b = w.chromium.launch(executable_path=os.getenv('BROWSER_BIN'), args=['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
p = b.new_page(viewport={'width':1280,'height':720})
errors = []
p.on('pageerror', lambda e: errors.append(str(e)))
if os.getenv('THREE_JS'):
    p.route('**/three.min.js',lambda r:r.fulfill(path=os.environ['THREE_JS'],content_type='application/javascript'))
p.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(body='',content_type='text/css'))
p.add_init_script("""
let seed=42;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const raf=window.requestAnimationFrame.bind(window);
window.requestAnimationFrame=cb=>cb.name==='frame'?0:raf(cb);
""")
p.set_default_timeout(240000)
p.goto((ROOT/'index.html').as_uri())
p.wait_for_function('window.__hb')
ev = p.evaluate
ev((ROOT/'tests/controller.js').read_text()+';true')
assert ev('heroRig.isModel && heroRig.costume.chain.length===9 && DIFF.name==="NORMAL"')
assert ev("""()=>{
  scene.updateMatrixWorld(true);
  const platforms=scene.children.filter(m=>m.geometry?.type==='CylinderGeometry'&&m.geometry.parameters.radiusTop>=7);
  return [[0,22],[-52,12],[52,6],[0,-56],[11,-56]].every(([x,z])=>{
    const ray=new T.Raycaster(new T.Vector3(x,30,z),new T.Vector3(0,-1,0));
    const top=ray.intersectObjects(platforms,false)[0].point.y;
    const d=decal(false,x,z,2,0); projectWarning(d.m);
    const a=d.m.geometry.attributes.position;
    const above=Array.from({length:a.count},(_,i)=>a.getY(i)+d.m.position.y>top).every(Boolean);
    freeDecal(d);
    return Math.abs(surface(x,z)-top)<.001&&above;
  })
}"""
)
def route(s):
 print(ev('('+','.join('run('+v+')' for v in s.split(';'))+')'))
ev("$('start').click()")
route("null,null,295;4,57,100,true;null,null,50;7,29,300,true;null,null,40;14,30,150,true;null,null,40;0,22,300;-52,12,1500;null,null,70;-52,12,1200;null,null,80;-52,12,1200;null,null,40;-68,20,240,true;null,null,35;-62,-22,500;-72,-38,400,true;null,null,40;-74,-39,150,true;null,null,40")
route("-62,-22;-52,12;0,22;14,30,400,true;null,null,40;0,60,400,true")
print(ev("G.state==='play'&&(hit.KeyE=true,step(.033)),G.state"))
assert ev("G.state==='shrine'")
ev("buyUp(1),buyUp(1),buyUp(0),closeShrine()")
route("28,40;34,-10,800;33,-24;61,-26,600,true;null,null,45;60,-14;58,-6;52,6,850;null,null,70;52,6,800;null,null,70;52,6,800;null,null,60")
# The controller stops at the centre between waves. Hit stop and slow
# motion can stretch the two-second spawn delay beyond 70 simulation ticks.
for _ in range(4):
    if ev("ST.shards===2 || P.dead"):
        break
    route("52,6,850;null,null,90")
assert ev("ST.shards===2 && ST.mem.m2"), "Eastern shard or memory missing"
route("0,22;0,-4;0,-14,300,true;null,null,60;0,-48,500;null,null,15")
route("0,-65,1400")
p.wait_for_timeout(1800)
print(ev("run(null,null,45),run(0,-69,120,true),[ST.ended,G.state]"))
p.wait_for_timeout(2600)
print(ev('[G.state,G.endWin,$("endp").innerText]'))
assert ev("G.endWin && ST.shards===2 && Object.keys(ST.mem).length===3 && ST.chest && BOSS.e.phase===3 && Object.values(ST.cleared).filter(Boolean).length===8")
assert ev((ROOT/'tests/scenery.js').read_text())
assert ev((ROOT/'tests/moon.js').read_text())
assert not errors, errors
b.close()
w.stop()
