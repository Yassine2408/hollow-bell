'use strict';
// The ground uses world coordinates so its paving follows the same slopes as collision.
function roadDistance(x,z){
  let nearest=12;
  for(const [a,b,,c,d,,w] of PATHS){
    const dx=c-a,dz=d-b,t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);
    nearest=Math.min(nearest,Math.hypot(x-a-t*dx,z-b-t*dz)-w*.52);
  }
  return nearest;
}

// Dry-set stone with staggered joints. Ring patterns use the top face's radial UVs.
function pavingMaterial(color,site){
  const c=document.createElement('canvas');c.width=c.height=site?1024:512;
  const g=c.getContext('2d',{willReadFrequently:true});g.scale(c.width/1024,c.height/1024);
  let seed=777;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  g.fillStyle=site?'#918884':'#756e65';g.fillRect(0,0,1024,1024);
  const h=site?64:128;
  for(let j=0;j<1024/h;j++){
    const y=j*h;
    for(let i=-1;i<1024/(2*h);i++){
      const x=i*2*h+j%2*h,chip=3+random()*9;
      g.fillStyle=['#d7cdc2','#c5c0be','#ece2d4','#d6d1cf','#d6c9c3'][Math.floor(random()*5)];
      g.beginPath();g.moveTo(x+chip,y+2);g.lineTo(x+2*h-4,y+2);
      g.lineTo(x+2*h-2,y+h-chip);g.lineTo(x+2*h-chip,y+h-2);
      g.lineTo(x+2,y+h-2);g.lineTo(x+2,y+chip);g.closePath();g.fill();
      g.strokeStyle='#fff6df95';g.lineWidth=2;g.stroke();
      if(random()<.3){
        g.beginPath();g.moveTo(x+chip,y);g.lineTo(x+18,y+11);g.lineTo(x+14,y+17);g.lineTo(x+27,y+30);
        g.strokeStyle='#47394366';g.stroke();
      }
    }
  }
  for(let i=0;i<1800;i++){
    g.fillStyle=i%3?'#3628240e':'#fffbee1c';
    g.beginPath();g.ellipse(random()*1024,random()*1024,random()*24,random()*6,random(),0,6.29);g.fill();
  }
  if(site){
    g.translate(512,512);
    const [count,ink]={plaza:[4,'#ffdb85'],court:[8,'#ad4127'],grave:[12,'#86cdc5'],bell:[16,'#9dbfc8'],outer:[32,'#888597']}[site];
    function ring(r,width,col){
      g.beginPath();g.arc(0,0,r,0,6.29);g.strokeStyle=col;g.lineWidth=width;g.stroke();
    }
    for(const r of [127,345,425]){ring(r,16,'#575264');ring(r,6,ink)}
    for(let i=0;i<count;i++){
      g.rotate(2*Math.PI/count);
      g.fillStyle=ink;g.strokeStyle='#676278';g.lineWidth=4;
      const w=Math.min(55,340/count);
      g.beginPath();g.moveTo(0,145);g.lineTo(w,236);g.lineTo(0,329);g.lineTo(-w,236);
      g.closePath();g.fill();g.stroke();
      g.fillStyle='#676278';g.beginPath();g.ellipse(0,231,w*.47,49,0,0,6.29);g.fill();
      g.fillStyle=ink;g.fillRect(-6,367,12,39);
    }
  }
  const map=new T.CanvasTexture(c);map.anisotropy=4;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  if(!site)return map;
  return new T.MeshLambertMaterial({color,map});
}

