"""LOOK-022 sculpt basis for the opponents: MakeHuman's CC0 shape targets mapped onto Model A.
Model A is MakeHuman's CC0 HM08 body (see build-face-uv.py for the exact vertex match). Each component
here is one MakeHuman target, or an increase/decrease pair as one signed slider, carried over to Model A's
vertices 0..13629 in metres. The game mixes them per fighting style and per fighter (sculpt.ts), so every
opponent gets an original face and build from the same free sculpting data MakeHuman itself uses. Hands and
forearms are left out so the gloves still fit. Writes public/models/avatar001-hero/morph-basis.bin and .json."""
import json,struct,hashlib,pathlib,urllib.request
import numpy as np
from scipy.spatial import cKDTree
MH='https://raw.githubusercontent.com/makehumancommunity/makehuman/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/'
here=pathlib.Path(__file__).resolve().parent.parent;out=here/'public'/'models'/'avatar001-hero';N=13630;UNIT=2e-5  # metres per step
def get(p):
 with urllib.request.urlopen(MH+p,timeout=120) as r:return r.read()
def glb(path):
 b=path.read_bytes();n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n]);off=20+n+8
 def acc(i,dt,k):a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];return np.frombuffer(b,dt,a['count']*k,off+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
 p=g['meshes'][0]['primitives'][0]['attributes']
 names=[g['nodes'][j]['name'] for j in g['skins'][0]['joints']]
 return acc(p['POSITION'],np.float32,3).astype(float),acc(p['NORMAL'],np.float32,3).astype(float),acc(p['JOINTS_0'],np.uint16,4),acc(p['WEIGHTS_0'],np.float32,4),names
P,NO,JI,JW,names=glb(out/'hero-anatomy.glb');P,NO,JI,JW=P[:N],NO[:N],JI[:N],JW[:N]
obj=get('3dobjs/base.obj').decode();V=[];F=[];cur=None
for l in obj.splitlines():
 if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
 elif l.startswith('g '):cur=l.split()[1]
 elif l.startswith('f ') and cur in('body','helper-l-eye','helper-r-eye'):F.append([int(q.split('/')[0])-1 for q in l.split()[1:]])
V=np.array(V);cache={}
def target(name):
 if name not in cache:
  D=np.zeros_like(V)
  for l in get('targets/'+name+'.target').decode().splitlines():
   if l and l[0]!='#' and l.strip():a=l.split();D[int(a[0])]=[float(x) for x in a[1:4]]
  cache[name]=D*.1
 return cache[name]
X=V*.1+target('macrodetails/african-male-young')+.45*target('macrodetails/universal-male-young-maxmuscle-averageweight')+.12*target('macrodetails/universal-male-young-averagemuscle-minweight')
X=X-[0,X[:13380,1].min(),0]
used=sorted({v for f in F for v in f})
d1,i1=cKDTree(P).query(X[used]);d2,i2=cKDTree(P-.006*NO).query(X[used])
m=np.where(d1<1e-5,i1,np.where(d2<1e-4,i2,-1));assert (m>=0).all() and len(set(m))==len(m),'Model A no longer matches MakeHuman HM08'
o2g=np.array(used),m
# Hands and forearms stay as they are, so the glove shells built from the base hand still fit.
keep=np.ones(N)
for k in range(4):
 nm=np.array([names[j] for j in JI[:,k]]);keep-=JW[:,k]*np.array([bool(__import__('re').match(r'^(wrist|finger|metacarpal|lowerarm)',x,2)) for x in nm])
keep=np.clip(keep,0,1)
def pair(p):return [(p+'-incr',1),(p+'-decr',-1)]
def lr(p):return [(p%'l'+'-incr',1),(p%'r'+'-incr',1),(p%'l'+'-decr',-1),(p%'r'+'-decr',-1)]
C=[('headOval',[('head/head-oval',1)]),('headRect',[('head/head-rectangular',1)]),('headSquare',[('head/head-square',1)]),('headRound',[('head/head-round',1)]),('headTri',[('head/head-invertedtriangular',1)]),
 ('headFat',pair('head/head-fat')),('headWidth',pair('head/head-scale-horiz')),
 ('chinProminent',pair('chin/chin-prominent')),('chinWidth',pair('chin/chin-width')),('chinHeight',pair('chin/chin-height')),('jawBones',pair('chin/chin-bones')),
 ('noseWidth',pair('nose/nose-scale-horiz')),('noseLength',pair('nose/nose-scale-vert')),('noseHump',pair('nose/nose-hump')),('noseFlare',pair('nose/nose-flaring')),('noseTip',pair('nose/nose-point-width')),
 ('mouthWidth',pair('mouth/mouth-scale-horiz')),('lipLower',pair('mouth/mouth-lowerlip-volume')),('lipUpper',pair('mouth/mouth-upperlip-volume')),
 ('cheekBones',lr('cheek/%s-cheek-bones')),('cheekVolume',lr('cheek/%s-cheek-volume')),('eyeSize',lr('eyes/%s-eye-scale')),
 ('browHeight',[('eyebrows/eyebrows-trans-up',1),('eyebrows/eyebrows-trans-down',-1)]),('browAngle',[('eyebrows/eyebrows-angle-up',1),('eyebrows/eyebrows-angle-down',-1)]),
 ('earSize',lr('ears/%s-ear-scale')),('earFlap',lr('ears/%s-ear-flap')),('forehead',pair('forehead/forehead-nubian')),('neckThick',pair('neck/neck-scale-horiz')),
 ('muscle',[('macrodetails/universal-male-young-maxmuscle-averageweight',1)]),('weight',[('macrodetails/universal-male-young-averagemuscle-maxweight',1)]),
 ('vTaper',pair('torso/torso-vshape')),('pecs',pair('torso/torso-muscle-pectoral')),('lats',pair('torso/torso-muscle-dorsi')),('arms',lr('armslegs/%s-upperarm-muscle')),('belly',[('stomach/stomach-pregnant-incr',1)])]
meta=[];blob=bytearray()
for name,parts in C:
 D=np.zeros((len(V),3))
 for t,w in parts:D+=w*target(t)
 G=np.zeros((N,3));G[o2g[1]]=D[o2g[0]];G*=keep[:,None]
 q=np.round(G/UNIT).astype(np.int64);nz=np.nonzero(np.abs(q).max(1)>2)[0];assert np.abs(q).max()<32767,name
 meta.append({'name':name,'offset':len(blob),'count':int(len(nz)),'targets':[t for t,_ in parts]})
 blob+=nz.astype('<u2').tobytes()+q[nz].astype('<i2').tobytes()
(out/'morph-basis.bin').write_bytes(bytes(blob))
json.dump({'look':'LOOK-022','license':'CC0 1.0 (MakeHuman HM08 targets)','source':MH,'unitMetres':UNIT,'vertices':N,'layout':'per component: count uint16 indices, then count x 3 int16 deltas','components':meta,'sha256':hashlib.sha256(bytes(blob)).hexdigest(),'bytes':len(blob)},open(out/'morph-basis.json','w'),indent=1)
print(len(blob),'bytes',[(c['name'],c['count']) for c in meta])
