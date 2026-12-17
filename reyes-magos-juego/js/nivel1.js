// Nivel 1 — « Los tres Reyes » (desierto, noche).
import * as THREE from 'three';
import { asentar, cartel, texturaHalo } from './motor.js?v=26';
import { Figura, crearRey, crearCamello, tenir } from './personajes.js?v=26';
import { leerMando, tomarAccion } from './controles.js?v=26';
import * as ui from './interfaz.js?v=26';
import { REYES, IDS, NIVEL1 } from './textos.js?v=26';
import { crearSuelo, texturaEstrella } from './desierto.js?v=26';

const A = 'assets/';
const VEL = 4.3, RADIO_MUNDO = 27, ALCANCE = 2.7;
const HUECOS = [[-15, -7], [0, -19], [15, -7]];          // sitios de las tres jaimas
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export async function crear({ heroe: idHeroe, cargador, alTerminar }) {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(55, 1, 0.3, 400);
  const [cielo, texArena, gJaima, gPalmera, gCamello, ...gReyes] = await Promise.all([
    cargador.textura(A + 'cielos/cielo_desierto_noche_3072x1536.jpg'), cargador.textura(A + 'cielos/arena.jpg'), cargador.glb(A + 'objetos/jaima_ligera.glb'),
    cargador.glb(A + 'objetos/palmera_ligera.glb'), cargador.glb(A + 'personajes/camello_ligero.glb'),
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
    modelo.traverse(o => { if (o.isMesh) o.material = tenir(o.material, 0xc9892e, 'jaima'); });   // las tres jaimas del mismo color: hay que leer el cartel
    const j = asentar(modelo, 4.4); j.position.set(x, 0, z);
    const l = Math.hypot(x, z), dx = -x / l, dz = -z / l;           // la puerta mira al oasis
    j.rotation.y = Math.atan2(dx, dz); escena.add(j);
    const letrero = cartel(REYES[id].viene, { alto: 1.5 }); letrero.position.set(x, 6.0, z); escena.add(letrero);
    const zona = { x: x + dx * 4.3, z: z + dz * 4.3, r: 2.3 };
    const aro = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.3, 40), new THREE.MeshBasicMaterial({ color: 0xf4c65a, transparent: true, opacity: 0.85, fog: false }));
    aro.rotation.x = -Math.PI / 2; aro.position.set(zona.x, 0.05, zona.z); escena.add(aro);
    obstaculos.push({ x, z, r: 2.4 });
    jaimas[id] = { x, z, dx, dz, zona, aro, letrero, puesto: { x: x + dx * 3.1 - dz * 2.5, z: z + dz * 3.1 + dx * 2.5 } };
  });

  // ---------- personajes ----------
  const reyes = {};
  IDS.forEach((id, i) => { const r = crearRey(gReyes[i], id, sombra); r.estado = 'espera'; r.errores = 0; reyes[id] = r; escena.add(r.objeto); });
  const heroe = reyes[idHeroe]; heroe.estado = 'heroe'; heroe.objeto.position.set(0, 0, 9); heroe.objeto.rotation.y = Math.PI;
  IDS.filter(id => id !== idHeroe).forEach((id, i) => reyes[id].objeto.position.set(i ? 3.4 : -3.4, 0, 6));

  // El color del camello nunca es el de la ropa de su Rey: hay que leer la frase, no seguir los colores.
  const giro = 1 + Math.floor(Math.random() * 2), colorDe = Object.fromEntries(IDS.map((id, i) => [id, REYES[IDS[(i + giro) % 3]]]));
  const fraseDe = item => item.frase.replace(/verde|azul|rojo/, colorDe[item.camello].color);
  const camellos = {};
  IDS.forEach((id, i) => {
    const c = crearCamello(gCamello, colorDe[id].tinte, sombra); c.id = id; c.estado = 'espera'; c.esCamello = true;
    c.objeto.position.set([-6.5, 0, 6.5][i], 0, [-4.5, -8, -4.5][i]); c.objeto.rotation.y = [0.9, 0, -0.9][i];
    camellos[id] = c; escena.add(c.objeto);
  });
  [...IDS].sort(() => Math.random() - 0.5).forEach((id, i) => { camellos[id].objeto.position.x = [-6.5, 0, 6.5][i]; camellos[id].objeto.position.z = [-4.5, -8, -4.5][i]; });

  const estrella = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaEstrella(), depthWrite: false, fog: false, transparent: true, opacity: 0 }));
  estrella.position.set(0, 26, -60); estrella.scale.setScalar(1); escena.add(estrella);

  // ---------- estado del juego ----------
  // Parte A: se maneja a cada Rey por turno (primero el elegido) hasta su jaima.
  // Parte B: se maneja a cada camello por turno, el de la frase, hasta el Rey que le corresponde.
  const orden = [idHeroe, ...IDS.filter(id => id !== idHeroe)];
  let parte = 'A', turno = 0, activo = heroe, zonaActual = null;
  let pausa = 0, alAcabarPausa = null, indice = 0, erroresFrase = 0, primeras = 0, tiempo = 0, movido = false, terminado = false, cambiando = false;
  const ayudas = [];
  let yawCamara = Math.PI;                                  // la cámara mira hacia -Z
  ui.ponerConsigna(NIVEL1.consignaA); ui.ponerFrase(null); ui.ponerGlosa(NIVEL1.glosaA); ui.pictograma(true); ui.sinAccion(true);

  function ayuda(figura, texto, alturaY = 2.75) {
    if (figura.ayuda) return;
    const s = cartel(texto, { alto: 0.62, fondo: '#fdf8ea', tinta: '#0a1738' }); s.position.y = alturaY; figura.objeto.add(s); figura.ayuda = s; ayudas.push(figura);
  }
  function quitarAyuda(figura) { if (figura.ayuda) { figura.objeto.remove(figura.ayuda); figura.ayuda.material.map.dispose(); figura.ayuda.material.dispose(); figura.ayuda = null; } }

  const TOTAL = IDS.length + NIVEL1.camellos.length; let hechas = 0; ui.contador(0, TOTAL);      // una estrella por frase lograda
  function exito(frase, sinErrores, despues) {
    if (sinErrores) primeras++; ui.contador(++hechas, TOTAL);
    ui.ponerFrase(frase, true); ui.sonar('bien'); pausa = 2; alAcabarPausa = despues;
  }
  function tomarCamello() {
    const c = camellos[NIVEL1.camellos[indice].camello];
    activo = c; c.estado = 'heroe'; c.objeto.position.set(0, 0, 9); c.objeto.rotation.y = Math.PI; erroresFrase = 0; zonaActual = null; yawCamara = Math.PI;
    ui.ponerFrase(fraseDe(NIVEL1.camellos[indice]));
  }
  async function siguienteTurno() {
    cambiando = true; await ui.fundido(true);
    turno++; ui.ponerFrase(null); zonaActual = null; yawCamara = Math.PI;
    if (turno < orden.length) { activo = reyes[orden[turno]]; activo.estado = 'heroe'; activo.objeto.position.set(0, 0, 9); activo.objeto.rotation.y = Math.PI; }
    else {
      parte = 'B'; indice = 0; ayudas.forEach(quitarAyuda);
      for (const id of IDS) { const r = reyes[id], j = jaimas[id]; r.estado = 'colocado'; r.objeto.position.set(j.puesto.x, 0, j.puesto.z); r.jugar('Idle'); }
      ui.ponerConsigna(NIVEL1.consignaB); ui.ponerGlosa(NIVEL1.glosaB); tomarCamello();
    }
    colocarCamara(); await ui.fundido(false); cambiando = false;
  }
  async function siguienteCamello() {
    indice++;
    if (indice >= NIVEL1.camellos.length) return final();
    cambiando = true; await ui.fundido(true); tomarCamello(); colocarCamara(); await ui.fundido(false); cambiando = false;
  }
  function errorB() {
    erroresFrase++; ui.decirNo();
    if (erroresFrase >= 2) { const r = reyes[NIVEL1.camellos[indice].rey]; ayuda(r, REYES[r.id].nombre); }
  }

  function evaluarA() {
    let z = null; for (const id of IDS) if (dist(activo, jaimas[id].zona) < jaimas[id].zona.r) z = id;
    if (z === zonaActual) return; zonaActual = z; if (!z || pausa > 0) return;
    const r = activo;
    if (r.id === z) { r.estado = 'llega'; quitarAyuda(r); exito(REYES[z].frase, r.errores === 0, siguienteTurno); }
    else { r.errores++; ui.decirNo(); if (r.errores >= 2) ayuda(r, REYES[r.id].frase); }
  }
  function evaluarB() {
    let z = null; for (const id of IDS) if (dist(activo, jaimas[id].zona) < jaimas[id].zona.r) z = id;
    if (z === zonaActual) return; zonaActual = z; if (!z || pausa > 0) return;
    const item = NIVEL1.camellos[indice];
    if (z !== item.rey) return errorB();
    activo.estado = 'entregado'; activo.dueno = z; quitarAyuda(reyes[z]); reyes[z].jugar('Saluer');
    exito(item.frase, erroresFrase === 0, siguienteCamello);
  }

  async function final() {
    parte = 'fin'; ui.ponerFrase(null);
    await ui.fundido(true);
    ayudas.forEach(quitarAyuda);
    [...IDS].sort((a, b) => jaimas[a].x - jaimas[b].x).forEach((id, i) => {      // cada Rey delante de su jaima
      const c = camellos[id], r = reyes[id], x = (i - 1) * 4.2;
      c.objeto.position.set(x, 0, 12); c.objeto.rotation.y = (1 - i) * 0.22; c.jugar('horse_Idle1');
      r.objeto.position.set(x, 1.32, 12 - 0.25); r.objeto.rotation.y = c.objeto.rotation.y; r.sombra.visible = false; r.jugar('Saluer');
    });
    for (const id of IDS) { jaimas[id].aro.visible = false; jaimas[id].letrero.position.y = 8.6; }      // los carteles suben: no tapan a los Reyes montados
    camara.position.set(0, 2.2, 21.5); camara.lookAt(0, 4.3, 12);
    estrella.position.set(0, 17, -22); ui.modoCine(true);
    await ui.fundido(false);
    ui.sonar('estrella'); ui.sonar('camello'); tiempo = 0; terminado = true;
  }

  function empujar(p, radio) {
    for (const o of obstaculos) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + radio; if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } }
    const d = Math.hypot(p.x, p.z); if (d > RADIO_MUNDO) { p.x *= RADIO_MUNDO / d; p.z *= RADIO_MUNDO / d; }
  }
  function colocarCamara() {      // tercera persona, detrás del Rey que se maneja
    const p = activo.objeto.position, fx = Math.sin(yawCamara), fz = Math.cos(yawCamara);
    const lejos = activo.esCamello ? 8.6 : 6.6;
    camara.position.set(p.x - fx * lejos, activo.esCamello ? 3.8 : 3.1, p.z - fz * lejos); camara.lookAt(p.x + fx * 3, 2.1, p.z + fz * 3);
  }

  function actualizar(dt) {
    tiempo += dt;
    if (terminado) {
      const k = Math.min(1, tiempo / 2.2); estrella.material.opacity = k; estrella.scale.setScalar(3 + k * 11 + Math.sin(tiempo * 3) * 0.7); estrella.material.rotation = Math.sin(tiempo * 0.8) * 0.08;
      for (const id of IDS) { reyes[id].actualizar(dt); camellos[id].actualizar(dt); }
      if (tiempo > 6.5 && parte === 'fin') { parte = 'salida'; alTerminar({ primeras, total: TOTAL }); }
      return;
    }
    if (parte === 'fin') return;
    if (pausa > 0) { pausa -= dt; if (pausa <= 0) { const f = alAcabarPausa; alAcabarPausa = null; f?.(); } }
    tomarAccion();                                         // el botón no se usa en este nivel

    // la palanca se lee respecto a la cámara; izquierda y derecha hacen girar la vista
    const mando = leerMando(), p = activo.objeto.position, libre = activo.estado === 'heroe' && !cambiando;
    if (libre && mando.fuerza > 0.12) {
      if (!movido) { movido = true; ui.pictograma(false); ui.despertarAudio(); }
      yawCamara -= mando.x * 1.5 * dt;
      const ang = yawCamara + Math.atan2(-mando.x, mando.y), v = VEL * mando.fuerza;
      p.x += Math.sin(ang) * v * dt; p.z += Math.cos(ang) * v * dt; empujar(p, activo.esCamello ? 0.9 : 0.55);
      activo.mirarA(p.x + Math.sin(ang), p.z + Math.cos(ang), dt, activo.esCamello ? 5 : 9);
      activo.jugar(activo.esCamello ? 'horse_Walk' : 'Walking', { ritmo: activo.esCamello ? 0.8 + mando.fuerza * 0.6 : 0.6 + mando.fuerza * 0.9 });
    } else if (libre) activo.jugar(activo.esCamello ? 'horse_Idle1' : 'Idle');

    for (const id of IDS) {
      const r = reyes[id];
      if (r.estado === 'llega') { const j = jaimas[id]; if (r.irA(j.puesto.x, j.puesto.z, VEL, dt)) { r.estado = 'colocado'; r.jugar('Saluer'); } else r.jugar('Walking', { ritmo: 1.5 }); }
      else if (r.estado === 'colocado') r.mirarA(0, 0, dt, 4);
      else if (r.estado === 'espera') r.jugar('Idle');
      r.actualizar(dt);
      const c = camellos[id];
      if (c.estado === 'entregado') {      // va a colocarse al lado de su Rey y ya no se mueve
        const j = jaimas[c.dueno], x = j.x + j.dx * 3.4 - j.dz * 5.2, z = j.z + j.dz * 3.4 + j.dx * 5.2;
        if (c.irA(x, z, VEL * 0.8, dt, 0.25)) { c.estado = 'colocado'; c.jugar('horse_Idle1'); } else c.jugar('horse_Walk', { ritmo: 1.1 });
      } else if (c.estado === 'colocado') c.mirarA(0, -1, dt, 3);
      c.actualizar(dt);
    }
    if (!cambiando) { if (parte === 'A') evaluarA(); else if (parte === 'B') evaluarB(); }
    for (const id of IDS) jaimas[id].aro.material.opacity = 0.55 + Math.sin(tiempo * 3) * 0.3;
    if (!cambiando) colocarCamara();
  }

  return {
    escena, camara, actualizar,
    profe: {
      respuesta: () => parte === 'A' ? REYES[activo.id].viene : parte === 'B' && indice < NIVEL1.camellos.length ? colorDe[NIVEL1.camellos[indice].camello].color + ' → ' + REYES[NIVEL1.camellos[indice].rey].nombre : '',
      saltar() {
        if (cambiando || pausa > 0) return;
        if (parte === 'A') { const z = jaimas[activo.id].zona; activo.objeto.position.set(z.x, 0, z.z); }
        else if (parte === 'B' && indice < NIVEL1.camellos.length) { const z = jaimas[NIVEL1.camellos[indice].rey].zona; activo.objeto.position.set(z.x, 0, z.z); }
      },
    },
    // Solo para las pruebas automáticas.
    prueba: {
      ir(x, z) { activo.objeto.position.set(x, 0, z); },
      avanzar(t) { tiempo += t; },
      estado: () => ({ parte, turno, activo: activo.id, indice, pausa, primeras, hechas, cambiando,  terminado,
        reyes: Object.fromEntries(IDS.map(id => [id, { x: reyes[id].x, z: reyes[id].z, estado: reyes[id].estado, ayuda: !!reyes[id].ayuda }])),
        colores: Object.fromEntries(IDS.map(id => [id, colorDe[id].color])),
        camellos: Object.fromEntries(IDS.map(id => [id, { x: camellos[id].x, z: camellos[id].z, estado: camellos[id].estado }])),
        zonas: Object.fromEntries(IDS.map(id => [id, jaimas[id].zona])), heroe: { x: activo.x, z: activo.z } }),
    },
  };
}
