// Le lancer de peinture (niveau 3). La manette déplace un anneau, la mire, sur le mur ; le bouton Acción lance la boule de
// la main du héros jusqu'à la mire, en cloche. Un pointillé montre la trajectoire. Ce sont des marqueurs en aplat, comme les
// anneaux au sol.
// Ils sont tracés après le monde 3D (transparents, renderOrder 5) : vu de loin, le monde 3D fusionne ses points en gros
// points flous qui, tracés après eux, les voilaient par moments (la mire semblait transparente). Les personnages et les
// objets, opaques, restent devant eux par le test de profondeur.
import * as THREE from 'three';
import { patio } from './escena.js';
import { crear } from './cargador.js';

const OCRE = 0xD9962B, HUMO = 0x261D18, ORDEN = 5;
const material = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
function disco(radio, borde) {
  const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.CircleGeometry(radio, 20), material(OCRE));
  const b = new THREE.Mesh(new THREE.CircleGeometry(radio + borde, 20), material(HUMO));
  b.position.z = -0.002; a.renderOrder = b.renderOrder = ORDEN; g.add(b, a);
  return g;
}

// Le point de la cloche à l'instant s (0 à 1) entre a et b : la ligne droite, plus une bosse
const bosse = (a, b) => 0.6 + 0.22 * a.distanceTo(b);
export function curva(a, b, s, destino = new THREE.Vector3()) {
  return destino.lerpVectors(a, b, s).setY(a.y + (b.y - a.y) * s + 4 * bosse(a, b) * s * (1 - s));
}

// escala : la taille des marqueurs (le grand mur est vu de loin)
export function crearLanzador(mundo, escala = 1) {
  // La boule de peinture : le chiffon noué trempé d'ocre (bola_pintura.glb), centré sur son origine ; il tourne en vol
  const bola = crear('bola_pintura'); bola.userData.raiz.position.y = 0; bola.visible = false; mundo.add(bola);
  const N = 16, puntos = Array.from({ length: N }, () => { const p = disco(0.065 * escala, 0.02 * escala); p.visible = false; mundo.add(p); return p; });
  // La mire : un anneau ocre à liseré sombre, avec une croix au centre tant qu'elle n'est sur aucune cible
  const diana = new THREE.Group();
  const aro = new THREE.Mesh(new THREE.RingGeometry(0.3 * escala, 0.4 * escala, 40), material(OCRE));
  const filo = new THREE.Mesh(new THREE.RingGeometry(0.275 * escala, 0.425 * escala, 40), material(HUMO));
  const cruz = [0, 1].map((i) => new THREE.Mesh(new THREE.PlaneGeometry((i ? 0.05 : 0.3) * escala, (i ? 0.3 : 0.05) * escala), material(HUMO)));
  filo.position.z = -0.002; aro.renderOrder = filo.renderOrder = ORDEN; cruz.forEach((m) => { m.renderOrder = ORDEN; });
  diana.add(filo, aro, ...cruz); diana.visible = false; mundo.add(diana);
  const gotas = new Set(), v = new THREE.Vector3(); let t = 0;
  const deCara = (o) => o.quaternion.copy(patio.camara.quaternion);

  return {
    bola, diana,
    // La boule dans la main (p : position de la main)
    enMano(p) { bola.visible = true; bola.scale.setScalar(0.7); bola.position.copy(p); bola.rotation.set(0.4, 0.6, 0); },
    // La mire en « hasta » ; avec « desde », le pointillé de la main jusqu'à elle. enBlanco : elle est sur une cible.
    apuntar(desde, hasta, enBlanco) {
      t += 0.016;
      puntos.forEach((p, i) => {
        p.visible = !!desde;
        if (desde) { curva(desde, hasta, (i + 1) / (N + 2), p.position); deCara(p); }
      });
      diana.visible = true; diana.position.copy(hasta); diana.position.z += 0.05; deCara(diana);
      diana.scale.setScalar(enBlanco ? 1.2 + 0.1 * Math.sin(t * 9) : 1);
      cruz.forEach((m) => { m.visible = !enBlanco; });
    },
    ocultar(todo = true) { puntos.forEach((p) => { p.visible = false; }); diana.visible = false; if (todo) bola.visible = false; },
    // La boule vole de « desde » à « hasta » (un point, ou une fonction qui le donne : une cible qui bouge).
    // vel : en m/s ; rapido() : vrai pour abréger. Renvoie une promesse du point atteint.
    lanzar(desde, hasta, cada, rapido = () => false, vel = 14) {
      const a = desde.clone(), b = () => (typeof hasta === 'function' ? hasta() : hasta);
      const dur = Math.max(0.35, a.distanceTo(b()) / vel);
      return new Promise((fin) => {
        let s = 0; bola.visible = true; bola.scale.setScalar(1.35);
        const q = cada((dt) => {
          s = rapido() ? 1 : Math.min(1, s + dt / dur);
          curva(a, b(), s, bola.position); bola.rotation.x -= 11 * dt; bola.rotation.z += 3 * dt;
          if (s >= 1) { q(); bola.visible = false; fin(v.copy(b())); }
        });
      });
    },
    // Éclaboussure : des gouttes ocre partent du point d'impact et retombent
    salpicar(p, n = 12) {
      for (let i = 0; i < n; i++) {
        const g = disco((0.07 + Math.random() * 0.1) * escala, 0.025 * escala); g.position.copy(p); g.position.z += 0.06; mundo.add(g);
        gotas.add({ g, v: new THREE.Vector3((Math.random() - 0.5) * 4.6, 0.8 + Math.random() * 3.2, 0.3 + Math.random() * 1.2), t: 0 });
      }
    },
    avanzar(dt) {
      for (const k of gotas) {
        k.t += dt; k.v.y -= 9.8 * dt; k.g.position.addScaledVector(k.v, dt); deCara(k.g);
        k.g.scale.setScalar(Math.max(0.01, 1 - k.t / 0.8));
        if (k.t > 0.8) { mundo.remove(k.g); gotas.delete(k); }
      }
    },
    quitar() { for (const k of gotas) mundo.remove(k.g); gotas.clear(); mundo.remove(bola, diana, ...puntos); },
  };
}
