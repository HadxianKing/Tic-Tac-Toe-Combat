import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys;
from mhfit import *
HEAD_PAIRS=['head/head-scale-%s'%a for a in ('vert','horiz','depth')]+['head/head-back-scale-depth','head/head-fat','head/head-age']
HEAD_PAIRS+=['chin/chin-%s'%a for a in ('height','prominent','width','jaw-drop','bones','prognathism')]
HEAD_PAIRS+=['nose/nose-%s'%a for a in ('scale-vert','scale-horiz','scale-depth','flaring','volume','point-width','nostrils-width')]
HEAD_PAIRS+=['mouth/mouth-%s'%a for a in ('scale-horiz','scale-vert','scale-depth','lowerlip-volume','upperlip-volume','lowerlip-height','upperlip-height')]
HEAD_PAIRS+=['forehead/forehead-scale-vert','forehead/forehead-nubian','neck/neck-scale-vert']
SINGLE=[('nose-up','nose/nose-trans-up'),('nose-down','nose/nose-trans-down'),('nose-fwd','nose/nose-trans-forward'),('nose-back','nose/nose-trans-backward'),('mouth-up','mouth/mouth-trans-up'),('mouth-down','mouth/mouth-trans-down'),('mouth-fwd','mouth/mouth-trans-forward'),('mouth-back','mouth/mouth-trans-backward'),
 ('head-up','head/head-trans-up'),('head-down','head/head-trans-down'),('head-fwd','head/head-trans-forward'),('head-back','head/head-trans-backward'),('head-oval','head/head-oval'),('head-rect','head/head-rectangular'),('head-triangular','head/head-triangular'),('head-invtri','head/head-invertedtriangular'),('head-diamond','head/head-diamond'),('head-square','head/head-square')]
LRF=[('cheek-bones','cheek/%s-cheek-bones'),('cheek-volume','cheek/%s-cheek-volume'),('eye-up',None),('eye-down',None),('eye-in',None),('eye-out',None),('eye-scale',None)]
def head_columns():
    cols=[]
    for p in HEAD_PAIRS:
        for s in ('incr','decr'):cols.append((p.split('/')[-1]+'-'+s,[(p+'-'+s,1)]))
    for nm,t in SINGLE:cols.append((nm,[(t,1)]))
    for nm,t in [('cheek-bones','cheek/%s-cheek-bones'),('cheek-volume','cheek/%s-cheek-volume')]:
        for s in ('incr','decr'):cols.append((nm+'-'+s,[(t%'l'+'-'+s,1),(t%'r'+'-'+s,1)]))
    for nm,t in [('eye-up','eyes/%s-eye-trans-up'),('eye-down','eyes/%s-eye-trans-down'),('eye-in','eyes/%s-eye-trans-in'),('eye-out','eyes/%s-eye-trans-out'),('eye-big','eyes/%s-eye-scale-incr'),('eye-small','eyes/%s-eye-scale-decr')]:
        cols.append((nm,[(t%'l',1),(t%'r',1)]))
    return cols
# photo landmarks (turnaround sheet px), read from 5x gridded crops
LM_FRONT={'eye.L':(206.0,102.4),'eye.R':(167.0,101.6),'subnasale':(187.0,123.0),'mouth.L':(207.0,139.6),'mouth.R':(170.0,139.6),'nose.L':(199.5,120.5),'nose.R':(175.5,120.5)}
def landmark_vertices(m):
    P=m.P;mid=np.abs(P[:,0])<.004;hair=np.zeros(len(P),bool);r,_,_=m.follow;hair[r]=True
    def pick(cond,key):
        idx=np.nonzero(cond&~hair)[0];return int(idx[np.argmax(key(P[idx]))])
    out={}
    out['subnasale']=pick(mid&(P[:,1]>1.645)&(P[:,1]<1.655),lambda p:-np.abs(p[:,1]-1.6507)-np.abs(p[:,2]-.1658))
    face=(P[:,2]>.148)&(P[:,1]>1.615)&(P[:,1]<1.632)
    out['mouth.L']=pick(face&(P[:,0]>0),lambda p:p[:,0]-3*np.abs(p[:,1]-1.623)) ;out['mouth.R']=pick(face&(P[:,0]<0),lambda p:-p[:,0]-3*np.abs(p[:,1]-1.623))
    nos=(P[:,1]>1.648)&(P[:,1]<1.662)&(P[:,2]>.15)&(np.abs(P[:,0])<.03)
    out['nose.L']=pick(nos&(P[:,0]>0),lambda p:p[:,0]);out['nose.R']=pick(nos&(P[:,0]<0),lambda p:-p[:,0])
    return out
