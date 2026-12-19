'use strict';
// Bone attachments use the same local coordinates as the knight's collar.
function lacquer(color,glint=.3){
  const m=new T.MeshPhongMaterial({color,emissive:color,emissiveIntensity:.46,
    specular:0x564358,shininess:22});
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
  const dark= lacquer(0x25203e),ink=lacquer(0x383450),shine=lacquer(0x49415d);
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
    const o=tuft(.48*Math.sin(a),.66+.18*b,.5*b-.06,.185,.45+.06*Math.cos(i*4),.17,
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
  ctx.beginPath();ctx.arc(0,0,52,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle='#ffe7a5';
  for(let i=0;i<5;i++){
    ctx.beginPath();ctx.moveTo(0,-7);ctx.quadraticCurveTo(-27,-28,0,-45);
    ctx.quadraticCurveTo(27,-28,0,-7);ctx.fill();ctx.rotate(Math.PI*.4);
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
        .23-v*(.93-.12*Math.abs(u)-billow*.48)+.05*v*wave,
        -.54+.19*u*u-.10*v-billow-.046*Math.cos(u*12+v*2+t*2));
    }
    p.needsUpdate=true;geo.computeVertexNormals();
  };
}
