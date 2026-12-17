// Niveau 1 « El patio ». Présentation : la caméra descend vers le mur, la maîtresse montre le geste avec un pot sans étiquette.
// Partie A : porter chaque pot au bon cartel, les deux cartels étant aux deux bouts de la cour.
// Tout se fait en marchant : le héros prend l'outil en passant à côté et le dépose en entrant dans l'anneau peint au sol
// (devant un cartel, ou au pied du mur). Le bouton Acción ne sert pas dans ce niveau : il n'est pas affiché.
// Partie B : l'atelier, trois postes éloignés (échelle, banc, second banc) ; à chaque phrase, d'autres outils
// (pots, puis plateaux de pigments, puis un de chaque ; le pinceau est unique dans la scène, comme le veut le manifeste). Le héros porte le bon au pied du mur et s'agenouille pour peindre.
// La caméra garde toujours à l'écran le héros et ce qu'il doit atteindre.
// Chaque bonne réponse fait tomber une plaque d'enduit ; la caméra va la montrer.
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { TXT, NIVELES } from '../datos.js';
import { crear } from '../cargador.js';
import { patio, enCuadro, aPantalla, sombra, anillo, vista } from '../escena.js';
import { Personaje } from '../personaje.js';
import { Jugador } from '../jugador.js';
import { conectar, direccion } from '../controles.js';
import { alturaSuelo, ponerObstaculo, acotar, PATIO } from '../patio.js';
import { seguir, soltar, forzada } from '../camara.js';
import { montarMurales } from '../decorado.js';
import { cine, punteado, sonido } from '../cine.js';
import { efecto } from '../sonido.js';

const ANIL = '#2C5C8A', ROJO = '#B5402A';
const TOMA = 1.0, DEJA = 1.1;   // à moins de 1 m d'un outil, le héros le prend ; dans l'anneau (rayon 1,2 m), il le dépose
const CARTEL = { x: 5.6, z: -0.7 };                    // devant les arcs latéraux
const SITIOS = [[0, 3.6], [-3.4, 4.4], [3.4, 4.4], [0, 5.0], [-4.4, 2.4], [4.4, 2.4]];   // où apparaissent les pots de la partie A
const LIMITE = { x: 5.0, z: 6.2 };   // le héros reste là où la caméra peut le cadrer avec ses objectifs (vérifié par pruebas/encuadre.mjs)
const PIE = { x: 0, z: -5.0 };   // le pied du mur
const PUESTOS = [   // l'atelier de la partie B : un support, et la place de l'outil
  { soporte: 'escalera', x: -4.5, z: 1.3, giro: 0.6, r: 0.55, obj: { x: -3.7, z: 2.2, alto: 0 } },
  { soporte: 'banco', x: 0, z: 4.7, giro: 0, r: 0.7, obj: { x: 0, z: 4.7, alto: 0.5 } },
  { soporte: 'banco', x: 4.3, z: 2.1, giro: -0.6, r: 0.7, obj: { x: 4.3, z: 2.1, alto: 0.5 } },
];
// (le pinceau, plat et fin, est toujours posé sur un banc : au sol, il se lit mal)
const HERRAMIENTAS = [['cubo_pintura', 'cubo_pintura', 'cubo_pintura'], ['pigmentos', 'pigmentos', 'pigmentos'], ['cubo_pintura', 'brocha', 'pigmentos'], ['pigmentos', 'cubo_pintura', 'brocha']];
const SOMBRA = { cubo_pintura: 0.3, brocha: 0.26, pigmentos: 0.36 };
const VISTA_MURO = { pos: [0, 2.75, -2.1], mira: [0, 2.75, -6.7], fov: 50 };   // la fresque entière, juste devant l'arcade

