// Niveau 1 « El patio », partie A : porter le pot de peinture au bon cartel. Chaque bonne réponse découvre une plaque.
// (La partie B et la fin du niveau viennent à l'étape 4.)
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { TXT, NIVELES } from '../datos.js';
import { crear } from '../cargador.js';
import { patio, enCuadro, aPantalla, sombra, anillo } from '../escena.js';
import { Personaje } from '../personaje.js';
import { Jugador } from '../jugador.js';
import { conectar, direccion } from '../controles.js';
import { alturaSuelo, ponerObstaculo } from '../patio.js';
import { seguir, soltar } from '../camara.js';
import { montarMurales } from '../decorado.js';

const ANIL = '#2C5C8A', ROJO = '#B5402A', ALCANCE = 1.5;

export function nivel1({ estado, pie }) {
  const D = NIVELES[0].a, Y = alturaSuelo(3);
  const mundo = new THREE.Group(); patio.escena.add(mundo);
  const [mural] = montarMurales(0), libres = [];
  const plaquesRestantes = Object.keys(mural.piezas).reverse();   // de bas en haut

  const heroe = new Jugador(estado.heroe, -1.1, 5.0); mundo.add(heroe.g);

  // Maîtresse muraliste, près du mur
  const maestra = new Personaje('maestra_muralista');
  maestra.g.position.set(2.75, alturaSuelo(-1.4), -1.4); maestra.g.rotation.y = -0.5; maestra.g.add(sombra(0.55)); mundo.add(maestra.g);
  maestra.poner('Talk_Passionately'); libres.push(ponerObstaculo({ x: 2.75, z: -1.4, r: 0.6 }));

  // Les deux cartels et leur bandeau
  const carteles = D.carteles.map((texto, i) => {
    const g = crear('cartel'); g.position.set(i ? 3.3 : -3.3, Y, 2.2); g.rotation.y = i ? -0.35 : 0.35;
    g.add(sombra(0.5)); mundo.add(g); libres.push(ponerObstaculo({ x: g.position.x, z: 2.2, r: 0.45 }));
    const a = anillo(1.15); a.position.set(g.position.x, Y + 0.03, 2.45); mundo.add(a);
    return { g, rotulo: ui.rotulo(texto, { banda: i ? ROJO : ANIL }), alto: 1.55 };
  });

  // Le pot de peinture et son étiquette
  const cubo = crear('cubo_pintura'); const sombraCubo = sombra(0.3); mundo.add(cubo, sombraCubo);
  const rotuloCubo = ui.rotulo('');
  const orden = D.items.map((_, i) => i).sort(() => Math.random() - 0.5);
  let n = 0, errores = 0, pausa = false, primerIntento = true;
  const origen = new THREE.Vector3(0, Y, 3.6);
  const marca = anillo(0.55); marca.position.copy(origen).setY(Y + 0.03); mundo.add(marca);

  function siguiente() {
    if (n >= orden.length) return;
    heroe.carga = null; errores = 0; primerIntento = true; pausa = false;
    cubo.position.copy(origen);
    rotuloCubo.el.firstChild.textContent = D.items[orden[n]][0];
    carteles.forEach((c) => c.rotulo.el.classList.remove('parpadea'));
    ui.consigna(D.consigna);
  }

  function accion() {
    if (pausa) return;
    const p = heroe.g.position;
    if (!heroe.carga) { if (Math.hypot(p.x - cubo.position.x, p.z - cubo.position.z) < ALCANCE) heroe.carga = cubo; return; }
    const i = carteles.findIndex((c) => Math.hypot(p.x - c.g.position.x, p.z - c.g.position.z) < ALCANCE + 0.4);
    if (i < 0) return;
    if (i === D.items[orden[n]][1]) {
      pausa = true; sonido();
      if (primerIntento) estado.cuentas[0]++;
      pie(); ui.gotas(); ui.frase(TXT.bien); maestra.poner('Pointer');
      mural.descubrir(plaquesRestantes.shift());
      setTimeout(() => { n++; maestra.poner('Talk_Passionately'); siguiente(); }, 2000);
    } else {
      primerIntento = false; errores++; heroe.carga = null; cubo.position.copy(origen);
      ui.frase(TXT.no, { tiembla: true });
      if (errores >= 2) carteles[D.items[orden[n]][1]].rotulo.el.classList.add('parpadea');
    }
  }

  cubo.userData.alto = 0.35;
  conectar(ui.mandos({ guia: true }), { accion, mover: ui.quitarGuia });
  siguiente();
  seguir(0, heroe.g.position, { inmediato: true });
  if (window.__juego) window.__juego.nivel = { heroe: heroe.g, cubo, mural, murales: [mural], carteles: carteles.map((c) => c.g), correcto: () => D.items[orden[n]][1] };

  const v = new THREE.Vector3();
  const quitar = enCuadro((dt) => {
    heroe.mover(dt, pausa ? null : direccion());
    maestra.avanzar(dt);
    sombraCubo.visible = !heroe.carga; sombraCubo.position.set(cubo.position.x, cubo.position.y + 0.035, cubo.position.z);
    seguir(dt, heroe.g.position);
    const pc = aPantalla(v.copy(cubo.position).setY(cubo.position.y + 0.62));
    ui.colocarRotulo(rotuloCubo, pc.x, pc.y, pc.visible && n < orden.length);
    for (const c of carteles) { const q = aPantalla(v.copy(c.g.position).setY(Y + c.alto)); ui.colocarRotulo(c.rotulo, q.x, q.y, q.visible); }
  });

  return () => { quitar(); soltar(); libres.forEach((f) => f()); mural.quitar(); patio.escena.remove(mundo); };
}

// Son court de réussite, synthétisé
let audio = null;
function sonido() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    [660, 880].forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.11;
      o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.24);
    });
  } catch (e) { /* sans son */ }
}
