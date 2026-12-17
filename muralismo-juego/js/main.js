// Démarrage et enchaînement des écrans.
import * as ui from './interfaz.js';
import { TXT, NIVELES } from './datos.js';
import { cargarTodo } from './cargador.js';
import { retablo, patio, usar, arrancar, enCuadro, montarPatio, medidas, calidad } from './escena.js';
import { Personaje } from './personaje.js';
import { crear, recursos } from './cargador.js';
import { desconectar } from './controles.js';
import { nivel1 } from './niveles/nivel1.js';
import { nivel2 } from './niveles/nivel2.js';
import { nivel3 } from './niveles/nivel3.js';
import { nivel4 } from './niveles/nivel4.js';
import { fiesta } from './niveles/fiesta.js';
import * as camara from './camara.js';
import { ambiente } from './escena.js';
import { lugar } from './patio.js';
import { musica, fondo, estadoSonido } from './sonido.js';

// Mode professeur : #profe à la fin de l'adresse, ou le fichier clé USB « profe » (où il est actif d'office).
const PROFE = !!window.__PROFE || location.hash.includes('profe');
const CLAVE = 'muralismo-juego';
const estado = { pantalla: 'carga', heroe: 'aprendiz_chica', cuentas: [0, 0, 0, 0], abiertos: 0, nivel: -1 };
try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g && g.cuentas) Object.assign(estado, { heroe: g.heroe, abiertos: g.abiertos }); } catch (e) { /* sans sauvegarde */ }
const guardar = () => { if (PROFE) return; try { localStorage.setItem(CLAVE, JSON.stringify({ heroe: estado.heroe, abiertos: estado.abiertos, cuentas: estado.cuentas })); } catch (e) { /* sans sauvegarde */ } };

// --- Figurines du retablo : x en pixels de scène (négatif = depuis la droite), hauteur en pixels ----
let figuras = [], salirDeNivel = null;
function figura(nombre, x, alto, { clip = null, giro = 0, z = 0 } = {}) {
  const p = clip ? new Personaje(nombre) : { g: crear(nombre), avanzar() {} };
  if (clip) p.poner(clip);
  p.g.scale.setScalar(alto / p.g.userData.alto);
  p.g.rotation.y = giro; p.g.position.z = z; p.x = x;
  retablo.escena.add(p.g); figuras.push(p);
  return p;
}
function colocarFiguras() { for (const f of figuras) f.g.position.x = typeof f.x === 'function' ? f.x() : f.x < 0 ? ui.medida.w + f.x : f.x; }
ui.cuandoAjuste(colocarFiguras);
enCuadro((dt) => figuras.forEach((f) => f.avanzar(dt)));

function cambiar(pantalla) {
  salirDeNivel?.(); salirDeNivel = null; desconectar();
  figuras.forEach((f) => retablo.escena.remove(f.g)); figuras = [];
  ui.limpiar(); ui.lluvia(false); profe.saltar = null; profe.respuesta = '';
  const enPatio = pantalla === 'nivel' || pantalla === 'final';   // la fête finale se joue dans le patio, devant le grand mur
  document.body.classList.toggle('en-patio', enPatio);
  usar(enPatio ? patio : retablo);
  estado.pantalla = pantalla;
  // le son : la musique du titre sur les écrans d'accueil, celle des niveaux en jeu ; dans le patio, son ambiance (la fête règle la sienne)
  if (pantalla !== 'final' && pantalla !== 'nivel' && pantalla !== 'carton') musica('musica_titulo');
  if (pantalla !== 'nivel' && pantalla !== 'final') fondo(null);
}
// Mode professeur : tous les niveaux ouverts, un bouton « Saltar » et la réponse attendue. Il n'enregistre aucune progression.
// Hors de ce mode, rien de tout cela n'existe : « anunciar » vaut null et le soubassement ne reçoit ni bouton ni réponse.
const profe = { saltar: null, respuesta: '' };   // ce que propose l'écran ou le niveau en cours
const abiertos = () => (PROFE ? NIVELES.length - 1 : estado.abiertos);
const pie = (extra = {}) => ui.zocalo({ cuentas: estado.cuentas, abiertos: abiertos(), actual: estado.nivel, ...(PROFE ? profe : {}), ...extra });
const anunciar = PROFE ? (respuesta, saltar) => { profe.respuesta = respuesta || ''; profe.saltar = saltar || null; pie(); } : null;
addEventListener('hashchange', () => location.reload());   // ajouter ou retirer #profe dans l'adresse recharge le jeu

function titulo() {
  cambiar('titulo'); estado.nivel = -1; pie({ version: window.__VERSION || '' });   // version clé USB : son numéro, en petit
  ui.pantallaTitulo({ jugar: heroes, niveles, creditos });
}

