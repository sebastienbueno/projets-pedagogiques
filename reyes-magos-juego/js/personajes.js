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

// Brazos de los Reyes. En los archivos, el clip Idle esconde los brazos dentro de la túnica y el balanceo de
// Walking hace pasar las manos a través de la ropa. Se toma de Walking la pose en que los dos brazos caen a lo
// largo del cuerpo (manos bien orientadas), se separa un poco del cuerpo, y con ella:
//  - Idle: brazos fijos en esa pose;  - Walking: mismo balanceo, pero más corto y más abierto.
const ES_BRAZO = /(Shoulder|Arm|Hand)/;
function arreglarBrazos(modelo, clips, cerrar = 0, andarLibre = false) {   // andarLibre: se deja el balanceo de Walking tal cual      // cerrar: radianes que se acercan los brazos al cuerpo (Gaspar los lleva muy abiertos)
  const andar = clips.find(c => c.name === 'Walking'), quieto = clips.findIndex(c => c.name === 'Idle');
  if (!andar || andar.userData?.brazos) return;
  const pistas = andar.tracks.filter(t => ES_BRAZO.test(t.name) && t.name.endsWith('.quaternion'));
  const de = lado => pistas.find(t => t.name === `mixamorig${lado}Arm.quaternion`);
  if (!de('Left') || !de('Right')) return;
  const q = (t, i, o = new THREE.Quaternion()) => o.fromArray(t.values, i * 4), n = de('Left').times.length;
  // fotograma neutro: el más cercano a la media del balanceo de los dos brazos
  const media = t => { const m = new THREE.Vector4(), a = q(t, 0), x = new THREE.Quaternion(); for (let i = 0; i < t.times.length; i++) { q(t, i, x); const s = x.dot(a) < 0 ? -1 : 1; m.x += x.x * s; m.y += x.y * s; m.z += x.z * s; m.w += x.w * s; } return new THREE.Quaternion(m.x, m.y, m.z, m.w).normalize(); };
  const medias = { Left: media(de('Left')), Right: media(de('Right')) }, x = new THREE.Quaternion();
  let k = 0, mejor = 1e9;
  for (let i = 0; i < n; i++) { let d = 0; for (const l of ['Left', 'Right']) d += 1 - Math.abs(q(de(l), i, x).dot(medias[l])); if (d < mejor) { mejor = d; k = i; } }
  const tNeutro = de('Left').times[k], neutro = t => { let i = 0; while (i < t.times.length - 1 && t.times[i] < tNeutro) i++; return q(t, i); };
  // abrir el brazo: giro alrededor del eje Z del modelo, expresado en el hueso
  modelo.updateMatrixWorld(true);
  const raiz = modelo.getWorldQuaternion(new THREE.Quaternion()).invert();
  const abrir = (lado, base, angulo) => {
    const hueso = modelo.getObjectByName(`mixamorig${lado}Arm`), padre = raiz.clone().multiply(hueso.parent.getWorldQuaternion(new THREE.Quaternion()));
    const giro = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (lado === 'Left' ? 1 : -1) * angulo);
    return padre.clone().invert().multiply(giro).multiply(padre).multiply(base);
  };
  // Idle: pistas de brazo sustituidas por la pose neutra
  if (quieto >= 0) {
    const fijas = clips[quieto].tracks.filter(t => !ES_BRAZO.test(t.name));
    for (const t of pistas) { const m = /mixamorig(Left|Right)Arm\.quaternion/.exec(t.name), v = m ? abrir(m[1], neutro(t), 0.1 - cerrar) : neutro(t); fijas.push(new THREE.QuaternionKeyframeTrack(t.name, [0], v.toArray())); }
    clips[quieto] = new THREE.AnimationClip('Idle', clips[quieto].duration, fijas);
  }
  // Walking: balanceo acortado hacia la pose neutra, brazo algo más abierto
  if (!andarLibre) for (const t of pistas) {
    const m = /mixamorig(Left|Right)(Arm|ForeArm)\.quaternion/.exec(t.name); if (!m) continue;
    const meta = m[2] === 'Arm' ? abrir(m[1], neutro(t), 0.17 - cerrar) : neutro(t), peso = m[2] === 'Arm' ? 0.6 : 0.45;
    for (let i = 0; i < t.times.length; i++) q(t, i, x).slerp(meta, peso).toArray(t.values, i * 4);
  }
  andar.userData = { brazos: true };
}

