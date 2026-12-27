"""Walking people from MakeHuman base data (CC0), dressed with Blender cloth simulation (pip install bpy).\nUsage: python3 people.py man,woman,man2,woman2,student,monk,elder   then tools/people_pack.py with the same list."""
import bpy,json,math,random,sys,numpy as np,os
from mathutils import Vector,kdtree,noise
D='/home/claude/makehumancommunity/makehuman/makehuman/data/'
V0=[];F=[];g=None
for l in open(D+'3dobjs/base.obj'):
    if l[:2]=='v ': V0.append([float(x) for x in l.split()[1:4]])
    elif l[:2]=='g ': g=l.split()[1]
    elif l[:2]=='f ': F.append((g,[int(x.split('/')[0])-1 for x in l.split()[1:]]))
V0=np.array(V0)
def targ(p,k=1):
    global X
    for l in open(D+'targets/'+p+'.target'):
        if l[0]!='#' and l.strip(): i,a,b,c=l.split(); X[int(i)]+=k*np.array([float(a),float(b),float(c)])
SK=json.load(open(D+'rigs/default.mhskel')); WT=json.load(open(D+'rigs/default_weights.mhw'))['weights']
def grp(b):
    s=b[-1] if b[-2:] in('.L','.R') else ''; n=b.split('.')[0]
    if n.startswith('upperarm'): return 'arm'+s
    if n.startswith(('lowerarm','wrist','finger','metacarpal')): return 'fore'+s
    if n.startswith('upperleg'): return 'leg'+s
    if n.startswith('lowerleg'): return 'shin'+s
    if n.startswith(('foot','toe')): return 'foot'+s
    if n.startswith(('head','jaw','neck02','neck03','eye','oculi','orbi','oris','risor','levator','special','tongue')): return 'head'
    return 'trunk'
GN=['trunk','legL','shinL','footL','legR','shinR','footR','armL','foreL','armR','foreR','head']; GW=np.zeros((len(V0),12))
for b,ws in WT.items():
    k=GN.index(grp(b))
    for i,w in ws: GW[i,k]+=w
GW/=np.maximum(GW.sum(1,keepdims=True),1e-6); GW[GW.sum(1)<.5,0]=1
EARS=set()
for s_ in 'lr':
    q=[l.split() for l in open(D+f'targets/ears/{s_}-ear-scale-incr.target') if l[0]!='#' and l.strip()]; q=[(int(a),math.hypot(float(b),float(c),float(d))) for a,b,c,d in q]; mx=max(k for _,k in q); EARS|={i for i,k in q if k>mx*.3}
def body(sex,age='young',wt='averageweight',mus='averagemuscle',extra=(),H=1.72):
    global X; X=V0.copy(); targ(f'macrodetails/universal-{sex}-{age}-{mus}-{wt}',.65); targ(f'macrodetails/universal-{sex}-{age}-{mus}-minweight',.35); targ(f'macrodetails/asian-{sex}-{age}',1)
    for p,k in extra: targ(p,k)
    bi=sorted({i for g,f in F if g=='body' for i in f}); y0=X[bi,1].min(); s=H/(X[bi,1].max()-y0); X=(X-[0,y0,0])*s
    J=lambda n:X[SK['joints'][n]].mean(0); j={k:J(n+'____head') for k,n in dict(hipL='upperleg01.L',hipR='upperleg01.R',kneeL='lowerleg01.L',ankL='foot.L',ankR='foot.R',shL='upperarm01.L',shR='upperarm01.R',elL='lowerarm01.L',elR='lowerarm01.R',neck='neck02',wrL='wrist.L').items()}
    # lower the arms beside the body
    for s,sg in(('L',1),('R',-1)):
        a=j['sh'+s]; d=j['el'+s]-a; an=math.atan2(-d[1],d[0]*sg); r=-(math.radians(81)-an)*sg; w=GW[:,GN.index('arm'+s)]+GW[:,GN.index('fore'+s)]
        c,sn=math.cos(r),math.sin(r); q=X-a; R=np.stack([q[:,0]*c-q[:,1]*sn,q[:,0]*sn+q[:,1]*c,q[:,2]],1)+a; X=X*(1-w[:,None])+R*w[:,None]
        e=j['el'+s]-a; j['el'+s]=np.array([e[0]*c-e[1]*sn,e[0]*sn+e[1]*c,e[2]])+a
        def turn(pv,ang,w):
            global X
            c,sn=math.cos(ang),math.sin(ang); q=X-pv; X=X*(1-w[:,None])+(np.stack([q[:,0]*c-q[:,1]*sn,q[:,0]*sn+q[:,1]*c,q[:,2]],1)+pv)*w[:,None]; return lambda p:np.array([(p-pv)[0]*c-(p-pv)[1]*sn,(p-pv)[0]*sn+(p-pv)[1]*c,(p-pv)[2]])+pv
        wr=J('wrist.'+s+'____head'); el=j['el'+s]; d=wr-el; an=math.atan2(-d[1],d[0]*sg); turn(el,-(math.radians(86)-an)*sg,GW[:,GN.index('fore'+s)])
        h=j['hip'+s]; k=j['ank'+s]; d=k-h; an=math.atan2(d[0]*sg,-d[1]); f=turn(h,-(an-math.radians(.4))*sg,GW[:,GN.index('leg'+s)]+GW[:,GN.index('shin'+s)]+GW[:,GN.index('foot'+s)]); j['ank'+s]=f(k)
        if s=='L': j['kneeL']=f(j['kneeL']); j['wrL']=J('wrist.L____head')
    y0=X[bi,1].min(); X=X-[0,y0,0]; j={a:b-[0,y0,0] for a,b in j.items()}
    return j
