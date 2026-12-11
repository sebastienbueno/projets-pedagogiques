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
// Partie B : on attrape les mots de la phrase du Roi qui brille
const lisible=w=>w.alfa>0.95 && Math.abs(w.x)<3.4;
const toucher=async t=>{ for(let n=0;n<60;n++){ const w=(await E()).palabras.find(o=>o.texto===t); if(w && lisible(w)){ await ir(w.x+w.v*0.05,w.z); return; } await dormir(250); } throw new Error('mot introuvable '+t); };
const fraseB=new Set();
for(let i=0;i<3;i++){
  await hasta(`window.__nivel.estado().parte==='B' && window.__nivel.estado().indice===${i} && ${libre} && window.__nivel.estado().palabras.length>0`); await ir(0,4.2); await dormir(800); e=await E(); const f=e.frase; fraseB.add(f.texto);
  const regalo=e.regalos[f.regalo]; console.log('B',i,'|',await page.textContent('#frase'),'| mots :',e.palabras.map(w=>w.texto+(w.buena?'':'(x)')).join(', '),'| Roi',f.rey,'cadeau',f.regalo,'visible',regalo.visible,'au-dessus du Roi',Math.hypot(regalo.x-e.reyes[f.rey].x,regalo.z-e.reyes[f.rey].z).toFixed(2),'y',regalo.y.toFixed(2),'| nom affiché',e.reyes[f.rey].ayuda);
  if(i===0){
    // un mot piège qui passe sur le héros immobile : pas d'erreur
    let piege=null; for(let n=0;n<40 && !piege;n++){ e=await E(); piege=e.palabras.find(w=>!w.buena && lisible(w) && Math.abs(w.x+Math.sign(w.v)*1.1)<3.6); if(piege) await ir(piege.x+Math.sign(piege.v)*1.1,piege.z); else await dormir(250); }
    await hasta(`window.__nivel.estado().palabras.find(w=>w.texto==='${piege.texto}')?.bloqueada`,30000); e=await E(); console.log(' mot piège',piege.texto,'passé sur le héros immobile → erreurs',e.errores,'(attendu 0)'); await ir(0,4.2); await dormir(1500);
    // deux erreurs en marchant vers un mot piège (vrai clavier)
    for(let k=0;k<2;k++){
      let m=null; for(let n=0;n<60 && !m;n++){ e=await E(); m=e.palabras.find(w=>!w.buena && lisible(w) && Math.abs(w.x)<2.6); if(!m) await dormir(250); }
      const cote=m.x>0?-1:1, touche=cote>0?'ArrowLeft':'ArrowRight'; await ir(m.x+cote*1.5,m.z); await page.keyboard.down(touche);
      await hasta(`window.__nivel.estado().errores===${k+1}`,15000); await page.keyboard.up(touche); if(!k) await foto('08-error-B'); await ir(0,4.2); await dormir(2200);
    }
    e=await E(); console.log(' aide après 2 erreurs : mot doré',e.palabras.filter(w=>w.clara).map(w=>w.texto).join(','),'| nom au-dessus du Roi',e.reyes[f.rey].ayuda);
  }
  for(const [k,t] of f.piezas.entries()){ await toucher(t); await hasta(`window.__nivel.estado().pausa>0 || window.__nivel.estado().frase?.cogidas[${k}]`,8000); if(i===1&&k===0){ await dormir(300); await foto('09-mot-attrape'); } }
  await hasta('window.__nivel.estado().pausa>0'); await dormir(500); await foto('10-exito-B-'+i); await dormir(1200);
  e=await E(); console.log(' phrase complète :',await page.textContent('#frase'),'| cadeau',e.regalos[f.regalo].estado,'aux pieds de',e.regalos[f.regalo].rey,'y',e.regalos[f.regalo].y.toFixed(2));
}
console.log('3 phrases différentes',fraseB.size===3);
// Partie C : questions d'observation puis verbes
await hasta(`window.__nivel.estado().parte==='C' && ${libre}`); await dormir(1500); e=await E(); const total=e.total; console.log('partie C,',total,'questions');
for(let q=0;q<total;q++){
  await hasta(`window.__nivel.estado().parte==='C' && window.__nivel.estado().indice===${q} && ${libre}`); await ir(0,4.3); await dormir(500); e=await E();
  console.log('C',q,await page.textContent('#frase'),'|',e.verbos.map(v=>v.forma).join(' / '),'→',e.correcta); await foto('13-C-'+q);
  if(q===0||q===4){ const malo=e.verbos.find(v=>v.forma!==e.correcta); for(let k=0;k<2;k++){ await ir(malo.x,malo.z); await page.waitForSelector('#aviso:not([hidden])'); await ir(0,4.3); await dormir(2600); } console.log(' aide après 2 erreurs :',q===4?'regla '+(await E()).regla:'noms '+Object.values((await E()).reyes).filter(r=>r.ayuda).length); await foto('13-ayuda-'+q); }
  const bueno=e.verbos.find(v=>v.forma===e.correcta); await ir(bueno.x,bueno.z); await hasta('window.__nivel.estado().pausa>0 || window.__nivel.estado().terminado'); await dormir(500);
}
await hasta('window.__nivel.estado().terminado'); await dormir(2500); await foto('15-final'); e=await E(); console.log('fin',e.terminado,'primeras',e.primeras,'/',e.hechas, JSON.stringify(Object.fromEntries(Object.entries(e.reyes).map(([k,v])=>[k,v.anim]))));
await dormir(5000); await foto('16-estrella');
console.log('fps (logiciel, non significatif)',await page.evaluate('window.__juego.fps()'),JSON.stringify(await page.evaluate('window.__juego.info()')));
await page.waitForSelector('#menu:not([hidden]), #carton:not([hidden])',{timeout:240000}); await dormir(800); await foto('17-menu');
console.log('sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")'));
console.log('erreurs console',erreurs,'requêtes externes',ext.length, ext.slice(0,3));
let poids=0; for(const [f,n] of vus) if(!avant.has(f)) poids+=n; console.log('poids des fichiers propres au niveau 3',(poids/1e6).toFixed(1),'Mo');
await nav.close();
