// Mode professeur, version en ligne (sans le dossier de Rivera) : l'enseignant choisit sur son appareil l'image de chaque
// fresque absente ; elle reste dans le navigateur et s'affiche ensuite, avec ou sans #profe.
// Le test utilise des mires unies (aucune œuvre) : ses captures peuvent aller dans le dépôt.
// Usage : node pruebas/obras_locales.cjs [dossier d'images réelles, pour un essai privé] [dossier des captures]
const { abrir } = require('./navegador.cjs'); const path = require('path'), fs = require('fs');
const REALES = process.argv[2] || null, DIR = process.argv[3] || path.join(__dirname, 'capturas/profe'); fs.mkdirSync(DIR, { recursive: true });
if (REALES && !process.argv[3]) { console.error('Avec des images réelles, donner un dossier de captures hors du dépôt.'); process.exit(1); }
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', ...a);
const fallos = [], comprobar = (ok, texto) => { log(ok ? 'ok  ' : 'ÉCHEC', texto); if (!ok) fallos.push(texto); };
const IDS = ['rivera_alfabetizacion', 'rivera_la_maestra_rural'];

(async () => {
  const s = await abrir({ ancho: 1600, alto: 1068, hash: '#profe&q=0' }), p = s.p;
  const pulsar = (sel) => p.click(sel, { noWaitAfter: true, timeout: 180000 });
  const pantalla = (n) => p.waitForFunction((n) => window.__juego.estado.pantalla === n, n, { timeout: 400000 });
  const foto = (n) => p.screenshot({ path: path.join(DIR, n + '.jpg'), quality: 82 });
  // Une mire : aplat et croix, rien qui ressemble à une œuvre
  const mira = (w, h, color) => p.evaluate(([w, h, color]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, w, h); g.strokeStyle = '#261D18'; g.lineWidth = w / 40;
    g.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9); g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, [w, h, color]).then((b) => Buffer.from(b, 'base64'));
  const archivo = async (id, w, h, color) => (REALES ? path.join(REALES, id + '.jpg') : { name: id + '.jpg', mimeType: 'image/jpeg', buffer: await mira(w, h, color) });

  comprobar(await p.evaluate(() => document.querySelector('[data-a=obras]')?.textContent) === 'Diego Rivera', 'profe, titre : bouton « Diego Rivera » (les fresques manquent dans les fichiers)');
  await pulsar('[data-a=obras]'); await pantalla('obras'); await p.waitForTimeout(1200);
  comprobar(await p.evaluate(() => document.querySelectorAll('.obra').length) === 2, 'écran des fresques : deux cartes');
  if (!REALES) await foto('6_obras_sin_imagen');

  // Une image trop grande (réduite à 800 px) puis une image déjà à la bonne taille (gardée telle quelle)
  await p.setInputFiles(`input[data-id="${IDS[1]}"]`, await archivo(IDS[1], 1600, 1600, '#D9962B'));
  await p.waitForFunction((id) => { try { return !!JSON.parse(localStorage.getItem('muralismo-juego-obras'))[id]; } catch (e) { return false; } }, IDS[1], { timeout: 120000 });
  await p.waitForTimeout(800);
  await p.setInputFiles(`input[data-id="${IDS[0]}"]`, await archivo(IDS[0], 497, 800, '#2C5C8A'));
  await p.waitForFunction((id) => { try { return !!JSON.parse(localStorage.getItem('muralismo-juego-obras'))[id]; } catch (e) { return false; } }, IDS[0], { timeout: 120000 });
  await p.waitForTimeout(1500);
  const medidas = await p.evaluate(async () => {
    const o = JSON.parse(localStorage.getItem('muralismo-juego-obras')), r = {};
    for (const [id, d] of Object.entries(o)) { const i = new Image(); i.src = d; await i.decode(); r[id] = [i.naturalWidth, i.naturalHeight]; }
    return r;
  });
  comprobar(Object.values(medidas).every(([w, h]) => Math.max(w, h) <= 800) && Object.keys(medidas).length === 2, 'images gardées sur l\'appareil, 800 px au plus : ' + JSON.stringify(medidas));
  comprobar(await p.evaluate(() => [...document.querySelectorAll('.obra i')].every((i) => i.style.backgroundImage.startsWith('url("data:'))), 'les deux cartes montrent l\'image choisie');
  await foto(REALES ? 'obras_elegidas' : '7_obras_elegidas');

  // Retour au titre (toucher à côté des cartes), puis niveau 2 : la fresque est sur le mur
  await p.mouse.click(40, 40); await pantalla('titulo');
  await p.evaluate(() => window.__juego.ir.nivel(1)); await p.waitForTimeout(6000);
  comprobar(await p.evaluate(() => !!window.__juego.nivel.murales[0].fresco), 'niveau 2 : la fresque choisie est sur le mur');
  await p.evaluate(() => { const m = window.__juego.nivel.murales[0]; m.abrir(Object.keys(m.piezas)); }); await p.waitForTimeout(2500);   // plaques tombées, pour la voir
  await foto(REALES ? 'nivel_2' : '8_nivel_2_con_imagen');

  // Rechargé sans #profe : l'image est toujours là, et rien du mode professeur n'apparaît
  await p.evaluate(() => { window.__viejo = true; });
  await p.goto(p.url().replace('#profe&q=0', '#q=0'));
  await p.waitForFunction(() => !window.__viejo && window.__juego?.listo, null, { timeout: 300000 });
  comprobar(await p.evaluate(() => !document.querySelector('[data-a=obras]') && !document.querySelector('[data-a=saltar]')), 'sans #profe : aucun bouton du mode professeur');
  await p.evaluate(() => window.__juego.ir.nivel(0)); await p.waitForTimeout(6000);
  comprobar(await p.evaluate(() => !!window.__juego.nivel.murales[0].fresco), 'sans #profe, niveau 1 : la fresque gardée sur l\'appareil s\'affiche');
  await p.evaluate(() => { window.__juego.nivel.saltar(); const m = window.__juego.nivel.murales[0]; m.abrir(Object.keys(m.piezas).slice(0, 6)); }); await p.waitForTimeout(2500);
  if (REALES) await foto('nivel_1');

  if (await s.cerrar()) fallos.push('erreurs de console');
  console.log(fallos.length ? 'ÉCHECS\n' + fallos.join('\n') : 'fresques choisies sur l\'appareil : tout est conforme');
  console.log('FIN', fallos.length ? 1 : 0); process.exit(fallos.length ? 1 : 0);
})().catch((e) => { console.error(e); console.log('FIN 1'); process.exit(1); });
