// Introducción: la estrella brilla sobre el desierto, los tres Reyes llegan en camello, se presentan uno a uno
// y parten juntos hacia la estrella. Se salta con un toque o una tecla.
import * as THREE from 'three';
import { texturaHalo } from './motor.js?v=12';
import { crearRey, crearCamello } from './personajes.js?v=12';
import * as ui from './interfaz.js?v=12';
import { REYES, IDS, TITULO } from './textos.js?v=12';
import { crearSuelo, texturaEstrella } from './desierto.js?v=12';

const A = 'assets/', PASO = 1.5;                  // metros por segundo
// Planos: [duración en segundos, tipo, Rey]
const PLANOS = [[4, 'estrella'], [3.2, 'rey', 'melchor'], [3.2, 'rey', 'gaspar'], [3.2, 'rey', 'baltasar'], [4.6, 'partida']];

export async function crear({ cargador, alTerminar }) {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(42, 1, 0.3, 600);
  const [cielo, arena, gCamello, ...gReyes] = await Promise.all([cargador.textura(A + 'cielos/cielo_desierto_noche_3072x1536.jpg'), cargador.textura(A + 'cielos/arena.jpg'),
    cargador.glb(A + 'personajes/camello_ligero.glb'), ...IDS.map(id => cargador.glb(A + `personajes/${id}.glb`))]);
  cielo.mapping = THREE.EquirectangularReflectionMapping; cielo.colorSpace = THREE.SRGBColorSpace; escena.background = cielo; escena.backgroundRotation.y = Math.PI * 1.55;
  escena.add(new THREE.HemisphereLight(0xcfdcff, 0x8a6a3a, 2.2));
  const luna = new THREE.DirectionalLight(0xfff0d0, 1.7); luna.position.set(-4, 9, -6); escena.add(luna);
  escena.add(crearSuelo(arena));
  const sombra = texturaHalo();
  const jinetes = Object.fromEntries(IDS.map((id, i) => {
    const camello = crearCamello(gCamello, REYES[id].tinte, sombra), rey = crearRey(gReyes[i], id, sombra), grupo = new THREE.Group();
    rey.sombra.visible = false; rey.objeto.position.set(0, 1.32, -0.25); grupo.add(camello.objeto, rey.objeto); grupo.position.set((i - 1) * 3.4, 0, -20 - Math.abs(i - 1) * 1.6);
    camello.jugar('horse_Walk', { ritmo: 0.5 + PASO * 0.14 }); camello.actualizar(i * 0.37); escena.add(grupo);
    return [id, { grupo, camello, rey, x: grupo.position.x, z0: grupo.position.z }];
  }));
  const estrella = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaEstrella(), depthWrite: false, fog: false, transparent: true, opacity: 0 })); escena.add(estrella);

  const hud = document.getElementById('hud');
  let tiempo = 0, plano = -1, tPlano = 0, acabado = false;
  function cambiar(n) {
    plano = n; tPlano = 0; const [, tipo, id] = PLANOS[n];
    for (const j of Object.values(jinetes)) j.rey.jugar('Idle');
    if (tipo === 'rey') { jinetes[id].rey.jugar('Saluer'); ui.ponerFrase(REYES[id].frase); ui.sonar('toque'); }
    else if (tipo === 'partida') { ui.ponerFrase(TITULO); ui.sonar('estrella'); }
    else ui.ponerFrase(null);
  }
  function actualizar(dt) {
    if (acabado) return;
    if (plano < 0) cambiar(0);
    tiempo += dt; tPlano += dt;
    if (tPlano >= PLANOS[plano][0]) { if (plano + 1 >= PLANOS.length) { acabado = true; alTerminar(); return; } cambiar(plano + 1); }
    for (const j of Object.values(jinetes)) { j.grupo.position.z = j.z0 + tiempo * PASO; j.camello.actualizar(dt); j.rey.actualizar(dt); }
    const z = jinetes.gaspar.grupo.position.z, [dur, tipo, id] = PLANOS[plano], k = tPlano / dur, s = k * k * (3 - 2 * k);
    estrella.position.set(0, 30, z + 110); estrella.material.opacity = Math.min(1, tiempo / 1.5); estrella.scale.setScalar(20 + Math.sin(tiempo * 3) * 1.6); estrella.material.rotation = Math.sin(tiempo * 0.8) * 0.08;
    if (tipo === 'estrella') {                      // de la estrella a los Reyes, vistos de espaldas
      camara.position.set(0, 3.4, z - 13); camara.lookAt(0, 26 - 23 * s, z + 100 - 88 * s);
    } else if (tipo === 'rey') {                    // cada Rey, de cerca, saluda
      const j = jinetes[id], zj = j.grupo.position.z;
      camara.position.set(j.x + 1.9 - k * 0.5, 2.7, zj + 5.4); camara.lookAt(j.x, 2.25, zj);
    } else {                                        // los tres parten hacia la estrella
      camara.position.set(0, 2.6 + s * 2.2, z - 9 - s * 3); camara.lookAt(0, 3.6 + s * 2.6, z + 30);
    }
  }
  return {
    escena, camara, actualizar,
    empezar() { ui.modoCine(true); hud.classList.add('con-frase'); },
    prueba: { avanzar(t) { tiempo += t; tPlano += t; }, estado: () => ({ plano, tiempo, acabado }) },
  };
}
