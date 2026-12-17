// Niveau 3 : les mesures et les vues de la caméra, sans rien d'autre (pruebas/encuadre.mjs les reprend telles quelles).
import * as THREE from 'three';
import { PATIO } from '../patio.js';

export const CAM = { y: 3.0, z: 17.0 };            // la vue d'ensemble : du fond de la cour, les deux fresques entières et le héros
export const GENERAL = 305;                        // vue d'ensemble : le bas des bandeaux, en pixels de scène depuis le haut (sous la consigne)
export const BORDE = 9.2;                          // demi-largeur de mur que la vue d'ensemble doit montrer (les fresques vont jusqu'à 8,77 m)
export const CERCA = { y: 3.0, z: 4.5 };           // le plan rapproché sur une fresque : la caméra devant elle
export const INICIO = { x: 0, z: 3.0 };            // le héros part du milieu de la cour
export const LIMITE = { x: 9.5, z: 6.2, z0: -0.3 };   // la cour où il court : de 6,4 à 12,9 m du mur, la boule y arrive en descendant
export const LIMITE_B = { x: 3.2, z: 6.2, z0: -0.3 };   // partie B : devant le mur nu du milieu
// Partie B : les trois anneaux du mur du milieu (x, hauteur du centre) et leur rayon
export const DIANAS = [{ x: -1.35, y: 6.0 }, { x: 0, y: 3.8 }, { x: 1.35, y: 1.6 }], RADIO = 0.65;
// La vue du lancer, par-dessus l'épaule : la caméra derrière le héros (atras, alto), un peu à sa droite (lado), jamais au-delà de xMax ;
// cartel : la hauteur d'image que prend la consigne, en pixels de scène
export const TIRO_CAM = { atras: 6.0, alto: 2.4, lado: 0.9, xMax: 8.5, cartel: 265 };
export const MARGEN = 44;
const rad = THREE.MathUtils.degToRad, deg = THREE.MathUtils.radToDeg;

// La vue d'ensemble : les deux fresques tiennent dans la largeur, leurs bandeaux juste sous la consigne, le héros en bas.
// aspecto : largeur / hauteur de l'image 3D ; H : sa hauteur en pixels de scène ; tope : hauteur du bas des bandeaux (m)
export function vistaGeneral(aspecto, H, tope) {
  const D = CAM.z - PATIO.muroFondo, y = CAM.y, k = 1 - 2 * GENERAL / H;
  // en hauteur : les pieds du héros (à son départ) au bas de l'image, le bas des bandeaux à GENERAL px du haut
  const pies = Math.atan2(PATIO.sueloPatio - 0.25 - y, CAM.z - INICIO.z), alto = Math.atan2(tope - y, D);
  let a = pies, b = alto;
  for (let i = 0; i < 24; i++) { const e = (a + b) / 2; if (Math.tan(alto - e) > k * Math.tan(e - pies)) a = e; else b = e; }
  let eje = (a + b) / 2, t = Math.tan(eje - pies);
  // en largeur : au moins BORDE de chaque côté ; si l'angle doit s'ouvrir, les bandeaux restent à leur place
  if (t < BORDE / D / aspecto) { t = BORDE / D / aspecto; eje = alto - Math.atan(t * k); }
  return { pos: [0, y, CAM.z], mira: [0, y + Math.tan(eje) * D, PATIO.muroFondo], fov: 2 * deg(Math.atan(t)) };
}
// Un mur de près, de face : la fresque se range du côté de son mur, le cartel prend l'autre côté.
// m : { x, z, abajo, alto, ancho } ; W, H : largeur de la scène et hauteur de l'image 3D, en pixels de scène
export function vistaCerca(m, W, H) {
  const s = Math.sign(m.x), D = CERCA.z - m.z;
  const P = Math.min((H - 150) / (m.alto + 0.1), (W - 3 * MARGEN - 430) / m.ancho);   // pixels de scène par mètre, sur le mur
  const wpx = m.ancho * P, cx = m.x - s * (W / 2 - MARGEN - wpx / 2) / P;
  return {
    vista: { pos: [cx, CERCA.y, CERCA.z], mira: [cx, m.abajo + m.alto / 2 + 38 / P, m.z], fov: 2 * deg(Math.atan(H / 2 / (P * D))) },
    lado: { left: Math.round(s > 0 ? MARGEN : wpx + 2 * MARGEN), width: Math.round(W - wpx - 3 * MARGEN), top: 250 }, px: m.alto * P };
}

// La vue du lancer : les pieds du héros au bas de l'image, le haut de ce qu'il vise (techo, sur le mur du fond) sous la consigne.
// h : { x, z } le héros ; suelo : la hauteur du sol sous lui ; H : la hauteur de l'image 3D en pixels de scène ; centro : part de h.x que suit le regard
export function vistaTiro(h, suelo, techo, H, centro = 0.85) {
  const C = TIRO_CAM, z = Math.min(PATIO.camaraZMax, h.z + C.atras), y = suelo + C.alto, D = z - PATIO.muroFondo;
  const x = Math.max(-C.xMax, Math.min(C.xMax, h.x + C.lado));
  const pies = Math.atan2(suelo - 0.3 - y, z - h.z), alto = Math.atan2(techo - y, D), k = 1 - 2 * C.cartel / H;
  let a = pies, b = alto;   // l'inclinaison du regard : entre les pieds et le haut, là où les deux tombent à leur place dans l'image
  for (let i = 0; i < 24; i++) { const e = (a + b) / 2; if (Math.tan(alto - e) > k * Math.tan(e - pies)) a = e; else b = e; }
  const eje = (a + b) / 2;
  return { pos: [x, y, z], mira: [h.x * centro, y + Math.tan(eje) * D, PATIO.muroFondo], fov: 2 * deg(eje - pies) };
}

