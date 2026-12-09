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
let n=0, fautes=0, vues=[], tipos={}, fallos=0, fotos={};
const tecla=async k=>{ await page.keyboard.down(k); await dormir(120); await page.keyboard.up(k); };
// tronçon libre du début : saut au bouton tactile, puis choc volontaire contre un rocher
await hasta('window.__nivel.estado().modo==="paseo"'); await dormir(800); await foto('03-paseo'); await page.tap('#accion'); await hasta('window.__nivel.estado().salto>0.3',20000); console.log('saut au bouton Acción : oui');
{ const e=await E(); const r=e.rocas.filter(r=>r.z<e.z-6).sort((a,b)=>b.z-a.z)[0]; await hasta('window.__nivel.estado().salto===0'); await page.evaluate(x=>window.__nivel.ir(x),r.x);
  await hasta('window.__nivel.estado().tropiezo>0',90000); const f=await E(); console.log('choc contre un rocher : ralentit à',f.vel.toFixed(1),'m/s'); }
let troncosVus=false;
while(true){
  await hasta('window.__nivel.estado().modo!=="bien" && window.__nivel.estado().modo!=="mal"'); let e=await E();
  if(e.modo==='alba'||e.modo==='salida') break;
  if(e.modo==='paseo'){
    if(!troncosVus && e.troncos.length===2){ troncosVus=true; await page.evaluate('window.__nivel.ir(0)');
      const [t1,t2]=e.troncos; await page.waitForFunction(t=>window.__nivel.estado().z-t<5,t1,{timeout:120000,polling:30}); await page.keyboard.press('Space'); await dormir(300); await foto('03c-tronco');
      await page.waitForFunction(t=>window.__nivel.estado().z<t-1,t1,{timeout:60000,polling:50}); let f=await E(); console.log('tronc sauté sans trébucher :',f.tropiezo<=0);
      await page.waitForFunction(t=>window.__nivel.estado().z<t-0.5,t2,{timeout:120000,polling:50}); f=await E(); console.log('tronc non sauté : trébuche :',f.tropiezo>0,'; étoiles',f.recogidas); }
    await page.evaluate('window.__nivel.acercar()'); await hasta('window.__nivel.estado().modo!=="paseo"'); continue; }
  n++; vues.push(e.actual); tipos[e.tipo]=(tipos[e.tipo]||0)+1;
  const bonne=e.opciones.find(o=>o.forma===e.buena), faute=(n===1||n===3), forme=faute?e.opciones.find(o=>o.forma!==e.buena).forma:e.buena;
  const cible=()=>E().then(x=>x.opciones.find(o=>o.forma===forme));
  if(!fotos[e.tipo]){ await dormir(1200); await foto('04-'+e.tipo+'-lejos'); }
  if(e.tipo==='caravana'){
    await page.evaluate('window.__nivel.acercar(7)'); await dormir(600); if(!fotos[e.tipo]) await foto('05-caravana-cerca');
    for(let k=0;k<400;k++){ const c=await cible(); await page.evaluate(d=>window.__nivel.ir(d),c.desvio); const x=await E(); if(x.modo!=='corre') break; if(x.distancia>5) await page.evaluate('window.__nivel.acercar(4)'); await dormir(80); }
  } else {
    await page.evaluate(d=>window.__nivel.ir(d),(await cible()).desvio);
    if(e.tipo==='arcos' && n===2){ await page.evaluate('window.__nivel.ir(0)'); const c=await cible(); const k=c.desvio>1?'ArrowRight':c.desvio<-1?'ArrowLeft':null;   // au clavier, pour de vrai
      if(k){ await page.keyboard.down(k); await page.waitForFunction(d=>Math.abs(window.__nivel.estado().desvio-d)<1.2,c.desvio,{timeout:60000,polling:30}); await page.keyboard.up(k); } console.log('changement de voie au clavier :',k||'(arche du milieu)'); }
    for(let essai=0;essai<6;essai++){
      await page.evaluate('window.__nivel.acercar(14)'); await hasta('window.__nivel.estado().distancia<10 || window.__nivel.estado().modo!=="corre"'); if(!fotos[e.tipo]){ await foto('05-'+e.tipo+'-cerca'); fotos[e.tipo]=1; }
      if(e.tipo==='aros'){ if(essai===0 && !fallos){ fallos=1; await hasta('window.__nivel.estado().distancia>30 || window.__nivel.estado().modo!=="corre"'); console.log('anneaux sans sauter : pas de réponse, ils reviennent plus loin :',(await E()).modo==='corre'); continue; }
        await page.waitForFunction('window.__nivel.estado().distancia<4.3 || window.__nivel.estado().modo!=="corre"',null,{timeout:60000,polling:20}); await page.keyboard.press('Space'); await dormir(250); if(fotos.aros===1){ await foto('05b-aros-salto'); fotos.aros=2; } }
      await hasta('window.__nivel.estado().modo!=="corre" || window.__nivel.estado().distancia>30'); if((await E()).modo!=='corre') break;
    }
  }
  fotos[e.tipo]=fotos[e.tipo]||1; e=await E(); await dormir(500);
  if(faute){ fautes++; await foto('06-error-'+fautes); if(e.modo!=='mal') console.log('ERREUR attendue non comptée'); } else { if(e.modo!=='bien') console.log('RÉUSSITE attendue non comptée',e.tipo,JSON.stringify(e)); if(n===2) await foto('07-acierto'); }
  if(fautes===2 && faute){ console.log('bouton La regla visible',await page.locator('#regla').isVisible()); await page.tap('#regla'); await dormir(600); await foto('08-regla'); const a=await E(); await dormir(1500); const b=await E(); console.log('pause pendant le tableau',a.z===b.z); await page.tap('#tabla'); }
}
console.log('épreuves',JSON.stringify(tipos));
let e=await E(); console.log('items joués',n,'ordre',vues.join(','),'erreurs',e.errores,'primeras',e.primeras,'étoiles',e.recogidas);
await dormir(6000); await foto('09-amanecer'); console.log('fps',await page.evaluate('window.__juego.fps()'),JSON.stringify(await page.evaluate('window.__juego.info()')));
await page.waitForSelector('#menu:not([hidden])',{timeout:180000}); await dormir(1000); await foto('10-menu');
console.log('sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")')); console.log('erreurs console',erreurs,'requêtes externes',ext.length);
await nav.close();
