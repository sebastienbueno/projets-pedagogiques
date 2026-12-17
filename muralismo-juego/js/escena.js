// Rendu : un seul canvas, placé au-dessus du soubassement, et deux mondes.
//  - « retablo » : les figurines posées sur le soubassement des écrans peints (titre, héros, final) ;
//  - « patio »   : le monde 3D fourni (Gaussian splat) et tout ce qui s'y joue.
import * as THREE from 'three';
import { SparkRenderer, SplatMesh, dyno } from 'spark';
import { recursos } from './cargador.js';
import { medida, ZOC, cuandoAjuste } from './interfaz.js';
import { LUGARES, usarLugar, lugar } from './patio.js';

const lienzo = document.getElementById('lienzo');
export const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, alpha: true, powerPreference: 'high-performance' });
// Qualité du rendu du patio : six paliers (nombre de splats affichés, densité de rendu). Le jeu descend d'un palier
// tant qu'il n'atteint pas 30 images par seconde, et retient le palier pour la fois suivante. #q=3 force un palier.
const ensayo = (k) => (location.hash.match(new RegExp(k + '=([\\d.]+)')) || [])[1];
const PALIERS = [[900000, 1.25], [900000, 1], [600000, 1], [600000, 0.8], [400000, 0.8], [300000, 0.7]];
const leer = () => { try { return +localStorage.getItem('muralismo-calidad') || 0; } catch { return 0; } };
export const calidad = { palier: Math.min(PALIERS.length - 1, ensayo('q') !== undefined ? +ensayo('q') : leer()), fijo: ensayo('q') !== undefined };
function aplicarCalidad() {
  const [splats, densidad] = PALIERS[calidad.palier];
  renderer.setPixelRatio(Math.min(devicePixelRatio, densidad));
  if (patio.spark) patio.spark.lodSplatCount = splats;
  if (vista.w) renderer.setSize(vista.w, vista.h);
  if (!calidad.fijo) try { localStorage.setItem('muralismo-calidad', calidad.palier); } catch { /* sans stockage, on remesure à chaque fois */ }
}
renderer.setPixelRatio(Math.min(devicePixelRatio, PALIERS[calidad.palier][1]));
renderer.setClearColor(0x000000, 0);

const SOLAPE = 8; // le canvas passe sous le trait du soubassement
export const vista = { w: 1, h: 1 };

// --- Retablo -----------------------------------------------------------------
export const retablo = { escena: new THREE.Scene(), camara: new THREE.OrthographicCamera(0, 1, 1, 0, 1, 6000) };
retablo.camara.position.z = 3000;
retablo.escena.add(new THREE.HemisphereLight(0xFBF6E6, 0x7C3423, 2.1));
{ const sol = new THREE.DirectionalLight(0xFFE3B0, 1.7); sol.position.set(-0.5, 1, 1.2); retablo.escena.add(sol); }

// --- Patio -------------------------------------------------------------------
export const patio = { escena: new THREE.Scene(), camara: new THREE.PerspectiveCamera(50, 1, 0.1, 400), splat: null, spark: null, luces: {} };
patio.luces.ambiente = new THREE.HemisphereLight(0xFBF6E6, 0x8A7350, 1.5);
patio.luces.sol = new THREE.DirectionalLight(0xFFDCA0, 1.1);
patio.luces.sol.position.set(-4, 9, 6);
patio.escena.add(patio.luces.ambiente, patio.luces.sol);

