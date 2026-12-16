// Le pupitre de musée (cartel.glb) et sa plaque. Le texte de la plaque est net : c'est un canvas de la page glissé sous le
// rendu 3D (js/neto.js), comme les fresques ; le rendu 3D y laisse un trou transparent à la place exacte de la plaque.
import * as THREE from 'three';
import { crear } from './cargador.js';
import { sombra } from './escena.js';
import { NETO, pegar } from './neto.js';

// La plaque, trouvée dans la géométrie du pupitre : la grande face inclinée, tournée vers le haut et vers l'avant.
// Renvoie ses quatre coins dans le patio (haut gauche, haut droite, bas droite, bas gauche), son centre et ses axes.
function placa(g) {
  g.updateMatrixWorld(true);
  const tri = [], a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), e = new THREE.Vector3(), N = new THREE.Vector3();
  g.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index, T = idx ? idx.count : pos.count;
    for (let i = 0; i < T; i += 3) {
      const p = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i + j) : i + j).applyMatrix4(o.matrixWorld));
      const n = a.subVectors(p[1], p[0]).cross(b.subVectors(p[2], p[0])).clone(), area = n.length() / 2;
      if (area > 1e-7) tri.push({ p, n: n.normalize(), area });
    }
  });
  for (const t of tri) if (t.n.y > 0.35 && t.n.z > 0.35 && Math.abs(t.n.x) < 0.25) N.addScaledVector(t.n, t.area);
  N.normalize();
  const U = d.set(0, 1, 0).cross(N).normalize().clone(), V = e.copy(N).cross(U).normalize().clone();   // U vers la droite, V vers le haut de la plaque
  // parmi les faces de cette orientation, la plus grande surface à une même profondeur : le fond clair de la plaque
  const caras = tri.filter((t) => t.n.dot(N) > 0.985), pasos = new Map();
  for (const t of caras) { const k = Math.round(t.p[0].dot(N) / 0.003); pasos.set(k, (pasos.get(k) || 0) + t.area); }
  const k0 = [...pasos].sort((x, y) => y[1] - x[1])[0][0];
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, prof = -Infinity;
  for (const t of caras) {
    if (Math.abs(Math.round(t.p[0].dot(N) / 0.003) - k0) > 1) continue;
    for (const q of t.p) { u0 = Math.min(u0, q.dot(U)); u1 = Math.max(u1, q.dot(U)); v0 = Math.min(v0, q.dot(V)); v1 = Math.max(v1, q.dot(V)); prof = Math.max(prof, q.dot(N)); }
  }
  const mu = (u1 - u0) * 0.035, mv = (v1 - v0) * 0.05; u0 += mu; u1 -= mu; v0 += mv; v1 -= mv;   // une marge : la feuille ne déborde pas sur le cadre
  const en = (u, w) => new THREE.Vector3().addScaledVector(N, prof + 0.004).addScaledVector(U, u).addScaledVector(V, w);
  return { esquinas: [en(u0, v1), en(u1, v1), en(u1, v0), en(u0, v0)], centro: en((u0 + u1) / 2, (v0 + v1) / 2), N, U, V, ancho: u1 - u0, alto: v1 - v0 };
}

// Pose un pupitre de la hauteur donnée. Renvoie : g (le modèle), P (la plaque), hoja (le canvas de la feuille, 1180 px de large),
// refrescar() à appeler après avoir dessiné sur la feuille, vista(parte, d) : le plan de face sur la plaque, quitar().
export function ponerAtril(mundo, x, y, z, alto) {
  const g = crear('cartel', alto); g.position.set(x, y, z); g.add(sombra(0.42)); mundo.add(g);
  const P = placa(g);
  const hoja = document.createElement('canvas'); hoja.width = 1180; hoja.height = Math.round(1180 * P.alto / P.ancho);
  const geo = new THREE.BufferGeometry().setFromPoints(P.esquinas);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); geo.setIndex([0, 2, 1, 0, 3, 2]);
  let feuille, neta = null, textura = null;
  if (NETO) {
    feuille = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, blending: THREE.NoBlending,
      vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }' }));
    feuille.renderOrder = -1; neta = pegar(hoja, hoja.width, hoja.height, () => P.esquinas);
  } else {
    textura = new THREE.CanvasTexture(hoja); textura.colorSpace = THREE.SRGBColorSpace; textura.anisotropy = 4;
    feuille = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: textura }));
  }
  mundo.add(feuille);
  return {
    g, P, hoja,
    refrescar() { if (textura) textura.needsUpdate = true; },
    // Le plan sur la plaque, de face : elle occupe « parte » de la hauteur de l'image (ou 80 % de sa largeur), sous le cartel de consigne.
    // aspecto : largeur / hauteur de l'image 3D ; H : sa hauteur en pixels de scène
    vista(aspecto, H, parte = 0.56, d = 1.55) {
      const t = Math.max(P.alto / parte / 2 / d, P.ancho / 0.8 / 2 / d / aspecto);
      const pos = P.centro.clone().addScaledVector(P.N, d), mira = P.centro.clone().addScaledVector(P.V, 2 * d * t * 92 / H);
      return { pos: pos.toArray(), mira: mira.toArray(), fov: 2 * THREE.MathUtils.radToDeg(Math.atan(t)) };
    },
    quitar() { neta?.quitar(); mundo.remove(g, feuille); },
  };
}
