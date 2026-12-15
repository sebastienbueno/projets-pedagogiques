import { NO } from './textos.js?v=19';
const $ = id => document.getElementById(id);
const hud = $('hud'), consigna = $('consigna'), frase = $('frase'), aviso = $('aviso'), velo = $('velo');
let relojAviso = 0;

export function mostrarPantalla(id) {
  for (const p of document.querySelectorAll('.pantalla')) p.hidden = p.id !== id;
  hud.hidden = id !== null; if (id !== null) { hud.classList.remove('cine', 'sin-accion', 'sin-palanca', 'con-frase', 'seguir'); ponerGlosa(null); mostrarRegla(false); contador(null); demo(null); mural(null); mano(null); }
}
// El verbo de la consigna va en mayúsculas en el cuaderno: aquí se destaca en blanco.
export function ponerConsigna(t) {
  consigna.textContent = '';
  for (const trozo of t.split(/(\p{Lu}{2,})/u)) { if (/^\p{Lu}{2,}$/u.test(trozo)) { const b = document.createElement('b'); b.textContent = trozo; consigna.append(b); } else consigna.append(trozo); }
}
// etiqueta: palabra que va delante de la frase, en un recuadro (el país, en el nivel 4).
export function ponerFrase(t, bien = false, etiqueta = null) {
  frase.hidden = !t; frase.textContent = t || ''; frase.classList.toggle('bien', bien);
  if (t && etiqueta) { const e = document.createElement('span'); e.className = 'etiqueta'; e.textContent = etiqueta; frase.prepend(e); }
}
// Vocabulario fuera de la secuencia: pares [palabra, traducción al francés].
export function ponerGlosa(pares) {
  const g = $('glosa'); g.textContent = ''; g.hidden = !pares || !pares.length;
  (pares || []).forEach(([es, fr]) => { const c = document.createElement('span'), b = document.createElement('b'); b.textContent = es; c.append(b, ' = ' + fr); g.append(c); });
}
export function decirNo() {
  aviso.textContent = NO; aviso.hidden = false; clearTimeout(relojAviso);
  relojAviso = setTimeout(() => { aviso.hidden = true; }, 1900); sonar('no');
}
export function sinAccion(si) { hud.classList.toggle('sin-accion', si); }
export function sinPalanca(si) { hud.classList.toggle('sin-palanca', si); }
export function modoCine(si) { hud.classList.toggle('cine', si); }
export function pictograma(si, soloLados = false) { const p = $('pictograma'); p.hidden = !si; p.classList.toggle('lados', soloLados); p.classList.remove('solo-accion', 'sin-salto'); }
export function progreso(p) { $('barra').firstElementChild.style.width = Math.round(p * 100) + '%'; }
export function carton(numero, titulo) { $('carton-numero').textContent = numero; $('carton-titulo').textContent = titulo; progreso(0); mostrarPantalla('carton'); }
export const esperar = ms => new Promise(r => setTimeout(r, ms));
export async function fundido(negro) { velo.classList.toggle('negro', negro); await esperar(480); }

