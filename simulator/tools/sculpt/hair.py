import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys;
from mh import *
TUBE0=13630;NT=33;NR=13;NS=8
def tube_layout(m):
    """per tube: ring index and angle of each original vertex"""
    out=[]
    for t in range(NT):
        idx=np.arange(TUBE0+t*104,TUBE0+(t+1)*104);X=m.P[idx];c=X.mean(0);vt=np.linalg.svd(X-c)[2];ax=vt[0]
        pr=(X-c)@ax;order=np.argsort(pr);ring=np.empty(104,int);ring[order]=np.arange(104)//NS
        # orient: ring 0 = end nearest the scalp (highest y)
        cents=np.array([X[ring==k].mean(0) for k in range(NR)])
        if cents[0,1]<cents[-1,1]:ring=NR-1-ring;cents=cents[::-1]
        ang=np.zeros(104)
        for k in range(NR):
            tg=cents[min(k+1,NR-1)]-cents[max(k-1,0)];tg/=np.linalg.norm(tg);a=np.cross(tg,[0,0,1.]);
            if np.linalg.norm(a)<.1:a=np.cross(tg,[1.,0,0])
            a/=np.linalg.norm(a);b=np.cross(tg,a);sel=ring==k;d=X[sel]-cents[k];ang[sel]=np.arctan2(d@b,d@a)
        out.append((idx,ring,ang))
    return out
def head_frame(P,heads,names):
    h=heads[names.index('head')];return np.array([0,h[1]+.045,h[2]-.012])
def scalp_radius(P,c,scalp_idx):
    """radius of the scalp around the head centre for a direction, from the mesh itself"""
    X=P[scalp_idx]-c;r=np.linalg.norm(X,axis=1);u=X/r[:,None]
    def f(d):
        cs=u@d;k=cs>np.cos(np.radians(16))
        return float(np.percentile(r[k],85)) if k.sum()>3 else float(r[np.argmax(cs)])
    return f
def braid_paths(P,heads,names,seed=7,scalp_idx=None):
    """33 braid centre lines: roots in rows from the crown toward the temples and nape, hanging to jaw or neck"""
    rng=np.random.default_rng(seed);c=head_frame(P,heads,names);R=.112
    roots=[]
    # ring of roots around the back half and sides (cornrows end here), azimuth 0 = front
    az=np.r_[np.linspace(np.radians(62),np.radians(298),25)]
    for a in az:roots.append((a+rng.uniform(-.06,.06),np.radians(50+rng.uniform(-10,10))))   # elevation above the head centre
    for a in np.radians([48,312]):roots.append((a,np.radians(42)))  # temple braids beside the face
    for a in np.radians([140,165,195,220,180,128]):roots.append((a+rng.uniform(-.05,.05),np.radians(12+rng.uniform(-4,4))))  # lower back row
    paths=[]
    for a,el in roots:
        d=np.array([np.sin(a)*np.cos(el),np.sin(el),np.cos(a)*np.cos(el)])
        rad=(lambda dd:R) if scalp_idx is None else scalp_radius(P,c,scalp_idx)
        root=c+d*(rad(d)+.002);pts=[root];p=root.copy()
        front=np.cos(a)>.3
        side=abs(np.sin(a))>.6
        yend=c[1]-(.075 if front else .095 if side else .12)+rng.uniform(-.018,.018)
        flare=rng.uniform(.6,1.6);wig=rng.uniform(0,6.28)
        # follow the head surface down to the widest point, then hang
        e=el
        while e>np.radians(-5) and len(pts)<60:
            e-=np.radians(6);dd=np.array([np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e)]);p=c+dd*(rad(dd)+.004);pts.append(p)
        while p[1]>yend:
            k=len(pts);out=dd*np.array([1,0,1]);out/=np.linalg.norm(out)+1e-9
            p=p+np.array([0,-.010,0])+out*.0016*flare+np.cross(out,[0,1,0])*.0012*np.sin(k*.9+wig);pts.append(p)
        pts=np.array(pts);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]
        paths.append((pts,L))
    return paths
def apply_braids(m,P,heads,layout=None,scalp_idx=None):
    P=P.copy();layout=layout or tube_layout(m);paths=braid_paths(P,heads,m.names,scalp_idx=scalp_idx)
    for (idx,ring,ang),(pts,L) in zip(layout,paths):
        s=np.linspace(0,L[-1],NR);C=np.stack([np.interp(s,L,pts[:,k]) for k in range(3)],1)
        for k in range(NR):
            tg=C[min(k+1,NR-1)]-C[max(k-1,0)];tg/=np.linalg.norm(tg);a=np.cross(tg,[0,0,1.])
            if np.linalg.norm(a)<.1:a=np.cross(tg,[1.,0,0])
            a/=np.linalg.norm(a);b=np.cross(tg,a);r=.0068*(1-.4*k/(NR-1))
            sel=ring==k;P[idx[sel]]=C[k]+r*(np.cos(ang[sel])[:,None]*a+np.sin(ang[sel])[:,None]*b)
    return P
