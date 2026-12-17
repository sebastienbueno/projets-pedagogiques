// Les invités du niveau 4 : huit personnes différentes. Une femme, un enfant et un ancien ont leur propre modèle ; les cinq
// autres partagent visitante.glb : chemise, pantalon, ceinture, chapeau, cheveux et teint sont reteints à l'affichage, aux
// couleurs de la palette ; la taille et la carrure changent aussi.
// La texture du modèle n'est pas modifiée : chaque zone est reconnue à sa couleur d'origine (blanc des habits, rouge de la
// ceinture, paille du chapeau, brun des cheveux), et le blanc est chemise au-dessus de la ceinture, pantalon au-dessous.
import * as THREE from 'three';

const C = (hex) => new THREE.Color(hex);   // couleurs de la palette
const CREMA = '#FBF6E6', CAL = '#EFE6D0', OCRE = '#D9962B', ROJO = '#B5402A', ANIL = '#2C5C8A', VERDE = '#5F7D4A', SIENA = '#7C3423', HUMO = '#261D18';
const gris = (k) => new THREE.Color(k, k, k);
// camisa, pantalon, faja : couleurs ; sombrero, pelo, piel : facteurs appliqués à la couleur d'origine ; talla (m), ancho (carrure)
export const INVITADOS = [
  { camisa: C(CREMA), pantalon: C(CREMA), faja: C(ROJO), sombrero: gris(1), pelo: gris(1), piel: gris(1), talla: 1.75, ancho: 1 },
  { camisa: C(ANIL), pantalon: C(CAL), faja: C(OCRE), sombrero: gris(0.5), pelo: gris(0.35), piel: gris(0.8), talla: 1.6, ancho: 1.1 },
  { camisa: C(OCRE), pantalon: C(SIENA), faja: C(VERDE), sombrero: gris(1.25), pelo: gris(3.2), piel: gris(0.95), talla: 1.88, ancho: 0.93 },
  { camisa: C(VERDE), pantalon: C(CAL), faja: C(ROJO), sombrero: C(SIENA).multiplyScalar(2.2), pelo: gris(0.35), piel: gris(0.68), talla: 1.52, ancho: 1.02 },
  { camisa: C(ROJO), pantalon: C(HUMO).multiplyScalar(2.2), faja: C(OCRE), sombrero: gris(1), pelo: gris(1), piel: gris(1.05), talla: 1.8, ancho: 1.12 },
  { camisa: C(CAL), pantalon: C(ANIL), faja: C(ROJO), sombrero: gris(0.42), pelo: gris(3.2), piel: gris(0.85), talla: 1.68, ancho: 0.9 },
  { camisa: C(SIENA), pantalon: C(CREMA), faja: C(ANIL), sombrero: gris(1.25), pelo: gris(0.35), piel: gris(0.74), talla: 1.93, ancho: 1 },
  { camisa: C(CREMA), pantalon: C(VERDE), faja: C(ANIL), sombrero: C(SIENA).multiplyScalar(2.2), pelo: gris(1), piel: gris(0.92), talla: 1.57, ancho: 1.14 },
];
// Les huit invités, dans l'ordre des places de la cour (SITIOS du niveau 4) : modelo, et traje (variante de INVITADOS) pour visitante.glb
export const ELENCO = [
  { modelo: 'visitante', traje: 0 }, { modelo: 'visitante_anciano' }, { modelo: 'visitante_mujer' }, { modelo: 'visitante', traje: 1 },
  { modelo: 'visitante', traje: 2 }, { modelo: 'visitante', traje: 4 }, { modelo: 'visitante_nino' }, { modelo: 'visitante', traje: 3 },
];
const CINTURA = 1.0;   // hauteur de la ceinture dans le modèle (mesurée : la ceinture rouge va de 0,95 à 1,05 sur 1,9)

const TINTE = `{
  vec3 t = diffuseColor.rgb;
  float mx = max(t.r, max(t.g, t.b)), mn = min(t.r, min(t.g, t.b)), r = max(t.r, 0.001);
  float blanco = smoothstep(0.4, 0.58, mn);
  float rojo = smoothstep(0.45, 0.75, (t.r - max(t.g, t.b)) / r) * (1.0 - smoothstep(0.05, 0.12, (t.g - t.b) / r));
  float paja = smoothstep(2.0, 2.6, t.g / max(t.b, 0.001)) * (1.0 - smoothstep(1.9, 2.4, t.r / max(t.g, 0.001))) * (1.0 - blanco) * step(0.12, mx);
  float oscuro = (1.0 - smoothstep(0.1, 0.2, mx)) * (1.0 - rojo);
  float piel = (1.0 - blanco) * (1.0 - rojo) * (1.0 - paja) * (1.0 - oscuro);
  vec3 ropa = mix(uPantalon, uCamisa, smoothstep(${(CINTURA - 0.02).toFixed(2)}, ${(CINTURA + 0.02).toFixed(2)}, vAlto));
  vec3 c = mix(t, t * ropa, blanco);
  c = mix(c, uFaja * (t.r / 0.55), rojo);
  c = mix(c, t * uSombrero, paja);
  c = mix(c, t * uPelo, oscuro);
  c = mix(c, t * uPiel, piel);
  diffuseColor.rgb = c;
}`;

// Habille un visiteur (le groupe renvoyé par crear) : variante i. Renvoie la variante.
export function vestir(g, i) {
  const V = INVITADOS[i % INVITADOS.length];
  g.traverse((o) => {
    if (!o.isMesh || !o.material.map) return;
    const m = o.material.clone();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uCamisa: { value: V.camisa }, uPantalon: { value: V.pantalon }, uFaja: { value: V.faja }, uSombrero: { value: V.sombrero }, uPelo: { value: V.pelo }, uPiel: { value: V.piel } });
      s.vertexShader = 'varying float vAlto;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlto = position.y;');
      s.fragmentShader = 'varying float vAlto;\nuniform vec3 uCamisa, uPantalon, uFaja, uSombrero, uPelo, uPiel;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + TINTE);
    };
    m.customProgramCacheKey = () => 'invitado';
    o.material = m;
  });
  // la taille et la carrure : le modèle de crear() fait 1,75 m
  const raiz = g.userData.raiz, k = raiz.scale.y * V.talla / g.userData.alto;
  raiz.position.y *= V.talla / g.userData.alto; raiz.scale.set(k * V.ancho, k, k * V.ancho); g.userData.alto = V.talla;
  return V;
}
