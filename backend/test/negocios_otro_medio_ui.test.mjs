// En Chrome de verdad, como lo usa la operadora (23-dic-2026, Yesica): el WhatsApp del negocio no existe, abre su ficha en
// Enviados, toca "No tiene WhatsApp", ve el mensaje y sus redes, y anota por dónde lo mandó. Se salta si no hay Chrome.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { abrirYEsperar } from './ayuda/cdp.mjs';
import { paginaNegocios } from '../src/prospectos/negocios_pagina.js';

const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find((p) => p && fs.existsSync(p));
const base = { f: 'aaaa11', n: 'Burguer Sin Whats', g: 'R', d: 0, o: 'Yesica', tarde: null, p1: 1 };
const ANTES = { ...base, e: 'enviados', s: 'No ha abierto la liga', cel: '+52 999 123 4567', texto: 'Seguimiento', mano: 1 };
const DESPUES = { ...base, e: 'enviados', s: 'No tiene WhatsApp: se le escribió por Messenger', cel: '', texto: 'Seguimiento', sinWa: 1, otroMano: 1, redes: [['Messenger', 'https://m.me/burguer']] };
const PRUEBA = `<script>(async () => {
  const d = document.body.dataset, $ = (s) => document.querySelector(s), ver = async (f) => { for (let i = 0; i < 200; i++) { if (f()) return true; await new Promise((r) => setTimeout(r, 50)); } return false; };
  const copiado = []; navigator.clipboard && (navigator.clipboard.writeText = async (t) => { copiado.push(t); });
  await ver(() => $('[data-abre]')); $('[data-abre]').click();
  await ver(() => $('#d [data-otro]')); d.boton = $('#d [data-otro]').textContent; $('#d [data-otro]').click();
  await ver(() => $('#d [data-hace="por-messenger"]'));
  d.texto = $('#d .msg').textContent; d.ligas = [...document.querySelectorAll('#d .nota a.b2')].map((a) => a.textContent + ' ' + a.href).join('|');
  d.medios = [...document.querySelectorAll('#d [data-hace^=por-]')].map((b) => b.textContent).join('|');
  d.ancho = document.documentElement.scrollWidth <= innerWidth && $('#d').scrollWidth <= $('#d').clientWidth + 1 ? 'cabe' : 'se sale';
  $('#d [data-copia]').click(); await ver(() => $('#d [data-copia]').textContent === 'Copiado'); d.copiado = copiado[0] || '';
  $('#d [data-hace="por-messenger"]').click(); await ver(() => !$('#toast').hidden); d.toast = $('#toast span').textContent;
  await ver(() => /por Messenger/.test($('#list').textContent)); d.lista = $('#list .estado').textContent;
  $('[data-abre]').click(); await ver(() => $('#d [data-hace=deshacer]')); d.despues = $('#d').textContent; d.fin = '1';
})();</script>`;

for (const ancho of [420, 1200]) test(`en Chrome a ${ancho}: sin WhatsApp, lo manda por otro lado y queda anotado`, { skip: !CHROME && 'sin Chrome' }, async () => {
  let item = ANTES; const pedidos = [];
  const srv = http.createServer((q, r) => {
    const j = (x) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(x)); };
    if (q.method === 'POST') pedidos.push(q.url);
    if (q.url === '/negocios') { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(paginaNegocios({ items: [item], cuenta: { email: 'y@x.example' } }).replace('</body>', `${PRUEBA}</body>`)); }
    if (q.url === '/negocios/datos') return j({ items: [item] });
    if (q.url.endsWith('/otro-medio')) return j({ ok: true, texto: 'Hola, equipo de Burguer.\nhttps://x.example/p/aaaa11/abc1234\n', por: [['messenger', 'Abrir su Messenger', 'https://m.me/burguer'], ['correo', 'Escribirle por correo', 'mailto:a@x.example?subject=Hola']], correo: 'a@x.example', tel: '+52 999 123 4567' });
    if (q.url.endsWith('/por-messenger')) { item = DESPUES; return j({ ok: true, mensaje: 'Anotado: se le escribió a Burguer Sin Whats por Messenger. Está en Enviados.' }); }
    r.statusCode = 404; r.end();
  });
  await new Promise((s) => srv.listen(0, '127.0.0.1', s));
  try {
    const d = JSON.parse(await abrirYEsperar(CHROME, `http://127.0.0.1:${srv.address().port}/negocios`, `document.body.dataset.fin === '1' && JSON.stringify(document.body.dataset)`, { ancho }));
    assert.match(d.boton, /No tiene WhatsApp/);
    assert.match(d.texto, /\/p\/aaaa11\/abc1234/); assert.equal(d.copiado, d.texto);
    assert.equal(d.ligas, 'Abrir su Messenger https://m.me/burguer|Escribirle por correo mailto:a@x.example?subject=Hola');
    assert.equal(d.medios, 'Instagram|Messenger|Correo|Otro medio'); assert.equal(d.ancho, 'cabe');
    assert.match(d.toast, /Anotado/); assert.match(d.lista, /se le escribió por Messenger/);
    assert.match(d.despues, /No lo mandé, regresarlo a Por enviar/); assert.ok(!/Enviar seguimiento/.test(d.despues), 'ya no ofrece WhatsApp');
    assert.deepEqual(pedidos, ['/negocios/aaaa11/otro-medio', '/negocios/aaaa11/por-messenger']);
  } finally { srv.closeAllConnections?.(); srv.close(); }
});
