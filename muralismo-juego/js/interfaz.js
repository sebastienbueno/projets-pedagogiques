// Interface peinte : mise à l'échelle, soubassement, cartels, étiquettes, gouttes.
import { TXT, PIGMENTOS } from './datos.js';

const $ = (s) => document.querySelector(s);
export const ZOC = 170;            // hauteur du soubassement, en pixels de scène
export const medida = { s: 1, w: 1920, h: 1080 };
const alAjustar = [];

// La scène fait toujours 1080 px de haut (1440 px de large au moins) et remplit l'écran.
export function ajustar() {
  const s = Math.min(innerHeight / 1080, innerWidth / 1440);
  Object.assign(medida, { s, w: innerWidth / s, h: innerHeight / s });
  const e = $('#escenario');
  e.style.width = medida.w + 'px'; e.style.height = medida.h + 'px'; e.style.transform = `scale(${s})`;
  alAjustar.forEach((f) => f());
}
export const cuandoAjuste = (f) => alAjustar.push(f);
addEventListener('resize', ajustar);

export function progresoCarga(p) { $('#carga .barra i').style.width = Math.round(p * 100) + '%'; }
export function finCarga() { $('#carga').classList.add('oculto'); }

// --- Soubassement : une niche par niveau -----------------------------------
const NICHO = (c) => `<svg viewBox="0 0 124 136"><path d="M2 134 V62 A60 60 0 0 1 122 62 V134 Z" fill="#FBF6E6"/><path class="mf" fill="${c}" d="M9 127 V62 A53 53 0 0 1 115 62 V127 Z"/><path fill="#261D18" d="M9 127 V62 A53 53 0 0 1 62 9 V127 Z" opacity=".16"/><path d="M19 62 A43 43 0 0 1 105 62" fill="none" stroke="#FBF6E6" stroke-opacity=".55" stroke-width="3"/><rect x="9" y="109" width="106" height="18" fill="#D9962B"/><path d="M9 121 h10 v-6 h10 v6 h10 v-6 h10 v6 h10 v-6 h10 v6 h10 v-6 h10 v6 h10 v-6 h10 v6 h6" fill="none" stroke="#7C3423" stroke-width="3"/></svg>`;

// « saltar », « respuesta » et « obras » ne sont fournis qu'en mode professeur (#profe)
export function zocalo({ cuentas = [0, 0, 0, 0], actual = -1, abiertos = 0, regla = null, saltar = null, respuesta = '', obras = null } = {}) {
  $('#zocalo').innerHTML = cuentas.map((n, i) =>
    `<span class="nicho ${i === actual ? 'actual' : ''} ${i > abiertos && i !== actual ? 'cerrado' : ''}">${NICHO(PIGMENTOS[i])}<b>${n}</b></span>`).join('')
    + (regla ? `<span class="boton" data-a="regla">${TXT.regla}</span>` : '')
    + (saltar ? `<span class="boton profe" data-a="saltar">${TXT.saltar}</span>` : '')
    + (obras ? `<span class="boton profe obras" data-a="obras">${obras.texto}</span>` : '');
  if (regla) $('#zocalo [data-a=regla]').onclick = regla;
  if (saltar) $('#zocalo [data-a=saltar]').onclick = saltar;
  if (obras) $('#zocalo [data-a=obras]').onclick = obras.abrir;
  $('#respuesta')?.remove();
  if (respuesta) { const d = document.createElement('div'); d.id = 'respuesta'; d.textContent = respuesta; $('#escenario').appendChild(d); }
}

// --- Écrans peints ------------------------------------------------------------
const P = () => $('#pantalla');
export function limpiar() { P().innerHTML = ''; P().onchange = null; $('#consigna').innerHTML = ''; $('#mandos').innerHTML = ''; $('#etiquetas').innerHTML = ''; rotulos.length = 0; quitarRegla(); }

