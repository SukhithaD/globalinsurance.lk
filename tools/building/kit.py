# A small kit of parts for the white scale model: rooms, furniture, palms. Units are metres.
import bpy, math, random
from mathutils import Vector
D=bpy.data
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=64; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.max_bounces=7; c.diffuse_bounces=4; c.glossy_bounces=3; c.transmission_bounces=6; c.caustics_reflective=c.caustics_refractive=False
    c.use_denoising=True
    try: c.denoiser='OPENIMAGEDENOISE'
    except Exception as e: print('denoiser',e)
    s.view_settings.view_transform='Khronos PBR Neutral'; s.view_settings.exposure=-.02
    s.render.image_settings.file_format='PNG'
    return s
MATS={}
def mat(name,color,rough=.6,metal=0,bump=0,scale=60,wood=False,trans=0,sheen=0,emit=0):
    if name in MATS and MATS[name].name in D.materials: return MATS[name]
    m=D.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; p=n.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1); p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal
    if trans: p.inputs['Transmission Weight'].default_value=trans; p.inputs['IOR'].default_value=1.2
    if sheen: p.inputs['Sheen Weight'].default_value=sheen
    if emit: p.inputs['Emission Color'].default_value=(*color,1); p.inputs['Emission Strength'].default_value=emit
    if wood:
        tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(16,16,.55) if wood=='z' else (.55,16,16)
        no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=5; no.inputs['Detail'].default_value=7; no.inputs['Distortion'].default_value=.18
        r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.72; r.color_ramp.elements[0].color=(*[v*.74 for v in color],1); r.color_ramp.elements[1].color=(*[min(1,v*1.12) for v in color],1)
        l.new(tc.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],no.inputs[0]); l.new(no.outputs[0],r.inputs[0]); l.new(r.outputs[0],p.inputs['Base Color'])
    if bump:
        no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=scale; no.inputs['Detail'].default_value=4; b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.01
        l.new(no.outputs[0],b.inputs['Height']); l.new(b.outputs[0],p.inputs['Normal'])
    MATS[name]=m; return m
def mats():
    MATS.clear()
    mat('plaster',(.80,.82,.85),.8,bump=.05,scale=90); mat('floor',(.70,.725,.765),.42,bump=.02,scale=30); mat('white',(.86,.87,.885),.45)
    mat('oak',(.60,.41,.245),.5,wood='x'); mat('oakz',(.60,.41,.245),.5,wood='z'); mat('blue',(.004,.026,.80),.38,sheen=.1); mat('bluecloth',(.004,.026,.66),.85,sheen=.35,bump=.25,scale=240)
    mat('linen',(.80,.785,.755),.9,sheen=.3,bump=.25,scale=240); mat('grey',(.42,.45,.50),.6); mat('steel',(.62,.64,.67),.3,metal=1); mat('dark',(.05,.06,.09),.5)
    mat('palm',(.56,.44,.29),.75); mat('trunk',(.42,.29,.17),.85,bump=.3,scale=40); mat('soil',(.24,.18,.13),.95); mat('glass',(.93,.96,1),.03,trans=1); mat('rug',(.55,.62,.74),.95,sheen=.4,bump=.5,scale=300); mat('glow',(1,.93,.82),.5,emit=5)
    mat('paper',(.88,.88,.86),.8); mat('navy',(.012,.03,.12),.5)
def add(o,m,parent=None):
    bpy.context.collection.objects.link(o); o.data.materials.append(MATS[m]); 
    if parent: o.parent=parent
    return o
