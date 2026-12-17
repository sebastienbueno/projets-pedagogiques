// Interface peinte : mise à l'échelle, soubassement, cartels, étiquettes, gouttes.
import { TXT, PIGMENTOS } from './datos.js';
import { efecto } from './sonido.js';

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
export const quitarAjuste = (f) => { const i = alAjustar.indexOf(f); if (i >= 0) alAjustar.splice(i, 1); };
addEventListener('resize', ajustar);

export function progresoCarga(p) { $('#carga .barra i').style.width = Math.round(p * 100) + '%'; }
export function finCarga() { $('#carga').classList.add('oculto'); }

// --- Soubassement : une niche par niveau -----------------------------------
const NICHO = (c) => `<svg viewBox="0 0 124 136"><path d="M2 134 V62 A60 60 0 0 1 122 62 V134 Z" fill="#FBF6E6"/><path class="mf" fill="${c}" d="M9 127 V62 A53 53 0 0 1 115 62 V127 Z"/><path fill="#261D18" d="M9 127 V62 A53 53 0 0 1 62 9 V127 Z" opacity=".16"/><path d="M19 62 A43 43 0 0 1 105 62" fill="none" stroke="#FBF6E6" stroke-opacity=".55" stroke-width="3"/><rect x="9" y="109" width="106" height="18" fill="#D9962B"/><path d="M9 121 h10 v-6 h10 v6 h10 v-6 h10 v6 h10 v-6 h10 v6 h10 v-6 h10 v6 h10 v-6 h10 v6 h6" fill="none" stroke="#7C3423" stroke-width="3"/></svg>`;

// « saltar » et « respuesta » ne sont fournis qu'en mode professeur (#profe) ; « version » : numéro du fichier clé USB, sur l'accueil
export function zocalo({ cuentas = [0, 0, 0, 0], actual = -1, abiertos = 0, regla = null, saltar = null, respuesta = '', version = '' } = {}) {
  $('#zocalo').innerHTML = cuentas.map((n, i) =>
    `<span class="nicho ${i === actual ? 'actual' : ''} ${i > abiertos && i !== actual ? 'cerrado' : ''}">${NICHO(PIGMENTOS[i])}<b>${n}</b></span>`).join('')
    + (regla ? `<span class="boton" data-a="regla">${TXT.regla}</span>` : '')
    + (saltar ? `<span class="boton profe" data-a="saltar">${TXT.saltar}</span>` : '')
    + (version ? `<span class="version">${version}</span>` : '');
  if (regla) $('#zocalo [data-a=regla]').onclick = regla;
  if (saltar) $('#zocalo [data-a=saltar]').onclick = saltar;
  $('#respuesta')?.remove();
  if (respuesta) { const d = document.createElement('div'); d.id = 'respuesta'; d.textContent = respuesta; $('#escenario').appendChild(d); }
}

// --- Écrans peints ------------------------------------------------------------
const P = () => $('#pantalla');
export function limpiar() { P().innerHTML = ''; $('#consigna').innerHTML = ''; $('#consigna').removeAttribute('style'); $('#mandos').innerHTML = ''; $('#etiquetas').innerHTML = ''; rotulos.length = 0; quitarRegla(); }

