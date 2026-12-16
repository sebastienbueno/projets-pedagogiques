// Nivel 4 — « La cabalgata » (ciudad española, noche del 5 de enero). Tres partes:
//  A. La calle: en cada parada esperan dos grupos de niños, uno bajo ESPAÑA y otro bajo FRANCIA (lados al azar);
//     el alumno lee la frase y lanza el caramelo al grupo correcto. Las frases falladas vuelven al final de la calle.
//  B. Las luces de Navidad, en la plaza peatonal: la carroza aparca delante de las vallas. Cada trozo de frase es un rótulo luminoso apagado, de pie en la plaza.
//     El Rey lanza una estrella a un rótulo: se enciende, sube y se cuelga de la guirnalda, a continuación del rótulo del país:
//     el orden de las palabras es el orden en la guirnalda. La primera frase la forma el juego, de ejemplo; las cuatro siguientes, el alumno.
//     Los niños miran desde detrás de las vallas del fondo: son el público. Ningún niño pisa la calzada.
//  C. La plaza, sin error posible: cada niño que recibe un caramelo trae una frase y corre bajo la banderola de su país.
//     Al final, fuegos artificiales y las ocho frases juntas, en dos columnas.
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { renderer, asentar, cartel, texturaHalo } from './motor.js?v=20';
import { crearRey } from './personajes.js?v=20';
import { leerMando, tomarAccion, marcarAccionPosible } from './controles.js?v=20';
import * as ui from './interfaz.js?v=20';
import { NIVEL4 } from './textos.js?v=20';

const A = 'assets/';
const VEL = 1.4, ANCHO = 4.2, COLORES = [0xe63946, 0xf4c65a, 0x2a9d8f, 0xfdf8ea, 0xf28482, 0x4f7cff];
const PARADAS = 8, PASO = 7.25, Z_GRUPO0 = -35.75, DELANTE = 7;        // cada parada cae entre dos farolas; la n.º 8 es el final de la calle
const zGrupo = k => Z_GRUPO0 - k * PASO, zParada = k => zGrupo(k) + DELANTE, Z_PLAZA = zParada(PARADAS);
const CONJUNTOS = 3, X_GRUPO = 5.6, SITIOS = [[-0.8, 0.3], [0, -0.35], [0.8, 0.15]], Y_CARTEL = 3.3, ALTO_CARTEL = 0.85;
const OTRO = { espana: 'francia', francia: 'espana' };
// la plaza: peatonal y un poco más alta que la calzada, al final de la calle. La carroza aparca delante de las vallas
const FILAS_CALLE = 18, Z_BORDE = 14 - (FILAS_CALLE - 1) * 6.3 - 3.1, LARGO_CALLE = 50 - Z_BORDE, MEDIA_PLAZA = 14, Y_PLAZA = 0.17, Z_FONDO = Z_BORDE - 4 * 6.3;
const Z_PARQUE = Z_BORDE + 2.6, Z_VALLA = Z_BORDE - 0.7, Z_FILA = Z_PARQUE - 6.6, Z_GUIRNALDA = Z_FILA - 0.5, Z_PUBLICO = Z_PARQUE - 14.9;
// parte B: los rótulos apagados esperan de pie, en fila; encendidos, cuelgan de la guirnalda. Un punto del rótulo pintado mide U metros
const FRASES_B = 4, MAX_TROZOS = 5, U = 1 / 190, HUECO = 0.34, SEP = 0.65, ANCHO_FILA = 16.2, ANCHO_FRASE = 15.2, Y_COLGADO = 3.0, Y_CABLE = 3.9, X_POSTE = 10.6;
const BOMBILLAS = [0xffd76a, 0xff6b5a, 0x7be08a, 0x6fb7ff], APAGADO = 0x9a958a;
const rotulo = t => t.replace(/\.$/, '').toUpperCase();
// parte C
const CORREDORES = 8, X_BANDERA = 8.4, Z_BANDERA = Z_PARQUE - 13, N_FUEGO = 640;

