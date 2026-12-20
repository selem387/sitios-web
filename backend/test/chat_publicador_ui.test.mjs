// En Chrome de verdad: en el chat de Ari, una propuesta del publicador sale con sus botones dentro del mensaje; tocar
// "Publicar" manda ese botón (no un texto que el cliente pudiera inventar) y el mensaje queda marcado "Aprobada".
// 20-dic-2026. El servidor es falso: solo contesta lo que el chat pregunta. Se salta si no hay Chrome.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { abrirYEsperar } from './ayuda/cdp.mjs';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { paginaChat } from '../src/chat/pagina.js';

const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find((p) => p && fs.existsSync(p));

const PRUEBA = `<script>
(async () => {
  const esperar = async (f) => { for (let i = 0; i < 300; i++) { if (f()) return true; await new Promise((r) => setTimeout(r, 100)); } return false; };
  await esperar(() => document.querySelector('.m.ari .pbtns button'));
  const m = document.querySelector('.m.ari[data-mpub="3"]');
  document.body.dataset.texto = m ? m.textContent.slice(0, 200) : 'sin-mensaje';
  document.body.dataset.botones = [...document.querySelectorAll('[data-mpub="3"] .pbtns button')].map((b) => b.textContent).join('|');
  document.body.dataset.foto = document.querySelector('.m.ari img[src="/parrillada.jpg"]') ? '1' : '0';
  document.querySelector('[data-mpub="3"] .pbtns button').click();
  await esperar(() => document.querySelector('[data-mpub="3"] .pbtns span'));
  document.body.dataset.marca = (document.querySelector('[data-mpub="3"] .pbtns span') || {}).textContent || '';
  document.body.dataset.sis = [...document.querySelectorAll('.sis')].map((x) => x.textContent).join('|');
  document.body.dataset.fin = '1';
})();
</script>`;

test('en Chrome: botones del publicador dentro del mensaje, el clic manda el botón y el mensaje queda aprobado', { skip: !CHROME && 'sin Chrome' }, async () => {
  const enviados = [];
  let aprobado = false;
  // La propuesta llega después de que el chat abrió (lo que había antes de abrirlo ya está en su historial).
  let llegoPropuesta = false;
  const app = new Hono();
  app.get('/chat', (c) => c.html(paginaChat({ marca: 'timewins.ai', url: 'https://websites.timewins.ai' }).replace('</body>', `${PRUEBA}</body>`)));
  app.get('/chat/v1/yo', (c) => c.json({}));
  app.get('/chat/v1/sitio', (c) => c.json({}));
  app.get('/chat/v1/historial', (c) => c.json({ items: [{ de: 'ari', texto: 'Tu página ya está lista.' }], existe: true }));
  app.get('/chat/v1/avisos', (c) => {
    const desde = Number(c.req.query('desde') || 0);
    if (desde >= 999999999999) { setTimeout(() => { llegoPropuesta = true; }, 500); return c.json({ avisos: [], ultimo: 0 }); }
    const todos = !llegoPropuesta ? [] : [
      { id: 1, evento: 'publicador', texto: '', media: [{ tipo: 'imagen', url: '/parrillada.jpg' }], mensaje_pub: 2 },
      { id: 2, evento: 'publicador', texto: '📍 Cuenta destino: Facebook La Trankera\n\nParrillada para 4 a 550', mensaje_pub: 3, botones: [{ texto: '✅ Publicar en Facebook La Trankera', id: 'aaaaaaaaaaaaaaaaaaaaaaaa' }, { texto: '✏️ Cambiar texto', id: 'bbbbbbbbbbbbbbbbbbbbbbbb' }, { texto: '❌ Rechazar', id: 'cccccccccccccccccccccccc' }] },
      ...(aprobado ? [{ id: 3, evento: 'publicador_botones', texto: '', mensaje_pub: 3, botones: [{ texto: '✅ Aprobada: se publica en unos minutos' }] }, { id: 4, evento: 'publicador_aviso', texto: 'Aprobada: sale en unos minutos' }] : []),
    ];
    const lista = todos.filter((a) => a.id > desde);
    return c.json({ avisos: desde >= 999999999999 ? [] : lista, ultimo: todos.at(-1)?.id || 0 });
  });
  app.post('/chat/v1/mensajes', async (c) => { const b = await c.req.json(); enviados.push(b); if (b.boton) aprobado = true; return c.json({ respuestas: [], publicador: true }); });
  const srv = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' });
  await new Promise((r) => srv.once('listening', r));
  const url = `http://127.0.0.1:${srv.address().port}/chat`;
  try {
    const datos = await abrirYEsperar(CHROME, url, `document.body.dataset.fin === '1' && JSON.stringify(document.body.dataset)`);
    const d = JSON.parse(datos);
    const dato = (k) => d[k];
    const body = datos;
    assert.equal(dato('fin'), '1', body);
    assert.match(dato('texto'), /Parrillada para 4 a 550/);
    assert.equal(dato('botones'), '✅ Publicar en Facebook La Trankera|✏️ Cambiar texto|❌ Rechazar');
    assert.equal(dato('foto'), '1', 'la foto de la propuesta se ve en el chat');
    assert.equal(dato('marca'), '✅ Aprobada: se publica en unos minutos');
    assert.match(dato('sis'), /Aprobada: sale en unos minutos/);
    const b = enviados.find((x) => x.boton);
    assert.equal(b.boton, 'aaaaaaaaaaaaaaaaaaaaaaaa');
    assert.equal(b.texto, '✅ Publicar en Facebook La Trankera');
  } finally { srv.close(); }
});
