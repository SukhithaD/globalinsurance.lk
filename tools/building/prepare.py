# Brings the renders to the wall colour of the page and saves them to src/assets/building. Run in the repository's root:
# python3 tools/building/prepare.py 2200   (it prints where the moving objects go, for about.css)
import sys,re,glob,numpy as np; from PIL import Image, ImageFilter
B='tools/building/out/'; W=sys.argv[1]; wall=np.array([239,242,247.]); gains=[]
def blur(x,r):
    n=int(3*r)+1; k=np.exp(-.5*(np.arange(-n,n+1)/r)**2); k/=k.sum()
    for ax in (0,1): p=np.pad(x.astype(float),[(n,n) if i==ax else (0,0) for i in (0,1)],'edge'); x=sum(w*np.take(p,range(j,j+x.shape[ax]),ax) for j,w in enumerate(k))
    return x
def clean(a,w):
    """split a frame into the object and its shadow, soften and tint the shadow, and let it fade out before the edge of the frame"""
    al=a[...,3]; near=np.asarray(Image.fromarray(((al>150)*255).astype('uint8')).filter(ImageFilter.MaxFilter(7)))>0; near[int(len(al)*.865):]=False  # below that there is only the plinth and its shadow
    free=~near; under=blur(al*free,7)/np.maximum(blur(free*1.,7),1e-3); under=np.where(free,al,np.minimum(under,140)); soft=np.clip(blur(under,1.6)*.62-6,0,255)
    x=np.arange(a.shape[1])%w; y=np.arange(a.shape[0]); fx=np.clip(np.minimum(x,w-1-x)/70,0,1); fy=np.clip(np.minimum(y,a.shape[0]-1-y)/34,0,1); soft*=(fx*fx*(3-2*fx))[None]*(fy*fy*(3-2*fy))[:,None]
    cov=np.where(near,np.clip((al-under-6)/(249-under),0,1),0)*255; rest=(1-cov/255)*soft; out=cov+rest; obj=np.clip(a[...,:3]*al[...,None]/np.maximum(cov,1)[...,None],0,255)
    rgb=(obj*cov[...,None]+np.array([52,64,96.])*rest[...,None])/np.maximum(out,1)[...,None]; return np.dstack([rgb,out])
def brand(c):
    """the blue things in GIBS blue: a render makes #092df0 lean to violet"""
    r,g,b=c[...,0],c[...,1],c[...,2]; m=np.clip((b/np.maximum(np.maximum(r,g),1)-1.9)/1.2,0,1); c=c.copy(); c[...,1]=g+m*np.maximum(0,.235*b-g); c[...,0]=r+m*(.085*b-r)*.8; return c
def put(n,a,g): out=np.dstack([np.clip(brand(a[...,:3]*g),0,255),a[...,3]]).round().astype('uint8'); im=Image.fromarray(out,'RGBA'); return im
for n in ('reception','values','boardroom','gallery'):
    a=np.asarray(Image.open(f'{B}{n}-{W}.png').convert('RGBA')).astype(float); g=wall/np.median(a[:len(a)//12,:,:3].reshape(-1,3),0); gains.append(g); put(n,a,g).convert('RGB').save(f'src/assets/building/{n}.webp',quality=93,method=5); print(n,a.shape,g.round(3))
g=gains[1]; put('roof',np.asarray(Image.open(f'{B}roof-{W}.png').convert('RGBA')).astype(float),np.mean(gains,0)).save('src/assets/building/roof.webp',quality=93,method=5)
pos={m[0]:[float(v) for v in m[1].split(', ')] for m in re.findall(r'^(\w+) left,bottom,right,top \[(.*)\]',open(B+'places.txt').read(),re.M)}
for n in ('arrow','umbrella','telescope'):
    fs=[np.asarray(Image.open(f).convert('RGBA')).astype(float) for f in sorted(glob.glob(f'{B}film/{n}-*.png'))]; h=min(f.shape[0] for f in fs); w=min(f.shape[1] for f in fs)
    strip=np.concatenate([f[:h,:w] for f in fs],1); strip=clean(strip,w); im=put(n,strip,g); im.save(f'src/assets/building/{n}.webp',quality=84,method=4); l,b,r,t=pos[n]; r=min(r,1); print(f'.ab-{n} {{ --l: {l*100:.3f}%; --b: {b*100:.3f}%; --wd: {(r-l)*100:.3f}%; --hg: {(t-b)*100:.3f}%; }}',im.size)
# the picture frame: its mount brought to the white of the page
f=np.asarray(Image.open(B+'frame.png').convert('RGBA')).astype(float); n=len(f); i=round(n*.08); m=np.zeros((n,n,1)); m[i:n-i,i:n-i]=1; c=f[...,:3]; c=np.where(m>0,c*(np.array([251,252,254.])/np.median(c[n//3:n//2,n//3:n//2].reshape(-1,3),0)),c)
Image.fromarray(np.clip(np.dstack([c,np.full((n,n),255)]),0,255).round().astype('uint8')).convert('RGB').save('src/assets/building/frame.webp',quality=92,method=6)
