import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
WORK=os.environ.get('SCULPT_WORK','/tmp/tttc-sculpt');REFS=os.environ.get('SCULPT_REFS','');os.makedirs(WORK,exist_ok=True)
import sys;
from sheet import *
from hair import tube_layout,TUBE0
from PIL import ImageDraw,ImageFont
m=Model();lay=tube_layout(m)
def dressed_look(name):
    d=np.load('v_%s.npz'%name)
    if name+'_dressed' and os.path.exists('v_%s_dressed.npz'%name):P2=np.load('v_%s_dressed.npz'%name)['P']
    else:
        P2,_,_=dress(m,d['P'],d['heads']);np.savez('v_%s_dressed.npz'%name,P=P2,heads=d['heads'])
    lk=Look(m,P2,d['heads'])
    for idx,ring,ang in lay:band=.5+.5*np.cos(ang*2+ring*1.7);lk.VC[idx]=HAIR[None]*(0.8+0.9*band[:,None])
    return lk
import os
H=760;rows=[]
ref=Image.open(REFS+'/turn.png').convert('RGB');gd=Image.open(REFS+'/guard.png').convert('RGB')
def fit(im,h):return im.resize((int(im.width*h/im.height),h),Image.LANCZOS)
cells=[fit(ref.crop((20,20,350,985)),H),fit(ref.crop((860,20,1040,985)),H),fit(ref.crop((530,20,850,985)),H),fit(gd.crop((420,30,650,320)),H//2)]
rows.append(('Your references',cells))
for name,label in [('mh','MakeHuman (sliders only)'),('blender','Blender (sculpted to your outline)'),('combo','Combined (MakeHuman, then Blender)')]:
    lk=dressed_look(name)
    a=figure(m,lk,'front','front',H);b=figure(m,lk,'right','right',H);c=figure(m,lk,'back','back',H);f=face(m,lk,'front',H//2);q=face(m,lk,'q34',H//2)
    cells=[Image.fromarray((x*255).astype(np.uint8)) for x in (a,b,c,f,q)]
    rows.append((label,cells))
W=1900;bg=(52,52,58);sheet=Image.new('RGB',(W,len(rows)*(H+40)),bg);dr=ImageDraw.Draw(sheet)
try:font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',26)
except Exception:font=None
for r,(label,cells) in enumerate(rows):
    y=r*(H+40);dr.text((14,y+6),label,fill=(240,240,240),font=font);x=10
    faces=[c for c in cells if c.height<H]
    for c in cells:
        if c.height==H:sheet.paste(c,(x,y+40));x+=c.width+8
    fy=y+40
    for c in faces:sheet.paste(c,(x,fy));fy+=c.height
bb=sheet.getbbox();sheet=sheet.crop((0,0,max(x for x in [1340]),sheet.height));sheet.save(WORK+'/versions-sheet.jpg',quality=88);print(sheet.size)
