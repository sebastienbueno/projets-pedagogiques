import * as THREE from 'three';
import { renderer, ajustar, crearCargador, liberar, texturaHalo } from './motor.js?v=19';
import { crearRey } from './personajes.js?v=19';
import * as ui from './interfaz.js?v=19';
import { NIVELES, IDS, FINAL, PROFE, NO_CARGA } from './textos.js?v=19';

const CLAVE = 'reyes-magos-juego';
const NIVELES_LISTOS = 4;                 // niveles ya construidos
const fabricas = [() => import('./nivel1.js?v=19'), () => import('./nivel2.js?v=19'), () => import('./nivel3.js?v=19'), () => import('./nivel4.js?v=19')];
const partida = { heroe: null, hechos: [false, false, false, false], primeras: [null, null, null, null], totales: [null, null, null, null] };
const MODO_PROFE = location.hash === '#profe' || new URLSearchParams(location.search).has('profe');         // todos los niveles abiertos, botón « Saltar » y respuesta esperada
try { Object.assign(partida, JSON.parse(localStorage.getItem(CLAVE)) || {}); } catch { /* sin almacenamiento: se juega igual */ }
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(partida)); } catch { /* nada */ } };

let pendiente = null;                     // nivel pedido en el menú antes de elegir al Rey
let actual = null;                        // { escena, camara, actualizar }
const reloj = new THREE.Clock();
const fps = { n: 0, t: 0, valor: 0 };
const cajaProfe = document.getElementById('profe'), cajaRespuesta = document.getElementById('profe-respuesta'); let respuestaVista = null;
document.getElementById('saltar').textContent = PROFE.saltar;
document.getElementById('saltar').addEventListener('click', e => { e.currentTarget.blur(); actual?.profe?.saltar(); });
addEventListener('hashchange', () => location.reload());      // #profe añadido o quitado a mano: se vuelve a cargar
document.getElementById('al-menu').textContent = PROFE.menu; document.getElementById('de-nuevo').textContent = PROFE.deNuevo;
// Volver al menú desde un nivel: botón de la casa (para todos) y botón « Menú » del modo profesor.
let saliendo = false;
async function alMenu() { if (saliendo || document.getElementById('velo').classList.contains('negro')) return; saliendo = true; await ui.fundido(true); menu(); await ui.fundido(false); saliendo = false; }
for (const id of ['salir', 'al-menu']) document.getElementById(id).addEventListener('click', e => { e.currentTarget.blur(); alMenu(); });
// Empezar de nuevo (modo profesor): borra la partida guardada y vuelve a la pantalla de título.
document.getElementById('de-nuevo').addEventListener('click', async e => {
  e.currentTarget.blur(); if (saliendo) return; saliendo = true;
  Object.assign(partida, { heroe: null, hechos: [false, false, false, false], primeras: [null, null, null, null], totales: [null, null, null, null] }); guardar(); pendiente = null;
  await ui.fundido(true); titulo(); await ui.fundido(false); saliendo = false;
});
document.body.classList.toggle('profe', MODO_PROFE);
const verProfe = () => { cajaProfe.hidden = !MODO_PROFE; document.getElementById('saltar').hidden = !actual?.profe; if (!actual?.profe) { respuestaVista = null; cajaRespuesta.textContent = ''; } };
function soltar() { window.__nivel = null; if (actual) { const a = actual; actual = null; liberar(a.escena); renderer.renderLists.dispose(); } verProfe(); }

renderer.setAnimationLoop(() => {
  const real = reloj.getDelta(), dt = Math.min(real, 0.05);
  fps.n++; fps.t += real; if (fps.t >= 1) { fps.valor = Math.round(fps.n / fps.t); fps.n = fps.t = 0; }
  if (!actual) return;
  actual.actualizar(dt); renderer.render(actual.escena, actual.camara);
  if (MODO_PROFE && actual.profe) { const r = actual.profe.respuesta(); if (r !== respuestaVista) { respuestaVista = r; cajaRespuesta.textContent = r; } }
});
addEventListener('resize', () => actual && ajustar(actual.camara));

// ---------- pantalla de título ----------
function titulo() { soltar(); ui.mostrarPantalla('titulo'); }
document.getElementById('jugar').addEventListener('click', () => { ui.despertarAudio(); window.__sinIntro ? elegirHeroe() : intro(); });