def box(x,y,z,w,d,h,m='white',b=.012,rot=0,seg=3,parent=None):
    """centre x,y; z is the underside"""
    me=D.meshes.new('b'); v=[(sx*w/2,sy*d/2,sz*h/2) for sx in(-1,1) for sy in(-1,1) for sz in(-1,1)]
    me.from_pydata(v,[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); o=add(D.objects.new('b',me),m,parent); o.location=(x,y,z+h/2); o.rotation_euler=(0,0,rot)
    b=min(b,w*.49,d*.49,h*.49)
    if b>0:
        k=o.modifiers.new('bv','BEVEL'); k.width=b; k.segments=seg; k.harden_normals=False
        for p in me.polygons: p.use_smooth=True
        k2=o.modifiers.new('wn','WEIGHTED_NORMAL')
    return o
def cyl(x,y,z,r,h,m='white',r2=None,b=.01,n=64,parent=None):
    r2=r if r2 is None else r2; me=D.meshes.new('c'); v=[];f=[]
    for i in range(n):
        a=2*math.pi*i/n; v+=[(r*math.cos(a),r*math.sin(a),0),(r2*math.cos(a),r2*math.sin(a),h)]
    for i in range(n): j=(i+1)%n; f.append((2*i,2*j,2*j+1,2*i+1))
    f.append(tuple(2*i for i in range(n))[::-1]); f.append(tuple(2*i+1 for i in range(n))); me.from_pydata(v,[],f); o=add(D.objects.new('c',me),m,parent); o.location=(x,y,z)
    for p in me.polygons: p.use_smooth=len(p.vertices)==4
    if b: k=o.modifiers.new('bv','BEVEL'); k.width=min(b,r*.4,h*.4); k.segments=2; k.limit_method='ANGLE'; k.angle_limit=.9
    return o
def tube(pts,r,m,parent=None,r2=None):
    cu=D.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=4; cu.use_fill_caps=True; sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
    for i,(p,q) in enumerate(zip(sp.points,pts)): p.co=(*q,1); p.radius=1 if r2 is None else 1+(r2/r-1)*i/(len(pts)-1)
    return add(D.objects.new('t',cu),m,parent)
def group(x,y,z,rot=0,s=1):
    e=D.objects.new('g',None); bpy.context.collection.objects.link(e); e.location=(x,y,z); e.rotation_euler=(0,0,rot); e.scale=(s,s,s); return e
def palm(x,y,z,h=2.1,s=1,seed=1,fronds=15,pot=True,potm='white'):
    R=random.Random(seed); g=group(x,y,z)
    if pot: cyl(0,0,0,.24*s,.46*s,potm,r2=.30*s,b=.02,parent=g); cyl(0,0,.40*s,.27*s,.045*s,'soil',b=0,parent=g)
    base=.42*s if pot else 0; lean=R.uniform(-.09,.09)
    tr=[(lean*(t**1.6)*h*.6,0,base+(h-base)*t) for t in [i/14 for i in range(15)]]
    tube(tr,.052*s,'trunk',g,r2=.036*s); top=Vector(tr[-1])
    for k in range(1,14): q=Vector(tr[k]); cyl(q.x,q.y,q.z,.056*s*(1-.25*k/14),.018,'trunk',b=0,n=20,parent=g)
    v=[];f=[]
    for i in range(fronds):
        a=2*math.pi*i/fronds*2.4+R.uniform(-.25,.25); up=R.uniform(.25,1.15); L=R.uniform(.85,1.15)*s; pts=[]
        for t in [j/16 for j in range(17)]:
            rad=L*t*(1-.12*t); zz=up*L*(t*.95-1.25*t*t)+.03; pts.append(top+Vector((math.cos(a)*rad,math.sin(a)*rad,zz)))
        tube(pts,.008*s,'palm',g,r2=.003*s); side=Vector((-math.sin(a),math.cos(a),0))
        for j in range(2,17):
            for k in (0,.5):
                if j==16 and k: continue
                p0=pts[j]+(pts[min(j+1,16)]-pts[j])*k; d=(pts[min(j+1,16)]-pts[j-1]).normalized(); t=(j+k)/16; ll=.36*s*math.sin(math.pi*min(1,t*.86+.13))**.8*R.uniform(.88,1.08)
                for sg in(-1,1):
                    e=p0+side*sg*ll*.78+d*ll*.62+Vector((0,0,-ll*R.uniform(.22,.42))); mid=(p0+e)/2+Vector((0,0,ll*.10)); wv=d*.013*s; n=len(v); v+=[p0-wv,p0+wv,mid+wv*1.25,mid-wv*1.25,e]; f+=[(n,n+1,n+2,n+3),(n+3,n+2,n+4)]
    me=D.meshes.new('leaves'); me.from_pydata([tuple(q) for q in v],[],f); add(D.objects.new('leaves',me),'palm',g); return g
def grass(x,y,z,s=.4,seed=2,m='palm',n=60):
    R=random.Random(seed); v=[];f=[]
    for i in range(n):
        a=R.uniform(0,6.28); l=s*R.uniform(.55,1.1); o=R.uniform(.15,.7)*s; w=.006; dx,dy=math.cos(a),math.sin(a); k=len(v)
        for t in (0,.35,.7,1): 
            r=o*t**1.6; zz=l*(t-.25*t*t); ww=w*(1-t*.9); v+=[(dx*r-dy*ww,dy*r+dx*ww,zz),(dx*r+dy*ww,dy*r-dx*ww,zz)]
        f+=[(k+2*i2,k+2*i2+1,k+2*i2+3,k+2*i2+2) for i2 in range(3)]
    me=D.meshes.new('gr'); me.from_pydata(v,[],f); o=add(D.objects.new('gr',me),m); o.location=(x,y,z); return o
def armchair(x,y,rot=0,m='bluecloth',s=1):
    g=group(x,y,0,rot,s)
    box(0,0,.24,.62,.66,.17,m,b=.06,seg=5,parent=g); b=box(0,.31,.34,.76,.13,.46,m,b=.06,seg=5,parent=g); b.rotation_euler=(-.16,0,0)
    for sx in(-1,1): box(sx*.36,.02,.22,.11,.68,.36,m,b=.05,seg=5,parent=g)
    for sx in(-1,1):
        for sy in(-1,1): cyl(sx*.29,sy*.26,0,.016,.24,'oakz',b=0,n=20,parent=g)
    return g
def sofa(x,y,rot=0,w=2.2,m='linen',cushions=('blue','linen')):
    g=group(x,y,0,rot); box(0,0,.14,w-.10,.82,.18,m,b=.05,seg=5,parent=g)
    n=2 if w<2.4 else 3
    for i in range(n): cw=(w-.36)/n; box(-w/2+.18+cw*(i+.5),-.05,.31,cw-.015,.70,.15,m,b=.055,seg=6,parent=g); k=box(-w/2+.18+cw*(i+.5),.27,.42,cw-.02,.17,.42,m,b=.07,seg=6,parent=g); k.rotation_euler=(-.2,0,0)
    box(0,.38,.15,w-.06,.14,.59,m,b=.05,seg=5,parent=g)
    for sx in(-1,1): box(sx*(w/2-.08),0,.14,.17,.86,.44,m,b=.05,seg=5,parent=g)
    for sx in(-1,1):
        for sy in(-1,1): cyl(sx*(w/2-.12),sy*.34,0,.018,.14,'oakz',b=0,n=20,parent=g)
    for i,c in enumerate(cushions):
        k=box((-1,1)[i]*(w/2-.42),.10,.45,.42,.13,.38,'bluecloth' if c=='blue' else 'linen',b=.06,seg=6,parent=g); k.rotation_euler=(-.32,(.10,-.14)[i],(.12,-.1)[i])
    return g
def roundtable(x,y,r=.42,h=.38,top='oak'):
    cyl(x,y,h-.03,r,.03,top,b=.01,n=96); cyl(x,y,.012,.035,h-.04,'white',b=0); cyl(x,y,0,r*.55,.014,'white',b=.005,n=80)
def chair(x,y,rot=0,m='linen'):
    g=group(x,y,0,rot); box(0,0,.43,.46,.46,.07,m,b=.03,seg=4,parent=g); k=box(0,.225,.455,.45,.055,.50,m,b=.026,seg=4,parent=g); k.rotation_euler=(-.12,0,0)
    for sx in(-1,1):
        for sy in(-1,1): q=tube([(sx*.17,sy*.17,.44),(sx*.22,sy*.22,0)],.014,'oakz',g)
    return g
def pendant(x,y,ceil,z,r=.2,m='white'):
    tube([(x,y,ceil),(x,y,z+.14)],.005,'dark'); cyl(x,y,z,r,.15,m,r2=r*.28,b=.004,n=96); cyl(x,y,z+.004,r*.86,.01,'glow',b=0)
def lamp(x,y,h=1.55):
    cyl(x,y,0,.15,.02,'steel',b=.004); cyl(x,y,.02,.012,h-.2,'steel',b=0,n=24); cyl(x,y,h-.22,.19,.26,'linen',r2=.15,b=0,n=80)
def slats(x0,x1,y,z,h,step=.075,m='oakz'):
    box((x0+x1)/2,y+.03,z,x1-x0,.02,h,'oakz',b=0); n=int((x1-x0)/step)
    for i in range(n+1): box(x0+(x1-x0)*i/n,y,z,.034,.05,h,m,b=.004,seg=1)
def room(depth=4.6,high=5.2,slab=.34,wide=40):
    box(0,-depth/2,-slab,wide,depth,slab,'white',b=.012); box(0,-depth/2+.01,.0,wide,depth-.06,.012,'floor',b=0)
    box(0,.1,0,wide,.2,high,'plaster',b=0); box(0,-.012,.012,wide,.024,.09,'white',b=.004)
def light(high=5.2,key=1.0):
    """soft daylight from the upper left, the same from one end of the floor to the other"""
    w=D.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(.86,.92,1,1); b.inputs[1].default_value=.60*key
    l=D.lights.new('sun','SUN'); l.energy=2.05*key; l.angle=math.radians(11); l.color=(1,.965,.915); o=D.objects.new('sun',l); o.rotation_euler=Vector((.50,.80,-.62)).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o)
