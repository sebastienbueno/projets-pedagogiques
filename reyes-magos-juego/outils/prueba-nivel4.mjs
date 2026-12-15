// node outils/prueba-nivel4.mjs <prefijo> [rey] [bc] — joue le niveau 4 de bout en bout (rue, phrases à former, place) jusqu'à l'écran final ; « bc » saute la partie A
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
if(soloBC){ await hasta('window.__nivel.estado().listo'); await page.evaluate('window.__nivel.ir("formar")'); } else {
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

// ---------- partie B : former la phrase ----------
const EB='(()=>{const e=window.__nivel.estado(); return e.parte==="formar" && e.listoB && !e.lanzando && !e.enVuelo;})()';
const enParada='(()=>{const e=window.__nivel.estado(); return Math.abs(e.z-e.metaB)<0.01;})()';
const cadre=()=>page.locator('#frase').textContent(); const PAYS={espana:'ESPAÑA',francia:'FRANCIA'};
await hasta('window.__nivel.estado().parte==="formar"'); await dormir(900); await foto('20-formar-inicio');
console.log('partie B : consigne',JSON.stringify(await page.locator('#consigna').textContent()),'| glose',JSON.stringify(await page.locator('#glosa').textContent()),'| bouton Acción visible',await page.locator('#accion').isVisible(),'| compteur visible',await page.locator('#contador').isVisible());
const p0=(await E()).primeras, h0=(await E()).hechas; const vusB=[];
const noterB=async e=>{
  vusB.push(e.paisB+' '+e.fraseB+' | pancartes '+e.portadores.join(', '));
  const t=await cadre(); if(t!==PAYS[e.paisB]+'____ ____ ____.') console.log('PROBLÈME cadre de départ',JSON.stringify(t));
  if(e.portadores.length>5||new Set(e.portadores).size!==e.portadores.length) console.log('PROBLÈME pancartes',JSON.stringify(e.portadores));
  for(const t of e.trozosB) if(!e.portadores.includes(t)) console.log('PROBLÈME morceau absent',t);
  chevauchements(e,'en approche');
};
const AIR=6;   // marge minimale, en pixels, entre deux pancartes voisines
const chevauchements=(e,quand)=>{ const l=e.pancartas; let n=0, air=1e9; for(let i=0;i<l.length;i++) for(let j=i+1;j<l.length;j++){ const a=l[i],b=l[j], dx=Math.abs(a.x-b.x)-(a.ancho+b.ancho)/2, dy=Math.abs(a.y-b.y)-(a.alto+b.alto)/2; if(dy<0) air=Math.min(air,dx); if(dx<AIR&&dy<0){ n++; console.log('PROBLÈME pancartes trop serrées',quand,':',a.texto,'/',b.texto,Math.round(dx)+' px'); } } e.air=Math.round(air); return n; };
const aLArret=async j=>{ await hasta(enParada); const e=await E(); console.log(`  arrêt ${j} : ${e.pancartas.filter(p=>!p.usado).length} pancartes à l'arrêt, hauteur ${Math.max(...e.pancartas.map(p=>p.alto))} px, trop serrées ${chevauchements(e,"à l'arrêt")}, plus petit écart ${e.air} px`); };
const poser=async(k,enCartel)=>{ await hasta(EB); await tocar('buena',enCartel); await hasta(`(()=>{const e=window.__nivel.estado(); return e.paso>${k} || e.faseB!=="pregunta";})()`); };
// arrêt 0 : au doigt — mauvais morceau, puis le bon morceau au mauvais moment (l'ordre compte), puis la phrase
await hasta(EB); e=await E(); await noterB(e); await foto('20b-formar-llegando'); await aLArret(0); e=await E(); await foto('21-formar-parada'); console.log('arrêt 0 :',e.paisB,JSON.stringify(e.fraseB),'| pancartes',JSON.stringify(e.portadores));
await tocar('mala',true); await hasta('window.__nivel.estado().erroresB===1'); console.log('mauvais morceau : « No. Leo otra vez. »',await page.locator('#aviso').isVisible(),'| cadre inchangé',await cadre()===PAYS[e.paisB]+'____ ____ ____.'); await foto('22-formar-error');
await hasta(EB); await tocar(e.portadores.indexOf(e.trozosB[1]),true); await hasta('window.__nivel.estado().erroresB===2'); e=await E(); console.log('2e morceau lancé en premier : refusé',e.paso===0,'| erreurs',e.erroresB); await dormir(700); await foto('23-formar-ayuda');
await poser(0,true); console.log('1er morceau : cadre',JSON.stringify(await cadre())); await dormir(300); await foto('24-formar-paso1');
await poser(1,false); console.log('2e morceau : cadre',JSON.stringify(await cadre()));
await poser(2,true); await hasta('window.__nivel.estado().faseB==="hecha"'); await dormir(300); await foto('25-formar-hecha'); e=await E();
console.log('phrase formée : cadre',JSON.stringify(await cadre()),'verte',await page.locator('#frase.bien').count()===1,'| acquis',e.hechas-h0,'| premières gagnées',e.primeras-p0,'(attendu 0)');
// arrêt 1 : au clavier — Espace sans cible ne lance rien ; les flèches choisissent la pancarte, Espace lance
await hasta(`window.__nivel.estado().nB===1`); await hasta(EB); e=await E(); await noterB(e);
await page.keyboard.press('Space'); await dormir(600); console.log('arrêt 1 : Espace sans cible, lancer ?',(await E()).lanzando,'| Acción possible',await page.evaluate('document.querySelector("#accion").classList.contains("posible")'));
for(let k=0;k<3;k++){
  await hasta(EB);
  for(let n=0;n<8;n++){
    e=await E(); const visibles=e.pancartas.filter(p=>!p.usado).sort((a,b)=>a.x-b.x), but=visibles.findIndex(p=>p.texto===e.esperado), ici=e.elegido===null?-1:visibles.findIndex(p=>p.texto===e.portadores[e.elegido]);
    if(ici===but) break; const t=ici<0||but>ici?'ArrowRight':'ArrowLeft', avant=e.elegido; await page.keyboard.down(t); await hasta(`window.__nivel.estado().elegido!==${avant}`,20000).catch(()=>{}); await page.keyboard.up(t); await dormir(250);
  }
  if(k===0) await foto('26-formar-teclado');
  await page.keyboard.press('Space'); await hasta(`(()=>{const e=window.__nivel.estado(); return e.paso>${k} || e.faseB!=="pregunta";})()`);
}
await hasta('window.__nivel.estado().faseB==="hecha"'); console.log('arrêt 1 au clavier : premières gagnées',(await E()).primeras-p0,'(attendu 1)');
// arrêt 2 : sans rien toucher, la carroza attend ; puis au doigt sur les enfants
await hasta(`window.__nivel.estado().nB===2`); await hasta(EB); e=await E(); await noterB(e); await aLArret(2); await dormir(5000); e=await E();
console.log('arrêt 2 : sans réponse, la carroza attend à',e.z.toFixed(2),'(arrêt',e.metaB.toFixed(2)+') | morceaux posés',e.paso,'| acquis',e.hechas-h0); await foto('27-formar-espera');
for(let k=0;k<3;k++) await poser(k,false);
// arrêt 3 : au doigt sur les pancartes
await hasta(`window.__nivel.estado().nB===3`); await hasta(EB); e=await E(); await noterB(e); await aLArret(3); for(let k=0;k<3;k++) await poser(k,true);
await hasta('window.__nivel.estado().faseB==="hecha" || window.__nivel.estado().parte==="plaza"'); e=await E();
console.log('quatre phrases formées : premières gagnées',e.primeras-p0,'/ 4 (attendu 3)');
console.log('phrases vues :\n  '+vusB.join('\n  '));
{ const pays=vusB.map(v=>v.split(' ')[0]); console.log('pays',pays.join(' '),'| deux de chaque',pays.filter(p=>p==='espana').length===2); }

// ---------- partie C : la place ----------
await hasta('window.__nivel.estado().parte==="plaza"'); await dormir(1500); e=await E();
console.log('partie C : consigne',JSON.stringify(await page.locator('#consigna').textContent()),'| phrase affichée',await page.locator('#frase').isVisible(),'| enfants qui courent',e.corredores.filter(c=>c.corre).length,'/',e.corredores.length,'| groupes aux arrêts',JSON.stringify(e.conjuntos));
await hasta('(()=>{const e=window.__nivel.estado(); return Math.abs(e.z+86.75)<0.05;})()'); await foto('30-plaza'); console.log('compteur de la place',await page.locator('#contador').textContent());
const dites=[]; const lire=async i=>{ const t=await cadre(), c=(await E()).corredores[i]; dites.push(t); if(!t.startsWith(PAYS[c.pais])) console.log('PROBLÈME pays de la phrase',t,c.pais); if(await page.locator('#frase.bien').count()!==1) console.log('PROBLÈME phrase pas verte'); };
// clavier : flèche puis Espace
await page.keyboard.press('ArrowRight'); await hasta('window.__nivel.estado().elegido!==null'); const i0=(await E()).elegido; await foto('31-plaza-teclado'); await page.keyboard.press('Space'); await hasta('window.__nivel.estado().dados===1'); await lire(i0); console.log('place au clavier : enfants servis',(await E()).dados,'| cadre',JSON.stringify(dites[0]));
// au doigt : chaque enfant qui court encore
for(let n=1;n<8;){ await hasta('(()=>{const e=window.__nivel.estado(); return e.pausa<=0 && !e.lanzando && !e.enVuelo;})()'); e=await E(); const i=e.corredores.findIndex(c=>!c.dado); await tocar(i); try{ await page.waitForFunction(`window.__nivel.estado().dados>${n}`,null,{timeout:60000,polling:100}); n=(await E()).dados; await lire(i); }catch{ console.log('  toucher manqué, nouvel essai'); } if(n===5){ await dormir(1500); await foto('32-plaza-mitad'); } }
e=await E(); console.log('huit enfants servis | compteur',await page.locator('#contador').textContent(),'| huit phrases différentes',new Set(dites).size===8,'| sous les banderoles',JSON.stringify(e.banderas));
await hasta('window.__nivel.estado().terminado'); e=await E(); console.log('fin, premières',e.primeras,'/ 12 | carroza à',e.z.toFixed(1)); await dormir(5000); await foto('10-fiesta');
console.log('fps (logiciel)',await page.evaluate('window.__juego.fps()'),JSON.stringify(await page.evaluate('window.__juego.info()')));
console.log('avant le bilan : panneau visible',await page.locator('#mural').isVisible(),'| Acción visible',await page.locator('#accion').isVisible());
await page.evaluate('window.__nivel.avanzar(4)'); await hasta('window.__nivel.estado().mural'); await dormir(1500); await foto('11-mural');
console.log('bilan :',(await page.locator('#mural h3').allTextContents()).join(' | '),'→',(await page.locator('#mural p').allTextContents()).join(' / '),'| Acción visible',await page.locator('#accion').isVisible());
await page.keyboard.press('Space'); await dormir(1500); console.log('Espace trop tôt : écran final ?',await page.locator('#final').isVisible());
await page.evaluate('window.__nivel.avanzar(5)'); await hasta('window.__nivel.estado().seguir'); await dormir(800); console.log('ensuite : Acción visible',await page.locator('#accion').isVisible(),'allumé',await page.evaluate('document.querySelector("#accion").classList.contains("posible")')); await foto('12-seguir');
await page.keyboard.press('Space'); await page.waitForSelector('#final:not([hidden])',{timeout:120000}); await dormir(800); await foto('13-final');
console.log('écran final',await page.locator('#final h1').textContent(),'|',(await page.locator('#resultados li').allTextContents()).join(' ; '),'|',await page.locator('#otra-vez').textContent(),'| panneau du bilan encore là',await page.locator('#mural').isVisible());
console.log('sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")'));
await page.click('#otra-vez'); await page.waitForSelector('#heroes:not([hidden])',{timeout:120000}); console.log('Jugar otra vez → choix du héros : oui');
console.log('erreurs console',erreurs,'requêtes externes',ext.length, ext.slice(0,3));
let poids=0; for(const [f,n] of vus) if(!avant.has(f)) poids+=n; console.log('poids des fichiers propres au niveau 4',(poids/1e6).toFixed(1),'Mo');
await nav.close();
