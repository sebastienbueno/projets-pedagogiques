// Ce qui est posé dans le patio pour chaque niveau : les fresques sur le mur réel, l'ambiance, le héros.
import * as ui from './interfaz.js';
import { NIVELES } from './datos.js';
import { recursos } from './cargador.js';
import { ambiente, enCuadro, patio } from './escena.js';
import { Mural, rejilla } from './mural.js';
import { Jugador } from './jugador.js';
import { seguir, soltar } from './camara.js';
import { conectar, direccion } from './controles.js';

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

// Visite libre d'un niveau (étape 3) : le décor, le héros et la caméra, sans les questions.
export function paseo(n, { estado, profe, terminar }) {
  const murales = montarMurales(n, window.__juego?.x3 ? { x3: window.__juego.x3 } : {});
  const heroe = new Jugador(estado.heroe, 0, 5); patio.escena.add(heroe.g);
  conectar(ui.mandos(), { accion() {}, mover() {} });
  const opciones = () => (n === 2 ? { lejos: true, fov: 38 } : {});
  seguir(0, heroe.g.position, { ...opciones(), inmediato: true });
  const quitar = enCuadro((dt) => { heroe.mover(dt, direccion(), n === 2 ? 4.6 : 2.7, n === 2 ? 'Running' : 'Walking'); seguir(dt, heroe.g.position, opciones()); });
  profe?.('', terminar);   // mode professeur : « Saltar » passe au niveau suivant
  if (window.__juego) window.__juego.nivel = { heroe: heroe.g, murales };
  return () => { quitar(); soltar(); murales.forEach((m) => m.quitar()); patio.escena.remove(heroe.g); };
}
