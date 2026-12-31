import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys,json;
from contour import *
from posefit import pose_from
from scipy.optimize import lsq_linear
SK=json.load(open(MH+'rigs/default.mhskel'))
PAIRS=['measure/measure-%s'%n for n in ['neck-circ','neck-height','upperarm-circ','upperarm-length','lowerarm-length','upperleg-height','lowerleg-height','thigh-circ','calf-circ','knee-circ','ankle-circ','shoulder-dist','hips-circ','waist-circ','bust-circ','underbust-circ','frontchest-dist','napetowaist-dist','waisttohip-dist','wrist-circ']]
PAIRS+=['torso/torso-%s'%n for n in ['scale-depth','scale-horiz','vshape','muscle-dorsi','muscle-pectoral']]
PAIRS+=['hip/hip-%s'%n for n in ['scale-depth','scale-horiz']]+['stomach/stomach-pregnant','buttocks/buttocks-volume','neck/neck-scale-depth','neck/neck-scale-horiz']
LR=['armslegs/%s-'+n for n in ['upperarm-fat','upperarm-muscle','upperarm-scale-depth','upperarm-scale-horiz','upperarm-shoulder-muscle','lowerarm-fat','lowerarm-muscle','lowerarm-scale-depth','lowerarm-scale-horiz','upperleg-fat','upperleg-muscle','upperleg-scale-depth','upperleg-scale-horiz','lowerleg-fat','lowerleg-muscle','lowerleg-scale-depth','lowerleg-scale-horiz']]
MACRO=[('muscle+',[('macrodetails/universal-male-young-maxmuscle-averageweight',1)]),('weight+',[('macrodetails/universal-male-young-averagemuscle-maxweight',1)]),('weight-',[('macrodetails/universal-male-young-averagemuscle-minweight',1)])]
def columns():
    cols=[]
    for p in PAIRS:
        for s in ('incr','decr'):cols.append((p.split('/')[-1]+'-'+s,[(p+'-'+s,1)]))
    for p in LR:
        for s in ('incr','decr'):cols.append((p.split('/')[-1]%'lr'+'-'+s,[(p%'l'+'-'+s,1),(p%'r'+'-'+s,1)]))
    return cols+MACRO
class Shape:
    def __init__(s,m):
        s.m=m;s.cols=columns();s.D=[];s.T=[]
        for nm,parts in s.cols:
            d=sum(m.delta(t,w) for t,w in parts);s.D.append(d)
            s.T.append(sum(tgt(t)*w for t,w in parts)*.1)
        s.D=np.array(s.D);s.T=np.array(s.T)
    def build(s,w):
        P=s.m.P+np.tensordot(w,s.D,1);X=s.m.mhX+np.tensordot(w,s.T,1)
        heads=np.array([X[SK['joints'][SK['bones'][n]['head']]].mean(0) for n in s.m.names])
        return P,heads
def regions(m):
    J=m.J;W=m.W;nm=np.array(m.names)
    def wsum(pat):
        import re;sel=np.array([bool(re.match(pat,n)) for n in nm]);return (W*sel[J]).sum(1)
    hand=wsum(r'^(wrist|finger|metacarpal|thumb)');head=wsum(r'^(head|jaw|eye|special|levator|oris|orbicularis|temporalis|tongue|risorius|nose)')
    hair=np.zeros(len(m.P),bool);r,_,_=m.follow;hair[r[m.P[r][:,1]>1.5]]=True
    return hand,head,hair
def load_poses():
    P=json.load(open(WORK+'/pose0.json'))
    for v in ('left','right'):
        P[v]['p'][1]=P['front']['p'][1];P[v]['p'][4]=P['front']['p'][4]
    return P
def views_posed(m,P,heads,poses):
    out={}
    for view,pp in poses.items():
        rots=pose_from(m,heads,pp['p'],view);G=pose_matrices(m,heads,rots);V,S=skin(m,P,G);out[view]=(V,S,pp['cx']+pp['p'][0])
    return out
def fit(m,sh,exclude,iters=6,lam=2e4,shorts_out=True,log=print):
    im,ms=masks();poses=load_poses();w=np.zeros(len(sh.cols));vk=list(ms);tr=np.zeros(8)
    for it in range(iters):
        P,heads=sh.build(w);vp=views_posed(m,P,heads,poses);rows=[];b=[];tot=0;trows=[]
        for vi,(view,(mm,sole)) in enumerate(ms.items()):
            V,S,cx=vp[view];V=V.copy();V[:,1]+=tr[2*vi+1]/PXM
            vid,d3,r,(ys,xs)=samples(m,V,m.F,view,mm,sole,cx+tr[2*vi],exclude)
            ex=AX[view][0];nx=d3@ex;ny=-d3[:,1]
            Tk=np.zeros((len(vid),8));Tk[:,2*vi]=nx;Tk[:,2*vi+1]=d3[:,1]
            # J: d(posed)/dw along d3, in px
            R=S[vid,:3,:3]
            Jk=np.einsum('ki,kij,tkj->kt',d3,R,sh.D[:,vid])*PXM
            hub=1/np.maximum(1,np.abs(r)/8)   # robust
            rows.append(np.hstack([Jk,Tk])*hub[:,None]);b.append((r+Jk@w+Tk@tr)*hub);tot+=np.abs(r).mean()
        A=np.vstack(rows);bb=np.concatenate(b)
        n=A.shape[1];reg=np.sqrt(lam/len(bb)*1e3)*np.eye(n);reg[-8:,-8:]*=.001
        A2=np.vstack([A,reg]);b2=np.concatenate([bb,np.zeros(n)])
        lo=np.r_[np.zeros(n-8),np.tile([-60,-4],4)];hi=np.r_[np.ones(n-8),np.tile([60,4],4)]
        res=lsq_linear(A2,b2,bounds=(lo,hi));w=res.x[:-8];tr=res.x[-8:]
        log('  shifts',np.round(tr,1))
        log('iter',it,'mean |r| px %.2f'%(tot/4),'nnz',(w>.02).sum())
    np.save(WORK+'/shifts.npy',tr)
    return w
if __name__=='__main__':
    m=Model();sh=Shape(m);hand,head,hair=regions(m)
    rest=m.P;excl=(hand>.25)|(head>.3)|hair|(rest[:,1]>1.56)
    excl|=(rest[:,1]>.60)&(rest[:,1]<1.02)  # loose shorts: body underneath unknown
    w=fit(m,sh,excl)
    np.save(WORK+'/mh_w.npy',w)
    for (nm,_),x in sorted(zip(sh.cols,w),key=lambda t:-t[1]):
        if x>.02:print('%-40s %.2f'%(nm,x))
