"""Paints and packs the people made by tools/people.py into people.bin.gz and people.webp (in /tmp/w)."""
import numpy as np,json,sys,struct,gzip
from PIL import Image,ImageFilter
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
KK=sys.argv[1].split(','); prev=len(sys.argv)>2
SHIRTS=dict(prev=(.45,.55,.7))
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
rng=np.random.default_rng(4); nz=[gaussian_filter(rng.normal(size=(768,768)),s,mode='wrap') for s in(1,3,12)]; nz=[a/a.std() for a in nz]
out=[]; tiles=[]
for kind in KK:
    d=np.load(f'/tmp/w/p_{kind}.npz',allow_pickle=True); pid=np.rint(d['pid']*32).astype(int)-1; P=d['pos']; Ex,Ey,Ez,My,Mz,shy,hipy,az,topy,nk=d['lm']; sh=d['shade'][...,:3].mean(-1); valid=pid>=0; tag=list(d['tag']); slot=d['slot']; col=d['col']
    x,y,z=P[...,0],P[...,1],P[...,2]; ax=abs(x); lum=np.clip(sh/.66,0,1.25); lum=lum**1.15; T=np.ones((*pid.shape,3))*.5
    for k,t in enumerate(tag):
        m=pid==k
        if t in('head','skin'):
            c=np.ones((*pid.shape,3)); c*=(1+.025*nz[0]+.03*nz[1])[...,None]
            fr=z>az+.02
            if t=='head':
                fem=kind in('woman','woman2')
                # brows, lashes, lips, cheeks, beard shadow, nostrils
                bx=(ax-Ex)/.021; by=y-(Ey+.0195+.004*(1-bx*bx)-.0015*bx); b=np.exp(-(by/(.003 if fem else .0043))**2)*(1-ss(.8,1.15,abs(bx)))*(z>Ez-.012); c*=1-.93*b[...,None]*np.array([.85,.93,1])*(.9+.12*nz[0][...,None])
                e=np.exp(-((ax-Ex)/.019)**4-((y-Ey-.001)/.0095)**4)*(z>Ez-.02); c*=1-.33*e[...,None]*np.array([.7,.9,1])
                lw=.0245 if fem else .025; u=np.clip(ax/lw,0,1); l=(1-ss(.85,1.05,ax/lw))*(1-ss(.7,1.15,abs(y-My)/(.0098*(1-u*u)**.6+.0012)))*(z>az+.045); lc=np.array([.86,.5,.47]) if fem else np.array([.86,.66,.62]); c=c*(1-l[...,None])+c*lc*l[...,None]; c*=1-.5*(np.exp(-((y-My)/.0011)**2)*(1-ss(.9,1.02,ax/lw))*(z>az+.045))[...,None]
                ck=np.exp(-((ax-.034)/.018)**2-((y-(My+.025))/.018)**2)*fr; c*=1+ck[...,None]*np.array([.06,-.04,-.05])
                if not fem and kind!='monk': bd=(1-ss(My+.012,My+.03,y))*ss(My-.06,My-.03,y)*fr*(1-l); c*=1-.13*bd[...,None]*np.array([1,.8,.6])
                if kind=='elder': wr=np.sin(y*900+ax*160)*ss(Ey+.03,Ey+.045,y)*fr; c*=1-.07*np.clip(wr,0,1)[...,None]
                if kind=='monk': hr=ss(0,.012,y-np.where(z>az+.045,Ey+.055,np.where(z>az-.01,Ey+.005,Ey-.06))); c*=1-.42*hr[...,None]*np.array([.75,.9,1])*(.93+.07*nz[0][...,None])
            else: c*=1-.10*(y<.12)[...,None]
            T[m]=(c*lum[...,None]**np.array([.75,1.05,1.15]))[m]
        elif t=='eye':
            r=np.hypot(ax-Ex,y-Ey-.0005); c=np.tile(np.array([.78,.75,.71]),(*pid.shape,1)); c[r<.0061]=(.09,.045,.025); c[r<.0032]=(.012,.01,.01); c[np.hypot(ax-Ex+.0018*np.sign(x),y-Ey-.0026)<.0011]=(1,1,1); T[m]=(c*np.clip(lum*1.1,.35,1.05)[...,None])[m]
        elif t=='hair': s=np.sin(x*900+nz[2]*2.5)*.5+nz[0]*.35; T[m]=((1+.42*s)[...,None]*np.clip(lum,.3,1.1)[...,None]*np.ones(3))[m]
        else:
            c=np.ones((*pid.shape,3))*(1+.018*nz[0]+.02*nz[2])[...,None]
            if slot[k]==0: c=c*col[k]
            f=lum[...,None]**(1.5 if t in('cloth','trousers','skirt') else 1.1)
            if t=='cloth' and slot[k]==1:
                if kind in('man','man2','student','elder','woman2'): # placket, buttons, pocket, collar line
                    fr=z>0.02; c*=1-.16*(np.exp(-((ax-.013)/.0016)**2)*fr*(y>hipy))[...,None]; b=(np.hypot(x,((y-shy)%.085)-.04)<.0045)&fr&(y<shy+.03); c[b]*=.62; pk=(abs(abs(x-.075)-.045)<.0016)&(abs(y-(shy-.115))<.055)&fr|((abs(y-(shy-.06))<.0018)|(abs(y-(shy-.17))<.0016))&(abs(x-.075)<.045)&fr; c[pk]*=.8
                if kind=='man2': g=((abs(((x*1.0+3)%.045)-.0225)<.004)|(abs((y%.045)-.0225)<.004)); c[g]*=.62
                if kind=='woman': fl=np.sin(x*150+np.sin(y*90)*1.3)*np.sin(y*150+np.sin(x*80))>.72; c[fl]=c[fl]*.45+.5
            if t=='trousers': s_=np.exp(-((ax-.155)/.0014)**2)*(abs(z)<.03); c*=1-.2*s_[...,None]; c*=(1-.16*np.exp(-((y-.5)/.07)**2)*(z>0)*(nz[1]>.6))[...,None]
            if t=='skirt':
                if kind=='woman2': bd=(y<.36); c[bd]*=np.array([1.25,1.0,.6]); mo=bd&(np.sin(np.arctan2(x,z)*26)*np.sin(y*110)>.35); c[mo]=(.75,.55,.18)
                if kind=='elder': g=(np.arctan2(x,z)*7%1<.12)|(y*14%1<.1); c[g]=c[g]*.55+.22
            if t=='krama': g=((np.arctan2(x,z-az)*9%1<.5)^(y*38%1<.5)); c[g]=c[g]*.25+.6*np.array([1,.96,.93])
            if t=='shoe' and kind in('man','man2','student'): so=y<.018; c[so]=np.array([.5,.5,.48]) if kind=='student' else np.array([.06,.05,.045])
            T[m]=(c*f)[m]
    # spread colours past the seams
    im=np.where(valid[...,None],T,0); w=valid.astype(float)
    for s in(1.5,4,10,30):
        g=np.stack([gaussian_filter(im[...,i]*w,s) for i in range(3)],-1); q=gaussian_filter(w,s); hole=~valid&(q>.02); im[hole]=(g/np.maximum(q,1e-6)[...,None])[hole]; valid=valid|hole; w=valid.astype(float)
    im[~valid]=.5
    # slots 1-4 multiply a per-person colour, so 0.62 stands for "unchanged"
    sl=np.where(pid>=0,slot[np.maximum(pid,0)],0); near=sl
    lin=np.clip(im,0,1.6)
    out_=np.where((near>0)[...,None],lin*.5,lin); srgb=np.clip(out_,0,1)**(1/2.2)
    # neighbours of tinted parts share the same scale
    tex=Image.fromarray((srgb[::-1]*255).astype('uint8')).resize((512,512),Image.LANCZOS); tiles.append(tex)
    # weights from the body
    v=d['v'].astype(float); X=d['X']; GW=d['GW'].copy(); bi=np.arange(len(X))
    part=d['part']; W=np.zeros((len(v),12)); cr=json.loads(str(d['j']))['hipL'][1]-.06
    left=X[:,0]>=0; 
    for side in(0,1):
        s=bi[(left if side else ~left)|(X[:,1]>cr)]; m=((v[:,0]>=0)==bool(side))
        if not m.any(): continue
        t=cKDTree(X[s]); D,I=t.query(v[m],k=6); w=1/np.maximum(D,1e-4)**2; w/=w.sum(1,keepdims=True); W[m]=(GW[s][I]*w[...,None]).sum(1)
    for k,t in enumerate(tag):
        q=part==k
        if t in('head','hair','eye','krama') : 
            if t!='krama': 
                hh=ss(nk-.02,nk+.03,v[q][:,1]) if t!='eye' else np.ones(q.sum()); hh=np.where(v[q][:,1]>nk+.03,1,hh); W[q]=W[q]*0; W[q,11]=hh; W[q,0]=1-hh
            else: W[q]=0; W[q,0]=1
        if t=='bag': W[q]=0; W[q,0]=1
        if t=='shoe': a=v[q][:,0].mean()>0; W[q]=0; W[q,3 if a else 6]=1
        if t=='skirt': # cloth follows both legs, more so lower down
            y=v[q][:,1]; hy=json.loads(str(d['j']))['hipL'][1]; k_=ss(hy+.02,hy-.35,y) if 0 else np.clip((hy-y)/.4,0,1); r=ss(-.09,.09,v[q][:,0]); W[q]=0; lo=np.clip((.52-y)/.2,0,1)*.55; W[q,2]=k_*r*lo; W[q,1]=k_*r*(1-lo); W[q,5]=k_*(1-r)*lo; W[q,4]=k_*(1-r)*(1-lo); W[q,0]=1-k_
        if t=='cloth' and kind!='man2': W[q,8]*=.3; W[q,10]*=.3
    W/=np.maximum(W.sum(1,keepdims=True),1e-6)
    # cumulative: a shin vertex also turns with the thigh
    C=np.stack([W[:,1]+W[:,2]+W[:,3],W[:,2]+W[:,3],W[:,3],W[:,4]+W[:,5]+W[:,6],W[:,5]+W[:,6],W[:,6],W[:,7]+W[:,8],W[:,8],W[:,9]+W[:,10],W[:,10],W[:,11]],1)
    tri=d['tri']; uv=d['uv']; key={}; IV=[];IU=[]; idx=[]
    for f in range(len(tri)):
        for c in range(3):
            a=int(tri[f][c]); u=uv[f*3+c]; k=(a,round(u[0]*2048),round(u[1]*2048)); 
            if k not in key: key[k]=len(IV); IV.append(a); IU.append(u)
            idx.append(key[k])
    IV=np.array(IV);IU=np.array(IU); out.append(dict(kind=kind,v=v[IV],n=d['n'][IV],uv=IU,c=C[IV],s=slot[part[IV]],i=np.array(idx),j=json.loads(str(d['j'])))); print(kind,len(IV),len(idx)//3)
    if prev: tex.save(f'/tmp/w/t_{kind}.png')
n=len(tiles); cols=4; rows=-(-n//cols); A=Image.new('RGB',(cols*512,rows*512),(120,120,120))
for i,t in enumerate(tiles): A.paste(t,(i%cols*512,i//cols*512))
A.save('/tmp/w/people.png'); A.save('/tmp/w/people.webp',quality=86,method=6)
b=bytearray(); head=[]
for i,o in enumerate(out):
    U=o['uv']; U=np.stack([(i%cols+U[:,0])/cols,1-(i//cols+1-U[:,1])/rows],1); nv=len(o['v']); head.append(dict(k=o['kind'],nv=nv,ni=len(o['i']),j={k:[round(x,4) for x in a] for k,a in o['j'].items()}))
    b+=np.round(o['v']*8000).astype('<i2').tobytes()+np.round(np.clip(U,0,1)*65535).astype('<u2').tobytes()+o['i'].astype('<u2').tobytes()+np.round(o['n']*127).astype('i1').tobytes()+np.round(np.clip(o['c'],0,1)*255).astype('u1').tobytes()+o['s'].astype('u1').tobytes()
h=json.dumps(head).encode(); h+=b' '*((4-len(h)%4)%4); z=gzip.compress(struct.pack('<I',len(h))+h+bytes(b),9,mtime=0); open('/tmp/w/people.bin.gz','wb').write(z); print(len(z)); np.save('/tmp/w/out.npy',np.array(out,dtype=object),allow_pickle=True)
