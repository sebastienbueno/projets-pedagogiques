import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

THREE.Cache.enabled = true;       // los archivos ya descargados (Reyes, camello, cielo) no se vuelven a pedir entre pantallas
export const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('lienzo'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;

export function ajustar(camara) {
  renderer.setSize(innerWidth, innerHeight, false);
  camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix();
}

// Cargador con progreso (0 a 1) para la barra de cada nivel.
export function crearCargador(alProgresar = () => {}) {
  const gestor = new THREE.LoadingManager();
  gestor.onProgress = (url, hechos, total) => alProgresar(hechos / total);
  const glb = new GLTFLoader(gestor), tex = new THREE.TextureLoader(gestor);
  // Red lenta o inestable: cada archivo se intenta hasta tres veces antes de dar el nivel por no cargado.
  const tenaz = async (cargar, url) => { for (let n = 0; ; n++) { try { return await cargar(url); } catch (e) { if (n >= 2) throw e; await new Promise(r => setTimeout(r, 800 * (n + 1))); } } };
  return { glb: url => tenaz(u => glb.loadAsync(u), url), textura: url => tenaz(u => tex.loadAsync(u), url) };
}

// Libera geometrías, materiales y texturas de un nivel entero.
export function liberar(escena) {
  escena.userData.soltar?.();          // lo que el nivel debe cerrar él mismo (el splat del nivel 3)
  const vistos = new Set();
  const soltar = x => { if (x && !vistos.has(x)) { vistos.add(x); x.dispose?.(); } };
  escena.traverse(o => {
    soltar(o.geometry);
    for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v && v.isTexture) soltar(v); soltar(m); }
    if (o.isSkinnedMesh) o.skeleton?.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
  soltar(escena.background); soltar(escena.environment);
  escena.clear();
}

// Coloca un modelo estático: altura pedida, pies en y = 0, centrado en x y z.
export function asentar(objeto, altura) {
  const caja = new THREE.Box3().setFromObject(objeto), t = caja.getSize(new THREE.Vector3()), c = caja.getCenter(new THREE.Vector3());
  const e = altura / t.y, grupo = new THREE.Group();
  objeto.scale.multiplyScalar(e); objeto.position.set(-c.x * e, -caja.min.y * e, -c.z * e);
  grupo.add(objeto); grupo.userData.ancho = Math.max(t.x, t.z) * e;
  return grupo;
}

// Cartel de texto (lienzo 2D) que siempre mira a la cámara.
export function cartel(texto, { alto = 1, fondo = '#0a1738', tinta = '#f4c65a', borde = '#f4c65a' } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), px = 96, fuente = `700 ${px}px "Atkinson Hyperlegible", Verdana, sans-serif`;
  g.font = fuente; const w = Math.ceil(g.measureText(texto).width) + 90; c.width = w; c.height = 150;
  g.fillStyle = fondo; g.strokeStyle = borde; g.lineWidth = 10; g.beginPath(); g.roundRect(5, 5, w - 10, 140, 30); g.fill(); g.stroke();
  g.font = fuente; g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, w / 2, 80);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false }));
  s.scale.set(alto * w / 150, alto, 1); s.renderOrder = 10;
  return s;
}

// Textura redonda difusa: sombras bajo los personajes, halos, estrella.
export function texturaHalo(color = '0,0,0', fuerza = 0.55) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const d = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  d.addColorStop(0, `rgba(${color},${fuerza})`); d.addColorStop(0.6, `rgba(${color},${fuerza * 0.45})`); d.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = d; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
