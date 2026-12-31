import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import numpy as np,os,sys

from glb import load
from scipy.spatial import cKDTree
MH=os.environ.get('MAKEHUMAN_DATA','')+'/'
MODEL=os.path.join(HERE,'..','..')+'/public/models/hadxian-hero-reference/hadxian-hero.glb'
def read_obj():
    V=[];F=[];grp=[];cur=None
    for l in open(MH+'3dobjs/base.obj'):
        if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '):cur=l.split()[1]
        elif l.startswith('f '):F.append(([int(q.split('/')[0])-1 for q in l.split()[1:]],cur))
    return np.array(V),F
_V,_F=read_obj()
_tcache={}
def tgt(name):
    if name in _tcache:return _tcache[name]
    D=np.zeros_like(_V)
    for l in open(MH+'targets/'+name+'.target'):
        if l and l[0]!='#' and l.strip():
            a=l.split();D[int(a[0])]=[float(x) for x in a[1:4]]
    _tcache[name]=D;return D
BASE_MIX=[('macrodetails/african-male-young',1),('macrodetails/universal-male-young-maxmuscle-averageweight',.45),('macrodetails/universal-male-young-averagemuscle-minweight',.12)]
class Model:
    def __init__(s):
        M=load(MODEL);s.M=M;p=M['prims'][0]
        s.P=p['POSITION'].astype(float);s.N=p['NORMAL'].astype(float);s.F=p['indices'].reshape(-1,3).astype(int)
        s.F1=M['prims'][1]['indices'].reshape(-1,3).astype(int);s.UV1=M['prims'][1]['TEXCOORD_0'];s.F0=s.F;s.F=np.vstack([s.F0,s.F1])
        s.C=p['COLOR_0'][:,:3].astype(float);s.J=p['JOINTS_0'].astype(int);s.W=p['WEIGHTS_0'].astype(float)
        g=M['G'].g;s.names=[g['nodes'][j]['name'] for j in M['joints']];s.ibm=M['ibm']
        s.bind=np.linalg.inv(s.ibm);s.heads=s.bind[:,:3,3].copy()
        X=_V.copy()
        for n,w in BASE_MIX:X+=tgt(n)*w
        X*=.1;s.yoff=X[:13380,1].min();X[:,1]-=s.yoff
        s.mhX=X
        used=sorted({v for f,g0 in _F if g0 in('body','helper-l-eye','helper-r-eye') for v in f})
        d1,i1=cKDTree(s.P).query(X[used]);d2,i2=cKDTree(s.P-.006*s.N).query(X[used])
        m=np.where(d1<1e-5,i1,np.where(d2<1e-4,i2,-1));assert (m>=0).all()
        s.mh_idx=np.array(used);s.model_idx=m
        # vertices not matched: follow nearest matched vertex
        matched=np.zeros(len(s.P),bool);matched[m]=True;s.matched=matched
        rest=np.nonzero(~matched)[0];d,i=cKDTree(s.P[m]).query(s.P[rest]);s.follow=(rest,m[i],d)
    def delta(s,name,w=1.):
        """target as model-space delta (N,3)"""
        D=np.zeros_like(s.P);D[s.model_idx]=tgt(name)[s.mh_idx]*.1*w
        r,src,_=s.follow;D[r]=D[src];return D

def rotmat(axis,ang):
    a=np.asarray(axis,float);a/=np.linalg.norm(a);c,s=np.cos(ang),np.sin(ang);x,y,z=a
    return np.array([[c+x*x*(1-c),x*y*(1-c)-z*s,x*z*(1-c)+y*s],[y*x*(1-c)+z*s,c+y*y*(1-c),y*z*(1-c)-x*s],[z*x*(1-c)-y*s,z*y*(1-c)+x*s,c+z*z*(1-c)]])
def skel_parents(m):
    g=m.M['G'].g;nodes=g['nodes'];jn=m.M['joints'];idx={n:i for i,n in enumerate(jn)};par=[-1]*len(jn)
    for ni,nd in enumerate(nodes):
        for c in nd.get('children',[]):
            if c in idx and ni in idx:par[idx[c]]=idx[ni]
    return par
def pose_matrices(m,heads,rots):
    """rots: {bone_name: 3x3 world-space rotation applied at that bone's head (in rest frame)}. returns per-joint 4x4 skin matrices mapping rest->posed"""
    par=skel_parents(m);n=len(par);G=[None]*n
    order=[];seen=set()
    def visit(i):
        if i in seen:return
        if par[i]>=0:visit(par[i])
        seen.add(i);order.append(i)
    for i in range(n):visit(i)
    for i in order:
        P=np.eye(4) if par[i]<0 else G[par[i]]
        L=np.eye(4)
        if m.names[i] in rots:
            R=rots[m.names[i]];h=heads[i];L[:3,:3]=R;L[:3,3]=h-R@h
        G[i]=P@L
    return np.array(G)
def skin(m,V,G):
    S=np.einsum('vk,vkij->vij',m.W,G[m.J])
    return np.einsum('vij,vj->vi',S[:,:3,:3],V)+S[:,:3,3],S
