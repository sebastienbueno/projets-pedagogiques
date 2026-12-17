// Niveau 3 « Los dos muros », en fin de journée, devant le grand mur d'enduit (js/decorado.js) : deux fresques de 6,3 m de haut,
// à gauche celle de Rivera sous le bandeau « RIVERA », à droite celle d'Orozco sous le bandeau « OROZCO », et entre elles
// 4,4 m de mur nu.
// Le geste du niveau : viser et lancer la peinture. La manette déplace la mire (un anneau) sur le mur ; le héros court de
// lui-même le long de la cour pour rester face à elle. Le bouton Acción lance la boule de peinture jusqu'à la mire.
// Partie A « restaurer le détail » : les deux fresques sont ternies, comme encrassées. Une carte (mot ou phrase) désigne un
// détail précis d'une des deux ; quand la mire passe sur un détail, un cadre ocre l'entoure. La peinture lancée sur le bon
// détail le nettoie : ses couleurs reviennent. Sur un autre détail : « No. Leo otra vez. » ; aide après deux erreurs : le cadre
// du bon détail clignote. Une démonstration ouvre le niveau (phrases validées par l'enseignant).
// Partie B « la nacelle » : une planche suspendue va et vient devant le mur, six seaux y pendent, chacun portant un verbe ;
// la phrase à trou est peinte en grand sur le mur nu. L'élève vise le seau du bon verbe quand il passe : le seau se renverse
// et le verbe s'inscrit dans la phrase. Aide après deux erreurs : le bouton « La regla ».
// Aucun personnage du jeu autre que le héros.
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { TXT, NIVELES } from '../datos.js';
import { patio, enCuadro, aPantalla, vista } from '../escena.js';
import { Jugador } from '../jugador.js';
import { conectar, direccion } from '../controles.js';
import { alturaSuelo, PATIO } from '../patio.js';
import { soltar } from '../camara.js';
import { montarMurales } from '../decorado.js';
import { cine, sonido } from '../cine.js';
import { crear } from '../cargador.js';
import { crearLanzador } from '../lanzar.js';
import { INICIO, HEROE_X, MIRA, MIRA_B, NACELLE, FRASE, LINEA_B, VISTA_A, VISTA_B, vistaGeneral, vistaCerca } from './vistas3.js';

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
  conectar(mandos, { accion: () => lanzar(), mover: ui.quitarGuia });

  // --- Les vues, recalculées si la fenêtre change -------------------------------------------
  const tope = murales[0].abajo + murales[0].alto + 0.12, alturaImagen = () => vista.h / ui.medida.s;
  const general = () => vistaGeneral(patio.camara.aspect, alturaImagen(), tope, VISTA_A);
  const vistaB = () => vistaGeneral(patio.camara.aspect, alturaImagen(), NACELLE.cornisa, VISTA_B);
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
    c.girar(heroe, Math.PI, 0.12); heroe.poner('Idle');
    gesto = 1e-4; await c.espera(0.22);
    enMano = false;
    const p = (await tiro.lanzar(mano(v), hasta, c.cada, () => c.rapido)).clone();
    tiro.salpicar(p); lanzados++; lanzando = false;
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
    // 1. Je lis la phrase et je cherche le détail : la mire passe d'un détail à l'autre
    ui.frase(A.demo[0], { tarde: true, lado: centro() });
    for (const [i, k] of [[0, 'maestra'], [1, 'muerto'], [0, 'soldado']]) { await irMira(centroZona(i, k)); await c.espera(0.5); }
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
  function carta() {
    const [texto, bueno, zona] = A.items[ordenA[n]];
    errores = 0; primero = true; ayuda = null;
    ui.consigna(A.consigna, { tarde: true, pregunta: texto, lado: centro() }); profe?.(`${A.carteles[bueno]} · ${zona}`, saltarEtapa);
    reanudar();
  }
  async function tiroA(p) {
    const [texto, bueno, zona] = A.items[ordenA[n]], d = detalle(p);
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
    // les huit cartes trouvées : tout le reste se nettoie
    parte = 'limpieza'; pausa = true; enMano = false; tiro.ocultar(); ayuda = null; enmarcar(0, null); enmarcar(1, null);
    ui.frase(TXT.bien, { tarde: true, lado: centro() }); sonido();
    Promise.all(murales.map((m) => m.limpiarTodo(1.8))).then(() => c.espera(1.0)).then(parteB);
  }

  // --- Partie B : la nacelle et les six seaux --------------------------------------------------
  const nacelle = new THREE.Group(), cubos = [];
  let pizarra = null;
  function montarNacelle() {
    const madera = new THREE.MeshLambertMaterial({ color: 0x7C3423 }), soga = new THREE.MeshLambertMaterial({ color: 0x261D18 });
    nacelle.add(new THREE.Mesh(new THREE.BoxGeometry(NACELLE.ancho, 0.14, 0.5), madera));
    const alto = NACELLE.cornisa - NACELLE.y;
    for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, alto, 6), soga); k.position.set(s * (NACELLE.ancho / 2 - 0.15), alto / 2, 0); nacelle.add(k); }
    B.cubos.forEach((_, i) => {
      const L = NACELLE.cuerdas[i % 2], x = (i - 2.5) * (NACELLE.ancho - 0.5) / 5;
      const colgar = new THREE.Group(); colgar.position.set(x, -0.07, 0); nacelle.add(colgar);
      const k = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, L, 5), soga); k.position.y = -L / 2; colgar.add(k);
      const asa = new THREE.Group(); asa.position.y = -L; colgar.add(asa);   // le seau pivote à son anse pour se renverser
      const cubo = crear('cubo_pintura'); cubo.scale.multiplyScalar(NACELLE.cubo / 0.35); cubo.position.y = -NACELLE.cubo; asa.add(cubo);
      const r = ui.rotulo(''); r.el.classList.add('abajo'); r.el.firstChild.style.fontSize = '28px';
      cubos.push({ colgar, asa, r, palabra: '', golpe: 0, fase: Math.random() * 6, centro: new THREE.Vector3() });
    });
    nacelle.position.set(0, NACELLE.y, NACELLE.z); mundo.add(nacelle);
    pizarra = crearPizarra(); mundo.add(pizarra.malla);
  }
  const cuboEn = (p) => cubos.find((k) => Math.hypot(p.x - k.centro.x, p.y - k.centro.y) < NACELLE.radio) || null;
  // La phrase peinte sur le mur nu : en grandes lettres sombres ; le verbe trouvé, en rouge, se peint de gauche à droite.
  // Tracée après le monde 3D, comme la mire.
  function crearPizarra() {
    const W = 2048, H = Math.round(W * FRASE.alto / FRASE.ancho), k = document.createElement('canvas'); k.width = W; k.height = H;
    const tex = new THREE.CanvasTexture(k); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const malla = new THREE.Mesh(new THREE.PlaneGeometry(FRASE.ancho, FRASE.alto), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    malla.position.set(FRASE.x, FRASE.y, zMedio + 0.03); malla.renderOrder = 5;
    const ctx = k.getContext('2d');
    let texto = '', verbo = null, k0 = 0, T = 0;
    // en lignes, le trou compté comme un mot de la largeur du plus long verbe
    function medidas() { const hueco = ctx.measureText('vivió').width + T * 0.6, esp = ctx.measureText(' ').width; return { hueco, esp, ancho: (p) => (p === '____' ? hueco : ctx.measureText(p).width) }; }
    function lignes() {
      const { esp, ancho } = medidas(), lineas = [[]]; let l = 0;
      for (const p of texto.split(' ')) { const cur = lineas[lineas.length - 1]; if (cur.length && l + esp + ancho(p) > W * 0.94) { lineas.push([p]); l = ancho(p); } else { l += (cur.length ? esp : 0) + ancho(p); cur.push(p); } }
      return lineas;
    }
    function dibujar() {
      ctx.clearRect(0, 0, W, H);
      // les lettres les plus grandes possible : toutes les lignes tiennent dans la hauteur
      for (T = Math.round(H * 0.3); T > H * 0.1; T -= 4) { ctx.font = `${T}px Slab`; if (lignes().length * T * 1.35 <= H * 0.98) break; }
      ctx.font = `${T}px Slab`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      const { hueco, esp, ancho } = medidas(), lineas = lignes();
      const paso = T * 1.35, y0 = H / 2 - (lineas.length - 1) * paso / 2 + T * 0.36;
      lineas.forEach((ln, j) => {
        const total = ln.reduce((s, p, i) => s + ancho(p) + (i ? esp : 0), 0), y = y0 + j * paso; let x = (W - total) / 2;
        for (const p of ln) {
          ctx.fillStyle = '#261D18';
          if (p === '____') {
            ctx.fillRect(x, y + T * 0.12, hueco, Math.max(6, T * 0.08));
            if (verbo) { ctx.save(); ctx.beginPath(); ctx.rect(x, y - T * 1.1, hueco * k0, T * 1.4); ctx.clip(); ctx.fillStyle = '#B5402A'; ctx.textAlign = 'center'; ctx.fillText(verbo, x + hueco / 2, y); ctx.restore(); }
          } else ctx.fillText(p, x, y);
          x += ancho(p) + esp;
        }
      });
      tex.needsUpdate = true;
    }
    return {
      malla,
      escribir(t) { texto = t; verbo = null; dibujar(); },
      // le verbe se peint dans le trou (dur : en secondes)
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
    montarNacelle();
    mira.set(0, 4.6, NACELLE.z);
    // l'héroïne s'avance sous la nacelle, la caméra la suit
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
    cubos.forEach((k, i) => { k.palabra = orden[i]; k.r.el.firstChild.textContent = orden[i]; k.asa.rotation.x = 0; });
    pizarra.escribir(texto);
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
    // le bon seau se renverse, la peinture coule, le verbe se peint dans la phrase
    sonido(); ui.quitarRegla(); pie();
    let t = 0; const q = c.cada((dt) => { t += dt; k.asa.rotation.x = -2.2 * suave(Math.min(1, t / 0.45)); if (t > 0.3 && t - dt <= 0.3) tiro.salpicar(k.centro, 10); if (t >= 0.45) q(); });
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
      const k = cuboEn(mira);   // un seau sous la mire : la boule le suit jusqu'à lui ; sinon elle va au mur
      await tirar(k ? () => k.centro : new THREE.Vector3(mira.x, mira.y, zMedio));
      tiroB(k);
    }
  }

  async function acabar() {
    parte = 'fin'; pausa = true; enMano = false; tiro.ocultar(); ui.quitarRegla();
    document.getElementById('mandos').style.visibility = 'hidden';
    estado.abiertos = Math.max(estado.abiertos, 3); guardar(); pie(); profe?.('', saltarEtapa);
    mundo.remove(nacelle); cubos.forEach((k) => ui.quitarRotulo(k.r)); cubos.length = 0; pizarra?.quitar(); pizarra = null;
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
    const h = heroe.g.position, enB = parte === 'b', L = enB ? MIRA_B : MIRA;
    // la mire : seule pendant la démonstration, sinon sous la manette
    if (guia) { const d = w.subVectors(guia, mira), l = d.length(), paso = 4.2 * dt; if (l <= paso) mira.copy(guia); else mira.addScaledVector(d, paso / l); }
    else if (!pausa) { const d = direccion(); if (d) { mira.x += d.x * d.fuerza * MIRA.vx * dt; mira.y += d.y * d.fuerza * MIRA.vy * dt; } }
    mira.x = Math.max(-L.x, Math.min(L.x, mira.x)); mira.y = Math.max(L.y0, Math.min(L.y1, mira.y));
    mira.z = enB ? NACELLE.z : planoMuro(mira.x);
    // le héros court de lui-même pour rester face à la mire, sur sa ligne
    if (parte !== 'fin' && parte !== 'paso' && !lanzando) {
      const tx = Math.max(-HEROE_X, Math.min(HEROE_X, enB ? mira.x * 0.6 : mira.x)), dx = tx - h.x;
      if (Math.abs(dx) > 0.25 && heroe.clip !== 'Saluer') {
        h.x += Math.sign(dx) * Math.min(Math.abs(dx), CORRE * dt); h.y = alturaSuelo(h.z);
        let r = Math.sign(dx) * Math.PI / 2 - heroe.g.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); heroe.g.rotation.y += r * Math.min(1, dt * 12);
        heroe.poner('Running');
      } else if (heroe.clip === 'Running') heroe.poner('Idle');
      else if (heroe.clip === 'Idle') { let r = Math.PI - heroe.g.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); heroe.g.rotation.y += r * Math.min(1, dt * 8); }
    }
    heroe.mover(dt, null, CORRE, 'Running');
    if (pose != null) girarBrazo(angulo(pose)); else if (gesto) { gesto += dt; girarBrazo(angulo(gesto)); if (gesto > 0.55) gesto = 0; }
    if (fijo) c.plano(fijo());
    // la nacelle va et vient ; les seaux se balancent (plus fort quand une boule les a touchés)
    if (cubos.length) {
      nacelle.position.x = NACELLE.amplitud * Math.sin(reloj * 2 * Math.PI / NACELLE.periodo);
      for (const k of cubos) {
        k.golpe = Math.max(0, k.golpe - dt * 0.7);
        k.colgar.rotation.z = 0.05 * Math.sin(reloj * 1.6 + k.fase) + 0.35 * k.golpe * Math.sin(reloj * 9);
        k.asa.getWorldPosition(k.centro); k.centro.y -= NACELLE.cubo * 0.5;
      }
    }
    // ce que vise la mire, et son cadre
    blanco = parte === 'a' || guia ? detalle(mira) : enB ? cuboEn(mira) : null;
    if (parte === 'a' || parte === 'intro') {
      const parpadea = ayuda && Math.floor(reloj / 0.35) % 2 === 0;
      for (let i = 0; i < 2; i++) enmarcar(i, ayuda?.i === i ? (parpadea ? ayuda.nombre : null) : blanco?.i === i ? blanco.nombre : null);
    }
    const apunta = enMano && !lanzando && (!pausa || !!guia);
    if (apunta) tiro.apuntar(mano(v), mira, !!blanco); else tiro.ocultar(false);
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
    // le verbe de chaque seau, sous lui
    for (const k of cubos) { const q = aPantalla(w.set(k.centro.x, k.centro.y - NACELLE.cubo * 0.62, k.centro.z)); ui.colocarRotulo(k.r, q.x, q.y, enB && !q.fuera && k.asa.rotation.x > -0.3); }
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
        cubos: cubos.map((k) => ({ palabra: k.palabra, buena: k.palabra === B.items[n]?.[1], x: k.centro.x, y: k.centro.y, z: k.centro.z, volcado: k.asa.rotation.x < -1 })),
      };
    },
  };

  return () => {
    quitar(); c.cortar(); soltar();
    ui.lluvia(false); ui.quitarRegla(); bandas.forEach((b) => ui.quitarRotulo(b)); cubos.forEach((k) => ui.quitarRotulo(k.r)); pizarra?.quitar(); tiro.quitar();
    document.getElementById('mandos').style.visibility = ''; murales.forEach((m) => m.quitar()); patio.escena.remove(mundo);
  };
}
