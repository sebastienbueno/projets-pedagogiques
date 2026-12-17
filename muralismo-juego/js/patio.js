// Le patio comme terrain de jeu : sol et obstacles invisibles, tirés de patio_plano.json et vérifiés dans le fichier .spz.
// Rien n'est dessiné ici : le sol, les murs et les arcades que voit l'élève sont ceux du monde 3D.
import * as THREE from 'three';

// Deux lieux, deux mondes 3D. « patio » : le cloître aux arcades (niveaux 1 et 2). « muro » : la grande cour au mur d'enduit nu
// (assets/muro/muro_grande.spz, niveaux 3 et 4), placée de sorte que son mur du fond tombe au même z que celui du patio.
// Mesures relevées dans les nuages de points (mètres)
export const LUGARES = {
  patio: {
    medidas: {
      sueloPatio: 0.09, sueloGaleria: 0.21, techoGaleria: 4.93,
      muroFondo: -6.71,            // enduit de la galerie du fond
      arcadaZ: [-3.5, -2.45],      // épaisseur des piliers du fond
      arcos: { central: [-2.1, 2.1], izquierdo: [-7.9, -3.7], derecho: [3.6, 7.9] },
      intradosBorde: 3.9, intradosClave: 4.5,
      camaraZMax: 10.4,            // au-delà de z = 11, le monde 3D est cassé
      muroAncho: null, cornisa: null,
    },
    // Zones où le héros peut marcher (marge du corps comprise) : la cour, le passage sous l'arc central, la galerie devant le mur central.
    zonas: [{ x: [-7.5, 7.5], z: [-1.75, 9.6] }, { x: [-1.7, 1.7], z: [-4.0, -1.75] }, { x: [-2.7, 2.7], z: [-5.95, -4.0] }],
    escalon: true,
  },
  muro: {
    desplazamiento: [0, 0, 3.42],  // le monde tel qu'il est fourni a son mur à z = −10,13 : on le recule de 3,42 m
    medidas: {
      sueloPatio: 0.10, sueloGaleria: 0.10, techoGaleria: 7.05,
      muroFondo: -6.71,            // le grand mur d'enduit, de x = −11,2 à 11,2, haut de 18 m
      arcadaZ: null, arcos: null, intradosBorde: null, intradosClave: null,
      camaraZMax: 22,              // la cour continue jusqu'au mur bas, à z = 25
      muroAncho: [-11.2, 11.2], cornisa: 7.05,   // la corniche sombre coupe le mur à 7 m
    },
    // La cour, entre les arcades des côtés (x = ±10,95) et jusqu'au mur bas planté
    zonas: [{ x: [-10.3, 10.3], z: [-6.3, 23.5] }],
    escalon: false,
  },
};
// Les grandes fresques des niveaux 3 et 4 sur le grand mur : hauteur, bas, centre de chacune (m)
export const GRANDES = { alto: 6.3, abajo: 0.5, rivera: -5.5, orozco: 5.5 };
export const PATIO = { ...LUGARES.patio.medidas };
export let lugar = 'patio';
let ZONAS = LUGARES.patio.zonas;
// Change de lieu : les mesures, le sol, les zones de marche (le monde 3D affiché, lui, est changé par escena.js)
export function usarLugar(n) { lugar = n; Object.assign(PATIO, LUGARES[n].medidas); ZONAS = LUGARES[n].zonas; }

const dentro = (x, z) => ZONAS.some((r) => x >= r.x[0] && x <= r.x[1] && z >= r.z[0] && z <= r.z[1]);
const obstaculos = [];   // cercles ajoutés par les niveaux (banc, échafaudage, cartels) : { x, z, r }
export const ponerObstaculo = (o) => { obstaculos.push(o); return () => obstaculos.splice(obstaculos.indexOf(o), 1); };
// Un niveau peut tenir le héros dans une partie de la cour (là où la caméra peut le cadrer avec ses objectifs).
let cerca = null;
export const acotar = (limite) => { cerca = limite; return () => { cerca = null; }; };
// limite : { x, z } (|x| ≤ x, z ≤ z) ; x0 et z0, facultatifs, donnent le bord gauche et le bord du fond ;
// fuera(x, z), facultatif : vrai là où le héros ne doit pas aller (niveau 3 : hors du champ de la vue fixe)
const libre = (x, z) => dentro(x, z) && !(cerca && (x > cerca.x || x < (cerca.x0 ?? -cerca.x) || z > cerca.z || z < (cerca.z0 ?? -Infinity) || cerca.fuera?.(x, z))) && !obstaculos.some((o) => Math.hypot(x - o.x, z - o.z) < o.r);

// Déplace une position en glissant le long des limites.
export function andar(p, dx, dz) {
  if (libre(p.x + dx, p.z + dz)) { p.x += dx; p.z += dz; } else if (libre(p.x + dx, p.z)) p.x += dx; else if (libre(p.x, p.z + dz)) p.z += dz;
  p.y = alturaSuelo(p.z);
}
// Patio : marche de 12 cm entre la cour et la galerie, sous l'arcade ; grande cour : sol plat
export const alturaSuelo = (z) => !LUGARES[lugar].escalon ? PATIO.sueloPatio : THREE.MathUtils.lerp(PATIO.sueloGaleria, PATIO.sueloPatio, THREE.MathUtils.smoothstep(z, -2.75, -2.35));
