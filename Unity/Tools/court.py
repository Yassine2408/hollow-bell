"""Hollow Bell / practice court. Run with Blender 4.3 in background mode."""
import bpy, math, random
from pathlib import Path
from mathutils import Vector
from math import cos,sin,pi
random.seed(42)
bpy.ops.wm.read_factory_settings(use_empty=True)
out=Path(__file__).resolve().parents[1]
palette=dict(Lacquer='922f28',Cedar='46222a',Tile='242839',Brass='d7954e',Paper='ffb556',
             Stone='665e65',Ash='807577',Slate='544f5a',Leaf='354848',Bloom='dc8496',Rose='ffb1b4',Bark='432732')
groups={key:([],[]) for key in palette}
def rings(k,rows):
    vs,fs=groups[k]
    n=len(rows[0]); start=len(vs)
    for row in rows: vs.extend(row)
    fs.append(tuple(reversed(range(start,start+n))))
    for i in range(len(rows)-1):
        for j in range(n):
            a=start+i*n+j;b=start+i*n+(j+1)%n
            fs.append((a,b,b+n,a+n))
    a=start+n*(len(rows)-1)
    fs.append(tuple(range(a,a+n)))
def box(k,x,y,z,w,d,h):
    rings(k,[[(x+i*w/2,y+j*d/2,z+t*h/2) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for t in [-1,1]])
def turn(k,x,y,z,profile,n=12):
    rings(k,[[(x+r*cos(i*2*pi/n),y+r*sin(i*2*pi/n),z+h) for i in range(n)] for h,r in profile])
def limb(a,b,r):
    q=(Vector(b)-Vector(a)).to_track_quat('Z','Y')
    rings('Bark',[[Vector(c)+q@Vector((s*cos(i*pi/4),s*sin(i*pi/4),0)) for i in range(8)] for c,s in [(a,r),(b,r*.45)]])
def roof(x,y,z,w,d):
    for i in range(-10,11):
        h=z+.5*(abs(i)/10)**3
        box('Tile',x+w*i/21,y,h,w/21+.01,d,.23)
        box('Brass',x+w*i/21,y,h-.117,w/21+.01,d+.02,.033)
    box('Cedar',x,y,z-.24,w*.91,d*.76,.3)
box('Slate',0,0,-.19,24,32,.26)
for i in range(-8,8):
    for j in range(-10,10):
        box(random.choice(['Ash','Stone','Stone','Slate']),1.5*i+.75,1.6*j+.8,-.05,1.49,1.59,.1)
for s in [-1,1]:
    x=s*3.15
    turn('Lacquer',x,9,0,[(0,.34),(6,.26)])
    for z,r,k,h in [(0,.44,'Tile',.76),(.76,.39,'Brass',.09),(5.62,.4,'Cedar',.28)]:
        turn(k,x,9,z,[(0,r),(h,r)])
    for y in [-11,-5,1,7,13]:
        x=s*6
        turn('Stone',x,y,0,[(0,.49),(.22,.49),(.35,.28),(1.3,.2),(1.46,.5),(1.53,.5)],8)
        turn('Paper',x,y,1.53,[(0,.35),(.65,.35)],8)
        turn('Tile',x,y,2.18,[(0,.62),(.11,.59),(.39,.18),(.55,.08)],8)
        for a in range(4):
            box('Cedar',x+.25*(-1)**a,y+.25*(-1)**(a//2),1.86,.05,.05,.66)
    for y in [-10,0,10]:
        x=s*9
        box('Cedar',x,y,1.7,2,9.8,3.4)
        box('Paper',s*7.97,y,1.94,.08,9,1.98)
        for j in range(-8,9):box('Cedar',s*7.9,y+j*.56,1.92,.14,.07,2.19)
        for h in [1,1.8,2.9]:box('Cedar',s*7.88,y,h,.18,9.4,.08)
        for i in range(6):box('Tile',s*9,y,3.39+i*.19,4-i*.57,10,.22)
        limb((x,y,0),(x-s,y,5),.56)
        for i in range(12):
            a=i*2.4
            u=x-s+3*cos(a);v=y+3*sin(a);h=random.uniform(5.2,8.2)
            limb((x-s,y,4),(u,v,h),.23)
            turn(random.choice(['Bloom','Rose']),u,v,h,[(-.87,.6),(-.32,1.85),(.38,1.72),(.97,.6)],7)
box('Lacquer',0,9,4.56,8.5,.4,.34)
roof(0,9,6.14,10,.98)
box('Brass',0,9,5.18,.94,.46,1.42)
box('Tile',0,9,5.18,.83,.48,1.29)
turn('Brass',0,8.68,4.97,[(0,.24),(.09,.24),(.14,.18),(.39,.14),(.46,.04)])
for y in [-15,15]:
    box('Cedar',0,y,1.6,16,.5,3.2)
    roof(0,y,3.5,18,1.5)
    for x in range(-7,8,2):box('Lacquer',x,y,1.65,.25,.8,3.3)
for name,(verts,faces) in groups.items():
    if not verts: continue
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    assert not mesh.validate(),name
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=tuple((v/255)**2.2 for v in bytes.fromhex(palette[name]))+(1,)
    mesh.materials.append(mat)
    if name in ['Stone','Slate','Ash','Tile','Cedar','Lacquer']:
        bevel=obj.modifiers.new('Worn edges','BEVEL')
        bevel.width=.018
        bevel.segments=1
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Court.blend'))
bpy.ops.export_scene.fbx(filepath=str(out/'Assets/Resources/Court.fbx'),bake_anim=False,apply_unit_scale=True)
