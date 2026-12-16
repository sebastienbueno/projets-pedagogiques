// Joue le niveau 4 en entier (entrée des invités, les cinq lignes du cartel, erreurs et aide, fin) jusqu'à l'écran final,
// et prend les captures. Le héros accueille les invités : il est posé à un mètre de celui qui porte un mot (ou y marche,
// une touche), et le salue tout seul en arrivant ; ni bouton Acción ni objet à porter.
// Usage : node pruebas/nivel4.cjs [dossier] [con-rivera]   (« con-rivera » : contrôle privé, jamais dans le dépôt)
const path = require('path'), fs = require('fs');
const { abrir } = require('./navegador.cjs');
const SALIDA = process.argv[2] || path.join(__dirname, 'capturas', 'etapa7'), conRivera = process.argv[3] === 'con-rivera';
fs.mkdirSync(SALIDA, { recursive: true });
const COL = [-3.9, -1.3, 1.3, 3.9], FILA = [3.5, 5.6];   // les coins de cour des invités (js/niveles/nivel4.js, PASEO)
(async () => {
  const { p, cerrar } = await abrir({ conRivera });
  const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', ...a);
  const fallos = [], comprobar = (ok, texto) => { log(ok ? 'ok   ' : 'ÉCHEC', texto); if (!ok) fallos.push(texto); };
  const foto = async (n, ms = 1200) => { await p.waitForTimeout(ms); await p.screenshot({ path: path.join(SALIDA, n + '.jpg'), quality: 88 }); log('capture', n); };
  const ver = () => p.evaluate(() => window.__juego.nivel.ver());
  const espera = (f, ms = 400000) => p.waitForFunction(new Function(`const v = window.__juego.nivel.ver(); return ${f};`), null, { timeout: ms });
  const texto = () => p.evaluate(() => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
  // l'encre sur la feuille du cartel : nombre de points qui ne sont plus de la couleur du papier (hors cadre)
  const tinta = () => p.evaluate(() => { const h = window.__juego.nivel.hoja, d = h.getContext('2d').getImageData(20, 20, h.width - 40, h.height - 40).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200) n++; return n; });
  // Le héros est posé devant l'invité qui porte un mot (le bon, ou un mauvais pas encore refusé), à « lejos » mètres, et marche
  // vers lui (flèche du haut) jusqu'à le saluer
  const junto = async (buena, lejos = 1.5) => {
    await espera('!v.pausa');
    const palabra = await p.evaluate(([buena, lejos]) => { const n = window.__juego.nivel, q = n.ver().invitados.find((i) => i.palabra && i.buena === buena && !i.rechazado); n.heroe.position.x = q.x; n.heroe.position.z = Math.min(q.z + lejos, 6.8); return q.palabra; }, [buena, lejos]);
    await p.keyboard.down('ArrowUp'); await espera('v.pausa', 240000); await p.keyboard.up('ArrowUp');
    return palabra;
  };
  const enSuRincon = (q) => Math.abs(q.x - COL[q.col]) < 0.75 && Math.abs(q.z - FILA[q.fila]) < 0.7;
  const palabras = (v) => v.invitados.filter((q) => q.palabra);

  await p.evaluate(() => window.__juego.ir.nivel(3));
  comprobar(await p.evaluate(() => getComputedStyle(document.getElementById('accion')).display) === 'none', 'le bouton Acción n\'est pas affiché');
  let v = await ver();
  comprobar(v.invitados.length === 8 && v.invitados.every((q) => Math.abs(q.x) > 5.5), 'huit invités, sur les côtés de la cour au départ');
  comprobar(new Set(v.invitados.map((q) => q.alto)).size === 8 && await p.evaluate(() => window.__juego.nivel.trajes()) === 8, 'huit invités tous différents : huit tailles, huit tenues');
  await foto('1_entran_los_invitados', 3500);
  await p.waitForFunction(() => /PRESENTO el mural\. ELIJO la palabra correcta\./.test(document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ') || ''), null, { timeout: 400000 });
  await foto('2_la_consigna', 2500);
  await espera("v.parte === 'a' && !v.pausa");
  v = await ver();
  comprobar(!v.maestra, 'la maîtresse n\'est pas là pendant l\'exercice');
  comprobar(await texto() === 'Es un ____ de Diego Rivera.' && palabras(v).map((q) => q.palabra).sort().join() === 'cuadro,libro,mural', `ligne 1 : ${await texto()} | mots portés : ${palabras(v).map((q) => q.palabra).join(', ')}`);
  comprobar(new Set(palabras(v).map((q) => q.col)).size === 3, 'les trois porteurs sont dans trois colonnes différentes de la cour');
  const vacia = await tinta(); comprobar(v.escritas === 0 && vacia === 0, `la plaque du pupitre est vide (${vacia} point d'encre)`);
  await p.waitForFunction(([C, F]) => window.__juego.nivel.ver().invitados.every((q) => Math.abs(q.x - C[q.col]) < 0.75 && Math.abs(q.z - F[q.fila]) < 0.7), [COL, FILA], { timeout: 400000 });
  await foto('3_los_invitados_pasean', 4000);
  v = await ver();
  comprobar(v.invitados.every(enSuRincon), 'chaque invité se promène dans son coin de cour');
  const cerca = Math.min(...v.invitados.flatMap((a, i) => v.invitados.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.z - b.z))));
  comprobar(cerca > 0.6, `aucun invité n'en bouscule un autre (les deux plus proches sont à ${cerca.toFixed(2)} m)`);

  // Ligne 1 : deux erreurs (la bonne étiquette clignote), puis la bonne réponse en marchant jusqu'à l'invité
  const mala1 = await junto(false); await espera('v.errores === 1'); await foto('4_error', 300);
  comprobar(/No\. Leo otra vez\./.test(await texto()), `mauvais mot (« ${mala1} ») : ${await texto()}`);
  await espera('!v.pausa'); await p.keyboard.down('ArrowUp'); await p.waitForTimeout(2500); await p.keyboard.up('ArrowUp');
  v = await ver(); comprobar(v.errores === 1 && !v.pausa && v.ayuda === '', 'marcher encore vers l\'invité refusé ne répond pas une seconde fois ; pas encore d\'aide');
  const mala2 = await junto(false); await espera('v.errores === 2'); await espera('!v.pausa');
  v = await ver(); comprobar(mala2 !== mala1 && v.ayuda === 'mural' && v.escritas === 0 && v.sentados === 0, `deux erreurs : l'étiquette qui clignote est « ${v.ayuda} », rien n'est écrit, personne n'a pris place`);
  await foto('5_ayuda', 600);
  await junto(true, 2.2);
  v = await ver(); const q = v.invitados.find((i) => i.buena);
  comprobar(v.heroe.clip === 'Saluer' && q.modo === 'saludo' && Math.hypot(q.x - v.heroe.x, q.z - v.heroe.z) < 1.2, `en marchant, le héros est arrivé à ${Math.hypot(q.x - v.heroe.x, q.z - v.heroe.z).toFixed(2)} m de l'invité et le salue`);
  await foto('6_saludo', 200);
  await espera('v.escritas === 1'); await foto('7_la_linea_se_escribe', 1500);
  comprobar(await texto() === 'Es un mural de Diego Rivera.', 'phrase complète : ' + await texto());
  let antes = await tinta(); comprobar(antes > 2000, `la ligne est inscrite sur la plaque (${antes} points d'encre)`);
  v = await ver(); comprobar(v.sentados === 1 && v.invitados.filter((i) => i.modo === 'asiento' || i.modo === 'publico').length === 1, 'l\'invité salué va prendre place devant la fresque');

  // Lignes 2 à 5 : bonnes réponses du premier coup
  const FRASES = ['Rivera pintó este mural en 1923.', 'Está en un edificio público.', 'A la derecha, la maestra enseña a leer.', 'El mural cuenta la educación del pueblo.'];
  const MOTS = ['nació,pinta,pintó', 'Es,Está,Hay', 'enseña,pinta,protege', 'la educación,la guerra'];
  for (let i = 1; i < 5; i++) {
    await espera(`v.n === ${i} && !v.pausa`); v = await ver();
    comprobar(palabras(v).map((k) => k.palabra).sort().join() === MOTS[i - 1] && new Set(palabras(v).map((k) => k.col)).size === palabras(v).length, `ligne ${i + 1} : ${await texto()} | mots portés : ${palabras(v).map((k) => k.palabra).join(', ')}`);
    if (i === 1) await foto('8_el_publico_crece', 2500);
    if (i === 4) await foto('9_dos_palabras', 2500);
    await junto(true); await espera(`v.escritas === ${i + 1}`);
    if (i < 4) comprobar(await texto() === FRASES[i - 1], 'phrase complète : ' + await texto());
    const ahora = await tinta(); comprobar(ahora > antes + 1500, `ligne ${i + 1} inscrite (${ahora} points d'encre)`); antes = ahora;
  }
  // Fin : le cartel complet, puis la fête, puis l'écran final
  await espera("v.parte === 'fin'"); await foto('10_el_cartel_completo', 4000);
  comprobar(await texto() === '', 'cartel complet : aucun autre texte à l\'écran');
  await espera('v.maestra'); v = await ver();
  comprobar(v.invitados.every((i) => i.clip === 'Applaudissements_debout' && Math.abs(Math.hypot(i.x, i.z + 1.15) - 3.2) < 0.05), 'les huit invités sont devant la fresque et applaudissent');
  await p.waitForFunction(() => { const c = window.__patio.camara.position, F = window.__juego.nivel.vistas.FIESTA.pos; return Math.hypot(c.x - F[0], c.y - F[1], c.z - F[2]) < 0.03; }, null, { timeout: 400000 });
  await foto('11_la_fiesta', 1500);
  await p.waitForFunction(() => window.__juego.estado.pantalla === 'final', null, { timeout: 400000 });
  const fin = await p.evaluate(() => ({ cuentas: window.__juego.estado.cuentas, abiertos: window.__juego.estado.abiertos, texto: document.getElementById('pantalla').innerText.replace(/\s+/g, ' ').trim() }));
  comprobar(fin.cuentas[3] === 4 && fin.abiertos === 3, `niveau terminé : ${fin.cuentas[3]} réussites du premier coup sur 5 (attendu 4)`);
  comprobar(/¡Muy bien!/.test(fin.texto) && /¡Mural terminado!/i.test(fin.texto) && /Otra vez/i.test(fin.texto), 'écran final : ' + fin.texto);
  await foto('12_pantalla_final', 2500);
  const errores = await cerrar();
  console.log(fallos.length ? 'ÉCHECS\n' + fallos.join('\n') : 'niveau 4 : tout est conforme');
  process.exit(errores || fallos.length ? 1 : 0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
