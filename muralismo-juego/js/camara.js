// Caméra : dans la cour, toujours tournée vers la galerie du fond (le monde 3D n'est fiable que dans ce sens).
// Limites posées : elle ne tourne pas sur elle-même, ne dépasse pas z = 10,4 vers l'avant, reste à |x| <= 4,5
// et entre 1,6 et 3,2 m de haut ; elle ne regarde jamais vers l'avant du patio.
import * as THREE from 'three';
import { patio } from './escena.js';
import { PATIO, alturaSuelo } from './patio.js';

const destino = new THREE.Vector3(), mira = new THREE.Vector3();
export const forzada = { activa: false };   // pour les captures du test : caméra posée à la main

// Suit le héros. « lejos » : vue d'ensemble fixe, pour voir tout le mur (ou les deux murs du niveau 3).
export function seguir(dt, p, { dist = 5.2, alto = 2.5, lado = 0.6, fov = 50, lejos = false, inmediato = false } = {}) {
  if (forzada.activa) return;
  const cam = patio.camara;
  if (lejos) { destino.set(0, PATIO.sueloPatio + 1.9, PATIO.camaraZMax - 0.4); mira.set(0, 2.5, PATIO.muroFondo); }
  else {
    destino.set(THREE.MathUtils.clamp(p.x * lado, -4.5, 4.5), alturaSuelo(p.z) + alto, Math.min(PATIO.camaraZMax, p.z + dist));
    mira.set(destino.x, alturaSuelo(p.z) + 1.35 + Math.max(0, -1.5 - p.z) * 0.25, destino.z - 8);   // près du mur, le regard remonte vers la fresque
  }
  cam.position.lerp(destino, inmediato ? 1 : 1 - Math.exp(-dt * 5));
  if (cam.fov !== fov) { cam.fov = THREE.MathUtils.lerp(cam.fov, fov, inmediato ? 1 : Math.min(1, dt * 4)); if (Math.abs(cam.fov - fov) < 0.05) cam.fov = fov; cam.updateProjectionMatrix(); }
  cam.lookAt(mira);
}
export function fijar(pos, hacia, fov = 50) {
  forzada.activa = true; const cam = patio.camara;
  cam.position.set(...pos); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(...hacia);
}
export const soltar = () => { forzada.activa = false; };
