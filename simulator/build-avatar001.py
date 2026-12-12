"""Original TTTC Avatar 001 procedural reconstruction. No third-party geometry.
Rebuilds a static weighted variant from the v0.1 surface recipe, without independent animation clips."""
import json,struct,math,pathlib,base64,hashlib
import numpy as np
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
from vtkmodules.vtkCommonCore import vtkPoints
from vtkmodules.vtkCommonDataModel import vtkPolyData,vtkCellArray
from vtkmodules.vtkFiltersCore import vtkQuadricDecimation
from vtkmodules.util.numpy_support import numpy_to_vtk,numpy_to_vtkIdTypeArray,vtk_to_numpy
import trimesh
out=pathlib.Path(__file__).parent/'public'/'models';out.mkdir(parents=True,exist_ok=True)
bones=[]; names={}
def bone(n,p,xyz):
 names[n]=len(bones);bones.append((n,-1 if p is None else names[p],np.array(xyz,float)))
for n,p,y in [('Hips',None,.96),('Spine','Hips',1.06),('Spine1','Spine',1.20),('Spine2','Spine1',1.36),('Neck','Spine2',1.55),('Head','Neck',1.63),('HeadTop_End','Head',1.83)]:bone(n,p,(0,y,0))
for side,s in [('Left',1),('Right',-1)]:
 def b(n,p,pos):bone(side+n,p if p in ('Spine2','Hips') else side+p,(s*pos[0],pos[1],pos[2]))
 b('Shoulder','Spine2',(.095,1.48,0));b('Arm','Shoulder',(.225,1.48,0));b('ForeArm','Arm',(.525,1.48,0));b('Hand','ForeArm',(.785,1.48,0))
 for f,z,l in [('Index',.036,.082),('Middle',.011,.095),('Ring',-.014,.086),('Pinky',-.038,.066)]:
  for j in range(3):b('Hand'+f+str(j+1),'Hand' if j==0 else 'Hand'+f+str(j),(.854+j*l/3,1.48,z))
 for j in range(3):b('HandThumb'+str(j+1),'Hand' if j==0 else 'HandThumb'+str(j),(.80+j*.018,1.452-j*.016,.043+j*.012))
 b('UpLeg','Hips',(.106,.96,0));b('Leg','UpLeg',(.108,.525,.015));b('Foot','Leg',(.11,.092,0));b('ToeBase','Foot',(.11,.035,.13))
step=.009;origin=np.array([-1.01,-.015,-.25]);end=np.array([1.01,1.88,.32]);shape=np.ceil((end-origin)/step).astype(int)+1;field=np.full(tuple(shape),.12,np.float32)
def ell(c,r,k=.016):
 c=np.array(c);r=np.array(r);lo=np.maximum(0,np.floor((c-r-k*2-origin)/step).astype(int));hi=np.minimum(shape,np.ceil((c+r+k*2-origin)/step).astype(int)+1)
 if np.any(hi<=lo):return
 a=[(origin[i]+np.arange(lo[i],hi[i])*step-c[i])/r[i] for i in range(3)]
 d=(np.sqrt(a[0][:,None,None]**2+a[1][None,:,None]**2+a[2][None,None,:]**2)-1)*min(r);sl=tuple(slice(lo[i],hi[i]) for i in range(3));old=field[sl];h=np.maximum(k-np.abs(old-d),0)/k;field[sl]=np.minimum(old,d)-h*h*k*.25
for c,r,k in [((0,.97,0),(.184,.13,.117),.035),((0,1.105,0),(.148,.19,.105),.035),((0,1.305,0),(.209,.195,.13),.035),((0,1.45,0),(.205,.092,.101),.028),((0,1.55,0),(.069,.113,.071),.022),((0,1.708,0),(.087,.119,.085),.018),((0,1.647,.018),(.071,.066,.077),.013),((0,1.676,.085),(.020,.037,.027),.009),((0,1.653,.099),(.023,.012,.017),.005)]:ell(c,r,k)
for s in [-1,1]:
 def e(x,y,z,rx,ry,rz,k=.016):ell((s*x,y,z),(rx,ry,rz),k)
 e(.095,1.366,.092,.105,.076,.061,.023);e(.104,1.27,-.06,.103,.14,.086,.022);e(.045,1.23,.088,.044,.053,.031,.016);e(.042,1.15,.085,.041,.049,.026,.014);e(.082,1.70,0,.019,.035,.024,.006)
 e(.23,1.48,0,.105,.096,.103,.025);e(.355,1.48,.008,.155,.079,.079,.022);e(.395,1.48,-.018,.127,.07,.072,.018);e(.525,1.48,0,.077,.06,.061,.018);e(.625,1.48,0,.123,.061,.061,.017);e(.73,1.48,0,.072,.042,.045,.012);e(.814,1.48,0,.066,.031,.050,.008)
 for z,l in [(.036,.082),(.011,.095),(-.014,.086),(-.038,.066)]:e(.847+l*.45,1.48,z,l*.62,.012,.0105,.002)
 e(.825,1.45,.06,.037,.029,.015,.004);e(.849,1.432,.077,.023,.017,.012,.003)
 e(.105,.915,-.029,.11,.13,.11,.026);e(.108,.792,.007,.111,.222,.108,.025);e(.108,.56,.012,.076,.105,.071,.017);e(.108,.516,.025,.07,.071,.07,.013);e(.11,.374,-.017,.073,.175,.078,.017);e(.11,.201,0,.046,.137,.05,.013);e(.11,.09,0,.045,.064,.047,.012);e(.11,.046,.06,.054,.045,.117,.014);e(.11,.033,.131,.057,.032,.063,.009)
