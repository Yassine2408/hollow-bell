'use strict';
/* ===== Core utilities ===== */
const T = THREE;
/* Linear colour workflow: treat every hex colour as sRGB and convert once, so the palette reads as authored. */
(function () { const sh = T.Color.prototype.setHex; T.Color.prototype.setHex = function (h) { sh.call(this, h); return this.convertSRGBToLinear(); }; })();
const hslc = (h, s, l) => new T.Color().setHSL(h, s, l).convertSRGBToLinear();
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const dampAng = (a, b, l, dt) => a + angDiff(a, b) * (1 - Math.exp(-l * dt));
let _seed = 90210;
const rnd = () => { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; };
const rr = (a, b) => a + (b - a) * rnd();
const rand = (a, b) => a + (b - a) * Math.random();
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/* ===== Renderer / scene ===== */
const canvas = $('gl');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const PERF = { pr: Math.min(window.devicePixelRatio || 1, 1.75), ema: 0.016, n: 0, last: 0 };
const nativeScale = PERF.pr;
function adaptScale(now, dt) {
  PERF.ema += (dt - PERF.ema) * .05;
  PERF.n++;
  PERF.fast = PERF.ema < .019 && dt < .035 ? (PERF.fast || 0) + dt : 0;
  if (PERF.n <= 180 || now - PERF.last < 3000) return;
  const target = PERF.ema > .027 ? Math.max(.7, PERF.pr - .2)
    : PERF.fast >= 6 && now - PERF.last >= 10000 ? Math.min(nativeScale, PERF.pr + .1) : PERF.pr;
  if (Math.abs(target - PERF.pr) < .001) return;
  PERF.pr = target;
  PERF.fast = 0;
  PERF.last = now;
  PERF.n = 0;
  renderer.setPixelRatio(target);
  resize();
}
renderer.setPixelRatio(PERF.pr);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.outputEncoding = T.sRGBEncoding;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
const scene = new T.Scene();
const FOG_DUSK = new T.Color(0x45345a), FOG_CORRUPT = new T.Color(0x16323a);
scene.fog = new T.FogExp2(FOG_DUSK, 0.0068);
const camera = new T.PerspectiveCamera(58, 1, 0.1, 700);
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  try { postResize(w, h); } catch (e) {}
}
window.addEventListener('resize', resize); resize();

/* ===== Audio (all synthesized, no files) ===== */
let AC = null, outG = null, noiseBuf = null, musicMode = 'calm', musicTimer = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    outG = AC.createGain(); outG.gain.value = 0.6;
    const comp = AC.createDynamicsCompressor();
    outG.connect(comp); comp.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startAmbient();
  } catch (e) { AC = null; }
}
function tone(f, dur, type, vol, f2, delay) {
  if (!AC) return;
  const t = AC.currentTime + (delay || 0);
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(outG); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, f1, f2, type, q, delay) {
  if (!AC) return;
  const t = AC.currentTime + (delay || 0);
  const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = false;
  const f = AC.createBiquadFilter(); f.type = type || 'lowpass'; f.Q.value = q || 1;
  f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
  const g = AC.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(outG);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
}
const SFX = {
  whoosh(p) { noise(0.16, 0.16, 500 * (p || 1), 2600 * (p || 1), 'bandpass', 1.2); },
  hitL() { noise(0.09, 0.5, 2200, 300, 'lowpass', 1); tone(180, 0.1, 'triangle', 0.35, 70); },
  hitH() { noise(0.2, 0.75, 1800, 120, 'lowpass', 1); tone(110, 0.28, 'sine', 0.8, 38); tone(240, 0.12, 'square', 0.12, 90); },
  thud() { tone(70, 0.3, 'sine', 0.9, 28); noise(0.25, 0.5, 700, 70, 'lowpass'); },
  parry() { [1180, 1770, 2650, 3400].forEach((f, i) => tone(f, 0.55 - i * 0.08, 'sine', 0.2 / (i + 1))); noise(0.07, 0.5, 6000, 2000, 'highpass'); },
  block() { tone(260, 0.12, 'square', 0.18, 140); noise(0.1, 0.4, 3000, 400, 'bandpass', 2); },
  dodge() { noise(0.2, 0.2, 3000, 500, 'bandpass', 0.8); },
  hurt() { tone(150, 0.25, 'sawtooth', 0.28, 60); noise(0.18, 0.5, 1500, 200, 'lowpass'); },
  slam() { tone(55, 0.6, 'sine', 1, 25); noise(0.5, 0.8, 900, 60, 'lowpass'); },
  shoot() { tone(900, 0.22, 'sawtooth', 0.1, 260); noise(0.18, 0.12, 4000, 800, 'bandpass', 2); },
  tele() { tone(420, 0.18, 'triangle', 0.12, 640); },
  pick() { [660, 880, 1320].forEach((f, i) => tone(f, 0.4, 'sine', 0.18, 0, i * 0.08)); },
  ui() { tone(520, 0.08, 'triangle', 0.15, 700); },
  die() { tone(130, 0.7, 'sawtooth', 0.25, 30); noise(0.5, 0.4, 1200, 80, 'lowpass'); },
  bell(v) { const b = 98 * (v || 1); [1, 2.4, 4.1, 5.9].forEach((m, i) => tone(b * m, 3.4 - i * 0.5, 'sine', 0.5 / (i + 1))); },
  gale() { noise(0.55, 0.6, 400, 4000, 'bandpass', 1); tone(200, 0.5, 'sawtooth', 0.2, 600); },
  fury() { tone(90, 1.1, 'sawtooth', 0.35, 360); noise(0.9, 0.45, 300, 5000, 'bandpass', 1); },
  step() { noise(0.05, 0.05, 700, 250, 'lowpass'); },
  finish() { SFX.hitH(); tone(60, 0.9, 'sine', 1, 22); noise(0.6, 0.6, 3000, 90, 'lowpass'); }
};
function startAmbient() {
  const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
  const g = AC.createGain(); g.gain.value = 0.045;
  const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = 0.09; lg.gain.value = 0.03;
  lfo.connect(lg); lg.connect(g.gain); lfo.start();
  s.connect(f); f.connect(g); g.connect(outG); s.start();
  [55, 82.4].forEach((fr, i) => {
    const o = AC.createOscillator(), og = AC.createGain(); o.type = 'sine'; o.frequency.value = fr * (1 + i * 0.003);
    og.gain.value = 0.035; o.connect(og); og.connect(outG); o.start();
  });
  let beat = 0;
  const PENT = [293.7, 349.2, 392, 440, 523.3, 587.3];
  musicTimer = setInterval(() => {
    if (!AC || AC.state !== 'running' || G.state === 'paused') return;
    beat++;
    const pluck = () => { const fr = PENT[(Math.random() * PENT.length) | 0] * (Math.random() < 0.3 ? 0.5 : 1); tone(fr, 1.6, 'triangle', 0.1, fr * 0.995); tone(fr * 2, 0.5, 'sine', 0.03); };
    if (musicMode === 'calm') { if (Math.random() < 0.28) pluck(); }
    else if (musicMode === 'combat') { if (beat % 2 === 0) { tone(75, 0.4, 'sine', 0.55, 40); } if (beat % 4 === 3) noise(0.12, 0.12, 4000, 1500, 'highpass'); if (Math.random() < 0.35) pluck(); }
    else { tone(62, 0.5, 'sine', 0.7, 32); if (beat % 2) noise(0.14, 0.18, 3500, 800, 'bandpass', 1); if (beat % 8 === 0) tone(196, 2, 'sawtooth', 0.06, 190); if (Math.random() < 0.3) pluck(); }
  }, 430);
}

/* ===== Input ===== */
const keys = {}, hit = {};
const mouse = { l: false, r: false };
let camYaw = Math.PI, camPitch = 0.28, camDist = 6.2;
const G = { state: 'title', time: 0, timeScale: 1, hitstop: 0, shake: 0, locked: false, flashT: 0 };
addEventListener('keydown', e => {
  if (['title','paused','end'].includes(G.state)) return;
  if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (!e.repeat) hit[e.code] = true;
  keys[e.code] = true;
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.l = mouse.r = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('contextmenu', e => { if (G.state === 'play') e.preventDefault(); });
function wantLock() {
  if (G.locked) return;
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { G.noLock = true; }); } catch (e) { G.noLock = true; }
  setTimeout(() => { if (!G.locked) G.noLock = true; }, 700);
}
document.addEventListener('pointerlockerror', () => { G.noLock = true; });
document.addEventListener('pointerlockchange', () => {
  G.locked = document.pointerLockElement === canvas; if (G.locked) G.noLock = false;
  if (!G.locked && G.state === 'play') pauseGame(true);
});
canvas.addEventListener('mousedown', e => {
  initAudio();
  if (G.state !== 'play' && G.state !== 'dialog' && G.state !== 'intro') return;
  if (!G.locked) wantLock();
  if (e.button === 0) { mouse.l = true; hit.ML = true; }
  if (e.button === 2) { mouse.r = true; hit.MR = true; }
  e.preventDefault();
});
addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
addEventListener('mousemove', e => {
  mouse.cx = e.clientX; mouse.cy = e.clientY;
  if (G.state !== 'play' || !G.locked) return;
  camYaw -= e.movementX * 0.0024;
  camPitch = clamp(camPitch + e.movementY * 0.002, -0.25, 1.15);
});
addEventListener('wheel', e => { camDist = clamp(camDist + Math.sign(e.deltaY) * 0.4, 4, 9); }, { passive: true });
/* ===== World data: terrain function, zones, collision ===== */
const SUN_DIR = new T.Vector3(-0.55, 0.2, -0.8).normalize();
const ZONES = [
  { id: 'camp', x: 0, z: 62, r: 15, h: 0.5 },
  { id: 'plaza', x: 0, z: 22, r: 13, h: 0 },
  { id: 'court', x: -52, z: 12, r: 20, h: 1.2 },
  { id: 'grave', x: 52, z: 6, r: 21, h: 0.6 },
  { id: 'sanct', x: 0, z: -62, r: 21, h: 7 },
  { id: 'secret', x: -72, z: -38, r: 6.5, h: 2.2 }
];
const PATHS = [
  [0, 62, 0.5, 0, 22, 0, 3.4], [0, 22, 0, -52, 12, 1.2, 3.2], [0, 22, 0, 52, 6, 0.6, 3.2],
  [0, 22, 0, 0, -14, 0.3, 3.6], [0, -14, 0.3, 0, -41, 7, 3.6],
  [-52, 12, 1.2, -62, -12, 1.6, 1.3], [-62, -12, 1.6, -72, -38, 2.2, 1.3]
];
const WATER_Y = -1.05;
let HEIGHT_TEX = null, WATER_MAT = null;
function baseNoise(x, z) {
  return Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.06) * 1.6 + Math.sin(x * 0.19 + z * 0.13) * 0.7 +
    Math.sin(x * 0.41 - z * 0.37) * 0.25 + Math.cos(z * 0.11 + x * 0.05) * 1.1;
}
const TO = { h: 0, wp: 0, wz: 0, zid: '' };
function terrainAt(x, z) {
  let h = baseNoise(x, z);
  const r = Math.hypot(x, z);
  const gz = sstep(-12, -24, z) * (1 - sstep(-44, -52, z));
  h += gz * sstep(7, 13, Math.abs(x)) * (10 + Math.sin(z * 0.4 + x * 0.3) * 1.5);
  const mt = sstep(76, 104, r);
  // Break the outer wall into foothills behind the playable terrain.
  if(r<=89) h += mt * 46 + mt * Math.sin(x * 0.21) * Math.cos(z * 0.19) * 6;
  else {
    const far=sstep(89,102,r),bearing=Math.atan2(x,z);
    const ridge=24+6*Math.sin(bearing*7)+4*Math.sin(bearing*17)+2*Math.cos(bearing*47);
    h+=mt*lerp(46+Math.sin(x*.21)*Math.cos(z*.19)*6,ridge,far);
  }
  let wz = 0, zid = '';
  for (let i = 0; i < ZONES.length; i++) {
    const zn = ZONES[i];
    const d = Math.hypot(x - zn.x, z - zn.z);
    const w = 1 - sstep(zn.r, zn.r + 9, d);
    if (w > 0) { h = lerp(h, zn.h, w); if (w > wz) { wz = w; zid = zn.id; } }
  }
  let wp = 0;
  for (let i = 0; i < PATHS.length; i++) {
    const p = PATHS[i];
    const dx = p[3] - p[0], dz = p[4] - p[1];
    const l2 = dx * dx + dz * dz;
    let t = ((x - p[0]) * dx + (z - p[1]) * dz) / l2; t = clamp(t, 0, 1);
    const d = Math.hypot(x - (p[0] + dx * t), z - (p[1] + dz * t));
    const w = 1 - sstep(p[6], p[6] + 3.5, d);
    if (w > 0) { h = lerp(h, lerp(p[2], p[5], t), w); if (w > wp) wp = w; }
  }
  TO.h = h; TO.wp = wp; TO.wz = wz; TO.zid = zid;
  return TO;
}
const heightAt = (x, z) => terrainAt(x, z).h;
function zoneAt(x, z, pad) {
  for (const zn of ZONES) if (Math.hypot(x - zn.x, z - zn.z) < zn.r + (pad || 0)) return zn;
  return null;
}
const COL = { c: [], b: [] };
const addCircle = (x, z, r, low=false) => COL.c.push({ x, z, r, low });
const addBox = (x0, x1, z0, z1) => COL.b.push({ x0, x1, z0, z1 });
const WORLD_R = 88;
function resolveMove(p, rad) {
  for (let it = 0; it < 2; it++) {
    for (const c of COL.c) {
      const dx = p.x - c.x, dz = p.z - c.z, rr2 = rad + c.r, d2 = dx * dx + dz * dz;
      if (d2 < rr2 * rr2) { const d = Math.sqrt(d2) || 0.001; p.x = c.x + dx / d * rr2; p.z = c.z + dz / d * rr2; }
    }
    for (const b of COL.b) {
      const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < rad * rad) {
        if (d2 > 1e-6) { const d = Math.sqrt(d2); p.x = cx + dx / d * rad; p.z = cz + dz / d * rad; }
        else {
          const l = p.x - b.x0, r = b.x1 - p.x, t = p.z - b.z0, bt = b.z1 - p.z, m = Math.min(l, r, t, bt);
          if (m === l) p.x = b.x0 - rad; else if (m === r) p.x = b.x1 + rad; else if (m === t) p.z = b.z0 - rad; else p.z = b.z1 + rad;
        }
      }
    }
  }
  const rr0 = Math.hypot(p.x, p.z);
  if (rr0 > WORLD_R) { p.x *= WORLD_R / rr0; p.z *= WORLD_R / rr0; }
}

/* ===== Helpers ===== */
const matCache = {};
function M(color, o) {
  const k = color + JSON.stringify(o || {});
  if (!matCache[k]) matCache[k] = new T.MeshLambertMaterial(Object.assign({ color }, o || {}));
  return matCache[k];
}
const D = new T.Object3D();
function mtx(x, y, z, sx, sy, sz, ry, rz) {
  D.position.set(x, y, z); D.scale.set(sx, sy, sz); D.rotation.set(0, ry || 0, rz || 0); D.updateMatrix(); return D.matrix.clone();
}
function makeInst(geo, mat, mats, cast, colors) {
  const m = new T.InstancedMesh(geo, mat, Math.max(1, mats.length));
  m.count = mats.length;
  mats.forEach((mt, i) => { m.setMatrixAt(i, mt); if (colors) m.setColorAt(i, colors[i]); });
  m.instanceMatrix.needsUpdate = true; if (colors && m.instanceColor) m.instanceColor.needsUpdate = true;
  m.castShadow = !!cast; m.frustumCulled = false; scene.add(m); return m;
}
function mesh(geo, mat, x, y, z, parent, cast) {
  const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
  m.castShadow = cast !== false; m.receiveShadow = true; (parent || scene).add(m); return m;
}
const swayShaders = [], grassActor = new T.Vector2();
function swayMat(amp, side) {
  const m = new T.MeshLambertMaterial({ color: 0xffffff, side: side || T.FrontSide });
  m.customProgramCacheKey=()=> 'foliage-'+amp;
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = { value: 0 };sh.uniforms.uPlayer={value:grassActor};
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec2 uPlayer;')
      .replace('#include <begin_vertex>', `vec3 transformed=vec3(position);
#ifdef USE_INSTANCING
vec2 offset=instanceMatrix[3].xz-uPlayer;
float bend=(1.-smoothstep(0.,1.1,length(offset)))*max(position.y,0.);
transformed.xz+=offset*bend*1.8;
transformed.y-=bend*.64;
float ph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.27;
#else
float ph=0.;
#endif
float sw=sin(uTime*1.7+ph)*.5+sin(uTime*3.1+ph*1.7)*.2;
transformed.x+=sw*position.y*${amp.toFixed(3)};
transformed.z+=cos(uTime*1.3+ph)*position.y*${(amp * 0.6).toFixed(3)};`);
    swayShaders.push(sh);
  };
  return m;
}
function softTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
const SOFT = softTex();

/* ===== Sky, lights ===== */
const sky = new T.Mesh(new T.SphereGeometry(500, 32, 16), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false,
  uniforms: { uSun: { value: SUN_DIR.clone() }, uCor: { value: 0 }, uTime: { value: 0 } },
  vertexShader: 'varying vec3 vD; void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 vD; uniform vec3 uSun; uniform float uCor,uTime;
float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
void main(){
 vec3 d=normalize(vD); float h=clamp(d.y,-.2,1.);
 vec3 top=mix(vec3(.05,.045,.17),vec3(.02,.08,.11),uCor);
 vec3 mid=mix(vec3(.50,.22,.36),vec3(.10,.26,.30),uCor);
 vec3 hor=mix(vec3(.98,.58,.32),vec3(.22,.46,.46),uCor);
 vec3 c=mix(hor,mid,smoothstep(0.,.22,h)); c=mix(c,top,smoothstep(.18,.75,h));
 vec3 sd=normalize(vec3(-.22,.31,-1.)); float s=max(dot(d,sd),0.);
 vec2 sp=floor(d.xz/(abs(d.y)+.25)*160.);
 float st=step(.9987,fract(sin(dot(sp,vec2(12.9898,78.233)))*43758.5453));
 c=pow(c,vec3(2.2)); c+=st*smoothstep(.3,.8,h)*.9*(1.-uCor);
 if(d.y>.01){
  vec2 cp=d.xz/(d.y*.85+.2)*1.25+vec2(uTime*.012,uTime*.007);
  float cl=fbm(cp), cl2=fbm(cp*2.3+9.); float dens=smoothstep(.46,.74,cl*.75+cl2*.35);
  float cov=dens*smoothstep(.0,.14,d.y);
  float sl=pow(s,2.5);
  vec3 cc=mix(vec3(.23,.14,.30),vec3(1.0,.60,.40),clamp(sl*1.1+.12,0.,1.));
  cc+=vec3(1.,.78,.5)*sl*(1.-dens)*1.2*smoothstep(.3,.7,cl);
  cc=mix(cc,vec3(.10,.22,.26),uCor);
  c=mix(c,pow(cc,vec3(2.2)),cov*.9);
 }
 c+=(vec3(1.,.68,.40)*pow(s,20.)*.55+vec3(1.,.92,.72)*pow(s,900.)*7.)*(1.-uCor*.85);
 c+=vec3(1.4,.73,.29)*(1.-uCor)*(.6*pow(s,58.)+1.6*smoothstep(.9982,.9985,s));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
}`
}));
sky.renderOrder = -10; scene.add(sky);
ridges();
const hemi = new T.HemisphereLight(0xa0aecb, 0x57414a, 0.6); scene.add(hemi);
const sun = new T.DirectionalLight(0xffb078, 2.1); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 190 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5;
scene.add(sun); scene.add(sun.target);
const fireLight = new T.PointLight(0xff8a3c, 1.6, 26, 1.6); fireLight.position.set(0, 2, 60); scene.add(fireLight);
const zoneLight = new T.PointLight(0xffa050, 1.2, 30, 1.6); scene.add(zoneLight);
const hitLight = new T.PointLight(0xffd9a0, 0, 12, 1.8); scene.add(hitLight);
const heroLight = new T.PointLight(0xffd2a8, 1.28, 14, 1.6); scene.add(heroLight);

/* ===== Terrain ===== */
(function buildTerrain() {
  const SIZE = 240, SEG = 176;
  const g = new T.PlaneGeometry(SIZE, SIZE, SEG, SEG); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  const gA = new T.Color(0x2c5a2e), gB = new T.Color(0x5f8c3c), dirt = new T.Color(0x6e5238), rock = new T.Color(0x6b6074),
    pave = new T.Color(0x8d8476), cor = new T.Color(0x34414f), ash = new T.Color(0x6e6672), snow = new T.Color(0xcfc8d6), c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const o = terrainAt(x, z); const h = o.h, wp = o.wp, wz = o.wz, zid = o.zid;
    pos.setY(i, h);
    const hx = heightAt(x + 1.4, z), hz = heightAt(x, z + 1.4);
    terrainAt(x, z);
    const slope = Math.max(Math.abs(hx - h), Math.abs(hz - h)) / 1.4;
    const n = 0.5 + 0.5 * Math.sin(x * 0.33) * Math.cos(z * 0.29);
    c.copy(gA).lerp(gB, n * 0.8 + Math.sin(x * 1.7 + z * 1.3) * 0.08);
    if (h < -0.2) c.lerp(dirt, 0.5);
    c.lerp(rock, sstep(0.55, 1.1, slope)).lerp(rock, sstep(7, 14, h) * 0.8).lerp(snow, sstep(30, 44, h));
    c.lerp(dirt, wp * 0.9);
    if (zid === 'court' || zid === 'camp' || zid === 'plaza') c.lerp(pave, wz * 0.75 * (0.85 + 0.15 * Math.sin(x * 2.1) * Math.sin(z * 2.3)));
    else if (zid === 'grave') c.lerp(ash, wz * 0.85);
    else if (zid === 'sanct') c.lerp(cor, wz * 0.9);
    else if (zid === 'secret') c.lerp(dirt, wz * 0.5);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
  const road=new Float32Array(pos.count);
  for(let i=0;i<pos.count;i++)road[i]=roadDistance(pos.getX(i),pos.getZ(i));
  g.setAttribute('road',new T.BufferAttribute(road,1));
  const paving=pavingMaterial();
  const tm = new T.MeshLambertMaterial({ vertexColors: true });
  tm.onBeforeCompile = sh => {
    sh.uniforms.paving={value:paving};sh.uniforms.groundAO={value:art.groundAO};sh.uniforms.wet=art.wet;
    sh.uniforms.uTime = { value: 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float road; varying float vRoad; varying vec3 vWP; varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad=road; vWP=(modelMatrix*vec4(position,1.)).xyz; vUp=normalize(mat3(modelMatrix)*normal).y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; varying float vUp; varying float vRoad; uniform sampler2D paving,groundAO; uniform float wet; uniform float uTime;
float th(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float tn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x),f.y); }`).replace('#include <color_fragment>', `#include <color_fragment>
{ float n1=tn(vWP.xz*1.7), n2=tn(vWP.xz*6.3+3.1), n3=tn(vWP.xz*.21);
  float edge=vRoad+(n1-.5)*.55+(n3-.5)*.9;
  float path=(1.-smoothstep(-.32,.34,edge))*(1.-smoothstep(37.,41.,vWP.z));
  vec2 uv=vec2(vWP.x,vWP.z+.078*sin(vWP.x*1.3));
  vec3 pavers=texture2D(paving,uv/5.).rgb;
  vec3 slate=mix(vec3(.45,.32,.24),vec3(.235,.28,.34),smoothstep(5.,39.,vWP.x));
  diffuseColor.rgb=mix(diffuseColor.rgb,slate*pavers*pavers,path*.96);
  float ward=smoothstep(38.,49.,vWP.z)*(1.-smoothstep(7.,10.,abs(vWP.x)));
  vec3 gravel=texture2D(paving,vWP.xz/2.7).rgb;
  vec3 granite=mix(vec3(.088,.091,.135),vec3(.32,.218,.164),n3)*gravel*gravel;
  granite=mix(granite,vec3(.058,.105,.062),smoothstep(3.9,5.7,abs(vWP.x)+n1*.65));
  diffuseColor.rgb=mix(diffuseColor.rgb,granite,ward*.89);
  float dampness=wet*smoothstep(29.,48.,vWP.x)*smoothstep(.76,.99,vUp);
  float pool=smoothstep(.43,.61,n3+.15*(n1-.5))*dampness;
  float fresnel=pow(1.-abs(normalize(cameraPosition-vWP).y),3.);
  diffuseColor.rgb*=1.-.27*dampness;
  diffuseColor.rgb+=pool*(.03+.6*fresnel)*vec3(.19,.38,.53);
  diffuseColor.rgb*=mix(.22,1.,texture2D(groundAO,vWP.xz/240.+.5).r);
  diffuseColor.rgb*=.78+.32*n1+.18*n2-.1;
  diffuseColor.rgb*=.9+.2*n3;
  float strat=tn(vec2(vWP.y*3.2,(vWP.x+vWP.z)*.15)); diffuseColor.rgb*=mix(1.,.82+.3*strat,smoothstep(.0,.5,1.-clamp(vUp,0.,1.)));
  float cs=tn(vWP.xz*.018+vec2(uTime*.012,uTime*.006))*.7+tn(vWP.xz*.045-uTime*.01)*.3;
  diffuseColor.rgb*=1.-smoothstep(.5,.8,cs)*.32; }`);
    swayShaders.push(sh);
  };
  const t = new T.Mesh(g, tm); t.receiveShadow = true; scene.add(t);
  // height texture for shore foam / depth tint in the water shader
  const HS = 128, hd = new Uint8Array(HS * HS * 4);
  for (let j = 0; j < HS; j++) for (let i = 0; i < HS; i++) { const wx = (i / (HS - 1) - 0.5) * SIZE, wz = (j / (HS - 1) - 0.5) * SIZE; const hh = heightAt(wx, wz); const v = clamp((hh + 6) / 60, 0, 1); hd[(j * HS + i) * 4] = Math.round(v * 255); hd[(j * HS + i) * 4 + 3] = 255; }
  HEIGHT_TEX = new T.DataTexture(hd, HS, HS, T.RGBAFormat); HEIGHT_TEX.minFilter = T.LinearFilter; HEIGHT_TEX.magFilter = T.LinearFilter; HEIGHT_TEX.needsUpdate = true;
  const wmat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { uTime: { value: 0 }, uH: { value: HEIGHT_TEX }, uSun: { value: SUN_DIR.clone() }, uCor: { value: 0 } }]),
    vertexShader: `varying vec3 vWP; varying vec2 vUV;
#include <fog_pars_vertex>
void main(){ vec4 wp=modelMatrix*vec4(position,1.); vWP=wp.xyz; vUV=position.xz; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `varying vec3 vWP; varying vec2 vUV; uniform float uTime,uCor; uniform sampler2D uH; uniform vec3 uSun;
#include <fog_pars_fragment>
float wh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float wn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 tuv=vWP.xz/240.+.5; float hh=texture2D(uH,tuv).r*60.-6.; float depth=clamp(-1.05-hh,0.,6.);
  vec2 q=vWP.xz*.35; float t=uTime;
  float e=.08; float a=wn(q+vec2(t*.3,t*.2))+wn(q*2.1-vec2(t*.4,-t*.1))*.5;
  float ax=wn(q+vec2(e,0.)+vec2(t*.3,t*.2))+wn((q+vec2(e,0.))*2.1-vec2(t*.4,-t*.1))*.5;
  float az=wn(q+vec2(0.,e)+vec2(t*.3,t*.2))+wn((q+vec2(0.,e))*2.1-vec2(t*.4,-t*.1))*.5;
  vec3 n=normalize(vec3((a-ax)*3.,1.,(a-az)*3.));
  vec3 V=normalize(cameraPosition-vWP); float fr=pow(1.-max(dot(n,V),0.),3.);
  vec3 R=reflect(-V,n); float rh=clamp(R.y,0.,1.);
  vec3 skyc=mix(vec3(.9,.5,.4),vec3(.12,.1,.3),smoothstep(0.,.5,rh)); skyc=mix(skyc,vec3(.1,.3,.34),uCor);
  vec3 deep=mix(vec3(.04,.10,.16),vec3(.02,.14,.16),uCor), shal=mix(vec3(.18,.34,.36),vec3(.14,.4,.4),uCor);
  vec3 col=mix(shal,deep,smoothstep(0.,2.5,depth));
  col=mix(col,skyc*.7,fr*.6+.1);
  vec3 sd=normalize(vec3(-.22,.31,-1.)); float sp=pow(max(dot(R,sd),0.),180.); col+=vec3(1.,.8,.55)*sp*4.;
  float glint=step(.985,wn(vWP.xz*3.+t*.8))*.6; col+=glint*vec3(1.,.85,.7)*.5*(1.-fr*.5);
  float foam=smoothstep(.55,.0,depth)*(.6+.4*sin(vWP.x*2.+vWP.z*2.+t*2.+a*6.)); col=mix(col,vec3(.9,.92,.95),clamp(foam,0.,1.)*.3);
  col=pow(col,vec3(2.2)); gl_FragColor=vec4(col,clamp(.55+depth*.25+fr*.3+foam*.4,0.,.96));
