// Démarrage et enchaînement des écrans.
import * as ui from './interfaz.js';
import { TXT, NIVELES } from './datos.js';
import { cargarTodo, recursos, importarObra } from './cargador.js';
import { retablo, patio, usar, arrancar, enCuadro, montarPatio, medidas, calidad } from './escena.js';
import { Personaje } from './personaje.js';
import { crear } from './cargador.js';
import { desconectar } from './controles.js';
import { nivel1 } from './niveles/nivel1.js';
import { paseo } from './decorado.js';
import * as camara from './camara.js';
import { ambiente } from './escena.js';

const CLAVE = 'muralismo-juego';
const estado = { pantalla: 'carga', heroe: 'aprendiz_chica', cuentas: [0, 0, 0, 0], abiertos: 0, nivel: -1 };
try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g && g.cuentas) Object.assign(estado, { heroe: g.heroe, abiertos: g.abiertos }); } catch (e) { /* sans sauvegarde */ }
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify({ heroe: estado.heroe, abiertos: estado.abiertos, cuentas: estado.cuentas })); } catch (e) { /* sans sauvegarde */ } };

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
  ui.limpiar(); ui.lluvia(false); profe.saltar = null; profe.respuesta = ''; profe.obras = null;
  const enPatio = pantalla === 'nivel';
  document.body.classList.toggle('en-patio', enPatio);
  usar(enPatio ? patio : retablo);
  estado.pantalla = pantalla;
}
// Mode professeur (#profe à la fin de l'adresse) : tous les niveaux ouverts, un bouton « Saltar » et la réponse attendue.
// Sans #profe, rien de tout cela n'existe : « anunciar » vaut null et le soubassement ne reçoit ni bouton ni réponse.
const PROFE = location.hash.includes('profe');
const profe = { saltar: null, respuesta: '', obras: null };   // ce que propose l'écran ou le niveau en cours
const abiertos = () => (PROFE ? NIVELES.length - 1 : estado.abiertos);
const pie = (extra = {}) => ui.zocalo({ cuentas: estado.cuentas, abiertos: abiertos(), actual: estado.nivel, ...(PROFE ? profe : {}), ...extra });
const anunciar = PROFE ? (respuesta, saltar) => { profe.respuesta = respuesta || ''; profe.saltar = saltar || null; pie(); } : null;
addEventListener('hashchange', () => location.reload());   // ajouter ou retirer #profe dans l'adresse recharge le jeu

function titulo() {
  cambiar('titulo'); estado.nivel = -1;
  // Mode professeur, quand des fresques manquent dans les fichiers (version en ligne) : un bouton au nom de leur auteur
  if (PROFE && recursos.faltan.length) profe.obras = { texto: recursos.obras.obras[recursos.faltan[0]].autor, abrir: obras };
  pie();
  ui.pantallaTitulo({ jugar: heroes, niveles, creditos: () => {} });
}

// « Niveles » : un niveau terminé (et le suivant) se rejoue d'ici ; toucher ailleurs ramène au titre
function niveles() {
  cambiar('niveles'); estado.nivel = -1; pie();
  ui.pantallaNiveles({ titulos: NIVELES.map((N) => N.titulo), abiertos: abiertos(), elegir: carton, volver: titulo });
}

// Mode professeur : choisir sur l'appareil l'image de chaque fresque absente des fichiers du jeu ; toucher ailleurs ramène au titre.
// L'image reste dans le navigateur de cet appareil (cargador.js, importarObra) : rien n'est envoyé ni publié.
function obras() {
  cambiar('obras'); estado.nivel = -1; pie();
  const O = recursos.obras.obras;
  ui.pantallaObras({
    autor: O[recursos.faltan[0]].autor, volver: titulo,
    obras: recursos.faltan.map((id) => ({ id, titulo: O[id].titulo, src: recursos.imagenes[id]?.src || '' })),
    elegir: async (id, archivo) => { await importarObra(id, archivo); if (estado.pantalla === 'obras') obras(); },
  });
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

function carton(n) {
  cambiar('carton'); estado.nivel = n; profe.saltar = () => nivel(n); pie();
  ui.pantallaCarton(n + 1, NIVELES[n].titulo);
  setTimeout(() => estado.pantalla === 'carton' && nivel(n), 2000);
}

function nivel(n) {
  cambiar('nivel'); estado.nivel = n; pie();
  salirDeNivel = (n === 0 ? nivel1 : paseo.bind(null, n))({ estado, pie, guardar, profe: anunciar, terminar: () => (n < 3 ? carton(n + 1) : final()) });
}

function final() {
  cambiar('final'); estado.nivel = -1; pie();
  figura(estado.heroe, 210, 500, { clip: 'Victoire', giro: 0.3 });
  figura('maestra_muralista', -350, 390, { clip: 'Pointer', giro: -0.5 });
  figura('visitante', -130, 430, { clip: 'Applaudissements_debout', giro: -0.35 });
  colocarFiguras();
  ui.pantallaFinal({ otraVez: titulo });
  ui.lluvia(true);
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
  window.__patio = patio; window.__juego = { estado, medidas, ui, camara, ambiente, ir: { titulo, heroes, niveles, obras, carton, nivel, final }, listo: true };
})().catch((e) => { console.error(e); });