export function nivel1({ estado, pie, guardar, terminar, profe }) {
  const N = NIVELES[0], A = N.a, B = N.b, Y = alturaSuelo(3), c = cine();
  const mundo = new THREE.Group(); patio.escena.add(mundo);
  const [mural] = montarMurales(0), libres = [acotar(LIMITE)], rotulos = [];
  const placas = Object.keys(mural.piezas).reverse();   // de bas en haut
  const v = new THREE.Vector3();
  // Étiquette de l'outil porté : son bas juste au-dessus de la tête du héros (1,6 m debout, 0,9 m à genoux),
  // et son haut, que la caméra garde dans l'image (même valeur dans pruebas/encuadre.mjs)
  const ROTULO = { porta: 1.8, pinta: 1.15 }, CABEZA = 2.25;
  let parte = 'intro', n = 0, errores = 0, pausa = true, primero = true, guia = null, reglaVista = false;
  estado.cuentas[0] = 0; pie();   // rejouer le niveau repart de zéro

  const heroe = new Jugador(estado.heroe, -1.4, 6.2); mundo.add(heroe.g); heroe.quieto = true;
  const maestra = new Personaje('maestra_muralista'); maestra.g.add(sombra(0.55)); mundo.add(maestra.g);
  const CASA = { x: 2.75, z: -1.4 };
  maestra.g.position.set(1.1, Y, 3.9); maestra.g.rotation.y = -0.6;
  let estorbo = null, porta = null, pintando = null;   // porta : le pot que la maîtresse tient pendant la démonstration ; pintando : l'outil posé au pied du mur

  // Les deux cartels, aux deux bouts de la cour
  const carteles = A.carteles.map((texto, i) => {
    const g = crear('cartel'), x = i ? CARTEL.x : -CARTEL.x; g.position.set(x, Y, CARTEL.z); g.rotation.y = i ? -0.5 : 0.5;
    g.add(sombra(0.5)); mundo.add(g); libres.push(ponerObstaculo({ x, z: CARTEL.z, r: 0.45 }));
    const a = anillo(1.2), zona = { x: x * 0.93, z: CARTEL.z + 0.95 }; a.position.set(zona.x, Y + 0.03, zona.z); mundo.add(a);
    const r = ui.rotulo(texto, { banda: i ? ROJO : ANIL }); rotulos.push({ r, p: () => v.copy(g.position).setY(Y + 1.55) });
    return { g, r, a, zona };
  });

  // Objets à porter : un pot en partie A, trois outils de l'atelier en partie B
  const nuevoCubo = (nombre = 'cubo_pintura') => {
    const g = crear(nombre); g.userData.sombra = sombra(SOMBRA[nombre]); g.userData.casa = new THREE.Vector3();
    g.userData.giro = nombre === 'brocha' ? Math.PI / 2 : 0.3; g.userData.nace = performance.now() / 1000;
    mundo.add(g, g.userData.sombra); return g;
  };
  const cubos = [nuevoCubo()];
  const etiquetas = [];   // { r, cubo } : étiquette posée au-dessus d'un objet
  const etiquetar = (cubo, texto) => { const r = ui.rotulo(texto); etiquetas.push({ r, cubo }); return r; };
  const soltarCubo = (cubo) => { if (heroe.carga === cubo) heroe.carga = null; cubo.position.copy(cubo.userData.casa); };
  const marca = anillo(0.55); mundo.add(marca);
  const objetivo = [];   // ce que la caméra doit garder à l'écran avec le héros

  const mandos = ui.mandos({ guia: true }); document.getElementById('mandos').style.visibility = 'hidden';
  mandos.accion.style.display = 'none';
  conectar(mandos, { accion() {}, mover: ui.quitarGuia });
  const ordenA = A.items.map((_, i) => i).sort(() => Math.random() - 0.5);
  const sitios = SITIOS.slice(1).sort(() => Math.random() - 0.5); sitios.unshift(SITIOS[0]);

  // --- Présentation ---------------------------------------------------------------
  async function presentar() {
    const cubo = cubos[0]; cubo.userData.casa.set(SITIOS[0][0], Y, SITIOS[0][1]); cubo.position.copy(cubo.userData.casa);
    marca.position.set(SITIOS[0][0], Y + 0.03, SITIOS[0][1]);
    const tocar = () => c.saltar(); addEventListener('pointerdown', tocar); addEventListener('keydown', tocar);
    profe?.('', saltarEtapa);
    c.plano({ pos: [0, 7.5, 10.2], mira: [0, 3.2, -6.7], fov: 55 });
    maestra.poner('Talk_Passionately'); heroe.poner('Saluer');
    await c.travelling({ pos: [0, 2.6, 4.5], mira: [0, 2.6, -6.7], fov: 50 }, 3.6);
    maestra.poner('Pointer');
    await c.travelling(VISTA_MURO, 1.4);
    await mural.amagar(placas[0]);
    maestra.poner('Talk_Passionately');
    // La maîtresse montre le geste : elle prend le pot, le porte à un cartel, le pose
    ui.consigna(A.consigna, { pregunta: A.pregunta });
    await c.travelling({ pos: [-0.5, 3.4, 10.2], mira: [1.6, 0.8, 0], fov: 50 }, 1.4);
    await c.ir(maestra, SITIOS[0][0] + 0.45, SITIOS[0][1] + 0.1, 2.2);
    porta = cubo; await c.espera(0.35);
    await c.ir(maestra, carteles[1].zona.x, carteles[1].zona.z, 3.0);
    porta = null; cubo.position.set(carteles[1].zona.x - 0.5, Y, carteles[1].zona.z + 0.2);
    maestra.poner('Pointer'); await c.girar(maestra, 0.6); await c.espera(0.6);
    // … et le mur répond : la caméra va voir une plaque se fissurer
    await c.travelling(VISTA_MURO, 1.0); await mural.amagar(placas[0], 1.2);
    c.travelling({ pos: [0, 2.9, 10.2], mira: [0, 1.2, 0], fov: 50 }, 1.0);
    await c.ir(maestra, CASA.x, CASA.z, 3.0); await c.girar(maestra, -0.5, 0.3);
    estorbo = ponerObstaculo({ x: CASA.x, z: CASA.z, r: 0.6 }); libres.push(estorbo);
    removeEventListener('pointerdown', tocar); removeEventListener('keydown', tocar); c.saltar(false);
    cubo.position.copy(cubo.userData.casa);
    c.cortar(); soltar();
    document.getElementById('mandos').style.visibility = '';
    heroe.quieto = false; heroe.poner('Idle'); parte = 'a'; etiquetar(cubo, ''); itemA();
  }

  // --- Partie A --------------------------------------------------------------------
  function itemA() {
    const cubo = cubos[0], [x, z] = sitios[n % sitios.length];
    errores = 0; primero = true; pausa = false; heroe.carga = null;
    cubo.userData.casa.set(x, Y, z); cubo.position.copy(cubo.userData.casa); marca.position.set(x, Y + 0.03, z);
    if (n) cubo.userData.nace = performance.now() / 1000;   // le pot réapparaît ailleurs, en rebondissant
    etiquetas[0].r.el.firstChild.textContent = A.items[ordenA[n]][0];
    carteles.forEach((k) => k.r.el.classList.remove('parpadea'));
    maestra.poner('Talk_Passionately'); ui.consigna(A.consigna, { pregunta: A.pregunta });
    profe?.(A.carteles[A.items[ordenA[n]][1]], saltarEtapa);
  }
  // Au premier pot porté : un pointillé mène aux deux cartels (il montre le chemin, pas la réponse)
  function mostrarGuia(desde, hacia) {
    quitarGuiaSuelo(); guia = new THREE.Group();
    for (const h of hacia) guia.add(punteado(desde, h, Y)); mundo.add(guia);
  }
  function quitarGuiaSuelo() { if (guia) { mundo.remove(guia); guia = null; } }

  // --- Partie B --------------------------------------------------------------------
  function prepararB() {
    parte = 'b'; n = 0; marca.visible = false; quitarGuiaSuelo();
    carteles.forEach((k) => { k.a.visible = false; ui.quitarRotulo(k.r); }); rotulos.length = 0;
    for (const P of PUESTOS) {
      const g = crear(P.soporte); g.position.set(P.x, Y, P.z); g.rotation.y = P.giro; g.add(sombra(P.r + 0.05)); mundo.add(g);
      libres.push(ponerObstaculo({ x: P.x, z: P.z, r: P.r }));
    }
    const a = anillo(1.25); a.position.set(PIE.x, alturaSuelo(PIE.z) + 0.03, PIE.z); mundo.add(a);
    itemB();
  }
  function itemB() {
    const [frase, buena, otras] = B.items[n];
    errores = 0; primero = true; pausa = false; heroe.carga = null; pintando = null; reglaVista = false; ui.quitarRegla(); pie();
    etiquetas.splice(0).forEach((e) => ui.quitarRotulo(e.r));
    cubos.splice(0).forEach((k) => mundo.remove(k, k.userData.sombra));
    const palabras = [buena, ...otras].sort(() => Math.random() - 0.5);
    HERRAMIENTAS[n].forEach((nombre, i) => {
      const P = PUESTOS[i].obj, k = nuevoCubo(nombre);
      k.userData.casa.set(P.x, Y + P.alto, P.z); k.position.copy(k.userData.casa);
      k.userData.palabra = palabras[i]; etiquetar(k, palabras[i]); cubos.push(k);
    });
    maestra.poner('Talk_Passionately'); ui.frase(frase);
    profe?.(buena, saltarEtapa);
  }

  // --- Mode professeur : « Saltar » passe à l'étape suivante, sans compter de réussite ---
  function saltarEtapa() {
    if (parte === 'fin') return terminar();
    if (parte === 'intro') return c.saltar();   // abrège la présentation, comme un toucher
    if (pausa) return;                          // une réponse est en train d'être montrée
    quitarGuiaSuelo(); ui.quitarRegla(); ui.quitarGuia(); heroe.carga = null; pintando = null;
    mural.abrir([placas.shift()]);              // la plaque de cet item tombe sans animation
    cubos.forEach((k) => k.position.copy(k.userData.casa));
    n++;
    if (parte === 'a') { n < ordenA.length ? itemA() : pasarAB(); }
    else if (n < B.items.length) itemB(); else acabar();
  }

  // --- Prise et dépôt automatiques, à chaque image ---------------------------------------
  function automatico() {
    if (pausa || (parte !== 'a' && parte !== 'b')) return;
    const p = heroe.g.position, cerca = (o, r) => Math.hypot(p.x - o.x, p.z - o.z) < r;
    // un outil posé à portée : le héros le prend (en partie B, il rend d'abord celui qu'il portait)
    const k = cubos.filter((q) => q !== heroe.carga && cerca(q.userData.casa, TOMA)).sort((a, b) => p.distanceTo(a.userData.casa) - p.distanceTo(b.userData.casa))[0];
    if (k) return coger(k);
    if (!heroe.carga) return;
    if (parte === 'a') { const i = carteles.findIndex((q) => cerca(q.zona, DEJA)); if (i >= 0) responder({ cartel: i }); }
    else if (cerca(PIE, DEJA)) responder({ pintar: true });
  }
  function coger(k) {
    if (heroe.carga) soltarCubo(heroe.carga);
    heroe.carga = k; ui.quitarGuia();
    if (n === 0 && errores === 0) mostrarGuia(heroe.g.position, parte === 'a' ? carteles.map((q) => q.zona) : [PIE]);
  }

  // Le héros est entré dans un anneau avec son outil : c'est sa réponse
  async function responder(q) {
    const cubo = heroe.carga; let bien;
    pausa = true;
    if (q.pintar) {   // partie B : le héros s'agenouille au pied du mur
      heroe.quieto = true; heroe.g.rotation.y = Math.PI; heroe.poner('Kneeling'); efecto('pincel', { retard: 0.4 });
      heroe.carga = null; pintando = cubo; cubo.position.set(heroe.g.position.x + 0.45, heroe.g.position.y, heroe.g.position.z - 0.25);
      await c.espera(1.3);
      bien = cubo.userData.palabra === B.items[n][1];
    } else bien = q.cartel === A.items[ordenA[n]][1];

    if (!bien) {
      primero = false; errores++; soltarCubo(cubo);
      ui.frase(TXT.no, { tiembla: true }); heroe.quieto = false; if (parte === 'b') heroe.poner('Idle');
      if (errores >= 2 && parte === 'a') carteles[A.items[ordenA[n]][1]].r.el.classList.add('parpadea');
      if (errores >= 2 && parte === 'b' && B.items[n][3]) pie({ regla: () => { reglaVista = !reglaVista; reglaVista ? ui.mostrarRegla(B.regla) : ui.quitarRegla(); } });
      await c.espera(1.6);
      parte === 'a' ? ui.consigna(A.consigna, { pregunta: A.pregunta }) : ui.frase(B.items[n][0]);
      pintando = null; pausa = false; return;
    }
    // Réussite : son, phrase, la caméra va montrer la plaque qui tombe
    sonido(); quitarGuiaSuelo(); ui.quitarRegla();
    if (primero) estado.cuentas[0]++;
    pie(); ui.gotas(); maestra.poner('Pointer');
    ui.frase(parte === 'a' ? TXT.bien : B.items[n][0].replace('____', `<b>${B.items[n][1]}</b>`));
    if (parte === 'a') { heroe.carga = null; cubo.position.set(carteles[q.cartel].zona.x, Y, carteles[q.cartel].zona.z); }
    c.desdeJuego(); await c.travelling(VISTA_MURO, 0.7);
    efecto('placa', { retard: 0.15 }); await mural.descubrir(placas.shift());
    await c.espera(1.1);
    c.cortar(); soltar(); heroe.quieto = false; heroe.poner('Idle');
    cubos.forEach((k) => k.position.copy(k.userData.casa));
    n++;
    if (parte === 'a') { n < ordenA.length ? itemA() : await pasarAB(); }
    else if (n < B.items.length) itemB(); else acabar();
  }

  async function pasarAB() {
    cubos[0].userData.sombra.visible = false; prepararB();
    // Plan sur l'atelier et ses trois postes, puis sur le mur où il faut porter les outils
    pausa = true; heroe.quieto = true; ui.consigna(B.consigna);
    c.desdeJuego(); await c.travelling({ pos: [0, 4.4, 10.3], mira: [0, 0.4, 2.2], fov: 52 }, 1.3);
    await c.espera(1.2);
    await c.travelling({ pos: [0, 2.6, 1.0], mira: [0, 1.6, -6.7], fov: 50 }, 1.3);
    await c.espera(0.6);
    c.cortar(); soltar(); heroe.quieto = false;
    ui.frase(B.items[0][0]); pausa = false;
  }

  async function acabar() {
    parte = 'fin'; pausa = true; heroe.quieto = true;
    etiquetas.splice(0).forEach((e) => ui.quitarRotulo(e.r));
    document.getElementById('mandos').style.visibility = 'hidden';
    estado.abiertos = Math.max(estado.abiertos, 1); guardar(); pie(); profe?.('', saltarEtapa);
    ui.frase(N.fin); heroe.g.rotation.y = 0; heroe.poner('Victoire'); maestra.poner('Pointer'); ui.lluvia(true);
    c.desdeJuego(); await c.travelling({ pos: [0, 2.2, 0.2], mira: [0, 2.75, -6.7], fov: 52 }, 1.6);
    await c.espera(6.5);
    terminar();
  }

  // --- Chaque image ------------------------------------------------------------------
  const quitar = enCuadro((dt) => {
    // Partie A : les bandeaux des cartels restent sous le cartel de consigne (lectures avant toute écriture dans la page)
    let techo = 0;
    if (parte === 'a') {
      techo = (document.querySelector('#consigna .cartel')?.getBoundingClientRect().bottom || 0) + 18;
      for (const r of rotulos) if (!r.alto) { const m = r.r.el.firstChild.getBoundingClientRect(); r.alto = m.height; r.ancho = m.width; }
      for (const e of etiquetas) {   // taille de l'étiquette du pot, remesurée quand son texte change
        const t = e.r.el.firstChild.textContent;
        if (e.medido !== t) { const m = e.r.el.firstChild.getBoundingClientRect(); if (m.width) { e.ancho = m.width; e.alto = m.height; e.medido = t; } }
      }
    }
    heroe.mover(dt, pausa ? null : direccion());
    automatico();
    maestra.avanzar(dt);
    if (porta && maestra.mano) { maestra.mano.getWorldPosition(v); porta.position.set(v.x, Math.max(Y, v.y - 0.42), v.z); }
    objetivo.length = 0;
    if (parte === 'a') { if (heroe.carga) for (const k of carteles) objetivo.push(k.zona); else objetivo.push(cubos[0].position); }
    else if (parte === 'b') { if (heroe.carga || pausa) objetivo.push(PIE); else for (const k of cubos) objetivo.push(k.position); }   // à genoux : on reste sur le héros et le mur
    seguir(dt, heroe.g.position, { incluir: objetivo, cabeza: heroe.carga ? CABEZA : 1.7 });
    const t = performance.now() / 1000;
    for (const k of cubos) {
      const libre = heroe.carga !== k && porta !== k, s = k.userData.sombra, u = Math.min(1, (t - k.userData.nace) / 0.35);
      s.position.set(k.position.x, alturaSuelo(k.position.z) + 0.035, k.position.z); s.visible = libre && k.position.y < Y + 0.2;
      k.scale.setScalar(u < 1 ? 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2 : 1);   // l'outil apparaît en rebondissant
      k.rotation.y = k.userData.giro + (libre && !pausa && !heroe.carga ? Math.sin(t * 3 + k.position.x) * 0.25 : 0);   // celui qu'on peut prendre se balance
    }
    marca.visible = parte === 'a' && !heroe.carga;
    for (const r of rotulos) {   // bandeaux des cartels, placés d'abord : les étiquettes s'écartent d'eux
      const p = aPantalla(r.p(), { borde: parte === 'a' });
      r.x = p.x; r.y = Math.max(p.y, techo + (r.alto || 0)); r.visible = p.visible && (parte === 'intro' || !forzada.activa);
      ui.colocarRotulo(r.r, r.x, r.y, r.visible);
    }
    for (const e of etiquetas) {
      // une fois l'outil pris (ou posé pour peindre), seule son étiquette reste ; aucune pendant les plans sur la fresque
      const enUso = heroe.carga || pintando;
      // l'étiquette de l'outil porté passe au-dessus de la tête du héros (debout ou à genoux), jamais devant son visage ;
      // la caméra lui garde la place sous la consigne (CABEZA, plus bas)
      const y = enUso === e.cubo ? heroe.g.position.y + (heroe.carga ? ROTULO.porta : ROTULO.pinta) : e.cubo.position.y + e.cubo.userData.alto + 0.3;
      const p = aPantalla(v.copy(enUso === e.cubo ? heroe.g.position : e.cubo.position).setY(y), { borde: true });
      // devant un cartel, elle ne doit pas recouvrir son bandeau : elle se range à côté de lui, vers le milieu de l'image
      if (parte === 'a' && enUso === e.cubo && e.ancho) for (const r of rotulos) {
        if (!r.ancho || !r.visible) continue;
        const toca = Math.abs(p.x - r.x) < (e.ancho + r.ancho) / 2 + 12 && p.y - e.alto < r.y + 8 && r.y - r.alto < p.y + 8;
        if (toca) p.x = r.x + (r.x > vista.w / 2 ? -1 : 1) * ((e.ancho + r.ancho) / 2 + 14);
      }
      ui.colocarRotulo(e.r, p.x, p.y, parte !== 'intro' && !forzada.activa && (!enUso || enUso === e.cubo));
    }
  });

  seguir(0, heroe.g.position, { inmediato: true });
  presentar();
  if (window.__juego) window.__juego.nivel = {
    heroe: heroe.g, mural, murales: [mural], saltar: () => c.saltar(),
    irB: (k) => { if (parte === 'a') prepararB(); n = k; itemB(); },   // test : aller directement à la phrase k de la partie B
    ver: () => ({ parte, n, pausa, carga: !!heroe.carga, placas: placas.length,
      bueno: parte === 'a' ? carteles[A.items[ordenA[n]]?.[1]]?.zona : null, malo: parte === 'a' ? carteles[1 - A.items[ordenA[n]]?.[1]]?.zona : null,
      cubos: cubos.map((k) => ({ x: k.position.x, z: k.position.z, buena: parte === 'b' && k.userData.palabra === B.items[n]?.[1] })), pie: PIE }),
  };

  return () => { quitar(); c.cortar(); soltar(); ui.lluvia(false); document.getElementById('mandos').style.visibility = ''; libres.forEach((f) => f()); mural.quitar(); patio.escena.remove(mundo); };
}
