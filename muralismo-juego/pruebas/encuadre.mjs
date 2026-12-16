// Vérifie le cadrage des quatre niveaux sans navigateur : pour chaque place du héros dans la cour (tous les 50 cm)
// et chaque objectif possible, le héros et ses objectifs doivent tenir dans la partie libre de l'image.
// Niveau 2, partie A : les deux vues fixes (la fresque, les quatre places et leurs étiquettes, le héros partout dans sa bande).
// Niveau 3 : la vue d'ensemble (les deux fresques, leurs bandeaux, le héros), le plan rapproché sur chaque mur, et l'atelier de la
// partie B devant chaque mur (la fresque, les pots et leurs étiquettes, le pupitre, le héros).
// Niveau 4 : le héros partout dans la cour et les invités qui portent un mot, dans leurs coins de cour.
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
// Repris de js/niveles/nivel4.js (à garder identiques) : les coins de cour des invités, la zone du héros, le plus grand invité
const PASEO4 = { x: [-3.9, -1.3, 1.3, 3.9], z: [3.5, 5.6] }, LIMITE4 = { x: 5.4, z: 6.9, z0: 0.3 }, ALTO4 = 1.93;
const invitado = (c, f) => ({ x: PASEO4.x[c], z: PASEO4.z[f], y: Y + ALTO4 - 0.35 });
const TRES4 = [], DOS4 = [], UNO4 = [], SITIOS4 = [];
for (const cols of [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]]) for (let m = 0; m < 8; m++) TRES4.push(cols.map((c, i) => invitado(c, (m >> i) & 1)));
for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) for (let m = 0; m < 4; m++) DOS4.push([invitado(a, m & 1), invitado(b, m >> 1)]);
for (let c = 0; c < 4; c++) for (let f = 0; f < 2; f++) UNO4.push([invitado(c, f)]);
for (let x = -LIMITE4.x; x <= LIMITE4.x + 1e-6; x += 0.6) for (let z = LIMITE4.z0; z <= LIMITE4.z + 1e-6; z += 0.6) SITIOS4.push({ x, z });
// Repris de js/niveles/nivel3.js, js/decorado.js et js/escena.js (à garder identiques)
const CAM3 = { y: 2.0, z: 10.0 }, BORDE3 = 8.9, CERCA3 = { y: 2.2, z: 1.0 }, TALLER3 = { x: 4.6, y: 2.6, z: 6.2 }, BOTES3 = { x: [4.9, 5.8, 6.7], z: 0.3, alto: 0.45 };
const ATRIL3 = { x: 3.2, z: -0.4, alto: 1.6 }, SITIO3 = { x: 2.2, z: -0.2 }, INICIO3 = { x: 0, z: 0.4 }, PIE3 = { x: 4.6, z: -1.2 }, MARGEN = 44;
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
function vistaTaller(s, H, tope) {
  const D = TALLER3.z - PATIO.muroFondo, a = (tope - TALLER3.y) / D, b = (TALLER3.y - PATIO.sueloPatio) / (TALLER3.z - BOTES3.z);
  const f = (H - 130) / (a + b), eje = -b + (H / 2 - 40) / f;   // le pied des pots à 40 px du bas, le bas du bandeau à 90 px du haut
  return { pos: [s * TALLER3.x, TALLER3.y, TALLER3.z], mira: [s * TALLER3.x, TALLER3.y + eje * D, PATIO.muroFondo], fov: 2 * deg(Math.atan(H / 2 / f)) };
}
const casos = [
  ['niveau 1 · A, pot à prendre', SITIOS.map(([x, z]) => [{ x, z }])], ['niveau 1 · A, pot porté vers les cartels', [ZONAS_CARTEL], PORTA],
  ['niveau 1 · B, outils à prendre', [OBJ]], ['niveau 1 · B, outil porté vers le mur', [PIE], PORTA],
  ['niveau 2 · B, trois plateaux à prendre', [PUESTOS]], ['niveau 2 · B, deux plateaux à prendre', [[PUESTOS[0], PUESTOS[2]]]], ['niveau 2 · B, plateau porté vers le mur', [PIE], PORTA],
  ['niveau 4, trois invités portent un mot', TRES4, 1.9, SITIOS4], ['niveau 4, deux invités portent un mot', DOS4, 1.9, SITIOS4], ['niveau 4, le héros salue un invité', UNO4, 1.9, SITIOS4],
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
    const pie = en(Math.sign(m.x) * PIE3.x, alturaSuelo(PIE3.z), PIE3.z), cab = en(Math.sign(m.x) * PIE3.x, alturaSuelo(PIE3.z) + 1.9, PIE3.z);
    exige3(Math.abs(pie.x) < medio - 30 && pie.y > -0.97 && cab.y < 0.97, `vue d'ensemble : héros au pied du mur mal cadré (${pie.x.toFixed(0)} px)`);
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
  // l'atelier de la partie B : la fresque et son bandeau, les trois pots et leurs étiquettes, le pupitre, le héros ; la phrase de l'autre côté
  for (const m of MUROS3) {
    const lado = Math.sign(m.x), nom = lado < 0 ? 'de gauche' : 'de droite';
    ver(vistaTaller(lado, Hs, tope));
    const e = esquinas(m), frase = Math.min(900, W / 2 - 2 * MARGEN);
    exige3(e.x0 > 8 && e.x1 < W - 8 && bandeau(m), `atelier ${nom} : fresque de ${e.x0.toFixed(0)} à ${e.x1.toFixed(0)} px ou bandeau hors de l'image`);
    exige3(lado > 0 ? e.x0 > MARGEN + frase + 10 : e.x1 < W - MARGEN - frase - 10, `atelier ${nom} : la phrase recouvre la fresque (fresque de ${e.x0.toFixed(0)} à ${e.x1.toFixed(0)} px, phrase de ${frase.toFixed(0)} px)`);
    for (const x of BOTES3.x) {
      const pie = en(lado * x, alturaSuelo(BOTES3.z), BOTES3.z + 0.2), rot = en(lado * x, alturaSuelo(BOTES3.z) + BOTES3.alto + 0.14, BOTES3.z);
      exige3(pie.y > -0.97 && Math.abs(rot.x) < medio - 110, `atelier ${nom} : pot ou étiquette mal cadré (${rot.x.toFixed(0)} px, pied ${pie.y.toFixed(2)})`);
    }
    for (const [x, z, h] of [[ATRIL3.x, ATRIL3.z, ATRIL3.alto], [SITIO3.x, SITIO3.z, 1.9]]) {
      const pie = en(lado * x, alturaSuelo(z), z), cab = en(lado * x, alturaSuelo(z) + h, z);
      exige3(Math.abs(pie.x) < medio - 30 && pie.y > -0.97 && cab.y < 1 - 2 * 275 / Hs, `atelier ${nom} : pupitre ou héros mal cadré (${pie.x.toFixed(0)} px, de ${pie.y.toFixed(2)} à ${cab.y.toFixed(2)})`);
    }
  }
  fallos += malos3.length;
  console.log(`${nombre} · niveau 3, vue d'ensemble, plans sur les murs et ateliers : ` + (malos3.length ? `${malos3.length} défauts | ${malos3.slice(0, +process.env.DETALLE || 1).join(" ; ")}` : `tout tient (fresques : ${alto3.toFixed(0)} px de scène dans la vue d'ensemble, ${alto3m.toFixed(0)} px dans le plan sur le mur)`));
}
process.exit(fallos ? 1 : 0);
