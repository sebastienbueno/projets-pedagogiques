// Niveau 4 « La inauguración », de jour. La fresque entière dans la travée centrale ; devant l'arc, le pupitre (cartel.glb agrandi
// à 1,6 m), sa plaque vide. Huit visiteurs (ceintures teintées aux quatre pigments) entrent en marchant et s'arrêtent en demi-cercle.
// L'élève écrit le cartel : pour chaque ligne, trois plateaux de pigments étiquetés sur les bancs (deux pour la dernière) ; le héros
// prend le bon en passant et le porte au pupitre. Bonne réponse : la caméra va à la plaque, où la ligne s'inscrit.
// Le texte de la plaque est net : c'est un élément de la page glissé sous le rendu 3D (js/neto.js), comme les fresques.
// Aide après deux erreurs : la bonne étiquette clignote. Fin : les cinq lignes lisibles dix secondes, puis les visiteurs
// applaudissent, le héros lève les bras, la maîtresse arrive et montre le cartel ; puis l'écran final.
// La maîtresse n'est pas là pendant l'exercice : « la maestra » des phrases est celle de la fresque.
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { TXT, NIVELES, PIGMENTOS } from '../datos.js';
import { crear, recursos } from '../cargador.js';
import { patio, enCuadro, aPantalla, sombra, anillo, vista } from '../escena.js';
import { Personaje } from '../personaje.js';
import { Jugador } from '../jugador.js';
import { conectar, direccion } from '../controles.js';
import { alturaSuelo, ponerObstaculo, acotar } from '../patio.js';
import { seguir, soltar, forzada } from '../camara.js';
import { montarMurales } from '../decorado.js';
import { cine, sonido } from '../cine.js';
import { NETO, pegar } from '../neto.js';

// (mêmes valeurs dans pruebas/encuadre.mjs)
export const ATRIL = { x: 0, z: -1.15, alto: 1.6 };       // le pupitre, devant l'arc central
export const ARO = { x: 0, z: -0.1, r: 0.95 };            // l'anneau où l'on dépose le plateau, au pied du pupitre
export const BANCOS = [{ x: -2.8, z: 5.2 }, { x: 0, z: 5.6 }, { x: 2.8, z: 5.2 }];
export const LIMITE = { x: 5.0, z: 6.2 };
const TOMA = 1.0;
// Le demi-cercle des visiteurs, autour du pupitre : quatre de chaque côté, le passage du milieu reste libre
const PUBLICO = [25, 45, 65, 85].flatMap((a) => [-1, 1].map((s) => { const r = THREE.MathUtils.degToRad(a); return { x: s * 4.2 * Math.sin(r), z: ATRIL.z + 4.2 * Math.cos(r) }; }));
const FIESTA = { pos: [0, 3.3, 7.8], mira: [0, 1.5, -3], fov: 50 };   // le plan de fin : le public de dos, le héros, la maîtresse, le pupitre et la fresque

// Les ceintures : la texture du visiteur recopiée quatre fois, le rouge de la ceinture remplacé par un pigment. Fait une seule fois.
let fajas = null;
function tenir(g, i) {
  if (!fajas) {
    let base = null; recursos.modelos.visitante.escena.traverse((o) => { if (o.isMesh && o.material.map && !base) base = o.material; });
    const img = base.map.image, W = img.width, H = img.height;
    const k = document.createElement('canvas'); k.width = W; k.height = H;
    const x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
    const origen = x.getImageData(0, 0, W, H).data;
    fajas = { base, mats: PIGMENTOS.map((hex) => {
      const [R, G, B] = [1, 3, 5].map((j) => parseInt(hex.slice(j, j + 2), 16));
      const d = new ImageData(new Uint8ClampedArray(origen), W, H), q = d.data;
      for (let j = 0; j < q.length; j += 4) {
        const r = q[j];
        if (r > 80 && r > 1.7 * q[j + 1] && r > 1.7 * q[j + 2]) { const f = Math.min(1.3, r / 185); q[j] = R * f; q[j + 1] = G * f; q[j + 2] = B * f; }   // le rouge saturé de la ceinture, ombres gardées
      }
      const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; c2.getContext('2d').putImageData(d, 0, 0);
      const t = new THREE.CanvasTexture(c2), m = base.map;
      Object.assign(t, { flipY: m.flipY, colorSpace: m.colorSpace, wrapS: m.wrapS, wrapT: m.wrapT, channel: m.channel, anisotropy: m.anisotropy });
      const mat = base.clone(); mat.map = t; return mat;
    }) };
  }
  g.traverse((o) => { if (o.isMesh && o.material === fajas.base) o.material = fajas.mats[i % fajas.mats.length]; });
}

