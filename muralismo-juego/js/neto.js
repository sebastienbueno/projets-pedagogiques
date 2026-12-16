// Images et textes nets dans le monde 3D. Le patio est rendu à densité réduite sur tablette : une fresque dessinée dans ce rendu
// sort grossie et pixelisée. Ici, l'image (ou le texte) est un élément de la page, à la pleine définition de l'écran, glissé
// SOUS le canvas et déformé pour épouser exactement le rectangle qu'il occupe dans le patio ; le rendu 3D y laisse un trou
// transparent (js/mural.js). Ce qui passe devant dans le patio (le héros, un pilier, la brume) reste donc devant.
import * as THREE from 'three';
import { patio, vista, antesDelRender } from './escena.js';

// Désactivé pour l'outil qui compose l'image d'accueil (il lit le canvas seul), ou avec #fresco3d (comparaison)
export const NETO = !/foto-portada|fresco3d/.test(location.hash);
const capa = document.getElementById('neto'), vivos = new Set(), p = new THREE.Vector3();

// el : l'élément (taille propre ancho × alto, en pixels) ; esquinas() : ses quatre coins dans le patio (Vector3),
// dans l'ordre haut gauche, haut droite, bas droite, bas gauche.
export function pegar(el, ancho, alto, esquinas) {
  Object.assign(el.style, { position: 'absolute', left: '0', top: '0', width: ancho + 'px', height: alto + 'px', transformOrigin: '0 0' });
  capa.appendChild(el);
  const o = { el, ancho, alto, esquinas, visible: true };
  vivos.add(o); colocar(o);
  return { quitar() { vivos.delete(o); el.remove(); }, mostrar(v) { o.visible = v; } };
}

function colocar(o) {
  const q = [];
  for (const e of o.esquinas()) {
    p.copy(e).project(patio.camara);
    if (p.z > 1 || p.z < -1) { o.el.style.display = 'none'; return; }   // un coin derrière la caméra : rien à montrer
    q.push((p.x * 0.5 + 0.5) * vista.w, (-p.y * 0.5 + 0.5) * vista.h);
  }
  if (!o.visible) { o.el.style.display = 'none'; return; }
  // un pixel de plus tout autour : le bord du trou (au grain du rendu 3D) ne laisse jamais voir le fond de la page
  const cx = (q[0] + q[2] + q[4] + q[6]) / 4, cy = (q[1] + q[3] + q[5] + q[7]) / 4;
  for (let i = 0; i < 8; i += 2) { const dx = q[i] - cx, dy = q[i + 1] - cy, l = Math.hypot(dx, dy) || 1; q[i] += dx / l * 1.5; q[i + 1] += dy / l * 1.5; }
  // Transformation projective du rectangle (0,0)-(ancho,alto) vers le quadrilatère q
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1; if (Math.abs(den) < 1e-9) { o.el.style.display = 'none'; return; }
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  const a = (x1 - x0 + g * x1) / o.ancho, b = (x3 - x0 + h * x3) / o.alto, d = (y1 - y0 + g * y1) / o.ancho, e = (y3 - y0 + h * y3) / o.alto;
  o.el.style.display = '';
  o.el.style.transform = `matrix3d(${a},${d},0,${g / o.ancho},${b},${e},0,${h / o.alto},0,0,1,0,${x0},${y0},0,1)`;
}

// Juste avant chaque rendu, avec la caméra de cette image : l'élément et le trou du rendu bougent ensemble.
antesDelRender.add(() => { for (const o of vivos) colocar(o); });
