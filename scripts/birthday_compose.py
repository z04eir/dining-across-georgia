import json, math, sys
from PIL import Image, ImageDraw, ImageFilter, ImageOps
import numpy as np
ring=json.load(open('/tmp/india.json'))
def proj(lon,lat):
    l=math.radians(lon); p=math.radians(lat); p2=p*p; p4=p2*p2
    x=l*(0.8707-0.131979*p2+p4*(-0.013791+p4*(0.003971*p2-0.001529*p4)))
    y=p*(1.007226+p2*(0.015085+p4*(-0.044475+0.028874*p2-0.005916*p4)))
    return x,-y
pts=[proj(*p) for p in ring]
xs=[p[0] for p in pts]; ys=[p[1] for p in pts]
x0,x1,y0,y1=min(xs),max(xs),min(ys),max(ys)
W=1000; S=W/(x1-x0); H=round((y1-y0)*S)
poly=[((x-x0)*S,(y-y0)*S) for x,y in pts]
mask=Image.new('L',(W,H),0); ImageDraw.Draw(mask).polygon(poly,fill=255)
# largest inscribed circle via brute-force distance (coarse)
m=np.array(mask)>0
# inscribed circle: distance from interior grid points to polygon edges
P=np.array(poly); A=P[:-1]; B=P[1:]
gx,gy=np.meshgrid(np.arange(0,W,5),np.arange(0,H,5)); G=np.stack([gx.ravel(),gy.ravel()],1).astype(float)
inside=m[gy.ravel(),gx.ravel()]; G=G[inside]
AB=B-A; L2=(AB**2).sum(1)+1e-9
best=(0,0,0)
for i in range(0,len(G),2000):
    g=G[i:i+2000][:,None,:]
    t=np.clip(((g-A)*AB).sum(2)/L2,0,1)
    d=np.sqrt((((A+t[...,None]*AB)-g)**2).sum(2)).min(1)
    j=d.argmax()
    if d[j]>best[2]: best=(G[i+j][0],G[i+j][1],d[j])
cx,cy,r=best
print('canvas',W,H,'center',cx,cy,'r',r)
photo=Image.open(sys.argv[1]).convert('RGB')
# background: blurred photo covering canvas, gold tint
bg=ImageOps.fit(photo,(W,H),centering=(0.6,0.3)).filter(ImageFilter.GaussianBlur(28))
gold=Image.new('RGB',(W,H),(236,204,120))
bg=Image.blend(bg,gold,0.55)
# face+hair crop: face centre ~ (245,180) in photo, take box around it
fx,fy=245,185; half=150
face=photo.crop((max(0,fx-half-30),max(0,fy-half-60),min(390,fx+half+40),min(695,fy+half+90)))
L0,T0=max(0,fx-half-30),max(0,fy-half-60)  # ~300x350
fw,fh=face.size
# scale so face box height ~ 2.15*r (fill the circle, hair edges feather out)
sc=(2.3*r)/350; face=face.resize((round(fw*sc),round(fh*sc)),Image.LANCZOS)
fw,fh=face.size
em=Image.new('L',(fw,fh),0); ImageDraw.Draw(em).ellipse((fw*0.14,fh*0.10,fw*0.86,fh*0.90),fill=255)
em=em.filter(ImageFilter.GaussianBlur(fw*0.07))
# face centre within crop: (fx-(fx-half+10), fy-(fy-half-10)) scaled
ox=(fx-L0)*sc; oy=(fy-T0)*sc
bg.paste(face,(round(cx-ox),round(cy-oy)),em)
out=bg.convert('RGB')
out.save('/home/user/dining-across-georgia/birthday/india.jpg',quality=86,optimize=True)
prev=Image.new('RGB',(W,H),(240,240,240)); prev.paste(out,(0,0),mask); prev.save('/tmp/india_preview.jpg')
print(out.size)
