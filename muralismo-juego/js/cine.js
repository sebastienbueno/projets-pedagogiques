// Mise en scène : mouvements de caméra, attentes, déplacements des personnages non joueurs.
// Chaque niveau crée son « cine » ; cortar() arrête tout quand on quitte le niveau, saltar() abrège une présentation.
import * as THREE from 'three';
import { patio, enCuadro } from './escena.js';
import { forzada } from './camara.js';
import { alturaSuelo } from './patio.js';

const suave = (k) => k * k * (3 - 2 * k);

export function cine() {
  const vivos = new Set(); let rapido = false;
  const cada = (f) => { const q = enCuadro(f); vivos.add(q); return () => { q(); vivos.delete(q); }; };
  const mira = new THREE.Vector3(), actual = { mira: new THREE.Vector3(0, 2, -6.7) };

  const espera = (s) => new Promise((fin) => { let t = 0; const q = cada((dt) => { t += dt; if (t >= s || rapido) { q(); fin(); } }); });

  // Plan fixe ou mouvement de caméra : vue = { pos: [x, y, z], mira: [x, y, z], fov }
  function plano(vista) {
    forzada.activa = true; const cam = patio.camara;
    cam.position.set(...vista.pos); actual.mira.set(...vista.mira);
    cam.fov = vista.fov || 50; cam.updateProjectionMatrix(); cam.lookAt(actual.mira);
  }
  function travelling(hasta, dur) {
    const cam = patio.camara, p0 = cam.position.clone(), m0 = actual.mira.clone(), f0 = cam.fov;
    const p1 = new THREE.Vector3(...hasta.pos), m1 = new THREE.Vector3(...hasta.mira), f1 = hasta.fov || 50;
    forzada.activa = true;
    return new Promise((fin) => {
      let t = 0;
      const q = cada((dt) => {
        t += dt; const k = rapido ? 1 : suave(Math.min(1, t / dur));
        cam.position.lerpVectors(p0, p1, k); actual.mira.lerpVectors(m0, m1, k);
        cam.fov = f0 + (f1 - f0) * k; cam.updateProjectionMatrix(); cam.lookAt(actual.mira);
        if (k >= 1) { q(); fin(); }
      });
    });
  }
  // Part de la vue de jeu en cours (pour un mouvement qui s'enchaîne sans coupe)
  function desdeJuego() { patio.camara.getWorldDirection(mira); actual.mira.copy(patio.camara.position).addScaledVector(mira, 8); }

  // Un personnage marche jusqu'à un point
  function ir(p, x, z, vel = 2.4, clip = 'Walking') {
    return new Promise((fin) => {
      const q = cada((dt) => {
        const g = p.g.position, dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz), paso = vel * dt;
        if (d <= paso || rapido) { g.set(x, alturaSuelo(z), z); p.poner('Idle'); q(); return fin(); }
        g.x += dx / d * paso; g.z += dz / d * paso; g.y = alturaSuelo(g.z);
        let r = Math.atan2(dx, dz) - p.g.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r));
        p.g.rotation.y += r * Math.min(1, dt * 10); p.poner(clip);
      });
    });
  }
  function girar(p, hacia, dur = 0.4) {
    return new Promise((fin) => {
      let t = 0; const q = cada((dt) => {
        t += dt; let r = hacia - p.g.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r));
        p.g.rotation.y += r * Math.min(1, dt * 10); if (t >= dur || rapido) { p.g.rotation.y = hacia; q(); fin(); }
      });
    });
  }
  return {
    espera, plano, travelling, desdeJuego, ir, girar, cada,
    saltar(v = true) { rapido = v; }, get rapido() { return rapido; },
    cortar() { vivos.forEach((q) => q()); vivos.clear(); forzada.activa = false; },
  };
}

// Pointillé au sol entre deux points : pastilles de la même peinture que les anneaux
export function punteado(a, b, y) {
  const g = new THREE.Group(), d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(2, Math.floor(d / 0.55));
  const geo = new THREE.CircleGeometry(0.09, 16), mat = new THREE.MeshBasicMaterial({ color: 0xD9962B }), borde = new THREE.MeshBasicMaterial({ color: 0x261D18 });
  for (let i = 1; i < n; i++) {
    const k = i / n, p = new THREE.Mesh(geo, mat), q = new THREE.Mesh(geo, borde);
    q.scale.setScalar(1.3); q.position.z = -0.002; p.add(q);
    const z = a.z + (b.z - a.z) * k;
    p.rotation.x = -Math.PI / 2; p.position.set(a.x + (b.x - a.x) * k, Math.max(y, alturaSuelo(z)) + 0.03, z); g.add(p);   // sur le sol réel, galerie comprise
  }
  return g;
}

// Son court de réussite, synthétisé
let audio = null;
export function sonido(notas = [[660, 0], [880, 0.11]], duree = 0.22) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    notas.forEach(([f, d]) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d;
      o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + duree);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + duree + 0.02);
    });
  } catch (e) { /* sans son */ }
}
// La fanfare de la fête finale : un arpège montant, puis l'accord tenu
export function fanfarria() {
  sonido([[523, 0], [659, 0.14], [784, 0.28], [1047, 0.42], [523, 0.7], [659, 0.7], [784, 0.7], [1047, 0.7]], 0.9);
}
