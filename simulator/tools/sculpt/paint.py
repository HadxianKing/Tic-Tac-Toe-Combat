import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys;
from mhfit import *
from PIL import Image
from scipy.ndimage import map_coordinates
VIEWDIR={'front':np.array([0,0,1.]),'back':np.array([0,0,-1.]),'left':np.array([-1.,0,0]),'right':np.array([1.,0,0])}  # direction toward camera
class Painter:
    def __init__(s,m,P,heads,views=('front','left','back','right')):
        s.m=m;im,ms=masks();s.im=im;s.ms=ms;poses=load_poses();tr=np.load(WORK+'/shifts.npy');vp=views_posed(m,P,heads,poses)
        s.data={}
        for vi,view in enumerate(ms):
            if view not in views:continue
            mm,sole=ms[view];V,S,cx=vp[view];V=V.copy();V[:,1]+=tr[2*vi+1]/PXM
            X,Z=project(view,V,sole,cx+tr[2*vi]);tid,bc,zb=rasterize(X,Z,m.F,mm.shape[1],mm.shape[0])
            s.data[view]=(V,X,Z,zb,mm,vnormals(V,m.F))
    def colours(s,tid,bc,exclude_views=()):
        """per pixel colour (H,W,3) and weight for a render given its triangle ids and barycentrics"""
        m=s.m;sel=tid>=0;f=m.F[tid[sel]];b=bc[sel];acc=np.zeros((sel.sum(),3));wacc=np.zeros(sel.sum())
        for view,(V,X,Z,zb,mm,N) in s.data.items():
            if view in exclude_views:continue
            x=(X[f]*b[...,None]).sum(1);z=(Z[f]*b).sum(1);n=(N[f]*b[...,None]).sum(1);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
            xi=np.clip(x[:,0].astype(int),0,mm.shape[1]-1);yi=np.clip(x[:,1].astype(int),0,mm.shape[0]-1)
            vis=(z<=zb[yi,xi]+.006)&mm[yi,xi]
            facing=np.clip(n@VIEWDIR[view],0,1)
            w=vis*facing**3*(facing>.25)
            col=np.stack([map_coordinates(s.im[...,c],[x[:,1]-.5,x[:,0]-.5],order=1,mode='nearest') for c in range(3)],1)
            acc+=col*w[:,None];wacc+=w
        if getattr(s,'guard',None) is not None:
            X,Z,zb,mm,N,im,cam=s.guard;R=m.P  # rest positions decide the face area
            x=(X[f]*b[...,None]).sum(1);z=(Z[f]*b).sum(1);n=(N[f]*b[...,None]).sum(1);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
            rp=(R[f]*b[...,None]).sum(1)
            xi=np.clip(x[:,0].astype(int),0,mm.shape[1]-1);yi=np.clip(x[:,1].astype(int),0,mm.shape[0]-1)
            vis=(z<=zb[yi,xi]+.004)&mm[yi,xi]
            face=np.clip((rp[:,1]-1.55)/.03,0,1)*np.clip((1.78-rp[:,1])/.03,0,1)*np.clip((rp[:,2]-.02)/.04,0,1)
            w=vis*np.clip(n[:,2],0,1)**2*face*6
            col=np.stack([map_coordinates(im[...,c],[x[:,1]-.5,x[:,0]-.5],order=1,mode='nearest') for c in range(3)],1)
            acc+=col*w[:,None];wacc+=w
        out=np.zeros(tid.shape+(3,));W=np.zeros(tid.shape)
        out[sel]=acc/np.maximum(wacc,1e-6)[:,None];W[sel]=wacc
        return out,W
GUARD=REFS+'/guard.png'
LM_GUARD={'eye.L':(536.0,129.3),'eye.R':(481.7,132.7),'subnasale':(509.0,168.3),'mouth.L':(541.7,188.3),'mouth.R':(488.0,190.0),'nose.L':(526.7,162.7),'nose.R':(493.0,163.0)}
def lm_points(m,P,heads):
    from headfit import landmark_vertices
    lv=landmark_vertices(m);out={}
    for k in LM_GUARD:
        out[k]=heads[m.names.index(k)] if k.startswith('eye') else P[lv[k]]
    return out
def guard_camera(m,P,heads):
    from scipy.optimize import least_squares
    L=lm_points(m,P,heads);keys=list(LM_GUARD);A=np.array([L[k] for k in keys]);B=np.array([LM_GUARD[k] for k in keys])
    def projp(p,X):
        s,rot,tx,ty,yaw,pitch=p;cy,sy=np.cos(yaw),np.sin(yaw);cp,sp=np.cos(pitch),np.sin(pitch)
        x=cy*X[:,0]+sy*X[:,2];z=-sy*X[:,0]+cy*X[:,2];y=cp*X[:,1]-sp*z;z2=sp*X[:,1]+cp*z
        cr,sr=np.cos(rot),np.sin(rot);u=s*(cr*x-sr*y)+tx;v=-s*(sr*x+cr*y)+ty
        return np.c_[u,v],-z2
    p0=[54.5/.0586,0,509,1.70*54.5/.0586+132,0,0]
    r=least_squares(lambda p:(projp(p,A)[0]-B).ravel(),p0)
    print('guard cam rms px',np.sqrt((r.fun**2).mean()).round(2),'yaw deg',np.degrees(r.x[4]).round(1))
    return lambda X:projp(r.x,X)
def add_guard(pt,m,P,heads):
    """adds the guard sheet face (sharper) as an extra view for the head only"""
    im=np.asarray(Image.open(GUARD).convert('RGB')).astype(float)/255;cam=guard_camera(m,P,heads)
    X,Z=cam(P);tid,bc,zb=rasterize(X,Z,m.F,im.shape[1],im.shape[0]);N=vnormals(P,m.F)
    mx=im.max(2);mn=im.min(2);sat=(mx-mn)/np.maximum(mx,1e-3);mm=(sat>.13)|(mx<.24)|(mx>.70)
    pt.guard=(X,Z,zb,mm,N,im,cam)
