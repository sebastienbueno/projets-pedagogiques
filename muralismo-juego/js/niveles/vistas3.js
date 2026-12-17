// Niveau 3 : les mesures et les vues de la caméra, sans rien d'autre (pruebas/encuadre.mjs les reprend telles quelles).
import * as THREE from 'three';
import { PATIO } from '../patio.js';

export const CAM = { y: 3.0, z: 17.0 };            // la vue d'ensemble : du fond de la cour, les deux fresques entières et le héros
export const GENERAL = 305;                        // vue d'ensemble : le bas des bandeaux, en pixels de scène depuis le haut (sous la consigne)
export const BORDE = 9.2;                          // demi-largeur de mur que la vue d'ensemble doit montrer (les fresques vont jusqu'à 8,77 m)
export const CERCA = { y: 3.0, z: 4.5 };           // le plan rapproché sur une fresque : la caméra devant elle
export const INICIO = { x: 0, z: 1.0 };            // le héros, sur sa ligne devant les fresques : il suit la mire de gauche à droite
export const HEROE_X = 5.5;                        // jusqu'où il va de chaque côté (il reste dans l'image ; partie B : 0,6 × la mire)
// La mire : sa vitesse sous la manette (m/s) et le rectangle du mur où elle va (les deux fresques vont de 0,5 à 6,8 m)
export const MIRA = { vx: 5.0, vy: 3.6, x: 8.9, y0: 0.55, y1: 6.75 };
// Partie B. La nacelle : une planche suspendue à la corniche par deux cordes, qui va et vient devant le mur (y : sa hauteur,
// z : son plan, amplitud et periodo : son va-et-vient) ; les six seaux y pendent à des cordes de deux longueurs.
export const NACELLE = { y: 6.15, ancho: 7.2, z: PATIO.muroFondo + 0.9, amplitud: 1.8, periodo: 17, cuerdas: [0.35, 1.1], cubo: 0.9, radio: 0.7, cornisa: 7.05 };
export const MIRA_B = { x: 6.2, y0: 1.0, y1: 6.6 };
// La phrase, peinte en grand sur le mur nu entre les deux fresques (de −2,35 à 2,23 m)
export const FRASE = { x: -0.06, y: 2.25, ancho: 4.3, alto: 2.1 };
// La vue de la partie A : les deux fresques entières, leurs bandeaux sous la consigne (arriba, en pixels de scène), le héros en bas
export const VISTA_A = { z: 13.0, arriba: 185 };
export const LINEA_B = -2.6;                       // partie B : le héros s'avance près du mur, sous la nacelle
export const VISTA_B = { z: 4.6, y: 3.3, arriba: 238, borde: 0, heroe: LINEA_B };   // la vue de la partie B, en contre-plongée : la nacelle et la phrase en grand, le héros en bas
export const MARGEN = 44;
const deg = THREE.MathUtils.radToDeg;

// La vue d'ensemble : les deux fresques tiennent dans la largeur, leurs bandeaux juste sous la consigne, le héros en bas.
// aspecto : largeur / hauteur de l'image 3D ; H : sa hauteur en pixels de scène ; tope : hauteur du bas des bandeaux (m)
export function vistaGeneral(aspecto, H, tope, { z = CAM.z, y = CAM.y, borde = BORDE, arriba = GENERAL, heroe = INICIO.z } = {}) {
  const D = z - PATIO.muroFondo, k = 1 - 2 * arriba / H;
  // en hauteur : les pieds du héros (à son départ) au bas de l'image, le bas des bandeaux à GENERAL px du haut
  const pies = Math.atan2(PATIO.sueloPatio - 0.25 - y, z - heroe), alto = Math.atan2(tope - y, D);
  let a = pies, b = alto;
  for (let i = 0; i < 24; i++) { const e = (a + b) / 2; if (Math.tan(alto - e) > k * Math.tan(e - pies)) a = e; else b = e; }
  let eje = (a + b) / 2, t = Math.tan(eje - pies);
  // en largeur : au moins BORDE de chaque côté ; si l'angle doit s'ouvrir, les bandeaux restent à leur place
  if (t < borde / D / aspecto) { t = borde / D / aspecto; eje = alto - Math.atan(t * k); }
  return { pos: [0, y, z], mira: [0, y + Math.tan(eje) * D, PATIO.muroFondo], fov: 2 * deg(Math.atan(t)) };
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
