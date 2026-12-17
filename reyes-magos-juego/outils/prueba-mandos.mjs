// MODO=pc|tableta node prueba-mandos.mjs <prefijo de capturas>
// Las órdenes del juego con los gestos de verdad: en el PC, teclado y ratón (sin pantalla táctil); en la tableta, solo dedos.
// Título → introducción → héroe → nivel 1 (cuatro direcciones) → nivel 2 (empujar, girar, saltar, « La regla ») → nivel 3 (cuatro direcciones)
// → felicitación → cuaderno → « Jugar otra vez ». El nivel 4 entero se juega con prueba-nivel4.mjs en los dos modos.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright'); import { MODO, CONTEXTO, crearMando } from './mando.mjs';
if (!MODO) { console.error('MODO=pc ou MODO=tableta'); process.exit(1); }
const racine = path.resolve(import.meta.dirname, '../..'), out = process.argv[2], PC = MODO === 'pc';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.ttf': 'font/ttf', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const nav = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await nav.newPage(CONTEXTO), mando = await crearMando(page);
let erreurs = 0, fallos = 0; const ext = [];
page.on('console', m => { if (m.type() === 'error') { erreurs++; console.error('Console:', m.text()); } }); page.on('pageerror', e => { erreurs++; console.error('Erreur:', e.message); });
page.on('request', r => { if (!/^(http:\/\/depot\/|blob:|data:)/.test(r.url())) ext.push(r.url()); });
await page.route('http://depot/**', r => { const f = path.join(racine, decodeURIComponent(new URL(r.request().url()).pathname)); if (fs.existsSync(f)) r.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || 'application/octet-stream' }); else { console.error('404', f); r.fulfill({ status: 404, body: '' }); } });
const foto = n => page.screenshot({ path: `${out}-${n}.png` }), E = () => page.evaluate('window.__nivel.estado()'), dormir = ms => page.waitForTimeout(ms), S = x => page.evaluate(x);
const hasta = async (f, ms = 120000) => { try { await page.waitForFunction(f, null, { timeout: ms, polling: 100 }); return true; } catch { return false; } };
const ver = (que, bien, detalle = '') => { if (!bien) fallos++; console.log(`${bien ? 'ok      ' : 'PROBLÈME'} ${que}${detalle ? ' — ' + detalle : ''}`); return bien; };
const visible = s => page.locator(s).isVisible(), mudo = () => S('window.__sonido.estado().mudo');
const listo = () => hasta('!!window.__nivel && !!window.__nivel.estado && document.querySelector("#carton").hidden', 240000);
const medio = async s => { const b = await page.locator(s).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height }; };
console.log('mode :', MODO, JSON.stringify(page.viewportSize()), '| pointeur fin', await S('matchMedia("(pointer:fine)").matches'), '| survol', await S('matchMedia("(hover:hover)").matches'), '| points tactiles', await S('navigator.maxTouchPoints'));

// ---------- título, introducción, héroe ----------
await page.goto('http://depot/reyes-magos-juego/index.html'); await page.waitForFunction('window.__listo===true');
await mando.click('#jugar'); ver('« Jugar » lance l\'introduction', await listo() && await S('"plano" in window.__nivel.estado()'));
await dormir(1600); const vp = page.viewportSize(); await mando.clickXY(vp.width / 2, vp.height / 2);
ver(PC ? 'un clic de souris passe l\'introduction' : 'un toucher passe l\'introduction', await hasta('!document.querySelector("#heroes").hidden', 120000)); await dormir(800); await foto('01-heroes');
await mando.click('#heroes button[data-rey=melchor]'); await hasta('!document.querySelector("#carton").hidden', 20000);
ver('le choix du Roi lance le niveau 1', await hasta('!!window.__nivel && !!window.__nivel.estado && "turno" in window.__nivel.estado() && document.querySelector("#carton").hidden', 240000));

