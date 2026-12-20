'use strict';
// Procedural surfaces are generated once, independently of encounter randomness.
const art = {wet:{value:0},materials:{}, patches:[], shadows:[], rain:null, quality:2, rainLevel:0, lastCell:''};
const detailLevels=[['Low',20,512],['Medium',30,1024],['High',42,2048],['Ultra',60,2048]];
function painted(type){
  if(art.materials[type])return art.materials[type];
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d');
  let seed=717;
  const next=()=>((seed=seed*16807%2147483647)/2147483647);
  const stroke=(color,width,points)=>{
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.stroke();
  };
  ctx.fillStyle='#ece8e0';ctx.fillRect(0,0,256,256);
  if(type==='wood'){
    for(let i=0;i<140;i++){
      const y=next()*256,a=next()*6;
      stroke(i%4?'#3a180f21':'#ffffff82',.6+next()*2,
        Array.from({length:32},(_,k)=>[k*9,y+Math.sin(k*.26+a)*3+Math.sin(k*.52)*2]));
    }
    for(const [x,y] of [[40,72],[189,175]])for(let j=1;j<=4;j++){
      ctx.beginPath();ctx.ellipse(x,y,j*6,j*1.8,.02,0,6.283);ctx.strokeStyle='#452e263b';ctx.stroke();
    }
  }else if(type==='tile'){
    for(let i=0;i<256;i+=16){
      const grad=ctx.createLinearGradient(i,0,i+16,0);
      grad.addColorStop(0,'#756b72');grad.addColorStop(.34,'#ffffff');grad.addColorStop(1,'#b1b6bb');
      ctx.fillStyle=grad;ctx.fillRect(i,0,16,256);
    }
  }else if(type==='cloth'){
    for(let i=0;i<256;i+=5){
      stroke('#5d45422c',1,[[0,i],[256,i]]);
      stroke('#fff7dc60',1,[[i,0],[i,256]]);
    }
    for(let i=0;i<256;i+=64)for(let j=0;j<256;j+=64)
      stroke('#a0715744',2,[[i,j+32],[i+32,j],[i+64,j+32],[i+32,j+64],[i,j+32]]);
  }else{
    for(let i=0;i<330;i++){
      ctx.fillStyle=i%3?'#56392710':'#ffffff53';
      ctx.beginPath();ctx.ellipse(next()*256,next()*256,2+next()*26,1+next()*9,next(),0,6.283);ctx.fill();
    }
    for(let j=0;j<3;j++){
      let x=next()*240;const line=[];
      for(let i=0;i<9;i++)line.push([x+=next()*24-12,i*9]);
      stroke('#56494580',1.9,line);
    }
    ctx.strokeStyle='#756b6355';ctx.lineWidth=6;ctx.strokeRect(0,0,256,256);
    for(let i=0;i<140;i++){
      ctx.fillStyle='#71824442';ctx.fillRect(next()*256,next()**3*34,next()*8,next()*6);
    }
  }
  for(let i=0;i<4900;i++){
    ctx.fillStyle=i%2?'#33252120':'#ffffff45';ctx.fillRect(next()*256,next()*256,1.6,1);
  }
  const map=new T.CanvasTexture(c);map.anisotropy=4;
  return art.materials[type]=new T.MeshLambertMaterial({map});
}
// Compact nearby instance cells into the existing GPU buffers when crossing a cell.
// Terrain, trees, collision and all mission objects stay independent of this layer.
function plotFoliage(m){
  const cells=new Map();
  for(let i=0;i<m.count;i++){
    const a=m.instanceMatrix.array,ix=Math.floor(a[16*i+12]/8),iz=Math.floor(a[16*i+14]/8),key=ix+':'+iz;
    if(!cells.has(key))cells.set(key,{x:ix*8+4,z:iz*8+4,ids:[]});
    cells.get(key).ids.push(i);
  }
  art.patches.push({m,cells:[...cells.values()],matrix:m.instanceMatrix.array.slice(),colors:m.instanceColor.array.slice()});
  return m;
}
function selectFoliage(){
  const x=Math.round(camera.position.x/3)*3,z=Math.round(camera.position.z/3)*3;
  const key=[x,z,art.quality,G.state==='intro'].join('/');
  if(key===art.lastCell)return;
  art.lastCell=key;
  const reach=G.state==='intro'?75:detailLevels[art.quality][1];
  for(const {m,cells,matrix,colors} of art.patches){
    let count=0;
    for(const cell of cells){
      const r=Math.hypot(cell.x-x,cell.z-z);
      if(r>reach+6)continue;
      const stride=r<reach*.55?1:r<reach*.85?2:4;
      for(let j=0;j<cell.ids.length;j+=stride){
        const i=cell.ids[j];
        m.instanceMatrix.array.set(matrix.subarray(i*16,i*16+16),count*16);
        m.instanceColor.array.set(colors.subarray(i*3,i*3+3),count*3);count++;
      }
    }
    m.count=count;
    for(const attr of [m.instanceMatrix,m.instanceColor]){
      attr.updateRange.count=count*attr.itemSize;attr.needsUpdate=count>0;
    }
  }
}
function setDetail(q){
  art.quality=q;
  const [label,,size]=detailLevels[q];
  if(sun.shadow.mapSize.x!==size){
    sun.shadow.mapSize.set(size,size);
    if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
  }
  for(const b of document.querySelectorAll('.quality')){
    b.textContent='DETAIL · '+label.toUpperCase();
    b.onclick=()=>setDetail((art.quality+1)%detailLevels.length);
  }
  try{localStorage.setItem('hb_detail',String(q))}catch{}
}
function prepareArt(){
  let q=2;
  try{const s=localStorage.getItem('hb_detail');if(s!==null&&/^[0-3]$/.test(s))q=Number(s)}catch{}
  setDetail(q);
  const geo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const mat=new T.MeshBasicMaterial({map:SOFT,color:0x130e21,transparent:true,opacity:.66,depthWrite:false});
  for(let i=0;i<18;i++)art.shadows.push(mesh(geo,mat,0,0,0,null,false));
  const rainGeo=new T.BufferGeometry();
  rainGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(420*6),3));
  art.rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xc9e6ff,transparent:true,depthWrite:false}));
  art.rain.frustumCulled=false;scene.add(art.rain);
  art.rings=new T.InstancedMesh(new T.RingGeometry(.89,1,14).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xbaeaff,transparent:true,depthWrite:false,side:T.DoubleSide}),64);
  art.drop=new T.Object3D();
  art.rings.frustumCulled=false;scene.add(art.rings);
  art.sunTint=new T.Color(0xa0c8d0);art.warm=new T.Color(0xffb078);
  art.ice=new T.Color(0x8fe8e0);art.skin=new T.Color(0xffd2a8);
}
function renderAtmosphere(dt){
  const t=G.time,wet=sstep(36,17,Math.hypot(P.x-52,P.z-6))*(ST.shardTaken.grave ? .16 : 1);
  art.rainLevel=damp(art.rainLevel,wet,1.2,dt);
  const storm=art.rainLevel;art.wet.value=storm;
  const balance=Math.max(sstep(.12,.58,cor),storm*.84);
  sun.color.copy(art.warm).lerp(art.sunTint,balance);
  heroLight.color.copy(art.skin).lerp(art.ice,balance);
  scene.fog.density=.0078+.009*storm+.003*cor;
  art.rain.visible=storm>.018&&art.quality>0;
  art.rings.visible=art.rain.visible&&art.quality>=2;
  if(art.rings.visible){
    const d=art.drop;
    art.rings.material.opacity=.28*storm;
    for(let i=0;i<64;i++){
      // Hash world cells so existing ripples stay put as the camera moves.
      const u=Math.floor(P.x/2)+i%8-4,v=Math.floor(P.z/2)+Math.floor(i/8)-4;
      const seed=u*13.319+v*7.713,tick=t*1.75+seed,cycle=Math.floor(tick),phase=tick-cycle;
      const a=cycle*.731+seed*.314,b=cycle*.393+seed*.797;
      const x=2*(u+a-Math.floor(a)),z=2*(v+b-Math.floor(b));
      const r=.16*phase;
      d.scale.set(r,1,r);
      d.position.set(x,surface(x,z)+.025,z);
      d.updateMatrix();art.rings.setMatrixAt(i,d.matrix);
    }
    art.rings.instanceMatrix.needsUpdate=true;
  }
  if(art.rain.visible){
    const p=art.rain.geometry.attributes.position;
    art.rain.material.opacity=.32*storm;
    for(let i=0;i<420;i++){
      const y=(i*13.719-t*12)%16;
      const h=(y+16)%16-2;
      const x=(i*7.317)%28-14+h*.17,z=(i*19.293)%30-15;
      p.setXYZ(i*2,x,h,z);p.setXYZ(i*2+1,x+.064,h+.38,z);
    }
    p.needsUpdate=true;art.rain.position.copy(heroRig.root.position);
  }
  let n=0;
  function contact(x,z,s){
    const m=art.shadows[n++];m.visible=true;
    const dx=surface(x+.28,z)-surface(x-.28,z),dz=surface(x,z+.28)-surface(x,z-.28);
    m.rotation.set(-Math.atan2(dz,.56),0,Math.atan2(dx,.56));
    const slab=z>39&&z<72&&Math.abs(x)<2;
    m.position.set(x,surface(x,z)+(slab?.068:.048),z);m.scale.set(s*1.83,1,s*1.42);
  }
  if(G.state!=='title')contact(P.x,P.z,1);
  contact(4,57,.96);
  for(const e of ENEMIES)if(n<18&&!e.dead&&e.spawnT<=0&&Math.hypot(e.x-P.x,e.z-P.z)<27)contact(e.x,e.z,e.sc);
  for(;n<18;n++)art.shadows[n].visible=false;
  for(const p of art.lights||[])p.intensity=p.base*(.94+.06*Math.sin(t*4+p.position.x));
}
function campLights(){
  art.lights=[];
  for(const [x,z] of [[-4.8,62],[4.8,62]]){
    const light=new T.PointLight(0xff9c42,1,6,1.6);light.position.set(x,3.5,z);light.base=1.5;scene.add(light);art.lights.push(light);
  }
}
function combatReadout(){
  const enemy=G.barTarget||G.lockTarget;
  const meter=$('balance');
  meter.hidden=!enemy||enemy.dead||G.state!=='play';
  if(!meter.hidden){
    meter.classList.toggle('solo',!G.barTarget);
    meter.firstElementChild.textContent=enemy.stunned?'STAGGERED':'STANCE';
    meter.lastElementChild.style.width=(enemy.stunned?0:100*enemy.poise/enemy.maxPoise)+'%';
  }
  const cue=$('warning');
  let threat=null,soon=Infinity;
  for(const e of ENEMIES){
    if(e.dead||e.state!=='tele'||!e.atk||Math.hypot(e.x-P.x,e.z-P.z)>9)continue;
    if(!['dash','aoe','leap','ring','melee'].includes(e.atk.kind))continue;
    const remaining=e.teleT-e.t;
    if(remaining<soon){threat=e;soon=remaining}
  }
  cue.hidden=!threat||G.state!=='play'||P.dead||P.state==='ult'||P.state==='exec';
  if(!cue.hidden){
    const gold=!!threat.atk.unblock||['ring','aoe','leap'].includes(threat.atk.kind);
    cue.classList.toggle('gold',gold);
    cue.firstElementChild.textContent=gold?'DODGE  ·  SHIFT':'GUARD  ·  SPACE';
    cue.lastElementChild.style.width=clamp(100*soon/threat.teleT,0,100)+'%';
  }
}

