"""Atlas for the new hair: the scalp under the twists painted as dense dark-brown root hair with a soft,
even hairline (no per-triangle zigzag), so no dark shiny base or forehead triangles show between twists.
Writes king-atlas-colour-hair.jpg beside the live atlas; the live atlas is left as it is."""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import json
from bake import *
from PIL import Image
def hairline_weight(R):
    """0 on the face, 1 on the scalp, a soft 8 mm edge at the original hairline (the face keeps its forehead)"""
    x,y,z=R[...,0],R[...,1],R[...,2];fr=np.clip((z+.02)/.16,0,1)
    hy=1.62+0.165*fr**.8-0.05*np.clip((np.abs(x)-.045)/.035,0,1)*fr
    t=np.clip((y-(hy-.001))/.008,0,1);return t*t*(3-2*t)
def h3(X,k):
    """smooth value noise from the rest position"""
    g=np.floor(X*k);f=X*k-g;f=f*f*(3-2*f)
    def h(o):
        q=g+o;v=np.sin(q[...,0]*127.1+q[...,1]*311.7+q[...,2]*74.7)*43758.5453;return v-np.floor(v)
    a=[h(np.array(o)) for o in [(0,0,0),(1,0,0),(0,1,0),(1,1,0),(0,0,1),(1,0,1),(0,1,1),(1,1,1)]]
    lx=lambda p,q,t:p+(q-p)*t
    return lx(lx(lx(a[0],a[1],f[...,0]),lx(a[2],a[3],f[...,0]),f[...,1]),lx(lx(a[4],a[5],f[...,0]),lx(a[6],a[7],f[...,0]),f[...,1]),f[...,2])
ROOT=np.array([.050,.036,.030]);BODY=np.array([.105,.072,.054])
def root_hair(R):
    """short dense hair lying back: fine fibres stretched front to back, with clumps and a little warmth"""
    fib=h3(R*np.array([1,1,.12]),900.)*.6+h3(R*np.array([1,1,.15]),380.)*.4
    clump=h3(R,90.)
    t=np.clip(.25+.55*fib+.3*(clump-.5),0,1)[...,None]
    return ROOT+(BODY-ROOT)*t
if __name__=='__main__':
    m=Model();d=np.load(WORK+'/v_combo2_dressed.npz');P=d['P']
    L,regs=layout(P);hw=regions(m)[1]>.2
    keepF=~((m.F>=TUBE0)&(m.F<TUBE0+NT*104)).any(1);Fs=m.F[keepF]
    col=np.asarray(Image.open(WORK+'/king-atlas-colour.jpg')).astype(float)/255
    srgb2lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);lin2srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,None)**(1/2.4)-.055)
    for name,(axis,sign,reg,(x0,y0,w,h)) in L.items():
        lo,hi=regs[reg];u,v,dd=view_uv(axis,sign,lo,hi,P);X2=np.c_[u*w,v*h]
        tid,bc,zb=rasterize(X2,dd,Fs,w,h);sel=tid>=0
        f=Fs[np.maximum(tid,0)];R=(P[f]*bc[...,None]).sum(2)
        head=(hw[f].astype(float)*bc).sum(-1)
        wgt=hairline_weight(R)*np.clip((head-.3)/.4,0,1)*sel
        if wgt.max()==0:continue
        img=col[y0:y0+h,x0:x0+w].copy()
        if axis!=1:
            # the old hairline came in triangles: over the band just below the new hairline, take the
            # forehead skin from 2 cm lower down, so the triangles go and the skin runs up to the hair
            x,y,z=R[...,0],R[...,1],R[...,2];fr=np.clip((z+.02)/.16,0,1)
            hy=1.62+0.165*fr**.8-0.05*np.clip((np.abs(x)-.045)/.035,0,1)*fr
            band=sel&(y>hy-.024)&(y<hy+.006)&(head>.5)
            dv=int(round(.02/(hi[1]-lo[1])*h))
            yy,xx=np.nonzero(band);src=np.clip(yy+dv,0,h-1)
            ok=sel[src,xx];yy,xx,src=yy[ok],xx[ok],src[ok]
            blend=np.clip((y[yy,xx]-(hy[yy,xx]-.024))/.004,0,1)[:,None]
            img[yy,xx]=img[yy,xx]*(1-blend)+img[src,xx]*blend
        hair=np.clip(root_hair(R)*1.8,0,1)   # sRGB, matched to how the twists' colours show in the game
        img=img*(1-wgt[...,None])+hair*wgt[...,None]
        # carry the new colour into the background texels next to the surface, as the bake does
        idx=nd.distance_transform_edt(~sel,return_distances=False,return_indices=True);img=np.where(sel[...,None],img,img[idx[0],idx[1]])
        col[y0:y0+h,x0:x0+w]=img;print(name,'repainted %.1f%%'%(100*(wgt>0).mean()))
    Image.fromarray((np.clip(col,0,1)*255).astype(np.uint8)).save(WORK+'/king-atlas-colour-hair.jpg',quality=88,optimize=True,progressive=True)
