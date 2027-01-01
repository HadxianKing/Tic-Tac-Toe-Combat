"""Writes each hair version as a small GLB: mesh 'core' (opaque twist geometry, vertex colours) and
mesh 'cards' (alpha cards: vertex colours + UV). Positions are in the fighter's rest space; the game
skins every point to the head bone."""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import json,struct,pickle
import numpy as np
def glb(parts,path):
    bin_=bytearray();views=[];acc=[];meshes=[];nodes=[]
    def add(arr,target,comp,typ,normalized=False,minmax=False):
        nonlocal bin_
        while len(bin_)%4:bin_+=b'\0'
        off=len(bin_);b=arr.tobytes();bin_+=b
        views.append(dict(buffer=0,byteOffset=off,byteLength=len(b),**({'target':target} if target else {})))
        a=dict(bufferView=len(views)-1,componentType=comp,count=len(arr),type=typ)
        if normalized:a['normalized']=True
        if minmax:a['min']=arr.min(0).tolist();a['max']=arr.max(0).tolist()
        acc.append(a);return len(acc)-1
    for name,p in parts:
        P=p['P'].astype(np.float32);C=(np.clip(p['C'],0,1)*255+.5).astype(np.uint8)
        C=np.c_[C,np.full(len(C),255,np.uint8)]
        attrs=dict(POSITION=add(P,34962,5126,'VEC3',minmax=True),COLOR_0=add(C,34962,5121,'VEC4',normalized=True))
        if p['A'].max()>0:attrs['TEXCOORD_0']=add(p['UV'].astype(np.float32),34962,5126,'VEC2')
        F=p['F'].astype(np.uint16 if len(P)<65536 else np.uint32).ravel()
        ind=add(F,34963,5123 if F.dtype==np.uint16 else 5125,'SCALAR')
        meshes.append(dict(name=name,primitives=[dict(attributes=attrs,indices=ind)]));nodes.append(dict(name=name,mesh=len(meshes)-1))
    while len(bin_)%4:bin_+=b'\0'
    js=dict(asset=dict(version='2.0',generator='tttc tools/sculpt export_hair.py'),scene=0,scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,meshes=meshes,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(bin_))])
    j=json.dumps(js,separators=(',',':')).encode();j+=b' '*((4-len(j)%4)%4)
    out=struct.pack('<III',0x46546C67,2,12+8+len(j)+8+len(bin_))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(bin_),0x004E4942)+bytes(bin_)
    open(path,'wb').write(out);return len(out)
if __name__=='__main__':
    V=pickle.load(open(WORK+'/hair_variants.pkl','rb'))
    for k,(core,cards,ps) in V.items():
        parts=([('core',core)] if core is not None else [])+[('cards',cards)]
        n=glb(parts,WORK+f'/king-hair-{k.lower()}.glb');print(k,n,'bytes')

def export_mix():
    """the mixed heads: meshes 'core' (twists a and c), 'twist' (MakeHuman cards b) and 'frizz' (halo)"""
    M=pickle.load(open(WORK+'/hair_mix.pkl','rb'))
    for f,(core,twist,frizz) in M.items():
        n=glb([('core',core),('twist',twist),('frizz',frizz)],WORK+f'/king-hair-m{f}.glb');print('mix',f,n,'bytes')

def export_baked():
    """the baked 3x hairstyle: one mesh 'baked' (three nested shells), textured by king-hair-baked-*.jpg"""
    d=np.load(WORK+'/hair_baked.npz');P=d['P'].astype(np.float32);UV=d['UV'].astype(np.float32);F=d['F']
    p=dict(P=P,UV=UV,F=F,C=np.full((len(P),3),.5),A=np.ones(len(P)))
    n=glb([('baked',p)],WORK+'/king-hair-baked.glb');print('baked',n,'bytes',len(P),'points',len(F),'triangles')
if __name__=='__main__':
    export_mix();export_baked()
