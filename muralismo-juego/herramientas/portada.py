# Étalonnage de l'image d'accueil (appelé par portada.cjs) :
#   python3 -I portada.py todo.png modelos.png obra.png salida.jpg ancho alto
# Aucun flou, aucun halo, aucun vignettage : seulement du contraste, de la saturation et de la couleur, réglés à part pour
#   - le décor : ombres tirées vers le bleu, lumières vers l'or (la galerie à l'ombre, la cour au soleil) ;
#   - les modèles (personnages et objets, repérés par le cache « modelos ») : plus clairs, couleurs franches ;
#   - la fresque (cache « obra ») : presque telle quelle, pour ne pas en fausser les couleurs.
# Réduction par moyenne de pixels.
import sys
import numpy as np
from PIL import Image

todo, modelos, obra, salida, W, H = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5]), int(sys.argv[6])
img = np.asarray(Image.open(todo).convert('RGB'), np.float32) / 255
a = np.asarray(Image.open(modelos).convert('RGBA'), np.float32)[..., 3:4] / 255
m = np.asarray(Image.open(obra).convert('RGBA'), np.float32)[..., 3:4] / 255 * (1 - a)
GRIS = np.array([0.299, 0.587, 0.114], np.float32)


def curva(x, k):          # contraste en S autour du gris moyen (k = 0 : rien)
    return x + k * (x * x * (3 - 2 * x) - x)


def saturar(x, k):
    g = (x * GRIS).sum(axis=2, keepdims=True)
    return g + (x - g) * k


def paso(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# Le décor : la teinte passe du bleu (ombres) à l'or (lumières) selon la clarté
claro = paso((img * GRIS).sum(axis=2, keepdims=True), 0.08, 0.5)
tinte = np.array([0.80, 0.93, 1.18], np.float32) * (1 - claro) + np.array([1.05, 1.0, 0.91], np.float32) * claro
fondo = saturar(curva(np.clip(img * tinte * 1.02, 0, 1), 0.6), 1.2)
fig = saturar(curva(np.clip(img * 1.09, 0, 1), 0.52), 1.2)
fresco = saturar(curva(img, 0.35), 1.1)
out = np.clip(fondo * (1 - a - m) + fig * a + fresco * m, 0, 1)
im = Image.fromarray((out * 255 + 0.5).astype(np.uint8))
if im.size != (W, H):
    im = im.resize((W, H), Image.BOX)
im.save(salida, quality=88, optimize=True, progressive=True)
