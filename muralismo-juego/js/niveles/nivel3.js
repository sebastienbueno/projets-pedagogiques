// Niveau 3 « Los dos muros », en fin de journée, devant le grand mur d'enduit (js/decorado.js) : deux fresques de 6,3 m de haut,
// à gauche celle de Rivera sous le bandeau « RIVERA », à droite celle d'Orozco sous le bandeau « OROZCO », et entre elles
// 4,4 m de mur nu.
// Le geste du niveau : viser et lancer la peinture. La manette déplace la mire (un anneau) sur le mur ; le héros court de
// lui-même le long de la cour pour rester face à elle. Le bouton Acción lance la boule de peinture jusqu'à la mire.
// Partie A « restaurer » : les deux fresques sont sous un voile de poussière clair (leurs couleurs restent reconnaissables).
// Une carte (une phrase du niveau 2 ou du niveau 3) désigne une grande partie d'une des deux ; quand la mire passe sur une
// partie, un cadre ocre l'entoure. La peinture lancée sur la bonne partie la nettoie. Sur une autre : « No. Leo otra vez. » ;
// aide après deux erreurs : le cadre de la bonne partie clignote. Une démonstration ouvre le niveau (phrases validées).
// Partie B « le chantier » : six objets du jeu sont posés à trois profondeurs dans la cour, chacun portant un verbe. La mire
// s'accroche à l'objet visé ; le bon objet reçoit la peinture et le verbe se peint en grand sur le mur nu entre les fresques.
// Aide après deux erreurs : le bouton « La regla ».
// Aucun personnage du jeu autre que le héros.
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { TXT, NIVELES } from '../datos.js';
import { patio, enCuadro, aPantalla, vista, sombra, desdePantalla } from '../escena.js';
import { Jugador } from '../jugador.js';
import { conectar, direccion, punteroRaton } from '../controles.js';
import { alturaSuelo, PATIO } from '../patio.js';
import { soltar } from '../camara.js';
import { montarMurales } from '../decorado.js';
import { cine, sonido } from '../cine.js';
import { efecto } from '../sonido.js';
import { crear } from '../cargador.js';
import { crearLanzador } from '../lanzar.js';
import { INICIO, HEROE_X, MIRA, MIRA_B, OBRA_B, CAMARA_B, FRASE, LINEA_B, VISTA_A, vistaGeneral, vistaCerca } from './vistas3.js';