// La plaque du pupitre, trouvée dans sa géométrie : la grande face inclinée, tournée vers le haut et vers l'avant.
// Renvoie ses quatre coins dans le patio (haut gauche, haut droite, bas droite, bas gauche), son centre et ses axes.
function placa(g) {
  g.updateMatrixWorld(true);
  const tri = [], a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), e = new THREE.Vector3(), N = new THREE.Vector3();
  g.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index, T = idx ? idx.count : pos.count;
    for (let i = 0; i < T; i += 3) {
      const p = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i + j) : i + j).applyMatrix4(o.matrixWorld));
      const n = a.subVectors(p[1], p[0]).cross(b.subVectors(p[2], p[0])).clone(), area = n.length() / 2;
      if (area > 1e-7) tri.push({ p, n: n.normalize(), area });
    }
  });
  for (const t of tri) if (t.n.y > 0.35 && t.n.z > 0.35 && Math.abs(t.n.x) < 0.25) N.addScaledVector(t.n, t.area);
  N.normalize();
  const U = d.set(0, 1, 0).cross(N).normalize().clone(), V = e.copy(N).cross(U).normalize().clone();   // U vers la droite, V vers le haut de la plaque
  // parmi les faces de cette orientation, la plus grande surface à une même profondeur : le fond clair de la plaque
  const caras = tri.filter((t) => t.n.dot(N) > 0.985), pasos = new Map();
  for (const t of caras) { const k = Math.round(t.p[0].dot(N) / 0.003); pasos.set(k, (pasos.get(k) || 0) + t.area); }
  const k0 = [...pasos].sort((x, y) => y[1] - x[1])[0][0];
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, prof = -Infinity;
  for (const t of caras) {
    if (Math.abs(Math.round(t.p[0].dot(N) / 0.003) - k0) > 1) continue;
    for (const q of t.p) { u0 = Math.min(u0, q.dot(U)); u1 = Math.max(u1, q.dot(U)); v0 = Math.min(v0, q.dot(V)); v1 = Math.max(v1, q.dot(V)); prof = Math.max(prof, q.dot(N)); }
  }
  const mu = (u1 - u0) * 0.035, mv = (v1 - v0) * 0.05; u0 += mu; u1 -= mu; v0 += mv; v1 -= mv;   // une marge : la feuille ne déborde pas sur le cadre
  const en = (u, w) => new THREE.Vector3().addScaledVector(N, prof + 0.004).addScaledVector(U, u).addScaledVector(V, w);
  return { esquinas: [en(u0, v1), en(u1, v1), en(u1, v0), en(u0, v0)], centro: en((u0 + u1) / 2, (v0 + v1) / 2), N, V, ancho: u1 - u0, alto: v1 - v0 };
}

