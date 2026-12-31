# Copies the gallery photos in Assets/gallery_*.png to src/assets/gallery as lossless WebP: smaller files, and the very same pixels.
# Usage: python3 tools/make-gallery-photos.py
import os
from PIL import Image, ImageChops
os.makedirs('src/assets/gallery', exist_ok=True)
for n in (1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13):
    photo, file = Image.open(f'Assets/gallery_{n}.png').convert('RGB'), f'src/assets/gallery/{n}.webp'
    photo.save(file, lossless=True, quality=100, method=6)
    assert ImageChops.difference(photo, Image.open(file).convert('RGB')).getbbox() is None, file
