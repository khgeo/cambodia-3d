"""Leaf cards and façade atlas. Needs the leaf and bark pictures of @dgreenheck/ez-tree (MIT), unpacked under /tmp/nmx/x/package."""
import numpy as np,random,math,cairocffi as C
from PIL import Image,ImageEnhance
random.seed(2); A='/tmp/nmx/x/package/src/lib/assets/'; S=1024
ash=Image.open(A+'leaves/ash_color.png').convert('RGBA'); bb=ash.getbbox(); ash=ash.crop(bb)
def cluster(src,n,sz,rad):
    im=Image.new('RGBA',(S,S)); 
    for i in range(n):
        t=i/n; a=random.uniform(0,360); r=rad*math.sqrt(random.random())*(1-.25*t); s=random.uniform(*sz)*S; q=random.choice(src); q=q.resize((int(q.width*s/q.height),int(s)),Image.LANCZOS); q=ImageEnhance.Brightness(q).enhance(.42+.75*t+random.uniform(-.08,.08)).rotate(a+random.uniform(-25,25),expand=True,resample=Image.BICUBIC)
        # tips point outward
        th=math.radians(a+90); x=S/2+math.cos(th)*r*S; y=S/2-math.sin(th)*r*S; l=Image.new('RGBA',(S,S)); l.paste(q,(int(x-q.width/2),int(y-q.height/2))); im=Image.alpha_composite(im,l)
    return im
def sprig(k): # long glossy leaves, as on mango and tropical almond
    s=C.ImageSurface(C.FORMAT_ARGB32,420,520); c=C.Context(s)
    for i in range(13):
        a=(i-6)*.42+random.uniform(-.15,.15); L=random.uniform(170,240); w=random.uniform(26,38); g=random.uniform(.32,.5); c.save(); c.translate(210+math.sin(a)*20,330); c.rotate(a); 
        for sd in(-1,1): c.move_to(0,0); c.curve_to(sd*w,-L*.25,sd*w*.8,-L*.75,0,-L); c.close_path(); f=g*(1.12 if sd>0 else .86); c.set_source_rgb(f*.52,f,f*.2); c.fill()
        c.set_source_rgba(.75,.85,.45,.7); c.set_line_width(2.2); c.move_to(0,0); c.line_to(0,-L*.97); c.stroke(); c.set_line_width(.8); c.set_source_rgba(.7,.85,.4,.35)
        for q in range(9): y=-L*(.1+q*.09); [ (c.move_to(0,y),c.line_to(sd*w*.62*math.sin(math.pi*(.15+q*.085)),y-14),c.stroke()) for sd in(-1,1)]
        c.restore()
    b=np.ndarray((520,420,4),np.uint8,s.get_data())[...,[2,1,0,3]].astype(float); al=b[...,3:]/255; b[...,:3]=np.where(al>0,b[...,:3]/np.maximum(al,.01),0); im=Image.fromarray(np.clip(b,0,255).astype('uint8'),'RGBA'); return im.crop(im.getbbox())
c1=cluster([ash],46,(.26,.4),.40); c2=cluster([sprig(i) for i in range(5)],40,(.2,.3),.40)
# coconut frond: root at the bottom, leaflets both sides
s=C.ImageSurface(C.FORMAT_ARGB32,S,S); c=C.Context(s)
for i in range(74):
    t=i/74; y=S*(.985-t*.93); L=S*.47*math.sin(math.pi*min(.98,.12+t*.86))**.7; 
    for sd in(-1,1):
        g=random.uniform(.3,.52); an=.55+.5*t+random.uniform(-.09,.09); x1=S/2+sd*L*math.cos(an*.75); y1=y-L*math.sin(an)*.55+L*.1; w=8.5; c.move_to(S/2,y-w); c.curve_to(S/2+sd*L*.4,y-L*.3-w*.5,x1,y1-9,x1,y1); c.curve_to(x1,y1+5,S/2+sd*L*.4,y-L*.3+w*1.2,S/2,y+w); c.set_source_rgb(g*.62,g,g*.22); c.fill()
c.set_source_rgb(.5,.52,.22); c.set_line_width(13); c.move_to(S/2,S); c.line_to(S/2,S*.05); c.stroke()
b=np.ndarray((S,S,4),np.uint8,s.get_data())[...,[2,1,0,3]].astype(float); al=b[...,3:]/255; b[...,:3]=np.where(al>.01,b[...,:3]/np.maximum(al,.01),0); fr=Image.fromarray(np.clip(b,0,255).astype('uint8'),'RGBA')
bk=Image.open(A+'bark/willow_color_1k.jpg').convert('RGBA'); bk=ImageEnhance.Color(bk).enhance(.8)
O=Image.new('RGBA',(1024,1024))
for i,q in enumerate((c1,c2,fr,bk)): O.paste(q.resize((512,512),Image.LANCZOS),(i%2*512,i//2*512))
a=np.array(O).astype(float); m=a[...,3]>40
# green spread under the transparent parts, so mipmaps do not go dark at leaf edges
from scipy.ndimage import distance_transform_edt
ix=distance_transform_edt(~m,return_distances=False,return_indices=True); a[...,:3]=a[...,:3][ix[0],ix[1]]; O=Image.fromarray(a.astype('uint8'),'RGBA')
R=Image.fromarray(a[...,:3].astype('uint8')); R.save('/tmp/w/leaves.webp',quality=82,method=6); Image.fromarray(a[...,3].astype('uint8')).save('/tmp/w/leaves_a.webp',quality=80,method=6); bg=Image.new('RGBA',(1024,1024),(150,180,220,255)); Image.alpha_composite(bg,O).convert('RGB').save('/tmp/w/leaves.jpg'); print('cover',[(np.array(q.resize((512,512)))[...,3]>128).mean().round(2) for q in(c1,c2,fr)])
# facade panels
P=Image.new('RGB',(2048,3584)); M=Image.new('L',(1024,1792))
for i in range(26):
    q=Image.open(f'/tmp/w/fa/c{i:02d}.png').convert('RGB'); P.paste(q.resize((512,512),Image.LANCZOS),(i%4*512,i//4*512)); M.paste(Image.open(f'/tmp/w/fa/m{i:02d}.png').convert('L').resize((256,256),Image.LANCZOS),(i%4*256,i//4*256))
P.save('/tmp/w/panels.webp',quality=80,method=6); M.save('/tmp/w/panels_m.webp',quality=70,method=6)
