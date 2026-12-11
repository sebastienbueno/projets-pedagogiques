// node outils/prueba-nivel3.mjs <prefijo> [rey] — joue le niveau 3 de bout en bout et prend des captures
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const racine=path.resolve(import.meta.dirname,'../..'); const out=process.argv[2]; const heroe=process.argv[3]||'gaspar';
const MIME={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.ttf':'font/ttf','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const nav=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await nav.newPage({viewport:{width:800,height:500},hasTouch:true});
let erreurs=0; const ext=[]; const vus=new Map();
page.on('console',m=>{if(m.type()==='error'){erreurs++;console.error('Console:',m.text())}}); page.on('pageerror',e=>{erreurs++;console.error('Erreur:',e.message)});
page.on('request',r=>{ if(!/^(http:\/\/depot\/|blob:|data:)/.test(r.url())) ext.push(r.url()); });
await page.route('http://depot/**',r=>{const f=path.join(racine,decodeURIComponent(new URL(r.request().url()).pathname)); if(fs.existsSync(f)){const b=fs.readFileSync(f); vus.set(f,b.length); r.fulfill({body:b,contentType:MIME[path.extname(f)]||'application/octet-stream'})} else {console.error('404',f); r.fulfill({status:404,body:''})}});
const foto=n=>page.screenshot({path:`${out}-${n}.png`}); const E=()=>page.evaluate('window.__nivel.estado()'); const dormir=ms=>page.waitForTimeout(ms);
const ir=(x,z)=>page.evaluate(([x,z])=>window.__nivel.ir(x,z),[x,z]);
const hasta=async(f,ms=240000)=>{try{await page.waitForFunction(f,null,{timeout:ms,polling:150})}catch(x){console.log('BLOQUÉ sur',f,JSON.stringify(await E())); await foto('bloque'); throw x}};
const libre='!window.__nivel.estado().cambiando && window.__nivel.estado().pausa<=0';
await page.addInitScript(([h])=>{ localStorage.setItem('reyes-magos-juego',JSON.stringify({heroe:h,hechos:[true,true,false,false],primeras:[6,10,null,null]})); window.__sinAjuste=true; },[heroe]);
await page.goto('http://depot/reyes-magos-juego/index.html'); await page.waitForFunction('window.__listo===true');
const avant=new Set(vus.keys()); const t0=Date.now();
await page.click('#niveles button:nth-child(3)'); await dormir(500); await foto('01-carton');
await page.waitForFunction('!!window.__nivel && document.querySelector("#carton").hidden',null,{timeout:300000}); console.log('chargement',Date.now()-t0,'ms'); await dormir(4000); await foto('02-inicio');
let e=await E(); console.log("capas",e.capas);
// clavier : le Roi avance vers le fond
let e0=await E(); await page.keyboard.down('ArrowUp'); await dormir(2500); await page.keyboard.up('ArrowUp'); let e1=await E(); console.log('clavier: déplacement',(e0.heroe.z-e1.heroe.z).toFixed(2),'m vers le fond'); await foto('03-marcha');
// collisions : on pousse le Roi contre chaque bord
for(const [x,z] of [[-9,-1],[9,3],[0,-9],[0,9],[-4.82,-1.08]]){ await ir(x,z); await page.keyboard.down('ArrowUp'); await dormir(900); await page.keyboard.up('ArrowUp'); const p=(await E()).heroe; console.log('collision depuis',x,z,'→',p.x.toFixed(2),p.z.toFixed(2)); }
// Partie A
const lados=['izquierda','derecha','delante'];
for(let i=0;i<3;i++){
  await hasta(`window.__nivel.estado().parte==='A' && window.__nivel.estado().indice===${i} && ${libre}`); e=await E();
  if(i===0){ for(let k=0;k<2;k++){ await ir(e.marcas.derecha.x,e.marcas.derecha.z); await page.waitForSelector('#aviso:not([hidden])'); if(!k) await foto('04-error-A'); await ir(0,4); await dormir(2600);} e=await E(); console.log('aide A affichée',e.marcas.izquierda.ayuda); await foto('05-ayuda-A'); }
  await ir(e.marcas[lados[i]].x,e.marcas[lados[i]].z+0.5); await hasta('window.__nivel.estado().pausa>0'); await dormir(600); await foto('06-exito-A-'+i);
}
await hasta(`window.__nivel.estado().parte==='B' && ${libre}`); await dormir(1500); await foto('07-parteB'); e=await E(); console.log('partie B, primeras',e.primeras,'bouton Acción visible',await page.locator('#accion').isVisible(),'| consigne',await page.textContent('#consigna'));
// Partie B : le Roi de la phrase prend son cadeau avec Acción et l'apporte à Jésus (cercle devant l'étable)
const accion=()=>page.evaluate('window.__nivel.accion()');
for(let i=0;i<3;i++){
  await hasta(`window.__nivel.estado().parte==='B' && window.__nivel.estado().indice===${i} && ${libre} && window.__nivel.estado().reyes[window.__nivel.estado().correcta.rey].estado==='heroe'`); e=await E(); const c=e.correcta;
  console.log('B',i,'|',await page.textContent('#frase'),'| Roi dirigé',e.activo,'(attendu',c.rey+') | cadeau',c.regalo);
  if(i===0){ // deux fois le mauvais cadeau
    const malo=Object.entries(e.regalos).find(([id,g])=>g.estado==='piedra' && id!==c.regalo);
    await ir(malo[1].x,malo[1].z+1.25); await dormir(400); console.log(' près d\'un cadeau : bouton Acción allumé',(await E()).accionPosible);
    for(let k=0;k<2;k++){ await accion(); await hasta(`window.__nivel.estado().errores===${k+1}`,15000); if(!k) await foto('08-error-cadeau'); await dormir(2200); }
    e=await E(); console.log(' aide après 2 erreurs : étiquette dorée',e.regalos[c.regalo].ayuda,'| mauvais cadeau pris ?',e.llevado);
  }
  const g=e.regalos[c.regalo]; await ir(g.x,g.z+1.25); await dormir(400); await accion(); await hasta(`window.__nivel.estado().llevado==='${c.regalo}'`,15000);
  await ir(e.ante.x+1.8,e.ante.z+1.2); await dormir(800); if(i===0) await foto('09-porte');
  await ir(e.ante.x,e.ante.z); await hasta('window.__nivel.estado().pausa>0',15000); await dormir(600); await foto('10-exito-B-'+i);
  e=await E(); console.log(' réussi :',await page.textContent('#frase'),'| cadeau',e.regalos[c.regalo].estado,'devant la crèche z',e.regalos[c.regalo].z.toFixed(2),'(étable',e.establo.toFixed(2)+')');
}
// Partie C : l'élève amène l'étoile sur le Roi de la phrase, puis la phrase finale avec 3 panneaux
await hasta(`window.__nivel.estado().parte==='C' && ${libre}`); await dormir(1200); e=await E(); const total=e.total; console.log('partie C,',total,'questions, on dirige :',e.activo);
// clavier : l'étoile bouge
{ const a=(await E()).heroe; await page.keyboard.down('ArrowLeft'); await dormir(1500); await page.keyboard.up('ArrowLeft'); const b=(await E()).heroe; console.log('clavier : étoile déplacée de',(a.x-b.x).toFixed(2),'m vers la gauche'); }
for(let q=0;q<total;q++){
  await hasta(`window.__nivel.estado().parte==='C' && window.__nivel.estado().indice===${q} && ${libre}`); await dormir(300); e=await E(); const c=e.correcta;
  console.log('C',q,await page.textContent('#frase'),'→',c.verbo?c.correcta+' parmi '+e.verbos.map(v=>v.forma).join('/'):c.rey); await foto('11-C-'+q);
  if(q===0){ const otro=Object.entries(e.reyes).find(([id])=>id!==c.rey)[1]; for(let k=0;k<2;k++){ await ir(otro.x,otro.z); await page.waitForSelector('#aviso:not([hidden])'); if(!k) await foto('12-error-C'); await ir(0,3.4); await dormir(2600); } console.log(' aide après 2 erreurs : nom au-dessus du bon Roi',(await E()).reyes[c.rey].ayuda); }
  if(c.verbo){ const malo=e.verbos.find(v=>v.forma!==c.correcta); for(let k=0;k<2;k++){ await ir(malo.x,malo.z); await page.waitForSelector('#aviso:not([hidden])'); await ir(0,3.4); await dormir(2600); } console.log(' aide après 2 erreurs : regla',(await E()).regla); }
  const cible=c.verbo?e.verbos.find(v=>v.forma===c.correcta):e.reyes[c.rey]; await ir(cible.x,cible.z); await hasta('window.__nivel.estado().pausa>0 || window.__nivel.estado().terminado'); await dormir(500);
}
await hasta('window.__nivel.estado().terminado'); await dormir(2500); await foto('15-final'); e=await E(); console.log('fin',e.terminado,'primeras',e.primeras,'/',e.hechas, JSON.stringify(Object.fromEntries(Object.entries(e.reyes).map(([k,v])=>[k,v.anim]))));
await dormir(5000); await foto('16-estrella');
console.log('fps (logiciel, non significatif)',await page.evaluate('window.__juego.fps()'),JSON.stringify(await page.evaluate('window.__juego.info()')));
await page.waitForSelector('#menu:not([hidden]), #carton:not([hidden])',{timeout:240000}); await dormir(800); await foto('17-menu');
console.log('sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")'));
console.log('erreurs console',erreurs,'requêtes externes',ext.length, ext.slice(0,3));
let poids=0; for(const [f,n] of vus) if(!avant.has(f)) poids+=n; console.log('poids des fichiers propres au niveau 3',(poids/1e6).toFixed(1),'Mo');
await nav.close();
