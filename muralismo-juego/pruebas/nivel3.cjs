// Joue le niveau 3 en entier (présentation, parties A et B, erreurs et aides, fin) et prend les captures.
// Tout est automatique, sans bouton Acción : en partie A, le héros court (une touche) ou est posé dans l'anneau d'un mur ;
// en partie B, il est posé à côté d'un pot puis dans l'anneau d'un mur.
// Usage : node pruebas/nivel3.cjs [dossier] [con-rivera]   (« con-rivera » : contrôle privé, jamais dans le dépôt)
// DESDE=b devant la commande : essai partiel (la partie B et la fin)
const path = require('path'), fs = require('fs');
const { abrir } = require('./navegador.cjs');
const SALIDA = process.argv[2] || path.join(__dirname, 'capturas', 'etapa6'), conRivera = process.argv[3] === 'con-rivera';
const SOLO_B = process.env.DESDE === 'b';
fs.mkdirSync(SALIDA, { recursive: true });
(async () => {
  const { p, cerrar } = await abrir({ conRivera });
  const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', ...a);
  const fallos = [], comprobar = (ok, texto) => { log(ok ? 'ok   ' : 'ÉCHEC', texto); if (!ok) fallos.push(texto); };
  const foto = async (n, ms = 1200) => { await p.waitForTimeout(ms); await p.screenshot({ path: path.join(SALIDA, n + '.jpg'), quality: 88 }); log('capture', n); };
  const asentar = async () => {
    let a = null;
    for (let i = 0; i < 60; i++) {
      const b = await p.evaluate(() => [...window.__patio.camara.position.toArray(), window.__patio.camara.fov, ...window.__patio.camara.quaternion.toArray()]);
      if (a && Math.max(...b.map((x, j) => Math.abs(x - a[j]))) < 0.002) return;
      a = b; await p.waitForTimeout(500);
    }
  };
  const fotoQuieta = async (n) => { await asentar(); await foto(n, 200); };
  const ver = () => p.evaluate(() => { const v = window.__juego.nivel.ver(), h = window.__juego.nivel.heroe.position; return { ...v, x: h.x, y: h.y, z: h.z }; });
  const a = (x, z) => p.evaluate(([x, z]) => window.__juego.nivel.heroe.position.set(x, 0.09, z), [x, z]);
  const espera = (f, ms = 300000) => p.waitForFunction(new Function(`const v = window.__juego.nivel.ver(), h = window.__juego.nivel.heroe.position; return ${f};`), null, { timeout: ms });
  const texto = () => p.evaluate(() => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
  const CARTAS = { amarillo: 0, 'rojo y negro': 1, 'El soldado protege la escuela.': 0, 'El soldado está muerto.': 1, 'Cuenta la educación.': 0, 'Cuenta la guerra.': 1, '«La maestra rural»': 0, '«La trinchera»': 1 };
  // Entrer dans l'anneau d'un mur (après être sorti des anneaux : sinon la réponse ne part pas)
  const alAro = async (i) => { await espera('!v.pausa'); const v = await ver(); await a(v.inicio.x, v.inicio.z); await espera('v.armado'); await a(v.aros[i].x, v.aros[i].z + 0.2); await espera('v.pausa'); };

  await p.evaluate(() => window.__juego.ir.nivel(2));
  comprobar(await p.evaluate(() => getComputedStyle(document.getElementById('accion')).display) === 'none', 'le bouton Acción n\'est pas affiché');
  await foto('1_presentacion_camara', 2500);
  await espera("v.parte === 'a' && !v.pausa");
  await fotoQuieta('2_parte_a_inicio');
  let v = await ver();
  const vistas = new Set();
  if (!SOLO_B) {
  comprobar(/CORRO al muro correcto\./.test(await texto()) && v.carta in CARTAS && CARTAS[v.carta] === v.bueno, `première carte et consigne : ${await texto()} (mur attendu : ${v.bueno ? 'OROZCO' : 'RIVERA'})`);
  const bandas = await p.evaluate(() => [...document.querySelectorAll('.rotulo.banda')].filter((r) => r.style.display !== 'none').map((r) => r.innerText.trim()));
  comprobar(bandas.join(' | ') === 'RIVERA | OROZCO', 'les deux bandeaux sont affichés : ' + bandas.join(' | '));
  comprobar(v.placas.join() === '4,4', `quatre plaques sur chaque fresque (${v.placas.join(' et ')})`);

  // Carte 1 : le héros court (une touche) jusqu'au bon mur ; une plaque de ce mur tombe
  vistas.add(v.carta);
  const tecla = v.bueno ? 'ArrowRight' : 'ArrowLeft';
  await p.keyboard.down(tecla); await espera('v.pausa', 240000); await p.keyboard.up(tecla);
  v = await ver(); comprobar(Math.hypot(v.donde.x - v.aros[v.bueno].x, v.donde.z - v.aros[v.bueno].z) < 1.0, `en courant, le héros est entré dans l'anneau du bon mur (x = ${v.donde.x.toFixed(2)})`);   // position à l'instant de la réponse : il repart aussitôt
  await espera(`v.placas[${v.bueno}] === 3`); await fotoQuieta('3_parte_a_acierto_cae_una_placa');
  comprobar(/¡Muy bien!/.test(await texto()), 'réussite : ' + await texto());
  await espera('v.n === 1 && !v.pausa'); v = await ver();
  comprobar(Math.hypot(v.x - v.inicio.x, v.z - v.inicio.z) < 0.1, 'le héros est revenu au milieu de la cour');

  // Carte 2 : deux erreurs, puis l'aide (le bon bandeau clignote)
  vistas.add(v.carta);
  await alAro(1 - v.bueno); await p.waitForFunction(() => /No\. Leo otra vez\./.test(document.querySelector('#consigna')?.textContent || ''), null, { timeout: 300000 });
  await foto('4_parte_a_error', 300);
  await espera('!v.pausa'); v = await ver(); comprobar(v.errores === 1 && v.ayuda === -1 && v.placas[0] + v.placas[1] === 7, 'une erreur : pas encore d\'aide, aucune plaque de plus');
  await p.waitForTimeout(2500); v = await ver(); comprobar(v.errores === 1 && !v.pausa, 'rester dans l\'anneau ne répond pas une seconde fois');
  await alAro(1 - v.bueno); await espera('!v.pausa'); v = await ver();
  comprobar(v.errores === 2 && v.ayuda === v.bueno, `deux erreurs : le bandeau qui clignote est ${['RIVERA', 'OROZCO'][v.ayuda]} (attendu ${['RIVERA', 'OROZCO'][v.bueno]})`);
  await fotoQuieta('5_parte_a_ayuda');
  await alAro(v.bueno); await espera('v.n === 2 && !v.pausa'); v = await ver();
  comprobar(v.ayuda === -1, 'carte 3 : aide retirée');

  // Cartes 3 à 8 : bonnes réponses du premier coup
  for (let i = 2; i < 8; i++) {
    v = await ver(); vistas.add(v.carta);
    comprobar(v.carta in CARTAS && CARTAS[v.carta] === v.bueno && new RegExp(v.carta.replace(/[.«»]/g, '.')).test(await texto()), `carte ${i + 1} : « ${v.carta} » → ${['RIVERA', 'OROZCO'][v.bueno]}`);
    await alAro(v.bueno);
    await espera(i < 7 ? `v.n === ${i + 1} && !v.pausa` : "v.parte === 'b'");
  }
  comprobar(vistas.size === 8, `les huit cartes sont passées, chacune une fois (${vistas.size})`);
  v = await ver(); comprobar(v.placas.join() === '0,0', `fin de la partie A : plus aucune plaque (${v.placas.join(' et ')})`);
  await foto('6_parte_b_la_consigna', 2500);
  comprobar(/ELIJO el verbo correcto\./.test(await texto()), 'consigne de la partie B : ' + await texto());
  await espera("v.parte === 'b' && !v.pausa");
  const cuentaA = await p.evaluate(() => window.__juego.estado.cuentas[2]);
  comprobar(cuentaA === 7, `réussites du premier coup en partie A : ${cuentaA} (attendu 7)`);
  } else { await p.evaluate(() => window.__juego.nivel.irB(0)); await espera("v.parte === 'b' && !v.pausa"); }

  // Partie B
  const FRASES = ['Orozco nació en 1883.', 'Orozco vivió la Revolución.', 'En 1926 Orozco pintó «La trinchera».', 'Rivera pintó «La maestra rural» en 1923.'], MUROS = [1, 1, 1, 0];
  const coger = async (buena) => { await espera('!v.pausa'); const w = await ver(), k = w.cubos.find((q) => q.buena === buena); await a(k.x, k.z - 0.85); await espera('v.carga'); };
  const llevar = async (i) => { const w = await ver(); await a(w.aros[i].x, w.aros[i].z + 0.2); await espera('v.pausa'); };
  await fotoQuieta('7_parte_b_inicio');
  for (let i = 0; i < 4; i++) {
    await espera(`v.n === ${i} && !v.pausa`); v = await ver();
    comprobar(v.cubos.length === 3 && v.bueno === MUROS[i], `phrase ${i + 1} : ${await texto()} | pots : ${v.cubos.map((k) => k.palabra).join(', ')} | mur attendu : ${['RIVERA', 'OROZCO'][v.bueno]}`);
    if (i === 1) {
      // première erreur : le mauvais verbe au bon mur ; seconde : le bon verbe au mauvais mur
      await coger(false); await llevar(MUROS[i]); await foto('10_parte_b_error', 2300);
      await espera('!v.pausa'); v = await ver(); comprobar(v.errores === 1 && !v.regla && v.ayuda === -1, 'une erreur (mauvais verbe) : pas encore d\'aide');
      await coger(true); await llevar(1 - MUROS[i]); await espera('!v.pausa'); v = await ver();
      comprobar(v.errores === 2 && v.regla && v.ayuda === MUROS[i], `deux erreurs (bon verbe, mauvais mur) : bouton « La regla » ${v.regla ? 'présent' : 'absent'}, bandeau qui clignote : ${['aucun', 'RIVERA', 'OROZCO'][v.ayuda + 1]}`);
      await p.click('[data-a=regla]', { noWaitAfter: true });
      const regla = await p.evaluate(() => document.querySelector('#regla')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
      comprobar(regla === '-AR: pintar → pintó · -ER, -IR: nacer, vivir → nació, vivió', 'la règle affichée : ' + regla);
      await fotoQuieta('11_parte_b_la_regla');
    }
    await coger(true);
    if (i === 0) await fotoQuieta('8_parte_b_llevo_el_verbo');
    await llevar(MUROS[i]);
    await p.waitForFunction((f) => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() === f, FRASES[i], { timeout: 300000 });
    log('ok    phrase complète : ' + FRASES[i]);
    if (i === 0 || i === 3) await fotoQuieta(i === 0 ? '9_parte_b_acierto' : '12_parte_b_acierto_rivera');
    await espera(`v.parte === 'fin' || (v.n === ${i + 1} && !v.pausa)`);
  }
  comprobar(await p.evaluate(() => !document.querySelector('#regla')), 'la règle est retirée après la réussite');
  await p.waitForFunction(() => /Rivera cuenta la educación, pero Orozco cuenta la guerra\./.test(document.querySelector('#consigna')?.textContent || ''), null, { timeout: 300000 });
  await fotoQuieta('13_fin_del_nivel');
  await p.waitForFunction(() => window.__juego.estado.pantalla === 'carton', null, { timeout: 300000 });
  const fin = await p.evaluate(() => ({ cuentas: window.__juego.estado.cuentas, abiertos: window.__juego.estado.abiertos, nivel: window.__juego.estado.nivel }));
  const esperadas = SOLO_B ? 3 : 10;
  comprobar(fin.cuentas[2] === esperadas && fin.abiertos === 3 && fin.nivel === 3, `niveau terminé : ${fin.cuentas[2]} réussites du premier coup sur 12 (attendu ${esperadas}), niveau 4 ouvert, carton du niveau ${fin.nivel + 1}`);
  await foto('14_carton_nivel_4', 900);
  const errores = await cerrar();
  console.log(fallos.length ? 'ÉCHECS\n' + fallos.join('\n') : 'niveau 3 : tout est conforme');
  process.exit(errores || fallos.length ? 1 : 0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