// Combine fixed masonry into local meshes. Keep animated objects and hitboxes separate.
function bakeStonework(){
  const bins=new Map();
  scene.updateMatrixWorld(true);
  const parts=[];
  scene.traverse(o=>{
    if(!o.userData.masonry)return;
    o.traverse(m=>{if(m.isMesh&&m.material.isMeshLambertMaterial)parts.push(m)});
  });
  for(const m of parts){
    const v=m.getWorldPosition(new T.Vector3());
    const key=Math.floor(v.x/32)+'/'+Math.floor(v.z/32);
    if(!bins.has(key))bins.set(key,{pos:[],norm:[],uv:[],col:[]});
    const b=bins.get(key),g=m.geometry.clone().applyMatrix4(m.matrixWorld),a=g.attributes;
    for(let i=0;i<(g.index?g.index.count:a.position.count);i++){
      const j=g.index?g.index.getX(i):i;
      b.pos.push(a.position.getX(j),a.position.getY(j),a.position.getZ(j));
      b.norm.push(a.normal.getX(j),a.normal.getY(j),a.normal.getZ(j));
      b.uv.push(a.uv.getX(j),a.uv.getY(j));
      m.material.color.toArray(b.col,b.col.length);
    }
    g.dispose();m.parent.remove(m);
  }
  const mat=painted('stone').clone();mat.vertexColors=true;
  for(const b of bins.values()){
    const g=new T.BufferGeometry();
    for(const [key,data] of [['position',b.pos],['normal',b.norm],['uv',b.uv],['color',b.col]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3));
    mesh(g,mat,0,0,0);
  }
}