export async function montarPatio() {
  patio.spark = new SparkRenderer({ renderer, maxStdDev: 2.3, lodSplatCount: PALIERS[calidad.palier][0] });
  patio.escena.add(patio.spark);
  // Les deux mondes sont ouverts au chargement ; un seul est affiché à la fois (cambiarLugar)
  mundos.patio = await abrirMundo(recursos.patioBytes, 'patio_recortado.spz'); recursos.patioBytes = null;
  if (recursos.muroBytes) {
    mundos.muro = await abrirMundo(recursos.muroBytes, 'muro_grande.spz'); recursos.muroBytes = null;
    mundos.muro.position.set(...LUGARES.muro.desplazamiento); mundos.muro.visible = false;
  }
  patio.splat = mundos.patio;
  ambiente('dia');
}
const mundos = {};
async function abrirMundo(fileBytes, fileName) {
  const s = new SplatMesh({ fileBytes, fileName, lod: true });
  await s.initialized;
  patio.escena.add(s);
  // Brume légère couleur chaux vers le fond (z négatif) : elle teinte les splats, sans rien ajouter au décor.
  const f = (n) => dyno.dynoConst('float', n);
  s.worldModifier = dyno.dynoBlock({ gsplat: dyno.Gsplat }, { gsplat: dyno.Gsplat }, ({ gsplat }) => {
    const { center, rgb, opacity } = dyno.splitGsplat(gsplat).outputs;
    const x = dyno.swizzle(center, 'x'), z = dyno.swizzle(center, 'z'), y = dyno.swizzle(center, 'y');
    // 1 entre a et b, 0 ailleurs (bords de 2,5 cm)
    const entre = (v, a, b) => dyno.mul(dyno.clamp(dyno.mul(dyno.sub(v, f(a)), f(40)), f(0), f(1)), dyno.clamp(dyno.mul(dyno.sub(f(b), v), f(40)), f(0), f(1)));
    const caja = (C) => dyno.mul(dyno.mul(entre(x, ...C.x), entre(y, ...C.y)), entre(z, ...C.z));
    const velo = dyno.mul(dyno.mul(caja(VELO), dyno.sub(f(1), caja(VELO_SALVO))), despeje);
    const fondo = dyno.clamp(dyno.mul(dyno.sub(f(3), z), f(0.09)), f(0), f(1));
    const alto = dyno.clamp(dyno.mul(dyno.sub(y, f(4.5)), f(0.12)), f(0), f(0.6));
    return { gsplat: dyno.combineGsplat({ gsplat, rgb: dyno.mix(rgb, bruma.color, dyno.mul(dyno.add(fondo, alto), bruma.fuerza)), opacity: dyno.mul(opacity, dyno.sub(f(1), velo)) }) };
  });
  s.updateGenerator();
  return s;
}
// Le lieu du niveau : son monde 3D affiché, ses mesures (js/patio.js)
export function cambiarLugar(n) {
  if (!mundos[n]) n = 'patio';
  usarLugar(n);
  for (const [k, m] of Object.entries(mundos)) m.visible = k === n;
  patio.splat = mundos[n];
  return n;
}
const bruma = { color: dyno.dynoVec3(new THREE.Vector3(0.937, 0.902, 0.816)), fuerza: dyno.dynoFloat(0.2) };
// Niveau 3 : devant le mur de gauche, le monde 3D garde des points épars en suspension dans la galerie (mesurés dans le fichier .spz),
// qui voilent la fresque. Ces points-là, et eux seuls, ne sont pas affichés tant que la fresque de gauche est en place.
export const VELO = { x: [-8.6, -5.0], y: [0.9, 4.45], z: [-6.46, -3.9] };
// Sauf la retombée de la voûte, qui passe devant le coin haut gauche de la fresque comme elle le fait à droite : c'est le décor, on n'y touche pas.
const VELO_SALVO = { x: [-10, -8.5], y: [3.9, 5], z: [-7, -3.8] };
const despeje = dyno.dynoFloat(0);
export function despejar(activo) { despeje.value = activo ? 1 : 0; patio.splat.updateVersion(); }
export const luz = { calida: true, tarde: false, noche: 0 };

// Lumière et ciel : jour (niveaux 1, 2 et 4) ou fin de journée (niveau 3)
// « calida: false » rend le patio tel qu'il a été fourni (pour la comparaison avant / après).
export function ambiente(cual, { calida = true } = {}) {
  const tarde = cual === 'tarde';
  Object.assign(luz, { calida, tarde, noche: 0 }); noct.k = 0; noct.base = null;
  patio.luces.ambiente.intensity = 1.5; patio.luces.sol.intensity = 1.1;
  patio.escena.background = recursos.cielos[cual];
  // la pierre tire vers l'ocre, ou vers le rouge oxyde ; le grand mur, déjà chaud et très clair, est à peine teinté
  const grande = lugar === 'muro';
  patio.splat.recolor.set(!calida ? 0xFFFFFF : tarde ? (grande ? 0xFFE9D9 : 0xFFDDBF) : (grande ? 0xFFF9F0 : 0xFFF2DC));
  bruma.fuerza.value = !calida ? 0 : (tarde ? 0.14 : 0.2) * (grande ? 0.3 : 1);
  bruma.color.value.set(...(tarde ? [0.90, 0.72, 0.58] : [0.937, 0.902, 0.816]));
  patio.splat.updateVersion();
  patio.luces.ambiente.color.set(tarde ? 0xF3D2B8 : 0xFBF6E6);
  patio.luces.sol.color.set(tarde ? 0xF0935C : 0xFFDCA0);
}

