'use strict';
const valley={birds:[],lights:[],cracks:[],clouds:[]};
function pineCrown(){
  const g=new T.ConeGeometry(2.36,3.5,17,3),a=g.attributes.position;
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),z=a.getZ(i),k=Math.sin(31*x+z*11),s=1+.21*k;
    a.setXYZ(i,x*s,a.getY(i)+.38*k,z*s);
  }
  g.computeVertexNormals();return g;
}
function orchard(trunks,colors){
  const branches=[],foliage=[],tints=[],v=new T.Vector3(),up=new T.Vector3(0,1,0);
  trunks.forEach((tr,i)=>{
    const p=new T.Vector3().setFromMatrixPosition(tr),s=new T.Vector3().setFromMatrixScale(tr).x;
    for(let j=0;j<7;j++){
      const a=j*2.4+i,d=j===6?.38:1.6+.56*Math.cos(j*21+i);
      const end=new T.Vector3(d*Math.cos(a),j===6?3:1.92+.52*Math.sin(i+j*6.9),d*Math.sin(a)).multiplyScalar(s).add(p);
      v.subVectors(end,p);
      branches.push(new T.Matrix4().compose(p.clone().lerp(end,.5),new T.Quaternion().setFromUnitVectors(up,v.clone().normalize()),new T.Vector3(.16*s,v.length(),.16*s)));
      for(let k=0;k<3;k++){
        const r=s*(k===0?1.56:.94);
        foliage.push(mtx(end.x+k*.57*s*Math.sin(a+k),end.y-.28*k*s,end.z+k*.55*s*Math.cos(a+k),r,r*.49,r*.91,a,.13*Math.cos(i+j)));
        tints.push(colors[i].clone().multiplyScalar([1,.74,.54][k]));
      }
    }
  });
  makeInst(new T.CylinderGeometry(.32,1,1,6),M(0x462832),branches,true);
  floweringEdges(foliage,tints);
  makeInst(new T.DodecahedronGeometry(.88,0),M(0xffffff,{flatShading:true}),foliage,true,tints).receiveShadow=true;
}
function buildValley(){
  if(valley.ready)return;valley.ready=true;
  const saved=_seed;_seed=517;
  const batches={};
  function push(type,c,...args){
    const b=batches[type]||(batches[type]={m:[],c:[]});
    b.m.push(mtx(...args)); b.c.push(new T.Color(c));
  }
  const block=(...a)=>push('beam',...a),wood=0x47212a,roof=0x243246,trim=0xac603b;
  function hall(x,z,ang,s,ruin=false){
    const h=heightAt(x,z);
    function local(c,u,y,v,w,l,d,r=0,kind='beam'){
      push(kind,c,x+s*(Math.cos(ang)*u+Math.sin(ang)*v),h+y*s,z+s*(Math.cos(ang)*v-Math.sin(ang)*u),w*s,l*s,d*s,ang,r);
    }
    local(0x54434b,0,.12,0,7,1,4.6);
    local(wood,0,.58,0,7.6,.25,5);
    for(let i=-3;i<=3;i++){
      if(ruin&&i>1)continue;
      local(wood,i,2,1.84,.14,3.3,.18);
      local(wood,i,2,-1.84,.16,3.3,.16);
      if(i<3){
        local(ruin?0x64505a:(x<0?0xe09a54:0xffca82),i+.5,2,1.76,.9,2.45,.09,0,ruin?'beam':'lamp');
        for(let j=1;j<4;j++)local(wood,i+j*.25,2,1.83,.035,2.5,.045);
      }
    }
    for(let j=0;j<5;j++)local(wood,0,.8+j*.59,1.86,6.16,.069,.1);
    local(wood,0,2,-1.77,6,2.8,.16);
    for(const side of [-1,1]){
      local(wood,side*3,2,0,.12,2.9,3.68);
      local(trim,0,3.42,side*2,7.7,.24,.3);
      for(let j=0;j<11;j++){
        if(ruin&&side===1&&j>5)continue;
        const u=(j+.5)*.407,y=5.32-2.04*(1-(1-u/4.5)**2);
        local(j%2?roof:0x35445a,side*u,y,0,.52,.19,5.77,-side*.85*(1-u/4.6),'tile');
        local(wood,side*u,y-.14,2.9,.52,.18,.14,-side*.85*(1-u/4.6));
      }
      local(trim,side*3.18,3.06,2.58,.035,.9,.035);
      local(0xff692e,side*3.18,2.48,2.58,.32,.5,.32,0,'lamp');
      local(wood,side*3.18,2.19,2.58,.27,.1,.27);
    }
    // Split curtains, brass crests and storm shutters on occupied houses.
    if(!ruin){
      for(const side of [-1,1]){
        local(x<0?0x2e4557:0x912f25,side*.48,2.68,1.98,.89,1.36,.065);
        local(0xefbc73,side*.48,2.57,2.03,.27,.27,.04,.785);
        local(wood,side*.48,2.57,2.07,.13,.13,.04,.785);
        for(let i=0;i<(x<0?8:4);i++)
          local(i%2?0x593833:wood,side*(2.9-i*.121),1.91,1.94,.115,2.4,.095);
        for(let j=0;j<9;j++)
          local(trim,side*(.21+j*.4),3.36,2.47,.095,.18,.95);
      }
    }
    local(wood,0,5.36,0,.29,.28,6.4);
    for(let j=0;j<3;j++)local(0x685352,0,.144+j*.16,3.4-j*.34,2.62,.23,.44);
    const dx=(Math.abs(Math.cos(ang))*3+Math.abs(Math.sin(ang))*1.9)*s,dz=(Math.abs(Math.sin(ang))*3+Math.abs(Math.cos(ang))*1.9)*s;
    addBox(x-dx,x+dx,z-dz,z+dz);
  }
  hall(-10,62,1.57,1);hall(10.8,63,-1.57,1.09);
  hall(-10.3,51,.7,.91);hall(11.3,50,-.72,.89);
  hall(-52,-7,0,1.85,true);hall(-62,31,Math.PI,1.22,true);
  hall(70,8,-1.57,1.23,true);hall(46,-14,0,1.05,true);
  hall(-79,-35,1.57,.72,true);
  for(const side of [-1,1]){
    hall(side*19,-70,-side*.54,1.75);
    for(let i=0;i<7;i++){
      const z=54+i*1.27,x=side*6.6,h=heightAt(x,z);
      block(wood,x,h+.5,z,.15,1.24,.15);
      if(i<6)for(const dy of [.4,.87])block(trim,x,h+dy,z+.635,.11,.12,1.29);
    }
    for(let i=0;i<8;i++){
      const x=side*(5+i*1.5),z=-70,h=7;
      block(0x891e28,x,h+3,z,.38,6,.4);
      block(roof,x,h+6,z,1.55,.48,2.4);
      block(0xff9638,x,h+5,z+.4,.22,.54,.22,0,0);
    }
  }
  const flowering=[];
  for(const [x,z,s] of [[-5.8,56,1.18],[6.8,58,1.06],[-5,45,.96],[-63,1,1.35],[-45,-1,1.21],[-67,24,1.54],[-38,26,1.29]]){
    const y=heightAt(x,z);
    flowering.push(mtx(x,y+2.2*s,z,s,s,s));
    push('trunk',0x462832,x,y+1.65*s,z,.33*s,3.4*s,.33*s);
    addCircle(x,z,.36*s);
  }
  orchard(flowering,flowering.map((_,i)=>new T.Color(i%2?0xde7492:0xffb2bc)));
  // A handcart abandoned beside the hearth.
  for(let j=0;j<6;j++)block(trim,-5+j*.2,1.17,59,.19,.12,2.32);
  for(const x of [-5.1,-3.9]){
    block(wood,x,1.2,60,.1,.14,4);
    const wheel=mesh(new T.TorusGeometry(.54,.076,6,16),M(wood),x,1.04,59);
    wheel.rotation.y=Math.PI/2;
    for(let i=0;i<4;i++)block(wood,x,1.04,59,1.03,.047,.05,Math.PI/2,i*.785);
  }
  for(let i=0;i<5;i++)block(0xb77742,-4.5,1.32+i*.19,58.7,.96,.17,.21,.12*i);
  addCircle(-4.5,59,.87);
  // Broken flagstones, moss, wildflowers and loose petals.
  for(let i=0;i<4800;i++){
    const x=rr(-75,75),z=rr(-40,70),t=terrainAt(x,z);
    if(t.wp>.44||t.h>9||t.h<-.4||t.wz>.8&&rnd()<.8||Math.hypot(x,z+56)<19||
       Math.hypot(x,z-22)<7.9||Math.hypot(x+52,z-12)<8.4||Math.hypot(x-52,z-6)<7.9)continue;
    const h=t.h,s=rr(.15,.66);
    push('leaf',i%2?0x537042:0x306049,x,h,z,s*1.65,s*.54,s,rr(0,6));
    for(let j=0;j<2;j++){
      const xx=x+rr(-.42,.42),zz=z+rr(-.42,.42);
      const base=heightAt(xx,zz);
      if(Math.abs(base-h)>.21)continue;
      push('leaf',0x45703e,xx,base+s*.22,zz,.036,s*.32,.035);
      push('leaf',i%4?0xffb9aa:0xffd363,xx,base+s*.49,zz,.077,.079,.074);
    }
  }
  for(let i=0;i<520;i++){
    const x=rr(-6.4,6.4),z=rr(38,68),h=heightAt(x,z);
    if(Math.abs(x)<2&&rnd()<.89)continue;
    push('leaf',i%2?0xffad93:0xffced4,x,h+.023,z,.11,.02,.043,rr(0,6));
    if(Math.abs(x)>4.75)push('leaf',i%2?0x5b743f:0x849249,x,h,z,.47,rr(.13,.48),.4);
  }
  for(let i=-4;i<24;i++)for(let j=-1;j<=1;j++){
    const x=j*1.23+rr(-.09,.09),z=66-i*1.15;
    if((i===4||i===5||i===6)&&j===0)continue;
    for(let n=0;n<2;n++){
      const u=x+rr(-.48,.48),v=z+rr(-.47,.47);
      push('leaf',0x654d4c,u,heightAt(u,v)+.041,v,.17,.005,.014,rr(0,3));
    }
    push('stone',[0x93746b,0x96796e,0xa38879,0xa28472][(i+4)%4],x,heightAt(x,z)+.004,z,rr(1.11,1.24),.07,rr(.99,1.14),rr(-.04,.04));
  }
  for(const [x,z,r] of [[0,22,7],[-52,12,7.5],[52,6,7],[0,-56,9]]){
    const h=surface(x,z);
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16;
      block(i%4?0x554854:0xbe945a,x+Math.sin(a)*(r-.41),h+.018,z+Math.cos(a)*(r-.41),(r-.45)*.187,.038,.54,a);
      if(i%4===0)block(0x635761,x+Math.sin(a)*r*.52,h+.006,z+Math.cos(a)*r*.52,.026,.014,r*.77,a);
    }
  }
  for(let i=0;i<18;i++){
    const x=rr(36,67),z=rr(-9,22);
    const m=new T.Sprite(new T.SpriteMaterial({map:SOFT,color:0x56ffec,transparent:true,opacity:.72,depthWrite:false,blending:T.AdditiveBlending}));
    m.scale.set(.29,.48,1);scene.add(m);valley.lights.push({m,x,z,h:surface(x,z)});
  }
  for(let i=0;i<11;i++){
    const x=-75+i*.56;
    push('rock',0x425060,x,5,-47.87,2,rr(5,7),2);
  }
  mist(-72,-43,3,6,.16);
  for(let i=0;i<9;i++){
    const bird=new T.Group();scene.add(bird);
    for(const s of [-1,1]){
      const wing=mesh(new T.ConeGeometry(.09,.55,3).translate(0,.275,0),M(0x171421),0,0,0,bird,false);
      wing.userData.side=s;
    }
    valley.birds.push(bird);
  }
  for(let i=0;i<27;i++){
    const m=new T.Sprite(new T.SpriteMaterial({map:SOFT,color:0xffc1a6,depthWrite:false,transparent:true,opacity:.35}));
    m.position.set(rr(-44,44),rr(3,7),rr(-87,-74));m.scale.set(29,7,1);scene.add(m);valley.clouds.push(m);
  }
  for(let i=0;i<14;i++){
    const a=i*2.4,pts=[];
    for(let j=0;j<10;j++){
      const d=1+j*1.54,b=a+rr(-.059,.059),x=Math.sin(b)*d,z=-56+Math.cos(b)*d;
      pts.push(new T.Vector3(x,surface(x,z)+.08,z));
    }
    const m=mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.026,4,false),new T.MeshBasicMaterial({color:0x399f9c}),0,0,0,null,false);
    m.visible=false;valley.cracks.push(m);
  }
  const geos={tile:new T.BoxGeometry(),stone:new T.BoxGeometry(),trunk:new T.CylinderGeometry(.55,1,1,7),beam:new T.BoxGeometry(),leaf:new T.IcosahedronGeometry(1,0),rock:new T.DodecahedronGeometry(1,0),lamp:new T.BoxGeometry()};
  for(const [k,b] of Object.entries(batches)){
    const m=makeInst(geos[k],k==='lamp'?new T.MeshBasicMaterial():k==='beam'?painted('wood'):['tile','stone'].includes(k)?painted(k):M(0xffffff),b.m,k==='beam'||k==='tile',b.c);
    m.receiveShadow=k!=='lamp';if(k==='leaf')plotFoliage(m);
  }
  _seed=saved;
}
function valleyTick(dt){
  const t=G.time;
  valley.lights.forEach(({m,x,z,h},i)=>m.position.set(x+Math.sin(t+i),h+1.5+.47*Math.cos(t+i),z+Math.cos(t*.62+i)));
  valley.clouds.forEach((m,i)=>m.position.x+=Math.sin(t*.12+i)*dt*.8);
  valley.birds.forEach((b,i)=>{
    const a=t*.26+i*.36;
    b.position.set(Math.sin(a)*21,11+Math.cos(t+i),29+Math.cos(a)*11+i);
    b.rotation.y=a+Math.PI/2;
    for(const w of b.children)w.rotation.z=w.userData.side*(1.42+.49*Math.sin(t*8+i));
  });
  valley.cracks.forEach((m,i)=>m.visible=BOSS.state===2&&BOSS.e.phase>=(i%2?3:2));
}