def mesh(name,v,f):
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(p) for p in v],[],f); m.update(); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o); return o
def sub(faces,off=None):
    idx=sorted({i for f in faces for i in f}); mp={i:k for k,i in enumerate(idx)}; return idx,[[mp[i] for i in f] for f in faces]
def nrm(v,f):
    n=np.zeros((len(v),3))
    for q in f:
        a,b,c=v[q[0]],v[q[1]],v[q[2]]; m=np.cross(b-a,c-a); 
        for i in q: n[i]+=m
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def apply(o):
    dg=bpy.context.evaluated_depsgraph_get(); m=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=m
def mod(o,t,**k):
    m=o.modifiers.new(t,t)
    for a,b in k.items(): setattr(m,a,b)
    return m
def garment(name,faces,offs,pin,coll,frames=26,subd=1,stiff=6):
    idx,f=sub(faces); v=X[idx].copy(); n=nrm(v,f); v=offs(v,n,idx); o=mesh(name,v,f); vg=o.vertex_groups.new(name='pin')
    if subd: mod(o,'SUBSURF',levels=subd)
    apply(o); vg=o.vertex_groups[0] if o.vertex_groups else o.vertex_groups.new(name='pin')
    for q in o.data.vertices:
        w=pin(q.co); 
        if w>0: vg.add([q.index],w,'REPLACE')
    c=mod(o,'CLOTH'); s=c.settings; s.vertex_group_mass='pin'; s.quality=6; s.mass=.2; s.tension_stiffness=s.compression_stiffness=stiff; s.shear_stiffness=stiff*.5; s.bending_stiffness=.12; s.shrink_min=-.035; s.air_damping=2; c.collision_settings.distance_min=.004; c.collision_settings.use_self_collision=False; c.collision_settings.collision_quality=3
    coll.hide_render=False
    for fr in range(1,frames+1): bpy.context.scene.frame_set(fr)
    apply(o); 
    for p in o.data.polygons: p.use_smooth=True
    return o
def dec(o,n):
    t=sum(len(p.vertices)-2 for p in o.data.polygons)
    if t>n: mod(o,'DECIMATE',ratio=n/t); apply(o)
