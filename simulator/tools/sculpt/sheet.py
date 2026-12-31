import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import os
import sys;
from paint import *
from raster import shade
from viz import *
def scalp_mask(m,R):
    hw=regions(m)[1];x,y,z=R[:,0],R[:,1],R[:,2]
    front=np.clip((z+.02)/.16,0,1)
    hy=1.62+0.165*front**.8-0.05*np.clip((np.abs(x)-.045)/.035,0,1)*front
    return (hw>.5)&(y>hy)
def vertex_fallback(m,pt,P):
    """per-vertex colours from the photos, filled over unseen vertices by diffusion"""
    n=len(P);tid=np.arange(len(m.F));# sample at triangle centroids -> spread to verts
    bc=np.full((len(m.F),3),1/3);col,w=pt.colours(tid[:,None],bc[:,None,:]);col=col[:,0];w=w[:,0]
    C=np.zeros((n,3));W=np.zeros(n)
    for k in range(3):np.add.at(C,m.F[:,k],col*w[:,None]);np.add.at(W,m.F[:,k],w)
    has=W>1e-3;C[has]/=W[has,None]
    for _ in range(60):
        nb=np.zeros_like(C);nc=np.zeros(n)
        for a,b in ((0,1),(1,2),(2,0),(1,0),(2,1),(0,2)):np.add.at(nb,m.F[:,a],C[m.F[:,b]]*has[m.F[:,b],None]);np.add.at(nc,m.F[:,a],has[m.F[:,b]])
        new=(~has)&(nc>0);C[new]=nb[new]/nc[new,None];has=has|new
    return C
HAIR=np.array([.045,.032,.026])
class Look:
    def __init__(s,m,P,heads):
        s.m=m;s.P=P;s.heads=heads;s.pt=Painter(m,P,heads);add_guard(s.pt,m,P,heads)
        s.VC=vertex_fallback(m,s.pt,P);hand,head,hair=regions(m);s.hair=hair
        s.scalp=scalp_mask(m,m.P);s.VC[s.scalp]=HAIR
        s.F=m.F;s.VC[hair]=HAIR*1.3
    def render(s,V,proj,vd,L,W,H):
        img,tid,bc,zb=shade(V,s.F,s.VC,vd,L,W,H,proj)
        # shade() used vertex colours; replace albedo with photo colours where seen, keeping the lighting
        base=np.zeros(tid.shape+(3,));sel=tid>=0;f=s.F[tid[sel]];b=bc[sel];base[sel]=(s.VC[f]*b[...,None]).sum(1)
        tid2=np.where(sel,np.searchsorted(np.arange(len(s.m.F)),0),-1)
        # map tid in s.F to tid in m.F
        tm=np.where(sel,tid,-1)
        col,w=s.pt.colours(tm,bc);fv=s.m.F[np.maximum(tm,0)];sc=np.maximum(s.scalp[fv].mean(-1),s.hair[fv].max(-1))*(tm>=0)
        a=np.clip(w/.15,0,1)*(1-sc);alb=base*(1-a[...,None])+col*a[...,None]
        light=np.where(sel[...,None],img/np.maximum(base,1e-3),1);light=.5+.5*np.clip(light,0,2.0)
        out=np.where(sel[...,None],np.clip(alb*light,0,1),img)
        return out
def figure(m,look,view,pose_view,H=820):
    poses=load_poses();h=look.heads;G=pose_matrices(m,h,pose_from(m,h,poses[pose_view]['p'],pose_view));V,_=skin(m,look.P,G)
    W=int(H*.42);s=H/1.95
    def proj(V):
        y=H-10-V[:,1]*s
        if view=='front':return np.c_[W/2+V[:,0]*s,y],-V[:,2]
        if view=='back':return np.c_[W/2-V[:,0]*s,y],V[:,2]
        if view=='right':return np.c_[W/2+V[:,2]*s,y],-V[:,0]
        if view=='left':return np.c_[W/2-V[:,2]*s,y],V[:,0]
    vd={'front':(0,0,-1),'back':(0,0,1),'right':(-1,0,0),'left':(1,0,0)}[view];L={'front':(.3,.6,1),'back':(-.3,.6,-1),'right':(1,.6,.3),'left':(-1,.6,.3)}[view]
    return look.render(V,proj,vd,L,W,H)
def face(m,look,view='front',H=420):
    W=int(H*.8);s=H/.33;c=np.array([0,1.665,.08]);P=look.P
    def proj(V):
        y=H/2-(V[:,1]-c[1])*s
        if view=='front':return np.c_[W/2+(V[:,0]-c[0])*s,y],-V[:,2]
        if view=='right':return np.c_[W/2+(V[:,2]-c[2])*s,y],-V[:,0]
        a=np.radians(35);x=V[:,0]*np.cos(a)+V[:,2]*np.sin(a);z=-V[:,0]*np.sin(a)+V[:,2]*np.cos(a)
        return np.c_[W/2+(x-np.sin(a)*c[2])*s,y],-z
    vd={'front':(0,0,-1),'right':(-1,0,0),'q34':(-.57,0,-.82)}[view]
    return look.render(P,proj,vd,(.4,.6,1),W,H)
from hair import apply_braids,tube_layout
from raster import vnormals as _vn
def smooth_field(m,f,it=6):
    for _ in range(it):
        nb=np.zeros_like(f);nc=np.zeros(len(f))
        for a,b in ((0,1),(1,2),(2,0),(1,0),(2,1),(0,2)):np.add.at(nb,m.F0[:,a],f[m.F0[:,b]]);np.add.at(nc,m.F0[:,a],1)
        f=.5*f+.5*nb/np.maximum(nc,1)
    return f
def dress(m,P,heads,log=print):
    """hair volume, beard volume and braids on a shaped body. Returns new P and the masks."""
    lk=Look(m,P,heads);VC=lk.VC;R=m.P;hw=regions(m)[1];hair=lk.hair
    lum=VC@[.3,.55,.15]
    beard=(hw>.4)&(R[:,1]<1.652)&(R[:,1]>1.50)&(R[:,2]>-.03)&(lum<.19)&~hair&~lk.scalp
    bf=smooth_field(m,beard.astype(float),5);sc=smooth_field(m,lk.scalp.astype(float),3)
    N=_vn(P,m.F0);P2=P.copy()
    chin=np.clip((1.62-R[:,1])/.06,0,1)   # fuller under the chin
    P2+=N*(bf*(.006+.008*chin))[:,None]+N*(sc*.007)[:,None]
    sidx=np.nonzero(lk.scalp&~hair)[0]
    P2=apply_braids(m,P2,heads,scalp_idx=sidx if os.environ.get('BRAID_ON_SCALP','1')=='1' else None)
    log('beard verts',beard.sum(),'scalp verts',lk.scalp.sum())
    return P2,beard,lk.scalp
