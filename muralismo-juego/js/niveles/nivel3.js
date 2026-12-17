// Niveau 3 « Los dos muros », en fin de journée, devant le grand mur d'enduit (js/decorado.js) : deux fresques de 6,3 m de haut,
// à gauche celle de Rivera sous le bandeau « RIVERA », à droite celle d'Orozco sous le bandeau « OROZCO », chacune couverte de
// quatre plaques, et entre elles 4,4 m de mur nu.
// Le geste du niveau : lancer la peinture. Le héros court dans la cour (manette) avec une boule de peinture ; le bouton Acción
// la lance vers le fond, en cloche. Un pointillé montre la trajectoire et un anneau le point d'impact : où il se place,
// c'est là qu'elle tombe (de près elle arrive haut sur le mur, de loin elle arrive bas).
// Partie A : une carte (mot ou phrase) ; l'élève court face au mur du bon peintre et lance la peinture sur une plaque d'enduit :
// la fresque apparaît sous l'éclaboussure, puis la plaque tombe. Sur le mur de l'autre peintre : « No. Leo otra vez. ».
// Aide après deux erreurs : le bon bandeau clignote.
// Partie B : la phrase à trou ; les trois verbes sont sur le mur nu du milieu, chacun dans son anneau, à trois hauteurs.
// L'élève vise le bon. Aide après deux erreurs : le bouton « La regla ». Réussite : gouttes, phrase complète.
// Aucun personnage du jeu autre que le héros.
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { TXT, NIVELES } from '../datos.js';
import { patio, enCuadro, aPantalla, vista } from '../escena.js';
import { Jugador } from '../jugador.js';
import { conectar, direccion } from '../controles.js';
import { alturaSuelo, acotar, PATIO, lugar } from '../patio.js';
import { seguir, soltar } from '../camara.js';
import { montarMurales } from '../decorado.js';
import { cine, sonido } from '../cine.js';
import { crearLanzador, impacto, TIRO, TIROS } from '../lanzar.js';
import { INICIO, LIMITE, LIMITE_B, DIANAS, RADIO, vistaGeneral, vistaCerca, vistaTiro } from './vistas3.js';

