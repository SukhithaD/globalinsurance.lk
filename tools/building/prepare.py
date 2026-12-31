# Brings the renders to the wall colour of the page, saves them to src/assets/building, and writes the places of the moving
# parts into about.css. Run in the repository's root: python3 tools/building/prepare.py 2200
import sys,re,os,numpy as np; from PIL import Image
B='tools/building/out/'; W=sys.argv[1]; wall=np.array([245,248,252.]); gains=[]
def brand(c):
    """the blue things in GIBS blue: a render makes #092df0 lean to violet"""
    r,g,b=c[...,0],c[...,1],c[...,2]; m=np.clip((b/np.maximum(np.maximum(r,g),1)-1.9)/1.2,0,1); c=c.copy(); c[...,1]=g+m*np.maximum(0,.215*b-g); c[...,0]=r+m*(.075*b-r)*.8; return c
def put(a,g,top=True):
    """the wall's top edge takes the colour of the page; further down the room keeps its own depth of light"""
    m=g.mean(); y=np.linspace(0,1,a.shape[0]) if top else np.ones(a.shape[0]); t=np.clip((y-.08)/.47,0,1); t=t*t*(3-2*t); k=(m*(1-t)+(1+(m-1)*.30)*t)[:,None,None]*np.ones(3)
    if top: edge=round(a.shape[1]*.0345); k[-edge:]=m*np.array([.985,1,1.02])  # the front of the slab, light as the page
    c=brand(a[...,:3]*(g/m)*k); c=np.where(c>240,240+15*(1-np.exp(-(c-240)/15)),c); return Image.fromarray(np.dstack([np.clip(c,0,255),a[...,3]]).round().astype('uint8'),'RGBA')
load=lambda n: np.asarray(Image.open(f'{B}r2-{n}-{W}.png').convert('RGBA')).astype(float)
shade=lambda n: np.asarray(Image.open(f'{B}r2-{n}-shade-1200.png').convert('RGBA')).astype(float)
for n in ('reception','values','boardroom','gallery'):
    a=load(n); s=shade(n); top=np.median(s[:len(s)//12,:,:3].reshape(-1,3),0); g=wall/top; gains.append(g); print(n,a.shape,g.round(3))
    put(a,g).convert('RGB').save(f'src/assets/building/{n}.webp',quality=92,method=5); put(s,g).convert('RGB').save(f'src/assets/building/{n}-shade.webp',quality=90,method=5)
from PIL import ImageFilter
near=lambda f: Image.open(f'{B}r2-{f}.png').convert('L')
for n,g in zip(('reception','values','boardroom','gallery'),gains):  # how near everything is , and the bare room behind it
    near(n+'-depth').filter(ImageFilter.MaxFilter(3)).save(f'src/assets/building/{n}-near.webp',lossless=True,method=6)
    put(np.asarray(Image.open(f'{B}r2-{n}-bare.png').convert('RGBA')).astype(float),g).convert('RGB').save(f'src/assets/building/{n}-bare.webp',quality=86,method=5)
for n in ('arrow','tube','umbrella'): put(load(n),g,False).save(f'src/assets/building/{n}.webp',quality=92,method=5)
rules='\n'.join(l[1:].strip() for l in open(B+'r2.log') if l.startswith('@')); p='src/styles/about.css'; s=open(p).read(); s=re.sub(r'\.ab-(arrow|tube|umbrella) \{ --l[^\n]*\n','',s); s=s.replace('/*parts*/\n','/*parts*/\n'+rules+'\n'); open(p,'w').write(s)
