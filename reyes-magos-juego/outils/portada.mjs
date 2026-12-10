// Imagen de bienvenida: node outils/portada.mjs /tmp/p 2400 && python3 outils/portada-post.py /tmp/p assets/interfaz/portada.jpg 1920
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const racine='/home/user/projets-pedagogiques'; const out=process.argv[2], W=+(process.argv[3]||1280), extra=process.argv[4]||'';
const nav=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}); const page=await nav.newPage({viewport:{width:800,height:450}}); page.on('pageerror',e=>console.error('Erreur:',e.message)); page.on('console',m=>m.type()==='error'&&console.error(m.text()));
await page.route('http://depot/**',r=>{const f=path.join(racine,decodeURIComponent(new URL(r.request().url()).pathname)); fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''})});
for(const capa of ['todo','reyes']){ await page.goto(`http://depot/reyes-magos-juego/outils/portada.html?capa=${capa}&w=${W}&${extra}`); await page.waitForFunction('window.pret===true',null,{timeout:300000});
  const d=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/png')); fs.writeFileSync(`${out}-${capa}.png`,Buffer.from(d.split(',')[1],'base64')); }
await nav.close();
