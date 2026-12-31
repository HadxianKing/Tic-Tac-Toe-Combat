import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys;
from common import *
from scipy.optimize import minimize
from raster import fillmask
from multiprocessing import Pool
import json
def pose_from(m,heads,p,view):
    # p: [cxoff, lua_abd, lua_flex, lel, rua_abd, rua_flex, rel, lleg_abd, rleg_abd, lleg_flex, rleg_flex]
    rots={}
    for s,sg,o in (('L',1,1),('R',-1,4)):
        ab,fl,el=np.radians(p[o]),np.radians(p[o+1]),np.radians(p[o+2])
        d=np.array([sg*np.sin(ab)*np.cos(fl),-np.cos(ab)*np.cos(fl),np.sin(fl)])
        rots=aim(m,heads,rots,'upperarm01.'+s,'lowerarm01.'+s,d)
        d2=np.array([sg*np.sin(ab)*np.cos(fl+el),-np.cos(ab)*np.cos(fl+el),np.sin(fl+el)])
        rots=aim(m,heads,rots,'lowerarm01.'+s,'wrist.'+s,d2)
    for s,sg,a,f in (('L',1,7,9),('R',-1,8,10)):
        ab,fl=np.radians(p[a]),np.radians(p[f])
        rots=aim(m,heads,rots,'upperleg01.'+s,'lowerleg01.'+s,[sg*np.sin(ab),-np.cos(ab)*np.cos(fl),np.sin(fl)])
        rots=aim(m,heads,rots,'lowerleg01.'+s,'foot.'+s,[sg*np.sin(ab)*.5,-1,-np.sin(fl)*.3])
    return rots
def fit_view(m,P,heads,view,mm,sole,cx0,p0=None,ds=2,iters=160):
    F=m.F;H,W=mm.shape
    small=mm[::ds,::ds];top=int((sole-1.50*PXM)/ds)  # ignore above ~1.50 m (head and hair)
    valid=np.ones_like(small);valid[:top]=False
    def cost(p):
        rots=pose_from(m,heads,p,view);G=pose_matrices(m,heads,rots);V,_=skin(m,P,G)
        V2,Z=project(view,V,sole,cx0+p[0]);mk=fillmask(V2/ds,F,W//ds,H//ds);return ((mk^small)&valid).sum()
    if p0 is None:p0=[0,11,-2,8,11,-2,8,2,2,0,0]
    r=minimize(cost,p0,method='Powell',options={'maxiter':iters,'xtol':.3,'ftol':1e-3})
    return r.x,r.fun
if __name__=='__main__':
    def run(view):
        m=Model();im,ms=masks();mm,sole=ms[view]
        ys,xs=np.nonzero(mm[sole-560:sole-450]);cx=xs.mean()
        p,f=fit_view(m,m.P,m.heads,view,mm,sole,cx,iters=4)
        print(view,np.round(p,1),f,flush=True);return view,{'cx':float(cx),'p':list(map(float,p)),'cost':float(f)}
    with Pool(4) as P:res=dict(P.map(run,['front','left','back','right']))
    json.dump(res,open(WORK+'/pose0.json','w'),indent=1)