#include <fog_fragment>
}`
  });
  const w = new T.Mesh(new T.PlaneGeometry(SIZE, SIZE, 1, 1).rotateX(-Math.PI / 2), wmat); WATER_MAT = wmat;
  w.position.y = WATER_Y; scene.add(w);
})();

/* ===== Vegetation (instanced) ===== */
const TREES = [];
function freeSpot(x, z, pad) {
  const o = terrainAt(x, z);
  if (o.wp > 0.02 || o.wz > 0.02 || o.h < -0.6 || o.h > 9) return false;
  if (Math.hypot(x, z) > 82) return false;
  return !zoneAt(x, z, pad || 10);
}
(function vegetation() {
  const cedarT = [], cedarL = [[], [], []], cherryT = [], cherryB = [[], [], []], cherryC = [[], [], []], deadT = [], deadB = [], rocks = [], rockC = [];
  const pinkCols = [new T.Color(0xf2b6c6), new T.Color(0xe8a0b8), new T.Color(0xf6c8d2), new T.Color(0xe8803a), new T.Color(0xd5603a)];
  let tries = 0;
  while (TREES.length < 330 && tries++ < 6000) {
    const x = rr(-85, 85), z = rr(-85, 85);
    if (!freeSpot(x, z, 7)) continue;
    if (TREES.some(t => Math.hypot(t.x - x, t.z - z) < 4.2)) continue;
    const y = heightAt(x, z), s = rr(0.8, 1.5), ry = rr(0, 6.28), kind = rnd();
    TREES.push({ x, z });
    addCircle(x, z, 0.55 * s);
    if (kind < 0.5) {
      cedarT.push(mtx(x, y + 2.5 * s, z, s, s, s, ry));
      [[3.4, 1, 1], [5.0, 0.76, 0.85], [6.5, 0.5, 0.7]].forEach((l, i) => cedarL[i].push(mtx(x, y + l[0] * s, z, s * l[1] * 1.1, s * l[2], s * l[1] * 1.1, ry)));
    } else if (kind < 0.8) {
      cherryT.push(mtx(x, y + 2.2 * s, z, s, s * 0.9, s, ry));
      const pc = pinkCols[(rnd() * (Math.abs(x) > 35 ? 5 : 3)) | 0];
      [[0, 5.0, 0, 1.15], [1.3, 4.1, 0.6, 0.8], [-1.1, 4.4, -0.7, 0.85]].forEach((l, i) => { cherryB[i].push(mtx(x + l[0] * s, y + l[1] * s, z + l[2] * s, s * l[3], s * l[3] * 0.8, s * l[3], ry)); cherryC[i].push(pc); });
    } else {
      deadT.push(mtx(x, y + 2.6 * s, z, s * 0.8, s * 1.1, s * 0.8, ry));
      deadB.push(mtx(x + 0.35 * s, y + 4.3 * s, z, s, s, s, ry, -0.9), mtx(x - 0.3 * s, y + 3.6 * s, z + 0.2, s * 0.8, s * 0.8, s, ry, 0.8));
    }
  }
  for (let i = 0, k = 0; i < 4000 && k < 140; i++) {
    const x = rr(-85, 85), z = rr(-85, 85);
    const o = terrainAt(x, z);
    if (o.wp > 0.02 || o.wz > 0.02 || Math.hypot(x, z) > 84) continue;
    const s = rr(0.5, 2.1); k++;
    rocks.push(mtx(x, o.h + s * 0.25, z, s, s * rr(0.5, 0.9), s * rr(0.8, 1.1), rr(0, 6)));
    rockC.push(hslc(0.74, 0.12, rr(0.25, 0.4)));
    if (s > 1.1) addCircle(x, z, s * 0.8, true);
  }
  const trunkM = M(0x5b3a2a), deadM = M(0x3a2c34);
  makeInst(new T.CylinderGeometry(0.22, 0.4, 5, 6), trunkM, cedarT, true);
  const needles=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const cedar=makeInst(crown(false),needles,cedarL.flat(),true);cedar.receiveShadow=true;
  makeInst(new T.CylinderGeometry(0.2, 0.36, 4.4, 6), M(0x6a4636), cherryT, true);
  const blobG = new T.IcosahedronGeometry(1.9, 1), bm = M(0xffffff);
  orchard(cherryT,cherryC[0]);
  makeInst(new T.CylinderGeometry(0.15, 0.33, 5.2, 5), deadM, deadT, true);
  makeInst(new T.CylinderGeometry(0.06, 0.14, 2.6, 4), deadM, deadB, true);
  makeInst(new T.DodecahedronGeometry(1, 0), M(0xffffff), rocks, true, rockC);
  // bamboo groves
  const bam = [], bamL = [], bamC = [];
  [[30, -34, 15], [-40, -24, 11], [62, -30, 9]].forEach(gr => {
    for (let i = 0; i < 90; i++) {
      const a = rr(0, 6.28), d = Math.sqrt(rnd()) * gr[2], x = gr[0] + Math.cos(a) * d, z = gr[1] + Math.sin(a) * d;
      const o = terrainAt(x, z);
      if (o.wp > 0.02 || o.wz > 0.02 || o.h < -0.5) continue;
      const s = rr(0.8, 1.3);
      bam.push(mtx(x, o.h + 4.4 * s, z, 1, s, 1, 0)); bamL.push(mtx(x, o.h + 8.4 * s, z, s, s, s, rr(0, 6)));
      bamC.push(hslc(rr(0.2, 0.26), 0.45, rr(0.35, 0.5)));
      if (rnd() < 0.5) addCircle(x, z, 0.15);
    }
  });
  const bmat = swayMat(0.035);
  makeInst(new T.CylinderGeometry(0.07, 0.1, 8.8, 5, 6), bmat, bam, true, bamC);
  const fronds=swayMat(.085,T.DoubleSide);fronds.vertexColors=true;
  makeInst(crown(true),fronds,bamL,false,bamC).receiveShadow=true;
  // grass tufts
  const gg=grasses(),grassMat=swayMat(.19,T.DoubleSide);
  grassMat.vertexColors=true;
  const gm = [], gc = [];
  for (let i = 0, k = 0; i < 50000 && k < 22000; i++) {
    const x = rr(-84, 84), z = rr(-84, 84), o = terrainAt(x, z);
    if (o.wp > 0.35 || o.wz > 0.4 || o.h < -0.3 || o.h > 11 || Math.hypot(x, z) > 84) continue;
    const s = rr(0.7, 1.6); k++;
    gm.push(mtx(x, o.h, z, s, s * rr(0.7, 1.3), s, rr(0, 6)));
    gc.push(hslc(rr(0.24, 0.34), 0.55, rr(0.2, 0.38)));
  }
  plotFoliage(makeInst(gg,grassMat,gm,false,gc)).receiveShadow=true;
})();

/* ===== Ambient particles ===== */
const PET_N = 380, petals = new Float32Array(PET_N * 3), petalV = [];
for (let i = 0; i < PET_N; i++) { petals[i * 3] = rr(-40, 40); petals[i * 3 + 1] = rr(0, 22); petals[i * 3 + 2] = rr(-40, 40); petalV.push([rr(0.6, 1.4), rr(-0.8, -0.3), rr(0.2, 0.9), rr(0, 6)]); }
const petalPts=petalField(PET_N);
const MOTE_N = 260, motes = new Float32Array(MOTE_N * 3);
for (let i = 0; i < MOTE_N; i++) { motes[i * 3] = rr(-35, 35); motes[i * 3 + 1] = rr(0, 14); motes[i * 3 + 2] = rr(-35, 35); }
const moteGeo = new T.BufferGeometry(); moteGeo.setAttribute('position', new T.BufferAttribute(motes, 3));
const moteMat = new T.PointsMaterial({ size: 0.15, map: SOFT, color: 0xffb860, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
const motePts = new T.Points(moteGeo, moteMat); motePts.frustumCulled = false; scene.add(motePts);
function updateAmbient(dt, px, py, pz) {
  const t = G.time;
  for (let i = 0; i < PET_N; i++) {
    const v = petalV[i];
    petals[i * 3] += (v[0] * 0.9 + Math.sin(t * 1.3 + v[3]) * 0.6) * dt;
    petals[i * 3 + 1] += v[1] * dt;
    petals[i * 3 + 2] += (v[2] + Math.cos(t * 1.1 + v[3]) * 0.5) * dt;
    if (petals[i * 3 + 1] < py - 1 + 0) petals[i * 3 + 1] += 22;
    for (let a = 0; a < 3; a += 2) { const o = a === 0 ? px : pz; if (petals[i * 3 + a] - o > 40) petals[i * 3 + a] -= 80; if (petals[i * 3 + a] - o < -40) petals[i * 3 + a] += 80; }
  }
  flutter(t);
  for (let i = 0; i < MOTE_N; i++) {
    motes[i * 3 + 1] += (0.35 + (i % 5) * 0.12) * dt; motes[i * 3] += Math.sin(t * 0.7 + i) * 0.25 * dt;
    if (motes[i * 3 + 1] > py + 14) motes[i * 3 + 1] = py - 1;
    for (let a = 0; a < 3; a += 2) { const o = a === 0 ? px : pz; if (motes[i * 3 + a] - o > 35) motes[i * 3 + a] -= 70; if (motes[i * 3 + a] - o < -35) motes[i * 3 + a] += 70; }
  }
  moteGeo.attributes.position.needsUpdate = true;
}
/* ===== Structures, landmarks, interactables ===== */
const FLAMES = [], INTER = [], CLOTHS = [];
const zoneLightsPos = { camp: [0, 3, 58], plaza: [0, 4, 22], court: [-52, 5, 12], grave: [52, 4, 6], sanct: [0, 10, -56] };
let ST_chest = null;
const flameMat = (c) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(1.7), transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false });
function flame(x, y, z, s, color) {
  const g = new T.Group(); g.position.set(x, y, z); scene.add(g);
  const a = mesh(new T.ConeGeometry(0.22 * s, 0.7 * s, 6), flameMat(color), 0, 0.35 * s, 0, g, false);
  const b = mesh(new T.ConeGeometry(0.13 * s, 0.5 * s, 5), flameMat(0xfff0b0), 0, 0.28 * s, 0, g, false);
  FLAMES.push({ g, a, b, s, ph: rr(0, 9) });
  return g;
}
function clothMat(color) {
  const m = new T.MeshLambertMaterial({ color, map:painted('cloth').map, side: T.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = { value: 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `vec3 transformed=vec3(position);
float k=clamp(-position.y*.35,0.,1.);
transformed.z+=sin(uTime*2.6+position.y*2.2+position.x*2.)*.16*k;
transformed.x+=sin(uTime*1.9+position.y*1.5)*.05*k;`);
    swayShaders.push(sh);
  };
  return m;
}
function banner(x, z, color, rot, h) {
  const y = heightAt(x, z), g = new T.Group(); g.position.set(x, y, z); g.rotation.y = rot || 0; scene.add(g);
  const H = h || 4.2;
  mesh(new T.CylinderGeometry(0.07, 0.09, H, 6), M(0x3a2a24), 0, H / 2, 0, g);
  mesh(new T.BoxGeometry(1.5, 0.08, 0.08), M(0x3a2a24), 0.7, H - 0.1, 0, g);
  const cg = new T.PlaneGeometry(1.2, 2.6, 4, 10); cg.translate(0.7, -1.3, 0);
  const c = mesh(cg, clothMat(color), 0, H - 0.18, 0, g, true);
  c.receiveShadow = false;
  addCircle(x, z, 0.2);
}
function stoneLantern(x, z, s) {
  s = s || 1; const y = heightAt(x, z), g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); scene.add(g);
  const st = M(0x9b8f86);
  mesh(new T.CylinderGeometry(0.34, 0.42, 0.3, 8), st, 0, 0.15, 0, g);
  mesh(new T.CylinderGeometry(0.1, 0.13, 0.9, 6), st, 0, 0.75, 0, g);
  mesh(new T.BoxGeometry(0.5, 0.42, 0.5), st, 0, 1.4, 0, g);

  mesh(new T.ConeGeometry(0.58, 0.4, 4), st, 0, 1.8, 0, g).rotation.y = Math.PI / 4;
  carveLantern(g,st);
  addCircle(x, z, 0.4 * s);
  g.userData.masonry=true;
}
function torii(x, z, rot, s) {
  s = s || 1; const y = heightAt(x, z), g = new T.Group(); g.position.set(x, y, z); g.rotation.y = rot || 0; g.scale.setScalar(s); scene.add(g);
  const red = M(0xb53325), blk = M(0x1d1620);
  [-3.4, 3.4].forEach(px => { mesh(new T.CylinderGeometry(0.34, 0.42, 7.2, 10), red, px, 3.6, 0, g); mesh(new T.CylinderGeometry(0.46, 0.46, 0.5, 10), blk, px, 0.25, 0, g); addCircle(x + Math.cos(rot || 0) * px * s, z - Math.sin(rot || 0) * px * s, 0.5 * s); });
  mesh(new T.BoxGeometry(9.6, 0.5, 0.7), red, 0, 6.2, 0, g);
  const top = mesh(new T.BoxGeometry(11.4, 0.5, 0.9), blk, 0, 7.3, 0, g); top.rotation.z = 0;
  mesh(new T.BoxGeometry(12.2, 0.18, 1.0), blk, 0, 7.65, 0, g);
  mesh(new T.BoxGeometry(0.4, 1.3, 0.5), red, 0, 6.85, 0, g);
}
function pillar(x, z, h, broken, r) {
  const first=scene.children.length;
  const y = heightAt(x, z), st = M(0xa89e90); r = r || 0.8;
  mesh(new T.CylinderGeometry(r * 1.35, r * 1.5, 0.5, 8), st, x, y + 0.25, z);
  const hh = broken ? h * rr(0.35, 0.6) : h;
  const p = mesh(new T.CylinderGeometry(r * 0.85, r, hh, 8), st, x, y + 0.5 + hh / 2, z); p.rotation.y = rr(0, 3);
  if (!broken) mesh(new T.CylinderGeometry(r * 1.3, r * 0.9, 0.5, 8), st, x, y + 0.75 + hh, z);
  else { const c = mesh(new T.DodecahedronGeometry(r * 0.9, 0), st, x + rr(1, 2), y + 0.4, z + rr(-1, 1)); c.scale.y = 0.6; }
  addCircle(x, z, r * 1.2);
  for(const m of scene.children.slice(first))m.userData.masonry=true;
}
function wallSeg(x0, x1, z0, z1, h, col) {
  const y = Math.min(heightAt(x0, z0), heightAt(x1, z1)), st = M(col || 0x8f8579);
  const w = x1 - x0, d = z1 - z0;
  const m = mesh(new T.BoxGeometry(w, h, d), st, (x0 + x1) / 2, y + h / 2 - 0.2, (z0 + z1) / 2);
  addBox(x0, x1, z0, z1); return m;
}
function brazier(x, z, color, s) {
  s = s || 1; const y = heightAt(x, z);
  const prof = [[0.001, 0], [0.18, 0], [0.12, 0.5], [0.12, 0.8], [0.4, 1.0], [0.46, 1.15], [0.38, 1.1], [0.001, 0.95]].map(p => new T.Vector2(p[0] * s, p[1] * s));
  mesh(new T.LatheGeometry(prof, 10), M(0x2a2228), x, y, z);
  flame(x, y + 1.0 * s, z, 1.5 * s, color);
  addCircle(x, z, 0.4 * s);
  return { x, y: y + 1.5 * s, z };
}
function tent(x, z, rot, color) {
  const y = heightAt(x, z), g = new T.Group(); g.position.set(x, y, z); g.rotation.y = rot; scene.add(g);
  const c = mesh(new T.ConeGeometry(3, 3.2, 4), M(color), 0, 1.6, 0, g); c.rotation.y = Math.PI / 4; c.scale.set(1, 1, 0.9);
  mesh(new T.BoxGeometry(0.1, 3.8, 0.1), M(0x3a2a24), 0, 1.9, 0, g);
  addCircle(x, z, 2.3);
}
function pagoda(x, z, tiers) {
  const y = heightAt(x, z), g = new T.Group(); g.position.set(x, y, z); scene.add(g);
  const wood = M(0x4a2e2a), roof = M(0x242030), red = M(0xa83226);
  mesh(new T.CylinderGeometry(6.4, 7, 1.2, 8), M(0x6e6578), 0, 0.6, 0, g);
  let cy = 1.2;
  for (let i = 0; i < tiers; i++) {
    const s = 1 - i * 0.14;
    mesh(new T.CylinderGeometry(3.4 * s, 3.6 * s, 3.2, 8), i % 2 ? wood : red, 0, cy + 1.6, 0, g);
    const r = mesh(new T.ConeGeometry(6 * s, 1.8, 8), roof, 0, cy + 4.0, 0, g); r.scale.y = 0.9;
    cy += 4.2;
  }
  mesh(new T.CylinderGeometry(0.08, 0.14, 3.6, 5), M(0xe8b85c), 0, cy + 1.2, 0, g);
  addCircle(x, z, 6.6);
  return g;
}
function bellObject(x, z) {
  const y = heightAt(x, z), g = new T.Group(); g.position.set(x, y, z); scene.add(g);
  const wood = M(0x4a2e2a);
  [-3.4, 3.4].forEach(px => { mesh(new T.CylinderGeometry(0.34, 0.44, 8.6, 8), wood, px, 4.3, 0, g); addCircle(x + px, z, 0.6); });
  mesh(new T.BoxGeometry(8.6, 0.6, 0.7), wood, 0, 8.6, 0, g);
  const bellG = new T.Group(); bellG.position.y = 8.2; g.add(bellG);
  const pts = [[0.001, 0], [0.5, 0.0], [0.6, -0.5], [0.85, -1.3], [1.2, -2.2], [1.55, -3.0], [1.75, -3.6], [1.9, -3.9], [1.75, -3.95], [1.5, -3.7], [0.001, -3.5]].map(p => new T.Vector2(p[0], p[1] - 0.15));
  const bm = new T.MeshPhongMaterial({ color: 0x7a5a30, shininess: 70, specular: 0xffcc80, emissive: 0x000000 });
  const bell = mesh(new T.LatheGeometry(pts, 20), bm, 0, 0, 0, bellG); bell.material.side = T.DoubleSide;
  [-1.2, -2.3].forEach(yy => mesh(new T.TorusGeometry(1.2 + (-yy - 1.2) * 0.35, 0.07, 6, 24), M(0xc89a4a), 0, yy, 0, bellG).rotation.x = Math.PI / 2);
  const glow = new T.Sprite(new T.SpriteMaterial({ map: SOFT, color: 0x52d6c8, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
  glow.scale.set(7, 7, 1); glow.position.set(0, -3, 0); bellG.add(glow);
  addCircle(x, z, 2.0);
  return { g, bellG, bm, glow };
}
function gravestone(x, z) {
  const y = heightAt(x, z), s = rr(0.8, 1.3), st = M(0x7f7886);
  const b = mesh(new T.BoxGeometry(0.7 * s, 1.1 * s, 0.22), st, x, y + 0.5 * s, z); b.rotation.set(rr(-0.15, 0.15), rr(0, 6), rr(-0.2, 0.2));
  const c = mesh(new T.CylinderGeometry(0.35 * s, 0.35 * s, 0.22, 8), st, 0, 0.55 * s, 0, b); c.rotation.x = Math.PI / 2;
  addCircle(x, z, 0.4, true);
  b.userData.masonry=true;
}
function crystal(color, s) {
  const g = new T.Group();
  cutGem(g,color,s);
  const gl = new T.Sprite(new T.SpriteMaterial({ map: SOFT, color, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.48 }));
  gl.scale.set(2.4 * s, 2.4 * s, 1); g.add(gl); scene.add(g); return g;
}
const MIST = [];
function mist(cx, cz, r, n, op) {
  for (let i = 0; i < n; i++) {
    const sp = new T.Sprite(new T.SpriteMaterial({ map: SOFT, color: 0xb8a8c8, transparent: true, opacity: op || 0.16, depthWrite: false }));
    const a = rr(0, 6.28), d = Math.sqrt(rnd()) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    sp.position.set(x, heightAt(x, z) + rr(0.8, 2), z); const sc = rr(10, 20); sp.scale.set(sc, sc * 0.35, 1);
    sp.userData = { bx: x, ph: rr(0, 6) }; scene.add(sp); MIST.push(sp);
  }
}
function addInter(o) { INTER.push(o); return o; }

/* ---- Stone path tiles ---- */
(function pathTiles() {
  const tiles = [], cols = [];
  const seg = (x0, z0, x1, z1, w) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 1.7), ang = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i <= n; i++) for (let s = -1; s <= 1; s += 2) {
      const t = i / n, x = lerp(x0, x1, t) + Math.cos(ang) * s * rr(0.7, w), z = lerp(z0, z1, t) - Math.sin(ang) * s * rr(0.7, w) + rr(-0.3, 0.3);
      if (zoneAt(x, z, -2) && zoneAt(x, z, -2).id !== 'camp') continue;
      tiles.push(mtx(x, heightAt(x, z) + 0.05, z, rr(0.5, 0.9), 0.1, rr(0.5, 0.9), rr(0, 6))); cols.push(new T.Color().setHSL(0.08, 0.08, rr(0.32, 0.48)).convertSRGBToLinear());
    }
  };
  seg(0, 58, 0, 24, 2.3); seg(0, 20, 0, -12, 2.3); seg(-6, 22, -40, 12, 1.8); seg(6, 22, 40, 8, 1.8);
  // Retain the original seeded sequence for the downstream world layout.
  // Only weathered edge stones remain outside the continuous paved roadway.
  const edge=[],colors=[];
  tiles.forEach((m,i)=>{
    const p=m.elements;
    if(p[14]>38||roadDistance(p[12],p[14])<.09)return;
    p[13]-=.036;edge.push(m);colors.push(cols[i]);
  });
  makeInst(new T.BoxGeometry(),painted('stone'),edge,false,colors).receiveShadow=true;
})();
/* ---- Camp ---- */
const CAMP_FIRE = { x: 0, z: 60 };
(function camp() {
  const y = heightAt(0, 60);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; mesh(new T.DodecahedronGeometry(0.34, 0), M(0x6d6270), Math.cos(a) * 1.5, y + 0.15, 60 + Math.sin(a) * 1.5); }
  for (let i = 0; i < 4; i++) { const l = mesh(new T.CylinderGeometry(0.11, 0.13, 1.5, 6), M(0x4a2e22), Math.cos(i * 1.57) * 0.3, y + 0.35, 60 + Math.sin(i * 1.57) * 0.3); l.rotation.set(Math.sin(i * 1.57) * 1.0, 0, -Math.cos(i * 1.57) * 1.0); }
  flame(0, y + 0.2, 60, 1.46, 0xff7a30); addCircle(0, 60, 1.7);
  
  torii(0, 46, 0, 1.0); torii(0, 34, 0, 0.8);
  stoneLantern(-4, 54); stoneLantern(4, 54); stoneLantern(-3, 41, 0.9); stoneLantern(3, 41, 0.9);
  banner(-11, 58, 0xa83226, 0.3); banner(11, 59, 0xa83226, -0.3);
  mist(0, 50, 22, 6, 0.1);
  addInter({ id: 'fire', x: 0, z: 60, r: 3.6, label: () => 'Rest at the fire', can: () => G.state === 'play', act: () => openShrine() });
})();

/* ---- Plaza ---- */
const signParts = [], signBounds = new T.Box3(), signSight = new T.Ray();
function updateSignVisibility() {
  signSight.origin.copy(camera.position);
  signSight.direction.set(P.x, P.y + 1.25, P.z).sub(camera.position);
  const distance = signSight.direction.length();
  signSight.direction.normalize();
  const visible = G.state !== 'play' || !signSight.intersectBox(signBounds, _v3)
    || camera.position.distanceTo(_v3) > distance;
  for (const part of signParts) part.visible = visible;
}
(function plaza() {
  const y = heightAt(0, 22);
  mesh(new T.CylinderGeometry(7, 7.4, 0.3, 24), pavingMaterial(0x9a8e82,'plaza'), 0, y + 0.1, 22, null, false).receiveShadow = true;
  mesh(new T.TorusGeometry(4.6, 0.1, 6, 40), M(0xe8b85c), 0, y + 0.3, 22, null, false).rotation.x = Math.PI / 2;
  [[-5, 17], [5, 17], [-5, 27], [5, 27]].forEach(p => stoneLantern(p[0], p[1], 1.1));
  // broken statue of the old master at the crossroads
  mesh(new T.CylinderGeometry(1.1, 1.3, 1.6, 8), M(0x8f8579), 0, y + 0.9, 22);
  const sb = mesh(new T.CylinderGeometry(0.5, 0.65, 2.0, 8), M(0xa89e90), 0, y + 2.6, 22); sb.scale.z = 0.7;
  mesh(new T.SphereGeometry(0.42, 10, 8), M(0xa89e90), 0.1, y + 3.9, 22);
  mesh(new T.DodecahedronGeometry(0.5, 0), M(0xa89e90), 1.6, y + 0.3, 23);
  addCircle(0, 22, 1.4);
  banner(-10, 26, 0x6a4a58, 1.57, 3.6);
  const signStart = scene.children.length;
  // signpost
  const sp = mesh(new T.CylinderGeometry(0.1, 0.12, 3, 6), M(0x4a2e22), 7.5, y + 1.5, 29);
  [[-1.2, 0.5, 'W'], [1.2, 0.2, 'E'], [0, -0.1, 'N']].forEach((a, i) => { mesh(new T.BoxGeometry(1.3, 0.28, 0.06), M(0x6a4636), 7.5 + (i === 0 ? -0.5 : i === 1 ? 0.5 : 0), y + 2.7 - i * 0.4, 29, null, false).rotation.y = i * 0.5; });
  signParts.push(...scene.children.slice(signStart));
  for (const part of signParts) signBounds.expandByObject(part);
  signBounds.expandByScalar(.32);
  addCircle(7.5, 29, 0.25);
  addInter({ id: 'sign', x: 7.5, z: 29, r: 3, label: () => 'Read the signpost', can: () => G.state === 'play', act: () => say([['Signpost', 'West: the Courtyard of Echoes. East: the Hush Graveyard. North: the Bell Gate.'], ['Signpost', 'Someone has scratched below it: "Do not answer the bell."']]) });
  mist(0, 28, 14, 4, 0.1);
})();

/* ---- Courtyard of Echoes ---- */
const COURT = { x: -52, z: 12 };
(function courtyard() {
  const cx = COURT.x, cz = COURT.z, y = heightAt(cx, cz);
  mesh(new T.CylinderGeometry(7.5, 8, 0.4, 28), pavingMaterial(0xa09486,'court'), cx, y + 0.1, cz, null, false);
  mesh(new T.TorusGeometry(5.2, 0.12, 6, 48), M(0xd8452c), cx, y + 0.34, cz, null, false).rotation.x = Math.PI / 2;
  mesh(new T.TorusGeometry(2.4, 0.1, 6, 36), M(0xe8b85c), cx, y + 0.34, cz, null, false).rotation.x = Math.PI / 2;
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28 + 0.2, broken = (i % 3 === 1); pillar(cx + Math.cos(a) * 15, cz + Math.sin(a) * 15, 5.2, broken, 0.75); }
  // ruined hall on the west edge
  wallSeg(cx - 21, cx - 19.6, cz - 14, cz - 4, 4.4); wallSeg(cx - 21, cx - 19.6, cz + 2, cz + 16, 3.6);
  wallSeg(cx - 21, cx - 12, cz - 16, cz - 14.6, 2.8); wallSeg(cx - 21, cx - 14, cz + 16, cz + 17.4, 2.2);
  const by = heightAt(cx - 20, cz - 1); // lintel over the gap in the hall wall
  mesh(new T.BoxGeometry(1.8, 0.7, 7.2), M(0x6a4636), cx - 20.3, by + 5.3, cz - 1);
  [[-4.2, 0], [4.8, 1]].forEach(p => { pillar(cx - 20.3, cz - 1 + p[0], 5, false, 0.55); });
  [[cx + 10, cz + 10], [cx - 10, cz + 10], [cx + 10, cz - 10], [cx - 10, cz - 10]].forEach(p => brazier(p[0], p[1], 0xff8a3c));
  banner(cx + 17.5, cz + 4, 0xa83226, 1.4); banner(cx + 17.5, cz - 6, 0xa83226, 1.7); banner(cx - 6, cz + 17, 0x6a4a58, 0.1);
  for (let i = 0; i < 12; i++) { const a = rr(0, 6.28), d = rr(8, 18); const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (Math.hypot(x - cx, z - cz) > 9) mesh(new T.DodecahedronGeometry(rr(0.3, 0.7), 0), M(0x8f8579), x, heightAt(x, z) + 0.2, z); }
  mist(cx, cz, 18, 4, 0.1);
  // journal (lore, optional)
  mesh(new T.BoxGeometry(0.5, 0.1, 0.7), M(0xc8b890), cx - 16, heightAt(cx - 16, cz + 8) + 0.5, cz + 8, null, false);
  mesh(new T.CylinderGeometry(0.5, 0.6, 0.45, 8), M(0x8f8579), cx - 16, heightAt(cx - 16, cz + 8) + 0.2, cz + 8);
  addInter({ id: 'journal', x: cx - 16, z: cz + 8, r: 2.6, label: () => 'Read the torn journal', can: () => G.state === 'play', act: () => say([['Torn journal', 'The bell rang at dusk and Brother Aoi stopped mid-prayer. His eyes went white.'], ['Torn journal', 'The Abbot told us to be calm. The Abbot has not spoken since. Please, someone ring it right.']]) });
})();

/* ---- Hush Graveyard ---- */
const GRAVE = { x: 52, z: 6 };
(function graveyard() {
  const cx = GRAVE.x, cz = GRAVE.z, y = heightAt(cx, cz);
  mesh(new T.CylinderGeometry(7, 7.6, 0.3, 26), pavingMaterial(0x756d7c,'grave'), cx, y + 0.08, cz, null, false);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.28, x = cx + Math.cos(a) * 12, z = cz + Math.sin(a) * 12, hy = heightAt(x, z);
    const m = mesh(new T.BoxGeometry(1.1, 4.2 + (i % 3) * 0.6, 0.9), M(0x6e6578), x, hy + 2.1, z); m.rotation.y = -a; m.rotation.z = (i % 2 ? 0.05 : -0.04);
    mesh(new T.BoxGeometry(.14,.55,.16), new T.MeshBasicMaterial({ color: 0x52d6c8 }), x - Math.cos(a)*.655, hy + 3, z - Math.sin(a)*.655, null, false).rotation.y = -a;
    addCircle(x, z, 0.85);
  }
  for (let i = 0; i < 46; i++) { const a = rr(0, 6.28), d = rr(14, 25); gravestone(cx + Math.cos(a) * d, cz + Math.sin(a) * d); }
  // a few dead trees inside the yard
  for (let i = 0; i < 6; i++) { const a = rr(0, 6.28), d = rr(15, 24), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, yy = heightAt(x, z); mesh(new T.CylinderGeometry(0.15, 0.35, 5, 5), M(0x3a2c34), x, yy + 2.5, z); const b = mesh(new T.CylinderGeometry(0.05, 0.14, 2.4, 4), M(0x3a2c34), x + 0.5, yy + 4.2, z); b.rotation.z = -0.9; addCircle(x, z, 0.4); }
  [[cx - 13, cz + 14], [cx + 16, cz - 12], [cx - 14, cz - 14]].forEach(p => brazier(p[0], p[1], 0x52d6c8, 0.9));
  banner(cx - 18, cz, 0x3a3a4a, 1.5, 3.8);
  mist(cx, cz, 24, 9, 0.17);
})();

/* ---- Sanctum ---- */
const SANCT = { x: 0, z: -62, ax: 0, az: -56, bx: 0, bz: -74 };
let GATE = null, GATE2 = null, BELL = null, GATE_BOX = null, FOG_BOX = null;
(function sanctum() {
  const y = 7;
  mesh(new T.CylinderGeometry(17, 18.5, 0.6, 40), pavingMaterial(0x4a5260,'outer'), 0, y + 0.1, -56, null, false).receiveShadow = true;
  mesh(new T.CylinderGeometry(9, 9.5, 0.45, 32), pavingMaterial(0x5c6674,'bell'), 0, y + 0.36, -56, null, false);
  const ring = mesh(new T.TorusGeometry(7.2, 0.14, 6, 56), new T.MeshBasicMaterial({ color: 0x52d6c8 }), 0, y + 0.64, -56, null, false); ring.rotation.x = Math.PI / 2;
  const ring2 = mesh(new T.TorusGeometry(12, 0.1, 6, 64), new T.MeshBasicMaterial({ color: 0x2f8a84 }), 0, y + 0.45, -56, null, false); ring2.rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.28 + 0.4, px = Math.cos(a) * 14.5, pz = -56 + Math.sin(a) * 14.5;
    if (pz > -43 && Math.abs(px) < 6) continue;
    pillar(px, pz, 6.2, i % 4 === 3, 0.8);
    brazier(px * 0.88, -56 + (pz + 56) * 0.88, 0x52d6c8, 0.85);
  }
  BELL = bellObject(0, -72);
  pagoda(0, -82, 5);
  // gorge approach: stone steps up the ramp, lanterns on both sides
  for (let i = 0; i < 16; i++) {
    const z = -18 - i * 1.45, yy = heightAt(0, z);
    const st = mesh(new T.BoxGeometry(6.2, 0.35, 1.5), M(0x7f7887), 0, yy + 0.04, z, null, false); st.receiveShadow = true;
    if (i % 3 === 1) { stoneLantern(-3.9, z); stoneLantern(3.9, z); }
  }
  // sealed gate
  [-7.6, 7.6].forEach(px => { mesh(new T.CylinderGeometry(0.8, 1.0, 9, 8), M(0x6e6578), px, heightAt(0, -17) + 4.5, -17); addCircle(px, -17, 1.1); });
  mesh(new T.BoxGeometry(17, 1, 1.4), M(0x2d2838), 0, heightAt(0, -17) + 9.2, -17);
  const gm = new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{uTime:{value:0},uA:{value:1},shards:{value:new T.Vector2()},seal:{value:1}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 vUv;uniform float uTime,uA,seal;uniform vec2 shards;
    float line(float d){return 1.-smoothstep(.003,.009,abs(d));}
    void main(){
      vec2 p=(vUv-vec2(.5,.41))*vec2(1.69,1.);
      float a=atan(p.y,p.x),r=length(p);
      float ink=line(r-.236)+line(r-.222)+line(r-.169);
      ink+=line(r-.194)*step(.22,cos(a*32.+uTime*.7));
      ink+=line(r-.12*abs(cos(2.*a+uTime*.16)));
      float note=mix(shards.x,shards.y,step(0.,p.x));
      float jewel=abs(abs(p.x)-.366)+.68*abs(p.y);
      float glow=line(jewel-.05)+note*(1.-smoothstep(.03,.12,jewel));
      float ripple=.5+.5*sin(35.*vUv.x+uTime+2.*sin(9.*vUv.y-uTime));
      vec3 col=mix(vec3(.014,.035,.073),vec3(.06,.34,.34),ripple*.47+pow(1.-vUv.y,5.));
      col+=seal*(ink*vec3(.48,.98,.8)+glow*mix(vec3(.4,.33,.2),vec3(1.,.63,.18),note));
      gl_FragColor=vec4(col,uA*min(.97,.54+.18*ripple+seal*(ink+glow)));
      #include <encodings_fragment>
    }`
  });
  GATE = mesh(new T.PlaneGeometry(15.2, 9), gm, 0, heightAt(0, -17) + 4.6, -17, null, false);
  GATE.userData.mat = gm;
  GATE_BOX = { x0: -7.6, x1: 7.6, z0: -17.6, z1: -16.4 }; COL.b.push(GATE_BOX);
  // boss fog gate (closed behind the player during the fight)
  const gm2 = gm.clone(); gm2.uniforms.seal.value=0;
  GATE2 = mesh(new T.PlaneGeometry(14, 8), gm2, 0, y + 4, -41.2, null, false); GATE2.userData.mat = gm2; GATE2.visible = false;
  FOG_BOX = { x0: -8, x1: 8, z0: -41.8, z1: -40.6 };
  addInter({
    id: 'gate', x: 0, z: -14.5, r: 4.2,
    label: () => ST.shards >= 2 ? 'Offer the shards to the gate' : 'The gate hums. Two shards are missing',
    can: () => G.state === 'play' && !ST.gateOpen,
    act: () => { if (ST.shards >= 2) openGate(); else say([['Bell Gate', 'A voice of ringing metal: "Return what was broken. Two shards. Then I will answer."']]); }
  });
  zoneLightsPos.sanct = [0, 10, -56];
})();