// ---------- introducción (se salta con un toque o una tecla) ----------
async function intro() {
  const numero = document.getElementById('carton-numero'); ui.carton('', ''); numero.hidden = true;
  const { crear } = await import('./intro.js?v=19');
  let fin = false;
  const terminar = async () => {
    if (fin) return; fin = true; removeEventListener('pointerdown', terminar); removeEventListener('keydown', terminar);
    await ui.fundido(true); soltar(); await elegirHeroe(); await ui.fundido(false);
  };
  const it = await crear({ cargador: crearCargador(ui.progreso), alTerminar: terminar });
  numero.hidden = false; ajustar(it.camara); it.actualizar(0); actual = it; window.__nivel = it.prueba; ui.mostrarPantalla(null); it.empezar();
  setTimeout(() => { addEventListener('pointerdown', terminar); addEventListener('keydown', terminar); }, 700);
}

// ---------- elección del héroe ----------
async function elegirHeroe() {
  ui.carton('', ''); document.getElementById('carton-numero').hidden = true;
  const cargador = crearCargador(ui.progreso);
  const [cielo, arena, ...glbs] = await Promise.all([cargador.textura('assets/cielos/cielo_desierto_noche_3072x1536.jpg'), cargador.textura('assets/cielos/arena.jpg'),
    ...IDS.map(id => cargador.glb(`assets/personajes/${id}.glb`))]);
  document.getElementById('carton-numero').hidden = false;
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  cielo.mapping = THREE.EquirectangularReflectionMapping; cielo.colorSpace = THREE.SRGBColorSpace; escena.background = cielo; escena.backgroundRotation.y = Math.PI * 0.55;
  arena.colorSpace = THREE.SRGBColorSpace; arena.wrapS = arena.wrapT = THREE.RepeatWrapping; arena.repeat.set(10, 10);
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(60, 40), new THREE.MeshLambertMaterial({ map: arena })); suelo.rotation.x = -Math.PI / 2; escena.add(suelo);
  escena.add(new THREE.HemisphereLight(0xdfe6ff, 0x554433, 2.4));
  const luz = new THREE.DirectionalLight(0xfff0d0, 1.8); luz.position.set(2, 5, 6); escena.add(luz);
  const sombra = texturaHalo('244,198,90', 0.5);
  const reyes = glbs.map((g, i) => { const r = crearRey(g, IDS[i], sombra); r.sombra.scale.setScalar(1.6); escena.add(r.objeto); return r; });
  const colocar = () => {
    ajustar(camara);
    const ancho = 2 * Math.tan(camara.fov * Math.PI / 360) * 5.6 * camara.aspect;   // ancho visible a la altura de los Reyes
    reyes.forEach((r, i) => r.objeto.position.set((i - 1) * ancho / 3, 0, 0));
    camara.position.set(0, 1.2, 5.6); camara.lookAt(0, 0.82, 0);
  };
  colocar();
  actual = { escena, camara, actualizar: dt => { reyes.forEach(r => r.actualizar(dt)); }, colocar };
  ui.mostrarPantalla('heroes'); document.getElementById('hud').hidden = true;
}
addEventListener('resize', () => actual?.colocar?.());
for (const b of document.querySelectorAll('#heroes button')) b.addEventListener('click', () => {
  partida.heroe = b.dataset.rey; guardar(); ui.sonar('toque'); empezar(pendiente ?? 0); pendiente = null;
});

// ---------- niveles ----------
async function empezar(n) {
  soltar(); ui.carton(String(n + 1), NIVELES[n]);
  const inicio = performance.now();
  const { crear } = await fabricas[n]();
  const nivel = await crear({ heroe: partida.heroe, cargador: crearCargador(ui.progreso), alTerminar: r => terminar(n, r) });
  await ui.esperar(Math.max(0, 2000 - (performance.now() - inicio)));     // el cartón dura al menos dos segundos
  ajustar(nivel.camara); nivel.actualizar(0); actual = nivel; window.__nivel = nivel.prueba; verProfe();
  ui.mostrarPantalla(null);
}
async function terminar(n, resultado) {
  partida.hechos[n] = true; partida.primeras[n] = resultado.primeras; partida.totales[n] = resultado.total; guardar();
  await ui.fundido(true);
  if (n + 1 < NIVELES_LISTOS) await empezar(n + 1); else await final();
  await ui.fundido(false);
}

