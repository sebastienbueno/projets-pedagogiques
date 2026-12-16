// Niveau 3 « Los dos muros », en fin de journée. Deux fresques de même hauteur derrière les arcs latéraux : à gauche celle de
// Rivera sous le bandeau « RIVERA », à droite celle d'Orozco sous le bandeau « OROZCO », chacune couverte de quatre plaques.
// On joue sur les murs, au doigt, avec le pinceau (brocha.glb) : ni manette ni bouton.
// Partie A : une carte (mot ou phrase) s'affiche ; l'élève touche le mur du bon peintre, le héros y court. Bon mur : la caméra
// s'approche, et l'élève frotte l'enduit d'une plaque avec le pinceau : la fresque apparaît sous son doigt, puis le reste de
// la plaque tombe. Mauvais mur : « No. Leo otra vez. », le héros revient. Aide après deux erreurs : le bon bandeau clignote.
// Partie B : devant le mur du peintre de la phrase, son pupitre (la phrase à trou sur la plaque) et trois pots étiquetés.
// L'élève touche le pot du bon verbe : le pinceau y trempe. Bon verbe : gros plan sur la plaque, et l'élève peint le verbe
// dans le trou de la phrase. Aide après deux erreurs : le bouton « La regla ». Réussite : gouttes, phrase complète.
// Aucun personnage du jeu autre que le héros.
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { TXT, NIVELES } from '../datos.js';
import { crear } from '../cargador.js';
import { patio, enCuadro, aPantalla, sombra, vista } from '../escena.js';
import { Jugador } from '../jugador.js';
import { alturaSuelo, PATIO } from '../patio.js';
import { soltar } from '../camara.js';
import { montarMurales } from '../decorado.js';
import { cine, sonido } from '../cine.js';
import { ponerAtril } from '../atril.js';
import { crearPincel, bajoElDedo, enLienzo } from '../pincel.js';

const ANIL = '#2C5C8A', ROJO = '#B5402A', HUMO = '#261D18', CREMA = '#FBF6E6', CAL = '#EFE6D0', OCRE = '#D9962B';
// (mêmes valeurs dans pruebas/encuadre.mjs)
export const CAM = { y: 2.0, z: 10.0 };            // la vue d'ensemble : du milieu de la cour, chaque fresque se voit entière dans son arc
export const BORDE = 8.9;                          // demi-largeur de mur que la vue d'ensemble doit montrer (les fresques vont jusqu'à 8,45 m)
export const CERCA = { y: 2.2, z: 1.0 };           // le plan rapproché sur un mur : la caméra devant son arc
export const TALLER = { x: 4.6, y: 2.6, z: 6.2 };  // partie B : le pupitre, les pots et le héros devant le mur du peintre
export const BOTES = { x: [4.9, 5.8, 6.7], z: 0.3, alto: 0.45 };
export const ATRIL = { x: 3.2, z: -0.4, alto: 1.6 };
const SITIO = { x: 2.2, z: -0.2 };                 // partie B : la place du héros, à côté du pupitre
const INICIO = { x: 0, z: 0.4 }, PIE = { x: 4.6, z: -1.2 };   // le milieu de la cour ; le pied de chaque arc latéral
const CORRE = 5.2, MARGEN = 44, RADIO = 0.3, HECHO = 0.72, CUERPO = 92;    // il court (m/s) ; rayon du pinceau sur le mur (m) ; part de plaque à dégager
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), ABAJO = new THREE.Vector3(0, -1, 0), FONDO = new THREE.Vector3(0, 0, -1);
const rad = THREE.MathUtils.degToRad, deg = THREE.MathUtils.radToDeg;