/* ---- Secret nook ---- */
const MEMORY = [
  { id: 'm1', x: -72, z: -38, text: ['Memory stone', 'A child sits on this rock, tracing the bell with a finger. "Master, why does it sing in two voices?"'] },
  { id: 'm2', x: 61, z: -26, text: ['Memory stone', 'Your master, years younger, laughing at the foot of the stairs. "Ren, a fist is only a question. Ask it gently."'] },
  { id: 'm3', x: 14, z: 30, text: ['Memory stone', 'The Abbot kneels at the bell. "If it ever rings wrong, the one who rings it must be stopped. Even me."'] }
];
const memMeshes = [];
(function secret() {
  const cx = -72, cz = -38, y = heightAt(cx, cz);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; const m = mesh(new T.BoxGeometry(0.9, 2.6, 0.7), M(0x6e6578), cx + Math.cos(a) * 5, heightAt(cx + Math.cos(a) * 5, cz + Math.sin(a) * 5) + 1.2, cz + Math.sin(a) * 5); m.rotation.y = -a;
    m.userData.masonry=true;
    for(const dy of [-1.03,.97,1.29])
      mesh(new T.BoxGeometry(1.05,.145,.87),M(0x5b5063),0,dy,0,m);
    mesh(new T.CylinderGeometry(.14,.76,.36,4),M(0x50495e),0,1.49,0,m).rotation.y=.785;
    for(const side of [-1,1]){
      mesh(new T.BoxGeometry(.23,.23,.045),M(0xc69256),0,.39,side*.356,m).rotation.z=.785;
      mesh(new T.BoxGeometry(.06,.53,.05),M(0x43384a),0,-.145,side*.356,m);
    }
    addCircle(cx + Math.cos(a) * 5, cz + Math.sin(a) * 5, 0.6); }
  stoneLantern(cx + 2.4, cz + 2.2);
  const ch = new T.Group(); ch.position.set(cx - 2.5, y, cz - 1.5); scene.add(ch);
  fitReliquary(ch);
  ch.userData.opened = false; ST_chest = ch;
  MEMORY.forEach(m => {
    const c = crystal(0x52d6c8, 0.9); c.position.set(m.x, heightAt(m.x, m.z) + 1.3, m.z); m.mesh = c; c.userData.restY=c.position.y; memMeshes.push(c);
    addInter({ id: m.id, x: m.x, z: m.z, r: 2.8, label: () => 'Touch the memory stone', can: () => G.state === 'play' && !ST.mem[m.id], act: () => { ST.mem[m.id] = true; m.mesh.visible = false; say([m.text]); applyUps(); P.hp = P.maxHp; saveGame(); toast('MEMORY RECALLED', 'Max health +15'); SFX.pick(); } });
  });
  addInter({ id: 'chest', x: cx - 2.5, z: cz - 1.5, r: 2.6, label: () => "Open the master's chest", can: () => G.state === 'play' && !ST.chest, act: () => { ST.chest = true; applyUps(); openReliquary(ST_chest); say([['Master’s sash', 'A faded red sash, folded with care. Under it, a note: "For Ren, when he stops running."']]); toast("MASTER'S SASH", 'Damage +15%'); SFX.pick(); saveGame(); } });
  mist(cx, cz, 10, 3, 0.14);
})();

/* ===== Rig: jointed humanoid with keyframe + locomotion blending ===== */
const JK = ['py', 'hy', 'hx', 'sx', 'sy', 'sz', 'cy', 'nx', 'ny', 'aL', 'zL', 'eL', 'aR', 'zR', 'eR', 'lL', 'lzL', 'kL', 'lR', 'lzR', 'kR'];
const mkPose = () => { const o = {}; JK.forEach(k => o[k] = 0); return o; };
function tube(rt, rb, len, mat, seg) { const g = new T.CylinderGeometry(rt, rb, len, seg || 10, 1); g.translate(0, -len / 2, 0); const m = new T.Mesh(g, mat); m.castShadow = true; return m; }
function ball(r, mat, sx, sy, sz) { const m = new T.Mesh(new T.SphereGeometry(r, 14, 10), mat); m.scale.set(sx || 1, sy || 1, sz || 1); m.castShadow = true; return m; }
function at(m, x, y, z, parent) { m.position.set(x, y, z); if (parent) parent.add(m); return m; }

const TOON_GRAD = (() => { const d = new Uint8Array([70, 120, 170, 220, 255]); const t = new T.DataTexture(d, 5, 1, T.LuminanceFormat); t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; })();
function toonMat(color, rim, rimK, extra) {
  const m = new T.MeshToonMaterial(Object.assign({ color, gradientMap: TOON_GRAD }, extra || {}));
  m.onBeforeCompile = sh => {
    sh.uniforms.uRim = { value: new T.Color(rim) }; sh.uniforms.uRimK = { value: rimK };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform float uRimK;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float rm=pow(1.-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.),2.2); totalEmissiveRadiance+=uRim*rm*uRimK; }');
  };
  return m;
}
const OUTLINE_MAT = new T.ShaderMaterial({
  side: T.BackSide, fog: true,
  uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { uT: { value: 0.02 }, uC: { value: new T.Color(0x0e0912) } }]),
  vertexShader: 'uniform float uT;\n#include <fog_pars_vertex>\nvoid main(){ vec4 mvPosition=modelViewMatrix*vec4(position+normal*uT,1.); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
  fragmentShader: 'uniform vec3 uC;\n#include <fog_pars_fragment>\nvoid main(){ gl_FragColor=vec4(uC,1.);\n#include <fog_fragment>\n}'
});
function addOutlines(root) {
  const list = []; root.traverse(m => { if (m.isMesh && m.material && m.material.isMeshToonMaterial) list.push(m); });
  for (const m of list) {
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    const r = m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z);
    if (r < 0.05) continue;
    const o = new T.Mesh(m.geometry, OUTLINE_MAT); o.castShadow = false; o.receiveShadow = false; m.add(o);
  }
}
class Rig {
  constructor(o) {
    this.o = o; this.mats = [];
    const mm = (c, extra) => { const m = toonMat(c, o.rim || 0x52d6c8, o.rimK === undefined ? 0.55 : o.rimK, extra); this.mats.push(m); return m; };
    this.tails = []; this.mv = 0;
    const skin = mm(o.skin), top = mm(o.top), trim = mm(o.trim), pants = mm(o.pants), wrap = mm(o.wrap || o.trim), hairM = mm(o.hair), dark = mm(0x1a1420), sashM = mm(o.sash || o.trim);
    this.root = new T.Group(); this.tilt = new T.Group(); this.body = new T.Group(); this.root.add(this.tilt); this.tilt.add(this.body);
    this.body.scale.setScalar(o.scale || 1);
    this.tilt.position.y = 0.6 * (o.scale || 1); this.body.position.y = -0.6 * (o.scale || 1);
    const W = o.build || 1;
    const hips = this.hips = new T.Group(); hips.position.y = 0.98; this.body.add(hips);
    at(ball(0.2, pants, 1.2 * W, 0.75, 0.9), 0, 0, 0, hips);
    const mkLeg = side => {
      const th = new T.Group(); th.position.set(side * 0.12 * W, -0.02, 0); hips.add(th);
      th.add(tube(0.12 * W, 0.092, 0.47, pants));
      const kn = new T.Group(); kn.position.y = -0.46; th.add(kn);
      at(ball(0.095, pants), 0, 0, 0, kn);
      kn.add(tube(0.095 * W, 0.075, 0.45, pants));
      at(tube(0.07, 0.065, 0.13, wrap), 0, -0.3, 0, kn);
      const ft = new T.Group(); ft.position.y = -0.45; kn.add(ft);
      at(ball(0.075, dark, 1, 0.7, 1.9), 0, -0.04, 0.07, ft);
      return { th, kn, ft };
    };
    this.legL = mkLeg(1); this.legR = mkLeg(-1);
    const spine = this.spine = new T.Group(); spine.position.y = 0.06; hips.add(spine);
    at(ball(0.19 * W, top, 1.15, 1, 0.8), 0, 0.1, 0, spine);
    const sash = new T.Mesh(new T.TorusGeometry(0.2 * W, 0.045, 8, 20), sashM); sash.rotation.x = Math.PI / 2; sash.scale.set(1.15, 0.85, 1); sash.position.set(0, 0.02, 0); spine.add(sash);
    [[-0.07, 0.05], [0.06, -0.04]].forEach((d, i) => {
      const cg = new T.PlaneGeometry(0.14, 0.62, 2, 6); cg.translate(0, -0.31, 0);
      const c = new T.Mesh(cg, clothMat(o.sash || o.trim)); c.position.set(d[0], 0.02, -0.19 * W); c.rotation.y = Math.PI; c.rotation.x = d[1]; spine.add(c); this.tails.push({ n: c, a: -0.1, v: 0, ph: i * 2.1, k: 1 });
    });
    const chest = this.chest = new T.Group(); chest.position.y = 0.26; spine.add(chest);
    at(ball(0.265 * W, top, 1.12, 1, 0.78), 0, 0.12, 0, chest);
    if (!o.noLapel) [-1, 1].forEach(s => { const l = new T.Mesh(new T.BoxGeometry(0.07, 0.4, 0.03), trim); l.position.set(s * 0.07, 0.14, 0.205 * W); l.rotation.z = -s * 0.28; l.castShadow = false; chest.add(l); });
    const neck = at(tube(0.05, 0.058, 0.1, skin), 0, 0.5, 0, chest);
    const head = this.head = new T.Group(); head.position.y = 0.47; chest.add(head);
    const hs = o.headScale || 1; head.scale.setScalar(hs);
    if (!o.mask) {
      at(ball(0.125, skin, 0.95, 1.12, 1.02), 0, 0.12, 0, head);
      at(ball(0.095, skin, 1, 0.75, 0.95), 0, 0.045, 0.025, head);
      at(ball(0.02, skin, 1, 1.2, 1.2), 0, 0.105, 0.128, head);
      [-1, 1].forEach(s => {
        at(ball(0.026, mm(0xf3eee6), 1.2, 0.8, 0.6), s * 0.05, 0.14, 0.108, head);
        at(ball(0.014, mm(o.eye || 0x2a1810), 1, 1, 0.6), s * 0.05, 0.14, 0.123, head);
        const br = new T.Mesh(new T.BoxGeometry(0.06, 0.014, 0.02), dark); br.position.set(s * 0.05, 0.178, 0.115); br.rotation.z = s * -0.22; head.add(br);
        at(ball(0.022, skin, 0.5, 1.3, 0.8), s * 0.125, 0.12, 0, head);
      });
      const mo = new T.Mesh(new T.BoxGeometry(0.05, 0.01, 0.015), mm(0x7a3a30)); mo.position.set(0, 0.04, 0.115); head.add(mo);
    } else {
      at(ball(0.125, mm(o.mask), 0.95, 1.12, 1.02), 0, 0.12, 0, head);
      [-1, 1].forEach(s => { const e = new T.Mesh(new T.BoxGeometry(0.04, 0.022, 0.03), new T.MeshBasicMaterial({ color: new T.Color(o.eye || 0x52d6c8).multiplyScalar(2.6) })); e.position.set(s * 0.05, 0.14, 0.118); e.rotation.z = s * -0.35; head.add(e); });
      if (o.horns) [-1, 1].forEach(s => { const h = new T.Mesh(new T.ConeGeometry(0.03, 0.16, 6), mm(0xe0d6c0)); h.position.set(s * 0.08, 0.27, 0.02); h.rotation.z = -s * 0.4; head.add(h); });
    }
    if (o.hood) { const hd = at(ball(0.15, mm(o.hood), 1, 1.08, 1.06), 0, 0.13, -0.02, head); } else {
      const cap = new T.Mesh(new T.SphereGeometry(0.137, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM); cap.position.set(0, 0.125, -0.012); cap.scale.set(0.98, 1.12, 1.06); cap.castShadow = true; head.add(cap);
      for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; const sp = new T.Mesh(new T.ConeGeometry(0.035, 0.12, 5), hairM); sp.position.set(Math.sin(a) * 0.1, 0.25, -0.02 + Math.cos(a) * 0.04 - 0.03); sp.rotation.set(-0.4, 0, -Math.sin(a) * 0.9); head.add(sp); }
      for (let i = 0; i < 3; i++) at(ball(0.05 - i * 0.008, hairM), 0, 0.17 - i * 0.05, -0.17 - i * 0.07, head);
      if (o.headband) {
        const hb = new T.Mesh(new T.TorusGeometry(0.128, 0.017, 6, 20), mm(o.headband)); hb.position.set(0, 0.17, 0); hb.rotation.x = Math.PI / 2; head.add(hb);
        [-0.05, 0.05].forEach((x, i) => { const cg = new T.PlaneGeometry(0.06, 0.5, 2, 6); cg.translate(0, -0.25, 0); const c = new T.Mesh(cg, clothMat(o.headband)); c.position.set(x, 0.17, -0.13); c.rotation.set(0, Math.PI, 0.15 * (i ? 1 : -1)); head.add(c); this.tails.push({ n: c, a: -0.1, v: 0, ph: i * 1.3 + 4, k: 1.3 }); });
      }
    }
    const mkArm = side => {
      const sh = new T.Group(); sh.position.set(side * 0.31 * W, 0.34, 0); chest.add(sh);
      at(ball(0.1 * W, o.sleeve ? top : skin), 0, 0, 0, sh);
      sh.add(tube(0.082 * W, 0.066, 0.3, o.sleeve ? top : skin));
      const el = new T.Group(); el.position.y = -0.3; sh.add(el);
      at(ball(0.066, skin), 0, 0, 0, el);
      el.add(tube(0.07 * W, 0.052, 0.14, o.sleeve ? top : skin));
      at(tube(0.068, 0.056, 0.17, wrap), 0, -0.12, 0, el);
      const hd = new T.Group(); hd.position.y = -0.3; el.add(hd);
      at(ball(0.07 * W, wrap, 1, 1, 1.1), 0, -0.02, 0, hd);
      return { sh, el, hd };
    };
    this.armL = mkArm(1); this.armR = mkArm(-1);
    if (o.staff) { const s = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 2.1, 6), mm(0x5a3a28)); s.position.set(0, -0.03, 0.05); s.rotation.x = Math.PI / 2; s.castShadow = true; this.armR.hd.add(s); this.staff = s; }
    if (o.shoulderPads) [-1, 1].forEach(s => at(ball(0.15, mm(o.shoulderPads), 1, 0.7, 1), s * 0.33, 0.4, 0, chest));
    if (o.hero) {
      const gold = mm(o.bracer || 0xe8b85c), dk = mm(0x24202c);
      at(ball(0.12, skin, 1.05, 1.5, 0.45), 0, 0.2, 0.17 * W, chest);
      [this.armL, this.armR].forEach(a => { at(tube(0.074, 0.07, 0.09, gold, 12), 0, -0.1, 0, a.el); });
      for (let i = 0; i < 3; i++) {
        const pm = new T.Mesh(new T.SphereGeometry(0.17 - i * 0.026, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), i % 2 ? mm(o.trim) : dk);
        pm.position.set(0.33 * W, 0.41 - i * 0.05, 0); pm.rotation.z = -0.3; pm.scale.set(1, 0.7, 1.1); pm.castShadow = true; chest.add(pm);
      }
      [this.legL, this.legR].forEach(l => { at(ball(0.098, dk, 1, 0.8, 0.8), 0, 0.0, 0.05, l.kn); });
      const bk = new T.Mesh(new T.BoxGeometry(0.1, 0.08, 0.04), gold); bk.position.set(0, 0.02, 0.215 * W); spine.add(bk);
      for (let i = 0; i < 2; i++) { const cg = new T.PlaneGeometry(0.2, 0.95, 2, 8); cg.translate(0, -0.47, 0); const c = new T.Mesh(cg, clothMat(i ? 0x8a2a20 : o.trim)); c.position.set(i ? 0.08 : -0.08, 0.5, -0.16); c.rotation.set(-0.1, Math.PI, 0.1 * (i ? 1 : -1)); chest.add(c); this.tails.push({ n: c, a: -0.12, v: 0, ph: i * 1.9 + 7, k: 1.7 }); }
      const sc = new T.Mesh(new T.TorusGeometry(0.075, 0.032, 8, 16), mm(o.trim)); sc.position.set(0, 0.49, 0.0); sc.rotation.x = Math.PI / 2; sc.scale.set(1.1, 1, 0.9); chest.add(sc);
    }
    if (o.outline) addOutlines(this.body);
    this.glow = new T.Sprite(new T.SpriteMaterial({ map: SOFT, color: 0xff3a22, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 }));
    this.glow.scale.set(1.8, 1.8, 1); this.glow.position.y = 1.5 * (o.scale || 1); this.root.add(this.glow);
    this.pose = mkPose(); this.flashT = 0; this.flashCol = [1, 1, 1];
    scene.add(this.root);
  }
  flash(r, g, b) { this.flashT = 0.14; this.flashCol = [r, g, b]; }
  secondary(dt) {
    const mv = this.mv, t = G.time;
    for (const s of this.tails) {
      const tgt = -(0.12 + mv * 0.7 * s.k) + Math.sin(t * 4.2 + s.ph) * (0.04 + mv * 0.1) * s.k;
      s.v += (tgt - s.a) * 80 * dt; s.v *= Math.exp(-6.5 * dt); s.a += s.v * dt; s.n.rotation.x = s.a;
    }
  }
  setFlashNow(dt) {
    this.secondary(dt);
    this.flashT = Math.max(0, this.flashT - dt);
    const f = this.flashT > 0 ? this.flashT / 0.14 : 0;
    for (const m of this.mats) m.emissive.setRGB(this.flashCol[0] * f * 0.9, this.flashCol[1] * f * 0.9, this.flashCol[2] * f * 0.9);
  }
  apply(p) {
    this.hips.position.y = 0.98 + p.py; this.hips.rotation.set(p.hx, p.hy, 0);
    this.spine.rotation.set(p.sx, p.sy, p.sz); this.chest.rotation.set(p.sx * 0.4, p.cy, 0);
    this.head.rotation.set(p.nx, p.ny, 0);
    this.armL.sh.rotation.set(-p.aL, 0, p.zL); this.armL.el.rotation.x = -p.eL;
    this.armR.sh.rotation.set(-p.aR, 0, -p.zR); this.armR.el.rotation.x = -p.eR;
    this.legL.th.rotation.set(-p.lL, 0, p.lzL); this.legL.kn.rotation.x = p.kL; this.legL.ft.rotation.x = -(p.kL - p.lL) * 0.55;
    this.legR.th.rotation.set(-p.lR, 0, -p.lzR); this.legR.kn.rotation.x = p.kR; this.legR.ft.rotation.x = -(p.kR - p.lR) * 0.55;
  }
}
/* Locomotion base pose. spd 0..1, ph = gait phase, cb = combat-stance blend, t = time */
function locoPose(out, spd, ph, cb, t, extra) {
  const s = Math.min(1, spd), sn = Math.sin(ph), cs = Math.cos(ph), br = Math.sin(t * 1.8);
  const run = sstep(0.45, 1, s);
  const idle = 1 - sstep(0.02, 0.2, s);
  for (const k of JK) out[k] = 0;
  out.py = -Math.abs(cs) * 0.07 * s + br * 0.006 - cb * 0.07 * idle * 0;
  out.lL = sn * (0.55 + 0.55 * run) * s; out.lR = -sn * (0.55 + 0.55 * run) * s;
  out.kL = s * (0.12 + (0.5 + 0.9 * run) * Math.max(0, cs)); out.kR = s * (0.12 + (0.5 + 0.9 * run) * Math.max(0, -cs));
  out.aL = -sn * (0.5 + 0.5 * run) * s; out.aR = sn * (0.5 + 0.5 * run) * s;
  out.eL = 0.25 + run * (1.0 + 0.4 * Math.max(0, -sn)) * s; out.eR = 0.25 + run * (1.0 + 0.4 * Math.max(0, sn)) * s;
  out.zL = 0.08; out.zR = 0.08;
  out.sx = 0.22 * run * s + br * 0.012; out.sy = -sn * 0.22 * s; out.cy = sn * 0.1 * s; out.hy = sn * 0.14 * s; out.sz = cs * 0.03 * s;
  out.nx = -0.1 * run * s + br * 0.01; out.ny = 0;
  if (cb > 0.001) {
    const g = cb * (1 - 0.35 * s);
    const sway = Math.sin(t * 2.2) * 0.03;
    out.py += -0.09 * g; out.sx += 0.12 * g; out.hy += 0.35 * g; out.sy += -0.18 * g;
    out.aL = lerp(out.aL, 0.85 + sway, g); out.eL = lerp(out.eL, 1.55, g); out.zL = lerp(out.zL, 0.1, g);
    out.aR = lerp(out.aR, 1.05 - sway, g); out.eR = lerp(out.eR, 1.8, g); out.zR = lerp(out.zR, 0.02, g);
    out.lL = lerp(out.lL, 0.34 + (sn * 0.35 * s), g); out.lR = lerp(out.lR, -0.34 - (sn * 0.35 * s), g);
    out.kL = lerp(out.kL, 0.28, g * (1 - s)); out.kR = lerp(out.kR, 0.4, g * (1 - s));
    out.lzL += 0.12 * g; out.lzR += 0.12 * g;
  }
  if (extra) for (const k in extra) out[k] += extra[k];
  return out;
}
/* Keyframe track: kfs = [[t, {joint:value}, snap?], ...]; first at 0, last at dur. Missing joints follow base. */
function evalKF(kfs, t, base, out) {
  const n = kfs.length;
  if (t >= kfs[n - 1][0]) { for (const k of JK) out[k] = base[k]; return out; }
  let i = 0; while (i < n - 2 && t >= kfs[i + 1][0]) i++;
  const a = kfs[i], b = kfs[i + 1];
  let u = clamp((t - a[0]) / Math.max(1e-4, b[0] - a[0]), 0, 1);
  u = b[2] ? 1 - Math.pow(1 - u, 3) : u * u * (3 - 2 * u);
  for (const k of JK) { const av = a[1][k] !== undefined ? a[1][k] : base[k], bv = b[1][k] !== undefined ? b[1][k] : base[k]; out[k] = av + (bv - av) * u; }
  return out;
}
function blendPose(rig, target, rate, dt) {
  if (rig.isModel) return;
  const p = rig.pose, f = 1 - Math.exp(-rate * dt);
  for (const k of JK) p[k] += (target[k] - p[k]) * f;
  rig.apply(p);
}

/* ===== Player move set ===== */
const MOVES = {
  l1: { dur: 0.42, hit: 0.17, cancel: 0.2, dmg: 10, reach: 2.3, arc: 1.4, kb: 2.2, poise: 10, lunge: 0.9, sfx: 'hitL', fury: 3,
    kf: [[0, {}], [0.08, { sy: -0.4, aR: 0.4, eR: 2.2, aL: 0.9, eL: 1.8, sx: 0.2 }], [0.17, { sy: 0.65, hy: 0.2, aR: 1.5, eR: 0.08, zR: 0, aL: 0.5, eL: 2.0, sx: 0.28, lL: 0.55, lR: -0.5, kL: 0.5, py: -0.1 }, 1], [0.27, { sy: 0.6, aR: 1.5, eR: 0.1, aL: 0.5, eL: 2.0, sx: 0.28, lL: 0.55, lR: -0.5, kL: 0.5, py: -0.1 }], [0.42, {}]] },
  l2: { dur: 0.42, hit: 0.17, cancel: 0.2, dmg: 11, reach: 2.3, arc: 1.4, kb: 2.2, poise: 10, lunge: 0.9, sfx: 'hitL', fury: 3,
    kf: [[0, {}], [0.08, { sy: 0.4, aL: 0.4, eL: 2.2, aR: 0.9, eR: 1.8, sx: 0.2 }], [0.17, { sy: -0.7, hy: -0.2, aL: 1.5, eL: 0.08, aR: 0.5, eR: 2.0, sx: 0.28, lL: -0.5, lR: 0.55, kR: 0.5, py: -0.1 }, 1], [0.27, { sy: -0.65, aL: 1.5, eL: 0.1, aR: 0.5, eR: 2.0, sx: 0.28, lL: -0.5, lR: 0.55, kR: 0.5, py: -0.1 }], [0.42, {}]] },
  l3: { dur: 0.56, hit: 0.25, cancel: 0.28, dmg: 13, reach: 2.7, arc: 1.7, kb: 3.5, poise: 14, lunge: 0.8, sfx: 'hitL', fury: 4,
    kf: [[0, {}], [0.13, { sx: -0.12, hy: -0.4, lR: 0.7, kR: 1.7, lzR: 0.4, aL: 1.0, eL: 1.6, aR: 0.8, py: -0.06, sz: 0.1 }], [0.25, { sx: -0.3, hy: 0.7, sz: -0.2, lR: 1.6, kR: 0.12, lzR: 0.6, lL: -0.1, aL: 0.4, aR: 1.5, eR: 1.0, py: 0.0 }, 1], [0.36, { sx: -0.3, hy: 0.7, sz: -0.2, lR: 1.5, kR: 0.15, lzR: 0.5, aL: 0.4, aR: 1.5, eR: 1.0 }], [0.56, {}]] },
  l4: { dur: 0.74, hit: 0.32, cancel: 0.4, dmg: 19, reach: 2.6, arc: 1.5, kb: 7, poise: 26, lunge: 1.4, sfx: 'hitH', fury: 8, launch: true,
    kf: [[0, {}], [0.15, { py: -0.22, sy: -0.9, hy: -0.4, sx: 0.3, aR: -0.3, eR: 1.9, aL: 1.0, eL: 1.6, lL: 0.6, kL: 0.9, lR: -0.4, kR: 0.9 }], [0.32, { py: 0.07, sy: 1.0, hy: 0.55, sx: -0.12, aR: 2.5, eR: 0.15, aL: 0.6, eL: 1.9, lL: 0.2, kL: 0.1, lR: -0.2, kR: 0.5 }, 1], [0.45, { py: 0.05, sy: 0.9, hy: 0.5, aR: 2.45, eR: 0.2, aL: 0.6, eL: 1.9 }], [0.74, {}]] },
  heavy: { dur: 0.9, hit: 0.52, cancel: 0.62, dmg: 36, reach: 2.9, arc: 1.5, kb: 9, poise: 60, lunge: 1.8, sfx: 'hitH', fury: 10, gb: true, shake: 0.08,
    kf: [[0, {}], [0.36, { py: -0.2, sy: -0.8, hy: -0.5, sx: 0.1, aR: -0.7, eR: 2.3, aL: 0.8, eL: 2.0, lL: 0.7, kL: 0.8, lR: -0.5, kR: 0.8 }], [0.52, { py: -0.14, sy: 0.5, hy: 0.4, sx: 0.55, aR: 1.55, eR: 0.1, aL: 1.55, eL: 0.1, zL: 0.0, lL: 1.0, kL: 0.35, lR: -0.6, kR: 0.5 }, 1], [0.68, { py: -0.14, sy: 0.5, hy: 0.4, sx: 0.55, aR: 1.55, eR: 0.1, aL: 1.55, eL: 0.1, lL: 1.0, kL: 0.35, lR: -0.6 }], [0.9, {}]] },
  gale: { dur: 0.68, hit: 0.3, cancel: 0.4, dmg: 28, reach: 8, arc: 0.9, kb: 11, poise: 45, lunge: 0, sfx: 'gale', fury: 10, ki: 35, wave: true,
    kf: [[0, {}], [0.2, { py: -0.14, sx: 0.05, sy: -0.4, aL: 1.0, aR: 1.0, eL: 2.0, eR: 2.0, zL: -0.1, zR: -0.1, lL: 0.7, kL: 0.5, lR: -0.5, kR: 0.5 }], [0.3, { py: -0.08, sx: 0.4, sy: 0.35, aL: 1.6, aR: 1.6, eL: 0.05, eR: 0.05, zL: 0, zR: 0, lL: 0.9, kL: 0.3, lR: -0.6, kR: 0.5 }, 1], [0.5, { py: -0.08, sx: 0.4, sy: 0.35, aL: 1.6, aR: 1.6, eL: 0.05, eR: 0.05 }], [0.68, {}]] },
  counter: { dur: 0.6, hit: 0.2, cancel: 0.3, dmg: 46, reach: 3.0, arc: 1.8, kb: 10, poise: 90, lunge: 1.6, sfx: 'hitH', fury: 14, gb: true, launch: true, shake: 0.08,
    kf: [[0, {}], [0.1, { py: -0.2, sy: -0.7, hy: -0.4, sx: 0.2, aR: 0.3, eR: 2.2, aL: 1.2, eL: 1.5 }], [0.2, { py: -0.05, sy: 1.0, hy: 0.6, sx: 0.1, aR: 2.2, eR: 0.1, aL: 0.6, eL: 1.9, lL: 0.7, kL: 0.3, lR: -0.3 }, 1], [0.34, { py: -0.05, sy: 1.0, hy: 0.6, aR: 2.2, eR: 0.1, aL: 0.6, eL: 1.9 }], [0.6, {}]] },
  exec: { dur: 0.9, hit: 0.4, cancel: 0.9, dmg: 9999, reach: 3.2, arc: 2.4, kb: 8, poise: 999, lunge: 1.0, sfx: 'finish', fury: 20, launch: true, shake: 0.1,
    kf: [[0, {}], [0.2, { py: -0.3, sy: -1.0, hy: -0.5, sx: 0.35, aR: 0.0, eR: 2.4, aL: 1.0, eL: 1.8, lL: 0.8, kL: 1.1, lR: -0.5, kR: 1.0 }], [0.4, { py: 0.1, sy: 1.1, hy: 0.7, sx: -0.1, aR: 2.6, eR: 0.1, aL: 0.4, eL: 2.2, lL: 0.3, kL: 0.1, lR: -0.2 }, 1], [0.6, { py: 0.1, sy: 1.0, hy: 0.6, aR: 2.5, eR: 0.15 }], [0.9, {}]] }
};
MOVES.step={...MOVES.l4,launch:false,label:'Shadow Step',dur:.43,hit:.2,cancel:.23,dmg:16,poise:17,kb:2,reach:2.45,arc:1.98,lunge:6,ki:15,cd:3};
MOVES.spin={...MOVES.l2,label:'Moonfall',dur:.69,hit:.25,cancel:.48,dmg:21,poise:24,kb:6,arc:Math.PI*2,reach:4.5,lunge:0,ki:25,cd:6,shake:.04};
const COMBO = ['l1', 'l2', 'l3', 'l4'];
const POSE_HURT = [[0, {}], [0.07, { sx: -0.45, nx: -0.35, aL: 0.1, aR: 0.1, eL: 0.6, eR: 0.6, py: -0.1, lL: 0.2, lR: -0.2 }, 1], [0.3, { sx: -0.25, nx: -0.2, py: -0.06 }], [0.42, {}]];
const POSE_STAGGER = [[0, {}], [0.1, { sx: -0.5, nx: -0.4, aL: 0.2, aR: 0.2, eL: 0.8, eR: 0.8, py: -0.28, lL: 0.4, kL: 0.8, lR: -0.2, kR: 0.8 }, 1], [0.5, { sx: 0.5, nx: 0.4, py: -0.32, aL: -0.2, aR: -0.2, eL: 0.4, eR: 0.4, lL: 0.7, kL: 1.2, lR: 0.2, kR: 1.2 }], [1.1, { sx: 0.55, nx: 0.45, py: -0.34, kL: 1.3, kR: 1.3, lL: 0.7, lR: 0.3 }], [1.3, {}]];
const POSE_BLOCK = { sx: 0.16, py: -0.12, aL: 1.45, eL: 2.2, zL: -0.25, aR: 1.5, eR: 2.3, zR: -0.25, hy: 0.3, lL: 0.3, lR: -0.35, kL: 0.35, kR: 0.4, nx: 0.15 };
/* ===== Rigged characters: KayKit Adventurers / Skeletons packs (CC0, Kay Lousberg) =====
   Models + one shared animation set are embedded as base64 (window.HB_GLB / HB_TEX). If anything fails to load,
   the game falls back to the procedural Rig above. */
