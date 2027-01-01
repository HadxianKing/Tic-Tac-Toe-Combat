"""Realistic two-strand twists for King's fighter, built three ways (see HAIR-RESEARCH in SCULPT.md):
 A  'Blender strands'  : guide curves turned into real twisted two-strand rope geometry + a soft frizz halo of cards
 B  'MakeHuman cards'  : MakeHuman proxy-hair style, every twist a pair of crossed alpha-textured cards
 C  'Loose and fine'   : like A but thinner, more twists, more frizz and flyaways, shorter ends (closest to the photo)
All geometry is in the model's rest space and later skinned 100% to the head bone."""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
from sheet import *
from hair import head_frame,TUBE0
from scipy.spatial import cKDTree
rng0=np.random.default_rng

def scalp_points_vertices(m,P,spacing,seed):
    """versions a, b and c: roots on the scalp's own mesh points"""
    sc=scalp_mask(m,P);sc[TUBE0:]=False;idx=np.nonzero(sc)[0];N=vnormals(P,m.F)
    rng=rng0(seed);order=rng.permutation(idx);chosen=[]
    for i in order:
        if all(np.linalg.norm(P[i]-P[j])>spacing for j in chosen):chosen.append(i)
    return P[chosen],N[chosen]

def scalp_points(m,P,spacing,seed,dense_top=False):
    """roots spread evenly over the scalp surface (random points on its triangles, then kept at least
    'spacing' apart), so any density works, not only as many as the mesh has points"""
    sc=scalp_mask(m,P);sc[TUBE0:]=False;N=vnormals(P,m.F)
    F=m.F[sc[m.F].all(1)];rng=rng0(seed)
    a=P[F[:,0]];b=P[F[:,1]];c=P[F[:,2]];area=np.linalg.norm(np.cross(b-a,c-a),axis=1)/2
    n=40000;t=rng.choice(len(F),n,p=area/area.sum());u=rng.random((n,2));flip=u.sum(1)>1;u[flip]=1-u[flip]
    w=np.c_[1-u.sum(1),u];X=(P[F[t]]*w[:,:,None]).sum(1);Nn=(N[F[t]]*w[:,:,None]).sum(1);Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)
    sp=np.full(n,spacing)
    if dense_top:
        x,y,z=X[:,0],X[:,1],X[:,2];fr=np.clip((z+.02)/.16,0,1)
        hy=1.62+0.165*fr**.8-0.05*np.clip((np.abs(x)-.045)/.035,0,1)*fr
        top=np.clip((y-1.76)/.06,0,1);hair_line=np.clip(1-(y-hy)/.02,0,1)*np.clip((z-.0)/.08,0,1)
        sp=spacing*(1-.27*np.maximum(top,hair_line))   # the owner: fill the front and top so no base shows
    tree=cKDTree(X);blocked=np.zeros(n,bool);keep=[]
    for i in rng.permutation(n):
        if blocked[i]:continue
        keep.append(i);blocked[tree.query_ball_point(X[i],sp[i])]=True
    return X[keep],Nn[keep]

def head_sdf(m,P):
    """distance to the head/neck surface (not hair tubes), signed by normal"""
    keep=np.arange(TUBE0);H=P[keep];N=vnormals(P,m.F)[keep];tree=cKDTree(H)
    def f(X):
        d,i=tree.query(X);s=np.einsum('ij,ij->i',X-H[i],N[i]);return s,N[i]
    return f

