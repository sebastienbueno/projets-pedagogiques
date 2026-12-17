// Clavier, souris et tactile, actifs en même temps. Sur tablette : la manette et le bouton Acción. Sur PC : les flèches (ou
// ZQSD, WASD) et Espace (ou E) ; la souris peut tirer la manette et toucher Acción, et, dans les niveaux qui visent (3 : la
// mire ; 4 : la loupe), elle vise directement : la mire ou la loupe suit le pointeur, un clic sur la scène vaut Acción.
const teclas = new Set();
const estado = { x: 0, y: 0, accion: false };
let palanca = null, boton = null, alAccion = null, alMover = null, conRaton = false;
const raton = { x: 0, y: 0, nuevo: false };   // la dernière position de la souris sur la scène, pas encore lue
const sobreInterfaz = (e) => !!e.target.closest?.('#mandos, #zocalo, [data-a], .cuaderno');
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
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !conRaton || sobreInterfaz(e)) return;
  raton.x = e.clientX; raton.y = e.clientY; raton.nuevo = true; alMover?.();
});
addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || e.button !== 0 || !conRaton || sobreInterfaz(e)) return;
  raton.x = e.clientX; raton.y = e.clientY; raton.nuevo = true; pulsar();
});
addEventListener('contextmenu', (e) => e.preventDefault());   // un appui long sur tablette n'ouvre pas de menu

function pulsar() {
  if (boton) { boton.classList.add('pulsado'); setTimeout(() => boton?.classList.remove('pulsado'), 140); }
  alAccion?.();
}

// Branche le joystick et le bouton créés par l'interface
// raton : la souris vise directement (niveaux 3 et 4)
export function conectar(els, { accion, mover, raton: apunta = false }) {
  ({ palanca, accion: boton } = els); alAccion = accion; alMover = mover; conRaton = apunta; raton.nuevo = false;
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
export function desconectar() { palanca = boton = alAccion = alMover = null; conRaton = false; estado.x = estado.y = 0; }
// Où la souris a été amenée depuis la dernière lecture (en pixels de la page), ou null si elle n'a pas bougé
export function punteroRaton() { if (!raton.nuevo) return null; raton.nuevo = false; return { x: raton.x, y: raton.y }; }

// Direction demandée : x vers la droite de l'écran, y vers le fond du patio
export function direccion() {
  let x = estado.x, y = estado.y;
  for (const c of teclas) { x += DIR[c][0]; y += DIR[c][1]; }
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  if (l > 0.15) alMover?.();
  return l > 0.15 ? { x, y, fuerza: Math.min(1, l) } : null;
}