const MODELS = { ok: false, defs: {}, clips: {}, tex: {}, weapons: {}, peaks: {}, err: null };
const _b64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
function loadModels() {
  try {
    if (!window.HB_GLB || !T.GLTFLoader || !T.SkeletonUtils) return Promise.resolve(false);
    const ld = new T.GLTFLoader(), keys = Object.keys(HB_GLB);
    return Promise.all(keys.map(k => new Promise((res, rej) => { const u = _b64(HB_GLB[k]); ld.parse(u.buffer, '', g => { MODELS.defs[k] = g; res(); }, rej); })))
      .then(() => {
        for (const c of MODELS.defs.anims.animations) MODELS.clips[c.name] = c;
        for (const k in HB_TEX) {
          const t = HB_TEX[k], tx = new T.DataTexture(_b64(t.d), t.w, t.h, T.RGBAFormat);
          tx.encoding = T.sRGBEncoding; tx.minFilter = tx.magFilter = T.LinearFilter; tx.generateMipmaps = false; tx.flipY = false; tx.needsUpdate = true; MODELS.tex[k] = tx;
        }
        // weapon prefabs: every mesh parented to a hand slot becomes a graftable prefab
        for (const k in MODELS.defs) {
          if (k === 'anims') continue;
          MODELS.defs[k].scene.traverse(o => {
            if (o.isMesh && !o.isSkinnedMesh && o.parent && /^handslot/.test(o.parent.name)) {
              o.geometry.computeBoundingBox();
              MODELS.weapons[o.name] = MODELS.weapons[o.name] || { geo: o.geometry, tex: k, pos: o.position.clone(), quat: o.quaternion.clone(), scl: o.scale.clone(), bb: o.geometry.boundingBox.clone() };
            }
          });
        }
        MODELS.ok = true;
        try { analyseClips(); } catch (e) { MODELS.err = 'peaks ' + e.message; }
        return true;
      }).catch(e => { MODELS.err = String(e && e.message || e); console.warn('model load failed', e); return false; });
  } catch (e) { MODELS.err = String(e); return Promise.resolve(false); }
}

/* skinned inverted-hull outline */
const _skinOutlines = {};
function skinOutlineMat(th) {
  const k = th.toFixed(4); if (_skinOutlines[k]) return _skinOutlines[k];
  return _skinOutlines[k] = new T.ShaderMaterial({
    side: T.BackSide, fog: true, skinning: true,
    uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { uT: { value: th }, uC: { value: new T.Color(0x0e0912) } }]),
    vertexShader: 'uniform float uT;\n#include <common>\n#include <skinning_pars_vertex>\n#include <fog_pars_vertex>\nvoid main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\ntransformed+=normalize(objectNormal)*uT;\nvec4 mvPosition=modelViewMatrix*vec4(transformed,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: 'uniform vec3 uC;\n#include <fog_pars_fragment>\nvoid main(){ gl_FragColor=vec4(uC,1.);\n#include <fog_fragment>\n}'
  });
}

/* which clip + strike point each ATK pose / player move uses; strike = hand speed peak found by analyseClips */
const ATK_CLIP = { swipe: '1H_Melee_Attack_Slice_Horizontal', thrust: '1H_Melee_Attack_Stab', over: '2H_Melee_Attack_Chop', cast: 'Spellcast_Shoot', stomp: '1H_Melee_Attack_Jump_Chop', crouch: 'Jump_Full_Short' };
const FIXED_STRIKE = { Spellcast_Shoot: 0.45, Jump_Full_Short: 0.55, Spellcast_Raise: 0.5, Spellcast_Summon: 0.5 };
const HERO_CLIP = { step:'1H_Melee_Attack_Stab', spin:'2H_Melee_Attack_Spinning', l1: '1H_Melee_Attack_Slice_Horizontal', l2: '1H_Melee_Attack_Slice_Diagonal', l3: '1H_Melee_Attack_Chop', l4: '1H_Melee_Attack_Stab', heavy: '2H_Melee_Attack_Chop', gale: '2H_Melee_Attack_Slice', counter: 'Block_Attack', exec: '1H_Melee_Attack_Jump_Chop' };
function analyseClips() {
  const def = MODELS.defs.knight, sc = T.SkeletonUtils.clone(def.scene), mx = new T.AnimationMixer(sc);
  const hr = sc.getObjectByName('handslotr'), hl = sc.getObjectByName('handslotl'), hips = sc.getObjectByName('hips'), v = new T.Vector3(), w = new T.Vector3();
  const names = new Set([...Object.values(ATK_CLIP), ...Object.values(HERO_CLIP)]);
  for (const n of names) {
    const cl = MODELS.clips[n]; if (!cl) continue;
    if (FIXED_STRIKE[n] !== undefined) { MODELS.peaks[n] = FIXED_STRIKE[n] * cl.duration; continue; }
    const a = mx.clipAction(cl); a.play(); a.setEffectiveWeight(1);
    const N = 60, sp = []; let prev = null;
    for (let i = 0; i < N; i++) {
      a.time = (i / N) * cl.duration * 0.999; mx.update(0); sc.updateMatrixWorld(true);
      hr.getWorldPosition(v); hl.getWorldPosition(w); const p = [v.x, v.y, v.z, w.x, w.y, w.z];
      sp.push(prev ? Math.max(Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]), 0.6 * Math.hypot(p[3] - prev[3], p[4] - prev[4], p[5] - prev[5])) : 0); prev = p;
    }
    let best = 0, bi = 0; const lo = Math.floor(N * 0.12), hi = Math.floor(N * 0.85);
    for (let i = lo; i < hi; i++) { const s = (sp[i - 1] || 0) * 0.5 + sp[i] + (sp[i + 1] || 0) * 0.5; if (s > best) { best = s; bi = i; } }
    MODELS.peaks[n] = (bi / N) * cl.duration; a.stop(); mx.uncacheAction(cl);
  }
}

const _fakePose = null;
class ModelRig {
  constructor(key, o) {
    o = o || {}; const def = MODELS.defs[key];
    this.isModel = true; this.key = key;
    this.root = new T.Group(); this.tilt = new T.Group(); this.body = new T.Group(); this.root.add(this.tilt); this.tilt.add(this.body);
    const obj = this.obj = T.SkeletonUtils.clone(def.scene); this.body.add(obj);
    // normalise height from the bind-pose bounding box of the body skin meshes
    const bb = new T.Box3(); obj.updateMatrixWorld(true);
    obj.traverse(m => { if (m.isSkinnedMesh) { m.geometry.computeBoundingBox(); bb.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); } });
    const H0 = Math.max(0.5, bb.max.y - Math.min(0, bb.min.y));
    this.H = (o.height || 1.9) * (o.scale || 1); const s = this.H / H0; this.body.scale.setScalar(s);
    this.mats = [];
    const rim = o.rim || 0xffc27a, rimK = o.rimK === undefined ? 0.32 : o.rimK, tint = o.tint === undefined ? 0xffffff : o.tint;
    const texOf = k => MODELS.tex[k];
    const bright = o.bright === undefined ? 0.42 : o.bright;
    const mkMat = (k, skinned) => { const m = toonMat(tint, rim, rimK, { map: texOf(k), skinning: !!skinned, side: T.DoubleSide }); m.color.multiplyScalar(bright); this.mats.push(m); return m; };
    const matCache = {}; const matFor = (k, sk) => { const id = k + (sk ? 's' : 'r'); return matCache[id] || (matCache[id] = mkMat(k, sk)); };
    const hide = new Set(o.hide || []);
    const outlineTh = o.outline ? (0.028 / s) * (o.outlineK || 1) : 0;
    const skins = [];
    obj.traverse(m => {
      if (!m.isMesh) return;
      const handChild = m.parent && /^handslot/.test(m.parent.name);
      if (handChild || hide.has(m.name)) { m.visible = false; return; }
      m.castShadow = true; m.receiveShadow = false;
      const own = m.material;
      if (own && own.name === 'Glow') { const g = new T.MeshBasicMaterial({ color: 0xffffff }); g.color.setRGB(own.emissive.r * (o.eyeK || 1), own.emissive.g * (o.eyeK || 1), own.emissive.b * (o.eyeK || 1)); if (o.eye !== undefined) g.color.setHex(o.eye); g.skinning = !!m.isSkinnedMesh; m.material = g; m.userData.glow = true; }
      else m.material = matFor(key, m.isSkinnedMesh);
      if (m.isSkinnedMesh) skins.push(m);
    });
    // outlines: sibling skinned meshes sharing the skeleton
    this.outl = [];
    if (outlineTh > 0) for (const m of skins) {
      if (m.userData.glow) continue;
      const om = new T.SkinnedMesh(m.geometry, skinOutlineMat(outlineTh)); om.bind(m.skeleton, m.bindMatrix); om.matrixAutoUpdate = false; om.matrix.copy(m.matrix); om.frustumCulled = false; om.castShadow = false;
      m.parent.add(om); this.outl.push(om);
    }
    // weapons grafted on the hand slots
    this.tip = null;
    for (const wsp of (o.weapons || [])) {
      const pf = MODELS.weapons[wsp.n]; if (!pf) continue;
      const slot = obj.getObjectByName(wsp.slot === 'l' ? 'handslotl' : 'handslotr'); if (!slot) continue;
      const wm = new T.Mesh(pf.geo, matFor(pf.tex, false)); wm.position.copy(pf.pos); wm.quaternion.copy(pf.quat); wm.scale.copy(pf.scl); wm.castShadow = true;
      // keep weapon materials un-tinted-shared per source texture; tint via mats list already
      slot.add(wm); if(key==="knight") this.blade=wm;
      if (o.outline) { const ow = new T.Mesh(pf.geo, OUTLINE_MAT); wm.add(ow); }
      if (wsp.tip && !this.tip) {
        const b = pf.bb, ext = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z], ax = ext.indexOf(Math.max(...ext)), ar = ['x', 'y', 'z'][ax];
        const to = new T.Object3D(); to.position[ar] = Math.abs(b.max[ar]) > Math.abs(b.min[ar]) ? b.max[ar] : b.min[ar]; wm.add(to); this.tip = to;
      }
    }
    this.hL = obj.getObjectByName('handslotl');
    this.shield = null; this.shT = 0; this.shWant = false;
    if (key === 'knight') dress(this, !!o.aura);
    if (o.shield && MODELS.weapons[o.shield] && this.hL) {
      const pf = MODELS.weapons[o.shield], sm = new T.Mesh(pf.geo, matFor(pf.tex, false));
      sm.position.copy(pf.pos); sm.quaternion.copy(pf.quat); sm.scale.copy(pf.scl); sm.castShadow = true; sm.visible = false;
      if (o.outline) sm.add(new T.Mesh(pf.geo, OUTLINE_MAT));
      this.hL.add(sm); this.shield = sm; this.shBase = pf.scl.clone().multiplyScalar(o.shieldK || 1.35);
    } this.hR = obj.getObjectByName('handslotr');
    this.armR = { hd: this.tip || this.hR }; this.armL = { hd: this.hL };
    this.legR = { ft: obj.getObjectByName('footr') }; this.legL = { ft: obj.getObjectByName('footl') };
    this.glow = new T.Sprite(new T.SpriteMaterial({ map: SOFT, color: 0xff3a22, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 }));
    this.glow.scale.set(1.8, 1.8, 1); this.glow.position.y = this.H * 0.82; this.root.add(this.glow);
    this.aura = null;
    if (o.aura) { const au = new T.Sprite(new T.SpriteMaterial({ map: SOFT, color: o.aura, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.3 })); au.scale.set(this.H * 1.9, this.H * 1.9, 1); au.position.y = 0.15; this.root.add(au); this.aura = au; }
    this.shPulse = 0; this.shCol = [1, 0.8, 0.4];
    this.pose = {}; this.flashT = 0; this.flashCol = [1, 1, 1]; this.mv = 0;
    // animation state
    this.mixer = new T.AnimationMixer(obj); this.act = {}; this.k = {}; this.w1 = 0; this._one = null; this._cur = null;
    this.spd = 0; this.cbv = 0; this._loco = [0, 0]; this.ph = Math.random() * 3;
    for (const n of ['Idle', 'Idle_Combat', 'Walking_A', 'Running_A']) { const a = this._a(n); a.time = this.ph % (a.getClip().duration); }
    scene.add(this.root);
  }
  _a(n) {
    let a = this.act[n];
    if (!a) { const cl = MODELS.clips[n] || MODELS.clips.Idle; a = this.act[n] = this.mixer.clipAction(cl); a.setEffectiveWeight(0); a.play(); }
    return a;
  }
  dur(n) { const c = MODELS.clips[n]; return c ? c.duration : 1; }
  flash(r, g, b) { this.flashT = 0.14; this.flashCol = [r, g, b]; }
  shieldHit(parry) { this.shPulse = 1; this.shCol = parry ? [1, 0.85, 0.35] : [0.6, 0.8, 1]; }
  loco(spd, cb) { this._loco[0] = spd; this._loco[1] = cb; }
  /* one-shot clip scrubbed by state time t. strike/end (state-time) warp the clip so its strike lands on `strike`. */
  shot(name, t, strike, end, o) {
    o = o || {}; const cl = MODELS.clips[name]; if (!cl) return;
    let ct;
    if (strike != null) {
      const pk = MODELS.peaks[name] !== undefined ? MODELS.peaks[name] : cl.duration * 0.4;
      ct = t <= strike ? (t / Math.max(0.01, strike)) * pk : pk + clamp((t - strike) / Math.max(0.01, end - strike), 0, 1) * (cl.duration - pk);
    } else if (o.loop) ct = (t * (o.rate || 1)) % cl.duration;
    else ct = t * (o.rate || 1);
    ct = clamp(ct, 0, cl.duration - 0.012);
    this._one = { name, ct, fade: o.fade || 22 };
  }
  tick(dt) {
    if (!this.root.visible) { this._one = null; return; }
    if (this.shield) { this.shT = damp(this.shT, this.shWant ? 1 : 0, 18, dt); const k = this.shT; this.shield.visible = k > 0.03; this.shield.scale.copy(this.shBase).multiplyScalar((0.25 + 0.75 * k) * (1 + 0.18 * this.shPulse)); this.shPulse = Math.max(0, this.shPulse - dt * 5); }
    if (this.aura) { this.aura.material.opacity = 0.22 + 0.1 * Math.sin(G.time * 2.4); }
    const one = this._one; this._one = null;
    // one-shot crossfade weights (k per clip, normalised)
    if (one) { if (this._cur !== one.name) { this._cur = one.name; this.k[one.name] = this.k[one.name] || 0; } }
    const f = one ? 1 - Math.exp(-one.fade * dt) : 0, fo = 1 - Math.exp(-(one ? one.fade : 14) * dt);
    let ks = 0;
    for (const n in this.k) { const tgt = one && n === one.name ? 1 : 0; this.k[n] += (tgt - this.k[n]) * (tgt ? f : fo); ks += this.k[n]; }
    const wTgt = one ? 1 : 0; this.w1 += (wTgt - this.w1) * (one ? 1 - Math.exp(-(one.fade) * dt) : 1 - Math.exp(-14 * dt)); if (this.w1 < 0.004 && !one) { this.w1 = 0; for (const n in this.k) this.k[n] = 0; }
    for (const n in this.k) {
      const a = this._a(n), w = ks > 0 ? this.k[n] / ks * this.w1 : 0;
      if (one && n === one.name) { a.timeScale = 0; a.time = one.ct; }
      a.setEffectiveWeight(w); a.enabled = w > 0.002 || (one && n === one.name);
    }
    // locomotion layer
    const s = clamp(this._loco[0], 0, 1.2), cb = this._loco[1], wl = 1 - this.w1;
    this.cbv = damp(this.cbv, cb, 6, dt);
    const wi = clamp(1 - s / 0.2, 0, 1), wr = clamp((s - 0.45) / 0.35, 0, 1), ww = Math.max(0, 1 - wi - wr);
    const set = (n, w, ts) => { const a = this._a(n); a.setEffectiveWeight(w * wl); a.enabled = true; if (ts) a.timeScale = ts; };
    set('Idle', wi * (1 - this.cbv), 1); set('Idle_Combat', wi * this.cbv, 1);
    set('Walking_A', ww, 0.55 + s * 1.5); set('Running_A', wr, 0.75 + s * 0.45);
    this.unfit?.();this.mixer.update(dt);this.fit?.();
  }
  setFlashNow(dt) {
    this.flashT = Math.max(0, this.flashT - dt);
    const f = this.flashT > 0 ? this.flashT / 0.14 : 0;
    for (const m of this.mats) m.emissive.setRGB(this.flashCol[0] * f * 0.9, this.flashCol[1] * f * 0.9, this.flashCol[2] * f * 0.9);
    if (this.shield && this.shPulse > 0) { const sm = this.shield.material; sm.emissive.setRGB(this.shCol[0] * this.shPulse * 0.8, this.shCol[1] * this.shPulse * 0.8, this.shCol[2] * this.shPulse * 0.8); }
    this.tick(dt);
  }
  dispose() { this.mixer.stopAllAction(); this.mats.forEach(m => m.dispose()); }
}
/* ===== FX: particles, rings, decals ===== */
const PN = 900;
const pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 4), pSz = new Float32Array(PN);
const pVel = new Float32Array(PN * 3), pLife = new Float32Array(PN), pMax = new Float32Array(PN), pGrav = new Float32Array(PN), pGrow = new Float32Array(PN), pBase = new Float32Array(PN), pC3 = new Float32Array(PN * 3);
let pHead = 0;
const pGeo = new T.BufferGeometry();
pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
pGeo.setAttribute('col', new T.BufferAttribute(pCol, 4));
pGeo.setAttribute('size', new T.BufferAttribute(pSz, 1));
const pMat = new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uH: { value: 800 } },
  vertexShader: `attribute vec4 col; attribute float size; uniform float uH; varying vec4 vC;
void main(){ vC=col; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(size*uH/(1.1*max(.5,-mv.z)),0.,160.); }`,
  fragmentShader: `varying vec4 vC; void main(){ vec2 d=gl_PointCoord-.5; float a=smoothstep(.5,.05,length(d)); gl_FragColor=vec4(vC.rgb,vC.a*a); }`
});
const pPts = new T.Points(pGeo, pMat); pPts.frustumCulled = false; scene.add(pPts);
for (let i = 0; i < PN; i++) pPos[i * 3 + 1] = -999;
function emit(x, y, z, vx, vy, vz, life, size, r, g, b, grav, grow) {
  const i = pHead; pHead = (pHead + 1) % PN;
  pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
  pVel[i * 3] = vx; pVel[i * 3 + 1] = vy; pVel[i * 3 + 2] = vz;
  pLife[i] = life; pMax[i] = life; pBase[i] = size; pSz[i] = size; pGrav[i] = grav || 0; pGrow[i] = grow || 0;
  pC3[i * 3] = r; pC3[i * 3 + 1] = g; pC3[i * 3 + 2] = b;
}
function updateParticles(dt) {
  for (let i = 0; i < PN; i++) {
    if (pLife[i] <= 0) { pCol[i * 4 + 3] = 0; continue; }
    pLife[i] -= dt;
    const u = Math.max(0, pLife[i] / pMax[i]);
    pVel[i * 3 + 1] -= pGrav[i] * dt;
    pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    pSz[i] = pBase[i] * (1 + pGrow[i] * (1 - u));
    pCol[i * 4] = pC3[i * 3]; pCol[i * 4 + 1] = pC3[i * 3 + 1]; pCol[i * 4 + 2] = pC3[i * 3 + 2]; pCol[i * 4 + 3] = u;
    if (pLife[i] <= 0) pPos[i * 3 + 1] = -999;
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.col.needsUpdate = true; pGeo.attributes.size.needsUpdate = true;
  pMat.uniforms.uH.value = renderer.domElement.height;
}
function sparks(x, y, z, n, r, g, b, spd) {
  for (let i = 0; i < n; i++) { const a = rand(0, 6.28), e = rand(-0.2, 1), s = rand(0.4, 1) * (spd || 6); emit(x, y, z, Math.cos(a) * s, e * s, Math.sin(a) * s, rand(0.2, 0.5), rand(0.12, 0.28), r, g, b, 9, -0.5); }
}
function dust(x, z, n, r) {
  const y = surface(x, z) + 0.15;
  for (let i = 0; i < n; i++) { const a = rand(0, 6.28), s = rand(0.5, 1) * (r || 4); emit(x + Math.cos(a) * 0.6, y, z + Math.sin(a) * 0.6, Math.cos(a) * s, rand(0.2, 1.4), Math.sin(a) * s, rand(0.5, 1.0), rand(0.5, 1.0), 0.45, 0.4, 0.38, -0.5, 1.2); }
}
const RING_GEO = new T.RingGeometry(0.88, 1, 48).rotateX(-Math.PI / 2);
const FXR = [];
for (let i = 0; i < 10; i++) {
  const m = new T.Mesh(RING_GEO, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  m.visible = false; scene.add(m); FXR.push({ m, t: 0, dur: 1, r: 1 });
}
function ringFx(x, y, z, r, dur, hex) {
  const f = FXR.find(q => !q.m.visible) || FXR[0];
  f.m.visible = true; f.m.position.set(x, y + 0.2, z); f.t = 0; f.dur = dur; f.r = r; f.m.material.color.setHex(hex || 0xffffff);
}
function updateFxRings(dt) {
  for (const f of FXR) if (f.m.visible) {
    f.t += dt; const u = f.t / f.dur; if (u >= 1) { f.m.visible = false; continue; }
    const s = Math.max(0.01, f.r * (1 - Math.pow(1 - u, 2.2))); f.m.scale.set(s, 1, s); f.m.material.opacity = (1 - u) * 0.9;
  }
}
/* telegraph decals */
const DEC_C = new T.RingGeometry(0,1,40,9).rotateX(-Math.PI / 2);
const DEC_S = new T.RingGeometry(0,1,20,9,Math.PI / 2 - 0.55,1.1).rotateX(-Math.PI / 2);
const DECALS = [];
for (let i = 0; i < 8; i++) {
  const m = new T.Mesh((i < 5 ? DEC_C : DEC_S).clone(), new T.MeshBasicMaterial({ color: 0xff3a22, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
  m.visible = false; scene.add(m); DECALS.push({ m, used: false, sector: i >= 5 });
}
function decal(sector, x, z, r, yaw) {
  const d = DECALS.find(q => !q.used && q.sector === sector); if (!d) return null;
  d.used = true; d.m.visible = true; d.m.position.set(x, surface(x, z) + 0.25, z); d.m.scale.set(r, 1, r); d.m.rotation.y = yaw || 0; d.m.material.opacity = 0.25; return d;
}
function freeDecal(d) { if (d) { d.used = false; d.m.visible = false; } }

/* ===== Game state ===== */
const ENEMIES = [], PROJ = [], AOE = [], NPCS = [];
const ST = { step: 0, shards: 0, gateOpen: false, mem: {}, chest: false, unlockQ: false, unlockR: false, up: { vit: 0, str: 0, foc: 0, fur: 0 }, embers: 0, cleared: {}, shardTaken: {}, bossDead: false, toldAbbot: false };
const P = {
  x: 0, z: 66, y: 0, yaw: Math.PI, vx: 0, vz: 0, kx: 0, kz: 0, hp: 120, maxHp: 120, ki: 100, maxKi: 100, fury: 0, dmgMul: 1, kiRegen: 6, furyMul: 1,
  state: 'free', t: 0, mv: null, hitDone: false, comboIdx: 0, comboT: 0, buf: null, bufT: 0, dodgeCd: 0, iT: 0, mercy: 0, blockT: 0, blockW: 0, counterT: 0, combatT: 0,
  ph: 0, spd: 0, hits: 0, hitsT: 0, lastBlockEnd: -9, tumble: 0, dodgeDir: [0, 0], stepAcc: 0, ultHit: 0, target: null, lungeV: 0, dead: false, hurtDur: 0.38, ultHits: 0
};
let heroRig = null;
function makeHero() {
  if (MODELS.ok) {const r=new ModelRig('knight', { height: 2.05, rim: 0xffc27a, rimK: 0.4, outline: true, hide: ['Knight_Cape','Knight_Helmet'], shield: 'Badge_Shield', weapons: [{ n: '2H_Sword', slot: 'r', tip: true }] });tailor(r,"ren");return r;}
  return new Rig({ scale: 0.93, skin: 0xd9a77a, top: 0x34467c, trim: 0xd8452c, pants: 0x1c1a26, wrap: 0xcfc3a8, hair: 0x14101a, headband: 0xd8452c, sash: 0xd8452c, eye: 0x2a1810, rim: 0xffc27a, rimK: 0.5, outline: true, hero: true, headScale: 1.12, build: 1.06, bracer: 0xe8b85c });
}
const pBase1 = mkPose(), pTgt = mkPose(), pTmp = mkPose();
const hudCache = {};
function setHud(k, v) { if (hudCache[k] !== v) { hudCache[k] = v; return true; } return false; }
const TIPS = { pd: 0 };
function toast(a, b, dur) {
  const t = $('toast'); t.innerHTML = a + (b ? '<small>' + b + '</small>' : ''); t.style.opacity = 1;
  clearTimeout(toast.h); toast.h = setTimeout(() => t.style.opacity = 0, dur || 2600);
}
function flashScreen(a) { G.flashT = Math.max(G.flashT, a); kickPost(a * 0.012, 0); }
function addShake(a) { G.shake = Math.min(0.16, Math.max(G.shake, a)); }

/* ===== Damage to the player ===== */
function nearestEnemy(x, z, maxD, yaw, arc) {
  let best = null, bd = 1e9;
  for (const e of ENEMIES) {
    if (e.dead || !e.active) continue;
    const d = Math.hypot(e.x - x, e.z - z); if (d > maxD || d >= bd) continue;
    if (arc !== undefined) { const a = Math.abs(angDiff(yaw, Math.atan2(e.x - x, e.z - z))); if (a > arc) continue; }
    best = e; bd = d;
  }
  return best;
}
function playerHit(dmg, fx, fz, o) {
  o = o || {};
  if (P.dead || P.state === 'ult' || P.state === 'exec') return 'miss';
  if (P.iT > 0) {
    if (TIPS.pd <= 0) { TIPS.pd = 1.4; moon.charge=3; G.slowT = 0.75; G.timeScale = 0.3; P.ki = Math.min(P.maxKi, P.ki + 30); addFury(15); toast('PERFECT DODGE', '', 900); SFX.parry(); ringFx(P.x, P.y + 0.5, P.z, 3, 0.5, 0x52d6c8); }
    return 'dodged';
  }
  if (P.mercy > 0) return 'miss';
  const dirTo = Math.atan2(fx - P.x, fz - P.z);
  if (P.state === 'block' && !o.unblock && Math.abs(angDiff(P.yaw, dirTo)) < 1.25) {
    const kb = o.kb || 3, dx = P.x - fx, dz = P.z - fz, d = Math.hypot(dx, dz) || 1;
    if (P.blockT < 0.2 && !o.noparry) {
      if (heroRig.shieldHit) heroRig.shieldHit(true);
      moon.charge=3; P.counterT = 1.1; addFury(20); G.hitstop = 0.11; flashScreen(0.25); SFX.parry(); addShake(0.04);
      sparks(P.x + Math.sin(P.yaw) * 0.8, P.y + 1.3, P.z + Math.cos(P.yaw) * 0.8, 26, 1, 0.85, 0.4, 7);
      ringFx(P.x, P.y + 1.2, P.z, 2.6, 0.35, 0xffd890); toast('PARRY', 'Strike now for a counter', 900);
      if (o.src) { o.src.stun(1.3, 'stagger'); o.src.poise = o.src.maxPoise * 0.3; }
      if (o.proj) { o.proj.vx *= -1.2; o.proj.vz *= -1.2; o.proj.friendly = true; o.proj.life = 3; }
      return 'parry';
    }
    if (heroRig.shieldHit) heroRig.shieldHit(false);
    P.ki -= o.gb ? 40 : 12; SFX.block(); G.hitstop = 0.05; P.kx = dx / d * kb * 0.5; P.kz = dz / d * kb * 0.5;
    sparks(P.x + Math.sin(P.yaw) * 0.8, P.y + 1.2, P.z + Math.cos(P.yaw) * 0.8, 10, 1, 0.9, 0.7, 5);
    if (P.ki <= 0 || o.gb) { P.ki = Math.max(0, P.ki); damagePlayer(dmg * (o.gb ? 0.55 : 0.4), fx, fz, kb); toast('GUARD BROKEN', '', 900); return 'hit'; }
    P.hp -= dmg * 0.15; if (P.hp <= 0) die();
    return 'blocked';
  }
  damagePlayer(dmg, fx, fz, o.kb || 3);
  return 'hit';
}
function damagePlayer(dmg, fx, fz, kb) {
  P.hp -= dmg; P.mercy = 0.55; P.combatT = 4; P.hits = 0; showDmg(P.x, P.y + 2.2, P.z, Math.round(dmg), false, 'hurt');
  const dx = P.x - fx, dz = P.z - fz, d = Math.hypot(dx, dz) || 1;
  P.kx = dx / d * kb; P.kz = dz / d * kb;
  if (P.state !== 'dodge') { P.state = 'hurt'; P.t = 0; P.mv = null; }
  SFX.hurt(); G.hitstop = Math.max(G.hitstop, 0.06); addShake(0.05);
  $('hurt').style.opacity = 1; setTimeout(() => $('hurt').style.opacity = 0, 160);
  heroRig.flash(1, 0.2, 0.1); sparks(P.x, P.y + 1.2, P.z, 10, 1, 0.3, 0.2, 5);
  if (P.hp <= 0) die();
}
function die() {
  if (P.dead) return; P.dead = true; P.hp = 0; P.state = 'dead'; P.t = 0; SFX.die(); G.timeScale = 0.4; G.slowT = 1.2; musicMode = 'calm';
  setTimeout(() => { if (P.dead) showEnd(false); }, 2300);
}
function addFury(v) { P.fury = Math.min(100, P.fury + v * P.furyMul); }

/* ===== Player attacks ===== */
function startMove(key) {
  const mv = MOVES[key];
  P.mv = key; P.state = 'attack'; P.t = 0; P.hitDone = false; P.buf = null; P.combatT = 4;
  const tgt = G.lockTarget && !G.lockTarget.dead ? G.lockTarget : nearestEnemy(P.x, P.z, 7.5, P.yaw, 1.9);
  P.target = tgt;
  let ax = inputX(), az = inputZ();
  if (tgt) P.yaw = Math.atan2(tgt.x - P.x, tgt.z - P.z);
  else if (ax || az) P.yaw = Math.atan2(ax, az);
  let l = mv.lunge;
  if (tgt) l = Math.min(l, Math.max(0, Math.hypot(tgt.x - P.x, tgt.z - P.z) - 1.3));
  P.lungeV = l / Math.max(0.05, mv.hit * 0.8);
  if (mv.ki) P.ki -= mv.ki;
  SFX.whoosh(key === 'heavy' ? 0.6 : key === 'l3' ? 0.8 : 1.1);
  if (key === 'gale') SFX.gale();
}
function applyMoveHit(key) {
  const mv = key==='spin'&&moon.boost ? {...MOVES.spin,dmg:39,poise:46,kb:10} : MOVES[key]; let any = false;
  const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
  for (const e of ENEMIES) {
    if (e.dead || !e.active || e.spawnT > 0) continue;
    const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz);
    if (d > mv.reach + e.rad) continue;
    if (d > 0.6 && Math.abs(angDiff(P.yaw, Math.atan2(dx, dz))) > mv.arc * 0.5) continue;
    if ((key==='step'||key==='spin')&&COL.b.some(b=>blocksStrike(b,dx,dz)))continue;
    if (key === 'exec' && e !== P.execTarget) continue;
    hitEnemy(e, mv, key, dx / (d || 1), dz / (d || 1)); any = true;
  }
  if (mv.wave) {
    for (let i = 0; i < 40; i++) { const a = P.yaw + rand(-0.5, 0.5), s = rand(8, 20); emit(P.x + fx, P.y + rand(0.6, 1.6), P.z + fz, Math.sin(a) * s, rand(-0.5, 1), Math.cos(a) * s, rand(0.25, 0.5), rand(0.3, 0.7), 0.6, 1, 0.95, 0, 0.8); }
    ringFx(P.x + fx * 2.2, P.y, P.z + fz * 2.2, 3.2, 0.4, 0x8ff2e8); addShake(0.05);
  }
  if(key==='step'&&any)moon.charge=3;
  if(key==='spin')moonImpact(any);
  P.hitDone = true;
}
function hitEnemy(e, mv, key, nx, nz) {
  let dmg = mv.dmg * P.dmgMul; if (key === 'exec') dmg = e.isBoss ? e.maxHp * 0.12 : e.hp + 1;
  if (e.stunned) dmg *= 1.5;
  if (P.counterT > 0 && key !== 'counter') dmg *= 1;
  e.hp -= dmg; e.flash(1, 1, 1);
  if (key !== 'exec' && (key !== 'ult' || P.ultHits % 3 === 0)) showDmg(e.x, e.y + 2.1 * e.sc, e.z, Math.round(dmg), dmg >= 25 || e.stunned);
  const arm = e.armored && !e.stunned;
  e.kx = nx * mv.kb * (arm ? 0.3 : 1); e.kz = nz * mv.kb * (arm ? 0.3 : 1);
  e.poise -= mv.poise * (mv.gb ? 1.4 : 1);
  if (e.poise <= 0 && !e.stunned && e.hp > 0) { e.stun(e.isBoss ? 2.4 : 1.8, 'stagger'); e.poise = e.maxPoise; toast('STAGGERED', e.isBoss ? 'Punish him' : '', 800); }
  else if (!arm && !e.stunned && !e.isBoss) { e.flinch(0.34); }
  else if (mv.gb && arm) e.flinch(0.3);
  if (mv.launch && !e.isBoss) { e.stun(0.9, 'stagger'); }
  const cy = e.y + 1.2 * e.sc;
  if(key==='heavy'||key==='counter'||key==='exec'||key==='gale'){
    kickPost(.0015,.075);
  }
  sparks(e.x, cy, e.z, key === 'heavy' || mv.launch ? 22 : 12, 1, 0.82, 0.5, key === 'heavy' ? 9 : 6);
  if (mv.dmg > 18) ringFx(e.x, cy - 0.5, e.z, 1.8, 0.28, 0xffe0a0);
  SFX[mv.sfx] && SFX[mv.sfx]();
  G.hitstop = Math.max(G.hitstop, mv.dmg > 30 ? 0.1 : mv.dmg > 15 ? 0.07 : 0.045);
  if (mv.shake) addShake(mv.shake);
  addFury(mv.fury || 3); P.hits++; P.hitsT = 2.6; P.combatT = 4;
  hitLight.color.setHex(key==="gale"?0x6affed:0xffc672); hitLight.position.set(e.x, cy, e.z); hitLight.intensity = 4;
  if (e.hp <= 0) killEnemy(e, key === 'exec' || mv.launch || e.isBoss);
}
function killEnemy(e, big) {
  if (e.dead) return; e.dead = true; e.deadT = 0; e.state = 'dead'; freeDecal(e.decal); e.decal = null;
  SFX.die(); ST.embers += e.embers; refreshEmbers();
  const cy = e.y + 1.1 * e.sc;
  for (let i = 0; i < (big ? 60 : 24); i++) { const a = rand(0, 6.28), s = rand(1, big ? 9 : 5); emit(e.x, cy, e.z, Math.cos(a) * s, rand(1, 6), Math.sin(a) * s, rand(0.7, 1.6), rand(0.2, 0.5), 0.3, 1, 0.9, 3, -0.4); }
  if (big) { G.hitstop = 0.17; G.timeScale = 0.25; G.slowT = 0.55; flashScreen(e.isBoss ? 0.9 : 0.35); SFX.finish(); ringFx(e.x, e.y + 0.3, e.z, 5, 0.6, 0x8ff2e8); addShake(0.1); }
  addFury(8); onEnemyDead(e);
}
function startUlt() {
  P.state = 'ult'; P.t = 0; P.fury = 0; P.ultHit = 0; P.ultHits = 0; P.mv = null; P.iT = 0; P.buf = null;
  SFX.fury(); flashScreen(0.4); ringFx(P.x, P.y + 0.3, P.z, 7, 0.6, 0xffc060);
  toast('HUNDRED CUTS', '', 1400);
}
function startExec(e) {
  P.execTarget = e; P.yaw = Math.atan2(e.x - P.x, e.z - P.z);
  const d = Math.hypot(e.x - P.x, e.z - P.z); const key = 'exec';
  P.mv = key; P.state = 'attack'; P.t = 0; P.hitDone = false; P.target = e; P.lungeV = Math.max(0, d - 1.5) / 0.4; P.buf = null; P.combatT = 4;
  SFX.whoosh(0.5);
}
function inputX() { const f = Math.sin(camYaw), r = -Math.cos(camYaw); const fw = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), rt = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); const x = f * fw + r * rt, z = Math.cos(camYaw) * fw + Math.sin(camYaw) * rt; const l = Math.hypot(x, z) || 1; return (fw || rt) ? x / l : 0; }
function inputZ() { const fw = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), rt = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); const f = Math.sin(camYaw), r = -Math.cos(camYaw); const x = f * fw + r * rt, z = Math.cos(camYaw) * fw + Math.sin(camYaw) * rt; const l = Math.hypot(x, z) || 1; return (fw || rt) ? z / l : 0; }


