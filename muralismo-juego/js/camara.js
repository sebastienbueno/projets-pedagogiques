// Caméra : dans la cour, toujours tournée vers la galerie du fond (le monde 3D n'est fiable que dans ce sens).
// Limites posées : elle ne tourne pas sur elle-même, ne dépasse pas z = 10,4 vers l'avant, reste à |x| <= 4,5
// et entre 1,6 et 3,2 m de haut quand elle suit le héros seul (jusqu'à 5,5 m pour cadrer aussi un objectif) ;
// elle ne regarde jamais vers l'avant du patio.
import * as THREE from 'three';
import { patio } from './escena.js';
import { PATIO, alturaSuelo } from './patio.js';

const destino = new THREE.Vector3(), mira = new THREE.Vector3(), miraSuave = new THREE.Vector3(), w = new THREE.Vector3();
const prueba = new THREE.PerspectiveCamera(), reserva = Array.from({ length: 16 }, () => new THREE.Vector3()), puntos = [];   // réservés une fois : rien n'est créé à chaque image
let reanudar = true;   // après un plan de cinéma, le regard repart de là où il est
export const forzada = { activa: false };   // pour les captures du test : caméra posée à la main

// Zone vraiment libre de l'image (coordonnées normalisées) : sous le cartel de consigne, au-dessus du soubassement
// et de ses boutons. Les objets doivent y tenir, étiquette comprise.
const ZONA = { x: 0.8, arriba: 0.56, abajo: -0.5 };
function cabe() {
  prueba.position.copy(destino); prueba.lookAt(mira); prueba.updateMatrixWorld();
  for (const q of puntos) { w.copy(q).project(prueba); if (w.z > 1 || Math.abs(w.x) > ZONA.x || w.y > ZONA.arriba || w.y < ZONA.abajo) return false; }
  return true;
}
// Cadre le héros et ses objectifs ensemble. Pour chaque place essayée (de plus en plus loin, puis de plus en plus haut),
// l'inclinaison est choisie pour que le point le plus haut et le plus bas tiennent dans la zone libre.
function encuadrar(cam, p, incluir, { dist, alto, lado }) {
  puntos.length = 0; let i = 0;
  const s = alturaSuelo(p.z); puntos.push(reserva[i++].set(p.x, s, p.z), reserva[i++].set(p.x, s + 1.7, p.z));
  let cx = 0, cz = 0;
  const n = Math.min(7, incluir.length);
  for (let j = 0; j < n; j++) { const q = incluir[j], y = q.y ?? alturaSuelo(q.z); cx += q.x; cz += q.z; puntos.push(reserva[i++].set(q.x, y, q.z), reserva[i++].set(q.x, y + 0.75, q.z)); }
  cx = (p.x + cx / n) / 2; cz = (p.z + cz / n) / 2;
  prueba.copy(cam, false);
  const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), arriba = Math.atan(ZONA.arriba * t), abajo = Math.atan(-ZONA.abajo * t);
  for (let k = 0; k <= 30; k++) {
    destino.set(THREE.MathUtils.clamp(cx * lado, -4.5, 4.5), PATIO.sueloPatio + alto + k * 0.1, Math.min(PATIO.camaraZMax, cz + dist + k * 0.4));
    let alta = -Infinity, baja = Infinity;
    for (const q of puntos) { const a = Math.atan2(q.y - destino.y, Math.max(0.3, destino.z - q.z)); alta = Math.max(alta, a); baja = Math.min(baja, a); }
    const inclina = ((alta - arriba) + (baja + abajo)) / 2;   // au milieu de l'intervalle permis
    mira.set(destino.x, destino.y + Math.tan(inclina) * 8, destino.z - 8);
    if (cabe()) return;
  }
}

// Suit le héros. « lejos » : vue d'ensemble fixe, pour voir tout le mur (ou les deux murs du niveau 3).
// incluir : points qui doivent rester à l'écran avec le héros (le pot à prendre, les cartels, le pied du mur…)
export function seguir(dt, p, { dist = 5.2, alto = 2.5, lado = 0.6, fov = 50, lejos = false, inmediato = false, incluir = null } = {}) {
  if (forzada.activa) return;
  const cam = patio.camara;
  if (lejos) { destino.set(0, PATIO.sueloPatio + 1.9, PATIO.camaraZMax - 0.4); mira.set(0, 2.5, PATIO.muroFondo); }
  else if (incluir?.length) encuadrar(cam, p, incluir, { dist, alto, lado });
  else {
    destino.set(THREE.MathUtils.clamp(p.x * lado, -4.5, 4.5), alturaSuelo(p.z) + alto, Math.min(PATIO.camaraZMax, p.z + dist));
    mira.set(destino.x, alturaSuelo(p.z) + 1.35 + Math.max(0, -1.5 - p.z) * 0.25, destino.z - 8);   // près du mur, le regard remonte vers la fresque
  }
  if (reanudar) { cam.getWorldDirection(w); miraSuave.copy(cam.position).addScaledVector(w, 8); reanudar = false; }
  const k = inmediato ? 1 : 1 - Math.exp(-dt * 4);
  cam.position.lerp(destino, k); miraSuave.lerp(mira, k);
  if (cam.fov !== fov) { cam.fov = THREE.MathUtils.lerp(cam.fov, fov, inmediato ? 1 : Math.min(1, dt * 4)); if (Math.abs(cam.fov - fov) < 0.05) cam.fov = fov; cam.updateProjectionMatrix(); }
  cam.lookAt(miraSuave);
}
export function fijar(pos, hacia, fov = 50) {
  forzada.activa = true; const cam = patio.camara;
  cam.position.set(...pos); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(...hacia);
}
export const soltar = () => { forzada.activa = false; reanudar = true; };
