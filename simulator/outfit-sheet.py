# LOOK-015 review: before and after sheets, one picture per outfit.
import sys,os
from PIL import Image,ImageDraw
before,after,out=sys.argv[1:4];os.makedirs(out,exist_ok=True)
STYLES=['classic','boxer','muay-thai','kickboxer','bjj','wrestler','topknot','undercut','chinstrap','mustache']
def load(d,n):
    p=os.path.join(d,n+'.png')
    return Image.open(p).convert('RGB') if os.path.exists(p) else None
sheets=[]
for s in STYLES:
    rows=[]
    for label,d in (('Before',before),('After',after)):
        ims=[load(d,f'{s}-{v}') for v in ('front','back','close-front','close-back','close-side')]
        ims=[i for i in ims if i]
        if not ims: continue
        h=600;ims=[i.resize((int(i.width*h/i.height),h)) for i in ims]
        w=sum(i.width for i in ims)+10*(len(ims)-1)
        row=Image.new('RGB',(w,h+50),(20,26,32));dr=ImageDraw.Draw(row);dr.text((10,12),f'{s} · {label}',fill=(255,255,255))
        x=0
        for i in ims: row.paste(i,(x,50));x+=i.width+10
        rows.append(row)
    if not rows: continue
    W=max(r.width for r in rows);H=sum(r.height for r in rows)
    sheet=Image.new('RGB',(W,H),(20,26,32));y=0
    for r in rows: sheet.paste(r,(0,y));y+=r.height
    sheet.save(os.path.join(out,f'{s}.jpg'),quality=88);sheets.append(sheet)
print('sheets',len(sheets))
