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
function arreglarBrazos(modelo, clips) {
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
    for (const t of pistas) { const m = /mixamorig(Left|Right)Arm\.quaternion/.exec(t.name), v = m ? abrir(m[1], neutro(t), 0.1) : neutro(t); fijas.push(new THREE.QuaternionKeyframeTrack(t.name, [0], v.toArray())); }
    clips[quieto] = new THREE.AnimationClip('Idle', clips[quieto].duration, fijas);
  }
  // Walking: balanceo acortado hacia la pose neutra, brazo algo más abierto
  for (const t of pistas) {
    const m = /mixamorig(Left|Right)(Arm|ForeArm)\.quaternion/.exec(t.name); if (!m) continue;
    const meta = m[2] === 'Arm' ? abrir(m[1], neutro(t), 0.17) : neutro(t), peso = m[2] === 'Arm' ? 0.6 : 0.45;
    for (let i = 0; i < t.times.length; i++) q(t, i, x).slerp(meta, peso).toArray(t.values, i * 4);
  }
  andar.userData = { brazos: true };
}

// Manos. En algún modelo (Gaspar) las animaciones doblan y retuercen la muñeca: la malla se estrangula y la mano
// queda con la palma hacia arriba. Se detecta comparando la mano con el antebrazo (brazo caído: la mano debe seguir
// al antebrazo, con el pulgar hacia delante). Corrección: la muñeca vuelve a su pose de reposo (malla sin deformar)
// y el giro que falta se da al antebrazo, alrededor de su eje, donde lo esconde la manga. Vale para Idle y Walking.
function arreglarManos(modelo, clips) {
  const quieto = clips.find(c => c.name === 'Idle'); if (!quieto || quieto.userData?.manos) return; quieto.userData = { manos: true };
  const H = n => modelo.getObjectByName(n), Q = o => o.getWorldQuaternion(new THREE.Quaternion()), P = o => o.getWorldPosition(new THREE.Vector3());
  const reposo = Object.fromEntries(['Left', 'Right'].map(l => [l, H(`mixamorig${l}Hand`)?.quaternion.clone()]));
  const dedos = []; modelo.traverse(o => { if (/mixamorig(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)/.test(o.name)) dedos.push([o.name, o.quaternion.clone()]); });
  const mezcla = new THREE.AnimationMixer(modelo); mezcla.clipAction(quieto).play(); mezcla.update(0); modelo.updateMatrixWorld(true);
  const delante = new THREE.Vector3(0, 0, 1).applyQuaternion(Q(modelo));
  const base = (x, t) => { const z = new THREE.Vector3().crossVectors(x, t).normalize(), y = new THREE.Vector3().crossVectors(z, x); return new THREE.Matrix4().makeBasis(x, y, z); };
  for (const lado of ['Left', 'Right']) {
    const mano = H(`mixamorig${lado}Hand`), ante = H(`mixamorig${lado}ForeArm`), dedo = H(`mixamorig${lado}HandMiddle1`), pulgar = H(`mixamorig${lado}HandThumb1`);
    if (!mano || !ante || !dedo || !pulgar) continue;
    const eje = P(mano).sub(P(ante)).normalize();
    const torcida = new THREE.Quaternion().setFromRotationMatrix(base(eje, delante).multiply(base(P(dedo).sub(P(mano)).normalize(), P(pulgar).sub(P(mano)).normalize()).invert()));
    if (2 * Math.acos(Math.min(1, Math.abs(torcida.w))) < 0.6) continue;                    // ya está bien orientada
    // 1) muñeca en reposo  2) giro del antebrazo sobre su eje para que el pulgar mire hacia delante
    mano.quaternion.copy(reposo[lado]); for (const [nombre, q0] of dedos) if (nombre.includes(lado)) H(nombre).quaternion.copy(q0);
    modelo.updateMatrixWorld(true);
    // la mano de reposo puede venir algo doblada respecto al antebrazo: se endereza con el giro más corto (sin torsión)
    const recta = new THREE.Quaternion().setFromUnitVectors(P(dedo).sub(P(mano)).normalize(), eje);
    mano.quaternion.copy(Q(mano.parent).invert().multiply(recta).multiply(Q(mano))); const manoFija = mano.quaternion.clone(); modelo.updateMatrixWorld(true);
    const plano = v => v.clone().addScaledVector(eje, -v.dot(eje)).normalize(), a = plano(P(pulgar).sub(P(mano))), b = plano(delante);
    const angulo = Math.atan2(new THREE.Vector3().crossVectors(a, b).dot(eje), a.dot(b)) + (lado === 'Left' ? -0.9 : 0.9);   // mano relajada: el pulgar hacia delante y algo hacia el cuerpo
    const antes = ante.quaternion.clone(), despues = Q(ante.parent).invert().multiply(new THREE.Quaternion().setFromAxisAngle(eje, angulo)).multiply(Q(ante));
    const delta = despues.clone().multiply(antes.clone().invert()), nMano = `mixamorig${lado}Hand.quaternion`, nAnte = `mixamorig${lado}ForeArm.quaternion`, x = new THREE.Quaternion();
    for (const c of clips) {
      const i = c.tracks.findIndex(t => t.name === nMano), fija = new THREE.QuaternionKeyframeTrack(nMano, [0], manoFija.toArray());
      if (i >= 0) c.tracks[i] = fija; else c.tracks.push(fija);                  // muñeca recta en todos los clips
      if (c.name === 'Idle' || c.name === 'Walking') {     // en los gestos (saludar, lanzar, arrodillarse) se conserva el antebrazo del clip
      const t = c.tracks.find(t => t.name === nAnte);
      if (t) for (let k = 0; k < t.values.length; k += 4) x.fromArray(t.values, k).premultiply(delta).toArray(t.values, k);
      else c.tracks.push(new THREE.QuaternionKeyframeTrack(nAnte, [0], despues.toArray()));
      }
      // los dedos, en su pose de reposo (las animaciones los cierran en un bloque)
      for (const [nombre, q0] of dedos) if (nombre.includes(lado)) {
        const n = nombre + '.quaternion', k = c.tracks.findIndex(t => t.name === n), pista = new THREE.QuaternionKeyframeTrack(n, [0], q0.toArray());
        if (k >= 0) c.tracks[k] = pista; else c.tracks.push(pista);
      }
    }
  }
  mezcla.stopAllAction(); mezcla.uncacheRoot(modelo);
}

export function crearRey(gltf, id, texturaSombra) {
  arreglarBrazos(gltf.scene, gltf.animations);
  arreglarManos(gltf.scene, gltf.animations);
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
