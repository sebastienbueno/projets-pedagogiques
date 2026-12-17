// Niveau 4 « La inauguración » : le soir de l'inauguration, devant le grand mur d'enduit et la fresque restaurée (6,3 m de haut,
// js/decorado.js). À droite de la fresque, le pupitre (cartel.glb agrandi à 1,6 m) et sa plaque vide.
// Ouverture : la nuit tombe, les huit invités (tous différents, js/visitantes.js) arrivent et s'installent devant la fresque,
// l'héroïne va au pupitre. « Hoy es la inauguración. Presento el mural restaurado al público. »
// Le geste du niveau : le projecteur. Dans la nuit, le mur est sombre ; la manette promène un faisceau de lumière (un disque net)
// sur le mur. Pour chaque ligne du cartel, les mots possibles sont écrits çà et là sur le mur, invisibles dans le noir : on ne
// les voit que dans le faisceau. L'élève garde la lumière sur le bon mot (le bord du faisceau se remplit en 1,2 s) : le public
// applaudit et la ligne s'inscrit sur la plaque. Mauvais mot : « No. Leo otra vez. ». Aide après deux erreurs : le bon mot
// apparaît et clignote, même hors du faisceau. Démonstration au début : « Muevo el foco con la palanca. Ilumino la palabra correcta. »
// Fin : la lumière revient, le cartel complet lisible dix secondes ; le public applaudit, l'héroïne lève les bras, la maîtresse
// arrive et montre le cartel ; puis l'écran final. La maîtresse n'est pas là pendant l'exercice.
// Rien n'est flou : le noir est un voile uni de la couleur du soubassement, percé d'un disque net.
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { TXT, NIVELES } from '../datos.js';
import { patio, enCuadro, sombra, vista, noche } from '../escena.js';
import { Personaje } from '../personaje.js';
import { Jugador } from '../jugador.js';
import { conectar, direccion } from '../controles.js';
import { alturaSuelo, PATIO } from '../patio.js';
import { soltar, forzada } from '../camara.js';
import { montarMurales } from '../decorado.js';
import { cine, sonido } from '../cine.js';
import { ponerAtril } from '../atril.js';
import { vestir, ELENCO } from '../visitantes.js';

// (mêmes valeurs dans pruebas/encuadre.mjs)
export const ATRIL = { x: 4.7, z: -3.4, alto: 1.6 };             // le pupitre, à droite de la fresque
export const HEROINA = { x: 3.75, z: -2.7 };                     // l'héroïne au pupitre
// Les places du public, sur deux rangs devant la fresque ; d'où arrive chacun (le fond de la cour)
export const PUBLICO = [[-3.4, 1.4], [-2.0, 0.9], [-0.6, 1.3], [0.8, 1.0], [2.2, 1.5], [-2.8, 2.7], [-0.1, 2.6], [1.6, 2.8]].map(([x, z]) => ({ x, z }));
const LLEGADA = PUBLICO.map((p, i) => ({ x: p.x * 1.4 + (i % 2 ? 1 : -1), z: 10.5 + (i % 3) * 0.9 }));
// Le faisceau : son rayon (m), sa vitesse sous la manette (m/s), le rectangle du mur où il va ; le temps qu'il faut garder la
// lumière sur un mot (s)
export const FOCO = { r: 1.55, vx: 4.2, vy: 3.2, x: 6.0, y0: 0.9, y1: 6.4, tiempo: 1.2 };
// Où peuvent être écrits les mots, sur le mur (x, hauteur) : sur la fresque et autour, loin du pupitre
export const SITIOS = [[-4.6, 5.6], [-1.5, 6.0], [1.8, 5.5], [5.0, 5.7], [-3.3, 3.9], [0.2, 3.6], [3.5, 3.8], [-4.9, 1.9], [-1.6, 1.8], [1.7, 2.1]].map(([x, y]) => ({ x, y }));
const LETRA = 0.62;                                              // hauteur des lettres sur le mur (m)
// La vue du projecteur : de la cour, à hauteur d'homme ; le mur de 0,3 m (bas) à 7 m (haut, sous la consigne), le public de dos
const VISTA = { z: 7.5, y: 2.8, bas: -0.5, haut: 7.0, consigna: 215 };   // bas : sous le pied du mur, les têtes du public en silhouette
const APERTURA = { pos: [0, 4.6, 16.5], mira: [0, 2.2, -4], fov: 56 };
const FIESTA = { pos: [1.4, 3.4, 9.6], mira: [1.4, 2.4, -4], fov: 56 };   // le plan de fin : le public de dos, l'héroïne, la maîtresse, le pupitre et la fresque
const VELO = 0.8;                                               // l'opacité du noir sur le mur, la nuit venue

