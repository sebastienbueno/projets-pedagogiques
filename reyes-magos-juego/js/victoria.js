// La fiesta final (pantalla de victoria): los tres Reyes juntos en el estrado de la plaza, el héroe del alumno en el centro, saludando;
// a los lados y delante, los niños saltan con los brazos en alto; fuegos artificiales, confeti y la estrella del camino. Los textos y la puntuación van en la pantalla HTML (#final), encima.
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { ajustar, texturaHalo } from './motor.js?v=19';
import { crearRey } from './personajes.js?v=19';
import { IDS } from './textos.js?v=19';

const A = 'assets/';
const ALTO_ESTRADO = 1.1, ALTO_GRADA = 0.38, N_FUEGO = 720, N_CONFETI = 220, N_BOMBILLAS = 50, N_ESTRELLAS = 260;
// los niños: [x, z, en la tarima de los Reyes]. Nadie tapa a nadie: dos a cada lado de los Reyes y cuatro en la grada, delante de los huecos
const SITIOS_NINOS = [[-3.12, -0.1, true], [3.12, -0.1, true], [-3.92, 0.25, true], [3.92, 0.25, true], [-1.02, 1.7, false], [1.02, 1.7, false], [-2.62, 1.85, false], [2.62, 1.85, false]];
const COLORES = [0xf4c65a, 0xe2483d, 0x3aa0ff, 0x45c46a, 0xffffff, 0xff8ad0], FUEGOS = [0xffc94d, 0xff5a4d, 0x4da6ff, 0x5ad67a, 0xff8ad0];

