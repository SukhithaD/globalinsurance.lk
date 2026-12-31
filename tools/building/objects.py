# The three objects of the values floor, frame by frame, with see-through surroundings and their own shadows.
# Usage: python objects.py 2200 40 | tee out/places.txt
import sys, time, os; from kit import *
W,spp=int(sys.argv[-2]),int(sys.argv[-1]); H=round(W*400/1440); OUT=os.getcwd()+'/out/film/'; os.makedirs(OUT,exist_ok=True)
def scene():
    s=reset(); mats(); room(); light(); s.render.film_transparent=True
    for x in(-4.05,0,4.05): plinth(x,-1.6,1.15,.30)
    for o in list(D.objects):
        if o.type=='MESH': o.is_shadow_catcher=True
    camera(view=13.2,W=W,H=H); s.render.use_border=True; s.render.use_crop_to_border=True; return s
def px(s,x,z,y=-1.6):
    from bpy_extras.object_utils import world_to_camera_view as w; bpy.context.view_layer.update(); p=w(s,s.camera,Vector((x,y,z))); return p.x,p.y
def shoot(name,make,xa,xb,za,zb,n):
    for i in range(n):
        s=scene(); make(1 if n==1 else i/(n-1)); a=px(s,xa,za); b=px(s,xb,zb); s.render.border_min_x,s.render.border_min_y=a; s.render.border_max_x,s.render.border_max_y=b; render(f'{OUT}{name}-{i:02d}.png',spp)
        if i==0: print(name,'left,bottom,right,top',[round(v,5) for v in (*a,*b)],flush=True)
t=time.time()
shoot('arrow',lambda t: target(0,-1.55,.30,face=False),-.25,.95,.75,1.65,1)
shoot('umbrella',lambda t: umbrella(3.95,-1.6,.34,t=t),2.9,6.2,-.02,1.76,14)
shoot('telescope',lambda t: telescope(-4.15,-1.6,.30,t),-5.15,-2.45,-.02,1.76,12)
print('objects done',round(time.time()-t))
