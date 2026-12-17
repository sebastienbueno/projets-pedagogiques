// Musique, ambiances et bruitages (créés avec ElevenLabs ; fichiers dans assets/audio, niveaux égalisés).
// Trois voies : la musique (en boucle, fondu enchaîné), l'ambiance (en boucle, fondu enchaîné) et les bruitages.
// Le navigateur ne joue rien avant le premier geste de l'élève : le premier toucher, clic ou touche ouvre le son.
// Sans son (navigateur ancien, fichier absent), le jeu continue en silence.

const SONIDOS = ['musica_titulo', 'musica_niveles', 'musica_fiesta', 'ambiente_patio', 'ambiente_publico',
  'exito', 'error', 'salpicadura', 'placa', 'pincel', 'lanzar', 'escribir', 'aplausos', 'clic'];
const VOLUMEN = { musica: 0.32, ambiente: 0.22, efecto: 0.8 };
const FUNDIDO = 1.5;   // secondes

let ctx = null, salidas = null;
const buffers = {};
const voces = { musica: null, ambiente: null };          // ce qui joue
const deseo = { musica: null, ambiente: null };          // ce qui est demandé (joué dès que le son est prêt)

function abrir() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    salidas = {};
    for (const k of Object.keys(VOLUMEN)) { salidas[k] = ctx.createGain(); salidas[k].gain.value = VOLUMEN[k]; salidas[k].connect(ctx.destination); }
    for (const n of SONIDOS) {
      const u = `assets/audio/${n}.mp3`;
      fetch(window.__INCLUIDO?.[u] || u).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => {
        buffers[n] = b;
        for (const via of ['musica', 'ambiente']) if (deseo[via]?.nombre === n && voces[via]?.nombre !== n) poner(via, deseo[via]);
      }).catch(() => { /* ce son manque : silence */ });
    }
  } catch (e) { ctx = null; }
  return ctx;
}

// le premier geste ouvre le son ; un bouton de l'interface fait un petit clic
function gesto(e) {
  if (!abrir()) return;
  if (ctx.state === 'suspended') ctx.resume();
  if (e.type === 'pointerdown' && e.target.closest?.('[data-a]')) efecto('clic');
}
addEventListener('pointerdown', gesto, true);
addEventListener('keydown', gesto, true);

function poner(via, pedido) {
  const viejo = voces[via];
  if (viejo?.nombre === pedido?.nombre) return;
  const t = ctx.currentTime;
  if (viejo) { viejo.g.gain.setValueAtTime(viejo.g.gain.value, t); viejo.g.gain.linearRampToValueAtTime(0, t + FUNDIDO); viejo.s.stop(t + FUNDIDO + 0.05); voces[via] = null; }
  const b = pedido && buffers[pedido.nombre];
  if (!b) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = b; s.loop = pedido.bucle; if (s.loop) s.loopEnd = Math.max(1, b.duration - 1);   // la dernière seconde (silence de fin) ne revient pas à chaque tour g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pedido.volumen, t + (viejo ? FUNDIDO : 0.6));
  s.connect(g).connect(salidas[via]); s.start(t);
  voces[via] = { nombre: pedido.nombre, s, g };
}
function pedir(via, nombre, { bucle = true, volumen = 1 } = {}) {
  deseo[via] = nombre ? { nombre, bucle, volumen } : null;
  if (ctx) poner(via, deseo[via]);   // avant le premier geste : retenu, joué dès que le son s'ouvre
}

// La musique de l'écran en cours (null : silence) ; la même musique continue sans recommencer
export const musica = (nombre, op) => pedir('musica', nombre, op);
// Le fond sonore du lieu (null : silence)
export const fondo = (nombre, op) => pedir('ambiente', nombre, op);
// Un bruitage, une fois ; « retard » en secondes
export function efecto(nombre, { volumen = 1, retard = 0 } = {}) {
  if (!ctx || ctx.state !== 'running' || !buffers[nombre]) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buffers[nombre]; g.gain.value = volumen; s.connect(g).connect(salidas.efecto); s.start(ctx.currentTime + retard);
}
// Pour les tests : ce qui joue
export const estadoSonido = () => ({ musica: voces.musica?.nombre || null, ambiente: voces.ambiente?.nombre || null, cargados: Object.keys(buffers).length, estado: ctx?.state || 'cerrado' });
