import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys;
from bvfit import *
m=Model();d=np.load(WORK+'/v_mh.npz')
P,heads=bv_sculpt(m,d['P'].copy(),d['heads'].copy(),tag='cb',face=False)
np.savez(WORK+'/v_combo.npz',P=P,heads=heads)
