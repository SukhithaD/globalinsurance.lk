# The floors of the building on the About Us page (needs: pip install bpy==5.3.1; see real.py for the models and the light).
# Usage: python scenes.py <floor> 2200 44 | tee -a out/r2.log; then SHADE=-shade python scenes.py <floor> 1200 16 for the room
# before the sun comes in (all but the roof); then prepare.py 2200 in the repository's root.
import sys,time,os; from real import *
name,W,spp=sys.argv[-3],int(sys.argv[-2]),int(sys.argv[-1]); t=time.time(); s=reset(); mats()
r=math.radians
SHELL=set(); _light,_slats,_box=light,slats,box  # the room itself: walls, floor, panelling and rugs
def light(): _light(); SHELL.update(D.objects)
def slats(*a): old=set(D.objects); _slats(*a); SHELL.update(set(D.objects)-old)
def box(*a,**k):
    old=set(D.objects); o=_box(*a,**k)
    if 'rug' in a: SHELL.update(set(D.objects)-old)
    return o
P={}; PIVOT=dict(arrow=(0,-1.55,1.0),tube=(-4.05,-1.6,1.155),umbrella=(3.75,-1.6,.30))
def reception():
    room(); light(); box(-4.35,-2.0,.012,3.5,2.3,.014,'rug',b=.006); sofa(-4.75,-1.25,0,2.3); armchair(-3.0,-2.0,r(-62)); roundtable(-4.5,-2.35); roundtable(-4.05,-2.75,.26,.46,'white')
    box(-4.58,-2.42,.38,.30,.21,.02,'navy',b=.003,rot=.3); box(-4.57,-2.42,.40,.28,.20,.018,'paper',b=.003,rot=.12); palm(-6.25,-1.0,0,2.2,1.05,4); lamp(-3.15,-.75)
    slats(-1.95,1.95,-.05,.1,2.75); box(0,-1.75,0,2.9,.62,1.0,'white',b=.03); box(0,-2.07,.10,2.72,.03,.78,'oak',b=.006); box(0,-1.75,1.0,3.0,.72,.05,'white',b=.016); box(0,-2.09,.02,2.72,.02,.05,'blue',b=.004)
    box(1.05,-1.70,1.09,.46,.03,.28,'dark',b=.01,rot=.12); box(1.05,-1.70,1.05,.16,.14,.012,'steel',b=.003); cyl(1.05,-1.68,1.05,.02,.08,'steel',b=0); cyl(-1.15,-1.78,1.05,.075,.16,'blue',b=.01); grass(-1.15,-1.78,1.19,.34,5)
    palm(-2.35,-.8,0,1.35,.75,12,13); box(4.35,-2.0,.012,3.3,2.3,.014,'rug',b=.006); armchair(3.35,-1.95,r(58)); armchair(5.3,-1.95,r(-58)); roundtable(4.33,-2.2,.36,.44,'white'); palm(6.3,-1.0,0,2.1,1.0,9); return 500
def values():
    room(); light()
    for x in(-4.05,0,4.05): plinth(x,-1.6,1.35,.30)
    target(0,-1.5,.30,arrow=False); telescope(-4.05,-1.6,.30,part='stand')
    P['arrow']=made(lambda: target(0,-1.5,.30,face=False)); P['tube']=made(lambda: telescope(-4.05,-1.6,.30,part='tube')); P['umbrella']=made(umbrella,4.05,-1.6,.30)
    for o in sum(P.values(),[]): o.visible_camera=False  # they are drawn on their own below, but throw their shadows here
    return 400
def gallery():
    room(); light(); bench(-2.0,-1.9); bench(1.5,-1.9); palm(-5.7,-1.15,0,2.0,1.0,51); palm(5.75,-1.15,0,1.75,.92,52,14)
    for x in(-4.05,4.1): cyl(x,-1.0,0,.03,.95,'steel',b=0); cyl(x,-1.0,0,.15,.025,'steel',b=.005); b=box(x,-1.05,.93,.42,.03,.30,'white',b=.006); b.rotation_euler=(-.9,0,0)
    return 330
def boardroom():
    room(); light(); box(0,-1.9,.70,6.6,1.25,.06,'oak',b=.02)
    for x in(-2.3,2.3): box(x,-1.9,0,.10,.86,.70,'white',b=.02); box(x,-1.9,0,.62,.86,.03,'white',b=.01)
    for i in range(6): x=-2.62+i*1.05; chair(x,-1.12,0,'linen'); chair(x,-2.72,math.pi,'linen')
    chair(3.62,-1.9,r(-90),'bluecloth')
    for x in(-1.6,.5,2.0): box(x,-2.18,.76,.30,.21,.012,'paper',b=.002,rot=(x*7%1-.5)*.25)
    box(-.55,-1.72,.76,.34,.24,.014,'steel',b=.004,rot=.1); cyl(.02,-1.85,.76,.085,.20,'blue',b=.01); grass(.02,-1.85,.94,.42,8)
    for x in(-2.0,1.2): cyl(x,-1.78,.76,.032,.10,'glass',b=.002)
    palm(-5.6,-1.2,0,2.25,1.05,21); palm(5.7,-1.2,0,1.9,.95,22,14); box(4.85,-.42,0,1.0,.42,.62,'oak',b=.012); cyl(4.65,-.42,.62,.07,.22,'white',b=.01); return 400
H=globals()[name](); camera(view=13.2,W=W,H=round(W*H/1440)); 
BARE='-bare' if os.environ.get('BARE') else ''
if BARE:  # the furniture unseen, but its shadows left: what comes to light behind an edge that moves
    for o in D.objects:
        if o not in SHELL: o.visible_camera=False
if os.environ.get('DEPTH'): depth(os.getcwd()+f'/out/r2-{name}-depth.png'); sys.exit()
if BARE: render(os.getcwd()+f'/out/r2-{name}-bare.png',spp); sys.exit()
render(os.getcwd()+f'/out/r2-{name}{os.environ.get('SHADE','')}-{W}.png',spp); print(name,'done',round(time.time()-t,1))

for k,o in ({} if os.environ.get('SHADE') else P).items(): layer(k,o,PIVOT[k],W,0,os.getcwd()+f'/out/r2-{k}-{W}.png',spp)