def camera(view=13,eye=1.5,aim=None,W=1440,H=700,dist=17,bottom=-.36):
    """front view: `view` metres across at the wall; the picture's lower edge stands at `bottom` on the slab's face"""
    s=bpy.context.scene; c=D.cameras.new('c'); o=D.objects.new('c',c); bpy.context.collection.objects.link(o); s.camera=o; o.location=(0,-dist,eye); o.rotation_euler=(math.pi/2,0,0); c.sensor_width=36; c.lens=36*dist/view
    s.render.resolution_x=W; s.render.resolution_y=H; high=view*H/W; near=dist-4.6; low=eye+(bottom-eye)*dist/near # where the slab's lower edge falls, measured at the wall
    c.shift_y=((low+high/2)-eye)/view; return o
def render(path,samples=64):
    s=bpy.context.scene; s.cycles.samples=samples; s.render.filepath=path; bpy.ops.render.render(write_still=True)

def ball(x,y,z,r,m='white',parent=None,seg=48):
    import bmesh; me=D.meshes.new('s'); bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=seg//2,radius=r); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=True
    o=add(D.objects.new('s',me),m,parent); o.location=(x,y,z); return o
def rod(a,b,r,m,parent=None,r2=None): return tube([a,b],r,m,parent,r2)
def barrel(a,b,r,m,parent=None,r2=None,n=72):
    """a cylinder from a to b"""
    a,b=Vector(a),Vector(b); d=b-a; o=cyl(0,0,0,r,d.length,m,r2=r2,b=.006,n=n,parent=parent); o.location=a; o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y'); return o
