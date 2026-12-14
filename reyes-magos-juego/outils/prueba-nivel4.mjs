// node outils/prueba-nivel4.mjs <prefijo> [rey] [bc] — joue le niveau 4 de bout en bout jusqu'à l'écran final ; « bc » saute la partie A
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

const soloBC=process.argv[4]==='bc';
if(soloBC){ await hasta('window.__nivel.estado().listo'); await page.evaluate('window.__nivel.ir("arcos")'); } else {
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
e=await E(); console.log('fin de la rue : premières',e.primeras,'/8 | phrases à revoir',e.repaso+(e.frase?1:0));
console.log('côté de la bonne réponse, arrêt par arrêt',cotes.join(''),'| trois fois de suite du même côté',/000|111/.test(cotes.join('')));

// la place : les phrases ratées reviennent
let vues=0;
for(;;){
  await hasta('(()=>{const e=window.__nivel.estado(); return e.parte!=="calle" || (e.listo && !e.lanzando && !e.enVuelo);})()'); e=await E(); if(e.parte!=='calle') break;
  noter(e); vues++; console.log('bout de la rue : phrase qui revient',JSON.stringify(e.frase),'→',e.buena,'| côtés',JSON.stringify(e.lados));
  if(vues===1){ await foto('09-plaza'); console.log('  la phrase ratée à l\'arrêt 0 revient',e.frase===frase0); await tocar('mala'); await hasta('window.__nivel.estado().errores===1'); await pregunta(-1); }
  const r=(await E()).repaso; await tocar('buena'); await hasta(`(()=>{const e=window.__nivel.estado(); return e.pausa>0 || e.parte!=="calle";})()`); await hasta('(()=>{const e=window.__nivel.estado(); return e.pausa<=0 || e.parte!=="calle";})()');
  if((await E()).repaso>r) console.log('PROBLÈME : une phrase de la place est remise en file');
}
console.log('phrases revues au bout de la rue',vues,'(attendu 2)');
}

// ---------- partie B : les arcs de lumières ----------
const EB='(()=>{const e=window.__nivel.estado(); return e.parte==="arcos" && e.listoB;})()';
await hasta('window.__nivel.estado().parte==="arcos"'); await dormir(900); await foto('20-arcos-inicio');
console.log('partie B : consigne',JSON.stringify(await page.locator('#consigna').textContent()),'| glose',JSON.stringify(await page.locator('#glosa').textContent()),'| bouton Acción visible',await page.locator('#accion').isVisible(),'| compteur visible',await page.locator('#contador').isVisible());
const p0=(await E()).primeras; const vusB=[]; const cotesB=[];
const noterB=async e=>{ cotesB.push(e.ladoB); vusB.push(e.pais+' '+e.hueco+' → '+e.respuesta); const t=await page.locator('#frase').textContent(); if(t!==(e.pais==='espana'?'ESPAÑA':'FRANCIA')+e.hueco) console.log('PROBLÈME phrase affichée',JSON.stringify(t)); if(e.rotulos[0]===e.rotulos[1]) console.log('PROBLÈME étiquettes identiques',JSON.stringify(e.rotulos)); };
// arc 0 : au clavier, mauvais couloir d'abord — l'arc ne laisse pas passer —, puis le bon
await hasta(EB); e=await E(); await noterB(e); console.log('arc 0 :',e.pais,JSON.stringify(e.hueco),'étiquettes',JSON.stringify(e.rotulos),'| couloir de départ',e.carril);
{ const t=e.ladoB?'ArrowLeft':'ArrowRight'; await page.keyboard.down(t); await hasta('window.__nivel.estado().carril!==0'); await page.keyboard.up(t); await page.evaluate('window.__nivel.acercar()'); await hasta('window.__nivel.estado().erroresB===1');
  console.log('mauvais arc : « No. Leo otra vez. »',await page.locator('#aviso').isVisible(),'| la carroza reste devant l\'arc',(await E()).faseB==='pregunta'); await foto('21-arco-error'); await dormir(2500); e=await E(); console.log('  toujours arrêtée à',e.z.toFixed(2),'(butée',e.tope.toFixed(2)+') | acquis',e.hechas);
  const t2=e.ladoB?'ArrowRight':'ArrowLeft'; await page.keyboard.down(t2); await hasta('window.__nivel.estado().hechas===9'); await page.keyboard.up(t2); await dormir(300); await foto('22-arco-acierto');
  e=await E(); console.log('bon arc : acquis',e.hechas,'| premières gagnées',e.primeras-p0,'| phrase',JSON.stringify(await page.locator('#frase').textContent()),'verte',await page.locator('#frase.bien').count()===1); }