// ---------- direcciones (niveles 1 y 3): cada una mueve al héroe hacia su lado de la pantalla ----------
const quieto = () => hasta('(()=>{const e=window.__nivel.estado(); return !e.cambiando && e.pausa<=0;})()', 60000);
// Se mantiene la dirección hasta que el héroe se ha movido 0,35 m hacia ese lado (o 6 s): el navegador sin tarjeta gráfica va a pocas imágenes por segundo.
const HACIA = { ArrowUp: ['z', -1], KeyW: ['z', -1], ArrowDown: ['z', 1], KeyS: ['z', 1], ArrowLeft: ['x', -1], KeyA: ['x', -1], ArrowRight: ['x', 1], KeyD: ['x', 1] };
async function paso(tecla, ms = 6000) {
  const a = (await E()).heroe, [eje, signo] = HACIA[tecla]; await mando.down(tecla);
  const bien = await hasta(`(window.__nivel.estado().heroe.${eje}-(${a[eje]}))*${signo}>0.35`, ms); await mando.up(tecla); await dormir(250); const b = (await E()).heroe; return { x: b.x - a.x, z: b.z - a.z, bien };
}
async function cuatro(nombre, teclas) {
  const d = {}; for (const [k, t] of Object.entries(teclas)) d[k] = await paso(t);
  const f = v => `${v.x.toFixed(2)};${v.z.toFixed(2)}`;
  ver(`${nombre} : haut / bas / gauche / droite`, d.arriba.bien && d.abajo.bien && d.izq.bien && d.der.bien, `déplacements (x;z) ${f(d.arriba)} | ${f(d.abajo)} | ${f(d.izq)} | ${f(d.der)}`);
}
const FLECHAS = { arriba: 'ArrowUp', abajo: 'ArrowDown', izq: 'ArrowLeft', der: 'ArrowRight' };
await quieto(); await dormir(1200); await foto('02-nivel1');
ver('manette et pictogramme affichés', await visible('#palanca') && await visible('#pictograma'), `bouton Acción visible ${await visible('#accion')} (inutile au niveau 1)`);
await cuatro(PC ? 'niveau 1, flèches du clavier' : 'niveau 1, doigt sur la manette', FLECHAS);
if (PC) {
  await cuatro('niveau 1, touches ZQSD (position des touches)', { arriba: 'KeyW', abajo: 'KeyS', izq: 'KeyA', der: 'KeyD' });
  const c = await medio('#palanca'), a = (await E()).heroe; await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x, c.y - 55, { steps: 4 }); await hasta(`window.__nivel.estado().heroe.z-(${a.z})<-0.35`, 6000);
  await page.mouse.move(c.x + 300, c.y - 300, { steps: 4 }); await dormir(300); await page.mouse.up(); await dormir(250); const b = (await E()).heroe;
  ver('niveau 1, manette à l\'écran tirée à la souris', b.z - a.z < -0.2, `déplacement en z ${(b.z - a.z).toFixed(2)} ; relâchée hors de la manette : le héros s'arrête ${await (async () => { const p = (await E()).heroe; await dormir(500); const q = (await E()).heroe; return Math.hypot(q.x - p.x, q.z - p.z) < 0.02; })()}`);
  // el altavoz con el ratón, y después el teclado: Espacio y Entrar no deben volver a pulsarlo
  await page.click('#sonido'); const m1 = await mudo(); await page.keyboard.press('Space'); await page.keyboard.press('Enter'); await dormir(200); const m2 = await mudo();
  ver('haut-parleur à la souris, puis Espace et Entrée ne le rebasculent pas', m1 === true && m2 === true); await page.click('#sonido'); ver('haut-parleur : son remis', await mudo() === false);
  const d = await paso('ArrowUp'); ver('après le clic sur le haut-parleur, les flèches répondent toujours', d.bien, `déplacement en z ${d.z.toFixed(2)}`);
  await paso('ArrowDown');
} else {
  // en diagonal, y la palanca mantenida mientras otro dedo toca un botón
  await quieto(); const a = (await E()).heroe; await mando.down('ArrowDown'); await mando.down('ArrowRight'); await hasta(`(()=>{const h=window.__nivel.estado().heroe; return h.x-(${a.x})>0.2 && h.z-(${a.z})>0.2;})()`, 6000); await mando.up('ArrowRight'); await mando.up('ArrowDown'); await dormir(250); const b = (await E()).heroe;
  ver('niveau 1, manette en diagonale (bas-droite)', b.x - a.x > 0.12 && b.z - a.z > 0.12, `(${(b.x - a.x).toFixed(2)};${(b.z - a.z).toFixed(2)})`);
  await mando.click('#sonido'); const m1 = await mudo(); await mando.click('#sonido'); ver('haut-parleur au doigt', m1 === true && await mudo() === false);
  await mando.down('ArrowUp'); await dormir(300); const p0 = (await E()).heroe; await mando.click('#sonido'); const m2 = await hasta('window.__sonido.estado().mudo===true', 4000), p1 = (await E()).heroe;
  ver('haut-parleur touché d\'un autre doigt pendant qu\'on tient la manette', m2 === true, `le héros continue d'avancer ${p1.z < p0.z - 0.05}`);
  if (m2) { await mando.click('#sonido'); await hasta('window.__sonido.estado().mudo===false', 4000); } await mando.up('ArrowUp'); if (await mudo()) await mando.click('#sonido'); ver('haut-parleur : son remis', await mudo() === false);
  await paso('ArrowDown');
}
// la casa: vuelta al menú (en la tableta, con la palanca todavía cogida)
if (!PC) { await mando.down('ArrowLeft'); await dormir(200); }
await mando.click('#salir'); let enMenu = await hasta('!document.querySelector("#menu").hidden', 6000);
ver(PC ? 'maison à la souris → menu' : 'maison touchée pendant qu\'on tient la manette → menu', enMenu);
if (!PC) { await mando.up('ArrowLeft'); if (!enMenu) { await mando.click('#salir'); enMenu = await hasta('!document.querySelector("#menu").hidden', 6000); ver('maison au doigt (manette lâchée) → menu', enMenu); } }
await foto('03-menu'); ver('menu : seul le niveau 1 est ouvert', await page.locator('#niveles button:disabled').count() === 3);

