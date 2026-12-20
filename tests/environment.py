"""Capture comparable in-engine views with the live materials and post-processing."""
import base64
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
VIEWS = {
    'street': (0, 66, 3.14), 'fork': (0, 34, 3.14), 'path': (-12, 20, -1.8),
    'west': (-41, 12, -1.57), 'ruin': (-52, 6, 3.14), 'pool': (-71, -38.8, 3.14),
    'east': (38, 11, 1.94), 'fog': (52, 8, 3.14),
    'north': (0, -12, 3.14), 'bell': (0, -50, 3.14),
}
OUT = Path(os.getenv('VIEW_DIR', 'views'))
OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as w:
    b = w.chromium.launch(executable_path=os.getenv('BROWSER_BIN'), args=[
        '--disable-accelerated-2d-canvas', '--enable-unsafe-swiftshader',
        '--use-gl=angle', '--use-angle=swiftshader'])
    p = b.new_page(viewport={'width': 800, 'height': 450})
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(240000)
    if os.getenv('THREE_JS'):
        p.route('**/three.min.js', lambda r: r.fulfill(path=os.environ['THREE_JS'], content_type='application/javascript'))
    p.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    p.add_init_script("""const raf=window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame=cb=>cb.name==='frame'?0:raf(cb)""")
    p.goto((ROOT/'index.html').as_uri())
    p.wait_for_function('window.__hb')
    cinematic = os.getenv('GRAPHICS', 'cinematic') == 'cinematic'
    if not cinematic:
        p.evaluate('setGfx(false)')
    p.evaluate("""()=>{$('start').click();G.state='play';ST.step=1;
        sun.shadow.mapSize.set(768,768);renderer.info.autoReset=false}""")
    for name in sys.argv[1:] or VIEWS:
        stats, post, shader_error, gl_error, jpeg = p.evaluate("""([x,z,yaw])=>{
          P.x=x;P.z=z;P.y=surface(x,z);P.yaw=camYaw=yaw;camPitch=.21;
          P.vx=P.vz=0;P.combatT=0;G.time=10;
          heroRig.root.position.set(x,P.y,z);heroRig.root.rotation.y=yaw;
          camPos.set(x-5*Math.sin(yaw),P.y+3,z-5*Math.cos(yaw));
          for(let i=0;i<18;i++){
            updateCamera(.03);directScene(.03);updateWorldFx(.03);
            updateAmbience(.03);renderAtmosphere(.03);
          }
          renderer.info.reset();renderFrame(.02);
          return [renderer.info.render,POST.on,POST.shaderErr,renderer.getContext().getError(),
                  canvas.toDataURL('image/jpeg',.9)];
        }""", VIEWS[name])
        assert post == cinematic, (name, "Unexpected graphics fallback")
        assert not errors and not shader_error and not gl_error, (name, errors, shader_error, gl_error)
        (OUT/f'{name}.jpg').write_bytes(base64.b64decode(jpeg.split(',')[1]))
        print(name, stats, flush=True)
    b.close()