// La vue d'ensemble : les deux fresques tiennent dans la largeur, leurs bandeaux touchent presque le haut de l'image.
// aspecto : largeur / hauteur de l'image 3D ; H : sa hauteur en pixels de scène ; tope : hauteur du bas des bandeaux (m)
export function vistaGeneral(aspecto, H, tope) {
  const D = CAM.z - PATIO.muroFondo, t = Math.max(Math.tan(rad(13)), BORDE / D / aspecto);
  const eje = Math.atan((tope - CAM.y) / D) - Math.atan(t * (1 - 2 * 96 / H));   // le bas des bandeaux à 96 px du haut
  return { pos: [0, CAM.y, CAM.z], mira: [0, CAM.y + Math.tan(eje) * D, PATIO.muroFondo], fov: 2 * deg(Math.atan(t)) };
}
// Un mur de près, de face : la fresque se range du côté de son mur, le cartel prend l'autre côté.
// m : { x, z, abajo, alto, ancho } ; W, H : largeur de la scène et hauteur de l'image 3D, en pixels de scène
export function vistaCerca(m, W, H) {
  const s = Math.sign(m.x), D = CERCA.z - m.z;
  const P = Math.min((H - 150) / (m.alto + 0.1), (W - 3 * MARGEN - 430) / m.ancho);   // pixels de scène par mètre, sur le mur
  const wpx = m.ancho * P, cx = m.x - s * (W / 2 - MARGEN - wpx / 2) / P;
  return {
    vista: { pos: [cx, CERCA.y, CERCA.z], mira: [cx, m.abajo + m.alto / 2 + 38 / P, m.z], fov: 2 * deg(Math.atan(H / 2 / (P * D))) },
    lado: { left: Math.round(s > 0 ? MARGEN : wpx + 2 * MARGEN), width: Math.round(W - wpx - 3 * MARGEN), top: 250 }, px: m.alto * P };
}
// Partie B : la fresque du peintre et son bandeau en haut, le pied des pots en bas. s : −1 à gauche (Rivera), 1 à droite (Orozco)
export function vistaTaller(s, H, tope) {
  const D = TALLER.z - PATIO.muroFondo, a = (tope - TALLER.y) / D, b = (TALLER.y - PATIO.sueloPatio) / (TALLER.z - BOTES.z);
  const f = (H - 130) / (a + b), eje = -b + (H / 2 - 40) / f;   // le pied des pots à 40 px du bas, le bas du bandeau à 90 px du haut
  return { pos: [s * TALLER.x, TALLER.y, TALLER.z], mira: [s * TALLER.x, TALLER.y + eje * D, PATIO.muroFondo], fov: 2 * deg(Math.atan(H / 2 / f)) };
}

