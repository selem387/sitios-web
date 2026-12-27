// En Chrome de verdad, en tamaños de celular: en el editor de propuestas la conversación siempre se ve (Sebastián,
// 25-dic-2026: "no deja espacio para ver la bitácora de mensajes"). Antes le quedaban 24 px de alto entre los botones y
// el campo de escribir. El servidor es falso: no toca propuestas reales. Se salta si no hay Chrome (en GitHub sí hay).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { conChrome } from './ayuda/cdp.mjs';
import { paginaEditor } from '../src/prospectos/editor.js';

const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find((p) => p && fs.existsSync(p));
const n = { id: 1, folio: 'abc123', token: 'tok12345', nombre: 'Hamburguesas de Prueba', opciones: Array.from({ length: 7 }, (_, k) => ({ nombre: `Diseño ${k + 1}` })), ocultas: [6] };
const chat = Array.from({ length: 8 }, (_, k) => [{ rol: 'yo', texto: `Corrección ${k + 1}: cambia el título de la portada y pon la foto de la hamburguesa.` }, { rol: 'ellos', texto: `Listo, corrección ${k + 1} hecha.` }]).flat();
const hist = chat.filter((m) => m.rol === 'yo').map((m) => ({ pedido: m.texto, resultado: 'aplicado', resumen: 'hecho' }));
const EQUIPO = '/editor/abc123/1', NEGOCIO = '/p/abc123/1/editar';
// Alto a la vista en el navegador (ya sin sus barras): celulares chicos, medianos y grandes.
const TAMANOS = [[320, 460], [360, 560], [360, 640], [390, 664], [412, 780], [430, 932]];

function servidor() {
  const pedidos = [];
  const app = new Hono();
  const vista = (c) => c.html('<body style="margin:0"><div style="height:2000px;background:#fed">Página</div></body>');
  app.get(EQUIPO, (c) => c.html(paginaEditor(n, 1, { chat, etapa: 'revisar' })));
  app.get(NEGOCIO, (c) => c.html(paginaEditor(n, 1, { negocio: true, hist })));
  app.get(`${EQUIPO}/html`, vista); app.get(`${NEGOCIO}/html`, vista);
  app.get(`${EQUIPO}/version`, (c) => c.json({ v: 1 }));
  for (const r of [EQUIPO, NEGOCIO]) app.post(`${r}/pedir`, async (c) => { pedidos.push((await c.req.json()).texto); return c.json({ trabajo: 't1' }); });
  const trabajo = (botones) => (c) => c.json({ estado: 'listo', mensaje: 'Respuesta nueva: ya quedó el cambio.', botones });
  app.get('/editor/trabajo/:id', trabajo(['Aprobar todas', 'Deshacer', 'Siguiente negocio', 'Ver las otras']));
  app.get('/editar/trabajo/:id', trabajo([]));
  const srv = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' });
  return new Promise((r) => srv.once('listening', () => r({ srv, pedidos, base: `http://127.0.0.1:${srv.address().port}` })));
}

// Lo que de verdad se ve: alto de la conversación en pantalla y si el último mensaje y el campo de escribir quedan a la vista.
const MIDE = `(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(), m = q('#msgs'), u = document.querySelector('#msgs').lastElementChild.getBoundingClientRect(), f = q('#f'), c = q('.cab');
  const enCima = (b) => { const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return e; };
  return { alto: Math.min(innerHeight, m.bottom) - Math.max(0, m.top), ultimo: u.bottom <= m.bottom + 1 && u.bottom > m.top + 20 && Boolean(enCima({ left: u.left, width: u.width, top: u.bottom - 12, height: 0 })?.closest('.m')),
    campo: f.top >= m.bottom - 1 && f.bottom <= innerHeight + 1, sinEncimar: c.height === 0 || c.bottom <= m.top + 1, ancho: document.documentElement.scrollWidth <= innerWidth, vista: q('.vista').height }; })()`;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const hasta = async (js, expr) => { for (let k = 0; k < 80; k++) { if (await js(expr)) return; await espera(100); } throw new Error(`no pasó: ${expr}`); };

