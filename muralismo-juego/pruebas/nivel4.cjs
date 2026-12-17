// Joue le niveau 4 en entier (l'ouverture, la démonstration, les cinq lignes du cartel, erreurs et aide, fin) jusqu'à l'écran
// final, et prend les captures. Le geste du niveau : le projecteur. La nuit, la manette (ici les flèches) promène un faisceau sur
// le mur ; les mots n'y sont visibles que dans la lumière ; garder la lumière sur le bon mot l'inscrit sur le cartel.
// Ni bouton Acción ni objet à porter.
// Usage : node pruebas/nivel4.cjs [dossier] [con-rivera]   (« con-rivera » : contrôle privé, jamais dans le dépôt)
const path = require('path'), fs = require('fs');
const { abrir } = require('./navegador.cjs');
const SALIDA = process.argv[2] || path.join(__dirname, 'capturas', 'etapa7'), conRivera = process.argv[3] === 'con-rivera';
fs.mkdirSync(SALIDA, { recursive: true });
(async () => {
  const { p, cerrar } = await abrir({ conRivera });
  const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', ...a);
  const fallos = [], comprobar = (ok, texto) => { log(ok ? 'ok   ' : 'ÉCHEC', texto); if (!ok) fallos.push(texto); };
  const foto = async (n, ms = 1200) => { await p.waitForTimeout(ms); await p.screenshot({ path: path.join(SALIDA, n + '.jpg'), quality: 88 }); log('capture', n); };
  const ver = () => p.evaluate(() => window.__juego.nivel.ver());
  const espera = (f, ms = 400000) => p.waitForFunction(new Function(`const v = window.__juego.nivel?.ver?.(); return v && (${f});`), null, { timeout: ms });
  const texto = () => p.evaluate(() => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
  const dice = (r) => p.waitForFunction((r) => new RegExp(r).test(document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ') || ''), r, { timeout: 400000 });
  // l'encre sur la feuille du cartel : nombre de points qui ne sont plus de la couleur du papier (hors cadre)
  const tinta = () => p.evaluate(() => { const h = window.__juego.nivel.hoja, d = h.getContext('2d').getImageData(20, 20, h.width - 40, h.height - 40).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200) n++; return n; });
  const apuntar = (q) => p.evaluate(([x, y]) => window.__juego.nivel.apuntar(x, y), [q.x, q.y]);
  // Le faisceau y va aux flèches du clavier
  const TECLAS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], baja = new Set();
  const teclas = async (quiero) => { for (const k of TECLAS) { if (quiero.has(k) && !baja.has(k)) { await p.keyboard.down(k); baja.add(k); } else if (!quiero.has(k) && baja.has(k)) { await p.keyboard.up(k); baja.delete(k); } } };
  const mover = async (q, hasta = () => false) => {
    for (let i = 0; i < 1500; i++) {
      const v = await ver(), dx = q.x - v.foco.x, dy = q.y - v.foco.y;
      if (hasta(v) || (Math.abs(dx) < 0.2 && Math.abs(dy) < 0.2)) break;
      const s = new Set(); if (dx > 0.15) s.add('ArrowRight'); if (dx < -0.15) s.add('ArrowLeft'); if (dy > 0.15) s.add('ArrowUp'); if (dy < -0.15) s.add('ArrowDown');
      await teclas(s); await p.waitForTimeout(40);
    }
    await teclas(new Set());
  };

  await p.evaluate(() => window.__juego.ir.nivel(3));
  comprobar(await p.evaluate(() => getComputedStyle(document.getElementById('accion')).display) === 'none', 'le bouton Acción n\'est pas affiché');
  comprobar(await p.evaluate(() => window.__juego.lugar?.() === 'muro'), 'le niveau se joue devant le grand mur');
  await dice('Hoy es la inauguración\\. Presento el mural restaurado al público\\.');
  comprobar(true, 'ouverture : « Hoy es la inauguración. Presento el mural restaurado al público. »');
  let v = await ver();
  comprobar(v.invitados.length === 8 && new Set(v.invitados.map((q) => q.alto)).size === 8 && await p.evaluate(() => window.__juego.nivel.trajes()) === 8, 'huit invités tous différents : huit tailles, huit tenues');
  await foto('1_la_apertura', 2500);
  await espera('v.oscuro > 0.5'); await foto('2_cae_la_noche', 1500);
  await espera('v.demo');
  v = await ver();
  comprobar(v.oscuro === 1 && v.invitados.every((q) => q.llegado) && Math.hypot(v.heroe.x - 3.75, v.heroe.z + 2.7) < 0.1, 'la nuit est tombée, le public est à sa place, l\'héroïne au pupitre');
  comprobar(!v.maestra, 'la maîtresse n\'est pas là pendant l\'exercice');
  await dice('Muevo el foco con la palanca\\. Ilumino la palabra correcta\\.');
  comprobar(true, 'démonstration : « Muevo el foco con la palanca. Ilumino la palabra correcta. »');
  await foto('3_demostracion', 2500);
  await espera("v.parte === 'a' && !v.pausa"); v = await ver();
  comprobar(/Es un ____ de Diego Rivera\. ?PRESENTO el mural\. ELIJO la palabra correcta\./.test(await texto()) && v.palabras.map((q) => q.palabra).sort().join() === 'cuadro,libro,mural', `ligne 1 : ${await texto()} | mots sur le mur : ${v.palabras.map((q) => q.palabra).join(', ')}`);
  const vacia = await tinta(); comprobar(v.escritas === 0 && vacia === 0, `la plaque du pupitre est vide (${vacia} point d'encre)`);
  comprobar(v.foco.r > 1, `le faisceau est allumé (rayon ${v.foco.r.toFixed(2)} m)`);
  await foto('4_linea_1', 1500);

  // Ligne 1, aux flèches. Un mauvais mot : « No. Leo otra vez. » ; y rester ne répond pas deux fois
  const malo = v.palabras.find((q) => !q.buena);
  await mover(malo, (w) => w.errores === 1 || w.progreso > 0.3);
  await espera('v.errores === 1'); await foto('5_error', 300);
  comprobar(/No\. Leo otra vez\./.test(await texto()), `mauvais mot (« ${malo.palabra} ») : ${await texto()}`);
  await espera('!v.pausa'); await p.waitForTimeout(2500); v = await ver();
  comprobar(v.errores === 1 && !v.pausa && v.ayuda === '' && v.escritas === 0, 'la lumière restée sur le mot refusé ne répond pas une seconde fois ; pas encore d\'aide');
  // le faisceau quitte le mot et y revient : seconde erreur, le bon mot apparaît et clignote
  await apuntar({ x: -5.9, y: 6.3 }); await p.waitForTimeout(400); await apuntar(malo);
  await espera('v.errores === 2 && !v.pausa'); v = await ver();
  comprobar(v.ayuda === 'mural' && v.escritas === 0, `deux erreurs : le mot qui clignote est « ${v.ayuda} », rien n'est écrit`);
  await apuntar({ x: -5.9, y: 6.3 }); await foto('6_ayuda', 700);
  // le bon mot, aux flèches : l'arc se remplit, le public applaudit, la ligne s'inscrit
  const bueno = v.palabras.find((q) => q.buena);
  await mover(bueno, (w) => w.progreso > 0.4); v = await ver();
  comprobar(v.progreso > 0, `la lumière sur « ${bueno.palabra} » : le bord du faisceau se remplit (${(v.progreso * 100).toFixed(0)} %)`);
  await foto('7_ilumino', 0);
  await dice('Es un mural de Diego Rivera\\.'); v = await ver();
  comprobar(v.invitados.every((q) => q.clip === 'Applaudissements_debout'), 'phrase complète : « Es un mural de Diego Rivera. », le public applaudit');
  await foto('8_aplausos', 200);
  await espera('v.escritas === 1'); await foto('9_la_linea_se_escribe', 1500);
  let antes = await tinta(); comprobar(antes > 2000, `la ligne est inscrite sur la plaque (${antes} points d'encre)`);

  // Lignes 2 à 5 : bonnes réponses du premier coup
  const FRASES = ['Rivera pintó este mural en 1923.', 'Está en un edificio público.', 'A la derecha, la maestra enseña a leer.', 'El mural cuenta la educación del pueblo.'];
  const MOTS = ['nació,pinta,pintó', 'Es,Está,Hay', 'enseña,pinta,protege', 'la educación,la guerra'];
  for (let i = 1; i < 5; i++) {
    await espera(`v.n === ${i} && !v.pausa`); v = await ver();
    comprobar(v.palabras.map((k) => k.palabra).sort().join() === MOTS[i - 1], `ligne ${i + 1} : ${await texto()} | mots sur le mur : ${v.palabras.map((k) => k.palabra).join(', ')}`);
    if (i === 4) await foto('10_dos_palabras', 1500);
    await apuntar(v.palabras.find((k) => k.buena));
    await p.waitForFunction((f) => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() === f, FRASES[i - 1], { timeout: 400000 });
    comprobar(true, 'phrase complète : ' + FRASES[i - 1]);
    await espera(`v.escritas === ${i + 1}`);
    let ahora = await tinta(); for (let k = 0; k < 60 && ahora <= antes + 1500; k++) { await p.waitForTimeout(500); ahora = await tinta(); }   // la ligne s'écrit de gauche à droite
    comprobar(ahora > antes + 1500, `ligne ${i + 1} inscrite (${ahora} points d'encre)`); antes = ahora;
  }
  // Fin : la lumière revient, le cartel complet, puis la fête, puis l'écran final
  await espera("v.parte === 'fin'"); await foto('11_el_cartel_completo', 4000);
  comprobar(await texto() === '', 'cartel complet : aucun autre texte à l\'écran');
  await espera('v.maestra'); v = await ver();
  comprobar(v.oscuro === 0 && v.invitados.every((i) => i.clip === 'Applaudissements_debout'), 'la lumière est revenue ; les huit invités applaudissent');
  await p.waitForFunction(() => { const c = window.__patio.camara.position, F = window.__juego.nivel.vistas.FIESTA.pos; return Math.hypot(c.x - F[0], c.y - F[1], c.z - F[2]) < 0.03; }, null, { timeout: 400000 });
  await foto('12_la_fiesta', 1500);
  await p.waitForFunction(() => window.__juego.estado.pantalla === 'final', null, { timeout: 400000 });
  const fin = await p.evaluate(() => ({ cuentas: window.__juego.estado.cuentas, abiertos: window.__juego.estado.abiertos, texto: document.getElementById('pantalla').innerText.replace(/\s+/g, ' ').trim() }));
  comprobar(fin.cuentas[3] === 4 && fin.abiertos === 3, `niveau terminé : ${fin.cuentas[3]} réussites du premier coup sur 5 (attendu 4)`);
  comprobar(/¡Muy bien!/.test(fin.texto) && /¡Mural terminado!/i.test(fin.texto) && /Otra vez/i.test(fin.texto), 'écran final : ' + fin.texto);
  await foto('13_pantalla_final', 2500);
  const errores = await cerrar();
  console.log(fallos.length ? 'ÉCHECS\n' + fallos.join('\n') : 'niveau 4 : tout est conforme');
  process.exit(errores || fallos.length ? 1 : 0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
