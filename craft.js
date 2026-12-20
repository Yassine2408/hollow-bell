'use strict';
// Batch each district separately so exploring one valley doesn't draw all of them.
const craft={districts:[],people:[],wisps:[],fish:[],ripples:[],chimes:[],embers:[],bells:[]};
function district(x,z,radius){
  const group=new T.Group(),batches={};
  scene.add(group);craft.districts.push({x,z,radius,group});
  const geo={
    timber:new T.BoxGeometry(), drum:new T.CylinderGeometry(1,1,1,12),
    taper:new T.CylinderGeometry(.62,1,1,9),bud:new T.IcosahedronGeometry(1,0),
    silk:new T.SphereGeometry(1,10,7),lit:new T.BoxGeometry(),
    hoop:new T.TorusGeometry(1,.067,5,18),pin:new T.CylinderGeometry(1,1,1,5)
  };
  function put(k,c,x,y,z,w,h,d,ry=0,rz=0,rx=0){
    const a=batches[k] ||= {colors:[],mats:[]};
    D.position.set(x,y,z);D.rotation.set(rx,ry,rz,'YXZ');D.scale.set(w,h,d);D.updateMatrix();
    a.mats.push(D.matrix.clone());a.colors.push(new T.Color(c));
  }
  function rod(c,a,b,w){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a)),size=v.length();
    const batch=batches.pin ||= {colors:[],mats:[]};
    batch.mats.push(new T.Matrix4().compose(new T.Vector3(...a).addScaledVector(v,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()),new T.Vector3(w,size,w)));
    batch.colors.push(new T.Color(c));
  }
  function finish(){
    for(const [k,a] of Object.entries(batches)){
      const lamp=k==='paper'?paperLamp():null;
      if(lamp)geo[k]=lamp.g;
      const glow=!!lamp||['silk','lit'].includes(k);
      const mat=lamp?lamp.mat:glow?new T.MeshBasicMaterial():k==='timber'?painted('wood'):M(0xffffff);
      const m=makeInst(geo[k],mat,a.mats,['timber','taper','drum'].includes(k),a.colors);
      m.receiveShadow=!glow;group.add(m);if(k==='bud'&&m.count>3000)plotFoliage(m);
    }
  }
  return {group,put,rod,finish};
}
function glowAt(parent,x,y,z,color,size){
  const s=new T.Sprite(new T.SpriteMaterial({map:SOFT,color,opacity:.46,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
  s.position.set(x,y,z);s.scale.setScalar(size);parent.add(s);return s;
}
function lanternLine(d,a,b,n,sag,hue){
  const at=t=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)-4*t*(1-t)*sag,lerp(a[2],b[2],t)];
  for(let j=0;j<n*2;j++)d.rod(0x452124,at(j/(n*2)),at((j+1)/(n*2)),.024);
  for(let j=0;j<n;j++){
    const [x,y,z]=at((j+.5)/n),c=j%3===1?0xffd27a:hue;
    d.put('paper',c,x,y-.38,z,.245,.32,.245);
    for(const dy of [-.1,-.66])d.put('drum',0x42212b,x,y+dy,z,.151,.082,.151);
    for(let k=-2;k<=2;k+=4){
      const r=.25*Math.sqrt(1-k*k*.116);
      d.put('drum',0xaa4225,x,y-.38+.107*k,z,r,.012,r);
    }
    d.put('pin',0xbd281c,x,y-.83,z,.031,.28,.031);
    d.put('pin',0x301c1b,x,y-.05,z,.019,.11,.019);
    glowAt(d.group,x,y-.38,z,c,1.55);
  }
}
function provision(d,x,z,kind){
  const y=surface(x,z);
  if(kind==='jar'){
    d.put('taper',0x476278,x,y+.35,z,.375,.65,.375);
    d.put('drum',0x28313a,x,y+.69,z,.216,.14,.216);
    for(let i=0;i<3;i++)d.put('drum',0xe9dbad,x,y+.47+i*.057,z,.29-i*.012,.021,.29-i*.012);
  }else{
    d.put('drum',0xa36433,x,y+.43,z,.387,.86,.387);
    for(const h of [.08,.21,.68,.82])d.put('drum',0x482d2a,x,y+h,z,.41,.054,.41);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      d.put('pin',0x6b3d28,x+Math.sin(a)*.385,y+.43,z+Math.cos(a)*.385,.016,.84,.016);
    }
    if(kind==='fruit')for(let i=0;i<20;i++){
      const r=.068*Math.sqrt(i);
      d.put('bud',i%3?0xff8743:0xb32326,x+Math.cos(i*2.4)*r,y+1-r*.32,z+Math.sin(i*2.4)*r,.092,.097,.092);
    }
  }
  addCircle(x,z,.38);
}
function makeResident(model,name,x,z,end,line,after){
  if(!MODELS.ok)return;
  const rig=new ModelRig(model,{height:model==='mage'?1.58:1.9,hide:['Mage_Hat','Mage_Cape','Spellbook','Spellbook_open','Barbarian_Hat','Barbarian_Cape'],outline:true,bright:.48});
  const head=rig.obj.getObjectByName('head');
  if(head){
    mesh(new T.CylinderGeometry(.1,.91,.38,18),strawHat(model==='mage'?0xffa866:0xffe8b2),0,1.08,0,head);
    mesh(new T.CylinderGeometry(.92,.92,.049,18),M(0x572424),0,.89,0,head);
  }
  mesh(new T.PlaneGeometry(1.49,1.15).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:SOFT,color:0x120919,transparent:true,opacity:.72,depthWrite:false}),0,.023,0,rig.root,false);
  tailor(rig,name);
  const person={rig,x,z,start:z,end,name,clock:0};
  const spot={x,z,r:.44};COL.c.push(spot);person.spot=spot;
  const it=addInter({id:name,x,z,r:2.2,label:()=>'Talk to '+name,can:()=>G.state==='play'&&P.combatT<=0,
    act:()=>{say([[name,ST.shards?after:line]]);}});
  person.it=it;craft.people.push(person);
  rig.root.position.set(x,surface(x,z),z);
}
function villageLife(){
  const d=district(0,58,48);
  market(d);lanternWard(d);
  blossomSprays(d,[[-5.8,56,1.18,0],[6.8,58,1.06,1],[-5,45,.96,2]]);
  for(const x of [-7.25,7.7])d.put('pin',0x602b1f,x,4.56,62,.077,1.66,.077);
  lanternLine(d,[-7.25,5.2,62],[7.7,5.2,62],9,.72,0xff5922);
  lanternLine(d,[-7,4.12,52],[7,4.12,52],7,.47,0xff6a32);
  lanternLine(d,[-3.4,5.7,46],[3.4,5.7,46],6,.62,0xee4523);
  // Paper charms and a braided cord below each lintel.
  for(const z of [46,34]){
    const s=z===46?1:.8,h=surface(0,z);
    for(let i=0;i<30;i++){
      const pos=j=>[s*(j-15)*.228,h+s*(5.62-.87*Math.sin(j*Math.PI/30)),z+.27];
      d.rod(i%2?0xe3b271:0xac6735,pos(i),pos(i+1),.073);
      if(i%4===1){
        const [x,y,v]=pos(i);
        for(let j=0;j<3;j++)d.put('timber',0xffebc3,x+(j%2)*.087,y-.16-j*.156,v,.12,.24,.023,0,j%2?-.48:.48);
      }
    }
  }
  for(const [x,z,k] of [[-5.93,64,'fruit'],[-5.48,65,'jar'],[-5.8,66,'fruit'],[6,65,'jar'],[6,66,'barrel'],[5.56,67,'jar'],[5.65,60,'fruit'],[-5.2,53,'jar']])provision(d,x,z,k);
  // Fire-side cooking frame, suspended kettle, iron rim and broth.
  const h=heightAt(0,60);
  for(let j=0;j<3;j++){
    const a=j*2.094+.6;
    d.rod(0x42241d,[Math.cos(a)*1.23,h,60+Math.sin(a)*1.23],[0,h+2.51,60],.052);
  }
  d.rod(0x171924,[0,h+2.54,60],[0,h+1.85,60],.018);
  d.put('hoop',0x292432,0,h+1.57,60,.43,.43,.4);
  d.put('drum',0x272533,0,h+1.27,60,.48,.44,.48);
  d.put('drum',0xe7904d,0,h+1.5,60,.43,.022,.43);
  d.put('drum',0x483435,0,h+1.45,60,.52,.076,.52);
  for(let i=0;i<9;i++){
    const w=glowAt(d.group,0,h+1.55,60,0xffdfb3,.72);
    w.material.opacity=.16;craft.wisps.push(w);
  }
  // Indigo dye house and hanging wash, kept off the road.
  for(const z of [61,65]){
    d.put('pin',0x4a2421,5.75,1.85,z,.055,2.8,.055);addCircle(5.75,z,.11);
  }
  d.rod(0x603527,[5.75,3.1,61],[5.75,3.1,65],.025);
  for(let i=0;i<4;i++){
    const cloth=mesh(new T.PlaneGeometry(.87,1.54,10,12).translate(0,-.77,0),dyersPrint(['#21445c','#8e3030','#b06532','#23465c'][i],i),5.75,3.1,61.45+i,d.group,false);
    cloth.rotation.y=-Math.PI/2;
  }
  d.finish();
  makeResident('barb','Toma',-3.25,65.5,62,'I keep the soup warm. My brother always comes down after the last bell.','That sound in your pack… he used to make it with two spoons.');
  makeResident('mage','Nao',3.4,61.4,65.1,'The prayer wheel at the crossroads still turns. Give it a push if you lose your way.','Past the western ruins, follow the bamboo uphill. Someone still tends the pond.');
}
function roads(){
  const d=district(0,18,97);
  for(const [x,z,,X,Z] of PATHS.slice(0,4)){
    const len=Math.hypot(X-x,Z-z),a=Math.atan2(X-x,Z-z);
    for(let i=2;i<len-2;i+=.43)for(const side of [-1,1]){
      const off=side*rr(2.7,4.1),px=x+Math.sin(a)*i+Math.cos(a)*off,pz=z+Math.cos(a)*i-Math.sin(a)*off;
      if(Math.hypot(px,pz-22)<8||Math.abs(px)>33||pz>55)continue;
      const h=surface(px,pz);
      d.put('bud',i%2>1?0x636762:0x839466,px,h,pz,.43,rr(.125,.27),.45,a);
      for(let j=0;j<7;j++){
        const u=px+rr(-.39,.39),v=pz+rr(-.34,.34),l=rr(.16,.6);
        d.put('bud',j%2?0x439453:0xa3aa52,u,h+l/2,v,.047,l*.68,.08,rr(0,6),rr(-.54,.54));
        if(j%3===0)d.put('bud',side<0?0xffcb62:0xe0b6f6,u,h+l,v,.073,.066,.08);
      }
    }
  }
  // A working bronze prayer wheel in the crossroads shrine.
  const wheel=new T.Group();d.group.add(wheel);wheel.position.set(4.4,surface(4.4,31)+1.27,31);
  mesh(new T.CylinderGeometry(.58,.58,1.35,24),M(0x986035),0,0,0,wheel);
  for(const y of [-.68,-.48,.48,.68])mesh(new T.CylinderGeometry(.62,.62,.069,24),M(0xe7ac54),0,y,0,wheel);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const seal=mesh(new T.BoxGeometry(.26,.26,.05),M(0xfac674),.58*Math.sin(a),0,.58*Math.cos(a),wheel);
    seal.rotation.set(0,a,.785,'YXZ');
  }
  const y=wheel.position.y;
  for(const s of [-1,1])d.put('timber',0x9e3626,4.4+s*.89,y,31,.19,2.8,.19);
  for(const dy of [-.87,.9])d.put('timber',0x59292a,4.4,y+dy,31,2.38,.17,.39);
  d.put('taper',0x273348,4.4,y+1.42,31,1.64,.52,.87);
  addBox(3.4,5.4,30.54,31.46);
  craft.wheel=wheel;craft.spin=0;
  addInter({id:'prayer',x:4.4,z:31,r:2.48,label:()=>'Spin the prayer wheel',can:()=>G.state==='play'&&P.combatT<=0,
    act:()=>{craft.spin=9;SFX.bell(.46);toast('THE PRAYER WHEEL',ST.shards===2?'The northern gate answers.':ST.shardTaken.court?'A low note answers from the east.':'A high note answers from the west.',2700)}});
  d.finish();
}
function buildCraft(){
  if(craft.ready)return;
  craft.ready=true;
  const seed=_seed;_seed=18492;
  villageLife();roads();monuments();hiddenSpring();
  _seed=seed;
}
function updateCraft(dt){
  const t=G.time;
  districtMotion(t,dt);
  for(const d of craft.districts)d.group.visible=Math.hypot(d.x-P.x,d.z-P.z)<d.radius||G.state==='intro';
  for(const p of craft.people){
    const dist=Math.hypot(p.x-P.x,p.z-P.z),r=p.rig;
    r.root.visible=dist<42;
    if(!r.root.visible)continue;
    const waiting=dist<2.3||G.state==='dialog'||G.state==='paused';
    if(!waiting)p.clock+=dt;
    const f=p.clock%8,back=Math.floor(p.clock/8)%2,u=sstep(0,4,f);
    const goal=lerp(p.start,p.end,back?1-u:u);
    const walking=Math.abs(goal-p.z)>.001;
    p.spot.z=p.it.z=p.z=goal;
    r.root.position.set(p.x,surface(p.x,p.z),p.z);
    r.root.rotation.y=dampAng(r.root.rotation.y,waiting?Math.atan2(P.x-p.x,P.z-p.z):walking?((back?p.start-p.end:p.end-p.start)>0?0:Math.PI):p.x>0?1.57:-1.57,6,dt);
    r.loco(walking ? .27 : 0,0);
    if(!waiting&&f>4.45&&f<5.8)r.shot('Interact',f-4.45,null,null,{rate:r.dur('Interact')/1.35});
    r.setFlashNow(dt);
  }
  craft.spin*=Math.exp(-dt*1.34);craft.wheel.rotation.y+=craft.spin*dt;
  craft.wisps.forEach((m,i)=>{
    const u=(t*.48+i/9)%1;
    m.position.set(Math.sin(4*u+i)*.16+u*u*.57,2.07+1.94*u,60+Math.cos(6*u+i)*.16);
    m.scale.setScalar(.46+u);m.material.opacity=.25*Math.sin(u*Math.PI);
  });
}