test('editor en celular: la conversación siempre se ve, también con el teclado abierto', { skip: !CHROME && 'sin Chrome' }, async (t) => {
  const { srv, pedidos, base } = await servidor();
  try {
    await conChrome(CHROME, async (cmd, js) => {
      const tamano = (width, height, mobile = true) => cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
      await cmd('Emulation.setTouchEmulationEnabled', { enabled: true });
      const abrir = async (ruta) => { await cmd('Page.navigate', { url: 'about:blank' }); await cmd('Page.navigate', { url: base + ruta }); await hasta(js, `location.pathname === ${JSON.stringify(ruta)} && document.readyState === 'complete' && Boolean(document.getElementById('msgs'))`); await espera(80); };
      const tocar = async (sel) => {
        const p = await js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}), b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2; return { x, y, libre: e.contains(document.elementFromPoint(x, y)) }; })()`);
        assert.ok(p.libre, `${sel} está tapado o fuera de la pantalla`);
        await cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
        await cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await espera(120);
      };
      const revisa = async (donde, minimo) => {
        await espera(80);
        const r = await js(MIDE);
        assert.ok(r.alto >= minimo, `${donde}: a la conversación le quedan ${r.alto} px (mínimo ${minimo})`);
        assert.ok(r.ultimo, `${donde}: el último mensaje no se ve`);
        assert.ok(r.campo, `${donde}: el campo de escribir quedó fuera`);
        assert.ok(r.sinEncimar, `${donde}: los botones tapan los mensajes`);
        assert.ok(r.ancho, `${donde}: la página se sale de ancho`);
        return r;
      };

      for (const ruta of [EQUIPO, NEGOCIO]) {
        for (const [w, h] of TAMANOS) {
          const donde = `${ruta} ${w}x${h}`;
          await tamano(w, h); await abrir(ruta);
          const sin = await revisa(donde, 160);
          assert.ok(sin.vista > 60, `${donde}: la página se sigue viendo`);
          await tamano(w, h - Math.round(h * 0.42)); // Android con el teclado abierto: la página se encoge
          await revisa(`${donde} con teclado`, 90);
          await tamano(w, h);
          await revisa(`${donde} al cerrar el teclado`, 160);
        }
        await tamano(740, 360); await abrir(ruta);
        await revisa(`${ruta} acostado`, 150);

        // Escribir, enviar y leer: el mensaje y la respuesta quedan a la vista; se puede subir a leer lo anterior.
        await tamano(360, 640); await abrir(ruta);
        await tocar('#t'); await cmd('Input.insertText', { text: 'Pon el título más grande' });
        await tamano(360, 370); await espera(100);
        await tocar('#env');
        assert.equal(await js(`document.querySelector('#msgs .m.yo:last-of-type, #msgs .m.yo:nth-last-child(2)').textContent`), 'Pon el título más grande');
        await revisa(`${ruta} recién enviado`, 90);
        await tamano(360, 640);
        await hasta(js, `document.getElementById('msgs').lastElementChild.textContent.startsWith('Respuesta nueva')`);
        await revisa(`${ruta} con respuesta`, 120);
        await js(`document.getElementById('msgs').scrollTop = 0`); await espera(80);
        assert.ok(await js(`(() => { const m = document.getElementById('msgs'), a = m.firstElementChild.getBoundingClientRect(), b = m.getBoundingClientRect(); return m.scrollHeight > m.clientHeight * 2 && a.top >= b.top && a.top < b.bottom; })()`), 'se puede subir hasta el primer mensaje');

        // "Más" abre los otros botones encima, se pueden tocar, y se cierra al tocar fuera.
        const otro = ruta === EQUIPO ? '#quitar' : '#orig';
        assert.equal(await js(`document.querySelector('${otro}').offsetHeight`), 0);
        await tocar('#mas');
        assert.ok(await js(`[...document.querySelectorAll('#masP a, #masP button')].every((e) => { const b = e.getBoundingClientRect(); return b.height >= 40 && e.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)); })`), 'los botones de "Más" se ven y se pueden tocar');
        await tocar('.marca-cel');
        assert.equal(await js(`document.querySelector('${otro}').offsetHeight`), 0);
      }
      assert.deepEqual(pedidos, ['Pon el título más grande', 'Pon el título más grande']);

      // iPhone: el teclado no encoge la página, solo lo que se ve (visualViewport).
      await tamano(390, 664); await abrir(EQUIPO);
      await js(`Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => 380 }); Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, get: () => 120 }); visualViewport.dispatchEvent(new Event('resize'))`);
      await espera(120);
      const ip = await js(`(() => { const a = document.querySelector('.app').getBoundingClientRect(), m = document.getElementById('msgs').getBoundingClientRect(), f = document.getElementById('f').getBoundingClientRect(); return { arriba: a.top, alto: m.height, abajo: f.bottom }; })()`);
      assert.equal(ip.arriba, 120); assert.ok(ip.alto >= 90, `iPhone con teclado: ${ip.alto} px`); assert.ok(ip.abajo <= 501);

      // Computadora: sin cambios. Chat a la izquierda con todos los botones a la vista y sin "Más".
      await cmd('Emulation.setTouchEmulationEnabled', { enabled: false });
      await tamano(1366, 768, false); await abrir(EQUIPO);
      const pc = await js(`({ mas: document.getElementById('mas').offsetHeight, chat: document.querySelector('.chat').offsetWidth, botones: [...document.querySelectorAll('.fila a, .fila button')].every((e) => e.offsetHeight >= 40), vista: document.querySelector('.vista').offsetHeight })`);
      assert.deepEqual(pc, { mas: 0, chat: 380, botones: true, vista: 768 });
    });
  } finally { srv.close(); srv.closeAllConnections?.(); }
});

test('editor: los botones siguen todos en la página y el teclado de Android encoge la página', () => {
  for (const h of [paginaEditor(n, 1, { chat, etapa: 'revisar' }), paginaEditor(n, 1, { negocio: true, hist })]) {
    assert.match(h, /interactive-widget=resizes-content/);
    assert.match(h, /id="desh"/); assert.match(h, /class="b-quiero"/); assert.match(h, /id="mas"[^>]*aria-controls="masP"/); assert.match(h, /id="masP"/);
  }
});
