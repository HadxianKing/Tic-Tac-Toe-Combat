import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys;
import numpy as np
from mh import *
from refs import *
from raster import rasterize,vnormals,shade
def aim(m,heads,rots,bone,child,target_dir):
    """add rotation at bone so that (child-bone) points along target_dir, given rotations so far"""
    G=pose_matrices(m,heads,rots);i=m.names.index(bone);c=m.names.index(child)
    h=G[i][:3,:3]@heads[i]+G[i][:3,3];e=G[c][:3,:3]@heads[c]+G[c][:3,3]
    d=(e-h)/np.linalg.norm(e-h);t=np.asarray(target_dir,float);t/=np.linalg.norm(t)
    ax=np.cross(d,t);s=np.linalg.norm(ax);ang=np.arctan2(s,d@t)
    if s<1e-9:return rots
    R=rotmat(ax,ang)
    # rotation is expressed in posed world; convert into the bone's rest frame: R_rest = Gi^-1 R Gi (rotation part)
    Gi=G[i][:3,:3];Rl=Gi.T@R@Gi
    r=dict(rots);r[bone]=Rl@rots.get(bone,np.eye(3)) if bone in rots else Rl
    return r
def photo_pose(m,heads,view='front'):
    rots={}
    for s,sg in (('L',1),('R',-1)):
        rots=aim(m,heads,rots,'upperarm01.'+s,'lowerarm01.'+s,[sg*np.sin(np.radians(11)),-1,-.03])
        rots=aim(m,heads,rots,'lowerarm01.'+s,'wrist.'+s,[sg*np.sin(np.radians(6)),-1,.10])
        rots=aim(m,heads,rots,'upperleg01.'+s,'lowerleg01.'+s,[sg*.03,-1,.0])
        rots=aim(m,heads,rots,'lowerleg01.'+s,'foot.'+s,[sg*.02,-1,-.02])
    return rots
def project(view,V,sole,cx):
    """returns pixel coords on the turnaround sheet and depth (smaller nearer)"""
    y=sole-V[:,1]*PXM
    if view=='front':return np.c_[cx+V[:,0]*PXM,y],-V[:,2]
    if view=='back':return np.c_[cx-V[:,0]*PXM,y],V[:,2]
    if view=='left':return np.c_[cx-V[:,2]*PXM,y],V[:,0]
    if view=='right':return np.c_[cx+V[:,2]*PXM,y],-V[:,0]
def model_mask(view,V,F,sole,cx,shape):
    V2,Z=project(view,V,sole,cx);tid,bc,zb=rasterize(V2,Z,F,shape[1],shape[0]);return tid>=0,tid,bc,zb
