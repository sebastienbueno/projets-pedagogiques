// Nivel 4 — « La cabalgata » (ciudad española, noche del 5 de enero). Tres partes:
//  A. La calle: en cada parada esperan dos grupos de niños, uno bajo ESPAÑA y otro bajo FRANCIA (lados al azar);
//     el alumno lee la frase y lanza el caramelo al grupo correcto. Las frases falladas vuelven al final de la calle.
//  B. Las luces de Navidad, en la plaza peatonal: la carroza aparca delante de las vallas. Cada trozo de frase es un rótulo luminoso apagado, de pie en la plaza.
//     El Rey lanza una estrella a un rótulo: se enciende, sube y se cuelga de la guirnalda, a continuación del rótulo del país:
//     el orden de las palabras es el orden en la guirnalda. La primera frase la forma el juego, de ejemplo; las cuatro siguientes, el alumno
//     (las dos últimas, en cuatro trozos). Los niños miran desde detrás de las vallas del fondo: son el público. Ningún niño pisa la calzada.
//  C. Completar: la guirnalda enseña el país y la frase con un sitio vacío. Tres rótulos cruzan la plaza, cada uno bajo su farolillo;
//     el alumno lanza la estrella al que falta (blanco en movimiento). Ocho frases, con nota. Tras cada acierto, el Rey lanza caramelos al público.
//     Al final, fuegos artificiales y las ocho frases juntas, en dos columnas.
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries as unir } from 'three/addons/utils/BufferGeometryUtils.js';
import { renderer, asentar, cartel, texturaHalo } from './motor.js?v=26';
import { crearRey } from './personajes.js?v=26';
import { leerMando, tomarAccion, marcarAccionPosible } from './controles.js?v=26';
import * as ui from './interfaz.js?v=26';
import { NIVEL4 } from './textos.js?v=26';

