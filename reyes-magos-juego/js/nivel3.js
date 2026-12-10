// Nivel 3 — « Belén » (alba). El decorado sale de un Gaussian splat, precalculado en imágenes; solo existe visto de frente.
import * as THREE from 'three';
import { renderer, asentar, cartel, texturaHalo } from './motor.js?v=9';
import { crearRey } from './personajes.js?v=9';
import { leerMando, tomarAccion, marcarAccionPosible } from './controles.js?v=9';
import * as ui from './interfaz.js?v=9';
import { REYES, IDS, NIVEL2, NIVEL3 } from './textos.js?v=9';
import { texturaEstrella } from './desierto.js?v=9';

const A = 'assets/';
const VEL = 3.9, Z_DELANTE = 4.4, Z_FONDO = -2.9;
const MARCAS = { izquierda: [-2.7, -0.9], derecha: [2.7, -0.9], delante: [0, 0.6] };      // vistas desde la cámara
const PIEDRA = { x: 0, z: 2.6 }, PASO_REGALO = 1.3;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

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

  const tierra = new THREE.Mesh(new THREE.CircleGeometry(60, 40), new THREE.MeshBasicMaterial({ color: 0x8a5f3c }));
  tierra.rotation.x = -Math.PI / 2; tierra.position.y = -0.06; tierra.renderOrder = -30; tierra.material.depthWrite = false; escena.add(tierra);
  escena.add(new THREE.HemisphereLight(0xcfdcff, 0x9a6a48, 2.1));
  const sol = new THREE.DirectionalLight(0xffd9b0, 1.9); sol.position.set(-3, 5, 7); escena.add(sol);
  const sombra = texturaHalo();

  const hueco = plano.hueco_para_el_establo.centro_xz;
  const establo = asentar(gEstablo.scene, 3.1); establo.position.set(hueco[0], 0, hueco[1]); escena.add(establo);
  const cajaEstablo = new THREE.Box3().setFromObject(establo), frenteEstablo = cajaEstablo.max.z;
  const pesebre = asentar(gPesebre.scene, 0.6); pesebre.position.set(0.55, 0, frenteEstablo - 0.9); escena.add(pesebre);
  const maria = asentar(gMaria.scene, 1.15); maria.position.set(-0.45, 0, frenteEstablo - 1.0); maria.rotation.y = 0.25; escena.add(maria);

  const obstaculos = plano['palmeras_del_splat_colision_cilindro_radio_0.35'].map(([x, z]) => ({ x, z, r: 0.35 })).filter(o => !sobra(o.x, 1, o.z, 0));
  for (const i of [-1, 0, 1]) obstaculos.push({ x: PIEDRA.x + i * PASO_REGALO, z: PIEDRA.z, r: 0.7 });
  const zona = plano.zona_jugable_xz;
  function empujar(p, radio) {
    const quietos = IDS.map(id => reyes[id]).filter(r => r !== activo && r.estado === 'colocado').map(r => ({ x: r.x, z: r.z, r: 0.45 }));     // los Reyes ya colocados no se atraviesan
    for (const o of [...obstaculos, ...quietos]) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + radio; if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } }
    p.z = Math.min(Z_DELANTE, Math.max(Z_FONDO, p.z));
    if (Math.abs(p.x) < cajaEstablo.max.x + 0.5) p.z = Math.max(p.z, frenteEstablo + 0.55);           // no se entra en el establo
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

  // la piedra y los tres regalos, cada uno con su etiqueta
  const piedra = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0x8a7a6c, flatShading: true }));
  piedra.scale.set(2.1, 0.42, 0.8); piedra.position.set(PIEDRA.x, 0.2, PIEDRA.z); escena.add(piedra);
  const regalos = {}, modelosRegalo = { cofre: [gCofre, 0.45], copa: [gCopa, 0.4], frasco: [gFrasco, 0.45] };
  Object.keys(modelosRegalo).sort(() => Math.random() - 0.5).forEach((id, i) => {
    const [g, alto] = modelosRegalo[id], o = asentar(g.scene, alto), x = PIEDRA.x + (i - 1) * PASO_REGALO, z = PIEDRA.z;
    o.position.set(x, 0.6, z); escena.add(o);
    const letrero = cartel(NIVEL3.regalos[id], { alto: 0.36, fondo: '#fdf8ea', tinta: '#0a1738' }); letrero.position.set(x, 1.45 + (i % 2) * 0.48, z); letrero.visible = false; escena.add(letrero);
    regalos[id] = { id, objeto: o, letrero, x, z, y0: 0.6, estado: 'piedra' };
  });
  // hilo de humo sobre la copa
  const texHumo = texturaHalo('255,255,255', 0.5), humo = Array.from({ length: 7 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texHumo, transparent: true, depthWrite: false })); s.userData.fase = i / 7; escena.add(s); return s;
  });

  // carteles de respuesta de la parte C: se rehacen para cada pregunta
  let opciones = [];
  function quitarOpciones() { for (const o of opciones) { escena.remove(o.cartel, o.aro); o.cartel.material.map.dispose(); o.cartel.material.dispose(); o.aro.geometry.dispose(); o.aro.material.dispose(); } opciones = []; }
  function ponerOpciones(formas) {
    quitarOpciones(); const n = formas.length, medio = Math.tan(27.5 * Math.PI / 180) * camara.aspect * 7.1, paso = Math.min(3.4, Math.min(9.6, 2 * (medio - 1.25)) / (n - 1));   // todos los carteles caben en la pantalla
    opciones = [...formas].sort(() => Math.random() - 0.5).map((forma, i) => {
      const x = (i - (n - 1) / 2) * paso, z = 1.9, s = cartel(forma, { alto: 0.8 }); if (s.scale.x > paso * 0.94) s.scale.multiplyScalar(paso * 0.94 / s.scale.x);
      s.position.set(x, 2.7, z); escena.add(s);
      const aro = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.05, 40), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false }));
      aro.rotation.x = -Math.PI / 2; aro.position.set(x, 0.3, z); aro.renderOrder = 5; escena.add(aro);
      return { forma, x, z, cartel: s, aro };
    });
  }

  // ---------- personajes ----------
  const reyes = {};
  IDS.forEach((id, i) => { const r = crearRey(gReyes[i], id, sombra); r.estado = 'espera'; r.objeto.position.set((i - 1) * 1.7, 0, 4.3); r.objeto.rotation.y = Math.PI; reyes[id] = r; escena.add(r.objeto); });
  const heroe = reyes[idHeroe];
  const estrella = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaEstrella(), depthWrite: false, transparent: true, opacity: 0 }));
  estrella.position.set(0, 4.7, hueco[1] - 0.5); estrella.renderOrder = 6; estrella.material.depthTest = false; escena.add(estrella);

  // ---------- estado del juego ----------
  let parte = 'A', indice = 0, errores = 0, primeras = 0, pausa = 0, alAcabarPausa = null, tiempo = 0, movido = false, terminado = false, cambiando = false, enPausa = false;
  let activo = reyes[NIVEL3.lugares[0].rey], marcaActual = null, llevado = null, portador = null, opcionActual = null, entregas2 = [], preguntas = [];
  const ayudas = [];
  activo.estado = 'heroe';
  ui.ponerConsigna(NIVEL3.consignaA); ui.ponerGlosa(NIVEL3.glosaA); ui.ponerFrase(NIVEL3.lugares[0].frase); ui.pictograma(true); ui.sinAccion(true);
  ui.prepararRegla(NIVEL2.regla, NIVEL3.final.verbo, NIVEL3.final.tabla, abierta => { enPausa = abierta; });

  function nombreSobre(rey) { if (rey.ayuda) return; const s = cartel(REYES[rey.id].nombre, { alto: 0.55, fondo: '#fdf8ea', tinta: '#0a1738' }); s.position.y = 2.7; rey.objeto.add(s); rey.ayuda = s; ayudas.push(rey); }
  function quitarNombre(rey) { if (rey.ayuda) { rey.objeto.remove(rey.ayuda); rey.ayuda.material.map.dispose(); rey.ayuda.material.dispose(); rey.ayuda = null; } }
  const TOTAL = 3 + 3 + 3 + 4 + NIVEL3.final.frases.length; let hechas = 0; ui.contador(`0 / ${TOTAL}`);      // avance del nivel, siempre a la vista
  // Contacto con un regalo o con un Rey: el bueno responde enseguida; uno equivocado solo cuenta como error si el
  // jugador se para junto a él (0,4 s sin moverse). Así, pasar por delante de un regalo no es un error.
  let movimiento = 0;
  function vigia() { let junto = null, desde = 0, hecho = false;
    return (cerca, bueno) => { if (cerca !== junto) { junto = cerca; hecho = false; desde = tiempo; } else if (movimiento > 0.8) desde = tiempo;
      if (!cerca || hecho) return null; if (cerca === bueno || tiempo - desde >= 0.4) { hecho = true; return cerca; } return null; }; }
  const tocaRegalo = vigia(), tocaRey = vigia();
  function regaloJunto(quien, radio) { let cerca = null, d0 = radio; for (const id in regalos) { const r = regalos[id], d = dist(quien, r); if (r.estado === 'piedra' && d < d0) { d0 = d; cerca = r; } } return cerca; }
  function resaltar(cerca) { for (const id in regalos) { const r = regalos[id]; if (r.estado === 'piedra') r.objeto.position.y = r.y0 + (r === cerca ? 0.14 + Math.sin(tiempo * 6) * 0.05 : 0); } }
  function exito(frase, despues) { if (errores === 0) primeras++; errores = 0; ui.contador(`${++hechas} / ${TOTAL}`); ui.ponerFrase(frase, true); ui.sonar('bien'); pausa = 2; alAcabarPausa = despues; }

  // Parte A: se maneja al Rey de la frase hasta su marca.
  function evaluarA() {
    let m = null; for (const k in marcas) if (dist(activo, marcas[k]) < 1.0) m = k;
    if (m === marcaActual) return; marcaActual = m; if (!m || pausa > 0) return;
    const item = NIVEL3.lugares[indice];
    if (m !== item.lado) { errores++; ui.decirNo(); if (errores >= 2 && !marcas[item.lado].ayuda) { const s = cartel(NIVEL3.lados[item.lado], { alto: 0.6, fondo: '#fdf8ea', tinta: '#0a1738' }); s.position.set(marcas[item.lado].x, 2.6, marcas[item.lado].z); escena.add(s); marcas[item.lado].ayuda = s; } return; }
    const marca = marcas[m]; marca.rey = activo; activo.estado = 'llega'; activo.marca = marca;
    if (marca.ayuda) marca.ayuda.visible = false;
    exito(item.frase, () => {
      indice++; marcaActual = null;
      if (indice < NIVEL3.lugares.length) { activo = reyes[NIVEL3.lugares[indice].rey]; activo.estado = 'heroe'; ui.ponerFrase(NIVEL3.lugares[indice].frase); }
      else empezarB();
    });
  }
  async function empezarB() {
    cambiando = true; await ui.fundido(true);
    parte = 'B'; indice = 0; activo = reyes[NIVEL3.entregas[0].rey]; activo.estado = 'heroe';
    for (const k in marcas) { marcas[k].aro.visible = marcas[k].luz.visible = false; }
    for (const id in regalos) regalos[id].letrero.visible = true;
    ui.ponerConsigna(NIVEL3.consignaB); ui.ponerGlosa(NIVEL3.glosaB); ui.ponerFrase(NIVEL3.entregas[0].frase); ui.sinAccion(true); ui.pictograma(true); movido = false;
    colocarCamara(true); await ui.fundido(false); cambiando = false;
  }
  // Parte B: como en la parte A, se maneja al Rey de la frase. Va hasta su regalo, lo coge al tocarlo y vuelve solo a su lugar.
  function colocarRegalo(regalo, rey) {
    const m = rey.marca; regalo.rey = rey.id; regalo.estado = 'entregado'; regalo.objeto.rotation.y = 0;
    regalo.objeto.position.set(m.x + (m.x < 0 ? 0.75 : -0.75) * (m.lado === 'delante' ? 0 : 1), 0, m.z - (m.lado === 'delante' ? 1.0 : 0.75));
  }
  function soltarRegalo() { if (llevado) { colocarRegalo(llevado, portador); llevado = null; } }
  function evaluarB() {
    if (activo.estado !== 'heroe') return;
    const item = NIVEL3.entregas[indice], cerca = pausa > 0 ? null : regaloJunto(activo, 1.5); resaltar(cerca);
    const tocado = tocaRegalo(cerca, regalos[item.regalo]); if (!tocado) return;
    if (tocado.id !== item.regalo) { errores++; ui.decirNo(); if (errores === 2) regalos[item.regalo].letrero.material.color.set(0xffe08a); return; }
    soltarRegalo(); llevado = tocado; portador = activo; tocado.estado = 'llevado'; tocado.letrero.visible = false; ui.sonar('toque'); activo.estado = 'llega'; activo.desde = undefined;
    exito(item.frase, () => { indice++; if (indice < NIVEL3.entregas.length) { activo = reyes[NIVEL3.entregas[indice].rey]; activo.estado = 'heroe'; ui.ponerFrase(NIVEL3.entregas[indice].frase); } else empezarB2(); });
  }
  // Parte B2: la piedra desaparece y los regalos quedan repartidos por el patio; cambian de dueño. El Rey ya no se
  // nombra, se describe (datos del nivel 1). Ahora se maneja al héroe: coge el regalo de la frase y lo lleva al Rey descrito.
  const SITIOS_B2 = [[-4.4, 2.0], [4.4, 2.0], [-1.9, 3.2], [1.9, 3.2]];        // a la vista y a más de 2,6 m de los Reyes
  const barajar = l => [...l].sort(() => Math.random() - 0.5), ponerseEnSuLugar = () => { for (const id of IDS) { const r = reyes[id]; r.estado = 'colocado'; r.objeto.position.set(r.marca.x, 0, r.marca.z); } };
  async function empezarB2() {
    cambiando = true; await ui.fundido(true);
    parte = 'B2'; indice = 0; errores = 0; soltarRegalo(); ponerseEnSuLugar(); ayudas.forEach(quitarNombre);
    const antes = Object.fromEntries(Object.values(regalos).map(g => [g.rey, g.id])), giro = 1 + Math.floor(Math.random() * 2), ids = Object.keys(NIVEL3.regalos);
    entregas2 = barajar(IDS).map(rey => { const regalo = ids[(ids.indexOf(antes[rey] ?? ids[IDS.indexOf(rey)]) + giro) % 3], quien = NIVEL3.descripciones[rey];
      return { rey, regalo, frase: `${quien[Math.floor(Math.random() * quien.length)]} lleva ${NIVEL3.regalos[regalo].toLowerCase()}.` }; });
    if (piedra.visible) { piedra.visible = false; obstaculos.splice(obstaculos.length - 3, 3); }
    const sitios = barajar(SITIOS_B2);
    Object.values(regalos).forEach((g, i) => { const [x, z] = sitios[i]; g.x = x; g.z = z; g.y0 = 0; g.rey = null; g.estado = 'piedra'; g.objeto.position.set(x, 0, z); g.objeto.rotation.y = 0; g.letrero.position.set(x, 1.15, z); g.letrero.visible = true; g.letrero.material.color.set(0xffffff); g.letrero.userData.claro = false; });
    activo = heroe; heroe.estado = 'heroe'; heroe.objeto.position.set(0, 0, 4.2); heroe.objeto.rotation.y = Math.PI;
    ui.ponerConsigna(NIVEL3.consignaB2); ui.ponerGlosa(NIVEL3.glosaB); ui.ponerFrase(entregas2[0].frase); ui.pictograma(true); movido = false;
    colocarCamara(true); await ui.fundido(false); cambiando = false;
  }
  function errorB2(item, conNombre) { errores++; ui.decirNo(); if (errores < 2) return; const l = regalos[item.regalo].letrero; if (l.visible && !l.userData.claro) { l.userData.claro = true; l.material.color.set(0xffe08a); } if (conNombre) nombreSobre(reyes[item.rey]); }
  function evaluarB2() {
    const item = entregas2[indice]; if (!item) return;
    const entregar = () => { colocarRegalo(llevado, reyes[item.rey]); llevado = null; quitarNombre(reyes[item.rey]);
      exito(item.frase, () => { indice++; if (indice < entregas2.length) ui.ponerFrase(entregas2[indice].frase); else empezarC(); }); };
    const cerca = llevado || pausa > 0 ? null : regaloJunto(heroe, 1.0); resaltar(cerca);
    if (pausa > 0) return;
    const tocado = tocaRegalo(cerca, regalos[item.regalo]);
    if (tocado && tocado.id !== item.regalo) errorB2(item, false);
    else if (tocado) { llevado = tocado; portador = heroe; tocado.estado = 'llevado'; tocado.letrero.visible = false; ui.sonar('toque'); if (item.rey === idHeroe) { entregar(); return; } }
    let rey = null, d0 = 1.3; for (const id of IDS) { const d = dist(heroe, reyes[id]); if (id !== idHeroe && d < d0) { d0 = d; rey = reyes[id]; } }
    const junto = tocaRey(llevado ? rey : null, reyes[item.rey]); if (!junto) return;
    if (junto.id === item.rey) entregar(); else errorB2(item, true);
  }
  // Parte C: el héroe va hasta el cartel de la respuesta. Primero tres preguntas sobre el cuadro (los otros dos Reyes
  // han cambiado de sitio), luego tres frases con LLEVAR, cada vez con más carteles.
  async function empezarC() {
    cambiando = true; await ui.fundido(true);
    parte = 'C'; indice = 0; errores = 0; ayudas.forEach(quitarNombre); soltarRegalo();
    const otros = barajar(IDS.filter(id => id !== idHeroe)), lados = Object.keys(marcas), ahora = otros.map(id => reyes[id].marca.lado);
    let nuevos = barajar(lados).slice(0, 2); for (let n = 0; n < 20 && (nuevos[0] === ahora[0] || nuevos[1] === ahora[1]); n++) nuevos = barajar(lados).slice(0, 2);
    for (const k of lados) marcas[k].rey = null;
    otros.forEach((id, i) => { reyes[id].marca = marcas[nuevos[i]]; marcas[nuevos[i]].rey = reyes[id]; });
    heroe.marca = marcas[lados.find(k => !nuevos.includes(k))]; heroe.marca.rey = heroe;
    ponerseEnSuLugar(); for (const g of Object.values(regalos)) { if (g.rey) colocarRegalo(g, reyes[g.rey]); g.letrero.visible = false; }
    const [a, b] = otros, N = id => REYES[id].nombre, L = id => NIVEL3.dondeEsta[reyes[id].marca.lado], G = id => NIVEL3.regalos[Object.values(regalos).find(g => g.rey === id)?.id ?? 'cofre'].toLowerCase();
    const todos = { nombres: IDS.map(N), lugares: Object.values(NIVEL3.dondeEsta), regalos: Object.values(NIVEL3.regalos).map(t => t.toLowerCase()) }, O = NIVEL3.observar;
    preguntas = [
      { hueco: `____ está ${L(a)}.`, correcta: N(a), completa: `${N(a)} está ${L(a)}.`, formas: todos.nombres, ...O },
      { hueco: `${N(b)} está ____.`, correcta: L(b), completa: `${N(b)} está ${L(b)}.`, formas: todos.lugares, ...O },
      { hueco: `${N(a)} lleva ____.`, correcta: G(a), completa: `${N(a)} lleva ${G(a)}.`, formas: todos.regalos, ...O },
      { hueco: `____ lleva ${G(b)}.`, correcta: N(b), completa: `${N(b)} lleva ${G(b)}.`, formas: todos.nombres, ...O },
      ...NIVEL3.final.frases.map(f => ({ ...f, consigna: NIVEL3.final.consigna, glosa: null, verbo: true })),
    ];
    activo = heroe; heroe.estado = 'heroe'; heroe.objeto.position.set(0, 0, 4.3); heroe.objeto.rotation.y = Math.PI;
    if (piedra.visible) { piedra.visible = false; obstaculos.splice(obstaculos.length - 3, 3); }       // la piedra deja sitio a los carteles
    ui.sinAccion(true); marcarAccionPosible(false); preguntar();
    colocarCamara(true); await ui.fundido(false); cambiando = false;
  }
  function preguntar() {
    const q = preguntas[indice]; ponerOpciones(q.formas); ui.mostrarRegla(false); if (q.verbo) ayudas.forEach(quitarNombre);
    ui.ponerConsigna(q.consigna); ui.ponerGlosa(q.glosa); ui.ponerFrase(q.hueco);
    opcionActual = opciones.find(x => dist(heroe, x) < 1.0) || null;          // el cartel que queda bajo los pies no cuenta hasta salir de él
  }
  function evaluarC() {
    const q = preguntas[indice]; if (!q) return;
    let v = null; for (const x of opciones) if (dist(heroe, x) < 1.0) v = x;
    if (v === opcionActual) return; opcionActual = v; if (!v || pausa > 0) return;
    if (v.forma !== q.correcta) { errores++; ui.decirNo(); if (errores >= 2) { if (q.verbo) ui.mostrarRegla(true); else for (const id of IDS) if (id !== idHeroe) nombreSobre(reyes[id]); } return; }
    ui.mostrarRegla(false); for (const o of opciones) if (o !== v) o.cartel.visible = o.aro.visible = false;
    exito(q.completa, () => { indice++; if (indice < preguntas.length) preguntar(); else final(); });
  }
  async function final() {
    parte = 'fin'; await ui.fundido(true);
    quitarOpciones(); ayudas.forEach(quitarNombre);
    for (const id of IDS) { const r = reyes[id], m = r.marca; r.objeto.position.set(m.x, 0, m.z); r.objeto.rotation.y = Math.atan2(-m.x * 0.6, hueco[1] - m.z); r.jugar('Kneeling', { una: true, hasta: id === 'gaspar' ? 0.4 : 1 }); }
    camara.position.set(0, 2.6, 6.6); camara.lookAt(0, 1.5, -4);
    ui.modoCine(true); document.getElementById('hud').classList.add('con-frase'); ui.ponerFrase(NIVEL3.final.cierre, true);
    await ui.fundido(false); ui.sonar('estrella'); tiempo = 0; terminado = true;
  }

  // La cámara no gira nunca: sigue al Rey solo en traslación, siempre mirando hacia -Z.
  const objetivo = new THREE.Vector3();
  function colocarCamara(deGolpe = false) {
    const p = activo.objeto.position; objetivo.set(parte === 'C' ? 0 : THREE.MathUtils.clamp(p.x * 0.45, -2.5, 2.5), 3.0, parte === 'C' ? 9.0 : THREE.MathUtils.clamp(p.z + 5.8, 5.4, 9.0));      // parte C: la cámara no se mueve, para ver todos los carteles
    if (deGolpe) camara.position.copy(objetivo); else camara.position.lerp(objetivo, 0.08);
    camara.rotation.set(-0.17, 0, 0);
  }
  colocarCamara(true);

  function actualizar(dt) {
    if (enPausa) return;
    tiempo += dt;
    humo.forEach(s => { const k = (tiempo * 0.35 + s.userData.fase) % 1, c = regalos.copa.objeto.position; s.position.set(c.x + Math.sin(k * 7 + s.userData.fase * 9) * 0.07 * k, c.y + 0.42 + k * 0.9, c.z); s.scale.setScalar(0.12 + k * 0.3); s.material.opacity = 0.5 * (1 - k); });
    if (terminado) {
      const k = Math.min(1, tiempo / 2.2); estrella.material.opacity = k; estrella.scale.setScalar(1.5 + k * 4.5 + Math.sin(tiempo * 3) * 0.3);
      for (const id of IDS) reyes[id].actualizar(dt);
      if (tiempo > 8 && parte === 'fin') { parte = 'salida'; document.getElementById('hud').classList.remove('con-frase'); ui.ponerFrase(null); alTerminar({ primeras, total: TOTAL }); }
      return;
    }
    if (parte === 'fin') return;
    if (pausa > 0) { pausa -= dt; if (pausa <= 0) { const f = alAcabarPausa; alAcabarPausa = null; f?.(); } }
    const accion = tomarAccion();

    // la palanca se lee tal cual: arriba = hacia el fondo del patio (-Z), derecha = +X
    const mando = leerMando(), p = activo.objeto.position, libre = activo.estado === 'heroe' && !cambiando, antes = { x: p.x, z: p.z };
    if (libre && mando.fuerza > 0.12) {
      if (!movido) { movido = true; ui.pictograma(false); ui.despertarAudio(); }
      const v = VEL * mando.fuerza; p.x += mando.x * v * dt; p.z -= mando.y * v * dt; empujar(p, 0.5);
      activo.mirarA(p.x + mando.x, p.z - mando.y, dt); activo.jugar('Walking', { ritmo: 0.6 + mando.fuerza * 0.9 });
    } else if (libre) activo.jugar('Idle');
    movimiento = dt > 0 ? Math.hypot(p.x - antes.x, p.z - antes.z) / dt : 0;

    for (const id of IDS) {
      const r = reyes[id];
      if (r.estado === 'llega') { if (r.irA(r.marca.x, r.marca.z, VEL, dt)) { r.estado = 'colocado'; r.jugar('Saluer'); if (portador === r) soltarRegalo(); } else r.jugar('Walking', { ritmo: 1.3 }); }
      else if (r.estado === 'colocado') { r.mirarA(r.x * 0.4, hueco[1], dt, 4); if (tiempo - (r.desde ??= tiempo) > 3) r.jugar('Idle'); }
      else if (r.estado === 'espera') r.jugar('Idle');
      r.actualizar(dt);
    }
    if (llevado) { const a = portador.objeto.rotation.y; llevado.objeto.position.set(portador.x + Math.sin(a) * 0.55, 1.05, portador.z + Math.cos(a) * 0.55); llevado.objeto.rotation.y = a; }
    if (!cambiando) { if (parte === 'A') evaluarA(); else if (parte === 'B') evaluarB(); else if (parte === 'B2') evaluarB2(); else if (parte === 'C') evaluarC(); }
    const latido = 0.6 + Math.sin(tiempo * 3) * 0.3;
    for (const k in marcas) marcas[k].aro.material.opacity = marcas[k].rey ? 0.25 : latido;
    for (const v of opciones) v.aro.material.opacity = latido;
    if (!cambiando) colocarCamara();
  }

  const nivel = {
    escena, camara, actualizar,
    profe: {
      respuesta: () => parte === 'A' && indice < 3 ? NIVEL3.lados[NIVEL3.lugares[indice].lado] : parte === 'B' && indice < 3 ? NIVEL3.regalos[NIVEL3.entregas[indice].regalo] + ' → ' + REYES[NIVEL3.entregas[indice].rey].nombre : parte === 'B2' && entregas2[indice] ? NIVEL3.regalos[entregas2[indice].regalo] + ' → ' + REYES[entregas2[indice].rey].nombre : parte === 'C' && preguntas[indice] ? preguntas[indice].correcta : '',
      saltar() { if (cambiando || pausa > 0) return; if (parte === 'A') nivel.prueba.saltar('B'); else if (parte === 'B') nivel.prueba.saltar('B2'); else if (parte === 'B2') nivel.prueba.saltar('C'); else if (parte === 'C') { const v = opciones.find(x => x.forma === preguntas[indice].correcta); opcionActual = null; heroe.objeto.position.set(v.x, 0, v.z); } },
    },
    // Solo para las pruebas automáticas.
    prueba: {
      ir(x, z) { activo.objeto.position.set(x, 0, z); },
      avanzar(s) { tiempo += s; },
      // salta directamente a la parte B o C, con los Reyes ya colocados
      async saltar(a) {
        for (const l of NIVEL3.lugares) { const r = reyes[l.rey], m = marcas[l.lado]; m.rey = r; r.marca = m; r.estado = 'colocado'; r.objeto.position.set(m.x, 0, m.z); }
        if (a !== 'B') for (const en of NIVEL3.entregas) if (regalos[en.regalo].estado !== 'entregado') colocarRegalo(regalos[en.regalo], reyes[en.rey]);
        hechas = a === 'C' ? 9 : a === 'B2' ? 6 : 3; ui.contador(`${hechas} / ${TOTAL}`);
        pausa = 0; alAcabarPausa = null; errores = 0; llevado = null; await (a === 'C' ? empezarC() : a === 'B2' ? empezarB2() : empezarB());
      },
      accion() { document.getElementById('accion').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); },
      estado: () => ({ parte, indice, errores, pausa, primeras, cambiando, terminado, activo: activo.id, llevado: llevado?.id || null, capas: decorado.length,
        heroe: { x: activo.x, z: activo.z }, marcas: Object.fromEntries(Object.entries(marcas).map(([k, m]) => [k, { x: m.x, z: m.z, rey: m.rey?.id || null, ayuda: !!m.ayuda }])),
        reyes: Object.fromEntries(IDS.map(id => [id, { x: reyes[id].x, z: reyes[id].z, estado: reyes[id].estado, ayuda: !!reyes[id].ayuda, anim: reyes[id].nombre }])),
        regalos: Object.fromEntries(Object.values(regalos).map(r => [r.id, { x: r.x, z: r.z, estado: r.estado }])),
        verbos: opciones.map(v => ({ forma: v.forma, x: v.x, z: v.z })), correcta: parte === 'C' ? preguntas[indice]?.correcta : parte === 'B2' ? entregas2[indice] : null, total: preguntas.length, regla: !document.getElementById('regla').hidden }),
    },
  };
  return nivel;
}
