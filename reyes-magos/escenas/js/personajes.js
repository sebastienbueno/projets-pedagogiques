// Personnages des scènes « Reyes Magos » : chargement des modèles Meshy et gestes
// fabriqués à la main (attente, salut, lancer, joie, marche) sur le squelette posé par Meshy.
// Les gestes sont des fonctions du temps : la même seconde donne toujours la même
// pose, ce qui permet un rendu vidéo image par image.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as clonerSquelette } from 'three/addons/utils/SkeletonUtils.js';

const chargeur = new GLTFLoader();
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
export const lisse = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// Directions visées par les os des bras, personnage tourné vers +z.
// c = côté : -1 pour le bras droit, +1 pour le bras gauche.
const POSES = {
  repos: (c) => ({ bras: V(c * 0.58, -0.8, 0.1), avant: V(c * 0.42, -0.85, 0.3) }),
  salut: (c, phase, ampleur) => ({ bras: V(c * 0.92, -0.3 - 0.35 * (1 - ampleur), 0.2 + 0.25 * (1 - ampleur)), avant: V(c * (0.25 + 0.3 * phase), 0.93, 0.25 + 0.3 * (1 - ampleur)) }),
  elan: (c) => ({ bras: V(c * 0.3, -0.85, -0.42), avant: V(c * 0.25, -0.8, -0.1) }),
  lache: (c) => ({ bras: V(c * 0.4, -0.25, 0.9), avant: V(c * 0.25, 0.25, 0.94) }),
  joie: (c, phase) => ({ bras: V(c * 0.62, 0.72, 0.12), avant: V(c * (0.3 + 0.12 * phase), 0.93, 0.1) }),
};
const melange = (a, b, k) => ({
  bras: a.bras.clone().lerp(b.bras, k).normalize(),
  avant: a.avant.clone().lerp(b.avant, k).normalize(),
});

function normaliser(racine, taille) {
  const boite = new THREE.Box3().setFromObject(racine);
  const k = taille / (boite.max.y - boite.min.y);
  racine.scale.setScalar(k);
  racine.position.set(-k * (boite.min.x + boite.max.x) / 2, -k * boite.min.y, -k * (boite.min.z + boite.max.z) / 2);
  racine.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  return k;
}

export class Personnage {
  constructor(racine, taille) {
    this.objet = new THREE.Group();
    this.corps = new THREE.Group(); // reçoit le rebond de la marche
    this.objet.add(this.corps);
    this.corps.add(racine);
    this.racine = racine;
    normaliser(racine, taille);
    this.os = {};
    this.reposQ = new Map();
    racine.traverse((o) => {
      if (!o.isBone) return;
      this.os[o.name.replace(/^mixamorig[:_]?/, '')] = o;
      this.reposQ.set(o, o.quaternion.clone());
    });
    this.articule = !!this.os.RightArm;
    this.gestes = []; // { type: 'salut' | 'lancer' | 'joie', debut, fin }
    this.torsion = 0; // rotation des avant-bras sur leur axe, pour tourner les paumes vers le corps
    this.ampleurSalut = 1; // 1 = bras haut ; plus bas pour les manches très larges
    this.marche = null; // (t) => intensité de 0 à 1 : rebond du corps et balancement des bras
    this.decalage = 0; // désynchronise la respiration d'un personnage à l'autre
    this.assis = false; // jambes pliées, pour un personnage sur une chaise
    this.tete = null; // (t) => inclinaison de la tête vers le bas, en radians
  }

  // Tourne un os autour d'un axe du monde.
  _tourner(os, axe, angle) {
    const pm = os.parent.getWorldQuaternion(new THREE.Quaternion());
    const r = new THREE.Quaternion().setFromAxisAngle(axe, angle);
    os.quaternion.premultiply(pm).premultiply(r).premultiply(pm.invert());
    os.updateWorldMatrix(false, true);
  }

