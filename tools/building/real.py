# Real furniture, plants, materials and daylight, in place of the plain shapes of kit.py (same function names).
import os, random
import kit
from kit import *
MODELS=os.environ.get('KH','models/'); HERE=os.getcwd()+'/'  # Khronos glTF-Sample-Assets/Models, and studio.exr from @pmndrs/assets
_cache={}
def model(name,x,y,z=0,rot=0,scale=(1,1,1),paint=None,hide=()):
    """a copy of a Khronos sample model standing at x,y"""
    if name not in _cache or _cache[name][0].name not in D.objects:
        old=set(D.objects); bpy.ops.import_scene.gltf(filepath=f'{MODELS}{name}/glTF-Binary/{name}.glb'); new=[o for o in D.objects if o not in old]
        ms=[o for o in new if o.type=='MESH' and not any(h in o.name for h in ('firefly',)+tuple(hide))]
        for o in ms: w=o.matrix_world.copy(); o.parent=None; o.data=o.data.copy(); o.data.transform(w); o.matrix_world.identity(); o.hide_render=True
        for o in new:
            if o not in ms: D.objects.remove(o)
        if paint: 
            for o in ms: paint(o)
        _cache[name]=ms
    g=group(x,y,z,rot); g.scale=scale
    for o in _cache[name]: c=o.copy(); c.hide_render=False; c.parent=g; bpy.context.collection.objects.link(c)
    return g
def tint(m,dark,bright,lo=.02,hi=.45,sheen=None):
    """keep the weave and wear of a photographed fabric, change its colour"""
    n=m.node_tree.nodes; l=m.node_tree.links; p=next(q for q in n if q.type=='BSDF_PRINCIPLED'); b=p.inputs['Base Color']
    r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=lo; r.color_ramp.elements[1].position=hi; r.color_ramp.elements[0].color=(*dark,1); r.color_ramp.elements[1].color=(*bright,1)
    if b.links: l.new(b.links[0].from_socket,r.inputs[0])
    else: r.inputs[0].default_value=.3
    l.new(r.outputs[0],b)
    if sheen is not None and 'Sheen Tint' in p.inputs:
        for k in list(p.inputs['Sheen Tint'].links): l.remove(k)
        p.inputs['Sheen Tint'].default_value=(*sheen,1); p.inputs['Sheen Weight'].default_value=.35
ROYAL=((.001,.006,.10),(.003,.027,.40),(.04,.13,.8)); LINEN=((.42,.41,.39),(.86,.85,.82),(1,1,1)); OAKLEG=((.20,.115,.055),(.62,.42,.245))
def _chair(kind):
    def paint(o):
        o.data.materials[0]=o.data.materials[0].copy(); m=o.data.materials[0]
        if 'fabric' in o.name: tint(m,kind[0],kind[1],.03,.42,kind[2])
        if 'wood' in o.name: tint(m,*OAKLEG,.0,.22)
    return paint
def armchair(x,y,rot=0,m='bluecloth'): 
    name='SheenChair'; key=name+m; 
    return _named(name,key,x,y,rot,(1.12,1.12,1.12),_chair(ROYAL if m=='bluecloth' else LINEN),('label',))
def _named(name,key,x,y,rot,scale,paint,hide=()):
    hold=_cache.get(name)
    if key in _cache and _cache[key][0].name in D.objects: _cache[name]=_cache[key]
    else: _cache.pop(name,None)
    g=model(name,x,y,0,rot,scale,paint,hide); _cache[key]=_cache.pop(name)
    if hold and hold is not _cache[key]: _cache[name]=hold
    return g
def chair(x,y,rot=0,m='linen'): return _named('SheenChair','SheenChair'+m+'d',x,y,rot,(.68,.80,1.22),_chair(ROYAL if m=='bluecloth' else LINEN),('label',))
def sofa(x,y,rot=0,w=2.2,m='linen',cushions=()):
    def paint(o):
        o.data.materials[0]=o.data.materials[0].copy()
        if 'fabric' in o.name: tint(o.data.materials[0],(.001,.006,.09),(.003,.026,.38),.0,.16,(.04,.12,.8))
    return _named('GlamVelvetSofa','sofa',x,y,rot,(w/2.2,)*3,paint)