export async function crear({ heroe: idHeroe, cargador, alTerminar }) {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(55, 1, 0.3, 400);
  const [cielo, gCasa, gFarola, gCarroza, gCaramelo, gNino, gNina, gRey] = await Promise.all([
    cargador.textura(A + 'cielos/cielo_ciudad_noche_2576x1288.jpg'),
    ...['objetos/casa', 'objetos/farola_ligera', 'objetos/carroza', 'objetos/caramelo_ligero', 'personajes/nino', 'personajes/nina', 'personajes/' + idHeroe].map(n => cargador.glb(A + n + '.glb'))]);

  // ---------- decorado: la calle se construye aquí ----------
  cielo.mapping = THREE.EquirectangularReflectionMapping; cielo.colorSpace = THREE.SRGBColorSpace;
  escena.background = cielo; escena.backgroundRotation.y = Math.PI * 0.75;
  escena.fog = new THREE.Fog(0x0d1838, 35, 120);
  escena.add(new THREE.HemisphereLight(0xb9c8ff, 0x4a3524, 1.9));
  const luna = new THREE.DirectionalLight(0xffe2b8, 1.5); luna.position.set(4, 10, 8); escena.add(luna);
  const plano = (ancho, largo, color, x, y, zc = -45) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, largo), new THREE.MeshLambertMaterial({ color })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, zc); escena.add(m); return m; };
  plano(60, 190, 0x2a2622, 0, -0.02); plano(ANCHO * 2, LARGO_CALLE, 0x4a4540, 0, 0, 50 - LARGO_CALLE / 2);                       // suelo y calzada
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, LARGO_CALLE), new THREE.MeshLambertMaterial({ color: 0x8d8072 })); a.position.set(s * (ANCHO + 1.7), 0.08, 50 - LARGO_CALLE / 2); escena.add(a); }
  // la plaza peatonal: adoquines claros y un bordillo donde acaba la calzada
  const cAd = document.createElement('canvas'); cAd.width = cAd.height = 128;
  { const g = cAd.getContext('2d'); g.fillStyle = '#9d8f7c'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#84776688'; g.lineWidth = 3; for (let i = -1; i <= 2; i++) { g.strokeRect(i * 64, 0, 64, 64); g.strokeRect(i * 64 + 32, 64, 64, 64); } }
  const texAd = new THREE.CanvasTexture(cAd); texAd.colorSpace = THREE.SRGBColorSpace; texAd.wrapS = texAd.wrapT = THREE.RepeatWrapping; texAd.repeat.set(14, 12.5); texAd.anisotropy = 4;
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(MEDIA_PLAZA * 2 + 0.4, Z_BORDE - Z_FONDO + 0.2), new THREE.MeshLambertMaterial({ map: texAd })); p.rotation.x = -Math.PI / 2; p.position.set(0, Y_PLAZA, (Z_BORDE + Z_FONDO) / 2); escena.add(p);
    const b = new THREE.Mesh(new THREE.BoxGeometry(ANCHO * 2 + 6.8, Y_PLAZA, 0.3), new THREE.MeshLambertMaterial({ color: 0x8d8072 })); b.position.set(0, Y_PLAZA / 2, Z_BORDE - 0.14); escena.add(b); }
  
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
  const casas = [], farolas = [];
  for (let i = 0; i < FILAS_CALLE; i++) for (const s of [-1, 1]) casas.push([s * (ANCHO + 3.4 + 3.1), 14 - i * 6.3, s < 0 ? Math.PI / 2 : -Math.PI / 2]);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) casas.push([s * (MEDIA_PLAZA + 3.1), Z_BORDE - 3.15 - i * 6.3, s < 0 ? Math.PI / 2 : -Math.PI / 2]);      // los lados de la plaza
  for (let i = 0; i < 6; i++) casas.push([(i - 2.5) * 6.2, Z_FONDO - 3.1, 0]);                                                                              // el fondo
  repetir(gCasa, casas, 7.4, 6.2);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) farolas.push([s * (ANCHO + 2.9), 4 - i * 14.5 - (s > 0 ? 7 : 0), s < 0 ? Math.PI / 2 : -Math.PI / 2]);
  for (const s of [-1, 1]) farolas.push([s * 12.9, Z_PARQUE - 9.5, s < 0 ? Math.PI / 2 : -Math.PI / 2], [s * 12.9, Z_PARQUE - 17, s < 0 ? Math.PI / 2 : -Math.PI / 2]);      // las de la plaza
  repetir(gFarola, farolas, 3.6);
  const texLuz = texturaHalo('255,205,120', 0.95);
  farolas.forEach(([x, z]) => {                                 // luz cálida en cada linterna (sin luces reales)
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texLuz, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.position.set(x, 3.2, z); s.scale.setScalar(2.6); escena.add(s);
    const c = new THREE.Mesh(new THREE.CircleGeometry(3.2, 20), new THREE.MeshBasicMaterial({ map: texLuz, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); c.rotation.x = -Math.PI / 2; c.position.set(x, 0.2, z); escena.add(c);
  });

  // ---------- la carroza y el Rey ----------
  const carroza = new THREE.Group(), caja = asentar(gCarroza.scene, 3.1); caja.rotation.y = -Math.PI / 2; carroza.add(caja); escena.add(carroza);   // el frente del modelo es -X
  const sombra = texturaHalo();
  const rey = crearRey(gRey, idHeroe, sombra); rey.sombra.visible = false; rey.objeto.position.set(0, 1.12, -1.0); rey.objeto.rotation.y = Math.PI; carroza.add(rey.objeto);
  const manoRey = gRey.scene.getObjectByName('mixamorigRightHand');

  // ---------- los niños: tres conjuntos (dos grupos de tres) que se colocan delante de la carroza ----------
  const brillo = new Map();                                       // un material luminoso por modelo: legibles de noche
  function crearNino(i) {
    const g = i % 2 ? gNina : gNino, modelo = clonarEsqueleto(g.scene), caja = new THREE.Group(), alto = 1.5 + (i * 7 % 5) * 0.06;
    modelo.scale.setScalar(alto / 1.7);
    modelo.traverse(o => {
      if (!o.isSkinnedMesh) return; o.frustumCulled = false;
      if (!brillo.has(o.material)) { const m = o.material.clone(); m.emissive = new THREE.Color(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.45; brillo.set(o.material, m); }
      o.material = brillo.get(o.material);
    });
    const mixer = new THREE.AnimationMixer(modelo), pose = mixer.clipAction(g.animations.find(c => c.name === 'Walking')), carrera = mixer.clipAction(g.animations.find(c => c.name === 'Running'));
    pose.play(); pose.paused = true; pose.time = 0; mixer.update(0);   // de pie, quietos
    // los brazos: de la pose (abajo) a bien arriba, en V, para celebrar. Se calcula una vez, con el modelo sin girar
    modelo.updateMatrixWorld(true);
    const brazos = [['mixamorigLeftArm', 1], ['mixamorigRightArm', -1]].map(([nombre, lado]) => {
      const h = modelo.getObjectByName(nombre); if (!h) return null;
      const qm = h.getWorldQuaternion(new THREE.Quaternion()), qp = h.parent.getWorldQuaternion(new THREE.Quaternion());
      q.setFromUnitVectors(new THREE.Vector3(0, 1, 0).applyQuaternion(qm).normalize(), new THREE.Vector3(lado * 0.5, 0.85, 0.15).normalize());
      return { h, abajo: h.quaternion.clone(), alto: qp.invert().multiply(q).multiply(qm) };
    }).filter(Boolean);
    const s = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), new THREE.MeshBasicMaterial({ map: sombra, transparent: true, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.y = 0.06;
    caja.add(modelo, s);
    const n = { caja, modelo, brazos, y0: modelo.position.y, fase: i * 1.7, mixer, corre: false, corredor: false,
      correr(si) { if (si === n.corre) return; n.corre = si; if (si) { pose.stop(); carrera.reset().play(); } else { carrera.stop(); pose.reset().play(); pose.paused = true; pose.time = 0; mixer.update(0); } } };
    return n;
  }
  const geoPalo = new THREE.CylinderGeometry(0.05, 0.06, Y_CARTEL + 0.45, 8), matPalo = new THREE.MeshLambertMaterial({ color: 0x8a6a3a });
  const conjuntos = Array.from({ length: CONJUNTOS }, (_, c) => ({ parada: -1, aparece: 1, portadores: [], corta: false, lados: [-1, 1].map((s, l) => {
    const grupo = new THREE.Group(); grupo.position.set(s * X_GRUPO, 0.16, 0); escena.add(grupo);
    const ninos = SITIOS.map(([dx, dz], j) => { const n = crearNino(c * 6 + l * 3 + j); n.sitio = [dx, dz]; n.caja.position.set(dx, 0, dz); grupo.add(n.caja); return n; });
    const poste = new THREE.Group(), carteles = {}; let ancho = 0;                      // la banderola: los dos países, uno solo visible
    for (const id of ['espana', 'francia']) { const sp = cartel(NIVEL4.paises[id], { alto: ALTO_CARTEL }); sp.position.y = Y_CARTEL; sp.visible = false; sp.userData.base = sp.scale.clone(); ancho = Math.max(ancho, sp.scale.x); poste.add(sp); carteles[id] = sp; }
    for (const dx of [-1, 1]) { const p = new THREE.Mesh(geoPalo, matPalo); p.position.set(dx * (ancho / 2 + 0.02), (Y_CARTEL + 0.45) / 2, -0.05); poste.add(p); }
    poste.position.set(s * X_GRUPO, 0.16, 0); poste.visible = false; escena.add(poste);
    return { s, grupo, ninos, poste, carteles, pais: null, mostrado: null, cambio: false, k: 0, festeja: false, duda: 0, punto: new THREE.Vector3(), puntoCartel: new THREE.Vector3() };
  }) }));
  function colocar(c, k, suave, zg = zGrupo(k)) {
    c.parada = k; c.aparece = suave ? 0 : 1;
    for (const b of c.lados) {
      b.grupo.position.z = b.poste.position.z = zg; b.pais = b.mostrado = null; b.cambio = false; b.k = 0; b.festeja = false; b.duda = 0;
      b.punto.set(b.s * X_GRUPO, 1.35, zg); b.puntoCartel.set(b.s * X_GRUPO, Y_CARTEL + 0.16, zg);
    }
  }
  conjuntos.forEach((c, i) => colocar(c, i, false));

  // ---------- caramelos: una sola malla repetida, de varios colores ----------
  const mallaCaramelo = gCaramelo.scene.getObjectByProperty('isMesh', true), MAX = 150;
  const geoCaramelo = mallaCaramelo.geometry.clone(); geoCaramelo.center(); geoCaramelo.scale(0.24, 0.24, 0.24);
  const caramelos = new THREE.InstancedMesh(geoCaramelo, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX); caramelos.frustumCulled = false; escena.add(caramelos);
  const vuelos = Array.from({ length: MAX }, () => ({ t: -1, libre: true })), nada = new THREE.Matrix4().makeScale(0, 0, 0), color = new THREE.Color();
  for (let i = 0; i < MAX; i++) { caramelos.setMatrixAt(i, nada); caramelos.setColorAt(i, color.set(COLORES[i % COLORES.length])); }
  caramelos.count = 0;                                            // solo se dibujan los caramelos en uso
  let masViejo = 0;
  function soltarCaramelo(desde, hasta, dura, alto, alLlegar) {
    let i = vuelos.findIndex(v => v.libre);
    if (i < 0) { do { i = masViejo; masViejo = (masViejo + 1) % MAX; } while (vuelos[i].alLlegar); }      // todos en uso (lluvia final): se recicla el más viejo
    Object.assign(vuelos[i], { t: 0, libre: false, dura, alto, desde: desde.clone(), hasta: hasta.clone(), alLlegar, giro: Math.random() * 6 });
    if (i >= caramelos.count) { caramelos.count = i + 1; caramelos.setMatrixAt(i, nada); }
  }
  const marca = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaHalo('255,224,138', 0.9), transparent: true, depthTest: false, depthWrite: false, fog: false })); marca.renderOrder = 8; escena.add(marca);
  const aro = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.68, 44), new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); aro.rotation.x = -Math.PI / 2; aro.visible = false; escena.add(aro);   // grupo elegido

  // ---------- la plaza: vallas delante de la carroza aparcada y, al fondo, las del público; en medio, una alfombra roja para los rótulos y, encima, la guirnalda ----------
  const tablas = [], patas = [];
  for (let i = -2; i <= 2; i++) tablas.push([i * 2.75, Z_VALLA]);
  for (let i = 0; i < 8; i++) tablas.push([(i - 3.5) * 2.75, Z_PUBLICO]);
  for (const [x, zz] of tablas) patas.push([x - 1.05, zz], [x + 1.05, zz]);
  const cRayas = document.createElement('canvas'); cRayas.width = 128; cRayas.height = 32;
  { const g = cRayas.getContext('2d'); g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#b3222f'; for (let i = -1; i < 5; i++) { g.beginPath(); g.moveTo(i * 32, 32); g.lineTo(i * 32 + 16, 32); g.lineTo(i * 32 + 32, 0); g.lineTo(i * 32 + 16, 0); g.fill(); } }
  const texRayas = new THREE.CanvasTexture(cRayas); texRayas.colorSpace = THREE.SRGBColorSpace;
  const vallas = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.42, 0.07), new THREE.MeshLambertMaterial({ map: texRayas }), tablas.length);
  const pies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 1.05, 0.09), new THREE.MeshLambertMaterial({ color: 0x8b8f99 }), patas.length);
  tablas.forEach(([x, zz], i) => vallas.setMatrixAt(i, m4.makeTranslation(x, Y_PLAZA + 0.8, zz)));
  patas.forEach(([x, zz], i) => pies.setMatrixAt(i, m4.makeTranslation(x, Y_PLAZA + 0.52, zz)));
  vallas.frustumCulled = pies.frustumCulled = false; escena.add(vallas, pies);

  plano(18.6, 2.2, 0x9b1b2e, 0, Y_PLAZA + 0.02, Z_FILA);                                                                       // la alfombra roja de los rótulos
  for (const s of [-1, 1]) plano(18.6, 0.09, 0xd9a441, 0, Y_PLAZA + 0.03, Z_FILA + s * 1.1);                                   // con sus dos filos dorados
  // la guirnalda: un cable con bombillas de colores, entre dos postes, de lado a lado de la plaza
  const yCable = x => Y_PLAZA + Y_CABLE + 0.55 * (x / X_POSTE) ** 2, N_BOMB = 43, xBomb = i => (i - (N_BOMB - 1) / 2) * (2 * X_POSTE - 0.6) / (N_BOMB - 1);
  { const pts = []; for (let i = 0; i <= 32; i++) { const x = (i / 16 - 1) * X_POSTE; pts.push(new THREE.Vector3(x, yCable(x), Z_GUIRNALDA)); }
    const cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x141826, fog: false })); cable.frustumCulled = false; escena.add(cable);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, Y_CABLE + 0.75, 10), new THREE.MeshLambertMaterial({ color: 0x26335e })); p.position.set(s * X_POSTE, Y_PLAZA + (Y_CABLE + 0.75) / 2, Z_GUIRNALDA); escena.add(p); } }
  const bombillas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), N_BOMB);
  for (let i = 0; i < N_BOMB; i++) { bombillas.setMatrixAt(i, m4.makeTranslation(xBomb(i), yCable(xBomb(i)) - 0.1, Z_GUIRNALDA)); bombillas.setColorAt(i, new THREE.Color(BOMBILLAS[i % 4])); }
  bombillas.frustumCulled = false; escena.add(bombillas);
  const foco = new THREE.Sprite(new THREE.SpriteMaterial({ map: texLuz, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  foco.position.set(0, Y_PLAZA + Y_COLGADO, Z_GUIRNALDA); foco.scale.setScalar(2.4); escena.add(foco);                           // el sitio del rótulo que sigue, en la guirnalda

  // ---------- parte B: las luces de Navidad. Rótulos pintados (papel crema y tinta, como la frase de arriba) con su marco de bombillas ----------
  function partir(t) {                                             // dos líneas si el trozo es largo
    if (t.length <= 10 || !t.includes(' ')) return [t];
    let c = -1; for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (c < 0 || Math.abs(i - t.length / 2) < Math.abs(c - t.length / 2))) c = i;
    return [t.slice(0, c), t.slice(c + 1)];
  }
  function texturaTrozo(texto) {
    const lineas = partir(texto), fuente = '700 92px "Atkinson Hyperlegible", Verdana, sans-serif', c = document.createElement('canvas'), g = c.getContext('2d');
    g.font = fuente; const w = Math.ceil(Math.max(...lineas.map(l => g.measureText(l).width))) + 84, h = lineas.length > 1 ? 250 : 150; c.width = w; c.height = h;
    g.fillStyle = '#fbf6ea'; g.strokeStyle = '#d9a441'; g.lineWidth = 10; g.beginPath(); g.roundRect(5, 5, w - 10, h - 10, 28); g.fill(); g.stroke();
    g.font = fuente; g.fillStyle = '#1a1f3d'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lineas.forEach((l, i) => g.fillText(l, w / 2, h / 2 + 6 + (i - (lineas.length - 1) / 2) * 104));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, w, h };
  }
  const texTrozo = new Map();
  for (const trozos of NIVEL4.trozos) for (const t of trozos) if (!texTrozo.has(rotulo(t))) texTrozo.set(rotulo(t), texturaTrozo(rotulo(t)));
  const texChispa = texturaHalo('255,255,255', 1), geoPanel = new THREE.PlaneGeometry(1, 1), matHierro = new THREE.MeshLambertMaterial({ color: 0x26335e });
  const geoPies = new THREE.BoxGeometry(0.1, 1, 0.5), geoTirante = new THREE.BoxGeometry(0.035, 1, 0.035), MAX_LUCES = 44;
  // los rótulos: dos juegos de cinco, que se turnan (mientras una frase se apaga, ya aparecen los rótulos de la siguiente)
  const rotulos3d = Array.from({ length: MAX_TROZOS * 2 }, () => {
    const r = { g: new THREE.Group(), texto: '', tex: null, w: 1, h: 1, modo: 'fuera', puesto: -1, orden: 0, x: 0, y: 0, z: Z_FILA, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, dura: 1, esc: 1, esc0: 1, esc1: 1, luz: 0, rojo: 0, vaiven: 0, alLlegar: null, punto: new THREE.Vector3() };
    r.panel = new THREE.Mesh(geoPanel, new THREE.MeshBasicMaterial({ map: texTrozo.values().next().value.t, alphaTest: 0.5, fog: false }));
    r.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texLuz, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); r.halo.position.z = -0.12; r.halo.visible = false;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_LUCES * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX_LUCES * 3), 3));
    r.luces = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.3, map: texChispa, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); r.luces.frustumCulled = false;
    r.pies = [-1, 1].map(() => new THREE.Mesh(geoPies, matHierro)); r.tirantes = [-1, 1].map(() => new THREE.Mesh(geoTirante, matHierro));
    r.g.add(r.panel, r.halo, r.luces, ...r.pies, ...r.tirantes); r.g.visible = false; escena.add(r.g); return r;
  });
  function vestir(r, texto) {                                      // un rótulo con su trozo de frase y sus bombillas, todo alrededor
    r.texto = texto; r.tex = texTrozo.get(texto); r.w = r.tex.w * U; r.h = r.tex.h * U;
    r.panel.material.map = r.tex.t; r.panel.scale.set(r.w, r.h, 1); r.halo.scale.set(r.w + 1.5, r.h + 1.5, 1);
    const pos = r.luces.geometry.attributes.position, col = r.luces.geometry.attributes.color, c = new THREE.Color(), nx = Math.max(2, Math.round(r.w / 0.34)), ny = Math.max(1, Math.round(r.h / 0.34)); let n = 0;
    const pon = (x, y) => { pos.setXYZ(n, x, y, 0.03); c.set(BOMBILLAS[n % 4]); col.setXYZ(n, c.r, c.g, c.b); n++; };
    for (let i = 0; i <= nx; i++) { pon((i / nx - 0.5) * r.w, r.h / 2); pon((i / nx - 0.5) * r.w, -r.h / 2); }
    for (let j = 1; j < ny; j++) { pon(-r.w / 2, (j / ny - 0.5) * r.h); pon(r.w / 2, (j / ny - 0.5) * r.h); }
    pos.needsUpdate = col.needsUpdate = true; r.luces.geometry.setDrawRange(0, n);
    r.pies.forEach((p, i) => { p.scale.y = 0.24; p.position.set((i ? 1 : -1) * (r.w / 2 - 0.3), -r.h / 2 - 0.12, 0); });
    r.tirantes.forEach((p, i) => p.position.x = (i ? 1 : -1) * (r.w / 2 - 0.25));
  }
  // el rótulo del país, colgado al principio de la guirnalda: el mismo que las banderolas de la calle
  const paisG = new THREE.Group(), carteles = {}, PAIS = { id: null, visto: null, k: 0, meta: 0, espera: 0, x: 0, e: 1, xv: 0, ev: 1 }; paisG.visible = false; escena.add(paisG);
  for (const id of ['espana', 'francia']) { const sp = cartel(NIVEL4.paises[id], { alto: 150 * U }); sp.visible = false; sp.userData.w = sp.scale.x; sp.userData.h = sp.scale.y; paisG.add(sp); carteles[id] = sp; }
  const tirantesPais = [-1, 1].map(() => { const p = new THREE.Mesh(geoTirante, matHierro); paisG.add(p); return p; });
  const marco = new THREE.Mesh(geoPanel, new THREE.MeshBasicMaterial({ color: 0xffd76a, fog: false })); marco.visible = false; escena.add(marco);      // el rótulo elegido: un marco dorado
  // la estrella que lanza el Rey en la parte B
  const cEstrella = document.createElement('canvas'); cEstrella.width = cEstrella.height = 128;
  { const g = cEstrella.getContext('2d'), d = g.createRadialGradient(64, 64, 6, 64, 64, 62); d.addColorStop(0, 'rgba(255,230,150,0.85)'); d.addColorStop(1, 'rgba(255,230,150,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128);
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 19 : 46; g.lineTo(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr); } g.closePath(); g.fillStyle = '#fff6cf'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#f4c65a'; g.stroke(); }
  const texEstrella = new THREE.CanvasTexture(cEstrella); texEstrella.colorSpace = THREE.SRGBColorSpace;
  const estrella = new THREE.Sprite(new THREE.SpriteMaterial({ map: texEstrella, transparent: true, depthWrite: false, fog: false })); estrella.scale.setScalar(1.05); estrella.visible = false; estrella.renderOrder = 9; escena.add(estrella);
  const astro = { t: -1, dura: 1, alto: 1, desde: new THREE.Vector3(), hasta: new THREE.Vector3(), alLlegar: null };
  // chispas de luz (puntos): los fuegos artificiales del final y los destellos de la parte B
  function nube(n, talla, apaga) {
    const p = new Float32Array(n * 3), c = new Float32Array(n * 3), v = new Float32Array(n * 3), b = new Float32Array(n * 3), t = new Float32Array(n), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const puntos = new THREE.Points(geo, new THREE.PointsMaterial({ size: talla, map: texChispa, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    puntos.frustumCulled = false; puntos.visible = false; escena.add(puntos);
    let i = 0, vivas = false;
    return {
      soltar(x, y, zz, vx, vy, vz, col, vida) { const j = i * 3; p[j] = x; p[j + 1] = y; p[j + 2] = zz; v[j] = vx; v[j + 1] = vy; v[j + 2] = vz; b[j] = col.r; b[j + 1] = col.g; b[j + 2] = col.b; t[i] = vida; i = (i + 1) % n; vivas = puntos.visible = true; },
      estallar(x, y, zz, cuantas, fuerza, col, vida) { for (let k = 0; k < cuantas; k++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), f = fuerza * (0.55 + Math.random() * 0.45); this.soltar(x, y, zz, r * Math.cos(a) * f, u * f, r * Math.sin(a) * f, col, vida * (0.7 + Math.random() * 0.3)); } },
      mover(dt, peso) {
        if (!vivas) return; vivas = false; const freno = Math.max(0, 1 - 1.5 * dt);
        for (let k = 0; k < n; k++) {
          if (t[k] <= 0) continue;
          const j = k * 3; t[k] -= dt; v[j] *= freno; v[j + 1] = v[j + 1] * freno - peso * dt; v[j + 2] *= freno; p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
          const luz = Math.max(0, Math.min(1, t[k] / apaga)); c[j] = b[j] * luz; c[j + 1] = b[j + 1] * luz; c[j + 2] = b[j + 2] * luz; if (t[k] > 0) vivas = true;
        }
        geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; if (!vivas) puntos.visible = false;
      },
    };
  }
  const destellos = nube(260, 0.3, 0.35), oro = new THREE.Color(0xffe08a);

  // ---------- parte C: las dos banderolas de la plaza y los fuegos artificiales ----------
  const banderas = ['espana', 'francia'].map((id, i) => {
    const s = i ? 1 : -1, g = new THREE.Group(), sp = cartel(NIVEL4.paises[id], { alto: 1.25 }), alto = 3.7; sp.position.y = 3.05; g.add(sp);      // bajas: caben enteras en la pantalla, por debajo de la consigna
    for (const dx of [-1, 1]) { const p = new THREE.Mesh(geoPalo, matPalo); p.scale.y = alto / (Y_CARTEL + 0.45); p.position.set(dx * (sp.scale.x / 2 + 0.02), alto / 2, -0.05); g.add(p); }
    g.position.set(s * X_BANDERA, Y_PLAZA, Z_BANDERA); g.visible = false; escena.add(g);
    return { id, s, g, sitios: 0 };
  });
  const fuegos = nube(N_FUEGO, 0.75, 0.9); let proximoFuego = 0;
  // un estallido: ochenta chispas del mismo color, por encima de las casas del fondo
  const cohete = () => fuegos.estallar((Math.random() * 2 - 1) * 15, 12.5 + Math.random() * 6, Z_FONDO - 5 - Math.random() * 9, 80, 9, color.set(COLORES[Math.floor(Math.random() * COLORES.length)]), 2.1);

  // ---------- estado del juego ----------
  const barajar = n => Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);
  const mezclar = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  let parte = 'calle', z = zParada(0) + 6.5, tiempo = 0, pausa = 0, alAcabarPausa = null, terminado = false, movido = false, fuera = false;
  let hechas = 0, primeras = 0, ladoAnterior = -1, racha = 0, fiesta = 0, kPlaza = 0, kZoom = 0, kFin = 0;
  // parte A
  let parada = 0, errores = 0, actual = null, activo = null, enRepaso = false, serie = 0, ladoBueno = 0;
  let elegido = null, lanzando = null, enVuelo = null, tLanzar = 0, ladoAntes = 0, lluvia = 0;
  const cola = barajar(PARADAS), repaso = [];
  // parte B: la primera frase la forma el juego (el ejemplo); después, cuatro frases, una por tema (quién trae, cuándo, a quién escriben, la fiesta),
  // dos de España y dos de Francia. La primera del alumno es la pareja del ejemplo: el mismo tema en el otro país.
  // Los dieciocho niños son el público, detrás de las vallas del fondo
  let nB = 0, faseB = '', paso = 0, erroresB = 0, fila = [], publico = [], ordenAntes = '', juego = 0, puestos = [], largoFrase = 10, escFrase = 1;
  let demoT = 0, demoPulso = false, correAntes = 0, tDestello = 0; const mano = { x: 0, y: 0, x0: 0, y0: 0, ver: false };
  const itemsB = (() => {
    const f0 = Math.floor(Math.random() * NIVEL4.frases.length), c0 = f0 & 1, otros = mezclar([0, 1, 2, 3].filter(t => t !== f0 >> 1)), paises = mezclar([1 - c0, c0, c0]);
    return [f0, f0 ^ 1, ...otros.map((t, i) => t * 2 + paises[i])];
  })();
  const libres = [];                                               // niños que han salido de su grupo (coordenadas del mundo)
  // parte C
  let corredores = [], dados = 0, kBandera = 0, muralVisto = false, puedeSeguir = false;
  const avance = () => ui.contador(parte === 'plaza' ? `${dados} / ${CORREDORES}` : null);      // solo en la plaza: caramelos dados
  ui.ponerConsigna(NIVEL4.consignaB); ui.ponerGlosa(NIVEL4.glosaA); ui.pictograma(true, true); ui.sinAccion(false); ui.sinPalanca(false); ui.mano(null);

  const listo = () => parte === 'calle' && actual !== null && pausa <= 0 && activo.lados.every(b => !b.cambio && b.mostrado === b.pais && b.k >= 1);
  const enDemo = () => parte === 'formar' && nB === 0;
  const listoB = () => parte === 'formar' && faseB === 'pregunta' && pausa <= 0;
  const enPantalla = (() => { const v = new THREE.Vector3(); return p => { v.copy(p).project(camara); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, delante: v.z < 1 }; }; })();
  const distancia = (p3, e) => { const p = enPantalla(p3); return p.delante ? Math.hypot(p.x - e.clientX, p.y - e.clientY) : 1e9; };
  const cajaEnPantalla = (x, y, zz, w, h) => {                      // pruebas: un rótulo, en puntos de la pantalla
    const i = enPantalla(aux.set(x - w / 2, y, zz)), d = enPantalla(aux.set(x + w / 2, y, zz)), s = enPantalla(aux.set(x, y + h / 2, zz)), b = enPantalla(aux.set(x, y - h / 2, zz));
    return { xm: +x.toFixed(2), ym: +y.toFixed(2), L: +w.toFixed(2), x: Math.round((i.x + d.x) / 2), y: Math.round((s.y + b.y) / 2), ancho: Math.round(d.x - i.x), alto: Math.round(b.y - s.y) };
  };
  const suelo = (x, zz) => zz > Z_BORDE ? (Math.abs(x) > ANCHO ? 0.16 : 0) : Y_PLAZA;      // altura del suelo para los niños sueltos: calzada, acera o plaza
  function sortear() {                                              // lado de la respuesta correcta: al azar, nunca tres veces seguidas el mismo
    let l = Math.random() < 0.5 ? 0 : 1; if (racha >= 2 && l === ladoAnterior) l = 1 - l;
    racha = l === ladoAnterior ? racha + 1 : 1; ladoAnterior = l; return l;
  }

  // ----- parte A: ¿España o Francia? -----
  function preguntar(i) {                                          // una frase: las dos banderolas se levantan en la parada
    actual = i; errores = 0; elegido = null; serie++; ladoBueno = sortear();
    activo = conjuntos.find(c => c.parada === parada);
    if (!activo) { activo = conjuntos.reduce((a, b) => a.parada < b.parada ? a : b); colocar(activo, parada, false); }
    const item = NIVEL4.frases[i];
    activo.lados[ladoBueno].pais = item.pais; activo.lados[1 - ladoBueno].pais = OTRO[item.pais];
    for (const b of activo.lados) { b.cambio = true; b.festeja = false; }
    ui.ponerFrase(item.frase);
  }
  function lanzar(blanco) {
    if (!blanco || lanzando || enVuelo || terminado || pausa > 0) return;
    if (parte === 'calle' ? !listo() : parte === 'formar' ? !listoB() || blanco.puesto >= 0 : parte !== 'plaza' || blanco.dado) return;
    if (!movido) { movido = true; ui.pictograma(false); ui.despertarAudio(); }
    lanzando = blanco; tLanzar = 0; rey.nombre = ''; rey.jugar('Lancer', { una: true, ritmo: 1.7 }); ui.sonar('toque');
  }
  function chispas(punto, n, radio) { for (let j = 0; j < n; j++) { aux.set(punto.x + (Math.random() - 0.5) * radio, punto.y - 0.9, punto.z + (Math.random() - 0.5) * radio); soltarCaramelo(punto, aux, 0.7 + Math.random() * 0.3, 1.4, null); } }
  function alLlegar(b) {
    if (terminado) return;
    if (parte === 'plaza') { dar(b); return; }
    if (parte === 'formar') { recibir(b); return; }
    if (parte !== 'calle' || actual === null) return;
    if (b.pais !== NIVEL4.frases[actual].pais) { errores++; if (!enRepaso && errores === 1) repaso.push(actual); b.duda = 0.6; elegido = null; ui.decirNo(); return; }     // hay que elegir otra vez
    acertar(b);
  }
  function acertar(b) {                                            // el grupo salta de alegría y la carroza sigue
    const item = NIVEL4.frases[actual], anterior = activo;
    if (!enRepaso) { if (errores === 0) primeras++; hechas++; }
    b.festeja = true; chispas(b.punto, 6, 2);
    actual = null; elegido = null; ui.ponerFrase(item.frase, true); ui.ponerGlosa(null); ui.sonar('bien'); pausa = 2;
    if (!enRepaso && hechas < PARADAS) parada++; else if (!enRepaso) { parada = PARADAS; enRepaso = true; }
    alAcabarPausa = () => {
      const i = enRepaso ? repaso.shift() : cola[hechas];
      if (i === undefined || anterior.parada !== parada) for (const l of anterior.lados) l.pais = null;      // las banderolas se bajan
      if (i === undefined) pasarAB(); else preguntar(i);
    };
  }

  // ----- niños sueltos (partes B y C): en la plaza, cada uno va a su meta corriendo -----
  function tomar(n, b, c) {
    const a = { n, b, c, x: b.grupo.position.x + n.caja.position.x, z: b.grupo.position.z + n.caja.position.z, y: Y_PLAZA, mx: 0, mz: 0, vel: 2.3 + Math.random() * 0.6,
      anda: false, vaga: false, ruta: [], salta: 0, duda: 0, espera: 0, punto: new THREE.Vector3(), brazo: 0, brazoVisto: 0, dado: false, frase: -1 };
    n.corredor = true; libres.push(a); return a;
  }
  const poner = (a, x, zz) => { a.x = a.mx = x; a.z = a.mz = zz; a.y = suelo(x, zz); a.anda = false; };

  // ----- parte B: las luces de Navidad. Cada rótulo lleva un trozo de frase; el que recibe la estrella se enciende y se cuelga de la guirnalda -----
  async function pasarAB() {                                       // fundido: la carroza llega a la plaza y aparca delante de las vallas
    parte = 'cambio'; ui.ponerFrase(null); marcarAccionPosible(false); elegido = null;
    await ui.fundido(true); if (fuera) return;
    z = Z_PARQUE + 5;
    for (const c of conjuntos) { colocar(c, PARADAS, false, Z_PUBLICO); for (const b of c.lados) { b.poste.visible = false; for (const n of b.ninos) if (!n.corredor) tomar(n, b, c); } }
    // todos los niños miran desde detrás de las vallas del fondo, en dos filas: son el público
    publico = libres.slice();
    publico.forEach((a, i) => poner(a, (i % 9 - 4) * 2.4 + (i < 9 ? 0 : 1.2), Z_PUBLICO - 0.9 - (i < 9 ? 0 : 1.1)));
    ui.ponerConsigna(NIVEL4.consignaFormar); ui.ponerGlosa(NIVEL4.glosaFormar); ui.pictograma(false); ui.sinAccion(true); ui.sinPalanca(true);
    parte = 'formar'; faseB = 'llegada'; nB = 0; mano.x = mano.x0 = innerWidth / 2; mano.y = mano.y0 = innerHeight * 0.62;
    await ui.fundido(false);
  }
  const paisB = () => NIVEL4.frases[itemsB[nB]].pais;
  const esperado = () => parte === 'formar' && faseB === 'pregunta' ? rotulo(NIVEL4.trozos[itemsB[nB]][paso]) : null;
  function repartir(retraso = 0) {                                 // una frase nueva: el rótulo del país se cuelga en la guirnalda y los trozos aparecen de pie, apagados, en la alfombra
    const f = itemsB[nB], propios = NIVEL4.trozos[f].map(rotulo), ajenos = NIVEL4.trozos[f ^ 1].map(rotulo).filter(t => !propios.includes(t));     // los trozos de la frase y los de la frase del otro país
    while (propios.length + ajenos.length > MAX_TROZOS) ajenos.splice(1 + Math.floor(Math.random() * (ajenos.length - 1)), 1);              // como mucho cinco: el primero de la otra frase se queda siempre
    const textos = [...propios, ...ajenos], n = textos.length;
    do mezclar(textos); while (textos.join() === ordenAntes);      // nunca el mismo orden dos veces seguidas (la frase del alumno que sigue al ejemplo lleva los mismos trozos)
    ordenAntes = textos.join();
    juego = nB % 2; faseB = 'reparto'; paso = 0; erroresB = 0; elegido = null; serie++;
    fila = rotulos3d.slice(juego * MAX_TROZOS, juego * MAX_TROZOS + n);
    fila.forEach((r, i) => vestir(r, textos[i]));
    // la frase en la guirnalda, centrada: el país y, a continuación, un sitio para cada trozo, en el orden de la frase
    const wPais = carteles[paisB()].userData.w, anchos = propios.map(t => fila.find(r => r.texto === t).w), total = wPais + anchos.reduce((s, w) => s + HUECO + w, 0);
    escFrase = Math.min(1, ANCHO_FRASE / total); largoFrase = total * escFrase;
    let x = -largoFrase / 2; Object.assign(PAIS, { id: paisB(), x: x + wPais * escFrase / 2, e: escFrase, meta: 1, espera: retraso + 0.1 });
    x += wPais * escFrase; puestos = anchos.map(w => { x += (HUECO + w) * escFrase; return x - w * escFrase / 2; });
    // los rótulos aparecen uno tras otro; si la fila es muy larga, un poco más pequeños
    const ancho = fila.reduce((s, r) => s + r.w, 0) + (n - 1) * SEP, e0 = Math.min(1, ANCHO_FILA / ancho);
    x = -ancho * e0 / 2;
    fila.forEach((r, i) => {
      Object.assign(r, { modo: 'nace', puesto: -1, orden: 0, esc0: e0, esc1: escFrase, esc: 0.001, luz: 0, rojo: 0, vaiven: 0, t: -retraso - 0.25 - i * 0.14, alLlegar: null, x: x + r.w * e0 / 2, y: Y_PLAZA + (r.h / 2 + 0.24) * e0, z: Z_FILA });
      x += (r.w + SEP) * e0;
      r.g.visible = true; r.g.scale.setScalar(0.001); r.g.position.set(r.x, r.y, r.z); r.g.rotation.z = 0; r.punto.set(r.x, r.y, r.z);
      for (const p of r.pies) p.visible = true; for (const p of r.tirantes) p.visible = false; r.halo.visible = false;
    });
  }
  function abrir() { faseB = 'pregunta'; demoT = 0; demoPulso = false; mano.x0 = mano.x; mano.y0 = mano.y; }      // todo en su sitio: se puede lanzar
  function recibir(r) {                                            // la estrella llega a un rótulo: ¿lleva el trozo que sigue?
    if (faseB !== 'pregunta' || r.puesto >= 0) return;
    if (r.texto !== esperado()) { erroresB++; r.rojo = 0.7; elegido = null; ui.decirNo(); return; }
    // se enciende, sube y va a su sitio en la guirnalda
    Object.assign(r, { puesto: paso, orden: paso + 1, modo: 'vuela', t: 0, x0: r.x, y0: r.y, x1: puestos[paso], y1: Y_PLAZA + Y_COLGADO, alLlegar: () => colgar(r) }); r.dura = 1.05 + Math.abs(r.x1 - r.x0) * 0.05;
    for (const p of r.pies) p.visible = false; elegido = null;
    destellos.estallar(r.x, r.y, r.z + 0.25, 16, 3.4, oro, 0.6);
    for (let i = 0; i < 4; i++) publico[Math.floor(Math.random() * publico.length)].salta = 1.3;      // en el público, algunos niños saltan
    paso++; if (paso === puestos.length) faseB = 'subida';
  }
  function colgar(r) {                                             // el rótulo llega a la guirnalda: clac, se balancea un poco y los demás tiemblan
    r.modo = 'colgado'; r.vaiven = 0.16; ui.sonar('paso'); destellos.estallar(r.x, r.y + r.h * r.esc1 / 2 + 0.3, Z_GUIRNALDA + 0.1, 12, 2.6, color.set(BOMBILLAS[r.orden % 4]), 0.55);
    for (const o of fila) if (o.modo === 'colgado' && o !== r) o.vaiven = Math.max(o.vaiven, 0.06);
  }
  const apagar = (r, retraso = 0) => { if (r.modo !== 'fuera' && r.modo !== 'apaga') { r.modo = 'apaga'; r.t = -retraso; r.alLlegar = null; } };
  function recoger() { for (const r of rotulos3d) apagar(r); PAIS.meta = 0; }      // la frase se apaga: la guirnalda queda libre
  function acertarB() {                                            // la frase está entera: se lee en la guirnalda, encendida, en orden
    const item = NIVEL4.frases[itemsB[nB]], demo = nB === 0;
    if (!demo) { if (erroresB === 0) primeras++; hechas++; }
    faseB = 'hecha'; fiesta = 2.4; elegido = null; mano.ver = false; ui.mano(null);
    for (const r of fila) if (r.puesto < 0) apagar(r, 0.15);        // los rótulos que sobran se retiran
    ui.ponerFrase(item.frase, true, NIVEL4.paises[item.pais]); if (!demo) ui.ponerGlosa(null); ui.sonar('bien'); pausa = demo ? 3.4 : 2.4;      // el ejemplo se queda un poco más: hay que leerlo
    alAcabarPausa = () => {
      ui.ponerFrase(null); nB++;
      if (nB === 1) { ui.sinAccion(false); ui.sinPalanca(false); }                            // después del ejemplo, le toca al alumno
      recoger(); if (nB <= FRASES_B) repartir(0.6); else empezarC();
    };
  }

  // ----- parte C: la plaza. Cada niño que recibe un caramelo trae una frase y va bajo su país; no hay error posible -----
  const enPlaza = a => { a.mx = (Math.random() * 2 - 1) * 7.2; a.mz = Z_VALLA - 1.5 - Math.random() * 8.2; };      // entre las vallas de delante y las del fondo
  function empezarC() {
    parte = 'plaza'; faseB = ''; elegido = null; ui.ponerFrase(null); ui.ponerConsigna(NIVEL4.consignaA); ui.ponerGlosa(NIVEL4.glosaA); ui.sinAccion(false); ui.sinPalanca(false); mano.ver = false; ui.mano(null);
    const orden = barajar(PARADAS);
    // ocho niños del público, los más cercanos a los extremos de las vallas, entran en la plaza rodeándolas; los demás se quedan mirando
    corredores = publico.slice().sort((p, q) => Math.abs(q.x) - Math.abs(p.x)).slice(0, CORREDORES);
    corredores.forEach((a, i) => {
      const s = a.x < 0 ? -1 : 1;
      Object.assign(a, { frase: orden[i], dado: false, salta: 0, espera: i * 0.1, vel: 3.4, anda: true, vaga: true, mx: s * 11.7, mz: a.z, ruta: [[s * 11.7, Z_PUBLICO + 1]] });
    });
    for (const bd of banderas) { bd.g.visible = true; bd.sitios = 0; } kBandera = 0;
    avance();
  }
  function dar(a) {
    if (a.dado) return;
    const item = NIVEL4.frases[a.frase], bd = banderas[item.pais === 'espana' ? 0 : 1], i = bd.sitios++;
    a.dado = true; dados++; avance(); chispas(a.punto, 3, 1.2); if (elegido === a) elegido = null;
    const meta = [bd.s * X_BANDERA + (i - 1.5) * 1.05, Z_BANDERA + 1.2 + (i % 2) * 0.7];
    Object.assign(a, { salta: 99, espera: 0.9, vaga: false, anda: true, vel: 3.4 });      // un saltito y corre bajo su banderola
    if (a.z < Z_PUBLICO) a.ruta.push(meta); else { a.ruta.length = 0; [a.mx, a.mz] = meta; }      // el que aún no ha rodeado las vallas termina antes su camino
    ui.ponerFrase(item.frase, true, NIVEL4.paises[item.pais]); ui.ponerGlosa(null); ui.sonar('bien'); pausa = 2;
    alAcabarPausa = dados === CORREDORES ? final : () => ui.ponerFrase(null);
  }
  function final() {                                               // fiesta: fuegos artificiales, lluvia de caramelos y, enseguida, las ocho frases juntas
    parte = 'fin'; terminado = true; tiempo = 0; elegido = null; fiesta = 1e9; ui.ponerFrase(null); ui.contador(null); ui.modoCine(true); ui.sonar('estrella'); marcarAccionPosible(false); rey.jugar('Saluer');
    for (const c of conjuntos) for (const b of c.lados) { b.festeja = true; b.pais = null; }
  }
  function salir() {
    if (parte !== 'fin') return;
    parte = 'salida'; marcarAccionPosible(false); ui.seguir(false); ui.mural(null); alTerminar({ primeras, total: PARADAS + FRASES_B });
  }

  // tocar o hacer clic: un grupo o su banderola (A), un rótulo apagado (B), un niño que corre (C)
  const lienzo = renderer.domElement;
  const alRotulo = (r, e) => {                                     // distancia, en la pantalla, del toque a un rótulo (un segmento: los rótulos son anchos)
    const m = Math.max(0, r.w * r.esc / 2 - 0.3), p = enPantalla(aux.set(r.punto.x - m, r.punto.y, r.punto.z)), s = enPantalla(aux.set(r.punto.x + m, r.punto.y, r.punto.z)); if (!p.delante || !s.delante) return 1e9;
    const dx = s.x - p.x, dy = s.y - p.y, k = THREE.MathUtils.clamp(((e.clientX - p.x) * dx + (e.clientY - p.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(p.x + dx * k - e.clientX, p.y + dy * k - e.clientY);
  };
  function alTocar(e) {
    const cerca = Math.max(110, innerHeight * 0.2);
    if (parte === 'calle') {
      if (!listo()) return;
      const d = activo.lados.map(b => Math.min(distancia(b.punto, e), distancia(b.puntoCartel, e))), l = d[0] < d[1] ? 0 : 1;
      if (d[l] < cerca && d[1 - l] - d[l] > 24) { elegido = activo.lados[l]; lanzar(elegido); }
    } else if (parte === 'formar' || parte === 'plaza') {
      if (parte === 'formar' && (!listoB() || enDemo())) return;      // durante el ejemplo, el juego lanza solo
      let mejor = null, d0 = cerca * 0.8;
      for (const a of parte === 'plaza' ? corredores : fila) {
        if (parte === 'plaza' ? a.dado : a.puesto >= 0 || a.modo !== 'espera') continue;
        const d = parte === 'plaza' ? distancia(a.punto, e) : alRotulo(a, e); if (d < d0) { d0 = d; mejor = a; }
      }
      if (mejor) { elegido = mejor; lanzar(mejor); }
    }
  }
  lienzo.addEventListener('pointerdown', alTocar);
  escena.userData.soltar = () => {
    fuera = true; lienzo.removeEventListener('pointerdown', alTocar); marcarAccionPosible(false); ui.contador(null); ui.seguir(false); ui.mural(null); ui.mano(null); ui.sinAccion(false); ui.sinPalanca(false); ui.fundido(false);
    for (const { t } of texTrozo.values()) t.dispose();
  };

  const girar = (meta, k) => { const d = meta - rey.objeto.rotation.y; rey.objeto.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); };   // por el camino más corto
  const origen = new THREE.Vector3(), aux = new THREE.Vector3(), aux2 = new THREE.Vector3(), m = new THREE.Matrix4(), e3 = new THREE.Euler(), uno = new THREE.Vector3(1, 1, 1);
  const ojo = new THREE.Vector3(), mira = new THREE.Vector3(), ojoB = new THREE.Vector3(), miraB = new THREE.Vector3();
  const suave = k => k * k * (3 - 2 * k), hacia = (k, meta, paso) => meta > k ? Math.min(meta, k + paso) : Math.max(meta, k - paso);
  const lim = THREE.MathUtils.clamp;
  const brinco = k => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2, cApagado = new THREE.Color(APAGADO), cBlanco = new THREE.Color(0xffffff);
  function animar(r, dt, parpadeo, ayuda) {                        // un rótulo: aparece, espera de pie, vuela a la guirnalda, cuelga o se retira; y su luz
    let x = r.x, y = r.y, zz = r.z, giro = 0, esc = r.esc0;
    if (r.modo === 'nace') { r.t += dt; const k = lim(r.t / 0.35, 0, 1); esc = r.esc0 * Math.max(0.001, brinco(k)); if (k >= 1) r.modo = 'espera'; }
    else if (r.modo === 'espera') esc = r.esc0 * (ayuda ? 1.05 + parpadeo * 0.04 : r === elegido ? 1.06 : 1);
    else if (r.modo === 'vuela') {                                 // sube, pasa por delante de los demás y llega a su sitio
      r.t += dt; const k = lim(r.t / r.dura, 0, 1), s = suave(k), arco = Math.sin(Math.PI * k);
      x = r.x0 + (r.x1 - r.x0) * suave(lim((k - 0.15) / 0.85, 0, 1)); y = r.y0 + (r.y1 - r.y0) * suave(lim(k / 0.8, 0, 1)) + arco * 0.3; zz = Z_FILA + (Z_GUIRNALDA - Z_FILA) * s + arco * 0.9;
      esc = r.esc0 + (r.esc1 - r.esc0) * s; giro = Math.sin(k * Math.PI * 2) * 0.09 * (r.x1 > r.x0 ? -1 : 1); r.luz = Math.min(1, r.luz + dt * 5);
      if (k >= 1) { r.x = x = r.x1; r.y = y = r.y1; r.z = zz = Z_GUIRNALDA; giro = 0; const f = r.alLlegar; r.alLlegar = null; f?.(); }
    } else if (r.modo === 'colgado') {
      esc = r.esc1; r.luz = 1; r.vaiven = Math.max(faseB === 'hecha' ? 0.045 : 0, r.vaiven * (1 - Math.min(1, dt * 1.6)));
      giro = Math.sin(tiempo * 5.2 + r.orden * 1.3) * r.vaiven;
    } else if (r.modo === 'apaga') {
      r.t += dt; const k = lim(r.t / 0.3, 0, 1); esc = Math.max(0.001, (r.puesto >= 0 ? r.esc1 : r.esc0) * (1 - suave(k)));
      if (k >= 1) { r.modo = 'fuera'; r.g.visible = false; if (marco.parent === r.g) escena.add(marco); return; }
    }
    if (r.rojo > 0) { r.rojo -= dt; x += Math.sin(tiempo * 40) * 0.07; giro += Math.sin(tiempo * 40) * 0.03; }
    r.esc = esc; r.g.position.set(x, y, zz); r.g.scale.setScalar(esc); r.g.rotation.z = giro; r.punto.set(x, y, zz);
    // la luz: apagado, el papel es gris; encendido, blanco, con su halo y sus bombillas. Tras dos errores, el rótulo que toca late, dorado
    const fiestaR = faseB === 'hecha' && r.modo === 'colgado';
    if (r.rojo > 0) r.panel.material.color.set(0xff9a8a); else if (ayuda && parpadeo > -0.2) r.panel.material.color.set(0xffe08a); else r.panel.material.color.copy(cApagado).lerp(cBlanco, r.luz);
    r.halo.visible = r.luz > 0.02; r.halo.material.opacity = r.luz * (0.5 + (fiestaR ? Math.sin(tiempo * 9 - r.orden * 1.1) * 0.2 : 0));
    r.luces.material.opacity = 0.14 + r.luz * 0.86; r.luces.material.size = 0.3 * (0.5 + 0.5 * r.luz) * (fiestaR ? 1.15 + Math.sin(tiempo * 12 + r.orden) * 0.3 : 1);
    const cuelga = r.modo === 'colgado';
    for (const p of r.tirantes) { p.visible = cuelga; if (cuelga) { const largo = Math.max(0.02, (yCable(x + p.position.x * esc) - 0.1 - y) / esc - r.h / 2); p.scale.y = largo; p.position.y = r.h / 2 + largo / 2; } }
  }
  function actualizar(dt) {
    tiempo += dt; if (fiesta > 0) fiesta -= dt;
    if (pausa > 0) { pausa -= dt; if (pausa <= 0) { const f = alAcabarPausa; alAcabarPausa = null; f?.(); } }
    const mando = leerMando(), accion = tomarAccion(), enLaPlaza = parte === 'formar' || parte === 'plaza' || terminado;

    // la carroza avanza sola y espera la respuesta (sin reloj): en cada parada de la calle (A) y, aparcada delante de las vallas, en la plaza (B y C)
    const limite = parte === 'calle' ? zParada(parada) : enLaPlaza ? Z_PARQUE : z;
    if (z > limite && !terminado && parte !== 'cambio') z = Math.max(limite, z - VEL * dt);
    const aparcada = enLaPlaza && z <= Z_PARQUE + 0.001;
    carroza.position.set(0, aparcada ? 0 : Math.sin(tiempo * 4.1) * 0.012, z); carroza.rotation.z = aparcada ? 0 : Math.sin(tiempo * 2.3) * 0.008;
    // la cámara: por encima del respaldo del trono en la calle; en la plaza sube, para ver la fila de rótulos y la guirnalda; con la frase formada se acerca a la guirnalda;
    // al final baja y mira hacia el cielo: los fuegos
    kPlaza = hacia(kPlaza, enLaPlaza ? 1 : 0, dt * 0.55); kZoom = hacia(kZoom, parte === 'formar' && faseB === 'hecha' ? 1 : 0, dt * 1.6); kFin = hacia(kFin, terminado ? 1 : 0, dt * 0.5);
    const kp = suave(kPlaza), kz = suave(kZoom), kf = suave(kFin);
    // el plano de la frase entera, encendida en la guirnalda: tanto más lejos cuanto más larga es la frase; la cámara pasa por encima del Rey
    const lejos = Math.max(8, (largoFrase / 2 + 0.9) / Math.max(0.3825 * camara.aspect, 0.62) + 0.5);
    ojo.set(1.6, 6.3, z + 6.2).lerp(ojoB.set(0.6, 9, z + 5.2), kp).lerp(ojoB.set(0.3, Y_PLAZA + Y_COLGADO + 0.3 * lejos, Z_GUIRNALDA + lejos), kz).lerp(ojoB.set(1.2, 7.5, z + 9), kf);
    mira.set(-0.2, 1.7, z - 11).lerp(miraB.set(0, 1, z - 8), kp).lerp(miraB.set(0, Y_PLAZA + Y_COLGADO + 0.5, Z_GUIRNALDA), kz).lerp(miraB.set(0, 5.4, z - 11), kf);
    camara.position.copy(ojo); camara.lookAt(mira);
    // en la calle, pantalla estrecha = campo más ancho; en la plaza el campo horizontal es fijo: la guirnalda y la fila de rótulos caben igual en todas las pantallas
    // (y se abre otra vez al final, para los fuegos)
    const campo = Math.min(108, 2 * THREE.MathUtils.radToDeg(Math.atan(THREE.MathUtils.lerp(Math.max(0.5206, 0.66 / camara.aspect), Math.max(0.3825 + 0.0865 * kf, (0.62 + 0.213 * kf) / camara.aspect), kp))));
    if (Math.abs(camara.fov - campo) > 0.01) { camara.fov = campo; camara.updateProjectionMatrix(); }
    camara.updateMatrixWorld();

    // parte B: los rótulos aparecen, el ejemplo, y la frase entera
    if (parte === 'formar') {
      if (faseB === 'llegada' && aparcada && kPlaza >= 1) repartir();
      else if (faseB === 'reparto' && PAIS.k >= 1 && PAIS.visto === PAIS.id && fila.every(r => r.modo === 'espera')) abrir();
      else if (faseB === 'subida' && !lanzando && !enVuelo && fila.every(r => r.puesto < 0 || r.modo === 'colgado')) acertarB();
      if (enDemo() && listoB() && !lanzando && !enVuelo) {          // el ejemplo: una mano va al rótulo que toca, lo pulsa y el Rey lanza
        const blanco = fila.find(r => r.puesto < 0 && r.texto === esperado());
        if (blanco) {
          demoT += dt; const p = enPantalla(blanco.punto), k = suave(lim((demoT - 0.7) / 1.0, 0, 1));
          mano.ver = true; mano.x = mano.x0 + (p.x - mano.x0) * k; mano.y = mano.y0 + (p.y - mano.y0) * k;
          if (demoT >= 1.8 && !demoPulso) { demoPulso = true; elegido = blanco; }
          if (demoT >= 2.25) { mano.x0 = mano.x; mano.y0 = mano.y; demoT = 0; demoPulso = false; lanzar(blanco); }
        }
      }
      if (mano.ver) ui.mano(mano.x, mano.y, demoPulso);
    }

    // los grupos de la calle: el que queda detrás de la cámara pasa tres paradas más adelante
    const parpadeo = Math.sin(tiempo * 9);
    for (const c of conjuntos) {
      if (parte === 'calle' && c.parada + CONJUNTOS <= PARADAS && z < zGrupo(c.parada) - 3) colocar(c, c.parada + CONJUNTOS, true);
      if (c.aparece < 1) c.aparece = Math.min(1, c.aparece + dt * 2);
      for (const b of c.lados) {
        if (b.cambio || b.mostrado !== b.pais) { b.k = Math.max(0, b.k - dt * 5); if (b.k <= 0) { b.mostrado = b.pais; b.cambio = false; for (const id in b.carteles) b.carteles[id].visible = id === b.mostrado; } }
        else if (b.pais) b.k = Math.min(1, b.k + dt * 3.5);
        b.poste.visible = b.k > 0.01; b.poste.scale.y = Math.max(0.01, suave(b.k));
        const sp = b.carteles[b.mostrado], ayuda = c === activo && actual !== null && errores >= 2 && b.pais === NIVEL4.frases[actual].pais;   // ayuda tras dos errores: la banderola correcta parpadea
        if (sp) { sp.scale.copy(sp.userData.base).multiplyScalar(ayuda ? 1 + parpadeo * 0.14 : b === elegido ? 1.12 : 1); sp.material.opacity = ayuda && parpadeo < -0.3 ? 0.45 : 1; }
        if (b.duda > 0) b.duda -= dt;
        for (const n of b.ninos) {
          if (n.corredor) continue;
          n.caja.scale.setScalar(Math.max(0.01, suave(c.aparece)));
          n.modelo.position.y = n.y0 + (b.festeja || fiesta > 0 ? Math.abs(Math.sin(tiempo * 7 + n.fase)) * 0.3 : 0);        // con caramelo: saltitos
          n.caja.rotation.y = Math.atan2(-b.grupo.position.x - n.caja.position.x, z - 1 - b.grupo.position.z - n.caja.position.z)      // miran al Rey
            + (b.duda > 0 ? Math.sin(tiempo * 24) * 0.45 * b.duda / 0.6 : 0);                                                     // « no »
        }
      }
    }
    // las luces: los rótulos; el del país, que aparece y se retira; el sitio que sigue en la guirnalda; y, con la frase entera, bombillas que corren y destellos
    const bueno = erroresB >= 2 && !enDemo() ? esperado() : null, celebra = parte === 'formar' && faseB === 'hecha';
    for (const r of rotulos3d) if (r.modo !== 'fuera') animar(r, dt, parpadeo, r.modo === 'espera' && r.texto === bueno);
    if (PAIS.espera > 0) { PAIS.espera -= dt; PAIS.k = Math.max(0, PAIS.k - dt * 4); } else PAIS.k = hacia(PAIS.k, PAIS.meta, dt * (PAIS.meta ? 3 : 4));
    if (PAIS.k <= 0 && PAIS.visto !== PAIS.id) { PAIS.visto = PAIS.id; PAIS.xv = PAIS.x; PAIS.ev = PAIS.e; for (const id in carteles) carteles[id].visible = id === PAIS.id; }
    paisG.visible = PAIS.k > 0.01;
    if (paisG.visible) {
      const sp = carteles[PAIS.visto], e = PAIS.ev * Math.max(0.001, brinco(PAIS.k)), w = sp.userData.w * e, h = sp.userData.h * e, dy = celebra ? Math.max(0, Math.sin(tiempo * 9)) * 0.1 : 0;
      paisG.position.set(PAIS.xv, Y_PLAZA + Y_COLGADO + dy, Z_GUIRNALDA); sp.scale.set(w, h, 1);
      tirantesPais.forEach((p, i) => { const dx = (i ? 1 : -1) * (w / 2 - 0.25), largo = Math.max(0.02, yCable(PAIS.xv + dx) - 0.1 - paisG.position.y - h / 2); p.visible = PAIS.k > 0.9; p.scale.y = largo; p.position.set(dx, h / 2 + largo / 2, 0); });
    }
    const sitio = parte === 'formar' && faseB === 'pregunta' && paso < puestos.length;
    if (sitio) foco.position.x = puestos[paso];
    foco.material.opacity += ((sitio ? 0.55 + parpadeo * 0.25 : 0) - foco.material.opacity) * Math.min(1, dt * 8);
    const turno = celebra || terminado ? 1 + Math.floor(tiempo * 7) % 4 : 0;
    if (turno !== correAntes) { correAntes = turno; for (let i = 0; i < N_BOMB; i++) bombillas.setColorAt(i, color.set(BOMBILLAS[(i + turno) % 4])); bombillas.instanceColor.needsUpdate = true; }
    if (celebra && (tDestello -= dt) <= 0) { tDestello = 0.3; destellos.estallar((Math.random() - 0.5) * (largoFrase + 2), Y_PLAZA + Y_CABLE + 0.9 + Math.random() * 1.6, Z_GUIRNALDA - 0.6, 18, 3.6, color.set(BOMBILLAS[Math.floor(Math.random() * 4)]), 0.75); }
    // la estrella del Rey, con su estela
    if (astro.t >= 0) {
      astro.t += dt; const k = Math.min(1, astro.t / astro.dura); aux.lerpVectors(astro.desde, astro.hasta, k); aux.y += astro.alto * 4 * k * (1 - k);
      estrella.position.copy(aux); estrella.material.rotation -= dt * 9;
      destellos.soltar(aux.x, aux.y, aux.z, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, oro, 0.45);
      if (k >= 1) { astro.t = -1; estrella.visible = false; const f = astro.alLlegar; astro.alLlegar = null; f?.(); }
    }
    destellos.mover(dt, 1.4); fuegos.mover(dt, 2);
    // los niños sueltos: van a su meta corriendo, por su ruta. Quietos, miran al Rey. Contentos, saltan con los brazos en alto
    for (const a of libres) {
      const n = a.n; let rumbo = 0, corre = false;
      if (a.espera > 0) a.espera -= dt;
      else if (a.anda && a !== lanzando && a !== enVuelo) {        // el que va a recibir el caramelo se para
        const dx = a.mx - a.x, dz = a.mz - a.z, d = Math.hypot(dx, dz), tramo = a.vel * dt;
        if (d <= Math.max(0.3, tramo)) {
          if (a.ruta.length) [a.mx, a.mz] = a.ruta.shift();
          else if (a.vaga) { enPlaza(a); a.vel = 2 + Math.random() * 0.7; }
          else { a.x = a.mx; a.z = a.mz; a.anda = false; if (a.dado) a.salta = 0; }
        } else { a.x += dx / d * tramo; a.z += dz / d * tramo; rumbo = Math.atan2(dx, dz); corre = true; }
      }
      a.y += (suelo(a.x, a.z) - a.y) * Math.min(1, dt * 14);
      if (!corre) rumbo = Math.atan2(-a.x, z - 1 - a.z) + (a.duda > 0 ? Math.sin(tiempo * 24) * 0.45 * a.duda / 0.6 : 0);
      if (a.duda > 0) a.duda -= dt; if (a.salta > 0) a.salta -= dt;
      n.correr(corre); if (corre) n.mixer.update(dt * Math.min(a.vel, 3.4) / 2.3);
      const alegre = !corre && (a.salta > 0 || fiesta > 0);
      if (corre) a.brazo = a.brazoVisto = 0;
      else { a.brazo = hacia(a.brazo, alegre ? 1 : 0, dt * 5); if (a.brazo !== a.brazoVisto) { a.brazoVisto = a.brazo; for (const b of n.brazos) b.h.quaternion.slerpQuaternions(b.abajo, b.alto, suave(a.brazo)); } }
      const dg = rumbo - n.caja.rotation.y; n.caja.rotation.y += Math.atan2(Math.sin(dg), Math.cos(dg)) * Math.min(1, dt * 9);
      n.caja.scale.setScalar(Math.max(0.01, suave(a.c.aparece))); n.caja.position.set(a.x - a.b.grupo.position.x, a.y - 0.16, a.z - a.b.grupo.position.z);
      n.modelo.position.y = n.y0 + (alegre ? Math.abs(Math.sin(tiempo * 7 + n.fase)) * 0.3 : 0); a.punto.set(a.x, a.y + 1.05, a.z);
    }
    if (parte === 'plaza' || terminado) { kBandera = Math.min(1, kBandera + dt * 2); for (const bd of banderas) bd.g.scale.y = Math.max(0.01, suave(kBandera)); }

    // elegir el blanco con el teclado o la palanca (izquierda / derecha) y lanzar con Acción
    const lado = mando.x > 0.5 ? 1 : mando.x < -0.5 ? -1 : 0;
    if (parte === 'calle') {
      if (!listo()) elegido = null;
      else if (lado && elegido !== activo.lados[lado > 0 ? 1 : 0]) { elegido = activo.lados[lado > 0 ? 1 : 0]; ui.sonar('toque'); }
    } else if (parte === 'formar' && enDemo()) { if (!demoPulso && !lanzando && !enVuelo) elegido = null; }
    else if (parte === 'formar' || parte === 'plaza') {
      const posibles = parte === 'plaza' ? corredores.filter(a => !a.dado && Math.abs(a.x) < 13) : listoB() ? fila.filter(r => r.puesto < 0 && r.modo === 'espera') : [];
      if (elegido && !posibles.includes(elegido)) elegido = null;
      if (lado && lado !== ladoAntes && posibles.length) {
        const orden = posibles.map(a => ({ a, x: enPantalla(a.punto).x })).sort((p, q) => p.x - q.x), i = orden.findIndex(o => o.a === elegido);
        elegido = orden[i < 0 ? Math.floor(orden.length / 2) : THREE.MathUtils.clamp(i + lado, 0, orden.length - 1)].a; ui.sonar('toque');
      }
    } else elegido = null;
    ladoAntes = lado;
    if (accion && !enDemo()) lanzar(elegido);
    marcarAccionPosible(!!elegido && !enDemo() && !lanzando && !enVuelo && pausa <= 0);
    const rElegido = parte === 'formar' ? elegido : null;
    marca.visible = aro.visible = !!elegido && !rElegido; marco.visible = !!rElegido;
    if (elegido && !rElegido) {
      const talla = parte === 'calle' ? 1 : 0.42;                  // un grupo o un niño solo
      marca.position.copy(elegido.punto); marca.position.y -= 0.35; marca.scale.setScalar(5.2 * talla * (1 + Math.sin(tiempo * 6) * 0.1)); marca.material.opacity = 0.5;
      aro.position.set(elegido.punto.x, (parte === 'calle' ? 0 : elegido.y) + 0.24, elegido.punto.z); aro.scale.setScalar(talla * (1 + Math.sin(tiempo * 6) * 0.05));
    }
    if (rElegido) {                                                // el rótulo elegido: un marco dorado, detrás
      if (marco.parent !== rElegido.g) rElegido.g.add(marco);
      const s = 0.3 + Math.sin(tiempo * 6) * 0.06; marco.position.set(0, 0, -0.04); marco.scale.set(rElegido.w + s, rElegido.h + s, 1);
    }

    // el gesto: el caramelo (o la estrella, en la parte B) sale de la mano a mitad del clip; entre dos lanzamientos el Rey saluda
    if (lanzando) {
      const antes = tLanzar; tLanzar += dt;
      girar(Math.atan2(lanzando.punto.x, lanzando.punto.z - (z - 1)), dt * 8);
      if (antes < 0.55 && tLanzar >= 0.55) {
        const b = lanzando, s = serie; escena.updateMatrixWorld(true); if (manoRey) manoRey.getWorldPosition(origen); else origen.set(0.4, 2.9, z - 1);
        const d = origen.distanceTo(b.punto); enVuelo = b;
        const llega = () => { enVuelo = null; if (s === serie) alLlegar(b); };
        if (parte === 'formar') { Object.assign(astro, { t: 0, dura: 0.5 + d * 0.035, alto: 0.7 + d * 0.05, alLlegar: llega }); astro.desde.copy(origen); astro.hasta.copy(b.punto); estrella.position.copy(origen); estrella.visible = true; }
        else soltarCaramelo(origen, b.punto, 0.5 + d * 0.035, 1.3 + d * 0.07, llega);
      }
      if (tLanzar > 1.25) { lanzando = null; rey.jugar('Saluer'); }
    } else if (!terminado) { girar(Math.PI, dt * 3); if (!rey.nombre) rey.jugar('Saluer'); }
    rey.actualizar(dt);

    // final: lluvia de caramelos y fuegos; después, las ocho frases en dos columnas. Se sigue con Acción (un toque en la pantalla no basta: el alumno lee a su ritmo)
    if (terminado) {
      lluvia += dt * 18;
      while (lluvia >= 1) { lluvia--; aux.set((Math.random() - 0.5) * 22, 9 + Math.random() * 3, z - 3 - Math.random() * 17); soltarCaramelo(aux, new THREE.Vector3(aux.x + (Math.random() - 0.5) * 2, Y_PLAZA + 0.12, aux.z), 1.5 + Math.random() * 0.6, 0, null); }
      escena.backgroundIntensity = Math.max(0.14, escena.backgroundIntensity - dt * 0.9);           // el cielo se oscurece: los fuegos se ven
      if (tiempo > proximoFuego) { cohete(); proximoFuego = tiempo + 0.3 + Math.random() * 0.45; }
      if (parte === 'fin') {
        if (!muralVisto && tiempo > 3.2) { muralVisto = true; ui.mural(['espana', 'francia'].map(id => [NIVEL4.paises[id], NIVEL4.frases.filter(f => f.pais === id).map(f => f.frase)])); }
        if (!puedeSeguir && tiempo > 7.5) { puedeSeguir = true; ui.seguir(true); }
        marcarAccionPosible(puedeSeguir);
        if (tiempo > 45 || (puedeSeguir && accion)) salir();
      }
    }
    let cambio = false;
    for (let i = 0; i < MAX; i++) {
      const v = vuelos[i]; if (v.t < 0) continue; cambio = true;
      v.t += dt; const k = Math.min(1, v.t / v.dura);
      aux.lerpVectors(v.desde, v.hasta, v.alto ? k : k * k); aux.y += v.alto * 4 * k * (1 - k);
      if (k >= 1) { v.t = -1; const f = v.alLlegar; v.alLlegar = null; f?.(); if (f || v.alto) { v.libre = true; caramelos.setMatrixAt(i, nada); continue; } }   // los de la lluvia se quedan en el suelo
      e3.set(v.giro + v.t * 5, v.giro * 2 + v.t * 3, v.t * 4); caramelos.setMatrixAt(i, m.compose(aux, q.setFromEuler(e3), uno));
    }
    if (cambio) { let n = caramelos.count; while (n > 0 && vuelos[n - 1].libre) n--; caramelos.count = n; caramelos.instanceMatrix.needsUpdate = true; }
  }

  // modo profesor y pruebas: la frase se forma de golpe, con cada rótulo ya colgado en su sitio
  function formarDeGolpe() {
    if (faseB === 'reparto') { for (const r of fila) if (r.modo === 'nace') { r.modo = 'espera'; r.t = 1; } PAIS.espera = 0; PAIS.k = 1; PAIS.visto = PAIS.id; PAIS.xv = PAIS.x; PAIS.ev = PAIS.e; for (const id in carteles) carteles[id].visible = id === PAIS.id; abrir(); }
    const trozos = NIVEL4.trozos[itemsB[nB]].map(rotulo);
    for (; paso < trozos.length; paso++) { const r = fila.find(r => r.puesto < 0 && r.texto === trozos[paso]); Object.assign(r, { puesto: paso, orden: paso + 1 }); }
    for (const r of fila) if (r.puesto >= 0) { Object.assign(r, { modo: 'colgado', x: puestos[r.puesto], y: Y_PLAZA + Y_COLGADO, z: Z_GUIRNALDA, luz: 1, vaiven: 0, alLlegar: null }); for (const p of r.pies) p.visible = false; }
    lanzando = enVuelo = null; astro.t = -1; astro.alLlegar = null; estrella.visible = false; serie++; acertarB();
  }

  preguntar(cola[0]);
  return {
    escena, camara, actualizar,
    profe: {
      respuesta: () => parte === 'calle' && actual !== null ? NIVEL4.paises[NIVEL4.frases[actual].pais] : parte === 'formar' && nB > 0 && (faseB === 'pregunta' || faseB === 'reparto') ? NIVEL4.frases[itemsB[nB]].frase : '',
      saltar() {
        if (parte === 'cambio' || parte === 'salida') return;
        if (parte === 'fin') { salir(); return; }
        if (pausa > 0) { pausa = 0.001; return; }
        if (parte === 'calle') { if (actual !== null) { errores = Math.max(errores, 1); z = Math.min(z, zParada(parada) + 1); acertar(activo.lados[ladoBueno]); } else z = Math.min(z, zParada(parada)); }
        else if (parte === 'formar') {
          if (faseB === 'llegada') { z = Z_PARQUE; kPlaza = 1; }
          else if (faseB !== 'hecha') { if (nB > 0) erroresB = Math.max(erroresB, 1); formarDeGolpe(); }
        } else if (parte === 'plaza') { const a = corredores.find(a => !a.dado); if (a) dar(a); }
      },
    },
    prueba: {
      tocar(que, enCartel = false) {
        let p3;
        if (parte === 'formar') {
          const quedan = fila.filter(r => r.puesto < 0), r = que === 'buena' ? quedan.find(r => r.texto === esperado()) : que === 'mala' ? quedan.find(r => r.texto !== esperado()) : fila[que];
          p3 = r.punto;
        } else if (parte === 'plaza') p3 = corredores[que].punto;
        else { const b = activo.lados[que === 'buena' ? ladoBueno : que === 'mala' ? 1 - ladoBueno : que]; p3 = enCartel ? b.puntoCartel : b.punto; }
        const p = enPantalla(p3); return { x: p.x, y: p.y };
      },
      avanzar(s) { tiempo += s; },
      ir(a) {                                                      // atajos de las pruebas
        if (a === 'formar' && parte === 'calle') { hechas = PARADAS; actual = null; elegido = null; pausa = 0; alAcabarPausa = null; z = Z_PLAZA; for (const b of activo.lados) b.pais = null; return pasarAB(); }
        if (a === 'ejemplo' && enDemo() && faseB !== 'hecha' && faseB !== 'llegada') formarDeGolpe();      // el ejemplo, de golpe
        if (a === 'plaza' && parte === 'formar') {
          hechas = PARADAS + FRASES_B; nB = FRASES_B + 1; pausa = 0; alAcabarPausa = null; z = Z_PARQUE; kPlaza = 1; lanzando = enVuelo = null; serie++;
          ui.ponerFrase(null); empezarC();
        }
      },
      estado: () => ({ parte, z, hechas, primeras, pausa, terminado, lanzando: !!lanzando, enVuelo: !!enVuelo, anim: rey.nombre,
        // parte A
        parada, meta: zParada(parada), errores, repaso: repaso.length, enRepaso, listo: listo(),
        frase: actual === null ? null : NIVEL4.frases[actual].frase, buena: actual === null ? null : NIVEL4.frases[actual].pais, ladoBueno, lados: activo.lados.map(b => b.mostrado),
        elegido: !elegido ? null : parte === 'plaza' ? corredores.indexOf(elegido) : parte === 'formar' ? fila.indexOf(elegido) : activo.lados.indexOf(elegido),
        conjuntos: conjuntos.map(c => c.parada), festejan: conjuntos.map(c => c.lados.map(b => b.festeja)),
        // parte B
        nB, faseB, paso, erroresB, largoFrase: +largoFrase.toFixed(2), listoB: listoB(), demo: enDemo(), aparcada: z <= Z_PARQUE + 0.001, kPlaza, kZoom, esperado: esperado(), items: itemsB.map(f => NIVEL4.frases[f].frase),
        fraseB: parte === 'formar' && nB <= FRASES_B ? NIVEL4.frases[itemsB[nB]].frase : null, paisB: parte === 'formar' && nB <= FRASES_B ? paisB() : null, paisVisto: PAIS.k >= 1 && PAIS.visto === PAIS.id ? PAIS.id : null,
        // la guirnalda: el país y los rótulos colgados, de izquierda a derecha; cada rótulo con su sitio y su tamaño en la pantalla
        guirnalda: PAIS.k >= 1 && PAIS.visto ? [NIVEL4.paises[PAIS.visto], ...fila.filter(r => r.modo === 'colgado').sort((p, q) => p.x - q.x).map(r => r.texto)] : [],
        cartelPais: PAIS.visto && PAIS.k >= 1 ? { pais: PAIS.visto, ...cajaEnPantalla(PAIS.xv, Y_PLAZA + Y_COLGADO, Z_GUIRNALDA, carteles[PAIS.visto].userData.w * PAIS.ev, carteles[PAIS.visto].userData.h * PAIS.ev) } : null,
        rotulos: parte === 'formar' ? fila.map(r => { const c = cajaEnPantalla(r.punto.x, r.punto.y, r.punto.z, r.w * r.esc, r.h * r.esc); return { texto: r.texto, puesto: r.puesto, modo: r.modo, luz: +r.luz.toFixed(2), zm: +r.punto.z.toFixed(2), ...c, letra: Math.round(c.alto * 92 / r.tex.h) }; }) : [],
        visibles: rotulos3d.filter(r => r.g.visible).length, encendidos: rotulos3d.filter(r => r.g.visible && r.luz > 0.5).length, brazos: libres.filter(a => a.brazo > 0.5).length,
        fila: parte === 'formar' ? fila.map(r => r.texto) : [], trozosB: parte === 'formar' && nB <= FRASES_B ? NIVEL4.trozos[itemsB[nB]].map(rotulo) : [], libres: libres.length, estrella: astro.t >= 0,
        mano: { ...mano, x: Math.round(mano.x), y: Math.round(mano.y) },
        // nadie en la calzada: niños sueltos que están en la calle, fuera de las aceras (tiene que ser siempre cero). En la parte B, nadie tampoco delante de las vallas del fondo
        enCalzada: libres.filter(a => a.z > Z_BORDE && Math.abs(a.x) < ANCHO).length, publico: publico.length, delante: libres.filter(a => a.z > Z_PUBLICO).length,
        // parte C
        dados, mural: muralVisto, seguir: puedeSeguir, banderas: banderas.map(b => b.sitios),
        corredores: corredores.map(a => ({ dado: a.dado, x: +a.x.toFixed(2), z: +a.z.toFixed(2), corre: a.n.corre, pais: NIVEL4.frases[a.frase].pais })) }),
    },
  };
}