  // Oriente un os pour que le segment os → enfant pointe dans la direction voulue.
  _viser(os, enfant, direction, q) {
    const a = os.getWorldPosition(new THREE.Vector3());
    const b = enfant.getWorldPosition(new THREE.Vector3());
    const r = new THREE.Quaternion().setFromUnitVectors(b.sub(a).normalize(), direction.clone().applyQuaternion(q));
    const pm = os.parent.getWorldQuaternion(new THREE.Quaternion());
    os.quaternion.premultiply(pm).premultiply(r).premultiply(pm.invert());
    os.updateWorldMatrix(false, true);
  }

  // Pose d'un bras (c = -1 droit, +1 gauche) à l'instant t, selon les gestes programmés.
  _bras(c, t, pas) {
    let pose = POSES.repos(c);
    // Marche : les bras se balancent en opposition.
    pose.bras.z += 0.22 * pas * c; pose.bras.normalize();
    pose.avant.z += 0.25 * pas * c; pose.avant.normalize();
    let penche = 0, detente = 1; // detente : 1 = bras au repos, 0 = geste en cours
    for (const g of this.gestes) {
      if (t < g.debut || t > g.fin) continue;
      const u = t - g.debut, reste = g.fin - t;
      if (g.type === 'salut' && c === -1) {
        const poids = lisse(u / 0.7) * lisse(reste / 0.7);
        pose = melange(pose, POSES.salut(c, Math.sin(u * Math.PI * 2 * 1.1), this.ampleurSalut), poids);
        detente = 1 - poids;
      } else if (g.type === 'lancer' && c === -1) {
        // 0 → 0,7 s : élan vers l'arrière ; 0,7 → 1,0 s : le bras part ; puis retour.
        const elan = lisse(u / 0.7), jet = lisse((u - 0.7) / 0.3), retour = lisse((u - 1.5) / 0.9);
        let p = melange(pose, POSES.elan(c), elan);
        p = melange(p, POSES.lache(c), jet);
        pose = melange(p, pose, retour);
        detente = 1 - elan * (1 - retour);
        penche = 0.12 * jet * (1 - retour) - 0.05 * elan * (1 - jet);
      } else if (g.type === 'ecrire') {
        // Les deux avant-bras posés devant soi ; la main droite trace de petits traits.
        const poids = lisse(u / 0.5) * lisse(reste / 0.5);
        const trait = c < 0 ? Math.sin(u * 9) : 0, plume = c < 0 ? Math.sin(u * 13.7) : 0;
        pose = melange(pose, { bras: V(c * 0.38, -0.8, 0.46), avant: V(-c * 0.38 + 0.13 * trait, -0.2 + 0.03 * plume, 0.9) }, poids);
        detente = Math.min(detente, 1 - poids);
        penche = 0.2 * poids;
      } else if (g.type === 'tendre' && c === -1) {
        const poids = lisse(u / 0.6) * lisse(reste / 0.6);
        pose = melange(pose, { bras: V(c * 0.22, -0.12, 0.95), avant: V(c * 0.08, 0.12, 0.99) }, poids);
        detente = 1 - poids;
        penche = 0.08 * poids;
      } else if (g.type === 'joie') {
        const poids = lisse(u / 0.45) * lisse(reste / 0.6);
        pose = melange(pose, POSES.joie(c, Math.sin(u * Math.PI * 2 * 1.6 + (c > 0 ? 0.6 : 0))), poids);
        detente = Math.min(detente, 1 - poids);
        penche = -0.06 * poids;
      }
    }
    return { pose, penche, detente };
  }

  // Instant où la main lâche les caramelos, pour un lancer commencé à « debut ».
  static instantLacher(debut) { return debut + 0.95; }