// La nuit qui tombe (niveau 4) : k de 0 (l'ambiance du niveau) à 1 (la nuit). Le décor et les personnages s'assombrissent,
// le ciel aussi ; rien n'est ajouté. La fresque et le mur, eux, sont assombris par le niveau (le voile du projecteur).
// Par paliers de 5 % : le monde 3D n'est recalculé qu'à chaque palier.
const noct = { k: 0, base: null, cielo: null, lienzo: null };
export function noche(k) {
  k = Math.round(Math.max(0, Math.min(1, k)) * 20) / 20;
  if (k === noct.k) return;
  if (!noct.base || noct.k === 0) noct.base = { recolor: patio.splat.recolor.clone(), cielo: patio.escena.background };
  noct.k = k; luz.noche = k;
  patio.splat.recolor.copy(noct.base.recolor).multiplyScalar(1 - 0.62 * k); patio.splat.updateVersion();
  patio.luces.ambiente.intensity = 1.5 * (1 - 0.6 * k); patio.luces.sol.intensity = 1.1 * (1 - 0.8 * k);
  const cielo = noct.base.cielo;
  if (!k || !cielo?.image) { patio.escena.background = cielo; return; }
  const img = cielo.image, L = noct.lienzo ||= document.createElement('canvas');
  L.width = img.width; L.height = img.height;
  const c = L.getContext('2d'); c.drawImage(img, 0, 0);
  c.globalCompositeOperation = 'multiply'; const f = Math.round(255 * (1 - 0.8 * k)); c.fillStyle = `rgb(${f},${f},${Math.round(f * 1.06)})`; c.fillRect(0, 0, L.width, L.height);
  c.globalCompositeOperation = 'source-over';
  if (!noct.cielo) { noct.cielo = new THREE.CanvasTexture(L); noct.cielo.colorSpace = cielo.colorSpace; noct.cielo.mapping = cielo.mapping; }
  noct.cielo.needsUpdate = true; patio.escena.background = noct.cielo;
}

// --- Boucle --------------------------------------------------------------------
let mundo = retablo; const cadaCuadro = new Set(); const reloj = new THREE.Clock();
export const usar = (m) => { mundo = m; };
export const enCuadro = (f) => { cadaCuadro.add(f); return () => cadaCuadro.delete(f); };
export const antesDelRender = new Set();   // après tous les rappels, la caméra à jour : ce qui doit coller exactement à l'image rendue (js/neto.js)
export const medidas = { fps: 0, peor: 0, hz: 0, paso: 1 };   // peor : image la plus longue (ms) depuis la dernière lecture
let cuenta = 0, antes = 0, lentos = 0;

function tam() {
  vista.w = innerWidth; vista.h = Math.round(innerHeight - (ZOC - SOLAPE) * medida.s);
  renderer.setSize(vista.w, vista.h);
  const c = retablo.camara; c.right = medida.w; c.top = medida.h - ZOC; c.bottom = -SOLAPE; c.updateProjectionMatrix();
  patio.camara.aspect = vista.w / vista.h; patio.camara.updateProjectionMatrix();
}
cuandoAjuste(tam);

