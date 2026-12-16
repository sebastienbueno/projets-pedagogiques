import { NO } from './textos.js?v=25';
import { sonar, despertarAudio, ambientar } from './sonido.js?v=25';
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

// El sonido (música, ambiente, efectos y altavoz) está en sonido.js.
export { sonar, despertarAudio, ambientar };

// Botón de ayuda y tabla de conjugación (nivel 2). alAbrir(true/false) avisa al nivel para la pausa.
export function prepararRegla(texto, verbo, formas, alAbrir) {
  const b = $('regla'), t = $('tabla'); b.textContent = texto; b.hidden = true; t.hidden = true;
  t.querySelector('h3').textContent = verbo; const ul = t.querySelector('ul'); ul.textContent = '';
  for (const f of formas) { const li = document.createElement('li'); li.textContent = f; ul.append(li); }
  b.onclick = () => { t.hidden = false; alAbrir(true); }; t.onclick = () => { t.hidden = true; alAbrir(false); };
}
export function mostrarRegla(si) { $('regla').hidden = !si; if (!si) $('tabla').hidden = true; }

// Contador de estrellas recogidas (sin palabras). null lo esconde.
// bajo: encima de la palanca, y no a media altura (nivel 4, parte C: por el medio de la pantalla pasan los rótulos)
// Las estrellas del nivel, siempre a la vista: una por frase lograda (los errores de antes no quitan ninguna); nivel terminado = todas las estrellas.
// No es una nota: es un premio que se va llenando. null quita el contador.
export function contador(ganadas, total) {
  const c = $('contador'); c.hidden = ganadas === null;
  if (ganadas === null) { delete c.dataset.n; c.classList.remove('gana', 'todas'); return; }
  const antes = c.dataset.n === undefined ? null : +c.dataset.n; if (antes === ganadas) return;
  c.dataset.n = ganadas; c.lastElementChild.textContent = `${ganadas} / ${total}`; c.classList.toggle('todas', ganadas >= total);
  if (antes !== null && ganadas > antes) { c.classList.remove('gana'); void c.offsetWidth; c.classList.add('gana'); }       // la estrella que se acaba de ganar da un salto
}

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
