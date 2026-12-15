// Nivel 4 — « La cabalgata » (ciudad española, noche del 5 de enero). Tres partes:
//  A. La calle: en cada parada esperan dos grupos de niños, uno bajo ESPAÑA y otro bajo FRANCIA (lados al azar);
//     el alumno lee la frase y lanza el caramelo al grupo correcto. Las frases falladas vuelven al final de la calle.
//  B. Formar la frase: la cabalgata vuelve a pasar. En cada parada unos niños cortan el paso, cada uno con una pancarta (un trozo de frase).
//     El país va delante de la frase vacía; el alumno lanza los caramelos en orden para formar la frase verdadera de ese país.
//  C. La plaza, sin error posible: cada niño que recibe un caramelo trae una frase y corre bajo la banderola de su país.
//     Al final, fuegos artificiales y las ocho frases juntas, en dos columnas.
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { renderer, asentar, cartel, texturaHalo } from './motor.js?v=17';
import { crearRey } from './personajes.js?v=17';
import { leerMando, tomarAccion, marcarAccionPosible } from './controles.js?v=17';
import * as ui from './interfaz.js?v=17';
import { NIVEL4 } from './textos.js?v=17';

const A = 'assets/';
const VEL = 1.4, ANCHO = 4.2, Z_FONDO = -106, COLORES = [0xe63946, 0xf4c65a, 0x2a9d8f, 0xfdf8ea, 0xf28482, 0x4f7cff];
const PARADAS = 8, PASO = 7.25, Z_GRUPO0 = -35.75, DELANTE = 7;        // cada parada cae entre dos farolas; la n.º 8 es la plaza
const zGrupo = k => Z_GRUPO0 - k * PASO, zParada = k => zGrupo(k) + DELANTE, Z_PLAZA = zParada(PARADAS);
const CONJUNTOS = 3, X_GRUPO = 5.6, SITIOS = [[-0.8, 0.3], [0, -0.35], [0.8, 0.15]], Y_CARTEL = 3.3, ALTO_CARTEL = 0.85;
const OTRO = { espana: 'francia', francia: 'espana' };
// parte B: cuatro paradas. Los niños esperan en la acera y, cuando la carroza se acerca, cortan el paso en media luna, cada uno con su pancarta
const FRASES_B = 4, PASO_B = 14.5, Z_B0 = -36, VER_B = 5, CORTE_B = 13, MAX_TROZOS = 5, Y_PANCARTA = 2.55;
const zB = j => Z_B0 - j * PASO_B, zConjB = j => j < FRASES_B ? zB(j) - 8.8 : Z_PLAZA - 6.5;        // el conjunto n.º 4 es el público de la plaza
const rotulo = t => t.replace(/\.$/, '').toUpperCase();
// parte C
const CORREDORES = 8, X_BANDERA = 4.5, Z_BANDERA = Z_PLAZA - 12.6, N_FUEGO = 640;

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
    return { sp, asta, a: null, texto: '', tex: null, k: 0, ver: false, usado: false, rojo: 0, punto: new THREE.Vector3() };
  });

  // ---------- parte C: las dos banderolas de la plaza y los fuegos artificiales ----------
  const banderas = ['espana', 'francia'].map((id, i) => {
    const s = i ? 1 : -1, g = new THREE.Group(), sp = cartel(NIVEL4.paises[id], { alto: 1.05 }), alto = 4.4; sp.position.y = 3.95; g.add(sp);
    for (const dx of [-1, 1]) { const p = new THREE.Mesh(geoPalo, matPalo); p.scale.y = alto / (Y_CARTEL + 0.45); p.position.set(dx * (sp.scale.x / 2 + 0.02), alto / 2, -0.05); g.add(p); }
    g.position.set(s * X_BANDERA, 0, Z_BANDERA); g.visible = false; escena.add(g);
    return { id, s, g, sitios: 0 };
  });
  const pFuego = new Float32Array(N_FUEGO * 3), cFuego = new Float32Array(N_FUEGO * 3), vFuego = new Float32Array(N_FUEGO * 3), bFuego = new Float32Array(N_FUEGO * 3), tFuego = new Float32Array(N_FUEGO);
  const geoFuego = new THREE.BufferGeometry(); geoFuego.setAttribute('position', new THREE.BufferAttribute(pFuego, 3)); geoFuego.setAttribute('color', new THREE.BufferAttribute(cFuego, 3));
  const fuegos = new THREE.Points(geoFuego, new THREE.PointsMaterial({ size: 0.75, map: texturaHalo('255,255,255', 1), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  fuegos.frustumCulled = false; fuegos.visible = false; escena.add(fuegos);
  let iFuego = 0, proximoFuego = 0;
  function cohete() {                                              // un estallido: ochenta chispas del mismo color
    const cx = (Math.random() * 2 - 1) * 14, cy = 11.5 + Math.random() * 6, cz = Z_PLAZA - 20 - Math.random() * 10; color.set(COLORES[Math.floor(Math.random() * COLORES.length)]);
    for (let j = 0; j < 80; j++) {
      const i = iFuego * 3, u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), v = 5 + Math.random() * 4;
      pFuego[i] = cx; pFuego[i + 1] = cy; pFuego[i + 2] = cz; vFuego[i] = r * Math.cos(a) * v; vFuego[i + 1] = u * v; vFuego[i + 2] = r * Math.sin(a) * v;
      bFuego[i] = color.r; bFuego[i + 1] = color.g; bFuego[i + 2] = color.b; tFuego[iFuego] = 1.4 + Math.random() * 0.7; iFuego = (iFuego + 1) % N_FUEGO;
    }
  }

  // ---------- estado del juego ----------
  const barajar = n => Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);
  const mezclar = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  let parte = 'calle', z = zParada(0) + 6.5, tiempo = 0, pausa = 0, alAcabarPausa = null, terminado = false, movido = false, fuera = false, miraY = 1.7;
  let hechas = 0, primeras = 0, ladoAnterior = -1, racha = 0, fiesta = 0;
  // parte A
  let parada = 0, errores = 0, actual = null, activo = null, enRepaso = false, serie = 0, ladoBueno = 0;
  let elegido = null, lanzando = null, enVuelo = null, tLanzar = 0, ladoAntes = 0, lluvia = 0;
  const cola = barajar(PARADAS), repaso = [];
  // parte B: un tema por parada (quién trae, cuándo, a quién escriben, la fiesta), dos de España y dos de Francia
  let nB = 0, faseB = '', paso = 0, erroresB = 0, activoB = null;
  const itemsB = (() => { const pais = mezclar([0, 0, 1, 1]); return mezclar([0, 1, 2, 3]).map((t, i) => t * 2 + pais[i]); })();
  const libres = [];                                               // niños que han salido de su grupo (coordenadas del mundo)
  // parte C
  let corredores = [], dados = 0, kBandera = 0, muralVisto = false, puedeSeguir = false;
  const avance = () => ui.contador(parte === 'plaza' ? `${dados} / ${CORREDORES}` : null);      // solo en la plaza: caramelos dados
  ui.ponerConsigna(NIVEL4.consignaB); ui.ponerGlosa(NIVEL4.glosaA); ui.pictograma(true, true); ui.sinAccion(false);

  const listo = () => parte === 'calle' && actual !== null && pausa <= 0 && activo.lados.every(b => !b.cambio && b.mostrado === b.pais && b.k >= 1);
  const listoB = () => parte === 'formar' && faseB === 'pregunta' && pausa <= 0 && pancartas.every(p => !p.a || p.usado || p.k >= 1);
  const enPantalla = (() => { const v = new THREE.Vector3(); return p => { v.copy(p).project(camara); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, delante: v.z < 1 }; }; })();
  const distancia = (p3, e) => { const p = enPantalla(p3); return p.delante ? Math.hypot(p.x - e.clientX, p.y - e.clientY) : 1e9; };
  const altoPancarta = () => THREE.MathUtils.clamp(Math.min(innerHeight * 0.09, innerWidth * 0.07), 46, 120);      // alto en pantalla de una pancarta de dos líneas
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
    if (parte === 'calle' ? !listo() : parte === 'formar' ? !listoB() || !blanco.p || blanco.p.usado : parte !== 'plaza' || blanco.dado) return;
    if (!movido) { movido = true; ui.pictograma(false); ui.despertarAudio(); }
    lanzando = blanco; tLanzar = 0; rey.nombre = ''; rey.jugar('Lancer', { una: true, ritmo: 1.7 }); ui.sonar('toque');
  }
  function chispas(punto, n, radio) { for (let j = 0; j < n; j++) { aux.set(punto.x + (Math.random() - 0.5) * radio, 0.3, punto.z + (Math.random() - 0.5) * radio); soltarCaramelo(punto, aux, 0.7 + Math.random() * 0.3, 1.4, null); } }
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

  // ----- niños sueltos (partes B y C): salen de su grupo y se mueven por la calle -----
  function tomar(n, b, c) {
    const a = { n, b, c, x: b.grupo.position.x + n.caja.position.x, z: b.grupo.position.z + n.caja.position.z, mx: 0, mz: 0, vel: 2.3 + Math.random() * 0.6,
      anda: false, vaga: false, salta: 0, duda: 0, espera: 0, punto: new THREE.Vector3(), p: null, texto: '', fx: 0, fz: 0, dado: false, frase: -1 };
    n.corredor = true; libres.push(a); return a;
  }
  function devolver(c) {                                           // los niños del conjunto vuelven a su sitio en la acera
    for (let i = libres.length - 1; i >= 0; i--) {
      const a = libres[i]; if (a.c !== c) continue;
      a.n.corredor = false; a.n.correr(false); a.n.caja.position.set(a.n.sitio[0], 0, a.n.sitio[1]); if (a.p && a.p.a === a) { a.p.a = null; a.p.ver = false; a.p.k = 0; }
      libres.splice(i, 1);
    }
    c.portadores = []; c.corta = false;
  }

  // ----- parte B: formar la frase, trozo a trozo -----
  function ponerB(c, j, suave) { devolver(c); colocar(c, j, suave, zConjB(j)); if (j < FRASES_B) formar(c, j); }
  function formar(c, j) {                                          // cada niño recibe un trozo y su sitio en la media luna de la parada j
    const f = itemsB[j], propios = NIVEL4.trozos[f].map(rotulo), ajenos = NIVEL4.trozos[f ^ 1].map(rotulo).filter(t => !propios.includes(t));     // los trozos de la frase y los de la frase del otro país
    while (propios.length + ajenos.length > MAX_TROZOS) ajenos.splice(1 + Math.floor(Math.random() * (ajenos.length - 1)), 1);              // como mucho cinco: el primero de la otra frase se queda siempre
    const t = [...propios, ...ajenos].sort((a, b) => texTrozo.get(b).w - texTrozo.get(a).w), n = t.length, lado = n >> 1;
    // las dos pancartas más anchas van a los extremos (a un lado o al otro, al azar) y, junto a la más ancha, la más estrecha: así queda aire entre todas
    const textos = n === 5 ? [t[0], t[4], t[2], t[3], t[1]] : n === 4 ? [t[0], t[3], t[2], t[1]] : [...t]; if (Math.random() < 0.5) textos.reverse();
    const fila = b => [b.ninos[0], b.ninos[2], b.ninos[1]].map(nino => [nino, b]), izq = fila(c.lados[0]), der = fila(c.lados[1]), ancho = n === 5 ? 6.4 : 6.2;
    c.portadores = textos.map((texto, i) => {                      // cada niño, en su lado de la calle
      const [nino, b] = i < lado ? izq[i] : i >= n - lado ? der[n - 1 - i] : (Math.random() < 0.5 ? izq : der)[2], a = tomar(nino, b, c), k = n > 1 ? i / (n - 1) * 2 - 1 : 0;
      a.fx = k * ancho; a.fz = zB(j) - 9.4 + 2 * k * k; a.texto = texto; return a;
    });
  }
  const paisB = () => NIVEL4.paises[NIVEL4.frases[itemsB[nB]].pais];
  const fraseB = () => NIVEL4.trozos[itemsB[nB]].map((t, i, l) => i < paso ? t : i === l.length - 1 ? '____.' : '____').join(' ');
  const esperado = () => parte === 'formar' && faseB === 'pregunta' ? rotulo(NIVEL4.trozos[itemsB[nB]][paso]) : null;
  async function pasarAB() {                                       // fundido: la cabalgata vuelve a pasar por la calle
    parte = 'cambio'; ui.ponerFrase(null); marcarAccionPosible(false); elegido = null;
    await ui.fundido(true); if (fuera) return;
    z = zB(0) + 9; conjuntos.forEach((c, i) => ponerB(c, i, false));
    ui.ponerConsigna(NIVEL4.consignaFormar); ui.ponerGlosa(NIVEL4.glosaFormar); ui.pictograma(false);
    parte = 'formar'; faseB = 'viaje'; nB = 0;
    await ui.fundido(false);
  }
  function levantar() {                                            // la carroza llega: los niños levantan sus pancartas y aparece la frase vacía, con su país
    activoB = conjuntos.find(c => c.parada === nB);
    if (!activoB) { activoB = conjuntos.reduce((a, b) => a.parada < b.parada ? a : b); ponerB(activoB, nB, false); }
    faseB = 'pregunta'; paso = 0; erroresB = 0; elegido = null; serie++;
    pancartas.forEach((p, i) => {
      const a = activoB.portadores[i]; p.a = a || null; p.ver = !!a; p.k = 0; p.usado = false; p.rojo = 0;
      if (a) { a.p = p; p.texto = a.texto; p.tex = texTrozo.get(a.texto); p.sp.material.map = p.tex.t; }
    });
    ui.ponerFrase(fraseB(), false, paisB());
  }
  function recibir(a) {                                            // el caramelo llega a un niño: ¿lleva el trozo que sigue?
    if (faseB !== 'pregunta' || !a.p || a.p.usado) return;
    if (a.texto !== esperado()) { erroresB++; a.p.rojo = 0.7; a.duda = 0.6; elegido = null; ui.decirNo(); return; }
    a.p.usado = true; a.p.ver = false; a.salta = 1.4; paso++; elegido = null; chispas(a.punto, 3, 1.2);
    if (paso < NIVEL4.trozos[itemsB[nB]].length) { ui.ponerFrase(fraseB(), false, paisB()); ui.sonar('paso'); } else acertarB();
  }
  function acertarB() {                                            // frase formada: los niños saltan y dejan pasar la carroza
    const item = NIVEL4.frases[itemsB[nB]], c = activoB;
    if (erroresB === 0) primeras++; hechas++;
    faseB = 'hecha'; fiesta = 2; elegido = null; for (const p of pancartas) p.ver = false; for (const a of c.portadores) a.salta = 2;
    ui.ponerFrase(item.frase, true, NIVEL4.paises[item.pais]); ui.ponerGlosa(null); ui.sonar('bien'); pausa = 2;
    alAcabarPausa = () => {
      nB++; ui.ponerFrase(null);
      if (nB < FRASES_B) { faseB = 'viaje'; for (const a of c.portadores) { const s = a.x > 0.3 ? 1 : a.x < -0.3 ? -1 : Math.random() < 0.5 ? 1 : -1; a.mx = s * (5.1 + Math.random() * 1.3); a.mz = a.z + (Math.random() - 0.5) * 1.5; a.anda = true; a.vaga = false; } }
      else empezarC();
    };
  }

  // ----- parte C: la plaza. Cada niño que recibe un caramelo trae una frase y va bajo su país; no hay error posible -----
  const enPlaza = a => { a.mx = (Math.random() * 2 - 1) * 4.4; a.mz = Z_PLAZA - 3.6 - Math.random() * 5.6; };      // siempre delante de la carroza
  function empezarC() {
    parte = 'plaza'; faseB = ''; elegido = null; ui.ponerFrase(null); ui.ponerConsigna(NIVEL4.consignaA); ui.ponerGlosa(NIVEL4.glosaA);
    const ultimo = conjuntos.find(c => c.parada === FRASES_B - 1) ?? conjuntos[0];                   // los niños de la última parada corren a la plaza delante de la carroza
    let publico = conjuntos.find(c => c.parada === FRASES_B);
    if (!publico) { publico = conjuntos.filter(c => c !== ultimo).reduce((a, b) => a.parada < b.parada ? a : b); ponerB(publico, FRASES_B, true); }
    for (const b of ultimo.lados) for (const n of b.ninos) if (!n.corredor) tomar(n, b, ultimo);
    for (const b of publico.lados) tomar(b.ninos[1], b, publico);
    const orden = barajar(PARADAS);
    corredores = libres.filter(a => a.c === ultimo || a.c === publico).slice(0, CORREDORES);
    corredores.forEach((a, i) => { a.frase = orden[i]; a.dado = false; a.anda = a.vaga = true; a.salta = 0; a.vel = 2 + Math.random() * 0.7; enPlaza(a); });
    for (const bd of banderas) { bd.g.visible = true; bd.sitios = 0; } kBandera = 0;
    avance();
  }
  function dar(a) {
    if (a.dado) return;
    const item = NIVEL4.frases[a.frase], bd = banderas[item.pais === 'espana' ? 0 : 1], i = bd.sitios++;
    a.dado = true; dados++; avance(); chispas(a.punto, 3, 1.2); if (elegido === a) elegido = null;
    a.salta = 99; a.espera = 0.9; a.vaga = false; a.anda = true; a.vel = 2.8; a.mx = bd.s * X_BANDERA + (i - 1.5) * 0.85; a.mz = Z_BANDERA + 1 + (i % 2) * 0.6;      // un saltito y corre bajo su banderola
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
      if (parte === 'formar' && !listoB()) return;
      let mejor = null, d0 = cerca * 0.8;
      for (const a of parte === 'plaza' ? corredores : activoB.portadores) {
        if (parte === 'plaza' ? a.dado : !a.p || a.p.usado) continue;
        const d = Math.min(distancia(a.punto, e), a.p ? distancia(a.p.punto, e) : 1e9); if (d < d0) { d0 = d; mejor = a; }
      }
      if (mejor) { elegido = mejor; lanzar(mejor); }
    }
  }
  lienzo.addEventListener('pointerdown', alTocar);
  escena.userData.soltar = () => {
    fuera = true; lienzo.removeEventListener('pointerdown', alTocar); marcarAccionPosible(false); ui.contador(null); ui.seguir(false); ui.mural(null); ui.fundido(false);
    for (const { t } of texTrozo.values()) t.dispose();
  };

  const girar = (meta, k) => { const d = meta - rey.objeto.rotation.y; rey.objeto.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); };   // por el camino más corto
  const origen = new THREE.Vector3(), aux = new THREE.Vector3(), dirCam = new THREE.Vector3(), m = new THREE.Matrix4(), e3 = new THREE.Euler(), uno = new THREE.Vector3(1, 1, 1);
  const suave = k => k * k * (3 - 2 * k);
  function actualizar(dt) {
    tiempo += dt; if (fiesta > 0) fiesta -= dt;
    if (pausa > 0) { pausa -= dt; if (pausa <= 0) { const f = alAcabarPausa; alAcabarPausa = null; f?.(); } }
    const mando = leerMando(), accion = tomarAccion();

    // la carroza avanza sola y espera la respuesta (sin reloj): en la parada (A y B) y en la plaza (C)
    const limite = parte === 'calle' ? zParada(parada) : parte === 'formar' ? (faseB === 'hecha' ? z : zB(nB)) : parte === 'plaza' ? Z_PLAZA : z;
    if (z > limite && !terminado && parte !== 'cambio') z = Math.max(limite, z - VEL * dt);
    if (parte === 'formar') for (const c of conjuntos) if (!c.corta && c.parada < FRASES_B && z <= zB(c.parada) + CORTE_B) { c.corta = true; for (const a of c.portadores) { a.mx = a.fx; a.mz = a.fz; a.anda = true; } }
    if (parte === 'formar' && faseB === 'viaje' && z <= zB(nB) + VER_B) levantar();
    carroza.position.set(0, Math.sin(tiempo * 4.1) * 0.012, z); carroza.rotation.z = Math.sin(tiempo * 2.3) * 0.008;
    miraY += ((terminado ? 4.6 : 1.7) - miraY) * Math.min(1, dt * 1.1);                              // al final la cámara sube hacia el cielo: los fuegos
    camara.position.set(1.6, 6.3, z + 6.2); camara.lookAt(-0.2, miraY, z - 11);                      // por encima del respaldo del trono
    const campo = Math.min(100, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.max(0.5206, 0.66 / camara.aspect))));      // pantalla estrecha: campo más ancho, los dos grupos caben
    if (Math.abs(camara.fov - campo) > 0.01) { camara.fov = campo; camara.updateProjectionMatrix(); }

    // los grupos: el que queda detrás de la cámara pasa tres paradas más adelante
    const parpadeo = Math.sin(tiempo * 9);
    for (const c of conjuntos) {
      if (parte === 'calle' && c.parada + CONJUNTOS <= PARADAS && z < zGrupo(c.parada) - 3) colocar(c, c.parada + CONJUNTOS, true);
      else if (parte === 'formar' && c.parada + CONJUNTOS <= FRASES_B && z < zB(c.parada) - 14.6) ponerB(c, c.parada + CONJUNTOS, true);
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
        const dx = a.mx - a.x, dz = a.mz - a.z, d = Math.hypot(dx, dz);
        if (d < 0.3) { if (a.vaga) enPlaza(a); else { a.anda = false; if (a.dado) a.salta = 0; } }
        else { a.x += dx / d * a.vel * dt; a.z += dz / d * a.vel * dt; rumbo = Math.atan2(dx, dz); corre = true; }
      }
      if (!corre) rumbo = Math.atan2(-a.x, z - 1 - a.z) + (a.duda > 0 ? Math.sin(tiempo * 24) * 0.45 * a.duda / 0.6 : 0);
      if (a.duda > 0) a.duda -= dt; if (a.salta > 0) a.salta -= dt;
      n.correr(corre); if (corre) n.mixer.update(dt * a.vel / 2.3);
      const dg = rumbo - n.caja.rotation.y; n.caja.rotation.y += Math.atan2(Math.sin(dg), Math.cos(dg)) * Math.min(1, dt * 9);
      n.caja.scale.setScalar(Math.max(0.01, suave(a.c.aparece))); n.caja.position.set(a.x - a.b.grupo.position.x, Math.abs(a.x) > ANCHO ? 0 : -0.16, a.z - a.b.grupo.position.z);
      n.modelo.position.y = n.y0 + (!corre && (a.salta > 0 || fiesta > 0) ? Math.abs(Math.sin(tiempo * 7 + n.fase)) * 0.3 : 0); a.punto.set(a.x, 1.2, a.z);
    }
    // las pancartas: el mismo tamaño en pantalla en todas las paradas (crecen mientras la carroza se acerca, para no pisarse de lejos); la que toca parpadea tras dos errores
    camara.getWorldDirection(dirCam);
    const porPunto = altoPancarta() / 250 * 2 * Math.tan(THREE.MathUtils.degToRad(camara.fov) / 2) / innerHeight, bueno = erroresB >= 2 ? esperado() : null;
    for (const p of pancartas) {
      p.k = THREE.MathUtils.clamp(p.k + (p.ver ? dt * 3.5 : -dt * 5), 0, 1); const a = p.a; p.sp.visible = p.asta.visible = !!a && p.k > 0.01; if (!p.sp.visible) continue;
      if (p.rojo > 0) p.rojo -= dt;
      const ayuda = !p.usado && a.texto === bueno, suelo = Math.abs(a.x) > ANCHO ? 0.16 : 0;
      p.punto.set(a.x + (p.rojo > 0 ? Math.sin(tiempo * 40) * 0.1 : 0), Y_PANCARTA + suelo, a.z);
      const hondo = aux.copy(p.punto).sub(camara.position).dot(dirCam), falta = Math.max(0, z - zB(Math.min(a.c.parada, FRASES_B - 1)));
      p.cerca = Math.max(0.4, (hondo + falta * dirCam.z) / hondo);                                    // 1 con la carroza parada; menos mientras llega
      const u = porPunto * hondo * p.cerca * suave(p.k) * (ayuda ? 1 + parpadeo * 0.12 : a === elegido ? 1.1 : 1);
      p.sp.position.copy(p.punto); p.sp.scale.set(p.tex.w * u, p.tex.h * u, 1); p.sp.material.color.set(p.rojo > 0 ? 0xff9a8a : 0xffffff); p.sp.material.opacity = ayuda && parpadeo < -0.3 ? 0.55 : 1;
      p.asta.position.set(a.x, 0.95 + suelo, a.z); p.asta.scale.y = Math.max(0.01, (Y_PANCARTA - 0.95) * suave(p.k));
    }
    if (parte === 'plaza' || terminado) { kBandera = Math.min(1, kBandera + dt * 2); for (const bd of banderas) bd.g.scale.y = Math.max(0.01, suave(kBandera)); }

    // elegir el blanco con el teclado o la palanca (izquierda / derecha) y lanzar con Acción
    const lado = mando.x > 0.5 ? 1 : mando.x < -0.5 ? -1 : 0;
    if (parte === 'calle') {
      if (!listo()) elegido = null;
      else if (lado && elegido !== activo.lados[lado > 0 ? 1 : 0]) { elegido = activo.lados[lado > 0 ? 1 : 0]; ui.sonar('toque'); }
    } else if (parte === 'formar' || parte === 'plaza') {
      const posibles = parte === 'plaza' ? corredores.filter(a => !a.dado) : listoB() ? activoB.portadores.filter(a => a.p && !a.p.usado) : [];
      if (elegido && !posibles.includes(elegido)) elegido = null;
      if (lado && lado !== ladoAntes && posibles.length) {
        const orden = posibles.map(a => ({ a, x: enPantalla(a.punto).x })).sort((p, q) => p.x - q.x), i = orden.findIndex(o => o.a === elegido);
        elegido = orden[i < 0 ? Math.floor(orden.length / 2) : THREE.MathUtils.clamp(i + lado, 0, orden.length - 1)].a; ui.sonar('toque');
      }
    } else elegido = null;
    ladoAntes = lado;
    if (accion) lanzar(elegido);
    marcarAccionPosible(!!elegido && !lanzando && !enVuelo && pausa <= 0);
    marca.visible = aro.visible = !!elegido;
    if (elegido) {
      const talla = parte === 'calle' ? 1 : 0.42;                  // un grupo o un niño solo
      marca.position.copy(elegido.punto); marca.position.y -= 0.35; marca.scale.setScalar(5.2 * talla * (1 + Math.sin(tiempo * 6) * 0.1)); marca.material.opacity = 0.5;
      aro.position.set(elegido.punto.x, 0.24, elegido.punto.z); aro.scale.setScalar(talla * (1 + Math.sin(tiempo * 6) * 0.05));
    }

    // el gesto: el caramelo sale de la mano a mitad del clip; entre dos lanzamientos el Rey saluda
    if (lanzando) {
      const antes = tLanzar; tLanzar += dt;
      girar(Math.atan2(lanzando.punto.x, lanzando.punto.z - (z - 1)), dt * 8);
      if (antes < 0.55 && tLanzar >= 0.55) {
        const b = lanzando, s = serie; escena.updateMatrixWorld(true); if (mano) mano.getWorldPosition(origen); else origen.set(0.4, 2.9, z - 1);
        const d = origen.distanceTo(b.punto); enVuelo = b;
        soltarCaramelo(origen, b.punto, 0.5 + d * 0.035, 1.3 + d * 0.07, () => { enVuelo = null; if (s === serie) alLlegar(b); });
      }
      if (tLanzar > 1.25) { lanzando = null; rey.jugar('Saluer'); }
    } else if (!terminado) { girar(Math.PI, dt * 3); if (!rey.nombre) rey.jugar('Saluer'); }
    rey.actualizar(dt);

    // final: lluvia de caramelos y fuegos; después, las ocho frases en dos columnas. Se sigue con Acción (un toque en la pantalla no basta: el alumno lee a su ritmo)
    if (terminado) {
      lluvia += dt * 18;
      while (lluvia >= 1) { lluvia--; aux.set((Math.random() - 0.5) * 13, 8 + Math.random() * 3, z + 1 - Math.random() * 13); soltarCaramelo(aux, new THREE.Vector3(aux.x + (Math.random() - 0.5) * 2, 0.12, aux.z), 1.5 + Math.random() * 0.6, 0, null); }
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

  preguntar(cola[0]);
  return {
    escena, camara, actualizar,
    profe: {
      respuesta: () => parte === 'calle' && actual !== null ? NIVEL4.paises[NIVEL4.frases[actual].pais] : parte === 'formar' && faseB === 'pregunta' ? NIVEL4.frases[itemsB[nB]].frase : '',
      saltar() {
        if (parte === 'cambio' || parte === 'salida') return;
        if (parte === 'fin') { salir(); return; }
        if (pausa > 0) { pausa = 0.001; return; }
        if (parte === 'calle') { if (actual !== null) { errores = Math.max(errores, 1); z = Math.min(z, zParada(parada) + 1); acertar(activo.lados[ladoBueno]); } else z = Math.min(z, zParada(parada)); }
        else if (parte === 'formar') {
          if (faseB === 'viaje') z = Math.min(z, zB(nB) + VER_B - 0.1);
          else if (faseB === 'pregunta') { erroresB = Math.max(erroresB, 1); paso = NIVEL4.trozos[itemsB[nB]].length; z = Math.min(z, zB(nB) + 1); acertarB(); }
        } else if (parte === 'plaza') { z = Z_PLAZA; const a = corredores.find(a => !a.dado); if (a) dar(a); }
      },
    },
    prueba: {
      tocar(que, enCartel = false) {
        let p3;
        if (parte === 'formar') {
          const libresB = activoB.portadores.filter(a => a.p && !a.p.usado), a = que === 'buena' ? libresB.find(a => a.texto === esperado()) : que === 'mala' ? libresB.find(a => a.texto !== esperado()) : activoB.portadores[que];
          p3 = enCartel ? a.p.punto : a.punto;
        } else if (parte === 'plaza') p3 = corredores[que].punto;
        else { const b = activo.lados[que === 'buena' ? ladoBueno : que === 'mala' ? 1 - ladoBueno : que]; p3 = enCartel ? b.puntoCartel : b.punto; }
        const p = enPantalla(p3); return { x: p.x, y: p.y };
      },
      avanzar(s) { tiempo += s; },
      ir(a) {                                                      // atajos de las pruebas
        if (a === 'formar' && parte === 'calle') { hechas = PARADAS; actual = null; elegido = null; pausa = 0; alAcabarPausa = null; for (const b of activo.lados) b.pais = null; pasarAB(); }
        if (a === 'plaza' && parte === 'formar') {
          hechas = PARADAS + FRASES_B; nB = FRASES_B; pausa = 0; alAcabarPausa = null; z = zB(FRASES_B - 1); for (const p of pancartas) { p.ver = false; p.k = 0; }
          ponerB(conjuntos[0], FRASES_B - 1, false); ponerB(conjuntos[1], FRASES_B, false); ui.ponerFrase(null); empezarC();
        }
      },
      acercar() { if (parte === 'formar' && faseB === 'viaje') z = Math.min(z, zB(nB) + VER_B + 0.4); },
      estado: () => ({ parte, z, hechas, primeras, pausa, terminado, lanzando: !!lanzando, enVuelo: !!enVuelo, anim: rey.nombre,
        // parte A
        parada, meta: zParada(parada), errores, repaso: repaso.length, enRepaso, listo: listo(),
        frase: actual === null ? null : NIVEL4.frases[actual].frase, buena: actual === null ? null : NIVEL4.frases[actual].pais, ladoBueno, lados: activo.lados.map(b => b.mostrado),
        elegido: !elegido ? null : parte === 'plaza' ? corredores.indexOf(elegido) : parte === 'formar' ? activoB.portadores.indexOf(elegido) : activo.lados.indexOf(elegido),
        conjuntos: conjuntos.map(c => c.parada), festejan: conjuntos.map(c => c.lados.map(b => b.festeja)),
        // parte B
        nB, faseB, paso, erroresB, listoB: listoB(), metaB: zB(Math.min(nB, FRASES_B - 1)), esperado: esperado(),
        fraseB: parte === 'formar' && nB < FRASES_B ? NIVEL4.frases[itemsB[nB]].frase : null, paisB: parte === 'formar' && nB < FRASES_B ? NIVEL4.frases[itemsB[nB]].pais : null,
        pancartas: pancartas.filter(p => p.a && (p.ver || p.usado)).map(p => { const e = enPantalla(p.punto), r = altoPancarta() / 250 * (p.cerca || 1); return { texto: p.texto, usado: p.usado, x: Math.round(e.x), y: Math.round(e.y), ancho: Math.round(p.tex.w * r), alto: Math.round(p.tex.h * r) }; }),
        portadores: parte === 'formar' && activoB ? activoB.portadores.map(a => a.texto) : [], trozosB: parte === 'formar' && nB < FRASES_B ? NIVEL4.trozos[itemsB[nB]].map(rotulo) : [], libres: libres.length,
        // parte C
        dados, mural: muralVisto, seguir: puedeSeguir, banderas: banderas.map(b => b.sitios),
        corredores: corredores.map(a => ({ dado: a.dado, x: +a.x.toFixed(2), z: +a.z.toFixed(2), corre: a.n.corre, pais: NIVEL4.frases[a.frase].pais })) }),
    },
  };
}
