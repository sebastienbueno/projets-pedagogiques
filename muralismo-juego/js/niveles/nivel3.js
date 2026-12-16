// Niveau 3 « Los dos muros », en fin de journée. Deux fresques de même hauteur derrière les arcs latéraux : à gauche celle de
// Rivera sous le bandeau « RIVERA », à droite celle d'Orozco sous le bandeau « OROZCO », chacune couverte de quatre plaques.
// Vue fixe : les deux murs, la cour, le cartel de consigne dans la travée du milieu (qui est vide).
// Partie A : une carte (mot ou phrase) s'affiche ; le héros court dans l'anneau peint au pied du bon mur. Entrer dans l'anneau
// vaut réponse. Bonne réponse : la caméra va au mur, une plaque tombe. Aide après deux erreurs : le bon bandeau clignote.
// Partie B : trois bancs, un pot étiqueté sur chacun ; le héros prend le bon verbe en passant et le porte au mur du peintre
// de la phrase. Il faut le bon verbe ET le bon mur. Aide après deux erreurs : le bouton « La regla » (et, si le mur était
// faux, le bon bandeau clignote). Réussite : gouttes, phrase complète à côté de la fresque montrée en grand.
// Aucun personnage du jeu autre que le héros. Le bouton Acción ne sert pas : il n'est pas affiché.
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
import { cine, sonido } from '../cine.js';

const ANIL = '#2C5C8A', ROJO = '#B5402A';
// (mêmes valeurs dans pruebas/encuadre.mjs)
export const CAM = { y: 2.0, z: 10.0 };          // la caméra reste au milieu de la cour : de là, chaque fresque se voit entière dans son arc
export const BORDE = 9.6;                        // demi-largeur de mur que la vue fixe doit montrer (les fresques vont jusqu'à 9,2 m)
export const ARO = { x: 4.65, z: -0.6, r: 1.0 }; // les deux anneaux, devant les arcs latéraux : vus du milieu, juste sous les fresques
const INICIO = { x: 0, z: 0.2 };                 // d'où part le héros à chaque carte (en partie B : à côté, entre deux bancs)
const CORRE = 4.4;                               // il court (m/s)
const ZONA = { x: 5.6, z: 1.75 };                // la bande de cour où il court ; les bancs sont juste devant
export const BANCOS = [{ x: -2.6, z: 2.5 }, { x: 0, z: 2.5 }, { x: 2.6, z: 2.5 }];
const TOMA = 1.0, MARGEN = 44;
const rad = THREE.MathUtils.degToRad, deg = THREE.MathUtils.radToDeg;

// La vue fixe : les deux fresques tiennent dans la largeur, leurs bandeaux touchent presque le haut de l'image.
// aspecto : largeur / hauteur de l'image 3D ; H : sa hauteur en pixels de scène ; tope : hauteur du bas des bandeaux (m)
export function vistaGeneral(aspecto, H, tope) {
  const D = CAM.z - PATIO.muroFondo, t = Math.max(Math.tan(rad(13)), BORDE / D / aspecto);
  const eje = Math.atan((tope - CAM.y) / D) - Math.atan(t * (1 - 2 * 96 / H));   // le bas des bandeaux à 96 px du haut
  return { pos: [0, CAM.y, CAM.z], mira: [0, CAM.y + Math.tan(eje) * D, PATIO.muroFondo], fov: 2 * deg(Math.atan(t)) };
}
// Une fresque en grand, depuis la même place : elle se range du côté de son mur, le cartel prend l'autre côté.
// m : { x, abajo, alto, ancho } ; W, H : largeur de la scène et hauteur de l'image 3D, en pixels de scène
export function vistaMuro(m, W, H) {
  const D = CAM.z - PATIO.muroFondo, dist = Math.hypot(m.x, D), sesgo = D / dist * 1.04, s = Math.sign(m.x);
  const P = Math.min((H - 190) / (m.alto + 0.12), (W - 3 * MARGEN - 430) / (m.ancho * sesgo));   // pixels de scène par mètre, sur le mur
  const wpx = m.ancho * sesgo * P, f = P * dist, ox = W / 2 - MARGEN - wpx / 2;
  const ang = Math.atan2(m.x, D) - s * Math.atan(ox / f);
  return {
    vista: { pos: [0, CAM.y, CAM.z], mira: [Math.sin(ang) * dist, m.abajo + m.alto / 2 + 44 / P, CAM.z - Math.cos(ang) * dist], fov: 2 * deg(Math.atan(H / 2 / f)) },
    lado: { left: Math.round(s > 0 ? MARGEN : wpx + 2 * MARGEN), width: Math.round(W - wpx - 3 * MARGEN), top: 250 }, px: m.alto * P };
}

