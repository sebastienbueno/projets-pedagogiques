// Nivel 4 — « La cabalgata » (ciudad española, noche del 5 de enero). Tres partes:
//  A. La calle: en cada parada esperan dos grupos de niños, uno bajo ESPAÑA y otro bajo FRANCIA (lados al azar);
//     el alumno lee la frase y lanza el caramelo al grupo correcto. Las frases falladas vuelven al final de la calle.
//  B. Los arcos de luces: la frase tiene un hueco y lleva su país delante; el alumno lleva la carroza bajo el arco correcto.
//  C. La plaza: caramelos para los niños que corren (momento de puro juego) y lluvia de caramelos.
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { renderer, asentar, cartel, texturaHalo } from './motor.js?v=16';
import { crearRey } from './personajes.js?v=16';
import { leerMando, tomarAccion, marcarAccionPosible } from './controles.js?v=16';
import * as ui from './interfaz.js?v=16';
import { NIVEL4 } from './textos.js?v=16';

const A = 'assets/';
const VEL = 1.4, VEL_B = 1.6, ANCHO = 4.2, Z_FONDO = -106, COLORES = [0xe63946, 0xf4c65a, 0x2a9d8f, 0xfdf8ea, 0xf28482, 0x4f7cff];
const PARADAS = 8, PASO = 7.25, Z_GRUPO0 = -35.75, DELANTE = 7;        // cada parada cae entre dos farolas; la n.º 8 es la plaza
const zGrupo = k => Z_GRUPO0 - k * PASO, zParada = k => zGrupo(k) + DELANTE, Z_PLAZA = zParada(PARADAS);
const CONJUNTOS = 3, X_GRUPO = 5.6, SITIOS = [[-0.8, 0.3], [0, -0.35], [0.8, 0.15]], Y_CARTEL = 3.3, ALTO_CARTEL = 0.85;
const OTRO = { espana: 'francia', francia: 'espana' };
const ARCOS = 8, PASO_ARCO = 8, Z_ARCO0 = -26, CARRIL = ANCHO / 2, Z_INICIO_B = -13.5, ANTE_ARCO = 2.9, TRAS_ARCO = 2.6;   // parte B
const zArco = g => Z_ARCO0 - g * PASO_ARCO;
const N_BOMB = 13, Y_ARCO = 3.6, RY_ARCO = 1.9, Y_ROTULO = 4.32, ANCHO_ROTULO = 3.0, ALTO_ROTULO = ANCHO_ROTULO * 250 / 560;
const CORREDORES = 10;                                                             // parte C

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
  const plano = (ancho, largo, color, x, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, largo), new THREE.MeshLambertMaterial({ color })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, -45); escena.add(m); return m; };
  plano(60, 190, 0x2a2622, 0, -0.02); plano(ANCHO * 2, 190, 0x4a4540, 0, 0);                       // suelo y calzada
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 190), new THREE.MeshLambertMaterial({ color: 0x8d8072 })); a.position.set(s * (ANCHO + 1.7), 0.08, -45); escena.add(a); }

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
  for (let i = 0; i < 20; i++) for (const s of [-1, 1]) casas.push([s * (ANCHO + 3.4 + 3.1), 14 - i * 6.3, s < 0 ? Math.PI / 2 : -Math.PI / 2]);
  for (const s of [-1, 1]) casas.push([s * 7, Z_FONDO, 0], [s * 1.2 * 7 - s * 5, Z_FONDO, 0]);           // fondo de la plaza
  repetir(gCasa, casas, 7.4, 6.2);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) farolas.push([s * (ANCHO + 2.9), 4 - i * 14.5 - (s > 0 ? 7 : 0), s < 0 ? Math.PI / 2 : -Math.PI / 2]);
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
  const mano = gRey.scene.getObjectByName('mixamorigRightHand');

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
  const conjuntos = Array.from({ length: CONJUNTOS }, (_, c) => ({ parada: -1, aparece: 1, lados: [-1, 1].map((s, l) => {
    const grupo = new THREE.Group(); grupo.position.set(s * X_GRUPO, 0.16, 0); escena.add(grupo);
    const ninos = SITIOS.map(([dx, dz], j) => { const n = crearNino(c * 6 + l * 3 + j); n.caja.position.set(dx, 0, dz); grupo.add(n.caja); return n; });
    const poste = new THREE.Group(), carteles = {}; let ancho = 0;                      // la banderola: los dos países, uno solo visible
    for (const id of ['espana', 'francia']) { const sp = cartel(NIVEL4.paises[id], { alto: ALTO_CARTEL }); sp.position.y = Y_CARTEL; sp.visible = false; sp.userData.base = sp.scale.clone(); ancho = Math.max(ancho, sp.scale.x); poste.add(sp); carteles[id] = sp; }
    for (const dx of [-1, 1]) { const p = new THREE.Mesh(geoPalo, matPalo); p.position.set(dx * (ancho / 2 + 0.02), (Y_CARTEL + 0.45) / 2, -0.05); poste.add(p); }
    poste.position.set(s * X_GRUPO, 0.16, 0); poste.visible = false; escena.add(poste);
    return { s, grupo, ninos, poste, carteles, pais: null, mostrado: null, cambio: false, k: 0, festeja: false, duda: 0, punto: new THREE.Vector3(), puntoCartel: new THREE.Vector3() };
  }) }));
  function colocar(c, k, suave) {
    c.parada = k; c.aparece = suave ? 0 : 1; const zg = zGrupo(k);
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

  // ---------- parte B: arcos de luces sobre la calzada, uno por carril (ocultos durante la parte A) ----------
  const ORO = new THREE.Color(0xffd76a), BLANCO = new THREE.Color(0xfff3d0), ROJO = new THREE.Color(0xff4a3a), FIESTA = COLORES.map(c => new THREE.Color(c));
  const bombillas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 8, 6), new THREE.MeshBasicMaterial({ fog: false }), ARCOS * 2 * N_BOMB);
  const postes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.08, Y_ARCO, 8), new THREE.MeshLambertMaterial({ color: 0x1f5a36 }), ARCOS * 3);
  const curvaArco = new THREE.CatmullRomCurve3(Array.from({ length: 21 }, (_, j) => new THREE.Vector3(Math.cos(Math.PI * j / 20) * CARRIL, Y_ARCO + Math.sin(Math.PI * j / 20) * RY_ARCO, 0)));
  const guirnaldas = new THREE.InstancedMesh(new THREE.TubeGeometry(curvaArco, 20, 0.03, 5), postes.material, ARCOS * 2);
  const escArco = new Float32Array(ARCOS), centro = new THREE.Vector3(), o3 = new THREE.Vector3(), s3 = new THREE.Vector3(), qI = new THREE.Quaternion();
  function ponerArco(g, k) {                                       // k = 1: arco entero; k = 0: desaparecido (se encoge hacia su centro)
    const zA = zArco(g); escArco[g] = k; centro.set(0, Y_ARCO + 1, zA); s3.setScalar(Math.max(k, 1e-4));
    const pon = (malla, i, x, y) => { o3.set(x, y, zA).sub(centro).multiplyScalar(k).add(centro); malla.setMatrixAt(i, m4.compose(o3, qI, s3)); };
    [-ANCHO, 0, ANCHO].forEach((x, j) => pon(postes, g * 3 + j, x, Y_ARCO / 2));
    for (let l = 0; l < 2; l++) {
      const cx = (l ? 1 : -1) * CARRIL; pon(guirnaldas, g * 2 + l, cx, 0);
      for (let j = 0; j < N_BOMB; j++) { const a = Math.PI * (j + 0.5) / N_BOMB; pon(bombillas, (g * 2 + l) * N_BOMB + j, cx + Math.cos(a) * CARRIL, Y_ARCO + Math.sin(a) * RY_ARCO); }
    }
    postes.instanceMatrix.needsUpdate = guirnaldas.instanceMatrix.needsUpdate = bombillas.instanceMatrix.needsUpdate = true;
  }
  for (let g = 0; g < ARCOS; g++) { ponerArco(g, 1); for (let i = 0; i < 2 * N_BOMB; i++) bombillas.setColorAt(g * 2 * N_BOMB + i, i % N_BOMB % 2 ? ORO : BLANCO); }
  for (const o of [bombillas, postes, guirnaldas]) { o.frustumCulled = false; o.visible = false; escena.add(o); }
  function texturaRotulo(lineas) {                                 // rótulo de dos líneas, del mismo estilo que las banderolas
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 560; c.height = 250;
    g.fillStyle = '#0a1738'; g.strokeStyle = '#f4c65a'; g.lineWidth = 10; g.beginPath(); g.roundRect(5, 5, 550, 240, 30); g.fill(); g.stroke();
    g.font = '700 92px "Atkinson Hyperlegible", Verdana, sans-serif'; g.fillStyle = '#f4c65a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lineas.forEach((t, i) => g.fillText(t, 280, 130 + (i - (lineas.length - 1) / 2) * 104, 500));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  const texRotulo = Object.fromEntries(Object.entries(NIVEL4.etiquetas).map(([id, lineas]) => [id, texturaRotulo(lineas)]));
  const rotulos = [-1, 1].map(s => {                                // los dos rótulos del arco de la pregunta
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texRotulo.e6, depthTest: false, transparent: true, fog: false })); sp.renderOrder = 10; sp.visible = false; escena.add(sp);
    return { s, sp, id: null, k: 0, ver: false, rojo: 0, punto: new THREE.Vector3() };
  });

  // ---------- estado del juego ----------
  const barajar = n => Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);
  let parte = 'calle', z = zParada(0) + 6.5, tiempo = 0, pausa = 0, alAcabarPausa = null, terminado = false, movido = false, fuera = false;
  let hechas = 0, primeras = 0, ladoAnterior = -1, racha = 0, fiesta = 0;
  // parte A
  let parada = 0, errores = 0, actual = null, activo = null, enRepaso = false, serie = 0, ladoBueno = 0;
  let elegido = null, lanzando = null, enVuelo = null, tLanzar = 0, ladoAntes = 0, lluvia = 0;
  const cola = barajar(PARADAS), repaso = [];
  // parte B
  let arco = 0, itemB = null, faseB = '', carril = 0, xC = 0, giroC = 0, ladoB = 0, falloCarril = 0, erroresB = 0, palancaLibre = true, luces = null, finDemo = 0, encoge = -1;
  const colaB = barajar(ARCOS);
  // parte C
  let corredores = [], dados = 0;
  const avance = () => { if (parte === 'plaza') ui.contador(`${dados} / ${CORREDORES}`); };      // solo en la plaza: caramelos dados
  ui.ponerConsigna(NIVEL4.consignaB); ui.ponerGlosa(NIVEL4.glosaA); ui.pictograma(true, true); ui.sinAccion(false);

  const listo = () => parte === 'calle' && actual !== null && pausa <= 0 && activo.lados.every(b => !b.cambio && b.mostrado === b.pais && b.k >= 1);
  const enPantalla = (() => { const v = new THREE.Vector3(); return p => { v.copy(p).project(camara); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, delante: v.z < 1 }; }; })();
  const distancia = (p3, e) => { const p = enPantalla(p3); return p.delante ? Math.hypot(p.x - e.clientX, p.y - e.clientY) : 1e9; };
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
    if (!blanco || lanzando || enVuelo || terminado || pausa > 0 || (parte === 'calle' ? !listo() : parte !== 'plaza' || blanco.dado)) return;
    if (!movido) { movido = true; ui.pictograma(false); ui.despertarAudio(); }
    lanzando = blanco; tLanzar = 0; rey.nombre = ''; rey.jugar('Lancer', { una: true, ritmo: 1.7 }); ui.sonar('toque');
  }
  function chispas(punto, n, radio) { for (let j = 0; j < n; j++) { aux.set(punto.x + (Math.random() - 0.5) * radio, 0.3, punto.z + (Math.random() - 0.5) * radio); soltarCaramelo(punto, aux, 0.7 + Math.random() * 0.3, 1.4, null); } }
  function alLlegar(b) {
    if (terminado) return;
    if (parte === 'plaza') { dar(b); return; }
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

  // ----- parte B: la carroza pasa bajo el arco correcto -----
  async function pasarAB() {                                       // fundido: la cabalgata sigue por otra calle
    parte = 'cambio'; ui.ponerFrase(null); marcarAccionPosible(false); elegido = null;
    await ui.fundido(true); if (fuera) return;
    z = Z_INICIO_B; conjuntos.forEach((c, i) => colocar(c, i - 2, false));
    for (const o of [bombillas, postes, guirnaldas]) o.visible = true;
    ui.ponerConsigna(NIVEL4.consignaArcos); ui.ponerGlosa(NIVEL4.glosaArcos); ui.sinAccion(true); ui.pictograma(false);
    parte = 'arcos'; arco = 0; preguntarB();
    if (!window.__sinDemo) { ui.demo('arcos'); finDemo = performance.now() + 3000; }
    await ui.fundido(false);
  }
  function preguntarB() {
    itemB = colaB[arco]; faseB = 'pregunta'; erroresB = 0; falloCarril = 0; carril = 0; palancaLibre = false; ladoB = sortear();
    const [hueco, buena, otras] = NIVEL4.huecos[itemB], otra = otras[Math.floor(Math.random() * otras.length)], zA = zArco(arco);
    rotulos.forEach((r, l) => { r.id = l === ladoB ? buena : otra; r.sp.material.map = texRotulo[r.id]; r.ver = true; r.k = 0; r.rojo = 0; r.punto.set(r.s * CARRIL, Y_ROTULO, zA); r.sp.position.copy(r.punto); });
    ui.ponerFrase(hueco, false, NIVEL4.paises[NIVEL4.frases[itemB].pais]);
  }
  function elegirCarril(c) {
    if (carril === c) return;
    carril = c; ui.sonar('toque'); if (!movido) { movido = true; ui.despertarAudio(); }
    if (finDemo) { finDemo = 0; ui.demo(null); }
  }
  function colorear(L, apagar) {                                   // bombillas de un arco: fiesta, rojo o de vuelta a su color
    const base = (L.g * 2 + L.l) * N_BOMB;
    for (let j = 0; j < N_BOMB; j++) bombillas.setColorAt(base + j, apagar ? (j % 2 ? ORO : BLANCO) : L.rojo ? ROJO : FIESTA[(j + Math.floor(L.t * 8)) % FIESTA.length]);
    bombillas.instanceColor.needsUpdate = true;
  }
  function iluminar(g, l, rojo) { if (luces) colorear(luces, true); luces = { g, l, rojo, t: 0 }; }
  function acertarB() {
    const item = NIVEL4.frases[itemB];
    if (erroresB === 0) primeras++; hechas++;
    faseB = 'pasa'; itemB = null; rotulos[1 - ladoB].ver = false; iluminar(arco, ladoB, false); fiesta = 2.5;
    ui.ponerFrase(item.frase, true, NIVEL4.paises[item.pais]); ui.ponerGlosa(null); ui.sonar('bien'); pausa = 2; alAcabarPausa = null;
  }

  // ----- parte C: caramelos para los niños que corren por la plaza -----
  const nuevaMeta = r => { r.mx = (Math.random() * 2 - 1) * 6.2; r.mz = Z_PLAZA - 3.4 - Math.random() * 8; };      // siempre delante de la carroza
  function empezarC() {
    parte = 'plaza'; faseB = ''; carril = 0; elegido = null; ui.ponerFrase(null); ui.ponerConsigna(NIVEL4.consignaA); ui.ponerGlosa(NIVEL4.glosaA); ui.sinAccion(false);
    const orden = [...conjuntos].sort((a, b) => b.parada - a.parada);         // el más lejano primero: paradas 9, 8 y 7
    orden.forEach((c, i) => { if (c.parada !== PARADAS + 1 - i) colocar(c, PARADAS + 1 - i, false); });
    corredores = [...orden[1].lados, ...orden[0].lados].flatMap(b => b.ninos.map(n => ({ n, b }))).slice(0, CORREDORES).map(({ n, b }) => {
      const r = { n, b, x: b.grupo.position.x + n.caja.position.x, z: b.grupo.position.z + n.caja.position.z, mx: 0, mz: 0, vel: 2 + Math.random() * 0.7, dado: false, punto: new THREE.Vector3() };
      n.corredor = true; nuevaMeta(r); return r;
    });
    avance();
  }
  function dar(r) {
    if (r.dado) return;
    r.dado = true; dados++; avance(); chispas(r.punto, 3, 1.2); fiesta = 1.2; ui.sonar('bien'); if (elegido === r) elegido = null;
    if (dados === CORREDORES) { ui.ponerGlosa(null); pausa = 1.4; alAcabarPausa = final; }
  }
  function final() {
    parte = 'fin'; terminado = true; tiempo = 0; elegido = null; ui.ponerFrase(null); ui.modoCine(true); ui.sonar('estrella'); marcarAccionPosible(false); rey.jugar('Saluer');
    for (const c of conjuntos) for (const b of c.lados) { b.festeja = true; b.pais = null; }
  }

  // tocar o hacer clic: un grupo o su banderola (A), un rótulo de arco (B), un niño que corre (C)
  const lienzo = renderer.domElement;
  function alTocar(e) {
    const cerca = Math.max(110, innerHeight * 0.2);
    if (parte === 'calle') {
      if (!listo()) return;
      const d = activo.lados.map(b => Math.min(distancia(b.punto, e), distancia(b.puntoCartel, e))), l = d[0] < d[1] ? 0 : 1;
      if (d[l] < cerca && d[1 - l] - d[l] > 24) { elegido = activo.lados[l]; lanzar(elegido); }
    } else if (parte === 'arcos') {
      if (faseB !== 'pregunta' || rotulos.some(r => r.k < 1)) return;
      const d = rotulos.map(r => distancia(r.punto, e)), l = d[0] < d[1] ? 0 : 1;
      if (d[l] < cerca * 1.3) elegirCarril(l ? 1 : -1);
    } else if (parte === 'plaza') {
      let mejor = null, d0 = cerca * 0.8;
      for (const r of corredores) { if (r.dado) continue; const d = distancia(r.punto, e); if (d < d0) { d0 = d; mejor = r; } }
      if (mejor) { elegido = mejor; lanzar(mejor); }
    }
  }
  lienzo.addEventListener('pointerdown', alTocar);
  escena.userData.soltar = () => { fuera = true; lienzo.removeEventListener('pointerdown', alTocar); marcarAccionPosible(false); ui.demo(null); ui.contador(null); ui.fundido(false); };

  const girar = (meta, k) => { const d = meta - rey.objeto.rotation.y; rey.objeto.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); };   // por el camino más corto
  const origen = new THREE.Vector3(), aux = new THREE.Vector3(), aux2 = new THREE.Vector3(), m = new THREE.Matrix4(), e3 = new THREE.Euler(), uno = new THREE.Vector3(1, 1, 1);
  const suave = k => k * k * (3 - 2 * k);
  function actualizar(dt) {
    tiempo += dt; if (fiesta > 0) fiesta -= dt;
    if (pausa > 0) { pausa -= dt; if (pausa <= 0) { const f = alAcabarPausa; alAcabarPausa = null; f?.(); } }
    if (finDemo && performance.now() > finDemo) { finDemo = 0; ui.demo(null); }
    const mando = leerMando();

    // la carroza avanza sola y espera la respuesta (sin reloj): en la parada (A), ante el arco (B), en la plaza (C)
    let limite = z, vel = VEL;
    if (parte === 'calle') limite = zParada(parada);
    else if (parte === 'plaza') limite = Z_PLAZA;
    else if (parte === 'arcos') {
      const zA = zArco(Math.min(arco, ARCOS - 1)), tope = zA + ANTE_ARCO, enCarril = carril !== 0 && Math.abs(xC - carril * CARRIL) < 0.25;
      vel = VEL_B; limite = faseB === 'pasa' ? zA - TRAS_ARCO - 1 : arco < ARCOS ? zArco(arco) + ANTE_ARCO : Z_PLAZA;
      if (Math.abs(mando.x) < 0.3) palancaLibre = true;
      if (faseB === 'pregunta' && palancaLibre && Math.abs(mando.x) > 0.5 && rotulos.every(r => r.k >= 1)) elegirCarril(mando.x > 0 ? 1 : -1);
      if (faseB === 'pregunta' && z <= tope + 0.02 && enCarril) {
        if (carril === (ladoB ? 1 : -1)) acertarB();                                            // pasa bajo el arco
        else if (falloCarril !== carril) { falloCarril = carril; erroresB++; rotulos[1 - ladoB].rojo = 1.2; iluminar(arco, 1 - ladoB, true); ui.decirNo(); }      // el arco no deja pasar
      }
      if (faseB === 'pasa' && encoge < 0 && escArco[arco] === 1 && z < zA - 0.2) { encoge = arco; rotulos[ladoB].ver = false; chispas(aux2.set(xC, Y_ARCO + RY_ARCO, zA), 8, 3.2); }     // el Rey ya pasó: el arco se deshace en caramelos
      if (faseB === 'pasa' && z < zA - TRAS_ARCO) { faseB = 'libre'; rotulos[ladoB].ver = false; if (escArco[arco] > 0) { ponerArco(arco, 0); encoge = -1; } arco++; }
      if (faseB === 'libre' && pausa <= 0) { if (arco < ARCOS) preguntarB(); else empezarC(); }
    }
    if (z > limite && !terminado && parte !== 'cambio') z = Math.max(limite, z - vel * dt);
    const xAntes = xC; if (faseB !== 'pasa') xC += THREE.MathUtils.clamp(carril * CARRIL - xC, -3.2 * dt, 3.2 * dt);
    giroC += (-(xC - xAntes) / Math.max(dt, 1e-3) * 0.055 - giroC) * Math.min(1, dt * 6);
    carroza.position.set(xC, Math.sin(tiempo * 4.1) * 0.012, z); carroza.rotation.z = Math.sin(tiempo * 2.3) * 0.008; carroza.rotation.y = giroC;
    camara.position.set(1.6 + xC * 0.55, 6.3, z + 6.2); camara.lookAt(-0.2 + xC * 0.55, 1.7, z - 11);       // por encima del respaldo del trono
    const campo = Math.min(100, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.max(0.5206, 0.66 / camara.aspect))));      // pantalla estrecha: campo más ancho, los dos grupos caben
    if (Math.abs(camara.fov - campo) > 0.01) { camara.fov = campo; camara.updateProjectionMatrix(); }

    // los grupos: el que queda detrás de la cámara pasa tres paradas más adelante
    const parpadeo = Math.sin(tiempo * 9), ultima = parte === 'calle' ? PARADAS : parte === 'arcos' ? PARADAS + 1 : -99;
    for (const c of conjuntos) {
      if (c.parada + CONJUNTOS <= ultima && z < zGrupo(c.parada) - 3) colocar(c, c.parada + CONJUNTOS, true);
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
          n.caja.rotation.y = Math.atan2(xC - b.grupo.position.x - n.caja.position.x, z - 1 - b.grupo.position.z - n.caja.position.z)      // miran al Rey
            + (b.duda > 0 ? Math.sin(tiempo * 24) * 0.45 * b.duda / 0.6 : 0);                                                     // « no »
        }
      }
    }
    // los rótulos del arco y sus bombillas
    for (const r of rotulos) {
      r.k = THREE.MathUtils.clamp(r.k + (r.ver ? dt * 3.5 : -dt * 5), 0, 1); r.sp.visible = r.k > 0.01; if (r.rojo > 0) r.rojo -= dt;
      const e = suave(r.k) * (faseB === 'pregunta' && carril === r.s ? 1.1 : 1);
      r.sp.scale.set(ANCHO_ROTULO * e, ALTO_ROTULO * e, 1); r.sp.position.x = r.punto.x + (r.rojo > 0 ? Math.sin(tiempo * 40) * 0.1 : 0); r.sp.material.color.set(r.rojo > 0 ? 0xff9a8a : 0xffffff);
    }
    if (encoge >= 0) { const k = Math.max(0, escArco[encoge] - dt * 3); ponerArco(encoge, k); if (k === 0) encoge = -1; }
    if (luces) { luces.t += dt; const fin = luces.t > (luces.rojo ? 1.2 : 3.4); colorear(luces, fin); if (fin) luces = null; }
    // los niños que corren: el que va a recibir el caramelo se para y mira al Rey
    for (const r of corredores) {
      const n = r.n, quieto = r.dado || r === lanzando || r === enVuelo; let rumbo;
      if (quieto) { n.correr(false); rumbo = Math.atan2(-r.x, z - 1 - r.z); }
      else {
        const dx = r.mx - r.x, dz = r.mz - r.z, d = Math.hypot(dx, dz);
        if (d < 0.3) nuevaMeta(r); else { r.x += dx / d * r.vel * dt; r.z += dz / d * r.vel * dt; }
        rumbo = Math.atan2(dx, dz); n.correr(true); n.mixer.update(dt * r.vel / 2.3);
      }
      const dg = rumbo - n.caja.rotation.y; n.caja.rotation.y += Math.atan2(Math.sin(dg), Math.cos(dg)) * Math.min(1, dt * 9);
      n.caja.scale.setScalar(1); n.caja.position.set(r.x - r.b.grupo.position.x, Math.abs(r.x) > ANCHO ? 0 : -0.16, r.z - r.b.grupo.position.z);
      n.modelo.position.y = n.y0 + (r.dado ? Math.abs(Math.sin(tiempo * 7 + n.fase)) * 0.3 : 0); r.punto.set(r.x, 1.2, r.z);
    }

    // elegir el blanco con el teclado o la palanca (izquierda / derecha) y lanzar con Acción
    const lado = mando.x > 0.5 ? 1 : mando.x < -0.5 ? -1 : 0;
    if (parte === 'calle') {
      if (!listo()) elegido = null;
      else if (lado && elegido !== activo.lados[lado > 0 ? 1 : 0]) { elegido = activo.lados[lado > 0 ? 1 : 0]; ui.sonar('toque'); }
    } else if (parte === 'plaza') {
      if (elegido?.dado) elegido = null;
      const libres = corredores.filter(r => !r.dado).map(r => ({ r, x: enPantalla(r.punto).x })).sort((a, b) => a.x - b.x);
      if (lado && lado !== ladoAntes && libres.length) { const i = libres.findIndex(o => o.r === elegido); elegido = libres[i < 0 ? Math.floor(libres.length / 2) : THREE.MathUtils.clamp(i + lado, 0, libres.length - 1)].r; ui.sonar('toque'); }
    } else elegido = null;
    ladoAntes = lado;
    if (tomarAccion()) lanzar(elegido);
    marcarAccionPosible(!!elegido && !lanzando && !enVuelo && pausa <= 0);
    marca.visible = aro.visible = !!elegido;
    if (elegido) {
      const talla = parte === 'plaza' ? 0.42 : 1;                  // un niño solo o un grupo
      marca.position.copy(elegido.punto); marca.position.y -= 0.35; marca.scale.setScalar(5.2 * talla * (1 + Math.sin(tiempo * 6) * 0.1)); marca.material.opacity = 0.5;
      aro.position.set(elegido.punto.x, 0.24, elegido.punto.z); aro.scale.setScalar(talla * (1 + Math.sin(tiempo * 6) * 0.05));
    }

    // el gesto: el caramelo sale de la mano a mitad del clip; entre dos lanzamientos el Rey saluda
    if (lanzando) {
      const antes = tLanzar; tLanzar += dt;
      girar(Math.atan2(lanzando.punto.x - xC, lanzando.punto.z - (z - 1)), dt * 8);
      if (antes < 0.55 && tLanzar >= 0.55) {
        const b = lanzando, s = serie; escena.updateMatrixWorld(true); if (mano) mano.getWorldPosition(origen); else origen.set(0.4, 2.9, z - 1);
        const d = origen.distanceTo(b.punto); enVuelo = b;
        soltarCaramelo(origen, b.punto, 0.5 + d * 0.035, 1.3 + d * 0.07, () => { enVuelo = null; if (s === serie) alLlegar(b); });
      }
      if (tLanzar > 1.25) { lanzando = null; rey.jugar('Saluer'); }
    } else if (!terminado) { girar(Math.PI, dt * 3); if (!rey.nombre) rey.jugar('Saluer'); }
    rey.actualizar(dt);

    // final: lluvia de caramelos
    if (terminado) {
      lluvia += dt * 26;
      while (lluvia >= 1) { lluvia--; aux.set((Math.random() - 0.5) * 13, 8 + Math.random() * 3, z + 1 - Math.random() * 13); soltarCaramelo(aux, new THREE.Vector3(aux.x + (Math.random() - 0.5) * 2, 0.12, aux.z), 1.5 + Math.random() * 0.6, 0, null); }
      if (tiempo > 6 && parte === 'fin') { parte = 'salida'; alTerminar({ primeras, total: PARADAS + ARCOS }); }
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

  preguntar(cola[0]);
  const respuestaB = () => NIVEL4.etiquetas[NIVEL4.huecos[itemB][1]].join(' ');
  return {
    escena, camara, actualizar,
    profe: {
      respuesta: () => parte === 'calle' && actual !== null ? NIVEL4.paises[NIVEL4.frases[actual].pais] : parte === 'arcos' && itemB !== null ? respuestaB() : '',
      saltar() {
        if (terminado || parte === 'cambio') return;
        if (pausa > 0) { pausa = 0.001; if (parte === 'arcos' && faseB === 'pasa') z = Math.min(z, zArco(arco) - TRAS_ARCO - 0.01); return; }
        if (parte === 'calle') { if (actual !== null) { errores = Math.max(errores, 1); z = Math.min(z, zParada(parada) + 1); acertar(activo.lados[ladoBueno]); } else z = Math.min(z, zParada(parada)); }
        else if (parte === 'arcos') {
          if (faseB === 'pregunta') { erroresB = Math.max(erroresB, 1); carril = ladoB ? 1 : -1; xC = carril * CARRIL; z = Math.min(z, zArco(arco) + ANTE_ARCO); }
          else z = Math.min(z, zArco(Math.min(arco, ARCOS - 1)) - TRAS_ARCO - 0.01);
        } else if (parte === 'plaza') { z = Z_PLAZA; const r = corredores.find(r => !r.dado); if (r) dar(r); }
      },
    },
    prueba: {
      tocar(que, enCartel = false) {
        let p3;
        if (parte === 'arcos') p3 = rotulos[que === 'buena' ? ladoB : que === 'mala' ? 1 - ladoB : que].punto;
        else if (parte === 'plaza') p3 = corredores[que].punto;
        else { const b = activo.lados[que === 'buena' ? ladoBueno : que === 'mala' ? 1 - ladoBueno : que]; p3 = enCartel ? b.puntoCartel : b.punto; }
        const p = enPantalla(p3); return { x: p.x, y: p.y };
      },
      avanzar(s) { tiempo += s; },
      ir(a) {                                                      // atajos de las pruebas
        if (a === 'arcos' && parte === 'calle') { hechas = PARADAS; actual = null; elegido = null; pausa = 0; alAcabarPausa = null; for (const b of activo.lados) b.pais = null; pasarAB(); }
        if (a === 'plaza' && parte === 'arcos') { hechas = PARADAS + ARCOS; arco = ARCOS; itemB = null; faseB = 'libre'; pausa = 0; carril = 0; z = zArco(ARCOS - 1) - 3; for (const r of rotulos) r.ver = false; for (let g = 0; g < ARCOS; g++) ponerArco(g, 0); }
      },
      acercar() { if (parte === 'arcos' && faseB === 'pregunta') z = Math.min(z, zArco(arco) + ANTE_ARCO + 1.5); },
      estado: () => ({ parte, z, hechas, primeras, pausa, terminado, lanzando: !!lanzando, enVuelo: !!enVuelo, anim: rey.nombre,
        // parte A
        parada, meta: zParada(parada), errores, repaso: repaso.length, enRepaso, listo: listo(),
        frase: actual === null ? null : NIVEL4.frases[actual].frase, buena: actual === null ? null : NIVEL4.frases[actual].pais, ladoBueno, lados: activo.lados.map(b => b.mostrado),
        elegido: !elegido ? null : parte === 'plaza' ? corredores.indexOf(elegido) : activo.lados.indexOf(elegido), conjuntos: conjuntos.map(c => c.parada), festejan: conjuntos.map(c => c.lados.map(b => b.festeja)),
        // parte B
        arco, faseB, carril, xC, ladoB, erroresB, tope: zArco(Math.min(arco, ARCOS - 1)) + ANTE_ARCO, listoB: faseB === 'pregunta' && rotulos.every(r => r.k >= 1),
        hueco: itemB === null ? null : NIVEL4.huecos[itemB][0], pais: itemB === null ? null : NIVEL4.frases[itemB].pais, respuesta: itemB === null ? null : respuestaB(), rotulos: rotulos.map(r => r.ver ? r.id : null),
        // parte C
        dados, corredores: corredores.map(r => ({ dado: r.dado, x: +r.x.toFixed(2), z: +r.z.toFixed(2), corre: r.n.corre })) }),
    },
  };
}
