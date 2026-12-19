'use strict';
// Bone attachments use the same local coordinates as the knight's collar.
function lacquer(color,glint=.3){
  const m=new T.MeshPhongMaterial({color,emissive:color,emissiveIntensity:.46,
    specular:0x30344c,shininess:22});
  m.onBeforeCompile=s=>{
    s.uniforms.edgeLight={value:glint};
    s.fragmentShader='uniform float edgeLight;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      totalEmissiveRadiance+=mix(vec3(.26,.35,.69),vec3(1.,.49,.19),
        smoothstep(-.3,.6,normal.x+normal.y))*edge*edgeLight;`);
  };
  return m;
}
function hairKnot(head){
  const dark= lacquer(0x25203e),ink=lacquer(0x2b3658),shine=lacquer(0x687da0);
  const gilt=lacquer(0xfcb351),cord=lacquer(0xc92130);
  function tuft(x,y,z,w,h,d,angle,mat){
    const g=new T.SphereGeometry(1,10,8),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const v=p.getY(i),k=.82+.35*v;
      p.setXYZ(i,p.getX(i)*k+.18*(1-v*v),v,p.getZ(i)*k);
    }
    g.computeVertexNormals();
    const o=mesh(g,mat,x,y,z,head);o.scale.set(w,h,d);o.rotation.z=angle;
    return o;
  }
  tuft(-.1,.67,-.09,.72,.59,.72,0,dark);
  for(let i=0;i<18;i++){
    const a=i*Math.PI/9,b=Math.cos(a);
    const o=tuft(.48*Math.sin(a),.68+.24*b,.5*b-.06,.185,.395+.055*Math.cos(i*4)-.08*b,.17,
      .28+.2*Math.sin(a),[dark,ink,ink,shine][i%4]);
    o.rotation.order='YXZ';o.rotation.y=a;o.rotation.x=-.26;
  }
  for(let i=0;i<7;i++){
    const a=i*2*Math.PI/7;
    tuft(Math.sin(a)*.14,1.36+.04*Math.sin(a),-.23+.14*Math.cos(a),.14,.22,.14,-.32*Math.sin(a),i%2?ink:dark);
  }
  for(const [y,r,m] of [[1.19,.2,cord],[1.15,.21,gilt],[1.23,.205,gilt]])
    mesh(new T.CylinderGeometry(r,r,m===cord?.085:.022,16),m,0,y,-.23,head);
  const pin=mesh(new T.CylinderGeometry(.022,.022,.86,8),gilt,0,1.19,-.31,head);
  pin.rotation.z=1.36;
  mesh(new T.OctahedronGeometry(.085),gilt,0,-.43,0,pin);
  const band=mesh(new T.TorusGeometry(.615,.045,6,40),cord,0,.73,-.045,head);
  band.rotation.x=1.48;band.scale.z=1.48;
  mesh(new T.OctahedronGeometry(.082),gilt,0,.79,-.69,head);
}
// A woven bell-flower crest and wave border follow the folds of the mantle.
function mantle(chest){
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,256);
  g.addColorStop(0,'#386180');g.addColorStop(.65,'#162c50');g.addColorStop(1,'#08132d');
  ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
  ctx.strokeStyle='#618fb5';ctx.lineWidth=1.6;
  for(let row=0;row<7;row++)for(let j=-1;j<7;j++)for(let r=6;r<24;r+=6){
    ctx.beginPath();ctx.arc(j*48+row%2*24,160+row*14,r,Math.PI,2*Math.PI);ctx.stroke();
  }
  ctx.strokeStyle='#ffc96d';ctx.lineWidth=6;ctx.strokeRect(4,4,248,248);
  ctx.lineWidth=2;ctx.strokeRect(12,12,232,232);
  ctx.translate(128,94);ctx.lineWidth=5;
  ctx.fillStyle='#a7f5ff';
  ctx.beginPath();ctx.arc(0,0,56,.74,5.54);ctx.arc(17,0,44,5.27,1.01,true);ctx.fill();
  ctx.fillStyle='#ffcb67';
  for(let i=0;i<4;i++){
    ctx.beginPath();ctx.moveTo(17,0);ctx.lineTo(25,-8);ctx.lineTo(17,-36);
    ctx.lineTo(9,-8);ctx.fill();ctx.translate(17,0);ctx.rotate(Math.PI/2);ctx.translate(-17,0);
  }
  const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;
  const mat=new T.MeshLambertMaterial({map:tex,emissiveMap:tex,emissive:0xaaaaaa,side:T.DoubleSide});
  const geo=new T.PlaneGeometry(1,1,22,14),p=geo.attributes.position,uv=geo.attributes.uv;
  const cloth=mesh(geo,mat,0,0,0,chest);cloth.frustumCulled=false;
  cloth.name="RenMantle";
  p.setUsage(T.DynamicDrawUsage);
  return (t,speed)=>{
    for(let i=0;i<p.count;i++){
      const u=1-uv.getX(i)*2,v=1-uv.getY(i),wave=Math.sin(t*4-v*5+u*2);
      const billow=(.1+.6*speed)*v*v;
      p.setXYZ(i,u*(.46+.145*v)+.08*wave*v*v,
        .23-v*(.91-.14*Math.abs(u)+.13*Math.sin(u*3)-billow*.48)+.05*v*wave,
        -.54+.19*u*u-.10*v-billow-.046*Math.cos(u*12+v*2+t*2));
    }
    p.needsUpdate=true;geo.computeVertexNormals();
  };
}

// The crescent and the sword edge share one charge indicator.
function moonArmor(r,head,chest,trim){
  const steel=lacquer(0x184060,.17),ink=lacquer(0x161731,.1);
  const light=new T.MeshBasicMaterial({color:0x69e7ff});
  r.moonLight=light;
  const mask=mesh(new T.SphereGeometry(1,20,10),ink,0,.17,.09,head);
  mask.scale.set(.533,.22,.522);
  for(const s of [-1,1]){
    const seam=mesh(new T.BoxGeometry(.24,.022,.03),trim,s*.119,.2,.595,head);
    seam.rotation.set(0,s*.26,s*.36,'YXZ');
    const ear=mesh(new T.OctahedronGeometry(.073),light,s*.553,.244,.09,head);
    ear.scale.y=1.6;
    for(let i=0;i<3;i++){
      const plate=mesh(new T.SphereGeometry(1,8,5),i===1?ink:steel,s*(.47+i*.053),.178-i*.108,0,chest);
      plate.scale.set(.266,.102,.33);plate.rotation.z=-s*.33;
      mesh(new T.OctahedronGeometry(.044),trim,s*(.48+i*.054),.18-i*.107,-.32,chest);
    }
    const lapel=mesh(new T.BoxGeometry(.121,.68,.075),steel,s*.145,-.075,.339,chest);
    lapel.rotation.z=-s*.54;
    const line=mesh(new T.BoxGeometry(.023,.68,.08),trim,s*.093,-.075,.346,chest);
    line.rotation.z=-s*.54;
  }
  const brooch=mesh(new T.OctahedronGeometry(.13),light,0,-.15,.41,chest);
  brooch.scale.x=.7;
  // Layered feathers on the guard shoulder.
  for(let i=0;i<4;i++){
    const feather=mesh(new T.ConeGeometry(.107,.62-i*.054,5),i%2?steel:ink,-.673,.2,-.29+i*.138,chest);
    feather.rotation.set(-.54,0,1.07+i*.14);
    mesh(new T.ConeGeometry(.039,.19,5),i===0?light:trim,0,.22,0,feather);
  }
  const crescent=mesh(new T.TorusGeometry(.132,.024,6,24,4.82),light,0,.73,.592,head);
  crescent.rotation.z=-.84;
  mesh(new T.OctahedronGeometry(.036),trim,.05,.73,.601,head);
}
function moonBlade(w,light){
  const path=new T.Shape();
  path.moveTo(-.055,.37);path.lineTo(.061,.37);
  path.quadraticCurveTo(.055,1.52,.205,2.02);
  path.lineTo(.067,1.89);path.quadraticCurveTo(-.065,1.37,-.055,.37);
  w.geometry=new T.ExtrudeGeometry(path,{depth:.035,bevelThickness:.009,bevelSize:.012,bevelSegments:1});
  w.material=lacquer(0x80a7ce,.42);
  const curve=new T.QuadraticBezierCurve3(new T.Vector3(.064,.38,.018),
    new T.Vector3(.055,1.52,.018),new T.Vector3(.205,2.02,.018));
  return mesh(new T.TubeGeometry(curve,18,.016,5,false),light,0,0,0,w,false);
}