/* clip-driven hero animation (rigged model) */
function heroDrive(dt) {
  const p = P, R = heroRig; R.tilt.rotation.x = 0; R.loco(p.spd, p.cbS);
  p.blockW = damp(p.blockW, p.state === 'block' ? 1 : 0, 18, dt);
  if (p.state === 'attack' && p.mv) { const mv = MOVES[p.mv]; R.shot(HERO_CLIP[p.mv] || 'Idle', p.t, mv.hit, Math.max(mv.dur, mv.hit + 0.12), { fade: 34 }); }
  else if (p.state === 'hurt') R.shot(p.hurtB ? 'Hit_B' : 'Hit_A', p.t, null, null, { rate: R.dur('Hit_A') / 0.34, fade: 40 });
  else if (p.state === 'dodge') { const n = p.dodgeBack ? 'Dodge_Backward' : 'Dodge_Forward'; R.shot(n, p.t, null, null, { rate: R.dur(n) / 0.5, fade: 34 }); }
  else if (p.state === 'ult') {
    const t = p.t;
    if (t < 0.45) R.shot('Spellcast_Raise', t, null, null, { rate: R.dur('Spellcast_Raise') / 0.9, fade: 24 });
    else if (t < 2.1) R.shot('2H_Melee_Attack_Spinning', t - 0.45, null, null, { loop: true, rate: 1.6, fade: 24 });
    else R.shot('Spellcast_Raise', t - 2.1 + 0.4, null, null, { rate: 0.8, fade: 24 });
  }
  else if (p.state === 'dead') R.shot('Death_A', p.t, null, null, { rate: R.dur('Death_A') / 0.9, fade: 14 });
  R.shWant = p.state === 'block' || p.blockW > 0.3 || p.counterT > 0;
  if (p.state === 'attack' || p.state === 'hurt' || p.state === 'dodge' || p.state === 'ult' || p.state === 'dead') R.shWant = p.counterT > 0 && p.state === 'attack' ? true : false;
  if (p.state === 'attack' || p.state === 'hurt' || p.state === 'dodge' || p.state === 'ult' || p.state === 'dead') {} else if (p.blockW > 0.35) R.shot('Blocking', G.time, null, null, { loop: true, fade: 22 });
}

function playerUpdate(dt) {
  moonTick(dt);
  const p = P;
  p.mercy = Math.max(0, p.mercy - dt); p.iT = Math.max(0, p.iT - dt); p.dodgeCd = Math.max(0, p.dodgeCd - dt);
  p.counterT = Math.max(0, p.counterT - dt); p.combatT = Math.max(0, p.combatT - dt); p.comboT = Math.max(0, p.comboT - dt); p.bufT = Math.max(0, p.bufT - dt);
  p.hitsT = Math.max(0, p.hitsT - dt); if (p.hitsT <= 0) p.hits = 0; TIPS.pd = Math.max(0, TIPS.pd - dt);
  if (p.bufT <= 0) p.buf = null;
  p.ki = clamp(p.ki + (p.state === 'block' ? 2 : p.kiRegen) * dt, 0, p.maxKi);
  if (p.state === 'dead') p.t += dt;
  const ix = inputX(), iz = inputZ(), moving = ix !== 0 || iz !== 0;
  // buffered inputs
  const canAct = G.state === 'play' && !p.dead;
  if (canAct) {
    if (hit.ML) { p.buf = 'l'; p.bufT = 0.4; } if (hit.MR) { p.buf = 'h'; p.bufT = 0.4; }
    if(hit.KeyF||hit.KeyX){p.buf=hit.KeyF?'step':'spin';p.bufT=.24}
    const strikeDone = p.state === 'attack' && p.t >= MOVES[p.mv].hit;
    const cancelOk = p.state === 'attack' && p.t >= MOVES[p.mv].cancel;
    const free = p.state === 'free' || p.state === 'block';
    if ((hit.ShiftLeft || hit.ShiftRight) && p.dodgeCd <= 0 && (free || strikeDone || p.state === 'hurt' && p.t > 0.12)) {
      p.state = 'dodge'; p.t = 0; p.iT = 0.3; p.dodgeCd = 0.55; p.mv = null; p.buf = null;
      let dx = ix, dz = iz; if (!moving) { dx = -Math.sin(p.yaw); dz = -Math.cos(p.yaw); }
      p.dodgeDir = [dx, dz]; p.dodgeBack = !moving; if (moving) p.yaw = Math.atan2(dx, dz);
      SFX.dodge(); dust(p.x, p.z, 6, 2);
    } else if ((p.buf==='step'||p.buf==='spin')&&(free||cancelOk)) {
      const technique=p.buf;p.buf=null;castMoon(technique);
    } else if (hit.KeyQ && ST.unlockQ && p.ki >= MOVES.gale.ki && (free || cancelOk)) { startMove('gale'); }
    else if (hit.KeyR && ST.unlockR && p.fury >= 100 && (free || cancelOk)) { startUlt(); }
    else if (p.buf && (free || cancelOk)) {
      if (p.buf === 'h') { startMove(p.counterT > 0 ? 'counter' : 'heavy'); p.comboIdx = 0; }
      else if (p.counterT > 0) { startMove('counter'); p.counterT = 0; p.comboIdx = 0; }
      else { const idx = (p.state === 'attack' || p.comboT > 0) ? (p.comboIdx + 1) % 4 : 0; p.comboIdx = (p.mv === 'heavy' || p.mv === 'gale' || p.mv === 'counter') ? 0 : idx; startMove(COMBO[p.comboIdx]); }
    }
    if (keys.Space && (p.state === 'free')) { p.state = 'block'; p.blockT = 0; }
    if (p.state === 'block' && !keys.Space) { p.state = 'free'; p.lastBlockEnd = G.time; }
    if (p.state === 'attack' && keys.Space && cancelOk && !p.buf) { p.state = 'block'; p.blockT = 0.25; p.mv = null; }
  }
  if (p.state === 'block') p.blockT += dt;
  // locomotion & state motion
  let tvx = 0, tvz = 0, accel = 36;
  if (p.state === 'free' || p.state === 'block') {
    const sp = p.state === 'block' ? 2.6 : 6.4;
    if (G.state === 'play') { tvx = ix * sp; tvz = iz * sp; }
    if (moving && G.state === 'play') { if (p.state === 'free') p.yaw = dampAng(p.yaw, Math.atan2(ix, iz), 15, dt); }
    if (p.state === 'block') { const t = G.lockTarget || nearestEnemy(p.x, p.z, 12); if (t) p.yaw = dampAng(p.yaw, Math.atan2(t.x - p.x, t.z - p.z), 12, dt); }
  } else if (p.state === 'attack') {
    const mv = MOVES[p.mv]; p.t += dt;
    if(p.mv==='step'){
      const travel=Math.min(dt,Math.max(0,mv.hit-(p.t-dt)));
      if(travel>0)shadowTravel(p,travel);
      accel=100;
    }else if (p.t < mv.hit) { tvx = Math.sin(p.yaw) * p.lungeV; tvz = Math.cos(p.yaw) * p.lungeV; accel = 80; }
    if (!p.hitDone && p.t >= mv.hit) applyMoveHit(p.mv);
    if (p.t >= mv.dur) { p.comboT = 0.55; p.state = 'free'; if (p.mv === 'heavy' || p.mv === 'gale' || p.mv === 'counter' || p.mv === 'exec'||p.mv==='step'||p.mv==='spin') p.comboT = 0; p.mv = null; }
  } else if (p.state === 'dodge') {
    p.t += dt; const u = p.t / 0.46, sp = 12.5 * (1 - u * 0.75);
    tvx = p.dodgeDir[0] * sp; tvz = p.dodgeDir[1] * sp; accel = 120;
    if (p.t >= 0.46) { p.state = 'free'; }
  } else if (p.state === 'hurt') {
    p.t += dt; if (p.t >= p.hurtDur) p.state = 'free';
  } else if (p.state === 'ult') {
    p.t += dt; p.iT = 0.05;
    const tg = nearestEnemy(p.x, p.z, 12);
    if (tg) { p.yaw = dampAng(p.yaw, Math.atan2(tg.x - p.x, tg.z - p.z), 14, dt); const d = Math.hypot(tg.x - p.x, tg.z - p.z); if (d > 2.0 && p.t > 0.3 && p.t < 2.1) { tvx = Math.sin(p.yaw) * 5; tvz = Math.cos(p.yaw) * 5; } }
    if (p.t > 0.45 && p.t < 2.05) {
      p.ultHit += dt;
      while (p.ultHit >= 0.1) {
        p.ultHit -= 0.1; p.ultHits++; SFX.hitL(); const odd = p.ultHits % 2;
        const mvU = { dmg: 6.5, poise: 7, kb: 1.2, fury: 0, sfx: null, launch: false };
        for (const e of ENEMIES) { if (e.dead || !e.active) continue; if (Math.hypot(e.x - p.x, e.z - p.z) < 4.8 + e.rad) { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1; hitEnemy(e, mvU, 'ult', dx / d, dz / d); e.kx *= 0.2; e.kz *= 0.2; if (!e.dead && !e.armored) e.stun(0.3, 'flinch'); } }
        sparks(p.x + Math.sin(p.yaw) * 1.6, p.y + 1.3 + rand(-0.4, 0.4), p.z + Math.cos(p.yaw) * 1.6, 5, 1, 0.8, 0.4, 6);
        G.hitstop = 0;
      }
      emit(p.x + rand(-1, 1), p.y + rand(0, 2), p.z + rand(-1, 1), 0, rand(1, 3), 0, 0.5, 0.4, 1, 0.7, 0.2, 0, 0.5);
    }
    if (p.t >= 2.15 && !p.ultBlast) {
      p.ultBlast = true; ringFx(p.x, p.y + 0.3, p.z, 8, 0.6, 0xffd070); flashScreen(0.55); SFX.slam(); addShake(0.1); G.hitstop = 0.1;
      const mvB = { dmg: 60, poise: 120, kb: 14, fury: 0, sfx: 'hitH', launch: true, gb: true };
      for (const e of ENEMIES) { if (e.dead || !e.active) continue; if (Math.hypot(e.x - p.x, e.z - p.z) < 8) { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1; hitEnemy(e, mvB, 'ultb', dx / d, dz / d); } }
    }
    if (p.t >= 2.6) { p.state = 'free'; p.ultBlast = false; p.iT = 0; }
  }
  const spdLim = 1;
  p.vx = damp(p.vx, tvx, accel / 5, dt); p.vz = damp(p.vz, tvz, accel / 5, dt);
  if (accel >= 80) { p.vx = tvx; p.vz = tvz; }
  p.kx = damp(p.kx, 0, 7, dt); p.kz = damp(p.kz, 0, 7, dt);
  p.x += (p.vx + p.kx) * dt; p.z += (p.vz + p.kz) * dt;
  resolveMove(p, 0.45);
  p.y = damp(p.y, surface(p.x, p.z), 30, dt); if (Math.abs(p.y - surface(p.x, p.z)) > 1.5) p.y = surface(p.x, p.z);
  const sp = Math.hypot(p.vx, p.vz);
  p.spd = damp(p.spd, p.state === 'free' || p.state === 'block' ? sp / 6.4 : 0, 12, dt);
  p.ph += Math.hypot(p.vx, p.vz) * 1.25 * dt;
  if ((p.state === 'free') && sp > 3) { p.stepAcc += dt * sp; if (p.stepAcc > 2.7) { p.stepAcc = 0; SFX.step(); dust(p.x, p.z, 2, 1.2); } }
  // pose
  const cb = clamp(p.combatT / 1.2, 0, 1) * 1;
  p.cbS = damp(p.cbS || 0, cb, 6, dt);
  if (heroRig.isModel) heroDrive(dt); else {
  locoPose(pBase1, p.spd, p.ph, p.cbS, G.time);
  for (const k of JK) pTgt[k] = pBase1[k];
  let rate = 22; p.blockW = damp(p.blockW, p.state === 'block' ? 1 : 0, 18, dt);
  heroRig.tilt.rotation.x = 0;
  if (p.state === 'attack') { evalKF(MOVES[p.mv].kf, p.t, pBase1, pTgt); rate = 42; }
  else if (p.state === 'hurt') { evalKF(POSE_HURT, p.t, pBase1, pTgt); rate = 40; }
  else if (p.state === 'dodge') {
    const u = clamp(p.t / 0.46, 0, 1), tuck = Math.sin(Math.min(1, u * 1.15) * Math.PI);
    const tp = { py: -0.55 * tuck, sx: 0.9 * tuck, aL: 1.3 * tuck, aR: 1.3 * tuck, eL: 2.2 * tuck, eR: 2.2 * tuck, lL: 1.6 * tuck, lR: 1.6 * tuck, kL: 2.2 * tuck, kR: 2.2 * tuck };
    for (const k in tp) pTgt[k] = lerp(pBase1[k], tp[k], 1); rate = 30;
    heroRig.tilt.rotation.x = (1 - Math.pow(1 - u, 2)) * Math.PI * 2;
  } else if (p.state === 'ult') {
    const t = p.t; const ph = Math.floor(Math.max(0, t - 0.45) * 10);
    if (t < 0.45) { Object.assign(pTgt, { py: -0.2 * (t / 0.45), sx: 0.1, aL: 0.3, aR: 0.3, eL: 2.4, eR: 2.4, zL: 0.9, zR: 0.9, lL: 0.4, lR: -0.4, kL: 0.8, kR: 0.8 }); }
    else if (t < 2.1) {
      const odd = ph % 2; Object.assign(pTgt, { py: -0.12, sx: 0.3, hy: 0.1, lL: 0.5, lR: -0.5, kL: 0.5, kR: 0.5, aL: odd ? 1.55 : 0.8, eL: odd ? 0.08 : 2.0, aR: odd ? 0.8 : 1.55, eR: odd ? 2.0 : 0.08, sy: odd ? -0.5 : 0.5, zL: 0, zR: 0 });
    } else Object.assign(pTgt, { py: 0.04, sx: -0.2, aL: 2.4, aR: 2.4, eL: 0.2, eR: 0.2, zL: 0.6, zR: 0.6, nx: -0.3 });
    rate = 36;
  } else if (p.state === 'dead') {
    const u = clamp(p.t / 0.7, 0, 1);
    Object.assign(pTgt, { py: -0.6 * u, sx: -0.3 * u, aL: 0.4, aR: 0.4, eL: 0.6, eR: 0.6, lL: 0.5, kL: 0.6, nx: -0.3 }); heroRig.tilt.rotation.x = -u * 1.45; rate = 10;
  }
  if (p.blockW > 0.01 && p.state !== 'attack') for (const k of JK) pTgt[k] = lerp(pTgt[k], POSE_BLOCK[k] || 0, p.blockW);
  blendPose(heroRig, pTgt, rate, dt);
  }
  heroRig.root.position.set(p.x, p.y, p.z); heroRig.root.rotation.y = p.yaw;
  // Follow-through and banking are visual only. Timings still use the authored hit windows.
  if(heroRig.isModel){
    const mv=p.state==='attack'&&MOVES[p.mv];
    const u=mv?Math.min(1,p.t/mv.dur):0;
    const lean=mv?Math.sin(Math.PI*u)*(p.mv==='heavy' ? .17 : .07):0;
    heroRig.tilt.rotation.z=damp(heroRig.tilt.rotation.z,lean*(p.mv==='l2'?-1:1),22,dt);
    heroRig.tilt.rotation.x+=p.state==='dodge'?Math.sin(Math.min(1,p.t/.5)*Math.PI)*.13:0;
  }
  heroRig.mv = p.spd; heroRig.setFlashNow(dt); updateTrails(dt);
}
/* ===== Enemies ===== */
const APOSE = {
  swipe: [{ sy: -1.0, cy: -0.4, aR: 0.5, eR: 1.8, aL: 0.6, eL: 1.5, sx: 0.05, py: -0.05 }, { sy: 1.0, cy: 0.45, aR: 1.5, eR: 0.1, aL: 0.5, eL: 1.8, sx: 0.25, py: -0.1, lL: 0.5, lR: -0.4 }],
  thrust: [{ sx: -0.15, sy: -0.6, aR: 0.3, eR: 2.4, aL: 0.8, eL: 1.6, py: -0.08 }, { sx: 0.35, sy: 0.6, aR: 1.6, eR: 0.05, aL: 0.5, eL: 1.9, lL: 0.7, kL: 0.3, py: -0.12 }],
  over: [{ sx: -0.3, aL: 2.7, aR: 2.7, eL: 0.8, eR: 0.8, py: -0.04, nx: -0.25 }, { sx: 0.65, aL: 1.0, aR: 1.0, eL: 0.15, eR: 0.15, py: -0.25, nx: 0.3, lL: 0.7, kL: 0.6 }],
  cast: [{ sx: -0.25, nx: -0.3, aL: 2.5, aR: 2.5, eL: 0.5, eR: 0.5, zL: 0.5, zR: 0.5 }, { sx: 0.2, nx: 0.1, aL: 1.5, aR: 1.5, eL: 0.1, eR: 0.1, zL: 0.1, zR: 0.1 }],
  stomp: [{ py: 0.05, lR: 1.6, kR: 1.6, aL: 1.4, aR: 1.4, eL: 1.5, eR: 1.5, sx: -0.1 }, { py: -0.3, lR: 0.2, kR: 0.3, sx: 0.3, aL: 0.6, aR: 0.6, eL: 0.5, eR: 0.5 }],
  crouch: [{ py: -0.5, sx: 0.5, aL: 0.8, aR: 0.8, eL: 2, eR: 2, lL: 1.3, lR: 1.3, kL: 2, kR: 2 }, { py: 0.2, sx: -0.2, aL: 2.6, aR: 2.6, eL: 0.3, eR: 0.3, lL: 0.2, lR: 0.2 }]
};
const ROAR = { py: 0.05, sx: -0.35, nx: -0.5, aL: 2.6, aR: 2.6, eL: 0.6, eR: 0.6, zL: 0.7, zR: 0.7 };
const ATK = {
  swipe: { kind: 'melee', tele: 0.55, act: 0.12, rec: 0.6, dmg: 11, reach: 2.3, arc: 1.7, kb: 3, pose: 'swipe' },
  thrust: { kind: 'melee', tele: 0.5, act: 0.12, rec: 0.55, dmg: 9, reach: 3.0, arc: 0.9, kb: 3, pose: 'thrust' },
  lunge: { kind: 'dash', tele: 0.65, act: 0.36, rec: 0.7, dmg: 13, reach: 1.6, arc: 2.2, speed: 11, pose: 'thrust', kb: 4 },
  slam: { kind: 'aoe', tele: 0.95, act: 0.15, rec: 1.0, dmg: 24, radius: 3.3, off: 2.4, unblock: true, pose: 'over' },
  sweep: { kind: 'melee', tele: 0.8, act: 0.15, rec: 0.9, dmg: 20, reach: 3.2, arc: 2.8, gb: true, kb: 6, pose: 'swipe' },
  fan3: { kind: 'proj', tele: 0.7, act: 0.1, rec: 0.7, dmg: 10, n: 3, spread: 0.32, speed: 10, pose: 'cast' },
  orb1: { kind: 'proj', tele: 0.5, act: 0.1, rec: 0.6, dmg: 9, n: 1, spread: 0, speed: 15, pose: 'cast' },
  wc1: { kind: 'melee', tele: 0.55, act: 0.1, rec: 0.1, dmg: 14, reach: 3.0, arc: 2.2, kb: 4, pose: 'swipe' },
  wc2: { kind: 'melee', tele: 0.3, act: 0.1, rec: 0.1, dmg: 14, reach: 3.0, arc: 2.2, kb: 4, pose: 'thrust' },
  wc3: { kind: 'aoe', tele: 0.5, act: 0.12, rec: 1.0, dmg: 22, radius: 3.0, off: 2.4, unblock: true, pose: 'over' },
  leap: { kind: 'leap', tele: 0.8, act: 0.55, rec: 1.0, dmg: 26, radius: 3.6, unblock: true, pose: 'crouch' },
  stomp: { kind: 'ring', tele: 0.9, act: 0.1, rec: 1.0, dmg: 18, speed: 9, maxR: 15, unblock: true, pose: 'stomp' },
  bell: { kind: 'aoe', tele: 1.0, act: 0.15, rec: 0.9, dmg: 30, radius: 4.2, off: 2.6, unblock: true, pose: 'over' },
  ringorb: { kind: 'proj', tele: 0.9, act: 0.1, rec: 0.9, dmg: 11, n: 12, radial: true, speed: 7, pose: 'cast' },
  spiral: { kind: 'spiral', tele: 0.8, act: 2.0, rec: 0.9, dmg: 9, speed: 8, pose: 'cast' },
  charge: { kind: 'dash', tele: 0.8, act: 0.6, rec: 0.9, dmg: 24, reach: 2.2, arc: 2.4, speed: 17, pose: 'thrust', kb: 7, gb: true },
  fast1: { kind: 'melee', tele: 0.34, act: 0.1, rec: 0.12, dmg: 7, reach: 2.2, arc: 1.8, kb: 2, pose: 'swipe' },
  fast2: { kind: 'melee', tele: 0.26, act: 0.1, rec: 0.5, dmg: 8, reach: 2.4, arc: 1.2, kb: 3, pose: 'thrust' },
  blink: { kind: 'blink', tele: 0.55, act: 0.5, rec: 0.6, dmg: 15, reach: 2.5, arc: 2.4, kb: 4, pose: 'swipe' },
  summon: { kind: 'summon', tele: 1.1, act: 0.2, rec: 0.9, dmg: 0, pose: 'cast' }
};
function mkKF(a) {
  const [w, s] = APOSE[a.pose], T0 = a.tele, T1 = a.tele + a.act, T2 = T1 + a.rec;
  return [[0, {}], [T0 * 0.92, w], [T0 + a.act * 0.4, s, 1], [T1 + a.rec * 0.35, s], [T2, {}]];
}
for (const k in ATK) { ATK[k].key = k; ATK[k].kf = mkKF(ATK[k]); }

