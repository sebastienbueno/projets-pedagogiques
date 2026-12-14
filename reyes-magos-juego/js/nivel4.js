// Nivel 4 — « La cabalgata » (ciudad española, noche del 5 de enero).
// La carroza recorre la calle. En cada parada esperan dos grupos de niños, uno bajo ESPAÑA y otro bajo FRANCIA
// (lados al azar): el alumno lee la frase y lanza el caramelo al grupo correcto. Las frases falladas vuelven en la plaza.
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { renderer, asentar, cartel, texturaHalo } from './motor.js?v=15';
import { crearRey } from './personajes.js?v=15';
import { leerMando, tomarAccion, marcarAccionPosible } from './controles.js?v=15';
import * as ui from './interfaz.js?v=15';
import { NIVEL4 } from './textos.js?v=15';

const A = 'assets/';
const VEL = 1.4, ANCHO = 4.2, Z_FONDO = -106, COLORES = [0xe63946, 0xf4c65a, 0x2a9d8f, 0xfdf8ea, 0xf28482, 0x4f7cff];
const PARADAS = 8, PASO = 7.25, Z_GRUPO0 = -35.75, DELANTE = 7;        // cada parada cae entre dos farolas; la n.º 8 es la plaza
const zGrupo = k => Z_GRUPO0 - k * PASO, zParada = k => zGrupo(k) + DELANTE, Z_PLAZA = zParada(PARADAS);
const CONJUNTOS = 3, X_GRUPO = 5.6, SITIOS = [[-0.8, 0.3], [0, -0.35], [0.8, 0.15]], Y_CARTEL = 3.3, ALTO_CARTEL = 0.85;
const OTRO = { espana: 'francia', francia: 'espana' };

