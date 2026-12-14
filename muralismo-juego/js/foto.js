// Outil, jamais chargé pendant le jeu : compose l'image fixe de l'écran d'accueil (assets/interfaz/portada.jpg).
// index.html#foto-portada l'ouvre ; herramientas/portada.cjs règle la composition et la photographie en haute définition.
// Seule la fresque d'Orozco y figure (Rivera reste protégé jusqu'en 2028).
import * as THREE from 'three';
import { patio, renderer, sombra, ambiente, usar } from './escena.js';
import { crear } from './cargador.js';
import { Personaje } from './personaje.js';
import { alturaSuelo } from './patio.js';
import { Mural, rejilla } from './mural.js';

const v = new THREE.Vector3();

export function fotoPortada() {
  usar(patio); ambiente('dia'); document.body.classList.add('foto');
  const mundo = new THREE.Group(); patio.escena.add(mundo); let mural = null;

  // cfg = { tam: [w, h, densité], cam: { pos, mira, fov }, cubiertas: [plaques encore couvertes], grieta: [plaque, 0..1],
  //         personajes: [{ n, x, z, r, clip, t, mano: { hueso, objeto, giro } }], objetos: [{ n, x, z, y, r, sombra }] }
  function componer(cfg) {
    mundo.clear(); mural?.quitar();
    mural = new Mural({ id: 'orozco_la_trinchera', x: 0, piezas: rejilla(3, 3) });
    mural.abrir(Object.keys(mural.piezas).filter((n) => !cfg.cubiertas.includes(n)));
    if (cfg.grieta) { mural.grietas[cfg.grieta[0]] = cfg.grieta[1]; mural.pintar(); }
    for (const o of cfg.objetos) {
      const g = crear(o.n); g.position.set(o.x, o.y ?? alturaSuelo(o.z), o.z); g.rotation.y = o.r || 0;
      if (o.sombra) g.add(sombra(o.sombra)); mundo.add(g);
    }
    for (const p of cfg.personajes) {
      const q = new Personaje(p.n); q.mixer.stopAllAction();
      const a = q.acciones[p.clip]; a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play();
      q.mixer.setTime(p.t || 0);
      q.g.position.set(p.x, alturaSuelo(p.z), p.z); q.g.rotation.y = p.r || 0; q.g.add(sombra(0.55)); mundo.add(q.g);
      if (p.mano) {   // un objet tenu à la main
        let hueso = null; q.g.traverse((o) => { if (o.isBone && new RegExp(p.mano.hueso + '$').test(o.name)) hueso = o; });
        q.g.updateMatrixWorld(true); hueso.getWorldPosition(v);
        const o = crear(p.mano.objeto); o.position.set(v.x + (p.mano.dx || 0), Math.max(q.g.position.y, v.y - o.userData.alto - 0.07), v.z + (p.mano.dz || 0));
        o.rotation.y = p.mano.giro || 0; mundo.add(o);
      }
    }
    const [w, h, d] = cfg.tam, cam = patio.camara;
    renderer.setPixelRatio(d); renderer.setSize(w, h);
    if (patio.spark) patio.spark.lodSplatCount = cfg.splats || 2500000;
    cam.position.set(...cfg.cam.pos); cam.fov = cfg.cam.fov; cam.aspect = w / h; cam.lookAt(...cfg.cam.mira);
    // décalage de l'image : le point visé passe à droite (la gauche est sous le tableau du titre)
    if (cfg.desvio) cam.setViewOffset(w, h, -w * cfg.desvio, 0, w, h); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }
  return { componer };
}
