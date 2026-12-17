"""TTTC original athletic humanoid B01: independent, rest-only review mesh."""
from pathlib import Path
import json, hashlib, sys
import numpy as np
from skimage.measure import marching_cubes
import trimesh

step=.008
lo=np.array([-.73,-.06,-.30]); hi=np.array([.73,1.88,.52])
x,y,z=np.ogrid[lo[0]:hi[0]:step,lo[1]:hi[1]:step,lo[2]:hi[2]:step]
def ell(c,r):
    return (np.sqrt(((x-c[0])/r[0])**2+((y-c[1])/r[1])**2+((z-c[2])/r[2])**2)-1)*min(r)
def limb(a,b,rx,rz):
    a,b=np.array(a),np.array(b); axis=b-a; L=np.linalg.norm(axis); u=axis/L
    side=np.cross(u,[0,0,1]); side/=np.linalg.norm(side); depth=np.cross(side,u)
    d=[x-a[0],y-a[1],z-a[2]]
    dot=lambda v: sum(d[i]*v[i] for i in range(3))
    t=dot(u); f=np.clip(t/L,0,1); w=rx[0]+f*(rx[1]-rx[0]); h=rz[0]+f*(rz[1]-rz[0]); cap=np.maximum(-t,np.maximum(t-L,0))
    return (np.sqrt((dot(side)/w)**2+(dot(depth)/h)**2+(cap/np.minimum(w,h))**2)-1)*np.minimum(w,h)
def join(a,b,k=.025):
    h=np.maximum(k-np.abs(a-b),0)/k
    return np.minimum(a,b)-h*h*k*.25
field=ell((0,1.30,.003),(.213,.255,.115))
def add(v,k=.025):
    global field
    field=join(field,v,k)
# Ribcage, tapered waist, pelvis, neck and simplified head.
for c,r,k in [((0,1.41,.0),(.219,.127,.104),.035),((0,1.15,.004),(.147,.172,.093),.038),((0,.99,-.007),(.159,.145,.106),.035),((0,1.53,.004),(.076,.11,.075),.035),((0,1.702,.035),(.083,.113,.090),.020),((0,1.645,.061),(.067,.064,.068),.016),((0,1.694,.117),(.023,.031,.029),.010)]: add(ell(c,r),k)
for s in [-1,1]:
    # shallow anatomical surface landmarks, not separate spheres or block abs
    for c,r,k in [((s*.092,1.40,.075),(.105,.073,.048),.028),((s*.137,1.31,-.061),(.071,.131,.047),.025),((s*.079,1.47,-.045),(.102,.055,.057),.025),((s*.079,1.701,.028),(.018,.034,.022),.009),((s*.093,.955,-.055),(.085,.104,.080),.025)]: add(ell(c,r),k)
    def p(a):return (s*a[0],a[1],a[2])
    for a,b,w,d,k in [((.190,1.455,.012),(.363,1.255,.022),(.071,.046),(.067,.043),.030),((.363,1.255,.022),(.514,1.113,.232),(.046,.029),(.047,.025),.020),((.514,1.113,.232),(.560,1.073,.306),(.031,.036),(.026,.023),.016),((.560,1.073,.306),(.581,1.040,.356),(.036,.027),(.023,.018),.012),((.100,.947,-.006),(.157,.552,.025),(.093,.056),(.090,.053),.030),((.157,.552,.025),(.214,.076,.018),(.058,.034),(.055,.030),.023)]:add(limb(p(a),p(b),w,d),k)
    add(ell(p((.190,.35,-.005)),(.052,.145,.058)),.019)
    add(ell(p((.218,.056,.085)),(.055,.056,.112)),.021)
# Flatten sole; no genital geometry. Opaque fitted shorts region in vertex colors.
field=np.maximum(field,-y)
v,f,_,_=marching_cubes(field.astype(np.float32),0,spacing=(step,)*3,allow_degenerate=False);v+=lo
mesh=trimesh.Trimesh(vertices=v,faces=f,process=True);trimesh.repair.fix_normals(mesh)
mesh.apply_translation([0,-mesh.bounds[0,1],0]);height=mesh.extents[1];mesh.apply_scale(1.81539/height)
v=mesh.vertices; colors=np.tile([158,160,163,255],(len(v),1)).astype(np.uint8); shorts=(v[:,1]>.735)&(v[:,1]<1.075)&(np.abs(v[:,0])<.25);colors[shorts]=[67,73,83,255];mesh.visual.vertex_colors=colors
out=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).with_name('hero-athletic-b01.glb');out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(mesh.export(file_type='glb'))
report=dict(version='athletic-humanoid-b01',approval='unapproved shape-only; no rig',vertices=len(mesh.vertices),triangles=len(mesh.faces),components=len(mesh.split(only_watertight=False)),watertight=bool(mesh.is_watertight),heightMetres=float(mesh.extents[1]),bounds=mesh.bounds.tolist(),bytes=out.stat().st_size,sha256=hashlib.sha256(out.read_bytes()).hexdigest())
assert report['watertight'] and report['components']==1 and abs(report['heightMetres']-1.81539)<1e-5,report
out.with_suffix('.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
