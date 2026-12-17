// Vérifie le cadrage des quatre niveaux sans navigateur : pour chaque place du héros dans la cour (tous les 50 cm)
// et chaque objectif possible, le héros et ses objectifs doivent tenir dans la partie libre de l'image.
// Niveau 2, partie A : les deux vues fixes (la fresque, les quatre places et leurs étiquettes, le héros partout dans sa bande).
// Niveau 3 : la vue d'ensemble (les deux fresques, leurs bandeaux, le héros), le plan rapproché sur chaque mur, et la vue du lancer
// (par-dessus l'épaule) partout où le héros peut courir : lui, la fresque qu'il a devant lui et son bandeau, les anneaux de la partie B.
// Niveau 4 : la vue d'ensemble de la cour (les huit invités, leurs mots, le héros partout où il peut aller).
// Usage : node --import ./pruebas/nodo/three.mjs pruebas/encuadre.mjs
import * as THREE from 'three';
import { encuadrar, resultado } from '../js/encuadre.js';
import { alturaSuelo, PATIO } from '../js/patio.js';

// Repris de js/niveles/nivel1.js (à garder identiques) ; le héros reste dans LIMITE.
const LIMITE = { x: 5.0, z: 6.2 };
const SITIOS = [[0, 3.6], [-3.4, 4.4], [3.4, 4.4], [0, 5.0], [-4.4, 2.4], [4.4, 2.4]];
const ZONAS_CARTEL = [{ x: -5.6 * 0.93, z: 0.25 }, { x: 5.6 * 0.93, z: 0.25 }];
const Y = alturaSuelo(3), OBJ = [{ x: -3.7, y: Y, z: 2.2 }, { x: 0, y: Y + 0.5, z: 4.7 }, { x: 4.3, y: Y + 0.5, z: 2.1 }], PIE = [{ x: 0, z: -5.0 }];
const ZONAS = [{ x: [-7.5, 7.5], z: [-1.75, 9.6] }, { x: [-1.7, 1.7], z: [-4.0, -1.75] }, { x: [-2.7, 2.7], z: [-5.95, -4.0] }];