def palm(x,y,z=0,h=2.2,spread=1.0,seed=1,fronds=16):
    """a potted syngonium; the big ones stand higher"""
    k=h/1.15
    def paint(o):
        o.data.materials[0]=o.data.materials[0].copy(); m=o.data.materials[0]
        if o.name.startswith('pot'): o.data.materials[0]=MATS['ceramic']
    g=_named('ScatterPlant','plant',x,y,seed*1.7,(k,)*3,paint); g.location.z=z; return g
def grass(x,y,z,h=.4,seed=1,n=70,m='palm'):
    """fine ornamental grass: several hundred thin bent blades"""
    rnd=random.Random(seed); v=[];f=[];n=n*5
    for _ in range(n):
        a=rnd.random()*6.283; b=rnd.random()**.6; L=h*rnd.uniform(.65,1.15); lean=b*rnd.uniform(.35,.95); x0=.05*b*math.cos(a);y0=.05*b*math.sin(a); wd=h*rnd.uniform(.004,.008); s=len(v); px,py=-math.sin(a),math.cos(a)
        for i in range(8):
            t=i/7; q=lean*t*t*L*.75; zz=L*(t-.32*lean*t**3); w=wd*(1-t**2)+.0004
            for e in(-1,1): v.append((x0+q*math.cos(a)+e*w*px,y0+q*math.sin(a)+e*w*py,zz))
        f+=[(s+2*i,s+2*i+1,s+2*i+3,s+2*i+2) for i in range(7)]
    me=D.meshes.new('gr'); me.from_pydata(v,[],f); o=add(D.objects.new('gr',me),'blade'); o.location=(x,y,z); return o
def wood(name,color,axis,rough=.42,gloss=.0):
    """oak veneer: growth rings drawn out along the board, fine dark pores, every piece cut from another place"""
    m=D.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; p=n.get('Principled BSDF')
    N=lambda t,**k:[ (setattr(q,a,b) if hasattr(q,a) else q.inputs[a.replace('_',' ')].__setattr__('default_value',b)) for q in [n.new(t)] for a,b in k.items()] and None or n[-1]
    tc=n.new('ShaderNodeTexCoord'); oi=n.new('ShaderNodeObjectInfo'); mul=n.new('ShaderNodeVectorMath'); mul.operation='MULTIPLY'; mul.inputs[1].default_value=(37,53,71); l.new(oi.outputs['Random'],mul.inputs[0]); ad=n.new('ShaderNodeVectorMath'); l.new(tc.outputs['Object'],ad.inputs[0]); l.new(mul.outputs[0],ad.inputs[1])
    def noise(scale,detail,dist,sc):
        mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=scale; l.new(ad.outputs[0],mp.inputs[0]); q=n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=sc; q.inputs['Detail'].default_value=detail; q.inputs['Distortion'].default_value=dist; l.new(mp.outputs[0],q.inputs[0]); return q.outputs[0]
    al=lambda a,b:(a,b,b) if axis=='x' else (b,b,a)
    broad=noise(al(.15,3.0),3,.5,1.4)
    # rings: contour lines of the broad field
    k=n.new('ShaderNodeMath'); k.operation='MULTIPLY'; k.inputs[1].default_value=15; l.new(broad,k.inputs[0]); fr=n.new('ShaderNodeMath'); fr.operation='PINGPONG'; fr.inputs[1].default_value=1; l.new(k.outputs[0],fr.inputs[0])
    fine=noise(al(1.1,60),6,.1,3); pores=noise(al(5,240),2,0,3)
    mx=n.new('ShaderNodeMath'); mx.operation='MULTIPLY_ADD'; mx.inputs[1].default_value=.34; l.new(fr.outputs[0],mx.inputs[0]); f2=n.new('ShaderNodeMath'); f2.operation='MULTIPLY'; f2.inputs[1].default_value=.66; l.new(fine,f2.inputs[0]); l.new(f2.outputs[0],mx.inputs[2])
    r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.18; e[1].position=.74; c=color; e[0].color=(c[0]*.62,c[1]*.56,c[2]*.48,1); e[1].color=(min(1,c[0]*1.16),min(1,c[1]*1.17),min(1,c[2]*1.2),1); q=e.new(.46); q.color=(*c,1); l.new(mx.outputs[0],r.inputs[0])
    pr=n.new('ShaderNodeValToRGB'); pr.color_ramp.elements[0].position=.30; pr.color_ramp.elements[1].position=.44; pr.color_ramp.elements[0].color=(.62,.56,.50,1); pr.color_ramp.elements[1].color=(1,1,1,1); l.new(pores,pr.inputs[0])
    mm=n.new('ShaderNodeMix'); mm.data_type='RGBA'; mm.blend_type='MULTIPLY'; mm.inputs[0].default_value=.75; l.new(r.outputs[0],mm.inputs[6]); l.new(pr.outputs[0],mm.inputs[7]); l.new(mm.outputs[2],p.inputs['Base Color'])
    p.inputs['Roughness'].default_value=rough; b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.22; b.inputs['Distance'].default_value=.004; l.new(pores,b.inputs['Height']); l.new(b.outputs[0],p.inputs['Normal']); MATS[name]=m; return m
