// Nivel 2 — « El camino de la estrella » (desierto, noche).
// Cabalgada por una pista entre dunas, en diez escenas cortas. El camello solo avanza si el jugador lo empuja.
// Troncos y muros se saltan de verdad (cierran el paso), las rocas se rodean, y cada escena pide elegir una forma:
// arcos, aros (saltando) o camellos mensajeros; primero dos opciones, luego tres, y al final se elige el sujeto.
// Un error no da la respuesta: el camello rebota, la opción se marca en rojo y se vuelve a elegir.
import * as THREE from 'three';
import { asentar, texturaHalo } from './motor.js?v=26';
import { crearRey, crearCamello, tenir } from './personajes.js?v=26';
import { leerMando, tomarAccion, marcarAccionPosible } from './controles.js?v=26';
import * as ui from './interfaz.js?v=26';
import { REYES, NIVEL2 } from './textos.js?v=26';
import { texturaEstrella } from './desierto.js?v=26';

const A = 'assets/';
const CARRIL = 5.7, ANCHO_PISTA = 8.6, LEJOS = 50, PASO = 3, LADO = 76;      // malla del terreno: LADO × LADO casillas de PASO metros
const ALTO_ARCO = 5.6, ANCHO_ARCO = 3.3, N_ROCAS = 8, N_PALMERAS = 36, N_PIEDRAS = 36, N_MATAS = 45, N_JAIMAS = 3, N_RUINAS = 3, N_ANTORCHAS = 12;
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
  const [cielo, texArena, gArco, gPalmera, gJaima, gCamello, gRey] = await Promise.all([
    cargador.textura(A + 'cielos/cielo_desierto_noche_3072x1536.jpg'), cargador.textura(A + 'cielos/arena.jpg'),
    cargador.glb(A + 'objetos/arco_piedra.glb'), cargador.glb(A + 'objetos/palmera_ligera.glb'), cargador.glb(A + 'objetos/jaima_ligera.glb'),
    cargador.glb(A + 'personajes/camello_ligero.glb'), cargador.glb(A + `personajes/${idHeroe}.glb`)]);

  cielo.mapping = THREE.EquirectangularReflectionMapping; cielo.colorSpace = THREE.SRGBColorSpace;
  escena.background = cielo; escena.backgroundRotation.y = Math.PI * 0.55;
  const niebla = new THREE.Fog(0x8a6c42, 60, 125); escena.fog = niebla;
  const luzCielo = new THREE.HemisphereLight(0xbfd0ff, 0x8a6a3a, 1.9); escena.add(luzCielo);
  const luna = new THREE.DirectionalLight(0xfff0d0, 1.6); luna.position.set(-6, 12, 8); escena.add(luna);
  const terreno = crearTerreno(texArena); escena.add(terreno);
  const sombra = texturaHalo(), sombraFuego = texturaHalo('255,190,110', 0.9);

  // héroe montado en su camello
  const camello = crearCamello(gCamello, REYES[idHeroe].tinte, sombra), rey = crearRey(gRey, idHeroe, sombra);
  const jinete = new THREE.Group(); jinete.rotation.order = 'YXZ'; jinete.add(camello.objeto, rey.objeto); rey.sombra.visible = false;
  escena.add(jinete); camello.jugar('horse_Idle1');

  // palmeras en las dunas (una malla repetida), sembradas por tramos de pista
  const mallaPalmera = gPalmera.scene.getObjectByProperty('isMesh', true);
  const palmeras = new THREE.InstancedMesh(mallaPalmera.geometry, mallaPalmera.material, N_PALMERAS); palmeras.frustumCulled = false; escena.add(palmeras);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), esc = new THREE.Vector3();
  // decorado al borde de la pista, para que el desierto no parezca vacío: piedras, matas secas, jaimas con su fuego y arcos en ruinas
  const repetida = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; escena.add(m); return m; };
  const piedras = repetida(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x8d7151, flatShading: true }), N_PIEDRAS);
  const matas = repetida(new THREE.ConeGeometry(0.9, 1.1, 5), new THREE.MeshLambertMaterial({ color: 0x6f7a3a, flatShading: true }), N_MATAS);
  const mallaJaima = gJaima.scene.getObjectByProperty('isMesh', true), jaimas = repetida(mallaJaima.geometry, tenir(mallaJaima.material, 0xb8322a, 'jaima'), N_JAIMAS);
  const mallaRuina = gArco.scene.getObjectByProperty('isMesh', true), ruinas = repetida(mallaRuina.geometry, mallaRuina.material, N_RUINAS);
  const fuegos = Array.from({ length: N_JAIMAS }, () => { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: sombraFuego, color: 0xffa040, depthWrite: false, transparent: true, fog: false })); f.scale.setScalar(5); escena.add(f); return f; });
  const inclinada = new THREE.Quaternion();
  // oasis (agua y palmeras juntas), antorchas al borde de la pista, una caravana que camina a lo lejos, estrellas fugaces y polvo
  const charcos = repetida(new THREE.CircleGeometry(4.2, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3f8fd6 }), 3);
  const postes = repetida(new THREE.CylinderGeometry(0.09, 0.13, 2.4, 6), new THREE.MeshLambertMaterial({ color: 0x4a3220 }), N_ANTORCHAS);
  const llamas = Array.from({ length: N_ANTORCHAS }, () => { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: sombraFuego, color: 0xffb050, depthWrite: false, transparent: true, fog: false })); escena.add(f); return f; });
  const caravana = [0, 1, 2].map(i => { const c = crearCamello(gCamello, [0x8a5a2c, 0x6a4bb0, 0xb07a2a][i], sombra); c.jugar('horse_Walk', { ritmo: 0.85 }); c.actualizar(i * 0.4); escena.add(c.objeto); return c; });
  let zCaravana = -70;
  const fugaz = new THREE.Sprite(new THREE.SpriteMaterial({ map: sombraFuego, color: 0xffffff, depthWrite: false, transparent: true, fog: false, opacity: 0 })); escena.add(fugaz); let tFugaz = 3, vida = 0;
  const polvo = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sombraFuego, color: 0xe8c890, depthWrite: false, transparent: true, opacity: 0 })); s.userData.t = 9; escena.add(s); return s; });
  let nPolvo = 0, tPolvo = 0;
  const oasis = t => { const oz = (t + 0.5) * 60, lado = t % 2 ? 1 : -1, ox = centro(oz) + lado * (ANCHO_PISTA + 9); return { ox, oz, lado }; };

  // rocas (una malla repetida): son sólidas, se rodean o se saltan
  const rocas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0x9a7b58, flatShading: true }), N_ROCAS);
  rocas.frustumCulled = false; escena.add(rocas);
  const datosRoca = Array.from({ length: N_ROCAS }, () => ({ x: 0, z: 1e9, r: 1, giro: 0 }));
  const texEstrella = texturaEstrella();

  // troncos que cierran toda la pista (hay que saltarlos), muro de troncos bajo los aros, y marcas doradas en el suelo: « aquí se salta »
  const matTronco = new THREE.MeshLambertMaterial({ color: 0x6b4a2c }), geoTronco = new THREE.CylinderGeometry(0.5, 0.58, ANCHO_PISTA * 2 + 8, 8); geoTronco.rotateZ(Math.PI / 2);
  const troncos = [0, 1].map(() => { const t = new THREE.Mesh(geoTronco, matTronco); t.visible = false; t.userData.z = 1e9; escena.add(t); return t; });
  const muro = new THREE.Group(); [0.45, 1.2].forEach(y => { const t = new THREE.Mesh(geoTronco, matTronco); t.position.y = y; muro.add(t); }); muro.visible = false; escena.add(muro);
  const lienzoMarca = document.createElement('canvas'); lienzoMarca.width = 256; lienzoMarca.height = 64;
  { const g = lienzoMarca.getContext('2d'); g.fillStyle = '#ffd34d'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 64 + 6, 60); g.lineTo(i * 64 + 32, 6); g.lineTo(i * 64 + 58, 60); g.lineTo(i * 64 + 32, 38); g.fill(); } }
  const texMarca = new THREE.CanvasTexture(lienzoMarca); texMarca.colorSpace = THREE.SRGBColorSpace; texMarca.wrapS = THREE.RepeatWrapping; texMarca.repeat.x = 3;
  const geoMarca = new THREE.PlaneGeometry(ANCHO_PISTA * 2, 2.2); geoMarca.rotateX(-Math.PI / 2);
  const marcas = [0, 1, 2].map(() => { const m = new THREE.Mesh(geoMarca, new THREE.MeshBasicMaterial({ map: texMarca, transparent: true, depthWrite: false, fog: false })); m.visible = false; escena.add(m); return m; });
  function ponerMarca(i, zm) { const m = marcas[i], cx = centro(zm); m.position.set(cx, altura(cx, zm) + 0.12, zm); m.rotation.y = Math.atan2(centro(zm - 1) - centro(zm + 1), 2); m.visible = true; }

  // Las tres pruebas. Cada una tiene hasta seis opciones con su letrero (se usan de tres a seis, según la escena).
  const SEIS = [0, 1, 2, 3, 4, 5];
  // 1) arcos: pasar bajo el arco correcto
  const arcos = SEIS.map(() => {
    const modelo = gArco.scene.clone(), a = asentar(modelo, ALTO_ARCO); a.scale.x = ANCHO_ARCO / (ALTO_ARCO / 1.9);
    const l = letrero(); l.position.set(0, ALTO_ARCO - 0.55, 0.335 * ALTO_ARCO / 1.9 + 0.05);
    const g = new THREE.Group(); g.add(a, l); g.visible = false; escena.add(g);
    return { grupo: g, letrero: l, arco: a, anchoArco: a.scale.x, forma: '', desvio: 0 };
  });
  // 2) aros: saltar a través del aro correcto, en el aire
  const geoAro = new THREE.TorusGeometry(2.3, 0.22, 8, 28);
  const aros = SEIS.map(() => {
    const aro = new THREE.Mesh(geoAro, new THREE.MeshBasicMaterial({ color: 0xffd34d, fog: false })); aro.position.y = 5.3;
    const l = letrero(); l.position.set(0, 1.2, 0.85); l.rotation.x = -0.12; const g = new THREE.Group(); g.add(aro, l); g.visible = false; escena.add(g);
    return { grupo: g, letrero: l, aro, forma: '', desvio: 0 };
  });
  // 3) caravana: tres camellos mensajeros caminan delante, cada uno por su carril; hay que alcanzar al que lleva el verbo correcto
  const mensajeros = SEIS.map(() => {
    const cam = crearCamello(gCamello, 0xd9a441, sombra); cam.jugar('horse_Walk', { ritmo: 1.3 });
    const l = letrero(); l.position.set(0, 4.3, 0); const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(cam.objeto, l); g.visible = false; escena.add(g);
    return { grupo: g, letrero: l, figura: cam, forma: '', desvio: 0 };
  });
  const TIPOS = ['arcos', 'aros', 'caravana'], grupos = { arcos, aros, caravana: mensajeros };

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
  // Diez escenas, una por frase. Las tres pruebas llegan enseguida; luego hay un tronco que saltar antes de los arcos, y al final se elige el sujeto.
  // Progresión: tres opciones, luego cuatro, cinco, y en la última escena las seis formas del verbo.
  const PLAN = [{ t: 'arcos', n: 3 }, { t: 'aros', n: 3 }, { t: 'caravana', n: 3 }, { t: 'arcos', n: 4 }, { t: 'aros', n: 4 }, { t: 'caravana', n: 4 },
    { t: 'arcos', n: 5 }, { t: 'arcos', n: 4, sujeto: true }, { t: 'caravana', n: 5, sujeto: true }, { t: 'aros', n: 6 }];
  const PASEO = 38, V_SALTO = 9.5, V_MENS = 3.4;                           // metros de pista libre entre dos escenas
  let numero = 0, actual = null, plan = null, tipo = null, opciones = arcos.slice(0, 3), buena = '', toque = 1.9, giroJinete = Math.PI, xAntes = 0, zReto = 1e9, zPaseo = -40, fallo = false;
  let modo = 'paseo', reloj = 0, errores = 0, primeras = 0, tiempo = 0, movido = false, enPausa = false, amanecer = 0, finDemo = 0;
  let z = 0, zAntes = 0, desvio = 0, vel = 0, salto = 0, vSalto = 0, rebote = 0, tramoPalmeras = NaN, yCam = 4;
  const vistas = new Set();                        // demostraciones ya enseñadas
  const colorNoche = new THREE.Color(0x8a6c42), colorAlba = new THREE.Color(0xe9a070);
  // la consigna cambia con el momento: pista libre (saltar) o una de las pruebas
  function anunciar(momento, frase) {
    const m = NIVEL2.momentos[momento]; ui.ponerConsigna(m.consigna);
    ui.ponerGlosa([...m.glosa, ...NIVEL2.glosaFrase.filter(([es]) => frase && frase.includes(es.replace(/^la /, '')))]);
  }
  // La primera vez que hace falta un gesto, el juego se detiene un momento y lo enseña con un dibujo animado.
  ui.contador(0, PLAN.length);                                     // una estrella por frase lograda
  function demo(cual) { if (vistas.has(cual) || window.__sinDemo) return; vistas.add(cual); ui.demo(cual); finDemo = performance.now() + 3000; }
  anunciar('paseo'); ui.ponerFrase(null); ui.pictograma(true); ui.sinAccion(false);
  ui.prepararRegla(NIVEL2.regla, NIVEL2.verbo, NIVEL2.formas, abierta => { enPausa = abierta; });

  const conHueco = f => `${f[0]} ____ (${f[1]}) ${f[2]}`, sinSujeto = f => `____ ${f[3]} ${f[2]}`, completa = f => `${f[0]} ${f[3]} ${f[2]}`;
  let semilla = 7; const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  // Siembra un tramo: rocas en la pista y troncos que saltar.
  function sembrar(desde, hasta, nRocas, nTroncos) {
    const largo = desde - hasta, zt = [];
    troncos.forEach((t, i) => {
      t.visible = i < nTroncos; t.userData.z = 1e9; if (i >= nTroncos) { marcas[i].visible = false; return; }
      const tz = desde - largo * (i + 1) / (nTroncos + 1), cx = centro(tz); zt.push(tz); t.userData.z = tz;
      t.position.set(cx, altura(cx, tz) + 0.45, tz); t.rotation.y = Math.atan2(centro(tz - 1) - centro(tz + 1), 2); ponerMarca(i, tz + 5.5);
    });
    datosRoca.forEach((r, i) => {
      if (i >= nRocas || largo < 12) { r.z = 1e9; return; }
      r.z = desde - 5 - (i + azar() * 0.7) * (largo - 10) / nRocas; r.r = 0.9 + azar() * 0.6; r.x = centro(r.z) + (azar() * 2 - 1) * (ANCHO_PISTA - 1.5); r.giro = azar() * 6;
      if (zt.some(t => Math.abs(t - r.z) < 9)) r.z = 1e9;
    });
  }
  function colocarPuerta(zp) {                    // arcos o aros, plantados de través en la pista
    zReto = zp; const cx = centro(zp), giro = Math.atan2(centro(zp - 1) - centro(zp + 1), 2);
    // los aros siguen la línea del muro, girado con la pista; los arcos quedan de frente
    opciones.forEach(o => { const x = cx + o.desvio, zo = tipo === 'aros' ? zp - o.desvio * Math.tan(giro) : zp; o.grupo.position.set(x, altura(x, zo) - 0.25, zo); o.grupo.rotation.y = tipo === 'aros' ? giro : giro * 0.6; o.grupo.visible = true; });
    if (tipo === 'aros') { muro.position.set(cx, altura(cx, zp), zp); muro.rotation.y = giro; muro.visible = true; ponerMarca(2, zp + 5.5); }
  }
  function proponer() {
    actual = numero; plan = PLAN[numero]; tipo = plan.t; fallo = false; const f = NIVEL2.frases[actual], g = grupos[tipo];
    // opciones: la buena, las dos de la frase y, si hacen falta más, otras formas del mismo verbo (u otros sujetos, uno por persona)
    const formas = NIVEL2.terminaciones.map(t => f[1].slice(0, -2) + t), persona = formas.indexOf(f[3]);
    const todas = plan.sujeto ? [f[0], ...f[5], ...NIVEL2.sujetos.filter((x, i) => i !== persona)] : [f[3], ...f[4], ...formas];
    const textos = [...new Set(todas)].slice(0, plan.n); buena = textos[0]; textos.sort(() => Math.random() - 0.5);
    // cuantas más opciones, más juntas y más estrechas
    const paso = Math.min(CARRIL, 16.6 / plan.n), k = paso / CARRIL; toque = Math.max(1.0, paso * 0.36);
    g.forEach(o => { o.grupo.visible = false; }); opciones = g.slice(0, plan.n);
    opciones.forEach((o, i) => {
      o.desvio = (i - (plan.n - 1) / 2) * paso; o.forma = textos[i]; o.fallado = false; o.letrero.escribir(textos[i]); o.letrero.scale.set(k, Math.sqrt(k), 1);
      if (o.arco) o.arco.scale.x = o.anchoArco * Math.max(k, 0.62); if (o.aro) o.aro.scale.setScalar(Math.min(1, paso * 0.44 / 2.3));
    });
    if (tipo === 'caravana') { zReto = z - 20; opciones.forEach(o => { o.grupo.visible = true; }); sembrar(z, z, 0, 0); }
    else { colocarPuerta(z - LEJOS); sembrar(z - 6, zReto + 14, tipo === 'aros' ? 2 : 3, tipo === 'arcos' && numero >= 3 ? 1 : 0); }
    const texto = plan.sujeto ? sinSujeto(f) : conHueco(f);
    anunciar(plan.sujeto ? 'sujeto' : tipo, texto); ui.ponerFrase(texto); modo = 'corre'; demo(tipo);
  }
  function acertar(o) {
    o.letrero.escribir(o.forma, '#bfeaa8'); if (!fallo) primeras++; numero++; ui.contador(numero, PLAN.length);
    ui.ponerFrase(completa(NIVEL2.frases[actual]), true); ui.sonar('bien'); modo = 'bien'; reloj = 2;
  }
  // Error: no se da la respuesta. El camello rebota hacia atrás, la opción queda en rojo y se vuelve a elegir.
  function fallar(o) {
    rebote = 1.1; vel = 0;
    if (o.fallado) { ui.sonar('no'); return; }
    o.fallado = true; o.letrero.escribir(o.forma, '#e9b3a6', '#7a1c1c'); fallo = true; errores++; ui.decirNo();
    if (errores >= 2) ui.mostrarRegla(true);
  }
  const elegir = o => (o.forma === buena ? acertar(o) : fallar(o));
  const masCercano = () => { const d = desvio; return opciones.reduce((m, o) => Math.abs(o.desvio - d) < Math.abs(m.desvio - d) ? o : m); };
  const cruza = linea => z < linea && zAntes >= linea - 0.01;               // el camello llega a una línea de través
  // Barrera girada con la pista (tronco o muro): distancia del jinete, medida de través; positiva antes de pasarla.
  const hasta = b => (centro(z) + desvio - b.position.x) * Math.sin(b.rotation.y) + (z - b.position.z) * Math.cos(b.rotation.y);
  // Sin saltar no se atraviesa: el jinete vuelve al borde de la barrera, del lado en que está.
  function chocar(b, medio) {
    const d = hasta(b); if (Math.abs(d) >= medio || salto >= 0.5) return;
    z += ((d >= 0 ? medio : -medio) - d) / Math.cos(b.rotation.y); if (d >= 0) vel = Math.min(vel, 0);
  }
  function vigilarReto(dt) {
    if (tipo === 'arcos') { const linea = zReto + 2.2; if (cruza(linea)) { const o = masCercano(); elegir(o); if (o.forma !== buena) z = linea + 0.3; } }
    else if (tipo === 'aros') {                    // el muro cierra el paso: solo se pasa saltando, por el aro correcto
      if (hasta(muro) < 1.5 && salto > 0.6) { const o = masCercano(); elegir(o); if (o.forma !== buena) z += (1.8 - hasta(muro)) / Math.cos(muro.rotation.y); }
    } else {                                       // los mensajeros caminan delante, sin cambiar de carril; esperan si el jinete se queda lejos
      if (z - zReto < 34) zReto -= V_MENS * dt;
      const o = opciones.find(o => Math.abs(o.desvio - desvio) < toque);
      if (z - zReto < 2.9 && o && rebote <= 0) elegir(o);
    }
  }
  function seguir() {
    grupos.caravana.forEach(o => { o.grupo.visible = false; }); marcas[2].visible = false;
    if (numero < PLAN.length) { modo = 'paseo'; zPaseo = z - PASEO; ui.ponerFrase(null); anunciar('paseo'); sembrar(z - 8, zPaseo + 4, 3, 1); }
    else { modo = 'alba'; ui.ponerFrase(null); marcarAccionPosible(false); ui.mostrarRegla(false); ui.modoCine(true); ui.sonar('estrella'); datosRoca.forEach(r => { r.z = 1e9; }); troncos.forEach(t => { t.visible = false; t.userData.z = 1e9; }); marcas.forEach(m => { m.visible = false; }); }
  }
  sembrar(-4, zPaseo, 2, 1);

  function actualizar(dt) {
    if (enPausa) return;
    if (finDemo) { if (performance.now() < finDemo) { tomarAccion(); return; } finDemo = 0; ui.demo(null); }
    tiempo += dt;
    const mando = leerMando(), quiereSaltar = tomarAccion();
    if (mando.fuerza > 0.12 || quiereSaltar) { if (!movido) { movido = true; ui.pictograma(false); ui.despertarAudio(); } }
    zAntes = z;
    if (modo === 'alba') { vel += (7.5 - vel) * Math.min(1, dt * 2); z -= vel * dt; }                 // escena final: el camello sigue solo hacia el alba
    else if (rebote > 0) { rebote -= dt; z += 12 * Math.min(1, rebote * 2.5 + 0.15) * dt; }       // retrocede unos 11 m: sitio para elegir otra opción
    else {                                         // el camello solo avanza si se le empuja: arriba, adelante; abajo, atrás
      desvio = THREE.MathUtils.clamp(desvio + mando.x * 8.5 * dt, -ANCHO_PISTA, ANCHO_PISTA);
      // delante de los arcos y los aros, el camello se centra solo en el más cercano para no chocar con un pilar
      if (modo === 'corre' && tipo !== 'caravana' && z - zReto < 5 && z > zReto && Math.abs(mando.x) < 0.25) { const c = masCercano().desvio; desvio += (c - desvio) * Math.min(1, dt * 6); }
      const meta = mando.y > 0.15 ? 3.5 + mando.y * 6 : mando.y < -0.3 ? -3 : 0;
      vel += (meta - vel) * Math.min(1, dt * 5);
      if (quiereSaltar && salto <= 0) { vSalto = V_SALTO; salto = 0.001; ui.sonar('salto'); }
      z -= (salto > 0 ? Math.max(vel, 7.5) : vel) * dt;                    // el salto siempre lleva hacia delante
    }
    if (salto > 0) { salto += vSalto * dt; vSalto -= 19 * dt; if (salto <= 0) { salto = 0; vSalto = 0; } }

    // troncos: cierran el paso; solo se pasan saltando
    for (const t of troncos) {
      if (!t.visible) continue; chocar(t, 1.4);
      if (modo === 'paseo' && z - t.userData.z < 15 && z > t.userData.z) demo('tronco');
      if (t.userData.z > z + 16) { t.visible = false; t.userData.z = 1e9; }
    }
    if (modo === 'corre') vigilarReto(dt); else if (modo === 'paseo' && z <= zPaseo) proponer();
    if (muro.visible) chocar(muro, 1.5);
    // nadie adelanta a los mensajeros
    if (grupos.caravana[0].grupo.visible && z < zReto + 2.5) { z = zReto + 2.5; vel = Math.min(vel, 0); }
    // rocas: son sólidas (el camello las rodea); saltando se pasa por encima
    let x = centro(z) + desvio;
    if (salto < 0.9) for (const r of datosRoca) {
      if (r.z > 1e8) continue; const dx = x - r.x, dz = z - r.z, d = Math.hypot(dx, dz), m = r.r + 0.8;
      if (d < m && d > 1e-3) { x = r.x + dx / d * m; z = r.z + dz / d * m; desvio = THREE.MathUtils.clamp(x - centro(z), -ANCHO_PISTA, ANCHO_PISTA); x = centro(z) + desvio; }
    }
    const paso = Math.hypot(x - xAntes, z - zAntes), andando = paso > dt * 0.6 && rebote <= 0;
    camello.jugar(andando ? 'horse_Walk' : 'horse_Idle1', andando ? { ritmo: 0.5 + Math.abs(vel) * 0.14 } : undefined);

    const suelo = altura(x, z), rumbo = Math.atan2(centro(z - 1) - centro(z + 1), 2);   // rumbo de la pista
    // el camello mira hacia donde se mueve de verdad (no avanza de lado); parado o rebotando, mira a lo largo de la pista
    { const meta = andando && paso > dt * 1.5 ? Math.atan2(x - xAntes, z - zAntes) : Math.PI + rumbo; let d = meta - giroJinete; d = Math.atan2(Math.sin(d), Math.cos(d)); giroJinete += d * Math.min(1, dt * 9); }
    jinete.position.set(x, suelo, z); jinete.rotation.y = giroJinete; xAntes = x;
    jinete.rotation.x = Math.atan2(altura(x, z - 1.2) - altura(x, z + 1.2), 2.4) * 0.8 - (salto > 0 ? vSalto * 0.02 : 0);
    camello.modelo.position.y = salto; rey.objeto.position.set(0, 1.32 + salto, -0.25);
    camello.sombra.scale.set(0.6 / (1 + salto * 0.25), 1.25 / (1 + salto * 0.25), 1);

    for (const m of marcas) if (m.visible) { m.material.opacity = 0.6 + 0.4 * Math.sin(tiempo * 7); if (m.position.z > z + 14) m.visible = false; }
    if (grupos.caravana[0].grupo.visible) for (const o of grupos.caravana) {
      const mx = centro(zReto) + o.desvio, anda = modo === 'corre' && z - zReto < 34;
      o.grupo.position.set(mx, altura(mx, zReto), zReto); o.grupo.rotation.y = Math.PI + Math.atan2(centro(zReto - 1) - centro(zReto + 1), 2);
      o.letrero.rotation.y = Math.PI; o.figura.jugar(anda ? 'horse_Walk' : 'horse_Idle1', anda ? { ritmo: 0.5 + V_MENS * 0.14 } : undefined); o.figura.actualizar(dt);
    }
    for (const o of aros) if (o.grupo.visible) o.aro.rotation.z = tiempo * 0.6;
    for (const [i, f] of fuegos.entries()) f.scale.setScalar(5 + Math.sin(tiempo * 9 + i * 2) * 0.5);
    for (const [i, f] of llamas.entries()) f.scale.setScalar(1.7 + Math.sin(tiempo * 11 + i * 1.7) * 0.25);
    // caravana a lo lejos: camina en fila por las dunas; cuando queda atrás, reaparece delante
    zCaravana -= 2.1 * dt; if (zCaravana > z + 25) zCaravana = z - 120; else if (zCaravana < z - 170) zCaravana = z - 120;
    const verCaravana = !grupos.caravana[0].grupo.visible;      // se esconde mientras caminan los mensajeros: menos camellos animados a la vez
    caravana.forEach((c, i) => { c.objeto.visible = verCaravana; if (!verCaravana) return; const cz = zCaravana + i * 4.6, cx = centro(cz) + (ANCHO_PISTA + 17); c.objeto.position.set(cx, altura(cx, cz), cz); c.objeto.rotation.y = Math.PI + Math.atan2(centro(cz - 1) - centro(cz + 1), 2); c.actualizar(dt); });
    // estrella fugaz, de vez en cuando
    tFugaz -= dt; if (tFugaz <= 0) { tFugaz = 5 + azar() * 6; vida = 0.9; fugaz.userData = { x: (azar() * 2 - 1) * 90, y: 55 + azar() * 30, d: azar() < 0.5 ? 1 : -1 }; }
    if (vida > 0) { vida -= dt; const u = fugaz.userData, k = 0.9 - vida; fugaz.position.set(x + u.x + u.d * k * 60, suelo + u.y - k * 22, z - 190); fugaz.scale.set(14, 1.4, 1); fugaz.material.rotation = -u.d * 0.35; fugaz.material.opacity = Math.max(0, Math.sin(Math.min(1, k / 0.9) * Math.PI)); } else fugaz.material.opacity = 0;
    // polvo bajo las patas, mientras el camello anda por el suelo
    tPolvo -= dt; if (andando && salto <= 0 && tPolvo <= 0) { tPolvo = 0.11; const s = polvo[nPolvo++ % polvo.length]; s.userData.t = 0; s.position.set(x + (azar() - 0.5) * 0.8, suelo + 0.25, z + 0.9); }
    for (const s of polvo) { const t = s.userData.t += dt; s.material.opacity = t < 0.7 ? 0.45 * (1 - t / 0.7) : 0; s.scale.setScalar(0.7 + t * 2.6); s.position.y += dt * 0.5; }
    // el botón Acción late cuando es el momento de saltar: delante de un tronco o de los aros
    marcarAccionPosible(salto <= 0 && modo !== 'alba' && (troncos.some(t => t.visible && z - t.userData.z > 0 && z - t.userData.z < 9)
      || (modo === 'corre' && tipo === 'aros' && z - zReto > 0 && z - zReto < 9)));

    datosRoca.forEach((r, i) => {
      if (r.z < 1e8 && r.z > z + 16) r.z = 1e9;
      const e = r.z < 1e8 ? r.r : 0.0001; q.setFromAxisAngle(eje, r.giro);
      m4.compose(v3.set(r.x, r.z < 1e8 ? altura(r.x, r.z) + r.r * 0.45 : -50, r.z < 1e8 ? r.z : z), q, esc.set(e * 1.15, e * 0.8, e)); rocas.setMatrixAt(i, m4);
    });
    rocas.instanceMatrix.needsUpdate = true;

    if (modo === 'bien') { reloj -= dt; if (reloj <= 0) seguir(); }
    else if (modo === 'alba') {
      amanecer += dt; const k = Math.min(1, amanecer / 5);
      niebla.color.lerpColors(colorNoche, colorAlba, k); escena.backgroundIntensity = 1 + k * 0.9; luzCielo.intensity = 1.9 + k * 1.2;
      sol.material.opacity = k; alba.material.opacity = k; estrella.material.opacity = 1 - k * 0.5; luna.color.setRGB(1, 0.94 - k * 0.2, 0.82 - k * 0.35);
      if (amanecer > 6.5) { modo = 'salida'; alTerminar({ primeras, total: NIVEL2.frases.length }); }
    }
    for (const g of [arcos, aros]) if (g.some(o => o.grupo.visible) && g[0].grupo.position.z > z + 16) { g.forEach(o => { o.grupo.visible = false; }); if (g === aros) muro.visible = false; }

    camello.actualizar(dt); rey.actualizar(dt); terreno.seguir(x, z);
    const tramo = Math.floor(z / 60);                                       // palmeras: se vuelven a sembrar cada 60 m
    if (tramo !== tramoPalmeras) {
      tramoPalmeras = tramo;
      for (let i = 0; i < N_PALMERAS; i++) {
        const t = tramo - 2 + Math.floor(i / 12) , h = Math.abs(Math.sin((t * 12 + i % 12) * 12.9898) * 43758.5453) % 1, h2 = Math.abs(Math.sin((t * 12 + i % 12) * 78.233) * 12345.678) % 1;
        let pz = (t + h) * 60, px = centro(pz) + (i % 2 ? 1 : -1) * (ANCHO_PISTA + 3.5 + h2 * h2 * 30); const e = (4.6 + h2 * 2.6) / 1.9;
        if (i % 12 < 5) { const o = oasis(t), a = (i % 12) * 1.26 + h; px = o.ox + Math.cos(a) * (5 + h2 * 2); pz = o.oz + Math.sin(a) * (5 + h2 * 2); }      // cinco palmeras alrededor del agua
        q.setFromAxisAngle(eje, h * 6); m4.compose(v3.set(px, altura(px, pz) + 0.95 * e - 0.3, pz), q, esc.set(e, e, e)); palmeras.setMatrixAt(i, m4);
      }
      palmeras.instanceMatrix.needsUpdate = true;
      const azarDe = n => Math.abs(Math.sin(n * 91.337) * 24634.6345) % 1;
      const poner = (malla, n, porTramo, f) => { for (let i = 0; i < n; i++) { const t = tramo - 2 + Math.floor(i / porTramo), s = t * 31 + (i % porTramo) * 7 + n, pz = (t + azarDe(s)) * 60; f(i, pz, azarDe(s + 1), azarDe(s + 2), (i + t) % 2 ? 1 : -1); malla.setMatrixAt(i, m4); } malla.instanceMatrix.needsUpdate = true; };
      poner(piedras, N_PIEDRAS, 12, (i, pz, a, b, lado) => { const px = centro(pz) + lado * (ANCHO_PISTA + 1.5 + a * a * 22), e = 0.5 + b * 1.3; q.setFromAxisAngle(eje, a * 6); m4.compose(v3.set(px, altura(px, pz) + e * 0.3, pz), q, esc.set(e * 1.2, e * 0.75, e)); });
      poner(matas, N_MATAS, 15, (i, pz, a, b, lado) => { const px = centro(pz) + lado * (ANCHO_PISTA + 1 + a * 18), e = 0.5 + b * 0.8; q.setFromAxisAngle(eje, b * 6); m4.compose(v3.set(px, altura(px, pz) + e * 0.4, pz), q, esc.set(e, e, e)); });
      poner(jaimas, N_JAIMAS, 1, (i, pz, a, b, lado) => { lado = -oasis(tramo - 2 + i).lado; const px = centro(pz) + lado * (ANCHO_PISTA + 9 + a * 5), e = 5.2 / 1.9, y = altura(px, pz); q.setFromAxisAngle(eje, lado * 1.57 + a); m4.compose(v3.set(px, y + 0.95 * e - 0.35, pz), q, esc.set(e, e, e)); fuegos[i].position.set(px - lado * 4.2, y + 1.1, pz + 2.5); });
      poner(charcos, 3, 1, i => { const o = oasis(tramo - 2 + i); q.identity(); m4.compose(v3.set(o.ox, altura(o.ox, o.oz) + 0.22, o.oz), q, esc.set(1, 1, 1)); });
      poner(postes, N_ANTORCHAS, 4, (i, pz, a, b) => { const t = tramo - 2 + Math.floor(i / 4), zz = (t + (i % 4 < 2 ? 0.25 : 0.75)) * 60, px = centro(zz) + (i % 2 ? 1 : -1) * (ANCHO_PISTA + 0.9), y = altura(px, zz); q.identity(); m4.compose(v3.set(px, y + 1.2, zz), q, esc.set(1, 1, 1)); llamas[i].position.set(px, y + 2.65, zz); });
      poner(ruinas, N_RUINAS, 1, (i, pz, a, b, lado) => { pz += 30; const px = centro(pz) - lado * (ANCHO_PISTA + 6 + a * 8), e = 4.6 / 1.9; q.setFromAxisAngle(eje, b * 3).multiply(inclinada.setFromAxisAngle(v3.set(0, 0, 1), 0.18 + a * 0.2)); m4.compose(v3.set(px, altura(px, pz) + 0.95 * e - 1.3, pz), q, esc.set(e, e, e)); });
    }
    // cámara detrás, en el rumbo de la pista; la estrella siempre delante
    const fx = -Math.sin(rumbo), fz = -Math.cos(rumbo), cxm = x - desvio * 0.35;
    yCam += (Math.max(suelo, altura(cxm - fx * 10, z - fz * 10)) + 4.9 - yCam) * Math.min(1, dt * 4);
    camara.position.set(cxm - fx * 10, yCam, z - fz * 10); camara.lookAt(cxm + fx * 14, suelo + 3.0, z + fz * 14);
    estrella.position.set(centro(z - 150) * 0.4, suelo + 56 + Math.sin(tiempo * 2) * 0.6, z - 160); estrella.scale.setScalar(30 + Math.sin(tiempo * 3) * 2);
    sol.position.set(0, suelo - 20 + Math.min(1, amanecer / 5) * 34, z - 330); alba.position.set(0, suelo + 140, z - 340);
  }
  actualizar(0);

  // (pruebas y modo profesor) coloca al jinete justo después de la prueba y la da por buena
  function resolverBien() {
    const o = opciones.find(o => o.forma === buena);
    if (tipo !== 'caravana') { desvio = o.desvio; z = zReto - 3; zAntes = z; }
    acertar(o);
  }
  return {
    escena, camara, actualizar,
    profe: {
      respuesta: () => modo === 'corre' ? buena : '',
      saltar() { finDemo = 1; if (modo === 'corre') resolverBien(); else if (modo === 'paseo') { z = zAntes = zPaseo; troncos.forEach(t => { t.userData.z = 1e9; t.visible = false; }); } },
    },
    prueba: {
      ir(d) { desvio = THREE.MathUtils.clamp(d, -ANCHO_PISTA, ANCHO_PISTA); },
      poner(zz) { z = zAntes = zz; },
      saltar() { if (salto <= 0) { vSalto = V_SALTO; salto = 0.001; } },
      alba() { numero = PLAN.length; ui.contador(numero, PLAN.length); [...arcos, ...aros].forEach(o => { o.grupo.visible = false; }); muro.visible = false; seguir(); },
      estado: () => ({ modo, tipo, numero, actual, zPaseo, errores, primeras, desvio, z, vel, salto, rebote, zReto, distancia: z - zReto, demo: finDemo > 0, sujeto: !!plan?.sujeto,
        opciones: opciones.map(o => ({ forma: o.forma, desvio: o.desvio, fallado: !!o.fallado })), rocas: datosRoca.filter(r => r.z < 1e8).map(r => ({ x: r.x - centro(r.z), z: r.z })),
        troncos: troncos.filter(t => t.visible && t.userData.z < 1e8).map(t => t.userData.z), buena }),
    },
  };
}
