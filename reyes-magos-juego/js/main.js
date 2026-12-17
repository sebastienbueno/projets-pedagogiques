import * as THREE from 'three';
import { renderer, ajustar, crearCargador, liberar, texturaHalo } from './motor.js?v=26';
import { crearRey } from './personajes.js?v=26';
import * as ui from './interfaz.js?v=26';
import './controles.js?v=26';               // teclado, palanca y toques: activos desde la pantalla de título
import { NIVELES, IDS, REYES, FINAL, PROFE, NO_CARGA, CUADERNO } from './textos.js?v=26';

const CLAVE = 'reyes-magos-juego';
const NIVELES_LISTOS = 4;                 // niveles ya construidos
const ESTRELLAS = [6, 10, 13, 20];        // estrellas de cada nivel: una por frase lograda. Nivel terminado = todas (no es una nota).
const fabricas = [() => import('./nivel1.js?v=26'), () => import('./nivel2.js?v=26'), () => import('./nivel3.js?v=26'), () => import('./nivel4.js?v=26')];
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
// Empezar de nuevo: borra la partida guardada y vuelve a la pantalla de título (héroe, niveles y estrellas, todo desde el principio).
// El alumno (« Jugar otra vez », al final del cuaderno) conserva el acceso a « Mi cuaderno » en el menú; el profesor (« Empezar de nuevo ») lo borra todo.
async function deNuevo(todo) {
  if (saliendo) return; saliendo = true; ui.despertarAudio(); turnoFinal++; pendiente = null;
  Object.assign(partida, { heroe: null, hechos: [false, false, false, false], primeras: [null, null, null, null], totales: [null, null, null, null], fiesta: !todo && !!partida.fiesta }); guardar();
  await ui.fundido(true); titulo(); await ui.fundido(false); saliendo = false;
}
document.getElementById('de-nuevo').addEventListener('click', e => { e.currentTarget.blur(); deNuevo(true); });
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
function titulo() { soltar(); ui.ambientar('tema'); ui.mostrarPantalla('titulo'); }
document.getElementById('jugar').addEventListener('click', () => { ui.despertarAudio(); window.__sinIntro ? elegirHeroe() : intro(); });

