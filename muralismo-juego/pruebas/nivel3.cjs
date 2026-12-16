// Joue le niveau 3 en entier, au doigt (ici la souris) : présentation, parties A et B, erreurs et aides, fin ; prend les captures.
// Partie A : on touche le mur du bon peintre (le héros y court), puis on frotte l'enduit d'une plaque avec le pinceau.
// Partie B : on touche le pot du bon verbe, puis on peint le verbe dans le trou de la phrase, sur la plaque du pupitre.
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
  // Le doigt va et vient dans le rectangle a-b, jusqu'à ce que le jeu n'attende plus ce geste ; « medio » : une capture en cours de geste
  const frotar = async (a, b, medio) => {
    await p.mouse.move(a.x + 12, a.y + 12); await p.mouse.down();
    for (let vuelta = 0; vuelta < 3 && (await ver()).espera; vuelta++) for (let j = 0; j <= 6; j++) {
      const y = a.y + (b.y - a.y) * (j + 0.5) / 7;
      for (let i = 0; i <= 6; i++) { const k = j % 2 ? 1 - i / 6 : i / 6; await p.mouse.move(a.x + (b.x - a.x) * k, y); }
      if (j === 2 && vuelta === 0 && medio) await medio();
      if (!(await ver()).espera) break;
    }
    await p.mouse.up();
  };
  const CARTAS = { amarillo: 0, 'rojo y negro': 1, 'El soldado protege la escuela.': 0, 'El soldado está muerto.': 1, 'Cuenta la educación.': 0, 'Cuenta la guerra.': 1, '«La maestra rural»': 0, '«La trinchera»': 1 };
  const PINTOR = ['RIVERA', 'OROZCO'];
  const tocarMuro = async (i) => { await espera("v.espera === 'muro'"); const v = await ver(); await p.mouse.click(v.muros[i].x, v.muros[i].y); };

  await p.evaluate(() => window.__juego.ir.nivel(2));
  comprobar(await p.evaluate(() => getComputedStyle(document.getElementById('mandos')).visibility) === 'hidden', 'ni manette ni bouton Acción : tout se fait au doigt');
  await foto('1_presentacion_camara', 2500);
  await espera("v.parte === 'a' && v.espera === 'muro'");
  await foto('2_parte_a_la_carta');
  let v = await ver();
  const vistas = new Set([v.carta]);
  comprobar(/CORRO al muro correcto\./.test(await texto()) && v.carta in CARTAS && CARTAS[v.carta] === v.bueno, `première carte et consigne : ${await texto()} (mur attendu : ${PINTOR[v.bueno]})`);
  const bandas = await p.evaluate(() => [...document.querySelectorAll('.rotulo.banda')].filter((r) => r.style.display !== 'none').map((r) => r.innerText.trim()));
  comprobar(bandas.join(' | ') === 'RIVERA | OROZCO', 'les deux bandeaux sont affichés : ' + bandas.join(' | '));
  comprobar(v.placas.join() === '4,4', `quatre plaques sur chaque fresque (${v.placas.join(' et ')})`);

  // Carte 1 : on touche le bon mur, le héros y court ; la caméra s'approche ; on frotte l'enduit, la plaque tombe
  await tocarMuro(v.bueno);
  await espera("v.espera === 'frote'"); v = await ver();
  comprobar(Math.abs(v.heroe.x - (v.bueno ? 4.6 : -4.6)) < 0.2, `le héros a couru au pied du mur touché (x = ${v.heroe.x.toFixed(2)})`);
  comprobar(v.pincel && v.placas[v.bueno] === 4, 'le pinceau a montré le geste sur une plaque, qui tient encore ; il attend le doigt');
  await foto('3_parte_a_de_cerca', 600);
  let medio = null;
  await frotar(v.placa.a, v.placa.b, async () => { medio = await ver(); await foto('4_parte_a_froto_el_muro', 100); });
  comprobar(medio && medio.espera === 'frote' && medio.placas[v.bueno] === 4 && medio.progreso > 0.1 && medio.progreso < 0.72, `en frottant, l'enduit s'en va peu à peu (${Math.round((medio?.progreso || 0) * 100)} %), la plaque tient encore`);
  await espera(`v.placas[${v.bueno}] === 3`); await dice('¡Muy bien!');
  comprobar(true, 'plaque assez dégagée : elle tombe, « ¡Muy bien! »');
  await foto('5_parte_a_cae_la_placa', 400);
  await espera("v.n === 1 && v.espera === 'muro'"); v = await ver();
  comprobar(Math.hypot(v.heroe.x, v.heroe.z - 0.4) < 0.1, 'le héros est revenu au milieu de la cour');

  // Carte 2 : deux erreurs, puis l'aide (le bon bandeau clignote)
  vistas.add(v.carta);
  await tocarMuro(1 - v.bueno); await dice('No\\. Leo otra vez\\.');
  await foto('6_parte_a_error', 300);
  await espera("v.espera === 'muro'"); v = await ver();
  comprobar(v.errores === 1 && v.ayuda === -1 && v.placas[0] + v.placas[1] === 7, 'une erreur : pas encore d\'aide, aucune plaque de plus');
  await tocarMuro(1 - v.bueno); await espera("v.errores === 2 && v.espera === 'muro'"); v = await ver();
  comprobar(v.ayuda === v.bueno, `deux erreurs : le bandeau qui clignote est ${PINTOR[v.ayuda]} (attendu ${PINTOR[v.bueno]})`);
  await foto('7_parte_a_ayuda', 600);
  const jugarCarta = async () => { const w = await ver(); await tocarMuro(w.bueno); await espera("v.espera === 'frote'"); const u = await ver(); await frotar(u.placa.a, u.placa.b); };
  await jugarCarta(); await espera("v.n === 2 && v.espera === 'muro'"); v = await ver();
  comprobar(v.ayuda === -1, 'carte 3 : aide retirée');

  // Cartes 3 à 8 : bonnes réponses du premier coup
  for (let i = 2; i < 8; i++) {
    v = await ver(); vistas.add(v.carta);
    comprobar(v.carta in CARTAS && CARTAS[v.carta] === v.bueno && new RegExp(v.carta.replace(/[.«»]/g, '.')).test(await texto()), `carte ${i + 1} : « ${v.carta} » → ${PINTOR[v.bueno]}`);
    await jugarCarta();
    await espera(i < 7 ? `v.n === ${i + 1} && v.espera === 'muro'` : "v.parte === 'b'");
  }
  comprobar(vistas.size === 8, `les huit cartes sont passées, chacune une fois (${vistas.size})`);
  v = await ver(); comprobar(v.placas.join() === '0,0', `fin de la partie A : plus aucune plaque (${v.placas.join(' et ')})`);
  const cuentaA = await p.evaluate(() => window.__juego.estado.cuentas[2]);
  comprobar(cuentaA === 7, `réussites du premier coup en partie A : ${cuentaA} (attendu 7)`);

  // Partie B
  const FRASES = ['Orozco nació en 1883.', 'Orozco vivió la Revolución.', 'En 1926 Orozco pintó «La trinchera».', 'Rivera pintó «La maestra rural» en 1923.'], MUROS = [1, 1, 1, 0];
  const VERBOS = [['nació', 'nace', 'pintó'], ['vivió', 'vive', 'nació'], ['pintó', 'pinta', 'vivió'], ['pintó', 'pinta', 'nació']];
  const tocarBote = async (buena) => { await espera("v.espera === 'bote'"); const w = await ver(), b = w.botes.find((q) => q.buena === buena); await p.mouse.click(b.x, b.y); };
  for (let i = 0; i < 4; i++) {
    await espera(`v.parte === 'b' && v.n === ${i} && v.espera === 'bote'`); v = await ver();
    if (i === 0) { await foto('8_parte_b_los_botes'); comprobar(/ELIJO el verbo correcto\./.test(await texto()), 'consigne de la partie B : ' + await texto()); }
    comprobar(v.botes.map((b) => b.palabra).sort().join() === VERBOS[i].slice().sort().join() && v.bueno === MUROS[i] && Math.sign(v.heroe.x) === (MUROS[i] ? 1 : -1),
      `phrase ${i + 1} : ${await texto()} | pots : ${v.botes.map((b) => b.palabra).join(', ')} | devant le mur de ${PINTOR[v.bueno]}`);
    if (i === 1) {
      // deux mauvais verbes : « No. Leo otra vez. », puis le bouton « La regla »
      await tocarBote(false); await dice('No\\. Leo otra vez\\.'); await foto('11_parte_b_error', 300);
      await espera("v.espera === 'bote'"); v = await ver(); comprobar(v.errores === 1 && !v.regla, 'une erreur : pas encore d\'aide');
      await tocarBote(false); await espera("v.errores === 2 && v.espera === 'bote'"); v = await ver();
      comprobar(v.regla, 'deux erreurs : le bouton « La regla » est là');
      await p.click('[data-a=regla]', { noWaitAfter: true });
      const regla = await p.evaluate(() => document.querySelector('#regla')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
      comprobar(regla === '-AR: pintar → pintó · -ER, -IR: nacer, vivir → nació, vivió', 'la règle affichée : ' + regla);
      comprobar((await ver()).espera === 'bote', 'toucher le bouton « La regla » ne choisit aucun pot');
      await foto('12_parte_b_la_regla', 600);
    }
    await tocarBote(true);
    await espera("v.espera === 'pinta'"); v = await ver();
    comprobar(v.pincel, 'bon verbe : gros plan sur la plaque, le pinceau a posé un premier trait et attend le doigt');
    if (i === 0) await foto('9_parte_b_la_placa', 500);
    await frotar(v.hueco.a, v.hueco.b, i === 0 ? () => foto('10_parte_b_pinto_el_verbo', 100) : null);
    await p.waitForFunction((f) => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() === f, FRASES[i], { timeout: 400000 });
    log('ok    phrase complète : ' + FRASES[i]);
    if (i === 0 || i === 3) await foto(i === 0 ? '10b_parte_b_frase_completa' : '13_parte_b_frase_de_rivera', 400);
  }
  comprobar(await p.evaluate(() => !document.querySelector('#regla')), 'la règle est retirée après la réussite');
  await dice('Rivera cuenta la educación, pero Orozco cuenta la guerra\\.');
  await asentar(); await foto('14_fin_del_nivel', 300);
  await p.waitForFunction(() => window.__juego.estado.pantalla === 'carton', null, { timeout: 400000 });
  const fin = await p.evaluate(() => ({ cuentas: window.__juego.estado.cuentas, abiertos: window.__juego.estado.abiertos, nivel: window.__juego.estado.nivel }));
  comprobar(fin.cuentas[2] === 10 && fin.abiertos === 3 && fin.nivel === 3, `niveau terminé : ${fin.cuentas[2]} réussites du premier coup sur 12 (attendu 10), niveau 4 ouvert, carton du niveau ${fin.nivel + 1}`);
  await foto('15_carton_nivel_4', 900);
  const errores = await cerrar();
  console.log(fallos.length ? 'ÉCHECS\n' + fallos.join('\n') : 'niveau 3 : tout est conforme');
  process.exit(errores || fallos.length ? 1 : 0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