export async function crear({ heroe: idHeroe, cargador, alTerminar }) {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(55, 1, 0.3, 400);
  const [cielo, gCasa, gFarola, gCarroza, gCaramelo, gNino, gNina, gRey] = await Promise.all([
    cargador.textura(A + 'cielos/cielo_ciudad_noche_2576x1288.jpg'),
    ...['objetos/casa', 'objetos/farola_ligera', 'objetos/carroza', 'objetos/caramelo_ligero', 'personajes/nino', 'personajes/nina', 'personajes/' + idHeroe].map(n => cargador.glb(A + n + '.glb'))]);

  // ---------- decorado: la calle se construye aquí ----------
  cielo.mapping = THREE.EquirectangularReflectionMapping; cielo.colorSpace = THREE.SRGBColorSpace;
  escena.background = cielo; escena.backgroundRotation.y = Math.PI * 0.75;
  escena.fog = new THREE.Fog(0x0d1838, 35, 120);
  escena.add(new THREE.HemisphereLight(0xb9c8ff, 0x4a3524, 1.9));
  const luna = new THREE.DirectionalLight(0xffe2b8, 1.5); luna.position.set(4, 10, 8); escena.add(luna);
  const plano = (ancho, largo, color, x, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, largo), new THREE.MeshLambertMaterial({ color })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, -45); escena.add(m); return m; };
  plano(60, 190, 0x2a2622, 0, -0.02); plano(ANCHO * 2, 190, 0x4a4540, 0, 0);                       // suelo y calzada
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 190), new THREE.MeshLambertMaterial({ color: 0x8d8072 })); a.position.set(s * (ANCHO + 1.7), 0.08, -45); escena.add(a); }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0);
  function repetir(gltf, sitios, alto, anchoX = null) {       // un solo modelo repetido (InstancedMesh por cada malla)
    gltf.scene.updateMatrixWorld(true);
    const caja = new THREE.Box3().setFromObject(gltf.scene), t = caja.getSize(new THREE.Vector3()), c = caja.getCenter(new THREE.Vector3()), e = alto / t.y, ex = anchoX ? anchoX / t.x : e;
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, sitios.length);
      sitios.forEach(([x, z, giro], i) => {
        q.setFromAxisAngle(eje, giro);
        m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(ex, e, ex)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -caja.min.y, -c.z)).multiply(o.matrixWorld); im.setMatrixAt(i, m4);
      });
      im.frustumCulled = false; escena.add(im);
    });
  }
  const casas = [], farolas = [];
  for (let i = 0; i < 20; i++) for (const s of [-1, 1]) casas.push([s * (ANCHO + 3.4 + 3.1), 14 - i * 6.3, s < 0 ? Math.PI / 2 : -Math.PI / 2]);
  for (const s of [-1, 1]) casas.push([s * 7, Z_FONDO, 0], [s * 1.2 * 7 - s * 5, Z_FONDO, 0]);           // fondo de la plaza
  repetir(gCasa, casas, 7.4, 6.2);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) farolas.push([s * (ANCHO + 2.9), 4 - i * 14.5 - (s > 0 ? 7 : 0), s < 0 ? Math.PI / 2 : -Math.PI / 2]);
  repetir(gFarola, farolas, 3.6);
  const texLuz = texturaHalo('255,205,120', 0.95);
  farolas.forEach(([x, z]) => {                                 // luz cálida en cada linterna (sin luces reales)
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texLuz, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.position.set(x, 3.2, z); s.scale.setScalar(2.6); escena.add(s);
    const c = new THREE.Mesh(new THREE.CircleGeometry(3.2, 20), new THREE.MeshBasicMaterial({ map: texLuz, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); c.rotation.x = -Math.PI / 2; c.position.set(x, 0.2, z); escena.add(c);
  });

  // ---------- la carroza y el Rey ----------
  const carroza = new THREE.Group(), caja = asentar(gCarroza.scene, 3.1); caja.rotation.y = -Math.PI / 2; carroza.add(caja); escena.add(carroza);   // el frente del modelo es -X
  const sombra = texturaHalo();
  const rey = crearRey(gRey, idHeroe, sombra); rey.sombra.visible = false; rey.objeto.position.set(0, 1.12, -1.0); rey.objeto.rotation.y = Math.PI; carroza.add(rey.objeto);
  const mano = gRey.scene.getObjectByName('mixamorigRightHand');

  // ---------- los niños: tres conjuntos (dos grupos de tres) que se colocan delante de la carroza ----------
  const brillo = new Map();                                       // un material luminoso por modelo: legibles de noche
  function crearNino(i) {
    const g = i % 2 ? gNina : gNino, modelo = clonarEsqueleto(g.scene), caja = new THREE.Group(), alto = 1.5 + (i * 7 % 5) * 0.06;
    modelo.scale.setScalar(alto / 1.7);
    modelo.traverse(o => {
      if (!o.isSkinnedMesh) return; o.frustumCulled = false;
      if (!brillo.has(o.material)) { const m = o.material.clone(); m.emissive = new THREE.Color(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.45; brillo.set(o.material, m); }
      o.material = brillo.get(o.material);
    });
    const mixer = new THREE.AnimationMixer(modelo), pose = mixer.clipAction(g.animations.find(c => c.name === 'Walking')); pose.play(); pose.paused = true; pose.time = 0; mixer.update(0);   // de pie, quietos
    const s = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), new THREE.MeshBasicMaterial({ map: sombra, transparent: true, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.y = 0.06;
    caja.add(modelo, s);
    return { caja, modelo, y0: modelo.position.y, fase: i * 1.7 };
  }
  const geoPalo = new THREE.CylinderGeometry(0.05, 0.06, Y_CARTEL + 0.45, 8), matPalo = new THREE.MeshLambertMaterial({ color: 0x8a6a3a });
  const conjuntos = Array.from({ length: CONJUNTOS }, (_, c) => ({ parada: -1, aparece: 1, lados: [-1, 1].map((s, l) => {
    const grupo = new THREE.Group(); grupo.position.set(s * X_GRUPO, 0.16, 0); escena.add(grupo);
    const ninos = SITIOS.map(([dx, dz], j) => { const n = crearNino(c * 6 + l * 3 + j); n.caja.position.set(dx, 0, dz); grupo.add(n.caja); return n; });
    const poste = new THREE.Group(), carteles = {}; let ancho = 0;                      // la banderola: los dos países, uno solo visible
    for (const id of ['espana', 'francia']) { const sp = cartel(NIVEL4.paises[id], { alto: ALTO_CARTEL }); sp.position.y = Y_CARTEL; sp.visible = false; sp.userData.base = sp.scale.clone(); ancho = Math.max(ancho, sp.scale.x); poste.add(sp); carteles[id] = sp; }
    for (const dx of [-1, 1]) { const p = new THREE.Mesh(geoPalo, matPalo); p.position.set(dx * (ancho / 2 + 0.02), (Y_CARTEL + 0.45) / 2, -0.05); poste.add(p); }
    poste.position.set(s * X_GRUPO, 0.16, 0); poste.visible = false; escena.add(poste);
    return { s, grupo, ninos, poste, carteles, pais: null, mostrado: null, cambio: false, k: 0, festeja: false, duda: 0, punto: new THREE.Vector3(), puntoCartel: new THREE.Vector3() };
  }) }));
  function colocar(c, k, suave) {
    c.parada = k; c.aparece = suave ? 0 : 1; const zg = zGrupo(k);
    for (const b of c.lados) {
      b.grupo.position.z = b.poste.position.z = zg; b.pais = b.mostrado = null; b.cambio = false; b.k = 0; b.festeja = false; b.duda = 0;
      b.punto.set(b.s * X_GRUPO, 1.35, zg); b.puntoCartel.set(b.s * X_GRUPO, Y_CARTEL + 0.16, zg);
    }
  }
  conjuntos.forEach((c, i) => colocar(c, i, false));

  // ---------- caramelos: una sola malla repetida, de varios colores ----------
  const mallaCaramelo = gCaramelo.scene.getObjectByProperty('isMesh', true), MAX = 150;
  const geoCaramelo = mallaCaramelo.geometry.clone(); geoCaramelo.center(); geoCaramelo.scale(0.24, 0.24, 0.24);
  const caramelos = new THREE.InstancedMesh(geoCaramelo, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX); caramelos.frustumCulled = false; escena.add(caramelos);
  const vuelos = Array.from({ length: MAX }, () => ({ t: -1, libre: true })), nada = new THREE.Matrix4().makeScale(0, 0, 0), color = new THREE.Color();
  for (let i = 0; i < MAX; i++) { caramelos.setMatrixAt(i, nada); caramelos.setColorAt(i, color.set(COLORES[i % COLORES.length])); }
  caramelos.count = 0;                                            // solo se dibujan los caramelos en uso
  let masViejo = 0;
  function soltarCaramelo(desde, hasta, dura, alto, alLlegar) {
    let i = vuelos.findIndex(v => v.libre);
    if (i < 0) { do { i = masViejo; masViejo = (masViejo + 1) % MAX; } while (vuelos[i].alLlegar); }      // todos en uso (lluvia final): se recicla el más viejo
    Object.assign(vuelos[i], { t: 0, libre: false, dura, alto, desde: desde.clone(), hasta: hasta.clone(), alLlegar, giro: Math.random() * 6 });
    if (i >= caramelos.count) { caramelos.count = i + 1; caramelos.setMatrixAt(i, nada); }
  }
  const marca = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaHalo('255,224,138', 0.9), transparent: true, depthTest: false, depthWrite: false, fog: false })); marca.renderOrder = 8; escena.add(marca);
  const aro = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.68, 44), new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); aro.rotation.x = -Math.PI / 2; aro.visible = false; escena.add(aro);   // grupo elegido

  // ---------- estado del juego ----------
  let parte = 'calle', z = zParada(0) + 6.5, tiempo = 0, pausa = 0, alAcabarPausa = null, terminado = false, movido = false, alFinal = false;
  let parada = 0, hechas = 0, primeras = 0, errores = 0, actual = null, activo = null, enRepaso = false, serie = 0, ladoBueno = 0, ladoAnterior = -1, racha = 0;
  let elegido = null, lanzando = null, enVuelo = false, tLanzar = 0, lluvia = 0;
  const cola = NIVEL4.frases.map((_, i) => i).sort(() => Math.random() - 0.5), repaso = [];
  ui.ponerConsigna(NIVEL4.consignaB); ui.ponerGlosa(NIVEL4.glosaA); ui.pictograma(true, true); ui.sinAccion(false);

  const listo = () => actual !== null && pausa <= 0 && !terminado && activo.lados.every(b => !b.cambio && b.mostrado === b.pais && b.k >= 1);
  const enPantalla = (() => { const v = new THREE.Vector3(); return p => { v.copy(p).project(camara); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, delante: v.z < 1 }; }; })();
  function preguntar(i) {                                          // una frase: las dos banderolas se levantan en la parada, lados al azar
    actual = i; errores = 0; elegido = null; serie++;
    let l = Math.random() < 0.5 ? 0 : 1; if (racha >= 2 && l === ladoAnterior) l = 1 - l;      // nunca tres veces seguidas del mismo lado
    racha = l === ladoAnterior ? racha + 1 : 1; ladoAnterior = ladoBueno = l;
    activo = conjuntos.find(c => c.parada === parada);
    if (!activo) { activo = conjuntos.reduce((a, b) => a.parada < b.parada ? a : b); colocar(activo, parada, false); }
    const item = NIVEL4.frases[i];
    activo.lados[l].pais = item.pais; activo.lados[1 - l].pais = OTRO[item.pais];
    for (const b of activo.lados) { b.cambio = true; b.festeja = false; }
    ui.ponerFrase(item.frase);
  }
  function lanzar(blanco) {
    if (!blanco || lanzando || enVuelo || !listo()) return;
    if (!movido) { movido = true; ui.pictograma(false); ui.despertarAudio(); }
    lanzando = blanco; tLanzar = 0; rey.nombre = ''; rey.jugar('Lancer', { una: true, ritmo: 1.7 }); ui.sonar('toque');
  }
  function alLlegar(b) {
    if (actual === null || terminado) return;
    if (b.pais !== NIVEL4.frases[actual].pais) { errores++; if (!enRepaso && errores === 1) repaso.push(actual); b.duda = 0.6; elegido = null; ui.decirNo(); return; }     // hay que elegir otra vez
    acertar(b);
  }
  function acertar(b) {                                            // el grupo salta de alegría y la carroza sigue
    const item = NIVEL4.frases[actual], anterior = activo;
    if (!enRepaso) { if (errores === 0) primeras++; hechas++; }
    b.festeja = true;
    for (let j = 0; j < 6; j++) { aux.set(b.punto.x + (Math.random() - 0.5) * 2.2, 0.3, b.punto.z + (Math.random() - 0.5) * 1.6); soltarCaramelo(b.punto, aux, 0.7 + Math.random() * 0.3, 1.4, null); }
    actual = null; elegido = null; ui.ponerFrase(item.frase, true); ui.ponerGlosa(null); ui.sonar('bien'); pausa = 2;
    if (!enRepaso && hechas < PARADAS) parada++; else if (!enRepaso) { parada = PARADAS; enRepaso = true; parte = 'plaza'; }
    alAcabarPausa = () => {
      const i = enRepaso ? repaso.shift() : cola[hechas];
      if (i === undefined || anterior.parada !== parada) for (const l of anterior.lados) l.pais = null;      // las banderolas se bajan
      if (i === undefined) { ui.ponerFrase(null); alFinal = true; } else preguntar(i);
    };
  }
  function final() {
    parte = 'fin'; terminado = true; tiempo = 0; elegido = null; ui.ponerFrase(null); ui.modoCine(true); ui.sonar('estrella'); marcarAccionPosible(false); rey.jugar('Saluer');
    for (const c of conjuntos) for (const b of c.lados) { b.festeja = true; b.pais = null; }
  }

  // tocar o hacer clic en un grupo o en su banderola: el caramelo va al grupo más cercano al dedo
  const lienzo = renderer.domElement;
  function alTocar(e) {
    if (!listo()) return;
    const d = activo.lados.map(b => Math.min(...[b.punto, b.puntoCartel].map(p3 => { const p = enPantalla(p3); return p.delante ? Math.hypot(p.x - e.clientX, p.y - e.clientY) : 1e9; })));
    const l = d[0] < d[1] ? 0 : 1;
    if (d[l] < Math.max(110, innerHeight * 0.2) && d[1 - l] - d[l] > 24) { elegido = activo.lados[l]; lanzar(elegido); }
  }
  lienzo.addEventListener('pointerdown', alTocar);
  escena.userData.soltar = () => { lienzo.removeEventListener('pointerdown', alTocar); marcarAccionPosible(false); };

  const girar = (meta, k) => { const d = meta - rey.objeto.rotation.y; rey.objeto.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); };   // por el camino más corto
  const origen = new THREE.Vector3(), aux = new THREE.Vector3(), m = new THREE.Matrix4(), e3 = new THREE.Euler(), uno = new THREE.Vector3(1, 1, 1);
  const suave = k => k * k * (3 - 2 * k);
  function actualizar(dt) {
    tiempo += dt;
    if (pausa > 0) { pausa -= dt; if (pausa <= 0) { const f = alAcabarPausa; alAcabarPausa = null; f?.(); } }

    // la carroza avanza sola hasta la parada y espera allí la respuesta (sin reloj)
    const meta = zParada(parada);
    if (z > meta && !terminado) z = Math.max(meta, z - VEL * dt);
    if (alFinal && !terminado && z <= Z_PLAZA + 0.05) final();
    carroza.position.set(0, Math.sin(tiempo * 4.1) * 0.012, z); carroza.rotation.z = Math.sin(tiempo * 2.3) * 0.008;
    camara.position.set(1.6, 6.3, z + 6.2); camara.lookAt(-0.2, 1.7, z - 11);       // por encima del respaldo del trono
    const campo = Math.min(100, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.max(0.5206, 0.66 / camara.aspect))));      // pantalla estrecha: campo más ancho, los dos grupos caben
    if (Math.abs(camara.fov - campo) > 0.01) { camara.fov = campo; camara.updateProjectionMatrix(); }

    // los grupos: el que queda detrás de la cámara pasa tres paradas más adelante
    const parpadeo = Math.sin(tiempo * 9);
    for (const c of conjuntos) {
      if (c.parada + CONJUNTOS <= PARADAS && z < zGrupo(c.parada) - 3) colocar(c, c.parada + CONJUNTOS, true);
      if (c.aparece < 1) c.aparece = Math.min(1, c.aparece + dt * 2);
      for (const b of c.lados) {
        if (b.cambio || b.mostrado !== b.pais) { b.k = Math.max(0, b.k - dt * 5); if (b.k <= 0) { b.mostrado = b.pais; b.cambio = false; for (const id in b.carteles) b.carteles[id].visible = id === b.mostrado; } }
        else if (b.pais) b.k = Math.min(1, b.k + dt * 3.5);
        b.poste.visible = b.k > 0.01; b.poste.scale.y = Math.max(0.01, suave(b.k));
        const sp = b.carteles[b.mostrado], ayuda = c === activo && actual !== null && errores >= 2 && b.pais === NIVEL4.frases[actual].pais;   // ayuda tras dos errores: la banderola correcta parpadea
        if (sp) { sp.scale.copy(sp.userData.base).multiplyScalar(ayuda ? 1 + parpadeo * 0.14 : b === elegido ? 1.12 : 1); sp.material.opacity = ayuda && parpadeo < -0.3 ? 0.45 : 1; }
        if (b.duda > 0) b.duda -= dt;
        for (const n of b.ninos) {
          n.caja.scale.setScalar(Math.max(0.01, suave(c.aparece)));
          n.modelo.position.y = n.y0 + (b.festeja ? Math.abs(Math.sin(tiempo * 7 + n.fase)) * 0.3 : 0);        // con caramelo: saltitos
          n.caja.rotation.y = Math.atan2(-(b.grupo.position.x + n.caja.position.x), z - 1 - b.grupo.position.z - n.caja.position.z)      // miran al Rey
            + (b.duda > 0 ? Math.sin(tiempo * 24) * 0.45 * b.duda / 0.6 : 0);                                                     // « no »
        }
      }
    }

    // elegir el grupo con el teclado o la palanca (izquierda / derecha) y lanzar con Acción
    const ok = listo(), mando = leerMando(), lado = mando.x > 0.5 ? 1 : mando.x < -0.5 ? 0 : -1;
    if (!ok) elegido = null;
    else if (lado >= 0 && elegido !== activo.lados[lado]) { elegido = activo.lados[lado]; ui.sonar('toque'); }
    if (tomarAccion()) lanzar(elegido);
    marcarAccionPosible(!!elegido && !lanzando && !enVuelo);
    marca.visible = aro.visible = !!elegido;
    if (elegido) { marca.position.copy(elegido.punto); marca.position.y -= 0.35; marca.scale.setScalar(5.2 * (1 + Math.sin(tiempo * 6) * 0.1)); marca.material.opacity = 0.5; aro.position.set(elegido.punto.x, 0.24, elegido.punto.z); aro.scale.setScalar(1 + Math.sin(tiempo * 6) * 0.05); }

    // el gesto: el caramelo sale de la mano a mitad del clip; entre dos lanzamientos el Rey saluda
    if (lanzando) {
      const antes = tLanzar; tLanzar += dt;
      girar(Math.atan2(lanzando.punto.x, lanzando.punto.z - (z - 1)), dt * 8);
      if (antes < 0.55 && tLanzar >= 0.55) {
        const b = lanzando, s = serie; escena.updateMatrixWorld(true); if (mano) mano.getWorldPosition(origen); else origen.set(0.4, 2.9, z - 1);
        const d = origen.distanceTo(b.punto); enVuelo = true;
        soltarCaramelo(origen, b.punto, 0.5 + d * 0.035, 1.3 + d * 0.07, () => { enVuelo = false; if (s === serie) alLlegar(b); });
      }
      if (tLanzar > 1.25) { lanzando = null; rey.jugar('Saluer'); }
    } else if (!terminado) { girar(Math.PI, dt * 3); if (!rey.nombre) rey.jugar('Saluer'); }
    rey.actualizar(dt);

    // final: lluvia de caramelos
    if (terminado) {
      lluvia += dt * 26;
      while (lluvia >= 1) { lluvia--; aux.set((Math.random() - 0.5) * 13, 8 + Math.random() * 3, z + 1 - Math.random() * 13); soltarCaramelo(aux, new THREE.Vector3(aux.x + (Math.random() - 0.5) * 2, 0.12, aux.z), 1.5 + Math.random() * 0.6, 0, null); }
      if (tiempo > 6 && parte === 'fin') { parte = 'salida'; alTerminar({ primeras, total: NIVEL4.frases.length }); }
    }
    let cambio = false;
    for (let i = 0; i < MAX; i++) {
      const v = vuelos[i]; if (v.t < 0) continue; cambio = true;
      v.t += dt; const k = Math.min(1, v.t / v.dura);
      aux.lerpVectors(v.desde, v.hasta, v.alto ? k : k * k); aux.y += v.alto * 4 * k * (1 - k);
      if (k >= 1) { v.t = -1; const f = v.alLlegar; v.alLlegar = null; f?.(); if (f || v.alto) { v.libre = true; caramelos.setMatrixAt(i, nada); continue; } }   // los de la lluvia se quedan en el suelo
      e3.set(v.giro + v.t * 5, v.giro * 2 + v.t * 3, v.t * 4); caramelos.setMatrixAt(i, m.compose(aux, q.setFromEuler(e3), uno));
    }
    if (cambio) { let n = caramelos.count; while (n > 0 && vuelos[n - 1].libre) n--; caramelos.count = n; caramelos.instanceMatrix.needsUpdate = true; }
  }

  preguntar(cola[0]);
  return {
    escena, camara, actualizar,
    profe: {
      respuesta: () => actual !== null ? NIVEL4.paises[NIVEL4.frases[actual].pais] : '',
      saltar() {
        if (terminado) return;
        if (pausa > 0) pausa = 0.001;
        else if (actual !== null) { errores = Math.max(errores, 1); z = Math.min(z, zParada(parada) + 1); acertar(activo.lados[ladoBueno]); }
        else z = Math.min(z, zParada(parada));
      },
    },
    prueba: {
      tocar(que, enCartel = false) { const b = activo.lados[que === 'buena' ? ladoBueno : que === 'mala' ? 1 - ladoBueno : que], p = enPantalla(enCartel ? b.puntoCartel : b.punto); return { x: p.x, y: p.y }; },
      avanzar(s) { tiempo += s; },
      estado: () => ({ parte, parada, z, meta: zParada(parada), hechas, primeras, errores, repaso: repaso.length, enRepaso, pausa, terminado, alFinal, listo: listo(), lanzando: !!lanzando, enVuelo,
        frase: actual === null ? null : NIVEL4.frases[actual].frase, buena: actual === null ? null : NIVEL4.frases[actual].pais, ladoBueno, lados: activo.lados.map(b => b.mostrado),
        elegido: elegido ? activo.lados.indexOf(elegido) : null, conjuntos: conjuntos.map(c => c.parada), festejan: conjuntos.map(c => c.lados.map(b => b.festeja)), anim: rey.nombre }),
    },
  };
}
