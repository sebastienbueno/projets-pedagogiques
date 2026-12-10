// node outils/prueba-nivel4.mjs <prefijo> [rey] — joue le niveau 4 de bout en bout jusqu'à l'écran final
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const racine=path.resolve(import.meta.dirname,'../..'); const out=process.argv[2]; const heroe=process.argv[3]||'baltasar';
const MIME={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.ttf':'font/ttf','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const nav=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await nav.newPage({viewport:{width:1024,height:640},hasTouch:true});
let erreurs=0; const ext=[]; const vus=new Map();
page.on('console',m=>{if(m.type()==='error'){erreurs++;console.error('Console:',m.text())}}); page.on('pageerror',e=>{erreurs++;console.error('Erreur:',e.message)});
page.on('request',r=>{ if(!/^(http:\/\/depot\/|blob:|data:)/.test(r.url())) ext.push(r.url()); });
await page.route('http://depot/**',r=>{const f=path.join(racine,decodeURIComponent(new URL(r.request().url()).pathname)); if(fs.existsSync(f)){const b=fs.readFileSync(f); vus.set(f,b.length); r.fulfill({body:b,contentType:MIME[path.extname(f)]||'application/octet-stream'})} else {console.error('404',f); r.fulfill({status:404,body:''})}});
const foto=n=>page.screenshot({path:`${out}-${n}.png`}); const E=()=>page.evaluate('window.__nivel.estado()'); const dormir=ms=>page.waitForTimeout(ms);
const hasta=async(f,ms=240000)=>{try{await page.waitForFunction(f,null,{timeout:ms,polling:100})}catch(x){console.log('BLOQUÉ sur',f,JSON.stringify(await E())); await foto('bloque'); throw x}};
const tocar=async i=>{const p=await page.evaluate(i=>window.__nivel.tocar(i),i); await page.mouse.click(p.x,p.y);};
await page.addInitScript(([h])=>{ if(!localStorage.getItem('reyes-magos-juego')) localStorage.setItem('reyes-magos-juego',JSON.stringify({heroe:h,hechos:[true,true,true,false],primeras:[6,9,7,null],totales:[6,10,7,null]})); },[heroe]);
await page.goto('http://depot/reyes-magos-juego/index.html'); await page.waitForFunction('window.__listo===true'); console.log('panneau profe visible sans #profe',await page.locator('#profe').isVisible());
const avant=new Set(vus.keys());
await page.click('#niveles button:nth-child(4)'); await dormir(400); await foto('01-carton');
await page.waitForFunction('!!window.__nivel && document.querySelector("#carton").hidden',null,{timeout:300000}); await dormir(2500); await foto('02-inicio');
let e=await E(); console.log('départ',JSON.stringify(e));
// clavier : Espace lance vers l'enfant choisi ; flèche droite change de cible
await page.keyboard.press('Space'); await hasta('window.__nivel.estado().dados===1'); await dormir(300); await foto('03-primer-nino'); e=await E(); console.log('clavier: enfants touchés',e.dados,'animation',e.anim);
await hasta('!window.__nivel.estado().lanzando'); const a=(await E()).elegido; await page.keyboard.down('ArrowLeft'); await dormir(900); await page.keyboard.up('ArrowLeft'); console.log('changement de cible au clavier',a,'→',(await E()).elegido);
// tactile / souris : toucher chaque enfant visible
for(let n=1;n<10;){ e=await E(); const i=e.visibles.find(k=>!e.ninos[k]); if(i===undefined||e.lanzando){ await dormir(300); continue; } await tocar(i); await hasta(`window.__nivel.estado().dados===${n+1}`); n++; if(n===5) await foto('04-ninos'); }
console.log('dix enfants touchés'); await foto('05-diez');
await hasta('window.__nivel.estado().parte==="B"'); await dormir(1500); await foto('06-parteB');
for(let k=0;k<8;k++){
  await hasta(`window.__nivel.estado().indice===${k} && window.__nivel.estado().pausa<=0 && !window.__nivel.estado().lanzando`); e=await E();
  if(k===0){ const malo=e.buena==='espana'?1:0; for(let j=0;j<2;j++){ await hasta('!window.__nivel.estado().lanzando'); await tocar(malo); await hasta(`window.__nivel.estado().errores===${j+1}`); if(!j) await foto('07-error'); } await dormir(800); await foto('08-ayuda'); await hasta('!window.__nivel.estado().lanzando'); }
  if(k===3){ { const t=e.buena==='espana'?'ArrowLeft':'ArrowRight'; await page.keyboard.down(t); await dormir(900); await page.keyboard.up(t); } await page.keyboard.press('Space'); } else await tocar(e.buena==='espana'?0:1);
  await hasta('window.__nivel.estado().pausa>0'); if(k===1) await foto('09-acierto');
}
await hasta('window.__nivel.estado().terminado'); e=await E(); console.log('fin, primeras',e.primeras,'/8'); await dormir(4000); await foto('10-lluvia');
console.log('fps (logiciel)',await page.evaluate('window.__juego.fps()'),JSON.stringify(await page.evaluate('window.__juego.info()')));
await page.evaluate('window.__nivel.avanzar(7)'); await page.waitForSelector('#final:not([hidden])',{timeout:120000}); await dormir(800); await foto('11-final');
console.log('écran final',await page.locator('#final h1').textContent(),'|',(await page.locator('#resultados li').allTextContents()).join(' ; '),'|',await page.locator('#otra-vez').textContent());
console.log('sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")'));
await page.click('#otra-vez'); await page.waitForSelector('#heroes:not([hidden])',{timeout:120000}); console.log('Jugar otra vez → choix du héros : oui');
console.log('erreurs console',erreurs,'requêtes externes',ext.length, ext.slice(0,3));
let poids=0; for(const [f,n] of vus) if(!avant.has(f)) poids+=n; console.log('poids des fichiers propres au niveau 4',(poids/1e6).toFixed(1),'Mo');
await nav.close();
