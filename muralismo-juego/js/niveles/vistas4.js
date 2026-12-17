// Niveau 4 : les mesures et les vues, sans dépendance au navigateur (lues aussi par pruebas/encuadre.mjs)
import * as THREE from 'three';
import { PATIO } from '../patio.js';

export const ATRIL = { x: 4.7, z: -3.4, alto: 1.6 };             // le pupitre, à droite de la fresque
export const HEROINA = { x: 3.75, z: -2.7 };                     // l'héroïne au pupitre
export const MAESTRA = { x: 5.7, z: -2.2 };                      // la maîtresse, à côté
// Le public, debout derrière trois rangs de bancs, de part et d'autre d'une allée ; les bancs (x, z)
export const PUBLICO = [[-2.5, 0.95], [-0.8, 0.95], [1.6, 0.95], [-1.7, 2.6], [0.9, 2.6], [2.4, 2.6], [-0.9, 4.25], [1.5, 4.25]].map(([x, z]) => ({ x, z }));
export const BANCOS = [0.35, 2.0, 3.65].flatMap((z) => [-2.35, -0.95, 0.95, 2.35].map((x) => ({ x, z })));
// Rangés à gauche de la fresque, contre le mur
export const RANGADOS = [['andamio', -5.0, -5.6, 3.0, 0.15], ['escalera', -3.85, -5.3, 2.0, 0.5]];
// La loupe : son diamètre (px de scène), son grossissement, sa vitesse sous la manette (m/s), le temps qu'il faut la garder sur
// une réponse (s) ; « prise » : la distance (m) au détail désigné en dessous de laquelle la loupe est sur cette réponse
export const LUPA = { d: 300, zoom: 2.2, v: 2.6, tiempo: 2.5, prise: 0.85, techo: 0.7, suelo: 1.1, fuera: 1.6, calma: 0.25 };
// La loupe va de « suelo » m au-dessus du bas de la fresque à « techo » m sous son haut, et jusqu'à « fuera » m de ses côtés : à chaque
// question elle repart de là, sur le mur nu à droite de la fresque, loin de toute réponse (l'élève doit la déplacer lui-même).
// Pour un lieu à chercher, elle doit rester immobile (« calma » s sans toucher la manette) pendant « tiempo » s.
// Où sont écrites les réponses : près de ce qu'elles désignent. [u, v, dx, dy] : le détail (fractions de la fresque, origine en
// haut à gauche) et le point d'attache de l'étiquette, décalé de dx, dy mètres (dy < 0 : l'étiquette pend sous ce point ; dy > 0 :
// elle est posée dessus). Un trait relie l'étiquette au détail. Les autres mots, à des endroits neutres.
export const DETALLES = {
  libro: [0.77, 0.53, 0.2, -1.15], 'enseña': [0.73, 0.40, 0.45, -1.3], protege: [0.31, 0.24, -0.8, -1.1],
  'la educación': [0.56, 0.60, 0.2, -1.05], 'la guerra': [0.22, 0.16, 0.15, -1.4],
};
export const NEUTROS = [[0.12, 0.84, 0, 1.0], [0.56, 0.2, -0.2, -1.1], [0.92, 0.24, -0.1, -1.2]];   // pris dans cet ordre : une ligne à un mot neutre n'a que le premier
// La vue de la loupe : de derrière le public, à hauteur d'homme ; les têtes du premier rang devant le bas de la fresque. Le haut
// de la fresque sous le cartel de consigne (« consigna » px de scène), son bas à « pie » de la hauteur de l'image.
export const VISTA = { z: 8.0, y: 2.4, haut: 6.95, bas: 0.45, consigna: 215, pie: 0.95 };
export const APERTURA = { pos: [0.6, 5.2, 17.5], mira: [0.6, 2.4, -4], fov: 54 };
export const FIESTA = { pos: [1.6, 3.2, 10.2], mira: [1.6, 2.6, -4], fov: 54 };   // le plan de fin : le public, l'héroïne, la maîtresse, le pupitre et la fresque

// La caméra de la vue de la loupe (aspect : largeur / hauteur de l'image ; H : sa hauteur en px de scène)
export function vistaLupa(H, zMuro = PATIO.muroFondo) {
  const D = VISTA.z - zMuro, a1 = Math.atan2(VISTA.haut - VISTA.y, D), a0 = Math.atan2(VISTA.bas - VISTA.y, D);
  const arriba = H / 2 - VISTA.consigna, abajo = H * VISTA.pie - H / 2;   // en px, au-dessus et au-dessous du centre
  // l'axe e : tan(a1 − e) / tan(e − a0) = arriba / abajo
  let a = a0, b = a1;
  for (let i = 0; i < 40; i++) { const e = (a + b) / 2; if (Math.tan(a1 - e) * abajo > arriba * Math.tan(e - a0)) a = e; else b = e; }
  const e = (a + b) / 2, f = arriba / Math.tan(a1 - e);   // la focale, en px
  return { pos: [0, VISTA.y, VISTA.z], mira: [0, VISTA.y + Math.tan(e) * D, zMuro], fov: 2 * THREE.MathUtils.radToDeg(Math.atan(H / 2 / f)) };
}

