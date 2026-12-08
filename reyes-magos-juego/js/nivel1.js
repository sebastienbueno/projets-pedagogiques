// Nivel 1 — « Los tres Reyes » (desierto, noche).
import * as THREE from 'three';
import { asentar, cartel, texturaHalo } from './motor.js';
import { Figura, crearRey, crearCamello, tenir } from './personajes.js';
import { leerMando, tomarAccion, marcarAccionPosible } from './controles.js';
import * as ui from './interfaz.js';
import { REYES, IDS, NIVEL1 } from './textos.js';

const A = 'assets/';
const VEL = 4.3, RADIO_MUNDO = 27, ALCANCE = 2.7;
const HUECOS = [[-15, -7], [0, -19], [15, -7]];          // sitios de las tres jaimas
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Suelo: arena sacada del propio cielo, con manchas suaves de luz para que no se vea repetida.
function crearSuelo(tex) {
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping; tex.repeat.set(30, 30); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const g = new THREE.PlaneGeometry(340, 340, 56, 56), pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const v = 1.06 + 0.10 * Math.sin(x * 0.045 + Math.sin(y * 0.03) * 2) + 0.07 * Math.sin(y * 0.07 + x * 0.02) + 0.05 * Math.sin((x - y) * 0.13);
    col[i * 3] = v; col[i * 3 + 1] = v * 0.99; col[i * 3 + 2] = v * 0.96;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true })); m.rotation.x = -Math.PI / 2; return m;
}