export function nivel3({ estado, pie, guardar, terminar, profe }) {
  const N = NIVELES[2], A = N.a, B = N.b, Y = alturaSuelo(1), c = cine();
  const mundo = new THREE.Group(); patio.escena.add(mundo);
  const murales = montarMurales(2), D = CAM.z - PATIO.muroFondo;
  // le héros reste dans le champ de la vue fixe (plus étroit vers l'avant de la cour)
  const libres = [acotar({ ...ZONA, fuera: (x, z) => Math.abs(x) > BORDE / D * (CAM.z - z) - 0.55 })];
  const placas = murales.map((m) => Object.keys(m.piezas).sort(() => Math.random() - 0.5));   // l'ordre de chute, au hasard
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  const ROTULO = { porta: 1.8, pinta: 1.15 };
  let parte = 'intro', n = 0, errores = 0, pausa = true, primero = true, armado = false, pintando = null, reglaVista = false, donde = null;   // donde : où était le héros à sa dernière réponse (tests)
  estado.cuentas[2] = 0; pie();

  const heroe = new Jugador(estado.heroe, INICIO.x, INICIO.z); mundo.add(heroe.g); heroe.quieto = true;
  const alInicio = (x = INICIO.x) => { heroe.g.position.set(x, alturaSuelo(INICIO.z), INICIO.z); heroe.g.rotation.y = Math.PI; heroe.poner('Idle'); };
  const entreBancos = () => (n % 2 ? 1 : -1) * BANCOS[2].x / 2;   // partie B : le héros repart entre deux bancs, une fois à gauche, une fois à droite (il ne reste pas caché derrière une étiquette)

  // Les deux bandeaux, au-dessus des fresques, et les deux anneaux au sol
  const bandas = A.carteles.map((texto, i) => ui.rotulo(texto, { banda: i ? ROJO : ANIL }));
  const aros = [-1, 1].map((s) => { const a = anillo(ARO.r); a.position.set(s * ARO.x, alturaSuelo(ARO.z) + 0.03, ARO.z); mundo.add(a); return { x: s * ARO.x, z: ARO.z }; });
  const enAro = () => { const p = heroe.g.position; return aros.findIndex((a) => Math.hypot(p.x - a.x, p.z - a.z) < ARO.r - 0.05); };
  const quitarAyuda = () => bandas.forEach((b) => b.el.classList.remove('parpadea'));

  // Les vues, recalculées quand la fenêtre change
  const tope = murales[0].abajo + murales[0].alto + 0.12;
  let memo = { clave: '', v: null };
  const general = () => {
    const H = vista.h / ui.medida.s, clave = patio.camara.aspect + '/' + H;
    if (memo.clave !== clave) memo = { clave, v: vistaGeneral(patio.camara.aspect, H, tope) };
    return memo.v;
  };
  const muro = (i) => vistaMuro(murales[i], ui.medida.w, vista.h / ui.medida.s);
  // Le cartel de consigne tient dans la travée du milieu, entre les deux fresques
  const centro = () => { const W = ui.medida.w, ancho = Math.round(Math.min(1240, W * 0.54 - 40)); return { left: Math.round((W - ancho) / 2), width: ancho, top: 24 }; };
  const consigna = (partes, pregunta = '') => ui.consigna(partes, { tarde: true, pregunta, lado: centro() });
  const frase = (texto, extra = {}) => ui.frase(texto, { tarde: true, lado: centro(), ...extra });

  // Partie B : les pots, leurs étiquettes
  const cubos = [], etiquetas = [];
  const soltarCubo = (cubo) => { if (heroe.carga === cubo) heroe.carga = null; cubo.position.copy(cubo.userData.casa); };

  const mandos = ui.mandos(); document.getElementById('mandos').style.visibility = 'hidden';
  mandos.accion.style.display = 'none';
  conectar(mandos, { accion() {}, mover() {} });
  const ordenA = A.items.map((_, i) => i).sort(() => Math.random() - 0.5);

  // --- Présentation : la cour au couchant, les deux murs, la consigne ------------------
  async function presentar() {
    const tocar = () => c.saltar(); addEventListener('pointerdown', tocar); addEventListener('keydown', tocar);
    profe?.('', saltarEtapa);
    c.plano({ pos: [0, 6.4, 10.2], mira: [0, 3.4, -6.7], fov: 56 }); heroe.poner('Saluer');
    await c.espera(0.9);
    await c.travelling(general(), 2.4);
    consigna(A.consigna);
    await Promise.all(murales.map((m, i) => m.amagar(placas[i][0], 1.5)));
    await c.espera(0.5);
    removeEventListener('pointerdown', tocar); removeEventListener('keydown', tocar); c.saltar(false);
    c.cortar(); soltar();
    document.getElementById('mandos').style.visibility = '';
    heroe.poner('Idle'); parte = 'a'; itemA();
  }

  // --- Partie A : courir au bon mur ------------------------------------------------------
  function itemA(mostrar = true) {
    const [carta, bueno] = A.items[ordenA[n]];
    errores = 0; primero = true; armado = false; quitarAyuda();
    if (mostrar) consigna(A.consigna, carta);
    profe?.(A.carteles[bueno], saltarEtapa);
    heroe.quieto = false; pausa = false;
  }
  async function responderA(i) {
    const [carta, bueno] = A.items[ordenA[n]];
    pausa = true; armado = false; donde = { x: heroe.g.position.x, z: heroe.g.position.z };
    if (i !== bueno) {
      primero = false; errores++;
      frase(TXT.no, { tiembla: true });
      if (errores >= 2) bandas[bueno].el.classList.add('parpadea');
      await c.espera(1.3);
      consigna(A.consigna, carta); pausa = false; return;
    }
    // Réussite : son, gouttes ; la caméra va au mur, une plaque tombe ; le héros revient en courant au milieu de la cour
    sonido(); quitarAyuda();
    if (primero) estado.cuentas[2]++;
    const Z = muro(bueno);
    pie(); ui.gotas(); ui.frase(TXT.bien, { tarde: true, lado: Z.lado });
    heroe.quieto = true;
    const vuelta = c.ir(heroe, INICIO.x, INICIO.z, CORRE, 'Running').then(() => c.girar(heroe, Math.PI, 0.2));
    c.desdeJuego(); await c.travelling(Z.vista, 0.7);
    await murales[bueno].descubrir(placas[bueno].shift());
    await c.espera(1.2);
    await vuelta;
    n++;
    if (n === ordenA.length) return pasarAB();
    consigna(A.consigna, A.items[ordenA[n]][0]);   // la carte suivante se lit pendant que la caméra revient
    await c.travelling(general(), 0.6);
    c.cortar(); soltar(); itemA(false);
  }

  // --- Partie B : le bon verbe, au mur du bon peintre -------------------------------------
  async function pasarAB() {
    parte = 'b'; n = 0; pausa = true; heroe.quieto = true; quitarAyuda();
    for (const P of BANCOS) {
      const g = crear('banco'); g.position.set(P.x, alturaSuelo(P.z), P.z); g.add(sombra(0.75)); mundo.add(g);
      libres.push(ponerObstaculo({ x: P.x, z: P.z, r: 0.7 }));
    }
    if (!forzada.activa) c.desdeJuego();
    alInicio(entreBancos());
    await c.travelling(general(), 0.8);
    consigna(B.consigna);
    await c.espera(2.2);
    c.cortar(); soltar(); itemB();
  }
  function itemB() {
    const [texto, buena, otras, bueno] = B.items[n];
    errores = 0; primero = true; heroe.carga = null; pintando = null; reglaVista = false; ui.quitarRegla(); quitarAyuda(); pie();
    etiquetas.splice(0).forEach((e) => ui.quitarRotulo(e.r));
    cubos.splice(0).forEach((k) => mundo.remove(k, k.userData.sombra));
    [buena, ...otras].sort(() => Math.random() - 0.5).forEach((palabra, i) => {
      const k = crear('cubo_pintura'), P = BANCOS[i];
      k.userData.sombra = sombra(0.3); k.userData.casa = new THREE.Vector3(P.x, alturaSuelo(P.z) + 0.5, P.z);
      k.userData.giro = 0.3; k.userData.nace = performance.now() / 1000; k.userData.palabra = palabra;
      k.position.copy(k.userData.casa); mundo.add(k, k.userData.sombra);
      etiquetas.push({ r: ui.rotulo(palabra), cubo: k }); cubos.push(k);
    });
    frase(texto);
    profe?.(`${buena} · ${A.carteles[bueno]}`, saltarEtapa);
    heroe.quieto = false; pausa = false;
  }
  // Prise et dépôt automatiques : le pot le plus proche à moins d'un mètre ; avec un pot, entrer dans un anneau vaut réponse
  function automaticoB(i) {
    const p = heroe.g.position;
    const k = cubos.filter((q) => q !== heroe.carga && Math.hypot(p.x - q.userData.casa.x, p.z - q.userData.casa.z) < TOMA)
      .sort((a, b) => p.distanceTo(a.userData.casa) - p.distanceTo(b.userData.casa))[0];
    if (k) { if (heroe.carga) soltarCubo(heroe.carga); heroe.carga = k; return; }
    if (heroe.carga && i >= 0) responderB(i);
  }
  const completa = (k) => B.items[k][0].replace(/____( \([^)]*\))?/, `<b>${B.items[k][1]}</b>`);   // la phrase, le verbe conjugué à sa place
  async function responderB(i) {
    const cubo = heroe.carga, [texto, buena, , bueno] = B.items[n], p = heroe.g.position;
    pausa = true; heroe.quieto = true; heroe.g.rotation.y = Math.PI; heroe.poner('Kneeling');
    heroe.carga = null; pintando = cubo; cubo.position.set(p.x + 0.45, p.y, p.z - 0.25);
    await c.espera(1.1);
    if (cubo.userData.palabra !== buena || i !== bueno) {
      primero = false; errores++; soltarCubo(cubo);
      frase(TXT.no, { tiembla: true }); heroe.quieto = false; heroe.poner('Idle');
      if (errores >= 2) {
        pie({ regla: () => { reglaVista = !reglaVista; reglaVista ? ui.mostrarRegla(B.regla) : ui.quitarRegla(); } });
        if (i !== bueno) bandas[bueno].el.classList.add('parpadea');
      }
      await c.espera(1.6);
      frase(texto); pintando = null; pausa = false; return;
    }
    // Réussite sans plaque à faire tomber : gouttes, la niche compte, et la phrase complète à côté de la fresque du peintre
    sonido(); ui.quitarRegla(); quitarAyuda();
    if (primero) estado.cuentas[2]++;
    const Z = muro(bueno);
    pie(); ui.gotas(); ui.frase(completa(n), { tarde: true, lado: Z.lado });
    c.desdeJuego(); await c.travelling(Z.vista, 0.8);
    await c.espera(2.6);
    soltarCubo(cubo); pintando = null;
    n++; alInicio(entreBancos());
    if (n === B.items.length) return acabar();
    frase(B.items[n][0]);
    await c.travelling(general(), 0.6);
    c.cortar(); soltar(); itemB();
  }

  async function acabar() {
    parte = 'fin'; pausa = true; heroe.quieto = true; pintando = null; heroe.carga = null;
    etiquetas.splice(0).forEach((e) => ui.quitarRotulo(e.r));
    cubos.splice(0).forEach((k) => mundo.remove(k, k.userData.sombra));
    document.getElementById('mandos').style.visibility = 'hidden';
    estado.abiertos = Math.max(estado.abiertos, 3); guardar(); pie(); profe?.('', saltarEtapa);
    alInicio(); heroe.g.rotation.y = 0; heroe.poner('Victoire');
    frase(N.fin); ui.lluvia(true);
    if (!forzada.activa) c.desdeJuego();
    await c.travelling(general(), 1.0);   // les deux fresques entières, côte à côte, sous la phrase
    await c.espera(7.5);
    terminar();
  }

  // --- Mode professeur : « Saltar » passe à l'étape suivante, sans compter de réussite ---
  function saltarEtapa() {
    if (parte === 'fin') return terminar();
    if (parte === 'intro') return c.saltar();
    if (pausa) return;
    quitarAyuda(); ui.quitarRegla(); heroe.carga = null; pintando = null; alInicio(parte === 'b' ? (n % 2 ? -1 : 1) * BANCOS[2].x / 2 : INICIO.x);
    if (parte === 'a') {
      const bueno = A.items[ordenA[n]][1]; murales[bueno].abrir([placas[bueno].shift()]);   // la plaque de cette carte tombe sans animation
      n++; if (n < ordenA.length) itemA(); else pasarAB();
    } else { n++; if (n < B.items.length) itemB(); else acabar(); }
  }

  // --- Chaque image ------------------------------------------------------------------
  const quitar = enCuadro((dt) => {
    const dir = pausa ? null : direccion(), p = heroe.g.position;
    heroe.mover(dt, dir, CORRE, 'Running');
    if (!pausa) {
      const i = enAro();
      if (parte === 'a') { if (i < 0) armado = true; else if (armado) responderA(i); }   // il faut être sorti des anneaux depuis la dernière réponse
      else if (parte === 'b') automaticoB(i);
    }
    seguir(dt, p, { fija: general() });
    bandas.forEach((b, i) => {   // le bandeau, juste au-dessus de sa fresque
      const m = murales[i], q = aPantalla(w.set(m.x, tope, m.z));
      ui.colocarRotulo(b, q.x, q.y, !q.fuera);
    });
    const t = performance.now() / 1000;
    for (const k of cubos) {
      const libre = heroe.carga !== k && pintando !== k, u = Math.min(1, (t - k.userData.nace) / 0.35);
      k.userData.sombra.position.set(k.position.x, alturaSuelo(k.position.z) + 0.035, k.position.z); k.userData.sombra.visible = libre && k.position.y < Y + 0.3;
      k.scale.setScalar(u < 1 ? 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2 : 1);   // le pot apparaît en rebondissant
      k.rotation.y = k.userData.giro + (libre && !pausa && !heroe.carga ? Math.sin(t * 3 + k.position.x) * 0.25 : 0);   // celui qu'on peut prendre se balance
    }
    for (const e of etiquetas) {
      // une fois le pot pris (ou posé au pied du mur), seule son étiquette reste, au-dessus de la tête du héros
      const enUso = heroe.carga || pintando;
      const y = enUso === e.cubo ? p.y + (heroe.carga ? ROTULO.porta : ROTULO.pinta) : e.cubo.position.y + e.cubo.userData.alto + 0.3;
      const q = aPantalla(v.copy(enUso === e.cubo ? p : e.cubo.position).setY(y), { borde: true });
      ui.colocarRotulo(e.r, q.x, q.y, !forzada.activa && (!enUso || enUso === e.cubo));
    }
  });

  seguir(0, heroe.g.position, { fija: general(), inmediato: true });
  presentar();
  if (window.__juego) window.__juego.nivel = {
    heroe: heroe.g, murales, saltar: () => c.saltar(), vistas: { general, muro },
    irA: (k) => { n = k; alInicio(); itemA(); },   // test : aller directement à la carte k de la partie A
    irB: async (k) => { if (parte !== 'b') { murales.forEach((m, i) => m.abrir(placas[i].splice(0))); await pasarAB(); } n = k; alInicio(entreBancos()); itemB(); },   // test : phrase k de la partie B
    ver: () => ({ parte, n, pausa, errores, armado, donde, carga: !!heroe.carga, aros, inicio: INICIO,
      carta: parte === 'a' ? A.items[ordenA[n]]?.[0] : null, bueno: parte === 'a' ? A.items[ordenA[n]]?.[1] : parte === 'b' ? B.items[n]?.[3] : null,
      placas: murales.map((m) => m.cubiertas.size), ayuda: bandas.findIndex((b) => b.el.classList.contains('parpadea')), regla: !!document.querySelector('[data-a=regla]'),
      cubos: cubos.map((k) => ({ x: k.userData.casa.x, z: k.userData.casa.z, palabra: k.userData.palabra, buena: k.userData.palabra === B.items[n]?.[1] })) }),
  };

  return () => { quitar(); c.cortar(); soltar(); ui.lluvia(false); ui.quitarRegla(); bandas.forEach((b) => ui.quitarRotulo(b)); etiquetas.forEach((e) => ui.quitarRotulo(e.r)); document.getElementById('mandos').style.visibility = ''; libres.forEach((f) => f()); murales.forEach((m) => m.quitar()); patio.escena.remove(mundo); };
}
