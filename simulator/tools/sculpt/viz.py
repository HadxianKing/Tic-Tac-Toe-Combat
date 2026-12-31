import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys;
from mhfit import *
from PIL import Image
def overlay(m,P,heads,path,exclude=None):
    im,ms=masks();poses=load_poses();vp=views_posed(m,P,heads,poses);out=im.copy()
    for view,(mm,sole) in ms.items():
        V,S,cx=vp[view];mk,*_=model_mask(view,V,m.F,sole,cx,mm.shape)
        out[mk&~mm]=[1,0,0];out[mm&~mk]=out[mm&~mk]*.4+np.array([0,.45,1])*.6
    Image.fromarray((out[:990]*255).astype(np.uint8)).save(path)
def turntable(m,P,C,path,views=('front','right','back','left'),H=700,F=None):
    F=m.F if F is None else F;W=int(H*.55);s=H/1.95;imgs=[]
    for v in views:
        def proj(V):
            y=H-12-V[:,1]*s
            if v=='front':return np.c_[W/2+V[:,0]*s,y],-V[:,2]
            if v=='back':return np.c_[W/2-V[:,0]*s,y],V[:,2]
            if v=='left':return np.c_[W/2-V[:,2]*s,y],V[:,0]
            if v=='right':return np.c_[W/2+V[:,2]*s,y],-V[:,0]
        vd={'front':(0,0,-1),'back':(0,0,1),'left':(1,0,0),'right':(-1,0,0)}[v]
        L={'front':(.4,.7,1),'back':(-.4,.7,-1),'left':(-1,.7,.4),'right':(1,.7,.4)}[v]
        img,*_=shade(P,F,C,vd,L,W,H,proj);imgs.append(img)
    Image.fromarray((np.hstack(imgs)*255).astype(np.uint8)).save(path)
def headshots(m,P,C,path,H=420,F=None,center=None,views=('front','right','left'),light=None):
    F=m.F if F is None else F;s=H/0.36;W=int(H*.8)
    c=center if center is not None else np.array([0,1.66,0.08]);imgs=[]
    for v in views:
        def proj(V):
            y=H/2-(V[:,1]-c[1])*s
            if v=='front':return np.c_[W/2+(V[:,0]-c[0])*s,y],-V[:,2]
            if v=='left':return np.c_[W/2-(V[:,2]-c[2])*s,y],V[:,0]
            if v=='right':return np.c_[W/2+(V[:,2]-c[2])*s,y],-V[:,0]
            if v=='q34':
                a=np.radians(30);x=V[:,0]*np.cos(a)+V[:,2]*np.sin(a);z=-V[:,0]*np.sin(a)+V[:,2]*np.cos(a)
                return np.c_[W/2+(x-c[0])*s,y],-z
        vd={'front':(0,0,-1),'left':(1,0,0),'right':(-1,0,0),'q34':(-.5,0,-.87)}[v]
        L=light or {'front':(.5,.6,1),'left':(-1,.6,.5),'right':(1,.6,.5),'q34':(.6,.6,1)}[v]
        img,*_=shade(P,F,C,vd,L,W,H,proj);imgs.append(img)
    Image.fromarray((np.hstack(imgs)*255).astype(np.uint8)).save(path)