export function nivel4({ estado, pie, guardar, terminar, profe }) {
  const N = NIVELES[3], A = N.a, c = cine();
  const mundo = new THREE.Group(); patio.escena.add(mundo);
  const [mural] = montarMurales(3);
  const zMuro = PATIO.muroFondo, v = new THREE.Vector3();
  let parte = 'intro', n = 0, errores = 0, pausa = true, primero = true, escritas = 0, maestra = null, guia = null, oscuro = 0, progreso = 0, ayuda = null, reloj = 0;
  estado.cuentas[3] = 0; pie();

  const heroe = new Jugador(estado.heroe, 0, 6.5); mundo.add(heroe.g); heroe.quieto = true; heroe.g.rotation.y = Math.PI;

  // --- Le pupitre et sa feuille, où les lignes s'inscrivent ----------------------------------------
  const at = ponerAtril(mundo, ATRIL.x, alturaSuelo(ATRIL.z), ATRIL.z, ATRIL.alto), hoja = at.hoja;
  const completas = A.items.map(([texto, buena]) => { const [antes, despues] = texto.split('____'); return [antes, buena, despues]; });
  const tinta = hoja.getContext('2d'), MARCO = 9, BORDE = 46;
  const fuente = (px) => `700 ${px}px AH`;
  // la taille des lettres : la plus grande qui laisse tenir la ligne la plus longue, et cinq lignes dans la hauteur
  tinta.font = fuente(100);
  const larga = Math.max(...completas.map((l) => tinta.measureText(l.join('')).width));
  const fila = (hoja.height - 2 * BORDE) / completas.length, cuerpo = Math.floor(Math.min(fila * 0.62, 100 * (hoja.width - 2 * BORDE - 10) / larga));
  function pintarHoja(k = 1) {   // k : avancée de la dernière ligne écrite (0 à 1)
    const W = hoja.width, H = hoja.height;
    tinta.fillStyle = '#FBF6E6'; tinta.fillRect(0, 0, W, H);
    tinta.fillStyle = '#261D18'; tinta.fillRect(0, 0, W, MARCO); tinta.fillRect(0, H - MARCO, W, MARCO); tinta.fillRect(0, 0, MARCO, H); tinta.fillRect(W - MARCO, 0, MARCO, H);
    tinta.font = fuente(cuerpo); tinta.textBaseline = 'middle'; tinta.textAlign = 'left';
    for (let i = 0; i < escritas; i++) {
      const y = BORDE + fila * (i + 0.5); let x = BORDE;
      tinta.save();
      if (i === escritas - 1 && k < 1) { tinta.beginPath(); tinta.rect(0, y - fila / 2, BORDE + (W - 2 * BORDE) * k, fila); tinta.clip(); }   // la ligne s'écrit de gauche à droite
      completas[i].forEach((trozo, j) => { tinta.fillStyle = j === 1 ? '#B5402A' : '#261D18'; tinta.fillText(trozo, x, y); x += tinta.measureText(trozo).width; });
      tinta.restore();
    }
    at.refrescar();
  }
  pintarHoja();
  const escribir = () => new Promise((fin) => {   // une ligne de plus, en 0,8 s
    escritas++; let t = 0;
    const q = c.cada((dt) => { t += dt; const k = c.rapido ? 1 : Math.min(1, t / 0.8); pintarHoja(k); if (k >= 1) { q(); fin(); } });
  });
  const vistaPlaca = () => at.vista(patio.camara.aspect, vista.h / ui.medida.s);
  // le haut du mur à « consigna » px sous le haut de l'image, son bas au bas de l'image
  function vistaFoco() {
    const H = vista.h / ui.medida.s, D = VISTA.z - zMuro, k = 1 - 2 * VISTA.consigna / H;
    const alto = Math.atan2(VISTA.haut - VISTA.y, D), bajo = Math.atan2(VISTA.bas - VISTA.y, D);
    let a = bajo, b = alto;
    for (let i = 0; i < 24; i++) { const e = (a + b) / 2; if (Math.tan(alto - e) > k * Math.tan(e - bajo)) a = e; else b = e; }
    const eje = (a + b) / 2;
    return { pos: [0, VISTA.y, VISTA.z], mira: [0, VISTA.y + Math.tan(eje) * D, zMuro], fov: 2 * THREE.MathUtils.radToDeg(eje - bajo) };
  }

  // --- La nuit : le voile sombre sur le mur, percé par le faisceau ----------------------------------
  const foco = new THREE.Vector3(0, 3.4, FOCO.r * 0);   // x, y : le centre du faisceau sur le mur ; z : son rayon
  const uFoco = { value: foco }, uVelo = { value: 0 };
  const vert = 'varying vec2 vUv; varying vec3 vPos; void main() { vUv = uv; vec4 p = modelMatrix * vec4(position, 1.0); vPos = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
  const velo = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), new THREE.ShaderMaterial({
    uniforms: { foco: uFoco, velo: uVelo }, transparent: true, depthWrite: false, vertexShader: vert,
    // couleur du soubassement (humo), en valeurs de l'écran
    fragmentShader: 'uniform vec3 foco; uniform float velo; varying vec3 vPos; void main() { if (distance(vPos.xy, foco.xy) < foco.z) discard; gl_FragColor = vec4(0.149, 0.114, 0.094, velo); }',
  }));
  velo.position.set(0, 8.9, zMuro + 0.16); velo.renderOrder = 5; mundo.add(velo);
  // le bord du faisceau : un anneau fin, et l'arc ocre qui se remplit pendant qu'on garde la lumière sur un mot
  const mat = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, depthWrite: false });
  const borde = new THREE.Mesh(new THREE.RingGeometry(FOCO.r - 0.05, FOCO.r + 0.03, 64), mat(0xFBF6E6));
  const arco = new THREE.Mesh(new THREE.RingGeometry(FOCO.r - 0.02, FOCO.r + 0.16, 64, 1, Math.PI / 2, 0.001), mat(0xD9962B));
  const filo = new THREE.Mesh(new THREE.RingGeometry(FOCO.r + 0.16, FOCO.r + 0.2, 64), mat(0x261D18));
  for (const m of [borde, arco, filo]) { m.renderOrder = 7; m.visible = false; m.position.z = zMuro + 0.2; mundo.add(m); }
  function ponerArco(k) {
    const l = Math.max(0.001, k) * Math.PI * 2;   // de midi, dans le sens des aiguilles (un angle négatif retournerait les faces : invisibles)
    arco.geometry.dispose(); arco.geometry = new THREE.RingGeometry(FOCO.r - 0.02, FOCO.r + 0.16, 64, 1, Math.PI / 2 - l, l);
  }

  // --- Les mots sur le mur : visibles seulement dans le faisceau (ou en aide, clignotants) ----------
  let palabras = [];
  function ponerPalabras(lista) {
    quitarPalabras();
    const sitios = SITIOS.slice().sort(() => Math.random() - 0.5);
    palabras = lista.map((palabra, i) => {
      const k = document.createElement('canvas'), ctx = k.getContext('2d'), T = 120;
      ctx.font = `${T}px Slab`; const w = Math.ceil(ctx.measureText(palabra).width) + 40;
      k.width = w; k.height = Math.round(T * 1.5);
      ctx.font = `${T}px Slab`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      ctx.fillStyle = '#261D18'; ctx.fillText(palabra, w / 2 + 9, k.height / 2 + 9);   // ombre décalée, nette
      ctx.fillStyle = '#FBF6E6'; ctx.fillText(palabra, w / 2, k.height / 2);
      const tex = new THREE.CanvasTexture(k);   // valeurs de l'écran, rendues telles quelles
      const ancho = LETRA * 1.5 * w / k.height, alto = LETRA * 1.5, siempre = { value: 0 };
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.ShaderMaterial({
        uniforms: { mapa: { value: tex }, foco: uFoco, siempre }, transparent: true, depthWrite: false, vertexShader: vert,
        fragmentShader: 'uniform sampler2D mapa; uniform vec3 foco; uniform float siempre; varying vec2 vUv; varying vec3 vPos; void main() { vec4 t = texture2D(mapa, vUv); float a = t.a * max(step(distance(vPos.xy, foco.xy), foco.z), siempre); if (a < 0.02) discard; gl_FragColor = vec4(t.rgb, a); }',
      }));
      const s = sitios[i]; m.position.set(s.x, s.y, zMuro + 0.18); m.renderOrder = 6; mundo.add(m);
      return { palabra, m, tex, siempre, x: s.x, y: s.y, ancho, rechazada: false };
    });
  }
  function quitarPalabras() { palabras.forEach((p) => { mundo.remove(p.m); p.tex.dispose(); p.m.material.dispose(); }); palabras = []; }
  // le mot sous le faisceau : son centre près du centre du faisceau
  const bajoFoco = () => palabras.find((p) => Math.abs(foco.x - p.x) < Math.max(0.55, p.ancho * 0.38) && Math.abs(foco.y - p.y) < 0.6) || null;

  // --- Le public -----------------------------------------------------------------------------
  const invitados = PUBLICO.map((L, i) => {
    const E = ELENCO[i], p = new Personaje(E.modelo), V = E.modelo === 'visitante' ? vestir(p.g, E.traje) : null;
    p.g.add(sombra(0.5 * (V ? V.ancho : p.g.userData.alto / 1.75)));
    const D = LLEGADA[i]; p.g.position.set(D.x, alturaSuelo(D.z), D.z); p.g.rotation.y = Math.PI;
    mundo.add(p.g);
    return Object.assign(p, { sitio: L, llegado: false, aplauso: 0, traje: V ? [V.camisa, V.pantalon, V.faja, V.sombrero].map((k) => k.getHexString()).join('-') : E.modelo });
  });
  const girarHacia = (q, x, z, dt, k = 6) => { let r = Math.atan2(x - q.g.position.x, z - q.g.position.z) - q.g.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); q.g.rotation.y += r * Math.min(1, dt * k); };
  const aplaudir = (s = 2.4) => invitados.forEach((q) => { q.aplauso = s; q.poner('Applaudissements_debout'); });

  const mandos = ui.mandos({ guia: true }); document.getElementById('mandos').style.visibility = 'hidden';
  mandos.accion.style.display = 'none';
  conectar(mandos, { accion() {}, mover: ui.quitarGuia });

  // la nuit tombe (ou la lumière revient) en « dur » secondes
  const anochecer = (hasta, dur) => new Promise((fin) => {
    const desde = oscuro; let t = 0;
    const q = c.cada((dt) => { t += dt; const k = c.rapido ? 1 : Math.min(1, t / dur); oscuro = desde + (hasta - desde) * k; noche(oscuro); uVelo.value = VELO * oscuro; if (k >= 1) { q(); fin(); } });
  });
  // le faisceau s'allume (r : son rayon, de 0 à FOCO.r)
  const encender = (on, dur = 0.5) => new Promise((fin) => {
    let t = 0; const r0 = foco.z, r1 = on ? FOCO.r : 0;
    const q = c.cada((dt) => { t += dt; const k = c.rapido ? 1 : Math.min(1, t / dur); foco.z = r0 + (r1 - r0) * k; if (k >= 1) { q(); fin(); } });
  });
  const irFoco = (x, y) => new Promise((fin) => { guia = new THREE.Vector2(x, y); const q = c.cada(() => { if (c.rapido) foco.set(x, y, foco.z); if (Math.hypot(foco.x - x, foco.y - y) < 0.05) { q(); fin(); } }); });

  // --- Ouverture : la nuit tombe, le public arrive, l'héroïne va au pupitre ----------------------
  async function presentar() {
    const tocar = () => c.saltar(); addEventListener('pointerdown', tocar); addEventListener('keydown', tocar);
    profe?.('', saltarEtapa);
    c.plano(APERTURA);
    ui.frase(A.apertura, { tarde: true });
    invitados.forEach((q, i) => { q.retraso = 0.4 + i * 0.35; });
    const llegada = c.ir(heroe, HEROINA.x, HEROINA.z, 2.2, 'Walking');
    await Promise.all([anochecer(1, 6), c.espera(6.5)]);
    await llegada; c.girar(heroe, Math.PI, 0.4);
    invitados.forEach((q) => { if (!q.llegado) { q.g.position.set(q.sitio.x, alturaSuelo(q.sitio.z), q.sitio.z); q.llegado = true; q.poner('Idle'); } });
    await c.travelling(vistaFoco(), 2.0);
    ui.consigna(A.consigna, { tarde: true });
    await c.espera(1.6);
    // la démonstration : le faisceau s'allume et parcourt le mur ; les mots de la première ligne y apparaissent
    ponerPalabras([A.items[0][1], ...A.items[0][2]]);
    ui.frase(A.demo, { tarde: true });
    document.getElementById('mandos').style.visibility = '';
    foco.set(-4.5, 5.0, 0); borde.visible = filo.visible = true;
    await encender(true);
    for (const p of [...palabras].sort((a, b) => a.x - b.x)) { await irFoco(p.x, p.y); await c.espera(0.7); }
    await irFoco(0, 3.4);
    removeEventListener('pointerdown', tocar); removeEventListener('keydown', tocar); c.saltar(false);
    guia = null; foco.z = FOCO.r; parte = 'a'; item();
  }

  // --- Une ligne du cartel ------------------------------------------------------------------
  function item() {
    const [texto, buena, otras] = A.items[n];
    errores = 0; primero = true; progreso = 0; ayuda = null; pie();
    ponerPalabras([buena, ...otras].sort(() => Math.random() - 0.5));
    ui.consigna(A.consigna, { tarde: true, pregunta: texto });
    profe?.(buena, saltarEtapa);
    pausa = false;
  }
  async function elegir(p) {
    const [texto, buena] = A.items[n];
    pausa = true; progreso = 0;
    if (p.palabra !== buena) {
      primero = false; errores++; p.rechazada = true;
      ui.frase(TXT.no, { tarde: true, tiembla: true });
      if (errores >= 2) ayuda = palabras.find((o) => o.palabra === buena);
      await c.espera(1.4);
      ui.consigna(A.consigna, { tarde: true, pregunta: texto }); pausa = false; return;
    }
    // Réussite : le public applaudit, la phrase complète ; la caméra va à la plaque, où la ligne s'inscrit
    sonido(); ayuda = null; p.siempre.value = 1;
    if (primero) estado.cuentas[3]++;
    pie(); ui.gotas(); aplaudir(); heroe.poner('Saluer');
    ui.frase(completas[n].map((t, j) => (j === 1 ? `<b>${t}</b>` : t)).join(''), { tarde: true });
    await c.espera(1.6);
    c.desdeJuego(); await c.travelling(vistaPlaca(), 0.9);
    await escribir();
    await c.espera(1.0);
    heroe.poner('Idle'); c.girar(heroe, Math.PI, 0.3);
    if (++n === A.items.length) return acabar();
    await c.travelling(vistaFoco(), 0.9);
    item();
  }

  async function acabar() {
    parte = 'fin'; pausa = true; ayuda = null; quitarPalabras();
    document.getElementById('mandos').style.visibility = 'hidden';
    estado.abiertos = Math.max(estado.abiertos, 3); guardar(); pie(); profe?.('', saltarEtapa);
    // la lumière revient ; le cartel complet : les cinq lignes, lisibles dix secondes
    ui.quitarConsigna();
    await encender(false, 0.4); borde.visible = arco.visible = filo.visible = false;
    anochecer(0, 2.0);
    if (!forzada.activa) { c.desdeJuego(); await c.travelling(vistaPlaca(), 0.9); }
    await c.espera(10);
    // puis la fête : le public applaudit, l'héroïne lève les bras, la maîtresse arrive et montre le cartel
    oscuro = 0; noche(0); uVelo.value = 0;
    invitados.forEach((q) => { q.g.rotation.y = Math.atan2(ATRIL.x - q.g.position.x, ATRIL.z - q.g.position.z); q.aplauso = 1e9; q.poner('Applaudissements_debout'); });
    heroe.g.position.set(3.2, alturaSuelo(-1.9), -1.9); heroe.g.rotation.y = 0.2; heroe.poner('Victoire');
    maestra = new Personaje('maestra_muralista'); maestra.g.add(sombra(0.55)); maestra.g.position.set(7.2, alturaSuelo(-4.6), -4.6); mundo.add(maestra.g);
    ui.lluvia(true);
    c.ir(maestra, 5.9, -2.3, 2.4).then(() => { maestra.g.rotation.y = -1.9; maestra.poner('Pointer'); });
    await c.travelling(FIESTA, 1.8);
    await c.espera(6.5);
    terminar();
  }

  // --- Mode professeur : « Saltar » passe à l'étape suivante, sans compter de réussite ---
  function saltarEtapa() {
    if (parte === 'fin') return terminar();
    if (parte === 'intro') return c.saltar();
    if (pausa) return;
    escritas++; pintarHoja();   // la ligne s'inscrit sans animation
    if (++n < A.items.length) item(); else acabar();
  }

  // --- Chaque image ------------------------------------------------------------------
  const quitar = enCuadro((dt) => {
    reloj += dt;
    heroe.mover(dt, null, 2.2);
    // le faisceau : seul pendant la démonstration, sinon sous la manette
    if (guia) { const dx = guia.x - foco.x, dy = guia.y - foco.y, l = Math.hypot(dx, dy), paso = 3.6 * dt; if (l <= paso) foco.set(guia.x, guia.y, foco.z); else { foco.x += dx / l * paso; foco.y += dy / l * paso; } }
    else if (!pausa) { const d = direccion(); if (d) { foco.x += d.x * d.fuerza * FOCO.vx * dt; foco.y += d.y * d.fuerza * FOCO.vy * dt; } }
    foco.x = Math.max(-FOCO.x, Math.min(FOCO.x, foco.x)); foco.y = Math.max(FOCO.y0, Math.min(FOCO.y1, foco.y));
    for (const m of [borde, arco, filo]) { m.position.x = foco.x; m.position.y = foco.y; m.scale.setScalar(Math.max(0.001, foco.z / FOCO.r)); }
    // garder la lumière sur un mot : l'arc se remplit ; un mot refusé ne compte plus tant que le faisceau ne l'a pas quitté
    const p = parte === 'a' && !pausa ? bajoFoco() : null;
    for (const o of palabras) if (o.rechazada && o !== p) o.rechazada = false;
    if (p && !p.rechazada) { progreso += dt / FOCO.tiempo; if (progreso >= 1) elegir(p); } else progreso = Math.max(0, progreso - dt * 3);
    arco.visible = progreso > 0.01 && foco.z > 0.1; if (arco.visible) ponerArco(Math.min(1, progreso));
    // l'aide : le bon mot apparaît et clignote
    for (const o of palabras) if (o !== ayuda && !(parte === 'a' && pausa && o.siempre.value === 1)) o.siempre.value = 0;
    if (ayuda) ayuda.siempre.value = Math.floor(reloj / 0.35) % 2 ? 1 : 0;
    // le public : il arrive à sa place, puis regarde la fresque ; il applaudit un moment après chaque ligne
    for (const q of invitados) {
      if (!q.llegado) {
        if ((q.retraso -= dt) < 0) {
          const g = q.g.position, dx = q.sitio.x - g.x, dz = q.sitio.z - g.z, d = Math.hypot(dx, dz), paso = 1.9 * dt;
          if (d <= paso) { g.set(q.sitio.x, alturaSuelo(q.sitio.z), q.sitio.z); q.llegado = true; q.poner('Idle'); }
          else { g.x += dx / d * paso; g.z += dz / d * paso; g.y = alturaSuelo(g.z); girarHacia(q, q.sitio.x, q.sitio.z, dt, 8); q.poner('Walking'); }
        }
      } else {
        if (q.aplauso > 0 && (q.aplauso -= dt) <= 0) q.poner('Idle');
        if (q.aplauso < 1e8) girarHacia(q, 0, zMuro, dt, 3);
      }
      q.avanzar(dt);
    }
    maestra?.avanzar(dt);
  });

  presentar();
  if (window.__juego) window.__juego.nivel = {
    heroe: heroe.g, mural, murales: [mural], saltar: () => c.saltar(), pasar: saltarEtapa, placa: at.P, hoja, vistas: { placa: vistaPlaca, foco: vistaFoco, FIESTA },
    apuntar: (x, y) => { foco.x = x; foco.y = y; },
    ir: (k) => { n = k; escritas = k; pintarHoja(); item(); },   // test : aller directement à la ligne k
    trajes: () => new Set(invitados.map((q) => q.traje)).size,   // test : le nombre de tenues différentes
    ver: () => ({
      parte, n, pausa, errores, escritas, progreso, oscuro, demo: !!guia, maestra: !!maestra, foco: { x: foco.x, y: foco.y, r: foco.z },
      ayuda: ayuda?.palabra || '', heroe: { x: heroe.g.position.x, z: heroe.g.position.z, clip: heroe.clip },
      palabras: palabras.map((o) => ({ palabra: o.palabra, buena: o.palabra === A.items[n]?.[1], x: o.x, y: o.y })),
      invitados: invitados.map((q) => ({ x: q.g.position.x, z: q.g.position.z, clip: q.clip, llegado: q.llegado, alto: q.g.userData.alto })),
    }),
  };

  return () => {
    quitar(); c.cortar(); soltar(); ui.lluvia(false); quitarPalabras(); noche(0);
    mandos.accion.style.display = ''; document.getElementById('mandos').style.visibility = '';
    mural.quitar(); at.quitar(); patio.escena.remove(mundo);
  };
}