// ---------- introducción (se salta con un toque o una tecla) ----------
async function intro() {
  ui.ambientar('tema');
  const numero = document.getElementById('carton-numero'); ui.carton('', ''); numero.hidden = true;
  const { crear } = await import('./intro.js?v=26');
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
  ui.ambientar('tema');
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
const MUSICAS = ['desierto', 'desierto', 'belen', 'cabalgata'], AMBIENTES = [null, null, null, 'calle'];     // música y ambiente de cada nivel (sonido.js)
async function empezar(n) {
  soltar(); ui.carton(String(n + 1), NIVELES[n]); ui.ambientar(MUSICAS[n], AMBIENTES[n]);
  const inicio = performance.now();
  const { crear } = await fabricas[n]();
  const nivel = await crear({ heroe: partida.heroe, cargador: crearCargador(ui.progreso), alTerminar: r => terminar(n, r) });
  await ui.esperar(Math.max(0, 2000 - (performance.now() - inicio)));     // el cartón dura al menos dos segundos
  ajustar(nivel.camara); nivel.actualizar(0); actual = nivel; window.__nivel = nivel.prueba; verProfe();
  ui.mostrarPantalla(null);
}
async function terminar(n, resultado) {
  partida.hechos[n] = true; partida.primeras[n] = resultado.primeras; partida.totales[n] = resultado.total; guardar();      // primeras (aciertos a la primera) se guarda pero ya no se enseña
  if (resultado.total !== ESTRELLAS[n]) console.error(`Estrellas del nivel ${n + 1}: ${resultado.total} en el nivel, ${ESTRELLAS[n]} en el menú.`);
  await ui.fundido(true);
  if (n + 1 < NIVELES_LISTOS) await empezar(n + 1); else await final();
  await ui.fundido(false);
}

// ---------- pantalla final: la felicitación de los Reyes ----------
// Los tres Reyes en 3D (victoria.js): la estrella baja, el telón se abre, los Reyes salen, saludan al jugador y le lanzan caramelos.
// Encima, en HTML: « ¡Muy bien! », « ¡Felices Reyes! » y las estrellas ganadas, nivel por nivel. La escena avisa de cada momento.
// La primera vez se ve entera; después (partida.fiesta), un toque en la pantalla o una tecla pasa directamente a la puntuación.
let turnoFinal = 0, fiestaActual = null, inicioFinal = 0, deGolpe = false;
async function final() {
  soltar(); const turno = ++turnoFinal; ui.ambientar('fiesta', 'calle');
  const numero = document.getElementById('carton-numero'); ui.carton('', ''); numero.hidden = true;
  const { crear } = await import('./victoria.js?v=26');
  const fiesta = await crear({ heroe: partida.heroe, cargador: crearCargador(ui.progreso) });
  numero.hidden = false; if (turno !== turnoFinal) { liberar(fiesta.escena); return; }
  const p = document.getElementById('final'), lista = document.getElementById('resultados'), muyBien = document.getElementById('muy-bien'); lista.textContent = ''; p.classList.remove('titulo', 'felices', 'cuenta', 'listo');
  muyBien.textContent = ''; [...FINAL.felicidad].forEach((letra, i) => { const s = document.createElement('span'); s.textContent = letra; s.style.setProperty('--i', i); muyBien.append(s); });
  p.querySelector('h1').textContent = FINAL.titulo; document.getElementById('al-cuaderno').textContent = CUADERNO.boton;
  const logros = NIVELES.map((t, i) => {
    const li = document.createElement('li'), num = document.createElement('b'), nombre = document.createElement('span'), nota = document.createElement('i'), cifra = document.createElement('u');
    num.textContent = i + 1; nombre.textContent = t; nota.append(cifra); li.append(num, nombre, nota); lista.append(li);
    return { li, cifra, n: partida.hechos[i] ? ESTRELLAS[i] : null, total: ESTRELLAS[i] };                // nivel terminado: todas sus estrellas
  });
  const sigue = () => turno === turnoFinal && actual === fiesta;
  fiesta.alMomento = m => {
    if (!sigue()) return;
    if (m === 'titulo') { p.classList.add('titulo'); ui.sonar('fanfarria'); if (!deGolpe) { ui.sonar('cohete'); ui.sonar('confeti'); } }
    else if (m === 'felices') { p.classList.add('felices'); if (!deGolpe) ui.sonar('ninos'); }
    else if (m === 'cuenta') { p.classList.add('cuenta'); partida.fiesta = true; guardar(); contarFinal(p, logros, sigue); }
    else if (!deGolpe) ui.sonar(m === 'luces' ? 'estrella' : m === 'telon' ? 'telon' : 'lanzar');
  };
  fiesta.colocar(); fiesta.actualizar(0); actual = fiesta; fiestaActual = fiesta; inicioFinal = performance.now(); window.__nivel = fiesta.prueba; verProfe();
  ui.mostrarPantalla('final'); document.getElementById('hud').hidden = true;
}
// la cuenta: un nivel tras otro; después, los botones
async function contarFinal(p, logros, sigue) {
  await ui.esperar(700);
  for (const l of logros) {
    if (!sigue()) return; l.li.classList.add('visto');
    if (l.n === null) { l.li.classList.add('sin'); await ui.esperar(350); continue; }                 // nivel no jugado (modo profesor): sin puntuación
    for (let k = 0; k <= l.n; k++) { if (!sigue()) return; l.cifra.textContent = `${k} / ${l.total}`; if (k) ui.sonar('cuenta'); await ui.esperar(Math.min(110, 700 / Math.max(1, l.n))); }
    l.li.classList.add('hecho'); ui.sonar('paso'); await ui.esperar(420);
  }
  if (!sigue()) return; ui.sonar('estrella'); p.classList.add('listo');
}
function saltarFiesta(e) {
  if (!fiestaActual || actual !== fiestaActual || !(MODO_PROFE || partida.fiesta) || performance.now() - inicioFinal < 1200 || e.target.closest?.('button')) return;
  if (e.type === 'keydown' && !['Enter', ' ', 'e', 'E'].includes(e.key)) return;
  deGolpe = true; fiestaActual.saltar(); deGolpe = false;
}
document.getElementById('final').addEventListener('pointerdown', saltarFiesta); addEventListener('keydown', saltarFiesta);
document.getElementById('otra-vez').addEventListener('click', e => { e.currentTarget.blur(); deNuevo(false); });

// ---------- « Mi cuaderno »: la expresión escrita, después del juego ----------
// Nada se escribe en la pantalla ni se guarda: el alumno copia y completa las frases en su cuaderno. Una parte por página.
const hoja = document.getElementById('hoja'), paginas = document.getElementById('cuaderno-paginas'); let pagina = 0;
function ponerFrases(frases, desde = 0) {
  const ul = document.createElement('ul'); ul.className = 'frases';
  frases.forEach((trozos, i) => {
    const li = document.createElement('li'), n = document.createElement('span'), texto = document.createElement('p'); n.className = 'num'; n.textContent = desde + i + 1;
    trozos.forEach((t, k) => {
      if (typeof t === 'string') { texto.append((k && !/^[.,]/.test(t) ? ' ' : '') + t); return; }
      const h = document.createElement('span'); h.className = 'hueco' + (trozos.filter(x => typeof x !== 'string').length > 1 ? ' corto' : ''); texto.append(k ? ' ' : '', h);
      if (t) { const v = document.createElement('span'); v.className = 'verbo'; v.textContent = `(${t[0]})`; texto.append(v); }
    });
    li.append(n, texto); ul.append(li);
  });
  return ul;
}
function ponerAyuda(palabras) {
  const p = document.createElement('p'), b = document.createElement('b'); p.className = 'ayuda'; b.textContent = CUADERNO.ayuda; p.append(b);
  for (const w of palabras) { const i = document.createElement('i'); i.textContent = Array.isArray(w) ? `${w[0]} = ${w[1]}` : w; p.append(i, ' '); }
  return p;
}
function ponerOrden(texto, letra) {                                 // el verbo de la orden, en mayúsculas, va en un recuadro, como en la hoja de evaluación
  const p = document.createElement('p'); p.className = 'orden'; if (letra) p.append(letra + ' ');
  for (const trozo of texto.split(/(\p{Lu}{2,})/u)) { if (/^\p{Lu}{2,}$/u.test(trozo)) { const b = document.createElement('b'); b.textContent = trozo; p.append(b); } else p.append(trozo); }
  return p;
}
function pintarCuaderno(n) {
  pagina = n; const parte = CUADERNO.partes[n]; hoja.textContent = ''; hoja.scrollTop = 0; hoja.style.animation = 'none'; void hoja.offsetWidth; hoja.style.animation = '';
  const h = document.createElement('h2'), num = document.createElement('span'); num.className = 'num'; num.textContent = n + 1; h.append(num, parte.titulo); hoja.append(h);
  if (parte.reyes) {                                                // parte 1: a) elegir un Rey (se marca con un toque, nada más); b) las cinco frases
    const dos = document.createElement('div'), izq = document.createElement('div'), der = document.createElement('div'), fila = document.createElement('div'); dos.className = 'dos'; fila.className = 'reyes';
    for (const id of parte.reyes) {
      const b = document.createElement('button'), foto = document.createElement('img'), nombre = document.createElement('span'); b.type = 'button'; foto.src = `assets/cuaderno/${id}.jpg`; foto.alt = ''; foto.draggable = false; nombre.textContent = REYES[id].nombre;
      b.append(foto, nombre); b.addEventListener('click', () => { const ya = b.classList.contains('elegido'); for (const x of fila.children) x.classList.remove('elegido'); b.classList.toggle('elegido', !ya); fila.classList.toggle('con-elegido', !ya); ui.sonar('toque'); });
      fila.append(b);
    }
    izq.className = 'izq'; der.className = 'der'; izq.append(ponerOrden(parte.elijo, 'a)'), fila); der.append(ponerOrden(parte.consigna, 'b)'), ponerFrases(parte.frases)); dos.append(izq, der, ponerAyuda(parte.ayuda)); hoja.append(dos);   // la ayuda, bajo los Reyes (en vertical: al final)
  } else {                                                          // parte 2: las frases bajo el cartel de su país, como en la calle del nivel 4
    const caja = document.createElement('div'); caja.className = 'paises'; let desde = 0;
    for (const g of parte.grupos) { const d = document.createElement('div'), c = document.createElement('b'); c.className = 'pais'; c.textContent = g.pais; d.append(c, ponerFrases(g.frases, desde)); desde += g.frases.length; caja.append(d); }
    hoja.append(ponerOrden(parte.consigna), caja, ponerAyuda(parte.ayuda));
  }
  paginas.textContent = '';
  const boton = (clase, texto, destino) => { const b = document.createElement('button'); b.type = 'button'; b.className = clase; b.textContent = texto; b.disabled = destino < 0 || destino >= CUADERNO.partes.length; b.addEventListener('click', () => { ui.sonar('toque'); pintarCuaderno(destino); }); paginas.append(b); return b; };
  boton('flecha', '', n - 1); CUADERNO.partes.forEach((_, i) => { const b = boton(i === n ? 'aqui' : '', String(i + 1), i); if (i === n) b.disabled = false; }); boton('flecha sig', '', n + 1);
  document.getElementById('otra-vez').classList.toggle('no', n < CUADERNO.partes.length - 1);      // volver a jugar: solo se propone después de la última página
}
async function cuaderno() {
  if (saliendo) return; saliendo = true; ui.despertarAudio(); turnoFinal++;
  await ui.fundido(true); soltar(); ui.ambientar('tema', null, 0.55);
  const c = document.getElementById('cuaderno-consigna'), g = document.getElementById('cuaderno-glosa'); c.textContent = ''; g.textContent = '';
  for (const trozo of CUADERNO.consigna.split(/(\p{Lu}{2,})/u)) { if (/^\p{Lu}{2,}$/u.test(trozo)) { const b = document.createElement('b'); b.textContent = trozo; c.append(b); } else c.append(trozo); }
  for (const [es, fr] of CUADERNO.glosa) { const b = document.createElement('b'); b.textContent = es; g.append(b, ' = ' + fr); }
  document.getElementById('otra-vez').textContent = FINAL.otraVez; pintarCuaderno(0); ui.mostrarPantalla('cuaderno'); await ui.fundido(false); saliendo = false;
}
for (const id of ['al-cuaderno', 'menu-cuaderno']) document.getElementById(id).addEventListener('click', e => { e.currentTarget.blur(); cuaderno(); });
document.getElementById('cuaderno-menu').addEventListener('click', e => { e.currentTarget.blur(); alMenu(); });

// ---------- menú de niveles ----------
// Tarjeta de un nivel: imagen, número, título y, si está hecho, sus estrellas (todas).
function tarjeta(i, etiqueta) {
  const t = document.createElement(etiqueta), foto = document.createElement('img'), num = document.createElement('b'), nombre = document.createElement('span'), nota = document.createElement('i');
  t.className = 'tarjeta'; foto.src = `assets/interfaz/nivel${i + 1}.jpg`; foto.alt = ''; foto.draggable = false; num.textContent = i + 1; nombre.textContent = NIVELES[i];
  if (partida.hechos[i]) { t.classList.add('hecho'); nota.textContent = `${ESTRELLAS[i]} / ${ESTRELLAS[i]}`; }
  t.append(foto, num, nombre, nota); return t;
}
function menu() {
  soltar(); ui.ambientar('tema');
  const caja = document.getElementById('niveles'); caja.textContent = '';
  NIVELES.forEach((t, i) => {
    const b = tarjeta(i, 'button'); b.type = 'button';
    b.disabled = i >= NIVELES_LISTOS || !(MODO_PROFE || i === 0 || partida.hechos[i - 1] || partida.hechos[i]);
    b.addEventListener('click', () => { ui.despertarAudio(); pendiente = i; partida.heroe ? empezar(i) : elegirHeroe(); });
    caja.append(b);
  });
  const c = document.getElementById('menu-cuaderno'); c.textContent = CUADERNO.boton; c.hidden = !(MODO_PROFE || partida.fiesta || partida.hechos[NIVELES_LISTOS - 1]);       // la expresión escrita: cuando el juego se ha terminado una vez (sigue ahí después de « Jugar otra vez »)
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
window.__juego = { partida, fps: () => fps.valor, info: () => renderer.info.render, menu, final, cuaderno, profe: () => actual?.profe };
document.fonts.load('700 40px "Atkinson Hyperlegible"').catch(() => {}).finally(() => { MODO_PROFE || partida.hechos.some(Boolean) ? menu() : titulo(); window.__listo = true; });
