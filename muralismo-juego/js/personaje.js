// Personnages animés : clips nommés, fondus de 0,25 s.
import * as THREE from 'three';
import { crear } from './cargador.js';

const UNA_VEZ = new Set(['Kneeling', 'Victoire']);
const PROHIBIDOS = new Set(['walk', 'Run_02']); // « walk » déplace la racine du personnage

export class Personaje {
  constructor(nombre, altura = null) {
    this.g = crear(nombre, altura);
    this.mixer = new THREE.AnimationMixer(this.g.userData.raiz);
    this.acciones = {};
    for (const c of this.g.userData.clips) if (!PROHIBIDOS.has(c.name)) this.acciones[c.name] = this.mixer.clipAction(c);
    this.actual = null;
    this.mano = null;
    this.g.traverse((o) => { if (o.isBone && /RightHand$/.test(o.name)) this.mano = o; });
    this.poner('Idle');
  }
  poner(nombre) {
    const a = this.acciones[nombre];
    if (!a || this.actual === a) return;
    a.reset();
    if (UNA_VEZ.has(nombre)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    a.play();
    if (this.actual) this.actual.crossFadeTo(a, 0.25, false);
    this.actual = a; this.clip = nombre;
  }
  avanzar(dt) { this.mixer.update(dt); }
}