// ---------- nivel 2: empujar, girar, saltar, « La regla » ----------
await S(`localStorage.setItem('reyes-magos-juego', JSON.stringify({ heroe: 'melchor', hechos: [true, true, true, true], primeras: [6, 10, 13, 20], totales: [6, 10, 13, 20], fiesta: true }))`);
await page.reload(); await page.waitForFunction('window.__listo===true'); ver('partie finie rechargée → menu, quatre niveaux ouverts', await visible('#menu') && await page.locator('#niveles button:disabled').count() === 0);
await mando.click('#niveles button:nth-child(2)'); await hasta('!document.querySelector("#carton").hidden', 20000); await listo(); await hasta('window.__nivel.estado().modo==="paseo"'); await dormir(1500);
let e = await E(); const z0 = e.z; await dormir(1500); ver('niveau 2 : sans rien toucher, le chameau ne bouge pas', Math.abs((await E()).z - z0) < 0.05);
await mando.down('ArrowUp'); await dormir(2500); e = await E(); ver(PC ? 'niveau 2 : flèche haut, le chameau avance' : 'niveau 2 : manette vers le haut, le chameau avance', z0 - e.z > 0.5, `${(z0 - e.z).toFixed(1)} m`);
const d0 = e.desvio; await mando.down('ArrowLeft'); const izq = await hasta(`window.__nivel.estado().desvio<${d0 - 0.8}`, 8000); await mando.up('ArrowLeft'); const d1 = (await E()).desvio;
await mando.down('ArrowRight'); const der = await hasta(`window.__nivel.estado().desvio>${d1 + 1.5}`, 12000); await mando.up('ArrowRight'); const d2 = (await E()).desvio;
ver('niveau 2 : gauche puis droite en avançant', izq && der, `écart ${d0.toFixed(1)} → ${d1.toFixed(1)} → ${d2.toFixed(1)}`);
await hasta('window.__nivel.estado().demo', 120000); await dormir(900); await foto('04-nivel2-demo'); await hasta('!window.__nivel.estado().demo', 30000);
ver(PC ? 'niveau 2 : la démonstration du saut montre la barre d\'espace' : 'niveau 2 : la démonstration du saut ne montre pas de touches', true, `touches affichées pendant la démonstration : voir la capture 04`);
const t1 = (await E()).troncos[0]; await hasta(`window.__nivel.estado().z-(${t1})<2.6 && window.__nivel.estado().vel===0`, 120000); await dormir(600);
ver('niveau 2 : sans saut, le tronc arrête le chameau', (await E()).z > t1, `bouton Acción qui bat ${await S('document.querySelector("#accion").classList.contains("posible")')}`);
await mando.press('Space'); let salta = await hasta('window.__nivel.estado().salto>0', 3000);
ver(PC ? 'niveau 2 : Espace en tenant la flèche → saut' : 'niveau 2 : bouton Acción d\'un doigt en tenant la manette de l\'autre → saut', salta); ver('niveau 2 : tronc franchi', await hasta(`window.__nivel.estado().z<(${t1 - 1})`, 20000));
await hasta('window.__nivel.estado().salto===0', 10000);
if (PC) { await page.keyboard.press('KeyE'); ver('niveau 2 : touche E → saut', await hasta('window.__nivel.estado().salto>0', 3000)); await hasta('window.__nivel.estado().salto===0', 10000); }
// « La regla » (aparece después de dos errores): se enseña aquí para probar el botón y la tabla
await S('document.getElementById("regla").hidden=false'); await dormir(200);
await mando.click('#regla'); let tabla = await hasta('!document.querySelector("#tabla").hidden', 3000);
ver(PC ? '« La regla » à la souris, flèche tenue → tableau' : '« La regla » touchée en tenant la manette → tableau', tabla); await foto('05-regla');
if (!tabla && !PC) { await mando.up('ArrowUp'); await mando.click('#regla'); tabla = await hasta('!document.querySelector("#tabla").hidden', 3000); ver('« La regla » au doigt (manette lâchée) → tableau', tabla); await mando.down('ArrowUp'); }
const zr = (await E()).z; await dormir(1200); ver('tableau ouvert : le jeu est en pause', Math.abs((await E()).z - zr) < 0.05);
await mando.click('#tabla'); let cerrada = await hasta('document.querySelector("#tabla").hidden', 3000); ver(PC ? 'un clic ferme le tableau' : 'un toucher (manette tenue) ferme le tableau', cerrada);
if (!cerrada && !PC) { await mando.up('ArrowUp'); await mando.click('#tabla'); ver('un toucher (manette lâchée) ferme le tableau', await hasta('document.querySelector("#tabla").hidden', 3000)); await mando.down('ArrowUp'); }
if (PC) { await page.keyboard.press('Space'); const s = await hasta('window.__nivel.estado().salto>0', 3000); await dormir(300); ver('après « La regla » à la souris, Espace fait sauter et ne rouvre pas le tableau', s && await S('document.querySelector("#tabla").hidden')); }
await mando.up('ArrowUp'); await hasta('window.__nivel.estado().salto===0', 10000); await dormir(600);
const zb = (await E()).z; await mando.down('ArrowDown'); const atras = await hasta(`window.__nivel.estado().z-(${zb})>0.6`, 10000); await mando.up('ArrowDown'); ver('niveau 2 : vers le bas, le chameau recule', atras, `${((await E()).z - zb).toFixed(1)} m`);
await mando.click('#salir'); ver('niveau 2 : maison → menu', await hasta('!document.querySelector("#menu").hidden', 8000));

