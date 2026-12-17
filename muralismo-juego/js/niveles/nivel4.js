// Niveau 4 « La inauguración », de jour, devant le grand mur d'enduit : la fresque entière, 6,3 m de haut (js/decorado.js) ; devant
// elle, le pupitre (cartel.glb agrandi à 1,6 m), sa plaque vide. Huit invités, tous différents (js/visitantes.js), attendent dans la cour, entre les bancs, l'échelle
// et les seaux du chantier.
// Le geste du niveau : mener le cortège. Le héros est le guide. Pour chaque ligne du cartel, trois invités portent un mot (deux
// pour la dernière ligne) ; le héros va chercher celui qui porte le bon : l'invité se range derrière lui. Puis le héros mène tout
// son cortège, en file, jusqu'à l'anneau devant la fresque : la caméra va à la plaque, où la ligne s'inscrit. Le cortège
// s'allonge à chaque phrase et suit le héros pas à pas, là où il est passé.
// Mauvais invité : « No. Leo otra vez. ». Aide après deux erreurs : la bonne étiquette clignote.
// Fin : les cinq lignes lisibles dix secondes, tous les invités applaudissent, le héros lève les bras, la maîtresse arrive et
// montre le cartel ; puis l'écran final. La maîtresse n'est pas là pendant l'exercice : « la maestra » des phrases est celle de la fresque.
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { TXT, NIVELES } from '../datos.js';
import { patio, enCuadro, aPantalla, sombra, anillo, vista } from '../escena.js';
import { Personaje } from '../personaje.js';
import { Jugador } from '../jugador.js';
import { conectar, direccion } from '../controles.js';
import { alturaSuelo, ponerObstaculo, acotar } from '../patio.js';
import { seguir, soltar, forzada } from '../camara.js';
import { montarMurales } from '../decorado.js';
import { cine, sonido } from '../cine.js';
import { crear } from '../cargador.js';
import { ponerAtril } from '../atril.js';
import { vestir, ELENCO } from '../visitantes.js';

// (mêmes valeurs dans pruebas/encuadre.mjs)
export const ATRIL = { x: 0, z: -1.15, alto: 1.6 };            // le pupitre, devant la fresque
export const META = { x: 0, z: 0.85, r: 0.8 };                 // l'anneau où le héros amène son cortège, devant le pupitre
export const LIMITE = { x: 5.8, z: 6.0, z0: -0.1 };            // la cour où il se promène
export const INICIO = { x: 0, z: 1.7 };
// Où attendent les huit invités, sur trois rangs, et le chantier resté dans la cour (r : le cercle qu'on contourne).
// Deux allées restent libres d'un bord à l'autre de la cour : z = 2,35 et z = 4,3.
export const SITIOS = [[-5.2, 1.2], [5.1, 1.4], [-2.6, 3.3], [2.8, 3.2], [5.4, 3.4], [-4.3, 5.2], [-0.3, 5.5], [4.4, 5.3]].map(([x, z]) => ({ x, z }));
export const OBRA = [
  { modelo: 'banco', x: -3.2, z: 1.3, giro: 0.5, r: 0.75, sombra: 0.7 },
  { modelo: 'banco', x: 1.9, z: 5.6, giro: -0.35, r: 0.75, sombra: 0.7 },
  { modelo: 'escalera', x: -5.6, z: 3.3, giro: 0.6, r: 0.6, sombra: 0.6 },
  { modelo: 'cubo_pintura', x: -0.1, z: 3.2, giro: 0, r: 0, sombra: 0.3 }, { modelo: 'cubo_pintura', x: 0.35, z: 3.45, giro: 1.3, r: 0, sombra: 0.3 }, { modelo: null, x: 0.1, z: 3.3, r: 0.5 },
  { modelo: 'pigmentos', x: 3.3, z: 1.5, giro: 0.3, r: 0.45, sombra: 0.36 },
  { modelo: 'cubo_pintura', x: -2.4, z: 5.6, giro: 0.7, r: 0.4, sombra: 0.3 },
];
// La vue d'ensemble de la cour, pendant qu'on cherche le bon invité : les huit places et leurs mots y tiennent, où que soit le héros
export const PATIO4 = { pos: [0, 5.5, 10.4], mira: [0, 0.6, 1.75], fov: 56 };
const SALUDO = 1.0, LEJOS = 2.2;                               // on aborde un invité en marchant droit vers lui, à 1 m ; un invité refusé se réaborde après s'être éloigné de 2,2 m
export const FILA = 0.95;                                      // l'écart entre deux personnes du cortège, le long du chemin
// Les places du public, en demi-cercle autour du pupitre : quatre de chaque côté, le passage du milieu reste libre
export const PUBLICO = [20, 42, 64, 86].flatMap((a) => [-1, 1].map((s) => { const r = THREE.MathUtils.degToRad(a); return { x: s * 3.2 * Math.sin(r), z: ATRIL.z + 3.2 * Math.cos(r) }; }));
const FIESTA = { pos: [0, 3.6, 8.6], mira: [0, 2.4, -3], fov: 52 };   // le plan de fin : le public de dos, le héros, la maîtresse, le pupitre et la fresque
const azar = (a, b) => a + Math.random() * (b - a);

