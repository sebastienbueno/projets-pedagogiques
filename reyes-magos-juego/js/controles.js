// Teclado y táctil, los dos siempre activos.
const teclas = new Set();
let accionPendiente = false;
const palanca = { x: 0, y: 0, id: null };
const IZQ = ['ArrowLeft', 'KeyA'], DER = ['ArrowRight', 'KeyD'], ARR = ['ArrowUp', 'KeyW'], ABA = ['ArrowDown', 'KeyS'];
// e.code es la posición física: KeyW/KeyA son Z/Q en un teclado francés.

addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code === 'KeyE') { if (!e.repeat) accionPendiente = true; e.preventDefault(); return; }
  if ([...IZQ, ...DER, ...ARR, ...ABA].includes(e.code)) { teclas.add(e.code); e.preventDefault(); }
});
addEventListener('keyup', e => teclas.delete(e.code));
addEventListener('blur', () => teclas.clear());

const zona = document.getElementById('palanca'), perilla = zona.querySelector('b');
function mover(e) {
  const r = zona.getBoundingClientRect(), radio = r.width / 2;
  let x = (e.clientX - r.left - radio) / (radio * 0.62), y = (e.clientY - r.top - radio) / (radio * 0.62);
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  palanca.x = x; palanca.y = -y;
  perilla.style.transform = `translate(${x * radio * 0.62}px,${y * radio * 0.62}px)`;
}
function soltar(e) { if (e.pointerId !== palanca.id) return; palanca.id = null; palanca.x = palanca.y = 0; perilla.style.transform = ''; }
zona.addEventListener('pointerdown', e => { palanca.id = e.pointerId; try { zona.setPointerCapture(e.pointerId); } catch { /* puntero sintético */ } mover(e); e.preventDefault(); });
zona.addEventListener('pointermove', e => { if (e.pointerId === palanca.id) mover(e); });
zona.addEventListener('pointerup', soltar); zona.addEventListener('pointercancel', soltar);

const boton = document.getElementById('accion');
boton.addEventListener('pointerdown', e => { accionPendiente = true; boton.classList.add('pulsado'); e.preventDefault(); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => boton.addEventListener(t, () => boton.classList.remove('pulsado')));
addEventListener('contextmenu', e => e.preventDefault());

const en = lista => lista.some(c => teclas.has(c));
export function leerMando() {
  let x = (en(DER) ? 1 : 0) - (en(IZQ) ? 1 : 0) + palanca.x, y = (en(ARR) ? 1 : 0) - (en(ABA) ? 1 : 0) + palanca.y;
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  return { x, y, fuerza: Math.min(l, 1) };
}
export function tomarAccion() { const a = accionPendiente; accionPendiente = false; return a; }
export function marcarAccionPosible(si) { boton.classList.toggle('posible', si); }
