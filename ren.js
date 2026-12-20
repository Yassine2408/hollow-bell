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
  const skull=group(head,0,.018,.015);skull.scale.setScalar(1/.452);
  const dye=(hex,gloss=.07)=>{
    const m=lacquer(hex,gloss);
    m.specular.setHex(0x0c0e16);m.shininess=8;return m;
  };
  const ink=dye(0x101321),fold=dye(0x20283a),deep=dye(0x10203b),blue=dye(0x224366),gold=dye(0xd49748,.19);
  const white=dye(0xd5c4a0),skin=dye(0xe69866),wine=dye(0x831324),red=dye(0xc92929),jade=new T.MeshBasicMaterial({color:0x65f5ee});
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
  const hair=[dye(0x0d101d,.06),dye(0x1b2032,.08),dye(0x313951,.11),dye(0xbac4cb,.14)];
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
  for(let j=0;j<12;j++){
    const a=j*2.4,x=Math.cos(a),z=Math.sin(a);
    lock([-.068,.358,.015],[.012+.09*x,.505+.022*z,.073*z],[.119+.159*x,.437+.06*z,-.09+.137*z],.051,j%3);
  }
  for(let j=-4;j<=4;j++){
    const u=j/4;
    lock([.067,.395,-.026],[u*.145+.016,.391,.193-.07*u*u],[u*.196-.047,.227+.072*Math.sin(j*2.7+.42)-.026*u*u,.171-.071*u*u],.05,j===3?3:Math.abs(j)%2);
  }
  for(const s of [-1,1]){
    lock([.061*s,.34,.084],[.178*s,.217,.124],[.143*s,.035,.115],.043,1);
    oval(skull,skin,.138*s,.136,0,.027,.053,.031);
    line(skull,gold,.006,[s*.155,.11,.022],[s*.16,.076,.025],[s*.155,.024,.024]);
    mesh(new T.OctahedronGeometry(.018),jade,s*.155,.02,.024,skull).scale.y=1.9;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals();
  mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),0,0,0,skull);
  tailored(chest,skin,[[.13,.113,.09],[.28,.087,.091],[.395,.085,.081]]);
  for(const s of [-1,1]){
    oval(chest,deep,s*.224,.109,0,.126,.118,.138);
    oval(chest,ink,s*.178,.133,-.062,.158,.111,.126);
  }
  const coat=tailored(chest,deep,[[-.458,.192,.131],[-.318,.208,.149],[-.18,.216,.139],[-.04,.244,.156],[.099,.282,.17],[.163,.285,.137],[.219,.137,.117]],.028);
  coat.name='Crossed jacket';r.mats.push(deep);
  // Wrap jacket, braided closures, raised collar and the bell clasp.
  for(const side of [-1,1]){
    const points=side===1?[[.163,.188,.084],[.119,.117,.157],[.016,-.025,.183],[-.147,-.206,.124],[-.181,-.271,.097]]:
      [[-.145,.182,.087],[-.123,.103,.15],[-.052,.01,.168],[.009,-.042,.155]];
    line(chest,side===1?blue:fold,.048,...points);
    line(chest,side===1?white:gold,.008,...points.map(([x,y,z])=>[x-.013,y,z+.047]));
    for(let j=0;j<3;j++){
      const y=.09-j*.081;
      line(chest,fold,.013,[.26*side,y,.066],[.201*side,y-.046,.125],[.129*side,y-.072,.144]);
    }
  }
  tailored(chest,wine,[[.144,.21,.157],[.178,.235,.179],[.22,.207,.156],[.27,.163,.139]],.04);
  line(chest,red,.024,[-.179,.225,.07],[-.09,.18,.153],[.049,.169,.17],[.198,.218,.045]);
  line(chest,wine,.039,[-.181,.236,.043],[-.127,.208,.127],[.023,.165,.153],[.175,.194,.095]);
  line(chest,red,.018,[-.141,.228,.117],[.05,.208,.161],[.17,.243,.032]);
  const jewel=mesh(new T.OctahedronGeometry(.044),jade,.151,.168,.145,chest);jewel.scale.y=1.38;
  const sash=tailored(hips,red,[[.109,.233,.174],[.14,.252,.184],[.186,.22,.18],[.252,.211,.161]],.04);
  tailored(hips,ink,[[-.055,.293,.203],[.113,.246,.165],[.26,.214,.15]],.042);
  const leather=dye(0x321e22);
  ring(hips,leather,.133,.25,.192,.069);

  ring(hips,gold,.154,.252,.194,.009);
  mesh(new T.TorusGeometry(.054,.012,6,24),gold,0,.164,.199,hips);
  line(hips,wine,.024,[-.238,.186,.085],[-.135,.194,.17],[.055,.132,.195],[.201,.116,.133]);
  for(const sign of [-1,1]){
    const end=.14+sign*.031;
    line(hips,gold,.005,[.195,.18,.129],[.242,.067,.132],[end,-.096,.188]);
    ring(hips,red,-.183,.017,.019,.071).position.set(end,0,.188);
    oval(hips,gold,end,-.098,.188,.032,.037,.029);
  }
  const badges=[];
  for(let j=-1;j<=1;j++)badges.push(mesh(new T.OctahedronGeometry(.021),jade,j*.064,.165,.207,hips));
  for(const s of ['l','r']){
    const arm=bone('upperarm'+s),fore=bone('lowerarm'+s),hand=bone('hand'+s),thigh=bone('upperleg'+s),shin=bone('lowerleg'+s);
    const left=s==='l';
    tailored(arm,deep,[[-.094,.01,.01],[-.061,.104,.114],[.017,.123,.127],[.186,.101,.112],[.298,.116,.121],[.36,.072,.077]],.067);
    if(left){
      oval(arm,fold,0,.015,0,.145,.154,.15);
      for(let i=0;i<3;i++){
        const y=i*.076-.062,w=.146-i*.009;
        tailored(arm,i===1?blue:fold,[[y-.028,w*.59,w*.64],[y,w,w],[y+.079,w+.014,w+.028],[y+.09,w,w]]);
        ring(arm,gold,y+.071,w+.014,w+.03,.009);
      }
    }else ring(arm,red,.195,.121,.123,.046);
    tailored(fore,left?ink:white,[[-.045,.062,.068],[.066,.089,.083],[.19,.076,.07],[.347,.054,.057]]);
    for(let j=0;j<6;j++){
      const w=.095-.006*j;
      ring(fore,left?blue:fold,.064+j*.047,w,w,left?.025:.008).rotation.z=.055*Math.sin(j);
    }
    oval(fore,ink,0,-.013,0,.081,.094,.078);
    ring(fore,gold,.28,.073,.074,.018);
    oval(hand,ink,0,.013,0,.074,.118,.073);
    for(let i=0;i<4;i++)oval(hand,fold,(i-1.5)*.031,.073,-.044,.022,.058,.041);
    tailored(thigh,fold,[[-.11,.086,.109],[.018,.144,.148],[.148,.154,.15],[.343,.147,.151],[.431,.119,.123],[.503,.077,.077]],.08);
    tailored(shin,ink,[[-.076,.074,.077],[.016,.113,.126],[.137,.114,.109],[.353,.076,.078],[.441,.081,.086]]);
    for(let j=0;j<5;j++){
      const w=.119-.009*j;
      ring(shin,j===0?gold:j===4?wine:deep,.092+j*.067,w,w,j===0?.012:.045);
    }
    const boot=group(bone('foot'+s));boot.rotation.x=-2.374;
    tailored(boot,ink,[[-.149,.097,.204,.081],[-.089,.099,.203,.08],[-.046,.089,.17,.056],[.053,.079,.088]]);
    tailored(boot,leather,[[-.165,.095,.202,.081],[-.14,.099,.21,.08]]);
    ring(boot,fold,-.026,.094,.109,.061);
    ring(boot,leather,.014,.099,.113,.045);
    ring(boot,gold,.029,.101,.114,.009);
    line(boot,fold,.016,[-.094,-.104,.129],[0,-.023,.13],[.094,-.104,.129]);
    // Split haori panels move with each leg. Keep the inner edges clear.
    for(const [mat,from,to] of [[deep,0,1],[blue,.81,.967],[gold,.962,.981]]){
      const geo=new T.PlaneGeometry(1,1,16,10),p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        const u=p.getX(i)+.5,v=from+(.5-p.getY(i))*(to-from),a=-.33+u*2.64;
        const w=.143+.079*v+.013*Math.cos(15*u+v);
        p.setXYZ(i,(left?1:-1)*Math.sin(a)*w,-.08+v*(.51+.23*u),Math.cos(a)*(w+.023));
      }
      geo.computeVertexNormals();mat.side=T.DoubleSide;mesh(geo,mat,0,0,0,thigh);
    }
  }
  const drape=mantle(chest),cape=bone('RenMantle');
  cape.scale.set(.66,1.09,.552);
  // The mantle gathers at the shoulders, fastening behind the collar.
  line(chest,wine,.049,[-.217,.19,-.1],[-.123,.201,-.25],[0,.215,-.312],[.161,.21,-.273],[.211,.16,-.13]);
  line(chest,red,.022,[-.178,.228,-.147],[0,.262,-.312],[.19,.213,-.189]);
  for(const side of [-1,1]){
    oval(chest,gold,side*.174,.176,-.273,.029,.031,.024);
  }
  const chain=[];
  let joint=chest;
  for(let j=0;j<9;j++){
    const node=group(joint,j?0:.146,j?0:.214,j?-.138:-.158);
    const geo=new T.PlaneGeometry(.116-j*.004,.146,4,2).rotateX(Math.PI/2).translate(0,0,-.072);
    const m=j===7?gold:red;m.side=T.DoubleSide;
    mesh(geo,m,0,0,0,node);chain.push(node);joint=node;
  }
  r.costume={badges,chain,sash,spirits:[]};
  r.drape=(t,v)=>{
    drape(t,v);
    const p=cape.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),k=Math.max(0,.23-p.getY(i));
      p.setX(i,u*(.83+.32*k));
      p.setY(i,p.getY(i)-.36*u*u+.14*u);
      p.setZ(i,p.getZ(i)+u*u*.31+.044*Math.cos(u*22)*(.45+k));
    }
    p.needsUpdate=true;cape.geometry.computeVertexNormals();
    skull.rotation.y=.043*Math.sin(t*1.46)*(1-v);
    skull.rotation.x=.136+.036*Math.cos(t*2)+.08*v;
  };
  const w=r.blade;
  w.children.filter(c=>c.isMesh).forEach(m=>m.visible=false);
  w.scale.multiplyScalar(.94);
  r.tip.position.set(.205,2.02,.018);
  r.edge=moonBlade(w,jade);
  w.material=dye(0x9db1bd,.11);
  ring(w,ink,-.298,.041,.041,.637);
  for(let j=0;j<11;j++)ring(w,j%5===0?gold:wine,-.294+.055*j,.045,.045,.019);
  ring(w,gold,.29,.061,.061,.105);
  mesh(new T.TorusGeometry(.123,.017,6,12),gold,0,.32,0,w).rotation.x=1.571;
  for(let j=0;j<3;j++)mesh(new T.BoxGeometry(.238,.018,.023),ink,0,.32,0,w).rotation.y=j*Math.PI/3;
}
