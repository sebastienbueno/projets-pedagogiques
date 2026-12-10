// Ruban rouge ondulé des titres : liston(texte, largeur) renvoie un SVG. Police 'Liston' (Kaushan Script) : pas de guillemets « ».
let LN=0;
function liston(t,w,st){const id='lp'+(LN++);return `<svg class="liston" style="${st||''}" width="${w}" height="118" viewBox="0 0 ${w} 118"><defs><path id="${id}" d="M70 74 C ${w*.3} 34, ${w*.62} 104, ${w-70} 58"/></defs>
<path d="M14 96 L62 58 L26 34 L74 44 L70 104 Z" fill="#7C3423" stroke="#261D18" stroke-width="5" stroke-linejoin="round"/><path d="M${w-14} 80 L${w-62} 42 L${w-26} 18 L${w-74} 28 L${w-70} 88 Z" fill="#7C3423" stroke="#261D18" stroke-width="5" stroke-linejoin="round"/>
<path d="M60 44 C ${w*.3} 4, ${w*.62} 74, ${w-60} 28 L${w-60} 88 C ${w*.62} 134, ${w*.3} 64, 60 104 Z" fill="#B5402A" stroke="#261D18" stroke-width="6" stroke-linejoin="round"/>
<text font-family="Liston" font-size="50" fill="#FFF3D6"><textPath href="#${id}" startOffset="50%" text-anchor="middle" dominant-baseline="middle">${t}</textPath></text></svg>`}