const A = 'assets/';
const VEL = 1.4, ANCHO = 4.2, COLORES = [0xe63946, 0xf4c65a, 0x2a9d8f, 0xfdf8ea, 0xf28482, 0x4f7cff];
const PARADAS = 8, PASO = 7.25, Z_GRUPO0 = -35.75, DELANTE = 7;        // cada parada cae entre dos farolas; la n.º 8 es el final de la calle
const zGrupo = k => Z_GRUPO0 - k * PASO, zParada = k => zGrupo(k) + DELANTE, Z_PLAZA = zParada(PARADAS);
const CONJUNTOS = 3, X_GRUPO = 5.6, SITIOS = [[-0.8, 0.3], [0, -0.35], [0.8, 0.15]], Y_CARTEL = 3.3, ALTO_CARTEL = 0.85;
const OTRO = { espana: 'francia', francia: 'espana' };
// la plaza: peatonal y un poco más alta que la calzada, al final de la calle. La carroza aparca delante de las vallas
const FILAS_CALLE = 18, Z_BORDE = 14 - (FILAS_CALLE - 1) * 6.3 - 3.1, LARGO_CALLE = 50 - Z_BORDE, MEDIA_PLAZA = 14, Y_PLAZA = 0.17, Z_FONDO = Z_BORDE - 4 * 6.3;
const Z_PARQUE = Z_BORDE + 2.6, Z_VALLA = Z_BORDE - 0.7, Z_FILA = Z_PARQUE - 6.6, Z_GUIRNALDA = Z_FILA - 0.5, Z_PUBLICO = Z_PARQUE - 14.9;
// partes B y C: los rótulos apagados esperan de pie, en fila; encendidos, cuelgan de la guirnalda. Un punto del papel pintado mide U metros;
// alrededor, el filo de la caja (FILO), con las bombillas. GRUESO: el fondo de la caja
const FRASES_B = 4, FRASES_C = 8, MAX_TROZOS = 6, U = 1 / 190, FILO = 0.1, GRUESO = 0.22, HUECO = 0.3, SEP = 0.5, ANCHO_FILA = 16.4, ANCHO_FRASE = 15.2, Y_COLGADO = 3.0, Y_CABLE = 3.9, X_POSTE = 10.6;
const BOMBILLAS = [0xffd76a, 0xff6b5a, 0x7be08a, 0x6fb7ff], APAGADO = 0x9a958a, ESMALTES = [0xb3222f, 0x1f7a5c, 0x2c5aa0, 0x7a3b8f, 0xc76a1b, 0x0f6f7a], ESMALTE_PAIS = 0x0a1738;
const PARPADEO = [1, 0.2, 0.9, 0.3, 1, 0.55, 1, 1];                    // un rótulo que se enciende: como un neón
const rotulo = t => t.replace(/\.$/, '').toUpperCase();
// parte C: los tres rótulos dan vueltas por la plaza, como en una cinta; solo se puede apuntar al que se ve entero (X_VISTA)
const LARGO_CINTA = 19.5, VEL_CINTA = 0.9, Y_FLOTA = 1.05, E_FLOTA = 0.9, X_VISTA = 8.5, N_FUEGO = 640;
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
  // la guirnalda: un cable con bombillas de colores, entre dos postes, de lado a lado de la plaza. El cable cede un poco bajo cada rótulo colgado
  const cargas = [], N_BOMB = 43, N_CABLE = 48, xBomb = i => (i - (N_BOMB - 1) / 2) * (2 * X_POSTE - 0.6) / (N_BOMB - 1);
  const yCable = x => { let y = Y_PLAZA + Y_CABLE + 0.55 * (x / X_POSTE) ** 2; for (const c of cargas) { const d = (x - c.x) / 1.4; if (d > -2.6 && d < 2.6) y -= c.p * Math.exp(-d * d); } return y; };
  const cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: N_CABLE + 1 }, (_, i) => new THREE.Vector3((i * 2 / N_CABLE - 1) * X_POSTE, 0, Z_GUIRNALDA))), new THREE.LineBasicMaterial({ color: 0x141826, fog: false }));
  cable.frustumCulled = false; escena.add(cable);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, Y_CABLE + 0.75, 10), new THREE.MeshLambertMaterial({ color: 0x26335e })); p.position.set(s * X_POSTE, Y_PLAZA + (Y_CABLE + 0.75) / 2, Z_GUIRNALDA); escena.add(p);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), new THREE.MeshLambertMaterial({ color: 0xe9b949, emissive: 0x5c4010 })); b.position.set(s * X_POSTE, Y_PLAZA + Y_CABLE + 0.85, Z_GUIRNALDA); escena.add(b);
  }
  const bombillas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), N_BOMB);
  for (let i = 0; i < N_BOMB; i++) bombillas.setColorAt(i, new THREE.Color(BOMBILLAS[i % 4]));
  bombillas.frustumCulled = false; escena.add(bombillas);
  function tenderCable() {
    const p = cable.geometry.attributes.position; for (let i = 0; i <= N_CABLE; i++) p.setY(i, yCable(p.getX(i))); p.needsUpdate = true;
    for (let i = 0; i < N_BOMB; i++) bombillas.setMatrixAt(i, m4.makeTranslation(xBomb(i), yCable(xBomb(i)) - 0.1, Z_GUIRNALDA)); bombillas.instanceMatrix.needsUpdate = true;
  }
  tenderCable();
  const foco = new THREE.Sprite(new THREE.SpriteMaterial({ map: texLuz, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  foco.position.set(0, Y_PLAZA + Y_COLGADO, Z_GUIRNALDA); foco.scale.setScalar(2.4); escena.add(foco);                           // el sitio del rótulo que sigue, en la guirnalda
  // ---------- partes B y C: las luces de Navidad. Cada rótulo es un objeto: una caja esmaltada con su fondo, una placa dorada, el papel con el trozo de frase,
  // una vuelta de bombillas y un adorno arriba. Apagado, de pie sobre su peana; encendido, colgado de la guirnalda con dos cadenas ----------
  function partir(t) {                                             // dos líneas si el trozo es largo
    if (t.length <= 10 || !t.includes(' ')) return [t];
    let c = -1; for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (c < 0 || Math.abs(i - t.length / 2) < Math.abs(c - t.length / 2))) c = i;
    return [t.slice(0, c), t.slice(c + 1)];
  }
  function texturaTrozo(texto) {
    const lineas = partir(texto), fuente = '700 92px "Atkinson Hyperlegible", Verdana, sans-serif', c = document.createElement('canvas'), g = c.getContext('2d');
    g.font = fuente; const w = Math.max(150, Math.ceil(Math.max(...lineas.map(l => g.measureText(l).width))) + 60), h = lineas.length > 1 ? 250 : 150; c.width = w; c.height = h;
    const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#fffdf6'); d.addColorStop(1, '#f0e4c8'); g.fillStyle = d; g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, 24); g.fill();
    g.font = fuente; g.fillStyle = '#1a1f3d'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lineas.forEach((l, i) => g.fillText(l, w / 2, h / 2 + 6 + (i - (lineas.length - 1) / 2) * 104));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, w, h };
  }
  const texTrozo = new Map();
  for (const t of [...NIVEL4.trozos, ...NIVEL4.trozosFinos].flat().map(rotulo)) if (!texTrozo.has(t)) texTrozo.set(t, texturaTrozo(t));
  for (const id in NIVEL4.paises) { const sp = cartel(NIVEL4.paises[id]); texTrozo.set(NIVEL4.paises[id], { t: sp.material.map, w: sp.material.map.image.width, h: 150 }); sp.material.dispose(); }      // el país: azul y oro, como las banderolas de la calle
  const anchoDe = t => texTrozo.get(t).w * U + 2 * FILO;
  const cApagado = new THREE.Color(APAGADO), cBlanco = new THREE.Color(0xffffff), cGris = new THREE.Color(0x35353d);
  const texChispa = texturaHalo('255,255,255', 1), geoPanel = new THREE.PlaneGeometry(1, 1), geoCaja = new THREE.BoxGeometry(1, 1, 1), geoBomb = new THREE.SphereGeometry(0.052, 8, 6), geoDisco = new THREE.CircleGeometry(0.5, 20);
  const matHierro = new THREE.MeshLambertMaterial({ color: 0x26335e }), matOro = new THREE.MeshLambertMaterial({ color: 0xe9b949, emissive: 0x5c4010 }), matBomb = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  // los adornos de arriba: una estrella, un arco con su bola, tres bolas. El del país, una estrella más grande
  const estrella3d = (R, r, grueso) => {
    const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: grueso, bevelEnabled: false }).translate(0, 0, -grueso / 2);
  };
  const bola = (r, x, y) => new THREE.SphereGeometry(r, 10, 8).translate(x, y, 0);
  const geoAdornos = [estrella3d(0.24, 0.1, 0.08).translate(0, 0.17, 0), unir([new THREE.TorusGeometry(0.27, 0.045, 6, 16, Math.PI), bola(0.085, 0, 0.36)]), unir([bola(0.12, 0, 0.09), bola(0.085, -0.25, 0.06), bola(0.085, 0.25, 0.06)])];
  const geoAdornoPais = estrella3d(0.33, 0.14, 0.1).translate(0, 0.24, 0), MAX_LUCES = 48;
  function crearRotulo() {
    const r = { g: new THREE.Group(), texto: '', tex: null, w: 1, h: 1, dx: 0.3, nb: 0, nVisto: -1, turnoVisto: -1, oro: false, modo: 'fuera', destino: 'espera', puesto: -1, orden: 0, x: 0, y: 0, z: Z_FILA, xm: 0,
      x0: 0, y0: 0, z0: Z_FILA, x1: 0, y1: 0, t: 0, dura: 1, esc: 1, esc0: 1, esc1: 1, luz: 0, tLuz: -1, peso: 0, tPeso: -1, rojo: 0, vaiven: 0, base: 0, farol: null, alLlegar: null, punto: new THREE.Vector3() };
    r.cuerpo = new THREE.Mesh(geoCaja, new THREE.MeshLambertMaterial({ color: 0xffffff }));
    r.placa = new THREE.Mesh(geoCaja, matOro);
    r.panel = new THREE.Mesh(geoPanel, new THREE.MeshBasicMaterial({ map: texTrozo.values().next().value.t, alphaTest: 0.5, fog: false })); r.panel.position.z = 0.022;
    r.adorno = new THREE.Mesh(geoAdornos[0], matOro);
    r.bombillas = new THREE.InstancedMesh(geoBomb, matBomb, MAX_LUCES); r.bombillas.frustumCulled = false; for (let i = 0; i < MAX_LUCES; i++) r.bombillas.setColorAt(i, cGris);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_LUCES * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX_LUCES * 3), 3));
    r.luces = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.34, map: texChispa, vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); r.luces.frustumCulled = false; r.luces.visible = false;
    r.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texLuz, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); r.halo.position.z = -0.35; r.halo.visible = false;
    r.peana = new THREE.Mesh(geoCaja, matHierro); r.tirantes = [-1, 1].map(() => new THREE.Mesh(geoCaja, matOro));
    r.g.add(r.cuerpo, r.placa, r.panel, r.adorno, r.bombillas, r.luces, r.halo, r.peana, ...r.tirantes); r.g.visible = false; escena.add(r.g);
    // en el suelo: la sombra del rótulo que espera y, bajo el rótulo encendido, su charco de luz
    r.sombra = new THREE.Mesh(geoDisco, new THREE.MeshBasicMaterial({ map: sombra, transparent: true, opacity: 0.5, depthWrite: false })); r.sombra.rotation.x = -Math.PI / 2; r.sombra.visible = false;
    r.charco = new THREE.Mesh(geoDisco, new THREE.MeshBasicMaterial({ map: texLuz, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); r.charco.rotation.x = -Math.PI / 2; r.charco.visible = false;
    escena.add(r.sombra, r.charco); return r;
  }
  function vestir(r, texto, estilo) {                              // un rótulo con su trozo de frase; el estilo cambia el esmalte y el adorno (estilo < 0: el del país)
    const pais = estilo < 0; r.texto = texto; r.tex = texTrozo.get(texto); r.oro = pais;
    const pw = r.tex.w * U, ph = r.tex.h * U; r.w = pw + 2 * FILO; r.h = ph + 2 * FILO; r.dx = Math.max(0.12, r.w / 2 - 0.28);
    r.panel.material.map = r.tex.t; r.panel.scale.set(pw, ph, 1);
    r.cuerpo.material.color.set(pais ? ESMALTE_PAIS : ESMALTES[estilo % ESMALTES.length]); r.cuerpo.scale.set(r.w, r.h, GRUESO); r.cuerpo.position.z = -GRUESO / 2;
    r.placa.scale.set(pw + 0.07, ph + 0.07, 0.03);
    r.adorno.geometry = pais ? geoAdornoPais : geoAdornos[estilo % geoAdornos.length]; r.adorno.position.set(0, r.h / 2, -GRUESO / 2);
    r.halo.scale.set(r.w + 1.7, r.h + 1.7, 1);
    // las bombillas: una vuelta entera, en el filo de la caja, en el orden en que se encienden
    const pos = r.luces.geometry.attributes.position, mx = r.w / 2 - FILO / 2, my = r.h / 2 - FILO / 2, nx = Math.max(2, Math.round(2 * mx / 0.3)), ny = Math.max(2, Math.round(2 * my / 0.3)); let n = 0;
    const pon = (x, y) => { pos.setXYZ(n, x, y, 0.07); r.bombillas.setMatrixAt(n, m4.makeTranslation(x, y, 0.03)); n++; };
    for (let i = 0; i < nx; i++) pon(-mx + 2 * mx * i / nx, my);
    for (let j = 0; j < ny; j++) pon(mx, my - 2 * my * j / ny);
    for (let i = 0; i < nx; i++) pon(mx - 2 * mx * i / nx, -my);
    for (let j = 0; j < ny; j++) pon(-mx, -my + 2 * my * j / ny);
    r.nb = n; r.bombillas.count = n; r.bombillas.instanceMatrix.needsUpdate = true; pos.needsUpdate = true; r.nVisto = r.turnoVisto = -1;
    r.peana.scale.set(Math.max(0.6, r.w * 0.72), 0.16, 0.6); r.peana.position.set(0, -r.h / 2 - 0.08, -GRUESO / 2);
  }
  function luces(r, n, turno) {                                    // las n primeras bombillas, encendidas; con la frase entera, los colores corren (turno)
    const col = r.luces.geometry.attributes.color;
    for (let i = 0; i < r.nb; i++) {
      color.set(r.oro ? ((i + turno) % 2 ? 0xffd76a : 0xfff1c0) : BOMBILLAS[(i + turno) % 4]); col.setXYZ(i, color.r, color.g, color.b);
      if (i >= n) color.lerp(cGris, 0.85); r.bombillas.setColorAt(i, color);
    }
    col.needsUpdate = true; r.bombillas.instanceColor.needsUpdate = true; r.luces.geometry.setDrawRange(0, n); r.luces.visible = n > 0; r.nVisto = n; r.turnoVisto = turno;
  }
  // dos juegos de seis rótulos, que se turnan (mientras una frase se apaga, ya aparecen los rótulos de la siguiente), y el del país, colgado al principio de la guirnalda
  const rotulos3d = Array.from({ length: MAX_TROZOS * 2 }, crearRotulo), rPais = crearRotulo(); rPais.peana.visible = false;
  const PAIS = { id: null, visto: null, k: 0, meta: 0, espera: 0, x: 0, e: 1, xv: 0, ev: 1, peso: 0, tPeso: -1 };
  const marco = new THREE.Mesh(geoPanel, new THREE.MeshBasicMaterial({ color: 0xffd76a, fog: false })); marco.visible = false; escena.add(marco);      // el rótulo elegido: un marco dorado, detrás
  // parte C: el sitio vacío de la guirnalda (un marco de trazos) y los farolillos que llevan los rótulos por la plaza
  const cHueco = document.createElement('canvas'); cHueco.width = 256; cHueco.height = 128;
  { const g = cHueco.getContext('2d'); g.fillStyle = 'rgba(255,215,106,0.13)'; g.strokeStyle = '#ffd76a'; g.lineWidth = 8; g.setLineDash([24, 15]); g.beginPath(); g.roundRect(8, 8, 240, 112, 20); g.fill(); g.stroke(); }
  const huecoM = new THREE.Mesh(geoPanel, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cHueco), transparent: true, opacity: 0, depthWrite: false, fog: false })); huecoM.material.map.colorSpace = THREE.SRGBColorSpace; huecoM.visible = false; escena.add(huecoM);
  const tinte = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const geoFarol = unir([tinte(new THREE.SphereGeometry(0.23, 14, 10).scale(1, 1.2, 1), [1, 1, 1]), tinte(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 12).translate(0, 0.27, 0), [0.35, 0.08, 0.08]), tinte(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12).translate(0, -0.27, 0), [0.35, 0.08, 0.08])]);
  const faroles = Array.from({ length: 6 }, (_, i) => {
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: [0xffc46b, 0xff8f6b, 0xffe08a][i % 3], vertexColors: true, transparent: true, fog: false });
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texLuz, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halo.scale.setScalar(1.9);
    g.add(new THREE.Mesh(geoFarol, mat), halo); g.visible = false; escena.add(g); return { g, mat, halo, libre: false, t: 0 };
  });
  // la onda de la estrella cuando llega a un rótulo
  const onda = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 36), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); onda.visible = false; onda.userData.t = -1; escena.add(onda);
  // la estrella que lanza el Rey en la parte B
  const cEstrella = document.createElement('canvas'); cEstrella.width = cEstrella.height = 128;
  { const g = cEstrella.getContext('2d'), d = g.createRadialGradient(64, 64, 6, 64, 64, 62); d.addColorStop(0, 'rgba(255,230,150,0.85)'); d.addColorStop(1, 'rgba(255,230,150,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128);
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 19 : 46; g.lineTo(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr); } g.closePath(); g.fillStyle = '#fff6cf'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#f4c65a'; g.stroke(); }
  const texEstrella = new THREE.CanvasTexture(cEstrella); texEstrella.colorSpace = THREE.SRGBColorSpace;
  const estrella = new THREE.Sprite(new THREE.SpriteMaterial({ map: texEstrella, transparent: true, depthWrite: false, fog: false })); estrella.scale.setScalar(1.05); estrella.visible = false; estrella.renderOrder = 9; escena.add(estrella);
  const astro = { t: -1, dura: 1, alto: 1, desde: new THREE.Vector3(), hasta: new THREE.Vector3(), blanco: null, alLlegar: null };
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

  // ---------- los fuegos artificiales del final ----------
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
  // dos de España y dos de Francia. La primera del alumno es la pareja del ejemplo: el mismo tema en el otro país. Las dos últimas van en cuatro trozos.
  // Los dieciocho niños son el público, detrás de las vallas del fondo
  let nB = 0, faseB = '', paso = 0, erroresB = 0, fila = [], fijos = [], publico = [], ordenAntes = '', juego = 0, puestos = [], largoFrase = 10, escFrase = 1, tZoom = 0;
  let demoT = 0, demoPulso = false, correAntes = 0, tDestello = 0, habiaCargas = false; const mano = { x: 0, y: 0, x0: 0, y0: 0, ver: false };
  const itemsB = (() => {
    const f0 = Math.floor(Math.random() * NIVEL4.frases.length), c0 = f0 & 1, otros = mezclar([0, 1, 2, 3].filter(t => t !== f0 >> 1)), paises = mezclar([1 - c0, c0, c0]);
    return [f0, f0 ^ 1, ...otros.map((t, i) => t * 2 + paises[i])];
  })();
  const libres = [];                                               // niños que han salido de su grupo (coordenadas del mundo)
  // parte C: las ocho frases, en desorden (la primera no repite la última de la parte B). En cada una falta un trozo
  let nC = 0, huecoC = 0, buenaC = '', anchosC = [], cinta = 0, dirCinta = 1, kCinta = 1, tRegalo = -1, muralVisto = false, puedeSeguir = false;
  const itemsC = barajar(NIVEL4.frases.length); if (itemsC[0] === itemsB[FRASES_B]) itemsC.push(itemsC.shift());
  const enFrases = () => parte === 'formar' || parte === 'completar';
  const apuntable = r => r.puesto < 0 && (r.modo === 'espera' || (r.modo === 'flota' && Math.abs(r.x) + r.w * r.esc0 / 2 < X_VISTA));      // en la parte C, solo el rótulo que se ve entero
  const TOTAL = PARADAS + FRASES_B + FRASES_C;
  const avance = () => ui.contador(hechas, TOTAL);      // las estrellas del nivel: una por frase lograda, en las tres partes
  ui.ponerConsigna(NIVEL4.consignaB); ui.ponerGlosa(NIVEL4.glosaA); ui.pictograma(true, true); ui.sinAccion(false); ui.sinPalanca(false); ui.mano(null);

  const listo = () => parte === 'calle' && actual !== null && pausa <= 0 && activo.lados.every(b => !b.cambio && b.mostrado === b.pais && b.k >= 1);
  const enDemo = () => parte === 'formar' && nB === 0;
  const listoB = () => enFrases() && faseB === 'pregunta' && pausa <= 0;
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
    if (parte === 'calle' ? !listo() : !listoB() || !apuntable(blanco)) return;
    if (!movido) { movido = true; ui.pictograma(false); ui.despertarAudio(); }
    lanzando = blanco; tLanzar = 0; rey.nombre = ''; rey.jugar('Lancer', { una: true, ritmo: 1.7 }); ui.sonar('lanzar');
  }
  function chispas(punto, n, radio) { for (let j = 0; j < n; j++) { aux.set(punto.x + (Math.random() - 0.5) * radio, punto.y - 0.9, punto.z + (Math.random() - 0.5) * radio); soltarCaramelo(punto, aux, 0.7 + Math.random() * 0.3, 1.4, null); } }
  function alLlegar(b) {
    if (terminado) return;
    if (enFrases()) { recibir(b); return; }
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

  // ----- niños sueltos (partes B y C): en la plaza, todos miran desde detrás de las vallas del fondo -----
  function tomar(n, b, c) {
    const a = { n, b, c, x: b.grupo.position.x + n.caja.position.x, z: b.grupo.position.z + n.caja.position.z, y: Y_PLAZA, salta: 0, duda: 0, punto: new THREE.Vector3(), brazo: 0, brazoVisto: 0 };
    n.corredor = true; libres.push(a); return a;
  }
  const poner = (a, x, zz) => { a.x = x; a.z = zz; a.y = suelo(x, zz); };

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
  const trozosDe = f => (nB >= 3 ? NIVEL4.trozosFinos : NIVEL4.trozos)[f].map(rotulo);      // las dos últimas frases de la parte B: cuatro trozos
  const esperado = () => !enFrases() || faseB !== 'pregunta' ? null : parte === 'formar' ? trozosDe(itemsB[nB])[paso] : buenaC;
  // la frase en la guirnalda, centrada: el país y, a continuación, un sitio para cada trozo, en el orden de la frase
  function sitios(pais, anchos, e) {
    const wP = anchoDe(NIVEL4.paises[pais]) * e, largo = wP + anchos.reduce((s, w) => s + (HUECO + w) * e, 0); let x = -largo / 2 + wP;
    return { largo, pais: -largo / 2 + wP / 2, xs: anchos.map(w => { x += (HUECO + w) * e; return x - w * e / 2; }) };
  }
  const preparar = r => { r.g.visible = true; r.g.scale.setScalar(0.001); r.g.position.set(r.x, r.y, r.z); r.g.rotation.set(0, 0, 0); r.punto.set(r.x, r.y, r.z); };
  function repartir(retraso = 0) {                                 // una frase nueva: el rótulo del país se cuelga en la guirnalda y los trozos aparecen de pie, apagados, en la alfombra
    const f = itemsB[nB], propios = trozosDe(f), ajenos = trozosDe(f ^ 1).filter(t => !propios.includes(t));     // los trozos de la frase y los de la frase del otro país
    while (propios.length + ajenos.length > MAX_TROZOS) ajenos.splice(1 + Math.floor(Math.random() * (ajenos.length - 1)), 1);              // como mucho seis: el primero de la otra frase se queda siempre
    const textos = [...propios, ...ajenos], n = textos.length;
    do mezclar(textos); while (textos.join() === ordenAntes);      // nunca el mismo orden dos veces seguidas (la frase del alumno que sigue al ejemplo lleva los mismos trozos)
    ordenAntes = textos.join();
    juego = 1 - juego; faseB = 'reparto'; paso = 0; erroresB = 0; elegido = null; serie++; fijos = [];
    fila = rotulos3d.slice(juego * MAX_TROZOS, juego * MAX_TROZOS + n);
    fila.forEach((r, i) => vestir(r, textos[i], i + nB));
    const anchos = propios.map(t => fila.find(r => r.texto === t).w);
    escFrase = Math.min(1, ANCHO_FRASE / (anchoDe(NIVEL4.paises[paisB()]) + anchos.reduce((s, w) => s + HUECO + w, 0)));
    const S = sitios(paisB(), anchos, escFrase); largoFrase = S.largo; puestos = S.xs;
    Object.assign(PAIS, { id: paisB(), x: S.pais, e: escFrase, meta: 1, espera: retraso + 0.1 });
    // los rótulos aparecen uno tras otro; si la fila es muy larga, un poco más pequeños
    const ancho = fila.reduce((s, r) => s + r.w, 0) + (n - 1) * SEP, e0 = Math.min(1, ANCHO_FILA / ancho); let x = -ancho * e0 / 2;
    fila.forEach((r, i) => {
      Object.assign(r, { modo: 'nace', destino: 'espera', puesto: -1, orden: 0, esc0: e0, esc1: escFrase, esc: 0.001, luz: 0, tLuz: -1, peso: 0, tPeso: -1, rojo: 0, vaiven: 0, farol: null, t: -retraso - 0.25 - i * 0.12, alLlegar: null,
        x: x + r.w * e0 / 2, y: Y_PLAZA + (r.h / 2 + 0.16) * e0, z: Z_FILA });
      x += (r.w + SEP) * e0; preparar(r);
    });
  }
  function abrir() { faseB = 'pregunta'; demoT = 0; demoPulso = false; mano.x0 = mano.x; mano.y0 = mano.y; }      // todo en su sitio: se puede lanzar
  function recibir(r) {                                            // la estrella llega a un rótulo: ¿lleva el trozo que sigue (B) o el que falta (C)?
    if (faseB !== 'pregunta' || r.puesto >= 0) return;
    const bien = r.texto === esperado();
    onda.position.set(r.punto.x, r.punto.y, r.punto.z + 0.3); onda.material.color.set(bien ? 0xffe08a : 0xff6b5a); onda.userData.t = 0; onda.visible = true;
    if (!bien) { erroresB++; r.rojo = 0.7; elegido = null; ui.decirNo(); return; }
    const c = parte === 'completar', sitio = c ? huecoC : paso;
    if (c) {                                                       // la frase se centra otra vez, con el ancho verdadero del rótulo: los demás se deslizan
      anchosC[huecoC] = r.w; const S = sitios(PAIS.id, anchosC, escFrase); largoFrase = S.largo; PAIS.x = S.pais; puestos = S.xs; for (const o of fijos) o.xm = puestos[o.puesto];
      if (r.farol) { r.farol.libre = true; r.farol.t = 0; }        // el farolillo se suelta y sube
    }
    // se enciende, da una vuelta, sube y va a su sitio en la guirnalda
    Object.assign(r, { puesto: sitio, orden: sitio + 1, modo: 'vuela', t: 0, tLuz: 0, x0: r.x, y0: r.y, z0: r.z, x1: puestos[sitio], xm: puestos[sitio], y1: Y_PLAZA + Y_COLGADO, alLlegar: () => colgar(r) }); r.dura = 1.15 + Math.abs(r.x1 - r.x0) * 0.05;
    elegido = null; destellos.estallar(r.x, r.y, r.z + 0.25, 16, 3.4, oro, 0.6);
    for (let i = 0; i < 4; i++) publico[Math.floor(Math.random() * publico.length)].salta = 1.3;      // en el público, algunos niños saltan
    paso++; if (c || paso === puestos.length) faseB = 'subida';
  }
  function colgar(r) {                                             // el rótulo llega a la guirnalda: clac, el cable cede, el rótulo se balancea y los demás tiemblan
    r.modo = 'colgado'; r.tPeso = 0; r.vaiven = 0.14; ui.sonar('luz'); destellos.estallar(r.x, r.y + r.h * r.esc1 / 2 + 0.3, Z_GUIRNALDA + 0.1, 14, 2.6, color.set(BOMBILLAS[r.orden % 4]), 0.55);
    for (const o of rotulos3d) if (o.modo === 'colgado' && o !== r) o.vaiven = Math.max(o.vaiven, 0.05);
  }
  const apagar = (r, retraso = 0) => { if (r.modo !== 'fuera' && r.modo !== 'apaga') { r.modo = 'apaga'; r.t = -retraso; r.alLlegar = null; } };
  function recoger() { for (const r of rotulos3d) apagar(r); PAIS.meta = 0; }      // la frase se apaga: la guirnalda queda libre
  function acertarB() {                                            // la frase está entera: se lee en la guirnalda, encendida, en orden
    const item = NIVEL4.frases[itemsB[nB]], demo = nB === 0;
    if (!demo) { if (erroresB === 0) primeras++; hechas++; }
    faseB = 'hecha'; fiesta = 2.4; elegido = null; mano.ver = false; ui.mano(null);
    for (const r of fila) if (r.puesto < 0) apagar(r, 0.15);        // los rótulos que sobran se retiran
    ui.ponerFrase(item.frase, true, NIVEL4.paises[item.pais]); if (!demo) ui.ponerGlosa(null); ui.sonar('bien'); pausa = demo ? 3.4 : 2.6;      // el ejemplo se queda un poco más: hay que leerlo
    alAcabarPausa = () => {
      ui.ponerFrase(null); nB++;
      if (nB === 1) { ui.sinAccion(false); ui.sinPalanca(false); }                            // después del ejemplo, le toca al alumno
      recoger(); if (nB <= FRASES_B) repartir(0.6); else empezarC();
    };
  }

  // ----- parte C: completar. La guirnalda enseña el país y la frase con un sitio vacío; tres rótulos cruzan la plaza, cada uno bajo su farolillo -----
  function empezarC() {
    parte = 'completar'; nC = 0; elegido = null; ui.ponerFrase(null); ui.ponerConsigna(NIVEL4.consignaCompletar); ui.ponerGlosa(NIVEL4.glosaCompletar); ui.sinAccion(false); ui.sinPalanca(false); mano.ver = false; ui.mano(null);
    avance(); repartirC(0.6);
  }
  function repartirC(retraso = 0) {
    const f = itemsC[nC], pais = NIVEL4.frases[f].pais, trozos = NIVEL4.trozos[f].map(rotulo), tema = f >> 1, k = NIVEL4.huecos[tema], [tf, tk] = NIVEL4.terceros[tema];
    // los tres rótulos: el que falta, el de la frase del otro país y un tercero, de otro tema
    const candidatos = mezclar([trozos[k], rotulo(NIVEL4.trozos[f ^ 1][k]), rotulo(NIVEL4.trozos[tf][tk])]);
    juego = 1 - juego; faseB = 'reparto'; paso = 0; erroresB = 0; elegido = null; serie++; huecoC = k; buenaC = trozos[k]; cinta = 0; dirCinta = -dirCinta; kCinta = 1;
    const mios = rotulos3d.slice(juego * MAX_TROZOS, (juego + 1) * MAX_TROZOS); fila = mios.slice(0, 3); fijos = mios.slice(3, 5);
    fila.forEach((r, i) => vestir(r, candidatos[i], i * 2 + nC));
    trozos.filter((_, i) => i !== k).forEach((t, i) => vestir(fijos[i], t, i * 2 + 1 + nC));
    // el sitio vacío es tan ancho como el rótulo más ancho de los tres: su tamaño no dice cuál falta
    const wHueco = Math.max(...fila.map(r => r.w)), hHueco = Math.max(...fila.map(r => r.h)); let j = 0;
    anchosC = trozos.map((_, i) => i === k ? wHueco : fijos[j++].w);
    escFrase = Math.min(1, ANCHO_FRASE / (anchoDe(NIVEL4.paises[pais]) + anchosC.reduce((s, w) => s + HUECO + w, 0)));
    const S = sitios(pais, anchosC, escFrase); largoFrase = S.largo; puestos = S.xs;
    Object.assign(PAIS, { id: pais, x: S.pais, e: escFrase, meta: 1, espera: retraso + 0.1 });
    huecoM.position.set(puestos[k], Y_PLAZA + Y_COLGADO, Z_GUIRNALDA); huecoM.scale.set(wHueco * escFrase, hHueco * escFrase, 1);
    for (const r of fijos) {                                       // los trozos que ya están: encendidos, colgados en su sitio
      const i = trozos.indexOf(r.texto);
      Object.assign(r, { modo: 'nace', destino: 'colgado', puesto: i, orden: i + 1, esc0: escFrase, esc1: escFrase, esc: 0.001, luz: 1, tLuz: 1, peso: 0, tPeso: -1, rojo: 0, vaiven: 0, farol: null, t: -retraso - 0.45 - i * 0.14, alLlegar: null,
        x: puestos[i], xm: puestos[i], y: Y_PLAZA + Y_COLGADO, y1: Y_PLAZA + Y_COLGADO, z: Z_GUIRNALDA });
      preparar(r);
    }
    fila.forEach((r, i) => {                                       // los tres candidatos: apagados, repartidos en la cinta
      Object.assign(r, { modo: 'nace', destino: 'flota', puesto: -1, orden: 0, esc0: E_FLOTA, esc1: escFrase, esc: 0.001, luz: 0, tLuz: -1, peso: 0, tPeso: -1, rojo: 0, vaiven: 0, farol: faroles[juego * 3 + i], base: (i - 1) * LARGO_CINTA / 3,
        t: -retraso - 0.3 - i * 0.14, alLlegar: null, z: Z_FILA });
      Object.assign(r.farol, { libre: false, t: 0 }); r.farol.mat.opacity = 1; r.farol.halo.material.opacity = 0.7; r.farol.g.visible = false;
      r.x = xCinta(r); r.y = Y_PLAZA + Y_FLOTA; preparar(r);
    });
  }
  function acertarC() {                                            // la frase está completa: cuenta para la nota; el Rey lanza caramelos al público
    const item = NIVEL4.frases[itemsC[nC]];
    if (erroresB === 0) primeras++; hechas++; nC++; avance();
    faseB = 'hecha'; fiesta = 2.8; elegido = null; tRegalo = 0;
    for (const r of fila) if (r.puesto < 0) apagar(r, 0.15);        // los dos rótulos que sobran se retiran, con su farolillo
    ui.ponerFrase(item.frase, true, NIVEL4.paises[item.pais]); ui.ponerGlosa(null); ui.sonar('bien'); pausa = 2.8;
    alAcabarPausa = () => { ui.ponerFrase(null); recoger(); if (nC < FRASES_C) repartirC(0.6); else final(); };
  }
  function final() {                                               // fiesta: fuegos artificiales, lluvia de caramelos y, enseguida, las ocho frases juntas
    parte = 'fin'; faseB = ''; terminado = true; tiempo = 0; elegido = null; fiesta = 1e9; ui.ponerFrase(null); ui.contador(null); ui.modoCine(true); ui.sonar('estrella'); ui.sonar('ninos'); ui.sonar('cohete'); marcarAccionPosible(false); rey.jugar('Saluer');
    for (const c of conjuntos) for (const b of c.lados) { b.festeja = true; b.pais = null; }
  }
  function salir() {
    if (parte !== 'fin') return;
    parte = 'salida'; marcarAccionPosible(false); ui.seguir(false); ui.mural(null); alTerminar({ primeras, total: TOTAL });
  }
  // tocar o hacer clic: un grupo o su banderola (A), un rótulo apagado (B: de pie en la alfombra; C: el que cruza la plaza)
  const lienzo = renderer.domElement;
  const alRotulo = (r, e) => {                                     // distancia, en la pantalla, del toque a un rótulo (un segmento: los rótulos son anchos)
    const m = Math.max(0, r.w * r.esc / 2 - 0.25), p = enPantalla(aux.set(r.punto.x - m, r.punto.y, r.punto.z)), s = enPantalla(aux.set(r.punto.x + m, r.punto.y, r.punto.z)); if (!p.delante || !s.delante) return 1e9;
    const dx = s.x - p.x, dy = s.y - p.y, k = THREE.MathUtils.clamp(((e.clientX - p.x) * dx + (e.clientY - p.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(p.x + dx * k - e.clientX, p.y + dy * k - e.clientY);
  };
  function alTocar(e) {
    const cerca = Math.max(110, innerHeight * 0.2);
    if (parte === 'calle') {
      if (!listo()) return;
      const d = activo.lados.map(b => Math.min(distancia(b.punto, e), distancia(b.puntoCartel, e))), l = d[0] < d[1] ? 0 : 1;
      if (d[l] < cerca && d[1 - l] - d[l] > 24) { elegido = activo.lados[l]; lanzar(elegido); }
    } else if (enFrases()) {
      if (!listoB() || enDemo()) return;                           // durante el ejemplo, el juego lanza solo
      let mejor = null, d0 = cerca * 0.8;
      for (const a of fila) { if (!apuntable(a)) continue; const d = alRotulo(a, e); if (d < d0) { d0 = d; mejor = a; } }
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
  const brinco = k => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;
  const xCinta = r => ((r.base + cinta * dirCinta + LARGO_CINTA * 0.5) % LARGO_CINTA + LARGO_CINTA) % LARGO_CINTA - LARGO_CINTA / 2;      // parte C: el sitio del rótulo en la cinta
  const resorte = t => 1 - Math.exp(-4.5 * t) * Math.cos(10 * t);                                                                         // el peso de un rótulo recién colgado: baja, rebota y se queda
  function cadenas(r, x, y, esc, ver) {                             // las dos cadenas, del rótulo al cable
    r.tirantes.forEach((p, i) => {
      p.visible = ver; if (!ver) return;
      p.position.x = (i ? 1 : -1) * r.dx; const largo = Math.max(0.02, (yCable(x + p.position.x * esc) - 0.1 - y) / esc - r.h / 2); p.scale.set(0.035, largo, 0.035); p.position.y = r.h / 2 + largo / 2; p.position.z = -GRUESO / 2;
    });
  }
  function animar(r, dt, parpadeo, ayuda) {                        // un rótulo: aparece, espera (de pie, o flotando bajo su farolillo), vuela a la guirnalda, cuelga o se retira; y su luz
    let x = r.x, y = r.y, zz = r.z, giro = 0, vuelta = 0, esc = r.esc0;
    const flota = r.destino === 'flota' && r.puesto < 0, fiestaR = faseB === 'hecha' && r.modo === 'colgado', ola = fiestaR ? Math.max(0, Math.sin(tiempo * 6 - r.orden * 0.9)) ** 4 : 0;
    if (flota) { x = r.x = xCinta(r); y = r.y = Y_PLAZA + Y_FLOTA + Math.sin(tiempo * 1.7 + r.base) * 0.06; giro = Math.sin(tiempo * 1.3 + r.base * 2) * 0.03; }      // cruza la plaza, despacio, meciéndose
    const borde = flota ? Math.max(0.001, suave(lim((LARGO_CINTA / 2 - Math.abs(x)) / 1.2, 0, 1))) : 1;                                                       // en los extremos de la cinta se encoge y vuelve a salir por el otro lado
    if (r.modo === 'nace') {
      r.t += dt; const k = lim(r.t / 0.35, 0, 1); esc = (r.destino === 'colgado' ? r.esc1 : r.esc0) * borde * Math.max(0.001, brinco(k));
      if (k >= 1) { r.modo = r.destino; if (r.modo === 'colgado') r.tPeso = 0; }
    } else if (r.modo === 'espera' || r.modo === 'flota') esc = r.esc0 * borde * (ayuda ? 1.05 + parpadeo * 0.04 : r === elegido ? 1.06 : 1);
    else if (r.modo === 'vuela') {                                 // se enciende, da una vuelta entera sobre sí mismo mientras sube, pasa por delante de los demás y llega a su sitio
      r.t += dt; const k = lim(r.t / r.dura, 0, 1), s = suave(k), arco = Math.sin(Math.PI * k);
      x = r.x0 + (r.x1 - r.x0) * suave(lim((k - 0.3) / 0.7, 0, 1)); y = r.y0 + (r.y1 - r.y0) * suave(lim(k / 0.8, 0, 1)) + arco * 0.3; zz = r.z0 + (Z_GUIRNALDA - r.z0) * s + arco * 0.9;
      esc = r.esc0 + (r.esc1 - r.esc0) * s; vuelta = Math.PI * 2 * suave(lim((k - 0.04) / 0.5, 0, 1)); giro = Math.sin(k * Math.PI * 2) * 0.07 * (r.x1 > r.x0 ? -1 : 1);
      if (k >= 1) { r.x = x = r.x1; r.y = y = r.y1; r.z = zz = Z_GUIRNALDA; giro = vuelta = 0; const f = r.alLlegar; r.alLlegar = null; f?.(); }
    } else if (r.modo === 'colgado') {                             // cuelga: se balancea como un péndulo, bajo el cable; si la frase se centra otra vez, se desliza a su sitio
      r.x += (r.xm - r.x) * Math.min(1, dt * 5); if (r.tPeso >= 0) { r.tPeso += dt; r.peso = resorte(r.tPeso); }
      r.vaiven = Math.max(fiestaR ? 0.04 : 0, r.vaiven * (1 - Math.min(1, dt * 1.4))); giro = Math.sin(tiempo * 4.6 + r.orden * 1.3) * r.vaiven;
      esc = r.esc1 * (1 + ola * 0.05); y = r.y = r.y1 - 0.06 * r.peso; x = r.x + Math.sin(giro) * 0.9;
    } else if (r.modo === 'apaga') {
      r.t += dt; const k = lim(r.t / 0.3, 0, 1); esc = Math.max(0.001, (r.puesto >= 0 ? r.esc1 : r.esc0 * borde) * (1 - suave(k)));
      if (k >= 1) { r.modo = 'fuera'; r.g.visible = r.sombra.visible = r.charco.visible = false; if (r.farol && !r.farol.libre) r.farol.g.visible = false; if (marco.parent === r.g) escena.add(marco); return; }
    }
    if (r.rojo > 0) { r.rojo -= dt; x += Math.sin(tiempo * 40) * 0.07; giro += Math.sin(tiempo * 40) * 0.03; }
    r.esc = esc; r.g.position.set(x, y, zz); r.g.scale.setScalar(esc); r.g.rotation.set(0, vuelta, giro); r.punto.set(x, y, zz);
    // la luz: apagado, el papel es gris y las bombillas, oscuras; al encenderse, el papel parpadea como un neón y las bombillas se encienden una tras otra.
    // Tras dos errores, el rótulo que toca late, dorado
    if (r.tLuz >= 0) { r.tLuz += dt; r.luz = r.tLuz < 0.4 ? PARPADEO[Math.floor(r.tLuz / 0.05)] : 1; }
    const n = r.tLuz < 0 ? 0 : Math.min(r.nb, Math.ceil(r.nb * r.tLuz / 0.5)), turno = fiestaR ? 1 + Math.floor(tiempo * 7) % 4 : 0;
    if (n !== r.nVisto || turno !== r.turnoVisto) luces(r, n, turno);
    if (r.rojo > 0) r.panel.material.color.set(0xff9a8a); else if (ayuda && parpadeo > -0.2) r.panel.material.color.set(0xffe08a); else r.panel.material.color.copy(cApagado).lerp(cBlanco, r.luz);
    r.cuerpo.material.emissive.copy(r.cuerpo.material.color).multiplyScalar(0.35 * r.luz);
    r.halo.visible = r.luz > 0.02; r.halo.material.opacity = r.luz * (0.45 + ola * 0.4); r.luces.material.size = 0.34 * (1 + ola * 0.5);
    // en el suelo: la peana y la sombra del que espera; bajo el que cuelga, su charco de luz
    const enSuelo = r.destino === 'espera' && r.puesto < 0, cuelga = r.modo === 'colgado';
    r.peana.visible = enSuelo; r.adorno.visible = !flota;
    r.sombra.visible = (enSuelo || flota) && esc > 0.05;
    if (r.sombra.visible) { r.sombra.position.set(x, Y_PLAZA + 0.05, zz + 0.08); r.sombra.scale.set(r.w * esc * 1.2, flota ? 0.75 : 1.05, 1); r.sombra.material.opacity = flota ? 0.3 : 0.5; }
    r.charco.visible = cuelga;
    if (cuelga) { r.charco.position.set(x, Y_PLAZA + 0.06, Z_GUIRNALDA + 0.35); r.charco.scale.set(r.w * esc + 1.6, 1.8, 1); r.charco.material.opacity = 0.24 + ola * 0.2; }
    if (flota) {                                                   // un solo hilo, hasta el farolillo
      const [a, b] = r.tirantes, f = r.farol; b.visible = false; a.visible = true; a.position.set(0, r.h / 2 + 0.07, -GRUESO / 2); a.scale.set(0.03, 0.14, 0.03);
      if (f && !f.libre) { f.g.visible = true; f.g.position.set(x, y + (r.h / 2 + 0.44) * esc, zz - GRUESO / 2 * esc); f.g.scale.setScalar(esc); }
    } else cadenas(r, x, y, esc, cuelga);
  }
  function actualizar(dt) {
    tiempo += dt; if (fiesta > 0) fiesta -= dt;
    if (!terminado && !fuera) avance();
    if (pausa > 0) { pausa -= dt; if (pausa <= 0) { const f = alAcabarPausa; alAcabarPausa = null; f?.(); } }
    const mando = leerMando(), accion = tomarAccion(), enLaPlaza = enFrases() || terminado;

    // la carroza avanza sola y espera la respuesta (sin reloj): en cada parada de la calle (A) y, aparcada delante de las vallas, en la plaza (B y C)
    const limite = parte === 'calle' ? zParada(parada) : enLaPlaza ? Z_PARQUE : z;
    if (z > limite && !terminado && parte !== 'cambio') z = Math.max(limite, z - VEL * dt);
    const aparcada = enLaPlaza && z <= Z_PARQUE + 0.001;
    carroza.position.set(0, aparcada ? 0 : Math.sin(tiempo * 4.1) * 0.012, z); carroza.rotation.z = aparcada ? 0 : Math.sin(tiempo * 2.3) * 0.008;
    // la cámara: por encima del respaldo del trono en la calle; en la plaza sube, para ver la fila de rótulos y la guirnalda; con la frase formada se acerca a la guirnalda, despacio,
    // y se desliza un poco de lado (se nota el relieve de los rótulos);
    // al final baja y mira hacia el cielo: los fuegos
    const deCerca = enFrases() && faseB === 'hecha'; tZoom = deCerca || kZoom > 0 ? tZoom + dt : 0;
    kPlaza = hacia(kPlaza, enLaPlaza ? 1 : 0, dt * 0.55); kZoom = hacia(kZoom, deCerca ? 1 : 0, dt * 1.6); kFin = hacia(kFin, terminado ? 1 : 0, dt * 0.5);
    const kp = suave(kPlaza), kz = suave(kZoom), kf = suave(kFin);
    // el plano de la frase entera, encendida en la guirnalda: tanto más lejos cuanto más larga es la frase; la cámara pasa por encima del Rey
    const lejos = Math.max(8, (largoFrase / 2 + 0.9) / Math.max(0.3825 * camara.aspect, 0.62) + 0.5) + 0.8 * (1 - suave(Math.min(1, tZoom / 2.4))), deriva = Math.sin(tZoom * 0.8) * 0.45;
    ojo.set(1.6, 6.3, z + 6.2).lerp(ojoB.set(0.6, 9, z + 5.2), kp).lerp(ojoB.set(0.3 + deriva, Y_PLAZA + Y_COLGADO + 0.3 * lejos, Z_GUIRNALDA + lejos), kz).lerp(ojoB.set(1.2, 7.5, z + 9), kf);
    mira.set(-0.2, 1.7, z - 11).lerp(miraB.set(0, 1, z - 8), kp).lerp(miraB.set(0, Y_PLAZA + Y_COLGADO + 0.5, Z_GUIRNALDA), kz).lerp(miraB.set(0, 5.4, z - 11), kf);
    camara.position.copy(ojo); camara.lookAt(mira);
    // en la calle, pantalla estrecha = campo más ancho; en la plaza el campo horizontal es fijo: la guirnalda y la fila de rótulos caben igual en todas las pantallas
    // (y se abre otra vez al final, para los fuegos)
    const campo = Math.min(108, 2 * THREE.MathUtils.radToDeg(Math.atan(THREE.MathUtils.lerp(Math.max(0.5206, 0.66 / camara.aspect), Math.max(0.3825 + 0.0865 * kf, (0.62 + 0.213 * kf) / camara.aspect), kp))));
    if (Math.abs(camara.fov - campo) > 0.01) { camara.fov = campo; camara.updateProjectionMatrix(); }
    camara.updateMatrixWorld();

    // partes B y C: los rótulos aparecen, el ejemplo, y la frase entera
    if (enFrases()) {
      if (faseB === 'llegada' && aparcada && kPlaza >= 1) repartir();
      else if (faseB === 'reparto' && PAIS.k >= 1 && PAIS.visto === PAIS.id && fila.every(r => r.modo === r.destino) && fijos.every(r => r.modo === 'colgado')) abrir();
      else if (faseB === 'subida' && !lanzando && !enVuelo && fila.every(r => r.puesto < 0 || r.modo === 'colgado')) (parte === 'formar' ? acertarB : acertarC)();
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
      // parte C: la cinta de los tres rótulos; mientras el Rey lanza, va más despacio
      if (parte === 'completar') { kCinta = hacia(kCinta, lanzando || enVuelo ? 0.3 : 1, dt * 3); cinta += VEL_CINTA * kCinta * dt; }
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
    // las luces: el cable, que cede bajo cada rótulo colgado; los rótulos; el del país, que aparece y se retira; el sitio que sigue en la guirnalda;
    // y, con la frase entera, bombillas que corren y destellos
    const bueno = erroresB >= 2 && !enDemo() ? esperado() : null, celebra = enFrases() && faseB === 'hecha';
    cargas.length = 0;
    for (const r of rotulos3d) if (r.modo === 'colgado') cargas.push({ x: r.x, p: 0.08 * r.peso });
    if (PAIS.k > 0.5) cargas.push({ x: PAIS.xv, p: 0.08 * PAIS.peso });
    if (cargas.length || habiaCargas) tenderCable(); habiaCargas = cargas.length > 0;
    for (const r of rotulos3d) if (r.modo !== 'fuera') animar(r, dt, parpadeo, apuntable(r) && r.texto === bueno);
    if (PAIS.espera > 0) { PAIS.espera -= dt; PAIS.k = Math.max(0, PAIS.k - dt * 4); }
    else { PAIS.k = hacia(PAIS.k, PAIS.meta, dt * (PAIS.meta ? 3 : 4)); if (PAIS.k > 0) PAIS.xv += (PAIS.x - PAIS.xv) * Math.min(1, dt * 5); }      // si la frase se centra otra vez, se desliza
    if (PAIS.k <= 0 && PAIS.id) { PAIS.xv = PAIS.x; PAIS.ev = PAIS.e; PAIS.peso = 0; PAIS.tPeso = -1; if (PAIS.visto !== PAIS.id) { PAIS.visto = PAIS.id; vestir(rPais, NIVEL4.paises[PAIS.id], -1); } }
    if (PAIS.k >= 1 && PAIS.tPeso < 0) PAIS.tPeso = 0;
    rPais.g.visible = rPais.charco.visible = PAIS.k > 0.01;
    if (rPais.g.visible) {
      if (PAIS.tPeso >= 0) { PAIS.tPeso += dt; PAIS.peso = resorte(PAIS.tPeso); }
      const e = PAIS.ev * Math.max(0.001, brinco(PAIS.k)), y = Y_PLAZA + Y_COLGADO - 0.06 * PAIS.peso + (celebra ? Math.max(0, Math.sin(tiempo * 9)) * 0.08 : 0), turno = celebra ? 1 + Math.floor(tiempo * 7) % 2 : 0;
      rPais.esc = e; rPais.g.position.set(PAIS.xv, y, Z_GUIRNALDA); rPais.g.scale.setScalar(e);
      if (rPais.nVisto !== rPais.nb || rPais.turnoVisto !== turno) luces(rPais, rPais.nb, turno);
      rPais.cuerpo.material.emissive.copy(rPais.cuerpo.material.color).multiplyScalar(0.35); rPais.halo.visible = true; rPais.halo.material.opacity = 0.4 + (celebra ? Math.sin(tiempo * 9) * 0.15 : 0);
      cadenas(rPais, PAIS.xv, y, e, PAIS.k > 0.9);
      rPais.charco.position.set(PAIS.xv, Y_PLAZA + 0.06, Z_GUIRNALDA + 0.35); rPais.charco.scale.set(rPais.w * e + 1.6, 1.8, 1); rPais.charco.material.opacity = 0.24 * PAIS.k;
    }
    // parte C: el sitio vacío late hasta que llega su rótulo
    const conHueco = parte === 'completar' && (faseB === 'reparto' || faseB === 'pregunta') && PAIS.k >= 1 && PAIS.visto === PAIS.id;
    huecoM.material.opacity = hacia(huecoM.material.opacity, conHueco ? 0.75 + parpadeo * 0.2 : 0, dt * 4); huecoM.visible = huecoM.material.opacity > 0.01;
    const sitio = enFrases() && faseB === 'pregunta' && (parte === 'completar' || paso < puestos.length);
    if (sitio) foco.position.x = puestos[parte === 'completar' ? huecoC : paso];
    foco.material.opacity += ((sitio ? 0.55 + parpadeo * 0.25 : 0) - foco.material.opacity) * Math.min(1, dt * 8);
    const turno = celebra || terminado ? 1 + Math.floor(tiempo * 7) % 4 : 0;
    if (turno !== correAntes) { correAntes = turno; for (let i = 0; i < N_BOMB; i++) bombillas.setColorAt(i, color.set(BOMBILLAS[(i + turno) % 4])); bombillas.instanceColor.needsUpdate = true; }
    if (celebra && (tDestello -= dt) <= 0) { tDestello = 0.3; destellos.estallar((Math.random() - 0.5) * (largoFrase + 2), Y_PLAZA + Y_CABLE + 0.9 + Math.random() * 1.6, Z_GUIRNALDA - 0.6, 18, 3.6, color.set(BOMBILLAS[Math.floor(Math.random() * 4)]), 0.75); }
    if (onda.userData.t >= 0) { const k = (onda.userData.t += dt) / 0.45; onda.scale.setScalar(0.5 + k * 3.4); onda.material.opacity = Math.max(0, 0.9 * (1 - k)); if (k >= 1) { onda.userData.t = -1; onda.visible = false; } }
    for (const f of faroles) if (f.libre && f.g.visible) {         // el farolillo suelto sube y se apaga
      f.t += dt; f.g.position.y += dt * (1.1 + f.t * 1.6); f.g.position.x += Math.sin(f.t * 3.5) * dt * 0.5; const o = Math.max(0, 1 - f.t / 1.7); f.mat.opacity = o; f.halo.material.opacity = 0.7 * o; if (o <= 0) f.g.visible = false;
    }
    // la estrella del Rey, con su estela
    if (astro.t >= 0) {
      if (astro.blanco) astro.hasta.copy(astro.blanco.punto);        // el blanco se mueve (parte C): la estrella lo sigue
      astro.t += dt; const k = Math.min(1, astro.t / astro.dura); aux.lerpVectors(astro.desde, astro.hasta, k); aux.y += astro.alto * 4 * k * (1 - k);
      estrella.position.copy(aux); estrella.material.rotation -= dt * 9;
      destellos.soltar(aux.x, aux.y, aux.z, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, oro, 0.45);
      if (k >= 1) { astro.t = -1; astro.blanco = null; estrella.visible = false; const f = astro.alLlegar; astro.alLlegar = null; f?.(); }
    }
    destellos.mover(dt, 1.4); fuegos.mover(dt, 2);
    // los niños sueltos (el público de la plaza): miran al Rey. Contentos, saltan con los brazos en alto
    for (const a of libres) {
      const n = a.n, rumbo = Math.atan2(-a.x, z - 1 - a.z) + (a.duda > 0 ? Math.sin(tiempo * 24) * 0.45 * a.duda / 0.6 : 0);
      a.y += (suelo(a.x, a.z) - a.y) * Math.min(1, dt * 14);
      if (a.duda > 0) a.duda -= dt; if (a.salta > 0) a.salta -= dt;
      const alegre = a.salta > 0 || fiesta > 0;
      a.brazo = hacia(a.brazo, alegre ? 1 : 0, dt * 5); if (a.brazo !== a.brazoVisto) { a.brazoVisto = a.brazo; for (const b of n.brazos) b.h.quaternion.slerpQuaternions(b.abajo, b.alto, suave(a.brazo)); }
      const dg = rumbo - n.caja.rotation.y; n.caja.rotation.y += Math.atan2(Math.sin(dg), Math.cos(dg)) * Math.min(1, dt * 9);
      n.caja.scale.setScalar(Math.max(0.01, suave(a.c.aparece))); n.caja.position.set(a.x - a.b.grupo.position.x, a.y - 0.16, a.z - a.b.grupo.position.z);
      n.modelo.position.y = n.y0 + (alegre ? Math.abs(Math.sin(tiempo * 7 + n.fase)) * 0.3 : 0); a.punto.set(a.x, a.y + 1.05, a.z);
    }
    // elegir el blanco con el teclado o la palanca (izquierda / derecha) y lanzar con Acción
    const lado = mando.x > 0.5 ? 1 : mando.x < -0.5 ? -1 : 0;
    if (parte === 'calle') {
      if (!listo()) elegido = null;
      else if (lado && elegido !== activo.lados[lado > 0 ? 1 : 0]) { elegido = activo.lados[lado > 0 ? 1 : 0]; ui.sonar('toque'); }
    } else if (parte === 'formar' && enDemo()) { if (!demoPulso && !lanzando && !enVuelo) elegido = null; }
    else if (enFrases()) {
      const posibles = listoB() ? fila.filter(apuntable) : [];
      if (elegido && !posibles.includes(elegido)) elegido = null;
      if (lado && lado !== ladoAntes && posibles.length) {
        const orden = posibles.map(a => ({ a, x: enPantalla(a.punto).x })).sort((p, q) => p.x - q.x), i = orden.findIndex(o => o.a === elegido);
        elegido = orden[i < 0 ? Math.floor(orden.length / 2) : THREE.MathUtils.clamp(i + lado, 0, orden.length - 1)].a; ui.sonar('toque');
      }
    } else elegido = null;
    ladoAntes = lado;
    if (accion && !enDemo()) lanzar(elegido);
    marcarAccionPosible(!!elegido && !enDemo() && !lanzando && !enVuelo && pausa <= 0);
    const rElegido = enFrases() ? elegido : null;
    marca.visible = aro.visible = !!elegido && !rElegido; marco.visible = !!rElegido;
    if (elegido && !rElegido) {
      marca.position.copy(elegido.punto); marca.position.y -= 0.35; marca.scale.setScalar(5.2 * (1 + Math.sin(tiempo * 6) * 0.1)); marca.material.opacity = 0.5;
      aro.position.set(elegido.punto.x, 0.24, elegido.punto.z); aro.scale.setScalar(1 + Math.sin(tiempo * 6) * 0.05);
    }
    if (rElegido) {                                                // el rótulo elegido: un marco dorado, detrás
      if (marco.parent !== rElegido.g) rElegido.g.add(marco);
      const s = 0.3 + Math.sin(tiempo * 6) * 0.06; marco.position.set(0, 0, -GRUESO - 0.03); marco.scale.set(rElegido.w + s, rElegido.h + s, 1);
    }

    // el gesto: el caramelo (o la estrella, en la parte B) sale de la mano a mitad del clip; entre dos lanzamientos el Rey saluda
    if (lanzando) {
      const antes = tLanzar; tLanzar += dt;
      girar(Math.atan2(lanzando.punto.x, lanzando.punto.z - (z - 1)), dt * 8);
      if (antes < 0.55 && tLanzar >= 0.55) {
        const b = lanzando, s = serie; escena.updateMatrixWorld(true); if (manoRey) manoRey.getWorldPosition(origen); else origen.set(0.4, 2.9, z - 1);
        const d = origen.distanceTo(b.punto); enVuelo = b;
        const llega = () => { enVuelo = null; if (s === serie) alLlegar(b); };
        if (enFrases()) { Object.assign(astro, { t: 0, dura: 0.5 + d * 0.035, alto: 0.7 + d * 0.05, blanco: b, alLlegar: llega }); astro.desde.copy(origen); astro.hasta.copy(b.punto); estrella.position.copy(origen); estrella.visible = true; }
        else soltarCaramelo(origen, b.punto, 0.5 + d * 0.035, 1.3 + d * 0.07, llega);
      }
      if (tLanzar > 1.25) { lanzando = null; rey.jugar('Saluer'); }
    } else if (!terminado) { girar(Math.PI, dt * 3); if (!rey.nombre) rey.jugar('Saluer'); }
    // parte C, frase completa: el Rey lanza un puñado de caramelos al público, por encima de la guirnalda; el niño que recibe uno salta
    if (tRegalo >= 0) {
      const antes = tRegalo; tRegalo += dt;
      if (antes === 0) { rey.nombre = ''; rey.jugar('Lancer', { una: true, ritmo: 1.7 }); }
      if (antes < 0.55 && tRegalo >= 0.55) {
        escena.updateMatrixWorld(true); if (manoRey) manoRey.getWorldPosition(origen); else origen.set(0.4, 2.9, z - 1);
        for (let i = 0; i < 12; i++) { const a = publico[(i * 5 + nC * 3) % publico.length]; aux2.set(a.x + (Math.random() - 0.5) * 0.5, a.y + 1.5, a.z + 0.2); soltarCaramelo(origen, aux2, 0.95 + Math.random() * 0.5, 1.5 + Math.random() * 0.9, () => { a.salta = 1.6; }); }
      }
      if (tRegalo > 1.25) { tRegalo = -1; if (!terminado) rey.jugar('Saluer'); }
    }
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

  // modo profesor y pruebas: la frase se forma (B) o se completa (C) de golpe, con cada rótulo ya colgado en su sitio
  function formarDeGolpe() {
    if (faseB === 'reparto') {
      for (const r of [...fila, ...fijos]) if (r.modo === 'nace') { r.modo = r.destino; r.t = 1; if (r.modo === 'colgado') r.tPeso = 0; }
      PAIS.espera = 0; PAIS.k = 1; PAIS.xv = PAIS.x; PAIS.ev = PAIS.e; if (PAIS.visto !== PAIS.id) { PAIS.visto = PAIS.id; vestir(rPais, NIVEL4.paises[PAIS.id], -1); } abrir();
    }
    if (parte === 'completar') {
      const r = fila.find(r => r.texto === buenaC); anchosC[huecoC] = r.w; const S = sitios(PAIS.id, anchosC, escFrase); largoFrase = S.largo; PAIS.x = S.pais; puestos = S.xs;
      for (const o of fijos) o.xm = puestos[o.puesto]; Object.assign(r, { puesto: huecoC, orden: huecoC + 1 }); if (r.farol) { r.farol.libre = true; r.farol.t = 0; } paso = 1;
    } else { const trozos = trozosDe(itemsB[nB]); for (; paso < trozos.length; paso++) { const r = fila.find(r => r.puesto < 0 && r.texto === trozos[paso]); Object.assign(r, { puesto: paso, orden: paso + 1 }); } }
    for (const r of fila) if (r.puesto >= 0) Object.assign(r, { modo: 'colgado', x: puestos[r.puesto], xm: puestos[r.puesto], y: Y_PLAZA + Y_COLGADO, y1: Y_PLAZA + Y_COLGADO, z: Z_GUIRNALDA, luz: 1, tLuz: 1, tPeso: 0, vaiven: 0, alLlegar: null });
    lanzando = enVuelo = null; astro.t = -1; astro.blanco = null; astro.alLlegar = null; estrella.visible = false; serie++; (parte === 'completar' ? acertarC : acertarB)();
  }
  const frasePedida = () => NIVEL4.frases[parte === 'formar' ? itemsB[nB] : itemsC[nC]];
  preguntar(cola[0]);
  return {
    escena, camara, actualizar,
    profe: {
      respuesta: () => parte === 'calle' && actual !== null ? NIVEL4.paises[NIVEL4.frases[actual].pais] : enFrases() && !enDemo() && (faseB === 'pregunta' || faseB === 'reparto') ? frasePedida().frase : '',
      saltar() {
        if (parte === 'cambio' || parte === 'salida') return;
        if (parte === 'fin') { salir(); return; }
        if (pausa > 0) { pausa = 0.001; return; }
        if (parte === 'calle') { if (actual !== null) { errores = Math.max(errores, 1); z = Math.min(z, zParada(parada) + 1); acertar(activo.lados[ladoBueno]); } else z = Math.min(z, zParada(parada)); }
        else if (enFrases()) {
          if (faseB === 'llegada') { z = Z_PARQUE; kPlaza = 1; }
          else if (faseB !== 'hecha') { if (!enDemo()) erroresB = Math.max(erroresB, 1); formarDeGolpe(); }
        }
      },
    },
    prueba: {
      tocar(que, enCartel = false) {
        let p3;
        if (enFrases()) {                                          // 'buena', 'mala' (en la parte C, una que se pueda apuntar) o el número del rótulo
          const quedan = fila.filter(r => r.puesto < 0), r = que === 'buena' ? quedan.find(r => r.texto === esperado()) : que === 'mala' ? quedan.find(r => r.texto !== esperado() && apuntable(r)) : fila[que];
          if (!r) return null; const p = enPantalla(r.punto); return { x: p.x, y: p.y, ok: apuntable(r) };
        }
        const b = activo.lados[que === 'buena' ? ladoBueno : que === 'mala' ? 1 - ladoBueno : que]; p3 = enCartel ? b.puntoCartel : b.punto;
        const p = enPantalla(p3); return { x: p.x, y: p.y };
      },
      avanzar(s) { tiempo += s; },
      ir(a) {                                                      // atajos de las pruebas
        if (a === 'formar' && parte === 'calle') { hechas = PARADAS; actual = null; elegido = null; pausa = 0; alAcabarPausa = null; z = Z_PLAZA; for (const b of activo.lados) b.pais = null; return pasarAB(); }
        if (a === 'ejemplo' && enDemo() && faseB !== 'hecha' && faseB !== 'llegada') formarDeGolpe();      // el ejemplo, de golpe
        if (a === 'completar' && parte === 'formar') {
          hechas = PARADAS + FRASES_B; nB = FRASES_B + 1; pausa = 0; alAcabarPausa = null; z = Z_PARQUE; kPlaza = 1; lanzando = enVuelo = null; astro.t = -1; astro.blanco = null; estrella.visible = false; serie++;
          recoger(); empezarC();
        }
      },
      estado: () => ({ parte, z, hechas, primeras, pausa, terminado, lanzando: !!lanzando, enVuelo: !!enVuelo, anim: rey.nombre,
        // parte A
        parada, meta: zParada(parada), errores, repaso: repaso.length, enRepaso, listo: listo(),
        frase: actual === null ? null : NIVEL4.frases[actual].frase, buena: actual === null ? null : NIVEL4.frases[actual].pais, ladoBueno, lados: activo.lados.map(b => b.mostrado),
        elegido: !elegido ? null : enFrases() ? fila.indexOf(elegido) : activo.lados.indexOf(elegido),
        conjuntos: conjuntos.map(c => c.parada), festejan: conjuntos.map(c => c.lados.map(b => b.festeja)),
        // parte B
        nB, faseB, paso, erroresB, largoFrase: +largoFrase.toFixed(2), listoB: listoB(), demo: enDemo(), aparcada: z <= Z_PARQUE + 0.001, kPlaza, kZoom, esperado: esperado(), items: itemsB.map(f => NIVEL4.frases[f].frase),
        fraseB: enFrases() && (parte === 'completar' ? nC < FRASES_C : nB <= FRASES_B) ? frasePedida().frase : null, paisB: enFrases() && (parte === 'completar' ? nC < FRASES_C : nB <= FRASES_B) ? frasePedida().pais : null,
        paisVisto: PAIS.k >= 1 && PAIS.visto === PAIS.id ? PAIS.id : null,
        // la guirnalda: el país y los rótulos colgados, de izquierda a derecha; cada rótulo con su sitio y su tamaño en la pantalla
        guirnalda: PAIS.k >= 1 && PAIS.visto ? [NIVEL4.paises[PAIS.visto], ...[...fila, ...fijos].filter(r => r.modo === 'colgado').sort((p, q) => p.x - q.x).map(r => r.texto)] : [],
        cartelPais: PAIS.visto && PAIS.k >= 1 ? { pais: PAIS.visto, ...cajaEnPantalla(PAIS.xv, Y_PLAZA + Y_COLGADO, Z_GUIRNALDA, rPais.w * PAIS.ev, rPais.h * PAIS.ev) } : null,
        rotulos: enFrases() ? [...fila, ...fijos].map(r => { const c = cajaEnPantalla(r.punto.x, r.punto.y, r.punto.z, r.w * r.esc, r.h * r.esc); return { texto: r.texto, puesto: r.puesto, modo: r.modo, fijo: fijos.includes(r), ok: apuntable(r), luz: +r.luz.toFixed(2), bombillas: r.nVisto, zm: +r.punto.z.toFixed(2), ...c, letra: Math.round(c.alto * 92 * U / r.h) }; }) : [],
        visibles: rotulos3d.filter(r => r.g.visible).length, encendidos: rotulos3d.filter(r => r.g.visible && r.luz > 0.5).length, brazos: libres.filter(a => a.brazo > 0.5).length,
        fila: enFrases() ? fila.map(r => r.texto) : [], trozosB: parte === 'formar' && nB <= FRASES_B ? trozosDe(itemsB[nB]) : [], libres: libres.length, estrella: astro.t >= 0, cable: +yCable(0).toFixed(3),
        mano: { ...mano, x: Math.round(mano.x), y: Math.round(mano.y) },
        // nadie en la calzada: niños sueltos que están en la calle, fuera de las aceras (tiene que ser siempre cero). En la plaza, nadie tampoco delante de las vallas del fondo
        enCalzada: libres.filter(a => a.z > Z_BORDE && Math.abs(a.x) < ANCHO).length, publico: publico.length, delante: libres.filter(a => a.z > Z_PUBLICO).length,
        // parte C
        nC, itemsC: itemsC.map(f => NIVEL4.frases[f].frase), buenaC, huecoC, fijos: fijos.map(r => r.texto), hueco: huecoM.visible ? cajaEnPantalla(huecoM.position.x, huecoM.position.y, huecoM.position.z, huecoM.scale.x, huecoM.scale.y) : null,
        faroles: faroles.filter(f => f.g.visible).length, regalo: tRegalo >= 0, caramelos: caramelos.count, saltan: publico.filter(a => a.salta > 0).length, mural: muralVisto, seguir: puedeSeguir }),
    },
  };
}
