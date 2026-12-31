"""LOOK-021 face and skin texture coordinates for Model A (MakeHuman HM08, CC0).
Model A's body is MakeHuman's CC0 base mesh with three pinned macro targets, but its builder dropped
MakeHuman's own texture layout. This finds each Model A vertex's MakeHuman vertex (exact positions after
the same targets) and writes public/models/avatar001-hero/face-uv.bin: for vertices 0..13629, four uint16
values per vertex (u, v, skin weight, eye weight), each 0..65535 for 0..1. Skin weight is 0 on texture seams
so the shader fades the detail there. Eye vertices get coordinates into MakeHuman's CC0 brown eye texture,
which is saved beside it as eye-brown.jpg. Inputs are downloaded from the pinned MakeHuman commit."""
import json,struct,hashlib,pathlib,urllib.request,collections,io
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image
MH='https://raw.githubusercontent.com/makehumancommunity/makehuman/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/'
here=pathlib.Path(__file__).resolve().parent.parent;out=here/'public'/'models'/'avatar001-hero';N=13630
def sm(a,b,x):
 t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)
def get(p):
 with urllib.request.urlopen(MH+p,timeout=120) as r:return r.read()
def glb(path):
 b=path.read_bytes();n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n]);off=20+n+8
 p=g['meshes'][0]['primitives'][0];a=g['accessors'][p['attributes']['POSITION']];v=g['bufferViews'][a['bufferView']]
 return np.frombuffer(b,np.float32,a['count']*3,off+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3).astype(np.float64)
def nor(path):
 b=path.read_bytes();n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n]);off=20+n+8
 p=g['meshes'][0]['primitives'][0];a=g['accessors'][p['attributes']['NORMAL']];v=g['bufferViews'][a['bufferView']]
 return np.frombuffer(b,np.float32,a['count']*3,off+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3).astype(np.float64)
P=glb(out/'hero-anatomy.glb')[:N];NO=nor(out/'hero-anatomy.glb')[:N]
obj=get('3dobjs/base.obj').decode();V=[];VT=[];F=[];cur=None
for l in obj.splitlines():
 if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
 elif l.startswith('vt '):VT.append([float(x) for x in l.split()[1:3]])
 elif l.startswith('g '):cur=l.split()[1]
 elif l.startswith('f ') and cur in('body','helper-l-eye','helper-r-eye'):F.append((cur,[tuple(int(x)-1 for x in q.split('/')[:2]) for q in l.split()[1:]]))
V=np.array(V);VT=np.array(VT)
def target(name,w):
 D=np.zeros_like(V)
 for l in get('targets/macrodetails/'+name+'.target').decode().splitlines():
  if l and l[0]!='#' and l.strip():a=l.split();D[int(a[0])]=[float(x) for x in a[1:4]]
 return D*w
X=(V+target('african-male-young',1)+target('universal-male-young-maxmuscle-averageweight',.45)+target('universal-male-young-averagemuscle-minweight',.12))*.1
X=X-[0,X[:13380,1].min(),0]
used=sorted({v for g,f in F for v,_ in f})
d1,i1=cKDTree(P).query(X[used]);d2,i2=cKDTree(P-.006*NO).query(X[used])  # the shorts region sits 6 mm out
m=np.where(d1<1e-5,i1,np.where(d2<1e-4,i2,-1));assert (m>=0).all() and len(set(m))==len(m),'Model A no longer matches MakeHuman HM08'
o2g=dict(zip(used,m.tolist()))
res=np.zeros((N,4));uvs=collections.defaultdict(set);eyes={'helper-l-eye':set(),'helper-r-eye':set()}
for g,f in F:
 for v,t in f:(uvs[o2g[v]].add(t) if g=='body' else eyes[g].add(o2g[v]))
seam=0
for gi,ts in uvs.items():
 t=sorted(ts);res[gi,:2]=VT[t[0]];split=len(t)>1 and np.ptp(VT[t],0).max()>.004;seam+=split;res[gi,2]=0 if split else 1
 # The skin's scalp is painted with short hair: leave the scalp and the back of the head to the fighter's own hair colour.
 x,y,z=P[gi];res[gi,2]*=(1-sm(1.738,1.765,y))*(1-sm(1.60,1.64,y)*(1-sm(-.02,.04,z)))
EYE_C=(723/1024,1-302/1024);EYE_R=.27  # the upper right eye of MakeHuman's brown eye texture
for g,vs in eyes.items():
 vs=sorted(vs);c=P[vs].mean(0)
 for gi in vs:
  d=(P[gi]-c)/np.linalg.norm(P[gi]-c);res[gi]=[EYE_C[0]+EYE_R*d[0],EYE_C[1]+EYE_R*d[1],0,1]
q=np.clip(np.round(res*65535),0,65535).astype('<u2');(out/'face-uv.bin').write_bytes(q.tobytes())
eye=Image.open(io.BytesIO(get('eyes/materials/brown_eye.png'))).convert('RGB').resize((512,512),Image.LANCZOS);eye.save(out/'eye-brown.jpg',quality=90)
json.dump({'look':'LOOK-021','license':'CC0 1.0 (MakeHuman HM08 base mesh, macro targets and brown eye texture)','source':MH,'vertices':N,'skinVertices':int((res[:,2]>0).sum()),'seamVertices':int(seam),'eyeVertices':int((res[:,3]>0).sum()),
 'faceUvSha256':hashlib.sha256(q.tobytes()).hexdigest(),'eyeSha256':hashlib.sha256((out/'eye-brown.jpg').read_bytes()).hexdigest()},open(out/'face-uv.json','w'),indent=1)
print('face-uv.bin',q.nbytes,'seams',seam)
