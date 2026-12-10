// Clavier et tactile, actifs en même temps.
const teclas = new Set();
const estado = { x: 0, y: 0, accion: false };
let palanca = null, boton = null, alAccion = null, alMover = null;
const DIR = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
  KeyA: [-1, 0], KeyQ: [-1, 0], KeyD: [1, 0], KeyW: [0, 1], KeyZ: [0, 1], KeyS: [0, -1],
};

addEventListener('keydown', (e) => {
  if (DIR[e.code]) { teclas.add(e.code); e.preventDefault(); }
  if ((e.code === 'Space' || e.code === 'KeyE') && !e.repeat) { e.preventDefault(); pulsar(); }
});
addEventListener('keyup', (e) => teclas.delete(e.code));
addEventListener('blur', () => teclas.clear());

function pulsar() {
  if (boton) { boton.classList.add('pulsado'); setTimeout(() => boton?.classList.remove('pulsado'), 140); }
  alAccion?.();
}

// Branche le joystick et le bouton créés par l'interface
export function conectar(els, { accion, mover }) {
  ({ palanca, accion: boton } = els); alAccion = accion; alMover = mover;
  const pomo = palanca.firstElementChild; let id = null;
  const mueve = (e) => {
    const r = palanca.getBoundingClientRect(), R = r.width / 2;
    let dx = (e.clientX - r.left - R) / R, dy = (e.clientY - r.top - R) / R;
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    estado.x = dx; estado.y = -dy;
    pomo.style.transform = `translate(${dx * 30}%,${dy * 30}%)`;
  };
  const suelta = () => { id = null; estado.x = estado.y = 0; pomo.style.transform = ''; };
  palanca.onpointerdown = (e) => { id = e.pointerId; palanca.setPointerCapture(id); mueve(e); };
  palanca.onpointermove = (e) => { if (e.pointerId === id) mueve(e); };
  palanca.onpointerup = palanca.onpointercancel = suelta;
  boton.onpointerdown = (e) => { e.preventDefault(); pulsar(); };
}
export function desconectar() { palanca = boton = alAccion = alMover = null; estado.x = estado.y = 0; }

// Direction demandée : x vers la droite de l'écran, y vers le fond du patio
export function direccion() {
  let x = estado.x, y = estado.y;
  for (const c of teclas) { x += DIR[c][0]; y += DIR[c][1]; }
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  if (l > 0.15) alMover?.();
  return l > 0.15 ? { x, y, fuerza: Math.min(1, l) } : null;
}
