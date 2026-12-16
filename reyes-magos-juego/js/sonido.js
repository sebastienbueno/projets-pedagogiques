// Sonido del juego: una música en bucle, un ambiente en bucle y efectos cortos, con los archivos MP3 de assets/audio/.
// Nada es obligatorio: sin archivo, sin permiso del navegador o con el altavoz apagado, el juego sigue igual.
// El botón #sonido (un altavoz, arriba a la derecha) lo apaga todo; la elección se guarda en el aparato.
const CARPETA = new URL('../assets/audio/', import.meta.url), VERSION = new URL(import.meta.url).search;
const CLAVE = 'reyes-magos-juego-sonido';
const VOL = { musica: 0.26, ambiente: 0.07, efectos: 0.8 };                 // el ambiente, muy por debajo de todo lo demás
// Efectos con archivo: nombre → volumen.
const EFECTOS = { bien: 0.9, no: 0.8, toque: 0.55, paso: 0.75, estrella: 0.85, cuenta: 0.45, fanfarria: 0.9, lanzar: 0.7, salto: 0.6, coger: 0.75, luz: 0.75,
  ninos: 0.5, coro: 0.8, camello: 0.7, telon: 0.8, cohete: 0.7, confeti: 0.7 };
const BAJAR = { fanfarria: 3, coro: 2.9 };                                                                // efectos con melodía: la música baja mientras suenan (segundos)
const DE_RESERVA = { lanzar: 'toque', salto: 'toque', coger: 'toque', luz: 'paso', telon: 'paso' };     // sin archivo: el sonido sintetizado más parecido
// Músicas (mus_*.mp3): nombre → segundos de una vuelta, a compás (medido en cada archivo: tema, 25 compases a 100 pulsaciones por minuto; desierto, 24 a 96;
// belen, 20 a 80; cabalgata, 28 a 116: su compás 29 es el acorde final, que cae sobre el principio de la vuelta siguiente; fiesta, 30 a 120). Una música que falta se sustituye por el tema.
const MUSICAS = { tema: 60, desierto: 59.99, belen: 60, cabalgata: 57.93, fiesta: 60 }, AMBIENTES = ['calle'];                                                      // ambientes: amb_*.mp3 (solo el murmullo de la calle; el viento del desierto y de Belén molestaba con cascos)
const SOLAPE = 1.2;                                                                                       // ambientes: segundos de fundido entre el final y el principio (un MP3 no enlaza solo)

let ctx = null, maestro = null, canales = null, bucles = null, mudo = false;
try { mudo = localStorage.getItem(CLAVE) === '0'; } catch { /* sin almacenamiento */ }
const pedido = { musica: null, ambiente: null, nivel: 1 }, puesto = { musica: null, ambiente: null };     // lo que debe sonar y lo que suena
const archivos = new Map(), listos = new Map(), fallos = [], sonados = {}, vueltas = { musica: 0, ambiente: 0 };
const boton = document.getElementById('sonido');
const pintar = () => { if (!boton) return; boton.classList.toggle('mudo', mudo); boton.setAttribute('aria-pressed', String(!mudo)); };

function cargar(nombre) {
  if (!archivos.has(nombre)) archivos.set(nombre, fetch(new URL(nombre + '.mp3' + VERSION, CARPETA)).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))
    .then(datos => new Promise((bien, mal) => ctx.decodeAudioData(datos, bien, mal))).catch(() => { fallos.push(nombre); return null; }));
  return archivos.get(nombre);
}
let efectosPedidos = false;
function cargarEfectos() { if (efectosPedidos) return; efectosPedidos = true; for (const n in EFECTOS) cargar(n).then(b => { if (b) listos.set(n, b); }); }

