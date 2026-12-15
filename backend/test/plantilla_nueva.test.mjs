import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANTILLA_NUEVA, PLANTILLA_NUEVA_CUERPO } from '../src/prospectos/ycloud_config.js';
import { textoWhatsApp } from '../src/prospectos/operadora.js';
import { cuerpoPlantilla } from '../src/prospectos/whatsapp.js';

test('la plantilla nueva dice lo mismo que ve la operadora', () => {
  const n = { nombre: 'Café La Habana', folio: 'wykczb' };
  const liga = 'https://timewins.site/p/wykczb';
  const dePlantilla = PLANTILLA_NUEVA_CUERPO.replace('{{1}}', n.nombre).replace('{{2}}', liga);
  assert.equal(dePlantilla, textoWhatsApp(n, 'Jessica', liga));
  assert.equal(PLANTILLA_NUEVA.nombre, 'propuesta_pagina_web_v2');
  assert.equal(PLANTILLA_NUEVA.componentes[0].example.body_text[0].length, 2);
});

test('sin la nueva aprobada, el primer mensaje sigue con la vieja y sus 3 variables', () => {
  const c = cuerpoPlantilla('5299999999', { negocio: 'X', operadora: 'Jessica', liga: 'https://l' });
  assert.notEqual(c.template.name, 'propuesta_pagina_web_v2');
  assert.equal(c.template.components[0].parameters.length, 3);
});

test('la plantilla nueva se manda a Meta una vez, con 2 variables', async () => {
  const m = await import('../src/prospectos/ycloud_config.js');
  const llamadas = [];
  const fetchFn = async (url, o) => {
    const ruta = url.replace(/^https:\/\/api\.ycloud\.com\/v2/, '');
    llamadas.push({ metodo: o.method, ruta, cuerpo: o.body ? JSON.parse(o.body) : null });
    if (ruta.startsWith('/whatsapp/phoneNumbers')) return new Response(JSON.stringify({ items: [{ phoneNumber: '+525535753914', wabaId: 'waba1' }] }), { status: 200 });
    if (o.method === 'GET') return new Response('{}', { status: 404 });
    return new Response(JSON.stringify({ status: 'PENDING' }), { status: 200 });
  };
  process.env.YCLOUD_API_KEY ||= 'prueba';
  const r = await m.configurarPlantillaExtra(m.PLANTILLA_NUEVA, { fetchFn });
  assert.equal(r.creada, true);
  const post = llamadas.find((x) => x.metodo === 'POST');
  assert.equal(post.cuerpo.name, 'propuesta_pagina_web_v2');
  assert.match(post.cuerpo.components[0].text, /\{\{2\}\}\n\nIntiviso\nhttps:\/\/intiviso\.com$/);
});
