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

// Edge and steel share one centre line, right through the needle tip.
function moonBlade(w,light){
  const v=[],uv=[],idx=[],edge=[];
  for(let i=0;i<=36;i++){
    const t=i/36,x=.033+.172*t**3,y=.37+1.65*t;
    const half=.041*(1-.39*t)*(1-Math.max(0,(t-.9)*10)**2),h=half*.34;
    edge.push(new T.Vector3(x+half,y,.018));
    for(let j=0;j<4;j++){
      v.push(x+half*Math.cos(j*Math.PI/2),y,.018+h*Math.sin(j*Math.PI/2));uv.push(j/4,t);
      const a=i*4+j,b=i*4+(j+1)%4;
      if(i)idx.push(a-4,a,b-4,b-4,a,b);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);w.geometry=geo.toNonIndexed();w.geometry.computeVertexNormals();geo.dispose();
  const curve=new T.CatmullRomCurve3(edge);
  return mesh(new T.TubeGeometry(curve,36,.006,5,false),light,0,0,0,w,false);
}
