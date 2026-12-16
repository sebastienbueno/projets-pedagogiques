// Niveau 4 « La inauguración », de jour. La fresque entière dans la travée centrale ; devant l'arc, le pupitre (cartel.glb agrandi
// à 1,6 m), sa plaque vide. Huit invités, tous différents (js/visitantes.js), se promènent dans la cour.
// L'élève accueille les invités : pour chaque ligne du cartel, trois invités portent un mot (deux pour la dernière ligne) ;
// le héros va saluer celui qui porte le bon. Bonne réponse : l'invité va prendre place devant la fresque, la caméra va à la
// plaque, où la ligne s'inscrit. Le public grossit à chaque phrase. Mauvaise réponse : « No. Leo otra vez. », l'invité repart.
// Aide après deux erreurs : la bonne étiquette clignote. Fin : les cinq lignes lisibles dix secondes, tous les invités
// applaudissent, le héros lève les bras, la maîtresse arrive et montre le cartel ; puis l'écran final.
// La maîtresse n'est pas là pendant l'exercice : « la maestra » des phrases est celle de la fresque.
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { TXT, NIVELES } from '../datos.js';
import { patio, enCuadro, aPantalla, sombra, vista } from '../escena.js';
import { Personaje } from '../personaje.js';
import { Jugador } from '../jugador.js';
import { conectar, direccion } from '../controles.js';
import { alturaSuelo, ponerObstaculo, acotar } from '../patio.js';
import { seguir, soltar, forzada } from '../camara.js';
import { montarMurales } from '../decorado.js';
import { cine, sonido } from '../cine.js';
import { ponerAtril } from '../atril.js';
import { vestir } from '../visitantes.js';

// (mêmes valeurs dans pruebas/encuadre.mjs)
export const ATRIL = { x: 0, z: -1.15, alto: 1.6 };            // le pupitre, devant l'arc central
// La cour où les invités se promènent : chacun a son coin (quatre colonnes, deux rangées), il y va et vient sans gêner personne
export const PASEO = { x: [-3.9, -1.3, 1.3, 3.9], z: [3.5, 5.6], ancho: 1.3, fondo: 1.2 };
export const LIMITE = { x: 5.4, z: 6.9, z0: 0.3 };             // celle où le héros peut aller les saluer
export const INICIO = { x: 0, z: 1.4 };
const SALUDO = 1.15, LEJOS = 2.2;                              // on salue un invité en marchant vers lui, à 1,15 m ; un invité refusé se resalue après s'être éloigné de 2,2 m
// Les places du public, en demi-cercle autour du pupitre : quatre de chaque côté, le passage du milieu reste libre
export const PUBLICO = [20, 42, 64, 86].flatMap((a) => [-1, 1].map((s) => { const r = THREE.MathUtils.degToRad(a); return { x: s * 3.2 * Math.sin(r), z: ATRIL.z + 3.2 * Math.cos(r) }; }));
const FIESTA = { pos: [0, 3.3, 7.8], mira: [0, 1.5, -3], fov: 50 };   // le plan de fin : le public de dos, le héros, la maîtresse, le pupitre et la fresque
const azar = (a, b) => a + Math.random() * (b - a);