// Manos. En algún modelo (Gaspar) las animaciones doblan y retuercen la muñeca: la malla se estrangula y la mano
// queda con la palma hacia arriba. Se detecta comparando la mano con el antebrazo (brazo caído: la mano debe seguir
// al antebrazo, con el pulgar hacia delante). Corrección: la muñeca vuelve a su pose de reposo (malla sin deformar)
// y el giro que falta se da al antebrazo, alrededor de su eje, donde lo esconde la manga. Vale para Idle y Walking.
// Manos de los Reyes. Las animaciones suponen un modelo con las palmas hacia abajo en la pose de reposo. Gaspar
// está modelado con las palmas hacia arriba: sin corregir, sus manos y antebrazos salen «al revés» en todos los
// clips. Se gira el brazo sobre su propio eje, la mitad en el antebrazo y la mitad en la mano, en todas las animaciones.
const CERRAR_BRAZOS = { gaspar: 0.2 }, ANDAR_LIBRE = { gaspar: true };   // Gaspar: su balanceo original es bueno; acortarlo le daba andares de pingüino
const GIRO_PALMA = { gaspar: [1.8, 0.7] };           // radianes en [antebrazo, mano]: la palma queda hacia el muslo, pulgar delante; los otros Reyes no lo necesitan
function arreglarManos(modelo, clips, angulo) {
  if (!angulo || !clips.length || clips[0].userData?.manos) return; clips[0].userData = { ...clips[0].userData, manos: true };
  const malla = modelo.getObjectByProperty('isSkinnedMesh', true); malla?.skeleton.pose(); modelo.updateMatrixWorld(true);
  const P = o => o.getWorldPosition(new THREE.Vector3());
  for (const lado of ['Left', 'Right']) {
    const mano = modelo.getObjectByName(`mixamorig${lado}Hand`), ante = modelo.getObjectByName(`mixamorig${lado}ForeArm`); if (!mano || !ante) continue;
    const eje = P(mano).sub(P(ante)).normalize(), signo = lado === 'Left' ? -1 : 1;
    for (const [hueso, a] of [[ante, angulo[0] * signo], [mano, angulo[1] * signo]]) {
      const local = eje.clone().applyQuaternion(hueso.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
      const giro = new THREE.Quaternion().setFromAxisAngle(local, a), nombre = hueso.name + '.quaternion', q = new THREE.Quaternion();
      for (const c of clips) {
        const i = c.tracks.findIndex(t => t.name === nombre), pista = c.tracks[i], fija = new THREE.QuaternionKeyframeTrack(nombre, [0], hueso.quaternion.clone().multiply(giro).toArray());
        // antebrazo: se conserva su animación, girada. Mano: muñeca recta, tal como está modelada (las muñecas animadas la doblan mal).
        if (pista && hueso === ante) for (let k = 0; k < pista.values.length; k += 4) q.fromArray(pista.values, k).multiply(giro).toArray(pista.values, k);
        else if (pista) c.tracks[i] = fija; else c.tracks.push(fija);
      }
    }
    // dedos: en la pose en que están modelados (las animaciones los cierran en un bloque deforme)
    mano.traverse(d => { if (d === mano || !d.isBone) return; const nombre = d.name + '.quaternion', fija = new THREE.QuaternionKeyframeTrack(nombre, [0], d.quaternion.toArray());
      for (const c of clips) { const i = c.tracks.findIndex(t => t.name === nombre); if (i >= 0) c.tracks[i] = fija; else c.tracks.push(fija); } });
  }
}

export function crearRey(gltf, id, texturaSombra) {
  if (!globalThis.__crudo) { arreglarManos(gltf.scene, gltf.animations, globalThis.__giro || GIRO_PALMA[id]); if (!globalThis.__sinBrazos) arreglarBrazos(gltf.scene, gltf.animations, globalThis.__cerrar ?? CERRAR_BRAZOS[id] ?? 0, !!ANDAR_LIBRE[id]); }   // __crudo: solo para comparar en outils/
  const rey = new Figura(gltf.scene, gltf.animations, 1.8 / 1.7, 0.75, texturaSombra);
  rey.id = id;
  if (id === 'baltasar') gltf.scene.traverse(o => {   // modelo oscuro: se aclara con su propia textura
    if (o.material && o.material.map) { o.material.emissive = new THREE.Color(0xffffff); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = 0.55; }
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
