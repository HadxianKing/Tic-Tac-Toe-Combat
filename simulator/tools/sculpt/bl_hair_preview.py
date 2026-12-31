import bpy,sys,os,pickle,numpy as np,math
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt')
argv=sys.argv[sys.argv.index('--')+1:];variant=argv[0];out=argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=96;sc.cycles.device='CPU'
try:sc.cycles.use_denoising=False
except Exception:pass
sc.render.resolution_x=360;sc.render.resolution_y=440;sc.render.film_transparent=False
sc.view_settings.view_transform='Standard';sc.view_settings.exposure=1.6
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.06,.06,.07,1);w.node_tree.nodes['Background'].inputs[1].default_value=.6
def to_bl(X):return [(x,-z,y) for x,y,z in X]   # model y-up, z-front  ->  blender z-up, -y front
def mesh(name,P,F,C=None,UV=None):
    me=bpy.data.meshes.new(name);me.from_pydata(to_bl(P),[],[tuple(map(int,f)) for f in F]);me.update()
    if C is not None:
        a=me.color_attributes.new('col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype(np.float32).ravel())
    if UV is not None:
        uv=me.uv_layers.new(name='uv');li=np.array([l.vertex_index for l in me.loops]);uv.data.foreach_set('uv',UV[li].astype(np.float32).ravel())
    ob=bpy.data.objects.new(name,me);sc.collection.objects.link(ob);
    for p in me.polygons:p.use_smooth=True
    return ob
def mat(name,rough,tex=None,alpha_tex=None,spec=.3,ss=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF']
    ca=nt.nodes.new('ShaderNodeVertexColor');ca.layer_name='col'
    b.inputs['Roughness'].default_value=rough
    for k in ('Specular IOR Level','Specular'):
        if k in b.inputs:b.inputs[k].default_value=spec
    if ss and 'Subsurface Weight' in b.inputs:b.inputs['Subsurface Weight'].default_value=ss;b.inputs['Subsurface Radius'].default_value=(.004,.002,.001)
    if tex:
        im=nt.nodes.new('ShaderNodeTexImage');im.image=bpy.data.images.load(tex);mul=nt.nodes.new('ShaderNodeMixRGB');mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1
        nt.links.new(ca.outputs['Color'],mul.inputs[1]);g=nt.nodes.new('ShaderNodeMath');g.operation='MULTIPLY';g.inputs[1].default_value=2.0
        bw=nt.nodes.new('ShaderNodeRGBToBW');nt.links.new(im.outputs['Color'],bw.inputs[0]);nt.links.new(bw.outputs[0],g.inputs[0])
        nt.links.new(g.outputs[0],mul.inputs[2]);nt.links.new(mul.outputs[0],b.inputs['Base Color']);nt.links.new(im.outputs['Alpha'],b.inputs['Alpha'])
        m.blend_method='HASHED'
    else:nt.links.new(ca.outputs['Color'],b.inputs['Base Color'])
    return m
H=np.load(WORK+'/bl_head.npz')
srgb2lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
F=H['F'];F=F[~H['braid']] if variant!='live' else F
head=mesh('head',H['P'],F,srgb2lin(H['VC']));head.data.materials.append(mat('skin',.42,spec=.45,ss=.15))
if variant!='live':
    V=pickle.load(open(WORK+'/hair_variants.pkl','rb'))[variant]
    core,cards=V[0],V[1]
    if core is not None:
        o=mesh('rope',core['P'],core['F'],srgb2lin(core['C']));o.data.materials.append(mat('rope',.62,spec=.25))
    tex=WORK+'/hair-twist.png' if variant=='B' else WORK+'/hair-frizz.png'
    o=mesh('cards',cards['P'],cards['F'],srgb2lin(cards['C']),cards['UV']);o.data.materials.append(mat('cards',.6,tex=tex,spec=.25))
def light(name,loc,energy,size=.6):
    l=bpy.data.lights.new(name,'AREA');l.energy=energy;l.size=size;o=bpy.data.objects.new(name,l);o.location=loc;sc.collection.objects.link(o)
    d=np.array([0,0,1.72])-np.array(loc);o.rotation_euler=(math.atan2(math.hypot(d[0],d[1]),-d[2]),0,math.atan2(d[1],d[0])+math.pi/2)
light('key',(.9,-1.4,2.3),900);light('fill',(-1.2,-1.0,1.8),300,1.2);light('rim',(0,1.4,2.2),500)
cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=.36;co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co
target=np.array([0,-.03,1.68])
for k,(name,az) in enumerate([('front',0),('q34',35),('side',90)]):
    a=math.radians(az);p=target+np.array([math.sin(a)*2,-math.cos(a)*2,0])
    co.location=p;co.rotation_euler=(math.pi/2,0,a)
    sc.render.filepath=f'{out}_{name}.png';bpy.ops.render.render(write_still=True)