export function nivel3({ estado, pie, guardar, terminar, profe }) {
  const N = NIVELES[2], A = N.a, B = N.b, c = cine();
  const mundo = new THREE.Group(); patio.escena.add(mundo);
  const murales = montarMurales(2);
  const placas = murales.map((m) => Object.keys(m.piezas).sort(() => Math.random() - 0.5));   // l'ordre des plaques, au hasard
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  let parte = 'intro', n = 0, errores = 0, primero = true, reglaVista = false, fijo = null, espera = null, dedo = null, ultimo = null, progreso = 0, quieto = 0, enPlaca = false;
  estado.cuentas[2] = 0; pie();

  const heroe = new Jugador(estado.heroe, INICIO.x, INICIO.z); mundo.add(heroe.g); heroe.quieto = true;
  const pincel = crearPincel(mundo);
  const bandas = A.carteles.map((texto, i) => ui.rotulo(texto, { banda: i ? ROJO : ANIL }));
  const quitarAyuda = () => bandas.forEach((b) => b.el.classList.remove('parpadea'));
  document.getElementById('mandos').style.visibility = 'hidden';   // ni manette ni bouton : tout se fait au doigt, sur les murs

  // --- Les vues, recalculées si la fenêtre change -------------------------------------------
  const tope = murales[0].abajo + murales[0].alto + 0.12, alturaImagen = () => vista.h / ui.medida.s;
  const general = () => vistaGeneral(patio.camara.aspect, alturaImagen(), tope);
  const cerca = (i) => vistaCerca(murales[i], ui.medida.w, alturaImagen());
  const taller = (i) => vistaTaller(i ? 1 : -1, alturaImagen(), tope);
  // la caméra va d'un plan à l'autre, puis y reste (« fijo » la tient à jour si la fenêtre change)
  const camara = async (f, dur) => { fijo = null; await c.travelling(f(), dur); fijo = f; };
  // Le cartel de consigne : dans la travée du milieu (vue d'ensemble), ou du côté libre de l'image
  const centro = () => { const W = ui.medida.w, ancho = Math.round(Math.min(1100, W * 0.5 - 40)); return { left: Math.round((W - ancho) / 2), width: ancho, top: 24 }; };
  const mitad = (i) => { const W = ui.medida.w, ancho = Math.round(Math.min(900, W / 2 - 2 * MARGEN)); return { left: i ? MARGEN : Math.round(W - MARGEN - ancho), width: ancho, top: 34 }; };
  const consigna = (partes, pregunta = '', lado = centro()) => ui.consigna(partes, { tarde: true, pregunta, lado });
  const frase = (texto, extra = {}) => ui.frase(texto, { tarde: true, lado: centro(), ...extra });

  // --- L'attente d'un geste de l'élève ---------------------------------------------------
  // tipo : 'muro' (toucher un mur), 'frote' (frotter l'enduit), 'bote' (toucher un pot), 'pinta' (peindre le verbe)
  const pedir = (tipo, datos = {}) => new Promise((r) => { progreso = 0; quieto = 0; espera = { tipo, r, ...datos }; });
  const resolver = (valor) => { const e = espera; espera = null; dedo = null; ultimo = null; e?.r(valor); };

  // Le rectangle d'une fresque à l'écran, bandeau compris (pixels du canvas)
  function rectMuro(i) {
    const m = murales[i], a = aPantalla(v.set(m.x - m.ancho / 2, m.abajo + m.alto, m.z)), b = aPantalla(w.set(m.x + m.ancho / 2, m.abajo, m.z)), s = ui.medida.s;
    return { x0: a.x - 50 * s, x1: b.x + 50 * s, y0: a.y - 110 * s, y1: b.y + 50 * s };
  }
  const muroEn = (q) => [0, 1].findIndex((i) => { const r = rectMuro(i); return q.x > r.x0 && q.x < r.x1 && q.y > r.y0 && q.y < r.y1; });

  // --- Partie A : frotter l'enduit ---------------------------------------------------------
  const enMuro = (m, p) => [(p.x - m.x) / m.ancho + 0.5, 1 - (p.y - m.abajo) / m.alto];
  const pincelMuro = (m, p, giro = -0.55) => pincel.poner(v.copy(p).setZ(m.z + 0.05), X, Y, Z, { giro, escala: 1.1 });
  // le pinceau passe de son dernier point à celui-ci : l'enduit s'en va tout le long
  function frotar(m, placa, p) {
    const desde = ultimo || p, pasos = Math.max(1, Math.ceil(desde.distanceTo(p) / (RADIO * 0.5)));
    for (let i = 1; i <= pasos; i++) { w.lerpVectors(desde, p, i / pasos); progreso = m.frotar(placa, ...enMuro(m, w), RADIO); }
    ultimo = (ultimo || new THREE.Vector3()).copy(p); pincelMuro(m, p);
  }
  // Le pinceau montre le geste : il frotte tout seul un coin de la plaque, puis attend le doigt
  const ensayoMuro = (m, placa) => new Promise((fin) => {
    const o = m.centro(placa), p = new THREE.Vector3(); let t = 0; ultimo = null;
    const q = c.cada((dt) => {
      t += dt; p.set(o.x + Math.sin(t * 8) * 0.34, o.y + 0.3 - t * 0.5, m.z);
      frotar(m, placa, p);
      if (t >= 1 || c.rapido) { q(); ultimo = null; fin(); }
    });
  });

  // --- Partie B : les pots, le pupitre et sa feuille ----------------------------------------
  const botes = [], talleres = [null, null];
  const puntaBote = (b, alto = 0) => v.copy(b.g.position).setY(b.g.position.y + BOTES.alto + alto);
  const pincelBote = (p, seco = false) => pincel.poner(p, X, ABAJO, FONDO, { inclina: 0.25, seco });
  function boteEn(q) {
    const s = ui.medida.s; let mejor = -1, d = 130 * s;
    botes.forEach((b, k) => {
      const arriba = aPantalla(puntaBote(b)), abajo = aPantalla(w.copy(b.g.position));
      const dx = Math.abs(q.x - arriba.x); if (dx < d && q.y > arriba.y - 120 * s && q.y < abajo.y + 40 * s) { d = dx; mejor = k; }
    });
    return mejor;
  }
  // Le pinceau trempe dans le pot touché
  const mojar = (b) => new Promise((fin) => {
    let t = 0; const q = c.cada((dt) => {
      t += dt; const k = Math.min(1, t / 0.75);
      pincelBote(puntaBote(b, 0.3 - 0.36 * Math.sin(k * Math.PI)));
      if (k >= 1 || c.rapido) { q(); fin(); }
    });
  });

  // La feuille du pupitre : la phrase, avec son trou à peindre. Les mots se rangent en lignes centrées.
  function prepararHoja(T, texto, palabras, verbo) {
    const x = T.at.hoja.getContext('2d'); x.font = `700 ${CUERPO}px AH`;
    const w = Math.ceil(Math.max(...palabras.map((p) => x.measureText(p).width)) + 76), pintura = document.createElement('canvas'); pintura.width = w; pintura.height = 126;
    Object.assign(T, { texto, verbo, cuerpo: CUERPO, pintura, celdas: new Uint8Array(14 * 4), hechas: 0 });
    componer(T); pintarHoja(T);
  }
  // infinitivo : faux une fois le verbe peint, la phrase complète se recompose sans l'infinitif entre parenthèses
  function componer(T, infinitivo = true) {
    const k = T.at.hoja, x = k.getContext('2d'), W = k.width, H = k.height, LADO = 62, FILA = 152;
    const [antes, despues] = T.texto.split('____'), palabrasDe = (t) => t.trim().split(' ').filter((t) => t && (infinitivo || t[0] !== '(')).map((t) => ({ t }));
    x.font = `700 ${CUERPO}px AH`; const esp = x.measureText(' ').width;
    const hueco = { hueco: true, w: T.pintura.width, h: T.pintura.height };
    const piezas = [...palabrasDe(antes), hueco, ...palabrasDe(despues)];
    for (const p of piezas) if (!p.hueco) { x.font = `${p.t[0] === '(' ? 400 : 700} ${CUERPO}px AH`; p.w = x.measureText(p.t).width; }
    const lineas = [[]]; let ancho = 0;
    for (const p of piezas) { if (ancho && ancho + esp + p.w > W - 2 * LADO) { lineas.push([]); ancho = 0; } lineas.at(-1).push(p); ancho += (ancho ? esp : 0) + p.w; }
    lineas.forEach((l, j) => {
      let px = (W - l.reduce((s, p) => s + p.w, 0) - esp * (l.length - 1)) / 2;
      for (const p of l) { p.x = px; p.y = (H - lineas.length * FILA) / 2 + FILA * (j + 0.5); px += p.w + esp; }
    });
    T.piezas = piezas; T.hueco = { x: hueco.x, y: hueco.y - hueco.h / 2, w: hueco.w, h: hueco.h };
  }
  function pintarHoja(T) {
    const k = T.at.hoja, x = k.getContext('2d'), W = k.width, H = k.height, M = 9;
    x.fillStyle = CREMA; x.fillRect(0, 0, W, H);
    x.fillStyle = HUMO; x.fillRect(0, 0, W, M); x.fillRect(0, H - M, W, M); x.fillRect(0, 0, M, H); x.fillRect(W - M, 0, M, H);
    x.textBaseline = 'middle'; x.textAlign = 'left';
    for (const p of T.piezas) if (!p.hueco) { const inf = p.t[0] === '('; x.font = `${inf ? 400 : 700} ${T.cuerpo}px AH`; x.fillStyle = inf ? ANIL : HUMO; x.fillText(p.t, p.x, p.y + 4); }
    pintarHueco(T);
  }
  // Le trou : un fond de chaux souligné ; la peinture ocre déposée par le pinceau ; le verbe n'apparaît que là où il y a de la peinture
  function pintarHueco(T) {
    const x = T.at.hoja.getContext('2d'), h = T.hueco;
    x.fillStyle = CAL; x.fillRect(h.x, h.y, h.w, h.h); x.fillStyle = HUMO; x.fillRect(h.x, h.y + h.h - 7, h.w, 7);
    x.drawImage(T.pintura, h.x, h.y);
    const k = document.createElement('canvas'); k.width = h.w; k.height = h.h; const y = k.getContext('2d');
    y.drawImage(T.pintura, 0, 0); y.globalCompositeOperation = 'source-in';
    y.font = `700 ${T.cuerpo}px AH`; y.textBaseline = 'middle'; y.textAlign = 'center'; y.fillStyle = HUMO; y.fillText(T.verbo, h.w / 2, h.h / 2 + 4);
    x.drawImage(k, h.x, h.y);
    T.at.refrescar();
  }
  // Le point de la plaque sous le doigt, en pixels de la feuille
  const enHoja = (T, p) => { const P = T.at.P, d = w.copy(p).sub(P.esquinas[0]); return [d.dot(P.U) / P.ancho * T.at.hoja.width, -d.dot(P.V) / P.alto * T.at.hoja.height]; };
  const deHoja = (T, x, y, destino = new THREE.Vector3()) => { const P = T.at.P; return destino.copy(P.esquinas[0]).addScaledVector(P.U, x / T.at.hoja.width * P.ancho).addScaledVector(P.V, -y / T.at.hoja.height * P.alto); };
  const pincelHoja = (T, p) => pincel.poner(v.copy(p).addScaledVector(T.at.P.N, 0.004), T.at.P.U, T.at.P.V, T.at.P.N, { giro: -0.5, inclina: 0.5, escala: 0.22 });
  function pintar(T, p) {
    const h = T.hueco, R = h.h * 0.4, [x1, y1] = enHoja(T, p), [x0, y0] = ultimo ? enHoja(T, ultimo) : [x1, y1];
    const pasos = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (R * 0.5))), k = T.pintura.getContext('2d');
    k.fillStyle = OCRE;
    for (let i = 1; i <= pasos; i++) {
      const px = x0 + (x1 - x0) * i / pasos - h.x, py = y0 + (y1 - y0) * i / pasos - h.y;
      if (px < -R || px > h.w + R || py < -R || py > h.h + R) continue;
      k.beginPath(); k.arc(px, py, R, 0, 7); k.fill();
      for (let j = 0; j < 4; j++) for (let i2 = 0; i2 < 14; i2++) {
        if (!T.celdas[j * 14 + i2] && Math.hypot((i2 + 0.5) / 14 * h.w - px, (j + 0.5) / 4 * h.h - py) < R) { T.celdas[j * 14 + i2] = 1; T.hechas++; }
      }
    }
    progreso = T.hechas / 56; ultimo = (ultimo || new THREE.Vector3()).copy(p);
    pintarHueco(T); pincelHoja(T, p);
  }
  const llenar = (T) => { const k = T.pintura.getContext('2d'); k.fillStyle = OCRE; k.fillRect(0, 0, T.hueco.w, T.hueco.h); componer(T, false); pintarHoja(T); };
  // Le pinceau montre le geste : un premier trait au début du trou
  const ensayoHoja = (T) => new Promise((fin) => {
    const h = T.hueco, p = new THREE.Vector3(); let t = 0; ultimo = null;
    const q = c.cada((dt) => {
      t += dt; pintar(T, deHoja(T, h.x + h.w * (0.1 + 0.2 * Math.min(1, t / 0.6)), h.y + h.h * 0.5, p));
      if (t >= 0.6 || c.rapido) { q(); ultimo = null; fin(); }
    });
  });

  // --- Le doigt ---------------------------------------------------------------------------
  function gesto(e) {
    quieto = 0;
    if (espera.tipo === 'frote') {
      const p = bajoElDedo(e, v.set(0, 0, espera.m.z), Z, new THREE.Vector3()); if (!p) return;
      frotar(espera.m, espera.placa, p); if (progreso >= HECHO) resolver({});
    } else if (espera.tipo === 'pinta') {
      const T = espera.T, p = bajoElDedo(e, T.at.P.centro, T.at.P.N, new THREE.Vector3()); if (!p) return;
      pintar(T, p); if (progreso >= 0.8) resolver({});
    }
  }
  const alBajar = (e) => {
    if (!espera || e.target.closest?.('.boton')) return;
    const q = enLienzo(e);
    if (espera.tipo === 'muro') { const i = muroEn(q); if (i >= 0) resolver({ i }); }
    else if (espera.tipo === 'bote') { const k = boteEn(q); if (k >= 0) resolver({ k }); }
    else { dedo = e.pointerId; ultimo = null; gesto(e); }
  };
  const alMover = (e) => { if (espera && dedo === e.pointerId) gesto(e); };
  const alSubir = (e) => { if (dedo === e.pointerId) { dedo = null; ultimo = null; } };
  addEventListener('pointerdown', alBajar); addEventListener('pointermove', alMover); addEventListener('pointerup', alSubir); addEventListener('pointercancel', alSubir);

  // --- Présentation : la cour au couchant, les deux murs, la consigne ------------------
  async function presentar() {
    const tocar = () => c.saltar(); addEventListener('pointerdown', tocar); addEventListener('keydown', tocar);
    profe?.('', saltarEtapa);
    c.plano({ pos: [0, 6.4, 10.2], mira: [0, 3.4, -6.7], fov: 56 }); heroe.poner('Saluer');
    await c.espera(0.9);
    await camara(general, 2.4);
    consigna(A.consigna);
    await Promise.all(murales.map((m, i) => m.amagar(placas[i][0], 1.5)));
    await c.espera(0.5);
    removeEventListener('pointerdown', tocar); removeEventListener('keydown', tocar); c.saltar(false);
    heroe.poner('Idle'); parteA();
  }

  // --- Partie A : toucher le mur du bon peintre, puis frotter l'enduit ---------------------
  const alInicio = () => { heroe.g.position.set(INICIO.x, alturaSuelo(INICIO.z), INICIO.z); heroe.g.rotation.y = Math.PI; heroe.poner('Idle'); };
  const correr = (x, z, hacia = Math.PI) => c.ir(heroe, x, z, CORRE, 'Running').then(() => c.girar(heroe, hacia, 0.2));
  const ordenA = A.items.map((_, i) => i).sort(() => Math.random() - 0.5);
  async function parteA() {
    parte = 'a';
    for (n = 0; n < ordenA.length; n++) {
      const [carta, bueno] = A.items[ordenA[n]], m = murales[bueno];
      errores = 0; primero = true; quitarAyuda();
      consigna(A.consigna, carta); profe?.(A.carteles[bueno], saltarEtapa);
      let salto = false;
      for (;;) {
        const r = await pedir('muro');
        if (r.salto) { salto = true; break; }
        await correr((r.i ? 1 : -1) * PIE.x, PIE.z);   // il court au mur touché
        if (r.i === bueno) break;
        primero = false; errores++;
        frase(TXT.no, { tiembla: true });
        if (errores >= 2) bandas[bueno].el.classList.add('parpadea');
        await Promise.all([c.espera(1.3), correr(INICIO.x, INICIO.z)]);
        consigna(A.consigna, carta);
      }
      const placa = placas[bueno].shift();
      if (salto) { m.abrir([placa]); continue; }   // mode professeur : la plaque de cette carte tombe sans animation
      // Bon mur : son ; la caméra s'approche, la carte se range à côté de la fresque, et l'élève frotte l'enduit
      sonido(); quitarAyuda();
      const C = cerca(bueno);
      ui.consigna(A.consigna, { tarde: true, pregunta: carta, lado: C.lado });
      await camara(() => cerca(bueno).vista, 0.8);
      await ensayoMuro(m, placa);
      const r = await pedir('frote', { m, placa });
      pincel.ocultar();
      await m.descubrir(placa);
      if (!r.salto) { if (primero) estado.cuentas[2]++; pie(); ui.gotas(); ui.frase(TXT.bien, { tarde: true, lado: C.lado }); }
      await c.espera(r.salto ? 0.2 : 1.2);
      alInicio();
      if (n + 1 < ordenA.length) consigna(A.consigna, A.items[ordenA[n + 1]][0]);   // la carte suivante se lit pendant que la caméra revient
      else ui.quitarConsigna();
      await camara(general, 0.7);
    }
    parteB();
  }

  // --- Partie B : le pot du bon verbe, puis peindre le verbe sur le pupitre du peintre -----
  const completa = (k) => B.items[k][0].replace(/____( \([^)]*\))?/, `<b>${B.items[k][1]}</b>`);   // la phrase, le verbe conjugué à sa place
  const quitarBotes = () => botes.splice(0).forEach((b) => { mundo.remove(b.g, b.sombra); ui.quitarRotulo(b.r); });
  async function parteB() {
    parte = 'b'; quitarAyuda();
    for (n = 0; n < B.items.length; n++) {
      const [texto, buena, otras, lado] = B.items[n], s = lado ? 1 : -1, palabras = [buena, ...otras].sort(() => Math.random() - 0.5);
      errores = 0; primero = true; reglaVista = false; enPlaca = false; ui.quitarRegla(); pie();
      const T = talleres[lado] ||= { at: ponerAtril(mundo, s * ATRIL.x, alturaSuelo(ATRIL.z), ATRIL.z, ATRIL.alto) };
      prepararHoja(T, texto, palabras, buena);
      quitarBotes();
      palabras.forEach((palabra, k) => {
        const g = crear('cubo_pintura', BOTES.alto), x = s * BOTES.x[s > 0 ? k : 2 - k], so = sombra(0.38);
        g.position.set(x, alturaSuelo(BOTES.z), BOTES.z); so.position.set(x, alturaSuelo(BOTES.z) + 0.035, BOTES.z); mundo.add(g, so);
        botes.push({ g, sombra: so, palabra, r: ui.rotulo(palabra), nace: performance.now() / 1000 });
      });
      pincel.ocultar();
      const p = heroe.g.position, lejos = Math.hypot(p.x - s * SITIO.x, p.z - SITIO.z) > 0.5;
      if (lejos) correr(s * SITIO.x, SITIO.z, Math.atan2(s, 0.5));   // il court se placer à côté du pupitre, tourné vers les pots
      await camara(() => taller(lado), lejos ? 1.2 : 0.8);
      const leer = () => ui.consigna(B.consigna, { tarde: true, pregunta: texto, lado: mitad(lado) });
      leer(); profe?.(buena, saltarEtapa);
      let salto = false;
      for (;;) {
        const r = await pedir('bote');
        if (r.salto) { salto = true; break; }
        await mojar(botes[r.k]);
        if (botes[r.k].palabra === buena) break;
        primero = false; errores++;
        ui.frase(TXT.no, { tarde: true, tiembla: true, lado: mitad(lado) });
        if (errores >= 2) pie({ regla: () => { reglaVista = !reglaVista; reglaVista ? ui.mostrarRegla(B.regla) : ui.quitarRegla(); } });
        await c.espera(1.4);
        leer();
      }
      ui.quitarRegla(); pie();
      if (salto) { llenar(T); continue; }   // mode professeur : le verbe s'inscrit sans geste
      // Bon verbe : son ; gros plan sur la plaque du pupitre, et l'élève peint le verbe dans le trou
      sonido(); pincel.ocultar(); enPlaca = true;
      ui.consigna(B.consigna, { tarde: true });
      await camara(() => T.at.vista(patio.camara.aspect, alturaImagen(), 0.6), 0.9);
      await ensayoHoja(T);
      const r = await pedir('pinta', { T });
      llenar(T); pincel.ocultar();
      if (!r.salto) { if (primero) estado.cuentas[2]++; pie(); ui.gotas(); }
      ui.frase(completa(n), { tarde: true });
      await c.espera(r.salto ? 0.4 : 2.6);
    }
    acabar();
  }

  async function acabar() {
    parte = 'fin'; espera = null; enPlaca = false; pincel.ocultar(); quitarBotes(); ui.quitarRegla(); quitarAyuda();
    estado.abiertos = Math.max(estado.abiertos, 3); guardar(); pie(); profe?.('', saltarEtapa);
    alInicio(); heroe.g.rotation.y = 0; heroe.poner('Victoire');
    frase(N.fin); ui.lluvia(true);
    await camara(general, 1.0);   // les deux fresques entières, côte à côte, sous la phrase
    await c.espera(7.5);
    terminar();
  }

  // --- Mode professeur : « Saltar » passe à l'étape suivante, sans compter de réussite ---
  function saltarEtapa() {
    if (parte === 'fin') return terminar();
    if (parte === 'intro') return c.saltar();
    if (espera) resolver({ salto: true });
  }

  // --- Chaque image ------------------------------------------------------------------
  const quitar = enCuadro((dt) => {
    heroe.mover(dt, null);
    if (fijo) c.plano(fijo());
    const t = performance.now() / 1000; quieto += dt;
    bandas.forEach((b, i) => {   // le bandeau, juste au-dessus de sa fresque
      const m = murales[i], q = aPantalla(w.set(m.x, tope, m.z));
      ui.colocarRotulo(b, q.x, q.y, !q.fuera && !enPlaca);
    });
    for (const b of botes) {
      const u = Math.min(1, (t - b.nace) / 0.35), libre = espera?.tipo === 'bote';
      b.g.scale.setScalar(u < 1 ? 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2 : 1);   // le pot apparaît en rebondissant
      b.g.rotation.y = 0.3 + (libre ? Math.sin(t * 3 + b.g.position.x) * 0.25 : 0);     // ceux qu'on peut toucher se balancent
      const q = aPantalla(puntaBote(b, 0.14));
      ui.colocarRotulo(b.r, q.x, q.y, !q.fuera && !enPlaca);
    }
    // Le pinceau attend le doigt : au-dessus des pots, ou posé là où il s'est arrêté, il bouge un peu
    if (espera?.tipo === 'bote') pincelBote(v.set((botes[1] || botes[0]).g.position.x + Math.sin(t * 1.3) * 0.9, alturaSuelo(BOTES.z) + BOTES.alto + 0.55 + Math.sin(t * 2.6) * 0.05, BOTES.z));
    else if (espera?.tipo === 'frote' && dedo === null && quieto > 1.2) pincelMuro(espera.m, espera.m.centro(espera.placa, w).add(v.set(Math.sin(t * 2.2) * 0.3, Math.sin(t * 4.4) * 0.12, 0)), -0.55 + Math.sin(t * 2.2) * 0.12);
    else if (espera?.tipo === 'pinta' && dedo === null && quieto > 1.2) { const h = espera.T.hueco; pincelHoja(espera.T, deHoja(espera.T, h.x + h.w * (0.5 + 0.3 * Math.sin(t * 2.2)), h.y + h.h * 0.5, w)); }
    pincel.avanzar(dt);
  });

  presentar();
  // Accès pour les tests : l'état, et où toucher (pixels de la fenêtre)
  const punto = (p) => { const q = aPantalla(p); return { x: q.x, y: q.y }; };
  if (window.__juego) window.__juego.nivel = {
    heroe: heroe.g, murales, saltar: () => c.saltar(), pasar: saltarEtapa, vistas: { general, cerca, taller },
    ver: () => {
      const T = espera?.T, h = T?.hueco, m = espera?.m, pz = m && m.piezas[espera.placa][0];
      return { parte, n, espera: espera?.tipo || '', pausa: !espera, errores, progreso, pincel: pincel.g.visible,
        carta: parte === 'a' ? A.items[ordenA[n]]?.[0] : parte === 'b' ? B.items[n]?.[0] : null,
        bueno: parte === 'a' ? A.items[ordenA[n]]?.[1] : parte === 'b' ? B.items[n]?.[3] : null,
        placas: murales.map((m) => m.cubiertas.size), ayuda: bandas.findIndex((b) => b.el.classList.contains('parpadea')), regla: !!document.querySelector('[data-a=regla]'),
        heroe: { x: heroe.g.position.x, z: heroe.g.position.z, clip: heroe.clip },
        muros: [0, 1].map((i) => { const r = rectMuro(i); return { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, x0: r.x0, x1: r.x1, y0: r.y0, y1: r.y1 }; }),
        botes: botes.map((b) => ({ palabra: b.palabra, buena: b.palabra === B.items[n]?.[1], ...punto(puntaBote(b, -0.2)) })),
        placa: pz ? { a: punto(v.set(m.x + (pz[0] - 0.5) * m.ancho, m.abajo + (1 - pz[1]) * m.alto, m.z)), b: punto(v.set(m.x + (pz[2] - 0.5) * m.ancho, m.abajo + (1 - pz[3]) * m.alto, m.z)) } : null,
        hueco: h ? { a: punto(deHoja(T, h.x, h.y, v)), b: punto(deHoja(T, h.x + h.w, h.y + h.h, v)) } : null };
    },
  };

  return () => {
    quitar(); c.cortar(); soltar(); espera = null;
    removeEventListener('pointerdown', alBajar); removeEventListener('pointermove', alMover); removeEventListener('pointerup', alSubir); removeEventListener('pointercancel', alSubir);
    ui.lluvia(false); ui.quitarRegla(); bandas.forEach((b) => ui.quitarRotulo(b)); quitarBotes(); pincel.quitar(); talleres.forEach((T) => T?.at.quitar());
    document.getElementById('mandos').style.visibility = ''; murales.forEach((m) => m.quitar()); patio.escena.remove(mundo);
  };
}
