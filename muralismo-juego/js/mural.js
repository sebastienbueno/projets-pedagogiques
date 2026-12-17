// Une fresque plaquée sur le mur d'enduit réel de la galerie.
// Les « plaques d'enduit » ne sont pas dessinées : là où la fresque est encore cachée, elle n'est simplement pas affichée,
// et c'est le mur du monde 3D qui se voit. Seules de fines fissures sont peintes par-dessus. L'image n'est jamais modifiée.
import * as THREE from 'three';
import { recursos } from './cargador.js';
import { patio, luz, enCuadro } from './escena.js';
import { PATIO } from './patio.js';
import { NETO, pegar } from './neto.js';

const RES = 768;
// Générateur pseudo-aléatoire à graine : les bords d'une plaque sont toujours les mêmes
const azar = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

// Une photo prise de biais montre la fresque en trapèze, avec un peu de mur autour. Si OBRAS.json donne les quatre coins de la
// fresque dans la photo (« fresco_en_foto », en pixels du fichier : haut gauche, haut droite, bas droite, bas gauche), on
// l'affiche redressée : la même photo, ramenée au rectangle, sans l'agrandir. Le fichier n'est pas touché. Fait une fois.
const rectas = new WeakMap();
function recta(obra, img) {
  const q = obra.fresco_en_foto;
  if (!img || !q) return img;
  if (rectas.has(img)) return rectas.get(img);
  const W = img.naturalWidth, H = img.naturalHeight, k = document.createElement('canvas'); k.width = W; k.height = H;
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dy1 * dx2, g = (sx * dy2 - sy * dx2) / det, h = (dx1 * sy - dy1 * sx) / det;
  const foto = (u, v) => { const w = g * u + h * v + 1; return [((x1 - x0 + g * x1) * u + (x3 - x0 + h * x3) * v + x0) / w, ((y1 - y0 + g * y1) * u + (y3 - y0 + h * y3) * v + y0) / w]; };
  const c = k.getContext('2d'), N = 40;
  // par petits triangles : chacun reçoit son morceau de photo par une transformation affine (un rien élargi, pour ne laisser aucune couture)
  const triangulo = (d, s) => {
    const mx = (d[0][0] + d[1][0] + d[2][0]) / 3, my = (d[0][1] + d[1][1] + d[2][1]) / 3;
    c.save(); c.beginPath();
    d.forEach(([x, y], i) => { const l = Math.hypot(x - mx, y - my) || 1, X = x + (x - mx) / l * 1.2, Y = y + (y - my) / l * 1.2; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); });
    c.closePath(); c.clip();
    const den = (s[0][0] - s[2][0]) * (s[1][1] - s[2][1]) - (s[1][0] - s[2][0]) * (s[0][1] - s[2][1]);
    const eje = (j) => {
      const a = ((d[0][j] - d[2][j]) * (s[1][1] - s[2][1]) - (d[1][j] - d[2][j]) * (s[0][1] - s[2][1])) / den;
      const b = ((d[1][j] - d[2][j]) * (s[0][0] - s[2][0]) - (d[0][j] - d[2][j]) * (s[1][0] - s[2][0])) / den;
      return [a, b, d[2][j] - a * s[2][0] - b * s[2][1]];
    };
    const X = eje(0), Y = eje(1);
    c.transform(X[0], Y[0], X[1], Y[1], X[2], Y[2]); c.drawImage(img, 0, 0); c.restore();
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u0 = i / N, u1 = (i + 1) / N, v0 = j / N, v1 = (j + 1) / N;
    const D = [[u0 * W, v0 * H], [u1 * W, v0 * H], [u1 * W, v1 * H], [u0 * W, v1 * H]], S = [foto(u0, v0), foto(u1, v0), foto(u1, v1), foto(u0, v1)];
    triangulo([D[0], D[1], D[2]], [S[0], S[1], S[2]]); triangulo([D[0], D[2], D[3]], [S[0], S[2], S[3]]);
  }
  rectas.set(img, k); return k;
}