export function pantallaTitulo({ jugar, niveles, creditos }) {
  // L'image fixe en vedette (assets/interfaz/portada.jpg, faite par herramientas/portada.cjs) : le titre en haut au centre,
  // la mission et « Jugar » en bas entre les deux apprentis, « Niveles » et « Créditos » dans le soubassement.
  P().innerHTML = `<div class="fondo-portada"></div>
  <div class="cabecera">
    <div class="cinta in">${liston(TXT.sesion, 520)}</div>
    <div class="cartel in" style="--d:.15"><div class="titulo portada">${TXT.titulo[0]} <b>${TXT.titulo[1]}</b></div><div class="brocha"></div></div>
  </div>
  <div class="base-portada">
    <div class="cartel mision in" style="--d:.4">${TXT.mision.map(([v, r], i) => `<p class="in" style="--d:${0.65 + i * 0.25}"><b>${v}</b> ${r}</p>`).join('')}</div>
    <span class="boton lleno late in" style="--d:1.4" data-a="jugar">${TXT.jugar}</span>
  </div>
  <div class="pie-portada"><span class="boton menor in" style="--d:1.55" data-a="niveles">${TXT.niveles}</span><span class="boton menor in" style="--d:1.55" data-a="creditos">${TXT.creditos}</span></div>`;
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

// « Créditos » : les œuvres du jeu, avec les seuls champs d'OBRAS.json (titre, auteur, date, lieu, crédit de la photo) ; toucher ramène au titre
export function pantallaCreditos({ obras, volver }) {
  P().innerHTML = `<div class="centro" style="padding-top:110px">
    <div class="titulo medio in">${TXT.creditos}</div>
    <div class="brocha in" style="--d:.15;width:480px"></div>
    <div class="fila niveles in" style="--d:.3">${obras.map((o, i) =>
    `<div class="obra"><span class="etiqueta" style="background:${PIGMENTOS[i]}">${o.autor}</span><b>${o.titulo}</b><span>${o.fecha}</span><span>${o.lugar}</span><small>${o.credito_foto}</small></div>`).join('')}</div></div>`;
  P().onclick = volver;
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

// --- La fête finale : le titre tamponné sur la scène 3D, puis la page du cahier à côté de « La trinchera » ----
export function fiestaTitulo() {
  P().innerHTML = `<div class="centro fiesta">
    ${liston(TXT.bien, 520)}
    <div class="sello"><span>${TXT.terminado[0]}</span> <b>${TXT.terminado[1]}</b></div></div>`;
}
// lado : { left, width } en pixels de scène, la place laissée par la fresque ; C : le texte (CUADERNO dans datos.js)
export function cuaderno(C, lado, { otraVez }) {
  const [tit, lista] = C.utiles;
  P().innerHTML = `<div class="cuaderno in" style="left:${lado.left}px;width:${lado.width}px">
    <div class="cinta-cuad">${C.cinta}</div>
    <h3>${C.titulo}</h3>
    <ol>${C.pasos.map(([k, q], i) => `<li><b>${i + 1}</b><span><em>${k}</em>${q}</span></li>`).join('')}</ol>
    <p class="ay">Escribe <b>${C.palabras} palabras</b>. Usa: <i>${C.usa}</i></p>
    <p class="fr">${C.frances}</p>
    <div class="utiles"><em>${tit}</em>${lista.map(([es, fr]) => `<span>${es}${fr ? `<small>${fr}</small>` : ''}</span>`).join('')}</div>
    <div class="pie-cuad"><span class="boton lleno menor" data-a="otra">${TXT.otraVez}</span></div></div>`;
  P().onclick = (e) => { if (e.target.closest('[data-a]')) otraVez(); };
}

// --- Consigne ----------------------------------------------------------------
// lado : { left, width, top } en pixels de scène : le cartel se range à côté de la fresque montrée en grand (niveau 2) ;
// linea : la question et la consigne sur une seule ligne (le cartel prend moins de hauteur, la fresque en gagne).
function cartel(html, clases, lado) {
  const c = $('#consigna');
  Object.assign(c.style, lado ? { left: lado.left + 'px', right: 'auto', width: lado.width + 'px', top: lado.top + 'px' } : { left: '', right: '', width: '', top: '' });
  c.innerHTML = `<div class="cartel ${clases.filter(Boolean).join(' ')}">${html}</div>`;
}
export function consigna(partes, { tarde = false, pregunta = '', lado = null, linea = false } = {}) {
  let h = pregunta ? `<span class="pregunta">${pregunta}</span>` : '';
  for (let i = 0; i < partes.length; i += 2) h += `<b>${partes[i]}</b> ${partes[i + 1]} `;
  cartel(h.trim(), ['in', tarde && 'tarde', lado && 'lado', linea && 'linea'], lado);
}
export function frase(texto, { tarde = false, tiembla = false, lado = null } = {}) {
  cartel(texto, [tarde && 'tarde', tiembla && 'tiembla', lado && 'lado'], lado);
  if (tiembla) efecto('error');   // « No. Leo otra vez. »
}
export function quitarConsigna() { $('#consigna').innerHTML = ''; }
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
