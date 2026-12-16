// Nivel 3 — « Belén » (alba). El decorado sale de un Gaussian splat, precalculado en imágenes; solo existe visto de frente.
import * as THREE from 'three';
import { renderer, asentar, cartel, texturaHalo } from './motor.js?v=24';
import { crearRey } from './personajes.js?v=24';
import { leerMando, tomarAccion, marcarAccionPosible } from './controles.js?v=24';
import * as ui from './interfaz.js?v=24';
import { REYES, IDS, NIVEL2, NIVEL3 } from './textos.js?v=24';
import { texturaEstrella } from './desierto.js?v=24';

const A = 'assets/';
const VEL = 3.9, Z_DELANTE = 4.9, Z_FONDO = -2.9;
// Tres planos, de delante al fondo: los Reyes llegan (y los regalos esperan) en primer plano, sus lugares están en el
// centro del patio y la Sagrada Familia al fondo, delante del establo. El medio del patio queda libre.
const MARCAS = { izquierda: [-3.0, 0.5], derecha: [3.0, 0.5], delante: [0, 2.9] };      // vistas desde la cámara
const SALIDA = [-2.4, 0, 2.4], Z_SALIDA = 4.5, FILA_REGALOS = [-2.4, 0, 2.4], Z_REGALOS = 4.2;
const Z_VERBOS = 4.5;          // fila de los carteles del verbo (parte C): delante de todo
const CAMARA = { pos: [0, 4.9, 9.4], rx: -0.4 };          // fija y alta: se ve todo el patio en profundidad
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const barajar = l => [...l].sort(() => Math.random() - 0.5);
// Al azar, pero nada queda justo delante de su respuesta: el elemento i nunca acaba en el sitio i.
const desordenar = l => { let r; do r = barajar(l); while (r.some((v, i) => v === l[i])); return r; };

function cieloAlba() {       // rellena los huecos del splat con los colores de su propio cielo
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), d = g.createLinearGradient(0, 0, 0, 256);
  d.addColorStop(0, '#1d4f9c'); d.addColorStop(0.3, '#3f78c4'); d.addColorStop(0.44, '#b98fb4'); d.addColorStop(0.5, '#f0b48e'); d.addColorStop(0.56, '#b9a2b8'); d.addColorStop(1, '#6f5a52');
  g.fillStyle = d; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; return t;
}

