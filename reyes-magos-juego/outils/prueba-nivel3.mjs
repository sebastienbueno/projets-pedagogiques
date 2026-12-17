// node outils/prueba-nivel3.mjs <prefijo> [rey] — joue le niveau 3 de bout en bout et prend des captures
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright'); import { MODO, CONTEXTO, crearMando } from './mando.mjs';
const racine=path.resolve(import.meta.dirname,'../..'); const out=process.argv[2]; const heroe=process.argv[3]||'gaspar';
const MIME={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.ttf':'font/ttf','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const nav=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await nav.newPage(MODO?CONTEXTO:{viewport:{width:1280,height:800},hasTouch:true}); const mando=await crearMando(page); console.log('mode de commande :',mando.modo,JSON.stringify(page.viewportSize()));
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
await mando.click('#niveles button:nth-child(3)'); await dormir(500); await foto('01-carton');
await page.waitForFunction('!!window.__nivel && document.querySelector("#carton").hidden',null,{timeout:300000}); console.log('chargement',Date.now()-t0,'ms'); await dormir(4000); await foto('02-inicio');
let e=await E(); console.log("capas",e.capas);
// aucun Roi ne part juste en face de sa place
{ const lado=Object.fromEntries(Object.entries(e.marcas).map(([k,m])=>[k,Math.sign(Math.round(m.x))])); const lug={melchor:'izquierda',baltasar:'derecha',gaspar:'delante'};
  const face=Object.entries(e.reyes).filter(([id,r])=>Math.sign(Math.round(r.x))===lado[lug[id]]).map(([id])=>id); console.log('départ A :',Object.entries(e.reyes).map(([id,r])=>id+' x='+r.x).join(', '),'| Rois en face de leur place :',face.length?face.join(','):'aucun'); }
// clavier : le Roi avance vers le fond
let e0=await E(); await mando.down('ArrowUp'); await dormir(2500); await mando.up('ArrowUp'); let e1=await E(); console.log('clavier: déplacement',(e0.heroe.z-e1.heroe.z).toFixed(2),'m vers le fond'); await foto('03-marcha');
// collisions : on pousse le Roi contre chaque bord
for(const [x,z] of [[-9,-1],[9,3],[0,-9],[0,9],[-4.82,-1.08]]){ await ir(x,z); await mando.down('ArrowUp'); await dormir(900); await mando.up('ArrowUp'); const p=(await E()).heroe; console.log('collision depuis',x,z,'→',p.x.toFixed(2),p.z.toFixed(2)); }
// Partie A
const lados=['izquierda','derecha','delante'];
for(let i=0;i<3;i++){
  await hasta(`window.__nivel.estado().parte==='A' && window.__nivel.estado().indice===${i} && ${libre}`); e=await E();
  if(i===0){ for(let k=0;k<2;k++){ await ir(e.marcas.derecha.x,e.marcas.derecha.z); await page.waitForSelector('#aviso:not([hidden])'); if(!k) await foto('04-error-A'); await ir(0,4.4); await dormir(2600);} e=await E(); console.log('aide A affichée',e.marcas.izquierda.ayuda); await foto('05-ayuda-A'); }
  await ir(e.marcas[lados[i]].x,e.marcas[lados[i]].z+0.5); await hasta('window.__nivel.estado().pausa>0'); await dormir(600); await foto('06-exito-A-'+i);
}
await hasta(`window.__nivel.estado().parte==='B' && ${libre}`); await dormir(1500); await foto('07-parteB'); e=await E(); console.log('partie B, primeras',e.primeras,'bouton Acción visible',await page.locator('#accion').isVisible(),'| consigne',await page.textContent('#consigna'));
{ const enFace=Object.values(e.reyes).map(r=>Object.entries(e.regalos).find(([,g])=>Math.sign(Math.round(g.x))===Math.sign(Math.round(r.x)))[0]);
  const propio={melchor:'cofre',gaspar:'copa',baltasar:'frasco'}; const mal=Object.keys(e.reyes).filter((id,i)=>enFace[i]===propio[id]); console.log('cadeaux :',Object.entries(e.regalos).map(([id,g])=>id+' x='+g.x).join(', '),'| Roi en face de son propre cadeau :',mal.length?mal.join(','):'aucun'); }
// Partie B : le Roi de la phrase prend son cadeau en passant à côté (sans bouton) et l'apporte à Jésus (cercle devant Marie)
for(let i=0;i<3;i++){
  await hasta(`window.__nivel.estado().parte==='B' && window.__nivel.estado().indice===${i} && ${libre} && window.__nivel.estado().reyes[window.__nivel.estado().correcta.rey].estado==='heroe'`); e=await E(); const c=e.correcta;
  console.log('B',i,'|',await page.textContent('#frase'),'| Roi dirigé',e.activo,'(attendu',c.rey+') | cadeau',c.regalo);
  if(i===0){ // deux fois le mauvais cadeau
    const malo=Object.entries(e.regalos).find(([id,g])=>g.estado==='fila' && id!==c.regalo);
    for(let k=0;k<2;k++){ await ir(malo[1].x,malo[1].z-0.5); await hasta(`window.__nivel.estado().errores===${k+1}`,15000); if(!k) await foto('08-error-cadeau'); await ir(0,2.2); await hasta('window.__nivel.estado().tocado===null',15000); await dormir(2200); }
    e=await E(); console.log(' aide après 2 erreurs : étiquette dorée',e.regalos[c.regalo].ayuda,'| mauvais cadeau pris ?',e.llevado);
  }
  const g=e.regalos[c.regalo];
  if(i===1){ // au clavier : le Roi descend vers son cadeau et le prend tout seul en arrivant dessus
    await ir(g.x,g.z-2); await mando.down('ArrowDown'); try{ await page.waitForFunction(r=>window.__nivel.estado().llevado===r,c.regalo,{timeout:90000,polling:200}); }catch{} await mando.up('ArrowDown');
    const h=(await E()); console.log(' prise automatique au clavier :',h.llevado===c.regalo?'OK':'ÉCHEC','à',Math.hypot(h.heroe.x-g.x,h.heroe.z-g.z).toFixed(2),'m du cadeau | bouton Acción visible',await page.locator('#accion').isVisible()); }
  else await ir(g.x,g.z-0.5);
  await hasta(`window.__nivel.estado().llevado==='${c.regalo}'`,15000);
  if(i===0){ // au clavier, tout droit par le milieu : le Roi de « delante » est sur le chemin, on doit glisser à côté
    await ir(0,4.2); await mando.down('ArrowUp'); try{ await page.waitForFunction(()=>window.__nivel.estado().heroe.z<1.6,null,{timeout:90000,polling:200}); }catch{} await mando.up('ArrowUp');
    const h=(await E()).heroe; console.log(' passage par le milieu (Gaspar devant en 0, 2.9) : arrivé en',h.x.toFixed(2),h.z.toFixed(2),h.z<1.6?'OK':'BLOQUÉ'); await foto('09-porte'); }
  await ir(e.ante.x,e.ante.z); await hasta('window.__nivel.estado().pausa>0',15000); await dormir(300); await foto('10-entrega-B-'+i);
  await hasta(`!window.__nivel.estado().regalos.${c.regalo}.vuela`,30000); await dormir(300); await foto('10-exito-B-'+i);
  e=await E(); const r=e.regalos[c.regalo]; console.log(' réussi :',await page.textContent('#frase'),'| cadeau',r.estado,'posé en',r.ox.toFixed(2),r.oz.toFixed(2),'(María',e.sagrada.x.toFixed(2),e.sagrada.z.toFixed(2)+') | Roi',e.reyes[c.rey].anim);
}
// Partie C : l'élève amène l'étoile sur le Roi de la phrase, puis la phrase finale avec 3 panneaux
await hasta(`window.__nivel.estado().parte==='C' && ${libre}`); await dormir(1200); e=await E(); const total=e.total; console.log('partie C,',total,'questions, on dirige :',e.activo);
// clavier : l'étoile bouge
{ const a=(await E()).heroe; await mando.down('ArrowLeft'); await dormir(1500); await mando.up('ArrowLeft'); const b=(await E()).heroe; console.log('clavier : étoile déplacée de',(a.x-b.x).toFixed(2),'m vers la gauche'); }
for(let q=0;q<total;q++){
  await hasta(`window.__nivel.estado().parte==='C' && window.__nivel.estado().indice===${q} && ${libre}`); await dormir(300); e=await E(); const c=e.correcta;
  const cib=c.verbo?e.verbos.find(v=>v.forma===c.correcta):e.reyes[c.rey];
  console.log('C',q,await page.textContent('#frase'),'→',c.verbo?c.correcta+' parmi '+e.verbos.map(v=>v.forma).join('/'):c.rey,'| étoile au départ x',e.heroe.x,'(cible x',cib.x.toFixed(1)+')'); await foto('11-C-'+q);
  if(q===0){ const otro=Object.entries(e.reyes).find(([id])=>id!==c.rey)[1]; for(let k=0;k<2;k++){ await ir(otro.x,otro.z); await page.waitForSelector('#aviso:not([hidden])'); if(!k) await foto('12-error-C'); await ir(0,4.6); await dormir(2600); } console.log(' aide après 2 erreurs : nom au-dessus du bon Roi',(await E()).reyes[c.rey].ayuda); }
  if(c.verbo){ const malo=e.verbos.find(v=>v.forma!==c.correcta); for(let k=0;k<2;k++){ await ir(malo.x,malo.z); await page.waitForSelector('#aviso:not([hidden])'); await ir(0,1.6); await dormir(2600); } console.log(' aide après 2 erreurs : regla',(await E()).regla); }
  const cible=c.verbo?e.verbos.find(v=>v.forma===c.correcta):e.reyes[c.rey]; await ir(cible.x,cible.z); await hasta('window.__nivel.estado().pausa>0 || window.__nivel.estado().terminado'); await dormir(500);
}
await hasta('window.__nivel.estado().terminado'); await dormir(2500); await foto('15-final'); console.log('étoiles :', JSON.stringify((await page.locator('#contador').textContent()).trim()), '| classe', await page.locator('#contador').getAttribute('class'), '| visible', await page.locator('#contador').isVisible());  e=await E(); console.log('fin',e.terminado,'primeras',e.primeras,'/',e.hechas, JSON.stringify(Object.fromEntries(Object.entries(e.reyes).map(([k,v])=>[k,v.anim]))));
await dormir(5000); await foto('16-estrella');
console.log('fps (logiciel, non significatif)',await page.evaluate('window.__juego.fps()'),JSON.stringify(await page.evaluate('window.__juego.info()')));
await page.waitForSelector('#menu:not([hidden]), #carton:not([hidden])',{timeout:240000}); await dormir(800); await foto('17-menu');
console.log('sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")'));
console.log('erreurs console',erreurs,'requêtes externes',ext.length, ext.slice(0,3));
let poids=0; for(const [f,n] of vus) if(!avant.has(f)) poids+=n; console.log('poids des fichiers propres au niveau 3',(poids/1e6).toFixed(1),'Mo');
console.log('son :', JSON.stringify(await page.evaluate(() => { const e = window.__sonido.estado(); return { contexte: e.contexto, musique: e.musica, ambiance: e.ambiente, manquants: e.fallos, joues: e.sonados }; })));
await nav.close();
