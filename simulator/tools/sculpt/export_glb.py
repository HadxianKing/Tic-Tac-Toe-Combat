import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys,json,struct;
import numpy as np
from mh import Model,skel_parents
from raster import vnormals
from hair import TUBE0,NT,tube_layout
SRC=os.path.join(HERE,'..','..')+'/public/models/hadxian-hero-reference/hadxian-hero.glb'
def srgb2lin(c):c=np.clip(c,0,1);return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def export(m,P,heads,VC,out):
    b=bytearray(open(SRC,'rb').read());n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n]);binoff=28+n
    def put(acc,arr):
        a=g['accessors'][acc];v=g['bufferViews'][a['bufferView']];off=binoff+v.get('byteOffset',0)+a.get('byteOffset',0)
        raw=np.ascontiguousarray(arr).tobytes();assert len(raw)==v['byteLength'],(acc,len(raw),v['byteLength']);b[off:off+len(raw)]=raw
    N=vnormals(P,m.F0).astype(np.float32)
    # front shorts panel shares the vertices; keep its normals consistent with the body
    put(0,P.astype(np.float32));put(1,N)
    C=np.c_[srgb2lin(VC),np.ones(len(VC))].astype(np.float32);put(2,C)
    J=m.J.astype(np.uint16).copy();W=m.W.astype(np.float32).copy();hi=m.names.index('head')
    br=np.arange(TUBE0,TUBE0+NT*104);J[br]=[hi,0,0,0];W[br]=[1,0,0,0];put(3,J);put(4,W)
    # bones: same rotations, new heads
    bind=m.bind.copy();bind[:,:3,3]=heads;ibm=np.linalg.inv(bind).astype(np.float32)
    put(6,ibm.transpose(0,2,1).reshape(-1))   # glTF matrices are column-major
    par=skel_parents(m);jn=m.M['joints']
    for i,ni in enumerate(jn):
        node=g['nodes'][ni]
        if par[i]<0:
            # skeleton root: its parent (if any) is the identity scene root in this file
            node['translation']=heads[i].tolist()
        else:
            Rp=bind[par[i]][:3,:3];node['translation']=(Rp.T@(heads[i]-heads[par[i]])).tolist()
    g['accessors'][0]['min']=P.min(0).tolist();g['accessors'][0]['max']=P.max(0).tolist()
    g.setdefault('asset',{})['extras']={'tttc':'King sculpt: MakeHuman CC0 sliders + Blender outline sculpt + braids; photo paint in king-atlas'}
    js=json.dumps(g,separators=(',',':')).encode()
    while len(js)%4:js+=b' '
    body=bytes(b[20+n:]);head=struct.pack('<III',0x46546C67,2,12+8+len(js)+len(body))+struct.pack('<II',len(js),0x4E4F534A)
    open(out,'wb').write(head+js+body)
if __name__=='__main__':
    m=Model();d=np.load(WORK+'/v_combo2_dressed.npz');VC=np.load(WORK+'/king_vc.npy')
    for idx,ring,ang in tube_layout(m):
        band=.5+.5*np.cos(ang*2+ring*1.7);VC[idx]=np.array([.045,.032,.026])[None]*(0.8+0.9*band[:,None])*1.6
    export(m,d['P'],d['heads'],VC,WORK+'/king-sculpt.glb')