  mainDroite() {
    const o = this.os.RightHandMiddle1 || this.os.RightHand;
    return o ? o.getWorldPosition(new THREE.Vector3()) : this.objet.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.2, 0.3));
  }

  poser(t) {
    const tt = t + this.decalage;
    const allure = this.marche ? this.marche(t) : 0;
    const cycle = tt * Math.PI * 2 * 0.95; // un peu moins de deux pas par seconde
    this.corps.position.y = allure * 0.035 * Math.abs(Math.sin(cycle));
    this.corps.rotation.z = allure * 0.025 * Math.sin(cycle);
    if (!this.articule) {
      // Modèle d'un seul bloc (Melchor) : léger balancement de tout le corps.
      this.racine.rotation.set(0.012 * Math.sin(tt * 1.3), 0.07 * Math.sin(tt * 0.5), 0.018 * Math.sin(tt * 0.8));
      return;
    }
    this.reposQ.forEach((q, o) => o.quaternion.copy(q));
    this.objet.updateWorldMatrix(true, true);
    const o = this.os;
    const q = this.objet.getWorldQuaternion(new THREE.Quaternion());
    const ax = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(q);
    const pas = allure * Math.sin(cycle);
    const d = this._bras(-1, t, pas), g = this._bras(1, t, pas);
    const penche = d.penche + g.penche * (d.penche ? 0 : 1);
    // Buste : respiration, balancement, inclinaison pendant un geste.
    const souffle = Math.sin(tt * 1.7);
    this._tourner(o.Spine, ax(0, 0, 1), 0.012 * Math.sin(tt * 0.6));
    this._tourner(o.Spine1, ax(1, 0, 0), 0.012 * souffle + penche);
    this._tourner(o.Neck, ax(0, 1, 0), 0.1 * Math.sin(tt * 0.45));
    this._tourner(o.Head, ax(1, 0, 0), 0.03 * Math.sin(tt * 0.7) - penche * 0.6 + (this.tete ? this.tete(t) : 0));
    if (this.assis) {
      for (const cote of ['Left', 'Right']) {
        this._tourner(o[cote + 'UpLeg'], ax(1, 0, 0), -1.45);
        this._tourner(o[cote + 'Leg'], ax(1, 0, 0), 1.45);
      }
    }
    g.pose.bras.x += 0.03 * souffle; g.pose.bras.normalize();
    this._viser(o.LeftArm, o.LeftForeArm, g.pose.bras, q);
    this._viser(o.LeftForeArm, o.LeftHand, g.pose.avant, q);
    if (this.torsion) this._tourner(o.LeftForeArm, g.pose.avant.clone().applyQuaternion(q), this.torsion * g.detente);
    this._viser(o.RightArm, o.RightForeArm, d.pose.bras, q);
    this._viser(o.RightForeArm, o.RightHand, d.pose.avant, q);
    if (this.torsion) this._tourner(o.RightForeArm, d.pose.avant.clone().applyQuaternion(q), -this.torsion * d.detente);
  }
}

export function chargerPersonnage(url, taille = 1.75) {
  return new Promise((ok, ko) => chargeur.load(url, (g) => ok(new Personnage(g.scene, taille)), undefined, ko));
}

