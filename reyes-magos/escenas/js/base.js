// Socle commun des scènes « Reyes Magos » : rendu 1920 × 1080, décor Skybox,
// halo lumineux, sous-titres synchronisés mot par mot.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const L = 1920, H = 1080;
export const COULEURS = { nuit: 0x0b1230, or: 0xf4d58d, grenat: 0x8a1c2b, blanc: 0xffffff };

// Dernière passe : vignette douce, fondu au noir bleuté, conversion vers l'écran.
const PasseFinale = {
  uniforms: { tDiffuse: { value: null }, fondu: { value: 0 }, vignette: { value: 0.55 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float fondu; uniform float vignette; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c = c / (1.0 + max(c - 0.8, 0.0));              // épaule douce pour les hautes lumières
      float d = distance(vUv, vec2(0.5));
      c *= 1.0 - vignette * smoothstep(0.35, 0.85, d);
      c = mix(c, vec3(0.012, 0.02, 0.07), fondu);
      gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)), 1.0);
    }`,
};

export function creerStudio(conteneur) {
  const rendu = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  rendu.setSize(L, H);
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = THREE.PCFSoftShadowMap;
  rendu.toneMapping = THREE.NoToneMapping;
  conteneur.prepend(rendu.domElement);
  const cible = new THREE.WebGLRenderTarget(L, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(rendu, cible);
  const passeScene = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  composer.addPass(passeScene);
  const halo = new UnrealBloomPass(new THREE.Vector2(L, H), 0.55, 0.6, 0.82);
  composer.addPass(halo);
  const finale = new ShaderPass(PasseFinale);
  composer.addPass(finale);
  return {
    rendu, halo,
    // Rend un plan (scène + caméra) ; fondu de 0 (image) à 1 (noir bleuté).
    rendre(scene, camera, fondu = 0) {
      passeScene.scene = scene; passeScene.camera = camera;
      finale.uniforms.fondu.value = fondu;
      composer.render();
    },
  };
}

const chargeurTextures = new THREE.TextureLoader();
export function chargerCiel(url) {
  return new Promise((ok, ko) => chargeurTextures.load(url, (t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    ok(t);
  }, undefined, ko));
}

// Direction dans la scène d'un point du décor, donné en pixels sur l'image panoramique.
export function directionCiel(px, py, largeur = 2000, hauteur = 1000) {
  const az = (px / largeur - 0.5) * Math.PI * 2, el = (0.5 - py / hauteur) * Math.PI;
  return new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
}

// Étoile brillante : un disque lumineux et quatre branches, toujours face à la caméra.
export function creerEtoile(taille = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const d = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.08, 'rgba(255,244,210,0.95)');
  d.addColorStop(0.25, 'rgba(255,220,150,0.25)'); d.addColorStop(1, 'rgba(255,220,150,0)');
  g.fillStyle = d; g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = 'lighter';
  for (const [w, h] of [[250, 5], [5, 250]]) {
    const b = g.createRadialGradient(128, 128, 0, 128, 128, 125);
    b.addColorStop(0, 'rgba(255,250,230,0.95)'); b.addColorStop(1, 'rgba(255,250,230,0)');
    g.fillStyle = b; g.fillRect(128 - w / 2, 128 - h / 2, w, h);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  m.color.setScalar(2.2);
  const s = new THREE.Sprite(m);
  s.userData.taille = taille;
  s.userData.scintiller = (t) => { const k = taille * (1 + 0.1 * Math.sin(t * 3.1) + 0.05 * Math.sin(t * 7.3)); s.scale.set(k, k, 1); };
  s.userData.scintiller(0);
  return s;
}

// Minutage estimé d'une phrase quand la voix n'est pas encore là : durée de chaque mot
// proportionnelle à son nombre de syllabes. Remplacé par l'horodatage réel de la voix.
export function minutageEstime(phrase, debut = 0.7, parSyllabe = 0.21, pause = 0.07) {
  let t = debut;
  return phrase.split(' ').map((texte) => {
    const nu = texte.replace(/[^a-záéíóúüñ0-9]/gi, '');
    const syll = /^\d+$/.test(nu) ? 2 : Math.max(1, (nu.match(/[aeiouáéíóúü]+/gi) || []).length);
    const mot = { texte, t, d: syll * parSyllabe };
    t += mot.d + pause + (/[,.]$/.test(texte) ? 0.25 : 0);
    return mot;
  });
}

// Sous-titres : chaque mot passe du gris au doré quand il est prononcé, puis reste blanc.
export class SousTitres {
  constructor(conteneur, mots, { note = '', source = '' } = {}) {
    this.mots = mots;
    const bloc = document.createElement('div'); bloc.className = 'sous-titres';
    const ligne = document.createElement('p'); ligne.className = 'phrase';
    this.elements = mots.map((m) => { const s = document.createElement('span'); s.textContent = m.texte; ligne.append(s, ' '); return s; });
    bloc.append(ligne);
    if (note) { this.note = document.createElement('p'); this.note.className = 'note'; this.note.textContent = note; bloc.append(this.note); }
    conteneur.append(bloc);
    if (source) { const s = document.createElement('p'); s.className = 'source'; s.textContent = source; conteneur.append(s); }
  }
  debutDe(texte, n = 0) { const m = this.mots.filter((x) => x.texte.replace(/[^\p{L}\d]/gu, '').toLowerCase() === texte.toLowerCase())[n]; if (!m) throw new Error('Mot introuvable : ' + texte); return m.t; }
  get fin() { const m = this.mots[this.mots.length - 1]; return m.t + m.d; }
  afficher(t) {
    this.mots.forEach((m, i) => { this.elements[i].className = t < m.t ? 'avant' : t < m.t + m.d + 0.08 ? 'dit' : 'apres'; });
    if (this.note) this.note.style.opacity = t >= this.mots[this.mots.length - 1].t - 0.6 ? 1 : 0;
  }
}

// Générateur pseudo-aléatoire reproductible.
export function alea(graine) { let s = graine; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
