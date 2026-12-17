// Cadrage d'un groupe : où placer la caméra et où regarder pour que le héros et ce qu'il doit atteindre
// tiennent ensemble dans la partie libre de l'image. Calcul seul, sans rendu : vérifié par pruebas/encuadre.mjs
// sur toutes les places possibles du héros et des objets.
import * as THREE from 'three';
import { PATIO, alturaSuelo } from './patio.js';

// Zone vraiment libre de l'image (coordonnées normalisées) : sous le cartel de consigne, au-dessus du soubassement.
// Si le groupe n'y tient pas, même en élargissant l'angle, la zone s'étend jusqu'au bord du soubassement.
export const ZONA = { x: 0.8, arriba: 0.56, abajo: -0.5 }, JUSTA = { x: 0.9, arriba: 0.6, abajo: -0.62 };
const FOVS = [50, 56, 62, 68];   // l'angle de vue ne s'élargit que si le groupe ne tient pas
export const resultado = { ok: true, justo: false, fov: 50 };
const prueba = new THREE.PerspectiveCamera(), w = new THREE.Vector3(), puntos = [];
const reserva = Array.from({ length: 16 }, () => new THREE.Vector3());   // réservés une fois : rien n'est créé à chaque image

function cabe(destino, mira, zona) {
  prueba.position.copy(destino); prueba.lookAt(mira); prueba.updateMatrixWorld();
  for (const q of puntos) { w.copy(q).project(prueba); if (w.z > 1 || Math.abs(w.x) > zona.x || w.y > zona.arriba || w.y < zona.abajo) return false; }
  return true;
}

// p : le héros ; incluir : points { x, z, y? } (sans y : posés au sol). Remplit destino (place de la caméra)
// et mira (point regardé) ; renvoie l'angle de vue vertical retenu. La caméra ne tourne pas sur elle-même :
// elle se décale, recule, monte, et choisit son inclinaison pour que le point le plus haut et le plus bas tiennent.
export function encuadrar(destino, mira, aspecto, p, incluir, { dist = 5.2, alto = 2.5, cabeza = 1.7 } = {}) {
  puntos.length = 0; let i = 0, x0 = p.x, x1 = p.x, cz = 0;
  const s = alturaSuelo(p.z); puntos.push(reserva[i++].set(p.x, s, p.z), reserva[i++].set(p.x, s + cabeza, p.z));   // cabeza : la tête, ou le haut de l'étiquette portée au-dessus
  const n = Math.min(7, incluir.length);
  for (let j = 0; j < n; j++) {
    const q = incluir[j], y = q.y ?? alturaSuelo(q.z); cz += q.z; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x);
    puntos.push(reserva[i++].set(q.x, y, q.z), reserva[i++].set(q.x, y + 0.75, q.z));   // l'objet et son étiquette
  }
  cz = (p.z + cz / n) / 2;
  const cx = THREE.MathUtils.clamp((x0 + x1) / 2, -4.5, 4.5);
  prueba.aspect = aspecto;
  for (const zona of [ZONA, JUSTA]) for (const fov of FOVS) {
    prueba.fov = fov; prueba.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(fov / 2)), arriba = Math.atan(zona.arriba * t), abajo = Math.atan(-zona.abajo * t);
    for (let k = 0; k <= 30; k++) {
      destino.set(cx, PATIO.sueloPatio + alto + k * 0.1, Math.min(PATIO.camaraZMax, cz + dist + k * 0.4));
      let alta = -Infinity, baja = Infinity;
      for (const q of puntos) { const a = Math.atan2(q.y - destino.y, Math.max(0.3, destino.z - q.z)); alta = Math.max(alta, a); baja = Math.min(baja, a); }
      const inclina = ((alta - arriba) + (baja + abajo)) / 2;   // au milieu de l'intervalle permis
      mira.set(destino.x, destino.y + Math.tan(inclina) * 8, destino.z - 8);
      if (cabe(destino, mira, zona)) { resultado.ok = true; resultado.justo = zona === JUSTA; resultado.fov = fov; return fov; }
    }
  }
  resultado.ok = false; resultado.justo = true; resultado.fov = FOVS[FOVS.length - 1];
  return resultado.fov;
}
