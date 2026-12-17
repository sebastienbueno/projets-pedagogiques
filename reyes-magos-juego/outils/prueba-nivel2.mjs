// node prueba-nivel2.mjs <prefijo de capturas> [rey] — juega el nivel 2 entero en un navegador sin interfaz
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright'); import { MODO, CONTEXTO, crearMando } from './mando.mjs';
const racine=path.resolve(import.meta.dirname,'../..'); const out=process.argv[2]; const heroe=process.argv[3]||'melchor';
const MIME={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.ttf':'font/ttf','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const nav=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await nav.newPage(MODO?CONTEXTO:{viewport:{width:1024,height:640},hasTouch:true}); const mando=await crearMando(page); console.log('mode de commande :',mando.modo,JSON.stringify(page.viewportSize()));
let erreurs=0; const ext=[]; const vus=new Set(); let poids=0;
page.on('console',m=>{if(m.type()==='error'){erreurs++;console.error('Console:',m.text())}}); page.on('pageerror',e=>{erreurs++;console.error('Erreur:',e.message)});
page.on('request',r=>{ if(!/^(http:\/\/depot\/|blob:|data:)/.test(r.url())) ext.push(r.url()); });
await page.route('http://depot/**',r=>{const f=path.join(racine,decodeURIComponent(new URL(r.request().url()).pathname)); if(fs.existsSync(f)){const b=fs.readFileSync(f); if(!vus.has(f)){vus.add(f);poids+=b.length} r.fulfill({body:b,contentType:MIME[path.extname(f)]||'application/octet-stream'})} else {console.error('404',f); r.fulfill({status:404,body:''})}});
const foto=n=>page.screenshot({path:`${out}-${n}.png`}); const E=()=>page.evaluate('window.__nivel.estado()'); const dormir=ms=>page.waitForTimeout(ms);
const hasta=async(f,ms=120000)=>{try{await page.waitForFunction(f,null,{timeout:ms,polling:100})}catch(x){console.log('BLOQUÉ sur',f,JSON.stringify(await E())); await foto('bloque'); throw x}};
await page.addInitScript(h=>{ if(!localStorage.getItem('reyes-magos-juego')) localStorage.setItem('reyes-magos-juego',JSON.stringify({heroe:h,hechos:[true,false,false,false],primeras:[6,null,null,null]})); },heroe);
await page.goto('http://depot/reyes-magos-juego/index.html'); await page.waitForFunction('window.__listo===true'); await foto('01-menu'); const base=poids; poids=0;
await mando.click('#niveles button:nth-child(2)'); await dormir(700); await foto('02-carton');
await page.waitForFunction('!!window.__nivel && document.querySelector("#carton").hidden',null,{timeout:180000}); console.log('poids niveau 2 (octets)',poids,'; page et scripts',base);
const S=x=>page.evaluate(x); const sinDemo=()=>hasta('!window.__nivel.estado().demo',30000);
// 1) sans rien toucher, le chameau ne bouge pas
await hasta('window.__nivel.estado().modo==="paseo"'); await dormir(5000); let e=await E(); console.log('sans toucher : z =',e.z.toFixed(2),'(doit rester 0)'); await foto('03-inicio');
// 2) tronc : démonstration, puis bloqué sans saut, puis franchi en sautant
await mando.down('ArrowUp'); await hasta('window.__nivel.estado().demo',120000); await dormir(900); await foto('04-demo-tronco'); await sinDemo();
const t1=(await E()).troncos[0]; await S(`window.__nivel.poner(${t1+4})`); await hasta(`window.__nivel.estado().z-(${t1})<2.5 && window.__nivel.estado().vel===0`,60000); await dormir(2500); e=await E();
console.log('tronc sans saut : bloqué à',(e.z-t1).toFixed(2),'m du tronc, tronc toujours là :',e.troncos.includes(t1)); await foto('05-tronco-bloqueo');
await mando.press('Space'); await hasta(`window.__nivel.estado().z<(${t1-1})`,60000); console.log('tronc avec saut : franchi'); 
const tiposVistos={}; let n=0;
while(true){
  await hasta('window.__nivel.estado().modo!=="bien"'); e=await E();
  if(e.modo==='alba'||e.modo==='salida') break;
  if(e.modo==='paseo'){ await S(`window.__nivel.poner(${e.zPaseo+1})`); await hasta('window.__nivel.estado().modo==="corre"',60000); continue; }
  const clef=e.tipo+(e.sujeto?'-sujeto':''); const premier=!tiposVistos[clef]; tiposVistos[clef]=true; n++;
  if(e.demo){ await dormir(900); await foto('06-demo-'+e.tipo); await sinDemo(); }
  e=await E(); const bon=e.opciones.find(o=>o.forma===e.buena), faux=e.opciones.find(o=>o.forma!==e.buena);
  console.log(`scène ${e.numero+1} : ${clef}, ${e.opciones.length} choix [${e.opciones.map(o=>o.forma).join(' / ')}] → ${e.buena}`);
  if(premier){ await mando.up('ArrowUp'); const z0=e.z; await dormir(4000); const z1=(await E()).z; console.log('   sans toucher : avance de',(z0-z1).toFixed(2),'m, mode',(await E()).modo); await mando.down('ArrowUp'); await foto('07-'+clef); }
  const err0=(await E()).errores;
  if(e.tipo==='arcos'){
    if(premier){ await S(`window.__nivel.ir(${faux.desvio}); window.__nivel.poner(${e.zReto+5})`); await hasta(`window.__nivel.estado().errores===${err0+1}`,60000); await foto('08-error-'+clef); const f=await E(); console.log('   erreur : mode',f.mode??f.modo,', option marquée',f.opciones.find(o=>o.forma===faux.forma).fallado,', recule',f.rebote>0); await hasta('window.__nivel.estado().rebote<=0'); }
    await S(`window.__nivel.ir(${bon.desvio}); window.__nivel.poner(${e.zReto+5})`);
  } else if(e.tipo==='aros'){
    if(premier){ await S(`window.__nivel.ir(${bon.desvio}); window.__nivel.poner(${e.zReto+5})`); await hasta(`window.__nivel.estado().distancia<4 && window.__nivel.estado().vel===0`,60000); await dormir(2500); const f=await E(); console.log('   sans saut devant le bon anneau : bloqué, mode',f.modo,', distance',f.distancia.toFixed(2)); await foto('08-muro-'+clef);
      await S(`window.__nivel.ir(${faux.desvio}); window.__nivel.poner(${e.zReto+4})`); await mando.press('Space'); await hasta(`window.__nivel.estado().errores===${err0+1}`,60000); await foto('08-error-'+clef); console.log('   saut dans le mauvais anneau : erreur, mode',(await E()).modo); await hasta('window.__nivel.estado().rebote<=0 && window.__nivel.estado().salto===0'); }
    await S(`window.__nivel.ir(${bon.desvio}); window.__nivel.poner(${e.zReto+4})`); await mando.press('Space');
  } else {
    if(premier){ await S(`window.__nivel.ir(${faux.desvio})`); await hasta(`window.__nivel.estado().errores===${err0+1}`,120000); await foto('08-error-'+clef); console.log('   mauvais chameau : erreur, mode',(await E()).modo); await hasta('window.__nivel.estado().rebote<=0'); }
    await S(`window.__nivel.ir(${bon.desvio})`);
  }
  await hasta('window.__nivel.estado().modo==="bien" || window.__nivel.estado().modo==="alba"',120000); if(premier){ await dormir(500); await foto('09-bien-'+clef); }
}
await mando.up('ArrowUp'); e=await E(); console.log('étoiles :', JSON.stringify((await page.locator('#contador').textContent()).trim()), '| classe', await page.locator('#contador').getAttribute('class'), '| visible', await page.locator('#contador').isVisible()); console.log('scènes jouées',n,'; premières réponses justes',e.primeras,'/ 10 ; erreurs',e.errores); await dormir(4000); await foto('10-alba');
await page.waitForFunction('document.querySelector("#carton-numero").textContent==="3" && !document.querySelector("#carton").hidden',null,{timeout:300000}); console.log('enchaînement vers le niveau 3 : oui');
console.log('sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")'));
console.log('erreurs console',erreurs,'requêtes externes',ext.length);
console.log('son :', JSON.stringify(await page.evaluate(() => { const e = window.__sonido.estado(); return { contexte: e.contexto, musique: e.musica, ambiance: e.ambiente, manquants: e.fallos, joues: e.sonados }; })));
await nav.close();
