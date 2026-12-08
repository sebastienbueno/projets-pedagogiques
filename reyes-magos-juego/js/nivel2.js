// Nivel 2 — « El camino de la estrella » (desierto, noche).
// Cabalgada por una pista que serpentea entre dunas: se acelera o se frena, se esquivan o se saltan las rocas,
// se recogen estrellas, y en cada puerta de tres arcos se pasa bajo el verbo correcto.
import * as THREE from 'three';
import { asentar, texturaHalo } from './motor.js';
import { crearRey, crearCamello } from './personajes.js';
import { leerMando, tomarAccion } from './controles.js';
import * as ui from './interfaz.js';
import { REYES, NIVEL2 } from './textos.js';
import { texturaEstrella } from './desierto.js';

const A = 'assets/';
const CARRIL = 5.7, ANCHO_PISTA = 8.6, LEJOS = 78, PASO = 3, LADO = 76;      // malla del terreno: LADO × LADO casillas de PASO metros
const ALTO_ARCO = 5.6, ANCHO_ARCO = 3.3, N_ROCAS = 14, N_ESTRELLAS = 12, N_PALMERAS = 26;
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// La pista: su centro en x según z, y la altura del terreno (llano que ondula en la pista, dunas a los lados).
const centro = z => 15 * Math.sin(z * 0.011) + 6 * Math.sin(z * 0.029 + 1);
function altura(x, z) {
  const k = suave(ANCHO_PISTA + 1, 34, Math.abs(x - centro(z)));
  const dunas = 5 + 3.4 * Math.sin(x * 0.06 + z * 0.045) + 2.2 * Math.sin(x * 0.13 - z * 0.09 + 2);
  return 1.0 * Math.sin(z * 0.043) + 0.5 * Math.sin(z * 0.105 + 1) + k * Math.max(0.6, dunas);
}

function letrero() {                               // panel del arco: la forma verbal, dibujada en un lienzo
  const c = document.createElement('canvas'); c.width = 768; c.height = 216; const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 1.5), new THREE.MeshBasicMaterial({ map: t, fog: false }));
  m.escribir = (texto, fondo = '#fdf8ea', tinta = '#0a1738') => {
    g.fillStyle = fondo; g.fillRect(0, 0, 768, 216); g.strokeStyle = '#0a1738'; g.lineWidth = 14; g.strokeRect(7, 7, 754, 202);
    g.fillStyle = tinta; g.font = '700 142px "Atkinson Hyperlegible", Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(texto, 384, 116, 716); t.needsUpdate = true;
  };
  return m;
}

function crearTerreno(tex) {
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const g = new THREE.PlaneGeometry(LADO * PASO, LADO * PASO, LADO, LADO); g.rotateX(-Math.PI / 2);
  const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const malla = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true })); malla.frustumCulled = false;
  const base = Float32Array.from(g.attributes.position.array); let ox = NaN, oz = NaN;
  malla.seguir = (x, z) => {                       // la malla salta de casilla en casilla: los vértices no « nadan »
    const cx = Math.round(x / PASO) * PASO, cz = Math.round((z - 62) / PASO) * PASO; if (cx === ox && cz === oz) return; ox = cx; oz = cz;
    const p = g.attributes.position, c = g.attributes.color, uv = g.attributes.uv;
    for (let i = 0; i < n; i++) {
      const wx = base[i * 3] + cx, wz = base[i * 3 + 2] + cz, h = altura(wx, wz);
      p.setXYZ(i, wx, h, wz); uv.setXY(i, wx / 11.3, wz / 11.3);
      const luz = THREE.MathUtils.clamp(1.0 + (altura(wx - 1.5, wz) - altura(wx + 1.5, wz)) * 0.16 + (altura(wx, wz + 1.5) - altura(wx, wz - 1.5)) * 0.10, 0.5, 1.45);
      c.setXYZ(i, luz, luz * 0.99, luz * 0.95);
    }
    p.needsUpdate = c.needsUpdate = uv.needsUpdate = true;
  };
  return malla;
}