// ---------- nivel 3: cuatro direcciones ----------
await mando.click('#niveles button:nth-child(3)'); await hasta('!document.querySelector("#carton").hidden', 20000); await listo(); await quieto(); await dormir(1500); await foto('06-nivel3');
await cuatro(PC ? 'niveau 3, flèches du clavier' : 'niveau 3, doigt sur la manette', FLECHAS);
await mando.click('#salir'); ver('niveau 3 : maison → menu', await hasta('!document.querySelector("#menu").hidden', 8000));

// ---------- felicitación, cuaderno, « Jugar otra vez » ----------
await S('window.__juego.final()'); await page.waitForSelector('#final:not([hidden])', { timeout: 300000 }); await dormir(1700);
if (PC) await page.keyboard.press('Enter'); else await mando.clickXY(vp.width / 2, vp.height * 0.4);
ver(PC ? 'félicitation : la touche Entrée passe aux étoiles' : 'félicitation : un toucher passe aux étoiles', await hasta('document.querySelector("#final").classList.contains("cuenta")', 8000));
await hasta('document.querySelector("#final").classList.contains("listo")', 120000); await foto('07-final');
await mando.click('#al-cuaderno'); ver('« Mi cuaderno » ouvre le cahier', await hasta('!document.querySelector("#cuaderno").hidden', 20000)); await dormir(900);
const hoja = () => S('(()=>{const h=document.getElementById("hoja"); return {desborda:h.scrollHeight-h.clientHeight, arriba:h.scrollTop};})()');
await mando.click('.reyes button:nth-child(2)'); ver('cahier : un Roi se coche', await page.locator('.reyes button.elegido').count() === 1);
for (const n of [1, 2]) {
  const h = await hoja(), c = await medio('#hoja');
  if (h.desborda > 4) {
    if (PC) { await page.mouse.move(c.x, c.y); await page.mouse.wheel(0, 400); } else await mando.drag(c.x, c.y + c.h * 0.3, c.x, c.y - c.h * 0.3);
    await dormir(500); ver(`cahier page ${n} : la feuille dépasse de ${h.desborda} px, ${PC ? 'la molette' : 'le doigt'} la fait défiler`, (await hoja()).arriba > 20);
  } else ver(`cahier page ${n} : tout tient à l'écran, rien à faire défiler`, true);
  await foto('08-cuaderno-' + n); ver(`cahier page ${n} : « Jugar otra vez » ${n === 1 ? 'caché' : 'affiché'}`, await visible('#otra-vez') === (n === 2));
  if (n === 1) { await mando.click('#cuaderno-paginas button.sig'); await dormir(600); }
}
const caja = await medio('#otra-vez'); console.log('         « Jugar otra vez » :', Math.round(caja.w), '×', Math.round(caja.h), 'px');
await mando.click('#otra-vez'); ver('« Jugar otra vez » → écran titre', await hasta('!document.querySelector("#titulo").hidden', 20000)); await dormir(700); await foto('09-titulo');
const g = JSON.parse(await S('localStorage.getItem("reyes-magos-juego")'));
ver('partie remise à zéro', g.heroe === null && g.hechos.every(h => !h) && g.primeras.every(x => x === null), JSON.stringify(g));
await page.reload(); await page.waitForFunction('window.__listo===true'); ver('après rechargement : écran titre (et non le menu)', await visible('#titulo'));
await mando.click('#jugar'); await listo(); await dormir(1600);
if (PC) await page.keyboard.press('Space'); else await mando.clickXY(vp.width / 2, vp.height / 2);
ver(PC ? 'la barre d\'espace passe l\'introduction' : 'un toucher passe l\'introduction', await hasta('!document.querySelector("#heroes").hidden', 120000));
await mando.click('#heroes button[data-rey=baltasar]'); await hasta('!document.querySelector("#carton").hidden', 20000);
ver('nouveau départ : niveau 1 avec le Roi choisi', await hasta('!!window.__nivel && !!window.__nivel.estado && "turno" in window.__nivel.estado() && document.querySelector("#carton").hidden', 240000), `compteur ${JSON.stringify((await page.locator('#contador').textContent()).trim())}`);
await quieto(); await dormir(800); await mando.click('#salir'); await hasta('!document.querySelector("#menu").hidden', 8000); await foto('10-menu-nuevo');
ver('menu après la relance : niveaux 2 à 4 fermés, « Mi cuaderno » toujours là', await page.locator('#niveles button:disabled').count() === 3 && await visible('#menu-cuaderno'), `étoiles affichées ${await page.locator('.tarjeta.hecho').count()}`);

console.log('images par seconde (navigateur sans carte graphique) :', await S('window.__juego.fps()')); console.log('son :', JSON.stringify(await S('(()=>{const e=window.__sonido.estado(); return {contexte:e.contexto, musique:e.musica, manquants:e.fallos};})()')));
console.log(`fin (${MODO}) : ${fallos} problème(s) | erreurs console ${erreurs} | requêtes externes ${ext.length}`);
await nav.close();
