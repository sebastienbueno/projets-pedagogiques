// Niveau 2 « El andamio ». L'échafaudage est posé devant l'arc, décalé à droite ; l'échelle double, le pinceau et un plateau de pigments à côté.
// Partie A : la fresque est entière dès le début. Une phrase à trou (« La maestra está ____. ») ; l'élève observe la fresque
// et va sur la place qui porte la bonne étiquette : « a la izquierda », « en el centro », « a la derecha », ou « al fondo »
// au pied de l'échelle (le héros grimpe alors tout seul sur l'échafaudage : le fond, c'est le haut de la fresque).
// Vue fixe : la fresque sous la phrase, les quatre places en ligne dans la cour, leurs étiquettes en dessous. Au début de chaque
// phrase, la caméra montre d'abord la fresque en très grand (presque toute la hauteur de l'image), la phrase rangée à côté.
// Tout se fait en marchant : s'arrêter sur une place vaut réponse ;
// la traverser ne compte pas. Bonne réponse : un cadre ocre entoure le personnage sur la fresque, et la phrase complète s'affiche.
// Le bouton Acción ne sert pas dans ce niveau : il n'est pas affiché. Aucun personnage du jeu autre que le héros : « la maestra »
// des phrases est celle de la fresque.
// Partie B : trois plateaux de pigments étiquetés dans la cour (deux pour la dernière phrase), le héros prend le bon en passant
// et le porte au pied du mur. Réussite : gouttes de peinture et phrase complète.
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { TXT, NIVELES } from '../datos.js';
import { crear } from '../cargador.js';
import { patio, enCuadro, aPantalla, sombra, anillo, vista } from '../escena.js';
import { Jugador } from '../jugador.js';
import { conectar, direccion } from '../controles.js';
import { alturaSuelo, ponerObstaculo, acotar, PATIO } from '../patio.js';
import { seguir, soltar, forzada } from '../camara.js';
import { montarMurales } from '../decorado.js';
import { cine, punteado, sonido } from '../cine.js';
import { efecto } from '../sonido.js';

const TOMA = 1.0, DEJA = 1.1;      // partie B : à moins de 1 m d'un plateau, le héros le prend ; dans l'anneau du mur, il le dépose
const RADIO = 0.5, PARADA = 0.6;   // partie A : une place (anneau de 50 cm de rayon) ; s'y arrêter 0,6 s vaut réponse
const ANDAMIO = { x: 2.75, z: -1.35, r: 1.15, piso: 2.0 };   // devant le pilier droit de l'arc central (l'arc reste dégagé : on voit la fresque) ; plancher à 2 m
const ESCALA = { x: ANDAMIO.x + 0.31, pie: -0.15, alto: -0.5 };    // l'échelle de l'échafaudage, sur sa face avant : où se tient le héros en bas et en haut
// Les quatre places de la partie A, en ligne dans la cour (mêmes valeurs dans pruebas/encuadre.mjs) ; la dernière est au pied de l'échelle
const FILA = 0;
const LUGARES = { izquierda: { x: -1.6, z: FILA }, centro: { x: 0, z: FILA }, derecha: { x: 1.6, z: FILA }, fondo: { x: ESCALA.x, z: FILA } };
// Partie A : le héros reste dans une bande de la cour, derrière la ligne des places (les étiquettes sont devant, il ne passe jamais dessus)
const ZONA_A = { x0: -2.8, x: 4.3, z0: FILA - 1.45, z: FILA + RADIO };
// Vue fixe : la fresque sous la phrase (sur une ligne), les places et leurs étiquettes au-dessus du soubassement. La fresque y est
// aussi grande que le permet la perspective (elle est à 17 m, derrière l'arcade) : valeurs cherchées par calcul, vérifiées par pruebas/encuadre.mjs
const VISTA_A = { pos: [0.5, 2.8, 10.2], mira: [0.5, 1.45, -6.7], fov: 32 };
// La fresque en très grand : 850 px de scène sur les 910 de l'image, à gauche ; la phrase à côté, à droite (mêmes calculs dans pruebas/encuadre.mjs).
// Renvoie la vue { pos, mira, fov } et la place du cartel { left, width, top } pour l'écran en cours.
const FRESCO = { alto: 3.4, centro: 2.75, px: 850, hueco: 44 };
function estudio() {
  const W = ui.medida.w, H = vista.h / ui.medida.s, m = FRESCO.alto / FRESCO.px, z = 0.6, d = z - (PATIO.muroFondo + 0.09);
  const ancho = Math.min(860, W - FRESCO.px - 3 * FRESCO.hueco), x0 = (W - FRESCO.px - FRESCO.hueco - ancho) / 2;
  const dx = (W / 2 - (x0 + FRESCO.px / 2)) * m;   // la caméra se décale à droite : la fresque passe à gauche de l'image
  return { vista: { pos: [dx, FRESCO.centro, z], mira: [dx, FRESCO.centro, -6.7], fov: 2 * THREE.MathUtils.radToDeg(Math.atan(m * H / 2 / d)) },
    lado: { left: Math.round(x0 + FRESCO.px + FRESCO.hueco), width: Math.round(ancho), top: 250 } };
}
const PIE = { x: 0, z: -5.0 };       // partie B : le pied du mur
const ARCO = { x: 0, z: -0.6 };      // devant l'arc central : on passe par là pour aller au pied du mur
const LIMITE = { x: 5.0, z: 6.2 };
const PUESTOS = [{ x: -3.8, z: 1.3 }, { x: 0, z: 3.8 }, { x: 4.2, z: 1.5 }];   // partie B : où sont posés les plateaux

