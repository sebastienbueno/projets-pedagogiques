// Rendu : un seul canvas, placé au-dessus du soubassement, et deux mondes.
//  - « retablo » : les figurines posées sur le soubassement des écrans peints (titre, héros, final) ;
//  - « patio »   : le monde 3D fourni (Gaussian splat) et tout ce qui s'y joue.
import * as THREE from 'three';
import { SparkRenderer, SplatMesh } from 'spark';
import { recursos } from './cargador.js';
import { medida, ZOC, cuandoAjuste } from './interfaz.js';

const lienzo = document.getElementById('lienzo');
export const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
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
  patio.spark = new SparkRenderer({ renderer });
  patio.escena.add(patio.spark);
  patio.splat = new SplatMesh({ fileBytes: recursos.patioBytes, fileName: 'patio_recortado.spz' });
  await patio.splat.initialized;
  recursos.patioBytes = null;
  patio.escena.add(patio.splat);
  ambiente('dia');
}

// Lumière et ciel : jour (niveaux 1, 2 et 4) ou fin de journée (niveau 3)
export function ambiente(cual) {
  const tarde = cual === 'tarde';
  patio.escena.background = recursos.cielos[cual];
  patio.splat.recolor.set(tarde ? 0xF2B8A0 : 0xFFF4E0);   // la pierre tire vers l'ocre, ou vers le rouge oxyde
  patio.luces.ambiente.color.set(tarde ? 0xE9B79A : 0xFBF6E6);
  patio.luces.sol.color.set(tarde ? 0xE0704A : 0xFFDCA0);
}

// --- Boucle --------------------------------------------------------------------
let mundo = retablo; const cadaCuadro = new Set(); const reloj = new THREE.Clock();
export const usar = (m) => { mundo = m; };
export const enCuadro = (f) => { cadaCuadro.add(f); return () => cadaCuadro.delete(f); };
export const medidas = { fps: 0 };
let cuenta = 0, acumulado = 0;

function tam() {
  vista.w = innerWidth; vista.h = Math.round(innerHeight - (ZOC - SOLAPE) * medida.s);
  renderer.setSize(vista.w, vista.h);
  const c = retablo.camara; c.right = medida.w; c.top = medida.h - ZOC; c.bottom = -SOLAPE; c.updateProjectionMatrix();
  patio.camara.aspect = vista.w / vista.h; patio.camara.updateProjectionMatrix();
}
cuandoAjuste(tam);

export function arrancar() {
  renderer.setAnimationLoop(() => {
    const dt = Math.min(reloj.getDelta(), 0.1);
    cadaCuadro.forEach((f) => f(dt));
    renderer.render(mundo.escena, mundo.camara);
    acumulado += dt; if (++cuenta === 30) { medidas.fps = 30 / acumulado; cuenta = 0; acumulado = 0; }
  });
}

// Position à l'écran (pixels) d'un point du patio
const v = new THREE.Vector3();
export function aPantalla(p) {
  v.copy(p).project(patio.camara);
  return { x: (v.x * .5 + .5) * vista.w, y: (-v.y * .5 + .5) * vista.h, visible: v.z < 1 && Math.abs(v.x) < 1.2 };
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
