import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import os
# King's pick (2026-12-31): MakeHuman face above the nose, the Blender version (base head) from the
# nose down with a slightly fuller chin, and the Blender version's braids.
import sys;
from headfit import *
from sheet import dress
from hair import TUBE0,NT
m=Model();sh=Shape(m);bw=np.load(WORK+'/mh_w.npy');hs=HeadShape(m,bw,sh);hw=np.load(WORK+'/mh_head_w.npy')
Dh=np.tensordot(hw,hs.D,1)                      # MakeHuman face and head slider moves
c=np.load(WORK+'/v_combo.npz');P,heads=c['P'].copy(),c['heads'].copy()
R=m.P;hand,headw,hair=regions(m)
nose_y=R[387,1]                                  # subnasale on the base mesh
t=np.clip((nose_y-.004-R[:,1])/.016,0,1)        # 0 above the nose, 1 from 2 cm under it
t*=np.clip((R[:,2]-.0)/.04,0,1)*np.clip(headw,0,1)*~hair   # front of the face only
t=t*t*(3-2*t)
# place the base (Blender) lower face under the MakeHuman upper face: similarity fitted on the skull and upper face
# fitted on the mouth (scale and shift only), so the lips stay where the photo's lips are painted
up=np.nonzero(~hair&(np.abs(R[:,0])<.035)&(R[:,1]>nose_y-.036)&(R[:,1]<nose_y-.006)&(R[:,2]>.12))[0]
A=R[up];B=P[up];ma,mb=A.mean(0),B.mean(0);sc=np.sqrt(((B-mb)**2).sum()/((A-ma)**2).sum());target=sc*(R-ma)+mb
print('similarity scale %.3f'%sc)
P=P*(1-t[:,None])+target*t[:,None]
chin=float(sys.argv[1]) if len(sys.argv)>1 else .45
Dc=m.delta('chin/chin-prominent-incr',chin)+m.delta('chin/chin-height-incr',chin*.5)+m.delta('chin/chin-width-incr',chin*.3)
P+=Dc*t[:,None]
# King 05:12Z: the Blender version's hair. Put the Blender (base) skull under the MakeHuman face, scaled and
# placed on the brow and eyes, so its braids sit on the scalp the way they do on the Blender version.
br_=np.nonzero(~hair&(np.abs(R[:,0])<.06)&(R[:,1]>nose_y+.01)&(R[:,1]<1.765)&(R[:,2]>.08))[0]
A2=R[br_];B2=P[br_];ma2,mb2=A2.mean(0),B2.mean(0);sc2=np.sqrt(((B2-mb2)**2).sum()/((A2-ma2)**2).sum())
skull_t=sc2*(R-ma2)+mb2
sk=np.clip(headw,0,1)*~hair*np.clip((.05-R[:,2])/.06,0,1)*np.clip((R[:,1]-1.50)/.06,0,1)
sk=np.maximum(sk,np.clip(headw,0,1)*~hair*np.clip((R[:,1]-1.775)/.02,0,1))
for _ in range(4):
    nb=np.zeros_like(sk);nc=np.zeros(len(sk))
    for a_,b_ in ((0,1),(1,2),(2,0),(1,0),(2,1),(0,2)):np.add.at(nb,m.F0[:,a_],sk[m.F0[:,b_]]);np.add.at(nc,m.F0[:,a_],1)
    sk=.5*sk+.5*nb/np.maximum(nc,1)
sk*=~hair
P=P*(1-sk[:,None])+skull_t*sk[:,None]
print('skull scale %.3f'%sc2)
np.savez(WORK+'/v_combo2.npz',P=P,heads=heads)
P2,beard,scalp=dress(m,P,heads)
b=np.load(WORK+'/v_blender_dressed.npz');hb=np.load(WORK+'/v_blender.npz')['heads']
hi=m.names.index('head');br=np.arange(TUBE0,TUBE0+NT*104)
P2[br]=sc2*(b['P'][br]-ma2)+mb2   # the Blender version's braids, carried with its skull
np.savez(WORK+'/v_combo2_dressed.npz',P=P2,heads=heads)
print('lower face verts',(t>.5).sum())
