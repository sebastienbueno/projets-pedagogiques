// Éléments communs aux scènes de la cabalgata : la rue, les carrozas, les caramelos.
import * as THREE from 'three';
import { directionCiel, alea } from './base.js';
import { Personnage, chargerFabrique } from './personajes.js';
import { creerGuirlande } from './objetos.js';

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

// Une foule d'enfants le long du trajet : copies allégées du niño et de la niña, de tailles et de
// manteaux variés. places : [[x, z], …]. Renvoie { membres, animer(t, cible, debutJoie) }.
const MANTEAUX = [0x8a1c2b, 0x1f3c88, 0xd9a21b, 0x2a9d8f, 0x5b3a8c, 0xc65a1e, 0x2f6b3a, 0xb8456b, 0x4a5568, 0xe8dcc0];
export async function creerFoule(scene, places, graine = 1) {
  const [nino, nina] = await Promise.all([
    chargerFabrique('assets/modelos/nino-foule.glb', 'bleu'), chargerFabrique('assets/modelos/nina-foule.glb', 'rouge'),
  ]);
  const hasard = alea(graine * 104729 + 7);
  const membres = places.map(([x, z], i) => {
    const fille = hasard() < 0.5;
    const e = (fille ? nina : nino)(1.02 + 0.42 * hasard(), MANTEAUX[Math.floor(hasard() * MANTEAUX.length)]);
    e.objet.position.set(x, SOL_RUE, z);
    e.decalage = hasard() * 6;
    e.phase = hasard() * 6; e.elan = 0.03 + 0.06 * hasard(); e.retard = hasard() * 1.6; e.salue = hasard() < 0.3;
    if (z < -12) e.objet.traverse((o) => { if (o.isMesh) o.castShadow = false; }); // les lointains n'ont pas d'ombre portée
    scene.add(e.objet);
    return e;
  });
  return {
    membres,
    // Chacun regarde la cible (un Vector3), puis acclame à partir de debutJoie, à son rythme.
    animer(t, cible, debutJoie) {
      for (const e of membres) {
        if (!e.gestes.length) e.gestes = [{ type: e.salue ? 'salut' : 'joie', debut: debutJoie + e.retard, fin: 1e9 }];
        const p = e.objet.position;
        e.objet.rotation.y = Math.atan2(cible.x - p.x, cible.z - p.z);
        const u = t - (debutJoie + e.retard);
        p.y = SOL_RUE + (u > 0 && !e.salue ? e.elan * Math.abs(Math.sin(u * 4.4 + e.phase)) : 0);
        e.poser(t);
      }
    },
  };
}

// La chaussée de la longue rue : son axe et sa demi-largeur. La cabalgata roule au centre,
// la foule se tient sur les trottoirs, de part et d'autre.
export const AXE_RUE = -0.2, DEMI_CHAUSSEE = 2.1;
// Places de la foule : deux rangs serrés par trottoir, de zProche jusqu'au fond de la rue.
export function rangsTrottoirs(zProche = -3.6, zFond = -30, pas = 1.05) {
  const places = [];
  for (let z = zProche, i = 0; z > zFond; z -= pas, i++) {
    const recul = 0.42 * (i % 2);
    places.push([AXE_RUE - DEMI_CHAUSSEE - recul, z - 0.3 * (i % 3)], [AXE_RUE + DEMI_CHAUSSEE + recul, z - 0.55]);
  }
  return places;
}
// Guirlandes tendues en travers de la rue, de plus en plus loin : elles creusent la perspective.
export function tendreGuirlandes(scene, zs = [-7, -12, -17.5, -23.5, -30]) {
  const liste = zs.map((z, i) => {
    const g = creerGuirlande(new THREE.Vector3(AXE_RUE - 2.7, SOL_RUE + 5.0, z), new THREE.Vector3(AXE_RUE + 2.7, SOL_RUE + 5.0, z), 16, 0.5, 11 + i);
    scene.add(g); return g;
  });
  return (t) => liste.forEach((g) => g.userData.scintiller(t));
}
