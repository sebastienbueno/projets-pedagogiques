// Los gestos del alumno, de verdad, para las pruebas: MODO=pc (teclado + ratón, sin pantalla táctil) o MODO=tableta (solo dedos).
// En la tableta no se usa ninguna tecla: las flechas son un dedo que mueve la palanca, Espacio es otro dedo en el botón Acción
// (los dos a la vez, como con los dos pulgares) y cada clic es un toque. Sin MODO: la prueba de siempre (teclado, 1024 × 640).
export const MODO = process.env.MODO || '';
export const CONTEXTO = {
  '': { viewport: { width: 1024, height: 640 }, hasTouch: true },
  pc: { viewport: { width: 1366, height: 650 } },                                    // PC del aula: pantalla de 1366 × 768, lo que queda dentro de la ventana del navegador
  tableta: { viewport: { width: 1280, height: 760 }, hasTouch: true, isMobile: true },   // tableta de 11 pulgadas en horizontal, con la barra del navegador
}[MODO];
const DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

export async function crearMando(page) {
  if (MODO !== 'tableta') return {
    modo: MODO || 'clásico', down: t => page.keyboard.down(t), up: t => page.keyboard.up(t), press: t => page.keyboard.press(t),
    click: (s, o) => page.click(s, o), clickXY: (x, y) => page.mouse.click(x, y),
    async drag(x1, y1, x2, y2) { await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 8 }); await page.mouse.up(); },
  };
  const cdp = await page.context().newCDPSession(page), dedos = new Map(), teclas = new Set(); let libre = 10;
  // touchStart / touchMove llevan todos los dedos que están en la pantalla; touchEnd, solo el dedo que se levanta.
  const punto = (id, p) => ({ id, x: Math.round(p.x), y: Math.round(p.y), radiusX: 12, radiusY: 12, force: 1 });
  const enviar = tipo => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: [...dedos].map(([id, p]) => punto(id, p)) });
  const levantar = async id => { const p = dedos.get(id); if (!p) return; dedos.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [punto(id, p)] }); };
  const pausa = ms => new Promise(r => setTimeout(r, ms));
  const toque = async (x, y, ms = 70) => { const id = libre++; dedos.set(id, { x, y }); await enviar('touchStart'); await pausa(ms); await levantar(id); await pausa(30); };
  const centro = async s => {
    const l = page.locator(s).first(); await l.waitFor({ state: 'visible', timeout: 30000 });
    const b = await l.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 };
  };
  async function palanca() {                      // el pulgar izquierdo: va al centro de la palanca y la empuja hacia donde digan las « teclas »
    let x = 0, y = 0; for (const t of teclas) { x += DIR[t][0]; y += DIR[t][1]; }
    if (!x && !y) { await levantar(0); return; }
    const c = await centro('#palanca'), l = Math.hypot(x, y), p = { x: c.x + x / l * c.r * 0.62, y: c.y + y / l * c.r * 0.62 };
    if (!dedos.has(0)) { dedos.set(0, { x: c.x, y: c.y }); await enviar('touchStart'); await pausa(40); }
    dedos.set(0, p); await enviar('touchMove');
  }
  return {
    modo: 'tableta',
    async down(t) { if (!DIR[t]) throw new Error('tecla sin gesto táctil: ' + t); teclas.add(t); await palanca(); },
    async up(t) { teclas.delete(t); await palanca(); },
    async press(t) {                              // Espacio / E: el pulgar derecho en el botón Acción (si el juego lo ha quitado, no hay gesto)
      if (!['Space', 'KeyE'].includes(t)) throw new Error('tecla sin gesto táctil: ' + t);
      if (!await page.locator('#accion').isVisible()) { console.log('   (tableta : bouton Acción absent, pas de geste)'); return; }
      const c = await centro('#accion'); await toque(c.x, c.y);
    },
    async click(s) { const c = await centro(s); await toque(c.x, c.y); },
    clickXY: (x, y) => toque(x, y),
    async drag(x1, y1, x2, y2) {                  // un dedo que arrastra (desplazar la hoja del cuaderno)
      const id = libre++; dedos.set(id, { x: x1, y: y1 }); await enviar('touchStart');
      for (let k = 1; k <= 8; k++) { dedos.set(id, { x: x1 + (x2 - x1) * k / 8, y: y1 + (y2 - y1) * k / 8 }); await enviar('touchMove'); await pausa(30); }
      await levantar(id); await pausa(60);
    },
    dedos: () => dedos.size,
  };
}