// Un bucle. Ambiente: cada vuelta empieza un poco antes de que acabe la anterior y las dos se funden (curvas de igual potencia).
// Música (con periodo): la vuelta siguiente entra justo a compás, sin fundido; la anterior deja morir su última nota.
const SUBE = new Float32Array(33).map((_, i) => Math.sin(i / 32 * Math.PI / 2)), BAJA = new Float32Array(33).map((_, i) => Math.cos(i / 32 * Math.PI / 2));
function crearBucle(canal, tipo) {
  let pista = null;                                                // { buf, periodo, salida, proximo, fuentes }
  const vuelta = (p, cuando, primera) => {
    const f = ctx.createBufferSource(), g = ctx.createGain(), d = p.buf.duration, s = p.periodo ? Math.max(0.02, d - p.periodo) : Math.min(SOLAPE, d / 4);
    f.buffer = p.buf; f.connect(g).connect(p.salida); vueltas[tipo]++;
    if (primera || p.periodo) g.gain.setValueAtTime(1, cuando); else { g.gain.setValueAtTime(0, cuando); g.gain.setValueCurveAtTime(SUBE, cuando, s); }
    g.gain.setValueCurveAtTime(BAJA, cuando + d - s, s);
    f.start(cuando); f.stop(cuando + d + 0.05); p.fuentes.add(f); f.onended = () => { p.fuentes.delete(f); f.disconnect(); g.disconnect(); };
    p.proximo = cuando + d - s;
  };
  return {
    poner(buf, periodo = 0, entrada = 1.4) {
      this.quitar(); const salida = ctx.createGain(), t = ctx.currentTime + 0.05; salida.gain.setValueAtTime(0, t); salida.gain.linearRampToValueAtTime(1, t + entrada); salida.connect(canal);
      pista = { buf, periodo: Math.min(periodo, buf.duration - 0.02), salida, proximo: 0, fuentes: new Set() }; vuelta(pista, t, true);
    },
    quitar(fuera = 0.9) {
      if (!pista) return; const p = pista, t = ctx.currentTime; pista = null;
      p.salida.gain.cancelScheduledValues(t); p.salida.gain.setValueAtTime(p.salida.gain.value, t); p.salida.gain.linearRampToValueAtTime(0, t + fuera);
      for (const f of p.fuentes) { try { f.stop(t + fuera + 0.05); } catch { /* ya parada */ } }
      setTimeout(() => p.salida.disconnect(), (fuera + 0.3) * 1000);
    },
    latido() { if (pista && ctx.currentTime > pista.proximo - 0.7) vuelta(pista, Math.max(pista.proximo, ctx.currentTime + 0.02), false); },   // el reloj es el del audio: con la pestaña oculta, se para
  };
}

function aplicar() {
  if (!ctx || mudo) return;
  canales.musica.gain.cancelScheduledValues(ctx.currentTime); canales.musica.gain.setTargetAtTime(VOL.musica * pedido.nivel, ctx.currentTime, 0.35);
  for (const tipo of ['musica', 'ambiente']) {
    const quiero = pedido[tipo]; if (quiero === puesto[tipo]) continue;
    puesto[tipo] = quiero; bucles[tipo].quitar(); if (!quiero) continue;
    const nombre = (tipo === 'musica' ? 'mus_' : 'amb_') + quiero;
    if (tipo === 'musica') for (const k of archivos.keys()) if (k.startsWith('mus_') && k !== nombre) archivos.delete(k);          // una sola música en memoria (un minuto descodificado pesa unos 20 Mo)
    cargar(nombre).then(buf => { if (buf && puesto[tipo] === quiero && !mudo) bucles[tipo].poner(buf, tipo === 'musica' ? MUSICAS[quiero] : 0); });
  }
}

// Qué música y qué ambiente tocan en la pantalla actual. nivel: volumen relativo de la música (más bajo en el cuaderno).
export function ambientar(musica, ambiente = null, nivel = 1) {
  pedido.musica = musica && (musica in MUSICAS ? musica : 'tema'); pedido.ambiente = AMBIENTES.includes(ambiente) ? ambiente : null; pedido.nivel = nivel; aplicar();
}

