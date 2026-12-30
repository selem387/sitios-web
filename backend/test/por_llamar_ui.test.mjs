// Por llamar en Chrome de verdad, en celular y computadora (30-dic-2026): el operador abre la solapa, ve el teléfono, abre la ficha, llama y anota
// que ya le contestaron. Se salta si no hay Chrome.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { conChrome } from './ayuda/cdp.mjs';
import { paginaNegocios } from '../src/prospectos/negocios_pagina.js';

const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find((p) => p && fs.existsSync(p));
const base = { g: 'R', o: 'Yesica', tarde: null, p1: 1, d: 2 }, cuando = 'el 28 de diciembre, 10:15 a.m.';
const A = { ...base, f: 'aaaa11', n: 'Barbacoa <img src=x onerror=document.title=1>', e: 'llamar', s: 'Abrió su liga el 28 de diciembre, 11:02 a.m.', cel: '+52 999 123 4567', texto: '¿Pudieron ver las propuestas, <img src=x onerror=document.title=1>?', mano: 1, cuando, tel: { n: '+52 999 111 2233', l: '+529991112233', duda: 'También aparece en <img src=x onerror=document.title=2>.', mapa: 'https://maps.google.com/?cid=1' },
  mes: { titulo: 'Sus publicaciones del mes', estado: 'Listas las 30. Toca enviarlas', puede: 'publicaciones', texto: 'Aquí están sus 30 publicaciones', liga: '' } };
const B = { ...base, f: 'bbbb11', n: 'Café Sin Teléfono', e: 'llamar', d: 6, tarde: 'Atrasado: 6 días sin respuesta, el límite es 3', s: 'No tiene WhatsApp: se le escribió por correo', cel: '', sinWa: 1, redes: [['Instagram', 'https://www.instagram.com/x/']], texto: 'Sigue aquí', cuando, tel: { n: '', l: '', duda: 'No tenemos su teléfono. Búscalo en Google Maps antes de llamar.', mapa: null } };
A.vio = [['Leyó el mensaje', 'No se sabe: le llegó, pero WhatsApp no avisa que lo haya leído. Puede no haberlo abierto o tener apagado ese aviso.'], ['Abrió la liga', 'Sí, 2 veces. La última el 28 de diciembre, 11:02 a.m.'], ['Páginas que abrió', '3 de 6 (la 1, la 3 y la 5).'], ['Publicaciones que vio', '12 de 30.'], ['Qué tocó', 'No le gustó la 3 <img src=x onerror=document.title=2>.'], ['Respuesta', 'No ha contestado.']];
const C = { ...base, f: 'cccc11', n: 'Recién Escrito', e: 'enviados', d: 0, s: 'No ha abierto la liga', cel: '+52 999 123 4567', texto: 'x', mano: 1 };