function texturaEstrella() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const d = g.createRadialGradient(128, 128, 2, 128, 128, 126);
  d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.12, 'rgba(255,240,190,0.95)'); d.addColorStop(0.4, 'rgba(255,210,110,0.3)'); d.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = d; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(255,250,225,0.95)';
  for (let i = 0; i < 4; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 4); const l = i % 2 ? 70 : 126;
    g.beginPath(); g.moveTo(-l, 0); g.lineTo(0, -5); g.lineTo(l, 0); g.lineTo(0, 5); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function crear({ heroe: idHeroe, cargador, alTerminar }) {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(55, 1, 0.3, 400);
  const [cielo, texArena, gJaima, gPalmera, gCamello, ...gReyes] = await Promise.all([
    cargador.textura(A + 'cielos/cielo_desierto_noche_3072x1536.jpg'), cargador.textura(A + 'cielos/arena.jpg'), cargador.glb(A + 'objetos/jaima.glb'),
    cargador.glb(A + 'objetos/palmera.glb'), cargador.glb(A + 'personajes/camello.glb'),
    ...IDS.map(id => cargador.glb(A + `personajes/${id}.glb`))]);

  // ---------- decorado ----------
  cielo.mapping = THREE.EquirectangularReflectionMapping; cielo.colorSpace = THREE.SRGBColorSpace;
  escena.background = cielo; escena.backgroundRotation.y = Math.PI * 0.55;
  escena.fog = new THREE.Fog(0x8a6c42, 38, 150);
  escena.add(new THREE.HemisphereLight(0xbfd0ff, 0x8a6a3a, 1.9));
  const luna = new THREE.DirectionalLight(0xfff0d0, 1.6); luna.position.set(-6, 12, 8); escena.add(luna);
  escena.add(crearSuelo(texArena));
  const sombra = texturaHalo();

  const agua = new THREE.Mesh(new THREE.CircleGeometry(2.7, 32), new THREE.MeshBasicMaterial({ color: 0x2f6fb5 }));
  agua.rotation.x = -Math.PI / 2; agua.position.set(0, 0.04, -1); escena.add(agua);
  const orilla = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.5, 32), new THREE.MeshLambertMaterial({ color: 0x5f8f3a }));
  orilla.rotation.x = -Math.PI / 2; orilla.position.set(0, 0.03, -1); escena.add(orilla);

  const obstaculos = [{ x: 0, z: -1, r: 3.0 }];
  // palmeras: una sola malla repetida (InstancedMesh)
  const mallaPalmera = gPalmera.scene.getObjectByProperty('isMesh', true);
  const sitiosPalmera = [[-3.9, -2.8, 5.6], [3.8, -3.2, 6.2], [-2.2, -5.2, 4.8], [2.4, -5.4, 5.2], [-4.6, 0.6, 4.6], [4.7, 0.2, 5.0],
    [-9, 6, 5.5], [10, 7, 6], [-21, 3, 6.5], [21, -1, 5.8], [-8, -16, 6], [9, -15, 5.4], [-19, -17, 6.2], [18, -18, 6], [-14, 16, 6.4], [15, 17, 5.2]];
  const palmeras = new THREE.InstancedMesh(mallaPalmera.geometry, mallaPalmera.material, sitiosPalmera.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0);
  sitiosPalmera.forEach(([x, z, alto], i) => {
    const e = alto / 1.9; q.setFromAxisAngle(eje, i * 2.4);
    m4.compose(new THREE.Vector3(x, 0.95 * e, z), q, new THREE.Vector3(e, e, e)); palmeras.setMatrixAt(i, m4);
    obstaculos.push({ x, z, r: 0.45 });
  });
  escena.add(palmeras);

  // jaimas: una por Rey, en un sitio sacado al azar
  const huecos = [...HUECOS].sort(() => Math.random() - 0.5);
  const jaimas = {};
  IDS.forEach((id, i) => {
    const [x, z] = huecos[i], modelo = gJaima.scene.clone();
    modelo.traverse(o => { if (o.isMesh) o.material = tenir(o.material, REYES[id].tinte, 'jaima'); });
    const j = asentar(modelo, 4.4); j.position.set(x, 0, z);
    const l = Math.hypot(x, z), dx = -x / l, dz = -z / l;           // la puerta mira al oasis
    j.rotation.y = Math.atan2(dx, dz); escena.add(j);
    const letrero = cartel(REYES[id].viene, { alto: 1.5 }); letrero.position.set(x, 6.0, z); escena.add(letrero);
    const zona = { x: x + dx * 4.3, z: z + dz * 4.3, r: 2.3 };
    const aro = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.3, 40), new THREE.MeshBasicMaterial({ color: 0xf4c65a, transparent: true, opacity: 0.85, fog: false }));
    aro.rotation.x = -Math.PI / 2; aro.position.set(zona.x, 0.05, zona.z); escena.add(aro);
    obstaculos.push({ x, z, r: 2.4 });
    jaimas[id] = { x, z, dx, dz, zona, aro, puesto: { x: x + dx * 3.1 - dz * 2.5, z: z + dz * 3.1 + dx * 2.5 } };
  });

  // ---------- personajes ----------
  const reyes = {};
  IDS.forEach((id, i) => { const r = crearRey(gReyes[i], id, sombra); r.estado = 'espera'; r.errores = 0; reyes[id] = r; escena.add(r.objeto); });
  const heroe = reyes[idHeroe]; heroe.estado = 'heroe'; heroe.objeto.position.set(0, 0, 9); heroe.objeto.rotation.y = Math.PI;
  IDS.filter(id => id !== idHeroe).forEach((id, i) => reyes[id].objeto.position.set(i ? 2.6 : -2.6, 0, 3.4));

  const camellos = {};
  IDS.forEach((id, i) => {
    const c = crearCamello(gCamello, REYES[id].tinte, sombra); c.id = id; c.estado = 'espera';
    c.objeto.position.set([-6.5, 0, 6.5][i], 0, [-4.5, -8, -4.5][i]); c.objeto.rotation.y = [0.9, 0, -0.9][i];
    camellos[id] = c; escena.add(c.objeto);
  });
  [...IDS].sort(() => Math.random() - 0.5).forEach((id, i) => { camellos[id].objeto.position.x = [-6.5, 0, 6.5][i]; camellos[id].objeto.position.z = [-4.5, -8, -4.5][i]; });

  const marca = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.2, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false }));
  marca.rotation.x = -Math.PI / 2; marca.visible = false; escena.add(marca);
  const estrella = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaEstrella(), depthWrite: false, fog: false, transparent: true, opacity: 0 }));
  estrella.position.set(0, 26, -60); estrella.scale.setScalar(1); escena.add(estrella);

  // ---------- estado del juego ----------
  let parte = 'A', seguidor = null, zonaActual = null, reyCerca = null, pausa = 0, alAcabarPausa = null;
  let indice = 0, erroresFrase = 0, heroeColocado = false, primeras = 0, tiempo = 0, movido = false, terminado = false;
  const ayudas = [];
  let yawCamara = Math.PI;                                  // la cámara mira hacia -Z
  ui.ponerConsigna(NIVEL1.consignaA); ui.ponerFrase(null); ui.ponerGlosa(NIVEL1.glosaA); ui.pictograma(true);

  // Guía sin palabras: flechas que botan sobre lo que hay que ir a buscar, luego sobre los sitios adonde llevarlo,
  // y la etiqueta « Acción » sobre el personaje cuando el botón sirve.
  const matFlecha = new THREE.MeshBasicMaterial({ color: 0xffd34d, fog: false }), geoFlecha = new THREE.ConeGeometry(0.42, 0.95, 4);
  const flechas = [0, 1, 2].map(() => { const f = new THREE.Mesh(geoFlecha, matFlecha); f.rotation.x = Math.PI; f.visible = false; escena.add(f); return f; });
  const etiquetaAccion = cartel('Acción', { alto: 0.7, fondo: '#f4c65a', tinta: '#0a1738', borde: '#fdf8ea' }); etiquetaAccion.visible = false; escena.add(etiquetaAccion);
  function guiar(tocable) {
    let metas = [];
    if (pausa <= 0) {
      if (parte === 'A') {
        const libres = IDS.filter(id => reyes[id].estado === 'espera');
        if (seguidor) metas = IDS.map(id => [jaimas[id].zona.x, 2.3, jaimas[id].zona.z]);
        else if (libres.length) metas = libres.map(id => [reyes[id].x, 3.3, reyes[id].z]);
        else if (!heroeColocado) metas = IDS.map(id => [jaimas[id].zona.x, 2.3, jaimas[id].zona.z]);
      } else if (parte === 'B') {
        if (seguidor) metas = IDS.filter(id => id !== idHeroe).map(id => [reyes[id].x, 3.3, reyes[id].z]);
        else metas = IDS.filter(id => camellos[id].estado === 'espera').map(id => [camellos[id].x, 3.9, camellos[id].z]);
      }
    }
    flechas.forEach((f, i) => { f.visible = i < metas.length; if (f.visible) { f.position.set(metas[i][0], metas[i][1] + Math.abs(Math.sin(tiempo * 4)) * 0.45, metas[i][2]); f.rotation.y = tiempo * 2; } });
    etiquetaAccion.visible = !!tocable;
    if (tocable) { etiquetaAccion.position.set(tocable.x, parte === 'A' ? 2.75 : 3.3, tocable.z); for (const f of flechas) if (Math.hypot(f.position.x - tocable.x, f.position.z - tocable.z) < 0.5) f.visible = false; }
  }

  function ayuda(figura, texto, alturaY = 2.75) {
    if (figura.ayuda) return;
    const s = cartel(texto, { alto: 0.62, fondo: '#fdf8ea', tinta: '#0a1738' }); s.position.y = alturaY; figura.objeto.add(s); figura.ayuda = s; ayudas.push(figura);
  }
  function quitarAyuda(figura) { if (figura.ayuda) { figura.objeto.remove(figura.ayuda); figura.ayuda.material.map.dispose(); figura.ayuda.material.dispose(); figura.ayuda = null; } }

  function exito(frase, sinErrores, despues) {
    if (sinErrores) primeras++;
    ui.ponerFrase(frase, true); ui.sonar('bien'); pausa = 2; alAcabarPausa = despues;
  }
  function comprobarFinA() {
    if (heroeColocado && IDS.every(id => id === idHeroe || reyes[id].estado === 'colocado' || reyes[id].estado === 'llega')) empezarB();
    else ui.ponerFrase(null);
  }
  function empezarB() { parte = 'B'; indice = 0; erroresFrase = 0; seguidor = null; ui.ponerConsigna(NIVEL1.consignaB); ui.ponerGlosa(NIVEL1.glosaB); ui.ponerFrase(NIVEL1.camellos[0].frase); }
  function siguienteFrase() {
    indice++; erroresFrase = 0;
    if (indice < NIVEL1.camellos.length) ui.ponerFrase(NIVEL1.camellos[indice].frase); else final();
  }
  function errorB() {
    erroresFrase++; ui.decirNo();
    if (erroresFrase >= 2) { const r = reyes[NIVEL1.camellos[indice].rey]; ayuda(r, REYES[r.id].nombre); }
  }
  function entregar(camello, rey) {
    camello.estado = 'entregado'; camello.dueno = rey; seguidor = null; quitarAyuda(rey); heroe.jugar('Idle');
    exito(NIVEL1.camellos[indice].frase, erroresFrase === 0, siguienteFrase);
  }

  function accion() {
    if (pausa > 0 || parte === 'fin') return;
    if (parte === 'A') {
      let mejor = null, d0 = ALCANCE;
      for (const id of IDS) { const r = reyes[id]; if (r.estado !== 'espera' && r.estado !== 'sigue') continue; const d = dist(heroe, r); if (d < d0) { d0 = d; mejor = r; } }
      if (!mejor) return;
      if (seguidor && seguidor !== mejor) seguidor.estado = 'espera';
      if (mejor.estado === 'sigue') { mejor.estado = 'espera'; seguidor = null; } else { mejor.estado = 'sigue'; seguidor = mejor; }
      ui.sonar('toque');
    } else {
      let mejor = null, d0 = ALCANCE + 0.6;
      for (const id of IDS) { const c = camellos[id]; if (c.estado === 'entregado') continue; const d = dist(heroe, c); if (d < d0) { d0 = d; mejor = c; } }
      if (!mejor) return;
      const item = NIVEL1.camellos[indice];
      if (mejor.estado === 'sigue') { mejor.estado = 'espera'; seguidor = null; ui.sonar('toque'); return; }
      if (mejor.id !== item.camello) { errorB(); return; }
      mejor.estado = 'sigue'; seguidor = mejor; ui.sonar('toque');
      if (item.rey === idHeroe) entregar(mejor, heroe);
    }
  }

  function evaluarA() {
    let z = null; for (const id of IDS) if (dist(heroe, jaimas[id].zona) < jaimas[id].zona.r) z = id;
    if (z === zonaActual) return; zonaActual = z; if (!z || pausa > 0) return;
    if (seguidor) {
      const r = seguidor;
      if (r.id === z) { r.estado = 'llega'; seguidor = null; quitarAyuda(r); exito(REYES[z].frase, r.errores === 0, comprobarFinA); }
      else { r.errores++; ui.decirNo(); if (r.errores >= 2) ayuda(r, REYES[r.id].frase); }
    } else if (!heroeColocado && z === idHeroe) { heroeColocado = true; exito(REYES[z].frase, true, comprobarFinA); }
  }
  function evaluarB() {
    let cerca = null; for (const id of IDS) if (id !== idHeroe && dist(heroe, reyes[id]) < 3.6) cerca = id;
    if (cerca === reyCerca) return; reyCerca = cerca;
    if (!cerca || pausa > 0 || !seguidor) return;
    if (cerca === NIVEL1.camellos[indice].rey) entregar(seguidor, reyes[cerca]); else errorB();
  }

  async function final() {
    parte = 'fin'; ui.ponerFrase(null); marca.visible = false; guiar(null); marcarAccionPosible(false);
    await ui.fundido(true);
    ayudas.forEach(quitarAyuda);
    IDS.forEach((id, i) => {
      const c = camellos[id], r = reyes[id], x = (i - 1) * 4.2;
      c.objeto.position.set(x, 0, 12); c.objeto.rotation.y = (1 - i) * 0.22; c.jugar('horse_Idle1');
      r.objeto.position.set(x, 1.32, 12 - 0.25); r.objeto.rotation.y = c.objeto.rotation.y; r.sombra.visible = false; r.jugar('Saluer');
    });
    for (const id of IDS) jaimas[id].aro.visible = false;
    camara.position.set(0, 2.2, 21.5); camara.lookAt(0, 4.3, 12);
    estrella.position.set(0, 17, -22); ui.modoCine(true);
    await ui.fundido(false);
    ui.sonar('estrella'); tiempo = 0; terminado = true;
  }

  function empujar(p, radio) {
    for (const o of obstaculos) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + radio; if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } }
    const d = Math.hypot(p.x, p.z); if (d > RADIO_MUNDO) { p.x *= RADIO_MUNDO / d; p.z *= RADIO_MUNDO / d; }
  }
  function seguir(fig, lider, distancia, dt, andar, quieto, ritmo) {
    if (dist(fig, lider) > distancia) { fig.irA(lider.x, lider.z, VEL * 1.08, dt, distancia - 0.2); empujar(fig.objeto.position, 0.5); fig.jugar(andar, { ritmo }); }
    else fig.jugar(quieto);
  }

  function actualizar(dt) {
    tiempo += dt;
    if (terminado) {
      const k = Math.min(1, tiempo / 2.2); estrella.material.opacity = k; estrella.scale.setScalar(3 + k * 11 + Math.sin(tiempo * 3) * 0.7); estrella.material.rotation = Math.sin(tiempo * 0.8) * 0.08;
      for (const id of IDS) { reyes[id].actualizar(dt); camellos[id].actualizar(dt); }
      if (tiempo > 6.5 && parte === 'fin') { parte = 'salida'; alTerminar({ primeras, total: 6 }); }
      return;
    }
    if (parte === 'fin') return;
    if (pausa > 0) { pausa -= dt; if (pausa <= 0) { const f = alAcabarPausa; alAcabarPausa = null; f?.(); } }

    // héroe: la palanca se lee respecto a la cámara; izquierda y derecha hacen girar la vista
    const mando = leerMando(), p = heroe.objeto.position;
    if (mando.fuerza > 0.12) {
      if (!movido) { movido = true; ui.pictograma(false); ui.despertarAudio(); }
      yawCamara -= mando.x * 1.5 * dt;
      const ang = yawCamara + Math.atan2(-mando.x, mando.y) , v = VEL * mando.fuerza;
      p.x += Math.sin(ang) * v * dt; p.z += Math.cos(ang) * v * dt; empujar(p, 0.55);
      heroe.mirarA(p.x + Math.sin(ang), p.z + Math.cos(ang), dt); heroe.jugar('Walking', { ritmo: 0.6 + mando.fuerza * 0.9 });
    } else heroe.jugar('Idle');
    if (tomarAccion()) accion();

    for (const id of IDS) {
      const r = reyes[id];
      if (r.estado === 'sigue') seguir(r, heroe, 1.9, dt, 'Walking', 'Idle', 1.5);
      else if (r.estado === 'llega') { const j = jaimas[id]; if (r.irA(j.puesto.x, j.puesto.z, VEL, dt)) { r.estado = 'colocado'; r.jugar('Saluer'); } else r.jugar('Walking', { ritmo: 1.5 }); }
      else if (r.estado === 'colocado') r.mirarA(0, 0, dt, 4);
      else if (r.estado === 'espera') r.jugar('Idle');
      r.actualizar(dt);
      const c = camellos[id];
      if (c.estado === 'sigue') seguir(c, heroe, 3.0, dt, 'horse_Walk', 'horse_Idle1', 1.3);
      else if (c.estado === 'entregado') seguir(c, c.dueno, c.dueno === heroe ? 3.0 : 2.4, dt, 'horse_Walk', 'horse_Idle1', 1.3);
      c.actualizar(dt);
    }
    if (parte === 'A') evaluarA(); else if (parte === 'B') evaluarB();

    // aro blanco bajo lo que se puede tocar con Acción
    let tocable = null, d0 = parte === 'A' ? ALCANCE : ALCANCE + 0.6;
    if (pausa <= 0) for (const id of IDS) {
      const f = parte === 'A' ? reyes[id] : camellos[id];
      if (parte === 'A' ? (f.estado !== 'espera') : (f.estado !== 'espera')) continue;
      const d = dist(heroe, f); if (d < d0) { d0 = d; tocable = f; }
    }
    marca.visible = !!tocable; marcarAccionPosible(!!tocable); guiar(tocable);
    if (tocable) { marca.position.set(tocable.x, 0.06, tocable.z); marca.scale.setScalar((parte === 'A' ? 1 : 1.5) * (1 + Math.sin(tiempo * 6) * 0.06)); }
    for (const id of IDS) jaimas[id].aro.material.opacity = 0.55 + Math.sin(tiempo * 3) * 0.3;

    // cámara en tercera persona, detrás del héroe
    const fx = Math.sin(yawCamara), fz = Math.cos(yawCamara);
    camara.position.set(p.x - fx * 6.6, 3.1, p.z - fz * 6.6); camara.lookAt(p.x + fx * 3, 2.1, p.z + fz * 3);
  }

  return {
    escena, camara, actualizar,
    // Solo para las pruebas automáticas y el modo profesor.
    prueba: {
      ir(x, z) { heroe.objeto.position.set(x, 0, z); }, accion,
      estado: () => ({ parte, indice, pausa, primeras, heroeColocado, seguidor: seguidor?.id || null, terminado,
        reyes: Object.fromEntries(IDS.map(id => [id, { x: reyes[id].x, z: reyes[id].z, estado: reyes[id].estado, ayuda: !!reyes[id].ayuda }])),
        camellos: Object.fromEntries(IDS.map(id => [id, { x: camellos[id].x, z: camellos[id].z, estado: camellos[id].estado }])),
        zonas: Object.fromEntries(IDS.map(id => [id, jaimas[id].zona])), heroe: { x: heroe.x, z: heroe.z } }),
    },
  };
}
