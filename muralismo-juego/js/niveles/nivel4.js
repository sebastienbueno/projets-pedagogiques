// Niveau 4 « La inauguración » : en plein jour, devant le grand mur et la fresque restaurée (6,3 m de haut, js/decorado.js).
// Le décor, fait des modèles fournis : le public debout derrière trois rangs de bancs (banco.glb), en profondeur ; à droite de
// la fresque, le pupitre (cartel.glb agrandi) et sa plaque vide, l'héroïne et la maîtresse ; à gauche, l'échafaudage et
// l'échelle rangés contre le mur.
// Ouverture : « Hoy es la inauguración. Presento el mural restaurado al público. » ; l'héroïne va au pupitre.
// Le geste du niveau : la loupe. Pour chaque ligne du cartel, toutes les réponses possibles sont écrites en grand sur la fresque,
// chacune à côté de ce qu'elle désigne (« libro » près du livre, « enseña » près de la maîtresse, « protege » et « la guerra »
// près du soldat, « la educación » près des élèves). La manette promène une loupe ronde qui montre la fresque agrandie ; l'élève
// garde la loupe sur la bonne réponse (le bord de la loupe se remplit en 2,5 s) : le public applaudit et la ligne s'inscrit sur
// la plaque. Mauvaise réponse : « No. Leo otra vez. ». Aide après deux erreurs : la bonne réponse clignote.
// À chaque question, la loupe repart du mur nu à droite de la fresque : rien n'est choisi tant que l'élève ne l'a pas amenée.
// Entre les lignes du cartel, trois lieux à chercher (« BUSCO el lugar con la lupa. » ; « El soldado está a la izquierda. »…) :
// l'élève amène la loupe sur la partie de la fresque et l'y laisse immobile ; un cadre entoure alors les personnages (comme au
// niveau 2). Aide après deux erreurs : le cadre de la bonne partie clignote.
// Démonstration au début : « Muevo la lupa con la palanca. Miro el mural y elijo la palabra correcta. »
// Fin : le cartel complet lisible dix secondes ; le public applaudit, l'héroïne lève les bras, la maîtresse montre le cartel.
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { TXT, NIVELES } from '../datos.js';
import { patio, enCuadro, sombra, vista, aPantalla, desdePantalla } from '../escena.js';
import { Personaje } from '../personaje.js';
import { Jugador } from '../jugador.js';
import { conectar, direccion, punteroRaton } from '../controles.js';
import { alturaSuelo, PATIO } from '../patio.js';
import { soltar } from '../camara.js';
import { montarMurales } from '../decorado.js';
import { cine, sonido } from '../cine.js';
import { efecto } from '../sonido.js';
import { crear } from '../cargador.js';
import { ponerAtril } from '../atril.js';
import { vestir, ELENCO } from '../visitantes.js';

import { ATRIL, HEROINA, MAESTRA, PUBLICO, BANCOS, RANGADOS, LUPA, DETALLES, NEUTROS, APERTURA, FIESTA, vistaLupa } from './vistas4.js';