const ETYPE = {
  monk: {
    model: { key: 'skrogue', height: 1.85, tint: 0xb8b0c8, rim: 0x52d6c8, weapons: [{ n: '1H_Sword', slot: 'r' }] },
    name: 'Hollow Monk', hp: 52, poise: 34, speed: 3.7, rad: 0.5, embers: 5, aggro: 13, cb: 0.55, desire: 2.0, cdr: [0.6, 1.6],
    look: { skin: 0x8a96a8, top: 0x4c4660, trim: 0x7a6a8c, pants: 0x2a2535, hair: 0x181420, hood: 0x3a3448, mask: 0xd8d0c4, eye: 0x52d6c8, sleeve: true, staff: true },
    pick(e, d) { if (d < 2.6) return Math.random() < 0.6 ? 'swipe' : 'thrust'; if (d > 4 && d < 8 && Math.random() < 0.25) return 'lunge'; return null; }
  },
  brute: {
    model: { key: 'barb', height: 1.95, tint: 0xc0a8a0, rim: 0xff8a3c, weapons: [{ n: '2H_Axe', slot: 'r' }], hide: ['Barbarian_Hat'] },
    name: 'Chain Brute', hp: 190, poise: 95, speed: 2.5, rad: 0.8, embers: 16, aggro: 13, cb: 0.3, desire: 2.8, armored: true, scale: 1.32, cdr: [1.0, 2.0],
    look: { skin: 0x8a7a78, top: 0x5a3a3a, trim: 0x8a5a4a, pants: 0x2a2228, hair: 0x181014, mask: 0x8a5a4a, horns: true, eye: 0xff8a3c, sleeve: true, build: 1.35, shoulderPads: 0x2a2228, staff: true, scale: 1.32 },
    pick(e, d) { if (d < 3.8) return Math.random() < 0.5 ? 'slam' : 'sweep'; return null; }
  },
  caster: {
    model: { key: 'skmage', height: 1.85, tint: 0xa8e0e0, rim: 0x8ff2e8, eye: 0x8ff2e8, weapons: [{ n: '2H_Staff', slot: 'r' }] },
    name: 'Bell Caster', hp: 40, poise: 22, speed: 3.2, rad: 0.45, embers: 8, aggro: 16, cb: 0.15, desire: 9, ranged: true, hover: 0.25, cdr: [1.2, 2.4],
    look: { skin: 0xa8c0c0, top: 0x2e4a58, trim: 0x52d6c8, pants: 0x233640, hair: 0x101820, hood: 0x2e5a60, mask: 0xcfe8e4, eye: 0x8ff2e8, sleeve: true, build: 0.85, scale: 1.05 },
    pick(e, d) { if (d > 5 && d < 15) return Math.random() < 0.55 ? 'fan3' : 'orb1'; return null; }
  },
  shade: {
    model: { key: 'skmin', height: 1.8, tint: 0x6a5a78, rim: 0xb04060, eye: 0xff4a5a, weapons: [{ n: '1H_Sword', slot: 'r' }, { n: '1H_Sword_Offhand', slot: 'l' }] },
    name: 'Shade Assassin', hp: 58, poise: 26, speed: 5.2, rad: 0.45, embers: 12, aggro: 17, cb: 0.7, desire: 2.0, cdr: [0.5, 1.2],
    look: { skin: 0x7a7488, top: 0x1c1826, trim: 0x8a2a3a, pants: 0x14111c, hair: 0x0c0a12, hood: 0x1a1624, mask: 0x2a2434, eye: 0xff4a5a, sleeve: true, build: 0.9, scale: 1.02, rim: 0xb04060 },
    pick(e, d) { if (d < 2.8) { e.chain = ['fast2']; return 'fast1'; } if (d > 3.5 && d < 12 && Math.random() < 0.4) return 'blink'; return null; }
  },
  warden: {
    model: { key: 'skwar', height: 1.9, tint: 0xc8b890, rim: 0xffc060, eye: 0xffc060, aura: 0xffb040, weapons: [{ n: '2H_Sword', slot: 'r' }] },
    name: 'Echo Warden', hp: 520, poise: 150, speed: 3.0, rad: 0.95, embers: 60, aggro: 20, cb: 0.4, desire: 2.8, armored: true, scale: 1.25, isMini: true, cdr: [0.7, 1.4],
    look: { skin: 0x8a8098, top: 0x3a3a4a, trim: 0xc89a4a, pants: 0x242030, hair: 0x181420, mask: 0xa89e90, horns: true, eye: 0xffc060, sleeve: true, build: 1.15, shoulderPads: 0x7a6a58, staff: true, scale: 1.25 },
    pick(e, d) {
      if (d < 3.6) { const r = Math.random(); if (r < 0.45) { e.chain = ['wc2', 'wc3']; return 'wc1'; } if (r < 0.75) return 'sweep'; return 'stomp'; }
      if (d > 6) return Math.random() < 0.5 ? 'leap' : 'stomp';
      return null;
    }
  },
  abbot: {
    model: { key: 'knight', hide:['Knight_Helmet','Knight_Cape'], height: 2.05, tint: 0x9a88b0, rim: 0x52d6c8, aura: 0x52d6c8, weapons: [{ n: '2H_Sword', slot: 'r' }] },
    name: 'Kaito, the Hollow Abbot', hp: 1300, poise: 220, speed: 3.4, rad: 1.0, embers: 200, aggro: 40, cb: 0.4, desire: 3.0, armored: true, scale: 1.45, isBoss: true, cdr: [0.6, 1.2],
    look: { skin: 0xa8a0b0, top: 0x7a5a30, trim: 0x52d6c8, pants: 0x2a2030, hair: 0xe0dcd8, mask: 0xe8d8a8, horns: true, eye: 0x52d6c8, sleeve: true, build: 1.1, shoulderPads: 0xe8b85c, staff: true, scale: 1.45, headScale: 1.05 },
    pick(e, d) {
      const ph = e.phase, r = Math.random();
      if (d < 4.2) { if (r < 0.4) return 'bell'; if (r < 0.6) { e.chain = ['wc2', 'wc3']; return 'wc1'; } if (ph >= 2 && r < 0.8) return 'stomp'; return 'sweep'; }
      if (ph === 1) return r < 0.4 ? 'fan3' : r < 0.75 ? 'charge' : 'leap';
      if (ph === 2) return r < 0.2 ? 'ringorb' : r < 0.4 ? 'stomp' : r < 0.6 ? 'charge' : r < 0.8 ? 'fan3' : (e.minions() < 2 ? 'summon' : 'leap');
      return r < 0.25 ? 'spiral' : r < 0.45 ? 'ringorb' : r < 0.65 ? 'charge' : r < 0.8 ? 'stomp' : 'leap';
    }
  }
};
const ebs = document.createElement('div'); ebs.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden';
$('stage').appendChild(ebs);
(function () { const s = document.createElement('style'); s.textContent = '.eb{position:absolute;width:56px;height:6px;margin:-3px 0 0 -28px;background:rgba(10,8,16,.8);border:1px solid rgba(235,226,208,.4);display:none}.eb i{display:block;height:100%;background:#d8452c}.eb.st i{background:#e8b85c}'; document.head.appendChild(s); })();

class Enemy {
  constructor(type, x, z, o) {
    o = o || {}; const d = this.d = ETYPE[type]; this.type = type; this.name = d.name;
    const ol = !!(d.isMini || d.isBoss || d.armored || d.ranged);
    this.rig = (MODELS.ok && d.model) ? new ModelRig(d.model.key, Object.assign({ outline: ol, scale: d.scale || 1 }, d.model)) : new Rig(Object.assign({ outline: ol }, d.look)); this.sc = d.scale || 1; this.rad = d.rad;
    this.x = x; this.z = z; this.y = surface(x, z); this.yaw = rr(0, 6.28); this.vx = 0; this.vz = 0; this.kx = 0; this.kz = 0;
    this.maxHp = this.hp = d.hp * (o.hpMul || 1) * DIFF.hp; this.maxPoise = this.poise = d.poise;
    this.armored = !!d.armored; this.isBoss = !!d.isBoss; this.embers = d.embers; this.active = true; this.dead = false; this.awake = !!o.awake;
    this.state = 'move'; this.t = 0; this.st = 0; this.stunned = false; this.cd = rand(0.5, 1.5); this.ph = rr(0, 6); this.phase = 1; this.tm = 1; this.dm = DIFF.dm; this.sm = 1;
    this.spawnT = o.rise ? 1.1 : 0; this.deadT = 0; this.dir = Math.random() < 0.5 ? 1 : -1; this.dirT = rand(1, 3); this.atk = null; this.chain = null; this.decal = null; this.enc = o.enc || null; this.shown = 0;
    this.bar = document.createElement('div'); this.bar.className = 'eb'; this.bar.innerHTML = '<i></i>'; ebs.appendChild(this.bar);
    this.pose = this.rig.pose; this.tmpB = mkPose(); this.tmpT = mkPose();
    if (o.rise) { dust(x, z, 14, 3); SFX.thud(); }
    this.rig.root.position.set(x, this.y - (this.spawnT > 0 ? 2.2 : 0), z);
    ENEMIES.push(this);
  }
  flash(r, g, b) { this.rig.flash(r, g, b); }
  wake() { if (this.awake) return; this.awake = true; this.cd = rand(0.4, 1.1); }
  cancelAtk() { freeDecal(this.decal); this.decal = null; this.atk = null; this.chain = null; this.rig.glow.material.opacity = 0; }
  flinch(t) { if (this.dead) return; this.wake(); this.cancelAtk(); this.state = 'flinch'; this.st = t; this.t = 0; this.stunned = false; }
  stun(t, kind) {
    if (this.dead) return; this.wake(); this.cancelAtk();
    if (kind === 'flinch') { this.state = 'flinch'; this.st = t; this.t = 0; return; }
    this.state = 'stun'; this.st = t; this.t = 0; this.stunned = true; SFX.thud();
  }
  minions() { let n = 0; for (const e of ENEMIES) if (!e.dead && e !== this && e.minion) n++; return n; }
  startAttack(key) {
    const a = this.atk = ATK[key]; this.state = 'tele'; this.t = 0; this.fired = false; this.dashHit = false;
    this.teleT = a.tele * this.tm; this.actT = a.act; this.recT = a.rec * this.tm;
    SFX.tele();
    const gold = a.unblock;
    this.rig.glow.material.color.setHex(gold ? 0xffc040 : 0xff3a22);
    if (a.kind === 'blink') this.rig.glow.material.color.setHex(0xff3a6a);
    if (a.kind === 'aoe') this.decal = decal(false, this.x, this.z, a.radius, 0);
    else if (a.kind === 'leap') this.decal = decal(false, P.x, P.z, a.radius, 0);
    else if (a.kind === 'ring') this.decal = decal(false, this.x, this.z, 2.2, 0);
    else if (a.kind === 'dash') this.decal = decal(true, this.x, this.z, a.speed * a.act + 1.5, this.yaw);
  }
  hurtPlayer(a) { playerHit(a.dmg * this.dm, this.x, this.z, { unblock: a.unblock, gb: a.gb, kb: a.kb || 3, src: this }); }
  meleeCheck(a) {
    const dx = P.x - this.x, dz = P.z - this.z, dd = Math.hypot(dx, dz);
    if (dd > a.reach * (this.sc > 1.2 ? 1.1 : 1) + 0.45) return;
    if (dd > 0.9 && Math.abs(angDiff(this.yaw, Math.atan2(dx, dz))) > a.arc * 0.5) return;
    this.hurtPlayer(a);
  }
  aoeBurst(cx, cz, r, a) {
    ringFx(cx, surface(cx, cz), cz, r, 0.45, 0xffb060); dust(cx, cz, 16, r); SFX.slam(); addShake(this.isBoss ? 0.07 : 0.05); G.hitstop = Math.max(G.hitstop, 0.04);
    const d = Math.hypot(P.x - cx, P.z - cz);
    if (d < r + 0.3) playerHit(a.dmg * this.dm, cx, cz, { unblock: true, kb: 6, src: this });
  }
  fire() {
    const a = this.atk; this.fired = true; this.rig.glow.material.opacity = 0;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    switch (a.kind) {
      case 'melee': SFX.whoosh(0.8); this.kx += fx * 2.2; this.kz += fz * 2.2; this.meleeCheck(a); break;
      case 'dash': SFX.whoosh(0.6); this.dashV = a.speed; break;
      case 'blink': {
        for (let i = 0; i < 18; i++) emit(this.x, this.y + rand(0.2, 1.8), this.z, rand(-1, 1), rand(0.5, 2), rand(-1, 1), rand(0.4, 0.8), rand(0.4, 0.8), 0.5, 0.2, 0.6, 0, 0.8);
        const bx = P.x - Math.sin(P.yaw) * 2.1, bz = P.z - Math.cos(P.yaw) * 2.1; this.x = bx; this.z = bz; resolveMove(this, this.rad); this.yaw = Math.atan2(P.x - this.x, P.z - this.z); this.vx = this.vz = 0;
        for (let i = 0; i < 18; i++) emit(this.x, this.y + rand(0.2, 1.8), this.z, rand(-1, 1), rand(0.5, 2), rand(-1, 1), rand(0.4, 0.8), rand(0.4, 0.8), 0.9, 0.2, 0.35, 0, 0.8);
        SFX.dodge(); this.dashHit = false; break;
      }
      case 'aoe': { const cx = this.x + fx * a.off, cz = this.z + fz * a.off; this.aoeBurst(cx, cz, a.radius, a); freeDecal(this.decal); this.decal = null; break; }
      case 'proj': {
        SFX.shoot(); const base = Math.atan2(P.x - this.x, P.z - this.z) + (a.radial ? rand(0, 1) : 0);
        for (let i = 0; i < a.n; i++) { const ang = a.radial ? base + i / a.n * 6.283 : base + (i - (a.n - 1) / 2) * a.spread; spawnProj(this.x + Math.sin(ang) * 0.8, this.y + 1.4 * this.sc, this.z + Math.cos(ang) * 0.8, Math.sin(ang) * a.speed, Math.cos(ang) * a.speed, a.dmg * this.dm, this); }
        break;
      }
      case 'leap': this.leapFrom = [this.x, this.z]; { let tx = P.x, tz = P.z; const d = Math.hypot(tx - this.x, tz - this.z); if (d > 14) { tx = this.x + (tx - this.x) / d * 14; tz = this.z + (tz - this.z) / d * 14; } this.leapTo = [tx, tz]; if (this.decal) { this.decal.m.position.set(tx, surface(tx, tz) + 0.25, tz); } } SFX.whoosh(0.5); break;
      case 'ring': spawnRing(this.x, this.z, a, this); SFX.slam(); dust(this.x, this.z, 10, 3); break;
      case 'summon': {
        SFX.bell(1.4); ringFx(this.x, this.y, this.z, 6, 0.6, 0x52d6c8);
        for (let i = 0; i < 2; i++) { const ang = this.yaw + (i ? 1 : -1) * 1.5, sx = this.x + Math.sin(ang) * 6, sz = this.z + Math.cos(ang) * 6; const m = new Enemy('monk', sx, sz, { rise: true, awake: true, hpMul: 0.7 }); m.minion = true; m.embers = 0; ensureCleanup(m); }
        break;
      }
      case 'spiral': this.spiralA = this.yaw; this.spiralT = 0; break;
    }
  }
  update(dt) {
    const d = this.d, rig = this.rig;
    if (this.state === 'dead') { this.updDead(dt); return; }
    if (this.spawnT > 0) {
      this.spawnT -= dt; const u = Math.max(0, this.spawnT / 1.1);
      rig.root.position.set(this.x, this.y - u * 2.2, this.z); rig.root.rotation.y = this.yaw;
      if (rig.isModel) { rig.shot('Spawn_Ground_Skeletons', 1.1 - this.spawnT, null, null, { rate: rig.dur('Spawn_Ground_Skeletons') / 1.1, fade: 30 }); rig.setFlashNow(dt); return; }
      locoPose(this.tmpB, 0, 0, 0, G.time); blendPose(rig, this.tmpB, 20, dt); return;
    }
    this.cd = Math.max(0, this.cd - dt); this.t += dt;
    if (!this.stunned) this.poise = Math.min(this.maxPoise, this.poise + 6 * dt);
    const dx = P.x - this.x, dz = P.z - this.z, dist = Math.hypot(dx, dz), toP = Math.atan2(dx, dz);
    if (!this.awake && dist < d.aggro && !P.dead) this.wake();
    let tvx = 0, tvz = 0, speed = 0, accel = 8;
    const hover = (d.hover || 0);
    if (this.isBoss) this.bossLogic();
    switch (this.state) {
      case 'move': {
        if (!this.awake || P.dead) break;
        this.yaw = dampAng(this.yaw, toP, 9, dt);
        this.dirT -= dt; if (this.dirT <= 0) { this.dir = -this.dir; this.dirT = rand(1.5, 3.5); }
        let busy = 0; for (const e of ENEMIES) if (e !== this && !e.dead && (e.state === 'tele' || e.state === 'act' || e.state === 'rec') && e.atk && e.atk.kind !== 'proj' && !e.isBoss) busy++;
        const permitted = this.isBoss || d.ranged || busy < 2;
        const sp = d.speed * this.sm;
        let mx = 0, mz = 0; const nx = dx / (dist || 1), nz = dz / (dist || 1);
        if (d.ranged) {
          if (dist < 6) { mx = -nx * 1.5; mz = -nz * 1.5; }
          else if (dist > 12) { mx = nx; mz = nz; }
          else { mx = -nz * this.dir * 0.8; mz = nx * this.dir * 0.8; }
        } else if (permitted) {
          if (dist > d.desire) { mx = nx; mz = nz; } else if (dist < d.desire * 0.7) { mx = -nx * 0.5; mz = -nz * 0.5; }
          else { mx = -nz * this.dir * 0.35; mz = nx * this.dir * 0.35; }
        } else {
          const ring = 5.2; const rad = clamp((dist - ring) * 0.5, -1, 1);
          mx = nx * rad - nz * this.dir * 0.8; mz = nz * rad + nx * this.dir * 0.8;
        }
        tvx = mx * sp; tvz = mz * sp; speed = Math.hypot(tvx, tvz);
        if (permitted && this.cd <= 0) { const k = d.pick(this, dist); if (k) this.startAttack(k); else this.cd = 0.25; }
        break;
      }
      case 'tele': {
        const a = this.atk;
        if(this.decal)this.decal.m.material.color.setHex(a.unblock?0xffb827:0xff4228);
        if (this.t < this.teleT * 0.65) this.yaw = dampAng(this.yaw, toP, 8, dt);
        const u = this.t / this.teleT; rig.glow.material.opacity = 0.25 + 0.65 * Math.abs(Math.sin(u * 9));
        if (this.decal) {
          this.decal.m.material.opacity = 0.18 + 0.4 * u;
          if (a.kind === 'aoe') this.decal.m.position.set(this.x + Math.sin(this.yaw) * a.off, surface(this.x, this.z) + 0.25, this.z + Math.cos(this.yaw) * a.off);
          else if (a.kind === 'dash') { this.decal.m.position.set(this.x + Math.sin(this.yaw) * 0.2, surface(this.x, this.z) + 0.25, this.z + Math.cos(this.yaw) * 0.2); this.decal.m.rotation.y = this.yaw; }
          else if (a.kind === 'ring') this.decal.m.position.set(this.x, surface(this.x, this.z) + 0.25, this.z);
          else if (a.kind === 'leap' && this.t < this.teleT * 0.6) this.decal.m.position.set(P.x, surface(P.x, P.z) + 0.25, P.z);
        }
        if (this.t >= this.teleT) { this.state = 'act'; this.t = 0; this.fire(); }
        break;
      }
      case 'act': {
        const a = this.atk;
        if (a.kind === 'dash') {
          tvx = Math.sin(this.yaw) * this.dashV; tvz = Math.cos(this.yaw) * this.dashV; accel = 100; speed = 6;
          if (!this.dashHit && dist < a.reach + 0.5) { this.dashHit = true; this.hurtPlayer(a); }
          if (this.dashHit) this.dashV *= 0.8;
        } else if (a.kind === 'leap') {
          const u = clamp(this.t / this.actT, 0, 1);
          this.x = lerp(this.leapFrom[0], this.leapTo[0], u); this.z = lerp(this.leapFrom[1], this.leapTo[1], u);
          this.air = Math.sin(u * Math.PI) * 3.2; this.vx = this.vz = 0;
          if (this.t >= this.actT) { this.air = 0; this.aoeBurst(this.x, this.z, a.radius, a); freeDecal(this.decal); this.decal = null; this.leapDone = true; }
        } else if (a.kind === 'blink') {
          this.yaw = dampAng(this.yaw, toP, 14, dt);
          if (!this.dashHit && this.t >= 0.26) { this.dashHit = true; SFX.whoosh(1.2); this.kx += Math.sin(this.yaw) * 2; this.kz += Math.cos(this.yaw) * 2; this.meleeCheck(a); }
        } else if (a.kind === 'spiral') {
          this.spiralT += dt; if (this.spiralT >= 0.11) { this.spiralT = 0; this.spiralA += 0.55; SFX.shoot(); for (let k = 0; k < 2; k++) { const ang = this.spiralA + k * Math.PI; spawnProj(this.x + Math.sin(ang), this.y + 1.5 * this.sc, this.z + Math.cos(ang), Math.sin(ang) * a.speed, Math.cos(ang) * a.speed, a.dmg * this.dm, this); } }
        }
        if (this.t >= this.actT) { this.state = 'rec'; this.t = 0; this.leapDone = false; }
        break;
      }
      case 'rec': {
        if (this.t >= this.recT * (this.chain && this.chain.length ? 0.1 : 1)) {
          if (this.chain && this.chain.length) { const k = this.chain.shift(); this.startAttack(k); }
          else { this.atk = null; this.state = 'move'; this.cd = rand(d.cdr[0], d.cdr[1]) * (this.isBoss ? (this.phase === 3 ? 0.55 : this.phase === 2 ? 0.8 : 1) : 1); }
        }
        break;
      }
      case 'flinch': if (this.t >= this.st) { this.state = 'move'; this.cd = Math.min(this.cd, 0.4); } break;
      case 'stun': if (this.t >= this.st) { this.state = 'move'; this.stunned = false; this.poise = this.maxPoise; this.cd = 0.5; } break;
      case 'roar': if (this.t >= 1.5) { this.state = 'move'; this.cd = 0.4; } break;
    }
    // movement
    this.vx = damp(this.vx, tvx, accel, dt); this.vz = damp(this.vz, tvz, accel, dt);
    this.kx = damp(this.kx, 0, 6, dt); this.kz = damp(this.kz, 0, 6, dt);
    if (this.state !== 'act' || !this.atk || this.atk.kind !== 'leap') { this.x += (this.vx + this.kx) * dt; this.z += (this.vz + this.kz) * dt; }
    for (const e of ENEMIES) {
      if (e === this || e.dead) continue;
      const ex = this.x - e.x, ez = this.z - e.z, ed = Math.hypot(ex, ez), mn = this.rad + e.rad;
      if (ed < mn && ed > 0.001) { const push = (mn - ed) * 0.5; this.x += ex / ed * push; this.z += ez / ed * push; }
    }
    { const px = this.x - P.x, pz = this.z - P.z, pd = Math.hypot(px, pz), mn = this.rad + 0.45; if (pd < mn && pd > 0.001 && !P.dead) { this.x += px / pd * (mn - pd) * 0.6; this.z += pz / pd * (mn - pd) * 0.6; } }
    resolveMove(this, this.rad);
    if (G.arena) { const ax = this.x - G.arena.x, az = this.z - G.arena.z, ad = Math.hypot(ax, az); if (ad > G.arena.r - 1) { this.x = G.arena.x + ax / ad * (G.arena.r - 1); this.z = G.arena.z + az / ad * (G.arena.r - 1); } }
    this.y = damp(this.y, surface(this.x, this.z), 25, dt);
    // animation
    const spn = clamp(Math.hypot(this.vx, this.vz) / 5.5, 0, 1);
    this.ph += Math.hypot(this.vx, this.vz) * 1.25 * dt;
    const cb = this.awake ? d.cb : 0;
    if (rig.isModel) this.driveModel(dt, spn, cb); else {
    locoPose(this.tmpB, spn, this.ph, cb, G.time + this.ph);
    for (const k of JK) this.tmpT[k] = this.tmpB[k];
    let rate = 14; rig.tilt.rotation.x = 0;
    if (this.state === 'tele' || this.state === 'act' || this.state === 'rec') {
      const a = this.atk, tt = this.state === 'tele' ? this.t / this.teleT * a.tele : this.state === 'act' ? a.tele + this.t : a.tele + a.act + this.t / Math.max(0.01, this.recT) * a.rec;
      evalKF(a.kf, tt, this.tmpB, this.tmpT); rate = 30;
    }
    else if (this.state === 'flinch') { evalKF(POSE_HURT, this.t, this.tmpB, this.tmpT); rate = 36; }
    else if (this.state === 'stun') { evalKF(POSE_STAGGER, Math.min(this.t, 1.25), this.tmpB, this.tmpT); rate = 20; }
    else if (this.state === 'roar') { for (const k in ROAR) this.tmpT[k] = ROAR[k]; rate = 10; }
    blendPose(rig, this.tmpT, rate, dt);
    }
    const air = this.air || 0;
    rig.root.position.set(this.x, this.y + hover + air + (this.state === 'stun' ? 0 : 0), this.z); rig.root.rotation.y = this.yaw;
    if (this.stunned) { rig.glow.material.color.setHex(0xffd060); rig.glow.material.opacity = 0.5 + 0.4 * Math.sin(G.time * 12); }
    else if (this.state !== 'tele') rig.glow.material.opacity = 0;
    rig.mv = spn; rig.setFlashNow(dt);
  }
  driveModel(dt, spn, cb) {
    const rig = this.rig; rig.tilt.rotation.x = 0; rig.loco(spn, cb);
    if (this.state === 'tele' || this.state === 'act' || this.state === 'rec') {
      const a = this.atk, tt = this.state === 'tele' ? this.t / this.teleT * a.tele : this.state === 'act' ? a.tele + this.t : a.tele + a.act + this.t / Math.max(0.01, this.recT) * a.rec;
      rig.shot(ATK_CLIP[a.pose] || 'Idle', tt, a.tele + a.act * 0.4, a.tele + a.act + a.rec, { fade: 26 });
    }
    else if (this.state === 'flinch') rig.shot(this.hitB ? 'Hit_B' : 'Hit_A', this.t, null, null, { rate: rig.dur('Hit_A') / 0.4, fade: 36 });
    else if (this.state === 'stun') rig.shot('Hit_B', Math.min(this.t, 1.25), null, null, { rate: 0.5, fade: 24 });
    else if (this.state === 'roar') rig.shot('Spellcast_Raise', this.t, null, null, { rate: 0.7, fade: 16 });
  }
  bossLogic() {
    const f = this.hp / this.maxHp, ph = f > 0.66 ? 1 : f > 0.33 ? 2 : 3;
    if (ph > this.phase && this.state !== 'roar') {
      fracture(this,ph); this.phase = ph; this.cancelAtk(); this.state = 'roar'; this.t = 0; this.stunned = false;
      this.tm = ph === 3 ? 0.78 : 0.9; this.sm = ph === 3 ? 1.3 : 1.15; this.dm = (ph === 3 ? 1.2 : 1.1) * DIFF.dm;
      SFX.bell(0.7); flashScreen(0.45); ringFx(this.x, this.y + 0.2, this.z, 12, 0.8, 0x52d6c8); addShake(0.06); toast(ph === 2 ? 'THE ECHO WAKES' : 'THE SECOND VOICE', ph === 2 ? 'He calls the brothers' : 'He stops holding back', 2200);
      if (ph === 2) for (let i = 0; i < 2; i++) { const ang = i * Math.PI + 0.8, m = new Enemy('monk', this.x + Math.sin(ang) * 7, this.z + Math.cos(ang) * 7, { rise: true, awake: true, hpMul: 0.7 }); m.minion = true; m.embers = 0; ensureCleanup(m); }
    }
  }
  updDead(dt) {
    this.deadT += dt; const rig = this.rig, u = clamp(this.deadT / 0.7, 0, 1);
    this.vx = damp(this.vx, 0, 5, dt); this.kx = damp(this.kx, 0, 5, dt); this.kz = damp(this.kz, 0, 5, dt);
    this.x += this.kx * dt; this.z += this.kz * dt; resolveMove(this, this.rad); this.y = damp(this.y, surface(this.x, this.z), 20, dt);
    if (rig.isModel) { rig.tilt.rotation.x = 0; const dn = this.deadB ? 'Death_B' : 'Death_A'; rig.shot(dn, this.deadT, null, null, { rate: rig.dur(dn) / 0.9, fade: 18 }); }
    else {
    locoPose(this.tmpB, 0, 0, 0, 0);
    for (const k of JK) this.tmpT[k] = this.tmpB[k];
    Object.assign(this.tmpT, { py: -0.5 * u, sx: -0.3 * u, aL: 0.5, aR: 0.5, eL: 0.6, eR: 0.6, lL: 0.4, kL: 0.5, nx: -0.4 });
    rig.tilt.rotation.x = -u * 1.45; blendPose(rig, this.tmpT, 12, dt);
    }
    const sink = Math.max(0, this.deadT - 2.0) * 0.8;
    rig.root.position.set(this.x, this.y - sink, this.z); rig.root.rotation.y = this.yaw; rig.glow.material.opacity = 0; rig.setFlashNow(dt);
    this.bar.style.display = 'none';
    if (this.deadT > 4) this.remove();
  }
  remove() {
    scene.remove(this.rig.root); if (this.rig.dispose) this.rig.dispose(); else this.rig.mats.forEach(m => m.dispose()); this.rig.glow.material.dispose();
    if (this.bar.parentNode) this.bar.parentNode.removeChild(this.bar);
    const i = ENEMIES.indexOf(this); if (i >= 0) ENEMIES.splice(i, 1);
  }
}
function ensureCleanup(e) { e.cleanup = true; }
const _v3 = new T.Vector3();
function updateBars() {
  for (const e of ENEMIES) {
    const b = e.bar;
    if (e.dead || e.isBoss || !e.awake || e.hp >= e.maxHp - 0.01 || e.spawnT > 0) { b.style.display = 'none'; continue; }
    _v3.set(e.x, e.y + (2.25 * e.sc) + (e.d.hover || 0), e.z).project(camera);
    if (_v3.z > 1 || Math.abs(_v3.x) > 1.1 || Math.abs(_v3.y) > 1.1) { b.style.display = 'none'; continue; }
    b.style.display = 'block'; b.style.left = ((_v3.x * 0.5 + 0.5) * 100) + '%'; b.style.top = ((-_v3.y * 0.5 + 0.5) * 100) + '%';
    b.className = 'eb' + (e.stunned ? ' st' : ''); b.firstChild.style.width = (Math.max(0, e.hp / e.maxHp) * 100) + '%';
  }
}

/* ===== Projectiles & rings ===== */
function spawnProj(x, y, z, vx, vz, dmg, src) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: SOFT, color: 0x52d6c8, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  s.scale.set(1.5, 1.5, 1); s.position.set(x, y, z); scene.add(s);
  const core = new T.Mesh(new T.SphereGeometry(0.18, 8, 6), new T.MeshBasicMaterial({ color: new T.Color(0xe8fffb).multiplyScalar(3) })); s.add(core);
  PROJ.push({ x, y, z, vx, vz, dmg, src, life: 5, s, core, friendly: false });
}
function updateProj(dt) {
  for (let i = PROJ.length - 1; i >= 0; i--) {
    const p = PROJ[i]; p.life -= dt; p.x += p.vx * dt; p.z += p.vz * dt;
    p.s.position.set(p.x, p.y, p.z); p.s.material.color.setHex(p.friendly ? 0xffc860 : 0x52d6c8);
    if (Math.random() < 0.5) emit(p.x, p.y, p.z, rand(-0.3, 0.3), rand(-0.3, 0.3), rand(-0.3, 0.3), 0.3, 0.3, p.friendly ? 1 : 0.3, p.friendly ? 0.75 : 1, p.friendly ? 0.3 : 0.9, 0, -0.5);
    let kill = p.life <= 0 || p.y < surface(p.x, p.z) - 0.2;
    if (!kill && !p.friendly && !P.dead) {
      const d = Math.hypot(P.x - p.x, P.z - p.z);
      if (d < 0.75 && Math.abs((P.y + 1.1) - p.y) < 1.4) {
        const r = playerHit(p.dmg, p.x - p.vx * 0.1, p.z - p.vz * 0.1, { proj: p, kb: 2, src: null });
        if (r === 'parry') { p.src = null; } else if (r !== 'dodged' && r !== 'miss') kill = true;
      }
    }
    if (!kill && p.friendly) {
      for (const e of ENEMIES) {
        if (e.dead || !e.awake) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) < e.rad + 0.5) { hitEnemy(e, { dmg: 26, poise: 30, kb: 4, sfx: 'hitH', fury: 6 }, 'proj', p.vx > 0 ? 1 : -1, 0); kill = true; break; }
      }
    }
    if (kill) { sparks(p.x, p.y, p.z, 8, 0.4, 1, 0.9, 4); scene.remove(p.s); p.s.material.dispose(); p.core.material.dispose(); PROJ.splice(i, 1); }
  }
}
function spawnRing(x, z, a, src) {
  const mat = new T.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const m = new T.Mesh(RING_GEO.clone(), mat); m.position.set(x, surface(x, z) + 0.35, z); scene.add(m);
  AOE.push({ x, z, r: 0.5, a, src, m, mat, hit: false });
}
function updateAoe(dt) {
  for (let i = AOE.length - 1; i >= 0; i--) {
    const r = AOE[i]; r.r += r.a.speed * dt; r.m.scale.set(r.r, 1, r.r); r.m.position.y = surface(r.x, r.z) + 0.35; r.mat.opacity = 0.85 * (1 - r.r / r.a.maxR);
    if (!r.hit && !P.dead) {
      const d = Math.hypot(P.x - r.x, P.z - r.z);
      if (Math.abs(d - r.r) < 0.9) { const res = playerHit(r.a.dmg * (r.src ? r.src.dm : 1), r.x, r.z, { unblock: true, kb: 5, src: r.src }); if (res !== 'dodged' && res !== 'miss') r.hit = true; else if (res === 'dodged') r.hit = true; }
    }
    if (r.r >= r.a.maxR) { scene.remove(r.m); r.m.geometry.dispose(); r.mat.dispose(); AOE.splice(i, 1); }
  }
}
function clearCombatObjects() {
  PROJ.forEach(p => { scene.remove(p.s); p.s.material.dispose(); p.core.material.dispose(); }); PROJ.length = 0;
  AOE.forEach(r => { scene.remove(r.m); r.m.geometry.dispose(); r.mat.dispose(); }); AOE.length = 0;
}
/* ===== v2 systems: attack trails, damage numbers, minimap + waypoint, difficulty, cinematic bars ===== */
const DIFFS = [{ name: 'STORY', hp: 0.8, dm: 0.65 }, { name: 'NORMAL', hp: 1, dm: 1 }, { name: 'HARD', hp: 1.25, dm: 1.35 }];
let DIFF_I = 1; try { const d = parseInt(localStorage.getItem('hb_diff')); if (d >= 0 && d <= 2) DIFF_I = d; } catch (e) {}
let DIFF = DIFFS[DIFF_I];
function cycleDiff() { DIFF_I = (DIFF_I + 1) % 3; DIFF = DIFFS[DIFF_I]; try { localStorage.setItem('hb_diff', DIFF_I); } catch (e) {} $('diff').textContent = 'DIFFICULTY: ' + DIFF.name; }