export async function crear({ heroe: idHeroe, cargador, alTerminar }) {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(60, 1, 0.3, 600);
  const [cielo, texArena, gArco, gPalmera, gCamello, gRey] = await Promise.all([
    cargador.textura(A + 'cielos/cielo_desierto_noche_3072x1536.jpg'), cargador.textura(A + 'cielos/arena.jpg'),
    cargador.glb(A + 'objetos/arco_piedra.glb'), cargador.glb(A + 'objetos/palmera.glb'),
    cargador.glb(A + 'personajes/camello.glb'), cargador.glb(A + `personajes/${idHeroe}.glb`)]);

  cielo.mapping = THREE.EquirectangularReflectionMapping; cielo.colorSpace = THREE.SRGBColorSpace;
  escena.background = cielo; escena.backgroundRotation.y = Math.PI * 0.55;
  const niebla = new THREE.Fog(0x8a6c42, 60, 125); escena.fog = niebla;
  const luzCielo = new THREE.HemisphereLight(0xbfd0ff, 0x8a6a3a, 1.9); escena.add(luzCielo);
  const luna = new THREE.DirectionalLight(0xfff0d0, 1.6); luna.position.set(-6, 12, 8); escena.add(luna);
  const terreno = crearTerreno(texArena); escena.add(terreno);
  const sombra = texturaHalo();

  // héroe montado en su camello
  const camello = crearCamello(gCamello, REYES[idHeroe].tinte, sombra), rey = crearRey(gRey, idHeroe, sombra);
  const jinete = new THREE.Group(); jinete.rotation.order = 'YXZ'; jinete.add(camello.objeto, rey.objeto); rey.sombra.visible = false;
  escena.add(jinete); camello.jugar('horse_Walk', { ritmo: 1.5 });

  // palmeras en las dunas (una malla repetida), sembradas por tramos de pista
  const mallaPalmera = gPalmera.scene.getObjectByProperty('isMesh', true);
  const palmeras = new THREE.InstancedMesh(mallaPalmera.geometry, mallaPalmera.material, N_PALMERAS); palmeras.frustumCulled = false; escena.add(palmeras);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), esc = new THREE.Vector3();

  // rocas (una malla repetida) y estrellas que recoger
  const rocas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0x9a7b58, flatShading: true }), N_ROCAS);
  rocas.frustumCulled = false; escena.add(rocas);
  const datosRoca = Array.from({ length: N_ROCAS }, () => ({ x: 0, z: 1e9, r: 1, vx: 0, giro: 0 }));
  const texEstrella = texturaEstrella();
  const estrellas = Array.from({ length: N_ESTRELLAS }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texEstrella, depthWrite: false, fog: false, transparent: true }));
    s.scale.setScalar(2.4); s.visible = false; escena.add(s); return s; });

  // tres arcos y sus letreros
  const arcos = [-1, 0, 1].map(c => {
    const modelo = gArco.scene.clone(), a = asentar(modelo, ALTO_ARCO); a.scale.x = ANCHO_ARCO / (ALTO_ARCO / 1.9);
    const l = letrero(); l.position.set(0, ALTO_ARCO - 0.55, 0.335 * ALTO_ARCO / 1.9 + 0.05);
    const g = new THREE.Group(); g.add(a, l); g.visible = false; escena.add(g);
    return { grupo: g, letrero: l, forma: '', lado: c, x: 0 };
  });

  const estrella = new THREE.Sprite(new THREE.SpriteMaterial({ map: texEstrella, depthWrite: false, fog: false, transparent: true }));
  escena.add(estrella);
  const sol = new THREE.Sprite(new THREE.SpriteMaterial({ map: texEstrella, color: 0xffb04a, depthWrite: false, fog: false, transparent: true, opacity: 0 }));
  sol.scale.setScalar(150); escena.add(sol);
  const lienzoAlba = document.createElement('canvas'); lienzoAlba.width = 8; lienzoAlba.height = 256;
  { const g = lienzoAlba.getContext('2d'), d = g.createLinearGradient(0, 256, 0, 0); d.addColorStop(0, 'rgba(255,214,140,1)'); d.addColorStop(0.25, 'rgba(255,150,90,0.85)');
    d.addColorStop(0.6, 'rgba(240,120,130,0.4)'); d.addColorStop(1, 'rgba(120,120,220,0)'); g.fillStyle = d; g.fillRect(0, 0, 8, 256); }
  const texAlba = new THREE.CanvasTexture(lienzoAlba); texAlba.colorSpace = THREE.SRGBColorSpace;
  const alba = new THREE.Mesh(new THREE.PlaneGeometry(1500, 300), new THREE.MeshBasicMaterial({ map: texAlba, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  escena.add(alba);

  // ---------- estado ----------
  const cola = NIVEL2.frases.map((f, i) => i), fallada = new Set();
  let actual = null, zArcos = 1e9, modo = 'espera', reloj = 2.5, errores = 0, primeras = 0, tiempo = 0, movido = false, enPausa = false, amanecer = 0;
  let z = 0, desvio = 0, vel = 7.5, salto = 0, vSalto = 0, tropiezo = 0, recogidas = 0, tramoPalmeras = NaN, yCam = 4;
  const colorNoche = new THREE.Color(0x8a6c42), colorAlba = new THREE.Color(0xe9a070);
  ui.ponerConsigna(NIVEL2.consigna); ui.ponerGlosa(NIVEL2.glosa); ui.ponerFrase(null); ui.pictograma(true); ui.sinAccion(false); ui.contador(0);
  ui.prepararRegla(NIVEL2.regla, NIVEL2.verbo, NIVEL2.formas, abierta => { enPausa = abierta; });

  const conHueco = f => `${f[0]} ____ (${f[1]}) ${f[2]}`, completa = f => `${f[0]} ${f[3]} ${f[2]}`;
  // Entre el jinete y la puerta: rocas en la pista y una fila de estrellas, algunas en alto (hay que saltar).
  function sembrar(desde, hasta) {
    let s = (actual + 1) * 7919 + errores * 31; const azar = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const largo = desde - hasta;
    datosRoca.forEach((r, i) => {
      if (i >= 9) { r.z = 1e9; return; }
      r.z = desde - 16 - (i + azar() * 0.7) * (largo - 34) / 9; r.r = 0.9 + azar() * 0.6; r.x = centro(r.z) + (azar() * 2 - 1) * (ANCHO_PISTA - 1.5); r.vx = 0; r.giro = azar() * 6;
    });
    const ola = azar() * 6;
    estrellas.forEach((e, i) => {
      const ez = desde - 12 - i * (largo - 26) / N_ESTRELLAS, alto = i % 4 === 3;
      e.userData = { x: centro(ez) + Math.sin(i * 0.9 + ola) * (ANCHO_PISTA - 2.5), z: ez, y: alto ? 4.9 : 2.6, libre: true }; e.visible = true; e.scale.setScalar(2.4);
    });
  }
  function proponer() {
    actual = cola.shift(); const f = NIVEL2.frases[actual];
    const formas = [f[3], ...f[4]].sort(() => Math.random() - 0.5);
    zArcos = z - LEJOS; const cx = centro(zArcos), giro = Math.atan2(centro(zArcos - 1) - centro(zArcos + 1), 2);
    arcos.forEach((a, i) => { a.forma = formas[i]; a.letrero.escribir(formas[i]); a.x = cx + a.lado * CARRIL;
      a.grupo.position.set(a.x, altura(a.x, zArcos) - 0.25, zArcos); a.grupo.rotation.y = giro * 0.6; a.grupo.visible = true; });
    sembrar(z, zArcos); ui.ponerFrase(conHueco(f)); modo = 'corre';
  }
  function resolver() {
    const f = NIVEL2.frases[actual], x = centro(z) + desvio, elegido = arcos.reduce((m, a) => Math.abs(a.x - x) < Math.abs(m.x - x) ? a : m);
    const bueno = arcos.find(a => a.forma === f[3]);
    bueno.letrero.escribir(f[3], '#bfeaa8');
    if (elegido === bueno) {
      if (!fallada.has(actual)) primeras++;
      ui.ponerFrase(completa(f), true); ui.sonar('bien'); modo = 'bien'; reloj = 2;
    } else {
      elegido.letrero.escribir(elegido.forma, '#e9b3a6'); fallada.add(actual); cola.push(actual); errores++;
      ui.decirNo(); ui.ponerFrase(completa(f)); modo = 'mal'; reloj = 3.2; camello.jugar('horse_Idle1');
      if (errores >= 2) ui.mostrarRegla(true);
    }
  }
  function seguir() {
    if (cola.length) { modo = 'espera'; reloj = 0.4; ui.ponerFrase(null); }
    else { modo = 'alba'; ui.ponerFrase(null); ui.mostrarRegla(false); ui.modoCine(true); ui.sonar('estrella'); datosRoca.forEach(r => { r.z = 1e9; }); estrellas.forEach(e => { e.visible = false; }); }
  }

  function actualizar(dt) {
    if (enPausa) return;
    tiempo += dt;
    const mando = leerMando(), quiereSaltar = tomarAccion();
    if (modo !== 'mal') {
      if (mando.fuerza > 0.12 || quiereSaltar) { if (!movido) { movido = true; ui.pictograma(false); ui.despertarAudio(); } }
      desvio = THREE.MathUtils.clamp(desvio + mando.x * 8.5 * dt, -ANCHO_PISTA, ANCHO_PISTA);
      // delante de los arcos, el camello se centra solo en el arco más cercano para no chocar con un pilar
      if (modo === 'corre' && z - zArcos < 9) { const c = THREE.MathUtils.clamp(Math.round(desvio / CARRIL), -1, 1) * CARRIL; desvio += (c - desvio) * Math.min(1, dt * 6); }
      const meta = tropiezo > 0 ? 2.2 : 7.5 + mando.y * 3;                 // arriba: más rápido; abajo: más despacio
      vel += (meta - vel) * Math.min(1, dt * 3); z -= vel * dt; tropiezo -= dt;
      if (quiereSaltar && salto <= 0 && modo !== 'alba') { vSalto = 8.2; salto = 0.001; ui.sonar('toque'); }
      if (salto > 0) { salto += vSalto * dt; vSalto -= 19 * dt; if (salto <= 0) { salto = 0; vSalto = 0; } }
      camello.jugar('horse_Walk', { ritmo: 0.5 + vel * 0.14 });
      if (modo === 'corre' && z <= zArcos + 2.2) resolver();
    }
    const x = centro(z) + desvio, suelo = altura(x, z), rumbo = Math.atan2(centro(z - 1) - centro(z + 1), 2);   // rumbo de la pista
    jinete.position.set(x, suelo, z); jinete.rotation.y = Math.PI + rumbo - mando.x * 0.22;
    jinete.rotation.x = Math.atan2(altura(x, z - 1.2) - altura(x, z + 1.2), 2.4) * 0.8 - (salto > 0 ? vSalto * 0.02 : 0);
    camello.modelo.position.y = salto; rey.objeto.position.set(0, 1.32 + salto, -0.25);
    camello.sombra.scale.set(0.6 / (1 + salto * 0.25), 1.25 / (1 + salto * 0.25), 1);

    // rocas: chocar frena un momento y aparta la roca; saltando se pasa por encima
    datosRoca.forEach((r, i) => {
      if (r.z < 1e8) {
        if (tropiezo <= 0 && salto < 0.9 && Math.hypot(r.x - x, r.z - z) < r.r + 0.75) { tropiezo = 0.9; r.vx = (r.x >= x ? 1 : -1) * 9; ui.sonar('no'); }
        if (r.vx) { r.x += r.vx * dt; r.vx *= 1 - Math.min(1, dt * 3); r.giro += dt * 6; if (Math.abs(r.vx) < 0.3) r.vx = 0; }
        if (r.z > z + 16) r.z = 1e9;
      }
      const e = r.z < 1e8 ? r.r : 0.0001; q.setFromAxisAngle(eje, r.giro);
      m4.compose(v3.set(r.x, r.z < 1e8 ? altura(r.x, r.z) + r.r * 0.45 : -50, r.z < 1e8 ? r.z : z), q, esc.set(e * 1.15, e * 0.8, e)); rocas.setMatrixAt(i, m4);
    });
    rocas.instanceMatrix.needsUpdate = true;
    for (const e of estrellas) {
      if (!e.visible) continue; const d = e.userData, ey = altura(d.x, d.z) + d.y;
      if (d.libre) { e.position.set(d.x, ey + Math.sin(tiempo * 3 + d.z) * 0.25, d.z); e.material.rotation = tiempo;
        if (Math.hypot(d.x - x, d.z - z) < 2.1 && Math.abs(ey - (suelo + 2.6 + salto)) < 1.9) { d.libre = false; recogidas++; ui.contador(recogidas); ui.sonar('toque'); } }
      else { e.scale.multiplyScalar(1 + dt * 5); e.position.y += dt * 9; if (e.scale.x > 7) e.visible = false; }
      if (d.z > z + 14) e.visible = false;
    }

    if (modo === 'espera') { reloj -= dt; if (reloj <= 0) proponer(); }
    else if (modo === 'bien') { reloj -= dt; if (reloj <= 0) seguir(); }
    else if (modo === 'mal') { reloj -= dt; if (reloj <= 0) { modo = 'bien'; reloj = 0.8; } }
    else if (modo === 'alba') {
      amanecer += dt; const k = Math.min(1, amanecer / 5);
      niebla.color.lerpColors(colorNoche, colorAlba, k); escena.backgroundIntensity = 1 + k * 0.9; luzCielo.intensity = 1.9 + k * 1.2;
      sol.material.opacity = k; alba.material.opacity = k; estrella.material.opacity = 1 - k * 0.5; luna.color.setRGB(1, 0.94 - k * 0.2, 0.82 - k * 0.35);
      if (amanecer > 6.5) { modo = 'salida'; alTerminar({ primeras, total: NIVEL2.frases.length }); }
    }
    if (arcos[0].grupo.visible && zArcos > z + 16) arcos.forEach(a => { a.grupo.visible = false; });

    camello.actualizar(dt); rey.actualizar(dt); terreno.seguir(x, z);
    const tramo = Math.floor(z / 60);                                       // palmeras: se vuelven a sembrar cada 60 m
    if (tramo !== tramoPalmeras) {
      tramoPalmeras = tramo;
      for (let i = 0; i < N_PALMERAS; i++) {
        const t = tramo - 2 + Math.floor(i / 9) , h = Math.abs(Math.sin((t * 9 + i % 9) * 12.9898) * 43758.5453) % 1, h2 = Math.abs(Math.sin((t * 9 + i % 9) * 78.233) * 12345.678) % 1;
        const pz = (t + h) * 60, px = centro(pz) + (i % 2 ? 1 : -1) * (ANCHO_PISTA + 5 + h2 * 26), e = (4.6 + h2 * 2.6) / 1.9;
        q.setFromAxisAngle(eje, h * 6); m4.compose(v3.set(px, altura(px, pz) + 0.95 * e - 0.3, pz), q, esc.set(e, e, e)); palmeras.setMatrixAt(i, m4);
      }
      palmeras.instanceMatrix.needsUpdate = true;
    }
    // cámara detrás, en el rumbo de la pista; la estrella siempre delante
    const fx = -Math.sin(rumbo), fz = -Math.cos(rumbo), cxm = x - desvio * 0.35;
    yCam += (Math.max(suelo, altura(cxm - fx * 10, z - fz * 10)) + 4.9 - yCam) * Math.min(1, dt * 4);
    camara.position.set(cxm - fx * 10, yCam, z - fz * 10); camara.lookAt(cxm + fx * 14, suelo + 3.0, z + fz * 14);
    const brillo = Math.min(1, recogidas / 60);
    estrella.position.set(centro(z - 150) * 0.4, suelo + 56 + Math.sin(tiempo * 2) * 0.6, z - 160); estrella.scale.setScalar(22 + brillo * 22 + Math.sin(tiempo * 3) * 2);
    sol.position.set(0, suelo - 20 + Math.min(1, amanecer / 5) * 34, z - 330); alba.position.set(0, suelo + 140, z - 340);
  }
  actualizar(0);

  return {
    escena, camara, actualizar,
    prueba: {
      ir(xDeseado, enPuerta = false) { desvio = THREE.MathUtils.clamp(xDeseado - centro(enPuerta ? zArcos : z), -ANCHO_PISTA, ANCHO_PISTA); },
      alba() { cola.length = 0; arcos.forEach(a => { a.grupo.visible = false; }); seguir(); },
      acercar() { if (modo === 'corre' && z - zArcos > 14) z = zArcos + 14; },
      estado: () => ({ modo, actual, quedan: cola.length, errores, primeras, recogidas, x: centro(z) + desvio, desvio, z, vel, salto, tropiezo, distancia: z - zArcos,
        arcos: arcos.map(a => ({ x: a.x, forma: a.forma, desvio: a.lado * CARRIL })), rocas: datosRoca.filter(r => r.z < 1e8).map(r => ({ x: r.x, z: r.z })),
        buena: actual === null ? null : NIVEL2.frases[actual][3] }),
    },
  };
}
