"""Façade panels, 4 m x 3.35 m each, rendered with Blender (pip install bpy). Colour and mask pictures go to /tmp/w/fa;\ntools/leaves.py packs them into data/panels.webp and data/panels_m.webp. Usage: python3 facade.py [panel numbers]"""
import bpy,random,math,sys,numpy as np
from mathutils import Vector
S=bpy.context.scene; W,H=4.0,3.35
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global S,MATS,COL; S=bpy.context.scene; MATS={}
    S.render.engine='CYCLES'; S.cycles.samples=44; S.cycles.use_denoising=True; S.cycles.max_bounces=5; S.cycles.device='CPU'
    S.render.resolution_x,S.render.resolution_y=512,512; S.render.pixel_aspect_x=1; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='PNG'
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']; g=nt.nodes.new('ShaderNodeTexGradient'); m=nt.nodes.new('ShaderNodeMapping'); t=nt.nodes.new('ShaderNodeTexCoord'); r=nt.nodes.new('ShaderNodeValToRGB')
    sx=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(t.outputs['Generated'],sx.inputs[0]); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; nt.links.new(sx.outputs[2],mr.inputs[0]); nt.links.new(mr.outputs[0],r.inputs[0]); r.color_ramp.elements[0].color=(.42,.4,.37,1); r.color_ramp.elements[1].color=(1,1,1,1); r.color_ramp.elements[0].position=.45; r.color_ramp.elements[1].position=.6; nt.links.new(r.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=1.38
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=W; o=bpy.data.objects.new('c',c); S.collection.objects.link(o); S.camera=o; o.location=(W/2,-12,H/2); o.rotation_euler=(math.pi/2,0,0); S.render.pixel_aspect_y=1
    # orthographic frame is square in metres of width; stretch by rendering 512 x 429 then resizing
    S.render.resolution_y=round(512*H/W)
def mat(name,col,mask=.5,rough=.7,stain=0,metal=0,emit=0,streak=0,bump=0,scale=3):
    k=(name,col,mask)
    if k in MATS: return MATS[k][0]
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if stain or streak or bump:
        t=n.new('ShaderNodeTexCoord'); a=n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=scale; a.inputs['Detail'].default_value=9; a.inputs['Roughness'].default_value=.65; l.new(t.outputs['Object'],a.inputs[0]); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(3.2,3.2,.28); l.new(t.outputs['Object'],mp.inputs[0]); s=n.new('ShaderNodeTexNoise'); s.inputs['Detail'].default_value=5; l.new(mp.outputs[0],s.inputs[0])
        r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[1].position=.62; r.color_ramp.elements[0].color=(1-stain,1-stain*1.05,1-stain*1.15,1); r.color_ramp.elements[1].color=(1,1,1,1); l.new(a.outputs[0],r.inputs[0]); r2=n.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position=.36; r2.color_ramp.elements[1].position=.55; r2.color_ramp.elements[0].color=(1-streak,1-streak,1-streak*1.05,1); l.new(s.outputs[0],r2.inputs[0])
        x=n.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; l.new(r.outputs[0],x.inputs[6]); l.new(r2.outputs[0],x.inputs[7]); y=n.new('ShaderNodeMix'); y.data_type='RGBA'; y.blend_type='MULTIPLY'; y.inputs[0].default_value=1; y.inputs[6].default_value=(*col,1); l.new(x.outputs[2],y.inputs[7]); l.new(y.outputs[2],b.inputs['Base Color'])
        if bump: bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.02; l.new(a.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    if emit: b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=emit
    q=bpy.data.materials.new(name+'M'); q.use_nodes=True; qn=q.node_tree; qn.nodes.clear(); e=qn.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(mask,mask,mask,1); o=qn.nodes.new('ShaderNodeOutputMaterial'); qn.links.new(e.outputs[0],o.inputs[0]); MATS[k]=(m,q); return m
def ob(me,m,name='o'):
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o); me.materials.append(m); return o
def box(x0,x1,y0,y1,z0,z1,m,rot=None,bev=0):
    v=[(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)]; c=Vector(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)); me=bpy.data.meshes.new('b'); me.from_pydata([Vector(p)-c for p in v],[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); o=ob(me,m); o.location=c
    if rot: o.rotation_euler=rot
    if bev: d=o.modifiers.new('b','BEVEL'); d.width=bev; d.segments=2
    return o
def cyl(x,y,z,r,h,m,axis='z',n=16):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=(x,y,z),vertices=n,rotation={'z':(0,0,0),'x':(0,math.pi/2,0),'y':(math.pi/2,0,0)}[axis]); o=bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def tor(x,y,z,R,r,m,rot=(math.pi/2,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,location=(x,y,z),rotation=rot,major_segments=24,minor_segments=8); o=bpy.context.object; o.data.materials.append(m); return o
wall=lambda:mat('wall',(.86,.86,.85),1,.85,stain=.2,streak=.16,bump=.25)
trim=lambda:mat('trim',(.93,.93,.92),1,.8,stain=.1,streak=.12)
conc=lambda:mat('conc',(.52,.5,.47),.5,.9,stain=.35,streak=.3,bump=.4)
dark=lambda:mat('dark',(.05,.05,.055),0,.9)
glass=lambda c=(.045,.065,.08):mat('glass',c,0,.08)
alu=lambda:mat('alu',(.62,.63,.64),.5,.4)
def frame(holes,T=.0,D=.55,m=None):
    # wall with rectangular holes, built from strips; reveals come from the thickness
    m=m or wall(); xs=sorted({-.6,W+.6,*[h[0] for h in holes],*[h[1] for h in holes]}); zs=sorted({-.6,H+.6,*[h[2] for h in holes],*[h[3] for h in holes]})
    for i in range(len(xs)-1):
        for j in range(len(zs)-1):
            cx,cz=(xs[i]+xs[i+1])/2,(zs[j]+zs[j+1])/2
            if not any(h[0]<cx<h[1] and h[2]<cz<h[3] for h in holes): box(xs[i],xs[i+1],T,T+D,zs[j],zs[j+1],m)
def back(y,m): box(-1,W+1,y,y+.1,-1,H+1,m)
def win(x0,x1,z0,z1,y,fc,gl,n=2,cur=None,bars=0):
    f=.05; box(x0+.002,x1-.002,y-.004,y+.056,z0+.002,z0+f,fc); box(x0+.002,x1-.002,y-.004,y+.056,z1-f,z1-.002,fc); box(x0,x0+f,y,y+.06,z0,z1,fc); box(x1-f,x1,y,y+.06,z0,z1,fc)
    for i in range(1,n): u=x0+(x1-x0)*i/n; box(u-f*.7,u+f*.7,y-.01,y+.06,z0,z1,fc)
    for i in range(1,bars+1): v=z0+(z1-z0)*i/(bars+1); box(x0+.003,x1-.003,y-.006,y+.05,v-.015,v+.015,fc)
    box(x0,x1,y+.03,y+.035,z0,z1,gl)
    if cur:
        for i in range(n):
            a=x0+(x1-x0)*i/n+f; b=x0+(x1-x0)*(i+1)/n-f; w=(b-a)*random.uniform(.4,.95); 
            k=int(w/.05)
            for q in range(k): cyl(a+(q+.5)*w/k,y+.025,(z0+z1)/2,.026,(z1-z0)-.1,cur,n=8)
def louvre(x0,x1,z0,z1,y,m,ang=0):
    f=.055; box(x0,x0+f,y,y+.045,z0,z1,m); box(x1-f,x1,y,y+.045,z0,z1,m); box(x0+.002,x1-.002,y-.004,y+.04,z0+.002,z0+.09,m); box(x0+.002,x1-.002,y-.004,y+.04,z1-.07,z1-.002,m); zm=z0+(z1-z0)*.42; box(x0+.002,x1-.002,y-.004,y+.04,zm-.04,zm+.04,m)
    z=z0+.12
    while z<z1-.09:
        if abs(z-zm)>.06: box(x0+f,x1-f,y+.005,y+.012,z-.028,z+.028,m,rot=(-.75,0,0))
        z+=.055
    box(x0+f,x1-f,y+.04,y+.044,z0,z1,m)
def rail(z0,z1,y,m,st='bars',x0=0,x1=W):
    box(x0-.2,x1+.2,y-.03,y+.03,z1-.04,z1,m)
    if st=='bars':
        box(x0,x1,y-.015,y+.015,z0+.08,z0+.11,m); x=x0+.05
        while x<x1: box(x-.009,x+.009,y-.009,y+.009,z0,z1,m); x+=.11
    elif st=='bal':
        x=x0+.11; box(x0-.2,x1+.2,y-.07,y+.07,z1-.07,z1,m); box(x0-.2,x1+.2,y-.07,y+.07,z0,z0+.07,m)
        while x<x1:
            for (a,b,r) in((0,.2,.035),(.2,.55,.062),(.55,.8,.03),(.8,1,.042)): cyl(x,y,z0+.07+(z1-z0-.14)*(a+b)/2,r,(z1-z0-.14)*(b-a),m,n=10)
            x+=.2
def ac(x,z,y=-.32):
    b=mat('acw',(.8,.8,.77),.5,.6,stain=.15,streak=.2); box(x,x+.82,y,y+.3,z,z+.56,b,bev=.02); cyl(x+.3,y-.005,z+.28,.23,.02,mat('acd',(.12,.12,.12)),'y',24)
    for r in(.07,.13,.19): tor(x+.3,y-.018,z+.28,r,.006,b)
    for q in(0,1,2,3): box(x+.07,x+.53,y-.022,y-.014,z+.277,z+.283,b,rot=(0,q*math.pi/4,0))
    for q in range(6): box(x+.6,x+.78,y-.008,y,z+.1+q*.06,z+.12+q*.06,mat('acd',(.12,.12,.12)))
    box(x+.05,x+.1,y,.05,z-.06,z,conc()); box(x+.7,x+.75,y,.05,z-.06,z,conc()); 
    for q in range(5): cyl(x+.86,-.03,z+.1-q*.3,.018,.3,mat('pipe',(.7,.7,.68)),n=8)
def plant(x,y,z,s=.3,pot=True):
    if pot: cyl(x,y,z+.12,.12,.24,mat('pot',(.42,.17,.09),.5,.8))
    g=[mat('lf%d'%i,c,.5,.6) for i,c in enumerate([(.05,.14,.03),(.08,.2,.04),(.03,.1,.03)])]
    for i in range(46):
        a=random.uniform(0,6.28); e=random.uniform(.1,1.4); L=random.uniform(.4,1)*s; p=Vector((x+math.cos(a)*math.cos(e)*L*.6,y+math.sin(a)*math.cos(e)*L*.5,z+.24*pot+math.sin(e)*L))
        me=bpy.data.meshes.new('l'); w=.035+.02*random.random(); me.from_pydata([(-w,0,0),(0,0,-w*2.4),(w,0,0),(0,.01,w*2.4)],[],[(0,1,2,3)]); o=ob(me,random.choice(g)); o.location=p; o.rotation_euler=(random.uniform(-.8,.8),random.uniform(-1,1)*1.2,random.uniform(-.9,.9))
def cloth(x,z,y,w,h,c):
    me=bpy.data.meshes.new('c'); n=10; v=[];f=[]
    for j in range(7):
        for i in range(n+1): v.append((x+w*i/n*(1-.06*math.sin(j)),y+.02*math.sin(i*1.9+j*.5)*(j/6),z-h*j/6))
    for j in range(6):
        for i in range(n): a=j*(n+1)+i; f.append((a,a+1,a+n+2,a+n+1))
    me.from_pydata(v,[],f); o=ob(me,mat('cl%.2f'%sum(c),c,.5,.9)); bpy.context.view_layer.objects.active=o
WOODS=[(.16,.075,.03),(.1,.2,.17),(.3,.33,.3)]
def goods(x0,x1,z0,z1,y,dz=.3,d=.3,sz=(.05,.16)):
    sh=mat('shelf',(.6,.6,.58)); z=z0; k=0
    while z<z1-.1:
        box(x0,x1,y,y+d+.1,z-.02,z,sh); x=x0+.02
        while x<x1-.05:
            c=random.choice([(.4,.05,.04),(.5,.33,.06),(.06,.13,.3),(.6,.58,.53),(.08,.22,.11),(.4,.18,.06),(.25,.22,.2),(.5,.47,.35),(.6,.6,.58),(.16,.1,.07)]); rep=random.randint(1,4); w=random.uniform(*sz); h=random.uniform(.45,.85)*dz
            for r in range(rep):
                if x+w>x1: break
                m=mat('g%.2f%.2f'%(c[0],c[1]),c,.35,.5)
                if random.random()<.4: cyl(x+w/2,y+.08,z+h/2,w*.46,h,m,n=12)
                else: box(x+.004,x+w-.004,y+.02,y+.2,z,z+h,m)
                x+=w
            x+=.015
        z+=dz
def room(d=3.2,z1=2.65,x0=.14,x1=W-.14,wc=(.62,.62,.58),light=9,fl=(.45,.42,.38)):
    m=mat('in',wc,.3,.8,stain=.2); box(x0-.1,x0,.25,d,0,z1+.2,m); box(x1,x1+.1,.25,d,0,z1+.2,m); box(-.2,W+.2,d,d+.1,0,3,m); box(-.2,W+.2,.2,d,z1+.1,z1+.2,m); box(-.2,W+.2,-.3,d,-.1,0.0,mat('fl',fl,.4,.35))
    for q in(.9,2.1): box(W/2-.6,W/2+.6,q,q+.05,z1-.02,z1+.02,mat('tube',(1,.97,.9),.2,emit=light))
def shutterdoor(x0,x1,z0,z1,y,c):
    m=mat('roll%.2f'%c[0],c,.5,.45,stain=.22,streak=.3); z=z0
    while z<z1: cyl((x0+x1)/2,y+.03,z+.04,.045,x1-x0,m,'x',10); z+=.08
    box(x0-.04,x0+.03,y-.05,y+.05,z0,z1,alu()); box(x1-.03,x1+.04,y-.05,y+.05,z0,z1,alu()); box(x0,x1,y-.04,y+.04,z0,z0+.09,alu())
def chair(x,y,c,s=1):
    m=mat('ch%.2f'%sum(c),c,.4,.4); box(x,x+.38,y,y+.38,.38,.42,m,bev=.01); box(x,x+.38,y+.35,y+.39,.42,.8,m,rot=(-.12,0,0),bev=.01)
    for a in(0,.33):
        for b in(0,.33): box(x+a,x+a+.04,y+b,y+b+.04,0,.38,m)
def side(c,brick=0):
    pass
def T0(): # wooden louvred doors, concrete balusters
    frame([(.22,3.78,.02,2.85)]); w=mat('wood0',WOODS[0],.5,.6,stain=.2); back(.72,wall()); 
    for a in(.35,2.1): 
        for q in(0,1): louvre(a+q*.77,a+q*.77+.75,.05,2.3,.6,w)
        win(a,a+1.53,2.36,2.75,.62,w,glass(),4)
    rail(0,.9,.12,trim(),'bal'); plant(3.4,.35,0,.55); box(-.2,W+.2,-.09,.1,-.05,.05,trim()); box(-.2,W+.2,-.05,.02,3.1,3.2,trim())
def T1(): # sliding glass, curtains, air conditioner
    frame([(.2,3.8,.02,2.8)]); back(.8,wall()); al=alu(); win(.4,2.6,.05,2.3,.7,al,glass((.06,.085,.1)),3,mat('cur',(.62,.52,.4),.3)); win(.4,2.6,2.35,2.7,.7,al,glass(),3); box(2.6,3.8,.6,.8,0,3,wall()); ac(2.75,1.75,.27); rail(0,.92,.1,mat('st',(.13,.14,.15),.5,.4)); 
    for i,c in enumerate([(.6,.1,.1),(.75,.75,.72),(.1,.2,.42),(.7,.55,.2)]): cloth(.6+i*.5,1.95,.3,.36,.62,c)
    cyl(2,.3,1.96,.008,3.6,al,'x',6); plant(.45,.25,0,.4)
def T2(): # full steel cage with plants
    frame([(.16,3.84,.02,2.9)]); back(1.0,wall()); w=mat('wood2',WOODS[1],.5,.6,stain=.2)
    for q in range(4): louvre(.5+q*.76,1.24+q*.76,.05,2.2,.9,w)
    m=mat('cage',(.7,.7,.67),.5,.5,stain=.1); x=.2
    while x<3.85: box(x-.008,x+.008,.06,.075,0,2.9,m); x+=.125
    for z in(.05,.9,1.75,2.5): box(.1,3.9,.055,.085,z,z+.03,m)
    for i in range(7): x=.35+i*.52; tor(x+.1,.066,1.3,.13,.01,m); 
    for x in(.5,1.1,1.7,2.9,3.4): plant(x,.3,.0 if x!=1.7 else .92,.5)
    for i,c in enumerate([(.7,.7,.7),(.1,.25,.5)]): cloth(2.1+i*.42,2.3,.4,.36,.7,c)
def T3(): # blue glass ribbon, solid parapet
    frame([(.12,3.88,.98,2.75)]); al=mat('wal',(.8,.8,.8),.5,.4); win(.12,3.88,.98,2.75,.2,al,glass((.03,.11,.17)),4,None,1); back(1,dark()); box(-.2,W+.2,-.16,.05,.82,.96,trim()); box(-.2,W+.2,-.22,.05,2.8,2.95,trim()); ac(.4,.12,-.34)
def T4(): # breeze blocks and one louvred window
    frame([(.2,1.95,.9,2.45),(2.25,3.75,.3,2.7)]); w=mat('wood4',(.32,.16,.07),.5,.6,stain=.2); louvre(.22,1.06,.92,2.43,.12,w); louvre(1.09,1.93,.92,2.43,.12,w); box(.05,2.1,-.35,.05,2.55,2.63,trim()); back(.9,dark()); t=trim(); n=6;m2=10;cw=1.5/n;ch=2.4/m2
    for i in range(n):
        for j in range(m2):
            x=2.25+i*cw; z=.3+j*ch; f=.028; box(x,x+cw,.05,.25,z,z+f,t); box(x,x+cw,.05,.25,z+ch-f,z+ch,t); box(x,x+f,.05,.25,z,z+ch,t); box(x+cw-f,x+cw,.05,.25,z,z+ch,t); box(x+cw/2-.014,x+cw/2+.014,.07,.22,z,z+ch,t,rot=(0,.78,0)); box(x+cw/2-.014,x+cw/2+.014,.07,.22,z,z+ch,t,rot=(0,-.78,0))
    box(-.2,W+.2,-.08,.05,-.05,.08,t)
def T5(): # plain wall, two casements, pipe, AC
    frame([(.45,1.6,1.0,2.35),(2.35,3.5,1.0,2.35)]); al=mat('wal',(.8,.8,.8),.5,.4); back(1,dark())
    for x in(.45,2.35): win(x,x+1.15,1.0,2.35,.14,al,glass(),2,mat('cur2',(.55,.6,.62),.3)); box(x-.12,x+1.27,-.3,.05,2.45,2.52,trim()); box(x-.06,x+1.21,-.07,.1,.92,.99,trim())
    m=mat('gr',(.75,.75,.73),.5)
    for i in range(9): box(.5+i*.13,.515+i*.13,.0,.015,1.0,2.35,m)
    for z in(1.0,1.65,2.33): box(.45,1.6,-.005,.015,z,z+.02,m)
    cyl(1.98,-.07,H/2,.055,H+1,mat('pvc',(.6,.62,.62),.5,.5,streak=.2)); ac(2.5,.18,-.34)
def T6(): # newer front, dark glass with fins
    frame([(.15,3.85,.12,3.1)]); fr=mat('blk',(.06,.06,.065),.5,.4); win(.15,3.85,.12,3.1,.25,fr,glass((.05,.07,.085)),3,mat('cur3',(.5,.48,.44),.3)); back(1.2,dark()); f=mat('fin',(.55,.33,.16),.5,.5,stain=.15)
    for i in range(6): box(2.7+i*.2,2.75+i*.2,-.12,.2,.12,3.1,f)
    rail(.12,1.05,.08,fr,'bars',.15,2.6)
def T7(): # colonial shutters with mouldings
    frame([(.75,1.65,.1,2.35),(2.35,3.25,.1,2.35)]); w=mat('wood7',(.12,.24,.2),.5,.6,stain=.25); back(1,dark()); t=trim()
    for x in(.75,2.35):
        louvre(x,x+.44,.12,2.33,.1,w); louvre(x+.46,x+.9,.12,2.33,.1,w); box(x-.14,x,-.05,.05,.05,2.45,t); box(x+.9,x+1.04,-.05,.05,.05,2.45,t); box(x-.22,x+1.12,-.14,.05,2.45,2.58,t); box(x-.05,x+.95,-.06,.05,2.58,2.72,t); rail(.1,.85,-.05,mat('st',(.13,.14,.15),.5,.4),'bars',x+.02,x+.88)
    for x in(0,W): box(x-.16,x+.16,-.09,.05,-.2,H+.2,t)
    box(-.2,W+.2,-.2,.05,3.1,3.2,t); box(-.2,W+.2,-.13,.05,2.98,3.1,t)
def lint(): box(-.2,W+.2,-.04,.25,2.68,2.8,trim()); 
def S0():
    frame([(.12,3.88,-.6,2.68)],D=.3); room(light=11); goods(.2,1.3,.25,2.3,2.6,.3); goods(1.4,2.6,.25,2.3,2.95,.3); goods(2.7,3.75,.25,2.3,2.6,.3); g=mat('cnt',(.55,.6,.62),.3,.1); box(.35,2.1,.9,1.4,0,.95,g); goods(.4,2.05,.35,.9,.83,.25,.05,(.05,.1)); goods(2.6,3.7,.1,1.1,.5,.33,.3,(.08,.2)); cyl(3.88/2,.27,2.55,.09,3.7,mat('rb',(.4,.42,.43)),'x'); lint()
def S1(): frame([(.12,3.88,-.6,2.68)],D=.3); shutterdoor(.12,3.88,0,2.68,.16,(.5,.53,.55)); lint(); box(1.7,2.3,.09,.12,1.15,1.5,mat('po',(.7,.65,.5),.5)); box(2.8,3.1,.09,.12,1.5,1.7,mat('po2',(.6,.12,.1),.5))
def S2():
    frame([(.12,3.88,-.6,2.68)],D=.3); room(light=6,wc=(.5,.55,.52)); m=mat('sci',(.45,.46,.47),.5,.4)
    for x in np.arange(.14,1.9,.12): box(x-.01,x+.01,.14,.16,0,2.6,m)
    for x in np.arange(.14,1.8,.24):
        for z in np.arange(.2,2.5,.45): box(x+.11,x+.13,.13,.14,z,z+.5,m,rot=(0,.5,0)); box(x+.11,x+.13,.13,.14,z,z+.5,m,rot=(0,-.5,0))
    b=mat('crt',(.4,.27,.14),.4,.9,stain=.2)
    for i in range(14): x=random.uniform(2,3.3); k=random.randint(0,3); box(x,x+.42,1.6+.45*(i%3),2+.45*(i%3),k*.36,k*.36+.35,b)
    tor(3.2,.9,.33,.27,.055,dark()); tor(3.2,2,.33,.27,.055,dark()); box(.4,1.7,2.2,2.8,0,.75,mat('tb',(.25,.13,.06),.4)); lint()
def S3():
    frame([(.12,3.88,-.6,2.68)],D=.3); room(light=13,wc=(.8,.8,.78),fl=(.6,.58,.55)); fr=mat('wal',(.8,.8,.8),.5,.4); 
    for a,b in((.12,1.3),(2.7,3.88)): 
        for (p,q,r,s) in((a+.003,b-.003,0,.12),(a+.003,b-.003,2.55,2.675),(a,a+.06,0,2.68),(b-.06,b,0,2.68)): box(p,q,.12-(.004 if q-p>.5 else 0),.18,r,s,fr)
    for (p,q,r,s) in((1.3,2.7,2.2,2.27),(1.97,2.03,0,2.2),(1.34,1.4,0,2.2),(2.6,2.66,0,2.2)): box(p,q,.12,.18,r,s,fr)
    goods(.25,1.2,.4,2.1,1.5,.42,.3,(.1,.25)); goods(2.8,3.75,.4,2.1,1.5,.42,.3,(.1,.25)); goods(1.3,2.7,.5,2.2,2.9,.4,.2,(.1,.2)); box(1.5,2.6,2.1,2.5,0,1,mat('cb',(.75,.73,.7),.4)); box(.3,1.15,.1,.115,1.3,2.35,mat('pst',(.65,.1,.08),.5)); box(2.85,3.7,.1,.115,.3,1.0,mat('pst2',(.08,.25,.5),.5)); lint()
def S4():
    frame([(.12,3.88,-.6,2.68)],D=.3); room(light=8,wc=(.45,.62,.55),d=3.6); st=mat('stt',(.62,.63,.64),.4,.25)
    for x,y in((.5,.8),(2.4,.9),(.7,2.1),(2.5,2.3)): box(x,x+.95,y,y+.6,.72,.76,st); box(x+.05,x+.1,y+.28,y+.33,0,.72,st); box(x+.85,x+.9,y+.28,y+.33,0,.72,st); c=random.choice([(.5,.05,.04),(.06,.16,.4)]); chair(x-.05,y-.45,c); chair(x+.55,y-.42,c); chair(x+.3,y+.75,c)
    box(.6,1.7,3.55,3.58,1.4,2.2,mat('mn',(.6,.12,.08),.4)); box(2.2,3.3,3.55,3.58,1.35,2.2,mat('mn2',(.75,.6,.15),.4)); lint()
def S5(): frame([(.12,3.88,-.6,2.68)],D=.3); room(light=5); shutterdoor(.12,3.88,1.55,2.68,.16,(.1,.24,.42)); goods(.3,2.2,.2,1.5,1.9,.32); box(2.5,3.5,1.2,1.9,0,.85,mat('tb',(.25,.13,.06),.4)); lint()
def S6():
    frame([(.12,3.88,-.6,2.68)],D=.3); room(light=7,wc=(.5,.5,.47),fl=(.2,.19,.18)); 
    for i in range(6): tor(.45+i*.6,1.2,2.2,.25,.065,dark())
    for x in(.5,3.4):
        for k in range(7): tor(x,.9,.08+k*.13,.24,.065,dark(),(0,0,0))
    goods(1,3.1,.9,2.0,2.8,.35,.3,(.08,.2)); box(1.1,2.8,2.2,2.7,0,.8,mat('wb',(.3,.2,.12),.4,stain=.3)); box(2.2,2.8,1,1.4,0,.7,mat('red',(.5,.05,.04),.4,.4)); lint()
def S7(): # steel house gate
    frame([(.12,3.88,-.6,2.68)],D=.3); m=mat('gate',(.17,.3,.28),.5,.45,stain=.2,streak=.2); back(.35,dark())
    for i in range(4): 
        x=.15+i*.93; box(x,x+.91,.12,.16,.02,1.5,m); box(x+.08,x+.83,.1,.13,.15,1.35,m,bev=.02); box(x,x+.91,.11,.17,2.5,2.62,m)
        for q in range(8): box(x+.04+q*.115,x+.06+q*.115,.13,.15,1.5,2.5,m)
    lint()
def P0(): # painted side wall, small window
    frame([(1.6,2.4,1.55,2.35)],m=mat('wall2',(.84,.84,.82),1,.9,stain=.2,streak=.2,bump=.5,scale=1.6)); al=alu(); win(1.6,2.4,1.55,2.35,.12,al,glass(),2,None,3); back(.8,dark()); box(1.5,2.5,-.2,.05,2.42,2.48,trim()); cyl(3.3,-.06,H/2,.05,H+1,mat('pvc',(.6,.62,.62),.5,.5,streak=.2))
def P1(): # brick infill between raw concrete columns
    b=mat('brk',(.42,.17,.09),.5,.9,stain=.35,bump=.3,scale=5); box(-.5,W+.5,.045,.1,-.5,H+.5,mat('mor',(.5,.47,.42),.5,.95,stain=.2)); z=0;j=0
    bs=[mat('brk%d'%k,c,.5,.9,stain=.25,bump=.3,scale=7) for k,c in enumerate([(.42,.17,.09),(.5,.22,.11),(.36,.14,.08),(.46,.2,.12)])]
    while z<H:
        x=-.12*(j%2)-.1
        while x<W+.2: box(x,x+.19,.02+random.uniform(0,.008),.08,z,z+.068,random.choice(bs)); x+=.202
        z+=.08;j+=1
    c=conc(); box(-.15,.15,-.02,.1,-.5,H+.5,c); box(W-.15,W+.15,-.02,.1,-.5,H+.5,c); box(-.5,W+.5,-.03,.1,-.16,.16,c); box(-.5,W+.5,-.03,.1,H-.16,H+.16,c)
def P2(): frame([],m=mat('wall3',(.84,.84,.82),1,.9,stain=.22,streak=.24,bump=.5,scale=1.2)); box(-.2,W+.2,-.015,.05,-.04,.04,trim())
def C0(): # condo balcony
    frame([(.2,3.8,.05,3.0)]); back(1.3,wall()); win(.5,3.5,.05,2.6,1.2,mat('blk',(.06,.06,.065),.5,.4),glass(),3,mat('cur3',(.5,.48,.44),.3)); g=mat('bg',(.3,.42,.44),.5,.1); box(.2,3.8,.06,.08,.1,1.05,g); box(.2,3.8,.04,.1,1.05,1.1,alu()); 
    for x in(.2,1.4,2.6,3.78): box(x,x+.03,.05,.09,.05,1.05,alu())
def C1(): frame([(.3,2.5,.7,2.7),(2.75,3.8,.1,3.0)]); win(.3,2.5,.7,2.7,.2,alu(),glass((.04,.08,.11)),2,mat('cur',(.62,.52,.4),.3)); back(.9,conc()); ac(2.85,.2,.4); [box(2.75,3.8,.1,.13,.2+i*.14,.25+i*.14,alu()) for i in range(19)]
def G0(): # school gallery
    frame([(.16,3.84,.02,2.75)]); back(1.9,wall()); w=mat('blue',(.08,.2,.42),.5,.6,stain=.15); louvre(.4,.85,.02,2.15,1.8,w); louvre(.87,1.32,.02,2.15,1.8,w)
    for x in(1.7,2.75): louvre(x,x+.45,.95,2.15,1.8,w); louvre(x+.47,x+.92,.95,2.15,1.8,w)
    rail(0,.95,.12,trim(),'bal'); 
def G1(): frame([(.3,3.7,1.0,2.6)]); win(.3,3.7,1.0,2.6,.18,mat('wal',(.8,.8,.8),.5,.4),glass(),4,mat('cur2',(.55,.6,.62),.3),1); back(1,dark()); box(-.2,W+.2,-.45,.05,2.72,2.82,trim()); box(-.2,W+.2,-.08,.05,.85,.96,trim())
def V0():
    frame([(1.1,2.9,.95,2.35)]); w=mat('wood0',WOODS[0],.5,.6,stain=.2); win(1.1,2.9,.95,2.35,.12,w,glass(),4,mat('cur',(.62,.52,.4),.3)); back(.8,dark()); t=trim(); [box(a,b,-.06,.05,c,d,t) for a,b,c,d in((.95,1.1,.94,2.36),(2.9,3.05,.94,2.36),(.9,3.1,2.35,2.52),(.9,3.1,.78,.95))]; m=mat('gr',(.75,.75,.73),.5); [box(1.12+i*.125,1.13+i*.125,.02,.035,.95,2.35,m) for i in range(15)]; [tor(1.35+i*.43,.03,1.65,.17,.009,m) for i in range(4)]
def V1(): frame([(.5,1.5,.02,2.3),(2.2,3.5,1,2.3)]); w=mat('wood7',(.12,.24,.2),.5,.6,stain=.25); louvre(.5,.99,.02,2.28,.12,w); louvre(1.01,1.5,.02,2.28,.12,w); louvre(2.2,2.84,1,2.28,.12,w); louvre(2.86,3.5,1,2.28,.12,w); back(.8,dark()); box(.3,3.7,-.4,.05,2.42,2.5,trim())
def M0(): # corrugated metal
    m=mat('tin',(.7,.71,.71),1,.5,stain=.22,streak=.4)
    for i in range(52): cyl(i*.0785+.02,.03,H/2,.042,H+1,m,n=12)
    c=mat('gd',(.45,.46,.46),1,.6,streak=.3); box(-.2,W+.2,-.03,.03,1.62,1.7,c)
L=[T0,T1,T2,T3,T4,T5,T6,T7,S0,S1,S2,S3,S4,S5,S6,S7,P0,P1,P2,C0,C1,G0,G1,V0,V1,M0]
sel=[int(x) for x in sys.argv[1].split(',')] if len(sys.argv)>1 else range(len(L))
for i in sel:
    random.seed(i*13+5); clear(); L[i](); S.render.filepath=f'/tmp/w/fa/c{i:02d}.png'; bpy.ops.render.render(write_still=True)
    for o in S.objects:
        if o.type=='MESH' and o.data.materials: 
            for v in MATS.values():
                if o.data.materials[0]==v[0]: o.data.materials[0]=v[1]; break
    S.cycles.samples=8; S.cycles.use_denoising=False; S.view_settings.view_transform='Raw'; S.render.filepath=f'/tmp/w/fa/m{i:02d}.png'; bpy.ops.render.render(write_still=True)
