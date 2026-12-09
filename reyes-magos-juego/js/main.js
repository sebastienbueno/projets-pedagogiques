import * as THREE from 'three';
import { renderer, ajustar, crearCargador, liberar, texturaHalo } from './motor.js';
import { crearRey } from './personajes.js';
import * as ui from './interfaz.js';
import { NIVELES, IDS, FINAL, PROFE } from './textos.js';

const CLAVE = 'reyes-magos-juego';
const NIVELES_LISTOS = 4;                 // niveles ya construidos
const fabricas = [() => import('./nivel1.js'), () => import('./nivel2.js'), () => import('./nivel3.js'), () => import('./nivel4.js')];
const partida = { heroe: null, hechos: [false, false, false, false], primeras: [null, null, null, null], totales: [null, null, null, null] };
const MODO_PROFE = location.hash === '#profe';         // todos los niveles abiertos, botón « Saltar » y respuesta esperada
try { Object.assign(partida, JSON.parse(localStorage.getItem(CLAVE)) || {}); } catch { /* sin almacenamiento: se juega igual */ }
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(partida)); } catch { /* nada */ } };

let pendiente = null;                     // nivel pedido en el menú antes de elegir al Rey
let actual = null;                        // { escena, camara, actualizar }
const reloj = new THREE.Clock();
const fps = { n: 0, t: 0, valor: 0 };
const cajaProfe = document.getElementById('profe'), cajaRespuesta = document.getElementById('profe-respuesta'); let respuestaVista = null;
document.getElementById('saltar').textContent = PROFE.saltar;
document.getElementById('saltar').addEventListener('click', e => { e.currentTarget.blur(); actual?.profe?.saltar(); });
function soltar() { cajaProfe.hidden = true; window.__nivel = null; if (actual) { const a = actual; actual = null; liberar(a.escena); renderer.renderLists.dispose(); } }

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
document.getElementById('jugar').addEventListener('click', () => { ui.despertarAudio(); elegirHeroe(); });

// ---------- elección del héroe ----------
async function elegirHeroe() {
  ui.carton('', ''); document.getElementById('carton-numero').hidden = true;
  const cargador = crearCargador(ui.progreso);
  const glbs = await Promise.all(IDS.map(id => cargador.glb(`assets/personajes/${id}.glb`)));
  document.getElementById('carton-numero').hidden = false;
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  escena.background = new THREE.Color(0x0a1738);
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
  ajustar(nivel.camara); nivel.actualizar(0); actual = nivel; window.__nivel = nivel.prueba; cajaProfe.hidden = !MODO_PROFE;
  ui.mostrarPantalla(null);
}
async function terminar(n, resultado) {
  partida.hechos[n] = true; partida.primeras[n] = resultado.primeras; partida.totales[n] = resultado.total; guardar();
  await ui.fundido(true);
  if (n + 1 < NIVELES_LISTOS) await empezar(n + 1); else final();
  await ui.fundido(false);
}

// ---------- pantalla final ----------
function final() {
  soltar();
  const p = document.getElementById('final'), lista = document.getElementById('resultados'); lista.textContent = '';
  p.querySelector('h1').textContent = FINAL.titulo; document.getElementById('otra-vez').textContent = FINAL.otraVez;
  NIVELES.forEach((t, i) => {
    const li = document.createElement('li'), num = document.createElement('b'), nombre = document.createElement('span'), nota = document.createElement('i');
    num.textContent = i + 1; nombre.textContent = t; nota.textContent = partida.primeras[i] === null ? '' : `${partida.primeras[i]} / ${partida.totales[i] ?? ''}`;
    li.append(num, nombre, nota); lista.append(li);
  });
  ui.mostrarPantalla('final');
}
document.getElementById('otra-vez').addEventListener('click', () => { ui.despertarAudio(); pendiente = null; elegirHeroe(); });

// ---------- menú de niveles ----------
function menu() {
  soltar();
  const caja = document.getElementById('niveles'); caja.textContent = '';
  NIVELES.forEach((t, i) => {
    const b = document.createElement('button'), num = document.createElement('b'); b.type = 'button'; num.textContent = i + 1;
    b.append(num, t); b.disabled = i >= NIVELES_LISTOS || !(MODO_PROFE || i === 0 || partida.hechos[i - 1] || partida.hechos[i]);
    b.addEventListener('click', () => { ui.despertarAudio(); pendiente = i; partida.heroe ? empezar(i) : elegirHeroe(); });
    caja.append(b);
  });
  ui.mostrarPantalla('menu');
}

window.__juego = { partida, fps: () => fps.valor, info: () => renderer.info.render, menu, profe: () => actual?.profe };
document.fonts.load('700 40px "Atkinson Hyperlegible"').catch(() => {}).finally(() => { MODO_PROFE || partida.hechos.some(Boolean) ? menu() : titulo(); window.__listo = true; });
