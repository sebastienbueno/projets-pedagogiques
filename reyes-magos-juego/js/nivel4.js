// Nivel 4 — « La cabalgata » (ciudad española, noche del 5 de enero). Tres partes:
//  A. La calle: en cada parada esperan dos grupos de niños, uno bajo ESPAÑA y otro bajo FRANCIA (lados al azar);
//     el alumno lee la frase y lanza el caramelo al grupo correcto. Las frases falladas vuelven al final de la calle.
//  B. La frase viva, en la plaza peatonal: la carroza aparca delante de las vallas. Los niños de la fila llevan una pancarta cada uno (un trozo de frase);
//     el que recibe el caramelo sube al estrado y se pone en el sitio que sigue, al lado de la bandera del país: la frase se lee en el estrado.
//     La primera frase la forma el juego, de ejemplo; las cuatro siguientes, el alumno. Ningún niño pisa la calzada.
//  C. La plaza, sin error posible: cada niño que recibe un caramelo trae una frase y corre bajo la banderola de su país.
//     Al final, fuegos artificiales y las ocho frases juntas, en dos columnas.
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { renderer, asentar, cartel, texturaHalo } from './motor.js?v=18';
import { crearRey } from './personajes.js?v=18';
import { leerMando, tomarAccion, marcarAccionPosible } from './controles.js?v=18';
import * as ui from './interfaz.js?v=18';
import { NIVEL4 } from './textos.js?v=18';

