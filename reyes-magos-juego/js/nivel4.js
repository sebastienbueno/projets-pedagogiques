// Nivel 4 — « La cabalgata » (ciudad española, noche del 5 de enero).
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { renderer, asentar, cartel, texturaHalo } from './motor.js?v=10';
import { crearRey } from './personajes.js?v=10';
import { leerMando, tomarAccion, marcarAccionPosible } from './controles.js?v=10';
import * as ui from './interfaz.js?v=10';
import { NIVEL4 } from './textos.js?v=10';

const A = 'assets/';
const VEL = 1.5, ANCHO = 4.2, Z_PLAZA = -86, COLORES = [0xe63946, 0xf4c65a, 0x2a9d8f, 0xfdf8ea, 0xf28482, 0x4f7cff];
const NINOS = Array.from({ length: 10 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (ANCHO + 0.55 + (i % 3) * 0.3), z: -11 - i * 7.2 }));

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
  for (const s of [-1, 1]) casas.push([s * 7, Z_PLAZA - 20, 0], [s * 1.2 * 7 - s * 5, Z_PLAZA - 20, 0]);           // fondo de la plaza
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

  // ---------- los niños ----------
  const ninos = NINOS.map((n, i) => {
    const g = i % 2 ? gNina : gNino, modelo = clonarEsqueleto(g.scene), grupo = new THREE.Group(), alto = 1.55 + (i * 7 % 5) * 0.05;
    modelo.scale.setScalar(alto / 1.7);
    modelo.traverse(o => { if (o.isSkinnedMesh) { o.frustumCulled = false; o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xffffff); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = 0.45; } });   // legibles de noche
    const mixer = new THREE.AnimationMixer(modelo), pose = mixer.clipAction(g.animations.find(c => c.name === 'Walking')); pose.play(); pose.paused = true; pose.time = 0; mixer.update(0);   // de pie, quietos
    const s = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), new THREE.MeshBasicMaterial({ map: sombra, transparent: true, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.y = 0.19;
    grupo.add(modelo, s); grupo.position.set(n.x, 0.16, n.z); grupo.rotation.y = n.x < 0 ? Math.PI / 2 : -Math.PI / 2; escena.add(grupo);
    return { tipo: 'nino', grupo, modelo, x: n.x, z: n.z, alto, dado: false, fase: i * 1.7, punto: new THREE.Vector3(n.x, 0.16 + alto * 0.75, n.z) };
  });

  // ---------- las dos banderolas ----------
  const banderolas = ['espana', 'francia'].map((id, i) => {
    const x = (i ? 1 : -1) * 4.6, z = Z_PLAZA - 9.5, grupo = new THREE.Group();
    const s = cartel(NIVEL4.paises[id], { alto: 1.7 }); s.position.y = 3.9; grupo.add(s);
    for (const dx of [-2.6, 2.6]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.9, 8), new THREE.MeshLambertMaterial({ color: 0x8a6a3a })); p.position.set(dx, 2.45, -0.1); grupo.add(p); }
    grupo.position.set(x, 0, z); grupo.visible = false; escena.add(grupo);
    return { tipo: 'banderola', id, grupo, cartel: s, base: s.scale.clone(), punto: new THREE.Vector3(x, 3.9, z) };
  });

  // ---------- caramelos: una sola malla repetida, de varios colores ----------
  const mallaCaramelo = gCaramelo.scene.getObjectByProperty('isMesh', true), MAX = 150;
  const geoCaramelo = mallaCaramelo.geometry.clone(); geoCaramelo.center(); geoCaramelo.scale(0.24, 0.24, 0.24);
  const caramelos = new THREE.InstancedMesh(geoCaramelo, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX); caramelos.frustumCulled = false; escena.add(caramelos);
  const vuelos = Array.from({ length: MAX }, () => ({ t: -1 })), nada = new THREE.Matrix4().makeScale(0, 0, 0), color = new THREE.Color();
  for (let i = 0; i < MAX; i++) { caramelos.setMatrixAt(i, nada); caramelos.setColorAt(i, color.set(COLORES[i % COLORES.length])); }
  let siguienteCaramelo = 0;
  function soltarCaramelo(desde, hasta, dura, alto, alLlegar) {
    const v = vuelos[siguienteCaramelo]; siguienteCaramelo = (siguienteCaramelo + 1) % MAX;
    Object.assign(v, { t: 0, dura, alto, desde: desde.clone(), hasta: hasta.clone(), alLlegar, giro: Math.random() * 6 });
  }
  const marca = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaHalo('255,224,138', 0.9), transparent: true, depthTest: false, depthWrite: false, fog: false })); marca.renderOrder = 8; escena.add(marca);

  // ---------- estado del juego ----------
  let parte = 'A', z = 0, tiempo = 0, dados = 0, primeras = 0, errores = 0, pausa = 0, alAcabarPausa = null, terminado = false, movido = false;
  let elegido = null, lanzando = null, tLanzar = 0, ladoAntes = 0, indice = 0, lluvia = 0;
  const orden = NIVEL4.frases.map((_, i) => i).sort(() => Math.random() - 0.5);
  ui.ponerConsigna(NIVEL4.consignaA); ui.ponerGlosa(NIVEL4.glosaA); ui.ponerFrase(null); ui.pictograma(true, true); ui.sinAccion(false);

  const blancos = () => parte === 'A' ? ninos.filter(n => !n.dado && n.z < z + 1.5 && n.z > z - 34) : parte === 'B' ? banderolas : [];
  const enPantalla = (() => { const v = new THREE.Vector3(); return p => { v.copy(p).project(camara); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, delante: v.z < 1 }; }; })();
  function lanzar(blanco) {
    if (!blanco || lanzando || pausa > 0 || terminado) return;
    if (!movido) { movido = true; ui.pictograma(false); ui.despertarAudio(); }
    lanzando = blanco; tLanzar = 0; rey.nombre = ''; rey.jugar('Lancer', { una: true, ritmo: 1.7 }); ui.sonar('toque');
  }
  function alLlegar(blanco) {
    if (blanco.tipo === 'nino') { blanco.dado = true; dados++; ui.sonar('bien'); if (dados === ninos.length) { pausa = 1.6; alAcabarPausa = empezarB; } return; }
    const item = NIVEL4.frases[orden[indice]];
    if (blanco.id !== item.pais) { errores++; ui.decirNo(); return; }
    if (errores === 0) primeras++; errores = 0; ui.ponerFrase(item.frase, true); ui.sonar('bien'); pausa = 2;
    alAcabarPausa = () => { indice++; if (indice < orden.length) ui.ponerFrase(NIVEL4.frases[orden[indice]].frase); else final(); };
  }
  function empezarB() {
    parte = 'camino'; elegido = null; ui.ponerGlosa(null);
    for (const b of banderolas) b.grupo.visible = true;
  }
  function final() {
    parte = 'fin'; terminado = true; tiempo = 0; elegido = null; ui.ponerFrase(null); ui.modoCine(true); ui.sonar('estrella'); marcarAccionPosible(false); rey.jugar('Saluer');
  }

  // tocar o hacer clic en un blanco: se lanza hacia el más cercano al dedo
  const lienzo = renderer.domElement;
  function alTocar(e) {
    let mejor = null, d0 = Math.max(110, innerHeight * 0.2);
    for (const b of blancos()) { const p = enPantalla(b.punto), d = Math.hypot(p.x - e.clientX, p.y - e.clientY); if (p.delante && d < d0) { d0 = d; mejor = b; } }
    if (mejor) { elegido = mejor; lanzar(mejor); }
  }
  lienzo.addEventListener('pointerdown', alTocar);
  escena.userData.soltar = () => { lienzo.removeEventListener('pointerdown', alTocar); marcarAccionPosible(false); };

  const girar = (meta, k) => { const d = meta - rey.objeto.rotation.y; rey.objeto.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); };   // por el camino más corto
  const origen = new THREE.Vector3(), aux = new THREE.Vector3(), m = new THREE.Matrix4(), e3 = new THREE.Euler(), uno = new THREE.Vector3(1, 1, 1);
  function actualizar(dt) {
    tiempo += dt;
    if (pausa > 0) { pausa -= dt; if (pausa <= 0) { const f = alAcabarPausa; alAcabarPausa = null; f?.(); } }

    // la carroza avanza sola; espera al niño que todavía no tiene caramelo
    const freno = parte === 'A' ? Math.max(...ninos.filter(n => !n.dado).map(n => n.z), -1e9) + 2.5 : Z_PLAZA;
    if (z > freno && parte !== 'fin') z = Math.max(freno, z - VEL * (parte === 'camino' ? 3.2 : 1) * dt);
    if (parte === 'camino' && z <= Z_PLAZA) { parte = 'B'; ui.ponerConsigna(NIVEL4.consignaB); ui.ponerFrase(NIVEL4.frases[orden[0]].frase); }
    carroza.position.set(0, Math.sin(tiempo * 4.1) * 0.012, z); carroza.rotation.z = Math.sin(tiempo * 2.3) * 0.008;
    camara.position.set(1.6, 6.3, z + 6.2); camara.lookAt(-0.2, 1.7, z - 11);       // por encima del respaldo del trono

    // elegir el blanco con el teclado o la palanca (izquierda / derecha) y lanzar con Acción
    const lista = blancos().map(b => ({ b, p: enPantalla(b.punto) })).filter(o => o.p.delante).sort((a, b) => a.p.x - b.p.x);
    if (!lista.some(o => o.b === elegido)) elegido = lista.length ? lista.reduce((a, b) => Math.abs(a.b.punto.z - z) < Math.abs(b.b.punto.z - z) ? a : b).b : null;
    const mando = leerMando(), lado = mando.x > 0.5 ? 1 : mando.x < -0.5 ? -1 : 0;
    if (lado && lado !== ladoAntes && lista.length) { const i = lista.findIndex(o => o.b === elegido); elegido = lista[THREE.MathUtils.clamp(i + lado, 0, lista.length - 1)].b; ui.sonar('toque'); }
    ladoAntes = lado;
    if (tomarAccion()) lanzar(elegido);
    marcarAccionPosible(!!elegido && !lanzando && pausa <= 0);
    marca.visible = !!elegido && !terminado;
    if (elegido) { marca.position.copy(elegido.punto); marca.position.y += elegido.tipo === 'nino' ? -0.3 : 0; marca.scale.setScalar((elegido.tipo === 'nino' ? 3.2 : 5.5) * (1 + Math.sin(tiempo * 6) * 0.12)); marca.material.opacity = elegido.tipo === 'nino' ? 0.6 : 0.35; }

    // el gesto: el caramelo sale de la mano a mitad del clip; entre dos lanzamientos el Rey saluda
    if (lanzando) {
      const antes = tLanzar; tLanzar += dt;
      girar(Math.atan2(lanzando.punto.x, lanzando.punto.z - (z - 1)), dt * 8);
      if (antes < 0.55 && tLanzar >= 0.55) {
        const b = lanzando; escena.updateMatrixWorld(true); if (mano) mano.getWorldPosition(origen); else origen.set(0.4, 2.9, z - 1);
        soltarCaramelo(origen, b.punto, 0.85, 2.2, () => alLlegar(b));
      }
      if (tLanzar > 1.25) { lanzando = null; rey.jugar('Saluer'); }
    } else if (!terminado) { girar(Math.PI, dt * 3); if (!rey.nombre) rey.jugar('Saluer'); }
    rey.actualizar(dt);

    for (const n of ninos) if (n.dado) n.grupo.children[0].position.y = Math.abs(Math.sin(tiempo * 7 + n.fase)) * 0.3;        // el niño con caramelo da saltitos
    // ayuda tras dos errores: la banderola correcta parpadea
    const buena = parte === 'B' && errores >= 2 ? NIVEL4.frases[orden[indice]].pais : null;
    for (const b of banderolas) b.cartel.scale.copy(b.base).multiplyScalar(b.id === buena ? 1 + Math.sin(tiempo * 9) * 0.14 : 1), b.cartel.material.opacity = b.id === buena && Math.sin(tiempo * 9) < -0.3 ? 0.45 : 1;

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
      if (k >= 1) { v.t = -1; const f = v.alLlegar; v.alLlegar = null; f?.(); if (f || v.alto) { caramelos.setMatrixAt(i, nada); continue; } }   // los de la lluvia se quedan en el suelo
      e3.set(v.giro + v.t * 5, v.giro * 2 + v.t * 3, v.t * 4); caramelos.setMatrixAt(i, m.compose(aux, q.setFromEuler(e3), uno));
    }
    if (cambio) caramelos.instanceMatrix.needsUpdate = true;
  }

  return {
    escena, camara, actualizar,
    profe: {
      respuesta: () => parte === 'B' && indice < orden.length ? NIVEL4.paises[NIVEL4.frases[orden[indice]].pais] : '',
      saltar() { if (parte === 'A') { ninos.forEach(n => { n.dado = true; }); dados = ninos.length; empezarB(); z = Z_PLAZA + 4; } else if (parte === 'camino') z = Z_PLAZA; else if (parte === 'B' && pausa <= 0) { errores = 1; alLlegar(banderolas.find(b => b.id === NIVEL4.frases[orden[indice]].pais)); } },
    },
    prueba: {
      tocar(i) { const b = (parte === 'A' ? ninos : banderolas)[i], p = enPantalla(b.punto); return { x: p.x, y: p.y }; },
      avanzar(s) { tiempo += s; },
      estado: () => ({ parte, z, dados, indice, errores, primeras, pausa, terminado, lanzando: !!lanzando, elegido: elegido ? (elegido.tipo === 'nino' ? ninos.indexOf(elegido) : elegido.id) : null,
        visibles: blancos().map(b => b.tipo === 'nino' ? ninos.indexOf(b) : b.id), buena: parte === 'B' && indice < orden.length ? NIVEL4.frases[orden[indice]].pais : null,
        ninos: ninos.map(n => n.dado), anim: rey.nombre }),
    },
  };
}
