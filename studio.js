'use strict';
// Indexed, folded leaves. Object-space gradients keep the undersides cool in sunlight.
function leafMesh(points,indices,colors){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
function crown(bamboo){
  const points=[],indices=[],colors=[];
  const count=bamboo?22:23;
  for(let i=0;i<count;i++){
    const u=i/count,a=i*2.39996,r=(bamboo?1.3:2.65)*(1-.68*u)*(.92+.16*Math.sin(i*43));
    const y=bamboo?-2.1+2.67*u:-.45+2.24*u;
    const width=r*(bamboo?.11:.46),drop=bamboo?.45:.99;
    const add=(f,w,h,c)=>{
      points.push(Math.sin(a)*f*r+Math.cos(a)*w*width,y+h*drop,Math.cos(a)*f*r-Math.sin(a)*w*width);
      colors.push(...new T.Color(c).multiplyScalar(.72+u*.52).toArray());
    };
    const b=points.length/3;
    add(0,0,.06,bamboo?0x63845b:0x274c49);
    add(.55,-1,-.72,bamboo?0xc2df87:0x427861);
    add(.63,0,-.36,bamboo?0xfaffcd:0x659963);
    add(.55,1,-.72,bamboo?0x98ca85:0x315e50);
    add(1,0,-.86,bamboo?0xc8ff99:0x71a369);
    for(const k of [0,1,2,0,2,3,1,4,2,2,4,3])indices.push(b+k);
    if(!bamboo){
      add(.9,-.64,-1.09,0x528460);add(.84,.69,-1.06,0x588269);
      indices.push(b+1,b+5,b+2,b+2,b+6,b+3);
    }
  }
  return leafMesh(points,indices,colors);
}

function petalField(count){
  const geo=leafMesh([0,0,-.09,-.057,.016,.017,0,-.014,.028,.057,.016,.017,-.03,.029,.091,0,.015,.069,.03,.029,.091],
    [0,1,2,0,2,3,1,4,2,4,5,2,2,5,6,2,6,3],
    [1,.23,.27,1,.7,.64,1,.42,.49,1,.79,.68,1,.85,.76,1,.6,.59,1,.85,.76]);
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x783741});
  const field=new T.InstancedMesh(geo,mat,count);
  field.instanceMatrix.setUsage(T.DynamicDrawUsage);field.frustumCulled=false;
  scene.add(field);return field;
}
function flutter(t){
  const storm=art.rainLevel;
  let n=0;
  for(let i=0;i<PET_N;i++){
    const x=petals[i*3],y=petals[i*3+1],z=petals[i*3+2];
    if(y>P.y+11||i%10<storm*8)continue;
    const a=petalV[i][3];
    D.position.set(x,y,z);D.scale.setScalar(.54+.47*Math.cos(a)**2);
    D.rotation.set(1.1*Math.sin(a+t*2),a+t*1.7,t*.9+a);
    D.updateMatrix();petalPts.setMatrixAt(n++,D.matrix);
  }
  petalPts.count=n;petalPts.instanceMatrix.needsUpdate=true;
}

// Ribbed washi lantern skin, with a flower seal on both faces.
function paperLamp(){
  const g=new T.SphereGeometry(1,18,16),pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i),k=1+.026*Math.cos(y*30);
    pos.setXYZ(i,pos.getX(i)*k,y,pos.getZ(i)*k);
  }
  g.computeVertexNormals();
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  const grad=ctx.createLinearGradient(0,0,0,256);
  for(const [p,col] of [[0,'#692e20'],[.25,'#ffd49b'],[.51,'#fffce8'],[.74,'#ffebbb'],[1,'#6d3526']])grad.addColorStop(p,col);
  ctx.fillStyle=grad;ctx.fillRect(0,0,512,256);
  ctx.fillStyle='#62251466';
  for(let i=0;i<21;i++)ctx.fillRect(0,12*i+8,512,1.6);
  for(const x of [128,384]){
    ctx.save();ctx.translate(x,128);ctx.strokeStyle='#451425';ctx.lineWidth=5;
    ctx.beginPath();ctx.arc(0,0,35,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#381326';
    for(let j=0;j<5;j++){
      ctx.beginPath();ctx.ellipse(0,-17,6.4,12,0,0,Math.PI*2);ctx.fill();ctx.rotate(2*Math.PI/5);
    }
    ctx.restore();
  }
  const map=new T.CanvasTexture(c);map.encoding=T.sRGBEncoding;
  return {g,mat:new T.MeshBasicMaterial({map,color:new T.Color(0xffffff).multiplyScalar(1.38)})};
}

