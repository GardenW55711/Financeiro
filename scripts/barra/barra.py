# Barra de ouro própria, modelada do zero. Uso: python3 barra.py <quadros> <tamanho> <amostras> [só estes...]
import bpy,bmesh,math,sys
from mathutils import Vector
N,SIZE,SPP=map(int,sys.argv[1:4]); only=[int(a) for a in sys.argv[4:]] or range(N)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
# corpo: base maior que o topo, como lingote fundido
me=bpy.data.meshes.new('b'); bm=bmesh.new(); L,W,H=1.75,.80,.52; k=.13
v=[bm.verts.new((sx*(L-(k*z)),sy*(W-(k*z)),(-H if z==0 else H)*.5*1.15)) for z in(0,1) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))]
bm.faces.new(v[3::-1]); bm.faces.new(v[4:]); [bm.faces.new((v[i],v[(i+1)%4],v[4+(i+1)%4],v[4+i])) for i in range(4)]
bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bar=bpy.data.objects.new('barra',me); S.collection.objects.link(bar)
b=bar.modifiers.new('b','BEVEL'); b.width=.10; b.segments=6
for p in me.polygons: p.use_smooth=True
bar.modifiers.new('n','WEIGHTED_NORMAL')
m=bpy.data.materials.new('ouro'); m.use_nodes=True; nt=m.node_tree; P=nt.nodes['Principled BSDF']; me.materials.append(m)
P.inputs['Base Color'].default_value=(1.0,.57,.12,1); P.inputs['Metallic'].default_value=1
co=nt.nodes.new('ShaderNodeTexCoord')
# desgaste espelhado (|x|,|y| por simetria de meia-volta): usa x*y e x²-y², que não mudam na meia-volta
sep=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(co.outputs['Object'],sep.inputs[0])
def M(op,a,b):
    n=nt.nodes.new('ShaderNodeMath'); n.operation=op
    for i,x in enumerate((a,b)):
        if hasattr(x,'node'): nt.links.new(x,n.inputs[i])
        else: n.inputs[i].default_value=x
    return n.outputs[0]
X,Y,Z=sep.outputs; cb=nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(M('MULTIPLY',X,Y),cb.inputs[0]); nt.links.new(M('SUBTRACT',M('MULTIPLY',X,X),M('MULTIPLY',Y,Y)),cb.inputs[1]); nt.links.new(Z,cb.inputs[2])
def noise(sc,det):
    n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=sc; n.inputs['Detail'].default_value=det; nt.links.new(cb.outputs[0],n.inputs['Vector']); return n.outputs[0]
r=nt.nodes.new('ShaderNodeMapRange'); nt.links.new(noise(3.2,5),r.inputs[0]); r.inputs[1].default_value=.3; r.inputs[2].default_value=.7; r.inputs[3].default_value=.17; r.inputs[4].default_value=.30; nt.links.new(r.outputs[0],P.inputs['Roughness'])
bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.10; bp.inputs['Distance'].default_value=.05; nt.links.new(noise(2.6,3),bp.inputs['Height']); 
im=nt.nodes.new('ShaderNodeTexImage'); im.image=bpy.data.images.load('carimbo.png'); im.image.colorspace_settings.name='Non-Color'; im.extension='EXTEND'; im.interpolation='Cubic'
uv=nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(M('ADD',M('DIVIDE',X,3.5),.5),uv.inputs[0]); nt.links.new(M('ADD',M('DIVIDE',Y,1.6),.5),uv.inputs[1]); nt.links.new(uv.outputs[0],im.inputs[0])
alto=M('GREATER_THAN',Z,.22); hgt=M('ADD',M('MULTIPLY',im.outputs[0],alto),M('SUBTRACT',1,alto))
b3=nt.nodes.new('ShaderNodeBump'); b3.inputs['Strength'].default_value=1; b3.inputs['Distance'].default_value=.035; nt.links.new(hgt,b3.inputs['Height']); nt.links.new(bp.outputs[0],b3.inputs['Normal']); nt.links.new(b3.outputs[0],P.inputs['Normal'])
mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; nt.links.new(hgt,mx.inputs[0]); mx.inputs[6].default_value=(.62,.22,.03,1); mx.inputs[7].default_value=(1.0,.57,.12,1); nt.links.new(mx.outputs[2],P.inputs['Base Color'])
# fixa tudo numa malha só, antes de girar
bpy.context.view_layer.update(); d=bpy.context.evaluated_depsgraph_get(); novo=bpy.data.meshes.new_from_object(bar.evaluated_get(d)); velho=bar; bar=bpy.data.objects.new('barra2',novo); S.collection.objects.link(bar)
for o in list(S.collection.objects):
    if o is not bar: bpy.data.objects.remove(o)
if not novo.materials: novo.materials.append(m)
# eixo inclinado = pose diagonal
eixo=bpy.data.objects.new('e',None); S.collection.objects.link(eixo); eixo.rotation_euler=(math.radians(14),math.radians(-30),0); bar.parent=eixo
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera=cam; cam.data.lens=88; cam.location=(0,-8.6,5.0); cam.rotation_euler=(Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler()
def area(loc,size,e,col,sy=None):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.color=col; l.size=size
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new('l',l); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler()
area((-3,-3,6),3,330,(1,.86,.66),1.0); area((4,2,4),2.5,420,(.42,.36,1)); area((-5,1,-1),3,240,(.45,.25,1)); area((2,-6,1),4,80,(1,.8,.6),.6); area((0,4,6),5,120,(1,.92,.8),.8)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; wt=w.node_tree; bg=wt.nodes['Background']; tc=wt.nodes.new('ShaderNodeTexCoord'); sx=wt.nodes.new('ShaderNodeSeparateXYZ'); wt.links.new(tc.outputs['Generated'],sx.inputs[0])
rp=wt.nodes.new('ShaderNodeValToRGB'); mr=wt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; mr.inputs[2].default_value=1; wt.links.new(sx.outputs[2],mr.inputs[0]); wt.links.new(mr.outputs[0],rp.inputs[0]); wt.links.new(rp.outputs[0],bg.inputs[0])
e=rp.color_ramp.elements; e[0].position=.15; e[0].color=(.10,.05,.32,1); e[1].position=.95; e[1].color=(1.9,1.6,1.2,1); q=e.new(.5); q.color=(.16,.09,.34,1); q=e.new(.72); q.color=(.50,.34,.24,1); bg.inputs[1].default_value=1.0
S.render.engine='CYCLES'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=5; S.cycles.seed=3
S.render.resolution_x=S.render.resolution_y=SIZE; S.render.film_transparent=True; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
S.view_settings.view_transform='Standard'
try: S.view_settings.look='None'
except Exception as e: print(e)
S.render.use_persistent_data=True
for i in only:
    bar.rotation_euler=(0,0,math.pi*i/N+math.radians(20)); S.render.filepath=f'f/{i:03d}.png'; bpy.ops.render.render(write_still=True)