def mottled(name,color,rough,var=.06,scale=1.1,bump=.05,fine=70,coat=0,spread=.12):
    m=D.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; p=n.get('Principled BSDF'); tc=n.new('ShaderNodeTexCoord'); a=n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=scale; a.inputs['Detail'].default_value=9; a.inputs['Roughness'].default_value=.62; l.new(tc.outputs['Object'],a.inputs[0])
    r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.30; r.color_ramp.elements[1].position=.70; r.color_ramp.elements[0].color=(*[c*(1-var) for c in color],1); r.color_ramp.elements[1].color=(*[min(1,c*(1+var)) for c in color],1); l.new(a.outputs[0],r.inputs[0]); l.new(r.outputs[0],p.inputs['Base Color'])
    q=n.new('ShaderNodeMapRange'); q.inputs[3].default_value=rough-spread/2; q.inputs[4].default_value=rough+spread/2; l.new(a.outputs[0],q.inputs[0]); l.new(q.outputs[0],p.inputs['Roughness']); p.inputs['Coat Weight'].default_value=coat
    f=n.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value=fine; f.inputs['Detail'].default_value=5; l.new(tc.outputs['Object'],f.inputs[0]); b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.004; l.new(f.outputs[0],b.inputs['Height']); l.new(b.outputs[0],p.inputs['Normal']); MATS[name]=m; return m
def mats():
    kit.mats(); _cache.clear(); D.materials['oak'].name='old1'; D.materials['oakz'].name='old2'
    wood('oak',(.50,.325,.185),'x'); wood('oakz',(.50,.325,.185),'z')
    for n in ('plaster','floor','white'): D.materials[n].name='old'+n
    mottled('plaster',(.82,.825,.84),.85,.018,.8,.10,55); mottled('floor',(.46,.47,.49),.28,.08,.9,.03,40,coat=.15); mottled('white',(.84,.85,.87),.38,.012,1.5,.02,90)
    mottled('ceramic',(.80,.81,.82),.45,.03,3,.06,35); mat('blade',(.20,.27,.10),.6); mat('brass',(.78,.56,.27),.26,metal=1); mat('blacksteel',(.025,.027,.032),.38,metal=.6)
