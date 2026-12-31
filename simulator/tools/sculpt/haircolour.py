import numpy as np
# Colours read from the guard sheet's braids (sRGB): deep shadow, warm mid brown, sunlit highlight.
SHADOW=np.array([.065,.050,.045]);MID=np.array([.17,.115,.080]);HIGH=np.array([.34,.24,.165])
def braid_colours(layout,P,seed=11):
    """twisted two-strand braids: dark grooves, brown strands, a soft highlight on top, lighter ends, each braid a little different"""
    rng=np.random.default_rng(seed);out={}
    for idx,ring,ang in layout:
        tint=1+rng.uniform(-.18,.18);warm=rng.uniform(-.03,.03)
        twist=np.cos(2*ang+ring*2.4)            # two strands wrapping round the braid
        groove=np.clip(-twist,0,1)**1.5;strand=np.clip(twist,0,1)
        along=ring/12.0
        c=MID[None]*(1-groove[:,None])+SHADOW[None]*groove[:,None]
        c=c+(HIGH-MID)[None]*(strand**3)[:,None]*.55
        c=c*(1+.22*along)[:,None]               # ends slightly lighter
        c=c*tint;c[:,0]+=warm;c[:,2]-=warm*.5
        out[tuple(idx[[0,-1]])]=(idx,np.clip(c,0,1))
    return out
def cornrows(R):
    """scalp: braided rows front to back, warm brown strands, darker grooves, lighter partings"""
    ph=np.abs(((R[:,0]+.0085)/.017)%1-.5)*2
    twist=.5+.5*np.sin(R[:,2]/.005+R[:,0]*40)
    c=SHADOW[None]+(MID-SHADOW)[None]*(twist*(1-ph))[:,None]+(HIGH-MID)[None]*(np.clip(twist-.75,0,1)*2*(1-ph))[:,None]
    part=np.array([.15,.10,.075]);t=np.clip((ph-.86)/.14,0,1)[:,None]
    return c*(1-t)+part*t