const A = 'assets/';
const VEL = 1.4, ANCHO = 4.2, COLORES = [0xe63946, 0xf4c65a, 0x2a9d8f, 0xfdf8ea, 0xf28482, 0x4f7cff];
const PARADAS = 8, PASO = 7.25, Z_GRUPO0 = -35.75, DELANTE = 7;        // cada parada cae entre dos farolas; la n.º 8 es el final de la calle
const zGrupo = k => Z_GRUPO0 - k * PASO, zParada = k => zGrupo(k) + DELANTE, Z_PLAZA = zParada(PARADAS);
const CONJUNTOS = 3, X_GRUPO = 5.6, SITIOS = [[-0.8, 0.3], [0, -0.35], [0.8, 0.15]], Y_CARTEL = 3.3, ALTO_CARTEL = 0.85;
const OTRO = { espana: 'francia', francia: 'espana' };
// la plaza: peatonal y un poco más alta que la calzada, al final de la calle. La carroza aparca delante de las vallas; el estrado queda detrás de ellas
const FILAS_CALLE = 18, Z_BORDE = 14 - (FILAS_CALLE - 1) * 6.3 - 3.1, LARGO_CALLE = 50 - Z_BORDE, MEDIA_PLAZA = 14, Y_PLAZA = 0.17, Z_FONDO = Z_BORDE - 4 * 6.3;
const Z_PARQUE = Z_BORDE + 2.6, Z_VALLA = Z_BORDE - 0.7, Z_PODIO = Z_PARQUE - 6.6, Z_FILA = Z_PARQUE - 14.6;
// parte B: tres sitios en el estrado (el país va delante, como en la frase de arriba) y una fila de hasta cinco niños con pancarta
const FRASES_B = 4, MAX_TROZOS = 5, Y_PANCARTA = 2.55, ALTO_PODIO = 0.45, MEDIA_PODIO = 8.4, HONDO_PODIO = 1.2, PASO_PODIO = 4.5, PASO_FILA = 5.4, X_PAIS = -1.5 * PASO_PODIO;
const xPodio = i => (i - 0.5) * PASO_PODIO;
const rotulo = t => t.replace(/\.$/, '').toUpperCase();
// parte C
const CORREDORES = 8, X_BANDERA = 9.8, Z_BANDERA = Z_FILA - 2.5, N_FUEGO = 640;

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
    const s = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), new THREE.MeshBasicMaterial({ map: sombra, transparent: true, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.y = 0.06;
    caja.add(modelo, s);
    const n = { caja, modelo, y0: modelo.position.y, fase: i * 1.7, mixer, corre: false, corredor: false,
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

  // ---------- la plaza: vallas delante de la carroza aparcada, estrado con sus tres sitios y la bandera del país ----------
  const tablas = [], patas = [];
  for (let i = -2; i <= 2; i++) { tablas.push(i * 2.75); patas.push(i * 2.75 - 1.05, i * 2.75 + 1.05); }
  const cRayas = document.createElement('canvas'); cRayas.width = 128; cRayas.height = 32;
  { const g = cRayas.getContext('2d'); g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#b3222f'; for (let i = -1; i < 5; i++) { g.beginPath(); g.moveTo(i * 32, 32); g.lineTo(i * 32 + 16, 32); g.lineTo(i * 32 + 32, 0); g.lineTo(i * 32 + 16, 0); g.fill(); } }
  const texRayas = new THREE.CanvasTexture(cRayas); texRayas.colorSpace = THREE.SRGBColorSpace;
  const vallas = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.42, 0.07), new THREE.MeshLambertMaterial({ map: texRayas }), tablas.length);
  const pies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 1.05, 0.09), new THREE.MeshLambertMaterial({ color: 0x8b8f99 }), patas.length);
  tablas.forEach((x, i) => vallas.setMatrixAt(i, m4.makeTranslation(x, Y_PLAZA + 0.8, Z_VALLA)));
  patas.forEach((x, i) => pies.setMatrixAt(i, m4.makeTranslation(x, Y_PLAZA + 0.52, Z_VALLA)));
  vallas.frustumCulled = pies.frustumCulled = false; escena.add(vallas, pies);

  const yPodio = Y_PLAZA + ALTO_PODIO, caja3 = (ancho, alto, hondo, color, x, y, zc) => { const c = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, hondo), new THREE.MeshLambertMaterial({ color })); c.position.set(x, y, zc); escena.add(c); return c; };
  caja3(MEDIA_PODIO * 2, ALTO_PODIO, HONDO_PODIO * 2, 0x5a3520, 0, Y_PLAZA + ALTO_PODIO / 2, Z_PODIO);                       // el estrado
  caja3(MEDIA_PODIO * 2, 0.22, 0.5, 0x6b4127, 0, Y_PLAZA + 0.11, Z_PODIO - HONDO_PODIO - 0.25);                               // el escalón, por detrás
  caja3(MEDIA_PODIO * 2 - 0.3, 0.02, HONDO_PODIO * 2 - 0.3, 0x9b1b2e, 0, yPodio + 0.01, Z_PODIO);                             // la alfombra
  caja3(MEDIA_PODIO * 2 + 0.06, 0.09, 0.06, 0xd9a441, 0, yPodio - 0.02, Z_PODIO + HONDO_PODIO + 0.02);                        // el filo dorado
  const bombillas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd98a, fog: false }), 29);
  for (let i = 0; i < 29; i++) bombillas.setMatrixAt(i, m4.makeTranslation((i - 14) * 0.58, Y_PLAZA + 0.22, Z_PODIO + HONDO_PODIO + 0.06));
  bombillas.frustumCulled = false; escena.add(bombillas);
  const focos = [0, 1, 2].map(i => {                                // los tres sitios de la frase: un círculo de luz cada uno
    const f = new THREE.Mesh(new THREE.CircleGeometry(1.15, 28), new THREE.MeshBasicMaterial({ map: texLuz, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    f.rotation.x = -Math.PI / 2; f.position.set(xPodio(i), yPodio + 0.03, Z_PODIO); escena.add(f); return f;
  });
  const mastil = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, Y_PANCARTA, 8), new THREE.MeshLambertMaterial({ color: 0x8a6a3a })); mastil.position.set(X_PAIS, yPodio + Y_PANCARTA / 2, Z_PODIO); mastil.visible = false; escena.add(mastil);
  const paisPodio = {};                                           // la bandera del país, al principio de la frase (mismo tamaño en pantalla que las pancartas)
  for (const id of ['espana', 'francia']) { const sp = cartel(NIVEL4.paises[id]); sp.userData.w = sp.scale.x / sp.scale.y * 150; sp.position.set(X_PAIS, yPodio + Y_PANCARTA, Z_PODIO); sp.visible = false; escena.add(sp); paisPodio[id] = sp; }

  // ---------- parte B: una pancarta por trozo de frase (seis como mucho a la vez), papel crema y tinta como la frase de arriba ----------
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
  const geoAsta = new THREE.CylinderGeometry(0.03, 0.03, 1, 6); geoAsta.translate(0, 0.5, 0);
  const pancartas = Array.from({ length: 6 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texTrozo.values().next().value.t, depthTest: false, transparent: true, fog: false })); sp.renderOrder = 10; sp.visible = false;
    const asta = new THREE.Mesh(geoAsta, matPalo); asta.visible = false; escena.add(sp, asta);
    return { sp, asta, a: null, texto: '', tex: null, k: 0, ver: false, rojo: 0, punto: new THREE.Vector3() };
  });

  // ---------- parte C: las dos banderolas de la plaza y los fuegos artificiales ----------
  const banderas = ['espana', 'francia'].map((id, i) => {
    const s = i ? 1 : -1, g = new THREE.Group(), sp = cartel(NIVEL4.paises[id], { alto: 1.7 }), alto = 5.2; sp.position.y = 4.4; g.add(sp);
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
  let nB = 0, faseB = '', paso = 0, erroresB = 0, portadores = [], fila = [], publico = [], paisPedido = null, paisVisto = null, kPais = 0;
  let demoT = 0, demoPulso = false; const mano = { x: 0, y: 0, x0: 0, y0: 0, ver: false };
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
  const listoB = () => parte === 'formar' && faseB === 'pregunta' && pausa <= 0 && pancartas.every(p => !p.a || !p.ver || p.k >= 1);
  const enPantalla = (() => { const v = new THREE.Vector3(); return p => { v.copy(p).project(camara); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, delante: v.z < 1 }; }; })();
  const distancia = (p3, e) => { const p = enPantalla(p3); return p.delante ? Math.hypot(p.x - e.clientX, p.y - e.clientY) : 1e9; };
  const altoPancarta = () => THREE.MathUtils.clamp(Math.min(innerHeight * 0.09, innerWidth * 0.062), 44, 120);     // alto en pantalla de una pancarta de dos líneas
  // altura del suelo para los niños sueltos: calzada, acera, plaza, escalón y estrado
  const suelo = (x, zz) => zz > Z_BORDE ? (Math.abs(x) > ANCHO ? 0.16 : 0)
    : Math.abs(x) > MEDIA_PODIO || zz > Z_PODIO + HONDO_PODIO || zz < Z_PODIO - HONDO_PODIO - 0.5 ? Y_PLAZA : zz < Z_PODIO - HONDO_PODIO ? Y_PLAZA + 0.22 : yPodio;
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
    if (parte === 'calle' ? !listo() : parte === 'formar' ? !listoB() || !blanco.p || blanco.puesto >= 0 : parte !== 'plaza' || blanco.dado) return;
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
      anda: false, vaga: false, salta: 0, duda: 0, espera: 0, punto: new THREE.Vector3(), p: null, texto: '', puesto: -1, dado: false, frase: -1 };
    n.corredor = true; libres.push(a); return a;
  }
  const ir = (a, x, zz, vel) => { a.mx = x; a.mz = zz; a.anda = true; a.vaga = false; if (vel) a.vel = vel; };
  const poner = (a, x, zz) => { a.x = a.mx = x; a.z = a.mz = zz; a.y = suelo(x, zz); a.anda = false; };

  // ----- parte B: la frase viva. Los niños de la fila llevan un trozo cada uno; el que recibe el caramelo sube al estrado, al sitio que sigue -----
  async function pasarAB() {                                       // fundido: la carroza llega a la plaza y aparca delante de las vallas; los niños la esperan allí
    parte = 'cambio'; ui.ponerFrase(null); marcarAccionPosible(false); elegido = null;
    await ui.fundido(true); if (fuera) return;
    z = Z_PARQUE + 5;
    for (const c of conjuntos) { colocar(c, PARADAS, false, Z_FILA); for (const b of c.lados) { b.poste.visible = false; for (const n of b.ninos) if (!n.corredor) tomar(n, b, c); } }
    fila = libres.slice(0, MAX_TROZOS); publico = libres.slice(MAX_TROZOS);
    fila.forEach((a, i) => poner(a, (i - (MAX_TROZOS - 1) / 2) * PASO_FILA, Z_FILA));
    publico.forEach((a, i) => { const s = i % 2 ? 1 : -1, j = i >> 1; poner(a, s * (9.9 + (j % 2) * 1.3), Z_PARQUE - 7.4 - j * 0.95); });      // el público, a los dos lados, entre el estrado y la fila: se ve entero
    ui.ponerConsigna(NIVEL4.consignaFormar); ui.ponerGlosa(NIVEL4.glosaFormar); ui.pictograma(false); ui.sinAccion(true); ui.sinPalanca(true);
    parte = 'formar'; faseB = 'llegada'; nB = 0; mano.x = mano.x0 = innerWidth / 2; mano.y = mano.y0 = innerHeight * 0.62;
    await ui.fundido(false);
  }
  const paisB = () => NIVEL4.frases[itemsB[nB]].pais;
  const esperado = () => parte === 'formar' && faseB === 'pregunta' ? rotulo(NIVEL4.trozos[itemsB[nB]][paso]) : null;
  function repartir() {                                            // una frase nueva: los niños de la fila se colocan, cada uno con un trozo
    const f = itemsB[nB], propios = NIVEL4.trozos[f].map(rotulo), ajenos = NIVEL4.trozos[f ^ 1].map(rotulo).filter(t => !propios.includes(t));     // los trozos de la frase y los de la frase del otro país
    while (propios.length + ajenos.length > MAX_TROZOS) ajenos.splice(1 + Math.floor(Math.random() * (ajenos.length - 1)), 1);              // como mucho cinco: el primero de la otra frase se queda siempre
    const t = [...propios, ...ajenos].sort((a, b) => texTrozo.get(b).w - texTrozo.get(a).w), n = t.length;
    // las dos pancartas más anchas van a los extremos (a un lado o al otro, al azar) y, junto a la más ancha, la más estrecha: así queda aire entre todas
    const textos = n === 5 ? [t[0], t[4], t[2], t[3], t[1]] : n === 4 ? [t[0], t[3], t[2], t[1]] : [...t]; if (Math.random() < 0.5) textos.reverse();
    const orden = mezclar([...fila]), sobran = orden.slice(n);
    portadores = orden.slice(0, n).sort((a, b) => a.x - b.x);       // de izquierda a derecha, sin cruzarse
    portadores.forEach((a, i) => { a.texto = textos[i]; a.puesto = -1; a.p = null; ir(a, (i - (n - 1) / 2) * PASO_FILA, Z_FILA, 4.2); });
    sobran.forEach((a, i) => { a.texto = ''; a.puesto = -1; a.p = null; ir(a, -12.6 + i * 1.2, Z_FILA + 2.8, 4.2); });                   // el que no lleva pancarta espera a un lado
    faseB = 'reparto'; paso = 0; erroresB = 0; elegido = null; serie++; paisPedido = paisB();
  }
  function levantar() {                                            // los niños levantan sus pancartas: se puede lanzar
    faseB = 'pregunta'; demoT = 0; demoPulso = false; mano.x0 = mano.x; mano.y0 = mano.y;
    pancartas.forEach((p, i) => {
      const a = portadores[i]; p.a = a || null; p.ver = !!a; p.k = 0; p.rojo = 0;
      if (a) { a.p = p; p.texto = a.texto; p.tex = texTrozo.get(a.texto); p.sp.material.map = p.tex.t; }
    });
  }
  function recibir(a) {                                            // el caramelo llega a un niño: ¿lleva el trozo que sigue?
    if (faseB !== 'pregunta' || !a.p || a.puesto >= 0) return;
    if (a.texto !== esperado()) { erroresB++; a.p.rojo = 0.7; a.duda = 0.6; elegido = null; ui.decirNo(); return; }
    a.puesto = paso; a.espera = 0.3; ir(a, xPodio(paso), Z_PODIO, 4.6); paso++; elegido = null; chispas(a.punto, 3, 1.2); ui.sonar('paso');      // sube al estrado con su pancarta
    if (paso === NIVEL4.trozos[itemsB[nB]].length) faseB = 'subida';
  }
  function acertarB() {                                            // los tres niños están en el estrado: la frase se lee entera
    const item = NIVEL4.frases[itemsB[nB]], demo = nB === 0;
    if (!demo) { if (erroresB === 0) primeras++; hechas++; }
    faseB = 'hecha'; fiesta = 2.4; elegido = null; mano.ver = false; ui.mano(null);
    for (const a of portadores) if (a.puesto < 0) a.p.ver = false; else chispas(a.punto, 4, 1.6);                 // solo quedan las tres pancartas del estrado
    ui.ponerFrase(item.frase, true, NIVEL4.paises[item.pais]); if (!demo) ui.ponerGlosa(null); ui.sonar('bien'); pausa = demo ? 3.4 : 2.4;      // el ejemplo se queda un poco más: hay que leerlo
    alAcabarPausa = () => {
      ui.ponerFrase(null); for (const p of pancartas) p.ver = false; nB++;
      if (nB === 1) { ui.sinAccion(false); ui.sinPalanca(false); }                            // después del ejemplo, le toca al alumno
      if (nB <= FRASES_B) repartir(); else empezarC();
    };
  }

  // ----- parte C: la plaza. Cada niño que recibe un caramelo trae una frase y va bajo su país; no hay error posible -----
  const enPlaza = a => { a.mx = (Math.random() * 2 - 1) * 8.5; a.mz = Z_PODIO - 3.6 - Math.random() * 7.4; };      // entre el estrado y las banderolas
  function empezarC() {
    parte = 'plaza'; faseB = ''; elegido = null; paisPedido = null; ui.ponerFrase(null); ui.ponerConsigna(NIVEL4.consignaA); ui.ponerGlosa(NIVEL4.glosaA); ui.sinAccion(false); ui.sinPalanca(false); mano.ver = false; ui.mano(null);
    const orden = barajar(PARADAS);
    corredores = [...fila, ...publico].slice(0, CORREDORES);
    corredores.forEach((a, i) => { a.frase = orden[i]; a.dado = false; a.puesto = -1; a.p = null; a.anda = a.vaga = true; a.salta = 0; a.espera = 0; a.vel = 2 + Math.random() * 0.7; enPlaza(a); });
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

  // tocar o hacer clic: un grupo o su banderola (A), un niño o su pancarta (B), un niño que corre (C)
  const lienzo = renderer.domElement;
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
        if (parte === 'plaza' ? a.dado : !a.p || a.puesto >= 0) continue;
        const d = Math.min(distancia(a.punto, e), a.p ? distancia(a.p.punto, e) : 1e9); if (d < d0) { d0 = d; mejor = a; }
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
  const origen = new THREE.Vector3(), aux = new THREE.Vector3(), dirCam = new THREE.Vector3(), m = new THREE.Matrix4(), e3 = new THREE.Euler(), uno = new THREE.Vector3(1, 1, 1);
  const ojo = new THREE.Vector3(), mira = new THREE.Vector3(), ojoB = new THREE.Vector3(), miraB = new THREE.Vector3();
  const suave = k => k * k * (3 - 2 * k), hacia = (k, meta, paso) => meta > k ? Math.min(meta, k + paso) : Math.max(meta, k - paso);
  function actualizar(dt) {
    tiempo += dt; if (fiesta > 0) fiesta -= dt;
    if (pausa > 0) { pausa -= dt; if (pausa <= 0) { const f = alAcabarPausa; alAcabarPausa = null; f?.(); } }
    const mando = leerMando(), accion = tomarAccion(), enLaPlaza = parte === 'formar' || parte === 'plaza' || terminado;

    // la carroza avanza sola y espera la respuesta (sin reloj): en cada parada de la calle (A) y, aparcada delante de las vallas, en la plaza (B y C)
    const limite = parte === 'calle' ? zParada(parada) : enLaPlaza ? Z_PARQUE : z;
    if (z > limite && !terminado && parte !== 'cambio') z = Math.max(limite, z - VEL * dt);
    const aparcada = enLaPlaza && z <= Z_PARQUE + 0.001;
    carroza.position.set(0, aparcada ? 0 : Math.sin(tiempo * 4.1) * 0.012, z); carroza.rotation.z = aparcada ? 0 : Math.sin(tiempo * 2.3) * 0.008;
    // la cámara: por encima del respaldo del trono en la calle; en la plaza sube, para ver el estrado y la fila de niños; con la frase formada se acerca al estrado;
    // al final baja y mira hacia el cielo: los fuegos
    kPlaza = hacia(kPlaza, enLaPlaza ? 1 : 0, dt * 0.55); kZoom = hacia(kZoom, parte === 'formar' && faseB === 'hecha' ? 1 : 0, dt * 1.6); kFin = hacia(kFin, terminado ? 1 : 0, dt * 0.5);
    const kp = suave(kPlaza), kz = suave(kZoom), kf = suave(kFin);
    ojo.set(1.6, 6.3, z + 6.2).lerp(ojoB.set(0.6, 9, z + 5.2), kp).lerp(ojoB.set(0.3, 7.9, z + 5.2), kz).lerp(ojoB.set(1.2, 7.5, z + 9), kf);
    mira.set(-0.2, 1.7, z - 11).lerp(miraB.set(0, 1, z - 8), kp).lerp(miraB.set(0, 1.4, Z_PODIO), kz).lerp(miraB.set(0, 5.4, z - 11), kf);
    camara.position.copy(ojo); camara.lookAt(mira);
    // en la calle, pantalla estrecha = campo más ancho; en la plaza el campo horizontal es fijo: la fila de pancartas cabe igual en todas las pantallas
    const campo = Math.min(108, 2 * THREE.MathUtils.radToDeg(Math.atan(THREE.MathUtils.lerp(Math.max(0.5206, 0.66 / camara.aspect), Math.max(0.469, 0.833 / camara.aspect), kp)))) * (1 - 0.14 * kz * THREE.MathUtils.clamp((camara.aspect - 0.8) / 0.6, 0, 1));      // pantalla vertical: sin acercarse, las tres pancartas ya llenan el ancho
    if (Math.abs(camara.fov - campo) > 0.01) { camara.fov = campo; camara.updateProjectionMatrix(); }
    camara.updateMatrixWorld();

    // parte B: llegada, reparto de pancartas, ejemplo y subida al estrado
    if (parte === 'formar') {
      if (faseB === 'llegada' && aparcada && kPlaza >= 1) repartir();
      else if (faseB === 'reparto' && paisVisto === paisPedido && kPais >= 1 && [...fila].every(a => !a.anda)) levantar();
      else if (faseB === 'subida' && !lanzando && !enVuelo && portadores.every(a => a.puesto < 0 || !a.anda)) acertarB();
      if (enDemo() && listoB() && !lanzando && !enVuelo) {          // el ejemplo: una mano va a la pancarta que toca, la pulsa y el Rey lanza
        const blanco = portadores.find(a => a.puesto < 0 && a.texto === esperado());
        if (blanco) {
          demoT += dt; const p = enPantalla(blanco.p.punto), k = suave(THREE.MathUtils.clamp((demoT - 0.7) / 1.0, 0, 1));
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
    // los niños sueltos: van a su meta corriendo; quietos, miran al Rey. El que va a recibir el caramelo se para
    for (const a of libres) {
      const n = a.n; let rumbo = 0, corre = false;
      if (a.espera > 0) a.espera -= dt;
      else if (a.anda && a !== lanzando && a !== enVuelo) {
        const dx = a.mx - a.x, dz = a.mz - a.z, d = Math.hypot(dx, dz), tramo = a.vel * dt;
        if (d <= Math.max(0.3, tramo)) { if (a.vaga) enPlaza(a); else { a.x = a.mx; a.z = a.mz; a.anda = false; if (a.dado) a.salta = 0; } }
        else { a.x += dx / d * tramo; a.z += dz / d * tramo; rumbo = Math.atan2(dx, dz); corre = true; }
      }
      if (!corre) rumbo = Math.atan2(-a.x, z - 1 - a.z) + (a.duda > 0 ? Math.sin(tiempo * 24) * 0.45 * a.duda / 0.6 : 0);
      if (a.duda > 0) a.duda -= dt; if (a.salta > 0) a.salta -= dt;
      a.y += (suelo(a.x, a.z) - a.y) * Math.min(1, dt * 14);
      n.correr(corre); if (corre) n.mixer.update(dt * Math.min(a.vel, 3.4) / 2.3);
      const dg = rumbo - n.caja.rotation.y; n.caja.rotation.y += Math.atan2(Math.sin(dg), Math.cos(dg)) * Math.min(1, dt * 9);
      n.caja.scale.setScalar(Math.max(0.01, suave(a.c.aparece))); n.caja.position.set(a.x - a.b.grupo.position.x, a.y - 0.16, a.z - a.b.grupo.position.z);
      n.modelo.position.y = n.y0 + (!corre && (a.salta > 0 || fiesta > 0) ? Math.abs(Math.sin(tiempo * 7 + n.fase)) * 0.3 : 0); a.punto.set(a.x, a.y + 1.05, a.z);
    }
    // las pancartas: el mismo tamaño en pantalla, en la fila y en el estrado; la que toca late, dorada, tras dos errores
    camara.getWorldDirection(dirCam);
    const porPunto = altoPancarta() / 250 * 2 * Math.tan(THREE.MathUtils.degToRad(camara.fov) / 2) / innerHeight, bueno = erroresB >= 2 && !enDemo() ? esperado() : null;
    for (const p of pancartas) {
      p.k = THREE.MathUtils.clamp(p.k + (p.ver ? dt * 3.5 : -dt * 5), 0, 1); const a = p.a; p.sp.visible = p.asta.visible = !!a && p.k > 0.01; if (!p.sp.visible) continue;
      if (p.rojo > 0) p.rojo -= dt;
      const ayuda = a.puesto < 0 && a.texto === bueno;
      p.punto.set(a.x + (p.rojo > 0 ? Math.sin(tiempo * 40) * 0.1 : 0), a.y + Y_PANCARTA, a.z);
      const u = porPunto * aux.copy(p.punto).sub(camara.position).dot(dirCam) * suave(p.k) * (ayuda ? 1.1 + parpadeo * 0.08 : a === elegido ? 1.1 : 1);
      p.sp.position.copy(p.punto); p.sp.scale.set(p.tex.w * u, p.tex.h * u, 1); p.sp.material.color.set(p.rojo > 0 ? 0xff9a8a : ayuda && parpadeo > -0.2 ? 0xffe08a : 0xffffff);      // la ayuda: más grande y dorada, nunca apagada
      p.asta.position.set(a.x, a.y + 0.95, a.z); p.asta.scale.y = Math.max(0.01, (Y_PANCARTA - 0.95) * suave(p.k));
    }
    // el estrado: la bandera del país (cambia con cada frase) y los tres sitios; el que toca late
    if (paisVisto !== paisPedido) { kPais = Math.max(0, kPais - dt * 5); if (kPais <= 0) { paisVisto = paisPedido; for (const id in paisPodio) paisPodio[id].visible = id === paisVisto; } }
    else if (paisVisto) kPais = Math.min(1, kPais + dt * 3.5);
    mastil.visible = !!paisVisto && kPais > 0.01; mastil.scale.y = Math.max(0.01, suave(kPais));
    if (paisVisto) { const sp = paisPodio[paisVisto], u = porPunto * aux.copy(sp.position).sub(camara.position).dot(dirCam) * suave(kPais); sp.scale.set(sp.userData.w * u, 150 * u, 1); }
    focos.forEach((f, i) => {
      const meta = parte !== 'formar' || faseB === 'llegada' ? 0 : i < paso ? 0.4 : i === paso && faseB === 'pregunta' ? 0.62 + parpadeo * 0.22 : 0.16;
      f.material.opacity += (meta - f.material.opacity) * Math.min(1, dt * 8);
    });
    if (parte === 'plaza' || terminado) { kBandera = Math.min(1, kBandera + dt * 2); for (const bd of banderas) bd.g.scale.y = Math.max(0.01, suave(kBandera)); }

    // elegir el blanco con el teclado o la palanca (izquierda / derecha) y lanzar con Acción
    const lado = mando.x > 0.5 ? 1 : mando.x < -0.5 ? -1 : 0;
    if (parte === 'calle') {
      if (!listo()) elegido = null;
      else if (lado && elegido !== activo.lados[lado > 0 ? 1 : 0]) { elegido = activo.lados[lado > 0 ? 1 : 0]; ui.sonar('toque'); }
    } else if (parte === 'formar' && enDemo()) { if (!demoPulso && !lanzando && !enVuelo) elegido = null; }
    else if (parte === 'formar' || parte === 'plaza') {
      const posibles = parte === 'plaza' ? corredores.filter(a => !a.dado) : listoB() ? portadores.filter(a => a.p && a.puesto < 0) : [];
      if (elegido && !posibles.includes(elegido)) elegido = null;
      if (lado && lado !== ladoAntes && posibles.length) {
        const orden = posibles.map(a => ({ a, x: enPantalla(a.punto).x })).sort((p, q) => p.x - q.x), i = orden.findIndex(o => o.a === elegido);
        elegido = orden[i < 0 ? Math.floor(orden.length / 2) : THREE.MathUtils.clamp(i + lado, 0, orden.length - 1)].a; ui.sonar('toque');
      }
    } else elegido = null;
    ladoAntes = lado;
    if (accion && !enDemo()) lanzar(elegido);
    marcarAccionPosible(!!elegido && !enDemo() && !lanzando && !enVuelo && pausa <= 0);
    marca.visible = aro.visible = !!elegido;
    if (elegido) {
      const talla = parte === 'calle' ? 1 : 0.42;                  // un grupo o un niño solo
      marca.position.copy(elegido.punto); marca.position.y -= 0.35; marca.scale.setScalar(5.2 * talla * (1 + Math.sin(tiempo * 6) * 0.1)); marca.material.opacity = 0.5;
      aro.position.set(elegido.punto.x, (parte === 'calle' ? 0 : elegido.y) + 0.24, elegido.punto.z); aro.scale.setScalar(talla * (1 + Math.sin(tiempo * 6) * 0.05));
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

  // modo profesor y pruebas: la frase se forma de golpe, con cada niño ya en su sitio del estrado
  function formarDeGolpe() {
    if (faseB === 'reparto') { for (const a of fila) if (a.anda) poner(a, a.mx, a.mz); paisVisto = paisPedido; for (const id in paisPodio) paisPodio[id].visible = id === paisVisto; kPais = 1; levantar(); }
    for (const p of pancartas) if (p.ver) p.k = 1;
    const trozos = NIVEL4.trozos[itemsB[nB]].map(rotulo);
    for (; paso < trozos.length; paso++) { const a = portadores.find(a => a.puesto < 0 && a.texto === trozos[paso]); a.puesto = paso; a.espera = 0; poner(a, xPodio(paso), Z_PODIO); }
    for (const a of portadores) if (a.puesto >= 0 && a.anda) poner(a, a.mx, a.mz);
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
          const libresB = portadores.filter(a => a.p && a.puesto < 0), a = que === 'buena' ? libresB.find(a => a.texto === esperado()) : que === 'mala' ? libresB.find(a => a.texto !== esperado()) : portadores[que];
          p3 = enCartel ? a.p.punto : a.punto;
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
          for (const p of pancartas) { p.ver = false; p.k = 0; } for (const a of fila) if (a.anda) poner(a, a.mx, a.mz); ui.ponerFrase(null); empezarC();
        }
      },
      estado: () => ({ parte, z, hechas, primeras, pausa, terminado, lanzando: !!lanzando, enVuelo: !!enVuelo, anim: rey.nombre,
        // parte A
        parada, meta: zParada(parada), errores, repaso: repaso.length, enRepaso, listo: listo(),
        frase: actual === null ? null : NIVEL4.frases[actual].frase, buena: actual === null ? null : NIVEL4.frases[actual].pais, ladoBueno, lados: activo.lados.map(b => b.mostrado),
        elegido: !elegido ? null : parte === 'plaza' ? corredores.indexOf(elegido) : parte === 'formar' ? portadores.indexOf(elegido) : activo.lados.indexOf(elegido),
        conjuntos: conjuntos.map(c => c.parada), festejan: conjuntos.map(c => c.lados.map(b => b.festeja)),
        // parte B
        nB, faseB, paso, erroresB, listoB: listoB(), demo: enDemo(), aparcada: z <= Z_PARQUE + 0.001, kPlaza, kZoom, esperado: esperado(), items: itemsB.map(f => NIVEL4.frases[f].frase),
        fraseB: parte === 'formar' && nB <= FRASES_B ? NIVEL4.frases[itemsB[nB]].frase : null, paisB: parte === 'formar' && nB <= FRASES_B ? paisB() : null, paisVisto,
        pancartas: pancartas.filter(p => p.a && p.ver).map(p => { const e = enPantalla(p.punto), r = altoPancarta() / 250; return { texto: p.texto, puesto: p.a.puesto, llegado: !p.a.anda, x: Math.round(e.x), y: Math.round(e.y), ancho: Math.round(p.tex.w * r), alto: Math.round(p.tex.h * r) }; }),
        portadores: parte === 'formar' ? portadores.map(a => a.texto) : [], trozosB: parte === 'formar' && nB <= FRASES_B ? NIVEL4.trozos[itemsB[nB]].map(rotulo) : [], libres: libres.length,
        mano: { ...mano, x: Math.round(mano.x), y: Math.round(mano.y) },
        // nadie en la calzada: niños sueltos que están en la calle, fuera de las aceras (tiene que ser siempre cero)
        enCalzada: libres.filter(a => a.z > Z_BORDE && Math.abs(a.x) < ANCHO).length, enEstrado: libres.filter(a => !a.anda && Math.abs(a.z - Z_PODIO) < HONDO_PODIO && Math.abs(a.x) < MEDIA_PODIO).length,
        // parte C
        dados, mural: muralVisto, seguir: puedeSeguir, banderas: banderas.map(b => b.sitios),
        corredores: corredores.map(a => ({ dado: a.dado, x: +a.x.toFixed(2), z: +a.z.toFixed(2), corre: a.n.corre, pais: NIVEL4.frases[a.frase].pais })) }),
    },
  };
}