def light(high=5.2,key=1.0,window=True):
    """a bright room: soft sky from the open side, and low sun through tall windows from the upper left"""
    w=D.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; n=w.node_tree.nodes; l=w.node_tree.links; b=n['Background']; b.inputs[1].default_value=.36*key
    e=n.new('ShaderNodeTexEnvironment'); e.image=D.images.load(HERE+'studio.exr'); mp=n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,0,math.radians(200)); tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Generated'],mp.inputs[0]); l.new(mp.outputs[0],e.inputs[0])
    mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[0].default_value=.30; mx.inputs[6].default_value=(.985,.99,1,1); l.new(e.outputs[0],mx.inputs[7]); l.new(mx.outputs[2],b.inputs[0])
    s=D.lights.new('sun','SUN'); s.energy=0 if os.environ.get('SHADE') else 1.18*key; s.angle=math.radians(1.1); s.color=(1,.955,.90); o=D.objects.new('sun',s); d=Vector((.62,.80,-.60)); o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o)
    if not window: return
    # the shades stop the sun only: to every other ray they are clear
    m=D.materials.new('shade'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; ge=n.new('ShaderNodeNewGeometry'); dt=n.new('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'; dt.inputs[1].default_value=d.normalized(); l.new(ge.outputs['Incoming'],dt.inputs[0]); ab=n.new('ShaderNodeMath'); ab.operation='ABSOLUTE'; l.new(dt.outputs['Value'],ab.inputs[0]); gt=n.new('ShaderNodeMath'); gt.operation='GREATER_THAN'; gt.inputs[1].default_value=.9995; l.new(ab.outputs[0],gt.inputs[0])
    tr=n.new('ShaderNodeBsdfTransparent'); bl=n.new('ShaderNodeBsdfDiffuse'); ms=n.new('ShaderNodeMixShader'); l.new(gt.outputs[0],ms.inputs[0]); l.new(tr.outputs[0],ms.inputs[1]); l.new(bl.outputs[0],ms.inputs[2]); l.new(ms.outputs[0],n['Material Output'].inputs[0]); MATS['shade']=m
    Y=-7.0; ox=-d.x/d.y*(-Y); oz=-d.z/d.y*(-Y); bars=[]     # a wall with tall windows in front of the room; only its shadow is seen
    def bar(x0,x1,z0,z1): q=box((x0+x1)/2+ox,Y,z0+oz,x1-x0,.05,z1-z0,'shade',b=0); q.visible_camera=False; q.visible_diffuse=False; q.visible_glossy=False; q.visible_transmission=False
    bar(-30,30,2.55,12); q=box(0,Y,-8,60,.05,9.75,'shade',b=0); q.visible_camera=q.visible_diffuse=q.visible_glossy=q.visible_transmission=False; x=-12.0  # the second keeps the sun off the slab's face
    while x<12: 
        bar(x,x+.85,-6,2.55)
        for i in(1,2): bar(x+.85+i*.88-.03,x+.85+i*.88+.03,-6,2.55)
        for z in(.55,1.55): bar(x+.85,x+3.5,z,z+.045)
        x+=3.5
    rnd=random.Random(3); v=[];f=[]
    for _ in range(330):    # leaves outside the glass
        cx=rnd.choice((-5.6,-1.9,1.9,5.2))+rnd.gauss(0,.75); cz=1.5+rnd.gauss(0,.8); a=rnd.random()*6.28; L=rnd.uniform(.10,.24); W=L*rnd.uniform(.28,.42); k=len(v)
        for i in range(10): t=i/10*6.283; u=L*math.cos(t); q=W*math.sin(t)*(1-.35*math.cos(t)); v.append((cx+ox+u*math.cos(a)-q*math.sin(a),Y-1.6,cz+oz*(1+1.6/7)+u*math.sin(a)+q*math.cos(a)))
        f.append(tuple(range(k,k+10)))
    me=D.meshes.new('lv'); me.from_pydata(v,[],f); q=add(D.objects.new('lv',me),'shade'); q.visible_camera=False; q.visible_diffuse=False; q.visible_glossy=False

def ellipsoid_dome(r,H,drop,n,rings,per,sag):
    v=[];f=[];m=n*per
    for i in range(rings+1):
        u=i/rings
        for j in range(m): k=(j%per)/per; g=math.sin(math.pi*k); a=2*math.pi*j/m; q=r*math.sin(u*1.32)/math.sin(1.32)*(1-.085*g*u**2); v.append((q*math.cos(a),q*math.sin(a),H-drop*(1-math.cos(u*1.32))/(1-math.cos(1.32))+sag*g*u**3))
    for i in range(rings):
        for j in range(m): f.append((i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j))
    return v,f
def umbrella(x,y,z,r=.62,cam=True):
    """a full-size stick umbrella, open and laid down: it rests on two ribs and its crook"""
    H=.86; drop=.27; n=8; g=group(0,0,0); tip=group(x,y,z); g.parent=tip; v,f=ellipsoid_dome(r,H,drop,n,18,14,.035)
    me=D.meshes.new('um'); me.from_pydata(v,[],f); o=add(D.objects.new('um',me),'canopy',g); [setattr(p,'use_smooth',True) for p in me.polygons]; k=o.modifiers.new('so','SOLIDIFY'); k.thickness=.0035
    rim=lambda j,u:(r*math.sin(u*1.32)/math.sin(1.32)*math.cos(2*math.pi*j/n),r*math.sin(u*1.32)/math.sin(1.32)*math.sin(2*math.pi*j/n),H-drop*(1-math.cos(u*1.32))/(1-math.cos(1.32))-.008)
    for j in range(n):
        tube([rim(j,i/12) for i in range(13)],.0035,'steel',g); tube([tuple(Vector(rim(j,i/12))+Vector((0,0,.0125))) for i in range(13)],.0026,'canopy',g); tube([(0,0,H-.33),rim(j,.56)],.0028,'steel',g); ball(*rim(j,1.0),.009,'steel',g,seg=16)
    rod((0,0,-.02),(0,0,H+.075),.0075,'steel',g); rod((0,0,H+.03),(0,0,H+.085),.010,'oakz',g); cyl(0,0,H-.36,.016,.05,'blacksteel',b=.003,parent=g,n=24)
    tube([(0,0,.10),(0,0,-.03)]+[(.052-.052*math.cos(q),0,-.03-.052*math.sin(q)) for q in [math.pi*i/14 for i in range(15)]]+[(.104,0,.0)],.0135,'oakz',g)
    a=math.atan2(r*math.cos(math.pi/n),H-drop+.08); lean=math.pi/2-a; g.rotation_euler=(0,0,math.pi/n); low=group(0,0,0); g.parent=low; low.parent=tip; low.rotation_euler=(0,lean,0); low.location=(0,0,.085*math.sin(a)); tip.rotation_euler=(0,0,math.radians(214)); return tip
def telescope(x,y,z,cam=True,part='both'):
    """a brass and navy lacquer refractor on an ash tripod"""
    g=group(x,y,z); top=Vector((0,0,.80)); el=math.radians(24); az=math.radians(-6)
    if part!='tube':
        for q in (100,222,338): q=math.radians(q); foot=(.36*math.cos(q),.36*math.sin(q),.012); a=Vector((.035*math.cos(q),.035*math.sin(q),.76)); f=Vector(foot); n=Vector((-math.sin(q),math.cos(q),0))*.016; m=a.lerp(f,.58); [rod(tuple(a+n*s),tuple(m+n*s*.9),.0085,'oakz',g) for s in(-1,1)]; rod(tuple(a.lerp(f,.45)),tuple(f),.0095,'oakz',g); rod(tuple(m-(f-a).normalized()*.02),tuple(m+(f-a).normalized()*.02),.021,'brass',g); cyl(foot[0],foot[1],0,.014,.02,'blacksteel',b=.002,parent=g,n=20)
        cyl(0,0,.735,.052,.035,'brass',b=.005,parent=g); cyl(0,0,.77,.026,.05,'brass',b=.004,parent=g); cyl(0,0,.40,.050,.012,'brass',b=.003,parent=g)
        for q in (100,222,338): q=math.radians(q); rod((0,0,.406),(.185*math.cos(q),.185*math.sin(q),.406),.004,'brass',g)
    if part!='stand':
        d=Vector((math.cos(el)*math.cos(az),math.cos(el)*math.sin(az),math.sin(el))); c=top+Vector((0,0,.055)); B=lambda a,b,r,m,r2=None: barrel(c+d*a,c+d*b,r,m,g,r2=r2)
        B(-.34,.46,.050,'lacquer'); B(.44,.62,.058,'brass'); B(.60,.635,.063,'brass'); B(-.36,-.33,.055,'brass'); B(-.50,-.35,.034,'brass'); B(-.60,-.49,.026,'brass'); B(-.655,-.59,.032,'blacksteel',.024); B(-.045,-.01,.0555,'brass'); B(.10,.135,.0555,'brass'); B(.618,.628,.055,'lens')
        u=Vector((0,0,1)); up=(u-d*u.dot(d)).normalized(); a=c+up*.085; barrel(a-d*.30,a-d*.04,.014,'blacksteel',g); barrel(a-d*.325,a-d*.29,.018,'brass',g); barrel(a-d*.05,a-d*.02,.019,'brass',g); [rod(tuple(c+d*t+up*.05),tuple(a+d*t),.006,'brass',g) for t in(-.25,-.09)]
    return g
def target(x,y,z,r=.42,face=True,arrow=True):
    """an archery boss of coiled straw behind a paper face, on an oak easel"""
    g=group(x,y,z); c=Vector((0,-.04,.70)); f=Vector((.10,-1,.10)).normalized()
    if face:
        barrel(c+(-f)*.075,c,r*1.06,'straw',g,n=140); [ (lambda q:None)(0) ]
        for i,(q,m) in enumerate(((1,'paperw'),(.80,'royal'),(.60,'paperw'),(.40,'royal'),(.20,'gold'))): barrel(c+f*.0005*i,c+f*(.004+.0008*i),r*q,m,g,n=140)
        for sx in(-1,1): rod((sx*.10,.10,1.24),(sx*.40,-.09,0),.017,'oakz',g)
        rod((0,.13,1.22),(0,.52,0),.017,'oakz',g); rod((-.355,-.085,.235),(.355,-.085,.235),.017,'oak',g); rod((-.12,.10,1.20),(.12,.10,1.20),.017,'oak',g)
    if arrow:
        d=Vector((.62,-.70,.26)).normalized(); p=c+f*.006+Vector((.012,0,.015)); e=p+d*.52; rod(tuple(p),tuple(e),.0055,'oakz',g); barrel(e-d*.005,e+d*.018,.0068,'royal',g,n=20)
        s=d.cross(Vector((0,0,1))).normalized(); t=s.cross(d)
        for q in (90,210,330): q=math.radians(q); w=(s*math.cos(q)+t*math.sin(q)); me=D.meshes.new('fl'); b=e-d*.02; pts=[b-d*.13+w*.006,b-d*.10+w*.034,b-d*.02+w*.036,b+w*.006]; me.from_pydata([tuple(v) for v in pts],[],[(0,1,2,3)]); o=add(D.objects.new('fl',me),'royal' if q>2 else 'paperw',g); k=o.modifiers.new('s','SOLIDIFY'); k.thickness=.0015
    return g
_m=mats
def mats():
    _m(); mat('lacquer',(.003,.020,.22),.16); MATS['lacquer'].node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=1; mat('lens',(.02,.03,.06),.03); mat('straw',(.55,.42,.22),.95,bump=.6,scale=140); mat('paperw',(.86,.86,.84),.75); mat('royal',(.005,.034,.55),.6); mat('gold',(.80,.50,.07),.6); mat('canopy',(.003,.024,.34),.55,sheen=.3,bump=.12,scale=420)

def camera(view=13.2,W=1440,H=700): return kit.camera(view=view,W=W,H=H,bottom=-.332)
def made(f,*a):
    """the visible things that a call adds to the scene"""
    old=set(D.objects); f(*a); return [o for o in D.objects if o not in old and o.type in('MESH','CURVE')]
def depth(path):
    """how near every point of the room is: white at the edge of the slab, black at the wall and behind it"""
    s=bpy.context.scene; m=D.materials.new('near'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); c=t.nodes.new('ShaderNodeCameraData'); r=t.nodes.new('ShaderNodeMapRange'); e=t.nodes.new('ShaderNodeEmission'); o=t.nodes.new('ShaderNodeOutputMaterial')
    r.inputs['From Min'].default_value=17.05; r.inputs['From Max'].default_value=12.35; t.links.new(c.outputs['View Z Depth'],r.inputs['Value']); t.links.new(r.outputs['Result'],e.inputs['Color']); t.links.new(e.outputs[0],o.inputs['Surface'])
    bpy.context.view_layer.material_override=m; v=s.view_settings; v.view_transform='Raw'; v.look='None'; v.exposure=0; v.gamma=1; s.cycles.use_denoising=False; s.render.film_transparent=False; render(path,12)
def layer(name,objs,pivot,W,H,path,spp,pad=.015):
    """one moving part alone on a clear ground, cut out close; prints where it goes on the picture, in shares of it"""
    from bpy_extras.object_utils import world_to_camera_view as w2c
    s=bpy.context.scene; bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); pts=[]
    for o in objs:
        e=o.evaluated_get(dg); me=e.to_mesh(); pts+=[w2c(s,s.camera,e.matrix_world@v.co) for v in me.vertices]; e.to_mesh_clear()
    x0,x1=min(p.x for p in pts)-pad*.6,max(p.x for p in pts)+pad*.6; y0,y1=min(p.y for p in pts)-pad,max(p.y for p in pts)+pad
    for o in D.objects: o.visible_camera=o in objs
    s.render.film_transparent=True; s.render.use_border=s.render.use_crop_to_border=True; s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=x0,x1,y0,y1; render(path,spp)
    p=w2c(s,s.camera,Vector(pivot)); print(f'@.ab-{name} {{ --l: {x0*100:.3f}%; --b: {y0*100:.3f}%; --wd: {(x1-x0)*100:.3f}%; --hg: {(y1-y0)*100:.3f}%; transform-origin: {(p.x-x0)/(x1-x0)*100:.1f}% {(1-(p.y-y0)/(y1-y0))*100:.1f}%; }}',flush=True)