/* ---- ribbon trails ---- */
class Trail {
  constructor(getNode, n, color) {
    this.node = getNode; this.n = n; this.pts = []; this.v = new T.Vector3(); this.color = new T.Color(color);
    const g = this.geo = new T.BufferGeometry();
    this.pos = new Float32Array(n * 2 * 3); this.al = new Float32Array(n * 2);
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('al', new T.BufferAttribute(this.al, 1));
    const idx = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
    const m = this.mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uC: { value: this.color } },
      vertexShader: 'attribute float al; varying float vA; void main(){ vA=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ gl_FragColor=vec4(uC*(1.4+vA),vA*.85); }'
    });
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  update(dt, active, width, life) {
    const node = this.node();
    if(active&&node){
      node.getWorldPosition(this.v);
      const prev=this.pts[0];
      if(prev&&(prev.age>.08||this.v.distanceToSquared(prev)>9))this.pts.length=0;
      const point={x:this.v.x,y:this.v.y,z:this.v.z,age:0};
      if(node===heroRig.tip&&heroRig.blade){
        const root=this.v.set(.04,.47,.018).applyMatrix4(heroRig.blade.matrixWorld);
        point.base={x:root.x,y:root.y,z:root.z};
      }
      if(!prev||!this.pts.length||this.v.copy(point).distanceToSquared(prev)>.00015)this.pts.unshift(point);
      if(this.pts.length>this.n)this.pts.pop();
    }
    for (const p of this.pts) p.age += dt;
    while (this.pts.length && this.pts[this.pts.length - 1].age > life) this.pts.pop();
    const m = this.pts.length; if (m < 2) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    for (let i = 0; i < this.n; i++) {
      const p = this.pts[Math.min(i, m - 1)], q = this.pts[Math.min(i + 1, m - 1)];
      if(p.base){
        const a=clamp(1-p.age/life,0,1),k=a*(width>.12?.85:.61);
        this.pos.set([p.x,p.y,p.z,lerp(p.x,p.base.x,k),lerp(p.y,p.base.y,k),lerp(p.z,p.base.z,k)],i*6);
        this.al[i*2]=a*.87;this.al[i*2+1]=a*.035;continue;
      }
      let dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z;
      const vx = camera.position.x - p.x, vy = camera.position.y - p.y, vz = camera.position.z - p.z;
      let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx; const l = Math.hypot(sx, sy, sz) || 1; const taper=width*Math.pow(Math.max(0,1-i/m), .75);
      sx = sx / l * taper; sy = sy / l * taper; sz = sz / l * taper;
      this.pos.set([p.x + sx, p.y + sy, p.z + sz, p.x - sx, p.y - sy, p.z - sz], i * 6);
      const a = i < m ? clamp(1 - p.age / life, 0, 1) * (1 - i / this.n * 0.5) : 0; this.al[i * 2] = a; this.al[i * 2 + 1] = a;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.al.needsUpdate = true; this.geo.setDrawRange(0, (Math.min(m, this.n) - 1) * 6);
  }
}
const TR = {
  hR: new Trail(() => heroRig.armR.hd, 16, 0xffd9a0), hL: new Trail(() => heroRig.armL.hd, 16, 0xffd9a0),
  fR: new Trail(() => heroRig.legR.ft, 16, 0xffc890), fL: new Trail(() => heroRig.legL.ft, 16, 0xffc890)
};
const MOVE_TR = { l1: ['hR'], l2: ['hL'], l3: ['fR'], l4: ['hR', 'fR'], heavy: ['hR', 'hL'], gale: ['hR', 'hL'], counter: ['hR'], exec: ['hR'] };
function updateTrails(dt) {
  const on = {};
  if (P.state === 'attack' && P.mv) { const mv = MOVES[P.mv]; if (P.t > mv.hit - 0.14 && P.t < mv.hit + 0.2) (heroRig.isModel ? ['hR'] : (MOVE_TR[P.mv] || [])).forEach(k => on[k] = 1); }
  if (P.state === 'ult' && P.t > 0.4 && P.t < 2.1) { on.hR = 1; if (!heroRig.isModel) on.hL = 1; }
  const heavy = P.mv === 'heavy' || P.mv === 'counter' || P.state === 'ult';
  for (const k in TR) { TR[k].color.setHex(P.mv==='spin'&&moon.boost ? 0xffb54d : P.mv==='step'||P.mv==='spin'?0x5ddeff:P.mv==='gale' ? 0x56ffdf : P.state==='ult' ? 0xff6236 : heavy ? 0xffb050 : P.counterT > 0 ? 0xffe8b0 : 0xe8f0ff); TR[k].update(dt, !!on[k], heavy ? 0.16 : 0.1, heavy ? 0.28 : 0.2); }
}

/* ---- damage numbers ---- */
(function () { const s = document.createElement('style'); s.textContent = '.dn{position:absolute;font-family:var(--disp);font-weight:800;font-size:22px;color:#ffe3ad;text-shadow:0 2px 6px #000,0 0 10px rgba(255,160,60,.6);pointer-events:none;animation:dn .85s ease-out forwards;transform:translate(-50%,-50%)}.dn.big{font-size:34px;color:#fff3d0}.dn.hurt{color:#ff8a70}@keyframes dn{0%{opacity:0;transform:translate(-50%,-30%) scale(.6)}15%{opacity:1;transform:translate(-50%,-60%) scale(1.2)}100%{opacity:0;transform:translate(-50%,-210%) scale(.9)}}'; document.head.appendChild(s); })();
const _dv = new T.Vector3();
function showDmg(x, y, z, n, big, cls) {
  _dv.set(x + rand(-0.3, 0.3), y, z).project(camera); if (_dv.z > 1) return;
  const el = document.createElement('div'); el.className = 'dn' + (big ? ' big' : '') + (cls ? ' ' + cls : ''); el.textContent = n;
  el.style.left = ((_dv.x * 0.5 + 0.5) * 100) + '%'; el.style.top = ((-_dv.y * 0.5 + 0.5) * 100) + '%'; ebs.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 900);
}

/* ---- objective target, minimap, waypoint ---- */
function objTarget() {
  if (ST.step === 0) return [4, 57, 'Elder Sumi'];
  if (ST.bossDead) return [0, -70, 'The Bell'];
  if (ST.gateOpen) return BOSS.state === 2 ? null : [0, -52, 'Sanctum'];
  if (ST.shards >= 2) return [0, -14, 'Bell Gate'];
  const sh = SHARDS[0]; if (sh) return [sh.x, sh.z, 'Bell shard'];
  let best = null, bd = 1e9;
  for (const c of ENC) if (c.shard && !ST.shardTaken[c.shard]) { const d = Math.hypot(P.x - c.x, P.z - c.z); if (d < bd) { bd = d; best = c; } }
  return best ? [best.x, best.z, best.id === 'court' ? 'Courtyard' : 'Graveyard'] : null;
}
const mmC = $('mm'), mmX = mmC.getContext ? mmC.getContext('2d') : null;
const ZCOL = { camp: '#8a5a30', plaza: '#7a7060', court: '#8a6a70', grave: '#5a6a80', sanct: '#2a6a70', secret: '#4a7a5a' };
function drawMinimap() {
  const g = mmX; if (!g || !g.beginPath) return;
  const W = 160, R = 78, K = 1.65, c = Math.cos(camYaw), s = Math.sin(camYaw);
  const mp = (x, z) => { const dx = x - P.x, dz = z - P.z; return [R + (dx * -c + dz * s) * K, R - (dx * s + dz * c) * K]; };
  g.clearRect(0, 0, W, W); g.save(); g.beginPath(); g.arc(R + 1, R + 1, R, 0, 6.283); g.clip(); g.translate(1, 1);
  g.fillStyle = 'rgba(14,12,22,.92)'; g.fillRect(0, 0, W, W);
  for (const zn of ZONES) { const q = mp(zn.x, zn.z); g.fillStyle = ZCOL[zn.id] || '#555'; g.globalAlpha = 0.45; g.beginPath(); g.arc(q[0], q[1], zn.r * K, 0, 6.283); g.fill(); }
  g.globalAlpha = 1; g.strokeStyle = 'rgba(190,170,130,.6)'; g.lineWidth = 2;
  for (const p of PATHS) { const a = mp(p[0], p[1]), b = mp(p[3], p[4]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  let q = mp(0, 60); g.fillStyle = '#ffa050'; g.beginPath(); g.arc(q[0], q[1], 3, 0, 6.283); g.fill();
  q = mp(4, 57); g.fillStyle = '#9fe'; g.fillRect(q[0] - 2, q[1] - 2, 4, 4);
  for (const m of MEMORY) if (!ST.mem[m.id]) { q = mp(m.x, m.z); g.fillStyle = '#52d6c8'; g.fillRect(q[0] - 1.5, q[1] - 1.5, 3, 3); }
  for (const sh of SHARDS) { q = mp(sh.x, sh.z); g.fillStyle = '#e8b85c'; g.beginPath(); g.moveTo(q[0], q[1] - 5); g.lineTo(q[0] + 4, q[1]); g.lineTo(q[0], q[1] + 5); g.lineTo(q[0] - 4, q[1]); g.fill(); }
  for (const e of ENEMIES) { if (e.dead) continue; q = mp(e.x, e.z); if (Math.hypot(q[0] - R, q[1] - R) > R) continue; g.fillStyle = e.awake ? (e.isBoss ? '#ff4030' : '#e8503a') : '#9a6a6a'; g.beginPath(); g.arc(q[0], q[1], e.isBoss ? 5 : e.d.isMini ? 4 : 2.6, 0, 6.283); g.fill(); }
  const ot = objTarget();
  if (ot) {
    q = mp(ot[0], ot[1]); let dx = q[0] - R, dy = q[1] - R; const d = Math.hypot(dx, dy); if (d > R - 8) { dx = dx / d * (R - 8); dy = dy / d * (R - 8); }
    g.save(); g.translate(R + dx, R + dy); g.rotate(Math.PI / 4); g.strokeStyle = '#ffd070'; g.lineWidth = 2; g.shadowColor = '#ffb040'; g.shadowBlur = 8; const pr = 5 + Math.sin(G.time * 5) * 1.2; g.strokeRect(-pr / 2, -pr / 2, pr, pr); g.restore();
  }
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(R, R - 7); g.lineTo(R + 5, R + 5); g.lineTo(R, R + 2); g.lineTo(R - 5, R + 5); g.closePath(); g.fill();
  g.restore();
  g.strokeStyle = 'rgba(235,226,208,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(R + 1, R + 1, R, 0, 6.283); g.stroke();
  const nx = R + 1 + (0 * -c + -1 * s) * (R - 9), ny = R + 1 - (0 * s + -1 * c) * (R - 9);
  g.fillStyle = '#e8b85c'; g.font = '700 12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny);
}
const wpEl = $('wp');
function updateWaypoint() {
  const ot = objTarget(); if (!ot || G.lockTarget || G.state !== 'play') { wpEl.style.display = 'none'; return; }
  const d = Math.hypot(ot[0] - P.x, ot[1] - P.z); if (d < 7) { wpEl.style.display = 'none'; return; }
  _dv.set(ot[0], surface(ot[0], ot[1]) + 3.5, ot[1]).project(camera);
  let x = _dv.x, y = _dv.y; if (_dv.z > 1) { x = -x; y = -1; }
  x = clamp(x, -0.8, 0.78); y = clamp(y, -0.8, 0.72);
  wpEl.style.display = 'block'; wpEl.style.left = clamp((x * .5 + .5)*innerWidth,76,innerWidth-76)+'px'; wpEl.style.top = ((-y * 0.5 + 0.5) * 100) + '%';
  wpEl.lastChild.textContent = ot[2] + ' · ' + Math.round(d) + 'm';
}
/* ---- cinematic bars ---- */
function letterbox(on) { $('lb1').classList.toggle('on', on); $('lb2').classList.toggle('on', on); document.querySelector('.hud').style.opacity = on ? 0.0 : 1; }
function updateCine(dt) {
  G.cineT += dt; const e = G.cineTarget; if (!e) { endCine(); return; }
  const u = clamp(G.cineT / 3.2, 0, 1), a = -0.9 + G.cineT * 0.42, rad = lerp(12, 7.5, u), hgt = lerp(1.0, 3.8, sstep(0, 1, u));
  camera.position.set(e.x + Math.sin(a) * rad, e.y + hgt, e.z + Math.cos(a) * rad); camera.lookAt(e.x, e.y + 2.4 * e.sc * (0.7 + u * 0.3), e.z); camPos.copy(camera.position);
  if (G.cineT > 3.3) endCine();
}
function endCine() { if (G.cineTarget) camYaw = Math.atan2(G.cineTarget.x - P.x, G.cineTarget.z - P.z); G.state = 'play'; G.cineTarget = null; letterbox(false); toast('KAITO, THE HOLLOW ABBOT', 'Break his guard with heavy strikes', 3200); }
function startCine(e) { G.state = 'cine'; G.cineT = 0; G.cineTarget = e; P.mercy = 4; letterbox(true); SFX.bell(0.7); }
/* ===== Story, encounters, pickups, save ===== */
const SAVE_KEY = 'hollowbell_save_v1';
function readSave() { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, ST })); } catch (e) {} }
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
function saveGame() { writeSave(); }
function applyUps() {
  const memN = Object.keys(ST.mem).length;
  P.maxHp = 120 + 20 * ST.up.vit + 15 * memN; P.dmgMul = 1 + 0.1 * ST.up.str + (ST.chest ? 0.15 : 0);
  P.maxKi = 100 + 20 * ST.up.foc; P.kiRegen = 6 + 1.5 * ST.up.foc; P.furyMul = 1 + 0.15 * ST.up.fur;
}
function refreshEmbers() { $('emn').textContent = ST.embers; }
const SAVED = readSave();
if (SAVED && SAVED.ST) {
  for (const k in SAVED.ST) if (k in ST) ST[k] = SAVED.ST[k];
  ST.up = Object.assign({ vit: 0, str: 0, foc: 0, fur: 0 }, ST.up);
}
applyUps(); P.hp = P.maxHp; P.ki = P.maxKi; refreshEmbers();
if (ST.bossDead) { ST.step = 4; }

/* ---- dialog ---- */
function say(lines, cb) {
  G.dlg = { lines, i: 0, cb, c: 0, full: '' }; G.state = 'dialog'; $('dlg').style.display = 'block'; $('prompt').style.display = 'none';
  for (const k in keys) keys[k] = false; mouse.l = mouse.r = false;
  showLine();
}
function showLine() { const d = G.dlg, l = d.lines[d.i]; $('dwho').textContent = l[0]; d.full = l[1]; d.c = 0; $('dtx').textContent = ''; }
function dlgAdvance() {
  const d = G.dlg; SFX.ui();
  if (d.c < d.full.length) { d.c = d.full.length; $('dtx').textContent = d.full; return; }
  d.i++; if (d.i >= d.lines.length) endDialog(); else showLine();
}
function endDialog() { $('dlg').style.display = 'none'; const cb = G.dlg.cb; G.dlg = null; G.state = 'play'; if (cb) cb(); }
function tickDialog(dt) { const d = G.dlg; if (!d) return; if (d.c < d.full.length) { d.c = Math.min(d.full.length, d.c + dt * 48); $('dtx').textContent = d.full.slice(0, Math.floor(d.c)); } }

/* ---- shrine ---- */
const UPS = [['vit', 'Iron Body', '+20 maximum health', k => 25 + 20 * k], ['str', 'Keen Edge', '+10% damage', k => 30 + 25 * k], ['foc', 'Still Mind', '+20 Ki and faster Ki regeneration', k => 25 + 20 * k], ['fur', 'Rising Fury', '+15% Fury gained from hits', k => 35 + 25 * k]];
function renderShrine() {
  const el = $('up'); el.innerHTML = '';
  UPS.forEach((u, i) => {
    const lv = ST.up[u[0]], cost = u[3](lv), max = lv >= 5, row = document.createElement('div'); row.className = 'upr';
    row.innerHTML = '<div class="t"><b>' + (i + 1) + '. ' + u[1] + ' &middot; Lv ' + lv + '/5</b><span>' + u[2] + '</span></div>';
    const b = document.createElement('button'); b.id = 'up-' + u[0]; b.textContent = max ? 'Maxed' : cost + ' embers'; b.disabled = max || ST.embers < cost;
    b.onclick = () => buyUp(i); row.appendChild(b); el.appendChild(row);
  });
}
function buyUp(i) {
  const u = UPS[i], lv = ST.up[u[0]], cost = u[3](lv);
  if (lv >= 5 || ST.embers < cost) { SFX.block(); return; }
  ST.embers -= cost; ST.up[u[0]]++; applyUps(); P.hp = P.maxHp; P.ki = P.maxKi; refreshEmbers(); SFX.pick(); renderShrine(); saveGame();
}
function openShrine() {
  G.state = 'shrine'; P.hp = P.maxHp; P.ki = P.maxKi; saveGame(); SFX.pick(); renderShrine();
  $('prompt').style.display = 'none'; $('shrine').style.display = 'flex';
  try { document.exitPointerLock(); } catch (e) {}
  toast('REST', 'Health restored. Progress saved.', 1800);
}
function closeShrine() { $('shrine').style.display = 'none'; G.state = 'play'; }

/* ---- gate, shards, bell ---- */
function openGate() {
  ST.gateOpen = true; ST.step = 3; const i = COL.b.indexOf(GATE_BOX); if (i >= 0) COL.b.splice(i, 1);
  G.gateFade = 1; SFX.bell(1); flashScreen(0.4); toast('THE GATE ANSWERS', 'Climb to the sanctum', 3200); saveGame();
}
const SHARDS = [];
function spawnShard(id, x, z) {
  if (ST.shardTaken[id]) return;
  const c = crystal(0xe8b85c, 1.2); c.position.set(x, surface(x, z) + 1.3, z); SHARDS.push({ id, x, z, c });
}
function takeShard(s) {
  ST.shardTaken[s.id] = true; ST.shards++; scene.remove(s.c); SHARDS.splice(SHARDS.indexOf(s), 1); SFX.bell(1.5); flashScreen(0.3);
  const lines = s.id === 'court'
    ? [['Shard of Echoes', 'Warmth fills your grip. A technique returns to you: GALE CUT. Press Q.'], ['Shard of Echoes', 'It costs Ki and throws a wave of wind that breaks a guard from a distance.']]
    : [['Shard of Stillness', 'Your master’s voice, very faint: "Anger is a blunt blade, Ren."'], ['Shard of Stillness', 'The second technique returns: HUNDRED CUTS. Fill the Fury bar, then press R.']];
  if (s.id === 'court') ST.unlockQ = true; else ST.unlockR = true;
  if (ST.shards >= 2) ST.step = 2;
  saveGame(); say(lines, () => { if (ST.shards >= 2) toast('BOTH SHARDS RECOVERED', 'Return north to the Bell Gate', 3200); });
}
function ringBell() {
  ST.ended = true; SFX.bell(1); setTimeout(() => SFX.bell(1.5), 700); flashScreen(1); G.dawn = 1;
  setTimeout(() => showEnd(true), 2400);
}
addInter({ id: 'bell', x: 0, z: -69, r: 6, label: () => 'Ring the great bell', can: () => G.state === 'play' && ST.bossDead && !ST.ended, act: () => ringBell() });

/* ---- NPC ---- */
let sumi = null;
function makeSumi() {
  sumi = MODELS.ok ? new ModelRig('mage', { height: 1.75, rim: 0xffc27a, rimK: 0.4, outline: true, hide: ['Spellbook', 'Spellbook_open'], weapons: [{ n: '2H_Staff', slot: 'r' }] })
    : new Rig({ scale: 0.9, skin: 0xd0a584, top: 0x6a5a70, trim: 0xa07a50, pants: 0x5a4a60, hair: 0xd8d4dc, staff: true, noLapel: true });
  if(sumi.isModel)tailor(sumi,"elder");
  sumi.root.position.set(4, surface(4, 57), 57); addCircle(4, 57, 0.6);
}
function sumiLines() {
  if (ST.step === 0) return [
    ['Elder Sumi', 'You live. Good. I feared the mountain had taken you too, Ren.'],
    ['Elder Sumi', 'Seven nights ago the Great Bell of Vael fell silent. Since then the brothers walk with white eyes. Your master climbed to the sanctum and has not come down.'],
    ['Elder Sumi', 'The bell cracked into two shards. One lies in the Courtyard of Echoes, to the west. One lies in the Hush Graveyard, to the east. Each holds a technique your master sealed away.'],
    ['Elder Sumi', 'Bring both to the Bell Gate in the north. Fight with patience. Guard, wait, then strike back.']];
  if (ST.bossDead) return [['Elder Sumi', 'Go to the bell, Ren. Ring it once, and ring it rightly.']];
  if (ST.gateOpen) return [['Elder Sumi', 'The gate is open. Whatever waits above, it was a man once.']];
  if (ST.shards >= 2) return [['Elder Sumi', 'You carry both shards. The Bell Gate is north, past the plaza.']];
  if (ST.shards === 1) return [['Elder Sumi', 'One shard. The gate will not answer to less than two.']];
  return [['Elder Sumi', 'West is the Courtyard. East is the Graveyard. When an enemy flashes red, guard or parry. When it flashes gold, dodge.']];
}
addInter({
  id: 'sumi', x: 4, z: 57, r: 3.4, label: () => 'Speak with Elder Sumi', can: () => G.state === 'play',
  act: () => {
    const first = ST.step === 0;
    say(sumiLines(), () => { if (first) { ST.step = 1; saveGame(); toast('LEFT CLICK attack · RIGHT CLICK heavy', 'SHIFT dodge · hold SPACE guard, tap it just before a hit to parry', 7000); } });
  }
});

/* ---- pickups ---- */
const HEALS = [];
function spawnHeal(x, z) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: SOFT, color: 0x80ff9a, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  s.scale.set(1.3, 1.3, 1); s.position.set(x, surface(x, z) + 0.9, z); scene.add(s); HEALS.push({ x, z, s, t: 0, y: surface(x, z) + 0.9 });
}
function updatePickups(dt) {
  for (let i = HEALS.length - 1; i >= 0; i--) {
    const h = HEALS[i]; h.t += dt; const d = Math.hypot(P.x - h.x, P.z - h.z);
    if (d < 5) { h.x += (P.x - h.x) * Math.min(1, 5 * dt); h.z += (P.z - h.z) * Math.min(1, 5 * dt); }
    h.s.position.set(h.x, h.y + Math.sin(h.t * 3) * 0.15, h.z);
    if (d < 1.1 && !P.dead) { P.hp = Math.min(P.maxHp, P.hp + 22); SFX.pick(); sparks(P.x, P.y + 1, P.z, 12, 0.5, 1, 0.6, 3); scene.remove(h.s); h.s.material.dispose(); HEALS.splice(i, 1); }
  }
  for (const s of SHARDS.slice()) {
    s.c.position.y = surface(s.x, s.z) + 1.3 + Math.sin(G.time * 2) * 0.15; s.c.rotation.y += dt;
    if (G.state === 'play' && Math.hypot(P.x - s.x, P.z - s.z) < 2.4 && !P.dead) takeShard(s);
  }
  for (const m of memMeshes) m.rotation.y += dt;
}

/* ---- encounters ---- */
const ENC = [
  { id: 'plaza', x: 0, z: 22, r: 11, waves: [[['monk', -7, -4], ['monk', 7, -4]]], tip: ['RED FLASH: guard or parry', 'GOLD FLASH: dodge with SHIFT'] },
  { id: 'court', x: COURT.x, z: COURT.z, r: 17, shard: 'court', waves: [[['monk', -9, -7], ['monk', 9, -7], ['monk', 0, 11], ['caster', -11, 6]], [['warden', 0, 11], ['monk', -10, 0], ['monk', 10, 0]]], tip: ['COURTYARD OF ECHOES', 'Stagger them, then press E to finish'] },
  { id: 'grave', x: GRAVE.x, z: GRAVE.z, r: 17, shard: 'grave', waves: [[['monk', -9, 6], ['monk', 9, 6], ['shade', 0, -10], ['caster', 11, -8]], [['brute', 0, -10], ['shade', -9, 6], ['monk', 9, 6]], [['brute', -9, -8], ['caster', 9, -8], ['shade', 0, 12], ['shade', 10, 6]]], tip: ['HUSH GRAVEYARD', 'The dead do not rest. Neither do the bells'] }
];
ENC.forEach(c => { c.on = false; c.wave = 0; c.list = []; c.spawned = false; c.delay = 0; });
const PATROLS = [
  { id: 'pt1', list: [['monk', -4, 0], ['monk', 4, -2]], x: 0, z: -4 },
  { id: 'pt2', list: [['brute', 0, 0], ['monk', 4, 3]], x: -30, z: 2 },
  { id: 'pt3', list: [['caster', 0, 0], ['monk', -4, 4], ['monk', 4, 3]], x: 34, z: -10 },
  { id: 'pt4', list: [['monk', 0, 0], ['monk', 3, 3]], x: -62, z: -22 },
  { id: 'pt5', list: [['shade', 0, 0], ['caster', 4, 3]], x: 28, z: 40 }
];
function spawnPatrol(p) { p.ens = p.list.map(l => new Enemy(l[0], p.x + l[1], p.z + l[2], { awake: false })); }
function spawnPatrols() { PATROLS.forEach(p => { if (!ST.cleared[p.id]) spawnPatrol(p); }); }
ST.cleared.plaza = ST.cleared.plaza || false;
function updateEnc(dt) {
  for (const c of ENC) {
    if (ST.cleared[c.id]) continue;
    const d = Math.hypot(P.x - c.x, P.z - c.z);
    if (!c.on) { if (d < c.r && !P.dead) { c.on = true; c.wave = 0; c.delay = 0.9; c.spawned = false; if (c.tip) toast(c.tip[0], c.tip[1], 3800); } continue; }
    if (!c.spawned) {
      c.delay -= dt;
      if (c.delay <= 0) {
        c.spawned = true; c.list = c.waves[c.wave].map(w => new Enemy(w[0], c.x + w[1], c.z + w[2], { rise: true, awake: true, enc: c }));
        const mini = c.list.find(e => e.d.isMini); if (mini) { G.barTarget = mini; toast(mini.name.toUpperCase(), 'Guardian of the shard', 2400); SFX.bell(0.8); }
      }
    } else if (c.list.every(e => e.dead)) {
      c.wave++;
      if (c.wave >= c.waves.length) {
        ST.cleared[c.id] = true; c.on = false; toast('AREA CLEARED', '', 1800);
        if (c.shard) { spawnShard(c.shard, c.x, c.z); toast('A BELL SHARD FALLS', 'Pick it up', 3000); }
        else saveGame();
      } else { c.spawned = false; c.delay = 2.0; toast('ANOTHER WAVE', '', 1400); }
    }
  }
  for (const p of PATROLS) if (!ST.cleared[p.id] && p.ens && p.ens.every(e => e.dead)) { ST.cleared[p.id] = true; }
}
function onEnemyDead(e) {
  if (!e.isBoss && !e.minion && Math.random() < 0.22) spawnHeal(e.x, e.z);
  if (G.barTarget === e) G.barTarget = null;
  if (G.lockTarget === e) G.lockTarget = null;
  if (e.isBoss) bossDefeated();
  const live = ENEMIES.filter(q => !q.dead && q.awake && Math.hypot(q.x - P.x, q.z - P.z) < 22).length;
  if (live === 0 && !e.isBoss) { G.hitstop = Math.max(G.hitstop, 0.14); if (G.timeScale > 0.5) { G.timeScale = 0.3; G.slowT = 0.5; } }
}

/* ---- boss ---- */
const BOSS = { state: 0, e: null };
function setFog(on) { const i = COL.b.indexOf(FOG_BOX); if (on && i < 0) COL.b.push(FOG_BOX); if (!on && i >= 0) COL.b.splice(i, 1); GATE2.visible = on; }
function updateBoss() {
  if (ST.bossDead || BOSS.state !== 0 || !ST.gateOpen || P.dead) return;
  if (P.z < -45 && Math.abs(P.x) < 12) {
    BOSS.state = 1; G.arena = { x: 0, z: -57, r: 17 }; setFog(true); SFX.bell(0.6); G.lockTarget = null;
    say([['Hollow Abbot', 'Ren. You came up the mountain after all.'], ['Ren', 'Master... your eyes.'], ['Hollow Abbot', 'I took the bell’s second voice into myself so it would not take the valley. It is stronger than I am. End it, while I still know you.']], () => {
      const e = new Enemy('abbot', 0, -66, { rise: true, awake: true }); e.name = 'Kaito, the Hollow Abbot'; BOSS.e = e; BOSS.state = 2; G.barTarget = e; $('bossnm').textContent = e.name.toUpperCase(); e.state = 'roar'; startCine(e);
    });
  }
}
function bossDefeated() {
  BOSS.state = 3; ST.bossDead = true; ST.step = 4; G.arena = null; setFog(false); G.barTarget = null;
  for (const q of ENEMIES) if (!q.dead && q.minion) { q.hp = 0; killEnemy(q, false); }
  saveGame();
  setTimeout(() => { if (!P.dead) say([['Kaito', 'There. Quiet at last. Thank you, Ren.'], ['Kaito', 'The bell needs one honest note to wake the valley. Ring it. Do not look away from the echo.']], () => toast('RING THE BELL', 'Approach the great bell and press E', 4000)); }, 2200);
}

/* ---- respawn / end ---- */
function showEnd(win) {
  G.state = 'end'; G.endWin = win; try { document.exitPointerLock(); } catch (e) {}
  $('hurt').style.opacity = 0; $('dlg').style.display = 'none';
  const t = $('endt'); t.textContent = win ? 'VICTORY' : 'FALLEN'; t.className = win ? 'v' : 'd';
  $('ends').textContent = win ? 'The valley wakes' : 'The echo fades';
  const secrets = Object.keys(ST.mem).length + (ST.chest ? 1 : 0);
  $('endp').textContent = win
    ? 'The bell sounds once, and sounds rightly. Across Vael the brothers blink and breathe. At the foot of the tower, your master’s sash catches the dawn. Secrets found: ' + secrets + ' of 4.'
    : 'Ren falls. The fire at the camp is still warm, and the brothers are still waiting. Rise again?';
  $('again').textContent = win ? 'PLAY AGAIN' : 'RISE AGAIN'; $('end').style.display = 'flex';
  if (win) { clearSave(); }
}
function respawn() {
  resetMoon();
  $('end').style.display = 'none'; clearCombatObjects();
  if (BOSS.state === 2 || BOSS.state === 1) { for (const e of ENEMIES.slice()) if (e.isBoss || e.minion) e.remove(); BOSS.state = 0; BOSS.e = null; G.arena = null; setFog(false); G.barTarget = null; }
  for (const c of ENC) if (!ST.cleared[c.id] && c.on) { c.list.forEach(e => e.remove()); c.list = []; c.on = false; c.spawned = false; if (c.shard && false) 0; }
  for (const e of ENEMIES.slice()) { if (e.dead) { e.remove(); continue; } e.cancelAtk(); e.state = 'move'; e.awake = false; e.hp = e.maxHp; e.poise = e.maxPoise; e.stunned = false; if (G.barTarget === e) G.barTarget = null; }
  Object.assign(P, { dead: false, hp: P.maxHp, ki: P.maxKi, fury: 0, x: 0, z: 66, vx: 0, vz: 0, kx: 0, kz: 0, state: 'free', t: 0, mv: null, mercy: 2, iT: 0, yaw: Math.PI, counterT: 0, hits: 0 });
  heroRig.tilt.rotation.x = 0; G.timeScale = 1; G.slowT = 0; G.hitstop = 0; G.lockTarget = null; camYaw = Math.PI; musicMode = 'calm'; G.state = 'play';
  toast('You rise at the camp fire', '', 2200); wantLock();
}
function pauseGame(on) {
  if (on) { if (G.state !== 'play') return; G.state = 'paused'; $('pause').style.display = 'flex'; try { document.exitPointerLock(); } catch (e) {} }
  else { if (G.state !== 'paused') return; $('pause').style.display = 'none'; G.state = 'play'; wantLock(); }
}

