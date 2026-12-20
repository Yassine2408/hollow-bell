'use strict';
// Cooldowns advance with gameplay time. A charge is committed at the start of a spin.
const moon={step:0,spin:0,charge:0,boost:false,fx:null};
function resetMoon(){
  moon.step=moon.spin=moon.charge=0;moon.boost=false;
  if(moon.fx)moon.fx.visible=false;
}
function moonTick(dt){
  for(const key of ['step','spin','charge'])moon[key]=Math.max(0,moon[key]-dt);
  if(moon.fx?.visible){
    const m=moon.fx,u=(m.userData.age+=dt)/.36;
    m.visible=u<1;
    const radius=m.userData.radius*(1-.84*Math.pow(Math.max(0,1-u),3));
    m.scale.set(radius,1,radius);m.rotation.y+=dt*8;
    m.material.opacity=Math.max(0,1-u)*.88;
  }
}
function castMoon(key){
  const mv=MOVES[key];
  if(moon[key]>0||P.ki<mv.ki){
    toast(mv.label,moon[key]>0?Math.ceil(moon[key])+'s remaining':'Needs '+mv.ki+' Ki',650);
    return;
  }
  moon[key]=mv.cd;
  moon.boost=key==='spin'&&moon.charge>0;
  if(key==='spin')moon.charge=0;
  startMove(key);
  if(key==='step'){
    const d=P.target?Math.hypot(P.target.x-P.x,P.target.z-P.z)-1.38:mv.lunge;
    P.lungeV=clamp(d,0,mv.lunge)/mv.hit;
    ringFx(P.x,P.y,P.z,1.6,.28,0x77eaff);
    SFX.dodge();
  }else{
    SFX.bell(moon.boost?1.45:1.1);
    ringFx(P.x,P.y,P.z,1.25,.23,moon.boost?0xffbc53:0x6ffbff);
  }
}
// Sweep small steps through existing collision volumes so low FPS cannot skip a gate.
function shadowTravel(p,dt){
  const distance=p.lungeV*dt,steps=Math.ceil(distance/.18);
  for(let i=0;i<steps;i++){
    p.x+=Math.sin(p.yaw)*distance/steps;
    p.z+=Math.cos(p.yaw)*distance/steps;
    resolveMove(p,.45);
    if(i%2===0)emit(p.x,p.y+.86+.35*Math.sin(i+G.time*28),p.z,0,.45,0,.21,.39,.18,.75,1,0,-.6);
  }
}
function moonImpact(any){
  if(!moon.fx){
    const g=new T.BufferGeometry(),v=[],idx=[];
    for(let i=0;i<=80;i++){
      const a=i*Math.PI/40,s=Math.sin(a),c=Math.cos(a),y=.85+.37*Math.sin(a*2);
      const w=.16+.14*Math.cos(a*3);
      v.push(s,y,c,s*(1-w),y-.6*w,c*(1-w));
      if(i){const j=i*2;idx.push(j-2,j-1,j,j,j-1,j+1)}
    }
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);
    moon.fx=mesh(g,new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,
      blending:T.AdditiveBlending,depthWrite:false}),0,0,0,null,false);
  }
  const m=moon.fx,col=moon.boost?0xffb54d:0x55eaff;
  m.position.set(P.x,P.y,P.z);m.rotation.y=P.yaw;m.visible=true;
  m.userData.age=0;m.userData.radius=MOVES.spin.reach;m.scale.set(.7,1,.7);
  m.material.color.setHex(col);m.material.opacity=.9;
  ringFx(P.x,P.y,P.z,MOVES.spin.reach,.4,col);
  if(moon.boost&&any){
    P.ki=Math.min(P.maxKi,P.ki+15);moon.step=0;
    toast('MOONFALL','Shadow Step refreshed · +15 Ki',950);
  }
}
function moonHud(A){
  for(const key of ['step','spin']){
    const mv=MOVES[key],id='ab-'+key,cd=moon[key],ready=!cd&&P.ki>=mv.ki;
    A(id,ready?'ready':'',cd/mv.cd);
    const charged=key==='spin'&&moon.charge>0;
    $(id).classList.toggle('charged',charged);
    const shortcut=key==='step'?'F':'X';
    const label=shortcut+(cd||charged?' · '+Math.ceil(cd||moon.charge)+'s':'');
    if(setHud(id,label))$(id).firstChild.textContent=label;
  }
}
// Segment versus solid walls, including both gate states.
function blocksStrike(b,dx,dz){
  let enter=0,leave=1;
  for(const [p,v,lo,hi] of [[P.x,dx,b.x0,b.x1],[P.z,dz,b.z0,b.z1]]){
    if(Math.abs(v)<1e-6){if(p<lo||p>hi)return false;continue}
    const a=(lo-p)/v,c=(hi-p)/v;
    enter=Math.max(enter,Math.min(a,c));leave=Math.min(leave,Math.max(a,c));
  }
  return enter<=leave;
}
