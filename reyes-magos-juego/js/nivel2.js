// Nivel 2 — « El camino de la estrella » (desierto, noche): carrera en camello, tres arcos, un verbo.
import * as THREE from 'three';
import { asentar, texturaHalo } from './motor.js';
import { crearRey, crearCamello } from './personajes.js';
import { leerMando, tomarAccion } from './controles.js';
import * as ui from './interfaz.js';
import { REYES, NIVEL2 } from './textos.js';
import { crearSuelo, texturaEstrella } from './desierto.js';

const A = 'assets/';
const VEL = 7, CARRIL = 5.7, LEJOS = 64, LARGO_PALMERAS = 150;
const ALTO_ARCO = 5.6, ANCHO_ARCO = 3.3;          // escala vertical normal, arco ensanchado para el camello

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

export async function crear({ heroe: idHeroe, cargador, alTerminar }) {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(58, 1, 0.3, 500);
  const [cielo, texArena, gArco, gPalmera, gCamello, gRey] = await Promise.all([
    cargador.textura(A + 'cielos/cielo_desierto_noche_3072x1536.jpg'), cargador.textura(A + 'cielos/arena.jpg'),
    cargador.glb(A + 'objetos/arco_piedra.glb'), cargador.glb(A + 'objetos/palmera.glb'),
    cargador.glb(A + 'personajes/camello.glb'), cargador.glb(A + `personajes/${idHeroe}.glb`)]);

  cielo.mapping = THREE.EquirectangularReflectionMapping; cielo.colorSpace = THREE.SRGBColorSpace;
  escena.background = cielo; escena.backgroundRotation.y = Math.PI * 0.55;
  const niebla = new THREE.Fog(0x8a6c42, 55, 170); escena.fog = niebla;
  const luzCielo = new THREE.HemisphereLight(0xbfd0ff, 0x8a6a3a, 1.9); escena.add(luzCielo);
  const luna = new THREE.DirectionalLight(0xfff0d0, 1.6); luna.position.set(-6, 12, 8); escena.add(luna);
  const suelo = crearSuelo(texArena); escena.add(suelo);
  const sombra = texturaHalo();

  // héroe montado en su camello
  const camello = crearCamello(gCamello, REYES[idHeroe].tinte, sombra), rey = crearRey(gRey, idHeroe, sombra);
  const jinete = new THREE.Group(); jinete.add(camello.objeto, rey.objeto); rey.objeto.position.set(0, 1.32, -0.25); rey.sombra.visible = false;
  jinete.rotation.y = Math.PI; escena.add(jinete); camello.jugar('horse_Walk', { ritmo: 1.5 });

  // palmeras a los lados, recicladas a lo largo del camino
  const mallaPalmera = gPalmera.scene.getObjectByProperty('isMesh', true), N = 22;
  const palmeras = new THREE.InstancedMesh(mallaPalmera.geometry, mallaPalmera.material, N); palmeras.frustumCulled = false; escena.add(palmeras);
  const datosPalmera = Array.from({ length: N }, (_, i) => ({ z0: -i * LARGO_PALMERAS / N, x: (i % 2 ? 1 : -1) * (13 + ((i * 37) % 17)), alto: 4.6 + ((i * 13) % 7) * 0.35, giro: i * 2.4 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), esc = new THREE.Vector3();

  // tres arcos y sus letreros
  const arcos = [-1, 0, 1].map(c => {
    const modelo = gArco.scene.clone(), a = asentar(modelo, ALTO_ARCO); a.scale.x = ANCHO_ARCO / (ALTO_ARCO / 1.9);
    const l = letrero(); l.position.set(0, ALTO_ARCO - 0.55, 0.335 * ALTO_ARCO / 1.9 + 0.05);
    const g = new THREE.Group(); g.add(a, l); g.position.x = c * CARRIL; g.visible = false; escena.add(g);
    return { grupo: g, letrero: l, forma: '' };
  });

  const estrella = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaEstrella(), depthWrite: false, fog: false, transparent: true }));
  estrella.scale.setScalar(26); escena.add(estrella);
  const sol = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaEstrella(), color: 0xffb04a, depthWrite: false, fog: false, transparent: true, opacity: 0 }));
  sol.scale.setScalar(150); escena.add(sol);
  // resplandor del alba: una gran banda de luz sobre el horizonte
  const lienzoAlba = document.createElement('canvas'); lienzoAlba.width = 8; lienzoAlba.height = 256;
  { const g = lienzoAlba.getContext('2d'), d = g.createLinearGradient(0, 256, 0, 0); d.addColorStop(0, 'rgba(255,214,140,1)'); d.addColorStop(0.25, 'rgba(255,150,90,0.85)');
    d.addColorStop(0.6, 'rgba(240,120,130,0.4)'); d.addColorStop(1, 'rgba(120,120,220,0)'); g.fillStyle = d; g.fillRect(0, 0, 8, 256); }
  const texAlba = new THREE.CanvasTexture(lienzoAlba); texAlba.colorSpace = THREE.SRGBColorSpace;
  const alba = new THREE.Mesh(new THREE.PlaneGeometry(1500, 300), new THREE.MeshBasicMaterial({ map: texAlba, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  escena.add(alba);

  // ---------- estado ----------
  const cola = NIVEL2.frases.map((f, i) => i), fallada = new Set();
  let actual = null, zArcos = 0, modo = 'espera', reloj = 1.2, errores = 0, primeras = 0, tiempo = 0, movido = false, enPausa = false, amanecer = 0;
  const colorNoche = new THREE.Color(0x8a6c42), colorAlba = new THREE.Color(0xe9a070);
  ui.ponerConsigna(NIVEL2.consigna); ui.ponerGlosa(NIVEL2.glosa); ui.ponerFrase(null); ui.pictograma(true, true); ui.sinAccion(true);
  ui.prepararRegla(NIVEL2.regla, NIVEL2.verbo, NIVEL2.formas, abierta => { enPausa = abierta; });

  const conHueco = f => `${f[0]} ____ (${f[1]}) ${f[2]}`, completa = f => `${f[0]} ${f[3]} ${f[2]}`;
  function proponer() {
    actual = cola.shift(); const f = NIVEL2.frases[actual];
    const formas = [f[3], ...f[4]].sort(() => Math.random() - 0.5);
    zArcos = jinete.position.z - LEJOS;
    arcos.forEach((a, i) => { a.forma = formas[i]; a.letrero.escribir(formas[i]); a.grupo.position.z = zArcos; a.grupo.visible = true; });
    ui.ponerFrase(conHueco(f)); modo = 'corre';
  }
  function resolver() {
    const f = NIVEL2.frases[actual], elegido = arcos.reduce((m, a) => Math.abs(a.grupo.position.x - jinete.position.x) < Math.abs(m.grupo.position.x - jinete.position.x) ? a : m);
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
    else { modo = 'alba'; ui.ponerFrase(null); ui.mostrarRegla(false); ui.modoCine(true); ui.sonar('estrella'); }
  }

  function actualizar(dt) {
    if (enPausa) return;
    tiempo += dt; tomarAccion();
    const p = jinete.position, mando = leerMando();
    if (modo !== 'mal') {
      if (Math.abs(mando.x) > 0.12) { if (!movido) { movido = true; ui.pictograma(false); ui.despertarAudio(); } p.x += mando.x * 7.5 * dt; }
      p.x = THREE.MathUtils.clamp(p.x, -CARRIL - 1.2, CARRIL + 1.2);
      // delante de los arcos, el camello se centra solo en el arco más cercano para no chocar con un pilar
      const d = p.z - zArcos;
      if (modo === 'corre' && d < 9) { const c = Math.round(p.x / CARRIL) * CARRIL; p.x += (THREE.MathUtils.clamp(c, -CARRIL, CARRIL) - p.x) * Math.min(1, dt * 6); }
      p.z -= VEL * dt; jinete.rotation.y = Math.PI - mando.x * 0.25; camello.jugar('horse_Walk', { ritmo: 1.5 });
      if (modo === 'corre' && p.z <= zArcos + 2.2) resolver();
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
    if (arcos[0].grupo.visible && arcos[0].grupo.position.z > p.z + 14) arcos.forEach(a => { a.grupo.visible = false; });

    camello.actualizar(dt); rey.actualizar(dt);
    suelo.position.set(0, 0, p.z); texArena.offset.y = -p.z * 30 / 340;
    datosPalmera.forEach((d, i) => {
      const dz = ((p.z + 14 - d.z0) % LARGO_PALMERAS + LARGO_PALMERAS) % LARGO_PALMERAS, e = d.alto / 1.9;
      q.setFromAxisAngle(eje, d.giro); m4.compose(v3.set(d.x, 0.95 * e, p.z + 14 - dz), q, esc.set(e, e, e)); palmeras.setMatrixAt(i, m4);
    });
    palmeras.instanceMatrix.needsUpdate = true;
    estrella.position.set(0, 52 + Math.sin(tiempo * 2) * 0.6, p.z - 150); estrella.scale.setScalar(26 + Math.sin(tiempo * 3) * 2);
    sol.position.set(0, -20 + Math.min(1, amanecer / 5) * 34, p.z - 330); alba.position.set(0, 140, p.z - 340);
    camara.position.set(p.x * 0.55, 4.6, p.z + 9.5); camara.lookAt(p.x * 0.55, 3.2, p.z - 14);
  }

  return {
    escena, camara, actualizar,
    prueba: {
      ir(x) { jinete.position.x = x; },
      alba() { cola.length = 0; arcos.forEach(a => { a.grupo.visible = false; }); seguir(); },
      acercar() { if (modo === 'corre' && jinete.position.z - zArcos > 14) jinete.position.z = zArcos + 14; },
      estado: () => ({ modo, actual, quedan: cola.length, errores, primeras, x: jinete.position.x, distancia: jinete.position.z - zArcos,
        arcos: arcos.map(a => ({ x: a.grupo.position.x, forma: a.forma })), buena: actual === null ? null : NIVEL2.frases[actual][3] }),
    },
  };
}