export function nivel4({ estado, pie, guardar, terminar, profe }) {
  const N = NIVELES[3], A = N.a, Y = alturaSuelo(3), c = cine();
  const mundo = new THREE.Group(); patio.escena.add(mundo);
  const [mural] = montarMurales(3), libres = [acotar(LIMITE)];
  const v = new THREE.Vector3(), w = new THREE.Vector3(), objetivo = [];
  let parte = 'intro', n = 0, errores = 0, pausa = true, primero = true, escritas = 0, sentados = 0, maestra = null, saludado = null;
  estado.cuentas[3] = 0; pie();

  const heroe = new Jugador(estado.heroe, INICIO.x, INICIO.z); mundo.add(heroe.g); heroe.quieto = true; heroe.g.rotation.y = 0;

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

  // --- Les invités -------------------------------------------------------------------------
  // modo : 'paseo' (il marche vers « destino »), 'pausa' (il s'arrête un instant), 'saludo' (le héros le salue),
  // 'asiento' (il va prendre sa place devant la fresque), 'publico' (il y est)
  const invitados = Array.from({ length: 8 }, (_, i) => {
    const p = new Personaje('visitante'), V = vestir(p.g, i); p.g.add(sombra(0.5 * V.ancho));
    const lado = i % 2 ? 1 : -1, k = i >> 1, fila = k >> 1, col = lado < 0 ? 1 - (k % 2) : 2 + (k % 2);   // les premiers entrés vont le plus loin
    const z = PASEO.z[fila] + (k % 2 ? 0.45 : -0.45);
    p.g.position.set(lado * (6.1 + (k % 2) * 0.6 + fila * 0.25), Y, z); p.g.rotation.y = -lado * Math.PI / 2;   // ils entrent par les côtés de la cour
    mundo.add(p.g);
    return Object.assign(p, { modo: 'paseo', col, fila, destino: { x: PASEO.x[col], z }, t: 0, vel: azar(0.95, 1.3) * (0.85 + 0.15 * V.talla / 1.75), palabra: null, r: null, rechazado: false, alto: V.talla, traje: [V.camisa, V.pantalon, V.faja, V.sombrero].map((k) => k.getHexString()).join('-') });
  });
  const libre = (q) => q.modo === 'paseo' || q.modo === 'pausa';
  // un autre point de son coin de cour, à plus d'un mètre de là où il est
  function otroDestino(q) {
    const g = q.g.position;
    for (let k = 0; k < 12; k++) {
      q.destino = { x: PASEO.x[q.col] + azar(-1, 1) * PASEO.ancho / 2, z: PASEO.z[q.fila] + azar(-1, 1) * PASEO.fondo / 2 };
      if (Math.hypot(q.destino.x - g.x, q.destino.z - g.z) > 1) return;
    }
  }
  const girarHacia = (q, x, z, dt) => { let r = Math.atan2(x - q.g.position.x, z - q.g.position.z) - q.g.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); q.g.rotation.y += r * Math.min(1, dt * 8); };
  function mover(q, dt) {
    const g = q.g.position, h = heroe.g.position;
    if (q.modo === 'paseo' || q.modo === 'asiento') {
      const dx = q.destino.x - g.x, dz = q.destino.z - g.z, d = Math.hypot(dx, dz), paso = (q.modo === 'asiento' ? 1.9 : q.vel) * dt;
      // il ne bouscule personne : devant le héros ou un autre invité, il s'arrête et choisit une autre direction
      const estorbo = q.modo === 'paseo' && (Math.hypot(h.x - g.x, h.z - g.z) < 0.95 || invitados.some((o) => o !== q && Math.hypot(o.g.position.x - g.x, o.g.position.z - g.z) < 0.7 && (o.g.position.x - g.x) * dx + (o.g.position.z - g.z) * dz > 0));
      if (estorbo) { q.modo = 'pausa'; q.t = azar(0.5, 1.2); q.poner('Idle'); otroDestino(q); }
      else if (d <= paso) {
        g.x = q.destino.x; g.z = q.destino.z; q.poner('Idle');
        if (q.modo === 'asiento') { q.modo = 'publico'; libres.push(ponerObstaculo({ x: g.x, z: g.z, r: 0.42 })); } else { q.modo = 'pausa'; q.t = azar(0.8, 2.6); }
      } else { g.x += dx / d * paso; g.z += dz / d * paso; girarHacia(q, q.destino.x, q.destino.z, dt); q.poner('Walking'); }
      g.y = alturaSuelo(g.z);
    } else if (q.modo === 'pausa') { q.t -= dt; if (q.t <= 0) { otroDestino(q); q.modo = 'paseo'; } }
    else if (q.modo === 'saludo') girarHacia(q, h.x, h.z, dt);
    else if (q.modo === 'publico') girarHacia(q, ATRIL.x, ATRIL.z, dt);
    q.avanzar(dt);
  }
  const sentar = (q) => { const L = PUBLICO[sentados++]; q.modo = 'asiento'; q.destino = { x: L.x, z: L.z }; quitarPalabra(q); };
  const quitarPalabra = (q) => { if (q.r) ui.quitarRotulo(q.r); q.r = null; q.palabra = null; q.rechazado = false; q.mitad = 0; };
  const portadores = () => invitados.filter((q) => q.palabra);

  const mandos = ui.mandos(); document.getElementById('mandos').style.visibility = 'hidden';
  mandos.accion.style.display = 'none';
  conectar(mandos, { accion() {}, mover() {} });

  // --- Présentation : les invités entrent dans la cour, puis le pupitre vide devant la fresque ----
  async function presentar() {
    const tocar = () => c.saltar(); addEventListener('pointerdown', tocar); addEventListener('keydown', tocar);
    profe?.('', saltarEtapa);
    c.plano({ pos: [0, 5.6, 10.3], mira: [0, 1.2, -1.5], fov: 56 }); heroe.poner('Saluer');
    await c.espera(3.2);
    ui.consigna(A.consigna);
    await c.travelling({ pos: [0, 2.3, 2.6], mira: [0, 2.2, -6.7], fov: 50 }, 2.2);
    await c.espera(2.2);
    removeEventListener('pointerdown', tocar); removeEventListener('keydown', tocar); c.saltar(false);
    c.cortar(); soltar();
    document.getElementById('mandos').style.visibility = '';
    heroe.poner('Idle'); parte = 'a'; item();
  }

  // --- Une ligne du cartel : trois invités portent un mot -----------------------------------
  function item() {
    const [texto, buena, otras] = A.items[n], h = heroe.g.position;
    errores = 0; primero = true; saludado = null; pie();
    invitados.forEach(quitarPalabra);
    const palabras = [buena, ...otras].sort(() => Math.random() - 0.5);
    // les porteurs : un par colonne de la cour (leurs mots ne se chevauchent pas, on ne salue pas deux invités à la fois),
    // dans les colonnes les plus éloignées du héros
    const lejos = (q) => Math.hypot(q.g.position.x - h.x, q.g.position.z - h.z);
    const columnas = PASEO.x.map((_, k) => invitados.filter((q) => libre(q) && q.col === k).sort((a, b) => lejos(b) - lejos(a))[0]).filter(Boolean).sort((a, b) => lejos(b) - lejos(a));
    const resto = invitados.filter((q) => libre(q) && !columnas.includes(q)).sort((a, b) => lejos(b) - lejos(a));
    const elegidos = [...columnas, ...resto].slice(0, palabras.length).sort(() => Math.random() - 0.5);
    palabras.forEach((palabra, i) => { const q = elegidos[i]; q.palabra = palabra; q.r = ui.rotulo(palabra); });
    ui.frase(texto);
    profe?.(buena, saltarEtapa);
    heroe.quieto = false; pausa = false;
  }
  // Le héros salue l'invité vers lequel il marche, en arrivant à 1,15 m : jamais par surprise, s'il est à l'arrêt ou s'il s'éloigne
  function automatico(dir) {
    const h = heroe.g.position; let elegido = null, cerca = SALUDO;
    for (const q of portadores()) {
      const dx = q.g.position.x - h.x, dz = q.g.position.z - h.z, d = Math.hypot(dx, dz);
      if (q.rechazado) { if (d > LEJOS) q.rechazado = false; }
      else if (dir && d < cerca && libre(q) && (dir.x * dx - dir.y * dz) / (d || 1) > 0.2) { elegido = q; cerca = d; }   // le plus proche
    }
    if (elegido) responder(elegido);
  }
  async function responder(q) {
    const [texto, buena] = A.items[n], h = heroe.g.position, g = q.g.position;
    pausa = true; heroe.quieto = true; saludado = q; q.modo = 'saludo'; q.poner('Idle');
    heroe.g.rotation.y = Math.atan2(g.x - h.x, g.z - h.z); heroe.poner('Saluer');
    await c.espera(1.2);
    if (q.palabra !== buena) {
      primero = false; errores++; q.rechazado = true;
      ui.frase(TXT.no, { tiembla: true }); heroe.quieto = false; heroe.poner('Idle');
      if (errores >= 2) portadores().find((o) => o.palabra === buena)?.r.el.classList.add('parpadea');
      await c.espera(1.5);
      ui.frase(texto); q.modo = 'pausa'; q.t = 0.3; saludado = null; pausa = false; return;
    }
    // Réussite : son, gouttes, la phrase complète ; l'invité va prendre place ; la caméra va à la plaque, où la ligne s'inscrit
    sonido();
    if (primero) estado.cuentas[3]++;
    pie(); ui.gotas(); ui.frase(completas[n].map((t, j) => (j === 1 ? `<b>${t}</b>` : t)).join(''));
    invitados.forEach((o) => o !== q && quitarPalabra(o));
    await c.espera(0.5);
    sentar(q); saludado = null; heroe.poner('Idle');
    c.desdeJuego(); await c.travelling(vistaPlaca(), 0.9);
    await escribir();
    n++;
    if (n === A.items.length) return acabar();
    await c.espera(1.8);
    c.cortar(); soltar(); item();
  }

  async function acabar() {
    parte = 'fin'; pausa = true; heroe.quieto = true; saludado = null;
    invitados.forEach((q) => { quitarPalabra(q); if (libre(q) || q.modo === 'saludo') sentar(q); });   // tous les invités viennent devant la fresque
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
    const q = portadores().find((o) => o.palabra === A.items[n][1]);
    invitados.forEach((o) => o !== q && quitarPalabra(o)); if (q) sentar(q);
    escritas++; pintarHoja();   // la ligne s'inscrit sans animation
    n++; if (n < A.items.length) item(); else acabar();
  }

  // --- Chaque image ------------------------------------------------------------------
  const quitar = enCuadro((dt) => {
    const dir = pausa ? null : direccion(), p = heroe.g.position;
    heroe.mover(dt, dir);
    for (const q of invitados) if (q.modo !== 'fiesta') mover(q, dt); else q.avanzar(dt);
    maestra?.avanzar(dt);
    if (!pausa && parte === 'a') automatico(dir);
    objetivo.length = 0;
    for (const q of saludado ? [saludado] : portadores()) objetivo.push({ x: q.g.position.x, z: q.g.position.z, y: Y + q.alto - 0.35 });
    seguir(dt, p, { incluir: objetivo, cabeza: 1.9 });
    for (const q of invitados) if (q.r) {   // le mot, au-dessus du chapeau
      const s = aPantalla(v.copy(q.g.position).setY(q.g.position.y + q.alto + 0.28)), m = ((q.mitad ||= q.r.el.offsetWidth / 2) + 14) * ui.medida.s;
      ui.colocarRotulo(q.r, Math.max(m, Math.min(vista.w - m, s.x)), Math.max(96 * ui.medida.s, s.y), !forzada.activa && s.visible);   // toujours entier dans l'image
    }
  });

  seguir(0, heroe.g.position, { inmediato: true });
  presentar();
  if (window.__juego) window.__juego.nivel = {
    heroe: heroe.g, mural, murales: [mural], saltar: () => c.saltar(), pasar: saltarEtapa, placa: at.P, hoja, vistas: { placa: vistaPlaca, FIESTA },
    ir: (k) => { n = k; escritas = k; pintarHoja(); item(); },
    trajes: () => new Set(invitados.map((q) => q.traje)).size,   // test : le nombre de tenues différentes   // test : aller directement à la ligne k
    ver: () => ({ parte, n, pausa, errores, escritas, sentados, maestra: !!maestra, heroe: { x: heroe.g.position.x, z: heroe.g.position.z, clip: heroe.clip },
      ayuda: invitados.find((q) => q.r?.el.classList.contains('parpadea'))?.palabra || '',
      invitados: invitados.map((q) => ({ x: q.g.position.x, z: q.g.position.z, modo: q.modo, clip: q.clip, col: q.col, fila: q.fila, palabra: q.palabra, buena: !!q.palabra && q.palabra === A.items[n]?.[1], rechazado: q.rechazado, alto: q.alto })) }),
  };

  return () => { quitar(); c.cortar(); soltar(); ui.lluvia(false); invitados.forEach(quitarPalabra); document.getElementById('mandos').style.visibility = ''; libres.forEach((f) => f()); mural.quitar(); at.quitar(); patio.escena.remove(mundo); };
}
