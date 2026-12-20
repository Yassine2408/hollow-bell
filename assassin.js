'use strict';
// The mixer drives the original action clips off-scene. Ren's visible skeleton
// takes their rotations, with independent limb lengths and accessory joints.
function assassinRig(r){
  const source=r.obj,model=new T.Group(),joints={},pairs=[];
  model.name='Ren';r.body.remove(source);r.body.add(model);r.obj=model;
  r.body.scale.setScalar(.849);
  function joint(name,parent,x,y,z){
    const b=new T.Bone(),src=source.getObjectByName(name);
    b.name=name;b.position.set(x,y,z);parent.add(b);joints[name]=b;
    if(src)pairs.push([b,src]);
    return b;
  }
  const root=joint('root',model,0,0,0),hips=joint('hips',root,0,1.065,0);
  const spine=joint('spine',hips,0,.212,0),chest=joint('chest',spine,0,.393,0);
  joint('head',chest,0,.302,0);
  for(const s of ['l','r']){
    const dir=s==='l'?1:-1;
    const thigh=joint('upperleg'+s,hips,.122*dir,.114,0);
    const shin=joint('lowerleg'+s,thigh,0,.535,0);
    joint('foot'+s,shin,0,.491,0);
    const arm=joint('upperarm'+s,chest,.249*dir,.129,0);
    const elbow=joint('lowerarm'+s,arm,0,.356,0);
    const wrist=joint('wrist'+s,elbow,0,.34,0);
    const hand=joint('hand'+s,wrist,0,.074,0);
    joint('handslot'+s,hand,0,.071,-.046);
  }
  r.hR=joints.handslotr;r.hL=joints.handslotl;
  r.hR.add(r.blade);if(r.shield)r.hL.add(r.shield);
  r.armL.hd=r.hL;r.legL.ft=joints.footl;r.legR.ft=joints.footr;
  const hipDriver=source.getObjectByName("hips");
  const base=source.getObjectByName('hips').position.clone(),drive=source.getObjectByName('root');
  const pivot=new T.Vector3(0,0,1),turn=new T.Quaternion();
  r.fit=()=>{
    for(const [b,src] of pairs)b.quaternion.copy(src.quaternion);
    root.position.copy(drive.position);
    hips.position.copy(hipDriver.position).sub(base);hips.position.y+=1.065;
    const relaxed=(1-r.w1)*(1-r.cbv);
    for(const s of ['l','r']){
      const sign=s==='l'?1:-1;
      joints['upperarm'+s].quaternion.premultiply(turn.setFromAxisAngle(pivot,-sign*.472*relaxed));
    }
    chest.rotation.y-=.102*relaxed;
    joints.head.rotation.y+=.102*relaxed;
  };
  r.fit();
  sculptRen(r);
}

// Parametric cloth patches. Keep the UV grid stable as the fabric bends.
function garment(parent,mat,w,h,point){
  const g=new T.PlaneGeometry(1,1,w,h),p=g.attributes.position;
  const m=mesh(g,mat,0,0,0,parent);
  m.reshape=(time,speed)=>{
    let i=0;
    for(let row=0;row<=h;row++)for(let col=0;col<=w;col++)
      p.setXYZ(i++,...point(col/w,row/h,time,speed));
    p.needsUpdate=true;g.computeVertexNormals();
  };
  m.reshape(0,0);m.frustumCulled=false;
  return m;
}
function ashSilk(pattern,thread=false){
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d'),img=ctx.createImageData(512,512);
  let seed=5617;
  for(let i=0;i<512*512;i++){
    seed=seed*16807%2147483647;
    const n=174+seed/2147483647*62+(i%3===0?10:0)+((i>>9)%4===0?9:0);
    img.data.set([n,n,n,255],4*i);
  }
  ctx.putImageData(img,0,0);
  // Directional fibre highlights survive minification at play distance.
  for(let i=0;i<512;i++){
    ctx.fillStyle='rgba(18,12,22,'+(.17+.088*Math.sin(i*.063)+.045*Math.cos(i*.217))+')';
    ctx.fillRect(i,0,1,512);
  }
  if(thread){ctx.fillStyle='black';ctx.fillRect(0,0,512,512)}
  if(pattern){
    ctx.strokeStyle='#ffe6b3';
    for(let i=0;i<7;i++){
      ctx.beginPath();ctx.lineWidth=i===0?5:2.4;
      ctx.moveTo(50+i*12,512);ctx.bezierCurveTo(65,418-i*4,417,465,308-i*8,365);
      ctx.bezierCurveTo(126-i*4,302,405+i*7,311,365+i*3,189);ctx.stroke();
    }
    ctx.strokeStyle='#f2b685a0';ctx.lineWidth=4;ctx.strokeRect(6,4,500,501);
  }
  const tex=new T.CanvasTexture(c);tex.anisotropy=4;return tex;
}
