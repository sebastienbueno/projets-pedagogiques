// Ce qui est posé dans le patio pour chaque niveau : les fresques sur le mur réel, l'ambiance, le héros.
import * as ui from './interfaz.js';
import { NIVELES } from './datos.js';
import { recursos } from './cargador.js';
import { ambiente, enCuadro } from './escena.js';
import { Mural, rejilla } from './mural.js';
import { Jugador } from './jugador.js';
import { seguir, soltar } from './camara.js';
import { conectar, direccion } from './controles.js';
import * as THREE from 'three';
import { patio, sombra, vista } from './escena.js';
import { crear } from './cargador.js';
import { Personaje } from './personaje.js';
import { alturaSuelo } from './patio.js';
import { cine } from './cine.js';

// Emplacement des fresques. Niveau 3 : décalées vers l'extérieur pour paraître centrées dans leur arc depuis le milieu de la cour.
export const MUROS = { centro: 0, rivera: -7.3, orozco: 7.3 };

export function montarMurales(n, { x3 = MUROS.orozco } = {}) {
  const N = NIVELES[n], zonas = recursos.obras.obras.rivera_la_maestra_rural.zonas;
  const cuatro = { izquierda_soldado: zonas.izquierda_soldado, fondo_campesinos: zonas.fondo_campesinos, derecha_maestra: zonas.derecha_maestra, centro_alumnos: zonas.centro_alumnos };
  ambiente(N.cielo);
  if (n === 0) return [new Mural({ id: N.obra, x: MUROS.centro, piezas: rejilla(2, 5) })];
  if (n === 1) return [new Mural({ id: N.obra, x: MUROS.centro, piezas: cuatro })];
  if (n === 2) return [
    new Mural({ id: N.obras[0], x: -x3, alto: 3.2, abajo: 1.1, piezas: rejilla(2, 2) }),
    new Mural({ id: N.obras[1], x: x3, alto: 3.2, abajo: 1.1, piezas: rejilla(2, 2) })];
  return [new Mural({ id: N.obra, x: MUROS.centro })];
}

// Écran d'accueil : le patio vivant. La caméra glisse lentement, une fresque se découvre plaque après plaque,
// la maîtresse et les deux apprentis sont au travail. (La fresque est celle d'Orozco, seule œuvre publiable.)
export function portada() {
  ambiente('dia');
  const mundo = new THREE.Group(); patio.escena.add(mundo); const c = cine(); let mural = null, vivo = true;
  const poner = (nombre, x, z, giro, clip) => {
    const p = clip ? new Personaje(nombre) : { g: crear(nombre), avanzar() {} };
    if (clip) p.poner(clip); p.g.position.set(x, alturaSuelo(z), z); p.g.rotation.y = giro; p.g.add(sombra(clip ? 0.55 : 0.4)); mundo.add(p.g); return p;
  };
  // Une affiche : les deux apprentis au premier plan, vus d'en bas, de part et d'autre de la fresque en chantier,
  // dont les plaques tombent une à une. Le garçon tient un pot de la main gauche : la droite reste libre pour saluer.
  const chico = poner('aprendiz_chico', 0.45, 3.3, 0.35, 'Idle'), chica = poner('aprendiz_chica', 1.35, 3.45, -0.4, 'Idle');
  poner('andamio', 2.35, -5.95, 0.08); poner('pigmentos', 0.55, -5.2, -0.3); poner('brocha', 1.75, -5.0, 0.7);
  const cubo = crear('cubo_pintura'); mundo.add(cubo);
  let izquierda = null; chico.g.traverse((o) => { if (o.isBone && /LeftHand$/.test(o.name)) izquierda = o; });
  const gente = [chico, chica], m = new THREE.Vector3();
  (async () => {
    for (let vuelta = 0; vivo; vuelta++) {
      mural?.quitar(); mural = new Mural({ id: 'orozco_la_trinchera', x: MUROS.centro, piezas: rejilla(3, 3) });
      const placas = Object.keys(mural.piezas).sort(() => Math.random() - 0.5);
      mural.abrir(placas.splice(0, 5));   // la fresque est déjà à moitié restaurée
      await c.espera(2.5);
      for (const p of placas) { if (!vivo) return; await mural.descubrir(p); await c.espera(1.6); }
      await c.espera(6);
    }
  })();
  (async () => {   // de temps en temps, un apprenti salue le joueur
    for (let i = 0; vivo; i++) {
      await c.espera(4.5); if (!vivo) return;
      const p = i % 2 ? chica : chico; p.poner('Saluer'); await c.espera(2.6); p.poner('Idle');
    }
  })();
  // Caméra basse, qui respire lentement ; l'image est décalée vers la droite (le titre occupe la gauche)
  let t = 0; const cam = patio.camara;
  const quitar = enCuadro((dt) => {
    t += dt; gente.forEach((p) => p.avanzar(dt));
    const mano = izquierda || chico.mano;
    if (mano) { mano.getWorldPosition(m); cubo.position.set(m.x, Math.max(chico.g.position.y, m.y - cubo.userData.alto - 0.07), m.z); }
    c.plano({ pos: [0.9 + Math.sin(t * 0.17) * 0.12, 1.0 + Math.sin(t * 0.11) * 0.05, 5.6 + Math.cos(t * 0.17) * 0.1], mira: [0.9, 1.95, -6.7], fov: 42 });
    cam.setViewOffset(vista.w, vista.h, -vista.w * 0.25, 0, vista.w, vista.h);
  });
  return () => { vivo = false; quitar(); c.cortar(); cam.clearViewOffset(); mural?.quitar(); patio.escena.remove(mundo); };
}

// Visite libre d'un niveau (étape 3) : le décor, le héros et la caméra, sans les questions.
export function paseo(n, { estado }) {
  const murales = montarMurales(n, window.__juego?.x3 ? { x3: window.__juego.x3 } : {});
  const heroe = new Jugador(estado.heroe, 0, 5); patio.escena.add(heroe.g);
  conectar(ui.mandos(), { accion() {}, mover() {} });
  const opciones = () => (n === 2 ? { lejos: true, fov: 38 } : {});
  seguir(0, heroe.g.position, { ...opciones(), inmediato: true });
  const quitar = enCuadro((dt) => { heroe.mover(dt, direccion(), n === 2 ? 4.6 : 2.7, n === 2 ? 'Running' : 'Walking'); seguir(dt, heroe.g.position, opciones()); });
  if (window.__juego) window.__juego.nivel = { heroe: heroe.g, murales };
  return () => { quitar(); soltar(); murales.forEach((m) => m.quitar()); patio.escena.remove(heroe.g); };
}