// arc 1 : sans rien toucher, la carroza attend au milieu ; puis au doigt sur la bonne étiquette
await hasta(EB); e=await E(); await noterB(e); await hasta('(()=>{const e=window.__nivel.estado(); return Math.abs(e.z-e.tope)<0.01;})()'); await dormir(5000); e=await E();
console.log('arc 1 : sans choix, la carroza attend à',e.z.toFixed(2),'(butée',e.tope.toFixed(2)+') couloir',e.carril,'| acquis',e.hechas); await foto('23-arco-espera');
await tocar('buena'); await hasta('window.__nivel.estado().hechas===10'); console.log('arc 1 au doigt : premières gagnées',(await E()).primeras-p0);
// arcs 2 à 7 : au doigt
for(let g=2;g<8;g++){ await hasta(EB); e=await E(); await noterB(e); await tocar('buena'); await page.evaluate('window.__nivel.acercar()'); await hasta(`window.__nivel.estado().hechas===${9+g}`); if(g===4){ await dormir(300); await foto('24-arcos'); } }
e=await E(); console.log('huit arcs passés : premières gagnées',e.primeras-p0,'/ 8 (attendu 7) | côtés',cotesB.join(''),'| trois fois de suite',/000|111/.test(cotesB.join('')));
console.log('questions vues :\n  '+vusB.sort().join('\n  '));

// ---------- partie C : la place ----------
await hasta('window.__nivel.estado().parte==="plaza"'); await dormir(1500); e=await E();
console.log('partie C : consigne',JSON.stringify(await page.locator('#consigna').textContent()),'| phrase affichée',await page.locator('#frase').isVisible(),'| enfants qui courent',e.corredores.filter(c=>c.corre).length,'/',e.corredores.length,'| groupes aux arrêts',JSON.stringify(e.conjuntos));
await hasta('(()=>{const e=window.__nivel.estado(); return Math.abs(e.z+86.75)<0.05;})()'); await foto('30-plaza'); console.log('compteur de la place',await page.locator('#contador').textContent());
{ const a=(await E()).corredores[0], t0=Date.now(); await dormir(4000); const b=(await E()).corredores[0]; console.log('un enfant se déplace :',Math.hypot(a.x-b.x,a.z-b.z).toFixed(2),'m en',((Date.now()-t0)/1000).toFixed(1),'s réelles'); }
// clavier : flèche puis Espace
await page.keyboard.press('ArrowRight'); await hasta('window.__nivel.estado().elegido!==null'); await foto('31-plaza-teclado'); await page.keyboard.press('Space'); await hasta('window.__nivel.estado().dados===1'); console.log('place au clavier : enfants servis',(await E()).dados);
// au doigt : chaque enfant qui court encore
for(let n=1;n<10;){ e=await E(); if(e.lanzando||e.enVuelo){ await dormir(200); continue; } const i=e.corredores.findIndex(c=>!c.dado); await tocar(i); try{ await page.waitForFunction(`window.__nivel.estado().dados>${n}`,null,{timeout:60000,polling:100}); n=(await E()).dados; }catch{ console.log('  toucher manqué, nouvel essai'); } if(n===5) await foto('32-plaza-mitad'); }
console.log('dix enfants servis | compteur',await page.locator('#contador').textContent());
await hasta('window.__nivel.estado().terminado'); e=await E(); console.log('fin, premières',e.primeras,'/16 | carroza à',e.z.toFixed(1)); await dormir(4000); await foto('10-lluvia');
console.log('fps (logiciel)',await page.evaluate('window.__juego.fps()'),JSON.stringify(await page.evaluate('window.__juego.info()')));
await page.evaluate('window.__nivel.avanzar(7)'); await page.waitForSelector('#final:not([hidden])',{timeout:120000}); await dormir(800); await foto('11-final');
console.log('écran final',await page.locator('#final h1').textContent(),'|',(await page.locator('#resultados li').allTextContents()).join(' ; '),'|',await page.locator('#otra-vez').textContent());
console.log('sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")'));
await page.click('#otra-vez'); await page.waitForSelector('#heroes:not([hidden])',{timeout:120000}); console.log('Jugar otra vez → choix du héros : oui');
console.log('erreurs console',erreurs,'requêtes externes',ext.length, ext.slice(0,3));
let poids=0; for(const [f,n] of vus) if(!avant.has(f)) poids+=n; console.log('poids des fichiers propres au niveau 4',(poids/1e6).toFixed(1),'Mo');
await nav.close();
