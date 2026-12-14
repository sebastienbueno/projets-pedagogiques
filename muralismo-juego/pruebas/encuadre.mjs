// Vérifie le cadrage du niveau 1 sans navigateur : pour chaque place du héros dans la cour (tous les 50 cm)
// et chaque objectif possible, le héros et ses objectifs doivent tenir dans la partie libre de l'image.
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
const casos = [['A, pot à prendre', SITIOS.map(([x, z]) => [{ x, z }])], ['A, pot porté vers les cartels', [ZONAS_CARTEL], PORTA], ['B, outils à prendre', [OBJ]], ['B, outil porté vers le mur', [PIE], PORTA]];
const destino = new THREE.Vector3(), mira = new THREE.Vector3();
let fallos = 0;
for (const [aspecto, nombre] of [[16 / 10, 'tablette 16:10'], [16 / 9, 'écran 16:9']]) {
  for (const [titulo, grupos, cabeza = 1.7] of casos) {
    let total = 0, malos = 0, anchos = 0, justos = 0, peor = null, alto = 0;
    for (const grupo of grupos) for (const r of ZONAS) for (let x = r.x[0]; x <= r.x[1] + 1e-6; x += 0.5) for (let z = r.z[0]; z <= r.z[1] + 1e-6; z += 0.5) {
      if (Math.abs(x) > LIMITE.x || z > LIMITE.z) continue;
      const p = new THREE.Vector3(x, alturaSuelo(z), z);
      encuadrar(destino, mira, aspecto, p, grupo, { cabeza }); total++;
      if (!resultado.ok) { malos++; peor = peor || `héros (${x}, ${z}) → ${grupo.map((q) => `(${q.x}, ${q.z})`).join(' ')}`; }
      if (resultado.fov > 50) anchos++; if (resultado.ok && resultado.justo) justos++;
      alto = Math.max(alto, destino.y);
    }
    fallos += malos;
    console.log(`${nombre} · ${titulo} : ${total - malos}/${total} cadrés` + (anchos ? `, dont ${anchos} avec un angle élargi` : '') + (justos ? ` et ${justos} près du bord` : '') + `, caméra à ${alto.toFixed(1)} m au plus` + (peor ? ` | premier échec : ${peor}` : ''));
  }
}
process.exit(fallos ? 1 : 0);
