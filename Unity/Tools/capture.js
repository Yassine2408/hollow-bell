// Bake the live rig to a portable transform hierarchy. Reflect X for Unity.
() => {
  $('start').click();
  G.state='play'; ST.step=1;
  const r=heroRig, nodes=[], meshes=[], textures=[], ids=new Map(), maps=new Map();
  r.blade.visible=r.costume.handle.visible=true;
  r.obj.traverseVisible(n=>{
    ids.set(n,nodes.length);
    nodes.push(n);
    if(!n.isMesh)return;
    const g=n.geometry,m=n.material,a=g.attributes;
    let tex=-1;
    if(m.map && m.map.image?.toDataURL){
      if(!maps.has(m.map)){
        maps.set(m.map,textures.length);
        textures.push(m.map.image.toDataURL().split(',')[1]);
      }
      tex=maps.get(m.map);
    }
    const pos=Array.from(a.position.array,(v,i)=>i%3?v:-v);
    const idx=g.index?Array.from(g.index.array):Array.from({length:pos.length/3},(_,i)=>i);
    for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]];
    meshes.push({id:ids.get(n),pos,idx,uv:a.uv?Array.from(a.uv.array):[],
      color:'#'+m.color.getHexString(),tex,metal:m.metalness||0,rough:m.roughness??.8,side:m.side});
  });
  function pose(n){
    const p=n.position,q=n.quaternion;
    return [-p.x,p.y,p.z,q.x,-q.y,-q.z,q.w];
  }
  const parts=nodes.map((n,i)=>({name:n.name||'part'+i,parent:ids.get(n.parent)??-1,
    bind:pose(n),scale:n.scale.toArray()}));
  const clips=[];
  for(const key of ['idle','run','guard','l1','l2','l3','dodge']){
    const mv=MOVES[key],run=key==='run',guard=key==='guard';
    const duration=mv?.dur??(key==='dodge'?.5:run?r.dur('Running_A')/1.2:guard?1:r.dur('Idle'));
    const count=Math.ceil(duration*30),dt=duration/count,frames=[];
    Object.assign(P,{state:mv?'attack':key==='dodge'?'dodge':'free',mv:mv?key:null,
      spd:run?1:0,cbS:guard?1:0,combatT:guard?1:0,dodgeBack:false});
    for(let i=-14;i<=count;i++){
      P.t=Math.max(0,i)*dt;
      G.time+=dt;heroDrive(dt);r.tick(dt);r.drape(G.time,P.spd);
      if(i===-1&&(run||key==='idle'))r._a(run?'Running_A':'Idle').time=0;
      if(i>=0)frames.push(nodes.flatMap(pose));
    }
    clips.push({key,duration,hit:mv?.hit||0,reach:mv?.reach||0,damage:mv?.dmg||0,frames});
  }
  const tracks=parts.flatMap((p,i)=>clips.some(c=>c.frames.some(f=>p.bind.some((v,j)=>Math.abs(f[7*i+j]-v)>1e-5)))?[i]:[]);
  for(const c of clips){
    c.data=c.frames.flatMap(f=>tracks.flatMap(i=>f.slice(i*7,i*7+7)));
    delete c.frames;
  }
  return JSON.stringify({parts,meshes,textures,tracks,clips,blade:ids.get(r.blade),handle:ids.get(r.costume.handle),
    scale:r.body.scale.x},(k,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v);
}