// Swept temple eaves, with raised corners and an inset fascia.
function eaves(d,x,y,z,w,depth,rise){
  const pos=[],uv=[],idx=[];
  const at=(a,t)=>{
    const u=Math.cos(a),v=Math.sin(a),r=.21+.79*t;
    return [x+w*u*r,y+rise*((1-t)**2+.24*t**3*(u*v)**2*4),z+depth*v*r];
  };
  for(let i=0;i<=32;i++){
    const a=i*Math.PI/16;
    for(let j=0;j<=5;j++){
      pos.push(...at(a,j/5));uv.push(i/8,j/5);
      const b=i*6+j;
      if(i&&j)idx.push(b-7,b-6,b,b-7,b,b-1);
    }
    if(i===32)break;
    const p=at(a,1),q=at(a+Math.PI/16,1);
    d.rod(0xdd974b,p,q,.068);
    if(i%2===0){
      let start=at(a,0);
      for(let k=1;k<=4;k++){
        const end=at(a,k/4);
        d.rod(0x495571,start,end,.069);start=end;
      }
    }
    if(i%8===4){
      const [u,h,v]=p;
      d.put('pin',0xd89952,u,h-.32,v,.024,.68,.024);
      d.put('silk',0xff8d37,u,h-.76,v,.138,.26,.138);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const mat=painted('tile').clone();mat.side=T.DoubleSide;mat.color.setHex(0x32405c);
  mesh(g,mat,0,0,0,d.group);
  d.put('taper',0x27273a,x,y+rise,z,w*.13,.24,depth*.13);
}

function templeWorks(){
  const d=district(0,-50,104),h=heightAt(0,-17);
  // Five illuminated galleries around the original pagoda core.
  const base=heightAt(0,-82)+1.2;
  for(let j=0;j<5;j++){
    const y=base+j*4.2,s=1-.14*j;
    eaves(d,0,y+3,-82,7.5*s,7.5*s,1.65);
    for(let i=0;i<8;i++){
      const a=(i+.5)*Math.PI/4;
      const put=(k,c,u,v,r,w,l,b)=>d.put(k,c,u*Math.cos(a)+r*Math.sin(a),y+v,-82+r*Math.cos(a)-u*Math.sin(a),w,l,b,a);
      put('lit',0xffb966,0,1.68,3.35*s,2.47*s,1.85,.12);
      for(let k=-3;k<=3;k++)put('timber',0x57242c,k*.42*s,1.68,3.45*s,.083,2.51,.16);
      for(const v of [.62,1.53,2.68])put('timber',0x862e26,0,v,3.48*s,2.82*s,.11,.17);
    }
  }
  for(let j=0;j<7;j++)d.put('drum',0xd79a50,0,base+21.15+j*.31,-82,.73-j*.09,.12,.73-j*.09);
  // Bell canopy and outer gate sit on the existing supports.
  const by=heightAt(0,-72)+9;
  eaves(d,0,by,-72,6.8,3.8,2.15);
  eaves(d,0,h+9.65,-17,11.9,3.5,2.3);
  for(const s of [-1,1]){
    for(const [x,y,z,r] of [[7.6,h,-17,1],[3.4,by-9,-72,.48]]){
      for(const v of [.65,1.1,7.2,7.6,8.1])d.put('drum',0xb98548,s*x,y+v,z,r*1.13,.16,r*1.13);
      d.rod(0x932f28,[s*x,y+6.55,z],[s*(x-2),y+8.8,z],.2);
    }
    for(let j=0;j<5;j++){
      const x=s*(2.9+j*.81);
      d.put('pin',0x7a4c29,x,h+8.4,-16.49,.035,1.2,.035);
      d.put('silk',j%2?0xffb262:0xff6128,x,h+7.78-j%2*.43,-16.49,.24,.44,.24);
    }
  }
  d.finish();
}

function crossroads(){
  const d=district(0,22,62);
  // Stone pilgrim on the original plinth. The broken piece stays at its feet.
  d.put('taper',0x787886,0,2.52,22,.91,1.82,.64);
  d.put('drum',0x505165,0,3.28,22,.75,.18,.53);
  d.put('taper',0x575569,0,4.33,22,1.13,.33,1.13);
  d.put('drum',0xc09059,0,4.17,22,1.15,.063,1.15);
  d.put('hoop',0xbe915a,0,3.8,21.4,1.68,1.68,1);
  d.put('timber',0xa62327,0,3.15,22.61,.74,.77,.08);
  d.put('timber',0xefbb74,0,3.17,22.67,.25,.25,.04,0,.785);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    d.put('drum',0x635e68,Math.sin(a)*1.18,1.15,22+1.18*Math.cos(a),.115,.85,.115);
    d.put('bud',0x9f997e,Math.sin(a)*1.05,1.78,22+1.05*Math.cos(a),.23,.28,.23,a);
    if(i%2===0)d.put('lit',0xffcd7c,Math.sin(a)*1.68,3.8+Math.cos(a)*1.68,21.4,.16,.16,.12,0,.785);
  }
  for(const s of [-1,1]){
    d.rod(0x88808b,[s*.52,3.2,22],[s*.76,2.69,22.6],.25);
    d.rod(0x85808a,[s*.76,2.69,22.6],[s*.15,3.1,22.87],.19);
    // Colour and silhouette point toward each shard.
    for(let i=0;i<7;i++){
      const x=s*(10+i*3.45),z=22-(s<0?10:16)*Math.abs(x)/52;
      for(const side of [-1,1]){
        const v=z+side*3.72,y=heightAt(x,v);
        d.put('drum',0x554650,x,y+.27,v,.17,.74,.17);
        d.put('lit',s<0?0xff8c42:0x62d9c7,x,y+.68,v,.23,.26,.23);
        d.put('taper',0x403849,x,y+.88,v,.29,.13,.29);
        if(i>0)d.rod(0x75493a,[x,y+.48,v],[x-s*3.45,heightAt(x-s*3.45,v+(s<0?10:16)*3.45/52)+.48,v+(s<0?10:16)*3.45/52],.043);
      }
    }
  }
  d.finish();
}

function echoHall(){
  const d=district(-52,9,65),y=heightAt(-52,-7);
  // Suspended training targets and faded cloth across the damaged hall.
  for(let i=-4;i<=4;i++){
    const x=-52+i*1.18,drop=i%2?.6:0;
    d.put('timber',0x753329,x,y+5.99,-3.22,1.14,.24,.52);
    d.put('timber',i%2?0x752334:0x912c22,x,y+4.77+drop/2,-3.28,1.12,2.24-drop,.085);
    d.put('timber',0xc69869,x,y+3.84+drop,-3.21,1.12,.11,.06);
    d.put('timber',0xe8ad64,x,y+4.9,-3.2,.42,.42,.06,0,.785);
    d.put('timber',0x66212c,x,y+4.9,-3.15,.23,.23,.06,0,.785);
  }
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const x=-52+s*(2.24+j*.69);
      d.put('pin',0x8e5d3c,x,y+3.42,-2.92,.033,1.22,.033);
      d.put('silk',j%2?0xff9147:0xffcd83,x,y+2.76,-2.92,.23,.4,.23);
    }
    for(let j=0;j<4;j++){
      const x=-52+s*(1.8+1.19*j);
      d.put('timber',0x6e3227,x,y+1,-2.49,.12,2.4,.12);
      d.put('drum',0xe2af78,x,y+1.8,-2.42,.48,.14,.48,0,0,Math.PI/2);
      for(let k=0;k<3;k++)d.put('hoop',0x892f2a,x,y+1.8,-2.33,.12+.14*k,.12+.14*k,.4);
    }
    glowAt(d.group,-52+s*3.4,y+2.7,-2.52,0xff8629,4);
  }
  d.finish();
}

