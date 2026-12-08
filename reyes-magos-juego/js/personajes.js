import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';

const FUNDIDO = 0.25;
let texSombra = null;

// Personaje animado: el frente de todos los modelos es +Z.
export class Figura {
  constructor(modelo, clips, escala, radioSombra, texturaSombra) {
    this.objeto = new THREE.Group(); this.modelo = modelo; modelo.scale.setScalar(escala); this.objeto.add(modelo);
    modelo.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
    this.mixer = new THREE.AnimationMixer(modelo);
    this.clips = Object.fromEntries(clips.map(c => [c.name, c]));
    this.actual = null; this.nombre = ''; this.tope = null;
    texSombra = texturaSombra || texSombra;
    this.sombra = new THREE.Mesh(new THREE.CircleGeometry(radioSombra, 20),
      new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, fog: false }));
    this.sombra.rotation.x = -Math.PI / 2; this.sombra.position.y = 0.03; this.objeto.add(this.sombra);
  }
  // una: se reproduce una sola vez y se queda en la última pose. hasta: fracción del clip donde parar.
  jugar(nombre, { una = false, hasta = 1, ritmo = 1 } = {}) {
    if (this.nombre === nombre) { if (this.actual) this.actual.timeScale = ritmo; return; }
    const a = this.mixer.clipAction(this.clips[nombre]);
    a.reset(); a.paused = false; a.timeScale = ritmo;
    a.setLoop(una ? THREE.LoopOnce : THREE.LoopRepeat, una ? 1 : Infinity); a.clampWhenFinished = una;
    a.fadeIn(FUNDIDO).play(); this.actual?.fadeOut(FUNDIDO);
    this.actual = a; this.nombre = nombre; this.tope = hasta < 1 ? this.clips[nombre].duration * hasta : null;
  }
  actualizar(dt) {
    this.mixer.update(dt);
    if (this.tope !== null && this.actual.time >= this.tope) { this.actual.time = this.tope; this.actual.paused = true; }
  }
  get x() { return this.objeto.position.x; } get z() { return this.objeto.position.z; }
  mirarA(x, z, dt = 1, rapidez = 9) {
    const meta = Math.atan2(x - this.x, z - this.z); let d = meta - this.objeto.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d)); this.objeto.rotation.y += d * Math.min(1, dt * rapidez);
  }
  // Avanza hacia un punto; devuelve true al llegar.
  irA(x, z, velocidad, dt, margen = 0.15) {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz);
    if (d <= margen) return true;
    const paso = Math.min(d, velocidad * dt);
    this.objeto.position.x += dx / d * paso; this.objeto.position.z += dz / d * paso; this.mirarA(x, z, dt);
    return false;
  }
}

export function crearRey(gltf, id, texturaSombra) {
  const rey = new Figura(gltf.scene, gltf.animations, 1.8 / 1.7, 0.75, texturaSombra);
  rey.id = id;
  if (id === 'baltasar') gltf.scene.traverse(o => {   // modelo oscuro: se aclara con su propia textura
    if (o.material && o.material.map) { o.material.emissive = new THREE.Color(0xffffff); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = 0.3; }
  });
  rey.jugar('Idle');
  return rey;
}

// Recolorea una parte de la textura sin tocar el archivo: la silla del camello o las franjas de la jaima.
export function tenir(material, tinte, modo) {
  const m = material.clone(), mascara = modo === 'silla'
    ? 'float k = smoothstep(1.45, 2.0, c.r / max(c.g, 0.02)); float l = c.r * 2.4 + 0.12;'
    : 'float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); float k = smoothstep(0.6, 0.85, (mx - mn) / max(mx, 0.02)); float l = 0.3 + dot(c, vec3(0.3, 0.6, 0.1)) * 1.5;';
  m.onBeforeCompile = sh => {
    sh.uniforms.uTinte = { value: new THREE.Color(tinte) };
    sh.fragmentShader = 'uniform vec3 uTinte;\n' + sh.fragmentShader.replace('#include <map_fragment>',
      `#include <map_fragment>\n{ vec3 c = diffuseColor.rgb; ${mascara} diffuseColor.rgb = mix(c, uTinte * l, k); }`);
  };
  m.customProgramCacheKey = () => modo + tinte;
  return m;
}

export function crearCamello(gltf, tinte, texturaSombra) {
  const modelo = clonarEsqueleto(gltf.scene);
  modelo.traverse(o => { if (o.isSkinnedMesh) o.material = tenir(o.material, tinte, 'silla'); });
  const c = new Figura(modelo, gltf.animations, 2.3 / 0.75, 1.25, texturaSombra);
  c.sombra.scale.set(0.6, 1.25, 1);
  c.jugar('horse_Idle1');
  return c;
}