export function arrancar() {
  // Cadence : on mesure d'abord le rythme de l'écran (60, 90, 120, 144 Hz…), puis on dessine une image tous les
  // « paso » rafraîchissements, toujours le même nombre, et le temps avance d'un multiple exact de ce rythme.
  // Une cadence irrégulière (par exemple 100 images sur un écran à 144 Hz) se voit comme des saccades, même rapide.
  let ultimo = 0, previo = 0, salto = 0, fallos = 0, vistos = 0; const muestras = [];
  renderer.setAnimationLoop((t) => {
    const delta = t - previo; previo = t;
    if (muestras.length < 90) { if (delta > 2 && delta < 50) muestras.push(delta); if (muestras.length === 90) { medidas.hz = 1000 / [...muestras].sort((a, b) => a - b)[30]; } }
    const T = 1 / (medidas.hz || 60);
    if (++salto < medidas.paso) return; salto = 0;
    const bruto = Math.min((t - ultimo) / 1000 || T, 0.1); ultimo = t;
    medidas.peor = Math.max(medidas.peor, bruto * 1000);
    const dt = Math.min(0.1, Math.max(1, Math.round(bruto / T)) * T);
    // Images manquées dans le patio : si plus d'une sur dix, on passe à une cadence plus lente mais tenue
    if (mundo === patio && medidas.hz) {
      vistos++; if (bruto > T * (medidas.paso + 0.5)) fallos++;
      if (vistos >= 120) { if (fallos > 12 && medidas.hz / (medidas.paso + 1) >= 30) medidas.paso++; vistos = 0; fallos = 0; }
    }
    // une erreur dans un rappel ne doit ni arrêter les autres ni figer l'image : on la signale une fois et on continue
    cadaCuadro.forEach((f) => { try { f(dt); } catch (e) { if (!f.fallo) { f.fallo = true; console.error(e); } } });
    if (mundo === patio && antesDelRender.size) { patio.camara.updateMatrixWorld(); antesDelRender.forEach((f) => f()); }
    renderer.render(mundo.escena, mundo.camara);
    if (++cuenta === 30) {
      const ahora = performance.now(); medidas.fps = 30000 / (ahora - antes); antes = ahora; cuenta = 0;
      // Trois mesures lentes de suite dans le patio : on descend d'un palier
      // (sous 45 i/s jusqu'au palier 3, qui reste net ; au-delà seulement sous 29 i/s)
      lentos = mundo === patio && medidas.fps < (calidad.palier < 3 ? 45 : 29) ? lentos + 1 : 0;
      if (lentos >= 3 && !calidad.fijo && calidad.palier < PALIERS.length - 1) { calidad.palier++; lentos = -2; aplicarCalidad(); }
    }
  });
}

// Position à l'écran (pixels) d'un point du patio
const v = new THREE.Vector3();
// borde : l'étiquette d'un objet hors champ reste collée au bord de l'écran, du côté de l'objet
export function aPantalla(p, { borde = false } = {}) {
  v.copy(p).project(patio.camara);
  let x = v.x, y = v.y; const detras = v.z > 1;
  if (detras) { x = -x; y = -1; }
  const fuera = detras || Math.abs(x) > 1 || Math.abs(y) > 1;
  if (borde) { x = Math.max(-0.68, Math.min(0.68, x)); y = Math.max(-0.64, Math.min(0.6, y)); }
  return { x: (x * .5 + .5) * vista.w, y: (-y * .5 + .5) * vista.h, visible: borde || (!detras && Math.abs(v.x) < 1.2), fuera };
}

// L'inverse : le point d'un plan z = constante sous un point de l'écran (en pixels de la page), ou null
export function desdePantalla(cx, cy, z, destino = new THREE.Vector3()) {
  const cam = patio.camara;
  v.set(cx / vista.w * 2 - 1, -(cy / vista.h) * 2 + 1, 0.5).unproject(cam).sub(cam.position);
  if (Math.abs(v.z) < 1e-6) return null;
  const t = (z - cam.position.z) / v.z;
  return t > 0 ? destino.copy(cam.position).addScaledVector(v, t) : null;
}

// Ombre de contact : disque doux, de la teinte des ombres du patio
let texSombra = null;
export function sombra(radio) {
  if (!texSombra) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, 'rgba(38,29,24,.55)'); g.addColorStop(1, 'rgba(38,29,24,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); texSombra = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.CircleGeometry(radio, 24), new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.035; m.renderOrder = 1;
  return m;
}

// Marqueur de zone : anneau ocre en aplat, fin, posé sur le sol réel
export function anillo(radio) {
  const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.RingGeometry(radio - 0.07, radio, 48), new THREE.MeshBasicMaterial({ color: 0xD9962B }));
  const b = new THREE.Mesh(new THREE.RingGeometry(radio - 0.085, radio + 0.015, 48), new THREE.MeshBasicMaterial({ color: 0x261D18 }));
  b.position.z = -0.002; g.add(b, a); g.rotation.x = -Math.PI / 2; g.position.y = 0.03;
  return g;
}
