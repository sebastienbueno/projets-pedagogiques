// Chargement des ressources, avec progression. Les modèles sont mis à l'échelle du manifeste et posés au sol.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';

const A = 'assets/';
// Version clé USB : les ressources sont incluses dans la page (aucune lecture de fichier, aucun réseau).
const ruta = (u) => window.__INCLUIDO?.[u] || u;
export const recursos = { modelos: {}, manifiesto: null, obras: null, plano: null, cielos: {}, patioBytes: null, imagenes: {}, faltan: [] };

// Fresques absentes des fichiers du jeu (celles de Rivera, hors de la classe) : en mode professeur, l'enseignant peut
// choisir l'image sur son appareil. Elle reste dans le navigateur de cet appareil et n'est envoyée nulle part.
const CLAVE_OBRAS = 'muralismo-juego-obras';
const locales = () => { try { return JSON.parse(localStorage.getItem(CLAVE_OBRAS)) || {}; } catch (e) { return {}; } };

async function bajar(url, alAvanzar) {
  const r = await fetch(ruta(url));
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const total = +r.headers.get('content-length') || 0;
  if (!r.body || !total) { const b = await r.arrayBuffer(); alAvanzar(b.byteLength, b.byteLength); return b; }
  const lector = r.body.getReader(), trozos = []; let n = 0;
  for (;;) { const { done, value } = await lector.read(); if (done) break; trozos.push(value); n += value.length; alAvanzar(n, total); }
  const out = new Uint8Array(n); let o = 0; for (const t of trozos) { out.set(t, o); o += t.length; }
  return out.buffer;
}
const json = async (u) => (await fetch(ruta(u))).json();

function imagen(url) {
  return new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = ruta(url); });
}

export async function cargarTodo(alAvanzar) {
  [recursos.manifiesto, recursos.obras, recursos.plano] = await Promise.all([
    json(A + 'MANIFEST.json'), json(A + 'obras/OBRAS.json'), json(A + 'patio/patio_plano.json')]);
  const lista = [];
  for (const [carpeta, nombres] of Object.entries({
    personajes: ['aprendiz_chica', 'aprendiz_chico', 'maestra_muralista', 'visitante'],
    objetos: ['andamio', 'banco', 'brocha', 'cartel', 'cubo_pintura', 'escalera', 'pigmentos'] })) {
    for (const n of nombres) lista.push({ n, url: `${A}${carpeta}/${n}.glb`, ko: recursos.manifiesto.modelos[n + '.glb'].ko });
  }
  lista.push({ n: '@patio', url: A + 'patio/patio_recortado.spz', ko: 26300 });
  const total = lista.reduce((s, e) => s + e.ko, 0), hecho = new Map();
  const avanza = () => alAvanzar([...hecho.values()].reduce((s, v) => s + v, 0) / total);
  const gltf = new GLTFLoader();

  await Promise.all(lista.map(async (e) => {
    const bytes = await bajar(e.url, (n, t) => { hecho.set(e.n, e.ko * n / t * 0.95); avanza(); });
    if (e.n === '@patio') recursos.patioBytes = new Uint8Array(bytes);
    else recursos.modelos[e.n] = preparar(e.n, await gltf.parseAsync(bytes, ''));
    hecho.set(e.n, e.ko); avanza();
  }));

  const tex = new THREE.TextureLoader();
  for (const c of ['dia', 'tarde']) {
    const t = await tex.loadAsync(ruta(`${A}cielos/cielo_${c}.jpg`));
    t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    recursos.cielos[c] = t;
  }
  // Fresques : chargées si elles sont présentes (celles de Rivera sont absentes hors de la classe)
  // « faltan » : celles qui manquent dans les fichiers ; une image choisie sur cet appareil (mode professeur) les remplace
  const guardadas = locales();
  for (const [id, o] of Object.entries(recursos.obras.obras)) {
    recursos.imagenes[id] = await imagen(A + o.archivo);
    if (recursos.imagenes[id]) continue;
    recursos.faltan.push(id);
    if (guardadas[id]) recursos.imagenes[id] = await imagen(guardadas[id]);
  }
}

// Mode professeur : garde sur cet appareil l'image choisie pour une fresque absente. Jamais agrandie ; réduite à 800 px au plus.
export async function importarObra(id, archivo) {
  const url = URL.createObjectURL(archivo), img = await imagen(url);
  if (!img) { URL.revokeObjectURL(url); return false; }
  const w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, 800 / Math.max(w, h));
  let datos;
  if (k === 1 && archivo.size < 600000) {   // déjà à la bonne taille : le fichier est gardé tel quel
    datos = await new Promise((ok) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = () => ok(null); l.readAsDataURL(archivo); });
  }
  if (!datos) {
    const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); datos = c.toDataURL('image/jpeg', 0.92);
  }
  URL.revokeObjectURL(url);
  const nueva = await imagen(datos); if (!nueva) return false;
  recursos.imagenes[id] = nueva;
  try { const lista = locales(); lista[id] = datos; localStorage.setItem(CLAVE_OBRAS, JSON.stringify(lista)); } catch (e) { /* sans sauvegarde : gardée jusqu'à la fermeture de la page */ }
  return true;
}

// Échelle = hauteur cible / hauteur native ; origine ramenée au pied du modèle, au centre.
function preparar(nombre, g) {
  const m = recursos.manifiesto.modelos[nombre + '.glb'];
  const escala = m.altura_objetivo_m / m.altura_nativa;
  g.scene.traverse((o) => { if (o.isMesh) { o.frustumCulled = !o.isSkinnedMesh; } });
  if (nombre === 'cubo_pintura') g.scene.traverse((o) => {
    if (o.isMesh) { o.material.metalness = 0.2; o.material.roughness = 0.75; o.material.color.setScalar(1.9); }
  });
  return { escena: g.scene, clips: g.animations, escala, pie: m.bbox_min[1], alto: m.altura_objetivo_m, skin: m.skin };
}

// Nouvelle copie d'un modèle : un groupe dont l'origine est au sol.
export function crear(nombre, altura = null) {
  const m = recursos.modelos[nombre];
  const copia = m.skin ? clonarEsqueleto(m.escena) : m.escena.clone(true);
  const k = m.escala * (altura ? altura / m.alto : 1);
  copia.scale.setScalar(k); copia.position.y = -m.pie * k;
  const grupo = new THREE.Group(); grupo.add(copia);
  grupo.userData = { clips: m.clips, raiz: copia, alto: altura || m.alto };
  return grupo;
}