/* ---- world sync from save ---- */
(function syncWorld() {
  if (ST.gateOpen) { GATE.visible = false; const i = COL.b.indexOf(GATE_BOX); if (i >= 0) COL.b.splice(i, 1); }
  MEMORY.forEach(m => { if (ST.mem[m.id]) m.mesh.visible = false; });
  if (ST.chest && ST_chest) openReliquary(ST_chest,true);
  for (const c of ENC) if (ST.cleared[c.id] && c.shard && !ST.shardTaken[c.shard]) spawnShard(c.shard, c.x, c.z);
})();
/* ===== Post-processing: bloom, grade, radial blur, chroma kick, with safe fallback ===== */
const POST = { want: true, on: false, composer: null, bloom: null, fin: null, ca: 0, blur: 0, frames: 0, bad: 0, shaderErr: false, checked: false };
try { const g = localStorage.getItem('hb_gfx'); if (g === 'std') POST.want = false; } catch (e) {}
const _ce = console.error;
console.error = function () { try { const m = String(arguments[0] || ''); if (/shader|WebGLProgram|FRAMEBUFFER|GL_INVALID/i.test(m)) POST.shaderErr = true; } catch (e) {} return _ce.apply(console, arguments); };
const GRADE_SHADER = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uExp: { value: 1.08 }, uVig: { value: 0.19 }, uGrain: { value: 0.001 }, uCA: { value: 0 }, uBlur: { value: 0 }, uSat: { value: 1.08 }, uCont: { value: 1.06 }, uShadow: { value: new T.Vector3(0.0, 0.05, 0.1) }, uHigh: { value: new T.Vector3(0.1, 0.05, 0.0) }, uHurt: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime,uExp,uVig,uGrain,uCA,uBlur,uSat,uCont,uHurt; uniform vec3 uShadow,uHigh; varying vec2 vUv;
vec3 aces(vec3 x){ const float a=2.51,b=.03,c=2.43,d=.59,e=.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.,1.); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 d=vUv-.5; float r=length(d); float ca=uCA; vec3 col;
  if(uBlur>.002){
    vec3 acc=vec3(0.);
    for(int i=0;i<7;i++){ float s=1.-uBlur*float(i)/7.*.10; acc+=texture2D(tDiffuse,.5+d*s).rgb; }
    col=acc/7.;
  } else {
    col=vec3(texture2D(tDiffuse,.5+d*(1.+ca)).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,.5+d*(1.-ca)).b);
  }
  // Grade in linear light. Blend luminance and channel curves to retain hue.
  vec3 lum=vec3(.2126,.7152,.0722);
  col=max(col*uExp,vec3(0.));
  float y=dot(col,lum);
  vec3 mapped=mix(aces(col),col*aces(vec3(y))/max(.0001,y),.27);
  float l=dot(mapped,lum);
  col=mix(vec3(l),mapped,uSat*(1.-uHurt*.55));
  col*=mix(uShadow,uHigh,smoothstep(.015,.76,l));
  col=pow(max(col,vec3(0.)),vec3(uCont))+.003;
  col=mix(col,vec3(dot(lum,col)),.18*smoothstep(.78,1.4,max(col.r,max(col.g,col.b))));
  col.r+=uHurt*.07*(1.-l);
  col*=1.-uVig*smoothstep(.28,.92,r*1.35);
  col+=(hash(vUv*vec2(1920.,1080.)+fract(uTime)*91.7)-.5)*uGrain;
  col=max(col,vec3(0.));
  col=mix(col*12.92,1.055*pow(col,vec3(1./2.4))-.055,step(vec3(.0031308),col));
  gl_FragColor=vec4(col,1.);
}`
};
function postResize(w, h) {
  if (!POST.composer) return;
  const pr = renderer.getPixelRatio();
  POST.composer.setSize(Math.max(2, Math.floor(w * pr)), Math.max(2, Math.floor(h * pr)));
}
function enablePost() {
  try {
    if (!T.EffectComposer || !T.UnrealBloomPass || !T.ShaderPass || !T.RenderPass) throw new Error('post modules missing');
    const sz = renderer.getDrawingBufferSize(new T.Vector2());
    const gl2 = renderer.capabilities && renderer.capabilities.isWebGL2;
    const half = gl2 || (renderer.extensions && renderer.extensions.has && renderer.extensions.has('OES_texture_half_float'));
    const opts = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, type: half ? T.HalfFloatType : T.UnsignedByteType };
    const rt = gl2 && T.WebGLMultisampleRenderTarget ? new T.WebGLMultisampleRenderTarget(sz.x, sz.y, opts) : new T.WebGLRenderTarget(sz.x, sz.y, opts);
    if (gl2 && 'samples' in rt) rt.samples = 4;
    const comp = new T.EffectComposer(renderer, rt);
    comp.addPass(new T.RenderPass(scene, camera));
    const bloom = new T.UnrealBloomPass(new T.Vector2(sz.x, sz.y), 0.5, 0.6, 0.95);
    comp.addPass(bloom);
    const fin = new T.ShaderPass(GRADE_SHADER);
    comp.addPass(fin);
    POST.composer = comp; POST.bloom = bloom; POST.fin = fin;
    renderer.toneMapping = T.NoToneMapping; renderer.outputEncoding = T.LinearEncoding;
    POST.on = true; POST.frames = 0; POST.bad = 0; POST.checked = false;
  } catch (e) { console.warn('Post-processing unavailable, using standard rendering.', e && e.message); disablePost(); }
}
function disablePost() {
  POST.on = false; POST.composer = null; POST.bloom = null; POST.fin = null;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; renderer.outputEncoding = T.sRGBEncoding;
}
function setGfx(cinematic) {
  POST.want = cinematic; try { localStorage.setItem('hb_gfx', cinematic ? 'cin' : 'std'); } catch (e) {}
  if (cinematic) enablePost(); else disablePost();
  const t = cinematic ? 'GRAPHICS: CINEMATIC' : 'GRAPHICS: STANDARD';
  ['gfx', 'gfx2'].forEach(id => { const b = document.getElementById(id); if (b) b.textContent = t; });
}
function kickPost(ca, blur) { POST.ca = Math.max(POST.ca, ca || 0); POST.blur = Math.max(POST.blur, blur || 0); }
function sampleOk() {
  try {
    const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(4); let sum = 0, n = 0;
    for (const [fx, fy] of [[0.5, 0.5], [0.25, 0.6], [0.75, 0.6], [0.5, 0.8], [0.5, 0.3], [0.15, 0.75], [0.85, 0.75]]) {
      gl.readPixels(Math.floor(w * fx), Math.floor(h * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); sum += px[0] + px[1] + px[2]; n++;
    }
    return sum > 6;
  } catch (e) { return true; }
}
function renderFrame(dt) {
  grassActor.set(P.x,P.z);selectFoliage();
  for(const d of DECALS) if(d.used) projectWarning(d.m);
  for(const r of AOE) projectWarning(r.m);
  if (!POST.on || !POST.composer) { renderer.render(scene, camera); return; }
  const u = POST.fin.uniforms;
  POST.ca = damp(POST.ca, 0, 9, dt); POST.blur = damp(POST.blur, 0, 7, dt);
  const dodgeB = P.state === 'dodge' ? 0.21 : 0, ultB = P.state === 'ult' ? 0.14 : 0;
  u.uTime.value = G.time; u.uCA.value = POST.ca; u.uBlur.value = Math.max(POST.blur, dodgeB, ultB);
  const hpf = P.maxHp ? P.hp / P.maxHp : 1; u.uHurt.value = damp(u.uHurt.value, hpf < 0.3 && !P.dead ? (0.3 - hpf) / 0.3 : (P.dead ? 1 : 0), 5, dt);
  const cold=Math.max(cor,art.rainLevel*.72)*(1-dawn);
  const amber=sstep(38,56,P.z)*(1-sstep(7,18,Math.abs(P.x)))*(1-dawn);
  u.uExp.value=1.04+cold*.17-dawn*.08-.15*amber;
  u.uSat.value=.98-.06*cold-.094*amber;
  u.uCont.value=.975;
  u.uShadow.value.set(.88-.07*cold-.13*amber,.985+.06*cold+.055*amber,1.13+.07*cold+.135*amber);
  u.uHigh.value.set(1.055-.09*cold,1.0,.93+.12*cold);
  POST.bloom.strength=.24+(P.state==='ult'?.35:0)+G.flashT*.32+dawn*.13;
  try { POST.composer.render(dt); } catch (e) { console.warn('Post render failed, falling back.', e && e.message); disablePost(); renderer.render(scene, camera); return; }
  POST.frames++;
  if (POST.frames <= 4) { if (!sampleOk()) POST.bad++; if (POST.frames === 4 && POST.bad >= 3) { console.warn('Post output was black, falling back to standard rendering.'); setGfx(false); try { localStorage.setItem('hb_gfx', 'std'); } catch (e) {} } }
  if (POST.shaderErr) { POST.shaderErr = false; console.warn('Shader error detected, falling back to standard rendering.'); setGfx(false); }
}
/* ===== Camera, HUD, interaction, main loop ===== */
const camPos = new T.Vector3(0, 6, 80), camLook = new T.Vector3(0, 3, 60);
let cameraRange=.93, fovKick=0, aimHeight=0;
function updateCamera(dt) {
  if (specialShot(dt)) return;
  if (G.state === 'intro' || G.state === 'cine') return;
  if (G.state === 'play') {
    if (keys.ArrowLeft) camYaw += 2.2 * dt; if (keys.ArrowRight) camYaw -= 2.2 * dt;
    if (keys.ArrowUp) camPitch = clamp(camPitch - 1.4 * dt, -0.25, 1.15); if (keys.ArrowDown) camPitch = clamp(camPitch + 1.4 * dt, -0.25, 1.15);
  }
  if (G.state === 'play' && G.noLock && !G.locked && mouse.cx !== undefined) {
    const nx = (mouse.cx / window.innerWidth - 0.5) * 2, ny = (mouse.cy / window.innerHeight - 0.5) * 2;
    if (Math.abs(nx) > 0.3) camYaw -= Math.sign(nx) * (Math.abs(nx) - 0.3) / 0.7 * 2.0 * dt;
    if (Math.abs(ny) > 0.6) camPitch = clamp(camPitch + Math.sign(ny) * (Math.abs(ny) - 0.6) / 0.4 * 0.8 * dt, -0.25, 1.15);
  }
  const lt = G.lockTarget;
  if (lt && !lt.dead && G.state === 'play') {
    const want = Math.atan2(lt.x - P.x, lt.z - P.z); camYaw = dampAng(camYaw, want, 5, dt); camPitch = damp(camPitch, 0.3, 3, dt);
  }
  const tx = P.x, ty = P.y + 1.55, tz = P.z;
  const street=sstep(38,54,P.z)*(1-sstep(6,12,Math.abs(P.x)));
  const targetRange=P.state==='ult'?1.22:(P.combatT>0||lt?1.1:.93-street*.14);
  cameraRange=damp(cameraRange,targetRange,targetRange>cameraRange?8:3.8,dt);
  const cp=Math.cos(camPitch),dist=camDist*cameraRange;
  // Orbit off the attack line without changing movement or parry directions.
  const close=lt&&!lt.dead?(1-sstep(2,9,Math.hypot(lt.x-tx,lt.z-tz))):0;
  const viewYaw=camYaw-.76*close, horizontal=cp*dist;
  const ix=tx-Math.sin(viewYaw)*horizontal+Math.cos(viewYaw)*.7;
  const iz=tz-Math.cos(viewYaw)*horizontal-Math.sin(viewYaw)*.7;
  const iy=ty+Math.sin(camPitch)*dist+1.05*close;
  const gy = surface(ix, iz) + 0.8;
  camPos.x = damp(camPos.x, ix, 14, dt); camPos.y = damp(camPos.y, Math.max(iy, gy), 14, dt); camPos.z = damp(camPos.z, iz, 14, dt);
  if (camPos.y < gy) camPos.y = gy;
  G.shake *= Math.exp(-11 * dt);
  const safe=avoidWalls(tx,ty,tz,dt);
  camera.position.set(safe.x+rand(-1,1)*G.shake,safe.y+rand(-1,1)*G.shake,safe.z+rand(-1,1)*G.shake);
  const focus=lt&&!lt.dead?clamp((lt.y+lt.sc*1.4-ty)*.44,-.55,1):0;
  aimHeight=damp(aimHeight,focus,7,dt);
  const lead=(2-close-.65*street)*sstep(.09,.72,clearFraction);
  camLook.set(tx-Math.cos(camYaw)*.25*lead+Math.sin(camYaw)*lead,
    ty+.1+aimHeight-.63*(1-lead*.5),tz+Math.sin(camYaw)*.25*lead+Math.cos(camYaw)*lead);
  camera.lookAt(camLook);
  camera.updateMatrixWorld();
  fovKick = damp(fovKick, (P.state === 'dodge' ? 4 : 0) + (P.state === 'ult' ? 6 : 0) + (G.shake > 0.05 ? 2 : 0), 8, dt);
  const f = 58 + fovKick + 8*(1-clearFraction); if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); }
}
function toggleLock() {
  if (G.lockTarget) { G.lockTarget = null; SFX.ui(); return; }
  let best = null, bs = 1e9;
  for (const e of ENEMIES) {
    if (e.dead || !e.awake || e.spawnT > 0) continue;
    const d = Math.hypot(e.x - P.x, e.z - P.z); if (d > 22) continue;
    const a = Math.abs(angDiff(camYaw, Math.atan2(e.x - P.x, e.z - P.z))), s = d + a * 8; if (s < bs) { bs = s; best = e; }
  }
  G.lockTarget = best; if (best) SFX.ui();
}
const _lv = new T.Vector3();
function updateHud(dt) {
  const hp=clamp(P.hp/P.maxHp*100,0,100);
  const vital=Math.ceil(Math.max(0,P.hp))+' / '+P.maxHp;
  if(setHud('vital',vital))$('vital').textContent=vital;
  $('tl').classList.toggle('danger',hp<30&&!P.dead);
  $('hpbar').firstChild.nextSibling.style.width = hp + '%'; $('hpbar').firstChild.style.width = hp + '%';
  $('kibar').firstChild.style.width = (P.ki / P.maxKi * 100) + '%';
  const fb = $('furybar'); fb.firstChild.style.width = P.fury + '%'; fb.firstChild.style.filter = P.fury >= 100 ? 'brightness(1.6)' : '';
  const rank = 1 + ST.up.vit + ST.up.str + ST.up.foc + ST.up.fur; if (setHud('rank', rank)) $('lvl').textContent = 'Rank ' + rank;
  $('shn').textContent = ST.shards + ' / 2';
  let obj = '';
  if (ST.bossDead) obj = 'Ring the great bell'; else if (ST.gateOpen) obj = 'Climb to the sanctum and end the Hollow Abbot';
  else if (ST.shards >= 2) obj = 'Open the Bell Gate to the north'; else if (ST.step >= 1) obj = 'Recover the two bell shards. West: Courtyard. East: Graveyard';
  else obj = 'Speak with Elder Sumi at the camp fire';
  if (setHud('obj', obj)) $('obj').textContent = obj;
  const A = (id, cls, cd) => { const el = $(id); el.classList.toggle('lock', cls === 'lock'); el.classList.toggle('ready', cls === 'ready'); el.lastChild.style.height = (cd * 100) + '%'; };
  A('ab-dodge', P.dodgeCd <= 0 ? 'ready' : '', clamp(P.dodgeCd / 0.55, 0, 1));
  A('ab-block', P.state === 'block' ? 'ready' : '', 0);
  moonHud(A);
  A('ab-q', !ST.unlockQ ? 'lock' : P.ki >= 35 ? 'ready' : '', 0);
  A('ab-r', !ST.unlockR ? 'lock' : P.fury >= 100 ? 'ready' : '', 0);
  const cn = $('combo'); if (P.hits > 1) { cn.style.opacity = 1; if (setHud('cn', P.hits)) $('cn').textContent = P.hits; } else cn.style.opacity = 0;
  const bt = G.barTarget, bb = $('boss');
  if (bt && !bt.dead && bt.awake) { bb.style.display = 'block'; $('bossnm').textContent = bt.name.toUpperCase(); const w = Math.max(0, bt.hp / bt.maxHp * 100) + '%'; bb.querySelector('i').style.width = w; bb.querySelector('u').style.width = w; } else bb.style.display = 'none';
  drawMinimap(); updateWaypoint();
  const lk = $('lock'), lt = G.lockTarget;
  if (lt && !lt.dead) { _lv.set(lt.x, lt.y + 1.2 * lt.sc, lt.z).project(camera); if (_lv.z < 1) { lk.style.display = 'block'; lk.style.left = ((_lv.x * 0.5 + 0.5) * 100) + '%'; lk.style.top = ((-_lv.y * 0.5 + 0.5) * 100) + '%'; } else lk.style.display = 'none'; } else lk.style.display = 'none';
}
/* interaction prompt */
function interactTick() {
  let best = null, bd = 1e9;
  for (const it of INTER) { if (!it.can()) continue; const d = Math.hypot(P.x - it.x, P.z - it.z); if (d < it.r && d < bd) { best = it; bd = d; } }
  let ex = null, exd = 1e9;
  if (P.state === 'free' && !P.dead) for (const e of ENEMIES) if (!e.dead && e.stunned && e.state === 'stun') { const d = Math.hypot(e.x - P.x, e.z - P.z); if (d < 3.6 && d < exd) { ex = e; exd = d; } }
  const pr = $('prompt');
  if (ex) { pr.style.display = 'block'; $('ptxt').textContent = ex.isBoss ? 'Finishing blow' : 'Finish'; }
  else if (best) { pr.style.display = 'block'; $('ptxt').textContent = best.label(); }
  else pr.style.display = 'none';
  if (hit.KeyE && G.state === 'play') { if (ex) startExec(ex); else if (best) best.act(); }
}
/* ambience */
let cor = 0, dawn = 0;
const _fc = new T.Color(), DAWN_FOG = new T.Color(0xd9a98f);
function updateAmbience(dt) {
  const zn = zoneAt(P.x, P.z, 6); let tc = 0;
  if (zn) tc = zn.id === 'sanct' ? 0.6 : zn.id === 'grave' ? 0.35 : 0;
  if (BOSS.state === 2) tc = 0.85;
  cor = damp(cor, ST.bossDead ? 0 : tc, 1.5, dt);
  dawn = damp(dawn, G.dawn || 0, 0.6, dt);
  _fc.copy(FOG_DUSK).lerp(FOG_CORRUPT, cor).lerp(DAWN_FOG, dawn); scene.fog.color.copy(_fc);
  sky.material.uniforms.uCor.value = cor * (1 - dawn);
  hemi.intensity = 1.0 + dawn * 0.3 - cor * 0.25; sun.intensity = 1.7 + dawn * 0.5 - cor * 0.6;
  heroLight.position.set(P.x - Math.sin(camYaw) * 2.2 + Math.cos(camYaw) * 1.5, P.y + 3.2, P.z - Math.cos(camYaw) * 2.2 - Math.sin(camYaw) * 1.5); heroLight.color.setHex(cor > 0.3 ? 0x8fe8e0 : 0xffd2a8); sun.color.setHex(cor > 0.3 ? 0xa0c8d0 : 0xffb078);
  sun.position.set(P.x + SUN_DIR.x * 70, P.y + SUN_DIR.y * 70 + 10, P.z + SUN_DIR.z * 70); sun.target.position.set(P.x, P.y, P.z); sun.target.updateMatrixWorld();
  const zl = zn && zoneLightsPos[zn.id];
  const tgt = zl || [P.x, P.y + 4, P.z]; zoneLight.position.x = damp(zoneLight.position.x, tgt[0], 2, dt); zoneLight.position.y = damp(zoneLight.position.y, tgt[1], 2, dt); zoneLight.position.z = damp(zoneLight.position.z, tgt[2], 2, dt);
  zoneLight.color.setHex(cor > 0.3 ? 0x52d6c8 : 0xffa050); zoneLight.intensity = zl ? 1.4 : 0.5;
  hitLight.intensity = Math.max(0, hitLight.intensity - dt * 18);
  G.flashT = Math.max(0, G.flashT - dt * 2.2); $('flash').style.opacity = G.flashT;
}
function updateWorldFx(dt) {
  nearbyDetails();
  if(ST_chest?.userData.opened){
    const lid=ST_chest.userData.lid;
    lid.rotation.x=damp(lid.rotation.x,-1.96,8,dt);
  }
  const t = G.time;
  for (const sh of swayShaders) sh.uniforms.uTime.value = t;
  sky.material.uniforms.uTime.value = t; if (WATER_MAT) { WATER_MAT.uniforms.uTime.value = t; WATER_MAT.uniforms.uCor.value = cor; }
  for (const f of FLAMES) { const k = 1 + Math.sin(t * 13 + f.ph) * 0.14 + Math.sin(t * 7.3 + f.ph * 2) * 0.1; f.a.scale.set(k * 0.9, k * 1.1, k * 0.9); f.b.scale.set(k, 1.1 - (k - 1), k); f.g.rotation.y += dt * 2; }
  fireLight.intensity = 1.5 + Math.sin(t * 11) * 0.25 + Math.sin(t * 5.7) * 0.2; const fd = Math.hypot(P.x, P.z - 60); fireLight.visible = fd < 55;
  for (const m of MIST) m.position.x = m.userData.bx + Math.sin(t * 0.08 + m.userData.ph) * 3;
  if (GATE) { GATE.material.uniforms.shards.value.set(+!!ST.shardTaken.court,+!!ST.shardTaken.grave); GATE.userData.mat.uniforms.uTime.value = t; if (G.gateFade > 0) { G.gateFade = Math.max(0, G.gateFade - dt * 0.8); GATE.userData.mat.uniforms.uA.value = G.gateFade; if (G.gateFade <= 0) GATE.visible = false; } }
  if (GATE2 && GATE2.visible) GATE2.userData.mat.uniforms.uTime.value = t;
  if (BELL) { const pulse = ST.bossDead ? 0.3 : 0.55 + Math.sin(t * 2) * 0.25; BELL.glow.material.opacity = pulse; BELL.bellG.rotation.z = Math.sin(t * 0.9) * (ST.bossDead ? 0 : 0.03); }
  for (const m of memMeshes) m.position.y = m.userData.restY + Math.sin(t * 2 + m.position.x)*.094;
  updateAmbient(dt, P.x, P.y, P.z); updateParticles(dt); updateFxRings(dt);
  for (const d of DECALS) if (d.used && d.m.visible) d.m.rotation.y += 0;
}
function updateNpc(dt) {
  const dx = P.x - 4, dz = P.z - 57, d = Math.hypot(dx, dz);
  if (d < 12) sumi.root.rotation.y = dampAng(sumi.root.rotation.y, Math.atan2(dx, dz), 4, dt);
  if (sumi.isModel) { sumi.loco(0, 0); sumi.setFlashNow(dt); } else { locoPose(pTmp, 0, 0, 0, G.time); pTmp.eR = 0.5; pTmp.aR = 0.1; blendPose(sumi, pTmp, 10, dt); }
}
function updateMusic() {
  let m = 'calm';
  if (BOSS.state === 2) m = 'boss'; else for (const e of ENEMIES) if (!e.dead && e.awake && Math.hypot(e.x - P.x, e.z - P.z) < 28) { m = 'combat'; break; }
  musicMode = m;
}
/* ===== Intro ===== */
const INTRO = [
  { t: 0, p: [26, 34, -30], l: [0, 12, -72] }, { t: 4.5, p: [-14, 22, 4], l: [0, 6, -30] }, { t: 9, p: [0, 9, 80], l: [0, 3, 58] }
];
const INTRO_LINES = [[0.3, 'VAEL MONASTERY', 'Seven nights without the bell.'], [3.6, 'THE BROTHERS STILL WALK', 'They no longer sleep.'], [6.6, 'YOUR MASTER WENT TO THE SUMMIT', 'He has not come down.']];
function startIntro() {
  G.state = 'intro'; G.introT = 0; G.introLine = -1; $('title').style.display = 'none'; document.querySelector('.hud').style.opacity = 0; initAudio(); if (AC) SFX.bell(0.8);
}
function updateIntro(dt) {
  G.introT += dt; const t = G.introT;
  for (let i = INTRO_LINES.length - 1; i >= 0; i--) if (t >= INTRO_LINES[i][0] && G.introLine < i) { G.introLine = i; toast(INTRO_LINES[i][1], INTRO_LINES[i][2], 3000); }
  let a = INTRO[0], b = INTRO[1]; if (t >= INTRO[1].t) { a = INTRO[1]; b = INTRO[2]; }
  const u = sstep(0, 1, clamp((t - a.t) / (b.t - a.t), 0, 1));
  camera.position.set(lerp(a.p[0], b.p[0], u), lerp(a.p[1], b.p[1], u), lerp(a.p[2], b.p[2], u));
  camera.lookAt(lerp(a.l[0], b.l[0], u), lerp(a.l[1], b.l[1], u), lerp(a.l[2], b.l[2], u));
  camPos.copy(camera.position);
  if (t > 9.4 || (t > 1 && (hit.ML || hit.KeyE || hit.Space || hit.Enter))) finishIntro();
}
function finishIntro() {
  G.state = 'play'; document.querySelector('.hud').style.opacity = 1; camYaw = Math.PI; camPitch = 0.21; camPos.set(P.x, P.y + 4, P.z + 7);
  toast('SPEAK WITH ELDER SUMI', 'Walk to the elder by the fire and press E', 4200); wantLock();
}
/* ===== Main loop ===== */
let last = performance.now(), fpsAcc = 0, fpsN = 0;
function step(dt) {
  G.time += dt;
  // time scale recovery
  if (G.slowT > 0) { G.slowT -= dt; if (G.slowT <= 0) G.timeScale = 1; else if (G.slowT < 0.25) G.timeScale = lerp(G.timeScale, 1, 0.2); }
  let dtg = dt * G.timeScale; if (G.hitstop > 0) { G.hitstop -= dt; dtg *= 0.03; }
  const st = G.state;
  if (st === 'intro') updateIntro(dt);
  if (st === 'cine') { playerUpdate(dtg); for (const e of ENEMIES.slice()) e.update(dtg); updateProj(dtg); updateCine(dt); }
  if (st === 'dialog') { tickDialog(dt); if (hit.KeyE || hit.ML || hit.Enter || hit.Space) dlgAdvance(); }
  if (st === 'shrine') { if (hit.KeyE || hit.Escape) closeShrine(); for (let i = 0; i < 4; i++) if (hit['Digit' + (i + 1)]) buyUp(i); }
  if (st === 'play') {
    if (hit.Escape && !G.locked) pauseGame(true);
    if (hit.Tab) toggleLock();
    if (G.state === 'play') {
      interactTick();
      playerUpdate(dtg);
      if (G.arena) { const ax = P.x - G.arena.x, az = P.z - G.arena.z, ad = Math.hypot(ax, az); if (ad > G.arena.r) { P.x = G.arena.x + ax / ad * G.arena.r; P.z = G.arena.z + az / ad * G.arena.r; } }
      for (const e of ENEMIES.slice()) {
        const dd = Math.hypot(e.x - P.x, e.z - P.z);
        if (!e.awake && !e.dead && dd > 48) { e.rig.root.visible = false; continue; } e.rig.root.visible = true;
        e.update(dtg);
      }
      updateProj(dtg); updateAoe(dtg); updateEnc(dtg); updateBoss(); updatePickups(dtg); updateMusic();
      if (G.lockTarget && (G.lockTarget.dead || Math.hypot(G.lockTarget.x - P.x, G.lockTarget.z - P.z) > 28)) G.lockTarget = null;
      hit.__done = 1;
    }
  } else if (st === 'dialog' || st === 'shrine') { updatePickups(0); }
  if (st === 'end' && G.endWin === false) { playerUpdate(dt * 0.3); }
  updateNpc(dt); updateWorldFx(dt); directScene(dt); updateAmbience(dt); renderAtmosphere(dt); combatReadout(); updateCamera(dt); updateSignVisibility(); updateBars(); if (st !== 'title') updateHud(dt);
  if (P.dead && st === 'play') G.shake = Math.max(G.shake, 0);
  hit.ML = hit.MR = false; for (const k in hit) delete hit[k];
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (document.hidden) return;
  adaptScale(now, dt);
  try { step(dt); } catch (e) { if (!frame.err) { frame.err = 1; console.error(e); } }
  renderFrame(dt);
}
/* ===== Boot & buttons ===== */
function boot() {
  finishGlass();art.groundAO=groundShade();bakeStonework();prepareArt();campLights();
  const hudEl = document.querySelector('.hud');
  camera.position.set(0, 14, 96); camera.lookAt(0, 8, 40);
  P.x = 0; P.z = 66; P.y = surface(0, 66); P.yaw = Math.PI;
  const cont = $('cont');
  if (SAVED && SAVED.ST && SAVED.ST.step >= 1) cont.style.display = 'inline-block';
  hudEl.style.opacity = 0; $('title').style.display = 'flex';
  $('diff').onclick = cycleDiff; $('diff').textContent = 'DIFFICULTY: ' + DIFF.name;
  setGfx(POST.want); const gb = () => setGfx(!POST.on); $('gfx').onclick = gb; $('gfx2').onclick = gb;
  $('start').onclick = () => {
    initAudio(); SFX.ui();
    if (SAVED) { clearSave(); try { sessionStorage.setItem('hb_auto', '1'); } catch (e) {} location.reload(); return; }
    startIntro();
  };
  cont.onclick = () => { initAudio(); SFX.ui(); $('title').style.display = 'none'; hudEl.style.opacity = 1; G.state = 'play'; camYaw = Math.PI; camPitch = 0.21; camPos.set(P.x, P.y + 4, P.z + 7); wantLock(); toast('WELCOME BACK', 'Your progress was restored at the camp fire', 2800); };
  $('resume').onclick = () => pauseGame(false);
  $('reset').onclick = () => { clearSave(); try { sessionStorage.setItem('hb_auto', '1'); } catch (e) {} location.reload(); };
  $('closeshrine').onclick = () => { closeShrine(); wantLock(); };
  $('again').onclick = () => { if (G.endWin) { clearSave(); location.reload(); } else respawn(); };
  let auto = false; try { auto = sessionStorage.getItem('hb_auto') === '1'; sessionStorage.removeItem('hb_auto'); } catch (e) {}
  if (auto) { startIntro(); }
  window.__hb = { G, P, ST, ENEMIES, step, ENC, MODELS, get heroRig() { return heroRig; } };
  requestAnimationFrame(frame);
}
function initActors() { buildValley(); buildCraft(); buildLandmarks(); heroRig = makeHero(); makeSumi(); spawnPatrols(); }
(function start() {
  const ld = document.createElement('div'); ld.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#0c0912;color:#d8cfc0;font:600 18px Barlow Condensed,sans-serif;letter-spacing:.3em;z-index:99'; ld.textContent = 'LOADING CHARACTERS…'; if (document.body) document.body.appendChild(ld);
  const go = () => {
    try { initActors(); } catch (e) { console.error('actors failed, procedural fallback', e); MODELS.ok = false; MODELS.err = String(e); ENEMIES.length = 0; initActors(); }
    if (ld.parentNode) ld.parentNode.removeChild(ld); boot();
  };
  if (!window.HB_GLB) go(); else loadModels().then(go, go);
})();
