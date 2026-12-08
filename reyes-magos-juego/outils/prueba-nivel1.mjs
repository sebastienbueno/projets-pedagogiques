// node essai.mjs <prefijo> — joue le niveau 1 de bout en bout et prend des captures
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const racine=path.resolve(import.meta.dirname,'../..'); const out=process.argv[2]; const heroe=process.argv[3]||'gaspar';
const MIME={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.ttf':'font/ttf','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const nav=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await nav.newPage({viewport:{width:1024,height:640},hasTouch:true});
let erreurs=0, octets=0; const ext=[]; const vus=new Set(); const poids={inicio:0,nivel1:0}; let fase='inicio';
page.on('console',m=>{if(m.type()==='error'){erreurs++;console.error('Console:',m.text())}}); page.on('pageerror',e=>{erreurs++;console.error('Erreur:',e.message)});
page.on('request',r=>{ if(!r.url().startsWith('http://depot/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:')) ext.push(r.url()); });
await page.route('http://depot/**',r=>{const f=path.join(racine,decodeURIComponent(new URL(r.request().url()).pathname)); if(fs.existsSync(f)){const b=fs.readFileSync(f); octets+=b.length; if(!vus.has(f)){vus.add(f); poids[fase]+=b.length;} r.fulfill({body:b,contentType:MIME[path.extname(f)]||'application/octet-stream'})} else {console.error('404',f); r.fulfill({status:404,body:''})}});
const foto=n=>page.screenshot({path:`${out}-${n}.png`}); const E=()=>page.evaluate('window.__nivel.estado()'); const dormir=ms=>page.waitForTimeout(ms);
const ir=(x,z)=>page.evaluate(([x,z])=>window.__nivel.ir(x,z),[x,z]);
await page.goto('http://depot/reyes-magos-juego/index.html'); await page.waitForFunction('window.__listo===true'); await foto('01-titulo');
await page.click('#jugar'); await page.waitForSelector('#heroes:not([hidden])',{timeout:120000}); await dormir(1500); await foto('02-heroes'); console.log('octets titre+héros',octets);
fase='nivel1'; await page.click(`#heroes button[data-rey=${heroe}]`); await dormir(600); await foto('03-carton');
await page.waitForFunction('!!window.__nivel && document.querySelector("#carton").hidden',null,{timeout:180000}); await dormir(1200); await foto('04-inicio'); console.log('octets total après niveau 1',octets);
// clavier : le héros avance
let e0=await E(); await page.keyboard.down('ArrowUp'); await dormir(1500); await page.keyboard.up('ArrowUp'); let e1=await E();
console.log('clavier: déplacement', Math.hypot(e1.heroe.x-e0.heroe.x,e1.heroe.z-e0.heroe.z).toFixed(2),'m');
// tactile : palanca
const pal=await page.locator('#palanca').boundingBox(); const cx=pal.x+pal.width/2, cy=pal.y+pal.height/2;
await page.evaluate(([x,y])=>{const z=document.getElementById('palanca'); const ev=(t,x,y)=>z.dispatchEvent(new PointerEvent(t,{pointerId:7,pointerType:'touch',clientX:x,clientY:y,bubbles:true})); ev('pointerdown',x,y); ev('pointermove',x,y-50);},[cx,cy]);
await dormir(1500); let e2=await E(); await page.evaluate(()=>document.getElementById('palanca').dispatchEvent(new PointerEvent('pointerup',{pointerId:7,pointerType:'touch',bubbles:true})));
console.log('tactile: déplacement', Math.hypot(e2.heroe.x-e1.heroe.x,e2.heroe.z-e1.heroe.z).toFixed(2),'m'); await foto('05-marcha');
// Partie A
const hasta=async(f,ms=90000)=>{try{await page.waitForFunction(f,null,{timeout:ms,polling:150})}catch(x){console.log('BLOQUÉ sur',f,JSON.stringify(await E())); await foto('bloque'); throw x}};
const libre=()=>hasta('window.__nivel.estado().pausa<=0');
const otros=['melchor','gaspar','baltasar'].filter(r=>r!==heroe);
let e=await E(); await ir(e.reyes[otros[0]].x, e.reyes[otros[0]].z+1.5); await dormir(800); await foto('06-rey-cerca');
await page.tap('#accion'); await hasta(`window.__nivel.estado().seguidor==='${otros[0]}'`);
for(let k=0;k<2;k++){ const z=e.zonas[otros[1]]; await ir(z.x,z.z); await page.waitForSelector('#aviso:not([hidden])'); if(k==0) await foto('07-error'); await ir(0,10); await dormir(2500);}
e=await E(); console.log('aide affichée',e.reyes[otros[0]].ayuda); await foto('08-ayuda');
let z=e.zonas[otros[0]]; await ir(z.x,z.z); await hasta('window.__nivel.estado().pausa>0'); await dormir(600); await foto('09-exito-A'); await libre();
e=await E(); await ir(e.reyes[otros[1]].x, e.reyes[otros[1]].z+1.5); await dormir(600); await page.keyboard.press('Space'); await hasta(`window.__nivel.estado().seguidor==='${otros[1]}'`);
z=e.zonas[otros[1]]; await ir(z.x,z.z); await hasta('window.__nivel.estado().pausa>0'); await libre();
await ir(0,10); await dormir(600); z=e.zonas[heroe]; await ir(z.x,z.z); await hasta('window.__nivel.estado().pausa>0'); await dormir(500); await foto('10-heroe-jaima'); await hasta('window.__nivel.estado().parte==="B"');
e=await E(); console.log('partie',e.parte,'primeras',e.primeras); await dormir(500); await foto('11-parteB');
const orden=['melchor','baltasar','gaspar'];
for(const [i,c] of orden.entries()){
  e=await E();
  if(i===0){ const malo=orden[1]; await ir(e.camellos[malo].x,e.camellos[malo].z+2.2); await dormir(800); await page.tap('#accion'); await page.waitForSelector('#aviso:not([hidden])'); await foto('12-error-camello'); await dormir(2500); }
  await ir(e.camellos[c].x,e.camellos[c].z+2.2); await dormir(800); await foto('13-camello-'+i); await page.tap('#accion');
  if(c!==heroe){ await hasta(`window.__nivel.estado().seguidor==='${c}'`); await ir(0,12); await dormir(500); e=await E(); await ir(e.reyes[c].x+1.5,e.reyes[c].z+1.5); }
  await hasta('window.__nivel.estado().pausa>0'); await dormir(700); await foto('14-exito-B-'+i); if(i<2) await hasta(`window.__nivel.estado().indice===${i+1}`);
}
await hasta('window.__nivel.estado().terminado'); await dormir(1500); await foto('15-final'); await dormir(5000); await foto('16-estrella'); e=await E(); console.log('fin',e.terminado,'primeras',e.primeras);
console.log('fps',await page.evaluate('window.__juego.fps()'),JSON.stringify(await page.evaluate('window.__juego.info()')));
await page.waitForSelector('#menu:not([hidden])',{timeout:120000}); await dormir(1200); await foto('17-menu');
console.log('sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")'));
console.log('erreurs console',erreurs,'requêtes externes',ext.length, ext.slice(0,3));
console.log('poids (fichiers distincts)',JSON.stringify(poids));
await nav.close();
