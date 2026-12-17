// Caméra : dans la cour, toujours tournée vers la galerie du fond (le monde 3D n'est fiable que dans ce sens).
// Limites posées : elle ne tourne pas sur elle-même, ne dépasse pas z = 10,4 vers l'avant, reste à |x| <= 4,5
// et entre 1,6 et 3,2 m de haut quand elle suit le héros seul (jusqu'à 5,5 m pour cadrer aussi un objectif) ;
// elle ne regarde jamais vers l'avant du patio.
import * as THREE from 'three';
import { patio } from './escena.js';
import { PATIO, alturaSuelo } from './patio.js';
import { encuadrar } from './encuadre.js';

const destino = new THREE.Vector3(), mira = new THREE.Vector3(), miraSuave = new THREE.Vector3(), w = new THREE.Vector3();
let reanudar = true;   // après un plan de cinéma, le regard repart de là où il est
export const forzada = { activa: false };   // pour les captures du test : caméra posée à la main

// Suit le héros. « lejos » : vue d'ensemble fixe, pour voir tout le mur (ou les deux murs du niveau 3).
// incluir : points qui doivent rester à l'écran avec le héros (le pot à prendre, les cartels, le pied du mur…)
// fija : vue fixe { pos, mira, fov } (niveau 2, partie A : la fresque et les quatre places dans la même image)
export function seguir(dt, p, { dist = 5.2, alto = 2.5, lado = 0.6, fov = 50, lejos = false, inmediato = false, incluir = null, cabeza = 1.7, fija = null } = {}) {
  if (forzada.activa) return;
  const cam = patio.camara;
  if (fija) { destino.set(...fija.pos); mira.set(...fija.mira); fov = fija.fov; }
  else if (lejos) { destino.set(0, PATIO.sueloPatio + 1.9, PATIO.camaraZMax - 0.4); mira.set(0, 2.5, PATIO.muroFondo); }
  else if (incluir?.length) fov = encuadrar(destino, mira, cam.aspect, p, incluir, { dist, alto, cabeza });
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
