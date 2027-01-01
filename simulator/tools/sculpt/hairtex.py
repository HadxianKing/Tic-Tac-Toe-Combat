"""Fibre textures for hair cards, drawn from thousands of fine curved fibres (tileable along the twist).
 twist: a whole two-strand twist per column (MakeHuman-style card), frizzy edges in the alpha
 frizz: sparse fine flyaways only, for a halo round geometry twists"""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import numpy as np
from PIL import Image,ImageDraw
W=1024;H=1024
def fibres(draw,rng,x0,w,kind):
    cx=x0+w/2
    if kind=='twist':
        pass   # body drawn per pixel in body()
    # frizz: short curly fibres leaving the body, more toward the edges
    n=1400 if kind=='twist' else 900
    for f in range(n):
        y=rng.uniform(0,H);side=rng.choice([-1,1])
        start=cx+side*w*(.16 if kind=='twist' else rng.uniform(.05,.3))
        L=rng.uniform(10,55);ang=rng.uniform(-.9,.9)+(0 if side>0 else np.pi)
        pts=[(start,y)];x,yy=start,y;curl=rng.uniform(-.25,.25)
        for k in range(7):
            ang+=curl+rng.normal(0,.25);x+=np.cos(ang)*L/7;yy+=np.sin(ang)*L/7*.8+L/30;pts.append((x,yy))
        if max(abs(p[0]-cx) for p in pts)>w*.49:continue
        g=int(np.clip(rng.normal(170,40),60,255));a=int(np.clip(rng.normal(170 if kind=='twist' else 140,40),50,255))
        for dy in (-H,0,H):draw.line([(px,py+dy) for px,py in pts],fill=(g,g,g,a),width=1)
def body(rng,img_a,x0,w):
    """two strands wound round each other, each a bundle of fine fibres, shaded as round bundles"""
    pitch=H/rng.integers(5,7)   # whole turns per tile so it repeats
    ys,xs=np.mgrid[0:H,int(x0):int(x0+w)].astype(float);cx=x0+w/2
    A=w*.13;hw=w*.17;out=np.zeros(xs.shape+(4,));zbest=np.full(xs.shape,-9.)
    fib=rng.normal(0,1,4096)
    for s in range(2):
        th=2*np.pi*(ys/pitch+s*.5);xc=cx+np.sin(th)*A;z=np.cos(th)
        d=(xs-xc)/hw;inside=np.abs(d)<1
        q=(d*9+ys/pitch*2*np.pi*1.5+s*3)   # fibres run along the strand's helix
        n=np.interp(q*40%4096,np.arange(4096),fib)+.5*np.interp(q*97%4096,np.arange(4096),fib)
        lum=.62+.16*n
        lum*=.45+.55*np.sqrt(np.clip(1-d*d,0,1))*(.7+.3*(z+1)/2)
        sel=inside&(z>zbest)
        out[sel,0]=lum[sel];out[sel,3]=1;zbest[sel]=z[sel]
    # small gaps at the edges so the outline is never a clean line
    edge=rng.random(xs.shape)<.08;out[edge&(out[...,3]>0)&(np.abs(xs-cx)>w*.26),3]=0
    img_a[:,int(x0):int(x0+w)]=np.where(out[...,3:]>0,np.c_[np.repeat(out[...,:1],3,-1)*255,out[...,3:]*255].reshape(out.shape),img_a[:,int(x0):int(x0+w)])
def make(kind,seed,path):
    rng=np.random.default_rng(seed);img=Image.new('RGBA',(W,H),(128,128,128,0));d=ImageDraw.Draw(img)
    for c in range(4):fibres(d,rng,c*W/4,W/4,kind)
    a=np.asarray(img).astype(float)
    if kind=='twist':
        b=np.zeros_like(a)
        for c in range(4):body(rng,b,c*W/4,W/4)
        a=np.where(b[...,3:]>0,b,a)
    # bleed colour into transparent texels so filtering never pulls in grey fringes
    from scipy import ndimage as nd
    idx=nd.distance_transform_edt(a[...,3]<8,return_distances=False,return_indices=True);a[...,:3]=a[idx[0],idx[1],:3]
    img=Image.fromarray(np.clip(a,0,255).astype(np.uint8),'RGBA');img.save(path);return img
if __name__=='__main__':
    for kind,seed in (('twist',4),('frizz',6)):
        make(kind,seed,WORK+'/hair-'+kind+'.png').resize((512,512),Image.LANCZOS).save(WORK+'/king-hair-'+kind+'.png',optimize=True)