// ---------- pantalla final: la fiesta ----------
// Los tres Reyes juntos en 3D (victoria.js); encima, « ¡Muy bien! », « ¡Felices Reyes! » y los aciertos a la primera, que se cuentan nivel por nivel.
let turnoFinal = 0;
async function final() {
  soltar(); const turno = ++turnoFinal;
  const numero = document.getElementById('carton-numero'); ui.carton('', ''); numero.hidden = true;
  const { crear } = await import('./victoria.js?v=19');
  const fiesta = await crear({ heroe: partida.heroe, cargador: crearCargador(ui.progreso) });
  numero.hidden = false; if (turno !== turnoFinal) { liberar(fiesta.escena); return; }
  const p = document.getElementById('final'), lista = document.getElementById('resultados'); lista.textContent = ''; p.classList.remove('entra', 'listo');
  document.getElementById('muy-bien').textContent = FINAL.felicidad; p.querySelector('h1').textContent = FINAL.titulo; document.getElementById('otra-vez').textContent = FINAL.otraVez;
  const logros = NIVELES.map((t, i) => {
    const li = document.createElement('li'), num = document.createElement('b'), nombre = document.createElement('span'), nota = document.createElement('i'), cifra = document.createElement('u');
    num.textContent = i + 1; nombre.textContent = t; nota.append(cifra); li.append(num, nombre, nota); lista.append(li);
    return { li, cifra, n: partida.hechos[i] ? partida.primeras[i] : null, total: partida.totales[i] };
  });
  fiesta.colocar(); fiesta.actualizar(0); actual = fiesta; window.__nivel = fiesta.prueba; verProfe();
  ui.mostrarPantalla('final'); document.getElementById('hud').hidden = true; void p.offsetWidth; p.classList.add('entra');
  contarFinal(p, logros, () => turno === turnoFinal && actual === fiesta);
}
// la cuenta: un nivel tras otro; después, el botón
async function contarFinal(p, logros, sigue) {
  await ui.esperar(900); if (!sigue()) return; ui.sonar('fanfarria');
  await ui.esperar(2600);
  for (const l of logros) {
    if (!sigue()) return; l.li.classList.add('visto');
    if (l.n === null) { l.li.classList.add('sin'); await ui.esperar(350); continue; }                 // nivel no jugado (modo profesor): sin puntuación
    for (let k = 0; k <= l.n; k++) { if (!sigue()) return; l.cifra.textContent = `${k} / ${l.total}`; if (k) ui.sonar('cuenta'); await ui.esperar(Math.min(110, 700 / Math.max(1, l.n))); }
    l.li.classList.add('hecho'); ui.sonar('paso'); await ui.esperar(420);
  }
  if (!sigue()) return; ui.sonar('estrella'); p.classList.add('listo');
}
document.getElementById('otra-vez').addEventListener('click', async () => {
  if (saliendo) return; saliendo = true; ui.despertarAudio(); turnoFinal++; pendiente = null;
  await ui.fundido(true); soltar(); await elegirHeroe(); await ui.fundido(false); saliendo = false;
});

// ---------- menú de niveles ----------
// Tarjeta de un nivel: imagen, número, título y, si está hecho, las respuestas correctas a la primera.
function tarjeta(i, etiqueta) {
  const t = document.createElement(etiqueta), foto = document.createElement('img'), num = document.createElement('b'), nombre = document.createElement('span'), nota = document.createElement('i');
  t.className = 'tarjeta'; foto.src = `assets/interfaz/nivel${i + 1}.jpg`; foto.alt = ''; foto.draggable = false; num.textContent = i + 1; nombre.textContent = NIVELES[i];
  if (partida.hechos[i] && partida.primeras[i] != null) { t.classList.add('hecho'); nota.textContent = `${partida.primeras[i]} / ${partida.totales[i] ?? ''}`; }
  t.append(foto, num, nombre, nota); return t;
}
function menu() {
  soltar();
  const caja = document.getElementById('niveles'); caja.textContent = '';
  NIVELES.forEach((t, i) => {
    const b = tarjeta(i, 'button'); b.type = 'button';
    b.disabled = i >= NIVELES_LISTOS || !(MODO_PROFE || i === 0 || partida.hechos[i - 1] || partida.hechos[i]);
    b.addEventListener('click', () => { ui.despertarAudio(); pendiente = i; partida.heroe ? empezar(i) : elegirHeroe(); });
    caja.append(b);
  });
  ui.mostrarPantalla('menu');
}

// Si un nivel no llega a cargarse (archivo que falla, contexto gráfico perdido), se dice y se vuelve a probar con un toque.
let averia = false;
function noCarga() {
  if (averia) return; averia = true; ui.carton('', NO_CARGA); document.getElementById('carton-numero').hidden = true;
  setTimeout(() => addEventListener('pointerdown', () => location.reload(), { once: true }), 600);
}
addEventListener('unhandledrejection', () => { if (!document.getElementById('carton').hidden) noCarga(); });   // solo durante una carga
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); noCarga(); });
window.__juego = { partida, fps: () => fps.valor, info: () => renderer.info.render, menu, final, profe: () => actual?.profe };
document.fonts.load('700 40px "Atkinson Hyperlegible"').catch(() => {}).finally(() => { MODO_PROFE || partida.hechos.some(Boolean) ? menu() : titulo(); window.__listo = true; });
