import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import numpy as np
from PIL import Image
from scipy import ndimage as nd
TURN=REFS+'/turn.png'
PXM=504.0  # pixels per metre on the turnaround sheet (scalp top under the braids to soles = 1.82 m)
# figure boxes (x0,x1) and soles row for each view on the turnaround sheet
VIEWS={'front':(20,350,966),'left':(352,528,963),'back':(530,850,965),'right':(860,1040,964)}
def masks():
    im=np.asarray(Image.open(TURN).convert('RGB')).astype(float)/255
    mx=im.max(2);mn=im.min(2);sat=(mx-mn)/np.maximum(mx,1e-3)
    m=(sat>.13)|(mx<.24)|(mx>.70);m[990:]=False
    m=nd.binary_opening(m,iterations=1);m=nd.binary_closing(m,iterations=2)
    holes=nd.binary_fill_holes(m)&~m;lab,n=nd.label(holes);sz=nd.sum(holes,lab,range(1,n+1))
    small=np.isin(lab,np.nonzero(sz<150)[0]+1);m|=small
    lab,n=nd.label(m);sz=nd.sum(m,lab,range(1,n+1));m=np.isin(lab,np.nonzero(sz>20000)[0]+1)
    out={}
    for k,(x0,x1,sole) in VIEWS.items():
        mm=np.zeros_like(m);mm[:,x0:x1]=m[:,x0:x1];out[k]=(mm,sole)
    return im,out
