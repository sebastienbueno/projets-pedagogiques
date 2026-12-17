// node essai.mjs <prefijo> — joue le niveau 1 de bout en bout et prend des captures
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright'); import { MODO, CONTEXTO, crearMando } from './mando.mjs';
const racine=path.resolve(import.meta.dirname,'../..'); const out=process.argv[2]; const heroe=process.argv[3]||'gaspar';
const MIME={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.ttf':'font/ttf','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const nav=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await nav.newPage(MODO?CONTEXTO:{viewport:{width:1024,height:640},hasTouch:true}); const mando=await crearMando(page); console.log('mode de commande :',mando.modo,JSON.stringify(page.viewportSize()));
let erreurs=0, octets=0; const ext=[]; const vus=new Set(); const poids={inicio:0,nivel1:0}; let fase='inicio';
page.on('console',m=>{if(m.type()==='error'){erreurs++;console.error('Console:',m.text())}}); page.on('pageerror',e=>{erreurs++;console.error('Erreur:',e.message)});
page.on('request',r=>{ if(!r.url().startsWith('http://depot/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:')) ext.push(r.url()); });
await page.route('http://depot/**',r=>{const f=path.join(racine,decodeURIComponent(new URL(r.request().url()).pathname)); if(fs.existsSync(f)){const b=fs.readFileSync(f); octets+=b.length; if(!vus.has(f)){vus.add(f); poids[fase]+=b.length;} r.fulfill({body:b,contentType:MIME[path.extname(f)]||'application/octet-stream'})} else {console.error('404',f); r.fulfill({status:404,body:''})}});
const foto=n=>page.screenshot({path:`${out}-${n}.png`}); const E=()=>page.evaluate('window.__nivel.estado()'); const dormir=ms=>page.waitForTimeout(ms);
const ir=(x,z)=>page.evaluate(([x,z])=>window.__nivel.ir(x,z),[x,z]);
await page.addInitScript(()=>{window.__sinIntro=true}); await page.goto('http://depot/reyes-magos-juego/index.html'); await page.waitForFunction('window.__listo===true'); await foto('01-titulo');
await mando.click('#jugar'); await page.waitForSelector('#heroes:not([hidden])',{timeout:120000}); await dormir(1500); await foto('02-heroes'); console.log('octets titre+héros',octets);
fase='nivel1'; await mando.click(`#heroes button[data-rey=${heroe}]`); await dormir(600); await foto('03-carton');
await page.waitForFunction('!!window.__nivel && document.querySelector("#carton").hidden',null,{timeout:180000}); await dormir(1200); await foto('04-inicio'); console.log('octets total après niveau 1',octets);
// clavier : le héros avance
let e0=await E(); await mando.down('ArrowUp'); await dormir(1500); await mando.up('ArrowUp'); let e1=await E();
console.log('clavier: déplacement', Math.hypot(e1.heroe.x-e0.heroe.x,e1.heroe.z-e0.heroe.z).toFixed(2),'m');
// tactile : palanca
const pal=await page.locator('#palanca').boundingBox(); const cx=pal.x+pal.width/2, cy=pal.y+pal.height/2;
await page.evaluate(([x,y])=>{const z=document.getElementById('palanca'); const ev=(t,x,y)=>z.dispatchEvent(new PointerEvent(t,{pointerId:7,pointerType:'touch',clientX:x,clientY:y,bubbles:true})); ev('pointerdown',x,y); ev('pointermove',x,y-50);},[cx,cy]);
await dormir(1500); let e2=await E(); await page.evaluate(()=>document.getElementById('palanca').dispatchEvent(new PointerEvent('pointerup',{pointerId:7,pointerType:'touch',bubbles:true})));
console.log('tactile: déplacement', Math.hypot(e2.heroe.x-e1.heroe.x,e2.heroe.z-e1.heroe.z).toFixed(2),'m'); await foto('05-marcha');
// Partie A : chaque Roi à son tour
const hasta=async(f,ms=90000)=>{try{await page.waitForFunction(f,null,{timeout:ms,polling:150})}catch(x){console.log('BLOQUÉ sur',f,JSON.stringify(await E())); await foto('bloque'); throw x}};
const IDS=['melchor','gaspar','baltasar']; let e=await E(); console.log('bouton Acción visible', await page.locator('#accion').isVisible());
for(let t=0;t<3;t++){
  await hasta(`window.__nivel.estado().turno===${t} && !window.__nivel.estado().cambiando && window.__nivel.estado().pausa<=0`); e=await E(); const rey=e.activo; await dormir(700); await foto('06-turno-'+t);
  if(t===1){ const malo=IDS.find(i=>i!==rey); for(let k=0;k<2;k++){ await ir(e.zonas[malo].x,e.zonas[malo].z); await page.waitForSelector('#aviso:not([hidden])'); if(k==0) await foto('07-error'); await ir(0,9); await dormir(2600);} e=await E(); console.log('aide affichée',e.reyes[rey].ayuda); await foto('08-ayuda'); }
  await ir(e.zonas[rey].x,e.zonas[rey].z); await hasta('window.__nivel.estado().pausa>0'); await dormir(700); await foto('09-exito-A-'+t);
}
await hasta('window.__nivel.estado().parte==="B" && !window.__nivel.estado().cambiando'); console.log('étoiles :', JSON.stringify((await page.locator('#contador').textContent()).trim()), '| classe', await page.locator('#contador').getAttribute('class'), '| visible', await page.locator('#contador').isVisible());  e=await E(); console.log('partie',e.parte,'primeras',e.primeras,'actif',e.activo); await dormir(700); await foto('11-parteB');
const orden=['melchor','baltasar','gaspar'];   // un camello cada vez: se maneja hasta la jaima de su Rey
for(const [i,c] of orden.entries()){
  await hasta(`window.__nivel.estado().indice===${i} && !window.__nivel.estado().cambiando && window.__nivel.estado().pausa<=0`); e=await E(); console.log('chameau dirigé',e.activo); await dormir(700); await foto('12-camello-'+i);
  if(i===0){ let a=await E(); await mando.down('ArrowUp'); await dormir(2500); await foto('13-camello-marcha'); await dormir(1500); await mando.up('ArrowUp'); let b=await E(); console.log('chameau au clavier', Math.hypot(b.heroe.x-a.heroe.x,b.heroe.z-a.heroe.z).toFixed(2),'m');
    const malo=orden[1]; for(let k=0;k<2;k++){ await ir(e.zonas[malo].x,e.zonas[malo].z); await page.waitForSelector('#aviso:not([hidden])'); if(k==0) await foto('13-error-camello'); await ir(0,9); await dormir(2600);} await foto('13-ayuda-camello'); }
  await ir(e.zonas[c].x,e.zonas[c].z); await hasta('window.__nivel.estado().pausa>0'); await dormir(700); await foto('14-exito-B-'+i);
}
await hasta('window.__nivel.estado().terminado'); await dormir(1500); await foto('15-final'); console.log('étoiles :', JSON.stringify((await page.locator('#contador').textContent()).trim()), '| classe', await page.locator('#contador').getAttribute('class'), '| visible', await page.locator('#contador').isVisible());  await dormir(5000); await foto('16-estrella'); e=await E(); console.log('fin',e.terminado,'primeras',e.primeras);
console.log('fps',await page.evaluate('window.__juego.fps()'),JSON.stringify(await page.evaluate('window.__juego.info()')));
await page.waitForFunction('document.querySelector("#carton-numero").textContent==="2" && !document.querySelector("#carton").hidden',null,{timeout:120000}); await dormir(600); await foto('17-carton-nivel2'); console.log('enchaînement vers le niveau 2 : oui');
console.log('sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")'));
console.log('erreurs console',erreurs,'requêtes externes',ext.length, ext.slice(0,3));
console.log('poids (fichiers distincts)',JSON.stringify(poids));
console.log('son :', JSON.stringify(await page.evaluate(() => { const e = window.__sonido.estado(); return { contexte: e.contexto, musique: e.musica, ambiance: e.ambiente, manquants: e.fallos, joues: e.sonados }; })));
await nav.close();
