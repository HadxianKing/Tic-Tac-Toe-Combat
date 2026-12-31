"""LOOK-021 skin detail map from a CC0 MakeHuman skin (runs in CI, where the asset host is reachable).
Input: the MakeHuman community Skins 02 pack (CC0, https://static.makehumancommunity.org/assets/assetpacks/skins02.html),
the MakeHuman HM08 base mesh (CC0) for its UV islands. Output: public/models/avatar001-hero/skin-detail.jpg, a 1024 square
map (2048 square) of how each texel differs from the skin's own median colour (0.5 = no change), so every fighter keeps their own skin tone
and gains the painted pores, lips, eyelids and creases. Writes skin-detail.json with the sources and hashes."""
import sys,json,hashlib,zipfile,io,pathlib,urllib.request
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage
PACK='https://files.makehumancommunity.org/asset_packs/skins02/skins02_cc0.zip'
OBJ='https://raw.githubusercontent.com/makehumancommunity/makehuman/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj'
WANT=sys.argv[1] if len(sys.argv)>1 else 'toigo_light_skin_male_bronze'
out=pathlib.Path(__file__).resolve().parent.parent/'public'/'models'/'avatar001-hero'
def get(u):
 with urllib.request.urlopen(u,timeout=300) as r:return r.read()
pack=get(PACK);z=zipfile.ZipFile(io.BytesIO(pack))
names=z.namelist();print('pack sha256',hashlib.sha256(pack).hexdigest(),len(pack),'files',len(names))
for n in names:print(' ',n)
lic=[n for n in names if 'licen' in n.lower() or n.lower().endswith('.mhmat') and WANT in n.lower()]
pngs=[n for n in names if WANT in n.lower() and n.lower().endswith(('.png','.jpg')) and not any(k in n.lower() for k in ('thumb','normal','spec','bump','_ao','litsphere'))]
pngs.sort(key=lambda n:-z.getinfo(n).file_size);src=pngs[0];print('using',src)
mhmat=[n for n in names if WANT in n.lower() and n.lower().endswith('.mhmat')]
mat=z.read(mhmat[0]).decode('utf8','replace') if mhmat else ''
print(mat[:1500])
S=2048 # full source resolution: the face island is only about a fifth of the layout's width
img=Image.open(io.BytesIO(z.read(src))).convert('RGB').resize((S,S),Image.LANCZOS)
a=np.asarray(img).astype(np.float32)/255
obj=get(OBJ).decode();VT=[];tri=[];cur=None
for l in obj.splitlines():
 if l.startswith('vt '):VT.append([float(x) for x in l.split()[1:3]])
 elif l.startswith('g '):cur=l.split()[1]
 elif l.startswith('f ') and cur=='body':
  t=[int(p.split('/')[1])-1 for p in l.split()[1:]];tri+=[t[:3],[t[0],t[2],t[3]]]
VT=np.array(VT);mask=Image.new('L',(S,S),0);dr=ImageDraw.Draw(mask)
for t in tri:dr.polygon([(VT[i,0]*S,(1-VT[i,1])*S) for i in t],fill=255)
m=np.asarray(mask)>0;m=ndimage.binary_erosion(m,iterations=1)
med=np.median(a[m],axis=0);print('skin median',med)
ratio=np.clip(a/np.maximum(med,1e-3),0,2)
# Pad each island outwards so mip levels never blend in the space between islands.
_,(iy,ix)=ndimage.distance_transform_edt(~m,return_indices=True);ratio=ratio[iy,ix]
Image.fromarray(np.clip(ratio/2*255+.5,0,255).astype(np.uint8)).save(out/'skin-detail.jpg',quality=86,optimize=True,progressive=True)
data=(out/'skin-detail.jpg').read_bytes()
json.dump({'look':'LOOK-021','license':'CC0 1.0 (MakeHuman community asset pack Skins 02; MakeHuman HM08 base mesh)','pack':PACK,'packSha256':hashlib.sha256(pack).hexdigest(),'source':src,'sourceSha256':hashlib.sha256(z.read(src)).hexdigest(),'material':mat[:2000],'uvMesh':OBJ,'skinMedian':[float(x) for x in med],'encoding':'texel/median per channel, divided by 2 (0.5 = unchanged), islands padded','output':'skin-detail.jpg','outputSha256':hashlib.sha256(data).hexdigest(),'bytes':len(data)},open(out/'skin-detail.json','w'),indent=1)
print('wrote',len(data))