const PORTA = 2.25;   // haut de l'étiquette portée au-dessus de la tête (CABEZA dans nivel1.js)
// Repris de js/niveles/nivel2.js (à garder identiques)
const ANDAMIO = { x: 2.75, z: -1.35, piso: 2.0 }, ESCALA_X = ANDAMIO.x + 0.31, RADIO = 0.5;
const LUGARES = [{ x: -1.6, z: 0 }, { x: 0, z: 0 }, { x: 1.6, z: 0 }, { x: ESCALA_X, z: 0 }];
const ZONA_A = { x0: -2.8, x: 4.3, z0: -1.45, z: 0.5 };
const VISTA_A = { pos: [0.5, 2.8, 10.2], mira: [0.5, 1.45, -6.7], fov: 32 };
// Le plan sur la fresque : 850 px de scène, à gauche, la phrase à côté (estudio() dans nivel2.js) ; W, H : l'image en pixels de scène
const FRESCO = { alto: 3.4, centro: 2.75, px: 850, hueco: 44 };
const estudio = (W, H) => {
  const m = FRESCO.alto / FRESCO.px, d = 0.6 + 6.62, ancho = Math.min(860, W - FRESCO.px - 3 * FRESCO.hueco), x0 = (W - FRESCO.px - FRESCO.hueco - ancho) / 2, dx = (W / 2 - (x0 + FRESCO.px / 2)) * m;
  return { vista: { pos: [dx, FRESCO.centro, 0.6], mira: [dx, FRESCO.centro, -6.7], fov: 2 * Math.atan(m * H / 2 / d) * 180 / Math.PI }, lado: { left: x0 + FRESCO.px + FRESCO.hueco, width: ancho } };
};
const MURAL = { x: 1.7, abajo: 1.05, arriba: 4.45, z: -6.62 };   // la fresque du niveau 2 (js/mural.js)
const PUESTOS = [{ x: -3.8, z: 1.3 }, { x: 0, z: 3.8 }, { x: 4.2, z: 1.5 }];
// Repris de js/niveles/nivel4.js (à garder identiques) : les places des invités, la zone du héros, le plus grand invité, la vue d'ensemble
const SITIOS4 = [[-5.2, 1.2], [5.1, 1.4], [-2.6, 3.3], [2.8, 3.2], [5.4, 3.4], [-4.3, 5.2], [-0.3, 5.5], [4.4, 5.3]], LIMITE4 = { x: 5.8, z: 6.0, z0: -0.1 }, ALTO4 = 1.93;
const PATIO4 = { pos: [0, 5.5, 10.4], mira: [0, 0.6, 1.75], fov: 56 };
// Repris de js/niveles/nivel3.js, js/decorado.js et js/escena.js (à garder identiques)
const CAM3 = { y: 2.0, z: 10.0 }, BORDE3 = 8.9, CERCA3 = { y: 2.2, z: 1.0 }, INICIO3 = { x: 0, z: 1.2 }, MARGEN = 44;
const LIMITE3 = { x: 7.5, z: 4.4, z0: -1.7 }, LIMITE3B = { x: 3.0, z: 4.4, z0: -1.7 };
const DIANAS3 = [{ x: -1.4, y: 3.4 }, { x: 0, y: 2.55 }, { x: 1.4, y: 1.8 }], RADIO3 = 0.55, TIRO_CAM = { atras: 6.2, alto: 2.5, lado: 0.9, xMax: 6.2, cartel: 215 };
const MUROS3 = [{ x: -6.78, ancho: 3.25 * 1.0, z: -6.44 }, { x: 6.72, ancho: 3.25 * 1.038, z: PATIO.muroFondo + 0.09 }].map((m) => ({ ...m, alto: 3.25, abajo: 1.05 }));
const rad = THREE.MathUtils.degToRad, deg = THREE.MathUtils.radToDeg;
function vistaGeneral(aspecto, H, tope) {
  const D = CAM3.z - PATIO.muroFondo, t = Math.max(Math.tan(rad(13)), BORDE3 / D / aspecto);
  const eje = Math.atan((tope - CAM3.y) / D) - Math.atan(t * (1 - 2 * 96 / H));
  return { pos: [0, CAM3.y, CAM3.z], mira: [0, CAM3.y + Math.tan(eje) * D, PATIO.muroFondo], fov: 2 * deg(Math.atan(t)) };
}
function vistaCerca(m, W, H) {
  const s = Math.sign(m.x), D = CERCA3.z - m.z;
  const P = Math.min((H - 150) / (m.alto + 0.1), (W - 3 * MARGEN - 430) / m.ancho);
  const wpx = m.ancho * P, cx = m.x - s * (W / 2 - MARGEN - wpx / 2) / P;
  return {
    vista: { pos: [cx, CERCA3.y, CERCA3.z], mira: [cx, m.abajo + m.alto / 2 + 38 / P, m.z], fov: 2 * deg(Math.atan(H / 2 / (P * D))) },
    lado: { left: Math.round(s > 0 ? MARGEN : wpx + 2 * MARGEN), width: Math.round(W - wpx - 3 * MARGEN), top: 250 } };
}
function vistaTiro(h, suelo, techo, H, centro = 0.85) {
  const C = TIRO_CAM, z = Math.min(PATIO.camaraZMax, h.z + C.atras), y = suelo + C.alto, D = z - PATIO.muroFondo;
  const x = Math.max(-C.xMax, Math.min(C.xMax, h.x + C.lado));
  const pies = Math.atan2(suelo - 0.3 - y, z - h.z), alto = Math.atan2(techo - y, D), k = 1 - 2 * C.cartel / H;
  let a = pies, b = alto;
  for (let i = 0; i < 24; i++) { const e = (a + b) / 2; if (Math.tan(alto - e) > k * Math.tan(e - pies)) a = e; else b = e; }
  const eje = (a + b) / 2;
  return { pos: [x, y, z], mira: [h.x * centro, y + Math.tan(eje) * D, PATIO.muroFondo], fov: 2 * deg(eje - pies) };
}
const casos = [
  ['niveau 1 · A, pot à prendre', SITIOS.map(([x, z]) => [{ x, z }])], ['niveau 1 · A, pot porté vers les cartels', [ZONAS_CARTEL], PORTA],
  ['niveau 1 · B, outils à prendre', [OBJ]], ['niveau 1 · B, outil porté vers le mur', [PIE], PORTA],
  ['niveau 2 · B, trois plateaux à prendre', [PUESTOS]], ['niveau 2 · B, deux plateaux à prendre', [[PUESTOS[0], PUESTOS[2]]]], ['niveau 2 · B, plateau porté vers le mur', [PIE], PORTA],
];
const destino = new THREE.Vector3(), mira = new THREE.Vector3();
let fallos = 0;
for (const [aspecto, nombre] of [[16 / 10, 'tablette 16:10'], [16 / 9, 'écran 16:9']]) {
  for (const [titulo, grupos, cabeza = 1.7, solo = null] of casos) {
    let total = 0, malos = 0, anchos = 0, justos = 0, peor = null, alto = 0;
    const sitios = solo ?? ZONAS.flatMap((r) => { const l = []; for (let x = r.x[0]; x <= r.x[1] + 1e-6; x += 0.5) for (let z = r.z[0]; z <= r.z[1] + 1e-6; z += 0.5) if (Math.abs(x) <= LIMITE.x && z <= LIMITE.z) l.push({ x, z }); return l; });
    for (const g of grupos) for (const { x, z } of sitios) {
      const p = new THREE.Vector3(x, alturaSuelo(z), z), grupo = typeof g === 'function' ? g(p) : g;
      encuadrar(destino, mira, aspecto, p, grupo, { cabeza }); total++;
      if (!resultado.ok) { malos++; peor = peor || `héros (${x}, ${z}) → ${grupo.map((q) => `(${q.x}, ${q.z})`).join(' ')}`; }
      if (resultado.fov > 50) anchos++; if (resultado.ok && resultado.justo) justos++;
      alto = Math.max(alto, destino.y);
    }
    fallos += malos;
    console.log(`${nombre} · ${titulo} : ${total - malos}/${total} cadrés` + (anchos ? `, dont ${anchos} avec un angle élargi` : '') + (justos ? ` et ${justos} près du bord` : '') + `, caméra à ${alto.toFixed(1)} m au plus` + (peor ? ` | premier échec : ${peor}` : ''));
  }
}

