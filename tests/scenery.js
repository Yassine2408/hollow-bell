// Isolated checks after the victory assertions, in the disposable browser profile.
() => {
  const check=(value,label)=>{if(!value)throw Error(label)};
  check(craft.people.length===2,'Missing residents');
  G.state='play';P.combatT=0;
  for(const p of craft.people){
    P.x=p.x+1;P.z=p.z;
    const before=p.z;
    updateCraft(.04);
    check(p.z===before && p.spot.z===p.it.z,'Resident moved during conversation');
    check(p.rig.root.position.y===surface(p.x,p.z),'Resident detached from path');
    hit.KeyE=true;interactTick();delete hit.KeyE;
    check(G.state==='dialog' && G.dlg.lines[0][0]===p.name,'Resident dialogue');
    endDialog();
  }
  const interact=id=>{
    const it=INTER.find(o=>o.id===id);
    P.x=it.x;P.z=it.z+1.4;P.y=surface(P.x,P.z);
    check(it.can(),id+' unavailable');
    hit.KeyE=true;interactTick();delete hit.KeyE;
  };
  const angle=craft.wheel.rotation.y;
  interact('prayer');updateCraft(.04);
  check(craft.wheel.rotation.y>angle,'Prayer wheel');
  interact('drum1');interact('drum-1');
  check(craft.fish.length===6,'Koi count');
  const a=craft.fish[0].fish.position.clone();
  districtMotion(G.time+1,.03);
  check(a.distanceTo(craft.fish[0].fish.position)>.2,'Koi motion');
  return true;
}
