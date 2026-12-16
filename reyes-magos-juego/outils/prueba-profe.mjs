// node outils/prueba-profe.mjs <prefijo> [niveau de départ] — mode professeur : enchaîne les quatre niveaux avec le bouton « Saltar »
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const racine=path.resolve(import.meta.dirname,'../..'); const out=process.argv[2];
const MIME={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.ttf':'font/ttf','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const nav=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await nav.newPage({viewport:{width:800,height:500},hasTouch:true});
let erreurs=0; page.on('console',m=>{if(m.type()==='error'){erreurs++;console.error('Console:',m.text())}}); page.on('pageerror',e=>{erreurs++;console.error('Erreur:',e.message)});
await page.route('http://depot/**',r=>{const f=path.join(racine,decodeURIComponent(new URL(r.request().url()).pathname)); fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:MIME[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404,body:''})});
await page.goto('http://depot/reyes-magos-juego/index.html#profe'); await page.waitForFunction('window.__listo===true');
console.log('menu direct, niveaux ouverts',await page.locator('#niveles button:not([disabled])').count(),'/ 4'); await page.screenshot({path:out+'-menu.png'});
await page.click(`#niveles button:nth-child(${process.argv[3]||1})`); await page.waitForSelector('#heroes:not([hidden])',{timeout:120000}); await page.click('#heroes button[data-rey=melchor]');
const vues=new Set(); let n=0, t0=Date.now(), peor=-Infinity;
// la barre du professeur : la réponse ne sort jamais du cadre, le cadre ne sort jamais de l'écran
const barra=()=>page.evaluate(()=>{const b=document.getElementById('profe').getBoundingClientRect(), s=document.getElementById('profe-respuesta').getBoundingClientRect(); return Math.round(Math.max(b.left-s.left,s.right-b.right,-b.left,b.right-innerWidth))});
while(!(await page.locator('#final').isVisible())){
  if(Date.now()-t0>50*60000) throw new Error('trop long');
  if(await page.locator('#profe').isVisible()){
    const niv=await page.locator('#carton-numero').textContent(), r=await page.locator('#profe-respuesta').textContent();
    if(r && !vues.has(niv+r)){ vues.add(niv+r); const d=await barra(); peor=Math.max(peor,d); console.log('niveau',niv,'réponse attendue :',r,'| barre : débordement',d); if(!vues.has('foto'+niv)){ vues.add('foto'+niv); await page.screenshot({path:`${out}-nivel${niv}.png`}); } }
    await page.click('#saltar').catch(()=>{}); n++;
  }
  // les scènes de fin se passent en temps de jeu, très lent ici : on les abrège
  await page.evaluate(()=>{ const e=window.__nivel?.estado?.(); if(e?.terminado) window.__nivel.avanzar?.(1); });
  await page.waitForTimeout(700);
}
console.log('écran final atteint après',n,'clics sur Saltar ; erreurs console',erreurs,'| plus grand débordement de la barre',peor,'(attendu ≤ 0)'); await page.screenshot({path:out+'-final.png'});
console.log('son :', JSON.stringify(await page.evaluate(() => { const e = window.__sonido.estado(); return { contexte: e.contexto, musique: e.musica, ambiance: e.ambiente, manquants: e.fallos, joues: e.sonados }; })));
await nav.close();
