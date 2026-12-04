// Personnages des scènes « Reyes Magos » : chargement des modèles Meshy et gestes
// fabriqués à la main (attente, salut, lancer) sur le squelette posé par Meshy.
// Les gestes sont des fonctions du temps : la même seconde donne toujours la même
// pose, ce qui permet un rendu vidéo image par image.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const chargeur = new GLTFLoader();
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const lisse = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// Directions visées par les os des bras, personnage tourné vers +z.
// c = côté : -1 pour le bras droit, +1 pour le bras gauche.
const POSES = {
  repos: (c) => ({ bras: V(c * 0.58, -0.8, 0.1), avant: V(c * 0.42, -0.85, 0.3) }),
  salut: (c, phase) => ({ bras: V(c * 0.92, -0.3, 0.2), avant: V(c * (0.25 + 0.3 * phase), 0.93, 0.25) }),
  elan: (c) => ({ bras: V(c * 0.3, -0.85, -0.42), avant: V(c * 0.25, -0.8, -0.1) }),
  lache: (c) => ({ bras: V(c * 0.35, 0.05, 0.93), avant: V(c * 0.2, 0.5, 0.85) }),
};
const melange = (a, b, k) => ({
  bras: a.bras.clone().lerp(b.bras, k).normalize(),
  avant: a.avant.clone().lerp(b.avant, k).normalize(),
});

export class Personnage {
  constructor(racine, taille) {
    this.objet = new THREE.Group();
    this.objet.add(racine);
    // Mise à l'échelle et pieds au sol.
    const boite = new THREE.Box3().setFromObject(racine);
    const k = taille / (boite.max.y - boite.min.y);
    racine.scale.setScalar(k);
    racine.position.set(-k * (boite.min.x + boite.max.x) / 2, -k * boite.min.y, -k * (boite.min.z + boite.max.z) / 2);
    racine.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    this.os = {};
    this.reposQ = new Map();
    racine.traverse((o) => {
      if (!o.isBone) return;
      this.os[o.name.replace(/^mixamorig[:_]?/, '')] = o;
      this.reposQ.set(o, o.quaternion.clone());
    });
    this.articule = !!this.os.RightArm;
    this.gestes = []; // { type: 'salut' | 'lancer', debut, fin } — bras droit
    this.torsion = 0; // rotation des avant-bras sur leur axe, pour tourner les paumes vers le corps
    this.decalage = 0; // désynchronise la respiration d'un personnage à l'autre
  }

  // Tourne un os autour d'un axe du monde.
  _tourner(os, axe, angle) {
    const pm = os.parent.getWorldQuaternion(new THREE.Quaternion());
    const r = new THREE.Quaternion().setFromAxisAngle(axe, angle);
    os.quaternion.premultiply(pm).premultiply(r).premultiply(pm.invert());
    os.updateWorldMatrix(false, true);
  }

  // Oriente un os pour que le segment os → enfant pointe dans la direction voulue.
  _viser(os, enfant, direction) {
    const a = os.getWorldPosition(new THREE.Vector3());
    const b = enfant.getWorldPosition(new THREE.Vector3());
    const local = direction.clone().applyQuaternion(this.objet.getWorldQuaternion(new THREE.Quaternion()));
    const r = new THREE.Quaternion().setFromUnitVectors(b.sub(a).normalize(), local);
    const pm = os.parent.getWorldQuaternion(new THREE.Quaternion());
    os.quaternion.premultiply(pm).premultiply(r).premultiply(pm.invert());
    os.updateWorldMatrix(false, true);
  }

  // Pose du bras droit à l'instant t, selon les gestes programmés.
  _brasDroit(t) {
    let pose = POSES.repos(-1);
    let penche = 0;
    let detente = 1; // 1 = bras au repos (torsion complète), 0 = geste en cours
    for (const g of this.gestes) {
      if (t < g.debut || t > g.fin) continue;
      const u = t - g.debut, reste = g.fin - t;
      if (g.type === 'salut') {
        const poids = lisse(u / 0.7) * lisse(reste / 0.7);
        pose = melange(pose, POSES.salut(-1, Math.sin(u * Math.PI * 2 * 1.1)), poids);
        detente = 1 - poids;
      } else if (g.type === 'lancer') {
        // 0 → 0,7 s : élan vers l'arrière ; 0,7 → 1,0 s : le bras part ; puis retour.
        const elan = lisse(u / 0.7), jet = lisse((u - 0.7) / 0.3), retour = lisse((u - 1.5) / 0.9);
        let p = melange(pose, POSES.elan(-1), elan);
        p = melange(p, POSES.lache(-1), jet);
        pose = melange(p, pose, retour);
        detente = 1 - elan * (1 - retour);
        penche = 0.12 * jet * (1 - retour) - 0.05 * elan * (1 - jet);
      }
    }
    pose.detente = detente;
    return { pose, penche };
  }

  // Instant où la main lâche les caramelos, pour un lancer commencé à « debut ».
  static instantLacher(debut) { return debut + 0.95; }

  mainDroite() {
    const o = this.os.RightHandMiddle1 || this.os.RightHand;
    return o ? o.getWorldPosition(new THREE.Vector3()) : this.objet.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.2, 0.3));
  }

  poser(t) {
    const tt = t + this.decalage;
    if (!this.articule) {
      // Modèle d'un seul bloc (Melchor) : léger balancement de tout le corps.
      this.objet.children[0].rotation.set(0.012 * Math.sin(tt * 1.3), 0.07 * Math.sin(tt * 0.5), 0.018 * Math.sin(tt * 0.8));
      return;
    }
    this.reposQ.forEach((q, o) => o.quaternion.copy(q));
    this.objet.updateWorldMatrix(true, true);
    const o = this.os;
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    const q = this.objet.getWorldQuaternion(new THREE.Quaternion());
    const ax = (v) => v.clone().applyQuaternion(q);
    const { pose, penche } = this._brasDroit(t);
    // Buste : respiration, balancement, inclinaison pendant le lancer.
    const souffle = Math.sin(tt * 1.7);
    this._tourner(o.Spine, ax(Z), 0.012 * Math.sin(tt * 0.6));
    this._tourner(o.Spine1, ax(X), 0.012 * souffle + penche);
    this._tourner(o.Neck, ax(Y), 0.1 * Math.sin(tt * 0.45));
    this._tourner(o.Head, ax(X), 0.03 * Math.sin(tt * 0.7) - penche * 0.6);
    // Bras gauche : repos, avec un très léger mouvement.
    const g = POSES.repos(1);
    g.bras.x += 0.03 * souffle; g.bras.normalize();
    this._viser(o.LeftArm, o.LeftForeArm, g.bras);
    this._viser(o.LeftForeArm, o.LeftHand, g.avant);
    if (this.torsion) this._tourner(o.LeftForeArm, ax(g.avant), this.torsion);
    // Bras droit : selon le geste en cours.
    this._viser(o.RightArm, o.RightForeArm, pose.bras);
    this._viser(o.RightForeArm, o.RightHand, pose.avant);
    if (this.torsion) this._tourner(o.RightForeArm, ax(pose.avant), -this.torsion * pose.detente);
  }
}

export function chargerPersonnage(url, taille = 1.75) {
  return new Promise((ok, ko) => chargeur.load(url, (g) => ok(new Personnage(g.scene, taille)), undefined, ko));
}
