// Joue le niveau 3 en entier : démonstration, parties A et B, erreurs et aides, fin ; prend les captures.
// Le geste du niveau : viser et lancer la peinture. La manette (ici les flèches) déplace la mire sur le mur, le héros court
// de lui-même pour rester face à elle ; le bouton Acción (ici Espace) lance la boule jusqu'à la mire.
// Partie A : les fresques sont ternies (un voile de poussière clair) ; chaque carte désigne une grande partie d'une fresque ; la
// peinture sur la bonne partie la nettoie.
// Partie B : le chantier, six objets différents espacés dans la cour, un verbe sur chacun ; on vise le bon objet, il sautille et le
// verbe se peint en grand sur le mur.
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
  const apuntar = (q) => p.evaluate(([x, y]) => window.__juego.nivel.apuntar(x, y), [q.x, q.y]);
  // La mire y va aux flèches du clavier
  const TECLAS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], baja = new Set();
  const teclas = async (quiero) => { for (const k of TECLAS) { if (quiero.has(k) && !baja.has(k)) { await p.keyboard.down(k); baja.add(k); } else if (!quiero.has(k) && baja.has(k)) { await p.keyboard.up(k); baja.delete(k); } } };
  const mover = async (q, enCamino) => {
    for (let i = 0; i < 1500; i++) {
      const v = await ver(), dx = q.x - v.mira.x, dy = q.y - v.mira.y;
      if (Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3) break;
      const s = new Set(); if (dx > 0.2) s.add('ArrowRight'); if (dx < -0.2) s.add('ArrowLeft'); if (dy > 0.2) s.add('ArrowUp'); if (dy < -0.2) s.add('ArrowDown');
      await teclas(s); if (i === 6 && enCamino) enCamino(await ver()); await p.waitForTimeout(40);
    }
    await teclas(new Set());
  };
  const lanzar = () => p.keyboard.press('Space');
  const DETALLES = { 'La maestra está a la derecha.': [0, 'derecha'], 'El soldado está a la izquierda.': [0, 'izquierda'], 'Los alumnos están en el centro.': [0, 'centro'],
    'Los campesinos* están al fondo.': [0, 'fondo'], 'El soldado está muerto.': [1, 'muerto'], 'rojo y negro': [1, 'rojo'] };

  await p.evaluate(() => window.__juego.ir.nivel(2));
  await espera('true');
  comprobar(await p.evaluate(() => window.__juego.lugar?.() === 'muro'), 'le niveau se joue devant le grand mur');
  comprobar(!(await visible('#mandos')), 'au début de la présentation : ni manette ni bouton');
  let v = await ver();
  comprobar(v.sucios.join() === 'true,true', 'les deux fresques sont ternies');
  await foto('1_presentacion', 2500);
  // la démonstration : les trois phrases, la mire qui passe d'un détail à l'autre, une boule qui nettoie un détail
  await dice('Leo la frase y busco el lugar en el mural\\.'); await espera('v.demo && v.marcos.some(Boolean)');
  comprobar(true, 'démonstration 1 : « Leo la frase y busco el lugar en el mural. », la mire encadre une partie de la fresque');
  await foto('2_demo_busco', 200);
  await dice('Muevo la palanca para apuntar\\. Lanzo la pintura con Acción\\.');
  comprobar(await visible('#mandos'), 'démonstration 2 : « Muevo la palanca para apuntar. Lanzo la pintura con Acción. », la manette apparaît');
  await espera('v.lanzados === 1'); await dice('La pintura limpia el mural\\.');
  await foto('3_demo_limpia', 900);
  v = await ver(); comprobar(v.limpias.join() === '0,1', 'démonstration 3 : « La pintura limpia el mural. », un détail d\'Orozco nettoyé');
  await espera("v.parte === 'a' && !v.pausa"); await asentar();
  await foto('4_parte_a_la_carta', 300);
  v = await ver();
  const vistas = new Set([v.carta]);
  // la carte « campesinos » porte sa glose en petit : « * paysans »
  const glosa = async (carta) => { if (/campesinos/.test(carta)) { const g = await p.evaluate(() => document.querySelector('#consigna .glosa')?.textContent); comprobar(g === '* paysans', 'la carte « campesinos » porte sa glose : ' + g); await foto('10_parte_a_glosa', 300); } };
  await glosa(v.carta);
  comprobar(await visible('#mandos') && await visible('#accion') && v.enMano, 'la manette et le bouton Acción sont là, le héros a la boule en main');
  comprobar(/APUNTO al lugar correcto\./.test(await texto()) && DETALLES[v.carta]?.join() === [v.bueno.i, v.bueno.zona].join(), `première carte et consigne : ${await texto()} (détail attendu : ${v.bueno.zona})`);
  const bandas = await p.evaluate(() => [...document.querySelectorAll('.rotulo.banda')].filter((r) => r.style.display !== 'none').map((r) => r.innerText.trim()));
  comprobar(bandas.length >= 1 && bandas.every((b) => /RIVERA|OROZCO/.test(b)), 'les bandeaux des peintres sont affichés : ' + bandas.join(' | '));

  // Sur le mur nu, entre les deux fresques : ce n'est pas une erreur, on relance
  await apuntar({ x: 0, y: 3.5 }); await p.waitForTimeout(300); v = await ver();
  comprobar(!v.blanco && !v.listo && !v.marcos.some(Boolean), 'sur le mur nu : rien à viser, aucun cadre');
  await lanzar(); await espera('v.lanzados === 2 && !v.pausa'); v = await ver();
  comprobar(v.errores === 0 && v.limpias.join() === '0,1' && v.enMano, 'boule lancée sur le mur nu : ni erreur ni nettoyage, une nouvelle boule en main');

  // Carte 1 : la mire, aux flèches, va jusqu'au bon détail ; le héros court pour suivre ; un cadre ocre l'entoure ; lancer
  let enCamino = null; const b1 = v.bueno;
  await mover(b1, (w) => { enCamino = w; });
  await p.waitForTimeout(500); v = await ver();
  comprobar(enCamino?.heroe.clip === 'Running', `le héros court pour suivre la mire (${enCamino?.heroe.clip})`);
  comprobar(v.blanco?.i === b1.i && v.blanco?.nombre === b1.zona && v.marcos[b1.i] === b1.zona && v.listo, `la mire est sur le détail « ${b1.zona} » : il est encadré, le bouton Acción le montre`);
  await asentar(); await foto('5_parte_a_apunto', 200);
  const limpiasAntes = v.limpias[b1.i];
  await lanzar(); await dice('¡Muy bien!');
  v = await ver(); comprobar(v.limpias[b1.i] === limpiasAntes + 1, 'la peinture touche le bon détail : il est nettoyé, « ¡Muy bien! »');
  await foto('6_parte_a_limpio', 300);
  await espera('v.n === 1 && !v.pausa'); v = await ver();

  // Carte 2 : deux fois un autre détail, puis l'aide (le bon détail clignote)
  vistas.add(v.carta); await glosa(v.carta);
  await apuntar(v.otro); await p.waitForTimeout(400); await asentar(); await foto('7_parte_a_apunto_otro', 200);
  await lanzar(); await dice('No\\. Leo otra vez\\.');
  await foto('8_parte_a_error', 300);
  await espera('v.errores === 1 && !v.pausa'); v = await ver();
  comprobar(!v.ayuda, 'une erreur : pas encore d\'aide');
  await lanzar(); await espera('v.errores === 2 && !v.pausa'); v = await ver();
  comprobar(v.ayuda?.i === v.bueno.i && v.ayuda?.nombre === v.bueno.zona, `deux erreurs : le cadre qui clignote est celui de « ${v.ayuda?.nombre} » (attendu ${v.bueno.zona})`);
  await apuntar({ x: 0, y: 3.5 }); await p.waitForTimeout(500); await foto('9_parte_a_ayuda', 0);
  const jugarCarta = async () => { const w = await ver(); await apuntar(w.bueno); await p.waitForTimeout(350); await lanzar(); };
  await jugarCarta(); await espera('v.n === 2 && !v.pausa'); v = await ver();
  comprobar(!v.ayuda, 'carte 3 : aide retirée');

  // Cartes 3 à 6 : bonnes réponses du premier coup
  for (let i = 2; i < 6; i++) {
    v = await ver(); vistas.add(v.carta); await glosa(v.carta);
    comprobar(DETALLES[v.carta]?.join() === [v.bueno.i, v.bueno.zona].join() && (await texto()).includes(v.carta), `carte ${i + 1} : « ${v.carta} » → ${v.bueno.zona}`);
    await jugarCarta();
    await espera(i < 5 ? `v.n === ${i + 1} && !v.pausa` : "v.parte !== 'a'");
  }
  comprobar(vistas.size === 6, `les six cartes sont passées, chacune une fois (${vistas.size})`);
  const cuentaA = await p.evaluate(() => window.__juego.estado.cuentas[2]);
  comprobar(cuentaA === 5, `réussites du premier coup en partie A : ${cuentaA} (attendu 5)`);
  await espera("v.sucios.join() === 'false,false'"); await asentar(); await foto('10_parte_a_restauradas', 300);
  comprobar(true, 'fin de la partie A : les deux fresques entières retrouvent leurs couleurs');

  // Partie B : le chantier, six objets
  await dice('Lanzo la pintura al verbo correcto\\.');
  comprobar(true, 'démonstration de la partie B : « Lanzo la pintura al verbo correcto. »');
  const FRASES = ['Orozco nació en 1883.', 'Orozco vivió la Revolución.', 'En 1926 Orozco pintó «La trinchera».', 'Rivera pintó «La maestra rural» en 1923.', 'Rivera nació en 1886.', 'Rivera vivió en México.'];
  const SEIS = 'nace,nació,pinta,pintó,vive,vivió';
  const alCubo = async (buena) => { const w = await ver(), k = w.cubos.find((c) => c.buena === buena); await apuntar(k.mira); await p.waitForTimeout(60); return k; };
  for (let i = 0; i < FRASES.length; i++) {
    await espera(`v.parte === 'b' && v.n === ${i} && !v.pausa`); v = await ver();
    if (i === 0) { await asentar(); await foto('11_parte_b_la_obra', 300); comprobar(/ELIJO el verbo correcto\./.test(await texto()), 'consigne de la partie B : ' + await texto()); }
    const rotulos = await p.evaluate(() => [...document.querySelectorAll('.rotulo:not(.banda)')].filter((r) => r.style.display !== 'none').map((r) => r.innerText.trim()));
    comprobar(v.cubos.map((k) => k.palabra).sort().join() === SEIS && v.cubos.filter((k) => k.buena).length === 1 && rotulos.length === 6,
      `phrase ${i + 1} : ${await texto()} | six objets : ${v.cubos.map((k) => k.palabra).join(', ')} (${rotulos.length} verbes visibles)`);
    if (i === 0) {   // six objets espacés, en profondeur
      const d = Math.min(...v.cubos.flatMap((a, j) => v.cubos.slice(j + 1).map((b) => Math.hypot(a.x - b.x, a.z - b.z)))), zs = v.cubos.map((k) => k.z);
      comprobar(d > 2 && Math.max(...zs) - Math.min(...zs) > 5, `les six objets sont espacés (${d.toFixed(1)} m au moins entre deux), sur ${(Math.max(...zs) - Math.min(...zs)).toFixed(1)} m de profondeur`);
    }
    if (i === 1) {
      // deux mauvais objets : « No. Leo otra vez. », puis le bouton « La regla »
      await alCubo(false); await lanzar(); await dice('No\\. Leo otra vez\\.'); await foto('14_parte_b_error', 300);
      await espera('v.errores === 1 && !v.pausa'); v = await ver(); comprobar(!v.regla, 'une erreur : pas encore d\'aide');
      await alCubo(false); await lanzar(); await espera('v.errores === 2 && !v.pausa'); v = await ver();
      comprobar(v.regla, 'deux erreurs : le bouton « La regla » est là');
      const n1 = v.lanzados;
      await p.click('[data-a=regla]', { noWaitAfter: true });
      const regla = await p.evaluate(() => document.querySelector('#regla')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
      comprobar(regla === '-AR: pintar → pintó · -ER, -IR: nacer, vivir → nació, vivió', 'la règle affichée : ' + regla);
      v = await ver(); comprobar(v.lanzados === n1 && !v.pausa && v.errores === 2, 'toucher le bouton « La regla » ne lance rien');
      await foto('15_parte_b_la_regla', 600);
    }
    if (i === 0) {   // à côté des objets : ni erreur ni réussite
      await apuntar({ x: 0, y: 3.8 }); await p.waitForTimeout(200); v = await ver();
      const n0 = v.lanzados; comprobar(!v.blanco && !v.listo, 'à côté des objets, rien à viser');
      await lanzar(); await espera(`v.lanzados === ${n0 + 1} && !v.pausa`); v = await ver();
      comprobar(v.errores === 0 && v.n === 0, 'boule lancée à côté des objets : ni erreur ni réussite');
    }
    const k = await alCubo(true); v = await ver();
    comprobar(v.blanco?.palabra === k.palabra && v.listo, `la mire est sur l'objet « ${k.palabra} »`);
    if (i === 0) { await asentar(); await foto('12_parte_b_apunto', 0); }
    await lanzar();
    await p.waitForFunction((f) => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() === f, FRASES[i], { timeout: 400000 });
    comprobar(true, 'le verbe se peint en grand sur le mur, la phrase complète : ' + FRASES[i]);
    if (i === 0 || i === 3) await foto(i === 0 ? '13_parte_b_frase_completa' : '16_parte_b_frase_de_rivera', 400);
  }
  comprobar(await p.evaluate(() => !document.querySelector('#regla')), 'la règle est retirée après la réussite');
  await dice('Rivera cuenta la educación, pero Orozco cuenta la guerra\\.');
  await asentar(); await foto('17_fin_del_nivel', 300);
  await p.waitForFunction(() => window.__juego.estado.pantalla === 'carton', null, { timeout: 400000 });
  const fin = await p.evaluate(() => ({ cuentas: window.__juego.estado.cuentas, abiertos: window.__juego.estado.abiertos, nivel: window.__juego.estado.nivel }));
  comprobar(fin.cuentas[2] === 10 && fin.abiertos === 3 && fin.nivel === 3, `niveau terminé : ${fin.cuentas[2]} réussites du premier coup sur 12 (attendu 10), niveau 4 ouvert, carton du niveau ${fin.nivel + 1}`);
  await foto('18_carton_nivel_4', 900);
  const errores = await cerrar();
  console.log(fallos.length ? 'ÉCHECS\n' + fallos.join('\n') : 'niveau 3 : tout est conforme');
  process.exit(errores || fallos.length ? 1 : 0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
