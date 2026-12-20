'use strict';
// Tailored surfaces of revolution. Each profile defines height, width,
// depth and offset. Folds are baked into the normals, including the hems.
function tailored(parent,material,profile,pleat=0,n=32){
  const v=[],uv=[],idx=[];
  for(let j=0;j<profile.length;j++){
    const [y,w,d,z=0]=profile[j];
    for(let i=0;i<=n;i++){
      const a=i*2*Math.PI/n,k=1+pleat*Math.sin(8*a+y*1.7);
      v.push(w*k*Math.sin(a),y,z+d*k*Math.cos(a));uv.push(i/n,j/(profile.length-1));
      const b=j*(n+1)+i;
      if(i&&j)idx.push(b-n-2,b-n-1,b,b-n-2,b,b-1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  material.side=T.DoubleSide;
  return mesh(g,material,0,0,0,parent);
}
function tailor(r,role){
  const hero=role==='ren',elder=role==='elder',bone=n=>r.obj.getObjectByName(n);
  const head=bone('head'),chest=bone('chest'),hips=bone('hips');
  const dye={ren:0x203553,elder:0x623957,Toma:0x783a28,Nao:0x265657};
  const cloth=new T.MeshPhongMaterial({color:dye[role],map:painted('cloth').map,shininess:5,specular:0x10121c});
  const dark=lacquer(0x161728,.07),cord=lacquer(hero?0x991423:0x543025,.08),metal=lacquer(0xd89846,.14);
  const hide=lacquer(0x352333,.05),steel=lacquer(0x234559,.12);
  r.mats.push(cloth);
  r.obj.traverse(m=>{
    if(m.isSkinnedMesh&&!/head|hair|hat|beard/i.test(m.name))m.visible=false;
  });
  r.outl.forEach(m=>m.visible=false);
  r.body.scale.setScalar(hero?.825:elder?.76:role==='Nao'?.685:.745);
  const fit=(p,x,y,z)=>{const a=new T.Group();a.scale.set(x,y,z);p.add(a);return a};
  // Keep the blade socket intact and remap the armour separately from the head.
  if(hero){
    const shell=fit(chest,.63,.87,.61);
    for(const m of chest.children.slice()){
      if(m.name==="RenMantle")m.scale.copy(shell.scale);
      else if(!m.isBone&&m!==shell)shell.add(m);
    }
    r.blade.scale.multiplyScalar(.88);
  }
  const coat=tailored(chest,cloth,[[-.52,.20,.14],[-.42,.208,.16],[-.29,.215,.155],[-.14,.25,.18],[.075,.313,.19],[.155,.285,.156],[.238,.125,.12]],.032);
  coat.name='Crossed jacket';
  tailored(chest,cord,[[.16,.21,.18],[.205,.255,.203],[.27,.21,.184],[.32,.149,.132]],.038);
  tailored(hips,cloth,[[-.184,.337,.245],[.045,.287,.233],[.205,.227,.18],[.27,.204,.14]],.054);
  tailored(hips,hide,[[.151,.26,.199],[.266,.243,.179]]);
  tailored(hips,metal,[[.19,.26,.196],[.204,.26,.196]]);
  for(const side of ['l','r']){
    const dir=side==='l'?1:-1,arm=bone('upperarm'+side),wrist=bone('lowerarm'+side),hand=bone('hand'+side);
    const thigh=bone('upperleg'+side),shin=bone('lowerleg'+side),foot=bone('foot'+side);
    tailored(arm,cloth,[[-.091,.035,.035],[.006,.14,.133],[.21,.133,.128],[.298,.144,.142],[.346,.084,.084]],.06);
    tailored(wrist,hide,[[-.064,.087,.09],[.028,.11,.105],[.28,.074,.074],[.35,.067,.068]]);
    for(const y of [.05,.236])tailored(wrist,metal,[[y,.119-y*.15,.119-y*.15],[y+.02,.118-y*.15,.118-y*.15]]);
    tailored(hand,dark,[[-.114,.072,.072],[.046,.091,.093],[.145,.079,.08],[.17,.01,.01]]);
    tailored(thigh,dark,[[-.09,.106,.11],[.078,.171,.168],[.326,.144,.158],[.439,.135,.139],[.49,.077,.08]],.067);
    tailored(shin,hide,[[-.078,.077,.081],[.009,.116,.124],[.11,.118,.115],[.35,.081,.087],[.421,.09,.09]]);
    for(const y of [.04,.114,.304]){
      const w=y>.25?.096:.127;
      tailored(shin,y===.04?metal:steel,[[y,w,w],[y+.025,w,w]]);
    }
    const boot=fit(foot,1,1,1);boot.rotation.x=-2.36;
    tailored(boot,hide,[[-.143,.105,.19,.071],[-.08,.11,.19,.071],[-.02,.1,.156,.05],[.068,.086,.09]],.01);
    tailored(boot,dark,[[-.16,.105,.186,.07],[-.13,.111,.198,.07]]);
    if(hero){
      const flaps=fit(thigh,1,1,1);
      flaps.position.set(dir*.142,0,0);
      for(let j=0;j<3;j++){
        const y=j*.092;
        tailored(flaps,j===1?dark:steel,[[y,.041,.164],[y+.098,.074,.178],[y+.115,.04,.15]]);
      }
    }
  }
  // Apply offsets after animation sampling. Restore source locals before the next
  // mixer tick, including when a clip is paused or doesn't key every joint.
  const offsets=[[hips,0,.48,0],[head,0,.034,0]];
  for(const s of ['l','r']){
    const sign=s==='l'?1:-1;
    offsets.push([bone('lowerleg'+s),0,.234,0],[bone('foot'+s),0,.243,0],
      [bone('upperleg'+s),-sign*.039,0,0],[bone('upperarm'+s),sign*.057,0,0],
      [bone('lowerarm'+s),0,.092,0],[bone('wrist'+s),0,.066,0]);
  }
  const base=offsets.map(([b])=>b.position.clone()),headScale=head.scale.clone();
  const arms=['l','r'].map(s=>bone('upperarm'+s)),poses=arms.map(b=>b.quaternion.clone());
  const axis=new T.Vector3(0,0,1),turn=new T.Quaternion();
  r.unfit=()=>{arms.forEach((b,i)=>b.quaternion.copy(poses[i]));offsets.forEach(([b],i)=>b.position.copy(base[i]));head.scale.copy(headScale)};
  r.fit=()=>{
    offsets.forEach(([b,x,y,z],i)=>{base[i].copy(b.position);b.position.set(b.position.x+x,b.position.y+y,b.position.z+z)});
    arms.forEach((b,i)=>{
      poses[i].copy(b.quaternion);
      const angle=hero?.21*(1-r.w1)*(1-r.cbv):.48;
      b.quaternion.premultiply(turn.setFromAxisAngle(axis,i?angle:-angle));
    });
    headScale.copy(head.scale);head.scale.multiplyScalar(hero?.452:.51);
  };
  r.fit();
}

// Resist-dyed shop cloth. The same carved flower appears on the paper lamps.
function dyersPrint(base,variant){
  const c=document.createElement('canvas');c.width=384;c.height=512;
  const g=c.getContext('2d'),ink='#ffe3a2';
  g.fillStyle=base;g.fillRect(0,0,384,512);
  g.strokeStyle=ink;g.fillStyle=ink;g.lineWidth=4;
  for(const y of [16,26,475,484])g.fillRect(0,y,384,4);
  g.save();g.translate(192,191);
  for(const r of [96,108]){g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke()}
  for(let j=0;j<5;j++){
    g.rotate(Math.PI*.4);g.beginPath();g.moveTo(0,8);
    g.bezierCurveTo(-64,-46,-20,-84,0,-69);
    g.bezierCurveTo(20,-84,64,-46,0,8);g.fill();
    g.fillStyle=base;g.beginPath();g.ellipse(0,-33,4,17,0,0,6.29);g.fill();g.fillStyle=ink;
  }
  g.restore();g.lineWidth=2;
  for(let i=0;i<5;i++)for(let j=-1;j<5;j++)for(let r=11;r<49;r+=9){
    g.beginPath();g.arc(96*j+(i%2)*48,387+i*20,r,Math.PI,2*Math.PI);g.stroke();
  }
  for(let i=0;i<384;i++){
    g.fillStyle='rgba(11,7,31,'+(.19+.132*Math.cos(i*.086+variant)+.04*(i%3))+')';
    g.fillRect(i,0,1,512);
  }
  const m=clothMat(0xffffff);m.map=new T.CanvasTexture(c);m.map.encoding=T.sRGBEncoding;m.map.anisotropy=4;
  return m;
}
function shoji(){
  const c=document.createElement('canvas');c.width=128;c.height=256;
  const g=c.getContext('2d'),s=g.createRadialGradient(60,150,4,60,140,139);
  s.addColorStop(0,'#ffd99d');s.addColorStop(.65,'#bd7752');s.addColorStop(1,'#482d35');
  g.fillStyle=s;g.fillRect(0,0,128,256);
  for(let j=0;j<256;j+=2){g.fillStyle='#51241910';g.fillRect(0,j,128,1)}
  return new T.MeshBasicMaterial({map:new T.CanvasTexture(c)});
}
function oldSlate(){
  // A broken corner and two bevels catch light along the worn edges.
  const p=new T.Shape();
  p.moveTo(-.47,-.42);p.lineTo(-.39,-.48);p.lineTo(.44,-.48);
  p.lineTo(.484,-.39);p.lineTo(.477,.46);p.lineTo(-.436,.476);p.lineTo(-.48,.412);p.closePath();
  const g=new T.ExtrudeGeometry(p,{depth:.08,bevelSegments:2,bevelSize:.012,bevelThickness:.014});
  g.translate(0,0,-.04).rotateX(-Math.PI/2).scale(1,9,1);
  const u=g.attributes.uv;
  for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)+.5,u.getY(i)+.5);
  return g;
}
function lanternWard(d){
  const beam=0x48252a,cedar=0x965433,brass=0xf5b556;
  // A five-storey bell watch on the hillside beyond the east roof line.
  const x=13,z=36,y=heightAt(x,z);
  for(let j=0;j<4;j++){
    const h=y+j*2.64,w=4.6-j*.54;
    d.put('timber',beam,x,h+1.14,z,w*1.21,2.9,w*1.16);
    d.put('lit',0xe9863e,x,h+1.6,z+w*.587,w*1.13,.86,.042);
    d.put('lit',0xc05728,x-w*.61,h+1.6,z,.042,.86,w*1.09);
    for(let k=-5;k<=5;k++){
      d.put('timber',beam,x+k*w*.111,h+1.62,z+w*.6,.089,1,.1);
      d.put('timber',beam,x-w*.623,h+1.62,z+k*w*.109,.1,1,.089);
    }
    eaves(d,x,h+2.06,z,w,w,1.72);
  }
  d.put('pin',brass,x,y+12.41,z,.079,3,.079);
  for(let j=0;j<6;j++)d.put('drum',brass,x,y+11.64+j*.24,z,.37-j*.044,.097,.37-j*.044);
  addBox(x-2.78,x+2.78,z-2.68,z+2.68);
  // Low rain gutters, stone edging and ferns rooting in the gaps.
  let seed=317;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const blades=[],colors=[];
  for(const side of [-1,1]){
    for(let i=0;i<38;i++){
      const z=69-i*.56,x=side*(4.51+.23*Math.cos(z*.66)),h=heightAt(x,z);
      if(Math.abs(z-57)<1.15||side<0&&z>63&&z<67)continue;
      d.put('timber',0x48434a,x,h+.025,z,.22,.16,.548,rand()*.073);
      for(let k=0;k<13;k++){
        const u=x+side*(rand()*1.55+.11),v=z+rand()*.56;
        const sy=heightAt(u,v),s=.18+rand()*.39,a=rand()*6.28;
        for(let t=0;t<4;t++){
          blades.push(mtx(u,sy,v,s*.34,s,s*.28,a+t*1.57,.25+rand()*.95));
          colors.push(new T.Color([0x40755a,0x769249,0x2e6655,0x91ab5d][(i+k+t)%4]));
        }
        if(k===1||k===7){
          d.rod(0x496243,[u,sy,v],[u,sy+s,v],.014);
          for(let l=0;l<5;l++)d.put('bud',side<0?0xffc254:0xffcbbd,u+.055*Math.cos(l*1.257),sy+s,v+.055*Math.sin(l*1.257),.055,.039,.052);
        }
      }
    }
    // Projecting signs hanging from mortised wood brackets.
    const a=side*6.08,b=side>0?59.35:57.8;
    for(const z0 of [b,b+4.5]){
      d.put('timber',beam,a,2.1,z0,.137,4.15,.137);
      d.put('timber',cedar,a-side*.47,4,z0,1.64,.118,.132);
      d.rod(cedar,[a,3.33,z0],[a-side*.62,4,z0],.062);
      const sx=a-side*.76;
      d.put('pin',brass,sx,3.82,z0,.015,.32,.015);
      d.put('paper',0xff7532,sx,3.21,z0,.31,.52,.31);
      for(const yy of [2.76,3.68])d.put('drum',beam,sx,yy,z0,.21,.085,.21);
      glowAt(d.group,sx,3.24,z0,0xff8d38,1.97);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.48,.52,.13,0,.56,.37,.48,.52,.13,0,1,1],3));
  g.setIndex([0,2,1,0,3,2,1,2,4,2,3,4]);g.computeVertexNormals();
  const m=makeInst(g,new T.MeshLambertMaterial({side:T.DoubleSide}),blades,false,colors);
  m.receiveShadow=true;d.group.add(m);
}
