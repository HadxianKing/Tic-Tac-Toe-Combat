# Blender (bpy) step of the Blender version: Laplacian Deform propagates anchor moves over the whole body,
# keeping the base mesh's surface detail. Run: blender -b --python bl_laplace.py -- in.npz out.npz
import bpy,sys,numpy as np
argv=sys.argv[sys.argv.index('--')+1:];d=np.load(argv[0])
V=d['V'];F=d['F'];A=d['anchors'];T=d['targets'];iters=int(d['iters']) if 'iters' in d else 3
bpy.ops.wm.read_factory_settings(use_empty=True)
me=bpy.data.meshes.new('body');me.from_pydata(V.tolist(),[],F.tolist());me.update()
ob=bpy.data.objects.new('body',me);bpy.context.scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active=ob;ob.select_set(True)
vg=ob.vertex_groups.new(name='anchors');vg.add(A.tolist(),1.0,'REPLACE')
mod=ob.modifiers.new('lap','LAPLACIANDEFORM');mod.vertex_group='anchors';mod.iterations=iters
with bpy.context.temp_override(object=ob,active_object=ob):
    bpy.ops.object.laplaciandeform_bind(modifier='lap')
ob.shape_key_add(name='Basis');sk=ob.shape_key_add(name='move');sk.value=1.0
co=V.copy();co[A]=T
sk.data.foreach_set('co',co.ravel().astype(np.float32))
cs=ob.modifiers.new('cs','CORRECTIVE_SMOOTH');cs.iterations=int(d['smooth']) if 'smooth' in d else 8;cs.factor=.5;cs.rest_source='ORCO';cs.smooth_type='LENGTH_WEIGHTED';cs.use_pin_boundary=True
dg=bpy.context.evaluated_depsgraph_get();ev=ob.evaluated_get(dg);m2=ev.to_mesh()
out=np.zeros(len(m2.vertices)*3,np.float32);m2.vertices.foreach_get('co',out)
print('LAPLACE bound',mod.is_bind,'verts',len(m2.vertices))
np.savez(argv[1],V=out.reshape(-1,3))