def build(kind):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.gravity=(0,-9.8,0); sc.use_gravity=True; random.seed(3)
    fem=kind in('woman','woman2'); j=body('female' if fem else 'male','old' if kind=='elder' else 'young',extra=[('macrodetails/universal-female-young-averagemuscle-averageweight',0)] )
    bf=[f for g,f in F if g=='body']; tf=[f for g,f in F if g=='helper-tights']; w=lambda n:GW[:,GN.index(n)]; arm=w('armL')+w('armR'); fore=w('foreL')+w('foreR'); foot=w('footL')+w('footR'); head=w('head'); yk=X[:,1]; hipy=j['hipL'][1]; shy=j['shL'][1]; nk=j['neck'][1]
    i0,f0=sub(bf); body0=mesh('body0',X[i0],f0); mod(body0,'COLLISION'); body0.collision.thickness_outer=.004; body0.collision.cloth_friction=8
    along=np.zeros(len(X)); 
    for s in 'LR': a,e=j['sh'+s],j['el'+s]; t=((X-a)@(e-a))/((e-a)@(e-a)); m=(w('arm'+s)+w('fore'+s))>.5; along[m]=t[m]
    isarm=(arm+fore)>.5; all_=lambda f,c:all(c[i] for i in f); parts=[]; low=[]
    sleeve={'man':.62,'man2':2.0,'woman':.45,'woman2':.6,'student':.6,'elder':1.95,'monk':.0}[kind]; hem={'man':hipy+.05,'man2':hipy+.05,'woman':hipy+.05,'woman2':hipy+.03,'student':hipy+.05,'elder':hipy+.05,'monk':hipy-.02}[kind]; waist=hipy+.09
    PARTS=[] # (object, slot, colour, tag, target tris)
    def torso(v,n,idx):
        o=v+n*(.012+.03*np.clip((hipy+.15-v[:,1])/.13,0,1)*(kind=='monk'))[:,None]; I=np.array(idx); y=v[:,1]; tr=~isarm[I]; k=np.clip((shy-.12-y)/.35,0,1)*(.03 if not fem else .018); c=np.array([0,0,v[tr][:,2].mean()]); d=o-c; d[:,1]=0; o+=np.where(tr[:,None],d/np.maximum(np.linalg.norm(d,axis=1,keepdims=True),.03)*k[:,None],0); o+=np.where(~tr[:,None],n*(.006 if kind!='man2' else .003),0); return o
    keep=(yk>hem)&(~isarm)&(head<.5)|(isarm&(along<sleeve)&((fore<.98)|(sleeve>1.5)))
    if kind=='monk': keep=(yk>hem)&(~isarm)&(head<.5)&((X[:,0]>-.02)|(yk<shy-.12-(.02+X[:,0])*.0-.25*np.clip(-X[:,0]/.18,0,1)*0+(X[:,0]+.18)*.55))
    sh=[f for f in tf if all_(f,keep)]
    shirt=garment('shirt',sh,torso,lambda c:1. if c[1]>shy+.015 else (.75 if c[1]>shy-.02 and abs(c[0])<abs(j['shL'][0])+.02 else (.5 if kind!='monk' and c[1]<hem+.03 else 0)),body0); 
    PARTS.append([shirt,0 if kind=='monk' else 1,(.62,.2,.02),'cloth',620])
    if kind in('elder','woman2','monk'):
        sf=[f for g,f in F if g=='helper-skirt']; top=hipy+.10; bot={'elder':.17,'woman2':.2,'monk':.16}[kind]; si=[i for f in sf for i in f]; ymn=X[si,1].min(); ymx=X[si,1].max()
        def sk(v,n,idx): o=v.copy(); o[:,1]=bot+(v[:,1]-ymn)/(ymx-ymn)*(top-bot); k=.80 if kind=='woman2' else .86; t=(top-o[:,1])/(top-bot); cz=v[:,2].mean(); s=1-(1-k)*t; o[:,0]*=s; o[:,2]=cz+(o[:,2]-cz)*s; return o+n*.004
        skirt=garment('skirt',sf,sk,lambda c:1. if c[1]>top-.05 else 0,body0,24); PARTS.append([skirt,0 if kind=='monk' else 2,(.56,.17,.015),'skirt',420])
    else:
        def tr(v,n,idx):
            o=v+n*(.004+.006*np.clip((hipy+.02-v[:,1])/.2,0,1))[:,None]
            for s in 'LR':
                a,k_,b=j['hip'+s],None,j['ank'+s]; I=np.array(idx); m=(w('leg'+s)+w('shin'+s)+w('foot'+s))[I]>.5; t=np.clip((a[1]-v[:,1])/(a[1]-b[1]),0,1); ax=a[None]+(b-a)[None]*t[:,None]; d=v-ax; d[:,1]=0; k=(.10+.32*t)*(.75 if fem else 1); o=np.where(m[:,None],o+d*k[:,None],o)
            return o
        ks=(yk<waist)&(~isarm)&(yk>j['ankL'][1]+.005); tr_=garment('trousers',[f for f in tf if all_(f,ks)],tr,lambda c:1. if c[1]>hipy-.03 else 0,body0,24); PARTS.append([tr_,2,(1,1,1),'trousers',620])
    # skin that shows
    vis=(head>.4)|((yk>shy-.05)&(np.abs(X[:,0])<.12))|(isarm&(along>sleeve-.12)&(sleeve<1.5))|(fore>.3)&(along>(1.75 if sleeve>1.5 else 0))
    if kind=='monk': vis=vis|((X[:,0]<.03)&(yk>shy-.3))|(X[:,0]<0)&isarm
    if kind in('elder','woman2','monk'): vis=vis|(yk<.34)
    elif kind in('woman',): vis=vis|(yk<.12)
    hd=[f for f in bf if all(vis[i] and head[i]>.35 for i in f)]; rest=[f for f in bf if all_(f,vis) and not all(head[i]>.35 for i in f)]
    for fs,tag,n in((hd,'head',1150),(rest,'skin',900)):
        i,f=sub(fs); o=mesh(tag,X[i],f); [setattr(p,'use_smooth',True) for p in o.data.polygons]; PARTS.append([o,3,(1,1,1),tag,n])
    for s in 'lr':
        i,f=sub([f for g,f in F if g==f'helper-{s}-eye']); o=mesh('eye',X[i],f); [setattr(p,'use_smooth',True) for p in o.data.polygons]; PARTS.append([o,0,(.8,.78,.74),'eye',60])
    E=np.array([X[[i for g,f in F if g==f'helper-{s}-eye' for i in f]].mean(0) for s in 'lr']); Ey=E[:,1].mean(); Ez=E[:,2].mean(); Ex=abs(E[:,0]).mean(); teeth=X[[i for g,f in F if g in('helper-upper-teeth','helper-lower-teeth') for i in f]]; My=(X[[i for g,f in F if g=='helper-upper-teeth' for i in f]][:,1].min()+X[[i for g,f in F if g=='helper-lower-teeth' for i in f]][:,1].max())/2; Mz=teeth[:,2].max()
    hi=[i for i in range(len(X)) if head[i]>.5 and i in set_body]; ear=X[[i for i in EARS]]; az=ear[:,2].mean(); topy=X[hi,1].max()
    # hair
    def hl(p): 
        z=(p[2]-az)/(Ez-az); F_=Ey+.052-.012*abs(p[0])/.05; lo=Ey-.012 if not fem else Ey-.03; return F_ if z>.86 else F_+(lo-F_)*(.86-z)/.36 if z>.5 else lo if z>-.12 else Ey-.085
    if kind!='monk':
        hf=[f for f in bf if all(head[i]>.6 and i not in EARS and X[i,1]>hl(X[i]) for i in f)]; i,f=sub(hf); v=X[i].copy(); n=nrm(v,f); edge=np.clip((v[:,1]-np.array([hl(p) for p in v]))/.04,.08,1); k=np.clip((v[:,1]-Ey+.03)/(topy-Ey),0,1)*edge; r=np.array([noise.noise(Vector(p)*38) for p in v]); v+=n*((.0025+.018*k+.006*r*k)[:,None])*(1.15 if not fem else .8); o=mesh('hair',v,f); mod(o,'SUBSURF',levels=1); mod(o,'SOLIDIFY',thickness=.004,offset=-1); apply(o); [setattr(p,'use_smooth',True) for p in o.data.polygons]
        for q in o.data.vertices: q.co+=q.normal*.0035*noise.noise(Vector((q.co[0]*160,q.co[1]*30,q.co[2]*160)))
        PARTS.append([o,4,(1,1,1),'hair',420])
        if fem: # a fall of hair down the back
            n=14;m=9; v=[];f=[]; L=.30 if kind=='woman' else .2
            for a in range(m):
                t=a/(m-1); yy=Ey+.02-t*L; hw=.077-.022*t*t if kind=='woman' else .075-.045*t; back=az-.068-.028*math.sin(t*2.4)-(.0 if t<.5 else (t-.5)*.02)
                for b in range(n+1):
                    u=b/n*2-1; v.append((hw*u*(1+.02*math.sin(b*2.1+a)),yy-.012*abs(math.sin(b*1.7))*t,back+.055*u*u*(1-.35*t)+.004*math.sin(b*2.6+a*.4)))
            for a in range(m-1):
                for b in range(n): q=a*(n+1)+b; f.append((q,q+1,q+n+2,q+n+1))
            o=mesh('fall',v,f); mod(o,'SOLIDIFY',thickness=.022); mod(o,'SUBSURF',levels=1); apply(o); [setattr(p,'use_smooth',True) for p in o.data.polygons]; PARTS.append([o,4,(1,1,1),'hair',260])
    # shoes or sandals
    for s in 'LR':
        fi=[i for i in set_body if GW[i,GN.index('foot'+s)]>.45 and X[i,1]<.082]; P=X[fi]; c=P.mean(0)
        if kind in('man','man2','student'): P=(P-c)*[1.13,1,1.06]+c; P[:,1]=np.maximum(P[:,1],0); P=np.vstack([P,P*[1,0,1]+[0,.001,0]]); h=.10
        else: P=(P-c)*[1.02,1,1.04]+c; P=np.vstack([P*[1,0,1]+[0,.0,0],P*[1,0,1]+[0,.016,0]]); h=.02
        import bmesh; bm=bmesh.new(); [bm.verts.new(p) for p in P]; bmesh.ops.convex_hull(bm,input=bm.verts); [bm.verts.remove(q) for q in [q for q in bm.verts if not q.link_faces]]; me=bpy.data.meshes.new('shoe'); bm.to_mesh(me); o=bpy.data.objects.new('shoe',me); sc.collection.objects.link(o); [setattr(p,'use_smooth',h>.05) for p in me.polygons]; PARTS.append([o,0,(.72,.72,.7) if kind=='student' else (.035,.028,.025) if h>.05 else (.09,.05,.03),'shoe',130 if h>.05 else 60])
    def bx(sz,at,col,tag,rot=None,bev=.02,slot=0):
        bpy.ops.mesh.primitive_cube_add(size=1,location=at,rotation=rot or (0,0,0)); o=bpy.context.object; o.scale=sz; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        if bev: mod(o,'BEVEL',width=bev,segments=2); apply(o)
        [setattr(p,'use_smooth',True) for p in o.data.polygons]; PARTS.append([o,slot,col,tag,120])
    bz=X[[i for i in set_body if abs(X[i,1]-(shy-.15))<.03 and head[i]<.1 and not isarm[i]],2]
    if kind=='student': bx((.27,.36,.13),(0,shy-.17,bz.min()-.095),(.03,.07,.2),'bag',bev=.045); [bx((.035,.33,.012),(s*.1,shy-.12,bz.max()+.012),(.025,.05,.15),'bag',bev=.004) for s in(-1,1)]
    if kind=='woman': bx((.075,.2,.25),(j['hipL'][0]+.135,hipy+.0,.0),(.24,.10,.05),'bag',bev=.03)
    if kind=='man2': # cap
        pass
    if kind=='elder': # krama round the neck
        bpy.ops.mesh.primitive_torus_add(major_radius=.078,minor_radius=.027,location=(0,nk-.035,j['neck'][2]+.012),rotation=(math.pi/2-.3,0,0),major_segments=26,minor_segments=8); o=bpy.context.object; o.scale=(1.05,1,1); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        for q in o.data.vertices: q.co+=q.normal*.01*noise.noise(q.co*45)
        [setattr(p,'use_smooth',True) for p in o.data.polygons]; PARTS.append([o,0,(.5,.05,.045),'krama',240]); bx((.075,.24,.02),(.055,nk-.17,bz.max()+.02),(.5,.05,.045),'krama',(-.08,0,.06),.008)
    if kind=='monk': # folded robe over one shoulder
        n=26;m=5;v=[];f=[]; P=[]; ts=X[[i for i in set_body if head[i]<.2 and not isarm[i] and yk[i]>hipy]]
        for a in range(n):
            t=a/n*2*math.pi; d=np.array([math.cos(t),0,math.sin(t)]); y=shy-.13+.17*math.cos(t); L=ts[np.abs(ts[:,1]-min(y,shy+.01))<.03]; r=(L@d).max(); P.append(d*(r+.018)+[0,y,0])
        for a in range(n):
            for b in range(m): t=b/(m-1)-.5; v.append(P[a]+np.array([0,t*.13,0])+(P[a]*[1,0,1])/np.linalg.norm(P[a]*[1,0,1])*(.012*math.cos(b*3.1)))
        for a in range(n):
            for b in range(m-1): q=a*m+b; r=((a+1)%n)*m+b; f.append((q,q+1,r+1,r))
        o=mesh('robe',v,f); mod(o,'SUBSURF',levels=1); apply(o); [setattr(p,'use_smooth',True) for p in o.data.polygons]; PARTS.append([o,0,(.72,.27,.03),'cloth',240])
    # high copy for baking, low copy for the page
    sc.render.engine='CYCLES'; sc.cycles.device='CPU'; hs=[]; ls=[]; tags=[]; body0.hide_render=True; body0.modifiers.clear()
    for k,(o,slot,col,tag,n) in enumerate(PARTS):
        m=bpy.data.materials.new('h%d'%k); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.8,.8,.8,1); m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=((k+1)/32,0,0,1); h=o.copy(); h.data=o.data.copy(); sc.collection.objects.link(h); h.data.materials.clear(); h.data.materials.append(m); hs.append(h)
        dec(o,n); a=o.data.attributes.new('part','INT','POINT'); a.data.foreach_set('value',[k]*len(o.data.vertices)); o.data.materials.clear(); ls.append(o)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in ls]; bpy.context.view_layer.objects.active=ls[0]; bpy.ops.object.join(); L=bpy.context.object; mod(L,'TRIANGULATE'); apply(L); part=np.zeros(len(L.data.vertices),int); L.data.attributes['part'].data.foreach_get('value',part)
    bpy.context.view_layer.objects.active=L; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.004); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT'); uv=L.data.uv_layers.active.data; ht=[k for k,p in enumerate(PARTS) if p[3]=='head'][0]; ey=[k for k,p in enumerate(PARTS) if p[3]=='eye']
    for lp in L.data.loops:
        p=part[lp.vertex_index]; uv[lp.index].uv*=(2.5 if p==ht else 2.2 if p in ey else .8 if PARTS[p][3]in('shoe','bag') else 1)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.004,rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
    N=768; wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; nt=wd.node_tree; t=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); r=nt.nodes.new('ShaderNodeMapRange'); nt.links.new(t.outputs['Generated'],sx.inputs[0]); r.inputs[1].default_value=-1; r.inputs[3].default_value=.45; r.inputs[4].default_value=1.55; nt.links.new(sx.outputs[1],r.inputs[0]); nt.links.new(r.outputs[0],nt.nodes['Background'].inputs[1]); nt.nodes['Background'].inputs[0].default_value=(1,1,1,1)
    m=bpy.data.materials.new('b'); m.use_nodes=True; L.data.materials.clear(); L.data.materials.append(m); tn=m.node_tree.nodes.new('ShaderNodeTexImage'); m.node_tree.nodes.active=tn; sc.render.bake.use_selected_to_active=True; sc.render.bake.cage_extrusion=.009; sc.render.bake.max_ray_distance=.026; sc.render.bake.margin=6; res={}
    L.hide_render=False
    for typ,smp in(('DIFFUSE',72),('EMIT',1),('POSITION',1)):
        im=bpy.data.images.new(typ,N,N,float_buffer=True); im.colorspace_settings.name='Non-Color'; tn.image=im; sc.cycles.samples=smp; bpy.ops.object.select_all(action='DESELECT'); [h.select_set(True) for h in hs]; L.select_set(True); bpy.context.view_layer.objects.active=L; sc.render.bake.use_pass_direct=sc.render.bake.use_pass_indirect=True; sc.render.bake.use_pass_color=typ=='DIFFUSE'
        for h in hs: h.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=1 if typ=='EMIT' else 0
        bpy.ops.object.bake(type=typ); a=np.zeros(N*N*4,np.float32); im.pixels.foreach_get(a); res[typ]=a.reshape(N,N,4)
    v=np.zeros(len(L.data.vertices)*3); L.data.vertices.foreach_get('co',v); tri=np.array([p.vertices[:] for p in L.data.polygons]); luv=np.zeros(len(L.data.loops)*2); L.data.uv_layers.active.data.foreach_get('uv',luv); L.data.calc_loop_triangles(); nn=np.array([q.normal[:] for q in L.data.vertices])
    np.savez(f'/tmp/w/p_{kind}.npz',v=v.reshape(-1,3),n=nn,tri=tri,uv=luv.reshape(-1,2)[[l for p in L.data.polygons for l in p.loop_indices]],part=part,slot=[p[1] for p in PARTS],col=np.array([p[2] for p in PARTS]),tag=[p[3] for p in PARTS],shade=res['DIFFUSE'],pid=res['EMIT'][...,0],pos=res['POSITION'][...,:3],X=X,GW=GW,j=json.dumps({k:list(map(float,a)) for k,a in j.items()}),lm=np.array([Ex,Ey,Ez,My,Mz,shy,hipy,az,topy,nk])); print(kind,len(tri),'tris',len(v)//3)
set_body={i for g,f in F if g=='body' for i in f}
for k in sys.argv[1].split(','): build(k)
