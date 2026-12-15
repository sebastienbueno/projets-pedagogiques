// Vérifie le cadrage des niveaux 1 et 2 sans navigateur : pour chaque place du héros dans la cour (tous les 50 cm)
// et chaque objectif possible, le héros et ses objectifs doivent tenir dans la partie libre de l'image.
// Niveau 2, partie A : les deux vues fixes (la fresque, les quatre places et leurs étiquettes, le héros partout dans sa bande).
// Usage : node --import ./pruebas/nodo/three.mjs pruebas/encuadre.mjs
import * as THREE from 'three';
import { encuadrar, resultado } from '../js/encuadre.js';
import { alturaSuelo } from '../js/patio.js';

// Repris de js/niveles/nivel1.js (à garder identiques) ; le héros reste dans LIMITE.
const LIMITE = { x: 5.0, z: 6.2 };
const SITIOS = [[0, 3.6], [-3.4, 4.4], [3.4, 4.4], [0, 5.0], [-4.4, 2.4], [4.4, 2.4]];
const ZONAS_CARTEL = [{ x: -5.6 * 0.93, z: 0.25 }, { x: 5.6 * 0.93, z: 0.25 }];
const Y = alturaSuelo(3), OBJ = [{ x: -3.7, y: Y, z: 2.2 }, { x: 0, y: Y + 0.5, z: 4.7 }, { x: 4.3, y: Y + 0.5, z: 2.1 }], PIE = [{ x: 0, z: -5.0 }];
const ZONAS = [{ x: [-7.5, 7.5], z: [-1.75, 9.6] }, { x: [-1.7, 1.7], z: [-4.0, -1.75] }, { x: [-2.7, 2.7], z: [-5.95, -4.0] }];

const PORTA = 2.25;   // haut de l'étiquette portée au-dessus de la tête (CABEZA dans nivel1.js)
// Repris de js/niveles/nivel2.js (à garder identiques)
const ANDAMIO = { x: 2.75, z: -1.35, piso: 2.0 }, ESCALA_X = ANDAMIO.x + 0.31, RADIO = 0.5;
const LUGARES = [{ x: -1.6, z: 0.45 }, { x: 0, z: 0.45 }, { x: 1.6, z: 0.45 }, { x: ESCALA_X, z: 0.45 }];
const ZONA_A = { x0: -2.8, x: 4.3, z0: -1.0, z: 0.95 };
const VISTA_A = { pos: [0.5, 2.6, 10.2], mira: [0.5, 1.83, -6.7], fov: 34.8 }, ESTUDIO = { pos: [0, 3.33, 0.6], mira: [0, 3.33, -6.7], fov: 37.2 };
const MURAL = { x: 1.7, abajo: 1.05, arriba: 4.45, z: -6.62 };   // la fresque du niveau 2 (js/mural.js)
const PUESTOS = [{ x: -3.8, z: 1.3 }, { x: 0, z: 3.8 }, { x: 4.2, z: 1.5 }];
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
// de cette image (−1 en bas, +1 en haut) : le cartel de consigne descend jusqu'à +0,53 au milieu (± 372 px de scène) ; la manette
// occupe le coin bas gauche (290 px de large, sous −0,70). Une étiquette de place : 210 × 100 px de scène, 14 px sous son anneau.
const cam = new THREE.PerspectiveCamera(), q = new THREE.Vector3();
for (const [ancho, alto, nombre] of [[1600, 1068, 'tablette 3:2'], [1600, 1000, 'tablette 16:10'], [1920, 1080, 'écran 16:9']]) {
  const s = alto / 1080, H = alto - 170 * s, px = 2 / (H / s), aspecto = ancho / H, medio = (ancho / s) / 2;   // px : un pixel de scène en coordonnées d'image
  const ver = (V) => { cam.fov = V.fov; cam.aspect = aspecto; cam.updateProjectionMatrix(); cam.position.set(...V.pos); cam.lookAt(...V.mira); cam.updateMatrixWorld(); };
  const en = (x, y, z) => { q.set(x, y, z).project(cam); return { x: q.x * medio, y: q.y }; };   // x en pixels de scène depuis le milieu, y en coordonnées d'image
  const malos = [], exige = (ok, texto) => { if (!ok) malos.push(texto); };
  const bajoCartel = (r) => Math.abs(r.x) < 372 + 12;
  ver(VISTA_A);
  for (const sx of [-1, 1]) {
    const arr = en(sx * MURAL.x, MURAL.arriba, MURAL.z), aba = en(sx * MURAL.x, MURAL.abajo, MURAL.z);
    exige(arr.y < 0.51 && Math.abs(arr.x) < medio - 20 && aba.y > -0.3, `vue de jeu : coin de la fresque (${arr.x.toFixed(0)} px, ${arr.y.toFixed(2)})`);
  }
  LUGARES.forEach((L, i) => {
    const r = en(L.x, alturaSuelo(L.z), L.z + RADIO), bajo = r.y - (14 + 100) * px, izq = r.x - 105, der = r.x + 105;
    exige(bajo > -0.99 && der < medio - 10 && izq > -medio + 10, `étiquette de la place ${i + 1} hors de l'image (${r.x.toFixed(0)} px, bas ${bajo.toFixed(2)})`);
    exige(!(izq < -medio + 290 && bajo < -0.70), `étiquette de la place ${i + 1} sous la manette`);
    if (i) { const a = en(LUGARES[i - 1].x, alturaSuelo(L.z), L.z + RADIO); exige(r.x - a.x > 216, `étiquettes ${i} et ${i + 1} trop proches (${(r.x - a.x).toFixed(0)} px)`); }
  });
  for (let x = ZONA_A.x0; x <= ZONA_A.x + 1e-6; x += 0.1) for (let z = ZONA_A.z0; z <= ZONA_A.z + 1e-6; z += 0.15) {   // le héros partout dans sa bande
    const pies = en(x, alturaSuelo(z), z), cab = en(x, alturaSuelo(z) + 1.8, z);
    exige(Math.abs(pies.x) < medio - 25 && pies.y > -0.75 && !(pies.x < -medio + 290 && pies.y < -0.70) && (cab.y < 0.5 || !bajoCartel(cab)), `héros (${x.toFixed(1)}, ${z.toFixed(2)}) mal cadré`);
  }
  const alto2 = en(ANDAMIO.x + 0.05, alturaSuelo(3) + ANDAMIO.piso + 1.8, ANDAMIO.z + 0.2);   // le héros sur l'échafaudage
  exige(alto2.y < 0.52 && Math.abs(alto2.x) < medio - 30, `héros sur l'échafaudage : tête à (${alto2.x.toFixed(0)} px, ${alto2.y.toFixed(2)})`);
  ver(ESTUDIO);
  const arr = en(MURAL.x, MURAL.arriba, MURAL.z), aba = en(-MURAL.x, MURAL.abajo, MURAL.z);
  exige(arr.y < 0.5 && aba.y > -0.97 && arr.x < medio - 20, `plan sur la fresque : de ${aba.y.toFixed(2)} à ${arr.y.toFixed(2)}`);
  fallos += malos.length;
  console.log(`${nombre} · niveau 2 · A, vues fixes : ` + (malos.length ? `${malos.length} défauts | ${malos.slice(0, +process.env.DETALLE || 1).join(" ; ")}` : `tout tient (fresque sur ${((arr.y - aba.y) / 2 * 100).toFixed(0)} % de la hauteur dans le plan rapproché)`));
}
process.exit(fallos ? 1 : 0);
