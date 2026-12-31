import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys,subprocess,os;
from headfit import *
from scipy.spatial import cKDTree
def joint_heads_from_disp(m,P0,heads0,P1,k=16):
    """move each bone head with the IDW mean displacement of its nearest body vertices"""
    body=~m.hairmask;idx=np.nonzero(body)[0];tree=cKDTree(P0[idx]);d,i=tree.query(heads0,k)
    w=1/np.maximum(d,1e-3)**2;w/=w.sum(1,keepdims=True);D=(P1-P0)[idx]
    return heads0+(w[...,None]*D[i]).sum(1)
def bv_sculpt(m,P,heads,iters=5,damp=.7,face=True,shorts=True,tag='bv',log=print):
    im,ms=masks();poses=load_poses();tr=np.load(WORK+'/shifts.npy');hand,head,hair=regions(m);m.hairmask=hair
    body=np.nonzero(~hair)[0];remap=-np.ones(len(m.P),int);remap[body]=np.arange(len(body))
    Fb=m.F[np.isin(m.F,body).all(1)];Fb=remap[Fb]
    R=m.P  # rest reference for region tests
    prof=(R[:,2]>.12)&(R[:,1]>1.615)&(R[:,1]<1.705)&(np.abs(R[:,0])<.012)
    headfixed=(R[:,1]>1.56)&~(prof if face else np.zeros(len(R),bool))
    excl=(hand>.25)|hair|headfixed
    if not shorts:excl|=(R[:,1]>.60)&(R[:,1]<1.02)
    for it in range(iters):
        vp=views_posed(m,P,heads,poses);acc=np.zeros_like(P);cnt=np.zeros(len(P));err=[]
        for vi,(view,(mm,sole)) in enumerate(ms.items()):
            V,S,cx=vp[view];V=V.copy();V[:,1]+=tr[2*vi+1]/PXM
            vid,d3,r,_=samples(m,V,m.F,view,mm,sole,cx+tr[2*vi],excl,clamp=30)
            dp=(r/PXM)[:,None]*d3                                   # posed-space move
            dr=np.einsum('kji,kj->ki',S[vid,:3,:3],dp)              # rest-space (rotation inverse = transpose)
            np.add.at(acc,vid,dr);np.add.at(cnt,vid,1);err.append(np.abs(r).mean())
        moved=np.nonzero(cnt>0)[0];d0=np.zeros_like(P);d0[moved]=acc[moved]/cnt[moved,None]
        # smooth the requested moves over the surface so mask noise does not crease the skin
        d=d0.copy();has=cnt>0
        for _ in range(12):
            nb=np.zeros_like(P);nc=np.zeros(len(P))
            for a,b in ((0,1),(1,2),(2,0)):
                np.add.at(nb,m.F[:,a],d[m.F[:,b]]*has[m.F[:,b],None]);np.add.at(nc,m.F[:,a],has[m.F[:,b]])
                np.add.at(nb,m.F[:,b],d[m.F[:,a]]*has[m.F[:,a],None]);np.add.at(nc,m.F[:,b],has[m.F[:,a]])
            d=np.where(has[:,None],.5*d+.5*nb/np.maximum(nc,1)[:,None],d)
        # face: a wide grab brush. Profile moves (nose and lips) spread over the face with a 3 cm falloff
        pv=np.nonzero(prof&has)[0];facev=np.nonzero((R[:,1]>1.56)&(R[:,2]>.04)&~hair)[0]
        if face and len(pv):
            dz=np.clip(d[pv,2],-.012,.012);dd=np.linalg.norm(R[facev][:,None,:]-R[pv][None],axis=2)
            k=np.exp(-(dd/.028)**2);wsum=k.sum(1);spread=(k*dz[None]).sum(1)/np.maximum(wsum,1e-6)*np.minimum(1,wsum)
            d[facev]=0;d[facev,2]=spread;has=has.copy();has[facev]=True;moved=np.nonzero(has)[0]
        T=P.copy();T[moved]+=d[moved]*damp
        fixed=np.nonzero(((hand>.5)|headfixed)&~hair&~has)[0]
        A=np.unique(np.r_[moved,fixed]);A=A[~hair[A]]
        np.savez(WORK+'/%s_in.npz'%tag,V=P[body],F=Fb,anchors=remap[A],targets=T[A],iters=3)
        subprocess.run(['blender','-b','--python',os.path.join(HERE,'bl_laplace.py'),'--',WORK+'/%s_in.npz'%tag,WORK+'/%s_out.npz'%tag],check=True,capture_output=True)
        Pn=P.copy();Pn[body]=np.load(WORK+'/%s_out.npz'%tag)['V']
        # hair tubes follow their nearest scalp vertex
        r0,src,_=m.follow;hh=r0[hair[r0]];Pn[hh]+=(Pn-P)[src[np.isin(r0,hh)]]
        heads=joint_heads_from_disp(m,P,heads,Pn);P=Pn
        log('blender sculpt iter',it,'mean |r| px per view',np.round(err,2),'anchors',len(A),flush=True)
    return P,heads
if __name__=='__main__':
    m=Model();P,heads=bv_sculpt(m,m.P.copy(),m.heads.copy(),tag="bv",face=False)
    np.savez(WORK+'/v_blender.npz',P=P,heads=heads)
