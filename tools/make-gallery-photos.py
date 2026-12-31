# Prepares the gallery photos in src/assets/projects from Assets/gallery_*.png.
# Usage: python3 tools/make-gallery-photos.py <folder>, where <folder>/sr/gout holds the photos sharpened with Real-ESRGAN.
import sys
from PIL import Image, ImageFilter
S=sys.argv[1]; names={13:'bridge',12:'runway',7:'tunnel',8:'breakwater',6:'site-visit',10:'harbour',1:'turbines',4:'tower',2:'machine-room',5:'foundations',11:'restaurant',3:'cutting'}
faces={2,6,11,4,5}   # plain enlargement: faces, and two photos where sharpening invented detail
for n,name in names.items():
    o=Image.open(f'Assets/gallery_{n}.png').convert('RGB')
    if n in faces:
        i=o.filter(ImageFilter.GaussianBlur(.6)).resize((o.width*3,o.height*3),Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.2,70,2))
    else:
        i=Image.open(f'{S}/sr/gout/{n}.png').convert('RGB')
    b=round(i.width*.008); i=i.crop((b,b if n!=4 else round(i.height*.035),i.width-b,i.height-b))   # some scans carry a thin dark edge
    if i.width>1400: i=i.resize((1400,round(1400*i.height/i.width)),Image.LANCZOS)
    i.save(f'src/assets/projects/{name}.webp',quality=90,method=6)