export async function crear({ heroe: idHeroe, cargador, alTerminar }) {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(55, 1, 0.3, 300);
  const [plano, relieve, texBorde, texVista, gEstablo, gPesebre, gMaria, gCofre, gCopa, gFrasco, ...gReyes] = await Promise.all([
    fetch(A + 'belen/belen_plano.json').then(r => r.json()), fetch(A + 'belen/belen_relieve.json').then(r => r.json()),
    cargador.textura(A + 'belen/belen_borde.webp'), cargador.textura(A + 'belen/belen_vista.webp'),
    ...['objetos/establo', 'objetos/pesebre', 'personajes/maria_con_el_nino', 'objetos/cofre_oro', 'objetos/copa_incienso', 'objetos/frasco_mirra', ...IDS.map(id => 'personajes/' + id)]
      .map(n => cargador.glb(A + n + '.glb'))]);

  // ---------- decorado ----------
  // El splat de World Labs era demasiado pesado para la tableta (5 imágenes por segundo). Se usa precalculado
  // (outils/belen-horneado.mjs): la imagen de referencia del decorado, proyectada sobre el relieve del splat, y por
  // debajo una imagen más ancha y borrosa del propio splat, que rellena los bordes.
  const sobra = (x, y, z, e) => (z > 4.9 && y > 0.3) || (z > -2.4 && z <= 4.9 && Math.abs(x) < 4.6 && y > 0.35 && y < 5) || (z > 2 && y >= 4) || (z > 0.5 && y > 0.3 && e > 0.06);
  const decorado = [];
  // soloLejos: sin el relieve del patio (suelo plano y lo demás a distancia fija). corte: no se dibujan los triángulos
  // que unirían un muro con lo lejano; por ese hueco se ve la capa « soloLejos » de debajo, en vez de una imagen estirada.
  function capa(tex, { gx, gy, camara: c, prof }, orden, { soloLejos = false, corte = false } = {}) {
    const LEJOS = 30, cr = Math.cos(c.rotX), sr = Math.sin(c.rotX), pos = new Float32Array(gx * gy * 3), uv = new Float32Array(gx * gy * 2), dd = new Float32Array(gx * gy), ind = [];
    for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) {
      const k = j * gx + i, u = (i + 0.5) / gx, v = (j + 0.5) / gy, nx = (2 * u - 1) * c.tanH, ny = (1 - 2 * v) * c.tanV, baja = ny * cr + sr;
      let d = prof[k]; if (soloLejos) { d = LEJOS / Math.hypot(nx, ny, 1); if (baja < -1e-3) d = Math.min(d, c.pos[1] / -baja); }
      dd[k] = d; const x = nx * d, y = ny * d;
      pos.set([c.pos[0] + x, c.pos[1] + y * cr + d * sr, c.pos[2] + y * sr - d * cr], k * 3); uv.set([u, 1 - v], k * 2);
      if (i && j) { const a = [dd[k - gx - 1], dd[k - 1], dd[k - gx], d]; if (!corte || Math.max(...a) < Math.min(...a) * 1.5) ind.push(k - gx - 1, k - 1, k - gx, k - gx, k - 1, k); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ind);
    tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    // se dibuja antes que todo lo demás y sin profundidad: es un fondo, los personajes y objetos van siempre encima
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, fog: false, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    m.renderOrder = orden; m.frustumCulled = false; escena.add(m); decorado.push(m);
  }
  capa(texBorde, relieve.borde, -20); capa(texVista, relieve.vista, -15, { soloLejos: true }); capa(texVista, relieve.vista, -10, { corte: true });
  escena.background = cieloAlba();
  escena.userData.soltar = () => { marcarAccionPosible(false); };

  const tierra = new THREE.Mesh(new THREE.CircleGeometry(60, 40), new THREE.MeshBasicMaterial({ color: 0x5f3f2a }));
  tierra.rotation.x = -Math.PI / 2; tierra.position.y = -0.06; tierra.renderOrder = -30; tierra.material.depthWrite = false; escena.add(tierra);
  escena.add(new THREE.HemisphereLight(0xcfdcff, 0x9a6a48, 2.1));
  const sol = new THREE.DirectionalLight(0xffd9b0, 1.9); sol.position.set(-3, 5, 7); escena.add(sol);
  const sombra = texturaHalo();
  // viñeta: oscurece las esquinas, donde el decorado se acaba, y lleva la mirada al centro del patio
  const cV = document.createElement('canvas'); cV.width = cV.height = 256; const gV = cV.getContext('2d'), dV = gV.createRadialGradient(128, 128, 74, 128, 128, 181);
  dV.addColorStop(0, 'rgba(6,10,28,0)'); dV.addColorStop(0.55, 'rgba(6,10,28,0.22)'); dV.addColorStop(1, 'rgba(6,10,28,0.8)'); gV.fillStyle = dV; gV.fillRect(0, 0, 256, 256);
  const vineta = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cV), transparent: true, depthTest: false, depthWrite: false, fog: false }));
  vineta.position.z = -1; vineta.renderOrder = 20; vineta.frustumCulled = false; camara.add(vineta); escena.add(camara);

  const hueco = plano.hueco_para_el_establo.centro_xz;
  const establo = asentar(gEstablo.scene, 3.1); establo.position.set(hueco[0], 0, hueco[1]); escena.add(establo);
  const cajaEstablo = new THREE.Box3().setFromObject(establo), frenteEstablo = cajaEstablo.max.z;
  // María con el Niño, sentada, y el pesebre: delante del establo y no dentro, más grandes que antes y con un halo de luz
  const SAGRADA = { x: 0.1, z: frenteEstablo + 0.45 };
  const pesebre = asentar(gPesebre.scene, 0.85); pesebre.position.set(1.15, 0, SAGRADA.z - 0.05); pesebre.rotation.y = -0.25; escena.add(pesebre);
  const maria = asentar(gMaria.scene, 1.85); maria.position.set(-0.45, 0, SAGRADA.z); maria.rotation.y = 0.15; escena.add(maria);
  maria.traverse(o => { if (o.material?.map) { o.material.emissive = new THREE.Color(0xffffff); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = 0.3; } });
  const halo = (color, fuerza) => new THREE.SpriteMaterial({ map: texturaHalo(color, fuerza), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const luzSagrada = new THREE.Sprite(halo('255,214,140', 0.75)); luzSagrada.scale.setScalar(4.2); luzSagrada.position.set(SAGRADA.x, 1.2, SAGRADA.z - 0.45); escena.add(luzSagrada);
  const sueloSagrado = new THREE.Mesh(new THREE.CircleGeometry(1.9, 32), new THREE.MeshBasicMaterial({ map: texturaHalo('255,214,140', 0.55), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sueloSagrado.rotation.x = -Math.PI / 2; sueloSagrado.position.set(SAGRADA.x, 0.02, SAGRADA.z + 0.3); escena.add(sueloSagrado);

  const obstaculos = plano['palmeras_del_splat_colision_cilindro_radio_0.35'].map(([x, z]) => ({ x, z, r: 0.35 })).filter(o => !sobra(o.x, 1, o.z, 0));
  const zona = plano.zona_jugable_xz;
  function empujar(p, radio) {
    const quietos = IDS.map(id => reyes[id]).filter(r => r !== activo && r.estado === 'colocado').map(r => ({ x: r.x, z: r.z, r: 0.4 }));     // los Reyes ya colocados no se atraviesan
    for (const o of [...obstaculos, ...quietos]) {
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + radio; if (d >= m || d < 1e-4) continue;
      // se sale por el borde y además se resbala hacia un lado: de frente contra un Rey, no se queda atascado detrás
      const nx = dx / d, nz = dz / d, lado = Math.abs(dx) > 0.05 ? Math.sign(dx) : (o.x >= 0 ? -1 : 1), s = (Math.sign(nz) || 1) === lado ? 1 : -1, hundido = m - d;
      p.x = o.x + nx * m + s * nz * hundido; p.z = o.z + nz * m - s * nx * hundido;
    }
    p.z = Math.min(Z_DELANTE, Math.max(Z_FONDO, p.z));
    if (Math.abs(p.x) < cajaEstablo.max.x + 0.5) p.z = Math.max(p.z, SAGRADA.z + 1.0);           // ni en el establo ni encima de María y los regalos
    const ancho = p.z < 0.75 ? 4.9 - radio : zona.x_max - radio;
    if (p.z < 0.75 && Math.abs(p.x) > ancho && p.z > 0.2) { if (Math.abs(p.x) - ancho < 0.75 - p.z) p.x = Math.sign(p.x) * ancho; else p.z = 0.75; }   // esquina del muro
    else p.x = Math.min(ancho, Math.max(-ancho, p.x));
  }

  // marcas luminosas delante del establo
  const marcas = {};
  for (const [lado, [x, z]] of Object.entries(MARCAS)) {
    const aro = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.05, 40), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false }));
    aro.rotation.x = -Math.PI / 2; aro.position.set(x, 0.3, z); aro.renderOrder = 5; escena.add(aro);
    const luz = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), new THREE.MeshBasicMaterial({ map: texturaHalo('255,224,138', 0.6), transparent: true, depthWrite: false }));
    luz.rotation.x = -Math.PI / 2; luz.position.set(x, 0.28, z); luz.renderOrder = 4; escena.add(luz);
    marcas[lado] = { lado, x, z, aro, luz, rey: null, ayuda: null };
  }

  // Los tres regalos (parte B), en primer plano sobre cojines, cada uno con una etiqueta pequeña. Ninguno queda justo
  // delante del Rey que lo lleva: el de la izquierda no es el de Melchor, el del centro no es el de Gaspar...
  const regalos = {}, modelosRegalo = { cofre: [gCofre, 0.6], copa: [gCopa, 0.55], frasco: [gFrasco, 0.62] };
  const deCadaLado = ['izquierda', 'delante', 'derecha'].map(l => NIVEL3.entregas.find(e => e.rey === NIVEL3.lugares.find(x => x.lado === l).rey).regalo);
  desordenar(deCadaLado).forEach((id, i) => {
    const [g, alto] = modelosRegalo[id], o = asentar(g.scene, alto), x = FILA_REGALOS[i], z = Z_REGALOS;
    o.position.set(x, 0.12, z); o.visible = false; escena.add(o);
    const cojin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.47, 0.12, 24), new THREE.MeshLambertMaterial({ color: 0x8e2430 }));
    cojin.position.set(x, 0.06, z); cojin.visible = false; escena.add(cojin);
    const letrero = cartel(NIVEL3.regalos[id], { alto: 0.3, fondo: '#fdf8ea', tinta: '#0a1738' }); letrero.position.set(x, 1.05, z); letrero.visible = false; escena.add(letrero);
    regalos[id] = { id, objeto: o, cojin, letrero, x, z, estado: 'fila' };
  });
  // hilo de humo sobre la copa
  const texHumo = texturaHalo('255,255,255', 0.5), humo = Array.from({ length: 7 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texHumo, transparent: true, depthWrite: false })); s.userData.fase = i / 7; escena.add(s); return s;
  });

  // carteles de respuesta de la parte C: se rehacen para cada pregunta
  let opciones = [];
  function quitarOpciones() { for (const o of opciones) { escena.remove(o.cartel, o.aro); o.cartel.material.map.dispose(); o.cartel.material.dispose(); o.aro.geometry.dispose(); o.aro.material.dispose(); } opciones = []; }
  function ponerOpciones(formas) {
    // En primer plano, por delante de los tres Reyes: ni Gaspar (en « delante ») ni nadie queda sobre una respuesta.
    quitarOpciones(); const n = formas.length, medio = Math.tan(27.5 * Math.PI / 180) * camara.aspect * 6.2, paso = Math.min(2.7, Math.min(9.6, 2 * (medio - 1.25)) / (n - 1));   // todos los carteles caben en la pantalla
    opciones = barajar(formas).map((forma, i) => {
      const x = (i - (n - 1) / 2) * paso, z = Z_VERBOS, s = cartel(forma, { alto: 0.5 }); if (s.scale.x > paso * 0.94) s.scale.multiplyScalar(paso * 0.94 / s.scale.x);
      s.position.set(x, 0.75, z); escena.add(s);
      const aro = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 40), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false }));
      aro.rotation.x = -Math.PI / 2; aro.position.set(x, 0.3, z); aro.renderOrder = 5; escena.add(aro);
      return { forma, x, z, cartel: s, aro };
    });
  }

  // ---------- personajes ----------
  const reyes = {};
  IDS.forEach((id, i) => { const r = crearRey(gReyes[i], id, sombra); r.estado = 'espera'; r.objeto.rotation.y = Math.PI; reyes[id] = r; escena.add(r.objeto); });
  // Los Reyes llegan en fila por delante, en un orden al azar en el que ninguno está justo delante de su lugar.
  const enSuLado = ['izquierda', 'delante', 'derecha'].map(l => NIVEL3.lugares.find(x => x.lado === l).rey);
  desordenar(enSuLado).forEach((id, i) => reyes[id].objeto.position.set(SALIDA[i], 0, Z_SALIDA));
  const heroe = reyes[idHeroe];
  const estrella = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaEstrella(), depthWrite: false, transparent: true, opacity: 0 }));
  estrella.position.set(0, 4.7, hueco[1] - 0.5); estrella.renderOrder = 6; estrella.material.depthTest = false; escena.add(estrella);

  // ---------- estado del juego ----------
  let parte = 'A', indice = 0, errores = 0, primeras = 0, pausa = 0, alAcabarPausa = null, tiempo = 0, movido = false, terminado = false, cambiando = false, enPausa = false;
  let activo = reyes[NIVEL3.lugares[0].rey], marcaActual = null, opcionActual = null, preguntas = [];
  const ayudas = [];
  activo.estado = 'heroe';
  ui.ponerConsigna(NIVEL3.consignaA); ui.ponerGlosa(NIVEL3.glosaA); ui.ponerFrase(NIVEL3.lugares[0].frase); ui.pictograma(true); ui.sinAccion(true);
  ui.prepararRegla(NIVEL2.regla, NIVEL3.final.verbo, NIVEL3.final.tabla, abierta => { enPausa = abierta; });

  function nombreSobre(rey, y = 2.35) { if (rey.ayuda) return; const s = cartel(REYES[rey.id].nombre, { alto: 0.4, fondo: '#fdf8ea', tinta: '#0a1738' }); s.position.y = y; rey.objeto.add(s); rey.ayuda = s; ayudas.push(rey); }
  function quitarNombre(rey) { if (rey.ayuda) { rey.objeto.remove(rey.ayuda); rey.ayuda.material.map.dispose(); rey.ayuda.material.dispose(); rey.ayuda = null; } }
  const TOTAL = NIVEL3.lugares.length + NIVEL3.entregas.length + 6 + 1; let hechas = 0; ui.contador(`0 / ${TOTAL}`);      // avance del nivel, siempre a la vista
  let movimiento = 0;
  const ponerseEnSuLugar = () => { for (const id of IDS) { const r = reyes[id]; r.estado = 'colocado'; r.desde = tiempo; r.jugar('Idle'); r.objeto.position.set(r.marca.x, 0, r.marca.z); r.objeto.rotation.y = Math.atan2(SAGRADA.x - r.x, SAGRADA.z - r.z); } };
  function exito(frase, despues) { if (errores === 0) primeras++; errores = 0; ui.contador(`${++hechas} / ${TOTAL}`); ui.ponerFrase(frase, true); ui.sonar('bien'); pausa = 2; alAcabarPausa = despues; }

  // Parte A: se maneja al Rey de la frase hasta su marca.
  function evaluarA() {
    let m = null; for (const k in marcas) if (dist(activo, marcas[k]) < 0.85) m = k;        // dentro del aro: pasar rozándolo no cuenta
    if (m === marcaActual) return; marcaActual = m; if (!m || pausa > 0) return;
    const item = NIVEL3.lugares[indice];
    if (m !== item.lado) { errores++; ui.decirNo(); if (errores >= 2 && !marcas[item.lado].ayuda) { const s = cartel(NIVEL3.lados[item.lado], { alto: 0.42, fondo: '#fdf8ea', tinta: '#0a1738' }); s.position.set(marcas[item.lado].x, 1.4, marcas[item.lado].z); escena.add(s); marcas[item.lado].ayuda = s; } return; }
    const marca = marcas[m]; marca.rey = activo; activo.estado = 'llega'; activo.marca = marca;
    if (marca.ayuda) marca.ayuda.visible = false;
    exito(item.frase, () => {
      indice++; marcaActual = null;
      if (indice < NIVEL3.lugares.length) { activo = reyes[NIVEL3.lugares[indice].rey]; activo.estado = 'heroe'; ui.ponerFrase(NIVEL3.lugares[indice].frase); }
      else empezarB();
    });
  }
  // Parte B: como en la parte A, se maneja al Rey de la frase (« Melchor lleva el cofre. »). Va a la fila de regalos de
  // delante y coge el suyo solo, al pasar junto a él (sin botón); pasar junto a otro regalo es un error, como pisar otra
  // marca en la parte A. Luego se lo lleva a Jesús: en el círculo de delante de María, el regalo pasa volando de sus
  // manos a los pies del Niño, el Rey se arrodilla y vuelve a su lugar.
  const ANTE = { x: -1.05, z: SAGRADA.z + 1.4 }, CERCA = 0.8;          // delante de María, a un lado del Rey de « delante »
  const PIES = [-1.6, 0.85, 1.65].map(x => ({ x, z: SAGRADA.z + 0.7 }));      // a los pies de María y del pesebre, nunca detrás del Rey de « delante »
  const aroJesus = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.85, 40), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false }));
  aroJesus.rotation.x = -Math.PI / 2; aroJesus.position.set(ANTE.x, 0.3, ANTE.z); aroJesus.renderOrder = 5; aroJesus.visible = false; escena.add(aroJesus);
  const destello = new THREE.Sprite(halo('255,236,170', 1)); destello.visible = false; escena.add(destello);
  let llevado = null, fallos = 0, ofrecidos = 0, tocado = null;
  function regaloCerca() { let r = null, d0 = CERCA; for (const id in regalos) { const g = regalos[id], d = dist(activo, g); if (g.estado === 'fila' && d < d0) { d0 = d; r = g; } } return r; }
  async function empezarB() {
    cambiando = true; await ui.fundido(true);
    parte = 'B'; indice = 0; errores = 0; fallos = 0; tocado = null; ayudas.forEach(quitarNombre);
    for (const k in marcas) { const m = marcas[k]; m.aro.visible = m.luz.visible = false; if (m.ayuda) m.ayuda.visible = false; }
    for (const id in regalos) { const g = regalos[id]; g.cojin.visible = true; g.objeto.visible = g.estado !== 'llevado'; g.letrero.visible = g.estado === 'fila'; }
    ponerseEnSuLugar(); activo = reyes[NIVEL3.entregas[0].rey]; activo.estado = 'heroe';
    ui.ponerConsigna(NIVEL3.consignaB); ui.ponerGlosa(NIVEL3.glosaB); ui.ponerFrase(NIVEL3.entregas[0].frase); ui.sinAccion(true); ui.pictograma(true); movido = false;
    colocarCamara(); await ui.fundido(false); cambiando = false;
  }
  function ofrecer(g, rey, volando = false) {         // el regalo queda a los pies de María y el Niño
    const p = PIES[ofrecidos++ % PIES.length];
    g.estado = 'entregado'; g.rey = rey.id; g.x = p.x; g.z = p.z; g.letrero.visible = false; g.objeto.visible = true;
    if (volando) g.vuelo = { desde: g.objeto.position.clone(), giro: g.objeto.rotation.y, t: 0 };
    else { g.objeto.rotation.y = 0; g.objeto.position.set(p.x, 0, p.z); }
  }
  function evaluarB() {
    const item = NIVEL3.entregas[indice]; if (!item || activo.estado !== 'heroe') return;
    if (!llevado) {
      const g = regaloCerca(); if (g === tocado) return; tocado = g; if (!g || pausa > 0) return;        // cuenta una vez, al llegar junto al regalo
      if (g.id !== item.regalo) { errores++; fallos++; ui.decirNo(); if (fallos >= 2) regalos[item.regalo].letrero.material.color.set(0xffe08a); return; }
      llevado = g; tocado = null; g.estado = 'llevado'; g.letrero.visible = false; ui.sonar('coger'); aroJesus.visible = true;
    } else if (pausa <= 0 && dist(activo, ANTE) < 0.85) {
      const g = llevado; llevado = null; aroJesus.visible = false; fallos = 0; ofrecer(g, activo, true);
      activo.estado = 'ofrece'; activo.desde = tiempo; activo.mirarA(SAGRADA.x, SAGRADA.z); activo.jugar('Kneeling', { una: true, hasta: activo.id === 'gaspar' ? 0.4 : 0.8 });
      exito(item.frase, () => { indice++; if (indice < NIVEL3.entregas.length) { activo = reyes[NIVEL3.entregas[indice].rey]; activo.estado = 'heroe'; ui.ponerFrase(NIVEL3.entregas[indice].frase); } else empezarC(); });
    }
  }

  // Parte C: los tres Reyes están en su lugar. El jugador mueve la estrella (la que guía a los Reyes) y la lleva sobre
  // el Rey del hueco: « ____ viene de África. », « ____ lleva el cofre. ». Seis frases, nunca el mismo Rey dos veces
  // seguidas, y al final la frase del cuaderno con tres carteles: « Los Reyes ____ regalos para Jesús. »
  const guia = { estado: 'heroe', objeto: new THREE.Group(), mirarA() {}, jugar() {}, get x() { return this.objeto.position.x; }, get z() { return this.objeto.position.z; } };
  const astro = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaEstrella(), transparent: true, depthWrite: false, depthTest: false }));
  astro.scale.setScalar(1.5); astro.position.y = 2.4; astro.renderOrder = 7; guia.objeto.add(astro);          // justo por encima de las coronas
  const pie = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.45, 32), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false }));
  pie.rotation.x = -Math.PI / 2; pie.position.y = 0.3; pie.renderOrder = 5; guia.objeto.add(pie);
  const haz = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 6), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.5, depthWrite: false }));
  haz.position.y = 1.25; guia.objeto.add(haz); guia.objeto.visible = false; escena.add(guia.objeto);
  let elegido = null;
  async function empezarC() {
    cambiando = true; await ui.fundido(true);
    parte = 'C'; indice = 0; errores = 0; ayudas.forEach(quitarNombre); llevado = null; aroJesus.visible = false;
    ponerseEnSuLugar(); for (const g of Object.values(regalos)) g.letrero.visible = g.cojin.visible = false;
    for (const k in marcas) marcas[k].aro.visible = marcas[k].luz.visible = false;
    const hueco = (frase, rey) => ({ rey, hueco: frase.replace(REYES[rey].nombre, '____'), completa: frase });
    const viene = barajar(IDS.map(id => hueco(REYES[id].frase, id))), lleva = barajar(NIVEL3.entregas.map(en => hueco(en.frase, en.rey)));
    let seis = []; for (let n = 0; n < 60; n++) { seis = barajar([...viene, ...lleva]); if (seis.every((q, i) => !i || q.rey !== seis[i - 1].rey)) break; }
    const f = NIVEL3.final;
    preguntas = [...seis, { hueco: f.hueco, completa: f.completa, correcta: f.correcta, formas: f.formas, verbo: true }];
    activo = guia; guia.objeto.visible = true; ui.sinAccion(true); ui.pictograma(true); movido = false; preguntar();
    colocarCamara(); await ui.fundido(false); cambiando = false;
  }
  function preguntar() {
    const q = preguntas[indice]; ui.mostrarRegla(false);
    if (q.verbo) ponerOpciones(q.formas); else quitarOpciones();
    ui.ponerConsigna(q.verbo ? NIVEL3.final.consigna : NIVEL3.consignaC); ui.ponerGlosa(q.verbo ? null : NIVEL3.glosaC); ui.ponerFrase(q.hueco);
    // La estrella vuelve a primer plano (allí se ve bien, sobre el suelo), en un sitio al azar que nunca está enfrente
    // de la respuesta. Para los carteles del verbo sale del medio del patio, a un lado de Gaspar y lejos del cartel bueno.
    if (q.verbo) { const b = opciones.find(o => o.forma === q.correcta).x; guia.objeto.position.set(Math.abs(b) > 0.5 ? -Math.sign(b) * 1.5 : barajar([-1.5, 1.5])[0], 0, 1.6); }
    else guia.objeto.position.set(barajar([-3.4, -1.35, 1.35, 3.4].filter(x => Math.abs(x - reyes[q.rey].x) > 1.6))[0], 0, 4.2);
    elegido = null;
  }
  function evaluarC() {
    const q = preguntas[indice]; if (!q) return;
    let v = null;
    if (q.verbo) { for (const x of opciones) if (dist(guia, x) < 0.7) v = x; }
    else for (const id of IDS) if (dist(guia, reyes[id]) < 0.8) v = reyes[id];
    for (const id of IDS) { const m = reyes[id].marca; if (m) m.aro.visible = !q.verbo && v === reyes[id]; }      // el Rey que tiene la estrella encima se ilumina
    if (v === elegido) return; elegido = v; if (!v || pausa > 0) return;
    const bien = q.verbo ? v.forma === q.correcta : v.id === q.rey;
    if (!bien) { errores++; ui.decirNo(); if (errores >= 2) { if (q.verbo) ui.mostrarRegla(true); else nombreSobre(reyes[q.rey]); } return; }
    ui.mostrarRegla(false);
    if (q.verbo) { for (const o of opciones) if (o !== v) o.cartel.visible = o.aro.visible = false; }
    else { v.jugar('Saluer'); v.desde = tiempo; }
    exito(q.completa, () => { ayudas.forEach(quitarNombre); indice++; if (indice < preguntas.length) preguntar(); else final(); });
  }
  async function final() {
    parte = 'fin'; await ui.fundido(true);
    quitarOpciones(); ayudas.forEach(quitarNombre); guia.objeto.visible = false; for (const k in marcas) marcas[k].aro.visible = false;
    for (const id of IDS) { const r = reyes[id], m = r.marca; r.objeto.position.set(m.x, 0, m.z); r.objeto.rotation.y = Math.atan2(SAGRADA.x - m.x, SAGRADA.z - m.z); r.jugar('Kneeling', { una: true, hasta: id === 'gaspar' ? 0.4 : 1 }); }
    vistaPrueba = null; camara.position.set(0, 3.4, 7.6); camara.lookAt(0, 0.9, -1.2);
    ui.modoCine(true); document.getElementById('hud').classList.add('con-frase'); ui.ponerFrase(NIVEL3.final.cierre, true);
    await ui.fundido(false); ui.sonar('estrella'); ui.sonar('coro'); tiempo = 0; terminado = true;
  }

  // La cámara no se mueve: alta y un poco inclinada, enseña todo el patio en profundidad, de los regalos (delante) a
  // María y el Niño (al fondo). Así « izquierda », « derecha » y « delante » no cambian nunca.
  let vistaPrueba = null;
  function colocarCamara() {
    const v = vistaPrueba || { p: CAMARA.pos, rx: CAMARA.rx };
    camara.position.set(...v.p); camara.rotation.set(v.rx, 0, 0);
  }
  colocarCamara();

  function actualizar(dt) {
    if (enPausa) return;
    tiempo += dt;
    humo.forEach(s => { const k = (tiempo * 0.35 + s.userData.fase) % 1, c = regalos.copa.objeto.position; s.visible = regalos.copa.objeto.visible; s.position.set(c.x + Math.sin(k * 7 + s.userData.fase * 9) * 0.07 * k, c.y + 0.42 + k * 0.9, c.z); s.scale.setScalar(0.12 + k * 0.3); s.material.opacity = 0.5 * (1 - k); });
    if (terminado) {
      const k = Math.min(1, tiempo / 2.2); estrella.material.opacity = k; estrella.scale.setScalar(1.5 + k * 4.5 + Math.sin(tiempo * 3) * 0.3);
      for (const id of IDS) reyes[id].actualizar(dt);
      if (tiempo > 8 && parte === 'fin') { parte = 'salida'; document.getElementById('hud').classList.remove('con-frase'); ui.ponerFrase(null); alTerminar({ primeras, total: TOTAL }); }
      return;
    }
    if (parte === 'fin') return;
    if (pausa > 0) { pausa -= dt; if (pausa <= 0) { const f = alAcabarPausa; alAcabarPausa = null; f?.(); } }
    tomarAccion();          // este nivel no usa el botón: se descarta la pulsación para que no pase al nivel siguiente

    // la palanca se lee tal cual: arriba = hacia el fondo del patio (-Z), derecha = +X
    const mando = leerMando(), p = activo.objeto.position, libre = activo.estado === 'heroe' && !cambiando, antes = { x: p.x, z: p.z };
    if (libre && mando.fuerza > 0.12) {
      if (!movido) { movido = true; ui.pictograma(false); ui.despertarAudio(); }
      const v = VEL * mando.fuerza; p.x += mando.x * v * dt; p.z -= mando.y * v * dt;
      if (activo === guia) { p.x = THREE.MathUtils.clamp(p.x, -5.2, 5.2); p.z = THREE.MathUtils.clamp(p.z, -2.2, Z_DELANTE); } else empujar(p, 0.5);
      activo.mirarA(p.x + mando.x, p.z - mando.y, dt); activo.jugar('Walking', { ritmo: 0.6 + mando.fuerza * 0.9 });
    } else if (libre) activo.jugar('Idle');
    movimiento = dt > 0 ? Math.hypot(p.x - antes.x, p.z - antes.z) / dt : 0;

    for (const id of IDS) {
      const r = reyes[id];
      if (r.estado === 'llega') { if (r.irA(r.marca.x, r.marca.z, VEL, dt)) { r.estado = 'colocado'; r.jugar('Saluer'); } else r.jugar('Walking', { ritmo: 1.3 }); }
      else if (r.estado === 'colocado') { r.mirarA(SAGRADA.x, SAGRADA.z, dt, 4); if (tiempo - (r.desde ??= tiempo) > 3) r.jugar('Idle'); }
      else if (r.estado === 'espera') r.jugar('Idle');
      else if (r.estado === 'ofrece') { if (tiempo - r.desde > 2.2) r.estado = 'llega'; }         // deja el regalo, se arrodilla y vuelve
      r.actualizar(dt);
    }
    if (llevado) { const a = activo.objeto.rotation.y; llevado.objeto.position.set(activo.x + Math.sin(a) * 0.3 - Math.cos(a) * 0.55, 1.15 + Math.sin(tiempo * 3) * 0.04, activo.z + Math.cos(a) * 0.3 + Math.sin(a) * 0.55); llevado.objeto.rotation.y = a; }     // en la mano derecha, a un lado: se ve también cuando el Rey va de espaldas
    for (const id in regalos) {          // el regalo entregado pasa en arco de las manos del Rey a los pies del Niño
      const g = regalos[id], v = g.vuelo; if (!v) continue;
      v.t = Math.min(1, v.t + dt / 0.9); const k = v.t * v.t * (3 - 2 * v.t);
      g.objeto.position.set(v.desde.x + (g.x - v.desde.x) * k, v.desde.y * (1 - k) + Math.sin(Math.PI * v.t) * 0.7, v.desde.z + (g.z - v.desde.z) * k); g.objeto.rotation.y = v.giro * (1 - k);
      if (v.t >= 1) { g.vuelo = null; destello.position.set(g.x, 0.35, g.z); destello.userData.t = 0; destello.visible = true; }
    }
    if (destello.visible) { const t = destello.userData.t += dt; destello.scale.setScalar(0.4 + t * 2.4); destello.material.opacity = Math.max(0, 1 - t / 0.8); if (t > 0.8) destello.visible = false; }
    if (!cambiando) { if (parte === 'A') evaluarA(); else if (parte === 'B') evaluarB(); else if (parte === 'C') evaluarC(); }
    vineta.scale.set(camara.aspect * 0.5206, 0.5206, 1);          // tan(55° / 2): llena justo la pantalla
    const latido = 0.6 + Math.sin(tiempo * 3) * 0.3;
    for (const k in marcas) marcas[k].aro.material.opacity = marcas[k].rey && parte === 'A' ? 0.25 : latido;
    aroJesus.material.opacity = latido; astro.position.y = 2.4 + Math.sin(tiempo * 2) * 0.08; astro.material.rotation += dt * 0.4;
    for (const v of opciones) v.aro.material.opacity = latido;
  }

  const nivel = {
    escena, camara, actualizar,
    profe: {
      respuesta: () => parte === 'A' && indice < 3 ? NIVEL3.lados[NIVEL3.lugares[indice].lado] : parte === 'B' && indice < 3 ? NIVEL3.regalos[NIVEL3.entregas[indice].regalo] : parte === 'C' && preguntas[indice] ? (preguntas[indice].verbo ? preguntas[indice].correcta : REYES[preguntas[indice].rey].nombre) : '',
      saltar() {
        if (cambiando || pausa > 0) return;
        if (parte === 'A') nivel.prueba.saltar('B');
        else if (parte === 'B' && activo.estado === 'heroe') { const item = NIVEL3.entregas[indice]; if (!llevado) { llevado = regalos[item.regalo]; llevado.estado = 'llevado'; llevado.letrero.visible = false; } activo.objeto.position.set(ANTE.x, 0, ANTE.z + 0.3); }
        else if (parte === 'C') { const q = preguntas[indice], v = q.verbo ? opciones.find(x => x.forma === q.correcta) : reyes[q.rey]; elegido = null; guia.objeto.position.set(v.x, 0, v.z); }
      },
    },
    // Solo para las pruebas automáticas.
    prueba: {
      ir(x, z) { activo.objeto.position.set(x, 0, z); },
      vista(p, rx) { vistaPrueba = p ? { p, rx } : null; colocarCamara(); },
      avanzar(s) { tiempo += s; },
      // salta directamente a la parte B o C, con los Reyes ya colocados
      async saltar(a) {
        for (const l of NIVEL3.lugares) { const r = reyes[l.rey], m = marcas[l.lado]; m.rey = r; r.marca = m; r.estado = 'colocado'; r.objeto.position.set(m.x, 0, m.z); }
        pausa = 0; alAcabarPausa = null; errores = 0; llevado = null;
        if (a === 'C') for (const en of NIVEL3.entregas) if (regalos[en.regalo].estado !== 'entregado') ofrecer(regalos[en.regalo], reyes[en.rey]);
        hechas = a === 'C' ? NIVEL3.lugares.length + NIVEL3.entregas.length : NIVEL3.lugares.length; ui.contador(`${hechas} / ${TOTAL}`);
        await (a === 'C' ? empezarC() : empezarB());
      },
      accion() { document.getElementById('accion').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); },
      estado: () => ({ parte, indice, errores, pausa, primeras, cambiando, terminado, activo: activo === guia ? 'estrella' : activo.id, capas: decorado.length, hechas, llevado: llevado?.id || null, tocado: tocado?.id || null, ante: ANTE, establo: frenteEstablo, sagrada: SAGRADA, anchoEstablo: cajaEstablo.max.x, pies: PIES,
        heroe: { x: activo.x, z: activo.z }, marcas: Object.fromEntries(Object.entries(marcas).map(([k, m]) => [k, { x: m.x, z: m.z, rey: m.rey?.id || null, ayuda: !!m.ayuda }])),
        reyes: Object.fromEntries(IDS.map(id => [id, { x: reyes[id].x, z: reyes[id].z, estado: reyes[id].estado, ayuda: !!reyes[id].ayuda, anim: reyes[id].nombre }])),
        regalos: Object.fromEntries(Object.values(regalos).map(r => [r.id, { x: r.x, z: r.z, y: r.objeto.position.y, ox: r.objeto.position.x, oz: r.objeto.position.z, vuela: !!r.vuelo, estado: r.estado, rey: r.rey || null, etiqueta: r.letrero.visible, ayuda: r.letrero.material.color.getHex() !== 0xffffff }])),
        verbos: opciones.map(v => ({ forma: v.forma, x: v.x, z: v.z })), correcta: parte === 'C' ? preguntas[indice] || null : parte === 'B' ? NIVEL3.entregas[indice] || null : null, accionPosible: document.getElementById('accion').classList.contains('posible'), total: preguntas.length, regla: !document.getElementById('regla').hidden }),
    },
  };
  return nivel;
}
