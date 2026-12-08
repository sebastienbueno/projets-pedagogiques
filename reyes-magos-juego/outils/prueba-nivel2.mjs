// node prueba-nivel2.mjs <prefijo de capturas> [rey] — juega el nivel 2 entero en un navegador sin interfaz
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const racine=path.resolve(import.meta.dirname,'../..'); const out=process.argv[2]; const heroe=process.argv[3]||'melchor';
const MIME={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.ttf':'font/ttf','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const nav=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await nav.newPage({viewport:{width:1024,height:640},hasTouch:true});
let erreurs=0; const ext=[]; const vus=new Set(); let poids=0;
page.on('console',m=>{if(m.type()==='error'){erreurs++;console.error('Console:',m.text())}}); page.on('pageerror',e=>{erreurs++;console.error('Erreur:',e.message)});
page.on('request',r=>{ if(!/^(http:\/\/depot\/|blob:|data:)/.test(r.url())) ext.push(r.url()); });
await page.route('http://depot/**',r=>{const f=path.join(racine,decodeURIComponent(new URL(r.request().url()).pathname)); if(fs.existsSync(f)){const b=fs.readFileSync(f); if(!vus.has(f)){vus.add(f);poids+=b.length} r.fulfill({body:b,contentType:MIME[path.extname(f)]||'application/octet-stream'})} else {console.error('404',f); r.fulfill({status:404,body:''})}});
const foto=n=>page.screenshot({path:`${out}-${n}.png`}); const E=()=>page.evaluate('window.__nivel.estado()'); const dormir=ms=>page.waitForTimeout(ms);
const hasta=async(f,ms=120000)=>{try{await page.waitForFunction(f,null,{timeout:ms,polling:100})}catch(x){console.log('BLOQUÉ sur',f,JSON.stringify(await E())); await foto('bloque'); throw x}};
await page.addInitScript(h=>{ if(!localStorage.getItem('reyes-magos-juego')) localStorage.setItem('reyes-magos-juego',JSON.stringify({heroe:h,hechos:[true,false,false,false],primeras:[6,null,null,null]})); },heroe);
await page.goto('http://depot/reyes-magos-juego/index.html'); await page.waitForFunction('window.__listo===true'); await foto('01-menu'); const base=poids; poids=0;
await page.click('#niveles button:nth-child(2)'); await dormir(700); await foto('02-carton');
await page.waitForFunction('!!window.__nivel && document.querySelector("#carton").hidden',null,{timeout:180000}); console.log('poids niveau 2 (octets)',poids,'; page et scripts',base);
let n=0, fautes=0, vues=[];
// saut (bouton tactile) puis choc volontaire contre un rocher
await hasta('window.__nivel.estado().modo==="corre"'); await page.tap('#accion'); await hasta('window.__nivel.estado().salto>0.3',20000); console.log('saut au bouton Acción : oui');
{ const e=await E(); const r=e.rocas.filter(r=>r.z<e.z-6).sort((a,b)=>b.z-a.z)[0]; await hasta('window.__nivel.estado().salto===0'); await page.evaluate(x=>window.__nivel.ir(x),r.x);
  await hasta('window.__nivel.estado().tropiezo>0',90000); const f=await E(); await dormir(400); await foto('03b-roca'); console.log('choc contre un rocher : ralentit à',f.vel.toFixed(1),'m/s, étoiles',f.recogidas); }
while(true){
  await hasta('["corre","alba","salida"].includes(window.__nivel.estado().modo)'); let e=await E(); if(e.modo!=='corre') break;
  n++; vues.push(e.actual); if(n===1){ await dormir(1500); await foto('03-frase'); console.log('distance aux arches après le test du rocher',e.distancia.toFixed(1),'m ; à l\'apparition : 78 m, soit 7,4 s à la vitesse maximale (10,5 m/s)'); }
  const bonne=e.arcos.find(a=>a.forma===e.buena), mauvaise=e.arcos.find(a=>a.forma!==e.buena);
  const faute=(n===1||n===3); const cible=faute?mauvaise:bonne;
  if(n===2){ // au clavier, pour de vrai
    const tecla=cible.desvio>e.desvio+1?'ArrowRight':cible.desvio<e.desvio-1?'ArrowLeft':null;
    if(tecla){ await page.keyboard.down(tecla); await page.waitForFunction(x=>Math.abs(window.__nivel.estado().desvio-x)<1.2,cible.desvio,{timeout:60000,polling:50}); await page.keyboard.up(tecla); }
    e=await E(); console.log('clavier: écart',e.desvio.toFixed(1),'cible',cible.desvio);
  } else await page.evaluate(x=>window.__nivel.ir(x,true),cible.x);
  await page.evaluate('window.__nivel.acercar()'); await hasta('window.__nivel.estado().distancia<9'); if(n===2) await foto('04-arcos');
  await hasta('["bien","mal"].includes(window.__nivel.estado().modo)'); e=await E(); await dormir(500);
  if(faute){ fautes++; await foto('05-error-'+fautes); if(e.modo!=='mal') console.log('ERREUR attendue non comptée'); } else if(n===2) await foto('06-acierto');
  if(fautes===2 && faute){ console.log('bouton La regla visible',await page.locator('#regla').isVisible()); await page.tap('#regla'); await dormir(600); await foto('07-regla'); const a=await E(); await dormir(1500); const b=await E(); console.log('pause pendant le tableau',a.distancia===b.distancia); await page.tap('#tabla'); }
  await hasta(`window.__nivel.estado().modo!=='${e.modo}' || window.__nivel.estado().actual!==${e.actual}`);
}
let e=await E(); console.log('items joués',n,'ordre',vues.join(','),'erreurs',e.errores,'primeras',e.primeras,'étoiles',e.recogidas);
await dormir(6000); await foto('08-amanecer'); console.log('fps',await page.evaluate('window.__juego.fps()'),JSON.stringify(await page.evaluate('window.__juego.info()')));
await page.waitForSelector('#menu:not([hidden])',{timeout:180000}); await dormir(1000); await foto('09-menu');
console.log('sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")')); console.log('erreurs console',erreurs,'requêtes externes',ext.length);
await nav.close();