export function nivel4({ estado, pie, guardar, terminar, profe }) {
  const N = NIVELES[3], A = N.a, Y = alturaSuelo(3), c = cine();
  const mundo = new THREE.Group(); patio.escena.add(mundo);
  const [mural] = montarMurales(3), libres = [acotar(LIMITE)];
  const v = new THREE.Vector3();
  let parte = 'intro', fase = 'buscar', n = 0, errores = 0, pausa = true, primero = true, escritas = 0, sentados = 0, maestra = null, saludado = null;
  estado.cuentas[3] = 0; pie();

  const heroe = new Jugador(estado.heroe, INICIO.x, INICIO.z); mundo.add(heroe.g); heroe.quieto = true; heroe.g.rotation.y = 0;

  // Le chantier resté dans la cour : bancs, échelle, seaux, pigments
  for (const o of OBRA) {
    if (o.modelo) { const g = crear(o.modelo); g.position.set(o.x, alturaSuelo(o.z), o.z); g.rotation.y = o.giro; g.add(sombra(o.sombra)); mundo.add(g); }
    if (o.r) libres.push(ponerObstaculo({ x: o.x, z: o.z, r: o.r }));
  }
  // L'anneau devant le pupitre : là où le héros amène son cortège
  const meta = anillo(META.r); meta.position.set(META.x, alturaSuelo(META.z) + 0.03, META.z); meta.visible = false; mundo.add(meta);

  // Le pupitre et sa feuille, où les lignes s'inscrivent
  const at = ponerAtril(mundo, ATRIL.x, Y, ATRIL.z, ATRIL.alto), hoja = at.hoja;
  libres.push(ponerObstaculo({ x: ATRIL.x, z: ATRIL.z, r: 0.4 }));
  const completas = A.items.map(([texto, buena]) => { const [antes, despues] = texto.split('____'); return [antes, buena, despues]; });
  const tinta = hoja.getContext('2d'), MARCO = 9, BORDE = 46;
  const fuente = (px) => `700 ${px}px AH`;
  // la taille des lettres : la plus grande qui laisse tenir la ligne la plus longue, et cinq lignes dans la hauteur
  tinta.font = fuente(100);
  const larga = Math.max(...completas.map((l) => tinta.measureText(l.join('')).width));
  const fila = (hoja.height - 2 * BORDE) / completas.length, cuerpo = Math.floor(Math.min(fila * 0.62, 100 * (hoja.width - 2 * BORDE - 10) / larga));
  function pintarHoja(k = 1) {   // k : avancée de la dernière ligne écrite (0 à 1)
    const W = hoja.width, H = hoja.height;
    tinta.fillStyle = '#FBF6E6'; tinta.fillRect(0, 0, W, H);
    tinta.fillStyle = '#261D18'; tinta.fillRect(0, 0, W, MARCO); tinta.fillRect(0, H - MARCO, W, MARCO); tinta.fillRect(0, 0, MARCO, H); tinta.fillRect(W - MARCO, 0, MARCO, H);
    tinta.font = fuente(cuerpo); tinta.textBaseline = 'middle'; tinta.textAlign = 'left';
    for (let i = 0; i < escritas; i++) {
      const y = BORDE + fila * (i + 0.5); let x = BORDE;
      tinta.save();
      if (i === escritas - 1 && k < 1) { tinta.beginPath(); tinta.rect(0, y - fila / 2, BORDE + (W - 2 * BORDE) * k, fila); tinta.clip(); }   // la ligne s'écrit de gauche à droite
      completas[i].forEach((trozo, j) => { tinta.fillStyle = j === 1 ? '#B5402A' : '#261D18'; tinta.fillText(trozo, x, y); x += tinta.measureText(trozo).width; });
      tinta.restore();
    }
    at.refrescar();
  }
  pintarHoja();
  const escribir = () => new Promise((fin) => {   // une ligne de plus, en 0,8 s
    escritas++; let t = 0;
    const q = c.cada((dt) => { t += dt; const k = c.rapido ? 1 : Math.min(1, t / 0.8); pintarHoja(k); if (k >= 1) { q(); fin(); } });
  });
  const vistaPlaca = () => at.vista(patio.camara.aspect, vista.h / ui.medida.s);

  // --- Le chemin du héros : le cortège marche là où il est passé ------------------------------
  // rastro : les points du chemin, du plus ancien au plus récent ; s : la distance parcourue jusque-là
  const rastro = []; let largo = 0;
  for (let k = 24; k >= 0; k--) rastro.push({ x: INICIO.x, z: INICIO.z + k * 0.3, s: -k * 0.3 });   // avant qu'il ait marché : une file droite derrière lui
  function anotar() {
    const h = heroe.g.position, u = rastro[rastro.length - 1], d = Math.hypot(h.x - u.x, h.z - u.z);
    if (d < 0.04) return;
    largo += d; rastro.push({ x: h.x, z: h.z, s: largo });
    while (rastro.length > 2 && rastro[1].s < largo - (cortejo.length + 3) * FILA - 2) rastro.shift();
  }
  // le point du chemin à la distance s (dans « destino »)
  function enRastro(s, destino) {
    let i = rastro.length - 1; while (i > 0 && rastro[i - 1].s > s) i--;
    const b = rastro[i], a = rastro[Math.max(0, i - 1)], k = b.s > a.s ? THREE.MathUtils.clamp((s - a.s) / (b.s - a.s), 0, 1) : 1;
    destino.x = a.x + (b.x - a.x) * k; destino.z = a.z + (b.z - a.z) * k; return destino;
  }

  // --- Les invités -------------------------------------------------------------------------
  // modo : 'espera' (il attend à sa place dans la cour), 'saludo' (le héros l'aborde), 'unirse' (il rejoint la file),
  // 'fila' (il suit le héros), 'asiento' (il va prendre sa place devant la fresque), 'publico' (il y est)
  const cortejo = [], sitio = { x: 0, z: 0 }, frente = { x: 0, z: 0 };
  const invitados = SITIOS.map((L, i) => {
    const E = ELENCO[i], p = new Personaje(E.modelo), V = E.modelo === 'visitante' ? vestir(p.g, E.traje) : null;
    p.g.add(sombra(0.5 * (V ? V.ancho : p.g.userData.alto / 1.75)));
    p.g.position.set(L.x, alturaSuelo(L.z), L.z); p.g.rotation.y = Math.atan2(INICIO.x - L.x, INICIO.z - L.z);
    mundo.add(p.g);
    const q = Object.assign(p, { modo: 'espera', casa: L, destino: null, parado: 0, palabra: null, r: null, rechazado: false, estorbo: null, alto: p.g.userData.alto, traje: V ? [V.camisa, V.pantalon, V.faja, V.sombrero].map((k) => k.getHexString()).join('-') : E.modelo });
    q.estorbo = ponerObstaculo({ x: L.x, z: L.z, r: 0.42 });
    return q;
  });
  const girarHacia = (q, x, z, dt, k = 8) => { let r = Math.atan2(x - q.g.position.x, z - q.g.position.z) - q.g.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); q.g.rotation.y += r * Math.min(1, dt * k); };
  // il avance vers (x, z) à la vitesse donnée ; renvoie vrai quand il y est
  function hacia(q, x, z, vel, dt) {
    const g = q.g.position, dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz), paso = vel * dt;
    if (d <= paso) { g.x = x; g.z = z; g.y = alturaSuelo(z); return true; }
    g.x += dx / d * paso; g.z += dz / d * paso; g.y = alturaSuelo(g.z); girarHacia(q, x, z, dt); q.poner('Walking'); return false;
  }
  function mover(q, dt) {
    const g = q.g.position, h = heroe.g.position;
    if (q.modo === 'espera' || q.modo === 'saludo') girarHacia(q, h.x, h.z, dt, q.modo === 'saludo' ? 8 : 2.5);   // il suit le héros des yeux
    else if (q.modo === 'unirse' || q.modo === 'fila') {
      const s = largo - (cortejo.indexOf(q) + 1) * FILA; enRastro(s, sitio);
      if (q.modo === 'unirse') { if (hacia(q, sitio.x, sitio.z, 3.6, dt) || Math.hypot(sitio.x - g.x, sitio.z - g.z) < 0.12) q.modo = 'fila'; q.parado = 0; }
      else {
        const d = Math.hypot(sitio.x - g.x, sitio.z - g.z);
        if (d > 0.004) { enRastro(s + 0.45, frente); g.x = sitio.x; g.z = sitio.z; g.y = alturaSuelo(g.z); girarHacia(q, frente.x, frente.z, dt, 10); }
        if (d > 0.6 * dt) { q.parado = 0; q.poner('Walking'); } else if ((q.parado += dt) > 0.18) { q.poner('Idle'); if (pausa) girarHacia(q, h.x, h.z, dt, 4); }
      }
    } else if (q.modo === 'asiento') {
      if (hacia(q, q.destino.x, q.destino.z, 1.9, dt)) { q.modo = 'publico'; q.poner('Idle'); libres.push(ponerObstaculo({ x: g.x, z: g.z, r: 0.42 })); }
    } else if (q.modo === 'publico') girarHacia(q, ATRIL.x, ATRIL.z, dt);
    q.avanzar(dt);
  }
  const soltarSitio = (q) => { q.estorbo?.(); q.estorbo = null; };
  const sentar = (q) => { const L = PUBLICO[sentados++]; soltarSitio(q); q.modo = 'asiento'; q.destino = { x: L.x, z: L.z }; quitarPalabra(q); };
  const unir = (q) => { soltarSitio(q); quitarPalabra(q); cortejo.push(q); q.modo = 'unirse'; };
  const quitarPalabra = (q) => { if (q.r) ui.quitarRotulo(q.r); q.r = null; q.palabra = null; q.rechazado = false; q.mitad = 0; };
  const portadores = () => invitados.filter((q) => q.palabra);

  const mandos = ui.mandos({ guia: true }); document.getElementById('mandos').style.visibility = 'hidden';
  mandos.accion.style.display = 'none';
  conectar(mandos, { accion() {}, mover: ui.quitarGuia });

  // --- Présentation : la cour et ses invités, puis le pupitre vide devant la fresque ----------
  async function presentar() {
    const tocar = () => c.saltar(); addEventListener('pointerdown', tocar); addEventListener('keydown', tocar);
    profe?.('', saltarEtapa);
    c.plano({ pos: [0, 5.6, 10.3], mira: [0, 1.2, -1.5], fov: 56 }); heroe.poner('Saluer');
    await c.espera(3.2);
    ui.consigna(A.consigna);
    await c.travelling({ pos: [0, 3.2, 5.8], mira: [0, 3.5, -6.7], fov: 50 }, 2.2);
    await c.espera(2.2);
    removeEventListener('pointerdown', tocar); removeEventListener('keydown', tocar); c.saltar(false);
    c.cortar(); soltar();
    document.getElementById('mandos').style.visibility = '';
    heroe.poner('Idle'); heroe.g.rotation.y = Math.PI; parte = 'a'; item();
  }

  // --- Une ligne du cartel : trois invités portent un mot -----------------------------------
  function item() {
    const [texto, buena, otras] = A.items[n], h = heroe.g.position;
    errores = 0; primero = true; saludado = null; fase = 'buscar'; meta.visible = false; pie();
    invitados.forEach(quitarPalabra);
    const palabras = [buena, ...otras].sort(() => Math.random() - 0.5);
    // les porteurs : au hasard parmi ceux qui attendent encore, de préférence pas tout près du héros
    const lejos = (q) => Math.hypot(q.g.position.x - h.x, q.g.position.z - h.z) > 2.2;
    const espera = invitados.filter((q) => q.modo === 'espera').sort(() => Math.random() - 0.5).sort((a, b) => lejos(b) - lejos(a));
    palabras.forEach((palabra, i) => { const q = espera[i]; q.palabra = palabra; q.r = ui.rotulo(palabra); });
    ui.frase(texto);
    profe?.(buena, saltarEtapa);
    heroe.quieto = false; pausa = false;
  }
  // Le héros aborde l'invité vers lequel il marche, en arrivant à 1 m : jamais par surprise, s'il est à l'arrêt ou s'il passe à côté
  function automatico(dir) {
    const h = heroe.g.position; let elegido = null, cerca = SALUDO;
    for (const q of portadores()) {
      const dx = q.g.position.x - h.x, dz = q.g.position.z - h.z, d = Math.hypot(dx, dz);
      if (q.rechazado) { if (d > LEJOS) q.rechazado = false; }
      else if (dir && d < cerca && q.modo === 'espera' && (dir.x * dx - dir.y * dz) / (d || 1) > 0.7) { elegido = q; cerca = d; }   // le plus proche
    }
    if (elegido) responder(elegido);
  }
  async function responder(q) {
    const [texto, buena] = A.items[n], h = heroe.g.position, g = q.g.position;
    pausa = true; heroe.quieto = true; saludado = q; q.modo = 'saludo';
    heroe.g.rotation.y = Math.atan2(g.x - h.x, g.z - h.z); heroe.poner('Saluer');
    await c.espera(1.0);
    if (q.palabra !== buena) {
      primero = false; errores++; q.rechazado = true;
      ui.frase(TXT.no, { tiembla: true }); heroe.quieto = false; heroe.poner('Idle');
      if (errores >= 2) portadores().find((o) => o.palabra === buena)?.r.el.classList.add('parpadea');
      await c.espera(1.5);
      ui.frase(texto); q.modo = 'espera'; saludado = null; pausa = false; return;
    }
    // Réussite : son, gouttes, la phrase complète ; l'invité se range derrière le héros, qui mène le cortège à l'anneau
    sonido();
    if (primero) estado.cuentas[3]++;
    pie(); ui.gotas(); ui.frase(completas[n].map((t, j) => (j === 1 ? `<b>${t}</b>` : t)).join(''));
    invitados.forEach((o) => o !== q && quitarPalabra(o));
    unir(q); saludado = null;
    await c.espera(0.4);
    fase = 'llevar'; meta.visible = true; heroe.quieto = false; heroe.poner('Idle'); pausa = false;
  }
  // Le héros est dans l'anneau avec son cortège : la caméra va à la plaque, où la ligne s'inscrit
  async function llegar() {
    pausa = true; heroe.quieto = true; heroe.poner('Idle'); meta.visible = false;
    c.girar(heroe, Math.PI, 0.25);
    await c.espera(0.5);
    c.desdeJuego(); await c.travelling(vistaPlaca(), 0.9);
    await escribir();
    n++;
    if (n === A.items.length) return acabar();
    await c.espera(1.8);
    c.cortar(); soltar(); item();
  }

  async function acabar() {
    parte = 'fin'; pausa = true; heroe.quieto = true; saludado = null; meta.visible = false;
    invitados.forEach(sentar);   // tous les invités prennent place devant la fresque
    cortejo.length = 0;
    document.getElementById('mandos').style.visibility = 'hidden';
    estado.abiertos = Math.max(estado.abiertos, 3); guardar(); pie(); profe?.('', saltarEtapa);
    // le cartel complet : les cinq lignes, lisibles dix secondes
    ui.quitarConsigna();
    if (!forzada.activa) { c.desdeJuego(); await c.travelling(vistaPlaca(), 0.9); }
    await c.espera(10);
    // puis la fête : le public applaudit, le héros lève les bras, la maîtresse arrive et montre le cartel
    invitados.forEach((q) => { if (q.modo !== 'publico') { q.g.position.set(q.destino.x, alturaSuelo(q.destino.z), q.destino.z); q.modo = 'publico'; } q.g.rotation.y = Math.atan2(ATRIL.x - q.g.position.x, ATRIL.z - q.g.position.z); q.modo = 'fiesta'; q.poner('Applaudissements_debout'); });
    heroe.g.position.set(-1.15, Y, -0.35); heroe.g.rotation.y = 0.25; heroe.poner('Victoire');
    maestra = new Personaje('maestra_muralista'); maestra.g.add(sombra(0.55)); maestra.g.position.set(1.3, alturaSuelo(-3.4), -3.4); mundo.add(maestra.g);
    ui.lluvia(true);
    c.ir(maestra, 1.3, -0.6, 2.4).then(() => { maestra.g.rotation.y = -0.75; maestra.poner('Pointer'); });
    await c.travelling(FIESTA, 1.8);
    await c.espera(6.5);
    terminar();
  }

  // --- Mode professeur : « Saltar » passe à l'étape suivante, sans compter de réussite ---
  function saltarEtapa() {
    if (parte === 'fin') return terminar();
    if (parte === 'intro') return c.saltar();
    if (pausa) return;
    if (fase === 'buscar') { const q = portadores().find((o) => o.palabra === A.items[n][1]); invitados.forEach((o) => o !== q && quitarPalabra(o)); if (q) unir(q); }   // le bon invité rejoint la file
    escritas++; pintarHoja();   // la ligne s'inscrit sans animation
    n++; if (n < A.items.length) item(); else acabar();
  }

  // --- Chaque image ------------------------------------------------------------------
  const quitar = enCuadro((dt) => {
    const dir = pausa ? null : direccion(), p = heroe.g.position;
    // dans son propre cortège, le héros se fraie un passage : il avance moins vite
    const apretado = cortejo.some((q) => q.modo === 'fila' && Math.hypot(q.g.position.x - p.x, q.g.position.z - p.z) < 0.55);
    heroe.mover(dt, dir, apretado ? 1.3 : 2.9);
    if (parte === 'a') anotar();
    for (const q of invitados) if (q.modo !== 'fiesta') mover(q, dt); else q.avanzar(dt);
    maestra?.avanzar(dt);
    if (!pausa && parte === 'a') {
      if (fase === 'buscar') automatico(dir);
      else if (Math.hypot(p.x - META.x, p.z - META.z) < META.r - 0.2) llegar();
    }
    // en cherchant : la cour entière, tous les mots lisibles ; en menant le cortège : la caméra derrière le héros, la file de dos
    if (fase === 'llevar' || parte !== 'a') seguir(dt, p); else seguir(dt, p, { fija: PATIO4 });
    for (const q of invitados) if (q.r) {   // le mot, au-dessus du chapeau
      const s = aPantalla(v.copy(q.g.position).setY(q.g.position.y + q.alto + 0.28)), m = ((q.mitad ||= q.r.el.offsetWidth / 2) + 14) * ui.medida.s;
      ui.colocarRotulo(q.r, Math.max(m, Math.min(vista.w - m, s.x)), Math.max(96 * ui.medida.s, s.y), !forzada.activa && s.visible);   // toujours entier dans l'image
    }
  });

  seguir(0, heroe.g.position, { inmediato: true });
  presentar();
  if (window.__juego) window.__juego.nivel = {
    heroe: heroe.g, mural, murales: [mural], saltar: () => c.saltar(), pasar: saltarEtapa, placa: at.P, hoja, vistas: { placa: vistaPlaca, FIESTA },
    ir: (k) => { n = k; escritas = k; pintarHoja(); item(); },   // test : aller directement à la ligne k
    trajes: () => new Set(invitados.map((q) => q.traje)).size,   // test : le nombre de tenues différentes
    ver: () => ({ parte, fase, n, pausa, errores, escritas, sentados, cortejo: cortejo.length, meta: meta.visible, maestra: !!maestra, heroe: { x: heroe.g.position.x, z: heroe.g.position.z, clip: heroe.clip },
      ayuda: invitados.find((q) => q.r?.el.classList.contains('parpadea'))?.palabra || '',
      invitados: invitados.map((q) => ({ x: q.g.position.x, z: q.g.position.z, modo: q.modo, clip: q.clip, puesto: cortejo.indexOf(q), palabra: q.palabra, buena: !!q.palabra && q.palabra === A.items[n]?.[1], rechazado: q.rechazado, alto: q.alto })) }),
  };

  return () => { quitar(); c.cortar(); soltar(); ui.lluvia(false); invitados.forEach((q) => { quitarPalabra(q); soltarSitio(q); }); document.getElementById('mandos').style.visibility = ''; libres.forEach((f) => f()); mural.quitar(); at.quitar(); patio.escena.remove(mundo); };
}
