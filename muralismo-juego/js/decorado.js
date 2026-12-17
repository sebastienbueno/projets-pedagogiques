// Ce qui est posé dans le monde 3D pour chaque niveau : le lieu, les fresques sur le mur réel, et l'ambiance.
// Niveaux 1 et 2 : le patio aux arcades. Niveaux 3 et 4 : la grande cour au mur d'enduit nu, où les fresques sont en grand.
import { GRANDES } from './patio.js';
import { NIVELES } from './datos.js';
import { ambiente, despejar, VELO, cambiarLugar } from './escena.js';
import { Mural, rejilla } from './mural.js';

// Patio. Emplacement des fresques ; niveau 3 (ancienne version, si le grand mur manque) : derrière les arcs latéraux, là où
// rien du décor ne passe devant (mesuré dans le fichier .spz : les arcs doubleaux coupent le mur au-delà de |x| = 8,45 m au-dessus de 4,3 m).
export const MUROS = { centro: 0, rivera: -6.78, orozco: 6.72 };
export const DOS = { alto: 3.25, abajo: 1.05 };

// Grand mur : 22,4 m de large, corniche à 7,05 m. Les fresques prennent toute la hauteur sous la corniche.
// Niveau 3 : Rivera à gauche, Orozco à droite, 4,4 m de mur nu entre elles ; niveau 4 : une seule, au milieu.
export { GRANDES };   // (dans patio.js)

export function montarMurales(n) {
  const N = NIVELES[n], lugar = cambiarLugar(n >= 2 ? 'muro' : 'patio');
  ambiente(N.cielo); despejar(n === 2 && lugar === 'patio');
  if (n === 0) return [new Mural({ id: N.obra, x: MUROS.centro, piezas: rejilla(2, 5) })];
  if (lugar === 'muro') {
    const G = { alto: GRANDES.alto, abajo: GRANDES.abajo, encima: true };
    const m = n === 2 ? [
      new Mural({ id: N.obras[0], x: GRANDES.rivera, ...G, piezas: rejilla(2, 2) }),
      new Mural({ id: N.obras[1], x: GRANDES.orozco, ...G, piezas: rejilla(2, 2) })]
      : [new Mural({ id: N.obra, x: 0, ...G })];
    return m;
  }
  if (n === 2) return [
    new Mural({ id: N.obras[0], x: MUROS.rivera, ...DOS, piezas: rejilla(2, 2), z: VELO.z[0] + 0.02 }),   // le mur de gauche est 15 cm plus près que les autres
    new Mural({ id: N.obras[1], x: MUROS.orozco, ...DOS, piezas: rejilla(2, 2) })];
  return [new Mural({ id: N.obra, x: MUROS.centro })];   // niveau 2 : fresque entière dès le début
}
