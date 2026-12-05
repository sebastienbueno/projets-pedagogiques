// Objets simples fabriqués en code : cadeaux, souliers, guirlandes, terrasse, étincelles.
import * as THREE from 'three';
import { alea } from './base.js';

const mat = (couleur, opts = {}) => new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.6, ...opts });
const ombre = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

// Cadeau : une boîte, un ruban en croix et un nœud.
export function creerCadeau(l, h, p, couleur, ruban = 0xf4d58d) {
  const g = new THREE.Group();
  const boite = ombre(new THREE.Mesh(new THREE.BoxGeometry(l, h, p), mat(couleur, { roughness: 0.45 })));
  boite.position.y = h / 2; g.add(boite);
  const mr = mat(ruban, { roughness: 0.3, metalness: 0.35 });
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(l * 1.02, h * 1.02, p * 0.16), mr); r1.position.y = h / 2;
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(l * 0.16, h * 1.02, p * 1.02), mr); r2.position.y = h / 2;
  g.add(r1, r2);
  for (const s of [-1, 1]) {
    const boucle = new THREE.Mesh(new THREE.TorusGeometry(Math.min(l, p) * 0.16, Math.min(l, p) * 0.045, 8, 16), mr);
    boucle.position.set(s * Math.min(l, p) * 0.14, h + Math.min(l, p) * 0.1, 0); boucle.rotation.set(0, 0, s * 0.9);
    g.add(boucle);
  }
  return g;
}

// Paire de souliers d'enfant, pointe vers +z.
export function creerSouliers(couleur = 0x6b3f2a) {
  const g = new THREE.Group();
  const m = mat(couleur, { roughness: 0.5 });
  for (const s of [-1, 1]) {
    const soulier = new THREE.Group();
    const semelle = ombre(new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.13, 4, 12), mat(0x2a1a12)));
    semelle.rotation.x = Math.PI / 2; semelle.scale.y = 1; semelle.position.y = 0.02; semelle.scale.set(1, 1, 0.45);
    const pointe = ombre(new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 12), m));
    pointe.scale.set(1, 0.75, 1.35); pointe.position.set(0, 0.05, 0.06);
    const talon = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.045, 0.09, 16, 1, true), new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.5, side: THREE.DoubleSide })));
    talon.position.set(0, 0.075, -0.045);
    soulier.add(semelle, pointe, talon);
    soulier.position.x = s * 0.06; soulier.rotation.y = s * -0.12;
    g.add(soulier);
  }
  return g;
}

// Guirlande lumineuse entre deux points, avec une légère courbe.
export function creerGuirlande(a, b, nombre = 14, fleche = 0.25, graine = 3) {
  const g = new THREE.Group();
  const hasard = alea(graine);
  const teintes = [0xffd27a, 0xffe9b8, 0xffb65c];
  const pts = [];
  for (let i = 0; i <= nombre; i++) {
    const k = i / nombre;
    const p = a.clone().lerp(b, k); p.y -= fleche * 4 * k * (1 - k);
    pts.push(p);
    if (i === 0 || i === nombre) continue;
    const c = new THREE.Color(teintes[i % teintes.length]).multiplyScalar(3.2);
    const ampoule = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: c }));
    ampoule.position.copy(p); ampoule.position.y -= 0.04;
    ampoule.userData.phase = hasard() * 6.28;
    ampoule.userData.base = c.clone();
    g.add(ampoule);
  }
  const fil = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x1a1208 }));
  g.add(fil);
  g.userData.scintiller = (t) => g.children.forEach((o) => { if (o.userData.base) o.material.color.copy(o.userData.base).multiplyScalar(0.85 + 0.15 * Math.sin(t * 2.4 + o.userData.phase)); });
  return g;
}

// Étincelles dorées qui jaillissent d'un point à un instant donné.
export function creerEtincelles(origine, instant, nombre = 26, graine = 5, rayon = 0.5) {
  const hasard = alea(graine);
  const g = new THREE.Group();
  const geo = new THREE.OctahedronGeometry(0.014, 0);
  for (let i = 0; i < nombre; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2a0).multiplyScalar(3), transparent: true }));
    const th = hasard() * 6.28, ph = hasard() * 1.2;
    m.userData.v = new THREE.Vector3(Math.cos(th) * Math.sin(ph + 0.3), Math.cos(ph) * 1.4, Math.sin(th) * Math.sin(ph + 0.3)).multiplyScalar(rayon * (0.6 + hasard()));
    m.userData.r = hasard() * 10;
    g.add(m);
  }
  g.userData.animer = (t) => {
    const u = t - instant;
    g.visible = u >= 0 && u < 1.3;
    if (!g.visible) return;
    for (const m of g.children) {
      m.position.copy(origine).addScaledVector(m.userData.v, 1 - Math.exp(-u * 2.6));
      m.position.y -= 0.25 * u * u;
      m.rotation.set(m.userData.r + u * 6, u * 5, 0);
      m.material.opacity = Math.max(0, 1 - u / 1.3);
      m.scale.setScalar(1 + 1.5 * Math.max(0, 0.3 - u));
    }
  };
  return g;
}

// Apparition « rebond » : 0 avant l'instant, puis dépasse légèrement 1 et se pose.
export function rebond(t, instant, duree = 0.5) {
  const u = (t - instant) / duree;
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const c = 1.70158 * 1.4;
  return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);
}

// Terrasse de toit avec parapet : premier plan des scènes d'extérieur.
export function creerTerrasse(longueur = 30, profondeur = 7, hauteurParapet = 0.55) {
  const g = new THREE.Group();
  const dalle = new THREE.Mesh(new THREE.BoxGeometry(longueur, 0.4, profondeur), mat(0x5a3a2c, { roughness: 0.95 }));
  dalle.position.y = -0.2; dalle.receiveShadow = true; g.add(dalle);
  const mur = ombre(new THREE.Mesh(new THREE.BoxGeometry(longueur, hauteurParapet, 0.28), mat(0xb8875a, { roughness: 0.9 })));
  mur.position.set(0, hauteurParapet / 2, profondeur / 2 - 0.14); g.add(mur);
  const couvre = ombre(new THREE.Mesh(new THREE.BoxGeometry(longueur, 0.07, 0.4), mat(0x7a3324, { roughness: 0.8 })));
  couvre.position.set(0, hauteurParapet + 0.035, profondeur / 2 - 0.14); g.add(couvre);
  return g;
}
