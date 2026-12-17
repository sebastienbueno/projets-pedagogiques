// Joue le niveau 3 en entier : présentation, parties A et B, erreurs et aides, fin ; prend les captures.
// Le geste du niveau : lancer la peinture. Le héros court dans la cour (manette, ici les flèches) ; le bouton Acción (ici Espace)
// lance la boule vers le fond, en cloche : où il se place, c'est là qu'elle tombe.
// Partie A : il court face au mur du bon peintre et lance la peinture sur une plaque d'enduit, qui tombe.
// Partie B : les trois verbes sont dans trois anneaux du mur du milieu, à trois hauteurs ; il vise le bon.
// Usage : node pruebas/nivel3.cjs [dossier] [con-rivera]   (« con-rivera » : contrôle privé, jamais dans le dépôt)
const path = require('path'), fs = require('fs');
const { abrir } = require('./navegador.cjs');
const SALIDA = process.argv[2] || path.join(__dirname, 'capturas', 'etapa6'), conRivera = process.argv[3] === 'con-rivera';
fs.mkdirSync(SALIDA, { recursive: true });
(async () => {
  const { p, cerrar } = await abrir({ conRivera });
  const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', ...a);
  const fallos = [], comprobar = (ok, texto) => { log(ok ? 'ok   ' : 'ÉCHEC', texto); if (!ok) fallos.push(texto); };
  const foto = async (n, ms = 1200) => { await p.waitForTimeout(ms); await p.screenshot({ path: path.join(SALIDA, n + '.jpg'), quality: 88 }); log('capture', n); };
  // attendre que la caméra soit arrivée (le rendu sans carte graphique est lent : un travelling d'une seconde en prend plusieurs)
  const asentar = async () => {
    let a = null;
    for (let i = 0; i < 80; i++) {
      const b = await p.evaluate(() => [...window.__patio.camara.position.toArray(), window.__patio.camara.fov, ...window.__patio.camara.quaternion.toArray()]);
      if (a && Math.max(...b.map((x, j) => Math.abs(x - a[j]))) < 0.002) return;
      a = b; await p.waitForTimeout(500);
    }
  };
  const ver = () => p.evaluate(() => window.__juego.nivel.ver());
  const espera = (f, ms = 400000) => p.waitForFunction(new Function(`const v = window.__juego.nivel?.ver?.(); return v && (${f});`), null, { timeout: ms });
  const texto = () => p.evaluate(() => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
  const dice = (r) => p.waitForFunction((r) => new RegExp(r).test(document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ') || ''), r, { timeout: 400000 });
  const visible = (sel) => p.evaluate((s) => getComputedStyle(document.querySelector(s)).visibility !== 'hidden', sel);
  // Où se placer pour que la boule tombe sur le point q du mur : la distance d où la cloche passe à la hauteur q.y
  // (la cloche du lieu, lue dans le jeu : le grand mur a la sienne)
  let T = null;
  const sitio = (q) => { const r = Math.sqrt(Math.max(0, T.tan * T.tan - 4 * T.k * (q.y - T.mano))); let z = q.z + (T.tan + r) / (2 * T.k); if (z > 6.2) z = q.z + (T.tan - r) / (2 * T.k); return { x: Math.max(-9.45, Math.min(9.45, q.x)), z }; };
  const poner = (s) => p.evaluate(([x, z]) => { const h = window.__juego.nivel.heroe; h.position.x = x; h.position.z = z; }, [s.x, s.z]);
  // Le héros y court, aux flèches du clavier
  const TECLAS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], baja = new Set();
  const teclas = async (quiero) => { for (const k of TECLAS) { if (quiero.has(k) && !baja.has(k)) { await p.keyboard.down(k); baja.add(k); } else if (!quiero.has(k) && baja.has(k)) { await p.keyboard.up(k); baja.delete(k); } } };
  const correr = async (s, enCamino) => {
    for (let i = 0; i < 1500; i++) {
      const v = await ver(), dx = s.x - v.heroe.x, dz = s.z - v.heroe.z;
      if (Math.hypot(dx, dz) < 0.25) break;
      const q = new Set(); if (dx > 0.15) q.add('ArrowRight'); if (dx < -0.15) q.add('ArrowLeft'); if (dz < -0.15) q.add('ArrowUp'); if (dz > 0.15) q.add('ArrowDown');
      await teclas(q); if (i === 4 && enCamino) enCamino(await ver()); await p.waitForTimeout(50);
    }
    await teclas(new Set());
  };
  const lanzar = () => p.keyboard.press('Space');
  const CARTAS = { amarillo: 0, 'rojo y negro': 1, 'El soldado protege la escuela.': 0, 'El soldado está muerto.': 1, 'Cuenta la educación.': 0, 'Cuenta la guerra.': 1, '«La maestra rural»': 0, '«La trinchera»': 1 };
  const PINTOR = ['RIVERA', 'OROZCO'];
  const placaDe = (v, i, alta = true) => v.cubiertas[i].slice().sort((a, b) => (alta ? b.y - a.y : a.y - b.y))[0];

  await p.evaluate(() => window.__juego.ir.nivel(2));
  await espera('true'); T = await p.evaluate(() => ({ ...window.__juego.nivel.tiro }));
  comprobar(await p.evaluate(() => window.__juego.lugar?.() === 'muro'), 'le niveau se joue devant le grand mur');
  comprobar(!(await visible('#mandos')), 'pendant la présentation : ni manette ni bouton');
  await foto('1_presentacion_camara', 2500);
  await espera('v.lanzados === 1');
  comprobar(true, 'le héros montre le geste : une boule lancée sur le mur du milieu');
  await foto('2_presentacion_el_gesto', 100);
  await espera("v.parte === 'a' && !v.pausa"); await asentar();
  await foto('3_parte_a_la_carta', 300);
  let v = await ver();
  const vistas = new Set([v.carta]);
  comprobar(await visible('#mandos') && await visible('#accion') && v.enMano, 'la manette et le bouton Acción sont là, le héros a la boule en main');
  comprobar(/CORRO al muro correcto\./.test(await texto()) && v.carta in CARTAS && CARTAS[v.carta] === v.bueno, `première carte et consigne : ${await texto()} (mur attendu : ${PINTOR[v.bueno]})`);
  const bandas = await p.evaluate(() => [...document.querySelectorAll('.rotulo.banda')].filter((r) => r.style.display !== 'none').map((r) => r.innerText.trim()));
  comprobar(bandas.join(' | ') === 'RIVERA | OROZCO', 'les deux bandeaux sont affichés : ' + bandas.join(' | '));
  comprobar(v.placas.join() === '4,4', `quatre plaques sur chaque fresque (${v.placas.join(' et ')})`);
  comprobar(v.imp.donde === 'muro' && !v.blanco && !v.listo, 'au milieu de la cour, la boule tomberait sur le mur du milieu : rien à viser là');

  // Sur le mur nu, entre les deux fresques : la boule s'y écrase ; ce n'est pas une erreur, on relance
  await lanzar(); await espera('v.lanzados === 2 && !v.pausa'); v = await ver();
  comprobar(v.errores === 0 && v.placas.join() === '4,4' && v.enMano, 'boule lancée sur le mur nu : ni erreur ni plaque, une nouvelle boule en main');

  // Carte 1 : le héros court (aux flèches) face au bon mur, vise une plaque du haut, lance : la plaque tombe
  let q = placaDe(v, v.bueno), enCarrera = null;
  await correr(sitio(q), (w) => { enCarrera = w; });
  await p.waitForTimeout(600); v = await ver();
  comprobar(enCarrera?.heroe.clip === 'Running', `il court (${enCarrera?.heroe.clip})`);
  comprobar(!!v.blanco && v.blanco.i === v.bueno && !!v.blanco.placa && v.listo, `arrivé en courant, il vise une plaque du mur de ${PINTOR[v.bueno]} : l'anneau et le bouton le montrent`);
  await asentar(); await foto('4_parte_a_apunto', 200);
  const antes = v.placas[v.bueno];
  await lanzar();
  await espera(`v.placas[${v.bueno}] === ${antes - 1}`); await dice('¡Muy bien!');
  comprobar(true, 'la peinture touche la plaque : la fresque apparaît, la plaque tombe, « ¡Muy bien! »');
  await foto('5_parte_a_cae_la_placa', 400);
  await espera('v.n === 1 && !v.pausa'); v = await ver();

  // Carte 2 : deux fois le mur de l'autre peintre, puis l'aide (le bon bandeau clignote)
  vistas.add(v.carta);
  q = placaDe(v, 1 - v.bueno, false); await poner(sitio(q)); await p.waitForTimeout(500); await asentar();
  await foto('6_parte_a_apunto_abajo', 200);
  await lanzar(); await dice('No\\. Leo otra vez\\.');
  await foto('7_parte_a_error', 300);
  await espera('v.errores === 1 && !v.pausa'); v = await ver();
  comprobar(v.ayuda === -1 && v.placas[0] + v.placas[1] === 7, 'une erreur : pas encore d\'aide, aucune plaque de plus');
  await lanzar(); await espera('v.errores === 2 && !v.pausa'); v = await ver();
  comprobar(v.ayuda === v.bueno, `deux erreurs : le bandeau qui clignote est ${PINTOR[v.ayuda]} (attendu ${PINTOR[v.bueno]})`);
  await foto('8_parte_a_ayuda', 600);
  const jugarCarta = async () => { const w = await ver(); await poner(sitio(placaDe(w, w.bueno, Math.random() < 0.5))); await p.waitForTimeout(350); await lanzar(); };
  await jugarCarta(); await espera('v.n === 2 && !v.pausa'); v = await ver();
  comprobar(v.ayuda === -1, 'carte 3 : aide retirée');

  // Cartes 3 à 8 : bonnes réponses du premier coup
  for (let i = 2; i < 8; i++) {
    v = await ver(); vistas.add(v.carta);
    comprobar(v.carta in CARTAS && CARTAS[v.carta] === v.bueno && new RegExp(v.carta.replace(/[.«»]/g, '.')).test(await texto()), `carte ${i + 1} : « ${v.carta} » → ${PINTOR[v.bueno]}`);
    await jugarCarta();
    await espera(i < 7 ? `v.n === ${i + 1} && !v.pausa` : "v.parte === 'b'");
  }
  comprobar(vistas.size === 8, `les huit cartes sont passées, chacune une fois (${vistas.size})`);
  v = await ver(); comprobar(v.placas.join() === '0,0', `fin de la partie A : plus aucune plaque (${v.placas.join(' et ')})`);
  const cuentaA = await p.evaluate(() => window.__juego.estado.cuentas[2]);
  comprobar(cuentaA === 7, `réussites du premier coup en partie A : ${cuentaA} (attendu 7)`);

  // Partie B
  const FRASES = ['Orozco nació en 1883.', 'Orozco vivió la Revolución.', 'En 1926 Orozco pintó «La trinchera».', 'Rivera pintó «La maestra rural» en 1923.'];
  const VERBOS = [['nació', 'nace', 'pintó'], ['vivió', 'vive', 'nació'], ['pintó', 'pinta', 'vivió'], ['pintó', 'pinta', 'nació']];
  const apuntar = async (buena) => { const w = await ver(), d = w.dianas.find((k) => k.buena === buena); await poner(sitio(d)); await p.waitForTimeout(450); return d; };
  for (let i = 0; i < 4; i++) {
    await espera(`v.parte === 'b' && v.n === ${i} && !v.pausa`); v = await ver();
    if (i === 0) { await asentar(); await foto('9_parte_b_los_verbos', 300); comprobar(/ELIJO el verbo correcto\./.test(await texto()), 'consigne de la partie B : ' + await texto()); }
    const alturas = new Set(v.dianas.map((d) => d.y)), rotulos = await p.evaluate(() => [...document.querySelectorAll('.rotulo.abajo')].filter((r) => r.style.display !== 'none').map((r) => r.innerText.trim()));
    comprobar(v.dianas.map((d) => d.palabra).sort().join() === VERBOS[i].slice().sort().join() && alturas.size === 3 && rotulos.slice().sort().join() === VERBOS[i].slice().sort().join() && Math.abs(v.heroe.x) <= 3.21,
      `phrase ${i + 1} : ${await texto()} | trois anneaux à trois hauteurs : ${v.dianas.map((d) => d.palabra + ' ' + d.y.toFixed(1) + ' m').join(', ')}`);
    if (i === 1) {
      // deux mauvais verbes : « No. Leo otra vez. », puis le bouton « La regla »
      await apuntar(false); await lanzar(); await dice('No\\. Leo otra vez\\.'); await foto('12_parte_b_error', 300);
      await espera('v.errores === 1 && !v.pausa'); v = await ver(); comprobar(!v.regla, 'une erreur : pas encore d\'aide');
      await lanzar(); await espera('v.errores === 2 && !v.pausa'); v = await ver();
      comprobar(v.regla, 'deux erreurs : le bouton « La regla » est là');
      const n1 = v.lanzados;
      await p.click('[data-a=regla]', { noWaitAfter: true });
      const regla = await p.evaluate(() => document.querySelector('#regla')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
      comprobar(regla === '-AR: pintar → pintó · -ER, -IR: nacer, vivir → nació, vivió', 'la règle affichée : ' + regla);
      v = await ver(); comprobar(v.lanzados === n1 && !v.pausa && v.errores === 2, 'toucher le bouton « La regla » ne lance rien');
      await foto('13_parte_b_la_regla', 600);
    }
    if (i === 0) {   // entre deux anneaux : ni erreur ni réussite
      await poner(sitio({ x: 0.68, y: 2.7, z: -6.66 })); await p.waitForTimeout(450); v = await ver();
      const n0 = v.lanzados; comprobar(!v.blanco && !v.listo, 'entre deux anneaux, rien à viser');
      await lanzar(); await espera(`v.lanzados === ${n0 + 1} && !v.pausa`); v = await ver();
      comprobar(v.errores === 0 && v.n === 0, 'boule lancée à côté des anneaux : ni erreur ni réussite');
    }
    const d = await apuntar(true); v = await ver();
    comprobar(v.blanco?.palabra === d.palabra && v.listo, `il vise l'anneau de « ${d.palabra} » (à ${d.y.toFixed(1)} m de haut, depuis z = ${v.heroe.z.toFixed(1)})`);
    if (i === 0) { await asentar(); await foto('10_parte_b_apunto', 200); }
    await lanzar();
    await p.waitForFunction((f) => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() === f, FRASES[i], { timeout: 400000 });
    v = await ver(); comprobar(!!v.dianas.find((k) => k.buena)?.hecha, 'phrase complète : ' + FRASES[i] + ' (la tache de peinture est dans l\'anneau)');
    if (i === 0 || i === 3) await foto(i === 0 ? '11_parte_b_frase_completa' : '14_parte_b_frase_de_rivera', 400);
  }
  comprobar(await p.evaluate(() => !document.querySelector('#regla')), 'la règle est retirée après la réussite');
  await dice('Rivera cuenta la educación, pero Orozco cuenta la guerra\\.');
  await asentar(); await foto('15_fin_del_nivel', 300);
  await p.waitForFunction(() => window.__juego.estado.pantalla === 'carton', null, { timeout: 400000 });
  const fin = await p.evaluate(() => ({ cuentas: window.__juego.estado.cuentas, abiertos: window.__juego.estado.abiertos, nivel: window.__juego.estado.nivel }));
  comprobar(fin.cuentas[2] === 10 && fin.abiertos === 3 && fin.nivel === 3, `niveau terminé : ${fin.cuentas[2]} réussites du premier coup sur 12 (attendu 10), niveau 4 ouvert, carton du niveau ${fin.nivel + 1}`);
  await foto('16_carton_nivel_4', 900);
  const errores = await cerrar();
  console.log(fallos.length ? 'ÉCHECS\n' + fallos.join('\n') : 'niveau 3 : tout est conforme');
  process.exit(errores || fallos.length ? 1 : 0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