export async function crear({ heroe, cargador }) {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(38, 1, 0.3, 300);
  const centro = IDS.includes(heroe) ? heroe : IDS[0], orden = IDS.filter(id => id !== centro); orden.splice(1, 0, centro);       // el héroe, en el centro
  const [gCasa, gNino, gNina, ...gReyes] = await Promise.all(
    ['objetos/casa', 'personajes/nino', 'personajes/nina', ...orden.map(id => 'personajes/' + id)].map(n => cargador.glb(A + n + '.glb')));

  // ---------- la plaza, de noche ----------
  escena.background = new THREE.Color(0x070c24); escena.fog = new THREE.Fog(0x0a1230, 30, 120);
  // un cielo limpio, con estrellas: los fuegos y los títulos se ven bien
  { const p = new Float32Array(N_ESTRELLAS * 3), v = new THREE.Vector3();
    for (let i = 0; i < N_ESTRELLAS; i++) { v.setFromSphericalCoords(180, Math.acos(Math.random() * 0.92), Math.PI * (0.5 + Math.random())); p.set([v.x, v.y, v.z], i * 3); }      // media bóveda, detrás del estrado
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const e = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 2.2, sizeAttenuation: false, fog: false, depthWrite: false, transparent: true, opacity: 0.85 })); e.frustumCulled = false; escena.add(e); }
  // la estrella del camino, arriba a la derecha
  const texEstrella = texturaHalo('255,238,180', 1), estrella = [4.6, 11].map((t, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texEstrella, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: i ? 0.4 : 1 })); sp.position.set(19, 15, -48); sp.scale.setScalar(t); escena.add(sp); return sp; });
  escena.add(new THREE.HemisphereLight(0xcdd6ff, 0x5a4030, 2.2));
  const foco = new THREE.DirectionalLight(0xffe6c0, 1.9); foco.position.set(2.5, 7, 9); escena.add(foco);
  const cAd = document.createElement('canvas'); cAd.width = cAd.height = 128;
  { const g = cAd.getContext('2d'); g.fillStyle = '#9d8f7c'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#84776688'; g.lineWidth = 3; for (let i = -1; i <= 2; i++) { g.strokeRect(i * 64, 0, 64, 64); g.strokeRect(i * 64 + 32, 64, 64, 64); } }
  const texAd = new THREE.CanvasTexture(cAd); texAd.colorSpace = THREE.SRGBColorSpace; texAd.wrapS = texAd.wrapT = THREE.RepeatWrapping; texAd.repeat.set(36, 36); texAd.anisotropy = 4;
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshLambertMaterial({ map: texAd })); p.rotation.x = -Math.PI / 2; p.position.z = -10; escena.add(p); }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0);
  function repetir(gltf, sitios, alto, anchoX = null) {       // un solo modelo repetido (InstancedMesh por cada malla)
    gltf.scene.updateMatrixWorld(true);
    const caja = new THREE.Box3().setFromObject(gltf.scene), t = caja.getSize(new THREE.Vector3()), c = caja.getCenter(new THREE.Vector3()), e = alto / t.y, ex = anchoX ? anchoX / t.x : e;
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, sitios.length);
      sitios.forEach(([x, z, giro], i) => {
        q.setFromAxisAngle(eje, giro);
        m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(ex, e, ex)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -caja.min.y, -c.z)).multiply(o.matrixWorld); im.setMatrixAt(i, m4);
      });
      im.frustumCulled = false; escena.add(im);
    });
  }
  repetir(gCasa, Array.from({ length: 11 }, (_, i) => [(i - 5) * 6.2, -31, 0]), 7.4, 6.2);       // las casas del fondo, lejos: queda cielo para los fuegos

  // ---------- el estrado: una grada delante, para los niños, y la tarima de los Reyes ----------
  const caja3 = (ancho, alto, hondo, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, hondo), new THREE.MeshLambertMaterial({ color })); m.position.set(x, y, z); escena.add(m); return m; };
  caja3(9.8, ALTO_ESTRADO, 2.6, 0x4a2a1c, 0, ALTO_ESTRADO / 2, -0.3); caja3(9.6, 0.05, 2.4, 0xa3182c, 0, ALTO_ESTRADO + 0.025, -0.3); caja3(9.9, 0.12, 0.1, 0xd9a441, 0, ALTO_ESTRADO - 0.02, 1.03);
  caja3(10.6, ALTO_GRADA, 1.5, 0x5a3422, 0, ALTO_GRADA / 2, 1.75); caja3(10.4, 0.04, 1.3, 0xa3182c, 0, ALTO_GRADA + 0.02, 1.75); caja3(10.7, 0.1, 0.1, 0xd9a441, 0, ALTO_GRADA - 0.02, 2.53);
  // un resplandor dorado detrás de los Reyes: se recortan sobre la noche
  const resplandor = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaHalo('255,214,130', 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.55 }));
  resplandor.position.set(0, ALTO_ESTRADO + 1.3, -2.2); resplandor.scale.set(13, 7.5, 1); escena.add(resplandor);
  // bombillas de colores en el borde de la tarima y en el de la grada
  const bombillas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ fog: false }), N_BOMBILLAS), color = new THREE.Color();
  { let k = 0; const pon = (x, y, z) => { m4.makeTranslation(x, y, z); bombillas.setMatrixAt(k, m4); bombillas.setColorAt(k, color.set(COLORES[k % 4])); k++; };
    for (let i = 0; i < 24; i++) pon(-4.7 + i * 9.4 / 23, ALTO_ESTRADO - 0.02, 1.1);
    for (let i = 0; i < 26; i++) pon(-5.1 + i * 10.2 / 25, ALTO_GRADA - 0.02, 2.6);
  }
  bombillas.frustumCulled = false; escena.add(bombillas);

  // ---------- los tres Reyes ----------
  const sombra = texturaHalo();
  const reyes = gReyes.map((g, i) => {
    const r = crearRey(g, orden[i], sombra); r.sombra.scale.setScalar(1.5);
    r.objeto.position.set((i - 1) * 2.05, ALTO_ESTRADO + 0.05, i === 1 ? 0.3 : -0.15); r.objeto.rotation.y = (1 - i) * 0.16;
    r.jugar('Saluer', { ritmo: [0.88, 1, 1.1][i] }); r.mixer.update(i * 0.7); escena.add(r.objeto); return r;
  });

  // ---------- los niños: saltan y levantan los brazos ----------
  const brillo = new Map(), arriba = new THREE.Vector3(), qDelta = new THREE.Quaternion();
  const ninos = SITIOS_NINOS.map(([x, z, tarima], i) => {
    const g = i % 2 ? gNina : gNino, modelo = clonarEsqueleto(g.scene), caja = new THREE.Group(), alto = 1.2 + (i * 7 % 5) * 0.035;
    modelo.traverse(o => {
      if (!o.isSkinnedMesh) return; o.frustumCulled = false;
      if (!brillo.has(o.material)) { const m = o.material.clone(); m.emissive = new THREE.Color(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.45; brillo.set(o.material, m); }
      o.material = brillo.get(o.material);
    });
    const mixer = new THREE.AnimationMixer(modelo), pose = mixer.clipAction(g.animations.find(c => c.name === 'Walking')); pose.play(); pose.paused = true; pose.time = 0; mixer.update(0);   // de pie
    // los brazos: de la pose (abajo) a bien arriba, en V. Se calcula una vez, con el modelo sin girar ni escalar
    modelo.updateMatrixWorld(true);
    const brazos = [['mixamorigLeftArm', 1], ['mixamorigRightArm', -1]].map(([nombre, lado]) => {
      const h = modelo.getObjectByName(nombre); if (!h) return null;
      const qm = h.getWorldQuaternion(new THREE.Quaternion()), qp = h.parent.getWorldQuaternion(new THREE.Quaternion());
      qDelta.setFromUnitVectors(arriba.set(0, 1, 0).applyQuaternion(qm).normalize(), new THREE.Vector3(lado * 0.5, 0.85, 0.15).normalize());
      return { h, abajo: h.quaternion.clone(), alto: qp.invert().multiply(qDelta).multiply(qm) };
    }).filter(Boolean);
    modelo.scale.setScalar(alto / 1.7);
    const s = new THREE.Mesh(new THREE.CircleGeometry(0.4, 16), new THREE.MeshBasicMaterial({ map: sombra, transparent: true, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.y = 0.05;
    caja.add(modelo, s); caja.position.set(x, (tarima ? ALTO_ESTRADO + 0.05 : ALTO_GRADA + 0.04), z); caja.rotation.y = -Math.sign(x) * 0.14; escena.add(caja);
    return { caja, modelo, brazos, y0: modelo.position.y, fase: i * 1.9, giro: caja.rotation.y, ritmo: 5.6 + (i * 5 % 4) * 0.45, saluda: i % 3 === 2 };
  });

  // ---------- fuegos artificiales ----------
  const pFuego = new Float32Array(N_FUEGO * 3), cFuego = new Float32Array(N_FUEGO * 3), vFuego = new Float32Array(N_FUEGO * 3), bFuego = new Float32Array(N_FUEGO * 3), tFuego = new Float32Array(N_FUEGO);
  const geoFuego = new THREE.BufferGeometry(); geoFuego.setAttribute('position', new THREE.BufferAttribute(pFuego, 3)); geoFuego.setAttribute('color', new THREE.BufferAttribute(cFuego, 3));
  const fuegos = new THREE.Points(geoFuego, new THREE.PointsMaterial({ size: 1.9, map: texturaHalo('255,255,255', 1), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  fuegos.frustumCulled = false; escena.add(fuegos);
  let iFuego = 0, proximoFuego = 0.4, cohetes = 0;
  function cohete() {                                              // un estallido: noventa chispas del mismo color, por encima de las casas; uno de cada tres, a un lado de los títulos
    const lado = cohetes % 3 === 0 ? 0 : cohetes % 3 === 1 ? -1 : 1; cohetes++;
    const cx = lado ? lado * (8.5 + Math.random() * 8) : (Math.random() * 2 - 1) * 7, cy = 9.5 + Math.random() * 4, cz = -24 - Math.random() * 5; color.set(FUEGOS[Math.floor(Math.random() * FUEGOS.length)]);
    for (let j = 0; j < 90; j++) {
      const i = iFuego * 3, u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), v = 4.5 + Math.random() * 4;
      pFuego[i] = cx; pFuego[i + 1] = cy; pFuego[i + 2] = cz; vFuego[i] = r * Math.cos(a) * v; vFuego[i + 1] = u * v; vFuego[i + 2] = r * Math.sin(a) * v;
      bFuego[i] = color.r; bFuego[i + 1] = color.g; bFuego[i + 2] = color.b; tFuego[iFuego] = 1.4 + Math.random() * 0.7; iFuego = (iFuego + 1) % N_FUEGO;
    }
  }

  // ---------- confeti ----------
  const confeti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.17), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), N_CONFETI); confeti.frustumCulled = false; escena.add(confeti);
  const papel = Array.from({ length: N_CONFETI }, (_, i) => { confeti.setColorAt(i, color.set(COLORES[i % COLORES.length]));
    return { x: (Math.random() * 2 - 1) * 7.5, y: 1 + Math.random() * 8, z: -2.5 + Math.random() * 7.5, v: 0.8 + Math.random() * 0.9, f: Math.random() * 6.283, g: 2 + Math.random() * 4 }; });
  const pos = new THREE.Vector3(), esc = new THREE.Vector3(1, 1, 1), euler = new THREE.Euler();

  // ---------- la cámara: de frente; llega desde lejos y se queda meciéndose ----------
  let tiempo = 0, lejos = 8.6, alturaOjo = 1.65;
  const colocar = () => {
    ajustar(camara);
    const t = Math.tan(THREE.MathUtils.degToRad(camara.fov) / 2); lejos = Math.max(8.6, 4.6 / (t * camara.aspect));     // los tres Reyes y los niños caben a lo ancho
    alturaOjo = Math.max(0.7, ALTO_ESTRADO + 0.95 - 0.06 * 2 * t * lejos);                                             // los Reyes, un poco por encima del centro: abajo va la puntuación
  };
  colocar();
  const suave = k => k * k * (3 - 2 * k);
  function actualizar(dt) {
    tiempo += dt;
    const k = 1 - suave(Math.min(1, tiempo / 3.2));
    camara.position.set(Math.sin(tiempo * 0.28) * 0.45 * (1 - k), alturaOjo + k * 1.6, lejos * (1 + 0.55 * k)); camara.lookAt(0, alturaOjo, 0);
    for (const r of reyes) r.actualizar(dt);
    for (const n of ninos) {
      const s = Math.abs(Math.sin(tiempo * n.ritmo + n.fase)); n.modelo.position.y = n.y0 + s * 0.3; n.caja.rotation.y = n.giro + Math.sin(tiempo * 2.3 + n.fase) * 0.2;
      // brazos arriba en el salto; uno de cada tres saluda con un brazo siempre en alto
      n.brazos.forEach((b, j) => { const k = n.saluda && j === 0 ? 0.82 + Math.sin(tiempo * 9 + n.fase) * 0.18 : Math.min(1, 0.12 + s * 1.05); b.h.quaternion.slerpQuaternions(b.abajo, b.alto, suave(k)); });
    }
    // bombillas: los colores corren por las guirnaldas
    const paso = Math.floor(tiempo * 3); if (paso !== bombillas.userData.paso) { bombillas.userData.paso = paso; for (let i = 0; i < N_BOMBILLAS; i++) bombillas.setColorAt(i, color.set(COLORES[(i + paso) % 4])); bombillas.instanceColor.needsUpdate = true; }
    resplandor.material.opacity = 0.5 + Math.sin(tiempo * 1.7) * 0.08; estrella[1].scale.setScalar(11 + Math.sin(tiempo * 2.1) * 1.8);
    if (tiempo > proximoFuego) { cohete(); proximoFuego = tiempo + 0.28 + Math.random() * 0.4; }
    for (let i = 0; i < N_FUEGO; i++) {
      if (tFuego[i] <= 0) continue;
      const j = i * 3, freno = Math.max(0, 1 - 1.5 * dt); tFuego[i] -= dt; vFuego[j] *= freno; vFuego[j + 1] = vFuego[j + 1] * freno - 2 * dt; vFuego[j + 2] *= freno;
      pFuego[j] += vFuego[j] * dt; pFuego[j + 1] += vFuego[j + 1] * dt; pFuego[j + 2] += vFuego[j + 2] * dt;
      const luz = Math.max(0, Math.min(1, tFuego[i] / 0.9)); cFuego[j] = bFuego[j] * luz; cFuego[j + 1] = bFuego[j + 1] * luz; cFuego[j + 2] = bFuego[j + 2] * luz;
    }
    geoFuego.attributes.position.needsUpdate = geoFuego.attributes.color.needsUpdate = true;
    papel.forEach((p, i) => {
      p.y -= p.v * dt; if (p.y < 0.1) { p.y = 8.5 + Math.random(); p.x = (Math.random() * 2 - 1) * 7.5; }
      euler.set(tiempo * p.g + p.f, tiempo * p.g * 0.7, p.f); q.setFromEuler(euler);
      m4.compose(pos.set(p.x + Math.sin(tiempo * 1.3 + p.f) * 0.35, p.y, p.z), q, esc); confeti.setMatrixAt(i, m4);
    });
    confeti.instanceMatrix.needsUpdate = true;
  }
  escena.userData.soltar = () => { for (const t of [texAd, texEstrella, sombra]) t.dispose(); };
  return { escena, camara, actualizar, colocar,
    prueba: { estado: () => ({ fiesta: true, tiempo, orden, saludan: reyes.map(r => r.nombre), ninos: ninos.length, brazos: ninos.map(n => n.brazos.length), cohetes, confeti: N_CONFETI, salto: Math.max(...ninos.map(n => n.modelo.position.y - n.y0)) }), avanzar(s) { for (let t = 0; t < s; t += 0.05) actualizar(0.05); } } };
}