// Charge un modèle une seule fois et renvoie une fabrique de copies indépendantes (pour une foule).
// teinte(couleur) recolore le manteau : `manteau` vaut 'rouge' (niña) ou 'bleu' (niño), la couleur
// d'origine du manteau, repérée dans la texture ; le visage et le bonnet ne changent pas.
export function chargerFabrique(url, manteau) {
  return new Promise((ok, ko) => chargeur.load(url, (g) => ok((taille, couleur) => {
    const copie = clonerSquelette(g.scene);
    if (couleur !== undefined) copie.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      const teinte = { value: new THREE.Color(couleur) };
      o.material.onBeforeCompile = (sh) => {
        sh.uniforms.uTeinte = teinte;
        sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          { vec3 c = diffuseColor.rgb;
            ${manteau === 'rouge'
              ? 'float m = smoothstep(1.5, 2.1, c.r / max(c.g, 0.02)); float l = c.r * 1.5;'
              : 'float m = smoothstep(1.1, 1.45, c.b / max(c.r, 0.02)); float l = c.b * 4.2;'}
            diffuseColor.rgb = mix(c, uTeinte * l, m); }`).replace('void main() {', 'uniform vec3 uTeinte;\nvoid main() {');
      };
      o.material.customProgramCacheKey = () => 'teinte-' + manteau;
    });
    return new Personnage(copie, taille);
  }), undefined, ko));
}

// Chameau : modèle sans squelette. Les pattes sont animées en déplaçant directement
// les points du maillage situés sous le ventre, patte par patte.
export class Chameau {
  constructor(racine, taille) {
    this.objet = new THREE.Group();
    this.corps = new THREE.Group();
    this.objet.add(this.corps);
    this.corps.add(racine);
    normaliser(racine, taille);
    this.marche = null;
    this.decalage = 0;
    this.maillages = [];
    racine.traverse((o) => { if (o.isMesh) this.maillages.push(o); });
    const m = this.maillages[0];
    const pos = m.geometry.attributes.position;
    this.base = pos.array.slice();
    m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox;
    const haut = b.max.y - b.min.y;
    this.yHanche = b.min.y + haut * 0.47; // ligne du ventre
    this.yGenou = b.min.y + haut * 0.2;
    // Position des quatre pattes : moyenne des points bas, à l'avant et à l'arrière.
    const z = [[0, 0], [0, 0]];
    for (let i = 0; i < pos.count; i++) {
      if (this.base[i * 3 + 1] > b.min.y + haut * 0.12) continue;
      const k = this.base[i * 3 + 2] > 0 ? 1 : 0; z[k][0] += this.base[i * 3 + 2]; z[k][1]++;
    }
    this.zPattes = [z[0][0] / z[0][1], z[1][0] / z[1][1]];
    this.portee = (b.max.z - b.min.z) * 0.17;
  }

  poser(t) {
    const tt = t + this.decalage;
    const allure = this.marche ? this.marche(t) : 0;
    const cycle = tt * Math.PI * 2 * 0.8;
    this.corps.position.y = allure * 0.03 * Math.abs(Math.sin(cycle));
    this.corps.rotation.x = allure * 0.02 * Math.sin(cycle * 2);
    const m = this.maillages[0], pos = m.geometry.attributes.position, a = pos.array, base = this.base;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
      if (y > this.yHanche) continue;
      const k = z > 0 ? 1 : 0;
      const zp = this.zPattes[k];
      if (Math.abs(z - zp) > this.portee * 1.6) continue;
      // L'amble du chameau : les deux pattes d'un même côté avancent ensemble.
      const phase = cycle + (x > 0 ? 0 : Math.PI) + (k ? 0.5 : 0);
      const poids = lisse((this.yHanche - y) / (this.yHanche - this.yGenou) * 0.9);
      const angle = allure * 0.3 * Math.sin(phase) * poids;
      const dy = y - this.yHanche, dz = z - zp, c = Math.cos(angle), s = Math.sin(angle);
      a[i * 3 + 1] = this.yHanche + dy * c - dz * s;
      a[i * 3 + 2] = zp + dy * s + dz * c;
    }
    pos.needsUpdate = true;
  }
}

// Objet sans animation (carroza, buzón, bureau) : mis à la taille voulue, posé au sol.
export function chargerObjet(url, taille) {
  return new Promise((ok, ko) => chargeur.load(url, (g) => {
    const groupe = new THREE.Group(); groupe.add(g.scene); normaliser(g.scene, taille); ok(groupe);
  }, undefined, ko));
}

export function chargerChameau(url, taille = 2.35) {
  return new Promise((ok, ko) => chargeur.load(url, (g) => ok(new Chameau(g.scene, taille)), undefined, ko));
}