class HeadShape(Shape):
    def __init__(s,m,body_w,body_sh):
        s.m=m;s.cols=head_columns();s.D=[];s.T=[]
        for nm,parts in s.cols:
            s.D.append(sum(m.delta(t,w) for t,w in parts));s.T.append(sum(tgt(t)*w for t,w in parts)*.1)
        s.D=np.array(s.D);s.T=np.array(s.T)
        s.P0=body_sh.m.P+np.tensordot(body_w,body_sh.D,1);s.X0=m.mhX+np.tensordot(body_w,body_sh.T,1)
    def build(s,w):
        P=s.P0+np.tensordot(w,s.D,1);X=s.X0+np.tensordot(w,s.T,1)
        heads=np.array([X[SK['joints'][SK['bones'][n]['head']]].mean(0) for n in s.m.names]);return P,heads
def headfit(m,hs,iters=5,lam=3e3):
    im,ms=masks();poses=load_poses();lv=landmark_vertices(m);tr=np.load(WORK+'/shifts.npy')
    w=np.zeros(len(hs.cols));ei=[m.names.index('eye.L'),m.names.index('eye.R')]
    P=m.P
    prof=(P[:,2]>.10)&(P[:,1]>1.625)&(P[:,1]<1.76)&(np.abs(P[:,0])<.03)
    hair=np.zeros(len(P),bool);r0,_,_=m.follow;hair[r0]=True;excl=~prof|hair
    for it in range(iters):
        P,heads=hs.build(w);vp=views_posed(m,P,heads,poses);rows=[];b=[];err=[]
        # front landmarks
        V,S,cx=vp['front'];mm,sole=ms['front'];cxf=cx+tr[0]
        for k,(px,py) in LM_FRONT.items():
            if k.startswith('eye'):
                bi=ei[0] if k=='eye.L' else ei[1]
                # bone head posed: use vertices of eye? use rest delta via helper: numeric jacobian on heads
                h0=heads[bi];X=np.array([[cxf+h0[0]*PXM,sole-h0[1]*PXM]])
                Jx=hs.T[:,SK['joints'][SK['bones'][m.names[bi]]['head']]].mean(1)  # (ncols,3)
            else:
                v=lv[k];X=np.array([[cxf+V[v,0]*PXM,sole-V[v,1]*PXM]]);Jx=np.einsum('ij,tj->ti',S[v,:3,:3],hs.D[:,v])
            wt=.5 if k.startswith('mouth') else 1.5
            rows.append(Jx[:,0]*PXM*wt);b.append((px-X[0,0]+Jx[:,0]@w*PXM)*wt)
            rows.append(-Jx[:,1]*PXM*wt);b.append((py-X[0,1]-Jx[:,1]@w*PXM)*wt);err.append(np.hypot(px-X[0,0],py-X[0,1]))
        # side profile
        for view in ('left','right'):
            V,S,cx=vp[view];mm,sole=ms[view];vi=list(ms).index(view)
            vid,d3,r,_=samples(m,V,m.F,view,mm,sole,cx+tr[2*vi],excl,clamp=25)
            Jk=np.einsum('ki,kij,tkj->kt',d3,S[vid,:3,:3],hs.D[:,vid])*PXM
            for k in range(len(vid)):rows.append(Jk[k]*.5);b.append((r[k]+Jk[k]@w)*.5)
            err.append(np.abs(r).mean())
        A=np.array(rows);bb=np.array(b);n=A.shape[1]
        A2=np.vstack([A,np.sqrt(lam)*np.eye(n)*.1]);b2=np.r_[bb,np.zeros(n)]
        w=lsq_linear(A2,b2,bounds=(0,1)).x
        print('iter',it,'landmark px',np.round(err[:len(LM_FRONT)],1),'profile',np.round(err[len(LM_FRONT):],1),flush=True)
    return w
if __name__=='__main__':
    m=Model();sh=Shape(m);bw=np.load(WORK+'/mh_w.npy');hs=HeadShape(m,bw,sh)
    w=headfit(m,hs);np.save(WORK+'/mh_head_w.npy',w)
    for (nm,_),x in sorted(zip(hs.cols,w),key=lambda t:-t[1]):
        if x>.02:print('%-30s %.2f'%(nm,x))