def plinth(x,y,w=.95,h=.62): box(x,y,0,w,w*.8,h,'white',b=.014); return h
def telescope(x,y,z,t=1):
    g=group(x,y,z,.0); top=Vector((0,0,.78))
    for a in (90,210,330): q=math.radians(a); rod((.03*math.cos(q),.03*math.sin(q),.76),(.36*math.cos(q),.36*math.sin(q),0),.017,'oakz',g)
    cyl(0,0,.72,.045,.09,'steel',b=.004,parent=g); e=t*t*(3-2*t); el=math.radians(-8+34*e); az=math.radians(-52+45*e); d=Vector((math.cos(el)*math.cos(az),math.cos(el)*math.sin(az),math.sin(el))); c=top+Vector((0,0,.07))
    barrel(c-d*.42,c+d*.16,.058,'white',g); barrel(c+d*.14,c+d*.64,.074,'blue',g,r2=.082); barrel(c+d*.62,c+d*.67,.092,'steel',g); barrel(c-d*.58,c-d*.40,.038,'steel',g); barrel(c-d*.64,c-d*.57,.047,'dark',g); barrel(c-d*.03,c+d*.03,.066,'steel',g); return g
def target(x,y,z,r=.44,face=True,arrow=True):
    g=group(x,y,z,math.radians(14)); c=Vector((0,0,.62)); back=Vector((0,1,.20)).normalized(); f=-back
    for k,(q,m) in enumerate(() if not face else ((1,'white'),(.80,'blue'),(.60,'white'),(.40,'blue'),(.20,'white'))): barrel(c+f*(.030+.009*k),c+f*(.036+.009*k),r*q,m,g,n=120)
    if face:
        barrel(c-f*.05,c+f*.031,r*1.02,'oak',g,n=120)
        for sx in(-1,1): rod((sx*.16,.10,1.02),(sx*.40,-.06,0),.018,'oakz',g)
        rod((0,.14,1.0),(0,.52,0),.018,'oakz',g); rod((-.36,-.05,.17),(.36,-.05,.17),.016,'oakz',g)
    if not arrow: return g
    d=Vector((.62,-.74,.30)).normalized(); h=c+f*.07; barrel(h,h+d*.62,.0095,'oakz',g,n=20); 
    for a in range(3):
        q=a*2.094; u=d.cross(Vector((0,0,1))).normalized(); w=d.cross(u); s=(u*math.cos(q)+w*math.sin(q)); e=h+d*.62; me=D.meshes.new('fl'); me.from_pydata([tuple(e-d*.17),tuple(e-d*.13+s*.055),tuple(e+s*.055),tuple(e)],[],[(0,1,2,3)]); add(D.objects.new('fl',me),'blue',g)
    return g
