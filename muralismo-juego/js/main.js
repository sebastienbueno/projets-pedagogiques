// Démarrage et enchaînement des écrans.
import * as ui from './interfaz.js';
import { TXT, NIVELES } from './datos.js';
import { cargarTodo } from './cargador.js';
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
  ui.limpiar(); ui.lluvia(false);
  document.body.classList.toggle('en-patio', pantalla === 'nivel');
  usar(pantalla === 'nivel' ? patio : retablo);
  estado.pantalla = pantalla;
}
const pie = (extra = {}) => ui.zocalo({ cuentas: estado.cuentas, abiertos: estado.abiertos, actual: estado.nivel, ...extra });

function titulo() {
  cambiar('titulo'); estado.nivel = -1; pie();
  figura('andamio', 215, 540, { giro: 0.3, z: -200 });
  figura('aprendiz_chica', 430, 400, { clip: 'Idle', giro: 0.35 });
  figura('cubo_pintura', 90, 120, { giro: 0.4, z: 200 });
  figura('aprendiz_chico', -360, 400, { clip: 'Idle', giro: -0.35 });
  figura('pigmentos', -560, 62, { giro: -0.3, z: 200 });
  colocarFiguras();
  ui.pantallaTitulo({ jugar: heroes, niveles: () => {}, creditos: () => {} });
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
  cambiar('carton'); estado.nivel = n; pie();
  ui.pantallaCarton(n + 1, NIVELES[n].titulo);
  setTimeout(() => estado.pantalla === 'carton' && nivel(n), 2000);
}

function nivel(n) {
  cambiar('nivel'); estado.nivel = n; pie();
  salirDeNivel = (n === 0 ? nivel1 : paseo.bind(null, n))({ estado, pie, guardar, terminar: final });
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
  arrancar(); ui.finCarga(); titulo();
  // Mesure sur la tablette : ajouter #fps à l'adresse affiche le nombre d'images par seconde (un chiffre, aucun mot).
  if (location.hash.includes('fps') || window.__ENSAYO) {
    const c = Object.assign(document.createElement('div'), { className: 'rotulo' }), lienzo = document.getElementById('lienzo');
    const s = c.appendChild(document.createElement('span'));
    Object.assign(c.style, { left: '300px', top: '200px', zIndex: 9 }); document.getElementById('escenario').append(c);
    setInterval(() => { s.textContent = Math.round(medidas.fps) + ' · ' + calidad.palier + ' · ' + lienzo.width + '×' + lienzo.height + ' · ' + devicePixelRatio.toFixed(2) + ' · ' + Math.round(medidas.peor) + ' · ' + Math.round(medidas.hz) + '/' + medidas.paso; medidas.peor = 0; }, 2000);
  }
  // Accès pour le test automatique
  window.__patio = patio; window.__juego = { estado, medidas, ui, camara, ambiente, ir: { titulo, heroes, carton, nivel, final }, listo: true };
})().catch((e) => { console.error(e); });
