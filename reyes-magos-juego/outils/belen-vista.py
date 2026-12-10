# python3 outils/belen-vista.py — imagen de referencia de Belén con los bordes difuminados (se funde con las capas del splat)
from PIL import Image, ImageDraw, ImageFilter
import os
A = os.path.join(os.path.dirname(__file__), '..', 'assets', 'belen')
im = Image.open(os.path.join(A, 'referencia_vista_frontal.jpg')).convert('RGB'); w, h = im.size
m = Image.new('L', (w, h), 0); b = 70
ImageDraw.Draw(m).rectangle([b, b, w - b, h - b * 0.6], fill=255)
m = m.filter(ImageFilter.GaussianBlur(b * 0.42))
im.putalpha(m); im.save(os.path.join(A, 'belen_vista.webp'), quality=88)