def umbrella(x,y,z,r=.62,tilt=.30,t=1):
    g=group(x,y,z); g.rotation_euler=(-.10,tilt,0); n=8; H=1.12; rings=14; v=[];f=[]; per=16; e=t*t*(3-2*t)
    def at(u,k,a):
        sag=math.sin(math.pi*k); ro=r*math.sin(u*1.34)/math.sin(1.34)*(1-.045*sag*u**2); zo=H-.36*(1-math.cos(u*1.34))/(1-math.cos(1.34))+.030*sag*u**3
        rc=(.020+.050*math.sin(math.pi*min(1,u*.95)))*(1-.42*sag); zc=H-.80*u; return ((rc+(ro-rc)*e)*math.cos(a),(rc+(ro-rc)*e)*math.sin(a),zc+(zo-zc)*e**.8)
    for i in range(rings+1):
        for j in range(n*per): v.append(at(i/rings,(j%per)/per,2*math.pi*j/(n*per)))
    m=n*per
    for i in range(rings):
        for j in range(m): f.append((i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j))
    me=D.meshes.new('um'); me.from_pydata(v,[],f); o=add(D.objects.new('um',me),'bluecloth',g)
    for p in me.polygons: p.use_smooth=True
    k=o.modifiers.new('so','SOLIDIFY'); k.thickness=.006
    for j in range(n):
        q=[Vector(at(i/10,0,2*math.pi*j/n))-Vector((0,0,.012)) for i in range(11)]; tube([tuple(p) for p in q],.0045,'steel',g)
    rod((0,0,.02),(0,0,H+.09),.011,'steel',g); tube([(0,0,.08)]+[(.055-.055*math.cos(q),0,.03-.055*math.sin(q)) for q in [math.pi*i/12 for i in range(13)]],.017,'oakz',g); return g
def parasol(x,y,r=1.35,h=2.35):
    n=8;per=10;v=[(0,0,h)];f=[];m=n*per
    for i in range(1,9):
        t=i/8
        for j in range(m):
            a=2*math.pi*j/m; k=(j%per)/per; q=r*t*(1-.05*math.sin(math.pi*k)*t); v.append((q*math.cos(a),q*math.sin(a),h-.42*t**1.25))
    f=[(0,1+j,1+(j+1)%m) for j in range(m)]+[(1+(i-1)*m+j,1+i*m+j,1+i*m+(j+1)%m,1+(i-1)*m+(j+1)%m) for i in range(1,8) for j in range(m)]
    me=D.meshes.new('pa'); me.from_pydata(v,[],f); o=add(D.objects.new('pa',me),'linen'); o.location=(x,y,0); k=o.modifiers.new('so','SOLIDIFY'); k.thickness=.012
    cyl(x,y,0,.024,h+.06,'oakz',b=0,n=32); cyl(x,y,0,.30,.06,'white',b=.012)

def bench(x,y,w=2.2):
    box(x,y,.36,w,.52,.09,'oak',b=.02)
    for sx in(-1,1): box(x+sx*(w/2-.28),y,0,.08,.42,.36,'white',b=.012)
