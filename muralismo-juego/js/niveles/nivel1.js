// Niveau 1 « El patio », partie A : porter le pot de peinture au bon cartel.
// (Étape 2 : sert à valider la direction artistique en jeu. La fresque, ses plaques et la partie B viennent ensuite.)
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { TXT, NIVELES } from '../datos.js';
import { crear, recursos } from '../cargador.js';
import { patio, enCuadro, aPantalla, sombra, anillo } from '../escena.js';
import { Personaje } from '../personaje.js';
import { conectar, direccion } from '../controles.js';

const ANIL = '#2C5C8A', ROJO = '#B5402A';
const VEL = 2.7, ALCANCE = 1.5;

export function nivel1({ estado, pie }) {
  const D = NIVELES[0].a, plano = recursos.plano, Y = plano.suelo.patio_y;
  const mundo = new THREE.Group(); mundo.position.y = Y; patio.escena.add(mundo);
  const zona = plano.zona_jugable_xz;

  // Héros
  const heroe = new Personaje(estado.heroe);
  heroe.g.position.set(-1.1, 0, 5.0); heroe.g.rotation.y = Math.PI;
  heroe.g.add(sombra(0.55)); mundo.add(heroe.g);

  // Maîtresse muraliste, près du mur
  const maestra = new Personaje('maestra_muralista');
  maestra.g.position.set(2.6, 0, -1.2); maestra.g.rotation.y = -0.5; maestra.g.add(sombra(0.55)); mundo.add(maestra.g);
  maestra.poner('Talk_Passionately');

  // Les deux cartels et leur bandeau
  const carteles = D.carteles.map((texto, i) => {
    const g = crear('cartel'); g.position.set(i ? 3.3 : -3.3, 0, 2.2); g.rotation.y = i ? -0.35 : 0.35;
    g.add(sombra(0.5)); mundo.add(g);
    const a = anillo(1.15); a.position.copy(g.position).setY(0.03).add(new THREE.Vector3(0, 0, 0.25)); mundo.add(a);
    return { g, rotulo: ui.rotulo(texto, { banda: i ? ROJO : ANIL }), alto: 1.55 };
  });

  // Le pot de peinture et son étiquette
  const cubo = crear('cubo_pintura'); const sombraCubo = sombra(0.3); mundo.add(cubo, sombraCubo);
  const rotuloCubo = ui.rotulo('');
  const orden = D.items.map((_, i) => i).sort(() => Math.random() - 0.5);
  let n = 0, llevando = false, errores = 0, pausa = false, primerIntento = true;
  const origen = new THREE.Vector3(0, 0, 3.6);
  const marca = anillo(0.55); marca.position.copy(origen).setY(0.03); mundo.add(marca);

  function siguiente() {
    if (n >= orden.length) return;
    llevando = false; errores = 0; primerIntento = true; pausa = false;
    cubo.position.copy(origen); sombraCubo.visible = true;
    rotuloCubo.el.firstChild.textContent = D.items[orden[n]][0];
    carteles.forEach((c) => c.rotulo.el.classList.remove('parpadea'));
    ui.consigna(D.consigna);
  }

  function accion() {
    if (pausa) return;
    const p = heroe.g.position;
    if (!llevando) { if (p.distanceTo(cubo.position) < ALCANCE) llevando = true; return; }
    const i = carteles.findIndex((c) => p.distanceTo(c.g.position) < ALCANCE + 0.4);
    if (i < 0) return;
    if (i === D.items[orden[n]][1]) {
      pausa = true; sonido();
      if (primerIntento) estado.cuentas[0]++;
      pie(); ui.gotas(); ui.frase(TXT.bien); maestra.poner('Pointer');
      setTimeout(() => { n++; maestra.poner('Talk_Passionately'); siguiente(); }, 2000);
    } else {
      primerIntento = false; errores++; llevando = false; cubo.position.copy(origen);
      ui.frase(TXT.no, { tiembla: true });
      if (errores >= 2) carteles[D.items[orden[n]][1]].rotulo.el.classList.add('parpadea');
    }
  }

  const mandos = ui.mandos({ guia: true });
  conectar(mandos, { accion, mover: ui.quitarGuia });
  siguiente();
  if (window.__juego) window.__juego.nivel = { heroe: heroe.g, cubo, carteles: carteles.map((c) => c.g), correcto: () => D.items[orden[n]][1] };

  const cam = patio.camara, mira = new THREE.Vector3(), mano = new THREE.Vector3(), v = new THREE.Vector3();
  const quitar = enCuadro((dt) => {
    const d = pausa ? null : direccion(), p = heroe.g.position;
    if (d) {
      p.x = THREE.MathUtils.clamp(p.x + d.x * VEL * dt, zona.x[0], zona.x[1]);
      p.z = THREE.MathUtils.clamp(p.z - d.y * VEL * dt, zona.z[0], 5.6);
      const giro = Math.atan2(d.x, -d.y);
      let dif = giro - heroe.g.rotation.y; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
      heroe.g.rotation.y += dif * Math.min(1, dt * 12);
      heroe.poner('Walking');
    } else heroe.poner('Idle');
    heroe.avanzar(dt); maestra.avanzar(dt);

    // Le pot suit la main du héros quand il est porté
    if (llevando && heroe.mano) {
      heroe.mano.getWorldPosition(mano); mundo.worldToLocal(mano);
      cubo.position.set(mano.x, Math.max(0, mano.y - 0.42), mano.z); sombraCubo.visible = false;
    } else sombraCubo.position.set(cubo.position.x, 0.035, cubo.position.z);

    // Caméra : derrière le héros, toujours tournée vers le fond du patio
    const cx = p.x * 0.6, cz = Math.min(10.4, p.z + 5.2);
    cam.position.lerp(v.set(cx, Y + 2.5, cz), Math.min(1, dt * 4));
    mira.set(cam.position.x, Y + 1.35, cam.position.z - 8); cam.lookAt(mira);

    // Étiquettes
    const pc = aPantalla(v.copy(cubo.position).add(mundo.position).setY(cubo.position.y + Y + 0.62));
    ui.colocarRotulo(rotuloCubo, pc.x, pc.y, pc.visible && n < orden.length);
    for (const c of carteles) { const q = aPantalla(v.copy(c.g.position).setY(Y + c.alto)); ui.colocarRotulo(c.rotulo, q.x, q.y, q.visible); }
  });

  return () => { quitar(); patio.escena.remove(mundo); };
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
