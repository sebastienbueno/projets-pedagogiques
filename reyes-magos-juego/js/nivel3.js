// Nivel 3 — « Belén » (alba). El decorado sale de un Gaussian splat, precalculado en imágenes; solo existe visto de frente.
import * as THREE from 'three';
import { renderer, asentar, cartel, texturaHalo } from './motor.js?v=12';
import { crearRey } from './personajes.js?v=12';
import { leerMando, tomarAccion, marcarAccionPosible } from './controles.js?v=12';
import * as ui from './interfaz.js?v=12';
import { REYES, IDS, NIVEL2, NIVEL3 } from './textos.js?v=12';
import { texturaEstrella } from './desierto.js?v=12';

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
    const letrero = cartel(NIVEL3.regalos[id], { alto: 0.4, fondo: '#fdf8ea', tinta: '#0a1738' }); letrero.position.set(x, 1.5 + (i % 2) * 0.5, z); letrero.visible = false; escena.add(letrero);
    regalos[id] = { id, objeto: o, letrero, x, z, estado: 'piedra' };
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
  let activo = reyes[NIVEL3.lugares[0].rey], marcaActual = null, opcionActual = null, preguntas = [];
  const ayudas = [];
  activo.estado = 'heroe';
  ui.ponerConsigna(NIVEL3.consignaA); ui.ponerGlosa(NIVEL3.glosaA); ui.ponerFrase(NIVEL3.lugares[0].frase); ui.pictograma(true); ui.sinAccion(true);
  ui.prepararRegla(NIVEL2.regla, NIVEL3.final.verbo, NIVEL3.final.tabla, abierta => { enPausa = abierta; });

  function nombreSobre(rey, y = 2.7) { if (rey.ayuda) return; const s = cartel(REYES[rey.id].nombre, { alto: 0.55, fondo: '#fdf8ea', tinta: '#0a1738' }); s.position.y = y; rey.objeto.add(s); rey.ayuda = s; ayudas.push(rey); }
  function quitarNombre(rey) { if (rey.ayuda) { rey.objeto.remove(rey.ayuda); rey.ayuda.material.map.dispose(); rey.ayuda.material.dispose(); rey.ayuda = null; } }
  const TOTAL = NIVEL3.lugares.length + NIVEL3.entregas.length + 6 + 1; let hechas = 0; ui.contador(`0 / ${TOTAL}`);      // avance del nivel, siempre a la vista
  let movimiento = 0;
  const barajar = l => [...l].sort(() => Math.random() - 0.5), ponerseEnSuLugar = () => { for (const id of IDS) { const r = reyes[id]; r.estado = 'colocado'; r.objeto.position.set(r.marca.x, 0, r.marca.z); } };
  function quitarPiedra() { if (piedra.visible) { piedra.visible = false; obstaculos.splice(obstaculos.length - 3, 3); } }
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
  // Parte B: como en la parte A, se maneja al Rey de la frase (« Melchor lleva el cofre. »). Coge su regalo de la piedra
  // con Acción (el botón se enciende junto a un regalo) y se lo lleva a Jesús: al entrar en el círculo de delante del
  // establo, el regalo queda delante del pesebre y el Rey vuelve solo a su lugar. Coger otro regalo es un error.
  const ANTE = { x: -1.1, z: frenteEstablo + 0.75 }, CERCA = 1.5;          // del lado de María y el Niño, sin tocar el sitio de « delante »
  const aroJesus = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 40), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false }));
  aroJesus.rotation.x = -Math.PI / 2; aroJesus.position.set(ANTE.x, 0.3, ANTE.z); aroJesus.renderOrder = 5; aroJesus.visible = false; escena.add(aroJesus);
  let llevado = null, fallos = 0, ofrecidos = 0;
  function regaloCerca() { let r = null, d0 = CERCA; for (const id in regalos) { const g = regalos[id], d = dist(activo, g); if (g.estado === 'piedra' && d < d0) { d0 = d; r = g; } } return r; }
  async function empezarB() {
    cambiando = true; await ui.fundido(true);
    parte = 'B'; indice = 0; errores = 0; fallos = 0; ayudas.forEach(quitarNombre);
    for (const k in marcas) { const m = marcas[k]; m.aro.visible = m.luz.visible = false; if (m.ayuda) m.ayuda.visible = false; }
    for (const id in regalos) regalos[id].letrero.visible = regalos[id].estado === 'piedra';
    ponerseEnSuLugar(); activo = reyes[NIVEL3.entregas[0].rey]; activo.estado = 'heroe';
    ui.ponerConsigna(NIVEL3.consignaB); ui.ponerGlosa(NIVEL3.glosaB); ui.ponerFrase(NIVEL3.entregas[0].frase); ui.sinAccion(false); ui.pictograma(true); movido = false;
    colocarCamara(true); await ui.fundido(false); cambiando = false;
  }
  function ofrecer(g, rey) {         // los regalos quedan uno al lado del otro, delante del pesebre
    const x = -0.8 + 0.8 * ofrecidos++, z = frenteEstablo - 0.25;
    g.estado = 'entregado'; g.rey = rey.id; g.x = x; g.z = z; g.letrero.visible = false; g.objeto.visible = true; g.objeto.rotation.y = 0; g.objeto.position.set(x, 0, z);
  }
  function evaluarB(accion) {
    const item = NIVEL3.entregas[indice]; if (!item || activo.estado !== 'heroe') return;
    if (!llevado) {
      const g = pausa > 0 ? null : regaloCerca();
      for (const id in regalos) { const r = regalos[id]; if (r.estado === 'piedra') r.objeto.position.y = 0.6 + (r === g ? 0.15 + Math.sin(tiempo * 6) * 0.05 : 0); }   // el regalo que se cogería
      marcarAccionPosible(!!g); if (!accion || !g) return;
      if (g.id !== item.regalo) { errores++; fallos++; ui.decirNo(); if (fallos >= 2) regalos[item.regalo].letrero.material.color.set(0xffe08a); return; }
      llevado = g; g.estado = 'llevado'; g.letrero.visible = false; ui.sonar('toque'); marcarAccionPosible(false); aroJesus.visible = true;
    } else if (pausa <= 0 && dist(activo, ANTE) < 0.8) {
      const g = llevado; llevado = null; aroJesus.visible = false; fallos = 0; ofrecer(g, activo);
      activo.estado = 'ofrece'; activo.desde = tiempo; activo.jugar('Saluer');
      exito(item.frase, () => { indice++; if (indice < NIVEL3.entregas.length) { activo = reyes[NIVEL3.entregas[indice].rey]; activo.estado = 'heroe'; ui.ponerFrase(NIVEL3.entregas[indice].frase); } else empezarC(); });
    }
  }

  // Parte C: los tres Reyes están en su lugar. El jugador mueve la estrella (la que guía a los Reyes) y la lleva sobre
  // el Rey del hueco: « ____ viene de África. », « ____ lleva el cofre. ». Seis frases, nunca el mismo Rey dos veces
  // seguidas, y al final la frase del cuaderno con tres carteles: « Los Reyes ____ regalos para Jesús. »
  const guia = { estado: 'heroe', objeto: new THREE.Group(), mirarA() {}, jugar() {}, get x() { return this.objeto.position.x; }, get z() { return this.objeto.position.z; } };
  const astro = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaEstrella(), transparent: true, depthWrite: false, depthTest: false }));
  astro.scale.setScalar(1.7); astro.position.y = 2.85; astro.renderOrder = 7; guia.objeto.add(astro);
  const pie = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.45, 32), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false }));
  pie.rotation.x = -Math.PI / 2; pie.position.y = 0.3; pie.renderOrder = 5; guia.objeto.add(pie);
  const haz = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.5, depthWrite: false }));
  haz.position.y = 1.5; guia.objeto.add(haz); guia.objeto.visible = false; escena.add(guia.objeto);
  let elegido = null;
  async function empezarC() {
    cambiando = true; await ui.fundido(true);
    parte = 'C'; indice = 0; errores = 0; ayudas.forEach(quitarNombre); llevado = null; aroJesus.visible = false;
    ponerseEnSuLugar(); quitarPiedra(); for (const g of Object.values(regalos)) g.letrero.visible = false;
    for (const k in marcas) marcas[k].aro.visible = marcas[k].luz.visible = false;
    const hueco = (frase, rey) => ({ rey, hueco: frase.replace(REYES[rey].nombre, '____'), completa: frase });
    const viene = barajar(IDS.map(id => hueco(REYES[id].frase, id))), lleva = barajar(NIVEL3.entregas.map(en => hueco(en.frase, en.rey)));
    let seis = []; for (let n = 0; n < 60; n++) { seis = barajar([...viene, ...lleva]); if (seis.every((q, i) => !i || q.rey !== seis[i - 1].rey)) break; }
    const f = NIVEL3.final;
    preguntas = [...seis, { hueco: f.hueco, completa: f.completa, correcta: f.correcta, formas: f.formas, verbo: true }];
    activo = guia; guia.objeto.visible = true; ui.sinAccion(true); marcarAccionPosible(false); ui.pictograma(true); movido = false; preguntar();
    colocarCamara(true); await ui.fundido(false); cambiando = false;
  }
  function preguntar() {
    const q = preguntas[indice]; ui.mostrarRegla(false);
    if (q.verbo) ponerOpciones(q.formas); else quitarOpciones();
    ui.ponerConsigna(q.verbo ? NIVEL3.final.consigna : NIVEL3.consignaC); ui.ponerGlosa(q.verbo ? null : NIVEL3.glosaC); ui.ponerFrase(q.hueco);
    guia.objeto.position.set(0, 0, 3.4); elegido = null;            // la estrella vuelve delante, lejos de los Reyes y de los carteles
  }
  function evaluarC() {
    const q = preguntas[indice]; if (!q) return;
    let v = null;
    if (q.verbo) { for (const x of opciones) if (dist(guia, x) < 1.0) v = x; }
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
    for (const id of IDS) { const r = reyes[id], m = r.marca; r.objeto.position.set(m.x, 0, m.z); r.objeto.rotation.y = Math.atan2(-m.x * 0.6, hueco[1] - m.z); r.jugar('Kneeling', { una: true, hasta: id === 'gaspar' ? 0.4 : 1 }); }
    camara.position.set(0, 2.6, 6.6); camara.lookAt(0, 1.5, -4);
    ui.modoCine(true); document.getElementById('hud').classList.add('con-frase'); ui.ponerFrase(NIVEL3.final.cierre, true);
    await ui.fundido(false); ui.sonar('estrella'); tiempo = 0; terminado = true;
  }

  // La cámara no gira nunca: sigue al Rey solo en traslación, siempre mirando hacia -Z.
  const objetivo = new THREE.Vector3();
  function colocarCamara(deGolpe = false) {
    const p = activo.objeto.position, fija = parte === 'B' || parte === 'C';     // partes B y C: la cámara no se mueve, se ve todo el cuadro (la piedra, el establo, los Reyes)
    objetivo.set(fija ? 0 : THREE.MathUtils.clamp(p.x * 0.45, -2.5, 2.5), 3.0, fija ? 9.0 : THREE.MathUtils.clamp(p.z + 5.8, 5.4, 9.0));
    if (deGolpe) camara.position.copy(objetivo); else camara.position.lerp(objetivo, 0.08);
    camara.rotation.set(-0.17, 0, 0);
  }
  colocarCamara(true);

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
    const accion = tomarAccion();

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
      else if (r.estado === 'colocado') { r.mirarA(r.x * 0.4, hueco[1], dt, 4); if (tiempo - (r.desde ??= tiempo) > 3) r.jugar('Idle'); }
      else if (r.estado === 'espera') r.jugar('Idle');
      else if (r.estado === 'ofrece') { if (tiempo - r.desde > 1.3) r.estado = 'llega'; }         // deja el regalo, saluda y vuelve
      r.actualizar(dt);
    }
    if (llevado) { const a = activo.objeto.rotation.y; llevado.objeto.position.set(activo.x + Math.sin(a) * 0.25, 2.15 + Math.sin(tiempo * 3) * 0.05, activo.z + Math.cos(a) * 0.25); llevado.objeto.rotation.y = a; }     // por encima de la cabeza: se ve aunque el héroe esté de espaldas
    if (!cambiando) { if (parte === 'A') evaluarA(); else if (parte === 'B') evaluarB(accion); else if (parte === 'C') evaluarC(); }
    const latido = 0.6 + Math.sin(tiempo * 3) * 0.3;
    for (const k in marcas) marcas[k].aro.material.opacity = marcas[k].rey && parte === 'A' ? 0.25 : latido;
    aroJesus.material.opacity = latido; astro.position.y = 2.85 + Math.sin(tiempo * 2) * 0.08; astro.material.rotation += dt * 0.4;
    for (const v of opciones) v.aro.material.opacity = latido;
    if (!cambiando) colocarCamara();
  }

  const nivel = {
    escena, camara, actualizar,
    profe: {
      respuesta: () => parte === 'A' && indice < 3 ? NIVEL3.lados[NIVEL3.lugares[indice].lado] : parte === 'B' && indice < 3 ? NIVEL3.regalos[NIVEL3.entregas[indice].regalo] : parte === 'C' && preguntas[indice] ? (preguntas[indice].verbo ? preguntas[indice].correcta : REYES[preguntas[indice].rey].nombre) : '',
      saltar() {
        if (cambiando || pausa > 0) return;
        if (parte === 'A') nivel.prueba.saltar('B');
        else if (parte === 'B' && activo.estado === 'heroe') { const item = NIVEL3.entregas[indice]; if (!llevado) { llevado = regalos[item.regalo]; llevado.estado = 'llevado'; llevado.letrero.visible = false; } activo.objeto.position.set(ANTE.x, 0, ANTE.z); }
        else if (parte === 'C') { const q = preguntas[indice], v = q.verbo ? opciones.find(x => x.forma === q.correcta) : reyes[q.rey]; elegido = null; guia.objeto.position.set(v.x, 0, v.z); }
      },
    },
    // Solo para las pruebas automáticas.
    prueba: {
      ir(x, z) { activo.objeto.position.set(x, 0, z); },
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
      estado: () => ({ parte, indice, errores, pausa, primeras, cambiando, terminado, activo: activo === guia ? 'estrella' : activo.id, capas: decorado.length, hechas, llevado: llevado?.id || null, ante: ANTE, establo: frenteEstablo,
        heroe: { x: activo.x, z: activo.z }, marcas: Object.fromEntries(Object.entries(marcas).map(([k, m]) => [k, { x: m.x, z: m.z, rey: m.rey?.id || null, ayuda: !!m.ayuda }])),
        reyes: Object.fromEntries(IDS.map(id => [id, { x: reyes[id].x, z: reyes[id].z, estado: reyes[id].estado, ayuda: !!reyes[id].ayuda, anim: reyes[id].nombre }])),
        regalos: Object.fromEntries(Object.values(regalos).map(r => [r.id, { x: r.x, z: r.z, y: r.objeto.position.y, estado: r.estado, rey: r.rey || null, etiqueta: r.letrero.visible, ayuda: r.letrero.material.color.getHex() !== 0xffffff }])),
        verbos: opciones.map(v => ({ forma: v.forma, x: v.x, z: v.z })), correcta: parte === 'C' ? preguntas[indice] || null : parte === 'B' ? NIVEL3.entregas[indice] || null : null, accionPosible: document.getElementById('accion').classList.contains('posible'), total: preguntas.length, regla: !document.getElementById('regla').hidden }),
    },
  };
  return nivel;
}
