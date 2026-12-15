// Nivel 4 — « La cabalgata » (ciudad española, noche del 5 de enero). Tres partes:
//  A. La calle: en cada parada esperan dos grupos de niños, uno bajo ESPAÑA y otro bajo FRANCIA (lados al azar);
//     el alumno lee la frase y lanza el caramelo al grupo correcto. Las frases falladas vuelven al final de la calle.
//  B. El trenecito, en la plaza peatonal: la carroza aparca delante de las vallas. Por la calle de la derecha llegan una locomotora, con la bandera del país,
//     y unos vagones: cada vagón lleva pintado un trozo de frase y un niño dentro. El niño que recibe el caramelo lleva su vagón detrás del tren y lo engancha:
//     el orden de las palabras es el orden de los vagones. La primera frase la forma el juego, de ejemplo; las cuatro siguientes, el alumno.
//     Los demás niños miran desde detrás de las vallas del fondo. Ningún niño pisa la calzada.
//  C. La plaza, sin error posible: cada niño que recibe un caramelo trae una frase y corre bajo la banderola de su país.
//     Al final, fuegos artificiales y las ocho frases juntas, en dos columnas.
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { renderer, asentar, cartel, texturaHalo } from './motor.js?v=19';
import { crearRey } from './personajes.js?v=19';
import { leerMando, tomarAccion, marcarAccionPosible } from './controles.js?v=19';
import * as ui from './interfaz.js?v=19';
import { NIVEL4 } from './textos.js?v=19';

