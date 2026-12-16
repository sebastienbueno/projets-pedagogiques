// Ce qui est posé dans le patio pour chaque niveau : les fresques sur le mur réel, et l'ambiance.
import { NIVELES } from './datos.js';
import { ambiente, despejar, VELO } from './escena.js';
import { Mural, rejilla } from './mural.js';

// Emplacement des fresques. Niveau 3 : derrière les arcs latéraux, là où rien du décor ne passe devant, ni du milieu de la cour
// ni de près (mesuré dans le fichier .spz : les arcs doubleaux de la galerie coupent le mur au-delà de |x| = 8,45 m au-dessus de 4,3 m).
export const MUROS = { centro: 0, rivera: -6.78, orozco: 6.72 };

// Niveau 3 : les deux fresques, de même hauteur, entières dans leur arc
export const DOS = { alto: 3.25, abajo: 1.05 };

export function montarMurales(n) {
  const N = NIVELES[n];
  ambiente(N.cielo); despejar(n === 2);
  if (n === 0) return [new Mural({ id: N.obra, x: MUROS.centro, piezas: rejilla(2, 5) })];
  if (n === 2) return [
    new Mural({ id: N.obras[0], x: MUROS.rivera, ...DOS, piezas: rejilla(2, 2), z: VELO.z[0] + 0.02 }),   // le mur de gauche est 15 cm plus près que les autres
    new Mural({ id: N.obras[1], x: MUROS.orozco, ...DOS, piezas: rejilla(2, 2) })];
  return [new Mural({ id: N.obra, x: MUROS.centro })];   // niveaux 2 et 4 : fresque entière dès le début
}