function cutGem(group,color,s){
  const geometry=new T.OctahedronGeometry(.42*s,1);
  const p=geometry.attributes.position,colors=[];
  for(let i=0;i<p.count;i++){
    const h=p.getY(i)/(.42*s),k=1-.58*Math.abs(h);
    p.setXYZ(i,p.getX(i)*k,p.getY(i)*1.78,p.getZ(i)*k);
    colors.push(...new T.Color(color).lerp(new T.Color(0xffffff),.21*(h+1)).multiplyScalar(.55+.46*(1+Math.sin(31*Math.floor(i/3)))).toArray());
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  const mat=new T.MeshPhongMaterial({vertexColors:true,flatShading:true,shininess:65,specular:0xffffff,emissive:color,emissiveIntensity:.32});
  mesh(geometry,mat,0,0,0,group,false);
  const metal=new T.MeshPhongMaterial({color:0xe8aa4f,specular:0xffddb5,shininess:38,emissive:0x5a3420});
  for(const side of [-1,1]){
    const band=mesh(new T.TorusGeometry(.56*s,.021*s,6,32,4.6),metal,0,0,0,group,false);
    band.rotation.set(.37*side,.57*side,side<0?Math.PI:0);
    mesh(new T.OctahedronGeometry(.086*s),metal,0,side*.73*s,0,group,false);
  }
}

// Bake static contact shading into a single top-down terrain mask.
function groundShade(){
  const c=document.createElement('canvas');c.width=c.height=1024;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='white';ctx.fillRect(0,0,1024,1024);
  ctx.scale(1024/240,1024/240);ctx.translate(120,120);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'#000000b8');g.addColorStop(.45,'#00000055');g.addColorStop(1,'#00000000');
  ctx.fillStyle=g;
  function stamp(x,z,w,d){
    ctx.save();ctx.translate(x,z);ctx.scale(w,d);ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  for(const spot of COL.c){
    if(craft.people.some(p=>p.spot===spot))continue;
    stamp(spot.x,spot.z,spot.r*2.1+.53,spot.r*1.78+.56);
  }
  for(const b of COL.b){
    if(b===GATE_BOX||b===FOG_BOX)continue;
    stamp((b.x0+b.x1)/2,(b.z0+b.z1)/2,(b.x1-b.x0)*.87+.7,(b.z1-b.z0)*.87+.7);
  }
  const tex=new T.CanvasTexture(c);tex.flipY=false;return tex;
}

// Conical straw weave with radial ties and a coloured border.
function strawHat(color){
  const c=document.createElement('canvas');c.width=512;c.height=128;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#eed69c';ctx.fillRect(0,0,512,128);
  for(let i=0;i<32;i++){
    ctx.fillStyle=i%2?'#66381560':'#fff9e98c';
    ctx.fillRect(0,4*i,512,2);
    for(let j=0;j<32;j++)ctx.fillRect(j*16+8*(i%2),i*4,1,4);
  }
  for(let i=0;i<24;i++){
    ctx.fillStyle='#54261f8a';ctx.fillRect(i*512/24,0,2,128);
  }
  ctx.fillStyle='#702722';ctx.fillRect(0,113,512,6);
  const map=new T.CanvasTexture(c);map.encoding=T.sRGBEncoding;map.anisotropy=4;
  return new T.MeshLambertMaterial({map,color});
}

// Each tuft shares one instance transform. Two tapering leaves with split tips.
function grasses(){
  const v=[],n=[],c=[],idx=[];
  for(let i=0;i<3;i++){
    const a=i*2.094,x=Math.cos(a),z=Math.sin(a),h=[.43,.58,.35][i],j=v.length/3;
    for(const [f,w,b,shade] of [[0,-.04,.04,.34],[0,.04,.04,.34],[.63,-.024,.105,.79],[.63,.024,.105,.79],[1,0,.248,1.25]]){
      v.push(b*x-w*z,h*f-.025,b*z+w*x);n.push(.16*x,1,.16*z);
      c.push(shade,shade,.9*shade);
    }
    idx.push(j,j+1,j+2,j+1,j+3,j+2,j+2,j+3,j+4);
  }
  const g=leafMesh(v,idx,c);g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  return g;
}

// Pivot at the back edge. The lock and straps travel with the lid.
function fitReliquary(ch){
  const wood=painted('wood').clone();wood.color.setHex(0x924934);
  const brass=new T.MeshPhongMaterial({color:0xd9a056,shininess:33,specular:0xffdfa5});
  const iron=M(0x392538);
  const lid=new T.Group();lid.position.set(0,.67,-.4);ch.add(lid);
  ch.userData.lid=lid;
  function box(parent,m,x,y,z,w,h,d){return mesh(new T.BoxGeometry(w,h,d),m,x,y,z,parent)}
  box(ch,iron,0,.12,0,1.36,.16,.86);
  box(ch,wood,0,.4,0,1.28,.53,.78);
  box(ch,iron,0,.67,0,1.15,.024,.67);
  box(ch,M(0xb62c34),0,.7,0,.92,.06,.44);
  for(const s of [-1,1]){
    box(ch,brass,0,.64,s*.392,1.37,.07,.066);
    box(ch,brass,s*.644,.64,0,.06,.07,.83);
    box(ch,iron,s*.48,.4,0,.105,.57,.83);
    for(const h of [.26,.54])mesh(new T.SphereGeometry(.036,7,4),brass,s*.48,h,.421,ch);
    box(lid,brass,s*.48,.1,.4,.075,.206,.863);
  }
  box(lid,wood,0,.105,.4,1.34,.2,.84);
  box(lid,wood,0,.242,.4,1.34,.087,.65);
  box(lid,brass,0,.285,.4,1.36,.03,.65);
  box(lid,brass,0,-.015,.855,.22,.22,.06).rotation.z=.785;
  box(lid,iron,0,-.011,.891,.062,.095,.025);
}
function openReliquary(ch,instant=false){
  ch.userData.opened=true;
  if(instant)ch.userData.lid.rotation.x=-1.96;
}
const lampGlass=[];
function carveLantern(g,stone){
  const {x,y,z}=g.position,s=g.scale.x;
  lampGlass.push(mtx(x,y+1.4*s,z,.32*s,.26*s,.52*s),
                 mtx(x,y+1.4*s,z,.52*s,.26*s,.32*s));
  for(const [y,w] of [[1.13,.36],[1.63,.39],[1.7,.45],[2.02,.15]]){
    mesh(new T.CylinderGeometry(w*.84,w,.088,8),stone,0,y,0,g);
  }
  mesh(new T.SphereGeometry(.096,8,5),M(0x564e51),0,2.13,0,g);
  for(const side of [-1,1]){
    for(let j=-1;j<=1;j++){
      mesh(new T.BoxGeometry(.025,.33,.024),M(0x453737),j*.095,1.4,side*.269,g);
    }

  }
}

function finishGlass(){
  makeInst(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffc070}),lampGlass,false);
}
function nearbyDetails(){
  ST_chest.visible=G.state==='intro'||Math.hypot(P.x-ST_chest.position.x,P.z-ST_chest.position.z)<45;
  for(const m of memMeshes){
    // Keep the light visible for navigation. The facets and brass fittings are only drawn up close.
    const near=Math.hypot(P.x-m.position.x,P.z-m.position.z)<38;
    for(const part of m.children)if(part.isMesh)part.visible=near;
  }
}