v,f,_,_=marching_cubes(field,0,spacing=(step,)*3,gradient_direction='ascent',allow_degenerate=False);v=(v+origin).astype(np.float32)
m=trimesh.Trimesh(v,f,process=False);m.fix_normals();f=np.asarray(m.faces,dtype=np.uint32)
pts=vtkPoints();pts.SetData(numpy_to_vtk(v,deep=True));ca=vtkCellArray();ca.SetData(numpy_to_vtkIdTypeArray(np.arange(0,3*(len(f)+1),3,dtype=np.int64),deep=True),numpy_to_vtkIdTypeArray(f.astype(np.int64).ravel(),deep=True));poly=vtkPolyData();poly.SetPoints(pts);poly.SetPolys(ca)
dec=vtkQuadricDecimation();dec.SetInputData(poly);dec.SetTargetReduction(.90);dec.VolumePreservationOn();dec.Update();mesh=dec.GetOutput();m=trimesh.Trimesh(vtk_to_numpy(mesh.GetPoints().GetData()).copy(),vtk_to_numpy(mesh.GetPolys().GetConnectivityArray()).reshape(-1,3).copy(),process=True,validate=True);m.fix_normals();m.fill_holes();assert m.is_watertight;assert len(m.split(only_watertight=False))==1
v=np.asarray(m.vertices,dtype=np.float32);f=np.asarray(m.faces,dtype=np.uint32);n=np.asarray(m.vertex_normals,dtype=np.float32)
x,y,z=v.T;col=np.tile([.42,.215,.105,1.],(len(v),1)).astype(np.float32)
short=(y>.71)&(y<1.045);col[short]=[.027,.038,.055,1];col[(y>1.009)&(y<1.045)]=[.10,.15,.20,1];col[short&(np.abs(x)>.184)]=[.19,.33,.39,1];col[(y>.713)&(y<.729)]=[.19,.33,.39,1]
col[(np.abs(x)>.729)&(np.abs(x)<.838)&(y>1.43)&(y<1.53)]=[.035,.045,.055,1];col[(y>1.765)|((y>1.69)&(z<-.045))]=[.023,.015,.012,1]
for s in [-1,1]:
 eye=(abs(x-s*.034)<.021)&(abs(y-1.712)<.007)&(z>.055);col[eye]=[.73,.70,.61,1];col[eye&(abs(x-s*.034)<.008)]=[.012,.014,.015,1];col[(abs(x-s*.035)<.025)&(abs(y-1.729)<.005)&(z>.053)]=[.035,.019,.012,1]
col[(abs(x)<.025)&(abs(y-1.646)<.0035)&(z>.069)]=[.16,.055,.039,1]
P=np.array([b[2] for b in bones]);children=[[j for j,b in enumerate(bones) if b[1]==i] for i in range(len(bones))];D=[]
for i,(name,par,a) in enumerate(bones):
 kids=children[i]
 if name=='Hips':b=np.array([0,1.065,0])
 elif name.endswith('Shoulder'):b=P[kids[0]]
 elif name.endswith('Hand'):b=a+np.array([.06*np.sign(a[0]),0,0])
 elif kids:b=P[kids[0]]
 elif name.endswith('ToeBase'):b=a+np.array([0,0,.06])
 elif 'Hand' in name:b=a+np.array([np.sign(a[0])*.023,0,0])
 else:b=a
 d=b-a;t=np.clip((v-a)@d/max(np.dot(d,d),1e-10),0,1);dist=np.linalg.norm(v-a-t[:,None]*d,axis=1)
 if name.startswith(('Left','Right')):dist+=np.where(x*np.sign(a[0])<-.005,.4,0)
 if 'Hand' in name and not name.endswith('Hand'):dist+=np.where(abs(x)<.824,.25,0)
 if name=='HeadTop_End':dist+=.5
 D.append(dist)
