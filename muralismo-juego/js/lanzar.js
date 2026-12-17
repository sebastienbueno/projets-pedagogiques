// Le lancer de peinture. La boule part de la main du héros vers le fond du patio (−Z), en cloche : où il se place, c'est là
// qu'elle tombe. De près elle arrive haut sur le mur, de loin elle arrive bas ; devant un pilier, elle s'y écrase.
// Le pointillé de la trajectoire et l'anneau du point d'impact sont des marqueurs en aplat, comme les anneaux au sol.
import * as THREE from 'three';
import { patio } from './escena.js';
import { PATIO } from './patio.js';
import { crear } from './cargador.js';

// Hauteur de la boule à la distance d : mano + tan·d − k·d² ; vel : vitesse vers le mur (m/s).
// Patio : sommet à 3,64 m, la boule passe sous les arcs. Grand mur : sommet à 7,2 m, à 6,1 m du héros ; reculer d'un mètre
// fait descendre l'impact d'environ un mètre, du haut des fresques (6,8 m, à 7,7 m du mur) à leur pied (0,5 m, à 12,8 m).
export const TIROS = { patio: { mano: 1.6, tan: 0.839, k: 0.0864, vel: 9.5 }, muro: { mano: 1.6, tan: 1.833, k: 0.15, vel: 11 } };
export const TIRO = { ...TIROS.patio };   // celui du lieu en cours (nivel3 le règle)
export const alturaTiro = (d, T = TIRO) => T.mano + T.tan * d - T.k * d * d;

// Où tombe la boule lancée de (x, z0) : sur un pilier ou un arc de l'arcade du fond (patio), sur le mur d'enduit, ou au sol.
// planoMuro(x) : la profondeur du mur (ou de la fresque posée dessus) à cet endroit
export function impacto(x, z0, planoMuro, T = TIRO) {
  const suelo = PATIO.sueloGaleria + 0.03, dSuelo = (T.tan + Math.sqrt(T.tan * T.tan + 4 * T.k * (T.mano - suelo))) / (2 * T.k);
  const en = (z, donde) => { const d = z0 - z; return d >= dSuelo ? { d: dSuelo, x, y: suelo, z: z0 - dSuelo, donde: 'suelo' } : { d, x, y: alturaTiro(d, T), z, donde }; };
  const zA = PATIO.arcadaZ?.[1];
  if (PATIO.arcos && z0 > zA) {   // patio : l'arcade du fond est entre le héros et le mur
    const arco = Object.values(PATIO.arcos).find(([a, b]) => x > a + 0.12 && x < b - 0.12);
    if (!arco) return en(zA, 'pilar');
    const p = en(zA, 'arco'), u = (x - (arco[0] + arco[1]) / 2) / ((arco[1] - arco[0]) / 2);
    if (p.donde === 'suelo' || p.y > PATIO.intradosBorde + (PATIO.intradosClave - PATIO.intradosBorde) * Math.sqrt(Math.max(0, 1 - u * u)) - 0.12) return p;
  }
  return en(planoMuro(x), 'muro');
}

const OCRE = 0xD9962B, HUMO = 0x261D18;
function disco(radio, borde) {
  const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.CircleGeometry(radio, 20), new THREE.MeshBasicMaterial({ color: OCRE }));
  const b = new THREE.Mesh(new THREE.CircleGeometry(radio + borde, 20), new THREE.MeshBasicMaterial({ color: HUMO }));
  b.position.z = -0.002; g.add(b, a);
  return g;
}

// escala : la taille des marqueurs (pointillé, anneau, gouttes), plus grands devant le grand mur, vu de plus loin
export function crearLanzador(mundo, T = TIRO, escala = 1) {
  // La boule de peinture : le chiffon noué trempé d'ocre (bola_pintura.glb), centré sur son origine ; il tourne en vol
  const bola = crear('bola_pintura'); bola.userData.raiz.position.y = 0; bola.visible = false; mundo.add(bola);
  // Le pointillé : la trajectoire que suivra la boule
  const N = 16, puntos = Array.from({ length: N }, () => { const p = disco(0.065 * escala, 0.02 * escala); p.visible = false; mundo.add(p); return p; });
  // L'anneau : là où elle tombera
  const diana = new THREE.Group();
  const aro = new THREE.Mesh(new THREE.RingGeometry(0.3 * escala, 0.4 * escala, 40), new THREE.MeshBasicMaterial({ color: OCRE }));
  const filo = new THREE.Mesh(new THREE.RingGeometry(0.275 * escala, 0.425 * escala, 40), new THREE.MeshBasicMaterial({ color: HUMO }));
  filo.position.z = -0.002; diana.add(filo, aro); diana.visible = false; diana.renderOrder = 4; mundo.add(diana);
  const gotas = new Set(); let t = 0;

  const deCara = (o) => o.quaternion.copy(patio.camara.quaternion);
  const punto = (x, z0, d, destino) => destino.set(x, alturaTiro(d, T), z0 - d);

  return {
    bola,
    // La boule dans la main (p : position de la main dans le patio)
    enMano(p) { bola.visible = true; bola.scale.setScalar(0.7); bola.position.copy(p); bola.rotation.set(0.4, 0.6, 0); },
    // Montre la trajectoire et le point d'impact « imp » (rendu par impacto()) ; enBlanco : la cible est bonne à viser
    apuntar(x, z0, imp, enBlanco) {
      t += 0.016;
      puntos.forEach((p, i) => {
        const d = (i + 1.3) * 0.62 * Math.max(1, escala * 0.8); p.visible = d < imp.d - 0.25;
        if (p.visible) { punto(x, z0, d, p.position); deCara(p); }
      });
      diana.visible = true;
      if (imp.donde === 'suelo') { diana.rotation.set(-Math.PI / 2, 0, 0); diana.position.set(imp.x, imp.y + 0.02, imp.z); }
      else { diana.rotation.set(0, 0, 0); diana.position.set(imp.x, imp.y, imp.z + 0.04); }
      diana.scale.setScalar(enBlanco ? 1.25 + 0.12 * Math.sin(t * 9) : 1);
    },
    ocultar(todo = true) { puntos.forEach((p) => { p.visible = false; }); diana.visible = false; if (todo) bola.visible = false; },
    // La boule vole jusqu'au point d'impact ; rapido() : vrai pour abréger (présentation sautée)
    lanzar(x, z0, imp, cada, rapido = () => false) {
      return new Promise((fin) => {
        let d = 0; bola.visible = true; bola.scale.setScalar(1.35);
        const q = cada((dt) => {
          d = rapido() ? imp.d : Math.min(imp.d, d + T.vel * dt);
          punto(x, z0, d, bola.position); bola.rotation.x -= 11 * dt; bola.rotation.z += 3 * dt;
          if (d >= imp.d) { q(); bola.visible = false; fin(); }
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
