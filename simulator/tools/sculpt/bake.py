import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys,json;
from sheet import *
from hair import TUBE0,NT
from scipy import ndimage as nd
ATLAS=2048
# name: (axis index, sign, region key, atlas rect x,y,w,h)
def layout(P):
    body=P[np.r_[0:TUBE0,TUBE0+NT*104:len(P)]];lo=body.min(0)-.01;hi=body.max(0)+.01
    hb=(np.array([-.15,1.45,-.16]),np.array([.15,1.89,.24]))
    L={'front':(2,1,'body',(0,0,660,960)),'back':(2,-1,'body',(660,0,660,960)),'left':(0,1,'body',(1320,0,310,960)),'right':(0,-1,'body',(1630,0,310,960)),
       'top':(1,1,'body',(0,960,660,310)),'bottom':(1,-1,'body',(660,960,660,310)),
       'hfront':(2,1,'head',(0,1270,400,590)),'hleft':(0,1,'head',(400,1270,400,590)),'hright':(0,-1,'head',(800,1270,400,590)),'hback':(2,-1,'head',(1200,1270,400,590)),'htop':(1,1,'head',(1320,960,400,310))}
    return L,{'body':(lo,hi),'head':hb}
def view_uv(axis,sign,lo,hi,X):
    """image axes for an orthographic view along +/-axis. returns u,v in 0..1 and depth 0..1 (0 = nearest the camera)"""
    if axis==2:ua,va=0,1;us=sign       # front (+z camera): u = +x ; back: u = -x
    elif axis==0:ua,va=2,1;us=-sign    # left camera at +x: u = -z ; right camera at -x: u = +z
    else:ua,va=0,2;us=1                # top: u=x, v=z (front at bottom); bottom flips v
    u=(X[:,ua]-lo[ua])/(hi[ua]-lo[ua]);u=u if us>0 else 1-u
    if axis==1:v=(X[:,va]-lo[va])/(hi[va]-lo[va]);v=v if sign>0 else 1-v
    else:v=1-(X[:,va]-lo[va])/(hi[va]-lo[va])
    d=(X[:,axis]-lo[axis])/(hi[axis]-lo[axis]);d=1-d if sign>0 else d
    return u,v,d
def hair_pattern(R):
    """cornrows: dark rows running front to back, about 1.7 cm apart, with lighter scalp partings"""
    ph=np.abs(((R[:,0]+.0085)/.017)%1-.5)*2   # 0 centre of a row, 1 parting
    twist=.5+.5*np.sin(R[:,2]/.006+R[:,0]*40)
    col=HAIR[None]*(0.75+0.55*twist[:,None]*(1-ph[:,None]))
    part=np.array([.16,.10,.075]);t=np.clip((ph-.82)/.18,0,1)[:,None]
    return col*(1-t)+part*t
def bake(m,P,heads,out_prefix,log=print):
    lk=Look(m,P,heads);L,regs=layout(P);hairv=lk.hair;Fs=m.F[~hairv[m.F].any(1)]
    full=np.nonzero(~hairv[m.F].any(1))[0]
    col=np.zeros((ATLAS,ATLAS,3));dep=np.ones((ATLAS,ATLAS));meta={}
    for name,(axis,sign,reg,(x0,y0,w,h)) in L.items():
        lo,hi=regs[reg];u,v,d=view_uv(axis,sign,lo,hi,P);X2=np.c_[u*w,v*h]
        tid,bc,zb=rasterize(X2,d,Fs,w,h);sel=tid>=0;tm=np.where(sel,full[np.maximum(tid,0)],-1)
        c,wt=lk.pt.colours(tm,bc);f=m.F[np.maximum(tm,0)]
        base=(lk.VC[f]*bc[...,None]).sum(2)
        a=np.clip(wt/.15,0,1)[...,None];img=base*(1-a)+c*a
        sc=lk.scalp[f].mean(-1)*sel
        Rp=(m.P[f]*bc[...,None]).sum(2).reshape(-1,3)
        from haircolour import cornrows
        hp=cornrows(Rp).reshape(h,w,3)
        # where a photo sees the hair, keep some of its real colour, only where it really shows hair (dark), so forehead skin never lands on the scalp
        dark=np.clip((.22-c.mean(-1,keepdims=True))/.1,0,1)
        hp=hp*(1-.55*a*dark)+c*.55*a*dark
        img=img*(1-sc[...,None])+hp*sc[...,None]
        # fill the background with the nearest surface colour so filtering never fetches background
        idx=nd.distance_transform_edt(~sel,return_distances=False,return_indices=True);img=img[idx[0],idx[1]]
        col[y0:y0+h,x0:x0+w]=img;dd=np.where(sel,zb,1.0);dep[y0:y0+h,x0:x0+w]=dd
        meta[name]=dict(axis=axis,sign=sign,region=reg,rect=[x0,y0,w,h])
        log(name,'covered %.0f%%'%(sel.mean()*100))
    meta['regions']={k:[list(map(float,a)),list(map(float,b))] for k,(a,b) in regs.items()}
    Image.fromarray((col.clip(0,1)*255).astype(np.uint8)).save(out_prefix+'-colour.jpg',quality=88,optimize=True,progressive=True)
    dimg=Image.fromarray((dep.clip(0,1)*255).astype(np.uint8)).resize((ATLAS//2,ATLAS//2),Image.NEAREST)
    dimg.save(out_prefix+'-depth.png',optimize=True)
    json.dump(meta,open(out_prefix+'-layout.json','w'),indent=1)
    return lk
if __name__=='__main__':
    m=Model();d=np.load(WORK+'/v_combo2_dressed.npz')
    lk=bake(m,d['P'],d['heads'],WORK+'/king-atlas')
    np.save(WORK+'/king_vc.npy',lk.VC)