function willow(){
  // The shrine tree grows from the eastern ruin, clear of the combat circle.
  const d=district(66,7,69),x=70,z=8,y=heightAt(x,z),bark=0x3c2731;
  const tassels=[],tints=[];
  for(let i=0;i<11;i++){
    const a=i*2.4,u=Math.cos(a),v=Math.sin(a);
    const root=[x+u*.86,y-.5,z+v*.86],joint=[x+u*.5-1,y+6+i%3,z+v*.5];
    const elbow=[x+u*3.4-2,y+9+i%3,z+v*3.4];
    const tip=[x+u*6.8-2,y+8.5+i%4,z+v*6.8];
    d.rod(bark,root,joint,.86);d.rod(bark,joint,elbow,.54);d.rod(bark,elbow,tip,.29);
    d.rod(bark,root,[x+u*3.2,y+.19,z+v*3.2],.51);
    for(let k=0;k<4;k++){
      const px=tip[0]+Math.sin(k*7+i)*1.68,pz=tip[2]+Math.cos(k*9+i)*1.65,py=tip[1]+Math.sin(k*5);
      d.put('bud',k%2?0x266965:0x476e79,px,py,pz,2.25,1.28,2.16,a);
      for(let j=0;j<6;j++){
        const h=1.24+1.76*(1+Math.sin(i*39+k*5+j*7)),b=j*1.047;
        tassels.push(mtx(px+Math.cos(b)*1.39,py-h,pz+Math.sin(b)*1.39,.13,h,.16,b,.1*Math.sin(a+b)));
        tints.push(new T.Color([0x609989,0x397374,0x427075][j%3]));
      }
    }
    if(u<.2){
      const px=tip[0],pz=tip[2],py=tip[1]-4.3;
      d.put('pin',0x806442,px,py+2.16,pz,.03,4.34,.03);
      d.put('lit',0x6fffe1,px,py,pz,.33,.67,.33);
      for(const side of [-1,1])d.put('drum',0x433348,px,py+side*.36,pz,.33,.1,.33);
      glowAt(d.group,px,py,pz,0x56ece3,2.5);
    }
  }
  const leaves=new T.CylinderGeometry(.88,.05,1,5,4).translate(0,.5,0);
  d.group.add(makeInst(leaves,swayMat(.85),tassels,false,tints));
  d.finish();
}
function buildLandmarks(){
  crossroads();templeWorks();echoHall();willow();
}

