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
const tocar=async(que,enCartel=false)=>{const p=await page.evaluate(([q,c])=>window.__nivel.tocar(q,c),[que,enCartel]); await page.mouse.click(p.x,p.y);};
const pregunta=async n=>{ await hasta(`(()=>{const e=window.__nivel.estado(); return e.listo && !e.lanzando && !e.enVuelo && (${n}<0 || e.hechas===${n});})()`); return E(); };
const cotes=[]; const noter=e=>{ cotes.push(e.ladoBueno); if(e.lados[0]===e.lados[1]||!e.lados.includes('espana')||!e.lados.includes('francia')) console.log('PROBLÈME banderoles',JSON.stringify(e.lados)); if(e.lados[e.ladoBueno]!==e.buena) console.log('PROBLÈME côté',JSON.stringify(e)); };
await page.addInitScript(([h])=>{ if(!localStorage.getItem('reyes-magos-juego')) localStorage.setItem('reyes-magos-juego',JSON.stringify({heroe:h,hechos:[true,true,true,false],primeras:[6,9,7,null],totales:[6,10,7,null]})); },[heroe]);
await page.goto('http://depot/reyes-magos-juego/index.html'); await page.waitForFunction('window.__listo===true');
const avant=new Set(vus.keys());
await page.click('#niveles button:nth-child(4)'); await dormir(400);
await page.waitForFunction('!!window.__nivel && document.querySelector("#carton").hidden',null,{timeout:300000}); await dormir(1500); await foto('01-inicio');
let e=await E(); console.log('départ',JSON.stringify(e));
console.log('consigne :',await page.locator('#consigna').textContent(),'| phrase :',await page.locator('#frase').textContent(),'| Acción allumé',await page.evaluate('document.querySelector("#accion").classList.contains("posible")'));

// arrêt 0 : deux erreurs au doigt, l'aide clignote, puis bonne réponse en touchant la banderole
e=await pregunta(0); noter(e); await foto('02-parada0'); const frase0=e.frase;
for(let j=0;j<2;j++){ await pregunta(0); await tocar('mala'); await hasta(`window.__nivel.estado().errores===${j+1}`); if(!j){ console.log('« No. Leo otra vez. » affiché',await page.locator('#aviso').isVisible(),'| phrase toujours là',await page.locator('#frase').textContent()===frase0); await foto('03-error'); } }
e=await E(); console.log('après 2 erreurs : phrase à revoir',e.repaso,'| acquis',e.hechas); await dormir(600); await foto('04-ayuda');
await pregunta(0); await tocar('buena',true); await hasta('window.__nivel.estado().hechas===1'); await dormir(300); await foto('05-acierto'); e=await E();
console.log('arrêt 0 réussi au 3e lancer : premières',e.primeras,'| le bon groupe fête',JSON.stringify(e.festejan),'| phrase verte',await page.locator('#frase.bien').count()===1, '| la carroza repart, cap sur',e.meta.toFixed(1));

// arrêt 1 : clavier — la flèche choisit le côté, Espace lance
e=await pregunta(1); noter(e); console.log('avant de choisir : cible',e.elegido,'| Acción possible',await page.evaluate('document.querySelector("#accion").classList.contains("posible")'));
await page.keyboard.press('Space'); await dormir(600); console.log('Espace sans cible : lancer ?',(await E()).lanzando);
{ const t=e.ladoBueno?'ArrowRight':'ArrowLeft'; await page.keyboard.down(t); await hasta(`window.__nivel.estado().elegido===${e.ladoBueno}`); await page.keyboard.up(t); await foto('06-teclado'); }
await page.keyboard.press('Space'); await hasta('window.__nivel.estado().hechas===2'); e=await E(); console.log('arrêt 1 au clavier : premières',e.primeras);

// arrêt 2 : la carroza attend la réponse, sans chrono
e=await pregunta(2); noter(e); await hasta('(()=>{const e=window.__nivel.estado(); return Math.abs(e.z-e.meta)<0.01;})()'); await dormir(6000); e=await E();
console.log('arrêt 2 : la carroza attend à',e.z.toFixed(2),'(arrêt',e.meta.toFixed(2)+') | acquis',e.hechas,'| phrase',JSON.stringify(e.frase)); await foto('07-espera');
await tocar('buena'); await hasta('window.__nivel.estado().hechas===3');

// arrêts 3 à 7 : au doigt ; une seule erreur à l'arrêt 5
for(let k=3;k<8;k++){
  e=await pregunta(k); noter(e);
  if(k===5){ await tocar('mala',true); await hasta('window.__nivel.estado().errores===1'); await pregunta(k); }
  await tocar('buena',k%2===0); await hasta(`window.__nivel.estado().hechas===${k+1}`);
  if(k===4){ await dormir(300); await foto('08-calle'); }
  console.log('arrêt',k,'ok | groupes placés aux arrêts',JSON.stringify((await E()).conjuntos));
}
e=await E(); console.log('fin de la rue : partie',e.parte,'| premières',e.primeras,'/8 | phrases à revoir',e.repaso+(e.frase?1:0));
console.log('côté de la bonne réponse, arrêt par arrêt',cotes.join(''),'| trois fois de suite du même côté',/000|111/.test(cotes.join('')));

// la place : les phrases ratées reviennent
let vues=0;
for(;;){
  await hasta('(()=>{const e=window.__nivel.estado(); return e.terminado || e.alFinal || (e.listo && !e.lanzando && !e.enVuelo);})()'); e=await E(); if(e.terminado||e.alFinal) break;
  noter(e); vues++; console.log('place : phrase qui revient',JSON.stringify(e.frase),'→',e.buena,'| côtés',JSON.stringify(e.lados));
  if(vues===1){ await foto('09-plaza'); console.log('  la phrase ratée à l\'arrêt 0 revient',e.frase===frase0); await tocar('mala'); await hasta('window.__nivel.estado().errores===1'); await pregunta(-1); }
  const r=(await E()).repaso; await tocar('buena'); await hasta(`(()=>{const e=window.__nivel.estado(); return e.pausa>0 || e.terminado;})()`); await hasta('(()=>{const e=window.__nivel.estado(); return e.pausa<=0 || e.terminado;})()');
  if((await E()).repaso>r) console.log('PROBLÈME : une phrase de la place est remise en file');
}
console.log('phrases revues sur la place',vues,'(attendu 2)');
await hasta('window.__nivel.estado().terminado'); e=await E(); console.log('fin, premières',e.primeras,'/8 | carroza à',e.z.toFixed(1)); await dormir(4000); await foto('10-lluvia');
console.log('fps (logiciel)',await page.evaluate('window.__juego.fps()'),JSON.stringify(await page.evaluate('window.__juego.info()')));
await page.evaluate('window.__nivel.avanzar(7)'); await page.waitForSelector('#final:not([hidden])',{timeout:120000}); await dormir(800); await foto('11-final');
console.log('écran final',await page.locator('#final h1').textContent(),'|',(await page.locator('#resultados li').allTextContents()).join(' ; '),'|',await page.locator('#otra-vez').textContent());
console.log('sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")'));
await page.click('#otra-vez'); await page.waitForSelector('#heroes:not([hidden])',{timeout:120000}); console.log('Jugar otra vez → choix du héros : oui');
console.log('erreurs console',erreurs,'requêtes externes',ext.length, ext.slice(0,3));
let poids=0; for(const [f,n] of vus) if(!avant.has(f)) poids+=n; console.log('poids des fichiers propres au niveau 4',(poids/1e6).toFixed(1),'Mo');
await nav.close();
