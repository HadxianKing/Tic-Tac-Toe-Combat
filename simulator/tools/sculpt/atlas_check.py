import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys,json;
from bake import *
from scipy.ndimage import map_coordinates
def shader_lookup(Rp,Rn,col,dep,meta):
    """numpy twin of the game shader: rest position/normal -> colour"""
    acc=np.zeros((len(Rp),3));wsum=np.zeros(len(Rp))
    regs={k:(np.array(a),np.array(b)) for k,(a,b) in meta['regions'].items()}
    for name,v in meta.items():
        if name=='regions':continue
        lo,hi=regs[v['region']];u,vv,d=view_uv(v['axis'],v['sign'],lo,hi,Rp);x0,y0,w,h=v['rect']
        inb=(u>0)&(u<1)&(vv>0)&(vv<1)&(Rp>=lo).all(1)&(Rp<=hi).all(1)
        px=x0+u*w;py=y0+vv*h
        c=np.stack([map_coordinates(col[...,k],[py-.5,px-.5],order=1,mode='nearest') for k in range(3)],1)
        dt=map_coordinates(dep,[py/2-.5,px/2-.5],order=0,mode='nearest')
        tol=.03 if v['region']=='body' else .06
        ok=inb&(np.abs(d-dt)<tol)
        ax=np.zeros(3);ax[v['axis']]=v['sign'];f=np.clip(Rn@ax,0,1)**4*ok*(6 if v['region']=='head' else 1)
        acc+=c*f[:,None];wsum+=f
    return acc/np.maximum(wsum,1e-6)[:,None],wsum
