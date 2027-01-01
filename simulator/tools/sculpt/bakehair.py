"""Bakes the owner's 3x hair mix (about 460 twists) into one light hairstyle: three nested shells that
follow the hair's own volume, each carrying a colour+alpha texture and a normal map baked from the twists
that lie in its depth slice (outer, middle, inner). Same look from the front and side, a small fraction of
the points and no see-through frizz for the phone to sort.
Shell coordinates: a capsule round the head centre, azimuth (0 at the back, the seam at the face, where
there is no hair) and 'down' (arc length from the crown over the top, then straight down below the centre)."""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import json,pickle
from sheet import *
from hair import head_frame,TUBE0,NT
from raster import rasterize
def rasterize_peel(V2,Z,F,W,H,zmin):
    """like rasterize, but only surfaces farther than zmin per pixel (depth peeling)"""
    zb=np.full((H,W),np.inf,np.float32);tid=np.full((H,W),-1,np.int32);bc=np.zeros((H,W,3),np.float32)
    A=V2[F[:,0]];B=V2[F[:,1]];C=V2[F[:,2]]
    x0=np.clip(np.floor(np.minimum(np.minimum(A[:,0],B[:,0]),C[:,0])).astype(int),0,W-1);x1=np.clip(np.ceil(np.maximum(np.maximum(A[:,0],B[:,0]),C[:,0])).astype(int),0,W-1)
    y0=np.clip(np.floor(np.minimum(np.minimum(A[:,1],B[:,1]),C[:,1])).astype(int),0,H-1);y1=np.clip(np.ceil(np.maximum(np.maximum(A[:,1],B[:,1]),C[:,1])).astype(int),0,H-1)
    den=(B[:,1]-C[:,1])*(A[:,0]-C[:,0])+(C[:,0]-B[:,0])*(A[:,1]-C[:,1])
    for t in np.nonzero((x1>=x0)&(y1>=y0)&(np.abs(den)>1e-12))[0]:
        X,Y=np.meshgrid(np.arange(x0[t],x1[t]+1)+.5,np.arange(y0[t],y1[t]+1)+.5)
        a=((B[t,1]-C[t,1])*(X-C[t,0])+(C[t,0]-B[t,0])*(Y-C[t,1]))/den[t];b=((C[t,1]-A[t,1])*(X-C[t,0])+(A[t,0]-C[t,0])*(Y-C[t,1]))/den[t];c=1-a-b
        m=(a>=-1e-4)&(b>=-1e-4)&(c>=-1e-4)
        if not m.any():continue
        z=a*Z[F[t,0]]+b*Z[F[t,1]]+c*Z[F[t,2]];sl=(slice(y0[t],y1[t]+1),slice(x0[t],x1[t]+1))
        cur=zb[sl];m&=(z<cur)&(z>zmin[sl])
        if not m.any():continue
        cur[m]=z[m];tid[sl][m]=t;bb=bc[sl];bb[...,0][m]=a[m];bb[...,1][m]=b[m];bb[...,2][m]=c[m]
    return tid,bc,zb
from PIL import Image
from scipy import ndimage as nd
R0=.10;YDOWN=.20                       # capsule: 10 cm sphere arc over the top, then 20 cm straight down
SMAX=R0*np.pi/2+YDOWN
TW,TH=2048,680                         # each layer's texture; three layers stack into a 2048x2048 atlas
GU,GV=112,56                           # shell grid
def to_cap(X,c):
    d=X-c;th=np.arctan2(d[:,0],-d[:,2])            # 0 at the back, +-pi at the face
    hor=np.hypot(d[:,0],d[:,2]);el=np.arctan2(d[:,1],hor)   # elevation
    up=d[:,1]>0
    s=np.where(up,R0*(np.pi/2-el),R0*np.pi/2-d[:,1])
    r=np.where(up,np.linalg.norm(d,axis=1),hor)
    return th,s,r
def from_cap(th,s,r,c):
    up=s<R0*np.pi/2;el=np.pi/2-s/R0
    dirh=np.stack([np.sin(th),np.zeros_like(th),-np.cos(th)],-1)
    P_up=c+r[...,None]*(np.cos(el)[...,None]*dirh+np.sin(el)[...,None]*np.array([0,1.,0]))
    P_dn=c+r[...,None]*dirh+np.array([0,1.,0])*(-(s-R0*np.pi/2))[...,None]
    return np.where(up[...,None],P_up,P_dn)
def px(th,s):return np.c_[(th+np.pi)/(2*np.pi)*TW,s/SMAX*TH]
def load_hair():
    core,twist,frizz=pickle.load(open(WORK+'/hair_mix.pkl','rb'))[3]
    ftex=np.asarray(Image.open(WORK+'/king-hair-frizz.png').convert('RGBA')).astype(float)/255
    ttex=np.asarray(Image.open(WORK+'/king-hair-twist.png').convert('RGBA')).astype(float)/255
    return [(core,None,.8),(twist,ttex,1.45),(frizz,ftex,1.0)]