export function nivel4({ estado, pie, guardar, terminar, profe }) {
  const N = NIVELES[3], A = N.a, L = A.lugares, c = cine();
  const ZONAS = NIVELES[2].a.zonas[0], MARCOS = NIVELES[1].a.marcos, SITIOS = NIVELES[1].a.lugares;   // les parties de la fresque (niveau 3), les cadres (niveau 2)
  const mundo = new THREE.Group(); patio.escena.add(mundo);
  const [mural] = montarMurales(3);
  const zMuro = PATIO.muroFondo, v = new THREE.Vector3(), w = new THREE.Vector3();
  let parte = 'intro', n = 0, errores = 0, pausa = true, primero = true, escritas = 0, guia = null, progreso = 0, ayuda = null, reloj = 0, verLupa = false;
  let calma = 0, rechazo = null, ayudaZona = null, marcada = null;   // calma : temps depuis le dernier geste de la manette ; rechazo : la partie refusée
  const paso = () => A.orden[n] || [];
  estado.cuentas[3] = 0; pie();

  const heroe = new Jugador(estado.heroe, 5.2, 7.0); mundo.add(heroe.g); heroe.quieto = true; heroe.g.rotation.y = Math.PI;

  // --- Le décor : bancs, échafaudage, échelle -------------------------------------------------
  for (const b of BANCOS) { const g = crear('banco', 0.5); g.position.set(b.x, alturaSuelo(b.z), b.z); g.add(sombra(0.55)); mundo.add(g); }
  for (const [nombre, x, z, alto, giro] of RANGADOS) { const g = crear(nombre, alto); g.position.set(x, alturaSuelo(z), z); g.rotation.y = giro; g.add(sombra(0.6)); mundo.add(g); }

  // --- Le pupitre et sa feuille, où les lignes s'inscrivent ----------------------------------------
  const at = ponerAtril(mundo, ATRIL.x, alturaSuelo(ATRIL.z), ATRIL.z, ATRIL.alto), hoja = at.hoja;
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
    efecto('escribir');
    escritas++; let t = 0;
    const q = c.cada((dt) => { t += dt; const k = c.rapido ? 1 : Math.min(1, t / 0.8); pintarHoja(k); if (k >= 1) { q(); fin(); } });
  });
  const vistaPlaca = () => at.vista(patio.camara.aspect, vista.h / ui.medida.s);
  const vistaJuego = () => vistaLupa(vista.h / ui.medida.s, zMuro);

  // --- Les réponses, écrites sur la fresque près de ce qu'elles désignent --------------------------
  // un point de la fresque (u, v) dans le patio
  const enMuro = (u, vv, p = new THREE.Vector3()) => p.set(mural.x + (u - 0.5) * mural.ancho, mural.abajo + (1 - vv) * mural.alto, zMuro + 0.12);
  // pour chaque ligne, une fois pour toutes : où va chaque mot (les mots sans détail, aux endroits neutres, au hasard)
  const reparto = A.items.map(([, buena, otras]) => {
    const lista = [buena, ...otras], k = lista.filter((p) => !DETALLES[p]).length;
    const neutros = NEUTROS.slice(0, k).sort(() => Math.random() - 0.5);
    return lista.map((palabra) => ({ palabra, uv: DETALLES[palabra] || neutros.pop() }));
  });
  let palabras = [];
  function ponerPalabras(k) {
    quitarPalabras();
    palabras = reparto[k].map(({ palabra, uv }) => {
      const p = enMuro(uv[0], uv[1]), arriba = uv[3] > 0;   // l'étiquette posée sur son point d'attache, ou pendue dessous
      const e = p.clone(); e.x += uv[2]; e.y += uv[3];
      const r = ui.rotulo(palabra); r.el.classList.add('respuesta'); if (!arriba) r.el.classList.add('abajo');
      const t = ui.tallo();
      return { palabra, p, e, r, t, arriba, rechazada: false };
    });
  }
  function quitarPalabras() { palabras.forEach((o) => { ui.quitarRotulo(o.r); o.t.remove(); }); palabras = []; }

  // --- La loupe : un disque de la page, au-dessus du rendu 3D, qui montre la fresque agrandie ----------------
  const lupa = new THREE.Vector3(0, 3.6, zMuro + 0.12);   // le point de la fresque sous le centre de la loupe
  const lente = document.createElement('canvas'); lente.className = 'lupa';
  const MARGEN = 0.42;   // place autour du disque, pour le manche
  document.getElementById('etiquetas').prepend(lente);   // sous les étiquettes : les réponses restent lisibles
  const fuenteImagen = () => mural.hoja || mural.imagen || null;
  function pintarLupa() {
    lente.style.display = verLupa ? '' : 'none'; if (!verLupa) return;
    const s = ui.medida.s, D = LUPA.d, T = Math.round(D * (1 + MARGEN)), dpr = Math.min(2, devicePixelRatio || 1), R = Math.round(T * s * dpr);
    if (lente.width !== R) { lente.width = lente.height = R; lente.style.width = lente.style.height = T + 'px'; }
    const q = aPantalla(lupa), q2 = aPantalla(w.copy(lupa).setX(lupa.x + 1));
    const pxm = Math.hypot(q2.x - q.x, q2.y - q.y) / s;   // px de scène par mètre, sur le mur
    const cx = q.x / s, cy = q.y / s;
    lente.style.transform = `translate(${(cx - D / 2).toFixed(1)}px,${(cy - D / 2).toFixed(1)}px)`;
    const k = lente.getContext('2d'), e = s * dpr; k.setTransform(e, 0, 0, e, 0, 0); k.clearRect(0, 0, T, T);
    const r = D / 2, o = r;   // le centre du disque, dans le canvas
    // le manche, en bas à droite (une barre sombre et son ombre décalée)
    k.save(); k.translate(o, o); k.rotate(-Math.PI / 4);
    k.fillStyle = '#D9962B'; k.fillRect(-15 + 7, r + 2 + 7, 30, D * MARGEN * 1.15);
    k.fillStyle = '#261D18'; k.fillRect(-15, r + 2, 30, D * MARGEN * 1.15);
    k.restore();
    // ombre décalée du disque, nette
    k.fillStyle = '#D9962B'; k.beginPath(); k.arc(o + 8, o + 8, r, 0, 7); k.fill();
    // la fresque agrandie
    k.save(); k.beginPath(); k.arc(o, o, r - 8, 0, 7); k.clip();
    k.fillStyle = '#EFE6D0'; k.fillRect(0, 0, D, D);
    const rm = r / (pxm * LUPA.zoom);   // le rayon montré, en mètres de mur
    const f = uv(lupa), ru = rm / mural.ancho, rv = rm / mural.alto;   // hors de la fresque : le mur nu
    const img = fuenteImagen();
    for (const src of [img, mural.trazos]) {
      if (!src || f.u - ru > 1 || f.u + ru < 0) continue;   // la loupe tout entière sur le mur nu
      const W = src.naturalWidth || src.width, H = src.naturalHeight || src.height;
      k.drawImage(src, (f.u - ru) * W, (f.v - rv) * H, 2 * ru * W, 2 * rv * H, o - r, o - r, D, D);
    }
    k.restore();
    // le bord : sombre, avec un filet clair ; l'arc ocre qui se remplit pendant qu'on garde la loupe sur une réponse
    k.lineWidth = 12; k.strokeStyle = '#261D18'; k.beginPath(); k.arc(o, o, r - 5, 0, 7); k.stroke();
    k.lineWidth = 3; k.strokeStyle = '#FBF6E6'; k.beginPath(); k.arc(o, o, r - 12, 0, 7); k.stroke();
    if (progreso > 0.01) { k.lineWidth = 12; k.strokeStyle = '#D9962B'; k.beginPath(); k.arc(o, o, r - 5, -Math.PI / 2, -Math.PI / 2 + Math.min(1, progreso) * Math.PI * 2); k.stroke(); }
  }
  // le point du mur sous la loupe, en fractions de la fresque (hors d'elle : moins de 0 ou plus de 1), et la partie où il est
  function uv(p) { return { u: (p.x - mural.x) / mural.ancho + 0.5, v: 1 - (p.y - mural.abajo) / mural.alto }; }
  function zonaEn(p) {
    const { u, v: vv } = uv(p);
    for (const [k, [x0, y0, x1, y1]] of Object.entries(ZONAS)) if (u >= x0 && u <= x1 && vv >= y0 && vv <= y1) return k;
    return null;
  }
  function marcar(nombre, rects) { if (marcada === nombre) return; marcada = nombre; mural.marcar(nombre, rects); }
  // la réponse sous la loupe : la plus proche, si la loupe est sur son détail ou sur son étiquette
  function bajoLupa() {
    let mejor = null, d0 = LUPA.prise;
    const q = aPantalla(lupa), s = ui.medida.s;
    for (const o of palabras) {
      const d = Math.hypot(lupa.x - o.p.x, lupa.y - o.p.y);
      if (d < d0) { d0 = d; mejor = o; continue; }
      const b = o.r.el.firstChild.getBoundingClientRect(), m = 12 * s;
      if (!mejor && q.x > b.left - m && q.x < b.right + m && q.y > b.top - m && q.y < b.bottom + m) mejor = o;
    }
    return mejor;
  }

  // --- Le public -----------------------------------------------------------------------------
  const invitados = PUBLICO.map((L, i) => {
    const E = ELENCO[i], p = new Personaje(E.modelo), V = E.modelo === 'visitante' ? vestir(p.g, E.traje) : null;
    p.g.add(sombra(0.5 * (V ? V.ancho : p.g.userData.alto / 1.75)));
    p.g.position.set(L.x, alturaSuelo(L.z), L.z); p.g.rotation.y = Math.atan2(-L.x * 0.4, zMuro - L.z); p.poner('Idle');
    mundo.add(p.g);
    return Object.assign(p, { sitio: L, aplauso: 0, traje: V ? [V.camisa, V.pantalon, V.faja, V.sombrero].map((k) => k.getHexString()).join('-') : E.modelo });
  });
  const girarHacia = (q, x, z, dt, k = 6) => { let r = Math.atan2(x - q.g.position.x, z - q.g.position.z) - q.g.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); q.g.rotation.y += r * Math.min(1, dt * k); };
  const aplaudir = (s = 2.4) => (efecto('aplausos'), invitados).forEach((q) => { q.aplauso = s; q.poner('Applaudissements_debout'); });
  const maestra = new Personaje('maestra_muralista'); maestra.g.add(sombra(0.55));
  maestra.g.position.set(MAESTRA.x, alturaSuelo(MAESTRA.z), MAESTRA.z); maestra.g.rotation.y = -0.5; maestra.poner('Idle'); mundo.add(maestra.g);

  const mandos = ui.mandos({ guia: true }); document.getElementById('mandos').style.visibility = 'hidden';
  mandos.accion.style.display = 'none';
  conectar(mandos, { accion() {}, mover: ui.quitarGuia, raton: true });

  // la loupe reste sur la fresque ou sur le mur nu à côté d'elle
  const limitar = (p) => { const mx = mural.ancho / 2 + LUPA.fuera; p.x = Math.max(mural.x - mx, Math.min(mural.x + mx, p.x)); p.y = Math.max(mural.abajo + LUPA.suelo, Math.min(mural.abajo + mural.alto - LUPA.techo, p.y)); return p; };
  const REPOSO = { x: mural.x + mural.ancho / 2 + LUPA.fuera, y: mural.abajo + mural.alto * 0.5 };   // le départ de la loupe à chaque question
  const irLupa = (x0, y0) => new Promise((fin) => { const { x, y } = limitar({ x: x0, y: y0 }); guia = new THREE.Vector2(x, y); const q = c.cada(() => { if (c.rapido) lupa.set(x, y, lupa.z); if (Math.hypot(lupa.x - x, lupa.y - y) < 0.05) { q(); fin(); } }); });

  // --- Ouverture : le public attend, l'héroïne va au pupitre ; puis la démonstration ----------------------
  async function presentar() {
    const tocar = () => c.saltar(); addEventListener('pointerdown', tocar); addEventListener('keydown', tocar);
    profe?.('', saltarEtapa);
    c.plano(APERTURA);
    ui.frase(A.apertura);
    const llegada = c.ir(heroe, HEROINA.x, HEROINA.z, 2.2, 'Walking');
    await Promise.all([llegada, c.espera(5.5)]); c.girar(heroe, Math.PI, 0.4);
    await c.travelling(vistaJuego(), 2.0);
    ui.consigna(A.consigna);
    await c.espera(1.6);
    // la démonstration : la loupe apparaît et passe sur chaque réponse de la première ligne
    ponerPalabras(0);
    ui.frase(A.demo);
    document.getElementById('mandos').style.visibility = '';
    lupa.set(REPOSO.x, REPOSO.y, lupa.z); verLupa = true;
    for (const o of [...palabras].sort((a, b) => b.p.x - a.p.x)) { await irLupa(o.p.x, o.p.y); await c.espera(0.9); }
    await irLupa(REPOSO.x, REPOSO.y);
    removeEventListener('pointerdown', tocar); removeEventListener('keydown', tocar); c.saltar(false);
    guia = null; parte = 'a'; item();
  }

  // --- Une question : une ligne du cartel, ou un lieu à chercher ------------------------------------
  async function item() {
    const [tipo, i] = paso();
    errores = 0; primero = true; progreso = 0; ayuda = null; ayudaZona = null; rechazo = null; marcar(null); pie();
    if (tipo === 'cartel') {
      const [texto, buena] = A.items[i];
      if (!palabras.length || palabras[0].palabra !== reparto[i][0].palabra) ponerPalabras(i);
      ui.consigna(A.consigna, { pregunta: texto }); profe?.(buena, saltarEtapa);
    } else {
      const [texto, sitio] = L.items[i];
      quitarPalabras();
      ui.consigna(L.consigna, { pregunta: texto }); profe?.(SITIOS[sitio], saltarEtapa);
    }
    // la loupe repart du mur nu, à droite de la fresque : elle y glisse si elle est à l'écran, sinon elle y est posée
    if (verLupa) { pausa = true; await irLupa(REPOSO.x, REPOSO.y); guia = null; } else lupa.set(REPOSO.x, REPOSO.y, lupa.z);
    verLupa = true; progreso = 0;
    pausa = false;
  }
  async function elegirLugar(zona) {
    const [texto, sitio, marco] = L.items[paso()[1]];
    pausa = true; progreso = 0;
    if (zona !== sitio) {
      primero = false; errores++; rechazo = zona;
      ui.frase(TXT.no, { tiembla: true });
      if (errores >= 2) ayudaZona = sitio;
      await c.espera(1.4);
      ui.consigna(L.consigna, { pregunta: texto }); pausa = false; return;
    }
    // Réussite : le cadre entoure les personnages, le public applaudit, la phrase avec le lieu en gras
    sonido(); ayudaZona = null; marcar(marco, MARCOS[marco]); verLupa = false;   // la loupe s'efface : le cadre se voit en entier
    if (primero) estado.cuentas[3]++;
    pie(); ui.gotas(); aplaudir(); heroe.poner('Saluer');
    ui.frase(texto.replace(SITIOS[sitio], `<b>${SITIOS[sitio]}</b>`));
    await c.espera(2.6);
    marcar(null); heroe.poner('Idle');
    if (++n === A.orden.length) return acabar();
    item();
  }
  async function elegir(o) {
    const [texto, buena] = A.items[paso()[1]];
    pausa = true; progreso = 0;
    if (o.palabra !== buena) {
      primero = false; errores++; o.rechazada = true;
      ui.frase(TXT.no, { tiembla: true });
      if (errores >= 2) ayuda = palabras.find((p) => p.palabra === buena);
      await c.espera(1.4);
      ui.consigna(A.consigna, { pregunta: texto }); pausa = false; return;
    }
    // Réussite : le public applaudit, la phrase complète ; la caméra va à la plaque, où la ligne s'inscrit
    sonido(); ayuda = null; o.elegida = true;
    if (primero) estado.cuentas[3]++;
    pie(); ui.gotas(); aplaudir(); heroe.poner('Saluer');
    ui.frase(completas[paso()[1]].map((t, j) => (j === 1 ? `<b>${t}</b>` : t)).join(''));
    await c.espera(1.6);
    verLupa = false; quitarPalabras();
    c.desdeJuego(); await c.travelling(vistaPlaca(), 0.9);
    await escribir();
    await c.espera(1.0);
    heroe.poner('Idle'); c.girar(heroe, Math.PI, 0.3);
    if (++n === A.orden.length) return acabar();
    await c.travelling(vistaJuego(), 0.9);
    item();
  }

  async function acabar() {
    parte = 'fin'; pausa = true; ayuda = null; ayudaZona = null; verLupa = false; quitarPalabras(); marcar(null);
    document.getElementById('mandos').style.visibility = 'hidden';
    estado.abiertos = Math.max(estado.abiertos, 3); guardar(); pie(); profe?.('', saltarEtapa);
    // le cartel complet : les cinq lignes, lisibles dix secondes
    ui.quitarConsigna();
    c.desdeJuego(); await c.travelling(vistaPlaca(), 0.9);
    await c.espera(10);
    // puis la fête : le public applaudit, l'héroïne lève les bras, la maîtresse montre le cartel
    invitados.forEach((q) => { q.g.rotation.y = Math.atan2(ATRIL.x - q.g.position.x, ATRIL.z - q.g.position.z); q.aplauso = 1e9; q.poner('Applaudissements_debout'); }); efecto('aplausos');
    heroe.g.position.set(3.2, alturaSuelo(-1.9), -1.9); heroe.g.rotation.y = 0.2; heroe.poner('Victoire');
    ui.lluvia(true);
    c.ir(maestra, 5.9, -2.6, 2.4).then(() => { maestra.g.rotation.y = -1.9; maestra.poner('Pointer'); });
    await c.travelling(FIESTA, 1.8);
    await c.espera(6.5);
    terminar();
  }

  // --- Mode professeur : « Saltar » passe à l'étape suivante, sans compter de réussite ---
  function saltarEtapa() {
    if (parte === 'fin') return terminar();
    if (parte === 'intro') return c.saltar();
    if (pausa) return;
    if (paso()[0] === 'cartel') { escritas++; pintarHoja(); }   // la ligne s'inscrit sans animation
    if (++n < A.orden.length) item(); else acabar();
  }

  // --- Chaque image ------------------------------------------------------------------
  const quitar = enCuadro((dt) => {
    reloj += dt;
    heroe.mover(dt, null, 2.2);
    // la loupe : seule pendant la démonstration, sinon sous la manette ; toujours sur la fresque
    if (guia) { const dx = guia.x - lupa.x, dy = guia.y - lupa.y, l = Math.hypot(dx, dy), paso = 2.4 * dt; if (l <= paso) lupa.set(guia.x, guia.y, lupa.z); else { lupa.x += dx / l * paso; lupa.y += dy / l * paso; } }
    else if (!pausa) {
      calma += dt;
      const r = punteroRaton(), q = r && desdePantalla(r.x, r.y, lupa.z, w);   // la souris mène la loupe directement
      if (q && Math.hypot(q.x - lupa.x, q.y - lupa.y) > 0.01) { lupa.x = q.x; lupa.y = q.y; calma = 0; }
      const d = direccion(); if (d && d.fuerza > 0.05) { lupa.x += d.x * d.fuerza * LUPA.v * dt; lupa.y += d.y * d.fuerza * LUPA.v * dt; calma = 0; }
    }
    limitar(lupa);
    const jugando = verLupa && parte === 'a' && !pausa, tipo = paso()[0];
    // une ligne du cartel : garder la loupe sur une réponse, le bord se remplit ; une réponse refusée ne compte plus tant que la
    // loupe ne l'a pas quittée
    const o = jugando && tipo === 'cartel' ? bajoLupa() : null;
    for (const p of palabras) if (p.rechazada && p !== o) p.rechazada = false;
    // un lieu : la loupe immobile sur une partie de la fresque ; la partie refusée ne compte plus tant que la loupe ne l'a pas quittée
    const zona = jugando && tipo === 'lugar' ? zonaEn(lupa) : null;
    if (rechazo && zona !== rechazo) rechazo = null;
    if (o && !o.rechazada) { progreso += dt / LUPA.tiempo; if (progreso >= 1) elegir(o); }
    else if (zona && zona !== rechazo && calma > LUPA.calma) { progreso += dt / LUPA.tiempo; if (progreso >= 1) elegirLugar(zona); }
    else if (!pausa) progreso = Math.max(0, progreso - dt * 3);
    // l'aide d'un lieu : le cadre de la bonne partie clignote
    if (ayudaZona) { const on = Math.floor(reloj / 0.35) % 2 === 0; marcar(on ? 'ayuda' : null, on ? [ZONAS[ayudaZona]] : undefined); }
    // les étiquettes : reliées à leur détail par un trait ; celle sous la loupe en ocre ; l'aide clignote
    const sobre = verLupa ? (parte === 'a' ? (pausa ? palabras.find((p) => p.elegida) : o) : bajoLupa()) : null;
    for (const p of palabras) {
      const a = aPantalla(v.copy(p.p)), b = aPantalla(w.copy(p.e)), ver = verLupa && !a.fuera;
      ui.colocarRotulo(p.r, b.x, b.y, ver);
      ui.colocarTallo(p.t, a.x, a.y, b.x, b.y, ver);
      p.r.el.classList.toggle('visto', p === sobre);
      p.r.el.classList.toggle('parpadea', p === ayuda);
    }
    pintarLupa();
    // le public regarde la fresque ; il applaudit un moment après chaque ligne
    for (const q of invitados) {
      if (q.aplauso > 0 && (q.aplauso -= dt) <= 0) q.poner('Idle');
      if (q.aplauso < 1e8) girarHacia(q, q.sitio.x * 0.6, zMuro, dt, 3);
      q.avanzar(dt);
    }
    maestra.avanzar(dt);
  });

  presentar();
  if (window.__juego) window.__juego.nivel = {
    heroe: heroe.g, mural, murales: [mural], saltar: () => c.saltar(), pasar: saltarEtapa, placa: at.P, hoja, lente, vistas: { placa: vistaPlaca, lupa: vistaJuego, FIESTA },
    apuntar: (x, y) => { lupa.x = x; lupa.y = y; },
    ir: (k) => { n = A.orden.findIndex(([t, i]) => t === 'cartel' && i === k); escritas = k; pintarHoja(); item(); },   // test : aller directement à la ligne k du cartel
    reposo: REPOSO, zonas: ZONAS,
    trajes: () => new Set(invitados.map((q) => q.traje)).size,   // test : le nombre de tenues différentes
    ver: () => ({
      parte, n, pausa, errores, escritas, progreso, demo: !!guia, maestra: maestra.clip, lupa: { x: lupa.x, y: lupa.y, z: lupa.z, visible: verLupa },
      tipo: paso()[0] || '', linea: paso()[0] === 'cartel' ? paso()[1] : -1, lugar: paso()[0] === 'lugar' ? L.items[paso()[1]][1] : '', zona: zonaEn(lupa), marco: marcada,
      ayuda: ayuda?.palabra || ayudaZona || '', heroe: { x: heroe.g.position.x, z: heroe.g.position.z, clip: heroe.clip }, bancos: BANCOS.length,
      palabras: palabras.map((o) => ({ palabra: o.palabra, buena: paso()[0] === 'cartel' && o.palabra === A.items[paso()[1]][1], x: o.p.x, y: o.p.y, ex: o.e.x, ey: o.e.y })),
      invitados: invitados.map((q) => ({ x: q.g.position.x, z: q.g.position.z, clip: q.clip, alto: q.g.userData.alto })),
    }),
  };

  return () => {
    quitar(); c.cortar(); soltar(); ui.lluvia(false); quitarPalabras(); lente.remove();
    mandos.accion.style.display = ''; document.getElementById('mandos').style.visibility = '';
    mural.quitar(); at.quitar(); patio.escena.remove(mundo);
  };
}
