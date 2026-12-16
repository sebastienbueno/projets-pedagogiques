// La felicitación de los Reyes (pantalla de victoria). Una escena corta, y después la fiesta sigue:
//   1. la estrella del camino baja del cielo y se posa encima del telón: se encienden las luces del estrado;
//   2. el telón se abre: los tres Reyes salen juntos, el héroe del alumno en el centro, y avanzan hasta el borde;
//   3. saludan al jugador (« ¡Muy bien! »), fuegos artificiales y cañones de confeti;
//   4. le lanzan caramelos, hacia la cámara (« ¡Felices Reyes! »);
//   5. la cámara se aleja: abajo se cuentan los aciertos. Los Reyes siguen saludando y lanzando caramelos.
// Los textos y la puntuación van en la pantalla HTML (#final), encima: esta escena avisa de cada momento con alMomento(nombre).
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { ajustar, texturaHalo } from './motor.js?v=25';
import { crearRey } from './personajes.js?v=25';
import { IDS } from './textos.js?v=25';

const A = 'assets/';
const ALTO_ESTRADO = 1.1, PISO = ALTO_ESTRADO + 0.05, ALTO_GRADA = 0.38, Z_TELON = -1.3, Z_FONDO = -3.2, ALTO_TELON = 2.9, MEDIO_TELON = 3.75;
const N_FUEGO = 1500, N_POLVO = 420, N_CONFETI = 260, N_BOMBILLAS = 74, N_ESTRELLAS = 260, N_CARAMELOS = 48;
// los niños: [x, z, en la tarima de los Reyes]. Nadie tapa a nadie: dos a cada lado de los Reyes y cuatro en la grada, delante de los huecos
const SITIOS_NINOS = [[-3.12, -0.1, true], [3.12, -0.1, true], [-3.92, 0.25, true], [3.92, 0.25, true], [-1.02, 1.7, false], [1.02, 1.7, false], [-2.62, 1.85, false], [2.62, 1.85, false]];
const COLORES = [0xf4c65a, 0xe2483d, 0x3aa0ff, 0x45c46a, 0xffffff, 0xff8ad0], FUEGOS = [0xffc94d, 0xff5a4d, 0x4da6ff, 0x5ad67a, 0xff8ad0, 0xffffff];
// el guion, en segundos de escena
const T_COMETA = 0.35, T_POSA = 1.95, T_TELON = 2.25, DURA_TELON = 1.25, T_ANDAR = 2.65, PAUSA_LANZO = 2.0, PAUSA_FELICES = 2.3, PAUSA_CUENTA = 1.5, DURA_ALEJA = 1.8;
const MOMENTOS = ['luces', 'telon', 'titulo', 'caramelos', 'felices', 'cuenta'];