// Three continuous mountain ranges, each with a warm haze at the valley floor.
function ridges(){
  for(let layer=0;layer<3;layer++){
    const n=14+layer*4,steps=n*32,verts=[],colors=[],index=[];
    const peaks=Array.from({length:n},()=>[rnd(),rnd(),rnd()]);
    const foot=new T.Color([0xffaf89,0xe28885,0x846183][layer]);
    const rock=new T.Color([0x925677,0x563c63,0x2c2545][layer]);
    for(let i=0;i<=steps;i++){
      const a=i*Math.PI*2/steps,u=(i%32)/32,j=Math.floor(i/32)%n;
      const [l,w,q]=peaks[j],r=peaks[(j+1)%n][0];
      const noise=Math.sin(a*51)*4+Math.sin(119*a)*2+Math.sin(301*a)*1.6;
      const height=32+67*lerp(l,r,u)+noise-13*layer+Math.sin(a*9)*11;
      for(let k=0;k<=4;k++){
        const f=k/4,rad=313-55*layer+f*21+Math.sin(a*13+f)*9+noise*f;
        const x=rad*Math.cos(a),z=rad*Math.sin(a);
        verts.push(x,lerp(-40,height,f),z);
        const c=foot.clone().lerp(rock,sstep(.26,1,f));
        c.multiplyScalar(.88+.21*Math.sin(24*a+f*3)+w*.12);
        if(k===4&&height>80)c.lerp(foot,.34+q*.21);
        colors.push(c.r,c.g,c.b);
        if(k&&i){const b=i*5+k;index.push(b-6,b-1,b,b-6,b,b-5)}
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(index);
    const range=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}));
    range.renderOrder=-9;scene.add(range);
  }
}

// Alpha-tested sprays share the crown transforms. Use a local seed for the petal cutout.
function floweringEdges(foliage,tints){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d');let seed=113;
  const next=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<170;i++){
    const a=next()*6.28,r=Math.sqrt(next())*58;
    ctx.fillStyle=['#fff6e9','#ffffff','#e3bdd5','#ffdccc'][i%4];
    ctx.beginPath();ctx.ellipse(64+r*Math.cos(a),64+r*Math.sin(a),2+next()*6,2+next()*4,a,0,6.29);ctx.fill();
  }
  const tex=new T.CanvasTexture(c);
  const geom=new T.PlaneGeometry(2.35,2.32).rotateX(-.54);
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,alphaTest:.47,map:tex});
  mat.onBeforeCompile=s=>{
    s.uniforms.uTime={value:0};swayShaders.push(s);
    s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      transformed.x+=.08*sin(uTime*1.9+instanceMatrix[3].x+position.y);`);
  };
  const outer=makeInst(geom,mat,foliage,false,tints);
  outer.receiveShadow=true;
  return outer;
}
