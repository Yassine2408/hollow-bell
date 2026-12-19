window.run=(x,z,n=500,act=false,combat=true)=>{
let ds=e=>Math.hypot(e.x-P.x,e.z-P.z)
for(let i=0;i<n;i++){
keys.KeyW=false
if(P.dead||G.state=='end')break
if(G.state=='dialog'){hit.KeyE=true}
if(G.state=='play'){
let e=combat&&ENEMIES.filter(e=>!e.dead&&e.awake&&ds(e)<26).sort((a,b)=>ds(a)-ds(b))[0]
let t=e||{x,z}, d=ds(t)
if(x!=null){
camYaw=Math.atan2(t.x-P.x,t.z-P.z)
keys.KeyW=d>(e?2:1.75)
if(e){
if(e.stunned&&d<3.5)hit.KeyE=true
else if(d<5&&P.fury>=100&&ST.unlockR)hit.KeyR=true
else if(d<6&&P.ki>=40&&ST.unlockQ)hit.KeyQ=true
else if(d<3.7)hit.ML=true
}else if(!keys.KeyW){if(act)hit.KeyE=true;else break}
}
}
step(.03333)
if(act&&G.state=='dialog'||G.state=='shrine')break
}
keys.KeyW=false
return [G.state,Math.round(P.x),Math.round(P.z),P.hp,ST.shards,ST.cleared,ENEMIES.filter(e=>e.awake&&!e.dead).map(e=>[e.name,e.hp]),ST.mem,ST.chest,ST.step]
}
