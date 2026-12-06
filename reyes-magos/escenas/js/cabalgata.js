// Éléments communs aux scènes de la cabalgata : la rue, les carrozas, les caramelos.
import * as THREE from 'three';
import { directionCiel, alea } from './base.js';
import { Personnage } from './personajes.js';

export const SOL_RUE = -1.6; // la caméra du décor est à hauteur d'adulte

// Installe le décor de rue, tourné pour regarder vers le point (px, py) de l'image panoramique.
// Par défaut, la longue rue droite du panorama, vue dans son axe : elle fuit vers le fond (−z).
export function installerRue(scene, ciel, px = 572, py = 470) {
  scene.background = ciel; scene.environment = ciel; scene.environmentIntensity = 1.5;
  const d = directionCiel(px, py);
  const lacet = Math.atan2(d.x, -d.z);
  scene.backgroundRotation.y = lacet; scene.environmentRotation.y = lacet;
  // Brume de nuit : les carrozas lointaines se fondent dans la rue (perspective aérienne).
  scene.fog = new THREE.Fog(0x2a2233, 14, 85);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ opacity: 0.45 }));
  sol.rotation.x = -Math.PI / 2; sol.position.y = SOL_RUE; sol.receiveShadow = true; scene.add(sol);
  const cle = new THREE.DirectionalLight(0xffcf8a, 3.0); cle.position.set(4, 9, 6); cle.target.position.set(0, SOL_RUE + 1, -12);
  cle.castShadow = true; cle.shadow.mapSize.set(4096, 4096); cle.shadow.bias = -0.0004; cle.shadow.normalBias = 0.03;
  Object.assign(cle.shadow.camera, { left: -12, right: 12, top: 26, bottom: -10, near: 0.5, far: 70 });
  const face = new THREE.DirectionalLight(0xffe6c4, 1.3); face.position.set(-2, 2, 6);
  const contre = new THREE.DirectionalLight(0x7f9bff, 1.4); contre.position.set(-5, 5, -14);
  scene.add(cle, cle.target, face, contre);
}

// Une carroza et son Roi, debout sur le plateau.
export class Char {
  constructor(carroza, roi, { avance = -1.0, plateau = 1.12, face = 0 } = {}) {
    this.objet = new THREE.Group();
    this.caisse = new THREE.Group(); // reçoit le léger roulis
    this.objet.add(this.caisse);
    this.caisse.add(carroza);
    this.roi = roi;
    roi.objet.position.set(avance, plateau, 0);
    roi.objet.rotation.y = face;
    this.caisse.add(roi.objet);
    this.decalage = 0;
  }
  poser(t) {
    const tt = t + this.decalage;
    this.caisse.rotation.z = 0.008 * Math.sin(tt * 2.3);
    this.caisse.position.y = 0.012 * Math.sin(tt * 4.1);
    this.roi.poser(t);
  }
}

// Caramelos : poignées lancées depuis la main d'un Roi, qui retombent et restent au sol.
const TEINTES = [0xe63946, 0xf4d58d, 0x2a9d8f, 0xf2ead8, 0xf28482, 0x4f7cff];
const geoBonbon = new THREE.CapsuleGeometry(0.042, 0.07, 3, 8);
export class Caramelos {
  constructor(scene, replacer) {
    this.scene = scene; this.liste = []; this.replacer = replacer; // replacer(t) : remet toute la scène à l'instant t
  }
  // cible : point vers lequel part la poignée ; debut : début du geste de lancer.
  poignee(roi, debut, cible, nombre = 12, graine = 1) {
    const hasard = alea(graine * 7919 + 13);
    const t0 = Personnage.instantLacher(debut);
    for (let i = 0; i < nombre; i++) {
      const m = new THREE.Mesh(geoBonbon, new THREE.MeshStandardMaterial({ color: TEINTES[i % TEINTES.length], roughness: 0.35 }));
      m.castShadow = true; m.visible = false; this.scene.add(m);
      this.liste.push({ m, roi, t0, cible, vol: 1.0 + 0.5 * hasard(), ecart: new THREE.Vector3((hasard() - 0.5) * 2.4, 0, (hasard() - 0.5) * 1.6), rot: new THREE.Vector3(hasard() * 9, hasard() * 9, hasard() * 9), origine: null });
    }
  }
  animer(t) {
    for (const b of this.liste) {
      const u = t - b.t0;
      if (u < 0) { b.m.visible = false; continue; }
      if (!b.origine) { this.replacer(b.t0); this.scene.updateMatrixWorld(true); b.origine = b.roi.mainDroite(); this.replacer(t); }
      const arrivee = b.cible.clone().add(b.ecart); arrivee.y = SOL_RUE + 0.03;
      const k = Math.min(1, u / b.vol);
      b.m.visible = true;
      b.m.position.lerpVectors(b.origine, arrivee, k);
      b.m.position.y += 4.9 * b.vol * b.vol * k * (1 - k); // cloche de la trajectoire
      const tourne = Math.min(u, b.vol);
      b.m.rotation.set(b.rot.x * tourne, b.rot.y * tourne, b.rot.z * tourne);
    }
  }
}

// Feuille de calendrier (élément HTML) : apparition en rebond, disparition en fondu.
export function creerCalendrier(cadre, jour) {
  const c = document.createElement('div'); c.className = 'calendrier';
  c.innerHTML = `<div class="mois">ENERO</div><div class="jour">${jour}</div>`;
  cadre.append(c);
  return c;
}