const ANIL = '#2C5C8A', ROJO = '#B5402A', OCRE = 0xD9962B, HUMO = 0x261D18, CORRE = 4.4;
export function nivel3({ estado, pie, guardar, terminar, profe }) {
  const N = NIVELES[2], A = N.a, B = N.b, c = cine();
  const mundo = new THREE.Group(); patio.escena.add(mundo);
  const murales = montarMurales(2);
  Object.assign(TIRO, TIROS[lugar]);   // le lancer du grand mur
  const placas = murales.map((m) => Object.keys(m.piezas));
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  let pose = null;   // test : le bras figé à un instant du geste
  let parte = 'intro', n = 0, errores = 0, primero = true, reglaVista = false, fijo = null, pausa = true, enMano = false, gesto = 0, imp = null, blanco = null, lanzados = 0;
  let libre = acotar(LIMITE);
  estado.cuentas[2] = 0; pie();

  const heroe = new Jugador(estado.heroe, INICIO.x, INICIO.z); mundo.add(heroe.g); heroe.quieto = true;
  let brazo = null; heroe.g.traverse((o) => { if (o.isBone && /RightArm$/.test(o.name)) brazo = o; });
  const tiro = crearLanzador(mundo, TIRO, lugar === 'muro' ? 1.8 : 1);
  const bandas = A.carteles.map((texto, i) => ui.rotulo(texto, { banda: i ? ROJO : ANIL }));
  const quitarAyuda = () => bandas.forEach((b) => b.el.classList.remove('parpadea'));
  const mandos = ui.mandos({ guia: true }); document.getElementById('mandos').style.visibility = 'hidden';
  conectar(mandos, { accion: () => lanzar(), mover: ui.quitarGuia });

  // --- Les vues, recalculées si la fenêtre change -------------------------------------------
  const tope = murales[0].abajo + murales[0].alto + 0.12, alturaImagen = () => vista.h / ui.medida.s;
  const general = () => vistaGeneral(patio.camara.aspect, alturaImagen(), tope);
  const cerca = (i) => vistaCerca(murales[i], ui.medida.w, alturaImagen());
  // la caméra va d'un plan à l'autre, puis y reste (« fijo » la tient à jour si la fenêtre change)
  const camara = async (f, dur) => { fijo = null; await c.travelling(f(), dur); fijo = f; };
  const juego = () => { fijo = null; c.cortar(); soltar(); };   // retour à la caméra qui suit le héros
  // la vue du jeu : en partie A le haut des bandeaux sous la consigne, en partie B le haut du plus haut anneau
  const tiroCam = () => { const h = heroe.g.position; return parte === 'b' ? vistaTiro(h, alturaSuelo(h.z), DIANAS[0].y + RADIO + 0.2, alturaImagen(), 0.4) : vistaTiro(h, alturaSuelo(h.z), tope + 0.8, alturaImagen()); };
  const centro = () => { const W = ui.medida.w, ancho = Math.round(Math.min(1100, W * 0.5 - 40)); return { left: Math.round((W - ancho) / 2), width: ancho, top: 24 }; };

  // --- Où tombe la boule -------------------------------------------------------------------
  const zMedio = PATIO.muroFondo + 0.05;
  const sobre = (m, x) => Math.abs(x - m.x) <= m.ancho / 2;
  const planoMuro = (x) => (sobre(murales[0], x) ? murales[0].z : sobre(murales[1], x) ? murales[1].z : zMedio);
  // la fresque touchée (i) et, s'il y en a une à cet endroit, la plaque encore en place
  function enFresco(p) {
    if (p.donde !== 'muro') return null;
    for (let i = 0; i < 2; i++) {
      const m = murales[i], u = (p.x - m.x) / m.ancho + 0.5, t = 1 - (p.y - m.abajo) / m.alto;
      if (u < 0 || u > 1 || t < 0 || t > 1) continue;
      const placa = placas[i].find((k) => m.cubiertas.has(k) && m.piezas[k].some(([x0, y0, x1, y1]) => u >= x0 && u <= x1 && t >= y0 && t <= y1));
      return { i, u, v: t, placa: placa || null };
    }
    return null;
  }
  // Partie B : les anneaux du mur du milieu
  const dianas = [];
  const enDiana = (p) => (p.donde === 'muro' ? dianas.find((d) => Math.hypot(p.x - d.x, p.y - d.y) < RADIO) || null : null);
  function ponerDianas(palabras) {
    quitarDianas();
    const sitios = DIANAS.slice(0, palabras.length === 2 ? 2 : 3).sort(() => Math.random() - 0.5);
    palabras.forEach((palabra, k) => {
      const g = new THREE.Group(), s = sitios[k];
      const aro = new THREE.Mesh(new THREE.RingGeometry(RADIO - 0.07, RADIO, 48), new THREE.MeshBasicMaterial({ color: OCRE }));
      const filo = new THREE.Mesh(new THREE.RingGeometry(RADIO - 0.085, RADIO + 0.015, 48), new THREE.MeshBasicMaterial({ color: HUMO }));
      const mancha = new THREE.Mesh(new THREE.CircleGeometry(RADIO - 0.07, 40), new THREE.MeshBasicMaterial({ color: OCRE }));
      filo.position.z = -0.002; mancha.position.z = -0.001; mancha.visible = false; g.add(filo, aro, mancha);
      g.position.set(s.x, s.y, zMedio + 0.02); mundo.add(g);
      const r = ui.rotulo(palabra); r.el.classList.add('abajo');   // le verbe, sous son anneau
      dianas.push({ g, mancha, palabra, x: s.x, y: s.y, r });
    });
  }
  function quitarDianas() { dianas.splice(0).forEach((d) => { mundo.remove(d.g); ui.quitarRotulo(d.r); }); }

  // --- Le geste : le bras droit se lève et lance (ajouté par-dessus l'animation en cours) ------
  const eje = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
  const suave = (k) => k * k * (3 - 2 * k);
  const angulo = (t) => (t < 0.16 ? 3.3 * suave(t / 0.16) : t < 0.28 ? 3.3 - 1.8 * suave((t - 0.16) / 0.12) : t < 0.55 ? 1.5 * (1 - suave((t - 0.28) / 0.27)) : 0);
  function girarBrazo(a) {
    if (!brazo || !a) return;
    heroe.g.updateMatrixWorld(true);
    eje.set(-1, 0, 0).applyQuaternion(heroe.g.getWorldQuaternion(qa)).normalize();   // l'axe de son épaule droite
    brazo.parent.getWorldQuaternion(qb);
    brazo.quaternion.premultiply(qc.copy(qb).invert().multiply(qa.setFromAxisAngle(eje, a)).multiply(qb));
    heroe.g.updateMatrixWorld(true);
  }
  // Le héros lance : il se tourne vers le fond, lève le bras, la boule part à 0,22 s. Renvoie le point d'impact.
  async function tirar(desde = heroe.g.position) {
    const x = desde.x, z0 = desde.z, p = impacto(x, z0, planoMuro);
    heroe.quieto = true; heroe.poner('Idle'); tiro.ocultar(false);
    c.girar(heroe, Math.PI, 0.12);
    gesto = 1e-4; await c.espera(0.22);
    enMano = false;
    await tiro.lanzar(x, z0, p, c.cada, () => c.rapido);
    tiro.salpicar(v.set(p.x, p.y, p.z));
    lanzados++;
    return p;
  }

  // --- Présentation : la cour au couchant, les deux murs, la consigne ; le héros montre le geste ----
  async function presentar() {
    const tocar = () => c.saltar(); addEventListener('pointerdown', tocar); addEventListener('keydown', tocar);
    profe?.('', saltarEtapa);
    c.plano({ pos: [0, 7.5, 14.5], mira: [0, 3.6, -6.7], fov: 56 }); heroe.poner('Saluer');
    await c.espera(0.9);
    await camara(general, 2.4);
    ui.consigna(A.consigna, { tarde: true, lado: centro() });
    await Promise.all(murales.map((m, i) => m.amagar(placas[i][0], 1.5)));
    heroe.poner('Idle'); enMano = true;
    await c.espera(0.5);
    await tirar();   // une boule sur le mur nu du milieu : rien à découvrir là, c'est pour montrer
    await c.espera(0.7);
    removeEventListener('pointerdown', tocar); removeEventListener('keydown', tocar); c.saltar(false);
    juego(); document.getElementById('mandos').style.visibility = '';
    parte = 'a'; n = 0; carta();
  }
  const reanudar = () => { enMano = true; heroe.quieto = false; pausa = false; };

  // --- Partie A : la carte, le bon mur, une plaque --------------------------------------------
  const ordenA = A.items.map((_, i) => i).sort(() => Math.random() - 0.5);
  function carta() {
    const [texto, bueno] = A.items[ordenA[n]];
    errores = 0; primero = true; quitarAyuda();
    ui.consigna(A.consigna, { tarde: true, pregunta: texto, lado: centro() }); profe?.(A.carteles[bueno], saltarEtapa);
    reanudar();
  }
  async function tiroA(p) {
    const [texto, bueno] = A.items[ordenA[n]], f = enFresco(p);
    if (!f || (f.i === bueno && !f.placa)) return reanudar();   // à côté, ou là où la fresque est déjà découverte : on relance
    if (f.i !== bueno) {
      primero = false; errores++;
      ui.frase(TXT.no, { tarde: true, tiembla: true, lado: centro() });
      if (errores >= 2) bandas[bueno].el.classList.add('parpadea');
      await c.espera(1.3);
      ui.consigna(A.consigna, { tarde: true, pregunta: texto, lado: centro() });
      return reanudar();
    }
    // Bonne fresque, sur une plaque : la peinture fait apparaître la fresque, la caméra s'approche, la plaque tombe
    const m = murales[bueno];
    sonido(); quitarAyuda();
    for (const [du, dv, r] of [[0, 0, 0.42], [0.1, -0.06, 0.2], [-0.09, 0.07, 0.24], [0.04, 0.12, 0.16], [-0.12, -0.08, 0.14], [0.15, 0.05, 0.11]]) m.frotar(f.placa, f.u + du, f.v + dv, r);
    const C = cerca(bueno);
    ui.consigna(A.consigna, { tarde: true, pregunta: texto, lado: C.lado });
    c.desdeJuego(); await camara(() => cerca(bueno).vista, 0.8);
    await c.espera(0.3);
    await m.descubrir(f.placa);
    if (primero) estado.cuentas[2]++;
    pie(); ui.gotas(); ui.frase(TXT.bien, { tarde: true, lado: C.lado });
    await c.espera(1.2);
    siguienteA();
  }
  function siguienteA() {
    juego();
    if (++n < ordenA.length) carta(); else parteB();
  }

  // --- Partie B : la phrase, les trois verbes dans leurs anneaux -------------------------------
  const completa = (k) => B.items[k][0].replace(/____( \([^)]*\))?/, `<b>${B.items[k][1]}</b>`);   // la phrase, le verbe conjugué à sa place
  function parteB() {
    parte = 'b'; n = 0; quitarAyuda();
    libre(); libre = acotar(LIMITE_B);
    const h = heroe.g.position;
    if (Math.abs(h.x) > LIMITE_B.x - 0.4) { pausa = true; heroe.quieto = true; tiro.ocultar(); c.ir(heroe, Math.sign(h.x) * 1.2, Math.min(h.z, 4.5), CORRE, 'Running').then(() => { c.girar(heroe, Math.PI, 0.2); frase(); }); }   // il revient devant l'arc du milieu
    else frase();
  }
  function frase() {
    const [texto, buena, otras] = B.items[n];
    errores = 0; primero = true; reglaVista = false; ui.quitarRegla(); pie();
    ponerDianas([buena, ...otras].sort(() => Math.random() - 0.5));
    ui.consigna(B.consigna, { tarde: true, pregunta: texto }); profe?.(buena, saltarEtapa);
    reanudar();
  }
  async function tiroB(p) {
    const [texto, buena] = B.items[n], d = enDiana(p);
    if (!d) return reanudar();
    if (d.palabra !== buena) {
      primero = false; errores++;
      ui.frase(TXT.no, { tarde: true, tiembla: true });
      if (errores >= 2) pie({ regla: () => { reglaVista = !reglaVista; reglaVista ? ui.mostrarRegla(B.regla) : ui.quitarRegla(); } });
      await c.espera(1.4);
      ui.consigna(B.consigna, { tarde: true, pregunta: texto });
      return reanudar();
    }
    sonido(); d.mancha.visible = true; ui.quitarRegla(); pie();
    if (primero) estado.cuentas[2]++;
    pie(); ui.gotas(); ui.frase(completa(n), { tarde: true });
    await c.espera(2.6);
    siguienteB();
  }
  function siguienteB() {
    quitarDianas();
    if (++n < B.items.length) frase(); else acabar();
  }

  // --- Le bouton Acción : lancer -------------------------------------------------------------
  async function lanzar() {
    if (pausa || !enMano) return;
    pausa = true;
    const p = await tirar();
    if (parte === 'a') tiroA(p); else if (parte === 'b') tiroB(p);
  }

  async function acabar() {
    parte = 'fin'; pausa = true; enMano = false; heroe.quieto = true; tiro.ocultar(); quitarDianas(); ui.quitarRegla(); quitarAyuda();
    document.getElementById('mandos').style.visibility = 'hidden';
    estado.abiertos = Math.max(estado.abiertos, 3); guardar(); pie(); profe?.('', saltarEtapa);
    heroe.g.position.set(INICIO.x, alturaSuelo(INICIO.z), INICIO.z); heroe.g.rotation.y = 0; heroe.poner('Victoire');
    ui.frase(N.fin, { tarde: true, lado: centro() }); ui.lluvia(true);
    c.desdeJuego(); await camara(general, 1.0);   // les deux fresques entières, côte à côte, sous la phrase
    await c.espera(7.5);
    terminar();
  }

  // --- Mode professeur : « Saltar » passe à l'étape suivante, sans compter de réussite ---
  function saltarEtapa() {
    if (parte === 'fin') return terminar();
    if (parte === 'intro') return c.saltar();
    if (pausa) return;
    pausa = true; tiro.ocultar(false);
    if (parte === 'a') { const bueno = A.items[ordenA[n]][1]; murales[bueno].abrir([placas[bueno].find((k) => murales[bueno].cubiertas.has(k))]); siguienteA(); }   // la plaque de cette carte tombe sans animation
    else siguienteB();
  }

  // --- Chaque image ------------------------------------------------------------------
  const quitar = enCuadro((dt) => {
    const dir = pausa ? null : direccion(), h = heroe.g.position;
    heroe.mover(dt, dir, CORRE, 'Running');
    if (pose != null) girarBrazo(angulo(pose)); else if (gesto) { gesto += dt; girarBrazo(angulo(gesto)); if (gesto > 0.55) gesto = 0; }
    if (fijo) c.plano(fijo());
    // la visée : la trajectoire et le point d'impact, tant que le héros a la boule et peut lancer
    imp = impacto(h.x, h.z, planoMuro);
    blanco = parte === 'a' ? enFresco(imp) : parte === 'b' ? enDiana(imp) : null;
    const apunta = !pausa && enMano, bueno = parte === 'a' ? !!blanco?.placa : !!blanco;
    if (apunta) tiro.apuntar(h.x, h.z, imp, bueno); else tiro.ocultar(false);
    mandos.accion.classList.toggle('listo', apunta && bueno);
    if (enMano && heroe.mano) { heroe.mano.getWorldPosition(v); v.y -= 0.06; tiro.enMano(v); } else if (!enMano && pausa && parte !== 'intro') tiro.bola.visible = tiro.bola.visible && true;
    tiro.avanzar(dt);
    // la caméra suit le héros par-dessus son épaule : lui en bas de l'image, le mur qu'il vise au-dessus de lui
    seguir(dt, h, { fija: tiroCam() });
    const s = ui.medida.s, caja = document.querySelector('#consigna .cartel')?.getBoundingClientRect();
    bandas.forEach((b, i) => {   // le bandeau, juste au-dessus de sa fresque ; hors champ, il reste au bord de l'image, de son côté
      const m = murales[i], q = aPantalla(w.set(m.x, tope, m.z)), mitad = ((b.mitad ||= b.el.offsetWidth / 2) + 14) * s;
      const x = Math.max(mitad, Math.min(vista.w - mitad, q.x));
      let y = Math.max(96 * s, Math.min(vista.h * 0.6, q.y));
      // jamais sous la consigne : s'il passe dessous, il descend juste sous elle
      if (caja?.height && x + mitad > caja.left && x - mitad < caja.right) y = Math.max(y, caja.bottom + ((b.alto ||= b.el.firstChild.offsetHeight) + 22) * s);
      ui.colocarRotulo(b, x, y, parte !== 'b' || !!fijo);
    });
    for (const d of dianas) { const q = aPantalla(w.set(d.x, d.y - RADIO - 0.1, zMedio)); ui.colocarRotulo(d.r, q.x, q.y, !q.fuera && !fijo); }
  });

  seguir(0, heroe.g.position, { fija: tiroCam(), inmediato: true });
  presentar();
  // Accès pour les tests : l'état, et où se placer pour toucher un point du mur
  if (window.__juego) window.__juego.nivel = {
    heroe: heroe.g, murales, saltar: () => c.saltar(), pasar: saltarEtapa, lanzar, posar: (t) => { pose = t; }, vistas: { general, cerca }, tiro: TIRO,
    ver: () => ({ parte, n, pausa, errores, lanzados, enMano,
      carta: parte === 'a' ? A.items[ordenA[n]]?.[0] : parte === 'b' ? B.items[n]?.[0] : null,
      bueno: parte === 'a' ? A.items[ordenA[n]]?.[1] : null,
      placas: murales.map((m) => m.cubiertas.size), ayuda: bandas.findIndex((b) => b.el.classList.contains('parpadea')), regla: !!document.querySelector('[data-a=regla]'),
      heroe: { x: heroe.g.position.x, z: heroe.g.position.z, clip: heroe.clip },
      imp: imp && { x: imp.x, y: imp.y, z: imp.z, donde: imp.donde }, blanco: blanco && (parte === 'a' ? { i: blanco.i, placa: blanco.placa } : { palabra: blanco.palabra }),
      listo: mandos.accion.classList.contains('listo'),
      // les plaques encore en place : le centre de chacune, sur le mur
      cubiertas: murales.map((m) => [...m.cubiertas].map((k) => { const p = m.centro(k); return { placa: k, x: p.x, y: p.y, z: m.z }; })),
      dianas: dianas.map((d) => ({ palabra: d.palabra, buena: d.palabra === B.items[n]?.[1], x: d.x, y: d.y, z: zMedio, hecha: d.mancha.visible })) }),
  };

  return () => {
    quitar(); c.cortar(); soltar(); libre(); Object.assign(TIRO, TIROS.patio);
    ui.lluvia(false); ui.quitarRegla(); bandas.forEach((b) => ui.quitarRotulo(b)); quitarDianas(); tiro.quitar();
    document.getElementById('mandos').style.visibility = ''; murales.forEach((m) => m.quitar()); patio.escena.remove(mundo);
  };
}
