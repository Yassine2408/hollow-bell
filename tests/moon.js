// Run last, in the disposable campaign profile with the gate already open.
()=>{
  const check=(v,msg)=>{if(!v)throw Error(msg)};
  ENEMIES.length=0;
  G.lockTarget=null;G.state='play';G.arena=null;
  resetMoon();
  Object.assign(P,{state:'free',x:0,z:13,y:0,yaw:Math.PI,ki:100,vx:0,vz:0,kx:0,kz:0,
    dead:false,mv:null,buf:null,dmgMul:1,iT:0,mercy:0});
  for(const k in hit)delete hit[k];
  for(const k in keys)delete keys[k];
  const frames=n=>{for(let i=0;i<n;i++)playerUpdate(.02)};
  const press=k=>{hit[k]=true;frames(1);delete hit[k]};
  const sword=heroRig.blade,hilt=heroRig.costume.handle;
  P.combatT=0;heroRig.drape(0,0);
  check(!sword.visible&&hilt.visible,"Katana at rest");
  const target=new Enemy('monk',0,6,{hpMul:10});
  const flank=new Enemy('monk',0,10,{hpMul:10});
  G.lockTarget=target;
  press('KeyF');frames(4);press('KeyX');frames(5);
  heroRig.drape(.2,1);
  check(sword.visible&&!hilt.visible&&sword.parent===heroRig.hR,"Attack grip");
  updateTrails(.02);
  check(TR.hR.pts.some(p=>p.base&&Number.isFinite(p.base.x)),'Blade trail follows sword');
  check(P.z<9&&P.z>6&&target.hp===target.maxHp-16,'Dash distance and single strike');
  check(moon.charge>2&&moon.step>0,'Shadow Step charge');
  frames(14);check(P.mv==='spin','Buffered Moonfall');
  check(moon.fx.visible&&moon.step===0&&moon.spin>0&&moon.charge===0,'Charged sweep reset');
  check(target.hp<target.maxHp-16&&flank.hp===flank.maxHp-39,'Front and rear sweep');
  check(P.ki>=75&&P.ki<81,'Refund only once');
  frames(26);press('KeyX');check(!P.mv,'Cooldown');
  P.ki=0;press('KeyF');check(!P.mv,'Insufficient Ki');
  resetMoon();P.ki=100;G.lockTarget=null;
  COL.b.push(GATE_BOX);P.x=0;P.z=-14;P.yaw=Math.PI;
  press('KeyF');frames(25);
  check(P.z>=GATE_BOX.z1+.44&&moon.charge===0,'Sealed gate stops dash');
  check(blocksStrike(GATE_BOX,0,-3),'Gate blocks melee');
  COL.b.pop();
  P.iT=.1;TIPS.pd=0;
  check(playerHit(3,0,-20)==='dodged'&&moon.charge===3,'Perfect dodge');
  moonTick(3.1);check(!moon.charge,'Charge expiry');
  P.iT=0;P.state='block';P.blockT=0;P.yaw=Math.PI;
  check(playerHit(3,0,-20)==='parry'&&moon.charge===3,'Parry');
  return true;
}
