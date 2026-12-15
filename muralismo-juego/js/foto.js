// Outil, jamais chargé pendant le jeu : compose l'image fixe de l'écran d'accueil (assets/interfaz/portada.jpg).
// index.html#foto-portada l'ouvre ; herramientas/portada.cjs règle la composition et la photographie en haute définition.
// Seule la fresque d'Orozco y figure (Rivera reste protégé jusqu'en 2028).
import * as THREE from 'three';
import { patio, renderer, sombra, ambiente, usar } from './escena.js';
import { crear } from './cargador.js';
import { Personaje } from './personaje.js';
import { alturaSuelo } from './patio.js';
import { Mural, rejilla } from './mural.js';
import { SplatEdit, SplatEditSdf } from 'spark';

const v = new THREE.Vector3(), q = new THREE.Quaternion();
const azar = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

export function fotoPortada() {
  usar(patio); ambiente('dia'); document.body.classList.add('foto');
  const mundo = new THREE.Group(); patio.escena.add(mundo); let mural = null, retoques = [];
  const base = { amb: patio.luces.ambiente.intensity, sol: patio.luces.sol.intensity, pos: patio.luces.sol.position.clone() };

  // cfg = { tam: [w, h, densité], cam: { pos, mira, fov }, desvio, ambiente: 'dia' | 'tarde', tinte: couleur du décor,
  //         luz: { ambiente, sol, solPos, solColor, extra: [{ color, i, pos, mira }] }   lumières propres à la photo (modèles),
  //         zonas: [{ tipo: 'box' | 'sphere' | 'ellipsoid', pos, tam, color: [r, v, b], borde, radio, fuera }]   ombre et lumière du décor,
  //         mural: { col, fil, alto, abajo, x, dz, tono: [r, v, b] }, cubiertas: [plaques encore couvertes], grieta: [plaque, 0..1],
  //         cae: [plaque, part tombée 0..1]   une plaque en train de tomber, figée,
  //         personajes: [{ n, x, z, y, r, clip, t, alto, sombra, pose: [retouches du clip, voir posar()],
  //                        mano: { hueso, objeto, giro, dx, dy, dz }   pendu sous la main
  //                            | { hueso, objeto, rot: [x, y, z], pos: [x, y, z], agarre: [x, y, z], inclina } }],   tenu dans la main
  //         objetos: [{ n, x, z, y, r, sombra }] }
  function componer(cfg) {
    mundo.clear(); mural?.quitar();
    ambiente(cfg.ambiente || 'dia', { calida: cfg.bruma !== false });   // « bruma: false » : sans la brume de chaux du fond
    if (cfg.tinte) { patio.splat.recolor.set(cfg.tinte); patio.splat.updateVersion(); }
    const L = cfg.luz || {};
    patio.luces.ambiente.intensity = L.ambiente ?? base.amb; patio.luces.sol.intensity = L.sol ?? base.sol;
    patio.luces.sol.position.copy(L.solPos ? v.set(...L.solPos) : base.pos);
    if (L.solColor) patio.luces.sol.color.set(L.solColor);
    for (const e of L.extra || []) {   // lumières d'appoint : elles n'éclairent que les modèles (le décor est un nuage de points déjà éclairé)
      const d = new THREE.DirectionalLight(e.color, e.i); d.position.set(...e.pos); d.target.position.set(...(e.mira || [0, 1, 0]));
      mundo.add(d, d.target);
    }

    // Ombre et lumière du décor : dans chaque zone, les points du patio sont multipliés par une couleur (le bord de la zone est progressif)
    retoques.forEach((e) => patio.splat.remove(e)); retoques = [];
    for (const z of cfg.zonas || []) {
      const sdf = new SplatEditSdf({ type: z.tipo || 'box', color: new THREE.Color(...z.color), radius: z.radio || 0, invert: !!z.fuera });
      sdf.position.set(...z.pos); sdf.scale.set(...(z.tam || [1, 1, 1])); mundo.add(sdf);
      const e = new SplatEdit({ rgbaBlendMode: 'multiply', softEdge: z.borde ?? 0.3, sdfs: [sdf] }); patio.splat.add(e); retoques.push(e);
    }

    const M = cfg.mural || {};
    mural = new Mural({ id: 'orozco_la_trinchera', x: M.x || 0, alto: M.alto || 3.4, abajo: M.abajo ?? 1.05, piezas: rejilla(M.col || 3, M.fil || 3) });
    if (M.tono && mural.fresco) mural.fresco.material.color.setRGB(...M.tono, THREE.SRGBColorSpace);
    mural.grupo.position.z += M.dz || 0;   // un peu décollée du mur : les points du mur ne passent plus devant elle
    mural.abrir(Object.keys(mural.piezas).filter((n) => !cfg.cubiertas.includes(n)));
    if (cfg.grieta) mural.grietas[cfg.grieta[0]] = cfg.grieta[1];
    if (cfg.cae) caer(...cfg.cae);
    mural.pintar();

    for (const o of cfg.objetos || []) {
      const g = crear(o.n, o.alto || null); g.position.set(o.x, o.y ?? alturaSuelo(o.z), o.z); g.rotation.y = o.r || 0;
      if (o.sombra) g.add(sombra(o.sombra)); mundo.add(g);
    }
    const alSol = [];
    for (const p of cfg.personajes) {
      const k = new Personaje(p.n, p.alto || null); k.mixer.stopAllAction();
      const a = k.acciones[p.clip]; a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play();
      k.mixer.setTime(p.t || 0);
      k.g.position.set(p.x, p.y ?? alturaSuelo(p.z), p.z); k.g.rotation.y = p.r || 0;
      if (p.pose) posar(k.g, p.pose);
      if (p.sombra !== 0) k.g.add(sombra(p.sombra || 0.55));
      const G = new THREE.Group(); G.userData.suelo = k.g.position.y; G.add(k.g); mundo.add(G);   // le personnage et ce qu'il tient
      if (p.sol && cfg.sol) alSol.push(G);
      for (const m of [].concat(p.mano || [])) {   // un objet tenu à la main
        let hueso = null; k.g.traverse((o) => { if (o.isBone && new RegExp(m.hueso + '$').test(o.name)) hueso = o; });
        k.g.updateMatrixWorld(true); hueso.getWorldPosition(v);
        const o = crear(m.objeto, m.alto || null);
        if (m.rot) {   // tenu dans la main : suit l'orientation de la main
          hueso.getWorldQuaternion(q);
          if (m.inclina) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), m.inclina));   // penché, face à l'objectif
          o.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...m.rot)));
          o.position.copy(v).add(new THREE.Vector3(...(m.pos || [0, 0, 0])).applyQuaternion(q));
          // « agarre » : le point de l'objet (dans son propre repère, en mètres) qui vient à cet endroit de la main, le manche par exemple
          if (m.agarre) o.position.sub(new THREE.Vector3(...m.agarre).applyQuaternion(o.quaternion));
        } else {       // pendu à la main (le pot par son anse) : reste droit
          o.position.set(v.x + (m.dx || 0), Math.max(k.g.position.y, v.y - o.userData.alto - 0.07 + (m.dy || 0)), v.z + (m.dz || 0));
          o.rotation.y = m.giro || 0;
        }
        G.add(o);
      }
    }
    const [w, h, d] = cfg.tam, cam = patio.camara;
    for (const g of alSol) mundo.add(proyectar(g, cfg.sol));
    renderer.setPixelRatio(d); renderer.setSize(w, h);
    if (patio.spark) patio.spark.lodSplatCount = cfg.splats || 2500000;
    cam.position.set(...cfg.cam.pos); cam.fov = cfg.cam.fov; cam.aspect = w / h; cam.lookAt(...cfg.cam.mira);
    // décalage de l'image : le point visé passe à droite (ou à gauche si « desvio » est négatif)
    if (cfg.desvio) cam.setViewOffset(w, h, -w * cfg.desvio, 0, w, h); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }

  // Retouche de la pose d'un clip, os par os et dans l'ordre donné (l'épaule avant le coude, le coude avant la main) :
  //   { hueso: 'LeftArm', hacia: [x, y, z] }   l'os pointe par là, dans le repère du personnage (x : sa gauche, y : le haut, z : devant lui)
  //   { hueso: 'LeftHandThumb1', hacia: [x, y, z], en: 'LeftHand' }   ou dans le repère d'un autre os (la main : y vers les doigts, z hors de la paume)
  //   { hueso: 'LeftHand', gira: [x, y, z] }   l'os tourne encore sur ses propres axes (radians) ; s'ajoute à la pose du clip
  //   { hueso: 'LeftHand(Index|Middle|Ring|Pinky)1', ... }   une expression vaut pour tous les os qu'elle désigne (ici : la première phalange des quatre doigts)
  function posar(g, pose) {
    const buscar = (nombre) => { const re = new RegExp('(?:^|:|rig)(?:' + nombre + ')$'), huesos = []; g.traverse((o) => { if (o.isBone && re.test(o.name)) huesos.push(o); }); return huesos; };
    for (const e of pose) {
      for (const h of buscar(e.hueso)) {
        if (e.hacia) {
          g.updateMatrixWorld(true);
          const hijo = h.children.find((c) => c.isBone);   // l'os va vers son premier enfant ; le dernier d'un doigt, le long de son axe y
          const ahora = hijo ? hijo.getWorldPosition(new THREE.Vector3()).sub(h.getWorldPosition(new THREE.Vector3())).normalize() : new THREE.Vector3(0, 1, 0).applyQuaternion(h.getWorldQuaternion(new THREE.Quaternion()));
          const marco = (e.en ? buscar(e.en)[0] : g).getWorldQuaternion(new THREE.Quaternion());
          const giro = new THREE.Quaternion().setFromUnitVectors(ahora, new THREE.Vector3(...e.hacia).normalize().applyQuaternion(marco));
          const padre = h.parent.getWorldQuaternion(new THREE.Quaternion());
          h.quaternion.premultiply(padre.clone().invert().multiply(giro).multiply(padre));
        }
        if (e.gira) h.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...e.gira)));
      }
    }
    g.updateMatrixWorld(true);
  }

  // Une plaque en train de tomber, figée : ses morceaux du bas se sont détachés et tombent devant la fresque, en gravats.
  // cae = [plaque, part détachée 0..1, teinte de l'enduit [r, v, b]]
  function caer(nombre, parte, tono = [0.62, 0.56, 0.48]) {
    const orden = mural.trozos[nombre].slice().sort((a, b) => b.p[0][1] - a.p[0][1]), n = Math.round(orden.length * parte);
    const color = (k) => new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...tono.map((c) => c * k), THREE.SRGBColorSpace), side: THREE.DoubleSide });
    mural.grietas[nombre] = 1;
    orden.slice(0, n).forEach((tr, i) => {
      mural.trozos[nombre].splice(mural.trozos[nombre].indexOf(tr), 1);
      const cx = (tr.p[0][0] + tr.p[2][0]) / 2, cy = (tr.p[0][1] + tr.p[2][1]) / 2, r = azar(tr.s + 11);
      const x0 = (cx - .5) * mural.ancho, y0 = (.5 - cy) * mural.alto;
      for (let j = 0; j < 4; j++) {   // quelques gravats par morceau : un polygone irrégulier, doublé d'un aplat sombre décalé (son épaisseur)
        const lados = 5 + Math.floor(r() * 2), radio = 0.06 + r() * 0.1, giro = r() * 6;
        const forma = new THREE.Shape(Array.from({ length: lados }, (_, k) => { const a = giro + (k + (r() - .5) * 0.5) / lados * Math.PI * 2, l = radio * (0.6 + r() * 0.5); return new THREE.Vector2(Math.cos(a) * l, Math.sin(a) * l * 0.8); }));
        const t = 0.1 + 0.11 * i + r() * 0.28, g = new THREE.Group(), cara = new THREE.Mesh(new THREE.ShapeGeometry(forma), color(0.8 + r() * 0.3)), canto = new THREE.Mesh(cara.geometry, color(0.4));
        canto.position.set(0.022, -0.022, -0.01); g.add(canto, cara);
        g.position.set(x0 + (r() - .5) * 0.55 + (r() - .5) * 0.5 * t, y0 + (r() - .5) * 0.4 - 4.9 * t * t, 0.1 + 0.5 * t);
        mural.grupo.add(g);
      }
      for (let j = 0; j < 7; j++) {   // miettes
        const s = 0.025 + r() * 0.045, u = 0.05 + r() * 0.5, m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * (0.6 + r() * 0.6)), color(0.8 + r() * 0.3));
        m.position.set(x0 + (r() - .5) * 0.7 + (r() - .5) * 0.8 * u, y0 + (r() - .5) * 0.45 - 4.9 * u * u, 0.05 + r() * 0.4 * u);
        m.rotation.z = r() * 6; mural.grupo.add(m);
      }
    });
  }

  // Ombre portée d'un personnage au soleil : sa silhouette vue depuis le soleil, posée à plat sur le sol.
  // Un aplat brun à bord net, comme une ombre peinte (aucun flou). sol = { dir: [x, y, z] sens de la lumière, fuerza, y }
  function proyectar(g, sol) {
    const dir = new THREE.Vector3(...sol.dir).normalize(), caja = new THREE.Box3().setFromObject(g).expandByScalar(0.35), c = caja.getCenter(new THREE.Vector3());
    const ojo = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60); ojo.position.copy(c).addScaledVector(dir, -20); ojo.lookAt(c); ojo.updateMatrixWorld(true);
    const inv = ojo.matrixWorldInverse, lim = new THREE.Box3();
    for (const x of [caja.min.x, caja.max.x]) for (const y of [caja.min.y, caja.max.y]) for (const z of [caja.min.z, caja.max.z]) lim.expandByPoint(v.set(x, y, z).applyMatrix4(inv));
    Object.assign(ojo, { left: lim.min.x, right: lim.max.x, bottom: lim.min.y, top: lim.max.y }); ojo.updateProjectionMatrix();
    // la silhouette, seule, dans une texture
    const rt = new THREE.WebGLRenderTarget(2048, 2048), E = patio.escena, antes = { fondo: E.background, mat: E.overrideMaterial, splat: patio.splat.visible, spark: patio.spark.visible };
    const ocultos = [...mundo.children, mural.grupo].filter((o) => o !== g && o.visible); ocultos.forEach((o) => { o.visible = false; });
    const discos = []; g.traverse((o) => { if (o.material?.map && o.geometry?.type === 'CircleGeometry') { discos.push(o); o.visible = false; } });
    E.background = null; E.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff }); patio.splat.visible = false; patio.spark.visible = false;
    const color = new THREE.Color(); renderer.getClearColor(color); const alfa = renderer.getClearAlpha();
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(E, ojo); renderer.setRenderTarget(null); renderer.setClearColor(color, alfa);
    E.background = antes.fondo; E.overrideMaterial = antes.mat; patio.splat.visible = antes.splat; patio.spark.visible = antes.spark;
    ocultos.forEach((o) => { o.visible = true; }); discos.forEach((o) => { o.visible = true; });
    // le rectangle vu par le soleil, glissé le long de la lumière jusqu'au sol
    const y = sol.y ?? (g.userData.suelo ?? g.position.y) + 0.03, P = [[ojo.left, ojo.bottom], [ojo.right, ojo.bottom], [ojo.right, ojo.top], [ojo.left, ojo.top]].map(([a, b]) => {
      const p = new THREE.Vector3(a, b, 0).applyMatrix4(ojo.matrixWorld); return p.addScaledVector(dir, (y - p.y) / dir.y); });
    const geo = new THREE.BufferGeometry().setFromPoints(P); geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: rt.texture, color: sol.color || 0x261D18, transparent: true, opacity: sol.fuerza ?? 0.4, depthWrite: false, side: THREE.DoubleSide }));
    m.renderOrder = 1; return m;
  }

  // L'image telle quelle, lue dans le canvas (PNG)
  function todo() { renderer.render(patio.escena, patio.camara); return renderer.domElement.toDataURL('image/png'); }

  // Caches pour l'étalonnage, sur fond transparent : les modèles (personnages et objets) ou, avec « obra », la fresque seule
  function mate(que = 'modelos') {
    const E = patio.escena, antes = { fondo: E.background, splat: patio.splat.visible, spark: patio.spark.visible };
    const ocultos = []; mundo.traverse((o) => { if (o.isMesh && o.material?.transparent && o.visible) { ocultos.push(o); o.visible = false; } });   // ombres
    E.background = null; patio.splat.visible = false; patio.spark.visible = false; mural.grupo.visible = que === 'obra'; mundo.visible = que !== 'obra';
    renderer.render(E, patio.camara); const url = renderer.domElement.toDataURL('image/png');
    E.background = antes.fondo; patio.splat.visible = antes.splat; patio.spark.visible = antes.spark; mural.grupo.visible = true; mundo.visible = true;
    ocultos.forEach((o) => { o.visible = true; });
    return url;
  }

  // Les clips de chaque personnage et leur durée (pour choisir une pose)
  const clips = () => Object.fromEntries(['aprendiz_chica', 'aprendiz_chico', 'maestra_muralista'].map((n) => [n, crear(n).userData.clips.map((c) => `${c.name} ${c.duration.toFixed(2)}`)]));
  return { componer, clips, todo, mate };
}
