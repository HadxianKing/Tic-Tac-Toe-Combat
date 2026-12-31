import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import numpy as np
def rasterize(V2,Z,F,W,H):
    """V2: Nx2 pixel coords (x right, y down), Z: depth (smaller = nearer). Returns tri id (-1 none), barycentrics (H,W,3), depth."""
    zb=np.full((H,W),np.inf,np.float32);tid=np.full((H,W),-1,np.int32);bc=np.zeros((H,W,3),np.float32)
    A=V2[F[:,0]];B=V2[F[:,1]];C=V2[F[:,2]]
    x0=np.floor(np.minimum(np.minimum(A[:,0],B[:,0]),C[:,0])).astype(int);x1=np.ceil(np.maximum(np.maximum(A[:,0],B[:,0]),C[:,0])).astype(int)
    y0=np.floor(np.minimum(np.minimum(A[:,1],B[:,1]),C[:,1])).astype(int);y1=np.ceil(np.maximum(np.maximum(A[:,1],B[:,1]),C[:,1])).astype(int)
    x0=np.clip(x0,0,W-1);x1=np.clip(x1,0,W-1);y0=np.clip(y0,0,H-1);y1=np.clip(y1,0,H-1)
    den=(B[:,1]-C[:,1])*(A[:,0]-C[:,0])+(C[:,0]-B[:,0])*(A[:,1]-C[:,1])
    for t in np.nonzero((x1>=x0)&(y1>=y0)&(np.abs(den)>1e-12))[0]:
        xs=np.arange(x0[t],x1[t]+1)+.5;ys=np.arange(y0[t],y1[t]+1)+.5
        X,Y=np.meshgrid(xs,ys)
        a=((B[t,1]-C[t,1])*(X-C[t,0])+(C[t,0]-B[t,0])*(Y-C[t,1]))/den[t]
        b=((C[t,1]-A[t,1])*(X-C[t,0])+(A[t,0]-C[t,0])*(Y-C[t,1]))/den[t]
        c=1-a-b;m=(a>=-1e-4)&(b>=-1e-4)&(c>=-1e-4)
        if not m.any():continue
        z=a*Z[F[t,0]]+b*Z[F[t,1]]+c*Z[F[t,2]]
        sl=(slice(y0[t],y1[t]+1),slice(x0[t],x1[t]+1))
        cur=zb[sl];m&=z<cur
        if not m.any():continue
        cur[m]=z[m];tid[sl][m]=t
        bb=bc[sl];bb[...,0][m]=a[m];bb[...,1][m]=b[m];bb[...,2][m]=c[m]
    return tid,bc,zb
def vnormals(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);N=np.zeros_like(V)
    for k in range(3):np.add.at(N,F[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def shade(V,F,C,view_dir,light,W,H,proj,bg=(60,60,64)):
    """proj(V)->(V2,Z). C per-vertex colour (N,3) 0..1 linear-ish, or callable(tid,bc)->(H,W,3)."""
    V2,Z=proj(V);tid,bc,zb=rasterize(V2,Z,F,W,H);N=vnormals(V,F)
    m=tid>=0;img=np.zeros((H,W,3),np.float32);img[:]=np.array(bg)/255
    f=F[tid[m]];b=bc[m]
    n=(N[f]*b[...,None]).sum(1);n/=np.linalg.norm(n,axis=1,keepdims=True)
    if callable(C):col=C(tid,bc)[m]
    else:col=(C[f]*b[...,None]).sum(1)
    L=np.array(light,float);L/=np.linalg.norm(L)
    d=np.clip(n@L,0,1);vd=-np.array(view_dir,float);vd/=np.linalg.norm(vd)
    amb=.38+.12*np.clip(n[:,1],-1,1);h=(L+vd);h/=np.linalg.norm(h);spec=.08*np.clip(n@h,0,1)**30
    img[m]=np.clip(col*(amb+.75*d)[:,None]+spec[:,None],0,1)
    return img,tid,bc,zb
def fillmask(V2,F,W,H):
    from PIL import Image,ImageDraw
    im=Image.new('L',(W,H),0);d=ImageDraw.Draw(im);T=V2[F]
    for t in T:d.polygon([tuple(t[0]),tuple(t[1]),tuple(t[2])],fill=255)
    return np.asarray(im)>0