export function pantallaTitulo({ jugar, niveles, creditos }) {
  // Fond : image fixe du patio et des personnages (assets/interfaz/portada.jpg, faite par herramientas/portada.cjs)
  P().innerHTML = `<div class="fondo-portada"></div><div class="tablero in">
    ${liston(TXT.sesion, 520)}
    <div class="titulo portada in" style="--d:.15">${TXT.titulo[0]}<br><b>${TXT.titulo[1]}</b></div>
    <div class="brocha in" style="--d:.25;width:500px"></div>
    <div class="mision">${TXT.mision.map(([v, r], i) => `<p class="in" style="--d:${0.45 + i * 0.25}"><b>${v}</b> ${r}</p>`).join('')}</div>
    <span class="boton lleno late in" style="--d:1;margin-top:14px" data-a="jugar">${TXT.jugar}</span>
    <div class="fila in" style="--d:1.15;margin-top:4px"><span class="boton menor" data-a="niveles">${TXT.niveles}</span><span class="boton menor" data-a="creditos">${TXT.creditos}</span></div>
  </div>`;
  P().onclick = (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'jugar') jugar(); if (a === 'niveles') niveles(); if (a === 'creditos') creditos(); };
}

export function pantallaNiveles({ titulos, abiertos, elegir, volver }) {
  P().innerHTML = `<div class="centro" style="padding-top:110px">
    <div class="titulo medio in">${TXT.niveles}</div>
    <div class="brocha in" style="--d:.15;width:480px"></div>
    <div class="fila niveles in" style="--d:.3">${titulos.map((t, i) =>
    `<div class="nivel ${i > abiertos ? 'cerrado' : ''}" data-n="${i}"><span class="etiqueta" style="background:${PIGMENTOS[i]}">${TXT.nivel} ${i + 1}</span><b>${t}</b></div>`).join('')}</div></div>`;
  P().onclick = (e) => { const d = e.target.closest('.nivel'); if (!d) volver(); else if (!d.classList.contains('cerrado')) elegir(+d.dataset.n); };
}

// Mode professeur : une carte par fresque absente des fichiers ; la toucher ouvre le choix d'une image sur l'appareil
export function pantallaObras({ autor, obras, elegir, volver }) {
  P().innerHTML = `<div class="centro" style="padding-top:70px">
    <div class="titulo medio in">${autor}</div>
    <div class="brocha in" style="--d:.15;width:480px"></div>
    <div class="fila niveles in" style="--d:.3">${obras.map((o) =>
    `<label class="nivel obra"><input type="file" accept="image/*" data-id="${o.id}"><i></i><b>${o.titulo}</b></label>`).join('')}</div></div>`;
  obras.forEach((o, k) => { if (o.src) P().querySelectorAll('.obra i')[k].style.backgroundImage = `url("${o.src}")`; });
  P().onchange = (e) => { const f = e.target.files?.[0]; if (f) elegir(e.target.dataset.id, f); };
  P().onclick = (e) => { if (!e.target.closest('.nivel')) volver(); };
}

export function pantallaCarton(n, titulo) {
  P().innerHTML = `<div class="centro" style="justify-content:center;padding:0 0 60px">
    <span class="etiqueta in" style="font-size:42px;letter-spacing:4px;padding:8px 36px">${TXT.nivel} ${n}</span>
    <div class="titulo medio in" style="--d:.15">${titulo}</div>
    <div class="brocha in" style="--d:.3;width:560px"></div></div>`;
  P().onclick = null;
}

export function pantallaFinal({ otraVez }) {
  P().innerHTML = `<div class="centro" style="padding-top:60px">
    ${liston(TXT.bien, 520)}
    <div class="titulo final in" style="--d:.2">${TXT.terminado[0]}<br><b>${TXT.terminado[1]}</b></div>
    <div class="brocha in" style="--d:.3;width:700px"></div>
    <span class="boton lleno in" style="--d:.5;margin-top:30px" data-a="otra">${TXT.otraVez}</span></div>`;
  P().onclick = (e) => { if (e.target.closest('[data-a]')) otraVez(); };
}

// --- Consigne ----------------------------------------------------------------
export function consigna(partes, { tarde = false, pregunta = '' } = {}) {
  let h = pregunta ? `<span class="pregunta">${pregunta}</span>` : '';
  for (let i = 0; i < partes.length; i += 2) h += `<b>${partes[i]}</b> ${partes[i + 1]} `;
  $('#consigna').innerHTML = `<div class="cartel in ${tarde ? 'tarde' : ''}">${h.trim()}</div>`;
}
export function frase(texto, { tarde = false, tiembla = false } = {}) {
  $('#consigna').innerHTML = `<div class="cartel ${tarde ? 'tarde' : ''} ${tiembla ? 'tiembla' : ''}">${texto}</div>`;
}
export function mostrarRegla(lineas) {
  quitarRegla();
  const d = document.createElement('div'); d.id = 'regla';
  d.innerHTML = `<span class="in">${lineas.map(([k, v]) => `<b>${k}</b> ${v}`).join(' · ')}</span>`;
  $('#escenario').appendChild(d);
}
export function quitarRegla() { $('#regla')?.remove(); }