// A sheltered produce counter over the existing fruit baskets, beside Toma's route.
function market(d){
  const y=heightAt(-5.8,65);
  for(const z of [63.52,66.39]){
    d.put('timber',0x593125,-5.94,y+1.49,z,.125,3.15,.125);
    d.rod(0x964829,[-5.94,y+2.03,z],[-4.9,y+2.54,z],.062);
    d.put('timber',0x884832,-5.89,y+2.78,z,2.44,.11,.13,0,-.23);
  }
  for(let i=0;i<9;i++){
    const z=63.32+i*.413,c=i%2?0xffdfa5:0xc84323;
    d.put('timber',c,-5.95,y+2.88,z,2.66,.095,.42,0,-.24);
    d.put('timber',c,-4.68,y+2.4,z,.075,.37,.41);
    d.put('timber',0xbe7936,-4.64,y+2.24,z,.06,.043,.41);
  }
  for(const z of [63.68,66.2]){
    d.put('silk',0xff882d,-4.96,y+2.02,z,.193,.29,.193);
    for(const dy of [1.74,2.3])d.put('drum',0x361b2a,-4.96,y+dy,z,.12,.08,.12);
    glowAt(d.group,-4.88,y+2.02,z,0xff8339,1.36);
  }
  for(let i=0;i<3;i++){
    const z=64.12+i*.85;
    d.put('timber',0x9e5936,-5.69,y+1.04,z,.94,.19,.815);
    for(const side of [-1,1]){
      d.put('timber',0xde9249,-5.69+side*.46,y+1.15,z,.047,.23,.85);
      d.put('timber',0xca7847,-5.69,y+1.15,z+side*.4,.92,.23,.046);
    }
    for(let k=0;k<22;k++){
      const r=.077*Math.sqrt(k);
      d.put('bud',[0xe9391d,0xe69d19,0x87a344][i],-5.69+r*Math.cos(k*2.4),y+1.39-r*.53,z+r*Math.sin(k*2.4),.117,.12,.118);
    }
  }
  addBox(-6.15,-5.23,63.5,66.44);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    d.put('silk',i%2?0xfe7b13:0xffc331,.37*Math.cos(a),heightAt(0,60)+.45,60+.37*Math.sin(a),.11,.12,.11);
  }
  glowAt(d.group,0,heightAt(0,60)+.62,60,0xff6815,2.16);
}
