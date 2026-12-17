// Le pinceau (brocha.glb, un seul exemplaire dans la scène) tenu au doigt : sa pointe suit le doigt sur un plan du patio
// (le mur d'une fresque, la plaque d'un pupitre). Et le rayon qui part du doigt.
import * as THREE from 'three';
import { crear, recursos } from './cargador.js';
import { patio } from './escena.js';

const lienzo = document.getElementById('lienzo'), rayo = new THREE.Ray(), ndc = new THREE.Vector3();
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion();

// Le point du plan (passant par « origen », de normale N) qui est sous le doigt ; null si le plan est de dos ou derrière
export function bajoElDedo(e, origen, N, destino = new THREE.Vector3()) {
  const r = lienzo.getBoundingClientRect(), cam = patio.camara;
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1), 0.5).unproject(cam);
  rayo.origin.copy(cam.position); rayo.direction.copy(ndc).sub(cam.position).normalize();
  const den = rayo.direction.dot(N); if (den > -1e-4) return null;
  const t = a.copy(origen).sub(rayo.origin).dot(N) / den; if (t <= 0) return null;
  return destino.copy(rayo.origin).addScaledVector(rayo.direction, t);
}
// Position du doigt en pixels du canvas (comme aPantalla)
export const enLienzo = (e) => { const r = lienzo.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

export function crearPincel(mundo) {
  const modelo = crear('brocha'), k = modelo.userData.raiz.scale.x, M = recursos.manifiesto.modelos['brocha.glb'];
  // le modèle est couché le long de z, les poils du côté des z positifs : on le tient par la pointe des poils
  modelo.position.set(0, M.bbox_min[1] * k, -M.bbox_max[2] * k);
  const g = new THREE.Group(); g.add(modelo); g.visible = false; mundo.add(g);
  const destino = { p: new THREE.Vector3(), q: new THREE.Quaternion(), e: 1 }; let puesto = false;
  return {
    g, largo: (M.bbox_max[2] - M.bbox_min[2]) * k,
    // punta : où va la pointe ; U, V, N : la droite, le haut et la normale du plan ; giro : le manche penche de cet angle dans le plan
    // (0 : poils vers le haut) ; inclina : le manche se décolle du plan ; escala : taille ; seco : sans transition
    poner(punta, U, V, N, { giro = 0, inclina = 0.35, escala = 1, seco = false } = {}) {
      const cg = Math.cos(giro), sg = Math.sin(giro), ci = Math.cos(inclina), si = Math.sin(inclina);
      a.copy(U).multiplyScalar(cg).addScaledVector(V, -sg);                       // la largeur des poils
      b.copy(V).multiplyScalar(cg).addScaledVector(U, sg);                        // le haut du pinceau, dans le plan
      c.copy(b).multiplyScalar(ci).addScaledVector(N, -si);                       // vers où pointent les poils
      b.multiplyScalar(-si).addScaledVector(N, -ci);                              // le plat du pinceau
      destino.q.setFromRotationMatrix(m.makeBasis(a, b, c)); destino.p.copy(punta); destino.e = escala;
      if (seco || !puesto) { g.position.copy(destino.p); g.quaternion.copy(destino.q); g.scale.setScalar(escala); puesto = true; }
      g.visible = true;
    },
    ocultar() { g.visible = false; puesto = false; },
    avanzar(dt) {
      if (!g.visible) return;
      const f = Math.min(1, dt * 22);
      g.position.lerp(destino.p, f); g.quaternion.slerp(destino.q, f); g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, destino.e, f));
    },
    quitar() { mundo.remove(g); },
  };
}
