// node prueba-intro.mjs <prefijo de capturas> — reproduce la introducción y captura cada plano
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const racine=path.resolve(import.meta.dirname,'../..'); const out=process.argv[2];
const nav=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await nav.newPage({viewport:{width:1280,height:800}}); let erreurs=0;
page.on('console',m=>{if(m.type()==='error'){erreurs++;console.error('Console:',m.text())}}); page.on('pageerror',e=>{erreurs++;console.error('Erreur:',e.message)});
await page.route('http://depot/**',r=>{const f=path.join(racine,decodeURIComponent(new URL(r.request().url()).pathname)); fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''})});
await page.goto('http://depot/reyes-magos-juego/index.html'); await page.waitForFunction('window.__listo===true'); await page.click('#jugar');
await page.waitForFunction('window.__nivel && window.__nivel.estado().plano>=0',null,{timeout:300000});
for(let p=0;p<5;p++){ await page.waitForFunction(n=>window.__nivel?.estado().plano===n,p,{timeout:300000}); await page.waitForTimeout(1500); await page.screenshot({path:`${out}-${p}a.png`});
  await page.evaluate(()=>window.__nivel.avanzar(1.6)); await page.waitForTimeout(1500); await page.screenshot({path:`${out}-${p}b.png`}); await page.evaluate(()=>window.__nivel?.avanzar(1.2)); console.log('plan',p); }
await page.waitForSelector('#heroes:not([hidden])',{timeout:300000}); console.log('fin de l\'intro : choix du Roi affiché ; erreurs console',erreurs);
await nav.close();