export function nivel2({ estado, pie, guardar, terminar, profe }) {
  const N = NIVELES[1], A = N.a, B = N.b, Y = alturaSuelo(3), c = cine();
  const mundo = new THREE.Group(); patio.escena.add(mundo);
  const [mural] = montarMurales(1), libres = [acotar(ZONA_A)];
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  const ROTULO = { porta: 1.8, pinta: 1.15 }, CABEZA = 2.25;   // étiquette du plateau porté : au-dessus de la tête (comme au niveau 1)
  let parte = 'intro', n = 0, errores = 0, pausa = true, primero = true, guia = null;
  let armado = false, parado = 0, arriba = false, enEstudio = false, estudiando = false, pintando = null;
  estado.cuentas[1] = 0; pie();

  const heroe = new Jugador(estado.heroe, 0, -0.6); mundo.add(heroe.g); heroe.quieto = true;

  // Le décor du niveau : les modèles fournis, posés sur le sol réel
  const poner = (nombre, x, z, giro, radio, somb) => {
    const g = crear(nombre); g.position.set(x, alturaSuelo(z), z); g.rotation.y = giro; if (somb) g.add(sombra(somb));
    mundo.add(g); if (radio) libres.push(ponerObstaculo({ x, z, r: radio })); return g;
  };
  poner('andamio', ANDAMIO.x, ANDAMIO.z, 0, ANDAMIO.r, 1.25);
  poner('escalera', ANDAMIO.x + 2.05, -0.75, -0.5, 0.6, 0.6);
  poner('brocha', ANDAMIO.x + 1.35, 0.1, 0.9, 0, 0.26);
  const bandeja = poner('pigmentos', PUESTOS[2].x, PUESTOS[2].z, 0.3, 0, 0.36);   // remplacé par les plateaux étiquetés de la partie B

  // Les quatre places : un anneau ocre au sol (un second, plus petit, quand le héros est dessus) et son étiquette, posée devant
  const aros = {}, carteles = {};
  for (const [k, L] of Object.entries(LUGARES)) {
    const y = alturaSuelo(L.z) + 0.03, a = anillo(RADIO), b = anillo(RADIO - 0.16);
    a.position.set(L.x, y, L.z); b.position.set(L.x, y, L.z); b.visible = false; mundo.add(a, b); aros[k] = { a, b };
    carteles[k] = ui.rotulo(A.lugares[k].replace(/ (?=\S+$)/, '<br>')); carteles[k].el.classList.add('abajo');
    ui.colocarRotulo(carteles[k], 0, 0, false);
  }
  const enLugar = () => { const p = heroe.g.position; return Object.keys(LUGARES).find((k) => Math.hypot(p.x - LUGARES[k].x, p.z - LUGARES[k].z) < RADIO) || null; };

  // Partie B : les plateaux de pigments à porter, et leurs étiquettes
  const cubos = [], etiquetas = [], objetivo = [];
  const nuevoCubo = () => {
    const g = crear('pigmentos'); g.userData.sombra = sombra(0.36); g.userData.casa = new THREE.Vector3();
    g.userData.giro = 0.3; g.userData.nace = performance.now() / 1000; mundo.add(g, g.userData.sombra); return g;
  };
  const soltarCubo = (cubo) => { if (heroe.carga === cubo) heroe.carga = null; cubo.position.copy(cubo.userData.casa); };

  const mandos = ui.mandos(); document.getElementById('mandos').style.visibility = 'hidden';
  mandos.accion.style.display = 'none';
  conectar(mandos, { accion() {}, mover() {} });

  // --- Présentation : la cour, puis la fresque en grand avec la consigne ---------------
  async function presentar() {
    const tocar = () => c.saltar(); addEventListener('pointerdown', tocar); addEventListener('keydown', tocar);
    profe?.('', saltarEtapa);
    c.plano({ pos: [0.5, 5.2, 10.2], mira: [0.5, 2.2, -6.7], fov: 55 }); heroe.poner('Saluer');
    await c.espera(1.0);
    const E = estudio(); ui.consigna(A.consigna, { lado: E.lado });
    await c.travelling(E.vista, 2.6);
    await c.espera(1.0);
    removeEventListener('pointerdown', tocar); removeEventListener('keydown', tocar); c.saltar(false);
    document.getElementById('mandos').style.visibility = '';
    heroe.poner('Idle'); parte = 'a'; enEstudio = true; itemA();
  }

  // --- Partie A : observer la fresque, puis aller à la bonne place --------------------
  async function itemA() {
    const [frase, resp] = A.items[n];
    errores = 0; primero = true; pausa = true; heroe.quieto = true; armado = false; parado = 0; quitarAyuda();
    const E = estudio(); ui.consigna(A.consigna, { pregunta: frase, lado: E.lado });
    profe?.(resp, saltarEtapa);
    // d'abord la fresque en très grand, le temps de la lire avec la phrase ; puis la vue de jeu
    estudiando = true;
    if (!enEstudio) { c.desdeJuego(); await c.travelling(E.vista, 0.8); }
    await c.espera(3.4);
    ui.consigna(A.consigna, { pregunta: frase, linea: true });
    await c.travelling(VISTA_A, 0.9);
    c.saltar(false); estudiando = false;
    c.cortar(); soltar(); enEstudio = false;
    heroe.quieto = false; heroe.poner('Idle'); pausa = false;
  }
  function mostrarGuia(desde, hacia, por = null) {   // por : point de passage (l'arc central), pour ne pas tracer à travers l'échafaudage
    quitarGuiaSuelo(); guia = new THREE.Group();
    for (const h of hacia) { if (por) guia.add(punteado(desde, por, Y), punteado(por, h, Y)); else guia.add(punteado(desde, h, Y)); }
    mundo.add(guia);
  }
  function quitarGuiaSuelo() { if (guia) { mundo.remove(guia); guia = null; } }

  // Aide après deux erreurs : la bonne étiquette clignote
  const quitarAyuda = () => { for (const k in carteles) carteles[k].el.classList.remove('parpadea'); };

  // Le héros s'est arrêté sur une place : c'est sa réponse
  function paradaA(dt, dir) {
    const lugar = enLugar();
    if (!pausa) { if (dir) { armado = true; parado = 0; } else if (armado && lugar) parado += dt; }   // il faut avoir bougé depuis la dernière réponse
    // le second anneau grandit pendant que le héros reste sur la place : on voit la réponse partir
    for (const k in aros) { const b = aros[k].b; b.visible = k === lugar && !pausa; if (b.visible) b.scale.setScalar(0.45 + 0.55 * Math.min(1, parado / PARADA)); }
    if (!pausa && !dir && armado && lugar && parado >= PARADA) responderA(lugar);
  }

  // Déplacement du héros hors manette (l'échelle) : d'un point à un autre, en ligne droite
  const tramo = (hasta, dur, clip) => new Promise((fin) => {
    const desde = heroe.g.position.clone(); let t = 0; heroe.poner(clip);
    const q = c.cada((dt) => { t += dt; const k = Math.min(1, t / dur); heroe.g.position.lerpVectors(desde, hasta, k); if (k >= 1) { q(); fin(); } });
  });
  async function subir() {
    heroe.quieto = true; heroe.g.rotation.y = Math.PI;
    await tramo(v.set(ESCALA.x, Y, ESCALA.pie).clone(), 0.35, 'Walking');
    await tramo(v.set(ESCALA.x, Y + ANDAMIO.piso, ESCALA.alto).clone(), 1.5, 'Running');
    await tramo(v.set(ANDAMIO.x + 0.05, Y + ANDAMIO.piso, ANDAMIO.z + 0.2).clone(), 0.45, 'Walking');
    arriba = true;
  }
  async function bajar() {
    await tramo(v.set(ESCALA.x, Y + ANDAMIO.piso, ESCALA.alto).clone(), 0.4, 'Walking');
    await tramo(v.set(ESCALA.x, Y, ESCALA.pie).clone(), 1.1, 'Running');
    arriba = false; heroe.poner('Idle');
  }
  const alSuelo = () => { heroe.g.position.set(ESCALA.x, Y, ESCALA.pie + 0.3); arriba = false; };

  async function responderA(lugar) {
    const [frase, resp, bueno, zona] = A.items[n];
    pausa = true; armado = false; parado = 0;
    if (lugar === 'fondo') await subir(); else { heroe.quieto = true; await c.girar(heroe, Math.PI, 0.2); }
    heroe.poner('Kneeling'); await c.espera(1.3);
    if (lugar !== bueno) {
      primero = false; errores++;
      ui.frase(TXT.no, { tiembla: true }); heroe.poner('Idle');
      if (errores >= 2) carteles[bueno].el.classList.add('parpadea');
      if (lugar === 'fondo') await bajar(); else await c.espera(0.5);
      heroe.quieto = false;
      await c.espera(1.1);
      ui.consigna(A.consigna, { pregunta: frase, linea: true }); pausa = false; return;
    }
    // Réussite : son, gouttes, la phrase complète ; la caméra va à la fresque, où un cadre ocre entoure le personnage
    sonido(); quitarAyuda();
    if (primero) estado.cuentas[1]++;
    const E = estudio();
    pie(); ui.gotas(); ui.frase(frase.replace('____', `<b>${resp}</b>`), { lado: E.lado });
    c.desdeJuego(); await c.travelling(E.vista, 0.9); enEstudio = true;
    mural.marcar(zona, A.marcos[zona]);
    await c.espera(2.4);
    mural.marcar(null);
    if (arriba) alSuelo();   // pendant le plan sur la fresque, le héros est redescendu
    heroe.poner('Idle');
    n++;
    if (n < A.items.length) itemA(); else await pasarAB();
  }

  // --- Partie B : choisir le bon plateau de pigments -------------------------------
  function prepararB() {
    parte = 'b'; n = 0; quitarGuiaSuelo(); quitarAyuda();
    for (const k in aros) { mundo.remove(aros[k].a, aros[k].b); ui.quitarRotulo(carteles[k]); delete carteles[k]; }
    mundo.remove(bandeja); libres.push(acotar(LIMITE));   // toute la cour et la galerie
    const a = anillo(1.25); a.position.set(PIE.x, alturaSuelo(PIE.z) + 0.03, PIE.z); mundo.add(a);
    itemB();
  }
  function itemB() {
    const [frase, buena, otras] = B.items[n];
    errores = 0; primero = true; pausa = false; heroe.carga = null; pintando = null; pie();
    etiquetas.splice(0).forEach((e) => ui.quitarRotulo(e.r));
    cubos.splice(0).forEach((k) => mundo.remove(k, k.userData.sombra));
    const palabras = [buena, ...otras].sort(() => Math.random() - 0.5);
    // trois plateaux, ou deux (aux deux bouts) quand la phrase n'a que deux étiquettes
    const sitios = palabras.length === 2 ? [PUESTOS[0], PUESTOS[2]] : PUESTOS;
    palabras.forEach((palabra, i) => {
      const k = nuevoCubo(), P = sitios[i];
      k.userData.casa.set(P.x, alturaSuelo(P.z), P.z); k.position.copy(k.userData.casa);
      k.userData.palabra = palabra; etiquetas.push({ r: ui.rotulo(palabra), cubo: k }); cubos.push(k);
    });
    ui.frase(frase);
    profe?.(buena, saltarEtapa);
  }
  // Prise et dépôt automatiques, comme au niveau 1
  function automaticoB() {
    if (pausa) return;
    const p = heroe.g.position, cerca = (o, r) => Math.hypot(p.x - o.x, p.z - o.z) < r;
    const k = cubos.filter((q) => q !== heroe.carga && cerca(q.userData.casa, TOMA)).sort((a, b) => p.distanceTo(a.userData.casa) - p.distanceTo(b.userData.casa))[0];
    if (k) { if (heroe.carga) soltarCubo(heroe.carga); heroe.carga = k; if (n === 0 && errores === 0) mostrarGuia(p, [PIE], p.z > ARCO.z ? ARCO : null); return; }
    if (heroe.carga && cerca(PIE, DEJA)) responderB();
  }
  async function responderB() {
    const cubo = heroe.carga, [frase, buena] = B.items[n];
    pausa = true; quitarGuiaSuelo();
    heroe.quieto = true; heroe.g.rotation.y = Math.PI; heroe.poner('Kneeling');
    heroe.carga = null; pintando = cubo; cubo.position.set(heroe.g.position.x + 0.45, heroe.g.position.y, heroe.g.position.z - 0.25);
    await c.espera(1.3);
    if (cubo.userData.palabra !== buena) {
      primero = false; errores++; soltarCubo(cubo);
      ui.frase(TXT.no, { tiembla: true }); heroe.quieto = false; heroe.poner('Idle');
      if (errores >= 2) etiquetas.find((e) => e.cubo.userData.palabra === buena)?.r.el.classList.add('parpadea');
      await c.espera(1.6);
      ui.frase(frase); pintando = null; pausa = false; return;
    }
    // Réussite sans plaque à faire tomber : gouttes de peinture, phrase complète, et la niche compte la réussite
    sonido(); efecto('pincel', { retard: 0.2 });
    if (primero) estado.cuentas[1]++;
    pie(); ui.gotas();
    ui.frase(frase.replace('____', `<b>${buena}</b>`));
    await c.espera(2.2);
    heroe.quieto = false; heroe.poner('Idle');
    cubos.forEach((k) => k.position.copy(k.userData.casa));
    n++;
    if (n < B.items.length) itemB(); else acabar();
  }

  async function pasarAB() {
    prepararB();
    // On regarde encore la fresque, puis la cour où sont posés les plateaux de pigments
    const E = estudio();
    pausa = true; heroe.quieto = true; ui.consigna(B.consigna, { lado: E.lado });
    if (!enEstudio) { c.desdeJuego(); await c.travelling(E.vista, 0.9); }
    await c.espera(1.2);
    ui.consigna(B.consigna);
    await c.travelling({ pos: [0, 4.4, 10.3], mira: [0, 0.4, 2.2], fov: 52 }, 1.6);
    await c.espera(1.2);
    c.cortar(); soltar(); enEstudio = false; heroe.quieto = false;
    ui.frase(B.items[0][0]); pausa = false;
  }

  async function acabar() {
    parte = 'fin'; pausa = true; heroe.quieto = true; pintando = null;
    etiquetas.splice(0).forEach((e) => ui.quitarRotulo(e.r));
    cubos.splice(0).forEach((k) => mundo.remove(k, k.userData.sombra));
    document.getElementById('mandos').style.visibility = 'hidden';
    estado.abiertos = Math.max(estado.abiertos, 2); guardar(); pie(); profe?.('', saltarEtapa);
    ui.frase(N.fin); heroe.g.rotation.y = 0; heroe.poner('Victoire'); ui.lluvia(true);
    c.desdeJuego(); await c.travelling({ pos: [0, 2.2, 0.4], mira: [0, 2.11, -6.7], fov: 58 }, 1.6);   // toute la fresque sous la phrase, le héros entier devant
    await c.espera(6.5);
    terminar();
  }

  // --- Mode professeur : « Saltar » passe à l'étape suivante, sans compter de réussite ---
  function saltarEtapa() {
    if (parte === 'fin') return terminar();
    if (parte === 'intro') return c.saltar();
    if (parte === 'a' && estudiando) return c.saltar();   // abrège le plan sur la fresque
    if (pausa) return;
    quitarGuiaSuelo(); quitarAyuda(); heroe.carga = null; pintando = null;
    if (parte === 'a') { n++; if (n < A.items.length) itemA(); else pasarAB(); }
    else { cubos.forEach((k) => k.position.copy(k.userData.casa)); n++; if (n < B.items.length) itemB(); else acabar(); }
  }

  // --- Chaque image ------------------------------------------------------------------
  const quitar = enCuadro((dt) => {
    const dir = pausa ? null : direccion(), p = heroe.g.position;
    heroe.mover(dt, dir);
    if (parte === 'a') paradaA(dt, dir); else if (parte === 'b') automaticoB();
    // Partie A : vue fixe (la fresque, les quatre places, leurs étiquettes). Partie B : la caméra suit le héros et ce qu'il doit atteindre.
    if (parte === 'b') {
      objetivo.length = 0;
      if (heroe.carga || pausa) objetivo.push(PIE); else for (const k of cubos) objetivo.push(k.position);
      seguir(dt, p, { incluir: objetivo, cabeza: heroe.carga ? CABEZA : 1.7 });
    } else seguir(dt, p, { fija: VISTA_A });
    for (const k in carteles) {   // l'étiquette d'une place : juste devant son anneau
      const L = LUGARES[k], q = aPantalla(w.set(L.x, alturaSuelo(L.z), L.z + RADIO));
      ui.colocarRotulo(carteles[k], q.x, q.y + 0.014 * vista.h, parte === 'a' && !forzada.activa);
    }
    const t = performance.now() / 1000;
    for (const k of cubos) {
      const libre = heroe.carga !== k && pintando !== k, s = k.userData.sombra, u = Math.min(1, (t - k.userData.nace) / 0.35);
      s.position.set(k.position.x, alturaSuelo(k.position.z) + 0.035, k.position.z); s.visible = libre && k.position.y < Y + 0.3;
      k.scale.setScalar(u < 1 ? 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2 : 1);   // le plateau apparaît en rebondissant
      k.rotation.y = k.userData.giro + (libre && !pausa && !heroe.carga ? Math.sin(t * 3 + k.position.x) * 0.25 : 0);   // celui qu'on peut prendre se balance
    }
    const cab = etiquetas.length ? aPantalla(w.copy(p).setY(p.y + 1.8)) : null, pies = cab && aPantalla(w.copy(p));   // la tête et les pieds du héros à l'écran
    for (const e of etiquetas) {
      // une fois le plateau pris (ou posé pour peindre), seule son étiquette reste, au-dessus de la tête du héros
      const enUso = heroe.carga || pintando;
      const y = enUso === e.cubo ? p.y + (heroe.carga ? ROTULO.porta : ROTULO.pinta) : e.cubo.position.y + e.cubo.userData.alto + 0.3;
      const q = aPantalla(v.copy(enUso === e.cubo ? p : e.cubo.position).setY(y), { borde: true });
      // le héros passe devant un plateau posé : l'étiquette remonte au-dessus de sa tête, elle ne lui couvre pas le visage
      if (enUso !== e.cubo && p.z > e.cubo.position.z && Math.abs(q.x - cab.x) < 0.1 * vista.w && q.y > cab.y - 0.01 * vista.h && q.y - 0.08 * vista.h < pies.y) q.y = cab.y - 0.012 * vista.h;
      ui.colocarRotulo(e.r, q.x, q.y, !forzada.activa && (!enUso || enUso === e.cubo));
    }
  });

  seguir(0, heroe.g.position, { inmediato: true });
  presentar();
  if (window.__juego) window.__juego.nivel = {
    heroe: heroe.g, mural, murales: [mural], saltar: () => c.saltar(), vistas: { VISTA_A, get ESTUDIO() { return estudio().vista; } }, marcos: A.marcos,
    irA: (k) => { n = k; itemA(); },   // test : aller directement à la phrase k de la partie A
    irB: (k) => { if (parte === 'a') prepararB(); n = k; heroe.quieto = false; itemB(); },   // test : phrase k de la partie B
    ver: () => ({ parte, n, pausa, errores, arriba, carga: !!heroe.carga, lugares: LUGARES, pie: PIE,
      lugar: parte === 'a' ? A.items[n]?.[2] : null, en: enLugar(), marca: mural.marcada || null,
      ayuda: Object.keys(carteles).find((k) => carteles[k].el.classList.contains('parpadea')) || '',
      cubos: cubos.map((k) => ({ x: k.userData.casa.x, z: k.userData.casa.z, palabra: k.userData.palabra, buena: k.userData.palabra === B.items[n]?.[1] })) }),
  };

  return () => { quitar(); c.cortar(); soltar(); ui.lluvia(false); for (const k in carteles) ui.quitarRotulo(carteles[k]); etiquetas.forEach((e) => ui.quitarRotulo(e.r)); document.getElementById('mandos').style.visibility = ''; libres.forEach((f) => f()); mural.quitar(); patio.escena.remove(mundo); };
}
