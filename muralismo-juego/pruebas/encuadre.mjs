// Vérifie le cadrage des quatre niveaux sans navigateur : pour chaque place du héros dans la cour (tous les 50 cm)
// et chaque objectif possible, le héros et ses objectifs doivent tenir dans la partie libre de l'image.
// Niveau 2, partie A : les deux vues fixes (la fresque, les quatre places et leurs étiquettes, le héros partout dans sa bande).
// Niveau 3 : la vue de la partie A (les deux fresques, leurs bandeaux à côté de la consigne, le héros partout sur sa ligne), le plan
// rapproché sur chaque mur, et la vue de la partie B (la nacelle dans tout son va-et-vient, les seaux et leurs verbes, la phrase, le héros).
// Niveau 4 : la vue du faisceau (le mur, les places des mots, le faisceau partout où il va).
// Usage : node --import ./pruebas/nodo/three.mjs pruebas/encuadre.mjs
import * as THREE from 'three';
import { encuadrar, resultado } from '../js/encuadre.js';
import { readFileSync } from 'node:fs';
import { alturaSuelo, PATIO, usarLugar, GRANDES } from '../js/patio.js';
import { BORDE, INICIO as INICIO3, HEROE_X, MIRA_B, LINEA_B, NACELLE, FRASE, VISTA_A as VISTA3A, VISTA_B as VISTA3B, vistaGeneral, vistaCerca } from '../js/niveles/vistas3.js';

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
// Repris de js/niveles/nivel4.js (à garder identiques) : les places des mots sur le mur, la vue du faisceau (VISTA), le faisceau (FOCO)
const SITIOS4 = [[-4.6, 5.6], [-1.5, 6.0], [1.8, 5.5], [5.0, 5.7], [-3.3, 3.9], [0.2, 3.6], [3.5, 3.8], [-4.9, 1.9], [-1.6, 1.8], [1.7, 2.1]];
const VISTA4 = { z: 7.5, y: 2.8, bas: -0.5, haut: 7.0, consigna: 215 }, FOCO4 = { r: 1.55, x: 6.0, y0: 0.9, y1: 6.4 };
// Niveau 3 : les vues et les mesures sont celles du jeu (js/niveles/vistas3.js), sur le grand mur ; les fresques de js/decorado.js
const OBRAS = JSON.parse(readFileSync(new URL('../assets/obras/OBRAS.json', import.meta.url))), prop = (id) => OBRAS.obras[id].proporcion_ancho_alto;
usarLugar('muro');
const MUROS3 = [[GRANDES.rivera, 'rivera_la_maestra_rural'], [GRANDES.orozco, 'orozco_la_trinchera']].map(([x, id]) => ({ x, ancho: GRANDES.alto * prop(id), z: PATIO.muroFondo + 0.09, alto: GRANDES.alto, abajo: GRANDES.abajo }));
usarLugar('patio');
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
  usarLugar('patio');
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
  usarLugar('muro');   // les niveaux 3 et 4 : devant le grand mur
  const W = ancho / s, Hs = H / s, tope = MUROS3[0].abajo + MUROS3[0].alto + 0.12;
  const esquinas = (m) => { const xs = [], ys = []; for (const sx of [-1, 1]) for (const y of [m.abajo, m.abajo + m.alto]) { const r = en(m.x + sx * m.ancho / 2, y, m.z); xs.push(r.x + medio); ys.push(r.y); } return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
  const bandeau = (m) => { const b = en(m.x, tope, m.z); return b.y + 76 * px < 0.995 && Math.abs(b.x) + 125 < medio; };
  // la vue de la partie A : la consigne au milieu (au plus 600 px de large, jusqu'à 215 px du haut avec une carte), les bandeaux à côté
  ver(vistaGeneral(aspecto, Hs, tope, VISTA3A));
  const cartel = Math.min(600, W * 0.32) / 2, bajo = 1 - 2 * 215 / Hs;
  let alto3 = 0;
  for (const m of MUROS3) {
    const e = esquinas(m), b = en(m.x, tope, m.z);
    exige3(e.x0 > 6 && e.x1 < W - 6 && e.y0 > -0.97, `partie A : fresque de ${e.x0.toFixed(0)} à ${e.x1.toFixed(0)} px, de ${e.y0.toFixed(2)} à ${e.y1.toFixed(2)} (image ${W.toFixed(0)})`);
    exige3(bandeau(m) && Math.abs(b.x) - 125 > cartel + 10, `partie A : bandeau à ${b.x.toFixed(0)} px du milieu, haut à ${(b.y + 76 * px).toFixed(2)} (consigne : ${cartel.toFixed(0)} px de chaque côté)`);
    alto3 = (e.y1 - e.y0) / px;
  }
  let heroe3 = Infinity;
  for (let x = -HEROE_X; x <= HEROE_X + 1e-6; x += 0.5) {
    const su = alturaSuelo(INICIO3.z), pie = en(x, su, INICIO3.z), cab = en(x, su + 1.9, INICIO3.z);
    exige3(pie.y > -0.99 && Math.abs(pie.x) < medio - 30 && (cab.y < bajo || Math.abs(cab.x) > cartel + 40), `partie A, héros à ${x.toFixed(1)} m : de ${pie.y.toFixed(2)} à ${cab.y.toFixed(2)}, à ${pie.x.toFixed(0)} px`);
    heroe3 = Math.min(heroe3, (cab.y - pie.y) / px);
  }
  // le plan rapproché sur un mur : la fresque entière de son côté, le cartel de l'autre
  let alto3m = 0;
  for (const m of MUROS3) {
    const Z = vistaCerca(m, W, Hs); ver(Z.vista);
    const e = esquinas(m);
    exige3(e.x0 > 8 && e.x1 < W - 8 && e.y0 > -0.99 && bandeau(m) && Z.lado.width >= 430 && (m.x > 0 ? e.x0 > Z.lado.left + Z.lado.width + 10 : e.x1 < Z.lado.left - 10),
      `plan sur le mur ${m.x < 0 ? 'de gauche' : 'de droite'} : fresque de ${e.x0.toFixed(0)} à ${e.x1.toFixed(0)} px, de ${e.y0.toFixed(2)} à ${e.y1.toFixed(2)}, cartel ${Z.lado.left}+${Z.lado.width}`);
    alto3m = (e.y1 - e.y0) / px;
  }
  // Partie B : la corniche sous la phrase de consigne (150 px), la nacelle à ses deux bouts, chaque seau et son verbe (28 px, sous le
  // seau) au-dessus de la phrase peinte, la phrase entière, le héros partout sur sa ligne (0,6 × la mire de chaque côté)
  ver(vistaGeneral(aspecto, Hs, NACELLE.cornisa, VISTA3B));
  const zN = NACELLE.z, zF = PATIO.muroFondo + 0.08, sub = (x, y, z) => { const r = en(x, y, z); return { x: r.x + medio, y: (1 - r.y) * Hs / 2 }; };   // en pixels de scène depuis le coin haut gauche
  const cor = sub(0, NACELLE.cornisa, zN);
  exige3(cor.y >= 205, `partie B : corniche à ${cor.y.toFixed(0)} px du haut`);
  const fr0 = sub(FRASE.x - FRASE.ancho / 2, FRASE.y + FRASE.alto / 2, zF), fr1 = sub(FRASE.x + FRASE.ancho / 2, FRASE.y - FRASE.alto / 2, zF);
  exige3(fr0.x > 10 && fr1.x < W - 10 && fr1.y < Hs - 10, `partie B : phrase de ${fr0.x.toFixed(0)} à ${fr1.x.toFixed(0)} px, bas à ${fr1.y.toFixed(0)} px`);
  let cubo3 = Infinity, hueco3 = Infinity;
  for (const dx of [-NACELLE.amplitud, 0, NACELLE.amplitud]) {
    const ext = [sub(dx - NACELLE.ancho / 2, NACELLE.y, zN), sub(dx + NACELLE.ancho / 2, NACELLE.y, zN)];
    exige3(ext[0].x > 10 && ext[1].x < W - 10, `partie B, nacelle à ${dx} m : de ${ext[0].x.toFixed(0)} à ${ext[1].x.toFixed(0)} px`);
    const cs = [0, 1, 2, 3, 4, 5].map((i) => {
      const x = dx + (i - 2.5) * (NACELLE.ancho - 0.5) / 5, y = NACELLE.y - 0.07 - NACELLE.cuerdas[i % 2] - NACELLE.cubo;
      const arr = sub(x, y + NACELLE.cubo, zN), aba = sub(x, y, zN);
      return { x: aba.x, arr: arr.y, aba: aba.y, rot: aba.y + 8 + 44 };
    });
    for (const c of cs) {
      exige3(c.x > 60 && c.x < W - 60 && c.rot < fr0.y - 6, `partie B, nacelle à ${dx} m : seau à ${c.x.toFixed(0)} px, son verbe jusqu'à ${c.rot.toFixed(0)} px (phrase à ${fr0.y.toFixed(0)} px)`);
      cubo3 = Math.min(cubo3, c.aba - c.arr);
    }
    // deux verbes voisins à la même hauteur : au moins 150 px entre eux (un verbe de 28 px fait 110 px de large au plus)
    for (let i = 2; i < 6; i++) hueco3 = Math.min(hueco3, cs[i].x - cs[i - 2].x);
    for (let i = 1; i < 6; i++) exige3(cs[i].x - cs[i - 1].x > 60, `partie B : seaux ${i} et ${i + 1} à ${(cs[i].x - cs[i - 1].x).toFixed(0)} px`);
  }
  exige3(hueco3 > 150, `partie B : deux verbes à la même hauteur à ${hueco3.toFixed(0)} px seulement`);
  for (let x = -MIRA_B.x * 0.6; x <= MIRA_B.x * 0.6 + 1e-6; x += 0.31) {
    const su = alturaSuelo(LINEA_B), pie = en(x, su, LINEA_B), cab = sub(x, su + 1.9, LINEA_B);
    exige3(cab.y > fr1.y - 40 || Math.abs(cab.x - (fr0.x + fr1.x) / 2) > (fr1.x - fr0.x) / 2, `partie B, héros à ${x.toFixed(1)} m : la tête (${cab.y.toFixed(0)} px) cache la phrase`);
    exige3(pie.y > -0.99 && Math.abs(pie.x) < medio - 30, `partie B, héros à ${x.toFixed(1)} m : pieds à ${pie.y.toFixed(2)}, à ${pie.x.toFixed(0)} px`);
  }
  // Niveau 4 : la vue du faisceau (vistaFoco dans nivel4.js) : le haut du mur sous la consigne, chaque place de mot et le faisceau
  // tout entier dans l'image, partout où il peut aller.
  const malos4 = [], exige4 = (ok, texto) => { if (!ok) malos4.push(texto); };
  const D4 = VISTA4.z - PATIO.muroFondo, k4 = 1 - 2 * VISTA4.consigna / Hs, alto4a = Math.atan2(VISTA4.haut - VISTA4.y, D4), bajo4 = Math.atan2(VISTA4.bas - VISTA4.y, D4);
  let a4 = bajo4, b4 = alto4a;
  for (let i = 0; i < 24; i++) { const e = (a4 + b4) / 2; if (Math.tan(alto4a - e) > k4 * Math.tan(e - bajo4)) a4 = e; else b4 = e; }
  const eje4 = (a4 + b4) / 2;
  ver({ pos: [0, VISTA4.y, VISTA4.z], mira: [0, VISTA4.y + Math.tan(eje4) * D4, PATIO.muroFondo], fov: 2 * eje4 * 0 + 2 * (eje4 - bajo4) * 180 / Math.PI });
  const zM4 = PATIO.muroFondo + 0.1;
  for (const [x, y] of SITIOS4) {
    const iz = en(x - 1.6, y + 0.47, zM4), de = en(x + 1.6, y - 0.47, zM4);   // un mot de 3,2 m au plus (« educación »)
    exige4(iz.x > -medio + 8 && de.x < medio - 8 && iz.y < k4 && de.y > -0.99, `faisceau : mot en (${x}, ${y}) de ${(iz.x + medio).toFixed(0)} à ${(de.x + medio).toFixed(0)} px, de ${de.y.toFixed(2)} à ${iz.y.toFixed(2)}`);
  }
  for (const [x, y] of [[-FOCO4.x, FOCO4.y0], [FOCO4.x, FOCO4.y1], [-FOCO4.x, FOCO4.y1], [FOCO4.x, FOCO4.y0]]) {
    const c = en(x, y, zM4), r = (en(x + FOCO4.r, y, zM4).x - c.x);
    exige4(Math.abs(c.x) < medio && c.y > -1 && c.y < 1, `faisceau en (${x}, ${y}) : centre à ${(c.x + medio).toFixed(0)} px, ${c.y.toFixed(2)}`);
  }
  const alto4 = (en(0, 6.4, zM4).y - en(0, 0.9, zM4).y) / px;
  fallos += malos4.length;
  console.log(`${nombre} · niveau 4, vue du faisceau : ` + (malos4.length ? `${malos4.length} défauts | ${malos4.slice(0, +process.env.DETALLE || 1).join(" ; ")}` : `tout tient (le mur, de 0,9 à 6,4 m : ${alto4.toFixed(0)} px de scène)`));
  fallos += malos3.length;
  console.log(`${nombre} · niveau 3, parties A et B, plans sur les murs : ` + (malos3.length ? `${malos3.length} défauts | ${malos3.slice(0, +process.env.DETALLE || 1).join(" ; ")}` : `tout tient (fresques : ${alto3.toFixed(0)} px de scène dans la partie A, où le héros fait ${heroe3.toFixed(0)} px, ${alto3m.toFixed(0)} px dans le plan sur le mur ; seaux de ${cubo3.toFixed(0)} px dans la partie B)`));
}
process.exit(fallos ? 1 : 0);
