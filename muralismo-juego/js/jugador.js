// Le héros : déplacement sur le sol réel du patio, animation, ombre de contact, objet porté.
import * as THREE from 'three';
import { Personaje } from './personaje.js';
import { sombra } from './escena.js';
import { andar, alturaSuelo } from './patio.js';

const mano = new THREE.Vector3();
export class Jugador extends Personaje {
  constructor(nombre, x, z) {
    super(nombre);
    this.g.position.set(x, alturaSuelo(z), z); this.g.rotation.y = Math.PI;
    this.g.add(sombra(0.55));
    this.carga = null; this.quieto = false;
  }
  // dir : { x, y } de la manette (y vers le fond du patio), ou null
  mover(dt, dir, velocidad = 2.7, clip = 'Walking') {
    const fijo = (this.clip === 'Kneeling' || this.clip === 'Victoire' || this.clip === 'Saluer') && (!dir || this.quieto);
    if (fijo) this.avanzar(dt);
    else if (dir && !this.quieto) {
      andar(this.g.position, dir.x * velocidad * dt, -dir.y * velocidad * dt);
      let d = Math.atan2(dir.x, -dir.y) - this.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.g.rotation.y += d * Math.min(1, dt * 12);
      this.poner(clip);
    } else if (!this.quieto) this.poner('Idle');
    if (!fijo) this.avanzar(dt);
    if (this.carga && this.mano) {   // l'objet porté pend à la main droite
      this.mano.getWorldPosition(mano);
      this.carga.position.set(mano.x, Math.max(this.g.position.y, mano.y - this.carga.userData.alto - 0.07), mano.z);
    }
  }
}
