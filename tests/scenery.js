// Isolated checks after the victory assertions, in the disposable browser profile.
() => {
  const check=(value,label)=>{if(!value)throw Error(label)};
  const face=heroRig.obj.getObjectByName("Ren portrait");
  check(face?.visible&&face.material.map?.isTexture&&!heroRig.obj.getObjectByName("Knight_Head")&&heroRig.obj.getObjectByName("Veil").visible,"Custom portrait and hidden base head");
  for(const r of [heroRig,sumi,...craft.people.map(p=>p.rig)]){
    const head=r.obj.getObjectByName("head"),knee=r.obj.getObjectByName("lowerlegl");
    check(r.obj.getObjectByName("Crossed jacket")?.visible,"Missing tailored coat");
    for(let i=0;i<30;i++)r.tick(.016);
    check((r===heroRig?head.scale.y===1:head.scale.y>.4&&head.scale.y<.6)&&knee.position.y>.4&&knee.position.y<.55,"Retargeting drift");
  }
  for(const [x,z] of [[-26,17],[26,14],[0,38],[-67,-25]])check(roadDistance(x,z)<0,"Missing road at "+x+","+z);
  check(roadDistance(0,-56)>8,"Road through bell arena");
  const verge=craft.districts.find(d=>d.x===0&&d.z===18).group.children.find(m=>m.isInstancedMesh&&m.geometry.type==="IcosahedronGeometry");
  const plants=art.patches.find(p=>p.m===verge)?.matrix || verge.instanceMatrix.array;
  check(plants.length>0 && plants.every((v,i)=>i%16!==14 || v>-17),"Roadside plants in sanctum");
  for(const [x,z,,X,Z] of PATHS){
    for(let i=0;i<=20;i++){
      check(roadDistance(lerp(x,X,i/20),lerp(z,Z,i/20))<0,'Broken road centre');
    }
  }
  const seal=GATE.material.uniforms;
  check(!GATE.visible&&GATE2.material.uniforms.seal.value===0,'Gate after the finale');
  for(const side of ['court','grave']){
    ST.shardTaken[side]=false;
    updateWorldFx(0);
    check(seal.shards.value[side==='court'?'x':'y']===0 && seal.shards.value[side==='court'?'y':'x']===1,'Independent gate lights');
    ST.shardTaken[side]=true;
  }
  check(ST_chest.userData.opened&&ST_chest.userData.lid.rotation.x<-1.8,'Chest lid after collection');
  openReliquary(ST_chest,true);
  check(ST_chest.userData.lid.rotation.x===-1.96,'Chest restored open');
  check(memMeshes.every(m=>Math.abs(m.position.y-m.userData.restY)<.1),'Memory stone drift');
  check(art.groundAO?.isTexture&&petalPts.isInstancedMesh,'Terrain shading and dimensional petals');
  const mantle=heroRig.obj.getObjectByName('RenMantle');
  check(mantle?.parent.name==='chest','Mantle attachment');
  const pos=mantle.geometry.attributes.position;
  heroRig.drape(0,0);
  const rest=pos.getZ(pos.count-1);
  heroRig.drape(0,1);
  check(pos.getZ(pos.count-1)<rest-.4 && pos.array.every(Number.isFinite),'Running mantle');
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
  // Graphics settings must be reversible, including the instance colours.
  camera.position.set(0,4,70);
  const counts=[0,1,2,3,0].map(q=>{
    setDetail(q);selectFoliage();
    return art.patches.reduce((n,patch)=>n+patch.m.count,0);
  });
  check(counts[0]===counts[4]&&counts[0]<counts[1]&&counts[1]<counts[2]&&counts[2]<counts[3],'Foliage levels');
  setDetail(2);
  P.x=52;P.z=6;ST.shardTaken.grave=false;
  renderAtmosphere(3);
  check(art.rain.visible&&art.rainLevel>.9,'Graveyard weather');
  ST.shardTaken.grave=true;renderAtmosphere(3);
  check(art.rainLevel<.25,'Weather after recovery');
  const threat={x:52,z:5,atk:ATK.slam,state:'tele',teleT:1,t:.5,poise:20,maxPoise:40};
  ENEMIES.unshift(threat);G.lockTarget=threat;combatReadout();
  check(!$('balance').hidden && $('balance').lastElementChild.style.width==='50%','Stance gauge');
  check(!$('warning').hidden&&$('warning').classList.contains('gold'),'Dodge indicator');
  threat.atk=ATK.swipe;combatReadout();
  check(!$('warning').classList.contains('gold'),'Guard indicator');
  const savedCam=camPos.clone(),before=clearFraction;
  clearFraction=1;camPos.set(180,4,186);
  COL.b.push({x0:179,x1:181,z0:182,z1:183});
  const close=avoidWalls(180,2,180,.016).z;
  COL.b.pop();
  const release=avoidWalls(180,2,180,.016).z;
  check(close<182&&close>181&&release>close&&release<183,'Wall clearance and smooth release');
  camPos.copy(savedCam);clearFraction=before;
  return true;
}