const A = 'assets/';
const VEL = 1.4, ANCHO = 4.2, COLORES = [0xe63946, 0xf4c65a, 0x2a9d8f, 0xfdf8ea, 0xf28482, 0x4f7cff];
const PARADAS = 8, PASO = 7.25, Z_GRUPO0 = -35.75, DELANTE = 7;        // cada parada cae entre dos farolas; la n.º 8 es el final de la calle
const zGrupo = k => Z_GRUPO0 - k * PASO, zParada = k => zGrupo(k) + DELANTE, Z_PLAZA = zParada(PARADAS);
const CONJUNTOS = 3, X_GRUPO = 5.6, SITIOS = [[-0.8, 0.3], [0, -0.35], [0.8, 0.15]], Y_CARTEL = 3.3, ALTO_CARTEL = 0.85;
const OTRO = { espana: 'francia', francia: 'espana' };
// la plaza: peatonal y un poco más alta que la calzada, al final de la calle. La carroza aparca delante de las vallas
const FILAS_CALLE = 18, Z_BORDE = 14 - (FILAS_CALLE - 1) * 6.3 - 3.1, LARGO_CALLE = 50 - Z_BORDE, MEDIA_PLAZA = 14, Y_PLAZA = 0.17, Z_FONDO = Z_BORDE - 4 * 6.3;
const Z_PARQUE = Z_BORDE + 2.6, Z_VALLA = Z_BORDE - 0.7, Z_VIA = Z_PARQUE - 6.6, Z_FILA = Z_PARQUE - 12, Z_PUBLICO = Z_PARQUE - 14.9;
// parte B: el tren se forma en la vía (la alfombra roja) y los vagones esperan detrás, en fila. Un punto del rótulo pintado mide U metros
const FRASES_B = 4, MAX_TROZOS = 5, U = 1 / 190, HUECO = 0.34, SEP = 1, L_LOCO = 4, SUELO_VAGON = 1, Y_PANEL = 1.22, LEJOS = 24;
const TINTES = [0xe63946, 0x2a9d8f, 0xf4a261, 0x4f7cff, 0xf28482, 0x8e6bd6, 0x6ab04c, 0xe07a5f, 0x3d9bd1, 0xd96aa7];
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
  plano(22, 12.6, 0x9d8f7c, 25.3, Y_PLAZA - 0.01, Z_BORDE - 6.3); plano(22, 6.3, 0x9d8f7c, -25.3, Y_PLAZA - 0.01, Z_BORDE - 3.15);      // las dos calles de al lado, peatonales también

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
  // los lados de la plaza, con dos calles abiertas: por la de la derecha llegan la locomotora y los vagones; por la de la izquierda se va el tren
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) if (i > (s > 0 ? 1 : 0)) casas.push([s * (MEDIA_PLAZA + 3.1), Z_BORDE - 3.15 - i * 6.3, s < 0 ? Math.PI / 2 : -Math.PI / 2]);
  for (let i = 0; i < 6; i++) casas.push([(i - 2.5) * 6.2, Z_FONDO - 3.1, 0]);                                                                              // el fondo
  repetir(gCasa, casas, 7.4, 6.2);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) farolas.push([s * (ANCHO + 2.9), 4 - i * 14.5 - (s > 0 ? 7 : 0), s < 0 ? Math.PI / 2 : -Math.PI / 2]);
  for (const s of [-1, 1]) farolas.push([s * 12.9, Z_PARQUE - 9.5, s < 0 ? Math.PI / 2 : -Math.PI / 2], [s * 12.9, Z_FILA - 5, s < 0 ? Math.PI / 2 : -Math.PI / 2]);      // las de la plaza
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

  // ---------- la plaza: vallas delante de la carroza aparcada y, al fondo, las del público; la vía del tren es una alfombra roja, de lado a lado ----------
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

  plano(72, 2.5, 0x9b1b2e, 0, Y_PLAZA + 0.02, Z_VIA);                                                                          // la vía: una alfombra roja
  for (const s of [-1, 1]) plano(72, 0.09, 0xd9a441, 0, Y_PLAZA + 0.03, Z_VIA + s * 1.25);                                     // con sus dos filos dorados
  const bombillas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd98a, fog: false }), 41);
  for (let i = 0; i < 41; i++) bombillas.setMatrixAt(i, m4.makeTranslation((i - 20) * 0.6, Y_PLAZA + 0.1, Z_VIA + 1.42));
  bombillas.frustumCulled = false; escena.add(bombillas);
  const foco = new THREE.Mesh(new THREE.CircleGeometry(1.2, 28), new THREE.MeshBasicMaterial({ map: texLuz, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  foco.rotation.x = -Math.PI / 2; foco.position.set(0, Y_PLAZA + 0.05, Z_VIA); escena.add(foco);                             // el sitio del vagón que sigue, detrás del tren

  // ---------- parte B: el trenecito. Rótulos pintados (papel crema y tinta, como la frase de arriba), vagones a la medida de su rótulo y dos locomotoras ----------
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
  const giroX = new THREE.Matrix4().makeRotationX(Math.PI / 2), giroZ = new THREE.Matrix4().makeRotationZ(Math.PI / 2), en = (x, y, zz) => new THREE.Matrix4().makeTranslation(x, y, zz);
  const pieza = (ancho, alto, hondo, c, x, y, zz) => [new THREE.BoxGeometry(ancho, alto, hondo), c, en(x, y, zz)];
  const rueda = (x, zz, r = 0.28) => [[new THREE.CylinderGeometry(r, r, 0.16, 14), 0x1d1f27, en(x, r, zz).multiply(giroX)], [new THREE.CylinderGeometry(r * 0.4, r * 0.4, 0.2, 10), 0xd9a441, en(x, r, zz).multiply(giroX)]];
  function fundir(piezas) {                                        // varias piezas, cada una de un color, en una sola malla
    const pos = [], nor = [], col = [], c = new THREE.Color();
    for (const [g0, hex, mat] of piezas) {
      const g = g0.toNonIndexed(); g.applyMatrix4(mat); c.set(hex);
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); }
      g.dispose(); g0.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  function geoVagon(largo, tinte) {                                // un vagón de desfile: chasis, cuatro ruedas, suelo de madera y cuatro tablas; el enganche va delante
    const sombrio = new THREE.Color(tinte).multiplyScalar(0.72).getHex(), xr = largo / 2 - 0.46;
    return fundir([
      pieza(largo, 0.14, 1, 0x2b2f3a, 0, 0.45, 0), pieza(HUECO + 0.12, 0.08, 0.12, 0x2b2f3a, -largo / 2 - HUECO / 2, 0.45, 0),
      ...rueda(-xr, 0.5), ...rueda(xr, 0.5), ...rueda(-xr, -0.5), ...rueda(xr, -0.5),
      pieza(largo, 0.06, 1.2, 0xb98a55, 0, SUELO_VAGON - 0.03, 0),
      pieza(largo, 1.4, 0.07, tinte, 0, Y_PANEL, 0.6), pieza(largo, 1.4, 0.07, tinte, 0, Y_PANEL, -0.6),
      pieza(0.07, 1.4, 1.27, sombrio, -largo / 2 + 0.035, Y_PANEL, 0), pieza(0.07, 1.4, 1.27, sombrio, largo / 2 - 0.035, Y_PANEL, 0),
      pieza(largo + 0.08, 0.07, 0.12, 0xd9a441, 0, Y_PANEL + 0.735, 0.6), pieza(largo + 0.08, 0.07, 0.12, 0xd9a441, 0, Y_PANEL + 0.735, -0.6),
    ]);
  }
  function geoLoco() {                                             // la locomotora: el morro con su chimenea y su faro y, detrás, la caja que lleva pintada la bandera
    const verde = 0x1f7a5c, azul = 0x26335e, oro = 0xd9a441, gris = 0x2b2f3a;
    return fundir([
      pieza(L_LOCO, 0.16, 1, gris, 0, 0.47, 0), pieza(0.22, 0.34, 1.1, oro, -L_LOCO / 2 - 0.08, 0.4, 0),
      ...[-1.4, 0, 1.4].flatMap(x => [...rueda(x, 0.5, 0.3), ...rueda(x, -0.5, 0.3)]),
      pieza(3, 1.42, 1.2, verde, 0.5, 1.26, 0), pieza(3.2, 0.1, 1.42, oro, 0.5, 2.02, 0),
      pieza(0.95, 0.5, 0.92, azul, -1.47, 0.8, 0), [new THREE.CylinderGeometry(0.46, 0.46, 0.95, 16), azul, en(-1.47, 1.1, 0).multiply(giroZ)],
      [new THREE.CylinderGeometry(0.21, 0.13, 0.7, 12), gris, en(-1.55, 1.86, 0)], [new THREE.CylinderGeometry(0.24, 0.24, 0.1, 12), oro, en(-1.55, 2.24, 0)],
      [new THREE.SphereGeometry(0.17, 12, 8), 0xffe9a8, en(-1.97, 1.1, 0)],
    ]);
  }
  const matTren = new THREE.MeshLambertMaterial({ vertexColors: true }), geoPanel = new THREE.PlaneGeometry(1, 1);
  const vehiculo = () => ({ g: new THREE.Group(), x: LEJOS + 10, z: Z_FILA, giro: 0, dy: 0, modo: 'fuera', orden: 0, t: 0, dura: 1, x0: 0, z0: 0, x1: 0, z1: 0, curva: '', alLlegar: null, salto: 0, empuje: 0, rojo: 0, L: 2, punto: new THREE.Vector3() });
  // los vagones: dos juegos de cinco, que se turnan (mientras un tren se va, ya llegan los vagones de la frase siguiente). Cada vagón tiene su niño
  const vagones = TINTES.map(tinte => {
    const v = vehiculo(); Object.assign(v, { tinte, a: null, texto: '', tex: null });
    v.cuerpo = new THREE.Mesh(new THREE.BufferGeometry(), matTren); v.cuerpo.frustumCulled = false;
    v.panel = new THREE.Mesh(geoPanel, new THREE.MeshBasicMaterial({ map: texTrozo.values().next().value.t, alphaTest: 0.5, fog: false })); v.panel.position.set(0, Y_PANEL, 0.69);
    v.g.add(v.cuerpo, v.panel); v.g.visible = false; escena.add(v.g); return v;
  });
  function vestir(v, texto) {                                      // un vagón a la medida de su trozo de frase
    v.texto = texto; v.tex = texTrozo.get(texto); v.L = Math.max(1.9, v.tex.w * U + 0.26);
    v.cuerpo.geometry.dispose(); v.cuerpo.geometry = geoVagon(v.L, v.tinte);
    v.panel.material.map = v.tex.t; v.panel.material.color.set(0xffffff); v.panel.scale.set(v.tex.w * U, v.tex.h * U, 1); v.g.scale.setScalar(1);
  }
  const paisTex = {};                                             // la bandera del país: el mismo rótulo que las banderolas de la calle
  for (const id of ['espana', 'francia']) { const sp = cartel(NIVEL4.paises[id]); paisTex[id] = { t: sp.material.map, w: sp.scale.x / sp.scale.y * 150 }; sp.material.dispose(); }
  const geoLocomotora = geoLoco();
  const locos = [0, 1].map(() => {
    const v = vehiculo(); Object.assign(v, { L: L_LOCO, z: Z_VIA, pais: null, paneles: {} });
    v.cuerpo = new THREE.Mesh(geoLocomotora, matTren); v.cuerpo.frustumCulled = false; v.g.add(v.cuerpo);
    for (const id in paisTex) { const p = new THREE.Mesh(geoPanel, new THREE.MeshBasicMaterial({ map: paisTex[id].t, alphaTest: 0.5, fog: false })); p.scale.set(paisTex[id].w * U, 150 * U, 1); p.position.set(0.5, Y_PANEL, 0.63); p.visible = false; v.g.add(p); v.paneles[id] = p; }
    v.g.visible = false; escena.add(v.g); return v;
  });
  const vehiculos = [...locos, ...vagones];
  const marco = new THREE.Mesh(geoPanel, new THREE.MeshBasicMaterial({ color: 0xffd76a, fog: false })); marco.visible = false; escena.add(marco);      // el rótulo elegido: un marco dorado
  const texHumo = texturaHalo('255,255,255', 0.85);
  const humos = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texHumo, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; escena.add(s); return { s, t: 0 }; });
  let iHumo = 0;
  // un trayecto: 'frena' (llegada), 'acelera' (salida) o 'cambia' (de la fila a la vía, detrás del tren)
  function mover(v, x1, z1, dura, curva, retraso = 0, alLlegar = null) { v.x0 = v.x; v.z0 = v.z; v.x1 = x1; v.z1 = z1; v.dura = dura; v.t = -retraso; v.curva = curva; v.alLlegar = alLlegar; v.g.visible = true; }
  function plantar(v, x, zz, modo) { v.x = x; v.z = zz; v.giro = v.dy = v.salto = v.empuje = v.rojo = 0; v.curva = ''; v.alLlegar = null; v.modo = modo; v.g.visible = modo !== 'fuera'; v.g.position.set(x, Y_PLAZA, zz); v.g.rotation.y = 0; }
  const irse = (v, lado, retraso = 0) => { v.modo = 'sale'; mover(v, v.x + lado * (LEJOS + 8), v.z, 2, 'acelera', retraso, () => plantar(v, LEJOS + 10, v.panel ? Z_FILA : Z_VIA, 'fuera')); };

  // ---------- parte C: las dos banderolas de la plaza y los fuegos artificiales ----------
  const banderas = ['espana', 'francia'].map((id, i) => {
    const s = i ? 1 : -1, g = new THREE.Group(), sp = cartel(NIVEL4.paises[id], { alto: 1.25 }), alto = 3.7; sp.position.y = 3.05; g.add(sp);      // bajas: caben enteras en la pantalla, por debajo de la consigna
    for (const dx of [-1, 1]) { const p = new THREE.Mesh(geoPalo, matPalo); p.scale.y = alto / (Y_CARTEL + 0.45); p.position.set(dx * (sp.scale.x / 2 + 0.02), alto / 2, -0.05); g.add(p); }
    g.position.set(s * X_BANDERA, Y_PLAZA, Z_BANDERA); g.visible = false; escena.add(g);
    return { id, s, g, sitios: 0 };
  });
  const pFuego = new Float32Array(N_FUEGO * 3), cFuego = new Float32Array(N_FUEGO * 3), vFuego = new Float32Array(N_FUEGO * 3), bFuego = new Float32Array(N_FUEGO * 3), tFuego = new Float32Array(N_FUEGO);
  const geoFuego = new THREE.BufferGeometry(); geoFuego.setAttribute('position', new THREE.BufferAttribute(pFuego, 3)); geoFuego.setAttribute('color', new THREE.BufferAttribute(cFuego, 3));
  const fuegos = new THREE.Points(geoFuego, new THREE.PointsMaterial({ size: 0.75, map: texturaHalo('255,255,255', 1), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  fuegos.frustumCulled = false; fuegos.visible = false; escena.add(fuegos);
  let iFuego = 0, proximoFuego = 0;
  function cohete() {                                              // un estallido: ochenta chispas del mismo color, por encima de las casas del fondo
    const cx = (Math.random() * 2 - 1) * 15, cy = 12.5 + Math.random() * 6, cz = Z_FONDO - 5 - Math.random() * 9; color.set(COLORES[Math.floor(Math.random() * COLORES.length)]);
    for (let j = 0; j < 80; j++) {
      const i = iFuego * 3, u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), v = 5 + Math.random() * 4;
      pFuego[i] = cx; pFuego[i + 1] = cy; pFuego[i + 2] = cz; vFuego[i] = r * Math.cos(a) * v; vFuego[i + 1] = u * v; vFuego[i + 2] = r * Math.sin(a) * v;
      bFuego[i] = color.r; bFuego[i + 1] = color.g; bFuego[i + 2] = color.b; tFuego[iFuego] = 1.4 + Math.random() * 0.7; iFuego = (iFuego + 1) % N_FUEGO;
    }
  }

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
  // Dos cuadrillas de cinco niños se turnan, cada una con sus vagones; los otros ocho niños son el público
  let nB = 0, faseB = '', paso = 0, erroresB = 0, portadores = [], publico = [], ordenAntes = '', juego = 0, loco = null, puestos = [], fines = [0], largoTren = 12, tHumo = 0;
  const cuadrillas = [[], []];
  let demoT = 0, demoPulso = false; const mano = { x: 0, y: 0, x0: 0, y0: 0, ver: false };
  const itemsB = (() => {
    const f0 = Math.floor(Math.random() * NIVEL4.frases.length), c0 = f0 & 1, otros = mezclar([0, 1, 2, 3].filter(t => t !== f0 >> 1)), paises = mezclar([1 - c0, c0, c0]);
    return [f0, f0 ^ 1, ...otros.map((t, i) => t * 2 + paises[i])];
  })();
  const libres = [];                                               // niños que han salido de su grupo (coordenadas del mundo)
  // parte C
  let corredores = [], despeje = 0, dados = 0, kBandera = 0, muralVisto = false, puedeSeguir = false;
  const avance = () => ui.contador(parte === 'plaza' ? `${dados} / ${CORREDORES}` : null);      // solo en la plaza: caramelos dados
  ui.ponerConsigna(NIVEL4.consignaB); ui.ponerGlosa(NIVEL4.glosaA); ui.pictograma(true, true); ui.sinAccion(false); ui.sinPalanca(false); ui.mano(null);

  const listo = () => parte === 'calle' && actual !== null && pausa <= 0 && activo.lados.every(b => !b.cambio && b.mostrado === b.pais && b.k >= 1);
  const enDemo = () => parte === 'formar' && nB === 0;
  const listoB = () => parte === 'formar' && faseB === 'pregunta' && pausa <= 0;
  const enPantalla = (() => { const v = new THREE.Vector3(); return p => { v.copy(p).project(camara); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, delante: v.z < 1 }; }; })();
  const distancia = (p3, e) => { const p = enPantalla(p3); return p.delante ? Math.hypot(p.x - e.clientX, p.y - e.clientY) : 1e9; };
  const rotuloEnPantalla = (v, p) => {                              // pruebas: el rótulo de un vehículo, en puntos de la pantalla
    const cx = v.x + p.position.x, cy = Y_PLAZA + Y_PANEL + v.dy, cz = v.z + 0.69, i = enPantalla(aux.set(cx - p.scale.x / 2, cy, cz)), d = enPantalla(aux.set(cx + p.scale.x / 2, cy, cz)), s = enPantalla(aux.set(cx, cy + p.scale.y / 2, cz)), b = enPantalla(aux.set(cx, cy - p.scale.y / 2, cz));
    return { xm: +v.x.toFixed(2), zm: +v.z.toFixed(2), L: +v.L.toFixed(2), x: Math.round((i.x + d.x) / 2), y: Math.round((s.y + b.y) / 2), ancho: Math.round(d.x - i.x), alto: Math.round(b.y - s.y) };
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
    if (parte === 'calle' ? !listo() : parte === 'formar' ? !listoB() || !blanco.v || blanco.puesto >= 0 : parte !== 'plaza' || blanco.dado) return;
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
      anda: false, vaga: false, salta: 0, duda: 0, espera: 0, punto: new THREE.Vector3(), v: null, brazo: 0, brazoVisto: 0, texto: '', puesto: -1, dado: false, frase: -1 };
    n.corredor = true; libres.push(a); return a;
  }
  const ir = (a, x, zz, vel) => { a.mx = x; a.mz = zz; a.anda = true; a.vaga = false; if (vel) a.vel = vel; };
  const poner = (a, x, zz) => { a.x = a.mx = x; a.z = a.mz = zz; a.y = suelo(x, zz); a.anda = false; };

  // ----- parte B: el trenecito. Cada vagón lleva un trozo de frase y un niño; el que recibe el caramelo engancha su vagón detrás del tren -----
  async function pasarAB() {                                       // fundido: la carroza llega a la plaza y aparca delante de las vallas
    parte = 'cambio'; ui.ponerFrase(null); marcarAccionPosible(false); elegido = null;
    await ui.fundido(true); if (fuera) return;
    z = Z_PARQUE + 5;
    for (const c of conjuntos) { colocar(c, PARADAS, false, Z_FILA); for (const b of c.lados) { b.poste.visible = false; for (const n of b.ninos) if (!n.corredor) tomar(n, b, c); } }
    // diez niños van en los vagones (dos cuadrillas de cinco); los otros ocho miran desde detrás de las vallas del fondo
    cuadrillas[0] = libres.slice(0, MAX_TROZOS); cuadrillas[1] = libres.slice(MAX_TROZOS, MAX_TROZOS * 2); publico = libres.slice(MAX_TROZOS * 2);
    cuadrillas.forEach((cu, s) => cu.forEach((a, j) => { const v = vagones[s * MAX_TROZOS + j]; v.a = a; a.v = v; }));
    publico.forEach((a, i) => poner(a, (i - (publico.length - 1) / 2) * 2.5 + (i % 2 ? 0.3 : -0.3), Z_PUBLICO - 0.9 - (i % 2) * 0.6));
    ui.ponerConsigna(NIVEL4.consignaFormar); ui.ponerGlosa(NIVEL4.glosaFormar); ui.pictograma(false); ui.sinAccion(true); ui.sinPalanca(true);
    parte = 'formar'; faseB = 'llegada'; nB = 0; mano.x = mano.x0 = innerWidth / 2; mano.y = mano.y0 = innerHeight * 0.62;
    await ui.fundido(false);
  }
  const paisB = () => NIVEL4.frases[itemsB[nB]].pais;
  const esperado = () => parte === 'formar' && faseB === 'pregunta' ? rotulo(NIVEL4.trozos[itemsB[nB]][paso]) : null;
  function repartir(retraso = 0) {                                 // una frase nueva: llegan la locomotora, con la bandera del país, y los vagones, cada uno con un trozo
    const f = itemsB[nB], propios = NIVEL4.trozos[f].map(rotulo), ajenos = NIVEL4.trozos[f ^ 1].map(rotulo).filter(t => !propios.includes(t));     // los trozos de la frase y los de la frase del otro país
    while (propios.length + ajenos.length > MAX_TROZOS) ajenos.splice(1 + Math.floor(Math.random() * (ajenos.length - 1)), 1);              // como mucho cinco: el primero de la otra frase se queda siempre
    const textos = [...propios, ...ajenos], n = textos.length;
    do mezclar(textos); while (textos.join() === ordenAntes);      // nunca el mismo orden dos veces seguidas (la frase del alumno que sigue al ejemplo lleva los mismos trozos)
    ordenAntes = textos.join();
    juego = nB % 2; faseB = 'reparto'; paso = 0; erroresB = 0; elegido = null; serie++;
    const usados = vagones.slice(juego * MAX_TROZOS, juego * MAX_TROZOS + n);
    usados.forEach((v, i) => vestir(v, textos[i]));
    // el tren, centrado en la plaza: la locomotora y, detrás, un sitio para cada trozo, en el orden de la frase
    const largos = propios.map(t => usados.find(v => v.texto === t).L), total = L_LOCO + largos.reduce((s, l) => s + HUECO + l, 0);
    let x = -total / 2 + L_LOCO; largoTren = total; fines = [x]; puestos = largos.map(l => { x += HUECO + l; fines.push(x); return x - l / 2; });
    loco = locos[juego]; loco.pais = paisB(); loco.orden = 0; for (const id in loco.paneles) loco.paneles[id].visible = id === loco.pais;
    plantar(loco, -total / 2 + L_LOCO / 2 + LEJOS, Z_VIA, 'llega'); mover(loco, loco.x - LEJOS, Z_VIA, 2.5, 'frena', retraso, () => { loco.modo = 'tren'; });
    // los vagones llegan en convoy por la calle de la derecha y se paran en fila, detrás de la vía
    x = -(usados.reduce((s, v) => s + v.L, 0) + (n - 1) * SEP) / 2;
    portadores = usados.map(v => {
      const a = v.a; a.texto = v.texto; a.puesto = -1; a.salta = 0; v.orden = -1;
      plantar(v, x + v.L / 2 + LEJOS, Z_FILA, 'llega'); mover(v, v.x - LEJOS, Z_FILA, 2.5, 'frena', retraso, () => { v.modo = 'espera'; v.salto = 0.3; });
      x += v.L + SEP; return a;
    });
  }
  function abrir() { faseB = 'pregunta'; demoT = 0; demoPulso = false; mano.x0 = mano.x; mano.y0 = mano.y; }      // todos parados: se puede lanzar
  function recibir(a) {                                            // el caramelo llega a un niño: ¿lleva su vagón el trozo que sigue?
    if (faseB !== 'pregunta' || !a.v || a.puesto >= 0) return;
    const v = a.v;
    if (a.texto !== esperado()) { erroresB++; v.rojo = 0.7; a.duda = 0.6; elegido = null; ui.decirNo(); return; }
    a.puesto = paso; a.salta = 1.8; v.orden = paso + 1; v.salto = 0.35; v.modo = 'cambia'; elegido = null; chispas(a.punto, 3, 1.2);
    mover(v, puestos[paso], Z_VIA, 1 + Math.abs(puestos[paso] - v.x) * 0.07, 'cambia', 0.3, () => enganchar(v));      // un bote de alegría y sale de la fila
    paso++; if (paso === puestos.length) faseB = 'subida';
  }
  function enganchar(v) {                                          // el vagón llega detrás del tren: clac, y todo el tren da un empujón
    v.modo = 'tren'; v.salto = 0.25; ui.sonar('paso'); chispas(aux2.set(v.x - v.L / 2 - HUECO / 2, Y_PLAZA + 1.5, Z_VIA + 0.6), 4, 0.7);
    for (const o of vehiculos) if (o.modo === 'tren' && o !== v) o.empuje = 0.25;
  }
  function acertarB() {                                            // el tren está entero: la frase se lee en los vagones, en orden
    const item = NIVEL4.frases[itemsB[nB]], demo = nB === 0, ultima = nB === FRASES_B;
    if (!demo) { if (erroresB === 0) primeras++; hechas++; }
    faseB = 'hecha'; fiesta = 2.4; elegido = null; mano.ver = false; ui.mano(null);
    for (const a of portadores) { if (a.puesto >= 0) chispas(a.punto, 4, 1.6); else if (!ultima) irse(a.v, 1, 0.2); }      // los vagones que sobran se van por donde llegaron
    ui.ponerFrase(item.frase, true, NIVEL4.paises[item.pais]); if (!demo) ui.ponerGlosa(null); ui.sonar('bien'); pausa = demo ? 3.4 : 2.4;      // el ejemplo se queda un poco más: hay que leerlo
    alAcabarPausa = () => {
      ui.ponerFrase(null); nB++;
      if (nB === 1) { ui.sinAccion(false); ui.sinPalanca(false); }                            // después del ejemplo, le toca al alumno
      if (nB <= FRASES_B) { salirTren(); repartir(0.8); } else empezarC();
    };
  }
  function salirTren(retraso = 0) {                                           // el tren se va por la calle de la izquierda; los vagones que quedan en la fila, por la de la derecha
    let hay = false;
    for (const v of vehiculos) {
      if (v.modo === 'llega' || v.modo === 'cambia') { v.curva = ''; v.alLlegar = null; v.modo = 'espera'; }
      if (v.modo === 'tren') { irse(v, -1, retraso); hay = true; } else if (v.modo === 'espera') irse(v, 1, retraso + 0.15);
    }
    if (hay) ui.sonar('silbato');
  }

  // ----- parte C: la plaza. Cada niño que recibe un caramelo trae una frase y va bajo su país; no hay error posible -----
  // entre las vallas de delante y las del fondo; mientras el último tren se va, solo por el pasillo, entre la vía y la fila: ningún niño se cruza con un vagón
  const enPlaza = a => { a.mx = (Math.random() * 2 - 1) * 7.2; a.mz = despeje > 0 ? Z_VIA - 1.7 - Math.random() * 2.2 : Z_VIA + 1.6 - Math.random() * 8.4; };
  function empezarC() {
    parte = 'plaza'; faseB = ''; elegido = null; ui.ponerFrase(null); ui.ponerConsigna(NIVEL4.consignaA); ui.ponerGlosa(NIVEL4.glosaA); ui.sinAccion(false); ui.sinPalanca(false); mano.ver = false; ui.mano(null);
    const orden = barajar(PARADAS);
    corredores = [...cuadrillas[juego], ...cuadrillas[1 - juego]].slice(0, CORREDORES);      // la cuadrilla del último tren y tres niños de la otra, que llegan corriendo por la calle de al lado
    despeje = 3.6;
    corredores.forEach((a, i) => {
      // los que están en la plaza bajan de su vagón, hacia el pasillo; los que se habían ido con su vagón vuelven a pie por la calle de la derecha
      if (a.v) { if (!a.v.g.visible || Math.abs(a.v.x) > 15) poner(a, 15.6 + (i % 4) * 1.2, Z_FILA + 1.3 + (i % 3) * 1.4); a.v = null; }
      a.frase = orden[i]; a.dado = false; a.puesto = -1; a.anda = a.vaga = true; a.salta = 0; a.espera = 0; a.vel = 3.4; enPlaza(a); if (Math.abs(a.x) < 12) a.mx = lim(a.x + (Math.random() - 0.5) * 3, -7.2, 7.2);
    });
    salirTren(0.8);                                                 // cuando los niños han bajado, el tren se va vacío
    for (const bd of banderas) { bd.g.visible = true; bd.sitios = 0; } kBandera = 0;
    avance();
  }
  function dar(a) {
    if (a.dado) return;
    const item = NIVEL4.frases[a.frase], bd = banderas[item.pais === 'espana' ? 0 : 1], i = bd.sitios++;
    a.dado = true; dados++; avance(); chispas(a.punto, 3, 1.2); if (elegido === a) elegido = null;
    a.salta = 99; a.espera = 0.9; ir(a, bd.s * X_BANDERA + (i - 1.5) * 1.05, Z_BANDERA + 1.2 + (i % 2) * 0.7, 3.4);      // un saltito y corre bajo su banderola
    ui.ponerFrase(item.frase, true, NIVEL4.paises[item.pais]); ui.ponerGlosa(null); ui.sonar('bien'); pausa = 2;
    alAcabarPausa = dados === CORREDORES ? final : () => ui.ponerFrase(null);
  }
  function final() {                                               // fiesta: fuegos artificiales, lluvia de caramelos y, enseguida, las ocho frases juntas
    parte = 'fin'; terminado = true; tiempo = 0; elegido = null; fiesta = 1e9; ui.ponerFrase(null); ui.contador(null); ui.modoCine(true); ui.sonar('estrella'); marcarAccionPosible(false); rey.jugar('Saluer');
    fuegos.visible = true; for (const c of conjuntos) for (const b of c.lados) { b.festeja = true; b.pais = null; }
  }
  function salir() {
    if (parte !== 'fin') return;
    parte = 'salida'; marcarAccionPosible(false); ui.seguir(false); ui.mural(null); alTerminar({ primeras, total: PARADAS + FRASES_B });
  }

  // tocar o hacer clic: un grupo o su banderola (A), un vagón o su niño (B), un niño que corre (C)
  const lienzo = renderer.domElement;
  const alRotulo = (v, e) => {                                     // distancia, en la pantalla, del toque al rótulo de un vagón (un segmento: los vagones son largos)
    const p = enPantalla(aux.set(v.x - v.L / 2 + 0.3, v.punto.y, v.punto.z)), s = enPantalla(aux.set(v.x + v.L / 2 - 0.3, v.punto.y, v.punto.z)); if (!p.delante || !s.delante) return 1e9;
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
      for (const a of parte === 'plaza' ? corredores : portadores) {
        if (parte === 'plaza' ? a.dado : !a.v || a.puesto >= 0) continue;
        const d = Math.min(distancia(a.punto, e), parte === 'formar' ? alRotulo(a.v, e) : 1e9); if (d < d0) { d0 = d; mejor = a; }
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
  function rodar(v, dt) {                                          // un vehículo del tren: su trayecto, el bote, el empujón del enganche y el « no »
    let meta = 0, anda = false;
    if (v.curva) {
      v.t += dt;
      if (v.t > 0) {
        const k = Math.min(1, v.t / v.dura), dx = v.x1 - v.x0, dz = v.z1 - v.z0, xa = v.x, za = v.z; anda = true;
        if (v.curva === 'cambia') {                                // sale de la fila, recorre el pasillo y entra en la vía por detrás del tren; el morro gira un poco hacia donde va
          v.x = v.x0 + dx * suave(lim((k - 0.1) / 0.8, 0, 1)); v.z = v.z0 + dz * (suave(lim(k / 0.35, 0, 1)) + suave(lim((k - 0.65) / 0.35, 0, 1))) / 2;
          meta = lim(Math.atan2(v.z - za, Math.abs(v.x - xa) + 1.5 * dt), -0.5, 0.5) * (dx <= 0.3 ? 1 : -1);
        } else { const e = v.curva === 'frena' ? 1 - (1 - k) ** 2 : k * k; v.x = v.x0 + dx * e; v.z = v.z0 + dz * e; }
        if (k >= 1) { v.curva = ''; const f = v.alLlegar; v.alLlegar = null; f?.(); }
      }
    }
    if (!v.g.visible) return false;                                // acaba de salir de la plaza
    v.giro += (meta - v.giro) * Math.min(1, dt * 9);
    if (v.salto > 0) v.salto -= dt; if (v.empuje > 0) v.empuje -= dt; if (v.rojo > 0) v.rojo -= dt;
    v.dy = v.salto > 0 ? Math.abs(Math.sin(v.salto * 14)) * 0.22 * Math.min(1, v.salto / 0.25) : anda ? Math.abs(Math.sin(tiempo * 17 + v.x0)) * 0.03 : 0;
    if (faseB === 'hecha' && v.modo === 'tren') v.dy = Math.max(0, Math.sin(tiempo * 10 - v.orden * 1.1)) * 0.15;      // la fiesta: una ola, de la locomotora a la cola
    const no = v.rojo > 0 ? Math.sin(tiempo * 40) : 0;
    v.g.position.set(v.x - (v.empuje > 0 ? Math.sin(v.empuje / 0.25 * Math.PI) * 0.1 : 0) + no * 0.07, Y_PLAZA + v.dy, v.z); v.g.rotation.y = v.giro + no * 0.035;
    v.punto.set(v.x, Y_PLAZA + Y_PANEL + v.dy, v.z + 0.69);
    return anda;
  }
  function actualizar(dt) {
    tiempo += dt; if (fiesta > 0) fiesta -= dt; if (despeje > 0) despeje -= dt;
    if (pausa > 0) { pausa -= dt; if (pausa <= 0) { const f = alAcabarPausa; alAcabarPausa = null; f?.(); } }
    const mando = leerMando(), accion = tomarAccion(), enLaPlaza = parte === 'formar' || parte === 'plaza' || terminado;

    // la carroza avanza sola y espera la respuesta (sin reloj): en cada parada de la calle (A) y, aparcada delante de las vallas, en la plaza (B y C)
    const limite = parte === 'calle' ? zParada(parada) : enLaPlaza ? Z_PARQUE : z;
    if (z > limite && !terminado && parte !== 'cambio') z = Math.max(limite, z - VEL * dt);
    const aparcada = enLaPlaza && z <= Z_PARQUE + 0.001;
    carroza.position.set(0, aparcada ? 0 : Math.sin(tiempo * 4.1) * 0.012, z); carroza.rotation.z = aparcada ? 0 : Math.sin(tiempo * 2.3) * 0.008;
    // la cámara: por encima del respaldo del trono en la calle; en la plaza sube, para ver la vía y la fila de vagones; con la frase formada se acerca al tren;
    // al final baja y mira hacia el cielo: los fuegos
    kPlaza = hacia(kPlaza, enLaPlaza ? 1 : 0, dt * 0.55); kZoom = hacia(kZoom, parte === 'formar' && faseB === 'hecha' ? 1 : 0, dt * 1.6); kFin = hacia(kFin, terminado ? 1 : 0, dt * 0.5);
    const kp = suave(kPlaza), kz = suave(kZoom), kf = suave(kFin);
    // el plano del tren entero: tanto más lejos cuanto más largo es el tren (el más largo mide unos quince metros)
    const lejos = Math.max(1, ((largoTren / 2 + 0.8) / Math.max(0.3825 * camara.aspect, 0.62) + 0.6) / 13.47);
    ojo.set(1.6, 6.3, z + 6.2).lerp(ojoB.set(0.6, 9, z + 5.2), kp).lerp(ojoB.set(0.3 * lejos, 1.4 + 6.5 * lejos, Z_VIA + 11.8 * lejos), kz).lerp(ojoB.set(1.2, 7.5, z + 9), kf);
    mira.set(-0.2, 1.7, z - 11).lerp(miraB.set(0, 1, z - 8), kp).lerp(miraB.set(0, 1.4, Z_VIA), kz).lerp(miraB.set(0, 5.4, z - 11), kf);
    camara.position.copy(ojo); camara.lookAt(mira);
    // en la calle, pantalla estrecha = campo más ancho; en la plaza el campo horizontal es fijo: el tren y la fila de vagones caben igual en todas las pantallas
    // (y se abre otra vez al final, para los fuegos)
    const campo = Math.min(108, 2 * THREE.MathUtils.radToDeg(Math.atan(THREE.MathUtils.lerp(Math.max(0.5206, 0.66 / camara.aspect), Math.max(0.3825 + 0.0865 * kf, (0.62 + 0.213 * kf) / camara.aspect), kp))));
    if (Math.abs(camara.fov - campo) > 0.01) { camara.fov = campo; camara.updateProjectionMatrix(); }
    camara.updateMatrixWorld();

    // parte B: llegada del tren, ejemplo y enganche de los vagones
    if (parte === 'formar') {
      if (faseB === 'llegada' && aparcada && kPlaza >= 1) repartir();
      else if (faseB === 'reparto' && loco.modo === 'tren' && portadores.every(a => a.v.modo === 'espera')) abrir();
      else if (faseB === 'subida' && !lanzando && !enVuelo && portadores.every(a => a.puesto < 0 || a.v.modo === 'tren')) acertarB();
      if (enDemo() && listoB() && !lanzando && !enVuelo) {          // el ejemplo: una mano va al vagón que toca, lo pulsa y el Rey lanza
        const blanco = portadores.find(a => a.puesto < 0 && a.texto === esperado());
        if (blanco) {
          demoT += dt; const p = enPantalla(blanco.v.punto), k = suave(lim((demoT - 0.7) / 1.0, 0, 1));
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
    // el trenecito: la locomotora y los vagones ruedan; el vagón elegido crece un poco; tras dos errores, el que toca late, dorado (nunca apagado); el humo de la chimenea
    const bueno = erroresB >= 2 && !enDemo() ? esperado() : null;
    for (const v of vehiculos) {
      if (!v.g.visible) continue;
      const anda = rodar(v, dt);
      if (v.panel) {
        const ayuda = v.modo === 'espera' && v.texto === bueno;
        v.g.scale.setScalar(ayuda ? 1.04 + parpadeo * 0.035 : parte === 'formar' && v.a === elegido ? 1.05 : 1);
        v.panel.material.color.set(v.rojo > 0 ? 0xff9a8a : ayuda && parpadeo > -0.2 ? 0xffe08a : 0xffffff);
      } else if ((anda || faseB === 'hecha' && v.modo === 'tren') && (tHumo -= dt) <= 0) {
        const h = humos[iHumo]; iHumo = (iHumo + 1) % humos.length; tHumo = anda ? 0.11 : 0.3; h.t = 1; h.s.position.set(v.x - 1.55, Y_PLAZA + v.dy + 2.45, v.z);
      }
    }
    for (const h of humos) { if (h.t <= 0) continue; h.t -= dt * 1.1; h.s.position.y += dt * 1.5; h.s.position.x += dt * 0.7; h.s.scale.setScalar(0.5 + (1 - h.t) * 1.3); h.s.material.opacity = Math.max(0, h.t) * 0.55; h.s.visible = h.t > 0; }
    foco.position.x = fines[Math.min(paso, fines.length - 1)] + HUECO + 1.05;
    foco.material.opacity += ((parte === 'formar' && faseB === 'pregunta' ? 0.6 + parpadeo * 0.25 : 0) - foco.material.opacity) * Math.min(1, dt * 8);
    // los niños sueltos: el que va en un vagón se mueve con él; a pie, van a su meta corriendo. Quietos, miran al Rey. Contentos, saltan con los brazos en alto
    for (const a of libres) {
      const n = a.n, v = a.v; let rumbo = 0, corre = false;
      if (v) { a.x = v.g.visible ? v.g.position.x : v.x; a.z = v.z; a.y = Y_PLAZA + SUELO_VAGON + v.dy; n.caja.visible = v.g.visible; if (!v.g.visible) continue; }
      else {
        n.caja.visible = true;
        if (a.espera > 0) a.espera -= dt;
        else if (a.anda && a !== lanzando && a !== enVuelo) {      // el que va a recibir el caramelo se para
          const dx = a.mx - a.x, dz = a.mz - a.z, d = Math.hypot(dx, dz), tramo = a.vel * dt;
          if (d <= Math.max(0.3, tramo)) { if (a.vaga) { enPlaza(a); a.vel = 2 + Math.random() * 0.7; } else { a.x = a.mx; a.z = a.mz; a.anda = false; if (a.dado) a.salta = 0; } }
          else { a.x += dx / d * tramo; a.z += dz / d * tramo; rumbo = Math.atan2(dx, dz); corre = true; }
        }
        a.y += (suelo(a.x, a.z) - a.y) * Math.min(1, dt * 14);
      }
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
      const posibles = parte === 'plaza' ? corredores.filter(a => !a.dado && Math.abs(a.x) < 13) : listoB() ? portadores.filter(a => a.puesto < 0) : [];
      if (elegido && !posibles.includes(elegido)) elegido = null;
      if (lado && lado !== ladoAntes && posibles.length) {
        const orden = posibles.map(a => ({ a, x: enPantalla(a.punto).x })).sort((p, q) => p.x - q.x), i = orden.findIndex(o => o.a === elegido);
        elegido = orden[i < 0 ? Math.floor(orden.length / 2) : THREE.MathUtils.clamp(i + lado, 0, orden.length - 1)].a; ui.sonar('toque');
      }
    } else elegido = null;
    ladoAntes = lado;
    if (accion && !enDemo()) lanzar(elegido);
    marcarAccionPosible(!!elegido && !enDemo() && !lanzando && !enVuelo && pausa <= 0);
    const vElegido = parte === 'formar' && elegido ? elegido.v : null;
    marca.visible = !!elegido; aro.visible = !!elegido && !vElegido; marco.visible = !!vElegido;
    if (elegido) {
      const talla = parte === 'calle' ? 1 : 0.42;                  // un grupo o un niño solo
      marca.position.copy(elegido.punto); marca.position.y -= 0.35; marca.scale.setScalar(5.2 * talla * (1 + Math.sin(tiempo * 6) * 0.1)); marca.material.opacity = 0.5;
      aro.position.set(elegido.punto.x, (parte === 'calle' ? 0 : elegido.y) + 0.24, elegido.punto.z); aro.scale.setScalar(talla * (1 + Math.sin(tiempo * 6) * 0.05));
    }
    if (vElegido) {                                                // el vagón elegido: un marco dorado alrededor de su rótulo
      if (marco.parent !== vElegido.g) vElegido.g.add(marco);
      const s = 0.28 + Math.sin(tiempo * 6) * 0.05; marco.position.set(0, Y_PANEL, 0.66); marco.scale.set(vElegido.tex.w * U + s, vElegido.tex.h * U + s, 1);
    }

    // el gesto: el caramelo sale de la mano a mitad del clip; entre dos lanzamientos el Rey saluda
    if (lanzando) {
      const antes = tLanzar; tLanzar += dt;
      girar(Math.atan2(lanzando.punto.x, lanzando.punto.z - (z - 1)), dt * 8);
      if (antes < 0.55 && tLanzar >= 0.55) {
        const b = lanzando, s = serie; escena.updateMatrixWorld(true); if (manoRey) manoRey.getWorldPosition(origen); else origen.set(0.4, 2.9, z - 1);
        const d = origen.distanceTo(b.punto); enVuelo = b;
        soltarCaramelo(origen, b.punto, 0.5 + d * 0.035, 1.3 + d * 0.07, () => { enVuelo = null; if (s === serie) alLlegar(b); });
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
      for (let i = 0; i < N_FUEGO; i++) {
        if (tFuego[i] <= 0) continue;
        const j = i * 3, freno = Math.max(0, 1 - 1.5 * dt); tFuego[i] -= dt; vFuego[j] *= freno; vFuego[j + 1] = vFuego[j + 1] * freno - 2 * dt; vFuego[j + 2] *= freno;
        pFuego[j] += vFuego[j] * dt; pFuego[j + 1] += vFuego[j + 1] * dt; pFuego[j + 2] += vFuego[j + 2] * dt;
        const luz = Math.max(0, Math.min(1, tFuego[i] / 0.9)); cFuego[j] = bFuego[j] * luz; cFuego[j + 1] = bFuego[j + 1] * luz; cFuego[j + 2] = bFuego[j + 2] * luz;
      }
      geoFuego.attributes.position.needsUpdate = geoFuego.attributes.color.needsUpdate = true;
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

  // modo profesor y pruebas: el tren se forma de golpe, con cada vagón ya enganchado en su sitio
  function formarDeGolpe() {
    const acabar = v => { if (!v.curva) return; v.x = v.x1; v.z = v.z1; v.curva = ''; v.giro = 0; const f = v.alLlegar; v.alLlegar = null; f?.(); };
    if (faseB === 'reparto') { acabar(loco); for (const a of portadores) acabar(a.v); abrir(); }
    const trozos = NIVEL4.trozos[itemsB[nB]].map(rotulo);
    for (; paso < trozos.length; paso++) { const a = portadores.find(a => a.puesto < 0 && a.texto === trozos[paso]); a.puesto = paso; a.v.orden = paso + 1; }
    for (const a of portadores) if (a.puesto >= 0) plantar(a.v, puestos[a.puesto], Z_VIA, 'tren');
    lanzando = enVuelo = null; serie++; acertarB();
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
          const libresB = portadores.filter(a => a.puesto < 0), a = que === 'buena' ? libresB.find(a => a.texto === esperado()) : que === 'mala' ? libresB.find(a => a.texto !== esperado()) : portadores[que];
          p3 = enCartel ? a.v.punto : a.punto;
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
        elegido: !elegido ? null : parte === 'plaza' ? corredores.indexOf(elegido) : parte === 'formar' ? portadores.indexOf(elegido) : activo.lados.indexOf(elegido),
        conjuntos: conjuntos.map(c => c.parada), festejan: conjuntos.map(c => c.lados.map(b => b.festeja)),
        // parte B
        nB, faseB, paso, erroresB, largoTren: +largoTren.toFixed(2), listoB: listoB(), demo: enDemo(), aparcada: z <= Z_PARQUE + 0.001, kPlaza, kZoom, esperado: esperado(), items: itemsB.map(f => NIVEL4.frases[f].frase),
        fraseB: parte === 'formar' && nB <= FRASES_B ? NIVEL4.frases[itemsB[nB]].frase : null, paisB: parte === 'formar' && nB <= FRASES_B ? paisB() : null, paisVisto: loco && loco.modo === 'tren' ? loco.pais : null,
        // el tren: la locomotora y los vagones enganchados, de izquierda a derecha; cada rótulo con su sitio y su tamaño en la pantalla
        tren: vehiculos.filter(v => v.modo === 'tren').sort((p, q) => p.x - q.x).map(v => v.panel ? v.texto : NIVEL4.paises[v.pais]),
        loco: loco && loco.pais ? { pais: loco.pais, modo: loco.modo, ...rotuloEnPantalla(loco, loco.paneles[loco.pais]) } : null,
        vagones: parte === 'formar' ? portadores.map(a => { const r = rotuloEnPantalla(a.v, a.v.panel); return { texto: a.texto, puesto: a.puesto, modo: a.v.modo, ...r, letra: Math.round(r.alto * 92 / a.v.tex.h) }; }) : [],
        vehiculos: vehiculos.filter(v => v.g.visible).length, enVagon: libres.filter(a => a.v && a.v.g.visible).length, brazos: libres.filter(a => a.brazo > 0.5 && a.n.caja.visible).length,
        portadores: parte === 'formar' ? portadores.map(a => a.texto) : [], trozosB: parte === 'formar' && nB <= FRASES_B ? NIVEL4.trozos[itemsB[nB]].map(rotulo) : [], libres: libres.length,
        mano: { ...mano, x: Math.round(mano.x), y: Math.round(mano.y) },
        // nadie en la calzada: niños sueltos que están en la calle, fuera de las aceras (tiene que ser siempre cero)
        enCalzada: libres.filter(a => a.z > Z_BORDE && Math.abs(a.x) < ANCHO).length, publico: publico.length,
        // parte C
        dados, mural: muralVisto, seguir: puedeSeguir, banderas: banderas.map(b => b.sitios),
        corredores: corredores.map(a => ({ dado: a.dado, x: +a.x.toFixed(2), z: +a.z.toFixed(2), corre: a.n.corre, pais: NIVEL4.frases[a.frase].pais })) }),
    },
  };
}