def twist_paths(m,P,heads,n_spacing=.026,seed=3,length=(.12,.19),kink=.0025,surface=False,woven=False):
    """each twist leaves the scalp combed back, lies along the head while it is on top, then hangs"""
    rng=rng0(seed);c=head_frame(P,heads,m.names);sdf=head_sdf(m,P)
    roots,norms=scalp_points(m,P,n_spacing,seed,dense_top=woven) if surface else scalp_points_vertices(m,P,n_spacing,seed)
    front_pt=c+np.array([0,.03,.17])
    paths=[]
    for r,n in zip(roots,norms):
        L=rng.uniform(*length);step=.004;k=int(L/step)
        comb=r-front_pt;comb[1]=0;comb/=np.linalg.norm(comb)+1e-9
        ontop_root=n[1]>.45;back_root=r[2]<c[2]-.04
        if woven:
            # the owner (12-31): a mix of directions, all going back and to the sides; some straight back
            straight=rng.random()<.45;mixb=rng.uniform(.65,1) if straight else rng.uniform(0,.4)
            comb=comb*(1-mixb)+np.array([0,0,-1.])*mixb;comb/=np.linalg.norm(comb)+1e-9
        comb=comb-n*(comb@n);comb/=np.linalg.norm(comb)+1e-9
        up=.35 if not woven else (.18 if ontop_root else .12 if back_root else .28)
        v=comb*.8+n*up;v/=np.linalg.norm(v)
        lift=rng.uniform(.003,.008)            # how far the twist sits off the scalp (volume)
        if woven:lift=rng.uniform(.0015,.004) if (ontop_root or back_root) else rng.uniform(.0025,.006)
        weave=(True,rng.choice([-1,1]),rng.uniform(.045,.06)) if (woven and ontop_root) else (False,0,1)
        p=r.copy();pts=[p.copy()];free=0.
        for s in range(k):
            sd,nn=sdf(p[None]);sd=sd[0];nn=nn[0]
            contact=sd<lift+.006
            ontop=nn[1]>.25                      # on the upper part of the head the twist is held by the comb
            g=.03 if (contact and ontop) else .22
            v=v*(1-g)+np.array([0,-1.,0])*g;v/=np.linalg.norm(v)
            p=p+v*step
            sd,nn=sdf(p[None]);sd=sd[0];nn=nn[0]
            if sd<lift:
                p=p+nn*(lift-sd);vn=v@nn
                if vn<0:v=v-nn*vn;v/=np.linalg.norm(v)
            # keep the face clear: anything in front of the face slides to the side
            if p[2]>c[2]+.05 and p[1]<c[1]+.03 and abs(p[0])<.08:
                p[0]+=np.sign(p[0]+1e-6)*.005;v[0]+=np.sign(p[0])*.2;v/=np.linalg.norm(v)
            # the owner's mix (12-31): keep the temples and cheeks as open as the braids left them, so the face keeps its shape
            if woven and p[2]>c[2]+.02 and p[1]<c[1]+.05 and abs(p[0])<.095:
                p[0]+=np.sign(p[0]+1e-6)*.004;p[2]-=.003;v[2]-=.15;v/=np.linalg.norm(v)
            pts.append(p.copy())
        pts=np.array(pts)
        T,A,B=frame(pts)
        s=np.arange(len(pts))*step;fade=np.clip((s-.03)/.04,0,1)
        ph=rng.uniform(0,6.28,2);wl=rng.uniform(.03,.06,2)
        off=(np.sin(s/wl[0]*6.28+ph[0])[:,None]*A+np.sin(s/wl[1]*6.28+ph[1])[:,None]*B)*kink*fade[:,None]
        sb=rng.uniform(.06,L);off+=np.exp(-((s-sb)/.010)**2)[:,None]*A*kink*1.5*rng.choice([-1,1])
        pts=pts+off
        if weave[0]:
            rad=pts-c;rad/=np.linalg.norm(rad,axis=1,keepdims=True);lat=np.cross(T,rad);lat/=np.linalg.norm(lat,axis=1,keepdims=True)+1e-9
            pts=pts+lat*(np.sin(s/weave[2]*6.28)*weave[1]*.0045*np.clip(s/.02,0,1)*np.clip(1-(s-.10)/.05,0,1))[:,None]
        paths.append(dict(pts=pts,root=r,len=L,tint=rng.uniform(-.15,.15),warm=rng.uniform(-.02,.03),seed=int(rng.integers(1<<30))))
    return paths