export function nivel4({ estado, pie, guardar, terminar, profe }) {
  const N = NIVELES[3], A = N.a, Y = alturaSuelo(3), c = cine();
  const mundo = new THREE.Group(); patio.escena.add(mundo);
  const [mural] = montarMurales(3), libres = [acotar(LIMITE)];
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  const ROTULO = { porta: 1.8, pinta: 1.15 }, CABEZA = 2.25;
  let parte = 'intro', n = 0, errores = 0, pausa = true, primero = true, pintando = null, escritas = 0, maestra = null;
  estado.cuentas[3] = 0; pie();

  const heroe = new Jugador(estado.heroe, ARO.x, ARO.z); mundo.add(heroe.g); heroe.quieto = true;

  // Le pupitre et sa plaque
  const atril = crear('cartel', ATRIL.alto); atril.position.set(ATRIL.x, Y, ATRIL.z); atril.add(sombra(0.42)); mundo.add(atril);
  libres.push(ponerObstaculo({ x: ATRIL.x, z: ATRIL.z, r: 0.4 }));
  const P = placa(atril);
  const aro = anillo(ARO.r); aro.position.set(ARO.x, alturaSuelo(ARO.z) + 0.03, ARO.z); mundo.add(aro);

  // La feuille du cartel : un canvas à la forme de la plaque, où les lignes s'inscrivent
  const hoja = document.createElement('canvas'); hoja.width = 1180; hoja.height = Math.round(1180 * P.alto / P.ancho);
  const completas = A.items.map(([texto, buena]) => { const [antes, despues] = texto.split('____'); return [antes, buena, despues]; });
  const tinta = hoja.getContext('2d'), MARCO = 9, BORDE = 46;
  const fuente = (px) => `700 ${px}px AH`;
  // la taille des lettres : la plus grande qui laisse tenir la ligne la plus longue, et cinq lignes dans la hauteur
  tinta.font = fuente(100);
  const larga = Math.max(...completas.map((l) => tinta.measureText(l.join('')).width));
  const fila = (hoja.height - 2 * BORDE) / completas.length, cuerpo = Math.floor(Math.min(fila * 0.62, 100 * (hoja.width - 2 * BORDE - 10) / larga));
  let textura = null;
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
    if (textura) textura.needsUpdate = true;
  }
  pintarHoja();
  const geo = new THREE.BufferGeometry().setFromPoints(P.esquinas);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); geo.setIndex([0, 2, 1, 0, 3, 2]);
  let feuille, neta = null;
  if (NETO) {
    // un trou transparent dans le rendu 3D, à la place exacte de la feuille, qui est dans la page, sous le canvas
    feuille = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, blending: THREE.NoBlending,
      vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }' }));
    feuille.renderOrder = -1; neta = pegar(hoja, hoja.width, hoja.height, () => P.esquinas);
  } else {
    textura = new THREE.CanvasTexture(hoja); textura.colorSpace = THREE.SRGBColorSpace; textura.anisotropy = 4;
    feuille = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: textura }));
  }
  mundo.add(feuille);
  const escribir = () => new Promise((fin) => {   // une ligne de plus, en 0,8 s
    escritas++; let t = 0;
    const q = c.cada((dt) => { t += dt; const k = c.rapido ? 1 : Math.min(1, t / 0.8); pintarHoja(k); if (k >= 1) { q(); fin(); } });
  });
  // Le plan sur la plaque : de face, la plaque sous le cartel de la phrase
  const vistaPlaca = () => {
    const H = vista.h / ui.medida.s, d = 1.55, t = Math.max(P.alto / 0.56 / 2 / d, P.ancho / 0.8 / 2 / d / patio.camara.aspect);
    const pos = P.centro.clone().addScaledVector(P.N, d), mira = P.centro.clone().addScaledVector(P.V, 2 * d * t * 92 / H);
    return { pos: pos.toArray(), mira: mira.toArray(), fov: 2 * THREE.MathUtils.radToDeg(Math.atan(t)) };
  };

  // Les visiteurs : ils entrent par les côtés de la cour
  const visitantes = PUBLICO.map((L, i) => {
    const p = new Personaje('visitante'); tenir(p.g, i >> 1); p.g.add(sombra(0.5));
    p.g.position.set(Math.sign(L.x) * 7.3, Y, L.z + 1.2 + (i >> 1) * 0.5); p.g.rotation.y = -Math.sign(L.x) * Math.PI / 2;
    mundo.add(p.g); return p;
  });
  const entrar = (p, i) => c.espera(0.25 * (i >> 1)).then(() => c.ir(p, PUBLICO[i].x, PUBLICO[i].z, 2.1, 'Walking'))
    .then(() => c.girar(p, Math.atan2(ATRIL.x - PUBLICO[i].x, ATRIL.z - PUBLICO[i].z), 0.4));

  // Les bancs, et les plateaux de pigments à porter
  for (const B of BANCOS) {
    const g = crear('banco'); g.position.set(B.x, alturaSuelo(B.z), B.z); g.add(sombra(0.75)); mundo.add(g);
    libres.push(ponerObstaculo({ x: B.x, z: B.z, r: 0.7 }));
  }
  const cubos = [], etiquetas = [], objetivo = [];
  const soltarCubo = (cubo) => { if (heroe.carga === cubo) heroe.carga = null; cubo.position.copy(cubo.userData.casa); };

  const mandos = ui.mandos(); document.getElementById('mandos').style.visibility = 'hidden';
  mandos.accion.style.display = 'none';
  conectar(mandos, { accion() {}, mover() {} });

  // --- Présentation : le public entre, puis le pupitre vide devant la fresque ---------------
  async function presentar() {
    const tocar = () => c.saltar(); addEventListener('pointerdown', tocar); addEventListener('keydown', tocar);
    profe?.('', saltarEtapa);
    c.plano({ pos: [0, 5.6, 10.3], mira: [0, 1.2, -1.5], fov: 56 }); heroe.poner('Saluer');
    await Promise.all(visitantes.map(entrar));
    for (const L of PUBLICO) libres.push(ponerObstaculo({ x: L.x, z: L.z, r: 0.4 }));
    ui.consigna(A.consigna);
    await c.travelling({ pos: [0, 2.3, 2.6], mira: [0, 2.2, -6.7], fov: 50 }, 2.2);
    await c.espera(2.2);
    removeEventListener('pointerdown', tocar); removeEventListener('keydown', tocar); c.saltar(false);
    c.cortar(); soltar();
    document.getElementById('mandos').style.visibility = '';
    heroe.poner('Idle'); parte = 'a'; item();
  }

  // --- Une ligne du cartel ---------------------------------------------------------------
  function item() {
    const [texto, buena, otras] = A.items[n];
    errores = 0; primero = true; heroe.carga = null; pintando = null; pie();
    etiquetas.splice(0).forEach((e) => ui.quitarRotulo(e.r));
    cubos.splice(0).forEach((k) => mundo.remove(k, k.userData.sombra));
    const palabras = [buena, ...otras].sort(() => Math.random() - 0.5);
    const sitios = palabras.length === 2 ? [BANCOS[0], BANCOS[2]] : BANCOS;   // deux plateaux : aux deux bouts
    palabras.forEach((palabra, i) => {
      const k = crear('pigmentos'), B = sitios[i];
      k.userData.sombra = sombra(0.36); k.userData.casa = new THREE.Vector3(B.x, alturaSuelo(B.z) + 0.5, B.z);
      k.userData.giro = 0.3; k.userData.nace = performance.now() / 1000; k.userData.palabra = palabra;
      k.position.copy(k.userData.casa); mundo.add(k, k.userData.sombra);
      etiquetas.push({ r: ui.rotulo(palabra), cubo: k }); cubos.push(k);
    });
    ui.frase(texto);
    profe?.(buena, saltarEtapa);
    heroe.quieto = false; pausa = false;
  }
  function automatico() {
    const p = heroe.g.position, cerca = (o, r) => Math.hypot(p.x - o.x, p.z - o.z) < r;
    const k = cubos.filter((q) => q !== heroe.carga && cerca(q.userData.casa, TOMA)).sort((a, b) => p.distanceTo(a.userData.casa) - p.distanceTo(b.userData.casa))[0];
    if (k) { if (heroe.carga) soltarCubo(heroe.carga); heroe.carga = k; return; }
    if (heroe.carga && cerca(ARO, ARO.r)) responder();
  }
  async function responder() {
    const cubo = heroe.carga, [texto, buena] = A.items[n], p = heroe.g.position;
    pausa = true; heroe.quieto = true; heroe.g.rotation.y = Math.atan2(ATRIL.x - p.x, ATRIL.z - p.z); heroe.poner('Kneeling');
    heroe.carga = null; pintando = cubo; cubo.position.set(p.x + 0.5, p.y, p.z - 0.15);
    await c.espera(1.2);
    if (cubo.userData.palabra !== buena) {
      primero = false; errores++; soltarCubo(cubo);
      ui.frase(TXT.no, { tiembla: true }); heroe.quieto = false; heroe.poner('Idle');
      if (errores >= 2) etiquetas.find((e) => e.cubo.userData.palabra === buena)?.r.el.classList.add('parpadea');
      await c.espera(1.6);
      ui.frase(texto); pintando = null; pausa = false; return;
    }
    // Réussite : son, gouttes, la phrase complète ; la caméra va à la plaque, où la ligne s'inscrit
    sonido();
    if (primero) estado.cuentas[3]++;
    pie(); ui.gotas(); ui.frase(completas[n].map((t, j) => (j === 1 ? `<b>${t}</b>` : t)).join(''));
    c.desdeJuego(); await c.travelling(vistaPlaca(), 0.9);
    await escribir();
    n++;
    if (n === A.items.length) return acabar();
    await c.espera(1.8);
    soltarCubo(cubo); pintando = null; heroe.poner('Idle');
    c.cortar(); soltar(); item();
  }

  async function acabar() {
    parte = 'fin'; pausa = true; heroe.quieto = true; heroe.carga = null;
    etiquetas.splice(0).forEach((e) => ui.quitarRotulo(e.r));
    document.getElementById('mandos').style.visibility = 'hidden';
    estado.abiertos = Math.max(estado.abiertos, 3); guardar(); pie(); profe?.('', saltarEtapa);
    // le cartel complet : les cinq lignes, lisibles dix secondes
    ui.quitarConsigna();
    if (!forzada.activa) { c.desdeJuego(); await c.travelling(vistaPlaca(), 0.9); }
    visitantes.forEach((p) => p.poner('Applaudissements_debout'));
    await c.espera(10);
    // puis la fête : le public applaudit, le héros lève les bras, la maîtresse arrive et montre le cartel
    cubos.splice(0).forEach((k) => mundo.remove(k, k.userData.sombra)); pintando = null; aro.visible = false;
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
    heroe.carga = null; pintando = null; escritas++; pintarHoja();   // la ligne s'inscrit sans animation
    cubos.forEach((k) => k.position.copy(k.userData.casa));
    n++; if (n < A.items.length) item(); else acabar();
  }

  // --- Chaque image ------------------------------------------------------------------
  const quitar = enCuadro((dt) => {
    const dir = pausa ? null : direccion(), p = heroe.g.position;
    heroe.mover(dt, dir);
    for (const q of visitantes) q.avanzar(dt);
    maestra?.avanzar(dt);
    if (!pausa && parte === 'a') automatico();
    objetivo.length = 0;
    if (heroe.carga || pausa) objetivo.push(ARO); else for (const k of cubos) objetivo.push(k.position);
    seguir(dt, p, { incluir: objetivo, cabeza: heroe.carga ? CABEZA : 1.7 });
    const t = performance.now() / 1000;
    for (const k of cubos) {
      const libre = heroe.carga !== k && pintando !== k, u = Math.min(1, (t - k.userData.nace) / 0.35);
      k.userData.sombra.position.set(k.position.x, alturaSuelo(k.position.z) + 0.035, k.position.z); k.userData.sombra.visible = libre && k.position.y < Y + 0.3;
      k.scale.setScalar(u < 1 ? 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2 : 1);   // le plateau apparaît en rebondissant
      k.rotation.y = k.userData.giro + (libre && !pausa && !heroe.carga ? Math.sin(t * 3 + k.position.x) * 0.25 : 0);   // celui qu'on peut prendre se balance
    }
    const cab = etiquetas.length ? aPantalla(w.copy(p).setY(p.y + 1.8)) : null, pies = cab && aPantalla(w.copy(p));
    for (const e of etiquetas) {
      // une fois le plateau pris (ou posé au pied du pupitre), seule son étiquette reste, au-dessus de la tête du héros
      const enUso = heroe.carga || pintando;
      const y = enUso === e.cubo ? p.y + (heroe.carga ? ROTULO.porta : ROTULO.pinta) : e.cubo.position.y + e.cubo.userData.alto + 0.3;
      const q = aPantalla(v.copy(enUso === e.cubo ? p : e.cubo.position).setY(y), { borde: true });
      // le héros passe devant un plateau posé : l'étiquette remonte au-dessus de sa tête, elle ne lui couvre pas le visage
      if (enUso !== e.cubo && p.z > e.cubo.position.z && Math.abs(q.x - cab.x) < 0.1 * vista.w && q.y > cab.y - 0.01 * vista.h && q.y - 0.08 * vista.h < pies.y) q.y = cab.y - 0.012 * vista.h;
      ui.colocarRotulo(e.r, q.x, q.y, !forzada.activa && (!enUso || enUso === e.cubo));
    }
  });

  seguir(0, heroe.g.position, { inmediato: true });
  presentar();
  if (window.__juego) window.__juego.nivel = {
    heroe: heroe.g, mural, murales: [mural], saltar: () => c.saltar(), placa: P, hoja, vistas: { placa: vistaPlaca, FIESTA },
    ir: (k) => { n = k; escritas = k; pintarHoja(); item(); },   // test : aller directement à la ligne k
    ver: () => ({ parte, n, pausa, errores, escritas, carga: !!heroe.carga, aro: ARO, maestra: !!maestra,
      visitantes: visitantes.map((q) => ({ x: q.g.position.x, z: q.g.position.z, clip: q.clip })),
      ayuda: etiquetas.find((e) => e.r.el.classList.contains('parpadea'))?.cubo.userData.palabra || '',
      cubos: cubos.map((k) => ({ x: k.userData.casa.x, z: k.userData.casa.z, palabra: k.userData.palabra, buena: k.userData.palabra === A.items[n]?.[1] })) }),
  };

  return () => { quitar(); c.cortar(); soltar(); ui.lluvia(false); etiquetas.forEach((e) => ui.quitarRotulo(e.r)); document.getElementById('mandos').style.visibility = ''; libres.forEach((f) => f()); mural.quitar(); neta?.quitar(); patio.escena.remove(mundo); };
}
