import sys, numpy as np
from PIL import Image, ImageFilter
src, out, WO = sys.argv[1], sys.argv[2], int(sys.argv[3])
a = Image.open(src+'-todo.png').convert('RGB'); k = Image.open(src+'-reyes.png').split()[3]
W, H = a.size; u = W/1920
# profundidad de campo: fondo algo desenfocado, Reyes y arena cercana nítidos
m = np.asarray(k.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(3*u)), np.float32)/255
y = np.linspace(0, 1, H)[:, None]; m = np.maximum(m, np.clip((y-0.80)/0.12, 0, 1))
b = np.asarray(a.filter(ImageFilter.GaussianBlur(3.2*u)), np.float32)/255; f = np.asarray(a, np.float32)/255
img = b*(1-m[..., None]) + f*m[..., None]
# resplandor de las luces
lum = img.max(axis=2); br = np.clip((lum-0.72)/0.28, 0, 1)[..., None]*img
bl = sum(np.asarray(Image.fromarray((br*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r*u)), np.float32)/255*w for r, w in [(8, .5), (30, .6), (90, .7)])
img = 1-(1-img)*(1-np.clip(bl, 0, 1))
# etalonaje: contraste, sombras azules, luces cálidas, viñeta
img = np.clip(img, 0, 1); img = img*img*(3-2*img)*0.55 + img*0.45
l = img.mean(axis=2, keepdims=True); img = img + (1-l)*np.array([-.02, 0, .045]) * (1-l) + l*np.array([.04, .012, -.03])
x = np.linspace(-1, 1, W)[None, :]; yy = np.linspace(-1, 1, H)[:, None]; v = 1-0.42*np.clip((x*x*0.8+yy*yy*0.9)-0.35, 0, 1)
img = np.clip(img*v[..., None], 0, 1)
Image.fromarray((img*255).astype(np.uint8)).resize((WO, WO*9//16), Image.LANCZOS).save(out, quality=88)