export class Mural {
  // piezas : { nom de la plaque : [[x0, y0, x1, y1], …] } en fractions de l'image, origine en haut à gauche
  // z : la profondeur du plan de la fresque (par défaut 9 cm devant l'enduit du fond)
  // encima : le trou est tracé après le monde 3D (grand mur ; voir plus bas)
  constructor({ id, x, abajo = 1.05, alto = 3.4, piezas = {}, z = PATIO.muroFondo + 0.09, encima = false }) {
    const obra = recursos.obras.obras[id], img = recta(obra, recursos.imagenes[id]);
    this.obra = obra; this.alto = alto; this.ancho = alto * obra.proporcion_ancho_alto;
    this.x = x; this.z = z; this.abajo = abajo; this.piezas = piezas; this.sucio = false; this.limpias = []; this.cubiertas = new Set(Object.keys(piezas));
    this.trozos = {};      // éclats restants de chaque plaque
    this.grupo = new THREE.Group();
    this.grupo.position.set(x, abajo + alto / 2, z);
    const geo = new THREE.PlaneGeometry(this.ancho, alto);

    const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    this.cw = RES; this.ch = Math.round(RES / obra.proporcion_ancho_alto);
    if (img) {
      this.mascara = lienzo(this.cw, this.ch); this.texMascara = new THREE.CanvasTexture(this.mascara);
      this.rascado = lienzo(this.cw, this.ch);   // ce que le pinceau a déjà dégagé sous les plaques encore en place (niveau 3)
      if (NETO) {
        // L'image nette est dans la page, sous le canvas (js/neto.js) ; ici, le rendu 3D laisse un trou transparent là où la
        // fresque est découverte. Dessiné avant le monde 3D (renderOrder −1) : la brume et ce qui passe devant restent devant.
        this.fresco = new THREE.Mesh(geo, new THREE.ShaderMaterial({
          uniforms: { mascara: { value: this.texMascara } }, transparent: true, blending: THREE.NoBlending,
          vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'uniform sampler2D mascara; varying vec2 vUv; void main() { if (texture2D(mascara, vUv).g < 0.5) discard; gl_FragColor = vec4(0.0); }',
        }));
        // Grand mur (encima) : vu de loin, le monde 3D fusionne ses points en gros points flous, dont certains passent devant la
        // fresque et la voilent. Rien du décor n'y est devant la fresque : le trou est tracé après lui, qui ne la couvre plus.
        // Les personnages et les objets, tracés avant, restent devant (test de profondeur).
        this.fresco.renderOrder = encima ? 1 : -1;
        this.imagen = img; this.hoja = lienzo(img.naturalWidth || img.width, img.naturalHeight || img.height);   // l'image à sa taille, seulement éclairée
        const x0 = x - this.ancho / 2, x1 = x + this.ancho / 2, y1 = abajo + alto;
        const esquinas = [new THREE.Vector3(x0, y1, z), new THREE.Vector3(x1, y1, z), new THREE.Vector3(x1, abajo, z), new THREE.Vector3(x0, abajo, z)];
        this.neto = pegar(this.hoja, this.hoja.width, this.hoja.height, () => esquinas);
      } else {
        this.imagen = img;   // (la loupe du niveau 4 y lit l'image)
        const mapa = new THREE.Texture(img); mapa.colorSpace = THREE.SRGBColorSpace; mapa.needsUpdate = true; mapa.anisotropy = 4;
        this.fresco = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: mapa, alphaMap: this.texMascara, alphaTest: 0.5 }));
      }
      this.grupo.add(this.fresco);
    }
    // Par-dessus : fissures fines ; et, si l'image est absente, le titre et l'auteur peints sur le mur nu
    this.trazos = lienzo(this.cw * 2, this.ch * 2); this.texTrazos = new THREE.CanvasTexture(this.trazos);
    this.texTrazos.colorSpace = THREE.SRGBColorSpace; this.texTrazos.anisotropy = 4;
    this.capa = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.texTrazos, transparent: true, depthWrite: false }));
    this.capa.position.z = 0.006; this.capa.renderOrder = 2; this.grupo.add(this.capa);

    for (const [n, rects] of Object.entries(piezas)) this.trozos[n] = this.partir(n, rects);
    this.grietas = {};   // fissures supplémentaires pendant la chute : { nom : progression 0..1 }
    this.luz(); this.pintar();
    patio.escena.add(this.grupo);
  }

  // La fresque reçoit la lumière de la galerie : à l'ombre, réchauffée comme le décor.
  // Ternie (niveau 3) : la même image, presque sans couleur et assombrie, comme encrassée, sauf là où la peinture l'a déjà
  // nettoyée (« limpias » : des disques qui grandissent, chacun borné à son détail). Rien n'est flou ; l'image n'est pas modifiée.
  luz() {
    if (!this.fresco) return;
    const c = luz.tarde ? [0.70, 0.52, 0.45] : luz.calida ? [0.80, 0.75, 0.66] : [0.78, 0.76, 0.74];
    if (!this.hoja) return this.fresco.material.color.setRGB(...c.map((v) => this.sucio ? 0.5 * v + 0.45 : v), THREE.SRGBColorSpace);
    const k = this.hoja.getContext('2d'), W = this.hoja.width, H = this.hoja.height;
    k.save(); k.globalAlpha = 1; k.globalCompositeOperation = 'source-over'; k.drawImage(this.imagen, 0, 0);
    if (this.sucio) {
      // un voile de poussière clair (couleur de l'enduit) : les couleurs restent reconnaissables, seulement passées
      k.globalCompositeOperation = 'saturation'; k.globalAlpha = 0.3; k.fillStyle = '#808080'; k.fillRect(0, 0, W, H);
      k.globalCompositeOperation = 'source-over'; k.globalAlpha = 0.5; k.fillStyle = '#EFE6D0'; k.fillRect(0, 0, W, H);
      k.globalAlpha = 1;
      for (const l of this.limpias) {
        if (l.r <= 0) continue;
        k.save(); k.beginPath();
        for (const [x0, y0, x1, y1] of l.rects) k.rect(x0 * W, y0 * H, (x1 - x0) * W, (y1 - y0) * H);
        k.clip(); k.beginPath(); k.arc(l.u * W, l.v * H, l.r * Math.hypot(W, H), 0, 7); k.clip();
        k.drawImage(this.imagen, 0, 0); k.restore();
      }
    }
    k.globalCompositeOperation = 'multiply'; k.fillStyle = `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`; k.fillRect(0, 0, W, H);
    k.restore();
  }
  // Toute la fresque ternie (vrai) ou propre (faux)
  ensuciar(v = true) { this.sucio = v; this.limpias = []; this.luz(); }
  // La peinture nettoie un détail : un disque part du point touché (u, v, en fractions) et grandit jusqu'à couvrir les
  // rectangles « rects ». dur : en secondes. Renvoie une promesse.
  limpiar(rects, u, v, dur = 0.9) {
    if (!this.sucio) return Promise.resolve();
    const l = { rects, u, v, r: 0 }, fin = Math.max(...rects.flatMap(([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]
      .map(([a, b]) => Math.hypot((a - u) * this.ancho, (b - v) * this.alto) / Math.hypot(this.ancho, this.alto)))) + 0.01;
    this.limpias.push(l);
    let t = 0;
    return new Promise((listo) => {
      const quitar = enCuadro((dt) => {
        t += dt; const k = Math.min(1, t / dur); l.r = fin * (1 - (1 - k) * (1 - k)); this.luz();
        if (k >= 1) { quitar(); listo(); }
      });
    });
  }
  // Toute la fresque, depuis son centre
  limpiarTodo(dur = 1.6) { return this.limpiar([[0, 0, 1, 1]], 0.5, 0.5, dur).then(() => this.ensuciar(false)); }

  // Découpe une plaque en éclats irréguliers (quadrilatères aux sommets décalés)
  partir(nombre, rects) {
    const r = azar(nombre.length * 7919 + nombre.charCodeAt(0) * 104729), out = [];
    for (const [x0, y0, x1, y1] of rects) {
      const nx = Math.max(1, Math.round((x1 - x0) / 0.16)), ny = Math.max(1, Math.round((y1 - y0) / 0.16));
      const P = [];
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        // les sommets intérieurs sont décalés ; ceux du bord glissent seulement le long du bord
        P.push([x0 + (x1 - x0) * (i + (i > 0 && i < nx ? (r() - .5) * .5 : 0)) / nx, y0 + (y1 - y0) * (j + (j > 0 && j < ny ? (r() - .5) * .5 : 0)) / ny]);
      }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i;
        out.push({ p: [P[a], P[a + 1], P[a + nx + 2], P[a + nx + 1]], borde: [j === 0, i === nx - 1, j === ny - 1, i === 0], s: Math.floor(r() * 1e6) });
      }
    }
    return out;
  }

  // Trace un éclat ; ses côtés extérieurs sont irréguliers (dents de quelques millimètres)
  camino(c, t, k, crece = 0) {
    const r = azar(t.s), W = this.cw * k, H = this.ch * k;
    c.beginPath();
    t.p.forEach((a, i) => {
      const b = t.p[(i + 1) % 4], n = t.borde[i] ? 7 : 1;
      for (let m = 0; m < n; m++) {
        const u = m / n, d = t.borde[i] && m ? (r() - .35) * 0.012 : 0;
        const px = a[0] + (b[0] - a[0]) * u, py = a[1] + (b[1] - a[1]) * u;
        const nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny) || 1;
        const x = (px - nx / l * (d + crece)) * W, y = (py - ny / l * (d + crece)) * H;
        if (!i && !m) c.moveTo(x, y); else c.lineTo(x, y);
      }
    });
    c.closePath();
  }

  pintar() {
    if (this.mascara) {
      const c = this.mascara.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, this.cw, this.ch); c.fillStyle = '#000';
      for (const n of Object.keys(this.trozos)) for (const t of this.trozos[n]) { this.camino(c, t, 1, 0.004); c.fill(); }
      c.drawImage(this.rascado, 0, 0);
      this.texMascara.needsUpdate = true;
    }
    const c = this.trazos.getContext('2d'), W = this.trazos.width, H = this.trazos.height;
    c.clearRect(0, 0, W, H); c.lineJoin = 'round';
    if (!this.fresco) this.rotular(c, W, H);
    // Fissures fines : le contour des plaques encore en place, plus quelques cheveux à l'intérieur
    // sur une grande fresque, vue de loin, le trait est plus épais et plus sombre
    const grande = this.alto > 5;
    c.strokeStyle = luz.tarde ? `rgba(40,18,14,${grande ? .7 : .5})` : `rgba(38,29,24,${grande ? .62 : .42})`;
    for (const n of Object.keys(this.trozos)) {
      const abierta = this.grietas[n] || 0;
      for (const t of this.trozos[n]) {
        const r = azar(t.s + 5);
        c.lineWidth = grande ? 3.4 : 1.6; c.beginPath();
        t.p.forEach((a, i) => { const b = t.p[(i + 1) % 4]; if (t.borde[i] || r() < 0.22 + abierta * 0.9) { c.moveTo(a[0] * W, a[1] * H); this.cabello(c, a, b, W, H, r); } });
        c.stroke();
      }
    }
    this.texTrazos.needsUpdate = true;
  }
  cabello(c, a, b, W, H, r) {
    for (let m = 1; m <= 5; m++) { const u = m / 5, d = m < 5 ? (r() - .5) * 0.006 : 0; c.lineTo((a[0] + (b[0] - a[0]) * u + d) * W, (a[1] + (b[1] - a[1]) * u + d) * H); }
  }

  // Sans l'image : le mur d'enduit nu, avec seulement le titre et l'auteur
  rotular(c, W, H) {
    c.strokeStyle = 'rgba(38,29,24,.5)'; c.lineWidth = 5; c.strokeRect(6, 6, W - 12, H - 12);
    c.fillStyle = 'rgba(38,29,24,.82)'; c.textAlign = 'center';
    const lineas = (txt, fuente, y, paso) => { c.font = fuente; const pal = txt.split(' '); let l = '', n = 0;
      for (const p of pal) { if (l && c.measureText(l + ' ' + p).width > W * 0.84) { c.fillText(l, W / 2, y + n++ * paso); l = p; } else l = l ? l + ' ' + p : p; }
      c.fillText(l, W / 2, y + n * paso); return y + (n + 1) * paso; };
    const y = lineas(this.obra.titulo.toUpperCase(), `${Math.round(W * 0.085)}px Slab`, H * 0.44, W * 0.1);
    lineas(this.obra.autor, `700 ${Math.round(W * 0.055)}px AH`, y + W * 0.01, W * 0.07);
  }

  // La plaque se fissure un instant, sans tomber (pendant la présentation)
  amagar(nombre, dur = 1.6) {
    let t = 0;
    return new Promise((fin) => {
      const quitar = enCuadro((dt) => {
        t += dt; const k = t < 0.4 ? t / 0.4 : t < dur - 0.4 ? 1 : Math.max(0, (dur - t) / 0.4);
        this.grietas[nombre] = k; this.pintar();
        if (t >= dur) { delete this.grietas[nombre]; this.pintar(); quitar(); fin(); }
      });
    });
  }

  // Entoure une partie de la fresque d'un cadre ocre à liseré sombre, tracé vers l'intérieur. rects : [[x0, y0, x1, y1], …] en
  // fractions de la fresque affichée (par défaut la zone de ce nom dans OBRAS.json) ; leur réunion donne un seul contour.
  // Une couche à part : l'image n'est pas touchée. marcar(null) efface le cadre.
  marcar(nombre, rects = nombre && this.obra.zonas?.[nombre]) {
    const W = this.cw, H = this.ch;
    if (!this.marca) {
      const k = document.createElement('canvas'); k.width = W; k.height = H;
      this.texMarca = new THREE.CanvasTexture(k); this.texMarca.colorSpace = THREE.SRGBColorSpace; this.texMarca.anisotropy = 4;
      this.marca = new THREE.Mesh(this.capa.geometry, new THREE.MeshBasicMaterial({ map: this.texMarca, transparent: true, depthWrite: false }));
      this.marca.position.z = 0.009; this.marca.renderOrder = 3; this.grupo.add(this.marca);
    }
    const c = this.texMarca.image.getContext('2d');
    c.clearRect(0, 0, W, H); this.marcada = nombre || null; this.marca.visible = !!nombre; this.texMarca.needsUpdate = true;
    if (!nombre || !rects) return;
    const lienzo = () => { const k = document.createElement('canvas'); k.width = W; k.height = H; return k; };
    // la forme rognée de d pixels sur tout son bord (y compris au bord de l'image)
    const forma = (d) => {
      const k = lienzo(), x = k.getContext('2d'); x.fillStyle = '#fff';
      for (const [x0, y0, x1, y1] of rects) x.fillRect(Math.round(x0 * W), Math.round(y0 * H), Math.round((x1 - x0) * W), Math.round((y1 - y0) * H));
      if (!d) return k;
      const r = lienzo(), y = r.getContext('2d'); y.drawImage(k, 0, 0); y.globalCompositeOperation = 'destination-in';
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) y.drawImage(k, dx * d, dy * d);
      return r;
    };
    const banda = (d0, d1, color) => {   // la bande comprise entre deux rognages, d'une seule couleur
      const k = forma(d0), x = k.getContext('2d');
      x.globalCompositeOperation = 'destination-out'; x.drawImage(forma(d1), 0, 0);
      x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, W, H);
      return k;
    };
    const g = Math.round(W * 0.016), l = Math.max(2, Math.round(W * 0.004));   // épaisseur du cadre et de son liseré
    c.drawImage(banda(0, g + 2 * l, '#261D18'), 0, 0); c.drawImage(banda(l, l + g, '#D9962B'), 0, 0);
  }

  // Le pinceau frotte une plaque encore en place (niveau 3) : l'enduit s'en va là où il passe, la fresque apparaît dessous.
  // u, v : le point frotté, en fractions de l'image ; radio : en mètres. Renvoie la part de la plaque déjà dégagée (0 à 1).
  frotar(nombre, u, v, radio) {
    const [x0, y0, x1, y1] = this.piezas[nombre][0], W = this.cw, H = this.ch, G = 10;
    const f = (this.frotes ||= {})[nombre] ||= { celdas: new Uint8Array(G * G), hechas: 0, grieta: 0, polvo: 0 };
    const ru = radio / this.ancho, rv = radio / this.alto;
    if (!this.cubiertas.has(nombre) || u < x0 - ru || u > x1 + ru || v < y0 - rv || v > y1 + rv) return f.hechas / (G * G);
    if (this.mascara) {
      for (const k of [this.rascado, this.mascara]) {
        const c = k.getContext('2d'); c.save(); c.beginPath(); c.rect(x0 * W, y0 * H, (x1 - x0) * W, (y1 - y0) * H); c.clip();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(u * W, v * H, ru * W, 0, 7); c.fill(); c.restore();
      }
      this.texMascara.needsUpdate = true;
    }
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      if (f.celdas[j * G + i]) continue;
      const cu = x0 + (x1 - x0) * (i + 0.5) / G, cv = y0 + (y1 - y0) * (j + 0.5) / G;
      if (Math.hypot((cu - u) * this.ancho, (cv - v) * this.alto) < radio) { f.celdas[j * G + i] = 1; f.hechas++; }
    }
    const k = f.hechas / (G * G), t = performance.now();
    if (t - f.polvo > 90 && u > x0 && u < x1 && v > y0 && v < y1) { f.polvo = t; this.polvo({ p: [[u, v], 0, [u, v]], s: (Math.random() * 1e6) | 0 }); }   // la poussière tombe sous le pinceau
    if (k - f.grieta >= 0.2) { f.grieta = k; this.grietas[nombre] = Math.min(1, 0.35 + k); this.pintar(); }   // les fissures gagnent le reste de la plaque
    return k;
  }
  // Le centre d'une plaque, dans le patio
  centro(nombre, destino = new THREE.Vector3()) {
    const [x0, y0, x1, y1] = this.piezas[nombre][0];
    return destino.set(this.x + ((x0 + x1) / 2 - 0.5) * this.ancho, this.abajo + (1 - (y0 + y1) / 2) * this.alto, this.z);
  }

  // Un point du mur (x, y) en fractions de la fresque (u, v), ou null s'il est hors d'elle
  fraccion(x, y) {
    const u = (x - this.x) / this.ancho + 0.5, v = 1 - (y - this.abajo) / this.alto;
    return u < 0 || u > 1 || v < 0 || v > 1 ? null : { u, v };
  }
  // Le centre d'un rectangle [x0, y0, x1, y1] (fractions), dans le patio
  punto([x0, y0, x1, y1], destino = new THREE.Vector3()) {
    return destino.set(this.x + ((x0 + x1) / 2 - 0.5) * this.ancho, this.abajo + (1 - (y0 + y1) / 2) * this.alto, this.z);
  }

  // Plaques déjà tombées, sans animation (l'accueil montre une fresque à moitié restaurée).
  abrir(nombres) { for (const n of nombres) { this.cubiertas.delete(n); this.trozos[n] = []; } this.pintar(); }

  // Une plaque se fissure puis tombe en poussière (0,8 s). Renvoie une promesse.
  descubrir(nombre) {
    if (!this.cubiertas.has(nombre)) return Promise.resolve();
    this.cubiertas.delete(nombre);
    const orden = this.trozos[nombre].slice().sort((a, b) => (b.p[0][1] - a.p[0][1]) + (azar(a.s)() - .5) * .3);
    const total = orden.length; let t = 0, caidos = 0;
    return new Promise((fin) => {
      const quitar = enCuadro((dt) => {
        t += dt;
        const antes = this.grietas[nombre] || 0; this.grietas[nombre] = Math.min(1, t / 0.3);
        const deben = t < 0.3 ? 0 : Math.min(total, Math.ceil((t - 0.3) / 0.5 * total));
        if (deben > caidos) {
          for (let i = caidos; i < deben; i++) { const tr = orden[i]; this.trozos[nombre].splice(this.trozos[nombre].indexOf(tr), 1); this.polvo(tr); }
          caidos = deben;
        }
        if (deben > 0 || this.grietas[nombre] - antes > 0.2 || t >= 0.3) this.pintar();
        if (t >= 0.8) { delete this.grietas[nombre]; this.pintar(); quitar(); fin(); }
      });
    });
  }

  // Éclats d'enduit qui tombent : de la teinte du mur réel
  polvo(tr) {
    const cx = (tr.p[0][0] + tr.p[2][0]) / 2, cy = (tr.p[0][1] + tr.p[2][1]) / 2, r = azar(tr.s + 11);
    const tinte = luz.tarde ? [0.44, 0.31, 0.27] : luz.calida ? [0.47, 0.41, 0.36] : [0.46, 0.41, 0.38];
    for (let i = 0; i < 5; i++) {
      const s = 0.05 + r() * 0.1, m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * (0.6 + r() * 0.6)), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...tinte.map((v) => v * (0.9 + r() * 0.25)), THREE.SRGBColorSpace) }));
      m.position.set((cx - .5) * this.ancho + (r() - .5) * 0.3, (.5 - cy) * this.alto + (r() - .5) * 0.3, 0.02 + r() * 0.05);
      m.rotation.z = r() * 6; this.grupo.add(m);
      const v = { x: (r() - .5) * 0.8, y: r() * 0.6, g: r() * 4 - 2 }; let t = 0;
      const quitar = enCuadro((dt) => {
        t += dt; v.y -= 9.8 * dt; m.position.x += v.x * dt; m.position.y += v.y * dt; m.rotation.z += v.g * dt;
        m.scale.setScalar(Math.max(0.01, 1 - t / 0.9));
        if (t > 0.9 || m.position.y < -this.alto / 2 - this.abajo + 0.25) { this.grupo.remove(m); m.geometry.dispose(); m.material.dispose(); quitar(); }
      });
    }
  }

  quitar() { patio.escena.remove(this.grupo); this.neto?.quitar(); }
}

// Grille régulière de plaques (niveau 1 : 2 colonnes sur 5 rangées)
export function rejilla(col, fil) {
  const p = {};
  for (let j = 0; j < fil; j++) for (let i = 0; i < col; i++) p[`p${j * col + i}`] = [[i / col, j / fil, (i + 1) / col, (j + 1) / fil]];
  return p;
}
