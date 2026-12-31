import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import json,struct,numpy as np
CT={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class GLB:
    def __init__(s,path):
        b=open(path,'rb').read();n=struct.unpack_from('<I',b,12)[0]
        s.g=json.loads(b[20:20+n]);s.bin=b[28+n:28+n+s.g['buffers'][0]['byteLength']]
    def acc(s,i):
        a=s.g['accessors'][i];v=s.g['bufferViews'][a['bufferView']]
        off=v.get('byteOffset',0)+a.get('byteOffset',0);c=NC[a['type']];t=CT[a['componentType']]
        st=v.get('byteStride')
        arr=np.frombuffer(s.bin,t,a['count']*c,off) if not st else None
        return arr.reshape(a['count'],c) if c>1 else arr
def load(path):
    G=GLB(path);g=G.g
    out={'G':G,'prims':[]}
    for m in g['meshes']:
        for p in m['primitives']:
            A=p['attributes'];d={k:G.acc(v) for k,v in A.items()};d['indices']=G.acc(p['indices']);d['material']=p.get('material');out['prims'].append(d)
    sk=g['skins'][0];out['joints']=sk['joints'];out['ibm']=G.acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    out['nodes']=g['nodes']
    return out
