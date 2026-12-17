// Niveau 3 : les mesures et les vues de la caméra, sans rien d'autre (pruebas/encuadre.mjs les reprend telles quelles).
import * as THREE from 'three';
import { PATIO } from '../patio.js';

export const CAM = { y: 3.0, z: 17.0 };            // la vue d'ensemble : du fond de la cour, les deux fresques entières et le héros
export const GENERAL = 305;                        // vue d'ensemble : le bas des bandeaux, en pixels de scène depuis le haut (sous la consigne)
export const BORDE = 9.2;                          // demi-largeur de mur que la vue d'ensemble doit montrer (les fresques vont jusqu'à 8,77 m)
export const CERCA = { y: 3.0, z: 4.5 };           // le plan rapproché sur une fresque : la caméra devant elle
export const INICIO = { x: 0, z: 1.0 };            // le héros, sur sa ligne devant les fresques : il suit la mire de gauche à droite
export const HEROE_X = 5.5;                        // jusqu'où il va de chaque côté (il reste dans l'image ; partie B : au milieu, fixe)
// La mire : sa vitesse sous la manette (m/s) et le rectangle du mur où elle va (les deux fresques vont de 0,5 à 6,8 m)
export const MIRA = { vx: 5.0, vy: 3.6, x: 8.9, y0: 0.55, y1: 6.75 };
// Partie B « le chantier » : six objets du jeu posés à trois profondeurs dans la cour, chacun portant un verbe. Pour chacun :
// sa place (x, z), ses pièces [modèle, dx, dy, dz, hauteur (m), rotation], le point visé (y, au-dessus du sol) et le côté de
// son étiquette ('arriba' au-dessus du point visé, 'abajo' en dessous).
export const OBRA_B = [
  { x: -3.8, z: 3.6, piezas: [['cartel', 0, 0, 0, 1.3, 0.35]], y: 1.05, rotulo: 'arriba' },                          // le pupitre, devant à gauche
  { x: 3.9, z: 3.4, piezas: [['banco', 0, 0, 0, 0.5, -0.4], ['brocha', 0, 0.5, 0, 0.1, 1.2]], y: 0.62, rotulo: 'arriba' },  // le pinceau sur le banc, devant à droite
  { x: -1.6, z: 0.4, piezas: [['pigmentos', 0, 0, 0, 0.34, 0.4]], y: 0.22, rotulo: 'arriba' },                       // les pigments au sol, au milieu à gauche
  { x: 2.8, z: -0.6, piezas: [['escalera', 0, 0, 0, 2.0, -0.5]], y: 1.9, rotulo: 'arriba' },                        // l'échelle, au milieu à droite
  { x: -5.4, z: -3.6, piezas: [['andamio', 0, 0, 0, 3.0, 0.2]], y: 3.0, rotulo: 'arriba' },                         // l'échafaudage, au fond à gauche
  { x: 0.9, z: -2.4, piezas: [['cubo_pintura', 0, 0, 0, 0.8, 0.3]], y: 0.5, rotulo: 'arriba' },                    // le seau, au fond
];
export const LINEA_B = 4.9;                         // partie B : la ligne où court le héros, au premier plan
export const CAMARA_B = { pos: [0, 4.0, 11.6], mira: [0, 1.5, -2.6], fov: 44 };   // basse, derrière le héros : la cour en profondeur
// la mire de la partie B se déplace dans un plan vertical au milieu de la cour (z) ; elle s'accroche à l'objet le plus proche à l'écran
export const MIRA_B = { z: -1.0, x: 6.4, y0: -1.6, y1: 3.8, accroche: 95 };   // bornes larges : les objets du premier plan se projettent bas et loin sur ce plan
// Le verbe trouvé, peint en grand sur le mur nu entre les deux fresques (de −2,35 à 2,23 m)
export const FRASE = { x: -0.06, y: 3.6, ancho: 4.2, alto: 1.6 };
// La vue de la partie A : les deux fresques entières, leurs bandeaux sous la consigne (arriba, en pixels de scène), le héros en bas
export const VISTA_A = { z: 13.0, arriba: 185 };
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