for (const [ancho, alto] of [[360, 780], [390, 844], [1280, 850]]) test(`en Chrome a ${ancho}: la cola, el teléfono y "Ya me contestó"`, { skip: !CHROME && 'sin Chrome' }, async () => {
  let items = [B, A, C]; const pedidos = [];
  const srv = http.createServer((q, r) => {
    const j = (x) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(x)); };
    if (q.method === 'POST') pedidos.push(q.url);
    if (q.url === '/negocios') { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(paginaNegocios({ items, cuenta: { email: 'y@x.example' }, promos: true })); }
    if (q.url === '/negocios/datos') return j({ items });
    if (q.url === '/negocios/aaaa11/contesto') { items = [B, { ...A, e: 'interesados', s: 'Contestó', m: '' }, C]; return j({ ok: true, mensaje: 'Pasó a Interesados.' }); }
    r.statusCode = 404; r.end();
  });
  await new Promise((s) => srv.listen(0, '127.0.0.1', s));
  try {
    await conChrome(CHROME, async (cmd, js) => {
      const espera = async (e) => { for (let i = 0; i < 100; i++) { if (await js(`Boolean(${e})`).catch(() => false)) return; await new Promise((r) => setTimeout(r, 50)); } assert.fail(`no pasó: ${e}`); };
      const foto = async (n) => { if (process.env.FOTOS) fs.writeFileSync(`${process.env.FOTOS}/${n}-${ancho}.png`, Buffer.from((await cmd('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
      const cabe = async (que) => assert.equal(await js(`document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('${que} *')].every(e=>{const r=e.getBoundingClientRect();return !r.width||(r.right<=innerWidth+1&&r.left>=-1)})`), true, `${que} se sale a ${ancho}`);
      await cmd('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: ancho < 700 });
      await cmd('Page.enable'); await cmd('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/negocios#por-llamar` });
      await espera(`document.querySelector('#list li')`);
      assert.equal(await js(`document.querySelector('#tabs [aria-current=true]').textContent.replace(/\\s/g,' ')`), 'Por llamar (2)');
      assert.deepEqual(await js(`[...document.querySelectorAll('#tabs button')].map(b=>b.textContent.replace(/\\s/g,' '))`), ['Por revisar (0)', 'Por enviar (0)', 'Enviados (1)', 'Por llamar (2)', 'Interesados (0)', 'Clientes (0)']);
      assert.match(await js(`document.querySelector('#que').textContent`), /48 horas o más y no han contestado/, 'el criterio a la vista');
      const l = await js(`document.querySelector('#list').innerText`); for (const x of ['+52 999 111 2233', 'Sin teléfono', cuando, 'Abrió su liga', 'Atrasado: 6 días sin respuesta, el límite es 3']) assert.ok(l.includes(x), x); assert.ok(!l.includes('..'), 'sin puntos dobles');
      assert.equal(await js(`(()=>{const t=document.querySelector('#tabs [aria-current=true]').getBoundingClientRect();return t.left>=0&&t.right<=innerWidth})()`), true, 'la solapa queda a la vista');
      await cabe('#list'); await foto('lista');
      await js(`document.querySelector('[data-abre=aaaa11]').click()`); await espera(`document.querySelector('#d').open`); await new Promise((r) => setTimeout(r, 300));
      assert.deepEqual(await js(`[...document.querySelectorAll('#d .dp a,#d .dp button')].map(b=>b.textContent)`), ['Llamar al +52 999 111 2233', 'Qué decir en la llamada', 'Ya me contestó', 'Enviar publicaciones', 'No lo mandé, regresarlo a Por enviar']);
      assert.deepEqual(await js(`[...document.querySelectorAll('#d .dp .b1')].map(b=>b.getAttribute('href'))`), ['tel:+529991112233'], 'un solo botón principal: la llamada');
      assert.equal(await js(`document.querySelector('#d .dp .b2').getAttribute('href')`), '/negocios/aaaa11/promociones');
      // Lo que ya se podía hacer en Enviados se sigue pudiendo.
      assert.deepEqual(await js(`[...document.querySelectorAll('#d .dc button,#d .dc a.b2')].map(b=>b.textContent)`), ['Enviar seguimiento', 'No tiene WhatsApp, mandarlo por otro lado']);
      assert.equal(await js(`document.querySelector('#d .dc form').getAttribute('action')`), '/negocios/aaaa11/seguir');
      // Qué hizo con el mensaje, antes de llamar: arriba del mensaje que se le podría escribir.
      assert.deepEqual(await js(`[...document.querySelectorAll('#d .vio dt')].map((x)=>x.textContent)`), ['Leyó el mensaje', 'Abrió la liga', 'Páginas que abrió', 'Publicaciones que vio', 'Qué tocó', 'Respuesta']);
      assert.match(await js(`document.querySelector('#d .dc').innerText`), /A dónde llamar[^]*Qué hizo con el mensaje[^]*3 de 6 \(la 1, la 3 y la 5\)\.[^]*También puedes escribirle/); await js(`document.querySelector('#d .vio').scrollIntoView({block:'center'})`); await foto('vio');
      assert.equal(await js(`document.querySelectorAll('#d [onerror],#list [onerror]').length`), 0, 'los nombres van escapados'); assert.ok(!/^[12]$/.test(await js('document.title')));
      assert.ok(await js(`document.querySelector('#d .dc').clientHeight>=160`), 'la ficha se puede leer'); assert.ok((await js(`document.querySelector('#d .dc').innerText`)).includes('Le llega al WhatsApp +52 999 123 4567')); await cabe('#d'); await foto('ficha');
      await js(`document.querySelector('[data-cierra]').click();document.querySelector('[data-abre=bbbb11]').click()`); await new Promise((r) => setTimeout(r, 250));
      assert.match(await js(`document.querySelector('#d').innerText`), /No lo tenemos[^]*Búscalo en Google Maps/); assert.equal(await js(`document.querySelectorAll('#d a[href^="tel:"]').length`), 0);
      assert.deepEqual(await js(`[...document.querySelectorAll('#d .dc button,#d .dc a.b2')].map(b=>b.textContent)`), ['Copiar mensaje', 'Abrir su Instagram']); assert.equal(await js(`document.querySelector('[data-abre=bbbb11]').textContent`), 'Ver negocio'); await foto('sin-telefono');
      await js(`document.querySelector('[data-cierra]').click();document.querySelector('[data-abre=aaaa11]').click();document.querySelector('#d [data-hace=contesto]').click()`);
      await espera(`/Por.llamar \\(1\\)/.test(document.querySelector('#tabs').textContent.replace(/\\u00a0/g,' '))&&/Interesados \\(1\\)/.test(document.querySelector('#tabs').textContent)`);
      assert.deepEqual(pedidos, ['/negocios/aaaa11/contesto']);
    });
  } finally { srv.closeAllConnections?.(); srv.close(); }
});
