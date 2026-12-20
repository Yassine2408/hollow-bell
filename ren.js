'use strict';
// Ren's head uses a front projection for the painted features. The UV seam
// falls under the hair at the back. Model units are in the skeleton's space.
function renFace(){
  const c=document.createElement('canvas');c.width=c.height=768;
  const g=c.getContext('2d');g.scale(1.5,1.5);
  const gradient=g.createLinearGradient(0,0,0,512);
  for(const [t,col] of [[0,'#734237'],[.35,'#be7b5b'],[.5,'#f3ae7d'],[.69,'#ffcc9b'],[1,'#d28461']])gradient.addColorStop(t,col);
  g.fillStyle=gradient;g.fillRect(0,0,512,512);
  function poly(col,...p){
    g.fillStyle=col;g.beginPath();
    for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
    g.closePath();g.fill();
  }
  const black='#1c1421';
  for(const side of [-1,1]){
    g.save();g.translate(256,0);g.scale(side,1);
    poly('#79353655',26,225,161,170,188,248,152,280,53,272);
    poly('#f9ead8',33,248,124,221,154,224,123,259,77,268,45,260);
    g.save();g.clip();
    const iris=g.createLinearGradient(0,223,0,267);
    iris.addColorStop(0,'#4a1d17');iris.addColorStop(.72,'#f08822');iris.addColorStop(1,'#ffef77');
    for(const [x,y,r,col] of [[83,241,26,black],[83,241,21,iris],[83,241,10,black],[73,233,5,'#ffffff']]){
      g.beginPath();g.arc(x,y,r,0,6.29);g.fillStyle=col;g.fill();
    }
    g.restore();
    poly(black,31,250,64,230,132,211,165,210,149,221,171,220,137,235,143,224,87,235);
    poly('#46252a',78,268,118,259,141,241,122,263);
    poly(black,21,222,40,208,131,172,179,184,130,185,49,222);
    if(side===1){
      poly('#a84a38',145,165,137,205,141,211,123,291,128,289,151,162);
      poly('#ffe4b7',131,280,140,247,136,275);
    }
    g.restore();
  }
  poly('#b66d50',251,260,241,323,262,331,273,324,257,318);
  poly('#ffe5bb',256,286,254,314,264,317);
  poly('#653638',196,378,227,370,267,371,306,365,314,368,265,377,219,376);
  poly('#bd765b',228,390,270,388,251,397);
  const map=new T.CanvasTexture(c);map.encoding=T.sRGBEncoding;map.anisotropy=8;
  return new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0x8f776b,side:T.DoubleSide});
}
function sculptRen(r){
  const bone=n=>r.obj.getObjectByName(n),head=bone('head'),chest=bone('chest'),hips=bone('hips');
  const group=(p,x=0,y=0,z=0)=>{const a=new T.Group();p.add(a);a.position.set(x,y,z);return a};
  const skull=group(head,0,.0,.015);skull.scale.setScalar(.778);
  const dye=(hex,gloss=.07)=>{
    const m=lacquer(hex,gloss);
    m.specular.setHex(0x0c0e16);m.shininess=8;return m;
  };
  const weave=ashSilk(false),smoke=ashSilk(true);
  const fabric=hex=>{
    const m=dye(hex,.042);m.map=weave;m.side=T.DoubleSide;m.emissiveIntensity=.36;return m;
  };
  const ink=fabric(0x18161f),fold=fabric(0x4b4142),deep=fabric(0x333039),wool=fabric(0x564a47);
  const lining=fabric(0x612629),wine=fabric(0x732627),leather=fabric(0x432e2b);
  const hem=fabric(0x41383a);hem.map=smoke;
  hem.emissiveMap=ashSilk(true,true);hem.emissive.setHex(0xaa7547);hem.emissiveIntensity=.43;
  const skin=dye(0xc78c67),gold=dye(0x996330,.14),steel=dye(0x39363a,.1);
  gold.specular.setHex(0xb38248);gold.shininess=24;gold.emissiveIntensity=.14;
  const jade=new T.MeshBasicMaterial({color:0x65f5ee});
  r.moonLight=jade;
  const oval=(p,m,x,y,z,a,b,c)=>{const o=mesh(new T.SphereGeometry(1,14,10),m,x,y,z,p);o.scale.set(a,b,c);return o};
  const line=(p,m,width,...pts)=>mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q))),10,width,6,false),m,0,0,0,p);
  const ring=(p,m,y,w,d,h)=>tailored(p,m,[[y,w,d],[y+h,w,d]]);
  const face=tailored(skull,renFace(),[[0,.014,.025,.087],[.026,.064,.069,.066],[.085,.111,.118,.023],[.154,.139,.146,.006],[.206,.141,.155],[.284,.142,.15],[.35,.117,.12],[.39,.034,.044]],0,64);
  face.name='Ren portrait';
  const {position,uv}=face.geometry.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    uv.setXY(i,z<0?.01:.5+x/.285,y/.39);
    if(z>0)position.setZ(i,z+.025*Math.exp(-x*x*1800-(y-.143)**2*460));
  }
  face.geometry.computeVertexNormals();
  const mask=garment(skull,ink,32,12,(u,v)=>{
    const a=(u-.5)*3.46,k=Math.cos(a),nose=Math.max(0,k)**14;
    return [(.15-.103*v**2)*Math.sin(a),.158+.02*nose-.178*v+.082*(1-k)*v,
            (.158-.084*v*v)*k+.038*nose*(1-v)+.058*v+.007*Math.sin(13*v)*v];
  });
  mask.name='Veil';
  line(skull,fold,.004,[0,.174,.21],[0,.103,.19],[0,.04,.161],[0,-.012,.135]);
  const hair=[dye(0x100f14,.035),dye(0x211d22,.045),dye(0x343036,.06)];
  oval(skull,hair[0],0,.266,-.032,.173,.169,.181);
  // Curved, tapered locks share a single vertex-coloured mesh.
  const verts=[],rgb=[],idx=[];
  function lock(a,b,c,w,shade){
    const start=verts.length/3,A=new T.Vector3(...a),B=new T.Vector3(...b),C=new T.Vector3(...c);
    const curve=new T.QuadraticBezierCurve3(A,B,C);
    const side=new T.Vector3().crossVectors(C.clone().sub(A),new T.Vector3(b[0],b[1]-.245,b[2])).normalize();
    for(let j=0;j<=6;j++){
      const t=j/6,p=curve.getPoint(t),h=w*(.64+.4*Math.sin(t*4))*(1-t**2)+.0004;
      const axis=new T.Vector3().crossVectors(side,curve.getTangent(t)).normalize();
      for(let k=0;k<6;k++){
        const ang=k*Math.PI/3,q=p.clone().addScaledVector(side,h*Math.cos(ang)).addScaledVector(axis,.59*h*Math.sin(ang));
        verts.push(...q.toArray());rgb.push(...hair[shade].color.clone().multiplyScalar(.72+.32*Math.sin(t*4)+.09*(k%3)).toArray());
        if(j){const f=start+j*6+k,g=start+j*6+(k+1)%6;idx.push(f-6,g-6,g,f-6,g,f)}
      }
    }
  }
  for(let j=0;j<19;j++){
    const a=.92+4.42*j/18,x=Math.sin(a),z=Math.cos(a);
    lock([x*.075,.381,z*.07],[x*.221,.269,z*.22-.026],[x*(.165+.025*Math.sin(j*3)),.07+.08*Math.sin(j*2.6),z*.195-.065],.059,j%3===0?2:1);
    lock([0,.39,0],[x*.17,.396,z*.16],[x*(.21+.033*Math.sin(j)),.252+.073*Math.sin(j*4),z*.228-.05],.067,j%2);
  }
  // Overlapping nape locks keep the silhouette intact from the chase camera.
  oval(skull,hair[0],0,.164,-.096,.148,.155,.117);
  for(let j=-5;j<=5;j++){
    const u=j/5;
    lock([.09*u,.32,-.13],[.156*u,.139,-.249+.107*u*u],
      [.17*u-.026,.002+.044*Math.cos(j*3),-.179+.092*u*u],.046,j%2?1:2);
  }
  for(let j=0;j<11;j++){
    const u=j/10;
    lock([.071,.387,-.094],[.017-.17*u,.458-.107*u,.151+.115*u],
      [-.195+.194*u,.084+.153*u+.057*Math.sin(j*3),.119+.094*u],.051,j%3);
  }
  for(let j=0;j<7;j++){
    const u=j/6;
    lock([.05,.408,-.03],[.171,.39-.084*u,.116],[.174+.05*u,.146+.16*u,-.118*u],.044,j%2);
  }
  for(const s of [-1,1]){
    lock([.061*s,.34,.084],[.178*s,.217,.124],[.143*s,.035,.115],.031,1);
    oval(skull,skin,.138*s,.136,0,.026,.048,.024);
  }
  const tail=new T.Bone();tail.name='Hair tie';tail.position.set(.003,.364,-.158);skull.add(tail);
  for(let j=0;j<9;j++){
    const a=j*2.4,x=Math.cos(a),y=Math.sin(a);
    garment(tail,hair[j%3],7,10,(u,v)=>{
      const width=.05*(1-v**2),q=u*6.283;
      return [x*.097*Math.sin(v*2.1)+width*Math.cos(q)+.166*v+.054*Math.sin(v*5+x),
              .11*Math.sin(4.5*v)+y*.114*v+width*Math.sin(q)-v*v*(.147+x*.065),
              -v*(.318+.054*x)];
    });
  }
  for(let j=0;j<4;j++)mesh(new T.TorusGeometry(.072,.013,6,18),j===2?leather:wine,0,j*.009,-.01-j*.009,tail).rotation.x=.82;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals();
  mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),0,0,0,skull);
  tailored(chest,skin,[[.13,.107,.09],[.28,.076,.078],[.37,.067,.068]]);
  for(const s of [-1,1]){
    oval(chest,deep,s*.224,.109,0,.126,.118,.138);
    oval(chest,ink,s*.178,.133,-.062,.158,.111,.126);
  }
  const coat=tailored(chest,deep,[[-.458,.192,.131],[-.318,.208,.149],[-.18,.216,.139],[-.04,.244,.156],[.099,.282,.17],[.163,.285,.137],[.219,.137,.117]],.028);
  coat.name='Crossed jacket';r.mats.push(deep);
  // Overlapping lapels sit flush against the jacket, underneath the cowl.
  for(const side of [-1,1]){
    garment(chest,side===1?fold:ink,8,18,(u,v)=>{
      const x=side*(.103-.291*v+.124*(u-.5));
      return [x,.158-.48*v+.053*(u-.5),.172-.066*v**3-1.02*x*x+.005*Math.sin(u*10)+(side===1?.013:0)];
    });
  }
  for(let j=0;j<3;j++){
    const o=tailored(chest,j===1?fold:deep,[[.11,.155,.14,-.038],[.208,.239,.194,-.047],[.302,.221,.186,-.062],[.32,.182,.149,-.05]],.061);
    o.rotation.x=.21;o.rotation.z=.264-j*.21;o.position.set(0,-j*.036,.004);
  }
  // The torn half-mantle crosses the right clavicle over the sleeve.
  for(let j=0;j<2;j++)garment(chest,j?fold:wool,22,14,(u,v)=>{
    const x=-.077-.229*u-.148*v+.031*Math.sin(4*u+v);
    return [x,.199-.069*u-v*(.228+.254*u+.052*Math.sin(u*27)+.021*Math.sin(u*70)-.114*j),
      .178+.04*Math.sin(4*v)+.018*Math.cos(17*u+v*4)-.056*u+.037*j];
  });
  // Folded travelling hood with a gathered seam around the outside.
  const hood=garment(chest,deep,28,14,(u,v)=>{
    const a=(u-.5)*2.9,s=Math.cos(a);
    return [.244*Math.sin(a)*(1-v*.53),.291-.386*v+.104*v*(1-s)+.02*Math.cos(a*6),
      -.196*s-.064-.096*Math.sin(v*3.14)-.022*Math.cos(a*9+v*4)];
  });
  hood.name='Folded hood';
  const mantle=garment(chest,wool,26,18,(u,v,t,speed)=>{
    const edge=.037*Math.sin(31*u)+.019*Math.cos(89*u);
    const y=.156+.061*u-v*(.307+.216*u+edge);
    return [-.033-.351*u-v*(.09+.171*u)-.04*v*Math.sin(t*3),y+.21*v*speed,
      -.311+.126*u*u+.022*Math.sin(17*u+4*v)-v*(.066+.46*speed)+.035*v*Math.sin(5*t-4*v)];
  });
  mantle.name='RenMantle';
  garment(chest,fold,24,11,(u,v)=>[
    -.04-.364*u-.171*v,.155+.034*u-v*(.152+.166*u+.04*Math.sin(24*u)),
    -.326+.11*u*u+.023*Math.cos(18*u)-.05*v]);
  const clasp=mesh(new T.TorusGeometry(.059,.012,8,32,5.58),gold,-.06,.138,-.369,chest);clasp.rotation.z=-1.2;
  for(const sign of [-1,1])line(chest,leather,.022,[-.06,.128,-.296],[.116*sign,-.035,-.189],[.19*sign,-.245,-.109]);
  tailored(hips,deep,[[-.13,.265,.2],[.1,.239,.169],[.284,.204,.158]],.056);
  const sash=ring(hips,lining,.104,.238,.188,.163);
  for(let j=0;j<5;j++){
    const belt=ring(hips,[leather,wine,fold,lining,leather][j],-.024,.247,.196,.046);
    belt.position.y=.117+j*.028;belt.rotation.z=(j%2?1:-1)*(.13+j*.021);
  }
  oval(hips,wine,-.17,.148,.159,.071,.061,.044);
  line(hips,leather,.018,[-.212,.192,.133],[-.142,.154,.174],[.032,.109,.201],[.204,.104,.14]);
  line(hips,wine,.013,[-.218,.121,.131],[-.132,.155,.18],[.047,.175,.197],[.185,.203,.138]);
  const bell=new T.Bone();bell.name='Cracked bell';hips.add(bell);bell.scale.setScalar(.79);bell.position.set(-.172,.158,.196);
  line(bell,leather,.009,[0,0,0],[.022,-.058,.021],[.028,-.11,.049]);
  const bronze=tailored(bell,gold,[[-.237,.064,.064],[-.218,.056,.056],[-.147,.049,.049],[-.124,.027,.027],[-.12,.004,.004]]);
  bronze.position.set(.028,0,.049);
  ring(bronze,gold,-.234,.069,.069,.012);
  line(bronze,ink,.004,[0,-.238,.068],[.012,-.198,.058],[-.002,-.185,.056],[.012,-.16,.052]);
  const badges=[];
  for(let j=0;j<3;j++)badges.push(oval(bronze,jade,(j-1)*.018,-.17,.054,.006,.009,.006));
  const chain=[];
  let prev=hips;
  for(let i=0;i<9;i++){
    const joint=new T.Bone();joint.name='Sash '+i;prev.add(joint);
    joint.position.set(i?0:-.185,i?-.096:.14,i?0:.184);
    garment(joint,i%3===0?lining:wine,7,3,(u,v)=>[(u-.5)*(.115-i*.005),-.103*v,.014*Math.sin(9*u)]);
    chain.push(joint);prev=joint;
  }
  const panels=[];
  const fragment=garment(hips,wine,8,15,(u,v,t,speed)=>[
    -.177-.051*u-v*.194+.02*v*Math.sin(t*4),
    .148-v*(.63+.045*Math.cos(19*u))+.134*speed*v,
    .16+.095*v+.032*Math.cos(8*u)-.41*v*v*speed]);
  panels.push(fragment);
  for(const s of ['l','r']){
    const left=s==='l',sign=left?1:-1,arm=bone('upperarm'+s),fore=bone('lowerarm'+s),hand=bone('hand'+s);
    const thigh=bone('upperleg'+s),shin=bone('lowerleg'+s);
    tailored(arm,deep,[[-.102,.033,.039],[-.066,.111,.116],[.047,.119,.129],[.196,.119,.124],[.28,.126,.13],[.302,.111,.128],[.347,.127,.139],[.39,.069,.073]],.068);
    if(left){
      oval(arm,steel,0,.009,0,.142,.131,.149);
      for(let j=0;j<4;j++){
        const y=-.089+j*.064,w=.129+.017*Math.sin(j);
        tailored(arm,steel,[[y,w*.89,w*.9],[y+.064,w+.011,w+.021],[y+.078,w,w]]);
        ring(arm,leather,y+.061,w+.014,w+.024,.012);
        for(const a of [-.78,.12,1.1,2.12,3.04,4.13])oval(arm,gold,Math.cos(a)*(w+.008),y+.052,Math.sin(a)*(w+.017),.008,.008,.008);
      }
    }
    tailored(fore,leather,[[-.038,.071,.077],[.07,.089,.085],[.21,.074,.071],[.364,.058,.057]]);
    for(let j=0;j<8;j++){
      const w=.095-j*.0044,wrap=ring(fore,j%3?fold:ink,-.028,w,w,.052);
      wrap.position.y=.05+j*.04;wrap.rotation.z=.17*Math.sin(j*5);
    }
    oval(hand,ink,0,.001,0,.062,.103,.06);
    for(let i=0;i<4;i++)oval(hand,skin,(i-1.5)*.029,.08,-.023,.017,.041,.018);
    tailored(thigh,ink,[[-.078,.109,.116],[.11,.144,.157],[.388,.134,.144],[.497,.134,.139],[.554,.086,.085]],.066);
    tailored(shin,ink,[[-.068,.081,.079],[.005,.12,.123],[.13,.106,.107],[.39,.071,.072],[.502,.075,.078]],.043);
    for(let j=0;j<9;j++){
      const w=.118-.005*j,wrap=ring(shin,j%2?fold:leather,-.034,w,w,.064);
      wrap.position.y=.079+j*.046;wrap.rotation.z=.26*Math.sin(j*2.7);
    }
    for(let j=0;j<3;j++){
      const b=ring(shin,leather,-.009,.116-.014*j,.115-.014*j,.018);
      b.position.y=.14+j*.137;b.rotation.z=-.45;
    }
    const boot=group(bone('foot'+s));boot.rotation.x=-2.374;
    tailored(boot,ink,[[-.15,.089,.191,.075],[-.088,.091,.194,.073],[-.043,.086,.161,.052],[.051,.075,.074]]);
    tailored(boot,leather,[[-.161,.088,.188,.075],[-.139,.094,.195,.075]]);
    line(boot,fold,.011,[-.085,-.106,.122],[0,-.014,.092],[.086,-.106,.122]);
    // Split coat panels over dark lining, with movement driven by each thigh.
    for(const inner of [true,false]){
      const panel=garment(thigh,inner?lining:hem,24,17,(u,v,t,speed)=>{
        const a=-.82+u*3.43+.23*v*v,pleat=.024*Math.cos(22*u-1.8*v);
        const rad=.16+.12*v+pleat+(inner?-.014:.009);
        const length=.568+.342*Math.sin(u*2.44)+.097*(1-sign)/2-.047*inner;
        return [sign*Math.sin(a)*rad,-.077+v*length-.079*speed*v*v,
          Math.cos(a)*(rad+.03)-v*v*(.063+speed*.226+.038*Math.cos(t*4+6*u))];
      });
      panels.push(panel);
    }
  }
  // A sheathed sword at the left hip and the real blade in the attack socket.
  function hilt(parent){
    ring(parent,ink,-.294,.038,.038,.644);
    for(let i=0;i<11;i++)ring(parent,i===0?gold:leather,-.297+i*.055,.041,.041,.021);
    ring(parent,gold,.299,.052,.052,.087);
    mesh(new T.TorusGeometry(.105,.013,6,18),gold,0,.319,0,parent).rotation.x=1.571;
    for(let j=0;j<3;j++)mesh(new T.BoxGeometry(.202,.019,.023),steel,0,.32,0,parent).rotation.y=j*Math.PI/3;
  }
  const w=r.blade;
  w.children.filter(m=>m.isMesh).forEach(m=>m.visible=false);
  w.scale.multiplyScalar(.81);
  r.tip.position.set(.205,2.02,.018);r.edge=moonBlade(w,jade);w.material=dye(0xb9bcb8,.12);
  hilt(w);
  const scabbard=group(hips,.28,.131,.126);
  scabbard.rotation.set(-2.18,.117,-.13);
  const handle=group(scabbard,0,-.25,0);handle.scale.setScalar(.74);hilt(handle);
  tailored(scabbard,ink,[[0,.045,.046],[.89,.042,.04],[1.12,.033,.029],[1.14,.006,.006]]);
  for(const y of [0,.054,1.077])ring(scabbard,gold,y,.046,.045,.021);
  r.costume={chain,badges,sash,spirits:[],handle};
  let lastPose=-1,lastSpeed=-1;
  r.drape=(t,v)=>{
    const updateCloth=lastSpeed!==v||Math.abs(t-lastPose)>.016;
    const drawn=P.combatT>0||!!G.lockTarget||['attack','block','ult'].includes(P.state);
    w.visible=drawn;handle.visible=!drawn;
    bell.rotation.x=-.17-.35*v+.13*Math.sin(6*t);bell.rotation.z=.074*Math.sin(5*t);
    tail.rotation.x=-.31+.09*Math.sin(4*t)+.35*v;tail.rotation.y=.11*Math.cos(3*t);
    skull.rotation.set(.179+.023*Math.cos(2*t)+.075*v,.046*Math.sin(t*1.41)*(1-v),0);
    chain.forEach((n,i)=>n.rotation.set(i?.066*Math.sin(7*t-i*.63):-.2+v*1.23,0,i?.053*Math.cos(5*t-i*.44):-.38));
    if(updateCloth){
      lastPose=t;lastSpeed=v;
      mantle.reshape(t,v);for(const panel of panels)panel.reshape(t,v);
    }
  };
  r.drape(0,0);
}