export async function crear({ heroe, cargador }) {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(38, 1, 0.3, 300); escena.add(camara);
  const centro = IDS.includes(heroe) ? heroe : IDS[0], orden = IDS.filter(id => id !== centro); orden.splice(1, 0, centro);       // el héroe, en el centro
  const [gCasa, gNino, gNina, gCaramelo, ...gReyes] = await Promise.all(
    ['objetos/casa', 'personajes/nino', 'personajes/nina', 'objetos/caramelo_ligero', ...orden.map(id => 'personajes/' + id)].map(n => cargador.glb(A + n + '.glb')));
  const texturas = [], lienzo = (w, h, pinta) => { const c = document.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texturas.push(t); return t; };
  const halo = (color, fuerza) => { const t = texturaHalo(color, fuerza); texturas.push(t); return t; };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), color = new THREE.Color(), v3 = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1), nada = new THREE.Matrix4().makeScale(0, 0, 0);
  const suave = k => k * k * (3 - 2 * k), entre = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a)));

  // ---------- la plaza, de noche ----------
  escena.background = new THREE.Color(0x070c24); escena.fog = new THREE.Fog(0x0a1230, 30, 120);
  { const p = new Float32Array(N_ESTRELLAS * 3);
    for (let i = 0; i < N_ESTRELLAS; i++) { v3.setFromSphericalCoords(180, Math.acos(Math.random() * 0.92), Math.PI * (0.5 + Math.random())); p.set([v3.x, v3.y, v3.z], i * 3); }      // media bóveda, detrás del estrado
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const e = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 2.2, sizeAttenuation: false, fog: false, depthWrite: false, transparent: true, opacity: 0.85 })); e.frustumCulled = false; escena.add(e); }
  const cielo = new THREE.HemisphereLight(0xcdd6ff, 0x5a4030, 0.75), foco = new THREE.DirectionalLight(0xffe6c0, 0.35); foco.position.set(2.5, 7, 9); escena.add(cielo, foco);
  const texAd = lienzo(128, 128, g => { g.fillStyle = '#9d8f7c'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#84776688'; g.lineWidth = 3; for (let i = -1; i <= 2; i++) { g.strokeRect(i * 64, 0, 64, 64); g.strokeRect(i * 64 + 32, 64, 64, 64); } });
  texAd.wrapS = texAd.wrapT = THREE.RepeatWrapping; texAd.repeat.set(36, 36); texAd.anisotropy = 4;
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshLambertMaterial({ map: texAd })); p.rotation.x = -Math.PI / 2; p.position.z = -10; escena.add(p); }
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

  // ---------- el estrado: la tarima de los Reyes, con su telón, y una grada delante para los niños ----------
  const caja3 = (ancho, alto, hondo, tinte, x, y, z, basico = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, hondo), basico ? new THREE.MeshBasicMaterial({ color: tinte, fog: false }) : new THREE.MeshLambertMaterial({ color: tinte })); m.position.set(x, y, z); escena.add(m); return m; };
  caja3(9.8, ALTO_ESTRADO, 4.7, 0x4a2a1c, 0, ALTO_ESTRADO / 2, -1.35); caja3(9.6, 0.05, 4.5, 0xa3182c, 0, ALTO_ESTRADO + 0.025, -1.35); caja3(9.9, 0.12, 0.1, 0xd9a441, 0, ALTO_ESTRADO - 0.02, 1.03);
  caja3(10.6, ALTO_GRADA, 1.5, 0x5a3422, 0, ALTO_GRADA / 2, 1.75); caja3(10.4, 0.04, 1.3, 0xa3182c, 0, ALTO_GRADA + 0.02, 1.75); caja3(10.7, 0.1, 0.1, 0xd9a441, 0, ALTO_GRADA - 0.02, 2.53);
  // el fondo del escenario: un cielo azul con estrellas doradas; delante, los rayos de la estrella
  const texFondo = lienzo(512, 256, (g, w, h) => {
    const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#0b1740'); d.addColorStop(1, '#1b2f7a'); g.fillStyle = d; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4c65a';
    for (let i = 0; i < 46; i++) { const x = (i * 97 % 500) + 6, y = (i * 53 % 236) + 10, r = 2 + (i * 7 % 5); g.globalAlpha = 0.35 + (i % 4) * 0.18; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? r * 0.38 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
    g.globalAlpha = 1; g.strokeStyle = '#d9a441'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
  });
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(MEDIO_TELON * 2 + 0.3, ALTO_TELON + 0.1), new THREE.MeshBasicMaterial({ map: texFondo, fog: false })); p.position.set(0, PISO + ALTO_TELON / 2, Z_FONDO); escena.add(p); }
  for (const s of [-1, 1]) caja3(0.12, ALTO_TELON + 0.1, Z_TELON - Z_FONDO, 0x3a0d18, s * (MEDIO_TELON + 0.16), PISO + ALTO_TELON / 2, (Z_TELON + Z_FONDO) / 2);       // los laterales
  const texRayos = lienzo(512, 512, (g, w) => {
    g.translate(w / 2, w / 2);
    for (let i = 0; i < 18; i++) { g.rotate(Math.PI / 9); const d = g.createLinearGradient(0, 0, 0, -w / 2); d.addColorStop(0, 'rgba(255,230,160,0.9)'); d.addColorStop(0.55, 'rgba(255,205,110,0.35)'); d.addColorStop(1, 'rgba(255,200,100,0)');
      g.fillStyle = d; g.beginPath(); g.moveTo(0, 0); g.lineTo(-w * (i % 2 ? 0.035 : 0.06), -w / 2); g.lineTo(w * (i % 2 ? 0.035 : 0.06), -w / 2); g.fill(); }
  });
  const rayos = [1, -1].map((sentido, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texRayos, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.position.set(0, PISO + 1.55, Z_FONDO + 0.06 + i * 0.03); m.scale.setScalar(i ? 5.6 : 7.4); m.userData.sentido = sentido; escena.add(m); return m; });
  const resplandor = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo('255,214,130', 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }));
  resplandor.position.set(0, PISO + 1.4, Z_FONDO + 0.2); resplandor.scale.set(11, 6.5, 1); escena.add(resplandor);
  // el telón: dos mitades con pliegues; al abrirse, cada una se recoge hacia su columna
  const texTelon = lienzo(512, 256, (g, w, h) => {
    for (let x = 0; x < w; x++) { const s = Math.sin(x / w * Math.PI * 2 * 7), l = 0.5 + 0.5 * s; g.fillStyle = `rgb(${Math.round(92 + 86 * l)},${Math.round(12 + 18 * l)},${Math.round(26 + 22 * l)})`; g.fillRect(x, 0, 1, h); }
    const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, 'rgba(0,0,0,0.35)'); d.addColorStop(0.25, 'rgba(0,0,0,0)'); d.addColorStop(1, 'rgba(0,0,0,0.12)'); g.fillStyle = d; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9a441'; g.fillRect(0, h - 26, w, 9); g.fillStyle = '#f4d58d'; for (let x = 6; x < w; x += 18) { g.beginPath(); g.arc(x, h - 9, 5, 0, 6.3); g.fill(); }
  });
  const PLIEGUES = 28;
  const telon = [-1, 1].map(lado => {
    const geo = new THREE.PlaneGeometry(1, ALTO_TELON, PLIEGUES, 1), m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: texTelon, side: THREE.DoubleSide }));
    m.position.set(0, PISO + ALTO_TELON / 2, Z_TELON); escena.add(m); return { lado, geo, m };
  });
  function ponerTelon(k) {                                          // k: 0 cerrado, 1 abierto. El borde de fuera no se mueve; el de dentro se recoge
    const ancho = MEDIO_TELON * (1 - 0.78 * suave(k)), hondo = 0.05 + 0.13 * suave(k);
    for (const { lado, geo } of telon) {
      const p = geo.attributes.position;
      for (let i = 0; i <= PLIEGUES; i++) for (let j = 0; j < 2; j++) { const u = i / PLIEGUES, n = j * (PLIEGUES + 1) + i, uu = lado < 0 ? u : 1 - u;         // uu: 0 en el borde de fuera
        p.setX(n, lado * (MEDIO_TELON - uu * ancho) + (j ? Math.sin(uu * 9 + k * 4) * 0.05 * k * (1 - k) * 4 * lado : 0)); p.setZ(n, Math.sin(uu * Math.PI * 2 * 7) * hondo); }
      p.needsUpdate = true; geo.computeVertexNormals();
    }
  }
  ponerTelon(0);
  // las columnas, la barra dorada de arriba y la estrella que la corona
  for (const s of [-1, 1]) { caja3(0.46, ALTO_TELON + 0.35, 0.46, 0x6e1322, s * (MEDIO_TELON + 0.2), PISO + (ALTO_TELON + 0.35) / 2, Z_TELON); caja3(0.6, 0.16, 0.6, 0xd9a441, s * (MEDIO_TELON + 0.2), PISO + ALTO_TELON + 0.42, Z_TELON); caja3(0.6, 0.14, 0.6, 0xd9a441, s * (MEDIO_TELON + 0.2), PISO + 0.07, Z_TELON); }
  caja3(MEDIO_TELON * 2 + 0.9, 0.3, 0.36, 0x5a0f1c, 0, PISO + ALTO_TELON + 0.12, Z_TELON); caja3(MEDIO_TELON * 2 + 1, 0.07, 0.42, 0xd9a441, 0, PISO + ALTO_TELON + 0.3, Z_TELON); caja3(MEDIO_TELON * 2 + 1, 0.06, 0.42, 0xd9a441, 0, PISO + ALTO_TELON - 0.05, Z_TELON);
  const Y_CORONA = PISO + ALTO_TELON + 0.95;
  const corona = (() => { const f = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 0.24 : 0.58; f[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }), new THREE.MeshLambertMaterial({ color: 0x8a6a2a, emissive: 0xf4c65a, emissiveIntensity: 0 }));
    m.position.set(0, Y_CORONA, Z_TELON - 0.06); escena.add(m); return m; })();
  const brilloCorona = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo('255,238,180', 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 })); brilloCorona.position.set(0, Y_CORONA, Z_TELON + 0.2); escena.add(brilloCorona);
  // bombillas de colores: el borde de la tarima, el de la grada y las dos columnas (la barra de arriba va lisa: delante se leen los títulos). Se encienden cuando la estrella se posa, del centro hacia fuera
  const bombillas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ fog: false }), N_BOMBILLAS), xBombilla = [];
  { let k = 0; const pon = (x, y, z) => { m4.makeTranslation(x, y, z); bombillas.setMatrixAt(k, m4); bombillas.setColorAt(k, color.set(0x2a2218)); xBombilla[k] = Math.abs(x) + Math.max(0, PISO + ALTO_TELON - y) * (Math.abs(x) > MEDIO_TELON ? 1 : 0); k++; };
    for (let i = 0; i < 24; i++) pon(-4.7 + i * 9.4 / 23, ALTO_ESTRADO - 0.02, 1.1);
    for (let i = 0; i < 26; i++) pon(-5.1 + i * 10.2 / 25, ALTO_GRADA - 0.02, 2.6);
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) pon(s * (MEDIO_TELON + 0.2), PISO + 0.3 + i * (ALTO_TELON - 0.45) / 11, Z_TELON + 0.26);
  }
  bombillas.frustumCulled = false; escena.add(bombillas);

  // ---------- los tres Reyes: detrás del telón, y después en sus marcas, al borde de la tarima ----------
  const sombra = halo('0,0,0', 0.55);
  const texFoco = lienzo(8, 128, (g, w, h) => { const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.75, 'rgba(255,255,255,0.35)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, w, h); });
  const geoFoco = new THREE.CylinderGeometry(0.08, 1.0, 1, 24, 1, true); geoFoco.translate(0, -0.5, 0);
  const TINTE_FOCO = { melchor: 0xdfffe0, gaspar: 0xffe2d6, baltasar: 0xdce6ff }, abajo = new THREE.Vector3(0, -1, 0);
  const reyes = gReyes.map((g, i) => {
    const r = crearRey(g, orden[i], sombra); r.sombra.scale.setScalar(1.5);
    r.marca = { x: (i - 1) * 2.05, z: i === 1 ? 0.3 : -0.15 }; r.giro = (1 - i) * 0.16; r.sale = T_ANDAR + (i === 1 ? 0.4 : i * 0.08); r.llega = false; r.reloj = 0; r.gesto = ''; r.suelta = false;
    r.objeto.position.set(r.marca.x * 0.82, PISO, -2.3); r.objeto.rotation.y = 0; r.mano = g.scene.getObjectByName('mixamorigRightHand'); escena.add(r.objeto);
    // su foco: un haz que baja desde arriba y un círculo de luz en la alfombra
    r.haz = new THREE.Mesh(geoFoco, new THREE.MeshBasicMaterial({ map: texFoco, color: TINTE_FOCO[orden[i]], transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); r.haz.frustumCulled = false; escena.add(r.haz);
    r.charco = new THREE.Mesh(new THREE.CircleGeometry(1.25, 24), new THREE.MeshBasicMaterial({ map: halo('255,236,190', 0.9), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); r.charco.rotation.x = -Math.PI / 2; escena.add(r.charco);
    return r;
  });
  const origenFoco = new THREE.Vector3(), pecho = new THREE.Vector3();
  function enfocar(r, i, luz) {
    origenFoco.set(r.marca.x * 0.45 + Math.sin(tiempo * 0.7 + i * 2) * 0.5, 9.2, 3.4); pecho.set(r.x, PISO + 0.05, r.z); v3.subVectors(pecho, origenFoco);
    const largo = v3.length(); r.haz.position.copy(origenFoco); r.haz.quaternion.setFromUnitVectors(abajo, v3.divideScalar(largo)); r.haz.scale.set(1, largo, 1); r.haz.material.opacity = 0.12 * luz;
    r.charco.position.set(r.x, PISO + 0.012, r.z); r.charco.material.opacity = 0.5 * luz;
  }

  // ---------- los niños: miran el telón; cuando salen los Reyes, saltan con los brazos en alto ----------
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
    caja.add(modelo, s); caja.position.set(x, (tarima ? PISO : ALTO_GRADA + 0.04), z); escena.add(caja);
    return { caja, modelo, brazos, y0: modelo.position.y, fase: i * 1.9, giro: -Math.sign(x) * 0.14, mira: Math.atan2(-x * 0.75, Z_TELON - z), ritmo: 5.6 + (i * 5 % 4) * 0.45, saluda: i % 3 === 2 };
  });

  // ---------- chispas: fuegos artificiales (lejos, grandes) y polvo de estrella (cerca, fino) ----------
  function chispas(n, grosor) {
    const p = new Float32Array(n * 3), c = new Float32Array(n * 3), v = new Float32Array(n * 3), b = new Float32Array(n * 3), t = new Float32Array(n), dura = new Float32Array(n).fill(1), peso = new Float32Array(n);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const puntos = new THREE.Points(geo, new THREE.PointsMaterial({ size: grosor, map: halo('255,255,255', 1), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    puntos.frustumCulled = false; escena.add(puntos);
    let k = 0;
    return {
      echar(x, y, z, vx, vy, vz, tinte, vida, gravedad = 2) { const i = k * 3; p[i] = x; p[i + 1] = y; p[i + 2] = z; v[i] = vx; v[i + 1] = vy; v[i + 2] = vz; b[i] = tinte.r; b[i + 1] = tinte.g; b[i + 2] = tinte.b; t[k] = dura[k] = vida; peso[k] = gravedad; k = (k + 1) % n; },
      mover(dt, freno = 1.5) {
        const f = Math.max(0, 1 - freno * dt);
        for (let i = 0; i < n; i++) {
          const j = i * 3; if (t[i] <= 0) { if (c[j] || c[j + 1] || c[j + 2]) c[j] = c[j + 1] = c[j + 2] = 0; continue; }
          t[i] -= dt; v[j] *= f; v[j + 1] = v[j + 1] * f - peso[i] * dt; v[j + 2] *= f; p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
          const luz = Math.max(0, Math.min(1, t[i] / (dura[i] * 0.6))); c[j] = b[j] * luz; c[j + 1] = b[j + 1] * luz; c[j + 2] = b[j + 2] * luz;
        }
        geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      },
    };
  }
  const fuego = chispas(N_FUEGO, 1.9), polvo = chispas(N_POLVO, 0.3), oro = new THREE.Color(0xffd98a), blanco = new THREE.Color(0xfff6dc);
  const cohetes = []; let nCohetes = 0, proximoFuego = 1e9;
  function cohete(x = null) {                                       // sube con su estela y estalla por encima de las casas; uno de cada tres, a un lado de los títulos
    const lado = nCohetes % 3 === 0 ? 0 : nCohetes % 3 === 1 ? -1 : 1; nCohetes++;
    cohetes.push({ x: x ?? (lado ? lado * (8.5 + Math.random() * 8) : (Math.random() * 2 - 1) * 7), y: 6, z: -24 - Math.random() * 5, meta: 9.5 + Math.random() * 4.2, tinte: new THREE.Color(FUEGOS[Math.floor(Math.random() * FUEGOS.length)]), tipo: nCohetes % 4 });
  }
  function estallar(c) {
    const anillo = c.tipo === 1, sauce = c.tipo === 3, n = sauce ? 110 : anillo ? 64 : 90, tinte = sauce ? oro : c.tinte, inclina = Math.random() * 0.9 - 0.45;
    for (let j = 0; j < n; j++) {
      let u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), vel = sauce ? 2.6 + Math.random() * 3 : 4.5 + Math.random() * 4;
      if (anillo) { a = j / n * 6.283; u = Math.sin(a) * inclina; r = 1; vel = 6.4; }
      fuego.echar(c.x, c.y, c.z, r * Math.cos(a) * vel, (anillo ? Math.sin(a) * Math.cos(inclina) : u) * vel, anillo ? u * vel * 0.4 : r * Math.sin(a) * vel, j % 7 === 0 && !sauce ? blanco : tinte, (sauce ? 2.1 : 1.4) + Math.random() * 0.7, sauce ? 3.4 : 2);
    }
  }
  function nube(x, y, z, n, fuerza, vida, tinte = oro) { for (let j = 0; j < n; j++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), vel = fuerza * (0.35 + Math.random() * 0.65); polvo.echar(x, y, z, r * Math.cos(a) * vel, u * vel, r * Math.sin(a) * vel, j % 3 ? tinte : blanco, vida * (0.6 + Math.random() * 0.6), 0.8); } }

  // ---------- la estrella del camino: espera en el cielo, baja como un cometa y se posa encima del telón ----------
  const texEstrella = lienzo(256, 256, (g, w) => {
    const d = g.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2); d.addColorStop(0, 'rgba(255,250,225,1)'); d.addColorStop(0.16, 'rgba(255,236,170,0.75)'); d.addColorStop(0.5, 'rgba(255,220,140,0.16)'); d.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = d; g.fillRect(0, 0, w, w);
    g.translate(w / 2, w / 2); g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); const r = g.createLinearGradient(0, 0, 0, -w / 2); r.addColorStop(0, 'rgba(255,248,215,0.95)'); r.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = r; g.beginPath(); g.moveTo(-7, 0); g.lineTo(0, -w / 2); g.lineTo(7, 0); g.fill(); }
  }), CIELO = new THREE.Vector3(8.5, 12.5, -30), POSADA = new THREE.Vector3(0, Y_CORONA, Z_TELON + 0.15), cometa = new THREE.Vector3().copy(CIELO);
  const estrella = [5.2, 8].map((t, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texEstrella, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: i ? 0.4 : 1 })); sp.position.copy(CIELO); sp.scale.setScalar(t); sp.userData.t = t; escena.add(sp); return sp; });
  const destello = new THREE.Sprite(new THREE.SpriteMaterial({ map: texEstrella, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 })); destello.position.copy(POSADA); destello.renderOrder = 6; escena.add(destello);

  // ---------- los caramelos que lanzan los Reyes: hacia el jugador ----------
  const geoCaramelo = gCaramelo.scene.getObjectByProperty('isMesh', true).geometry.clone(); geoCaramelo.center(); geoCaramelo.scale(0.24, 0.24, 0.24);
  const caramelos = new THREE.InstancedMesh(geoCaramelo, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x332a22 }), N_CARAMELOS); caramelos.frustumCulled = false; escena.add(caramelos);
  const vuelos = Array.from({ length: N_CARAMELOS }, (_, i) => { caramelos.setMatrixAt(i, nada); caramelos.setColorAt(i, color.set(COLORES[i % COLORES.length])); return { t: -1, desde: new THREE.Vector3(), hasta: new THREE.Vector3() }; });
  let iCaramelo = 0, lanzados = 0; const e3 = new THREE.Euler();
  function lanzar(r, cuantos) {
    escena.updateMatrixWorld(true);
    for (let j = 0; j < cuantos; j++) {
      const c = vuelos[iCaramelo]; iCaramelo = (iCaramelo + 1) % N_CARAMELOS; lanzados++;
      if (r.mano) r.mano.getWorldPosition(c.desde); else c.desde.set(r.x + 0.4, PISO + 1.7, r.z);
      c.hasta.set(r.x * 0.5 + (Math.random() * 2 - 1) * 2.4, camara.position.y - 1.3 + Math.random() * 2, camara.position.z + 0.6); c.t = -j * 0.07; c.dura = 0.95 + Math.random() * 0.45; c.alto = 0.9 + Math.random() * 1.3; c.giro = Math.random() * 6;
    }
  }

  // ---------- confeti: dos cañones a los lados cuando los Reyes saludan; después cae sin parar ----------
  const confeti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.17), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), N_CONFETI); confeti.frustumCulled = false; escena.add(confeti);
  const papel = Array.from({ length: N_CONFETI }, (_, i) => { confeti.setColorAt(i, color.set(COLORES[i % COLORES.length])); confeti.setMatrixAt(i, nada);
    return { x: 0, y: -1, z: 0, vx: 0, vy: 0, vz: 0, v: 0.8 + Math.random() * 0.9, f: Math.random() * 6.283, g: 2 + Math.random() * 4, modo: 0 }; });       // modo 0: guardado; 1: disparado; 2: cae
  function canones() {
    papel.forEach((p, i) => {
      if (i % 5 < 3) { const lado = i % 2 ? 1 : -1; Object.assign(p, { modo: 1, x: lado * 4.9, y: ALTO_ESTRADO + 0.3, z: 1.0, vx: -lado * (0.6 + Math.random() * 4.2), vy: 6.5 + Math.random() * 5, vz: -0.4 + Math.random() * 1.6 }); }
      else Object.assign(p, { modo: 2, x: (Math.random() * 2 - 1) * 7.5, y: 6 + Math.random() * 6, z: -2.5 + Math.random() * 7.5 });
    });
  }

  // ---------- la cámara: baja con la estrella, se queda cerca de los Reyes y, para la puntuación, se aleja ----------
  let tiempo = 0, lejos = 8.6, alturaOjo = 1.65, cerca = 6, alturaCerca = 2.3, tLlegan = -1, tCuenta = -1, salto = 0, ultimoPaso = -1;
  const hechos = new Set(), mira = new THREE.Vector3(), ojo = new THREE.Vector3(), vio = [];
  const api = { alMomento: null };
  const avisar = nombre => { if (hechos.has(nombre)) return; hechos.add(nombre); vio.push(nombre); api.alMomento?.(nombre); };
  const colocar = () => {
    ajustar(camara);
    const t = Math.tan(THREE.MathUtils.degToRad(camara.fov) / 2);
    lejos = Math.max(8.6, 4.6 / (t * camara.aspect));                                                                   // los tres Reyes y los niños caben a lo ancho
    alturaOjo = Math.max(0.7, ALTO_ESTRADO + 0.95 - 0.06 * 2 * t * lejos);                                             // los Reyes, un poco por encima del centro: abajo va la puntuación
    cerca = Math.max(5.9, 3.45 / (t * camara.aspect)); alturaCerca = PISO + 0.95 + 0.06 * 2 * t * cerca;                // de cerca: los tres Reyes llenan la pantalla; arriba queda sitio para los títulos
  };
  colocar();

  function gesto(r, cual) {                                        // 'saluda', 'lanza' o 'quieto'
    r.gesto = cual; r.reloj = 0; r.suelta = false; r.nombre = '';
    if (cual === 'lanza') r.jugar('Lancer', { una: true, ritmo: 1.7 }); else r.jugar(cual === 'saluda' ? 'Saluer' : 'Idle', { ritmo: cual === 'saluda' ? [0.88, 1, 1.1][reyes.indexOf(r)] : 1 });
  }
  function actualizar(dt) {
    const antes = tiempo; tiempo += dt; const paso = t => antes < t && tiempo >= t;
    // --- la estrella ---
    const kBaja = suave(entre(T_COMETA, T_POSA, tiempo)), posada = tiempo >= T_POSA;
    if (!posada) {
      cometa.lerpVectors(CIELO, POSADA, kBaja); cometa.x += Math.sin(kBaja * Math.PI) * -5.5; cometa.y += Math.sin(kBaja * Math.PI) * 2.2;
      if (tiempo > T_COMETA) for (let j = 0; j < 3; j++) polvo.echar(cometa.x, cometa.y, cometa.z, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.2, j ? oro : blanco, 0.5 + Math.random() * 0.5, 0.6);
    }
    if (paso(T_POSA)) { cometa.copy(POSADA); nube(POSADA.x, POSADA.y, POSADA.z, 90, 5.5, 1.3); avisar('luces'); }
    const desdePosa = tiempo - T_POSA, luz = suave(entre(0, 1.3, desdePosa));
    estrella.forEach((sp, i) => { sp.position.copy(cometa); const t = posada ? (i ? 3 : 2.1) : sp.userData.t * (1 - 0.4 * kBaja); sp.material.rotation = i ? 0 : tiempo * 0.5; sp.scale.setScalar(t * (i ? 1 + Math.sin(tiempo * 2.1) * 0.16 : 1)); });
    destello.material.opacity = posada ? Math.max(0, 1 - desdePosa / 0.7) : 0; destello.scale.setScalar(posada ? 4 + desdePosa * 22 : 0.01);
    corona.material.emissiveIntensity = luz * (0.85 + Math.sin(tiempo * 3) * 0.15); corona.rotation.y = Math.sin(tiempo * 0.9) * 0.35; brilloCorona.material.opacity = luz * 0.32; brilloCorona.scale.setScalar(2.6 + Math.sin(tiempo * 2.4) * 0.3);
    cielo.intensity = 0.75 + 1.45 * luz; foco.intensity = 0.35 + 1.55 * luz;
    // --- bombillas: se encienden del centro hacia fuera; después los colores corren ---
    const pasoLuz = posada ? Math.floor(tiempo * 3) + (desdePosa < 1.6 ? Math.floor(desdePosa * 40) * 100 : 0) : -1;
    if (pasoLuz !== ultimoPaso) { ultimoPaso = pasoLuz; const frente = desdePosa * 5.2;
      for (let i = 0; i < N_BOMBILLAS; i++) bombillas.setColorAt(i, color.set(posada && xBombilla[i] <= frente ? COLORES[(i + Math.floor(tiempo * 3)) % 4] : 0x2a2218)); bombillas.instanceColor.needsUpdate = true; }
    // --- el telón ---
    const kTelon = entre(T_TELON, T_TELON + DURA_TELON, tiempo);
    if (kTelon > 0 && (kTelon < 1 || !telon.abierto)) { ponerTelon(kTelon); telon.abierto = kTelon >= 1; }
    if (paso(T_TELON)) avisar('telon');
    const gloria = suave(entre(T_TELON, T_TELON + 1.6, tiempo));
    rayos.forEach((m, i) => { m.rotation.z += dt * 0.16 * m.userData.sentido; m.material.opacity = gloria * (i ? 0.5 : 0.36) * (0.85 + Math.sin(tiempo * 1.7 + i) * 0.15); });
    resplandor.material.opacity = gloria * (0.5 + Math.sin(tiempo * 1.7) * 0.08);
    if (gloria > 0 && Math.random() < dt * 14) polvo.echar((Math.random() * 2 - 1) * 3.4, PISO + Math.random() * 0.4, Z_TELON + 0.4 + Math.random() * 1.6, (Math.random() - 0.5) * 0.3, 0.5 + Math.random() * 0.7, 0, oro, 1.6 + Math.random(), -0.15);      // polvo dorado que sube alrededor de los Reyes
    // --- los Reyes ---
    reyes.forEach((r, i) => {
      if (!r.llega && tiempo >= r.sale) {
        if (r.irA(r.marca.x, r.marca.z, 1.25, dt, 0.06)) { r.llega = true; r.objeto.position.set(r.marca.x, PISO, r.marca.z); r.jugar('Idle'); } else r.jugar('Walking', { ritmo: 0.9 });
      }
      if (r.llega) { let d = r.giro - r.objeto.rotation.y; r.objeto.rotation.y += d * Math.min(1, dt * 5); }
      r.reloj += dt;
      if (r.gesto === 'lanza') {
        if (!r.suelta && r.reloj >= 0.55) { r.suelta = true; lanzar(r, tCuenta < 0 ? 7 : 4); }
        if (r.reloj > 1.3) gesto(r, 'saluda');
      } else if (tCuenta >= 0 && r.gesto === 'saluda' && r.reloj > r.turno) { gesto(r, 'lanza'); r.turno = 6.5 + Math.random() * 3; }       // la fiesta sigue: de vez en cuando, cada Rey lanza más caramelos
      r.actualizar(dt); enfocar(r, i, gloria);
    });
    if (tLlegan < 0 && reyes.every(r => r.llega)) {                 // los tres en su marca: saludan al jugador
      tLlegan = tiempo; reyes.forEach(r => gesto(r, 'saluda')); canones(); proximoFuego = tiempo; for (let j = 0; j < 3; j++) cohete((j - 1) * 9); avisar('titulo');
      for (const r of reyes) nube(r.x, PISO + 1.2, r.z + 0.3, 26, 3.2, 1.1);
    }
    if (tLlegan >= 0) {
      const t = tiempo - tLlegan, a = antes - tLlegan, pasa = x => a < x && t >= x;
      reyes.forEach((r, i) => { if (pasa(PAUSA_LANZO + [0.25, 0, 0.5][i])) gesto(r, 'lanza'); });
      if (pasa(PAUSA_LANZO + 0.5)) avisar('caramelos');
      if (pasa(PAUSA_LANZO + PAUSA_FELICES)) { avisar('felices'); for (let j = 0; j < 5; j++) cohete((j - 2) * 6.5); nube(POSADA.x, POSADA.y, POSADA.z, 60, 4.5, 1.2); }
      if (pasa(PAUSA_LANZO + PAUSA_FELICES + PAUSA_CUENTA)) { tCuenta = tiempo; reyes.forEach((r, i) => { r.turno = 3.5 + i * 2.6; }); avisar('cuenta'); }
    }
    // --- los niños ---
    const fiesta = suave(entre(T_TELON + 0.3, T_TELON + 1.5, tiempo)), vuelta = suave(entre(0, 1.1, tLlegan < 0 ? 0 : tiempo - tLlegan)); salto = 0;
    for (const n of ninos) {
      const s = Math.abs(Math.sin(tiempo * n.ritmo * (0.55 + 0.45 * fiesta) + n.fase)), alza = s * (0.07 + 0.23 * fiesta); n.modelo.position.y = n.y0 + alza; salto = Math.max(salto, alza);
      let d = n.giro - n.mira; d = Math.atan2(Math.sin(d), Math.cos(d)); n.caja.rotation.y = n.mira + d * vuelta + Math.sin(tiempo * 2.3 + n.fase) * 0.2 * vuelta;
      // brazos arriba en el salto; uno de cada tres saluda con un brazo siempre en alto
      n.brazos.forEach((b, j) => { const k = fiesta * (n.saluda && j === 0 ? 0.82 + Math.sin(tiempo * 9 + n.fase) * 0.18 : Math.min(1, 0.12 + s * 1.05)); b.h.quaternion.slerpQuaternions(b.abajo, b.alto, suave(Math.min(1, Math.max(0, k)))); });
    }
    // --- fuegos ---
    if (tiempo > proximoFuego) { cohete(); proximoFuego = tiempo + 0.3 + Math.random() * 0.45; }
    for (let i = cohetes.length - 1; i >= 0; i--) { const c = cohetes[i]; c.y += 13 * dt; fuego.echar(c.x + (Math.random() - 0.5) * 0.2, c.y, c.z, 0, -1.5, 0, oro, 0.32, 0); if (c.y >= c.meta) { estallar(c); cohetes.splice(i, 1); } }
    fuego.mover(dt); polvo.mover(dt, 2.2);
    // --- caramelos ---
    let hay = false;
    vuelos.forEach((c, i) => {
      if (c.t < -5) return; c.t += dt; hay = true;
      if (c.t < 0) return;
      const k = c.t / c.dura; if (k >= 1) { c.t = -9; caramelos.setMatrixAt(i, nada); return; }
      v3.lerpVectors(c.desde, c.hasta, k); v3.y += Math.sin(k * Math.PI) * c.alto; e3.set(c.giro + c.t * 5, c.giro * 2 + c.t * 3, c.t * 4); caramelos.setMatrixAt(i, m4.compose(v3, q.setFromEuler(e3), uno));
    });
    if (hay) caramelos.instanceMatrix.needsUpdate = true;
    // --- confeti ---
    papel.forEach((p, i) => {
      if (p.modo === 0) return;
      if (p.modo === 1) { p.vy -= 9 * dt; const f = Math.max(0, 1 - 1.6 * dt); p.vx *= f; p.vz *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.vy < -p.v) p.modo = 2; }
      else { p.y -= p.v * dt; if (p.y < 0.1) { p.y = 8.5 + Math.random(); p.x = (Math.random() * 2 - 1) * 7.5; p.z = -2.5 + Math.random() * 7.5; } }
      e3.set(tiempo * p.g + p.f, tiempo * p.g * 0.7, p.f); q.setFromEuler(e3);
      m4.compose(v3.set(p.x + (p.modo === 2 ? Math.sin(tiempo * 1.3 + p.f) * 0.35 : 0), p.y, p.z), q, uno); confeti.setMatrixAt(i, m4);
    });
    confeti.instanceMatrix.needsUpdate = true;
    // --- la cámara ---
    const kLlega = suave(entre(0, T_TELON + 0.2, tiempo)), kAleja = tCuenta < 0 ? 0 : suave(entre(0, DURA_ALEJA, tiempo - tCuenta));
    const dist = cerca + (lejos - cerca) * kAleja, alturaY = alturaCerca + (alturaOjo - alturaCerca) * kAleja, vaiven = Math.sin(tiempo * 0.28) * 0.45 * kLlega;
    ojo.set(vaiven + (1 - kLlega) * 1.6, alturaY + (1 - kLlega) * 2.4 + 0.12, dist * (1 + 0.5 * (1 - kLlega)));
    mira.set(0, alturaY, 0); if (kLlega < 1) mira.lerpVectors(v3.copy(cometa).multiplyScalar(0.55).setY(cometa.y * 0.8), mira, kLlega);
    camara.position.copy(ojo); camara.lookAt(mira);
  }
  // el alumno toca la pantalla: se pasa a la fiesta, con la puntuación (los momentos que faltan se avisan en orden)
  function saltar() {
    if (tCuenta >= 0) return;
    if (tiempo < T_POSA) { tiempo = T_POSA; cometa.copy(POSADA); }
    ponerTelon(1); telon.abierto = true; ultimoPaso = -2;
    reyes.forEach((r, i) => { r.llega = true; r.objeto.position.set(r.marca.x, PISO, r.marca.z); r.objeto.rotation.y = r.giro; gesto(r, 'saluda'); r.turno = 2.5 + i * 2.6; });
    if (tLlegan < 0) { canones(); proximoFuego = tiempo; }
    const ahora = Math.max(tiempo, T_TELON + 2); tiempo = ahora; tLlegan = ahora - (PAUSA_LANZO + PAUSA_FELICES + PAUSA_CUENTA); tCuenta = ahora - DURA_ALEJA;
    MOMENTOS.forEach(avisar);
  }
  escena.userData.soltar = () => { for (const t of texturas) t.dispose(); geoFoco.dispose(); };
  Object.assign(api, { escena, camara, actualizar, colocar, saltar,
    prueba: { estado: () => ({ fiesta: true, tiempo, orden, momentos: [...vio], llegan: reyes.map(r => r.llega), gestos: reyes.map(r => r.gesto), saludan: reyes.map(r => r.nombre), telon: telon.abierto === true, cuenta: tCuenta >= 0, ninos: ninos.length, brazos: ninos.map(n => n.brazos.length),
        cohetes: nCohetes, caramelos: lanzados, confeti: papel.filter(p => p.modo).length, salto, reyes: reyes.map(r => ({ x: r.x, z: r.z })), camara: camara.position.toArray() }),
      avanzar(s) { for (let t = 0; t < s; t += 0.05) actualizar(0.05); }, saltar } });
  return api;
}
