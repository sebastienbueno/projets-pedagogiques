// La fête finale, après le niveau 4 : devant le grand mur, les deux fresques restaurées côte à côte (« La maestra rural » et
// « La trinchera »). Tout le monde est là : l'héroïne au premier plan lève les bras (Victoire), la maîtresse parle avec passion,
// les huit invités applaudissent autour d'elle ; une fanfare, des gerbes de peinture et une pluie de gouttes ; le titre
// « ¡Muy bien! ¡Mural terminado! » se pose comme un tampon. Puis (au bout de 9 s, ou en touchant l'écran) la caméra s'approche
// de « La trinchera » et la page du cahier s'ouvre à côté d'elle : l'expression écrite (CUADERNO, js/datos.js) et « Otra vez ».
import * as THREE from 'three';
import * as ui from '../interfaz.js';
import { CUADERNO } from '../datos.js';
import { patio, enCuadro, sombra, vista, ambiente } from '../escena.js';
import { Personaje } from '../personaje.js';
import { Jugador } from '../jugador.js';
import { alturaSuelo } from '../patio.js';
import { soltar } from '../camara.js';
import { montarMurales } from '../decorado.js';
import { cine } from '../cine.js';
import { musica, fondo, efecto } from '../sonido.js';
import { vestir, ELENCO } from '../visitantes.js';
import { vistaGeneral, vistaCerca, VISTA_A } from './vistas3.js';

// Les invités, en arc derrière l'héroïne, entre elle et le mur ; la maîtresse à côté d'elle
// (au premier plan : ils sont grands à l'écran, devant le bas des fresques)
const HEROINA = { x: 0, z: 4.6 };
const INVITADOS = [[-4.9, 1.8], [-3.5, 3.1], [-2.2, 1.6], [-1.5, 3.6], [1.6, 3.6], [2.3, 1.6], [3.6, 3.1], [5.0, 1.8]];
const MAESTRA = { x: 1.3, z: 4.2 };
export const DURACION = 9;   // la fête, avant la page du cahier

export function fiesta({ estado, otraVez }) {
  const c = cine(), mundo = new THREE.Group(); patio.escena.add(mundo);
  const murales = montarMurales(2); ambiente('dia');
  let fase = 'fiesta', fijo = null, reloj = 0, proxima = 0;

  const heroe = new Jugador(estado.heroe, HEROINA.x, HEROINA.z); mundo.add(heroe.g); heroe.quieto = true; heroe.g.rotation.y = 0; heroe.poner('Victoire');
  const invitados = INVITADOS.map(([x, z], i) => {
    const E = ELENCO[i], p = new Personaje(E.modelo), V = E.modelo === 'visitante' ? vestir(p.g, E.traje) : null;
    p.g.add(sombra(0.5 * (V ? V.ancho : p.g.userData.alto / 1.75)));
    p.g.position.set(x, alturaSuelo(z), z); p.g.rotation.y = Math.atan2(heroe.g.position.x - x, heroe.g.position.z - z) * 0.6;   // vers l'héroïne et un peu vers nous
    p.poner('Applaudissements_debout'); p.avanzar(Math.random() * 2);   // pas tous en même temps
    mundo.add(p.g);
    return p;
  });
  const maestra = new Personaje('maestra_muralista'); maestra.g.add(sombra(0.55));
  maestra.g.position.set(MAESTRA.x, alturaSuelo(MAESTRA.z), MAESTRA.z); maestra.g.rotation.y = -0.45; maestra.poner('Talk_Passionately'); mundo.add(maestra.g);

  // Les vues : l'ensemble (les deux fresques entières), puis « La trinchera » de près, la page du cahier à côté
  const tope = murales[0].abajo + murales[0].alto + 0.12, alto = () => vista.h / ui.medida.s;
  // l'ensemble : du fond de la cour, les deux fresques entières et tout le monde ; pendant la fête, la caméra avance lentement
  const general = (z = VISTA_A.z) => vistaGeneral(patio.camara.aspect, alto(), tope, { ...VISTA_A, z, arriba: 330, heroe: HEROINA.z + 0.4 });
  const cerca = () => vistaCerca(murales[1], ui.medida.w, alto());

  // la lente avancée de la caméra, image par image (s'arrête net si l'élève ouvre le cahier plus tôt)
  const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const avance = (k) => { const A = general(), B = general(VISTA_A.z + 0.5), e = k * k * (3 - 2 * k); c.plano({ pos: lerp(A.pos, B.pos, e), mira: lerp(A.mira, B.mira, e), fov: A.fov + (B.fov - A.fov) * e }); };
  avance(0);
  ui.fiestaTitulo(); ui.lluvia(true); musica('musica_fiesta', { bucle: false }); fondo('ambiente_publico', { volumen: 0.6 }); efecto('aplausos'); ui.gotas(ui.medida.w / 2, ui.medida.h - 162, 14);

  const tocar = () => abrirCuaderno();
  const t0 = setTimeout(() => { document.getElementById('pantalla').addEventListener('pointerdown', tocar); addEventListener('keydown', tocar); }, 1200);
  const espera = c.espera(DURACION).then(abrirCuaderno);

  async function abrirCuaderno() {
    if (fase !== 'fiesta') return;
    fase = 'paso'; document.getElementById('pantalla').removeEventListener('pointerdown', tocar); removeEventListener('keydown', tocar);
    ui.lluvia(false); ui.limpiar();
    fijo = null; await c.travelling(cerca().vista, 1.4); fijo = () => cerca().vista;
    maestra.poner('Pointer'); maestra.g.rotation.y = 1.2;
    fase = 'cuaderno';
    ponerCuaderno();
  }
  const ponerCuaderno = () => ui.cuaderno(CUADERNO, cerca().lado, { otraVez });
  const ajuste = () => { if (fijo) c.plano(fijo()); if (fase === 'cuaderno') ponerCuaderno(); };
  ui.cuandoAjuste(ajuste);

  const quitar = enCuadro((dt) => {
    reloj += dt;
    heroe.mover(dt, null, 2.2);
    for (const q of invitados) q.avanzar(dt);
    maestra.avanzar(dt);
    // pendant la fête : une gerbe de gouttes de peinture toutes les 0,7 s, à un endroit différent
    if (fase === 'fiesta') avance(Math.min(1, reloj / DURACION));
    if (fase === 'fiesta' && reloj > proxima) { proxima = reloj + 0.5; ui.gotas(120 + Math.random() * (ui.medida.w - 240), 380 + Math.random() * (ui.medida.h - 560), 10); }
  });

  if (window.__juego) window.__juego.nivel = {
    heroe: heroe.g, murales, saltar: abrirCuaderno, pasar: abrirCuaderno,
    ver: () => ({ parte: fase, heroe: heroe.clip, maestra: maestra.clip, invitados: invitados.map((q) => q.clip), murales: murales.length }),
  };

  return () => {
    clearTimeout(t0); document.getElementById('pantalla').removeEventListener('pointerdown', tocar); removeEventListener('keydown', tocar);
    ui.quitarAjuste?.(ajuste);
    quitar(); c.cortar(); soltar(); ui.lluvia(false);
    murales.forEach((m) => m.quitar()); patio.escena.remove(mundo);
    void espera;
  };
}
