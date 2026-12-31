"""Prepares the Services pictures. Usage: python3 tools/make-road-pictures.py <folder with road.png, storm.png and street.png>
- road and street: plaster and shadows lose their yellow and become a clean white; timber and the blues keep their colour
- storm: fitted exactly over the road (enlarge it first if it is smaller than 2160 pixels wide)"""
import sys
import numpy as np
from PIL import Image

def grade(im):
    a=np.asarray(im.convert('RGB')).astype(np.float32)/255
    mx,mn=a.max(2),a.min(2); sat=(mx-mn)/np.maximum(mx,.05)
    # plaster, road and shadows lose their yellow and lean to a clean cool white; timber, sand and the blues keep their colour
    plain=np.clip((.20-sat)/.11,0,1)[...,None]; plain=plain*plain*(3-2*plain)
    warm=np.clip((a[...,0]-a[...,2])*60,0,1)[...,None]   # only where it is actually warm
    y=(a@np.array([.3,.59,.11],np.float32))[...,None]
    cool=y*np.array([.985,1.002,1.028],np.float32); cool=1-(1-cool)*np.where(y>.6,.72+.28*(1-(y-.6)/.4),1)
    k=plain*(.08+.92*warm); out=a*(1-k)+cool*k
    out=1-(1-out)*(.96)
    return Image.fromarray((np.clip(out,0,1)*255).round().astype(np.uint8))

src, out = sys.argv[1], 'src/assets/journey'
grade(Image.open(f'{src}/road.png')).save(f'{out}/road.webp', quality=93, method=6)
street = Image.open(f'{src}/street.png').convert('RGB').crop((0, 0, 6122, 2360)).resize((3200, 1234), Image.LANCZOS)
grade(street).save(f'{out}/street.webp', quality=93, method=6)
Image.open(f'{src}/storm.png').convert('RGB').resize((2160, 3840), Image.LANCZOS).save(f'{out}/road-storm.webp', quality=91, method=6)