const ANIL = '#2C5C8A', ROJO = '#B5402A', CORRE = 4.4;
const suave = (k) => k * k * (3 - 2 * k);
export function nivel3({ estado, pie, guardar, terminar, profe }) {
  const N = NIVELES[2], A = N.a, B = N.b, c = cine();
  const mundo = new THREE.Group(); patio.escena.add(mundo);
  const murales = montarMurales(2);
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  let pose = null;   // test : le bras figé à un instant du geste
  let parte = 'intro', n = 0, errores = 0, primero = true, reglaVista = false, fijo = null, pausa = true, enMano = false, gesto = 0, blanco = null, lanzados = 0;
  let guia = null, ayuda = null, reloj = 0, lanzando = false;   // guia : là où va seule la mire (démonstration) ; ayuda : le détail qui clignote
  estado.cuentas[2] = 0; pie();

  const heroe = new Jugador(estado.heroe, INICIO.x, INICIO.z); mundo.add(heroe.g); heroe.quieto = true;
  let brazo = null; heroe.g.traverse((o) => { if (o.isBone && /RightArm$/.test(o.name)) brazo = o; });
  const tiro = crearLanzador(mundo, 1.8);
  const bandas = A.carteles.map((texto, i) => ui.rotulo(texto, { banda: i ? ROJO : ANIL }));
  const mandos = ui.mandos({ guia: true }); document.getElementById('mandos').style.visibility = 'hidden';
  conectar(mandos, { accion: () => lanzar(), mover: ui.quitarGuia, raton: true });

  // --- Les vues, recalculées si la fenêtre change -------------------------------------------
  const tope = murales[0].abajo + murales[0].alto + 0.12, alturaImagen = () => vista.h / ui.medida.s;
  const general = () => vistaGeneral(patio.camara.aspect, alturaImagen(), tope, VISTA_A);
  const vistaB = () => CAMARA_B;
  const cerca = (i) => vistaCerca(murales[i], ui.medida.w, alturaImagen());
  // la caméra va d'un plan à l'autre, puis y reste (« fijo » la tient à jour si la fenêtre change)
  const camara = async (f, dur) => { fijo = null; await c.travelling(f(), dur); fijo = f; };
  const centro = () => { const W = ui.medida.w, ancho = Math.round(Math.min(600, W * 0.32)); return { left: Math.round((W - ancho) / 2), width: ancho, top: 24 }; };

  // --- La mire et ce qu'elle vise --------------------------------------------------------------
  const zMedio = PATIO.muroFondo + 0.05;
  const planoMuro = (x) => murales.find((m) => Math.abs(x - m.x) <= m.ancho / 2)?.z ?? zMedio;
  const mira = new THREE.Vector3(0, 3.4, zMedio);
  // Partie A : le détail sous un point du mur ({ i : la fresque, nombre, u, v }) ou null
  function detalle(p) {
    for (let i = 0; i < 2; i++) {
      const f = murales[i].fraccion(p.x, p.y);
      if (!f) continue;
      const nombre = Object.keys(A.zonas[i]).find((k) => { const [x0, y0, x1, y1] = A.zonas[i][k]; return f.u >= x0 && f.u <= x1 && f.v >= y0 && f.v <= y1; });
      return nombre ? { i, nombre, u: f.u, v: f.v } : null;
    }
    return null;
  }
  const centroZona = (i, nombre) => murales[i].punto(A.zonas[i][nombre]);
  // le cadre ocre : sur le détail visé, ou, en aide, sur le bon détail (il clignote)
  const marcos = [null, null];
  function enmarcar(i, nombre) {
    if (marcos[i] === nombre) return;
    marcos[i] = nombre; murales[i].marcar(nombre, nombre && [A.zonas[i][nombre]]);
  }

  // --- Le geste : le bras droit se lève et lance (ajouté par-dessus l'animation en cours) ------
  const eje = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
  const angulo = (t) => (t < 0.16 ? 3.3 * suave(t / 0.16) : t < 0.28 ? 3.3 - 1.8 * suave((t - 0.16) / 0.12) : t < 0.55 ? 1.5 * (1 - suave((t - 0.28) / 0.27)) : 0);
  function girarBrazo(a) {
    if (!brazo || !a) return;
    heroe.g.updateMatrixWorld(true);
    eje.set(-1, 0, 0).applyQuaternion(heroe.g.getWorldQuaternion(qa)).normalize();   // l'axe de son épaule droite
    brazo.parent.getWorldQuaternion(qb);
    brazo.quaternion.premultiply(qc.copy(qb).invert().multiply(qa.setFromAxisAngle(eje, a)).multiply(qb));
    heroe.g.updateMatrixWorld(true);
  }
  const mano = (d) => { if (heroe.mano) heroe.mano.getWorldPosition(d); else d.copy(heroe.g.position).setY(heroe.g.position.y + 1.4); return d; };
  // Le héros lance : il se tourne vers le mur, lève le bras, la boule part à 0,22 s vers « hasta » (un point ou une fonction)
  async function tirar(hasta) {
    lanzando = true; tiro.ocultar(false);
    const h = heroe.g.position; c.girar(heroe, hasta.isVector3 ? Math.atan2(hasta.x - h.x, hasta.z - h.z) : Math.PI, 0.12); heroe.poner('Idle');
    gesto = 1e-4; await c.espera(0.22);
    enMano = false;
    efecto('lanzar');
    const p = (await tiro.lanzar(mano(v), hasta, c.cada, () => c.rapido)).clone();
    tiro.salpicar(p); efecto('salpicadura'); lanzados++; lanzando = false;
    return p;
  }
  // La mire va seule jusqu'à p (démonstration)
  const irMira = (p) => new Promise((fin) => { guia = p.clone(); const q = c.cada(() => { if (c.rapido) mira.copy(guia); if (mira.distanceTo(guia) < 0.05) { q(); fin(); } }); });

  // --- Présentation et démonstration ----------------------------------------------------------
  async function presentar() {
    const tocar = () => c.saltar(); addEventListener('pointerdown', tocar); addEventListener('keydown', tocar);
    profe?.('', saltarEtapa);
    murales.forEach((m) => m.ensuciar());
    c.plano({ pos: [0, 7.5, 14.5], mira: [0, 3.6, -6.7], fov: 56 }); heroe.poner('Saluer');
    await c.espera(0.9);
    await camara(general, 2.4);
    ui.consigna(A.consigna, { tarde: true, lado: centro() });
    await c.espera(1.8);
    heroe.poner('Idle'); enMano = true;
    // 1. Je lis la phrase et je cherche le lieu : la mire passe d'une partie à l'autre
    ui.frase(A.demo[0], { tarde: true, lado: centro() });
    for (const [i, k] of [[0, 'derecha'], [1, 'muerto'], [0, 'izquierda']]) { await irMira(centroZona(i, k)); await c.espera(0.5); }
    // 2. La manette pour viser, Acción pour lancer
    ui.frase(A.demo[1], { tarde: true, lado: centro() });
    document.getElementById('mandos').style.visibility = '';
    await irMira(centroZona(...A.ejemplo)); await c.espera(0.6);
    mandos.accion.classList.add('pulsado'); setTimeout(() => mandos.accion.classList.remove('pulsado'), 220);
    const p = await tirar(mira.clone());
    // 3. La peinture nettoie la fresque
    ui.frase(A.demo[2], { tarde: true, lado: centro() });
    const [ie, ke] = A.ejemplo, f = murales[ie].fraccion(p.x, p.y) || { u: 0.15, v: 0.75 };
    sonido(); await murales[ie].limpiar([A.zonas[ie][ke]], f.u, f.v, c.rapido ? 0.05 : 1.2);
    await c.espera(1.4);
    removeEventListener('pointerdown', tocar); removeEventListener('keydown', tocar); c.saltar(false);
    guia = null; document.getElementById('mandos').style.visibility = '';
    parte = 'a'; n = 0; carta();
  }
  const reanudar = () => { enMano = true; pausa = false; };

  // --- Partie A : la carte, le détail ----------------------------------------------------------
  const ordenA = A.items.map((_, i) => i).sort(() => Math.random() - 0.5);
  // la carte, avec sa glose (« * paysans ») en petit dessous si elle en a une (demandée par l'enseignant le 17 décembre 2026)
  const pregunta = (it) => it[3] ? `${it[0]}<small class="glosa">${it[3]}</small>` : it[0];
  function carta() {
    const [, bueno, zona] = A.items[ordenA[n]], texto = pregunta(A.items[ordenA[n]]);
    errores = 0; primero = true; ayuda = null;
    ui.consigna(A.consigna, { tarde: true, pregunta: texto, lado: centro() }); profe?.(`${A.carteles[bueno]} · ${zona}`, saltarEtapa);
    reanudar();
  }
  async function tiroA(p) {
    const [, bueno, zona] = A.items[ordenA[n]], texto = pregunta(A.items[ordenA[n]]), d = detalle(p);
    if (!d) return reanudar();   // ni sur un détail ni sur une fresque : rien ne se passe, une autre boule
    if (d.i !== bueno || d.nombre !== zona) {
      primero = false; errores++;
      ui.frase(TXT.no, { tarde: true, tiembla: true, lado: centro() });
      if (errores >= 2) ayuda = { i: bueno, nombre: zona };
      await c.espera(1.3);
      ui.consigna(A.consigna, { tarde: true, pregunta: texto, lado: centro() });
      return reanudar();
    }
    // Le bon détail : la caméra s'approche, la peinture le nettoie
    const m = murales[bueno];
    sonido(); ayuda = null; enmarcar(0, null); enmarcar(1, null);
    const C = cerca(bueno);
    ui.consigna(A.consigna, { tarde: true, pregunta: texto, lado: C.lado });
    c.desdeJuego();
    await Promise.all([camara(() => cerca(bueno).vista, 0.8), m.limpiar([A.zonas[bueno][zona]], d.u, d.v, 1.3)]);
    if (primero) estado.cuentas[2]++;
    pie(); ui.gotas(); ui.frase(TXT.bien, { tarde: true, lado: C.lado });
    await c.espera(1.3);
    await camara(general, 0.8);
    siguienteA();
  }
  function siguienteA() {
    if (++n < ordenA.length) return carta();
    // toutes les cartes trouvées : tout le reste se nettoie
    parte = 'limpieza'; pausa = true; enMano = false; tiro.ocultar(); ayuda = null; enmarcar(0, null); enmarcar(1, null);
    ui.frase(TXT.bien, { tarde: true, lado: centro() }); sonido();
    Promise.all(murales.map((m) => m.limpiarTodo(1.8))).then(() => c.espera(1.0)).then(parteB);
  }

  // --- Partie B : le chantier, six objets à trois profondeurs ------------------------------------
  const obras = [];   // { g, r, p (le point visé), palabra, golpe, base }
  let pizarra = null;
  function montarObras() {
    for (const o of OBRA_B) {
      const g = new THREE.Group(), y = alturaSuelo(o.z);
      for (const [nombre, dx, dy, dz, alto, giro] of o.piezas) { const m = crear(nombre, alto); m.position.set(dx, dy, dz); m.rotation.y = giro; g.add(m); }
      g.position.set(o.x, y, o.z); g.add(sombra(0.5)); mundo.add(g);
      const r = ui.rotulo(''); if (o.rotulo === 'abajo') r.el.classList.add('abajo');
      obras.push({ g, r, o, p: new THREE.Vector3(o.x, y + o.y, o.z), palabra: '', golpe: 0, base: y });
    }
    pizarra = crearPizarra(); mundo.add(pizarra.malla);
  }
  // la mire qui vise un point p (pour les tests) : là où la droite caméra → p coupe le plan de la mire
  const miraDe = (p) => { const [x, y, z] = CAMARA_B.pos, t = (MIRA_B.z - z) / (p.z - z); return { x: x + (p.x - x) * t, y: y + (p.y - y) * t }; };
  // l'objet visé : celui dont le point visé est le plus près de la mire à l'écran (à moins de MIRA_B.accroche px de scène)
  function obraEn(p) {
    const q = aPantalla(w.copy(p)), lim = MIRA_B.accroche * ui.medida.s; let mejor = null, d0 = lim;
    for (const k of obras) { const r = aPantalla(v.copy(k.p)), d = Math.hypot(r.x - q.x, r.y - q.y); if (d < d0) { d0 = d; mejor = k; } }
    return mejor;
  }
  // Le verbe trouvé, peint en grand sur le mur nu (de gauche à droite), en rouge ; tracé après le monde 3D, comme la mire.
  function crearPizarra() {
    const W = 2048, H = Math.round(W * FRASE.alto / FRASE.ancho), k = document.createElement('canvas'); k.width = W; k.height = H;
    const tex = new THREE.CanvasTexture(k); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const malla = new THREE.Mesh(new THREE.PlaneGeometry(FRASE.ancho, FRASE.alto), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    malla.position.set(FRASE.x, FRASE.y, zMedio + 0.03); malla.renderOrder = 5;
    const ctx = k.getContext('2d');
    let verbo = null, k0 = 0;
    function dibujar() {
      ctx.clearRect(0, 0, W, H);
      if (verbo) {
        let T = Math.round(H * 0.8); ctx.font = `${T}px Slab`;
        while (ctx.measureText(verbo).width > W * 0.92 && T > 40) { T -= 8; ctx.font = `${T}px Slab`; }
        const ancho = ctx.measureText(verbo).width, x = (W - ancho) / 2, y = H / 2 + T * 0.36;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, x + ancho * k0, H); ctx.clip();
        ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#B5402A'; ctx.fillText(verbo, x, y);
        ctx.fillStyle = '#D9962B'; ctx.fillRect(x, y + T * 0.12, ancho, Math.max(10, T * 0.07));   // le coup de pinceau ocre
        ctx.restore();
      }
      tex.needsUpdate = true;
    }
    dibujar();
    return {
      malla,
      borrar() { verbo = null; dibujar(); },
      // le verbe se peint (dur : en secondes)
      pintar(pal, dur = 0.7) {
        verbo = pal; k0 = 0; let t = 0;
        return new Promise((fin) => { const q = c.cada((dt) => { t += dt; k0 = c.rapido ? 1 : Math.min(1, t / dur); dibujar(); if (k0 >= 1) { q(); fin(); } }); });
      },
      quitar() { mundo.remove(malla); tex.dispose(); },
    };
  }

  const completa = (k) => B.items[k][0].replace(/____( \([^)]*\))?/, `<b>${B.items[k][1]}</b>`);   // la phrase, le verbe conjugué à sa place
  async function parteB() {
    parte = 'paso'; n = 0; pausa = true; ayuda = null;
    montarObras();
    mira.set(0, 1.6, MIRA_B.z);
    // l'héroïne recule au premier plan, la caméra passe derrière elle : la cour en profondeur
    c.desdeJuego(); await Promise.all([c.ir(heroe, 0, LINEA_B, 2.6, 'Running'), camara(vistaB, 1.6)]);
    heroe.poner('Idle'); parte = 'b';
    ui.frase(B.demo, { tarde: true });
    await c.espera(3.4);
    frase();
  }
  function frase() {
    const [texto, buena] = B.items[n];
    errores = 0; primero = true; reglaVista = false; ui.quitarRegla(); pie();
    const orden = B.cubos.slice().sort(() => Math.random() - 0.5);
    obras.forEach((k, i) => { k.palabra = orden[i]; k.r.el.firstChild.textContent = orden[i]; });
    pizarra.borrar();
    ui.consigna(B.consigna, { tarde: true, pregunta: texto }); profe?.(buena, saltarEtapa);
    reanudar();
  }
  async function tiroB(k) {
    const [texto, buena] = B.items[n];
    if (!k) return reanudar();   // sur le mur : rien ne se passe
    if (k.palabra !== buena) {
      primero = false; errores++; k.golpe = 1;
      ui.frase(TXT.no, { tarde: true, tiembla: true });
      if (errores >= 2) pie({ regla: () => { reglaVista = !reglaVista; reglaVista ? ui.mostrarRegla(B.regla) : ui.quitarRegla(); } });
      await c.espera(1.4);
      ui.consigna(B.consigna, { tarde: true, pregunta: texto });
      return reanudar();
    }
    // le bon objet : la peinture éclabousse, le verbe se peint en grand sur le mur
    sonido(); ui.quitarRegla(); pie(); k.salto = 1;
    tiro.salpicar(k.p, 10);
    await pizarra.pintar(buena, 0.9);
    if (primero) estado.cuentas[2]++;
    pie(); ui.gotas(); ui.frase(completa(n), { tarde: true });
    await c.espera(2.6);
    siguienteB();
  }
  function siguienteB() { if (++n < B.items.length) frase(); else acabar(); }

  // --- Le bouton Acción : lancer -------------------------------------------------------------
  async function lanzar() {
    if (pausa || !enMano || guia) return;
    pausa = true;
    if (parte === 'a') { const p = await tirar(mira.clone()); tiroA(p); }
    else if (parte === 'b') {
      const k = obraEn(mira);   // un objet sous la mire : la boule va jusqu'à lui ; sinon elle tombe au sol de la cour
      await tirar(k ? k.p.clone() : new THREE.Vector3(mira.x, alturaSuelo(mira.z), mira.z));
      tiroB(k);
    }
  }

  async function acabar() {
    parte = 'fin'; pausa = true; enMano = false; tiro.ocultar(); ui.quitarRegla();
    document.getElementById('mandos').style.visibility = 'hidden';
    estado.abiertos = Math.max(estado.abiertos, 3); guardar(); pie(); profe?.('', saltarEtapa);
    obras.forEach((k) => { mundo.remove(k.g); ui.quitarRotulo(k.r); }); obras.length = 0; pizarra?.quitar(); pizarra = null;
    heroe.g.position.set(INICIO.x, alturaSuelo(INICIO.z), INICIO.z); heroe.g.rotation.y = 0; heroe.poner('Victoire');
    ui.frase(N.fin, { tarde: true, lado: centro() }); ui.lluvia(true);
    c.desdeJuego(); await camara(general, 1.0);   // les deux fresques restaurées, côte à côte, sous la phrase
    await c.espera(7.5);
    terminar();
  }

  // --- Mode professeur : « Saltar » passe à l'étape suivante, sans compter de réussite ---
  function saltarEtapa() {
    if (parte === 'fin') return terminar();
    if (parte === 'intro') return c.saltar();
    if (pausa) return;
    pausa = true; tiro.ocultar(false); ayuda = null;
    if (parte === 'a') { const [, bueno, zona] = A.items[ordenA[n]]; murales[bueno].limpiar([A.zonas[bueno][zona]], 0.5, 0.5, 0.05); siguienteA(); }
    else siguienteB();
  }

  // --- Chaque image ------------------------------------------------------------------
  const quitar = enCuadro((dt) => {
    reloj += dt;
    const h = heroe.g.position, enB = parte === 'b', L = enB ? { x: MIRA_B.x, y0: MIRA_B.y0, y1: MIRA_B.y1 } : MIRA;
    // la mire : seule pendant la démonstration, sinon sous la manette
    if (guia) { const d = w.subVectors(guia, mira), l = d.length(), paso = 4.2 * dt; if (l <= paso) mira.copy(guia); else mira.addScaledVector(d, paso / l); }
    else if (!pausa) {
      const r = punteroRaton(), q = r && desdePantalla(r.x, r.y, enB ? MIRA_B.z : zMedio, w);   // la souris vise directement
      if (q) { mira.x = q.x; mira.y = q.y; }
      const d = direccion(); if (d) { mira.x += d.x * d.fuerza * MIRA.vx * dt; mira.y += d.y * d.fuerza * MIRA.vy * dt; }
    }
    mira.x = Math.max(-L.x, Math.min(L.x, mira.x)); mira.y = Math.max(L.y0, Math.min(L.y1, mira.y));
    mira.z = enB || parte === 'paso' ? MIRA_B.z : planoMuro(mira.x);
    // le héros court de lui-même pour rester face à la mire, sur sa ligne
    if (parte !== 'fin' && parte !== 'paso' && !lanzando) {
      const tx = enB ? 0 : Math.max(-HEROE_X, Math.min(HEROE_X, mira.x)), dx = tx - h.x;
      if (Math.abs(dx) > 0.25 && heroe.clip !== 'Saluer') {
        h.x += Math.sign(dx) * Math.min(Math.abs(dx), CORRE * dt); h.y = alturaSuelo(h.z);
        let r = Math.sign(dx) * Math.PI / 2 - heroe.g.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); heroe.g.rotation.y += r * Math.min(1, dt * 12);
        heroe.poner('Running');
      } else if (heroe.clip === 'Running') heroe.poner('Idle');
      else if (heroe.clip === 'Idle') { let r = (enB ? Math.PI + Math.atan2(mira.x - h.x, h.z - mira.z) * -1 : Math.PI) - heroe.g.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); heroe.g.rotation.y += r * Math.min(1, dt * 8); }
    }
    heroe.mover(dt, null, CORRE, 'Running');
    if (pose != null) girarBrazo(angulo(pose)); else if (gesto) { gesto += dt; girarBrazo(angulo(gesto)); if (gesto > 0.55) gesto = 0; }
    if (fijo) c.plano(fijo());
    // un objet touché : il tremble (mauvais verbe) ou sautille (bon verbe)
    for (const k of obras) {
      k.golpe = Math.max(0, k.golpe - dt * 0.8); k.salto = Math.max(0, (k.salto || 0) - dt * 1.5);
      k.g.rotation.z = 0.09 * k.golpe * Math.sin(reloj * 16);
      k.g.position.y = k.base + 0.35 * Math.sin(Math.PI * (1 - k.salto)) * (k.salto > 0 ? 1 : 0);
    }
    // ce que vise la mire, et son cadre
    blanco = parte === 'a' || guia ? detalle(mira) : enB ? obraEn(mira) : null;
    if (parte === 'a' || parte === 'intro') {
      const parpadea = ayuda && Math.floor(reloj / 0.35) % 2 === 0;
      for (let i = 0; i < 2; i++) enmarcar(i, ayuda?.i === i ? (parpadea ? ayuda.nombre : null) : blanco?.i === i ? blanco.nombre : null);
    }
    const apunta = enMano && !lanzando && (!pausa || !!guia);
    if (apunta) tiro.apuntar(mano(v), enB && blanco ? blanco.p : mira, !!blanco); else tiro.ocultar(false);
    mandos.accion.classList.toggle('listo', apunta && !!blanco);
    if (enMano) { mano(v); v.y -= 0.06; tiro.enMano(v); }
    tiro.avanzar(dt);
    // les bandeaux, juste au-dessus de leur fresque ; jamais sous la consigne (s'il passe dessous, il descend juste sous elle)
    const s = ui.medida.s, caja = document.querySelector('#consigna .cartel')?.getBoundingClientRect();
    bandas.forEach((b, i) => {
      const m = murales[i], q = aPantalla(w.set(m.x, tope, m.z)), mitad = ((b.mitad ||= b.el.offsetWidth / 2) + 14) * s;
      const x = Math.max(mitad, Math.min(vista.w - mitad, q.x));
      let y = Math.max(96 * s, Math.min(vista.h * 0.6, q.y));
      if (caja?.height && x + mitad > caja.left && x - mitad < caja.right) y = Math.max(y, caja.bottom + ((b.alto ||= b.el.firstChild.offsetHeight) + 22) * s);
      ui.colocarRotulo(b, x, y, !enB);
    });
    // le verbe de chaque objet, juste au-dessus (ou en dessous) du point visé ; celui que vise la mire passe à l'ocre
    for (const k of obras) {
      const q = aPantalla(w.set(k.p.x, k.p.y + (k.o.rotulo === 'abajo' ? -0.25 : 0.3), k.p.z));
      ui.colocarRotulo(k.r, q.x, q.y, enB && !q.fuera); k.r.el.classList.toggle('visto', enB && blanco === k);
    }
  });

  presentar();
  // Accès pour les tests : l'état, viser un point, lancer
  if (window.__juego) window.__juego.nivel = {
    heroe: heroe.g, murales, saltar: () => c.saltar(), pasar: saltarEtapa, lanzar, posar: (t) => { pose = t; }, vistas: { general, cerca, vistaB },
    apuntar: (x, y) => { mira.x = x; mira.y = y; },
    ver: () => {
      const it = parte === 'a' ? A.items[ordenA[n]] || null : null, bueno = it && centroZona(it[1], it[2]);
      // un autre détail que le bon (pour tester l'erreur)
      let otro = null;
      if (it) for (let i = 0; i < 2 && !otro; i++) for (const k of Object.keys(A.zonas[i])) if ((i !== it[1] || k !== it[2]) && !otro) otro = centroZona(i, k);
      return {
        parte, n, pausa, errores, lanzados, enMano, demo: !!guia,
        carta: parte === 'a' ? it?.[0] : parte === 'b' ? B.items[n]?.[0] : null,
        bueno: bueno && { i: it[1], zona: it[2], x: bueno.x, y: bueno.y }, otro: otro && { x: otro.x, y: otro.y },
        mira: { x: mira.x, y: mira.y, z: mira.z }, blanco: blanco && (parte === 'b' ? { palabra: blanco.palabra } : { i: blanco.i, nombre: blanco.nombre }),
        ayuda: ayuda && { ...ayuda }, regla: !!document.querySelector('[data-a=regla]'), listo: mandos.accion.classList.contains('listo'),
        sucios: murales.map((m) => m.sucio), limpias: murales.map((m) => m.limpias.length), marcos: [...marcos],
        heroe: { x: heroe.g.position.x, z: heroe.g.position.z, clip: heroe.clip },
        cubos: obras.map((k) => ({ palabra: k.palabra, buena: k.palabra === B.items[n]?.[1], x: k.p.x, y: k.p.y, z: k.p.z, mira: miraDe(k.p), salto: k.salto > 0 })),
      };
    },
  };

  return () => {
    quitar(); c.cortar(); soltar();
    ui.lluvia(false); ui.quitarRegla(); bandas.forEach((b) => ui.quitarRotulo(b)); obras.forEach((k) => ui.quitarRotulo(k.r)); pizarra?.quitar(); tiro.quitar();
    document.getElementById('mandos').style.visibility = ''; murales.forEach((m) => m.quitar()); patio.escena.remove(mundo);
  };
}