def frame(pts):
    T=np.gradient(pts,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9
    A=np.zeros_like(T);a=np.cross(T[0],[0,0,1.]);a=a if np.linalg.norm(a)>.1 else np.cross(T[0],[1.,0,0]);A[0]=a/np.linalg.norm(a)
    for i in range(1,len(T)):   # parallel transport, so twists don't flip
        a=A[i-1]-T[i]*(A[i-1]@T[i]);A[i]=a/np.linalg.norm(a)
    return T,A,np.cross(T,A)

# colours (sRGB) from the photo: near-black brown roots, warm dark brown body, lighter dry brown ends
ROOT=np.array([.060,.042,.034]);BODY=np.array([.115,.078,.058]);TIP=np.array([.20,.135,.090])
def strand_colour(u,shade,tint,warm):
    c=np.where(u[:,None]<.15,ROOT+(BODY-ROOT)*(u[:,None]/.15),BODY+(TIP-BODY)*np.clip((u[:,None]-.6)/.4,0,1)**1.5)
    c=c*(1+tint)*shade[:,None];c[:,0]+=warm*shade;c[:,2]-=warm*.4*shade;return np.clip(c,0,1)

def rope(paths,r0=.0036,sides=5,pitch=.010,ring=.0045,seed=1):
    """two sub-strands wound round each guide: grooves come from geometry and shading, not painted lines"""
    rng=rng0(seed);V=[];Nn=[];C=[];F=[];UV=[]
    for h in paths:
        pts=h['pts'];L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))];n=max(8,int(L[-1]/ring))
        s=np.linspace(0,L[-1],n);Cc=np.stack([np.interp(s,L,pts[:,k]) for k in range(3)],1);T,A,B=frame(Cc);u=s/L[-1]
        prof=r0*(1-.25*u)*(1+.12*np.sin(s*90+h['seed']%7))   # uneven thickness along the twist
        loose=np.clip((u-.88)/.12,0,1)                       # ends unravel a little
        pr=pitch*rng.uniform(.85,1.2)
        for st in range(2):
            th=s/pr*6.28+st*np.pi;sep=prof*(.48+.25*loose)
            ctr=Cc+(np.cos(th)[:,None]*A+np.sin(th)[:,None]*B)*sep[:,None];Ts=np.gradient(ctr,axis=0);Ts/=np.linalg.norm(Ts,axis=1,keepdims=True)
            As=A-Ts*np.einsum('ij,ij->i',A,Ts)[:,None];As/=np.linalg.norm(As,axis=1,keepdims=True);Bs=np.cross(Ts,As)
            rr=prof*.62
            base=sum(len(v) for v in V)
            ang=np.linspace(0,6.28,sides,endpoint=False)
            ring_pts=[];ring_n=[];ring_c=[]
            for a in ang:
                d=np.cos(a)*As+np.sin(a)*Bs
                ring_pts.append(ctr+d*rr[:,None]);ring_n.append(d)
                # occlusion: darker toward the other strand (groove) and toward the head
                toward=np.einsum('ij,ij->i',d,(Cc-ctr)/(np.linalg.norm(Cc-ctr,axis=1,keepdims=True)+1e-9))
                shade=.55+.45*np.clip(1-toward,0,1)**.8
                shade*=.75+.25*np.clip(u/.3,0,1)
                ring_c.append(strand_colour(u,shade,h['tint']+rng.uniform(-.05,.05),h['warm']))
            Pr=np.stack(ring_pts,1);Nr=np.stack(ring_n,1);Cr=np.stack(ring_c,1)
            V.append(Pr.reshape(-1,3));Nn.append(Nr.reshape(-1,3));C.append(Cr.reshape(-1,3));UV.append(np.zeros((n*sides,2)))
            for i in range(n-1):
                for j in range(sides):
                    a=base+i*sides+j;b=base+i*sides+(j+1)%sides;c2=a+sides;d2=b+sides
                    F+=[[a,c2,b],[b,c2,d2]]
            # caps at the tip so the strand reads as closed
            tip=base+(n-1)*sides
            for j in range(1,sides-1):F.append([tip,tip+j,tip+j+1])
    return dict(P=np.concatenate(V),N=np.concatenate(Nn),C=np.concatenate(C),UV=np.concatenate(UV),F=np.array(F,np.uint32),alpha=False)