// --- Étiquettes attachées aux objets de la scène ------------------------------
const rotulos = [];
export function rotulo(texto, { banda = null } = {}) {
  const d = document.createElement('div');
  d.className = 'rotulo' + (banda ? ' banda' : '');
  if (banda) d.style.setProperty('--c', banda);
  d.innerHTML = `<span>${texto}</span>`;
  $('#etiquetas').appendChild(d);
  const r = { el: d, x: 0, y: 0, visible: false };
  rotulos.push(r);
  return r;
}
export function quitarRotulo(r) { r.el.remove(); const i = rotulos.indexOf(r); if (i >= 0) rotulos.splice(i, 1); }
// x, y en pixels d'écran ; converti en pixels de scène
export function colocarRotulo(r, x, y, visible) {
  r.el.style.display = visible ? '' : 'none';
  if (visible) r.el.style.transform = `translate(${(x / medida.s).toFixed(2)}px,${(y / medida.s).toFixed(2)}px)`;   // au sous-pixel, sans recalcul de mise en page
}

// Trait fin qui relie une étiquette à son objet (x, y en pixels d'écran)
export function tallo() { const t = document.createElement('i'); t.className = 'tallo'; $('#etiquetas').prepend(t); return t; }
export function colocarTallo(t, x0, y0, x1, y1, visible) {
  t.style.display = visible ? '' : 'none'; if (!visible) return;
  const s = medida.s, dx = (x1 - x0) / s, dy = (y1 - y0) / s, l = Math.hypot(dx, dy);
  t.style.height = Math.max(0, l).toFixed(1) + 'px';
  t.style.transform = `translate(${(x0 / s).toFixed(2)}px,${(y0 / s).toFixed(2)}px) rotate(${(Math.atan2(-dx, dy)).toFixed(4)}rad)`;
}

// --- Gouttes de peinture ------------------------------------------------------
function gota(cls, x, y, i) {
  const e = document.createElement('i'); e.className = cls;
  const s = 26 + Math.random() * 38;
  e.style.width = s + 'px'; e.style.height = s * (.8 + Math.random() * .4) + 'px';
  e.style.left = x + 'px'; if (y != null) e.style.top = y + 'px';
  e.style.background = PIGMENTOS[i % 4];
  return e;
}
export function gotas(x = medida.w / 2, y = medida.h - ZOC, n = 8) {
  for (let i = 0; i < n; i++) {
    const e = gota('gota', x, y, i);
    e.style.setProperty('--x', (Math.random() * 520 - 260) + 'px');
    e.style.setProperty('--y', (-260 - Math.random() * 420) + 'px');
    e.style.animationDelay = (i * .05) + 's';
    $('#fx').appendChild(e); setTimeout(() => e.remove(), 1800);
  }
}
let lluviaId = 0;
export function lluvia(activa) {
  clearInterval(lluviaId);
  if (!activa) return;
  let n = 0;
  lluviaId = setInterval(() => {
    if (n++ > 80) return clearInterval(lluviaId);
    const e = gota('gota lluvia', Math.random() * (medida.w - 70), null, n);
    e.style.animationDuration = (2.5 + Math.random() * 2) + 's';
    $('#fx').appendChild(e); setTimeout(() => e.remove(), 4600);
  }, 150);
}

// --- Commandes tactiles -------------------------------------------------------
export function mandos({ guia = false } = {}) {
  $('#mandos').style.visibility = '';   // un niveau peut les avoir masqués (fin du niveau 1) : chaque niveau repart avec des commandes visibles
  $('#mandos').innerHTML = `<div id="palanca" class="redondo"><i></i></div><div id="accion" class="redondo">${TXT.accion}</div>${guia ? '<i class="guia mano"></i>' : ''}`;
  return { palanca: $('#palanca'), accion: $('#accion') };
}
export function quitarGuia() { $('.guia')?.remove(); }