function monuments(){
  const west=district(-52,12,54),east=district(52,6,55),summit=district(0,-57,59);
  for(const s of [-1,1]){
    // Training drums sit outside the fighting ring.
    const x=-52+s*9,z=.8,h=surface(x,z);
    const tilt=s===1 ? .43 : .07;
    for(const side of [-1,1]){
      west.put('timber',0x572124,x+side*.91,h+.84,z,.19,1.9,.26,0,tilt);
      west.put('timber',0x64272b,x+side*.91,h+.16,z,.4,.27,1.78);
    }
    west.put('drum',0x9b2527,x,h+1.48,z,1,1.2,1,0,0,Math.PI/2);
    west.put('drum',0xeec897,x,h+1.48,z+.61,.97,.034,.97,0,0,Math.PI/2);
    west.put('hoop',0x482424,x,h+1.48,z+.65,.97,.97,.9);
    for(let i=0;i<16;i++){
      const a=i*.3927;
      west.put('bud',0x694128,x+.83*Math.sin(a),h+1.48+.83*Math.cos(a),z+.65,.043,.043,.035);
    }
    for(let j=0;j<3;j++){
      const a=j*2.094;
      west.put('bud',0x9a3828,x+.22*Math.sin(a),h+1.48+.22*Math.cos(a),z+.653,.14,.24,.03,0,-a+.46);
    }
    addCircle(x,z,1.12);
    addInter({id:'drum'+s,x,z,r:2.45,label:()=>'Strike the training drum',can:()=>G.state==='play'&&ST.cleared.court,
      act:()=>{tone(s<0?127:165,.9,'sine',.55,62);ringFx(x,h+.17,z,5,.89,0xffb552);addShake(.048)}});
    // A line of bronze bells beyond the edge of the arena.
    for(let j=0;j<7;j++){
      const z=-63+j*3.1,x=s*17.9;
      summit.put('timber',0x943726,x,10.65,z,.36,7.55,.36);
      summit.put('timber',0x402133,x,14.25,z,.72,.39,3.26);
      summit.put('drum',0xcb9443,x,13.85,z,.32,.31,.32);
      if(j===6)continue;
      summit.put('pin',0xb79153,x,13.34,z+1.55,.035,1.72,.035);
      summit.put('taper',0x946032,x,12.28,z+1.55,.58,.92,.58);
      summit.put('drum',0xe1a951,x,11.81,z+1.55,.63,.115,.63);
      const orb=glowAt(summit.group,x,11.6,z+1.55,0x49ffe5,2.4);
      craft.bells.push(orb);
    }
    for(let j=0;j<11;j++){
      const z=-19-j*1.94,x=s*5.15,h=heightAt(0,z);
      summit.put('timber',0x75282b,x,h+.63,z,.21,1.54,.22);
      summit.put('drum',0xf8b862,x,h+1.48,z,.18,.16,.18);
      if(j<10)for(const u of [.42,1.12])summit.rod(0xa43928,[x,h+u,z],[x,heightAt(0,z-1.94)+u,z-1.94],.086);
    }
  }
  // Stone guardians, votive candles and clusters of red lilies.
  for(let i=0;i<14;i++){
    const a=-2.42+i*.365,x=52+Math.sin(a)*16.3,z=6-Math.cos(a)*16.3,h=surface(x,z);
    east.put('taper',0x515363,x,h+.21,z,.69,.43,.69);
    east.put('taper',0x737689,x,h+.81,z,.48,.98,.48);
    east.put('bud',0x9598a2,x,h+1.62,z,.46,.51,.46);
    east.put('drum',0xb12226,x,h+1.22,z,.433,.19,.433);
    east.put('timber',0xb12226,x-.345*Math.sin(a),h+.99,z+.345*Math.cos(a),.41,.48,.071,-a);
    for(const side of [-1,1]){
      const xx=x+side*Math.cos(a)*.51-Math.sin(a)*.52,zz=z+side*Math.sin(a)*.51+Math.cos(a)*.52;
      east.put('drum',0xead1b9,xx,h+.18,zz,.086,.35,.086);
      east.put('silk',0xffb051,xx,h+.44,zz,.045,.114,.045);
    }
    addCircle(x,z,.56);
    for(let k=0;k<11;k++){
      const u=x+rr(-1.94,1.94),v=z+rr(-1.8,1.8),y=surface(u,v),l=rr(.33,.78);
      east.put('pin',0x59623b,u,y+l/2,v,.018,l,.018);
      for(let j=0;j<6;j++){
        const b=j*1.047;
        east.put('bud',j%2?0xf33925:0xda1023,u+.103*Math.sin(b),y+l,v+.103*Math.cos(b),.055,.151,.046,b,0,1.02);
      }
    }
  }
  blossomSprays(west,[[-63,1,1.35,3],[-45,-1,1.21,4],[-67,24,1.54,5],[-38,26,1.29,6]]);
  west.finish();east.finish();summit.finish();
}
function hiddenSpring(){
  const d=district(-72,-39,37);
  const water=new T.ShaderMaterial({
    uniforms:{time:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float time;
    void main(){
      float flow=v.y*28.+time*8.;
      float b=v.x+.006*sin(flow*.4+v.x*18.);
      float p=.5+.19*sin(b*79.+.63*sin(flow))+.15*sin(b*132.+flow*.28)+.13*sin(b*36.+1.3*sin(flow*.57));
      float foam=pow(p,4.)*(.5+.5*sin(flow+v.x*26.));
      vec3 c=mix(vec3(.045,.27,.32),vec3(.58,.92,.86),p*.38+foam*.54+.44*(1.-smoothstep(0.,.16,v.y)));
      gl_FragColor=vec4(c,.76+foam*.2);
      #include <encodings_fragment>
    }`
  });
  const curtain=new T.PlaneGeometry(5.6,7.9,40,18),a=curtain.attributes.position;
  for(let i=0;i<a.count;i++){
    const y=a.getY(i),x=a.getX(i);
    a.setXYZ(i,x*(1-.031*y),y,Math.sin(x*9)*.094+.038*y*y-.18*y);
  }
  mesh(curtain,water,-72,6.19,-44.31,d.group,false);craft.water=water;
  d.put('timber',0x354549,-72,5.79,-46.82,6.5,8.8,2);
  for(const s of [-1,1])for(let j=0;j<6;j++){
    d.put('bud',j%2?0x475967:0x314350,-72+s*(3.69+.29*Math.sin(j*7)),2.15+j*1.46,-44.57,1.45,1.67,1.4);
    d.put('bud',0x3e6952,-72+s*3.68,3.25+j*1.46,-44.14,1.19,.45,1.31);
  }
  const pool=mesh(new T.CylinderGeometry(3.48,3.45,.16,48),M(0x226774),-72,2.21,-42.7,d.group,false);
  pool.scale.z=.63;
  for(let i=0;i<40;i++){
    const a=i*6.283/40;
    d.put('bud',i%2?0x576963:0x3d494d,-72+3.47*Math.cos(a),2.24,-42.7+2.18*Math.sin(a),.53,rr(.17,.48),.39);
  }
  for(let i=0;i<6;i++){
    const fish=new T.Group();d.group.add(fish);
    const body=mesh(new T.SphereGeometry(.105,9,6),M(i%2?0xf87827:0xffedc1),0,0,0,fish,false);
    body.scale.set(1,.55,2.7);
    for(const z of [-.14,.086])mesh(new T.SphereGeometry(.076,7,5),M(i%2?0xffebbb:0xd93620),0,.019,z,fish,false);
    const tail=mesh(new T.ConeGeometry(.118,.24,6),M(0xf08238),0,0,-.31,fish,false);
    tail.rotation.x=Math.PI/2;tail.scale.z=.22;craft.fish.push({fish,tail});
  }
  for(let i=0;i<14;i++){
    const m=mesh(new T.RingGeometry(.94,1,20).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xe1fffa,transparent:true,depthWrite:false}),-74.3+(i%7)*.77,2.36,-43.26,d.group,false);
    craft.ripples.push(m);
  }
  d.finish();
}
function districtMotion(t,dt){
  const phase=BOSS.e?.phase||1;
  craft.bells.forEach((m,i)=>{
    m.material.opacity=ST.bossDead ? .06 : .15+phase*.15+.09*Math.sin(t*phase*2+i);
    m.material.color.setHex(phase===3?0xff6727:0x66ffe6);
  });
  for(const {m} of valley.lights){
    m.material.color.setHex(ST.shardTaken.grave?0xffc363:0x56ffec);
    if(ST.shardTaken.grave)m.position.y+=.8;
  }
  craft.water.uniforms.time.value=t;
  craft.fish.forEach(({fish,tail},i)=>{
    const r=.85+i*.31,a=t*(.58-i*.048)+i*2.4;
    fish.position.set(-72+r*Math.sin(a),2.315,-42.37+r*.46*Math.cos(a));
    fish.rotation.y=Math.atan2(Math.cos(a),-.46*Math.sin(a));tail.rotation.y=.52*Math.sin(8*t+i);
  });
  craft.ripples.forEach((m,i)=>{
    const k=(t*.9+i*.367)%1;m.scale.set(k*.81,1,k*.39);m.material.opacity=.66*(1-k);
  });
}

// Flat-folded, five-petal blossoms. One instanced draw per flowering grove.
function blossomSprays(d,trees){
  const vertices=[];
  for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5;
    for(const [x,y,z] of [[0,0,0],[-.38,.17,.6],[0,.27,1],[0,0,0],[0,.27,1],[.38,.17,.6]]){
      vertices.push(Math.cos(a)*x+Math.sin(a)*z,y,Math.cos(a)*z-Math.sin(a)*x);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();
  const mats=[],colors=[];
  for(const [x,z,s,id] of trees){
    const y=surface(x,z)+2.2*s;
    for(let j=0;j<7;j++){
      const a=j*2.4+id,dist=j===6 ? .38 : 1.6+.56*Math.cos(j*21+id);
      const cx=x+Math.cos(a)*dist*s,cz=z+Math.sin(a)*dist*s,cy=y+s*(j===6?3:1.92+.52*Math.sin(id+j*6.9));
      for(let i=0;i<72;i++){
        const b=rr(0,6.283),l=rr(-1,1),r=s*Math.sqrt(1-l*l)*rr(1.34,1.71),q=s*rr(.085,.23);
        D.position.set(cx+Math.cos(b)*r,cy+l*.79*s,cz+Math.sin(b)*r);
        D.scale.setScalar(q);D.rotation.set(rr(0,3.14),b,rr(0,3.14));D.updateMatrix();
        mats.push(D.matrix.clone());colors.push(new T.Color([0xffbbca,0xff8d9d,0xffe5da,0xe47399][i%4]));
      }
    }
  }
  const mat=swayMat(.19,T.DoubleSide);mat.emissive.setHex(0x512535);
  d.group.add(makeInst(g,mat,mats,false,colors));
}
