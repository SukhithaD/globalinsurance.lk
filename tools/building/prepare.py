# Brings the renders to the wall colour of the page, saves them to src/assets/building, and writes the places of the moving
# parts into about.css. Run in the repository's root: python3 tools/building/prepare.py 2200
import sys,re,os,numpy as np; from PIL import Image
B='tools/building/out/'; W=sys.argv[1]; wall=np.array([231,235,241.]); gains=[]
def brand(c):
    """the blue things in GIBS blue: a render makes #092df0 lean to violet"""
    r,g,b=c[...,0],c[...,1],c[...,2]; m=np.clip((b/np.maximum(np.maximum(r,g),1)-1.9)/1.2,0,1); c=c.copy(); c[...,1]=g+m*np.maximum(0,.215*b-g); c[...,0]=r+m*(.075*b-r)*.8; return c
def put(a,g,top=True):
    """the wall's top edge takes the colour of the page; further down the room keeps its own depth of light"""
    m=g.mean(); y=np.linspace(0,1,a.shape[0]) if top else np.ones(a.shape[0]); t=np.clip((y-.08)/.47,0,1); t=t*t*(3-2*t); k=(m*(1-t)+(1+(m-1)*.30)*t)[:,None,None]
    c=brand(a[...,:3]*(g/m)*k); c=np.where(c>240,240+15*(1-np.exp(-(c-240)/15)),c); return Image.fromarray(np.dstack([np.clip(c,0,255),a[...,3]]).round().astype('uint8'),'RGBA')
load=lambda n: np.asarray(Image.open(f'{B}r2-{n}-{W}.png').convert('RGBA')).astype(float)
shade=lambda n: np.asarray(Image.open(f'{B}r2-{n}-shade-1200.png').convert('RGBA')).astype(float)
for n in ('reception','values','boardroom','gallery'):
    a=load(n); s=shade(n); top=np.median(s[:len(s)//12,:,:3].reshape(-1,3),0); g=wall/top; gains.append(g); print(n,a.shape,g.round(3))
    put(a,g).convert('RGB').save(f'src/assets/building/{n}.webp',quality=92,method=5); put(s,g).convert('RGB').save(f'src/assets/building/{n}-shade.webp',quality=90,method=5)
g=np.mean(gains,0); put(load('roof'),g*1.05,False).save('src/assets/building/roof.webp',quality=92,method=5)
for n in ('arrow','tube','umbrella'): put(load(n),g,False).save(f'src/assets/building/{n}.webp',quality=92,method=5)
rules='\n'.join(l[1:].strip() for l in open(B+'r2.log') if l.startswith('@')); p='src/styles/about.css'; s=open(p).read(); s=re.sub(r'\.ab-(arrow|tube|umbrella) \{ --l[^\n]*\n','',s); s=s.replace('/*parts*/\n','/*parts*/\n'+rules+'\n'); open(p,'w').write(s)
# the picture frame: its mount brought to the white of the page
f=np.asarray(Image.open(B+'frame.png').convert('RGBA')).astype(float); n=len(f); i=round(n*.08); m=np.zeros((n,n,1)); m[i:n-i,i:n-i]=1; c=f[...,:3]; c=np.where(m>0,c*(np.array([251,252,254.])/np.median(c[n//3:n//2,n//3:n//2].reshape(-1,3),0)),c)
Image.fromarray(np.clip(np.dstack([c,np.full((n,n),255)]),0,255).round().astype('uint8')).convert('RGB').save('src/assets/building/frame.webp',quality=92,method=6)