lin2srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,None)**(1/2.4)-.055)
def main():
    m=Model();d=np.load(WORK+'/v_combo2_dressed.npz');P,heads=d['P'],d['heads'];c=head_frame(P,heads,m.names)
    # head surface radius in capsule coordinates (outermost head point per texel), at low resolution
    keep=~((m.F>=TUBE0)&(m.F<TUBE0+NT*104)).any(1);Fh=m.F[keep]
    th,s,r=to_cap(P,c);V2=px(th,s)/4;bad=np.abs(th[Fh].max(1)-th[Fh].min(1))>np.pi
    tid,bc,zb=rasterize(V2,-r,Fh[~bad],TW//4,TH//4);rh=np.where(tid>=0,-zb,.05);rh=nd.grey_closing(rh,5)
    # every hair triangle with its colour, normal and texture
    parts=load_hair();tris=[];
    allV=[];allF=[];allC=[];allUV=[];allT=[];o=0
    for k,(p,tex,gain) in enumerate(parts):
        allV.append(p['P']);allF.append(p['F']+o);allC.append(p['C']*gain);allUV.append(p['UV']);allT.append(np.full(len(p['F']),k));o+=len(p['P'])
    V=np.concatenate(allV);F=np.concatenate(allF);C=np.concatenate(allC);UV=np.concatenate(allUV);kind=np.concatenate(allT)
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12
    th,s,r=to_cap(V,c);V2=px(th,s);bad=np.abs(th[F].max(1)-th[F].min(1))>np.pi;F=F[~bad];fn=fn[~bad];kind=kind[~bad]
    # outer hair radius per texel
    tid,bc,zb=rasterize(V2/4,-r,F,TW//4,TH//4);ro=np.where(tid>=0,-zb,0);ro=nd.grey_dilation(ro,3);ro=np.maximum(ro,rh+.004)
    def sample(img,uv):  # nearest lookup in a low-res map from capsule pixels
        x=np.clip((uv[:,0]/4).astype(int),0,img.shape[1]-1);y=np.clip((uv[:,1]/4).astype(int),0,img.shape[0]-1);return img[y,x]
    cent=V2[F].mean(1);rc=r[F].mean(1);hh=sample(rh,cent);oo=sample(ro,cent)
    frac=np.clip((rc-hh)/np.maximum(oo-hh,1e-3),0,.999);slab=(frac*3).astype(int)   # 0 inner, 1 middle, 2 outer
    atlas=np.zeros((2048,2048,4));nmap=np.zeros((2048,2048,3))+[.5,.5,1]
    texs=[None,parts[1][1],parts[2][1]]
    shells=[]
    zmin=np.full((TH,TW),-np.inf,np.float32);depths=[]
    for k in range(3):
        Fk=F;fk=fn;kk=kind
        tid,bc,zb=rasterize_peel(V2,-r,Fk,TW,TH,zmin);hit=tid>=0
        zmin=np.where(hit,zb+.0025,zmin+0).astype(np.float32);depths.append(np.where(hit,-zb,np.nan))
        f=Fk[np.maximum(tid,0)];w=bc
        col=(C[f]*w[...,None]).sum(2);uv=(UV[f]*w[...,None]).sum(2);alpha=hit.astype(float)
        for t in (1,2):   # cards: their own fibre texture's grey and alpha
            mt=hit&(kk[np.maximum(tid,0)]==t)
            if mt.any():
                tx=texs[t];u=np.clip((uv[mt,0]*tx.shape[1]).astype(int),0,tx.shape[1]-1);v=((uv[mt,1]%1)*tx.shape[0]).astype(int)%tx.shape[0]
                col[mt]=col[mt]*tx[v,u,:3].mean(-1,keepdims=True)*1.0;alpha[mt]=tx[v,u,3]
        # light baked into the colour: deeper layers sit in the shade of the ones above
        col*=(1.0,.78,.6)[k]
        n=fk[np.maximum(tid,0)]
        # shell frame per texel: tangent along azimuth, bitangent down, normal outward
        TH_=(np.arange(TW)+.5)/TW*2*np.pi-np.pi;S_=(np.arange(TH)+.5)/TH*SMAX
        tt,ss=np.meshgrid(TH_,S_);up=ss<R0*np.pi/2;el=np.pi/2-ss/R0
        dirh=np.stack([np.sin(tt),0*tt,-np.cos(tt)],-1);tang=np.stack([np.cos(tt),0*tt,np.sin(tt)],-1)
        nout=np.where(up[...,None],np.cos(el)[...,None]*dirh+np.sin(el)[...,None]*np.array([0,1.,0]),dirh)
        bit=np.cross(nout,tang)   # points down the shell (increasing s)
        n=np.where((np.einsum('ijk,ijk->ij',n,nout)<0)[...,None],-n,n)
        nt=np.stack([np.einsum('ijk,ijk->ij',n,tang),np.einsum('ijk,ijk->ij',n,bit),np.einsum('ijk,ijk->ij',n,nout)],-1)
        nt[...,2]=np.maximum(nt[...,2],.25);nt/=np.linalg.norm(nt,axis=-1,keepdims=True)
        # pad colour outward so filtering never pulls in black
        idx=nd.distance_transform_edt(~hit,return_distances=False,return_indices=True);col=col[idx[0],idx[1]];nt=nt[idx[0],idx[1]]
        y0=k*(TH+4)
        atlas[y0:y0+TH,:,:3]=lin2srgb(np.clip(col,0,1));atlas[y0:y0+TH,:,3]=alpha*np.clip(.0+hit,0,1)
        nmap[y0:y0+TH]=nt*.5+.5
        # shell surface: radius in the middle of this slab, smoothed, from the low-res maps
        GT=(np.arange(GU+1))/GU*2*np.pi-np.pi;GS=np.arange(GV+1)/GV*SMAX
        gt,gs=np.meshgrid(GT,GS);gx=np.clip(((gt+np.pi)/(2*np.pi)*TW/4).astype(int),0,TW//4-1);gy=np.clip((gs/SMAX*TH/4).astype(int),0,TH//4-1)
        dk=depths[-1];lo=dk[::4,::4];ok=~np.isnan(lo)
        fill=np.where(ok,lo,0);wgt=ok.astype(float)
        sm=nd.gaussian_filter(fill,3)/np.maximum(nd.gaussian_filter(wgt,3),1e-6)
        base=np.where(nd.gaussian_filter(wgt,3)>1e-3,sm,rh+.003)
        rr=np.maximum(base[gy,gx]-.001,rh[gy,gx]+.002)
        rr=nd.uniform_filter(rr,3,mode='nearest')
        Pg=from_cap(gt,gs,rr,c)
        uvg=np.stack([(gt+np.pi)/(2*np.pi),(y0+gs/SMAX*TH)/2048],-1)
        cov=nd.grey_dilation(alpha,size=(TH//GV*2+1,TW//GU*2+1))[np.clip((gs/SMAX*TH).astype(int),0,TH-1),np.clip(((gt+np.pi)/(2*np.pi)*TW).astype(int),0,TW-1)]>0
        shells.append((Pg,uvg,cov))
        print('layer',k,'covered %.0f%%'%(100*hit.mean()))
    Image.fromarray((np.clip(atlas,0,1)*255).astype(np.uint8),'RGBA').save(WORK+'/king-hair-baked.png',optimize=True)
    Image.fromarray((np.clip(nmap,0,1)*255).astype(np.uint8)).save(WORK+'/king-hair-baked-normal.png',optimize=True)
    # one mesh: the three shells, keeping only grid cells that carry hair
    Vs=[];UVs=[];Fs=[];o=0
    for Pg,uvg,cov in shells:
        Vs.append(Pg.reshape(-1,3));UVs.append(uvg.reshape(-1,2))
        for i in range(GV):
            for j in range(GU):
                if not (cov[i,j] or cov[i+1,j] or cov[i,j+1] or cov[i+1,j+1]):continue
                a=o+i*(GU+1)+j;b=a+1;cc=a+GU+1;dd=cc+1;Fs+=[[a,cc,b],[b,cc,dd]]
        o+=len(Pg.reshape(-1,3))
    Vm=np.concatenate(Vs);UVm=np.concatenate(UVs);Fm=np.array(Fs)
    used=np.unique(Fm);remap=-np.ones(len(Vm),int);remap[used]=np.arange(len(used));Vm=Vm[used];UVm=UVm[used];Fm=remap[Fm]
    np.savez(WORK+'/hair_baked.npz',P=Vm,UV=UVm,F=Fm)
    print('baked mesh',len(Vm),'points',len(Fm),'triangles')
if __name__=='__main__':
    main()
    # textures at half size, as the game loads them: colour and normal JPEGs, the cut-out as a grey JPEG
    a=Image.open(WORK+'/king-hair-baked.png').resize((1024,1024),Image.LANCZOS)
    a.convert('RGB').save(WORK+'/king-hair-baked-colour.jpg',quality=85,optimize=True,progressive=True)
    a.getchannel('A').save(WORK+'/king-hair-baked-alpha.jpg',quality=88)
    Image.open(WORK+'/king-hair-baked-normal.png').resize((1024,1024),Image.LANCZOS).convert('RGB').save(WORK+'/king-hair-baked-normal.jpg',quality=85,optimize=True)
