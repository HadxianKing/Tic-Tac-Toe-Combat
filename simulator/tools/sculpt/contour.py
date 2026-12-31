import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys;
from common import *
from scipy import ndimage as nd
AX={'front':(np.array([1,0,0]),),'back':(np.array([-1,0,0]),),'left':(np.array([0,0,-1]),),'right':(np.array([0,0,1]),)}
def img_to_3d(view,nx,ny):
    """image-plane vector (px, y down) -> 3D posed-space unit-ish vector (metres per px scaled later)"""
    ex=AX[view][0];ey=np.array([0,-1,0])
    return nx[:,None]*ex+ny[:,None]*ey
def samples(m,V,F,view,mm,sole,cx,exclude=None,clamp=40):
    """returns vertex ids, 3D directions (posed space unit), residual px (desired move along dir, + = outward)"""
    H,W=mm.shape;mk,tid,bc,zb=model_mask(view,V,F,sole,cx,mm.shape)
    sd=nd.distance_transform_edt(~mm)-nd.distance_transform_edt(mm)   # + outside photo
    b=mk&~nd.binary_erosion(mk);ys,xs=np.nonzero(b)
    sm=nd.gaussian_filter(mk.astype(float),2.0);gy,gx=np.gradient(sm);nx=-gx[ys,xs];ny=-gy[ys,xs];nn=np.hypot(nx,ny)+1e-9;nx/=nn;ny/=nn
    t=tid[ys,xs];bb=bc[ys,xs];vid=F[t,np.argmax(bb,1)]
    # residual: photo boundary distance measured at the model boundary pixel; move outward by -sd
    r=-sd[ys,xs];r=np.clip(r,-clamp,clamp)
    keep=np.ones(len(vid),bool)
    if exclude is not None:keep&=~exclude[vid]
    d3=img_to_3d(view,nx,ny)
    return vid[keep],d3[keep],r[keep],(ys[keep],xs[keep])
