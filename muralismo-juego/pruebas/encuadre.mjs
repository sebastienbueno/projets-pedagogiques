// Vérifie le cadrage des quatre niveaux sans navigateur : pour chaque place du héros dans la cour (tous les 50 cm)
// et chaque objectif possible, le héros et ses objectifs doivent tenir dans la partie libre de l'image.
// Niveau 2, partie A : les deux vues fixes (la fresque, les quatre places et leurs étiquettes, le héros partout dans sa bande).
// Niveau 3 : la vue fixe (les deux fresques, leurs bandeaux, les anneaux, les bancs, le héros partout dans sa bande) et le plan sur chaque mur.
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
// Repris de js/niveles/nivel4.js (à garder identiques) : les plateaux sur les bancs, l'anneau du pupitre ; même LIMITE
const BANCOS4 = [{ x: -2.8, z: 5.2 }, { x: 0, z: 5.6 }, { x: 2.8, z: 5.2 }].map((b) => ({ ...b, y: Y + 0.5 })), ARO4 = [{ x: 0, z: -0.1 }];
// Repris de js/niveles/nivel3.js, js/decorado.js et js/escena.js (à garder identiques)
const CAM3 = { y: 2.0, z: 10.0 }, BORDE3 = 9.6, ARO3 = { x: 4.65, z: -0.6, r: 1.0 }, ZONA3 = { x: 5.6, z: 1.75 }, MARGEN = 44;
const BANCOS3 = [{ x: -2.6, z: 2.5 }, { x: 0, z: 2.5 }, { x: 2.6, z: 2.5 }];
const MUROS3 = [{ x: -7.3, ancho: 3.7 * 1.0, z: -6.44 }, { x: 7.3, ancho: 3.7 * 1.038, z: PATIO.muroFondo + 0.09 }].map((m) => ({ ...m, alto: 3.7, abajo: 1.0 }));
const rad = THREE.MathUtils.degToRad, deg = THREE.MathUtils.radToDeg;
function vistaGeneral(aspecto, H, tope) {
  const D = CAM3.z - PATIO.muroFondo, t = Math.max(Math.tan(rad(13)), BORDE3 / D / aspecto);
  const eje = Math.atan((tope - CAM3.y) / D) - Math.atan(t * (1 - 2 * 96 / H));
  return { pos: [0, CAM3.y, CAM3.z], mira: [0, CAM3.y + Math.tan(eje) * D, PATIO.muroFondo], fov: 2 * deg(Math.atan(t)) };
}
function vistaMuro(m, W, H) {
  const D = CAM3.z - PATIO.muroFondo, dist = Math.hypot(m.x, D), sesgo = D / dist * 1.04, s = Math.sign(m.x);
  const P = Math.min((H - 190) / (m.alto + 0.12), (W - 3 * MARGEN - 430) / (m.ancho * sesgo));
  const wpx = m.ancho * sesgo * P, f = P * dist, ox = W / 2 - MARGEN - wpx / 2;
  const ang = Math.atan2(m.x, D) - s * Math.atan(ox / f);
  return {
    vista: { pos: [0, CAM3.y, CAM3.z], mira: [Math.sin(ang) * dist, m.abajo + m.alto / 2 + 44 / P, CAM3.z - Math.cos(ang) * dist], fov: 2 * deg(Math.atan(H / 2 / f)) },
    lado: { left: Math.round(s > 0 ? MARGEN : wpx + 2 * MARGEN), width: Math.round(W - wpx - 3 * MARGEN), top: 250 } };
}
const casos = [
  ['niveau 1 · A, pot à prendre', SITIOS.map(([x, z]) => [{ x, z }])], ['niveau 1 · A, pot porté vers les cartels', [ZONAS_CARTEL], PORTA],
  ['niveau 1 · B, outils à prendre', [OBJ]], ['niveau 1 · B, outil porté vers le mur', [PIE], PORTA],
  ['niveau 2 · B, trois plateaux à prendre', [PUESTOS]], ['niveau 2 · B, deux plateaux à prendre', [[PUESTOS[0], PUESTOS[2]]]], ['niveau 2 · B, plateau porté vers le mur', [PIE], PORTA],
  ['niveau 4, trois plateaux à prendre', [BANCOS4]], ['niveau 4, deux plateaux à prendre', [[BANCOS4[0], BANCOS4[2]]]], ['niveau 4, plateau porté vers le pupitre', [ARO4], PORTA],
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

  // Niveau 3 : la vue fixe. Le cartel de consigne tient entre les deux fresques ; un bandeau : 76 px de haut, 250 de large.
  const malos3 = [], exige3 = (ok, texto) => { if (!ok) malos3.push(texto); };
  const W = ancho / s, Hs = H / s, tope = MUROS3[0].abajo + MUROS3[0].alto + 0.12, D3 = CAM3.z - PATIO.muroFondo;
  ver(vistaGeneral(aspecto, Hs, tope));
  const cartel = Math.min(1240, W * 0.54 - 40) / 2;
  let alto3 = 0;
  for (const m of MUROS3) {
    for (const sx of [-1, 1]) {
      const arr = en(m.x + sx * m.ancho / 2, m.abajo + m.alto, m.z), aba = en(m.x + sx * m.ancho / 2, m.abajo, m.z);
      exige3(Math.abs(arr.x) < medio - 6 && arr.y < 0.97 && Math.abs(arr.x) > cartel + 12, `vue fixe : coin de fresque à ${arr.x.toFixed(0)} px (bord de l'image ${medio.toFixed(0)}, cartel ${cartel.toFixed(0)})`);
      alto3 = (arr.y - aba.y) / px;
    }
    const b = en(m.x, tope, m.z); exige3(b.y + 76 * px < 0.995 && Math.abs(b.x) + 125 < medio, `vue fixe : bandeau hors de l'image (${b.x.toFixed(0)} px, haut ${(b.y + 76 * px).toFixed(3)})`);
    const a0 = en(Math.sign(m.x) * (ARO3.x + ARO3.r), alturaSuelo(ARO3.z), ARO3.z), a1 = en(Math.sign(m.x) * ARO3.x, alturaSuelo(ARO3.z), ARO3.z + ARO3.r);
    exige3(Math.abs(a0.x) < medio - 4 && a1.y > -0.97, `vue fixe : anneau hors de l'image (${a0.x.toFixed(0)} px, ${a1.y.toFixed(2)})`);
  }
  for (const b of BANCOS3) {
    const pie = en(b.x, alturaSuelo(b.z), b.z + 0.3), rot = en(b.x, alturaSuelo(b.z) + 0.5 + 0.35 + 0.3, b.z);
    exige3(pie.y > -0.99 && Math.abs(rot.x) < medio - 110 && !(pie.x < -medio + 290 && rot.y < -0.70), `vue fixe : banc ou étiquette mal cadré (${rot.x.toFixed(0)} px, pied ${pie.y.toFixed(2)})`);
  }
  for (let x = -ZONA3.x; x <= ZONA3.x + 1e-6; x += 0.1) for (let z = -1.75; z <= ZONA3.z + 1e-6; z += 0.125) {   // le héros partout dans sa bande
    if (Math.abs(x) > BORDE3 / D3 * (CAM3.z - z) - 0.55) continue;
    const pies = en(x, alturaSuelo(z), z), cab = en(x, alturaSuelo(z) + 2.25, z);
    exige3(Math.abs(pies.x) < medio - 20 && pies.y > -0.97 && cab.y < 0.97 && !(pies.x < -medio + 250 && cab.y < -0.70), `vue fixe : héros (${x.toFixed(1)}, ${z.toFixed(2)}) mal cadré (${pies.x.toFixed(0)} px, pieds ${pies.y.toFixed(2)})`);
  }
  let alto3m = 0;
  for (const m of MUROS3) {   // le plan sur un mur : la fresque entière de son côté, le cartel de l'autre
    const Z = vistaMuro(m, W, Hs); ver(Z.vista);
    const xs = [], ys = [];
    for (const sx of [-1, 1]) for (const y of [m.abajo, m.abajo + m.alto]) { const r = en(m.x + sx * m.ancho / 2, y, m.z); xs.push(r.x + medio); ys.push(r.y); }
    const x0 = Math.min(...xs), x1 = Math.max(...xs), b = en(m.x, tope, m.z);
    exige3(x0 > 8 && x1 < W - 8 && Math.min(...ys) > -0.99 && b.y + 76 * px < 0.995 && Z.lado.width >= 430 && (m.x > 0 ? x0 > Z.lado.left + Z.lado.width + 10 : x1 < Z.lado.left - 10),
      `plan sur le mur ${m.x < 0 ? 'de gauche' : 'de droite'} : fresque de ${x0.toFixed(0)} à ${x1.toFixed(0)} px, de ${Math.min(...ys).toFixed(2)} à ${Math.max(...ys).toFixed(2)}, bandeau ${(b.y + 76 * px).toFixed(3)}, cartel ${Z.lado.left}+${Z.lado.width}`);
    alto3m = (Math.max(...ys) - Math.min(...ys)) / px;
  }
  fallos += malos3.length;
  console.log(`${nombre} · niveau 3, vue fixe et plans sur les murs : ` + (malos3.length ? `${malos3.length} défauts | ${malos3.slice(0, +process.env.DETALLE || 1).join(" ; ")}` : `tout tient (fresques : ${alto3.toFixed(0)} px de scène dans la vue fixe, ${alto3m.toFixed(0)} px dans le plan sur le mur)`));
}
process.exit(fallos ? 1 : 0);