// Sonidos cortos, sintetizados (ningún archivo).
let audio = null;
export function despertarAudio() { try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* sin sonido */ } }
function nota(frec, inicio, dur, tipo = 'sine', vol = 0.16) {
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + inicio;
  o.type = tipo; o.frequency.value = frec; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur + 0.05);
}
export function sonar(cual) {
  if (!audio) return;
  try {
    if (cual === 'bien') { nota(660, 0, 0.18, 'triangle'); nota(880, 0.12, 0.2, 'triangle'); nota(1320, 0.24, 0.35, 'triangle'); }
    else if (cual === 'no') { nota(220, 0, 0.22, 'sine', 0.2); nota(175, 0.16, 0.3, 'sine', 0.2); }
    else if (cual === 'toque') nota(520, 0, 0.08, 'triangle', 0.1);
    else if (cual === 'paso') { nota(660, 0, 0.12, 'triangle', 0.13); nota(990, 0.09, 0.16, 'triangle', 0.13); }
    else if (cual === 'estrella') [523, 659, 784, 1047, 1319].forEach((f, i) => nota(f, i * 0.16, 0.6, 'triangle', 0.13));
    else if (cual === 'silbato') { for (const f of [988, 1245]) { nota(f, 0, 0.13, 'triangle', 0.07); nota(f, 0.19, 0.42, 'triangle', 0.07); } }      // el tren se va: tu-tuuu
    else if (cual === 'cuenta') nota(880, 0, 0.07, 'triangle', 0.08);
    else if (cual === 'fanfarria') {                               // la victoria: una llamada de trompetas, corta
      const toque = [[392, 0, 0.16], [523, 0.15, 0.16], [659, 0.3, 0.16], [784, 0.45, 0.5], [659, 0.92, 0.15], [784, 1.07, 0.15], [1047, 1.22, 1.3]];
      for (const [f, t, d] of toque) { nota(f, t, d, 'triangle', 0.13); nota(f, t, d * 0.9, 'sawtooth', 0.035); if (d > 0.4) { nota(f * 0.75, t, d, 'triangle', 0.07); nota(f * 0.5, t, d, 'sine', 0.09); } }
    }
  } catch { /* sin sonido */ }
}

// Botón de ayuda y tabla de conjugación (nivel 2). alAbrir(true/false) avisa al nivel para la pausa.
export function prepararRegla(texto, verbo, formas, alAbrir) {
  const b = $('regla'), t = $('tabla'); b.textContent = texto; b.hidden = true; t.hidden = true;
  t.querySelector('h3').textContent = verbo; const ul = t.querySelector('ul'); ul.textContent = '';
  for (const f of formas) { const li = document.createElement('li'); li.textContent = f; ul.append(li); }
  b.onclick = () => { t.hidden = false; alAbrir(true); }; t.onclick = () => { t.hidden = true; alAbrir(false); };
}
export function mostrarRegla(si) { $('regla').hidden = !si; if (!si) $('tabla').hidden = true; }

// Contador de estrellas recogidas (sin palabras). null lo esconde.
export function contador(n) { const c = $('contador'); c.hidden = n === null; if (n !== null) c.lastElementChild.textContent = n; }

// Resumen de un nivel (nivel 4): una columna por título, con sus frases en el mismo orden. null lo quita.
export function mural(columnas) {
  const m = $('mural'); m.textContent = ''; m.hidden = !columnas; if (!columnas) return;
  for (const [titulo] of columnas) { const h = document.createElement('h3'); h.textContent = titulo; m.append(h); }
  columnas[0][1].forEach((_, i) => { for (const [, frases] of columnas) { const p = document.createElement('p'); p.textContent = frases[i]; m.append(p); } });
}
// En modo cine: el botón Acción vuelve, para seguir cuando el alumno ha terminado de leer.
export function seguir(si) { hud.classList.toggle('seguir', si); }

// Una mano que enseña dónde tocar (el ejemplo del nivel 4): la punta del dedo en (x, y); pulsa = el dedo aprieta. null la quita.
export function mano(x, y = 0, pulsa = false) {
  const m = $('mano'); if (x === null) { m.hidden = true; return; }
  m.hidden = false; m.classList.toggle('pulsa', pulsa); const w = m.offsetWidth; m.style.transform = `translate(${Math.round(x - w * 0.45)}px,${Math.round(y - w * 0.05)}px)`;
}

// Demostración de un gesto, la primera vez que hace falta: una sola señal grande (flechas a los lados o arco de salto)
// y el mando de verdad que hay que usar, que late. tipo: 'tronco', 'arcos', 'aros', 'caravana' o null.
export function demo(tipo) {
  const d = $('demo'); d.hidden = !tipo; d.className = tipo || '';
  hud.classList.toggle('demo-palanca', !!tipo && tipo !== 'tronco'); hud.classList.toggle('demo-accion', tipo === 'tronco' || tipo === 'aros');
}
