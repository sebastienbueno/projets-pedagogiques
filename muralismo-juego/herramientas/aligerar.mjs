// Allège un modèle sorti de Meshy (triangles, textures WebP) et, pour un personnage, lui donne Idle et Applaudissements_debout
// repris de visitante.glb : rotations du monde du visiteur × écart constant par os, mesuré sur Walking et Running (présents
// des deux côtés ; même squelette). Hors du jeu : demande @gltf-transform/core, /functions, /extensions, meshoptimizer et sharp.
//   node aligerar.mjs entrée.glb sortie.glb triangles côté_des_textures [visitante.glb]
// Faits ainsi : visitante_mujer, visitante_nino, visitante_anciano (12000, 1024, avec visitante.glb) et bola_pintura (ERR=1, 2000, 512 : 13 000 triangles restent, le chiffon est fait de brins séparés).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, weld, simplify, prune, textureCompress } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const [,, entrada, salida, triangulos, lado, fuente] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(entrada);
const mul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const inv = (a) => [-a[0], -a[1], -a[2], a[3]];
const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];
const ang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(dot(a, b)))) * 180 / Math.PI;

function esqueleto(d) {
  const huesos = d.getRoot().listSkins()[0].listJoints(), nombres = huesos.map((h) => h.getName());
  const padre = {}; for (const h of huesos) { const p = h.getParentNode(); padre[h.getName()] = p && nombres.includes(p.getName()) ? p.getName() : null; }
  return { huesos, nombres, padre, nodo: Object.fromEntries(huesos.map((h) => [h.getName(), h])) };
}
function pistas(d, clip) {
  const a = d.getRoot().listAnimations().find((x) => x.getName() === clip), o = { rot: {}, pos: {}, t: null };
  for (const c of a.listChannels()) {
    const n = c.getTargetNode().getName(), s = c.getSampler();
    if (c.getTargetPath() === 'rotation') { o.rot[n] = s.getOutput().getArray(); o.t = s.getInput().getArray(); }
    if (c.getTargetPath() === 'translation') o.pos[n] = s.getOutput().getArray();
  }
  return o;
}
const q4 = (arr, f) => [arr[f*4], arr[f*4+1], arr[f*4+2], arr[f*4+3]];
function mundo(E, P, f) { const w = {}; for (const n of E.nombres) { const l = q4(P.rot[n], f); w[n] = E.padre[n] ? mul(w[E.padre[n]], l) : l; } return w; }

if (fuente) {
  const src = await io.read(fuente), S = esqueleto(src), T = esqueleto(doc);
  // écart constant par os : K = monde_visiteur⁻¹ · monde_modèle, moyenne sur Walking et Running
  const K = {}, suma = Object.fromEntries(S.nombres.map((n) => [n, [0, 0, 0, 0]])), ref = {};
  for (const clip of ['Walking', 'Running']) {
    const pS = pistas(src, clip), pT = pistas(doc, clip);
    for (let f = 0; f < pS.t.length; f++) {
      const wS = mundo(S, pS, f), wT = mundo(T, pT, f);
      for (const n of S.nombres) { let q = mul(inv(wS[n]), wT[n]); ref[n] = ref[n] || q; if (dot(q, ref[n]) < 0) q = q.map((v) => -v); suma[n] = suma[n].map((v, i) => v + q[i]); }
    }
  }
  for (const n of S.nombres) K[n] = norm(suma[n]);
  const hS = S.nodo['mixamorig:Hips'].getTranslation(), hT = T.nodo['mixamorig:Hips'].getTranslation(), k = hT[1] / hS[1];
  const buffer = doc.getRoot().listBuffers()[0];
  for (const clip of ['Idle', 'Applaudissements_debout']) {
    const pS = pistas(src, clip), N = pS.t.length, sal = Object.fromEntries(T.nombres.map((n) => [n, new Float32Array(N * 4)])), prev = {};
    for (let f = 0; f < N; f++) {
      const wS = mundo(S, pS, f), wT = {};
      for (const n of T.nombres) {
        wT[n] = norm(mul(wS[n], K[n]));
        let l = T.padre[n] ? mul(inv(wT[T.padre[n]]), wT[n]) : wT[n];
        if (prev[n] && dot(l, prev[n]) < 0) l = l.map((v) => -v);
        prev[n] = l; sal[n].set(l, f * 4);
      }
    }
    const anim = doc.createAnimation(clip), tiempos = doc.createAccessor().setType('SCALAR').setArray(new Float32Array(pS.t)).setBuffer(buffer);
    const canal = (nodo, camino, tipo, datos) => {
      const s = doc.createAnimationSampler().setInput(tiempos).setOutput(doc.createAccessor().setType(tipo).setArray(datos).setBuffer(buffer)).setInterpolation('LINEAR');
      anim.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(nodo).setTargetPath(camino).setSampler(s));
    };
    for (const n of T.nombres) canal(T.nodo[n], 'rotation', 'VEC4', sal[n]);
    const cad = new Float32Array(N * 3), pc = pS.pos['mixamorig:Hips'];
    for (let f = 0; f < N; f++) { cad[f*3] = hT[0] + (pc[f*3] - hS[0]) * k; cad[f*3+1] = pc[f*3+1] * k; cad[f*3+2] = hT[2] + (pc[f*3+2] - hS[2]) * k; }
    canal(T.nodo['mixamorig:Hips'], 'translation', 'VEC3', cad);
  }
  console.log(' animations :', doc.getRoot().listAnimations().map((a) => a.getName()).join(', '), '| rapport de taille des hanches', k.toFixed(3));
}

const cuenta = () => doc.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((t, p) => t + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0), 0);
const antes = cuenta();
await MeshoptSimplifier.ready;
await doc.transform(dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, triangulos / antes), error: +(process.env.ERR || 0.05) }), prune(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [+lado, +lado], quality: 82 }));
await io.write(salida, doc);
console.log(' triangles :', antes, '→', Math.round(cuenta()));