// « Créditos » : les œuvres montrées dans le jeu ; toucher ramène au titre
function creditos() {
  cambiar('creditos'); estado.nivel = -1; pie();
  ui.pantallaCreditos({ obras: Object.values(recursos.obras.obras), volver: titulo });
}

// « Niveles » : un niveau terminé (et le suivant) se rejoue d'ici ; toucher ailleurs ramène au titre
function niveles() {
  cambiar('niveles'); estado.nivel = -1; pie();
  ui.pantallaNiveles({ titulos: NIVELES.map((N) => N.titulo), abiertos: abiertos(), elegir: carton, volver: titulo });
}

// Choix du héros : les deux apprentis côte à côte, aucun texte
function heroes() {
  cambiar('heroes'); pie();
  const a = figura('aprendiz_chica', () => ui.medida.w / 2 - 260, 620, { clip: 'Idle', giro: 0.2 });
  const b = figura('aprendiz_chico', () => ui.medida.w / 2 + 260, 620, { clip: 'Idle', giro: -0.2 });
  colocarFiguras();
  document.getElementById('pantalla').onclick = (e) => {
    const chica = e.clientX < innerWidth / 2;
    estado.heroe = chica ? 'aprendiz_chica' : 'aprendiz_chico'; guardar();
    (chica ? a : b).poner('Saluer');
    document.getElementById('pantalla').onclick = null;
    setTimeout(() => carton(0), 1300);
  };
}

// la musique de chaque niveau (son carton compris) : marimba et cordes aux niveaux 1 et 2, guitare aux niveaux 3 et 4
const MUSICA_NIVEL = ['musica_titulo', 'musica_titulo', 'musica_niveles', 'musica_niveles'];

function carton(n) {
  cambiar('carton'); musica(MUSICA_NIVEL[n]); estado.nivel = n; profe.saltar = () => nivel(n); pie();
  ui.pantallaCarton(n + 1, NIVELES[n].titulo);
  setTimeout(() => estado.pantalla === 'carton' && nivel(n), 2000);
}

function nivel(n) {
  cambiar('nivel'); estado.nivel = n; pie(); musica(MUSICA_NIVEL[n]);
  fondo(n === 3 ? 'ambiente_publico' : 'ambiente_patio', { volumen: n === 3 ? 1 : 0.35 });   // le vent du patio, discret
  salirDeNivel = [nivel1, nivel2, nivel3, nivel4][n]({ estado, pie, guardar, profe: anunciar, terminar: () => (n < 3 ? carton(n + 1) : final()) });
}

function final() {
  cambiar('final'); estado.nivel = -1; pie();
  salirDeNivel = fiesta({ estado, otraVez: titulo });
}

// --- Démarrage -------------------------------------------------------------------
ui.ajustar();
(async () => {
  await Promise.all(['400 40px Slab', '400 40px Liston', '400 40px AH', '700 40px AH'].map((f) => document.fonts.load(f, TXT.titulo[0])));
  await cargarTodo((p) => ui.progresoCarga(p * 0.9));
  await montarPatio();
  ui.progresoCarga(1);
  arrancar(); ui.finCarga();
  // Outil : composer l'image de l'écran d'accueil (herramientas/portada.cjs). Jamais utilisé pendant le jeu.
  if (location.hash.includes('foto-portada')) { window.__foto = (await import('./foto.js')).fotoPortada(); return; }
  titulo();
  // Mesure sur la tablette : ajouter #fps à l'adresse affiche le nombre d'images par seconde (un chiffre, aucun mot).
  if (location.hash.includes('fps') || window.__ENSAYO) {
    const c = Object.assign(document.createElement('div'), { className: 'rotulo' }), lienzo = document.getElementById('lienzo');
    const s = c.appendChild(document.createElement('span'));
    Object.assign(c.style, { left: '300px', top: '200px', zIndex: 9 }); document.getElementById('escenario').append(c);
    setInterval(() => { s.textContent = Math.round(medidas.fps) + ' · ' + calidad.palier + ' · ' + lienzo.width + '×' + lienzo.height + ' · ' + devicePixelRatio.toFixed(2) + ' · ' + Math.round(medidas.peor) + ' · ' + Math.round(medidas.hz) + '/' + medidas.paso; medidas.peor = 0; }, 2000);
  }
  // Accès pour le test automatique
  window.__patio = patio; window.__juego = { sonido: estadoSonido, estado, medidas, ui, camara, ambiente, ir: { titulo, heroes, niveles, carton, nivel, final }, lugar: () => lugar, listo: true };
})().catch((e) => { console.error(e); });