def cards(paths,width,seed=2,ring=.008,halo=False,dark=1.0):
    """crossed camera-independent card pairs along each twist, textured with fibres and frizzy alpha"""
    rng=rng0(seed);V=[];Nn=[];C=[];F=[];UV=[]
    for h in paths:
        pts=h['pts'];L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))];n=max(6,int(L[-1]/ring))
        s=np.linspace(0,L[-1],n);Cc=np.stack([np.interp(s,L,pts[:,k]) for k in range(3)],1);T,A,B=frame(Cc);u=s/L[-1]
        w=width*(1-.2*u)*(1+.15*np.sin(s*60+h['seed']%5));col=rng.integers(0,4)
        for k,(X,Y) in enumerate([(A,B),(B,-A)]):
            base=sum(len(v) for v in V)
            Xr=np.cos(.6*k+h['seed']%3)*X+np.sin(.6*k+h['seed']%3)*Y
            Nr=np.cross(T,Xr)
            P2=np.concatenate([Cc-Xr*w[:,None],Cc+Xr*w[:,None]]);N2=np.concatenate([Nr,Nr])
            c=strand_colour(u,np.full(n,dark)*(.8+.2*np.clip(u/.3,0,1)),h['tint'],h['warm'])
            V.append(P2);Nn.append(N2);C.append(np.concatenate([c,c]))
            # texture: 4 columns of different twist / frizz tiles; v runs along the twist (repeats every ~6 cm)
            vv=s/.06
            UV.append(np.concatenate([np.c_[np.full(n,col/4+.002),vv],np.c_[np.full(n,(col+1)/4-.002),vv]]))
            for i in range(n-1):
                a=base+i;b=base+i+1;c2=base+n+i;d2=base+n+i+1;F+=[[a,c2,b],[b,c2,d2]]
    return dict(P=np.concatenate(V),N=np.concatenate(Nn),C=np.concatenate(C),UV=np.concatenate(UV),F=np.array(F,np.uint32),alpha=True)

def merge(*parts):
    out=dict(P=[],N=[],C=[],UV=[],F=[],A=[]);o=0
    for p in parts:
        out['P'].append(p['P']);out['N'].append(p['N']);out['C'].append(p['C']);out['UV'].append(p['UV']);out['F'].append(p['F']+o)
        out['A'].append(np.full(len(p['P']),1.0 if p['alpha'] else 0.0));o+=len(p['P'])
    return {k:np.concatenate(v) for k,v in out.items()}

def build(variant,m,P,heads):
    if variant=='A':
        ps=twist_paths(m,P,heads,n_spacing=.020,seed=3)
        return merge(rope(ps,r0=.0036)),merge(cards(ps,.0062,halo=True,dark=1.0)),ps
    if variant=='B':
        ps=twist_paths(m,P,heads,n_spacing=.019,seed=5)
        return None,merge(cards(ps,.0055,dark=1.0)),ps
    if variant=='C':
        ps=twist_paths(m,P,heads,n_spacing=.0175,seed=9,length=(.11,.17),kink=.0035)
        return merge(rope(ps,r0=.0029,pitch=.008,ring=.0052)),merge(cards(ps,.0068,halo=True,dark=1.0)),ps

def build_mix(m,P,heads,factor,seed=21):
    """all three kinds on one head, each twist drawn at random as a Blender twist (a), a MakeHuman card (b)
    or a fine loose twist (c); factor 1, 2 or 3 times today's number of twists, same thickness"""
    base_spacing=.0217                       # about 120 twists, the middle of a, b and c
    ps=twist_paths(m,P,heads,n_spacing=base_spacing/np.sqrt(factor),seed=seed,length=(.115,.19),kink=.003,surface=True,woven=True)
    rng=rng0(seed+1);kind=rng.integers(0,3,len(ps))
    pa=[p for p,k in zip(ps,kind) if k==0];pb=[p for p,k in zip(ps,kind) if k==1];pc=[p for p,k in zip(ps,kind) if k==2]
    # denser heads get lighter twists so the phone keeps up: fewer sides and longer segments
    sides=5 if factor<2 else 4;ring=.0045 if factor<2 else .0058 if factor<3 else .0076
    core=merge(rope(pa,r0=.0036,sides=sides,ring=ring),rope(pc,r0=.0029,pitch=.008,sides=sides,ring=ring*1.15))
    frizz=merge(cards(pa+pc,.0064,halo=True,dark=1.0,ring=.008 if factor<2 else .011 if factor<3 else .014))
    twist=merge(cards(pb,.0055,dark=1.0))
    return core,twist,frizz,ps

if __name__=='__main__':
    import pickle
    m=Model();d=np.load(WORK+'/v_combo2_dressed.npz');P,h=d['P'],d['heads'];out={}
    for v in 'ABC':
        core,cd,ps=build(v,m,P,h);out[v]=(core,cd,ps);print(v,'twists',len(ps))
    pickle.dump(out,open(WORK+'/hair_variants.pkl','wb'))
    mix={}
    for f in (1,2,3):
        core,tw,fr,ps=build_mix(m,P,h,f);mix[f]=(core,tw,fr);print('mix',f,'twists',len(ps))
    pickle.dump(mix,open(WORK+'/hair_mix.pkl','wb'))
    # then: python hairtex.py (fibre textures, saved at half size as king-hair-twist/frizz.png) and python export_hair.py
