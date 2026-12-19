'use strict';
// Each cylinder is laid over the terrain. Use the highest walkable surface.
function surface(x,z){
  if(Math.abs(x)<3.1&&z<=-17.25&&z>=-40.5){
    const stair=clamp(Math.round((-z-18)/1.45),0,15);
    return heightAt(0,-18-stair*1.45)+.215;
  }
  const h=heightAt(x,z), d=Math.hypot(x,z+56);
  if(d<=17) return Math.max(h,d<=9?7.585:7.4);
  if(Math.hypot(x,z-22)<=7) return Math.max(h,.25);
  if(Math.hypot(x+52,z-12)<=7.5) return Math.max(h,1.5);
  if(Math.hypot(x-52,z-6)<=7) return Math.max(h,.83);
  return h;
}
function projectWarning(m){
  const a=m.geometry.attributes.position,c=Math.cos(m.rotation.y),s=Math.sin(m.rotation.y);
  for(let i=0;i<a.count;i++){
    const x=a.getX(i)*m.scale.x,z=a.getZ(i)*m.scale.z;
    a.setY(i,surface(m.position.x+x*c+z*s,m.position.z+z*c-x*s)+.105-m.position.y);
  }
  a.needsUpdate=true;
}
function avoidWalls(x,y,z){
  const dx=camPos.x-x,dz=camPos.z-z;
  const nearby=COL.c.filter(c=>Math.abs(c.x-x)<8+c.r&&Math.abs(c.z-z)<8+c.r&&!(c.x===0&&c.z===60));
  for(let i=4;i<=24;i++){
    const u=i/24,px=x+dx*u,pz=z+dz*u;
    if(nearby.some(c=>(px-c.x)**2+(pz-c.z)**2<(c.r+.22)**2)||
       COL.b.some(b=>px>b.x0-.2&&px<b.x1+.2&&pz>b.z0-.2&&pz<b.z1+.2)){
      const v=Math.max(.29,u-.06);
      camPos.set(x+dx*v,Math.max(y+1,camPos.y),z+dz*v);break;
    }
  }
}
function specialShot(dt){
  if(G.state==='title'){
    camera.position.set(5+Math.sin(G.time*.17)*1.3,4.2,70);
    camera.lookAt(-3.2,2.7,51);return true;
  }
  if(G.state==='dialog'&&G.dlg.lines.some(l=>l[0]==='Elder Sumi')){
    const a=Math.atan2(P.x-4,P.z-57)+1.28;
    camera.position.set(4+Math.sin(a)*4.1,2.55,57+Math.cos(a)*4.1);
    camera.lookAt(lerp(4,P.x,.3),1.44,lerp(57,P.z,.3));return true;
  }
  if(G.dawn&&G.state==='play'){
    camera.position.set(5+dawn*4,10+dawn*5,-62+dawn*5);camera.lookAt(0,10,-72);return true;
  }
  return false;
}
function dress(r,boss){
  const head=r.obj.getObjectByName('head'),chest=r.obj.getObjectByName('chest');
  const ink=0x151527,red=boss?0x502548:0xc51e29,gold=0xd99b46;
  const gem=new T.MeshBasicMaterial({color:boss?0x68fff4:0xffcb66});
  function part(parent,geo,col,x,y,z){
    return mesh(geo,typeof col==='number'?M(col):col,x,y,z,parent);
  }
  function oval(parent,col,x,y,z,w,h,d){
    const o=part(parent,new T.IcosahedronGeometry(1,1),col,x,y,z);
    o.scale.set(w,h,d);return o;
  }
  for(const n of ['Knight_Body','Knight_ArmLeft','Knight_ArmRight','Knight_LegLeft','Knight_LegRight']){
    const m=r.obj.getObjectByName(n);
    if(m){const mat=toonMat(boss?0x4c344b:0x25233a,0xeaa760,.23,{skinning:true});m.material=mat;r.mats.push(mat)}
  }
  const hair=boss?0xe2d4bc:0x30293d;
  const silk=boss?M(red):lacquer(0xeb2436);
  const trim=boss?M(gold):lacquer(0xffbc55);
  if(!boss){
    hairKnot(head);moonArmor(r,head,chest,trim);
    r.drape=mantle(chest);
  }else{
  oval(head,hair,0,.81,-.06,.625,.42,.61);
  oval(head,hair,0,.52,-.24,.586,.55,.41);
  for(let i=0;i<13;i++){
    const a=i*6.283/13;
    const lock=part(head,new T.ConeGeometry(.21,.56+(i%3)*.06,5),boss?hair:[0x3e344d,0x262338,0x342d42][i%3],.49*Math.sin(a),.56+.31*Math.cos(a),.5*Math.cos(a));
    lock.rotation.set(.2*Math.cos(a),a,Math.PI+.34);
  }
    part(head,new T.CylinderGeometry(.24,1,.34,16),0x33223b,0,1.17,0);
    part(head,new T.CylinderGeometry(1,1,.04,16),gold,0,1,0);
    part(head,new T.CylinderGeometry(.14,.21,.22,8),gold,0,1.4,0);
  }
  const collar=part(chest,new T.TorusGeometry(.41,.145,6,16),silk,0,.24,0);
  collar.rotation.x=1.52;
  const sash=part(chest,new T.CylinderGeometry(.36,.36,.13,12),red,0,-.15,0);
  sash.scale.z=.82;
  if(boss)for(const side of [-1,1])for(let i=0;i<3;i++){
    const o=part(chest,new T.BoxGeometry(.29,.115,.52),i===2?trim:ink,side*(.42+.04*i),.16-i*.095,0);
    o.rotation.z=-side*.27;o.scale.y=i===2?.36:1;
  }
  const badges=[];
  for(let i=0;i<3;i++){
    const m=part(chest,new T.OctahedronGeometry(.075),gem,(i-1)*.15,.24,-.54);
    badges.push(m);
  }
  const chain=[];
  let joint=chest;
  for(let i=0;i<9;i++){
    const n=new T.Group();joint.add(n);n.position.set(i?0:.38,i?0:.23,i?-.17:-.57);
    part(n,new T.BoxGeometry(.23-i*.009,.039,.185),i===7?trim:silk,0,0,-.085);
    chain.push(n);joint=n;
  }
  const sheath=part(chest,new T.CylinderGeometry(.053,.067,1.65,7),ink,.53,-.23,-.55);
  sheath.rotation.x=1.23;sheath.rotation.z=.16;
  part(sheath,new T.CylinderGeometry(.075,.075,.09,8),gold,0,.77,0);
  if(r.blade){
    const w=r.blade;
    w.geometry=new T.CylinderGeometry(.012,.063,1.62,5).translate(0,1.14,0);
    w.material=M(0xe1edff);w.children.filter(c=>c.isMesh).forEach(c=>c.visible=false);
    part(w,new T.CylinderGeometry(.05,.05,.71,7),ink,0,-.005,0);
    part(w,new T.CylinderGeometry(.17,.17,.048,12),gold,0,.34,0);
    for(let i=0;i<6;i++)part(w,new T.CylinderGeometry(.053,.053,.045,7),red,0,-.28+i*.105,0);
    r.edge=boss?part(w,new T.BoxGeometry(.018,1.52,.018),gem,.038,1.11,.025):moonBlade(w,r.moonLight);
  }
  const spirits=[];
  if(boss){
    const spectral=new T.MeshBasicMaterial({color:0x47fdda,transparent:true,opacity:.48,depthWrite:false});
    for(const side of [-1,1]){
      const pivot=new T.Group();pivot.position.set(side*.62,1.65,-.62);r.root.add(pivot);
      oval(pivot,spectral,side*.59,.32,0,.86,.27,.27).rotation.z=side*.46;
      const elbow=new T.Group();pivot.add(elbow);elbow.position.set(side*1.23,.61,0);
      oval(elbow,spectral,0,.68,0,.34,.85,.34);
      oval(elbow,spectral,0,1.47,0,.43,.39,.26);
      for(let j=-2;j<=2;j++)oval(elbow,spectral,j*.153,1.81-.09*Math.abs(j),.04,.095,.33,.12);
      spirits.push({pivot,elbow,side});
    }
    r.halo=part(r.root,new T.TorusGeometry(1.24,.034,6,48),gem,0,2.33,-.9);
  }
  r.costume={chain,badges,spirits,sash};
}
function animateSuit(r,phase){
  if(!r?.costume)return;
  const {chain,badges,spirits,sash}=r.costume,t=G.time;
  const power=phase?phase>1:P.state==='ult'||P.mv==='gale'&&P.state==='attack';
  const speed=phase ? .5 : Math.min(1,Math.hypot(P.vx,P.vz)/6);
  r.drape?.(t,speed);
  chain.forEach((n,i)=>{
    n.rotation.x=i===0?-.98+.83*speed:.065+.085*Math.sin(t*6-i*.75);
    n.rotation.y=i===0?-.74:.1*Math.cos(t*4-i*.64);
  });
  badges.forEach((m,i)=>m.visible=power||i<ST.shards+Number(ST.chest));
  if(r.moonLight){
    const lit=moon.charge>0||(P.mv==='spin'&&moon.boost);
    r.moonLight.color.setHex(lit?0xffb53d:0x6feaff).multiplyScalar(lit||power?2.4:1);
  }
  if(r.edge)r.edge.visible=!!r.moonLight||power||ST.shards>0;
  if(phase){
    sash.material=M(power?0x008c83:0x502548);r.halo.visible=power;
    for(const {pivot,elbow,side} of spirits){
      pivot.visible=phase===3;
      pivot.rotation.z=side*Math.sin(t*2)*.17;elbow.rotation.x=.21+.38*Math.sin(t*3+side);
    }
  }
}
function fracture(e,ph){
  if(e.rig.costume){
    for(let i=0;i<18;i++)sparks(e.x,e.y+1.5,e.z,3,.2,1,.9,5);
    for(const n of ['Knight_ArmLeft','Knight_ArmRight','Knight_Body']){
      const m=e.rig.obj.getObjectByName(n);if(m)m.material.color.setHex(ph===2?0x295063:0x137878);
    }
  }
}
function directScene(dt){
  if(heroRig?.blade)heroRig.blade.visible=G.state!=='dialog';
  if(G.state==='dialog'&&G.dlg.lines.some(l=>l[0]==='Elder Sumi')){
    heroRig.root.rotation.y=Math.atan2(4-P.x,57-P.z);
    if(heroRig.isModel){heroRig.loco(0,0);heroRig.setFlashNow(dt)}
  }
  animateSuit(heroRig,0);
  if(BOSS.e)animateSuit(BOSS.e.rig,BOSS.e.phase);
  document.body.classList.toggle('talking',G.state==='dialog');
  valleyTick(dt);
  updateCraft(dt);
}