// El navegador solo deja sonar después de un gesto: se llama en el primer toque o la primera tecla, y al volver a la pestaña.
export function despertarAudio() {
  if (mudo || ctx?.state === 'running') return;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); maestro = ctx.createGain(); maestro.connect(ctx.destination);
      canales = {}; for (const c in VOL) { canales[c] = ctx.createGain(); canales[c].gain.value = VOL[c]; canales[c].connect(maestro); }
      bucles = { musica: crearBucle(canales.musica, 'musica'), ambiente: crearBucle(canales.ambiente, 'ambiente') };
      setInterval(() => { if (ctx.state === 'running') { bucles.musica.latido(); bucles.ambiente.latido(); } }, 200);
    }
    if (!document.hidden && ctx.state !== 'running') ctx.resume();
    cargarEfectos(); aplicar();
  } catch { /* sin sonido */ }
}
function apagar(si) {
  mudo = si; try { localStorage.setItem(CLAVE, si ? '0' : '1'); } catch { /* nada */ }
  pintar();
  if (si) { if (ctx) { maestro.gain.setTargetAtTime(0, ctx.currentTime, 0.04); setTimeout(() => { if (mudo) ctx.suspend(); }, 250); } }
  else { despertarAudio(); if (ctx) { maestro.gain.setTargetAtTime(1, ctx.currentTime, 0.08); cargarEfectos(); aplicar(); } }
}
if (boton) {
  boton.addEventListener('pointerdown', e => e.stopPropagation());   // un toque en el altavoz no salta la introducción ni la fiesta
  boton.addEventListener('click', e => { e.currentTarget.blur(); apagar(!mudo); });
}
pintar();
for (const gesto of ['pointerdown', 'pointerup', 'keydown']) addEventListener(gesto, despertarAudio, true);              // pointerup: en iPad, el sonido solo se desbloquea al levantar el dedo
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (!mudo) ctx.resume(); });

// Efectos sintetizados: los de antes de tener archivos; sirven de reserva si un archivo falta.
function nota(frec, inicio, dur, tipo = 'sine', vol = 0.16) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + inicio;
  o.type = tipo; o.frequency.value = frec; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(canales.efectos); o.start(t); o.stop(t + dur + 0.05);
}
function sintetizar(cual) {
  if (cual === 'bien') { nota(660, 0, 0.18, 'triangle'); nota(880, 0.12, 0.2, 'triangle'); nota(1320, 0.24, 0.35, 'triangle'); }
  else if (cual === 'no') { nota(220, 0, 0.22, 'sine', 0.2); nota(175, 0.16, 0.3, 'sine', 0.2); }
  else if (cual === 'toque') nota(520, 0, 0.08, 'triangle', 0.1);
  else if (cual === 'paso') { nota(660, 0, 0.12, 'triangle', 0.13); nota(990, 0.09, 0.16, 'triangle', 0.13); }
  else if (cual === 'estrella') [523, 659, 784, 1047, 1319].forEach((f, i) => nota(f, i * 0.16, 0.6, 'triangle', 0.13));
  else if (cual === 'cuenta') nota(880, 0, 0.07, 'triangle', 0.08);
  else if (cual === 'fanfarria') {                                 // la victoria: una llamada de trompetas, corta
    const toque = [[392, 0, 0.16], [523, 0.15, 0.16], [659, 0.3, 0.16], [784, 0.45, 0.5], [659, 0.92, 0.15], [784, 1.07, 0.15], [1047, 1.22, 1.3]];
    for (const [f, t, d] of toque) { nota(f, t, d, 'triangle', 0.13); nota(f, t, d * 0.9, 'sawtooth', 0.035); if (d > 0.4) { nota(f * 0.75, t, d, 'triangle', 0.07); nota(f * 0.5, t, d, 'sine', 0.09); } }
  }
}
export function sonar(cual) {
  if (!ctx || mudo || ctx.state !== 'running') return;
  try {
    sonados[cual] = (sonados[cual] || 0) + 1;
    const buf = listos.get(cual); if (!buf) { sintetizar(DE_RESERVA[cual] || cual); return; }
    const f = ctx.createBufferSource(), g = ctx.createGain(); f.buffer = buf; g.gain.value = EFECTOS[cual]; f.connect(g).connect(canales.efectos); f.start();
    f.onended = () => { f.disconnect(); g.disconnect(); };
    if (BAJAR[cual]) { const m = canales.musica.gain, t = ctx.currentTime, v = VOL.musica * pedido.nivel; m.cancelScheduledValues(t); m.setTargetAtTime(v * 0.3, t, 0.06); m.setTargetAtTime(v, t + BAJAR[cual], 0.5); }
  } catch { /* sin sonido */ }
}
// Para las pruebas automáticas.
window.__sonido = { estado: () => ({ mudo, contexto: ctx?.state ?? null, musica: puesto.musica, ambiente: puesto.ambiente, efectos: [...listos.keys()], fallos: [...fallos], sonados: { ...sonados }, vueltas: { ...vueltas }, reloj: ctx?.currentTime ?? 0 }) };