// Niveau 2, partie A : deux vues fixes. L'image 3D occupe la fenêtre au-dessus du soubassement (170 px sur 1080) ; en coordonnées
// de cette image (−1 en bas, +1 en haut) : le cartel de consigne, sur une ligne, descend jusqu'à +0,66 au milieu (± 640 px de scène) ; la manette
// occupe le coin bas gauche (290 px de large, sous −0,70). Une étiquette de place : 210 × 100 px de scène, 14 px sous son anneau.
const cam = new THREE.PerspectiveCamera(), q = new THREE.Vector3();
for (const [ancho, alto, nombre] of [[1600, 1068, 'tablette 3:2'], [1600, 1000, 'tablette 16:10'], [1920, 1080, 'écran 16:9'], [2000, 1085, 'tablette, barres du navigateur']]) {
  const s = alto / 1080, H = alto - 162 * s, px = 2 / (H / s), aspecto = ancho / H, medio = (ancho / s) / 2;   // px : un pixel de scène en coordonnées d'image
  const ver = (V) => { cam.fov = V.fov; cam.aspect = aspecto; cam.updateProjectionMatrix(); cam.position.set(...V.pos); cam.lookAt(...V.mira); cam.updateMatrixWorld(); };
  const en = (x, y, z) => { q.set(x, y, z).project(cam); return { x: q.x * medio, y: q.y }; };   // x en pixels de scène depuis le milieu, y en coordonnées d'image
  const malos = [], exige = (ok, texto) => { if (!ok) malos.push(texto); };
  const bajoCartel = (r) => Math.abs(r.x) < 640 + 12, TECHO = 0.66;
  ver(VISTA_A);
  for (const sx of [-1, 1]) {
    const arr = en(sx * MURAL.x, MURAL.arriba, MURAL.z), aba = en(sx * MURAL.x, MURAL.abajo, MURAL.z);
    exige(arr.y < TECHO - 0.02 && Math.abs(arr.x) < medio - 20 && aba.y > -0.3, `vue de jeu : coin de la fresque (${arr.x.toFixed(0)} px, ${arr.y.toFixed(2)})`);
  }
  LUGARES.forEach((L, i) => {
    const r = en(L.x, alturaSuelo(L.z), L.z + RADIO), bajo = r.y - (14 + 100) * px, izq = r.x - 105, der = r.x + 105;
    exige(bajo > -0.99 && der < medio - 10 && izq > -medio + 10, `étiquette de la place ${i + 1} hors de l'image (${r.x.toFixed(0)} px, bas ${bajo.toFixed(2)})`);
    exige(!(izq < -medio + 290 && bajo < -0.70), `étiquette de la place ${i + 1} sous la manette`);
    if (i) { const a = en(LUGARES[i - 1].x, alturaSuelo(L.z), L.z + RADIO); exige(r.x - a.x > 216, `étiquettes ${i} et ${i + 1} trop proches (${(r.x - a.x).toFixed(0)} px)`); }
  });
  for (let x = ZONA_A.x0; x <= ZONA_A.x + 1e-6; x += 0.1) for (let z = ZONA_A.z0; z <= ZONA_A.z + 1e-6; z += 0.15) {   // le héros partout dans sa bande
    const pies = en(x, alturaSuelo(z), z), cab = en(x, alturaSuelo(z) + 1.8, z);
    exige(Math.abs(pies.x) < medio - 25 && pies.y > -0.75 && !(pies.x < -medio + 290 && pies.y < -0.70) && (cab.y < TECHO - 0.02 || !bajoCartel(cab)), `héros (${x.toFixed(1)}, ${z.toFixed(2)}) mal cadré`);
  }
  const alto2 = en(ANDAMIO.x + 0.05, alturaSuelo(3) + ANDAMIO.piso + 1.8, ANDAMIO.z + 0.2);   // le héros sur l'échafaudage
  exige(alto2.y < 0.97 && Math.abs(alto2.x) < medio - 30 && (alto2.y < TECHO - 0.02 || !bajoCartel(alto2)), `héros sur l'échafaudage : tête à (${alto2.x.toFixed(0)} px, ${alto2.y.toFixed(2)})`);
  const vistaA = en(MURAL.x, MURAL.arriba, MURAL.z).y - en(MURAL.x, MURAL.abajo, MURAL.z).y;
  const E = estudio(ancho / s, H / s); ver(E.vista);
  const arr = en(MURAL.x, MURAL.arriba, MURAL.z), aba = en(-MURAL.x, MURAL.abajo, MURAL.z);
  exige(arr.y < 0.97 && aba.y > -0.97 && aba.x > -medio + 20 && arr.x < E.lado.left - medio - 20 && E.lado.width >= 450, `plan sur la fresque : de ${aba.y.toFixed(2)} à ${arr.y.toFixed(2)}, bord droit à ${(arr.x + medio).toFixed(0)} px, cartel de ${E.lado.width.toFixed(0)} px à partir de ${E.lado.left.toFixed(0)} px`);
  fallos += malos.length;
  console.log(`${nombre} · niveau 2 · A, vues fixes : ` + (malos.length ? `${malos.length} défauts | ${malos.slice(0, +process.env.DETALLE || 1).join(" ; ")}` : `tout tient (fresque : ${(vistaA / px).toFixed(0)} px de scène dans la vue de jeu, ${((arr.y - aba.y) / px).toFixed(0)} px dans le plan rapproché)`));

  // Niveau 3. Un bandeau : 76 px de haut, 250 de large. Le cartel de consigne : au milieu dans la vue d'ensemble (une carte et la
  // consigne : jusqu'à 215 px du haut), du côté libre dans les autres vues.
  const malos3 = [], exige3 = (ok, texto) => { if (!ok) malos3.push(texto); };
  const W = ancho / s, Hs = H / s, tope = MUROS3[0].abajo + MUROS3[0].alto + 0.12;
  const esquinas = (m) => { const xs = [], ys = []; for (const sx of [-1, 1]) for (const y of [m.abajo, m.abajo + m.alto]) { const r = en(m.x + sx * m.ancho / 2, y, m.z); xs.push(r.x + medio); ys.push(r.y); } return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
  const bandeau = (m) => { const b = en(m.x, tope, m.z); return b.y + 76 * px < 0.995 && Math.abs(b.x) + 125 < medio; };
  // la vue d'ensemble
  ver(vistaGeneral(aspecto, Hs, tope));
  const cartel = Math.min(1100, W * 0.5 - 40) / 2;
  let alto3 = 0;
  for (const m of MUROS3) {
    const e = esquinas(m), dentro = m.x < 0 ? e.x1 - medio : e.x0 - medio;
    exige3(e.x0 > 6 && e.x1 < W - 6 && e.y1 < 0.97 && Math.abs(dentro) > cartel + 12, `vue d'ensemble : fresque de ${e.x0.toFixed(0)} à ${e.x1.toFixed(0)} px (image ${W.toFixed(0)}, cartel ±${cartel.toFixed(0)})`);
    exige3(bandeau(m), `vue d'ensemble : bandeau hors de l'image`);
    alto3 = (e.y1 - e.y0) / px;
  }
  const pies0 = en(INICIO3.x, alturaSuelo(INICIO3.z), INICIO3.z), cab0 = en(INICIO3.x, alturaSuelo(INICIO3.z) + 1.9, INICIO3.z);
  exige3(pies0.y > -0.97 && cab0.y < 1 - 2 * 215 / Hs, `vue d'ensemble : la tête du héros sous le cartel (${cab0.y.toFixed(2)})`);
  // le plan rapproché sur un mur : la fresque entière de son côté, le cartel de l'autre
  let alto3m = 0;
  for (const m of MUROS3) {
    const Z = vistaCerca(m, W, Hs); ver(Z.vista);
    const e = esquinas(m);
    exige3(e.x0 > 8 && e.x1 < W - 8 && e.y0 > -0.99 && bandeau(m) && Z.lado.width >= 430 && (m.x > 0 ? e.x0 > Z.lado.left + Z.lado.width + 10 : e.x1 < Z.lado.left - 10),
      `plan sur le mur ${m.x < 0 ? 'de gauche' : 'de droite'} : fresque de ${e.x0.toFixed(0)} à ${e.x1.toFixed(0)} px, de ${e.y0.toFixed(2)} à ${e.y1.toFixed(2)}, cartel ${Z.lado.left}+${Z.lado.width}`);
    alto3m = (e.y1 - e.y0) / px;
  }
  // la vue du lancer, partout où le héros court. Partie A : ses pieds et sa tête dans l'image, la tête sous la consigne ; devant un
  // arc de côté, la fresque de cet arc entière dans l'image et son bandeau sous la consigne.
  const bajo = 1 - 2 * 205 / Hs;   // le bas de la consigne (une carte et la consigne), en coordonnées d'image
  let alto3t = Infinity, heroe3t = Infinity;
  for (let x = -LIMITE3.x; x <= LIMITE3.x + 1e-6; x += 0.5) for (let z = LIMITE3.z0; z <= LIMITE3.z + 1e-6; z += 0.47) {
    const su = alturaSuelo(z); ver(vistaTiro({ x, z }, su, tope + 0.8, Hs));
    const pie = en(x, su, z), cab = en(x, su + 1.75, z);
    exige3(pie.y > -1 && cab.y < bajo && Math.abs(pie.x) < medio - 60, `lancer, héros (${x.toFixed(1)}, ${z.toFixed(1)}) : de ${pie.y.toFixed(2)} à ${cab.y.toFixed(2)}, à ${pie.x.toFixed(0)} px`);
    heroe3t = Math.min(heroe3t, (cab.y - pie.y) / px);
    const m = x < PATIO.arcos.izquierdo[1] ? MUROS3[0] : x > PATIO.arcos.derecho[0] ? MUROS3[1] : null;
    if (!m) continue;
    const e = esquinas(m), b = en(m.x, tope, m.z);
    exige3(e.x0 > 4 && e.x1 < W - 4 && e.y0 > -0.99 && b.y + 76 * px < bajo + 12 * px, `lancer, héros (${x.toFixed(1)}, ${z.toFixed(1)}) : fresque de ${e.x0.toFixed(0)} à ${e.x1.toFixed(0)} px, de ${e.y0.toFixed(2)} à ${e.y1.toFixed(2)} ; haut du bandeau ${(b.y + 76 * px).toFixed(2)} (consigne ${bajo.toFixed(2)})`);
    alto3t = Math.min(alto3t, (e.y1 - e.y0) / px);
  }
  // Partie B : les trois anneaux et leurs verbes (une étiquette : 70 px de haut, 190 de large, sous l'anneau) dans l'image, sous la consigne
  const zMedio = PATIO.muroFondo + 0.05, bajoB = 1 - 2 * 215 / Hs;
  for (let x = -LIMITE3B.x; x <= LIMITE3B.x + 1e-6; x += 0.5) for (let z = LIMITE3B.z0; z <= LIMITE3B.z + 1e-6; z += 0.47) {
    const su = alturaSuelo(z); ver(vistaTiro({ x, z }, su, DIANAS3[0].y + RADIO3 + 0.2, Hs, 0.4));
    const pie = en(x, su, z);
    exige3(pie.y > -1, `lancer B, héros (${x.toFixed(1)}, ${z.toFixed(1)}) : pieds à ${pie.y.toFixed(2)}`);
    for (const d of DIANAS3) {
      const arr = en(d.x, d.y + RADIO3, zMedio), rot = en(d.x, d.y - RADIO3 - 0.1, zMedio);
      exige3(arr.y < bajoB + 4 * px && rot.y - 70 * px > -0.9 && Math.abs(rot.x) < medio - 110, `lancer B, héros (${x.toFixed(1)}, ${z.toFixed(1)}) : anneau (${d.x}, ${d.y}) de ${(rot.y - 70 * px).toFixed(2)} à ${arr.y.toFixed(2)}, à ${rot.x.toFixed(0)} px`);
    }
  }
  // Niveau 4, la vue d'ensemble : chaque invité des pieds au haut de son mot (75 px au-dessus du chapeau), hors de la consigne
  // (une ligne : 150 px, au milieu) et de la manette (coin bas gauche) ; le héros partout dans sa cour.
  const malos4 = [], exige4 = (ok, texto) => { if (!ok) malos4.push(texto); };
  ver(PATIO4);
  let alto4 = Infinity;
  for (const [x, z] of SITIOS4) {
    const pie = en(x, alturaSuelo(z), z), rot = en(x, alturaSuelo(z) + ALTO4 + 0.28, z);
    exige4(pie.y > -0.96 && rot.y + 75 * px < (Math.abs(rot.x) < 640 + 12 ? 1 - 2 * 150 / Hs : 0.97) && Math.abs(rot.x) < medio - 70 && !(pie.x < -medio + 300 && pie.y < -0.66), `vue de la cour : invité (${x}, ${z}) de ${pie.y.toFixed(2)} à ${(rot.y + 75 * px).toFixed(2)}, à ${rot.x.toFixed(0)} px`);
    alto4 = Math.min(alto4, (en(x, alturaSuelo(z) + 1.75, z).y - pie.y) / px);
  }
  for (let x = -LIMITE4.x; x <= LIMITE4.x + 1e-6; x += 0.5) for (let z = LIMITE4.z0; z <= LIMITE4.z + 1e-6; z += 0.45) {
    const pie = en(x, alturaSuelo(z), z), cab = en(x, alturaSuelo(z) + 1.8, z);
    exige4(pie.y > -1 && cab.y < 0.99 && Math.abs(pie.x) < medio - 20, `vue de la cour : héros (${x.toFixed(1)}, ${z.toFixed(1)}) de ${pie.y.toFixed(2)} à ${cab.y.toFixed(2)}, à ${pie.x.toFixed(0)} px`);
  }
  fallos += malos4.length;
  console.log(`${nombre} · niveau 4, vue d'ensemble de la cour : ` + (malos4.length ? `${malos4.length} défauts | ${malos4.slice(0, +process.env.DETALLE || 1).join(" ; ")}` : `tout tient (un invité : ${alto4.toFixed(0)} px de scène au moins)`));
  fallos += malos3.length;
  console.log(`${nombre} · niveau 3, vue d'ensemble, plans sur les murs et vue du lancer : ` + (malos3.length ? `${malos3.length} défauts | ${malos3.slice(0, +process.env.DETALLE || 1).join(" ; ")}` : `tout tient (fresques : ${alto3.toFixed(0)} px de scène dans la vue d'ensemble, ${alto3m.toFixed(0)} px dans le plan sur le mur, ${alto3t.toFixed(0)} px au moins dans la vue du lancer, où le héros fait ${heroe3t.toFixed(0)} px au moins)`));
}
process.exit(fallos ? 1 : 0);