D=np.array(D).T;inds=np.argsort(D,axis=1)[:,:4];dd=np.take_along_axis(D,inds,axis=1);w=np.exp(-(dd-dd[:,0:1])/.024);w[w<.015]=0;w/=w.sum(axis=1,keepdims=True)
assert len(bones)==53 and np.allclose(w.sum(1),1) and np.isfinite(v).all() and len(f)<15000
blob=bytearray();views=[];access=[]
def add(a,typ,component,target=None,bounds=False):
 a=np.ascontiguousarray(a);blob.extend(b'\0'*((-len(blob))%4));off=len(blob);blob.extend(a.tobytes());bv={'buffer':0,'byteOffset':off,'byteLength':a.nbytes}
 if target:bv['target']=target
 views.append(bv);ac={'bufferView':len(views)-1,'componentType':component,'count':len(a),'type':typ}
 if bounds:ac.update(min=np.min(a,axis=0).reshape(-1).tolist(),max=np.max(a,axis=0).reshape(-1).tolist())
 access.append(ac);return len(access)-1
attrs={'POSITION':add(v,'VEC3',5126,34962,True),'NORMAL':add(n,'VEC3',5126,34962),'COLOR_0':add(col,'VEC4',5126,34962),'JOINTS_0':add(inds.astype(np.uint16),'VEC4',5123,34962),'WEIGHTS_0':add(w.astype(np.float32),'VEC4',5126,34962)}
idx=add(f.reshape(-1),'SCALAR',5125,34963);ibm=np.tile(np.eye(4,dtype=np.float32),(len(bones),1,1));ibm[:,:3,3]=-P;ib=add(ibm.transpose(0,2,1).copy(),'MAT4',5126)
nodes=[]
for i,(name,par,pos) in enumerate(bones):
 node={'name':'mixamorig:'+name,'translation':(pos-(P[par] if par>=0 else 0)).tolist()}
 if children[i]:node['children']=children[i]
 nodes.append(node)
nodes.append({'name':'Avatar001Body','mesh':0,'skin':0})
g={'asset':{'version':'2.0','generator':'TTTC original Avatar001 build variant'},'scene':0,'scenes':[{'nodes':[0,len(bones)]}],'nodes':nodes,'meshes':[{'primitives':[{'attributes':attrs,'indices':idx,'material':0}]}],'skins':[{'joints':list(range(len(bones))),'skeleton':0,'inverseBindMatrices':ib}],'materials':[{'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':.84}}],'buffers':[{'byteLength':len(blob)}],'bufferViews':views,'accessors':access}
j=json.dumps(g,separators=(',',':')).encode();j+=b' '*((-len(j))%4);blob+=b'\0'*((-len(blob))%4);raw=struct.pack('<4sII',b'glTF',2,28+len(j)+len(blob))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(blob),b'BIN\0')+blob
forward=np.array([0.,0.,1.]);up=np.array([0.,1.,0.]);torso=np.column_stack([forward,up,np.cross(forward,up)])
def norm(x):return x/np.linalg.norm(x)
def basis(a,b):
 y=norm(a-b);x=norm(forward-y*np.dot(forward,y));return np.column_stack([x,y,np.cross(x,y)])
cal={}
def bind(n,part,c,b,scale=(1,1,1)):
 i=names[n];L=np.diag(scale)@b.T;cal[i]={'bone':'mixamorig:'+n,'part':part,'linear':L.tolist(),'offset':(L@(P[i]-c)).tolist()}
for n,part,y in [('Hips','pelvis',.96),('Spine','abdomen',1.10),('Spine1','chest',1.30),('Spine2','chest',1.30),('Neck','neck',1.48),('Head','head',1.63),('HeadTop_End','head',1.63)]:bind(n,part,np.array([0,y,0]),torso)
for side in ['Left','Right']:
 s=1 if side=='Left' else -1;p=side.lower();bind(side+'Shoulder','chest',np.array([0,1.30,0]),torso)
 for a,b,part,length in [('Arm','ForeArm','UpperArm',.35),('ForeArm','Hand','Forearm',.31),('UpLeg','Leg','Thigh',.42),('Leg','Foot','Shin',.40)]:
  aa,bb=P[names[side+a]],P[names[side+b]];bind(side+a,p+part,(aa+bb)/2,basis(aa,bb),(1,length/np.linalg.norm(aa-bb),1))
 distal=np.array([s,0.,0.]);hb=np.column_stack([np.cross(distal,forward),distal,forward]);center=P[names[side+'Hand']]+distal*.075
 for n in names:
  if n.startswith(side+'Hand'):bind(n,p+'Glove',center,hb,(.85,.62,.85))
 center=P[names[side+'Foot']]+np.array([0,-.045,.045])
 for n in ['Foot','ToeBase']:bind(side+n,p+'Foot',center,torso)
assert len(cal)==53
cb=json.dumps({'parts':sorted(set(x['part'] for x in cal.values())),'joints':[cal[i] for i in range(len(bones))]},separators=(',',':')).encode()
digest=lambda x:hashlib.sha256(x).hexdigest()
pack={'format':'TTTC-avatar-package-v1','id':'avatar001-bundled','model':base64.b64encode(raw).decode(),'calibration':base64.b64encode(cb).decode(),'modelSha256':digest(raw),'calibrationSha256':digest(cb)}
(out/'avatar001-default.json').write_text(json.dumps(pack,separators=(',',':')))
print('Original generated variant',len(v),'vertices',len(f),'triangles',digest(raw))
