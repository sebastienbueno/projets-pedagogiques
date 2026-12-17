// node outils/prueba-nivel4.mjs <prefijo> [rey] [bc] — joue le niveau 4 de bout en bout (rue, lumières de Noël sur la place piétonne, phrases à compléter) jusqu'à l'écran de victoire ; « bc » saute la partie A
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright'); import { MODO, CONTEXTO, crearMando } from './mando.mjs';
import { NIVEL4 } from '../js/textos.js';
const racine=path.resolve(import.meta.dirname,'../..'); const out=process.argv[2]; const heroe=process.argv[3]||'baltasar';
const MIME={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.ttf':'font/ttf','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const nav=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await nav.newPage(MODO?CONTEXTO:{viewport:{width:1024,height:640},hasTouch:true}); const mando=await crearMando(page); console.log('mode de commande :',mando.modo,JSON.stringify(page.viewportSize()));
let erreurs=0; const ext=[]; const vus=new Map();
page.on('console',m=>{if(m.type()==='error'){erreurs++;console.error('Console:',m.text())}}); page.on('pageerror',e=>{erreurs++;console.error('Erreur:',e.message)});
page.on('request',r=>{ if(!/^(http:\/\/depot\/|blob:|data:)/.test(r.url())) ext.push(r.url()); });
await page.route('http://depot/**',r=>{const f=path.join(racine,decodeURIComponent(new URL(r.request().url()).pathname)); if(fs.existsSync(f)){const b=fs.readFileSync(f); vus.set(f,b.length); r.fulfill({body:b,contentType:MIME[path.extname(f)]||'application/octet-stream'})} else {console.error('404',f); r.fulfill({status:404,body:''})}});
const foto=n=>page.screenshot({path:`${out}-${n}.png`}); const E=()=>page.evaluate('window.__nivel.estado()'); const dormir=ms=>page.waitForTimeout(ms);
const hasta=async(f,ms=420000)=>{try{await page.waitForFunction(f,null,{timeout:ms,polling:100})}catch(x){console.log('BLOQUÉ sur',f,JSON.stringify(await E())); await foto('bloque'); throw x}};
const tocar=async(que,enCartel=false)=>{const p=await page.evaluate(([q,c])=>window.__nivel.tocar(q,c),[que,enCartel]); await mando.clickXY(p.x,p.y);};
const R=t=>t.replace(/\.$/,'').toUpperCase();
const pregunta=async n=>{ await hasta(`(()=>{const e=window.__nivel.estado(); return e.listo && !e.lanzando && !e.enVuelo && (${n}<0 || e.hechas===${n});})()`); return E(); };
const cotes=[]; const noter=e=>{ cotes.push(e.ladoBueno); if(e.lados[0]===e.lados[1]||!e.lados.includes('espana')||!e.lados.includes('francia')) console.log('PROBLÈME banderoles',JSON.stringify(e.lados)); if(e.lados[e.ladoBueno]!==e.buena) console.log('PROBLÈME côté',JSON.stringify(e)); };
await page.addInitScript(([h])=>{ if(!localStorage.getItem('reyes-magos-juego')) localStorage.setItem('reyes-magos-juego',JSON.stringify({heroe:h,hechos:[true,true,true,false],primeras:[6,9,7,null],totales:[6,10,7,null]})); },[heroe]);
await page.goto('http://depot/reyes-magos-juego/index.html'); await page.waitForFunction('window.__listo===true');
const avant=new Set(vus.keys());
await mando.click('#niveles button:nth-child(4)'); await dormir(400);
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
await mando.press('Space'); await dormir(600); console.log('Espace sans cible : lancer ?',(await E()).lanzando);
{ const t=e.ladoBueno?'ArrowRight':'ArrowLeft'; await mando.down(t); await hasta(`window.__nivel.estado().elegido===${e.ladoBueno}`); await mando.up(t); await foto('06-teclado'); }
await mando.press('Space'); await hasta('window.__nivel.estado().hechas===2'); e=await E(); console.log('arrêt 1 au clavier : premières',e.primeras);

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
e=await E(); console.log('étoiles :', JSON.stringify((await page.locator('#contador').textContent()).trim()), '| classe', await page.locator('#contador').getAttribute('class'), '| visible', await page.locator('#contador').isVisible()); console.log('fin de la rue : premières',e.primeras,'/8 | phrases à revoir',e.repaso+(e.frase?1:0));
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

// ---------- partie B : les lumières de Noël, sur la place piétonne ----------
// Le jeu forme la première phrase (exemple, non noté) ; l'élève forme les quatre suivantes (les deux dernières en quatre morceaux). Aucun enfant sur la chaussée, aucun enfant devant les barrières du fond.
const EB='(()=>{const e=window.__nivel.estado(); return e.parte==="formar" && !e.demo && e.listoB && !e.lanzando && !e.enVuelo;})()';
const cadre=()=>page.locator('#frase').textContent(); const PAYS={espana:'ESPAÑA',francia:'FRANCIA'};
await hasta('window.__nivel.estado().parte==="formar"'); await dormir(900); await foto('20-plaza-llegada');
console.log('partie B : consigne',JSON.stringify(await page.locator('#consigna').textContent()),'| glose',JSON.stringify(await page.locator('#glosa').textContent()),'| pendant l\'exemple : bouton Acción visible',await page.locator('#accion').isVisible(),'manette visible',await page.locator('#palanca').isVisible(),'(attendu false false)');
const p0=(await E()).primeras, h0=(await E()).hechas; const vusB=[]; let pireChaussee=0, pireDevant=0, pireAir=1e9, petiteLettre=1e9;
const vigie=setInterval(async()=>{ try{ const e=await E(); pireChaussee=Math.max(pireChaussee,e.enCalzada); if(e.parte==='formar'||e.parte==='completar') pireDevant=Math.max(pireDevant,e.delante); }catch{} },1000);
const AIR=6;   // marge minimale, en pixels, entre deux panneaux à l'arrêt
const arretes=e=>[...e.rotulos.filter(v=>v.modo==='espera'||v.modo==='colgado'), ...(e.cartelPais?[{texto:PAYS[e.cartelPais.pais],...e.cartelPais}]:[]), ...(e.hueco?[{texto:'(place vide)',...e.hueco}]:[])];
const chevauchements=(e,quand)=>{ const l=arretes(e); let n=0, air=1e9; for(let i=0;i<l.length;i++) for(let j=i+1;j<l.length;j++){ const a=l[i],b=l[j], dx=Math.abs(a.x-b.x)-(a.ancho+b.ancho)/2, dy=Math.abs(a.y-b.y)-(a.alto+b.alto)/2; if(dy<0) air=Math.min(air,dx); if(dx<AIR&&dy<0){ n++; console.log('PROBLÈME panneaux trop serrés',quand,':',a.texto,'/',b.texto,Math.round(dx)+' px'); } }
  for(const a of l) if(a.x-a.ancho/2<2||a.x+a.ancho/2>page.viewportSize().width-2||a.y-a.alto/2<2) console.log('PROBLÈME panneau hors écran',quand,':',a.texto,a.x,a.y);
  pireAir=Math.min(pireAir,air); return n; };
const noterB=e=>{
  vusB.push(e.paisB+' '+e.fraseB+' | enseignes '+e.fila.join(', '));
  if(e.fila.length>6||e.fila.length<4||new Set(e.fila).size!==e.fila.length) console.log('PROBLÈME enseignes',JSON.stringify(e.fila));
  for(const t of e.trozosB) if(!e.fila.includes(t)) console.log('PROBLÈME morceau absent',t);
  if(e.trozosB.length!==(e.nB>=3?4:3)||e.trozosB.join(' ')!==R(e.fraseB)) console.log('PROBLÈME découpage',e.nB,JSON.stringify(e.trozosB),e.fraseB);
  { const i=NIVEL4.frases.findIndex(f=>f.frase===e.fraseB), autres=(e.nB>=3?NIVEL4.trozosFinos:NIVEL4.trozos)[i^1].map(R); for(const t of e.fila) if(!e.trozosB.includes(t)&&!autres.includes(t)) console.log('PROBLÈME : enseigne en trop qui ne vient pas de la phrase jumelle',t); if(e.fila.length===e.trozosB.length) console.log('PROBLÈME : aucune enseigne en trop'); }
  if(e.paisVisto!==e.paisB) console.log('PROBLÈME pays sur la guirlande',e.paisVisto,e.paisB);
  if(JSON.stringify(e.guirnalda)!==JSON.stringify([PAYS[e.paisB]])) console.log('PROBLÈME : la guirlande ne porte pas que le pays au départ',JSON.stringify(e.guirnalda));
  if(!e.aparcada) console.log('PROBLÈME : la carroza n\'est pas garée');
  if(e.visibles!==e.fila.length||e.encendidos!==0) console.log('PROBLÈME : enseignes visibles',e.visibles,'allumées',e.encendidos,'pour',e.fila.length);
  if(e.rotulos.some(v=>v.modo!=='espera'||v.luz>0||Math.abs(v.zm-e.rotulos[0].zm)>0.01)) console.log('PROBLÈME : enseignes pas rangées ou déjà allumées',JSON.stringify(e.rotulos.map(v=>[v.modo,v.luz,v.zm])));
  if(e.delante!==0) console.log('PROBLÈME : enfants devant les barrières du fond',e.delante);
  for(const v of e.rotulos) petiteLettre=Math.min(petiteLettre,v.letra);
  chevauchements(e,'rangée');
};
// la phrase se lit sur la guirlande : le pays puis les enseignes allumées (trois ou quatre), de gauche à droite, dans l'ordre de la phrase, à la même hauteur et sans se toucher
const surTrain=e=>{ const w=e.rotulos.filter(v=>v.puesto>=0).sort((a,b)=>a.puesto-b.puesto), l=[e.cartelPais,...w];
  return JSON.stringify(e.guirnalda)===JSON.stringify([PAYS[e.paisB],...e.trozosB]) && w.length===e.trozosB.length && w.every(v=>v.modo==='colgado'&&v.luz===1&&Math.abs(v.ym-e.cartelPais.ym)<0.25) && l.every((v,i)=>i===0||(d=>d>0.1&&d<0.5)(v.xm-l[i-1].xm-(v.L+l[i-1].L)/2))
    && e.rotulos.filter(v=>v.puesto<0).every(v=>v.modo==='fuera'||v.modo==='apaga'||v.luz===0); };
const poser=async(k,enCartel)=>{ await hasta(EB); await tocar('buena',enCartel); await hasta(`(()=>{const e=window.__nivel.estado(); return e.paso>${k} || e.faseB!=="pregunta";})()`); };

// l'exemple : sans rien toucher, une main montre l'enseigne, le Roi lance une étoile, l'enseigne s'allume et s'accroche à la guirlande
await hasta('(()=>{const e=window.__nivel.estado(); return e.demo && e.faseB==="pregunta" && e.listoB;})()'); e=await E(); noterB(e); const ejemplo=e.fraseB, ordreExemple=e.fila.join();
console.log('exemple : carroza garée',e.aparcada,'| pays sur la guirlande',e.paisVisto,'| phrase',JSON.stringify(e.fraseB),'| enseignes',JSON.stringify(e.fila),'| cadre de phrase affiché',await page.locator('#frase').isVisible(),'(attendu false : la phrase se lit sur la guirlande)');
await tocar('mala',true); await mando.press('Space'); await dormir(1500); e=await E(); console.log('toucher et Espace pendant l\'exemple : sans effet',e.erroresB===0&&e.elegido===null||e.demo,'| erreurs',e.erroresB);
await hasta('window.__nivel.estado().mano.ver'); await dormir(600); await foto('21-ejemplo-mano'); console.log('la main de l\'exemple est visible',await page.locator('#mano').isVisible());
await hasta('window.__nivel.estado().paso>=1'); await dormir(4500); await foto('22-ejemplo-cambia');
await hasta('window.__nivel.estado().faseB==="hecha"'); await dormir(2500); e=await E(); await foto('23-ejemplo-hecha');
console.log('exemple terminé : cadre',JSON.stringify(await cadre()),'verte',await page.locator('#frase.bien').count()===1,'| lue sur la guirlande dans l\'ordre, enseignes allumées',surTrain(e),JSON.stringify(e.guirnalda),'| enfants bras levés',e.brazos,'| compte pour le score',e.primeras-p0,e.hechas-h0,'(attendu 0 0) | main cachée',!(await page.locator('#mano').isVisible()));

// phrase 1 : au doigt — même thème que l'exemple, l'autre pays. Mauvais morceau, puis le bon morceau au mauvais moment (l'ordre compte), puis la phrase
await hasta('window.__nivel.estado().nB===1'); await hasta(EB); e=await E(); noterB(e); await dormir(800); await foto('24-frase1');
console.log('phrase 1 :',e.paisB,JSON.stringify(e.fraseB),'| même thème que l\'exemple, autre pays',(i=>i>=0&&NIVEL4.frases[i^1].frase===e.fraseB)(NIVEL4.frases.findIndex(f=>f.frase===ejemplo)),'| enseignes rangées autrement que dans l\'exemple',e.fila.join()!==ordreExemple,'| Acción visible',await page.locator('#accion').isVisible(),'manette visible',await page.locator('#palanca').isVisible(),'| la guirlande ne porte que le pays',e.guirnalda.length===1);
await tocar('mala',true); await hasta('window.__nivel.estado().erroresB===1'); e=await E(); console.log('mauvais morceau : « No. Leo otra vez. »',await page.locator('#aviso').isVisible(),'| aucune enseigne ne s\'allume',e.paso===0&&e.rotulos.every(v=>v.modo==='espera'&&v.luz===0)); await foto('25-error');
await hasta(EB); await tocar(e.fila.indexOf(e.trozosB[1]),true); await hasta('window.__nivel.estado().erroresB===2'); e=await E(); console.log('2e morceau lancé en premier : refusé',e.paso===0,'| erreurs',e.erroresB); await dormir(700); await foto('26-ayuda');
await poser(0,true); await dormir(2500); await foto('27-cambia'); await hasta('window.__nivel.estado().guirnalda.length===2'); e=await E(); console.log('1er morceau accroché : allumé',e.rotulos.find(v=>v.puesto===0).luz===1,'| le câble cède sous les enseignes',e.cable<4.07,e.cable); await dormir(600); await foto('27-paso1'); await poser(1,false); await poser(2,true);
await hasta('window.__nivel.estado().faseB==="hecha"'); await dormir(2500); await foto('28-hecha'); e=await E();
console.log('phrase 1 formée : cadre',JSON.stringify(await cadre()),'verte',await page.locator('#frase.bien').count()===1,'| lue sur la guirlande dans l\'ordre, enseignes allumées',surTrain(e),JSON.stringify(e.guirnalda),'| acquis',e.hechas-h0,'| premières gagnées',e.primeras-p0,'(attendu 0)');
// phrase 2 : au clavier — Espace sans cible ne lance rien ; les flèches choisissent l'enseigne, Espace lance
await hasta('window.__nivel.estado().nB===2'); await dormir(5000); await foto('28-salida'); await hasta(EB); e=await E(); noterB(e);
await mando.press('Space'); await dormir(600); console.log('phrase 2 : Espace sans cible, lancer ?',(await E()).lanzando,'| Acción possible',await page.evaluate('document.querySelector("#accion").classList.contains("posible")'));
for(let k=0;k<3;k++){
  await hasta(EB);
  for(let n=0;n<8;n++){
    e=await E(); const visibles=e.rotulos.filter(p=>p.puesto<0).sort((a,b)=>a.x-b.x), but=visibles.findIndex(p=>p.texto===e.esperado), ici=e.elegido===null?-1:visibles.findIndex(p=>p.texto===e.fila[e.elegido]);
    if(ici===but) break; const t=ici<0||but>ici?'ArrowRight':'ArrowLeft', avant=e.elegido; await mando.down(t); await hasta(`window.__nivel.estado().elegido!==${avant}`,20000).catch(()=>{}); await mando.up(t); await dormir(250);
  }
  if(k===0) await foto('29-teclado');
  await mando.press('Space'); await hasta(`(()=>{const e=window.__nivel.estado(); return e.paso>${k} || e.faseB!=="pregunta";})()`);
}
await hasta('window.__nivel.estado().faseB==="hecha"'); e=await E(); console.log('phrase 2 au clavier : lue sur la guirlande dans l\'ordre, enseignes allumées',surTrain(e),'| premières gagnées',e.primeras-p0,'(attendu 1)');
// phrase 3 : quatre morceaux. Sans rien toucher, le jeu attend (pas de chrono) ; puis au doigt
await hasta('window.__nivel.estado().nB===3'); await hasta(EB); e=await E(); noterB(e); await dormir(5000); e=await E();
console.log('phrase 3 : découpée en',e.trozosB.length,'morceaux',JSON.stringify(e.trozosB),'| enseignes',e.fila.length,'| sans réponse, le jeu attend | morceaux posés',e.paso,'| acquis',e.hechas-h0,'| carroza garée',e.aparcada); await foto('29-frase3');
for(let k=0;k<e.trozosB.length;k++) await poser(k,false);
await hasta('window.__nivel.estado().faseB==="hecha"'); e=await E(); console.log('phrase 3 au doigt : lue sur la guirlande dans l\'ordre, enseignes allumées',surTrain(e),JSON.stringify(e.guirnalda)); await dormir(2500); await foto('29-frase3-hecha');
// phrase 4 : au doigt
await hasta('window.__nivel.estado().nB===4'); await hasta(EB); e=await E(); noterB(e); console.log('phrase 4 : découpée en',e.trozosB.length,'morceaux',JSON.stringify(e.trozosB),'| enseignes',e.fila.length); for(let k=0;k<e.trozosB.length;k++) await poser(k,true);
await hasta('window.__nivel.estado().faseB==="hecha" || window.__nivel.estado().parte==="completar"'); e=await E(); if(e.parte==='formar') console.log('phrase 4 : lue sur la guirlande dans l\'ordre, enseignes allumées',surTrain(e));
console.log('quatre phrases formées par l\'élève : premières gagnées',e.primeras-p0,'/ 4 (attendu 3)');
console.log('phrases vues (la première est l\'exemple) :\n  '+vusB.join('\n  '));
{ const pays=vusB.slice(1).map(v=>v.split(' ')[0]); console.log('pays des phrases de l\'élève',pays.join(' '),'| deux de chaque',pays.filter(p=>p==='espana').length===2,'| cinq phrases différentes',new Set(vusB.map(v=>v.split(' | ')[0])).size===5); }
console.log('plus petit écart entre deux panneaux à l\'arrêt',pireAir,'px | plus petite lettre sur une enseigne de la rangée',petiteLettre,'px | enfants vus sur la chaussée pendant la partie B',pireChaussee,'(attendu 0) | enfants vus devant les barrières du fond pendant la partie B',pireDevant,'(attendu 0)');

// ---------- partie C : compléter la phrase ----------
// La guirlande montre le pays et la phrase avec une place vide ; trois enseignes traversent la place sous leur lanterne ; l'élève lance l'étoile à celle qui manque. Huit phrases, notées.
await hasta('window.__nivel.estado().parte==="completar"'); await dormir(1500);
console.log('partie C : consigne',JSON.stringify(await page.locator('#consigna').textContent()),'| glose',JSON.stringify(await page.locator('#glosa').textContent()),'| Acción visible',await page.locator('#accion').isVisible(),'manette visible',await page.locator('#palanca').isVisible(),'| compteur',await page.locator('#contador').textContent());
const EC='(()=>{const e=window.__nivel.estado(); return e.parte==="completar" && e.listoB && !e.lanzando && !e.enVuelo;})()';
// viser une enseigne qui passe : il faut qu'elle soit entièrement à l'écran
const viser=async que=>{ for(let n=0;n<600;n++){ const p=await page.evaluate(q=>window.__nivel.tocar(q),que); if(p&&p.ok){ await mando.clickXY(p.x,p.y); return true; } await dormir(250); } console.log('PROBLÈME : cible jamais visible',que); return false; };
const pC=(await E()).primeras, hC=(await E()).hechas, vuesC=[]; let lettreC=1e9;
for(let i=0;i<8;i++){
  await hasta(`window.__nivel.estado().nC===${i}`); await hasta(EC); e=await E();
  const f=NIVEL4.frases.findIndex(x=>x.frase===e.fraseB), tr=NIVEL4.trozos[f].map(R), k=NIVEL4.huecos[f>>1], [tf,tk]=NIVEL4.terceros[f>>1], attendues=[tr[k],R(NIVEL4.trozos[f^1][k]),R(NIVEL4.trozos[tf][tk])];
  vuesC.push(e.paisB+' '+e.fraseB+' | manque '+e.buenaC+' | proposées '+e.fila.join(', '));
  if(e.buenaC!==tr[k]||e.esperado!==tr[k]) console.log('PROBLÈME morceau manquant',e.buenaC,tr[k]);
  if(JSON.stringify(e.fijos)!==JSON.stringify(tr.filter((_,j)=>j!==k))) console.log('PROBLÈME morceaux fixes',JSON.stringify(e.fijos));
  if(new Set(e.fila).size!==3||attendues.some(t=>!e.fila.includes(t))) console.log('PROBLÈME enseignes proposées',JSON.stringify(e.fila),JSON.stringify(attendues));
  if(JSON.stringify(e.guirnalda)!==JSON.stringify([PAYS[e.paisB],...e.fijos])||e.paisVisto!==e.paisB) console.log('PROBLÈME guirlande au départ',JSON.stringify(e.guirnalda),e.paisVisto);
  const fixes=e.rotulos.filter(v=>v.fijo), cand=e.rotulos.filter(v=>!v.fijo);
  if(fixes.some(v=>v.modo!=='colgado'||v.luz!==1)||cand.some(v=>v.modo!=='flota'||v.luz!==0)) console.log('PROBLÈME état des enseignes',JSON.stringify(e.rotulos.map(v=>[v.texto,v.modo,v.luz])));
  if(!e.hueco) console.log('PROBLÈME : pas de place vide'); else { const g=fixes.slice().sort((a,b)=>a.x-b.x); if(k===0?!(e.hueco.x>e.cartelPais.x&&e.hueco.x<g[0].x):!(e.hueco.x>g[g.length-1].x)) console.log('PROBLÈME : place vide mal placée',JSON.stringify(e.hueco)); }
  if(e.faroles!==3) console.log('PROBLÈME lanternes',e.faroles); if(e.delante!==0) console.log('PROBLÈME : enfants devant les barrières',e.delante);
  if(await page.locator('#frase').isVisible()) console.log('PROBLÈME : la phrase complète est affichée avant la réponse');
  if((await page.locator('#contador').textContent()).trim()!==`${12+i} / 20`) console.log('PROBLÈME compteur',await page.locator('#contador').textContent());
  for(const v of cand) lettreC=Math.min(lettreC,v.letra); chevauchements(e,'partie C');
  if(i===0){
    // les enseignes bougent ; sans réponse, le jeu attend (pas de chrono)
    await foto('30-completar'); const x0=cand.map(v=>v.x); await dormir(5000); const e2=await E(), x1=e2.rotulos.filter(v=>!v.fijo).map(v=>v.x);
    console.log('phrase C1 :',e.paisB,JSON.stringify(e.fraseB),'| manque',e.buenaC,'| proposées',JSON.stringify(e.fila),'| les enseignes se déplacent',x0.some((x,j)=>Math.abs(x-x1[j])>4),'| sans réponse, le jeu attend',e2.nC===0&&e2.erroresB===0&&e2.listoB,'| glose visible',await page.locator('#glosa').isVisible());
    // mauvaise enseigne au doigt : rien ne s'allume, la phrase reste ; deux erreurs : l'aide
    await viser('mala'); await hasta('window.__nivel.estado().erroresB===1'); e=await E(); console.log('mauvaise enseigne : « No. Leo otra vez. »',await page.locator('#aviso').isVisible(),'| rien ne s\'allume',e.encendidos===2&&e.guirnalda.length===3,'| on rejoue la même phrase',e.nC===0); await dormir(500); await foto('31-completar-error');
    await hasta(EC); await viser('mala'); await hasta('window.__nivel.estado().erroresB===2'); await dormir(900); await foto('32-completar-ayuda');
    await hasta(EC); await viser('buena');
  } else if(i===1){
    // clavier : Espace sans cible ne lance rien ; les flèches choisissent parmi les enseignes entièrement visibles, Espace lance
    await mando.press('Space'); await dormir(600); console.log('phrase C2 : Espace sans cible, lancer ?',(await E()).lanzando);
    for(let essai=0;essai<12&&(await E()).nC===i&&(await E()).faseB==='pregunta';essai++){
      await hasta(EC,60000).catch(()=>{}); if((await E()).faseB!=='pregunta') break;
      for(let n=0;n<40;n++){
        e=await E(); const vis=e.rotulos.filter(p=>!p.fijo&&p.ok).sort((a,b)=>a.x-b.x), but=vis.findIndex(p=>p.texto===e.buenaC), ici=e.elegido===null?-1:vis.findIndex(p=>p.texto===e.fila[e.elegido]);
        if(but<0){ await dormir(400); continue; } if(ici===but) break;
        const t=ici<0||but>ici?'ArrowRight':'ArrowLeft', avant=e.elegido; await mando.down(t); await hasta(`window.__nivel.estado().elegido!==${avant}`,20000).catch(()=>{}); await mando.up(t); await dormir(250);
      }
      e=await E(); if(e.elegido===null||e.fila[e.elegido]!==e.buenaC) continue;
      if(essai===0) await foto('33-completar-teclado'); await mando.press('Space'); await dormir(600);
      await hasta(`(()=>{const e=window.__nivel.estado(); return e.nC>${i} || e.faseB!=="pregunta" || (!e.lanzando && !e.enVuelo);})()`);
    }
  } else { if(i===2) await foto('34-completar'); await viser('buena'); }
  await hasta(`window.__nivel.estado().nC===${i+1}`,120000); e=await E(); const t=await cadre();
  if(t!==PAYS[NIVEL4.frases[f].pais]+NIVEL4.frases[f].frase||await page.locator('#frase.bien').count()!==1) console.log('PROBLÈME cadre de la phrase complète',JSON.stringify(t));
  if(JSON.stringify(e.guirnalda)!==JSON.stringify([PAYS[NIVEL4.frases[f].pais],...tr])||e.rotulos.filter(v=>v.puesto>=0).some(v=>v.modo!=='colgado'||v.luz!==1)) console.log('PROBLÈME guirlande complète',JSON.stringify(e.guirnalda));
  if(!e.regalo) console.log('PROBLÈME : le Roi ne lance pas de bonbons');
  if(i===0) console.log('phrase C1 complétée au 3e lancer : cadre',JSON.stringify(t),'| lue sur la guirlande',JSON.stringify(e.guirnalda),'| acquis',e.hechas-hC,'| premières gagnées',e.primeras-pC,'(attendu 0)');
  if(i===1) console.log('phrase C2 au clavier : premières gagnées',e.primeras-pC,'(attendu 1) | glose cachée',!(await page.locator('#glosa').isVisible()));
  if(i===0||i===2){ await hasta('window.__nivel.estado().caramelos>0',60000).catch(()=>console.log('PROBLÈME : aucun bonbon lancé')); await dormir(1200); e=await E(); console.log('  bonbons en vol vers le public',e.caramelos,'| enfants bras levés',e.brazos,'| enfants devant les barrières',e.delante); await foto(i?'36-regalo':'35-completar-hecha'); }
}
e=await E(); console.log('huit phrases complétées | compteur',await page.locator('#contador').textContent(),'| huit phrases différentes',new Set(vuesC.map(v=>v.split(' | ')[0])).size===8,'| premières gagnées',e.primeras-pC,'/ 8 (attendu 7) | plus petite lettre sur une enseigne qui passe',lettreC,'px');
console.log('phrases à compléter :\n  '+vuesC.join('\n  '));
await hasta('window.__nivel.estado().terminado'); e=await E(); console.log('fin, premières',e.primeras,'/ 20 | enseignes encore visibles',e.visibles,'| carroza à',e.z.toFixed(1)); await dormir(5000); await foto('10-fiesta'); console.log('pendant la fête : enseignes encore visibles',(await E()).visibles,'(attendu 0)');
console.log('fps (logiciel)',await page.evaluate('window.__juego.fps()'),JSON.stringify(await page.evaluate('window.__juego.info()')));
console.log('avant le bilan : panneau visible',await page.locator('#mural').isVisible(),'| Acción visible',await page.locator('#accion').isVisible());
await page.evaluate('window.__nivel.avanzar(4)'); await hasta('window.__nivel.estado().mural'); await dormir(1500); await foto('11-mural');
console.log('bilan :',(await page.locator('#mural h3').allTextContents()).join(' | '),'→',(await page.locator('#mural p').allTextContents()).join(' / '),'| Acción visible',await page.locator('#accion').isVisible());
await mando.press('Space'); await dormir(1500); console.log('Espace trop tôt : écran final ?',await page.locator('#final').isVisible());
await page.evaluate('window.__nivel.avanzar(5)'); await hasta('window.__nivel.estado().seguir'); await dormir(800); console.log('ensuite : Acción visible',await page.locator('#accion').isVisible(),'allumé',await page.evaluate('document.querySelector("#accion").classList.contains("posible")')); await foto('12-seguir');
clearInterval(vigie); console.log('enfants vus sur la chaussée jusqu\'à la fin',Math.max(pireChaussee,(await E()).enCalzada),'(attendu 0)');
await mando.press('Space'); await page.waitForSelector('#final:not([hidden])',{timeout:300000}); await dormir(1200); await foto('13-victoria');
e=await E(); console.log('écran de victoire : scène 3D',e.fiesta===true,'| Rois',e.orden.join(', '),'| le héros au centre',e.orden[1]===heroe,'| enfants',e.ninos,'| panneau du bilan encore là',await page.locator('#mural').isVisible(),'| HUD caché',await page.locator('#hud').isHidden(),'| titre déjà là',await page.evaluate('document.querySelector("#final").classList.contains("titulo")'),'(attendu false)');
// la félicitation : on avance la scène à la main jusqu'à chaque moment du déroulé
const momento=async(m,max=14)=>{ for(let k=0;k<max*10;k++){ const x=await E(); if(x.momentos.includes(m)) return x; await page.evaluate('window.__nivel.avanzar(0.1)'); } console.log('PROBLÈME : moment jamais atteint',m); return E(); };
e=await momento('telon'); console.log('rideau : moments',e.momentos.join(','),'| Rois arrivés',e.llegan.join(','),'(attendu aucun)');
e=await momento('titulo'); await dormir(1500); await foto('13b-muy-bien'); console.log('« ¡Muy bien! » à',e.tiempo.toFixed(1),'s | Rois arrivés',e.llegan.join(','),'| gestes',e.gestos.join(','),'| scores déjà visibles',await page.locator('#resultados').isVisible(),'(attendu false)');
e=await momento('caramelos'); await page.evaluate('window.__nivel.avanzar(0.5)'); await dormir(600); await foto('13c-caramelos'); e=await E(); console.log('bonbons lancés vers le joueur',e.caramelos,'| fusées',e.cohetes,'| confettis',e.confeti,'| saut des enfants',e.salto.toFixed(2));
e=await momento('felices'); e=await momento('cuenta'); console.log('scores à',e.tiempo.toFixed(1),'s | moments',e.momentos.join(','));
await hasta('document.querySelector("#final").classList.contains("listo")',180000); await page.evaluate('window.__nivel.avanzar(4)'); await dormir(1500); await foto('14-victoria-cuenta');
console.log('textes :',JSON.stringify(await page.locator('#muy-bien').textContent()),JSON.stringify(await page.locator('#final h1').textContent()),'|',(await page.locator('#resultados li').allInnerTexts()).map(t=>t.replace(/\n/g,' ')).join(' ; '),'| boutons',JSON.stringify(await page.locator('#botones-final button').allTextContents()),'(attendu « Mi cuaderno » seul) visible',await page.locator('#al-cuaderno').isVisible(),'| « Jugar otra vez » visible',await page.locator('#otra-vez').isVisible(),'(attendu false)');
console.log('sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")'));
// « Mi cuaderno » : les deux pages, puis retour au menu
await mando.click('#al-cuaderno'); await page.waitForSelector('#cuaderno:not([hidden])',{timeout:30000}); await dormir(900); await foto('15-cuaderno-1');
const hoja=()=>page.evaluate(()=>{const h=document.getElementById('hoja'); return {desborda:h.scrollHeight-h.clientHeight,ancho:h.scrollWidth-h.clientWidth,frases:[...h.querySelectorAll('.frases li')].length,huecos:h.querySelectorAll('.hueco').length,imagenes:[...h.querySelectorAll('img')].filter(i=>i.complete&&i.naturalWidth>0).length,letra:Math.min(...[...h.querySelectorAll('.frases p')].map(p=>parseFloat(getComputedStyle(p).fontSize)))}});
console.log('cahier, consigne',JSON.stringify(await page.locator('#cuaderno-consigna').textContent()),'| page 1',JSON.stringify(await hoja()),'(attendu 5 phrases, 6 blancs, 3 images) | « Jugar otra vez » visible',await page.locator('#otra-vez').isVisible(),'(attendu false)');
await mando.click('.reyes button:nth-child(3)'); console.log('Roi coché',await page.locator('.reyes button.elegido').count());
await mando.click('#cuaderno-paginas button.sig'); await dormir(700); await foto('16-cuaderno-2'); console.log('page 2',JSON.stringify(await hoja()),'(attendu 4 phrases, 8 blancs, 0 image) | pays',JSON.stringify(await page.locator('.pais').allTextContents()),'| « Jugar otra vez » visible',await page.locator('#otra-vez').isVisible(),'(attendu true)');
await mando.click('#cuaderno-menu'); await page.waitForSelector('#menu:not([hidden])',{timeout:30000}); await dormir(600); await foto('17-menu'); console.log('maison → menu | bouton « Mi cuaderno » au menu',await page.locator('#menu-cuaderno').isVisible());
// la félicitation rejouée, passée d'un toucher ; puis le cahier et, à sa dernière page, « Jugar otra vez »
await page.evaluate(()=>{window.__juego.final()}); await page.waitForSelector('#final:not([hidden])',{timeout:300000}); await dormir(1600); await mando.clickXY(512,300); await dormir(500); e=await E();
console.log('un toucher passe la scène : scores',e.cuenta,'| rideau ouvert',e.telon,'| Rois en place',e.llegan.join(','),'| moments',e.momentos.join(','));
await hasta('document.querySelector("#final").classList.contains("listo")',180000);
await mando.click('#al-cuaderno'); await page.waitForSelector('#cuaderno:not([hidden])',{timeout:30000}); await dormir(900); await mando.click('#cuaderno-paginas button.sig'); await dormir(500);
await mando.click('#otra-vez'); await page.waitForSelector('#titulo:not([hidden])',{timeout:120000}); console.log('Jugar otra vez (fin du cahier) → écran titre : oui | cahier caché',await page.locator('#cuaderno').isHidden(),'| sauvegarde',await page.evaluate('localStorage.getItem("reyes-magos-juego")'));
console.log('erreurs console',erreurs,'requêtes externes',ext.length, ext.slice(0,3));
let poids=0; for(const [f,n] of vus) if(!avant.has(f)) poids+=n; console.log('poids des fichiers propres au niveau 4',(poids/1e6).toFixed(1),'Mo');
console.log('son :', JSON.stringify(await page.evaluate(() => { const e = window.__sonido.estado(); return { contexte: e.contexto, musique: e.musica, ambiance: e.ambiente, manquants: e.fallos, joues: e.sonados }; })));
await nav.close();
