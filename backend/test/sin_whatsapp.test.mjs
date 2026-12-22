import test from 'node:test';
import assert from 'node:assert/strict';
import { ligaMessenger, textoOperadora, armarCorreoPlanB, codigoEnTexto, esSinWhatsapp, planB, pasadaEntregas } from '../src/prospectos/sin_whatsapp.js';

const N = { id: 7, folio: 'abc123', nombre: 'Tacos Prueba', correo: 'prueba@example.com', telefono: '9991234567', giro: 'restaurante', baja: false, plan_b_en: null };
const TEXTO = 'Hola, equipo de *Tacos Prueba*,\nVimos que no tienen página web.\nhttps://timewins.site/p/abc123\n\nIntiviso\nhttps://intiviso.com';

test('liga de Messenger a partir de la página de Facebook', () => {
  assert.equal(ligaMessenger('https://www.facebook.com/tacosprueba'), 'https://m.me/tacosprueba');
  assert.equal(ligaMessenger('https://www.facebook.com/profile.php?id=1234567'), 'https://m.me/1234567');
  assert.equal(ligaMessenger('https://www.facebook.com/pages/Tacos/98765'), 'https://m.me/98765');
  assert.equal(ligaMessenger(null), null);
});

test('reconoce el error de Meta de número sin WhatsApp', () => {
  assert.ok(esSinWhatsapp('131026'));
  assert.ok(esSinWhatsapp(131026));
  assert.ok(!esSinWhatsapp('131047'));
  assert.equal(codigoEnTexto('YCloud /whatsapp/messages/sendDirectly 400: {"error":{"whatsappApiError":{"code":131026}}}'), '131026');
});

test('el correo lleva el texto de Sebastián, la liga y la baja', () => {
  const { asunto, html } = armarCorreoPlanB(N, 'https://timewins.site/p/abc123', 'timewins.site');
  assert.match(asunto, /Tacos Prueba/);
  assert.match(html, /Vimos que no tienen página web, donde los pueda encontrar la IA y Google/);
  assert.match(html, /https:\/\/timewins\.site\/p\/abc123/);
  assert.match(html, /https:\/\/intiviso\.com/);
  assert.match(html, /timewins\.site\/baja\/abc123/);
  assert.doesNotMatch(html, /timewins\.ai/);
});

test('el aviso a la operadora trae el mensaje para copiar y las ligas a Instagram y Messenger', () => {
  const t = textoOperadora(N, { motivo: 'sin_whatsapp', cel: '529991234567', correo: { ok: true }, texto: TEXTO,
    redes: { instagram: 'https://www.instagram.com/tacosprueba/', facebook: 'https://www.facebook.com/tacosprueba', messenger: 'https://m.me/tacosprueba' } });
  assert.match(t, /no tiene WhatsApp/);
  assert.match(t, /Ya le mandé el mensaje por correo a prueba@example\.com/);
  assert.match(t, /Instagram: https:\/\/www\.instagram\.com\/tacosprueba\//);
  assert.match(t, /Messenger: https:\/\/m\.me\/tacosprueba/);
  assert.match(t, /Hola, equipo de Tacos Prueba/);
  assert.doesNotMatch(t, /wa\.me/);
});

test('sin WhatsApp, correo ni redes: se le avisa igual para que busque otro contacto', () => {
  const t = textoOperadora({ ...N, correo: null }, { motivo: 'sin_celular', cel: null, correo: null, texto: TEXTO, redes: { instagram: null, facebook: null, messenger: null } });
  assert.match(t, /no tiene un celular válido/);
  assert.match(t, /No tiene correo/);
  assert.match(t, /No lo descartes: búscale otro contacto/);
});

function baseFalsa(negocio) {
  const llamadas = [];
  const q = async (sql, params = []) => {
    llamadas.push({ sql, params });
    if (/UPDATE prospeccion\.negocios SET wa_invalido/.test(sql)) { if (negocio.plan_b_en) return { rows: [] }; negocio.plan_b_en = new Date(); return { rows: [{ ...negocio }] }; }
    if (/SELECT \* FROM prospeccion\.negocios WHERE id/.test(sql)) return { rows: [{ ...negocio }] };
    return { rows: [] };
  };
  return { q, llamadas };
}

test('plan B: marca el negocio, manda el correo y avisa a la operadora una sola vez', async () => {
  const n = { ...N };
  const { q, llamadas } = baseFalsa(n);
  const correos = [];
  const avisos = [];
  const deps = { q, correo: async (x, liga) => { correos.push({ a: x.correo, liga }); return { contactId: 'c1' }; },
    redes: async () => ({ instagram: 'https://www.instagram.com/tacosprueba/', facebook: null, messenger: null }),
    avisar: async (x, texto) => { avisos.push(texto); return { web: 1, telegram: 1 }; } };
  const r = await planB(n, { motivo: 'sin_whatsapp', codigo: '131026', cel: '529991234567', liga: 'https://timewins.site/p/abc123', texto: TEXTO }, deps);
  assert.equal(r.correo.ok, true);
  assert.equal(correos.length, 1); assert.equal(correos[0].a, 'prueba@example.com');
  assert.match(correos[0].liga, /^https:\/\/timewins\.site\/p\/abc123\/[a-z0-9]{7}$/);
  const pegar = avisos[0].match(/https:\/\/timewins\.site\/p\/abc123\/[a-z0-9]{7}/)?.[0];
  assert.ok(pegar && pegar !== correos[0].liga, 'lo que se pega en sus redes lleva otra liga que el correo');
  assert.equal(avisos.length, 1);
  assert.match(avisos[0], /Instagram: https:\/\/www\.instagram\.com\/tacosprueba\//);
  assert.ok(llamadas.some((l) => /INSERT INTO prospeccion\.envios/.test(l.sql) && l.params.includes('prueba@example.com')));
  const otra = await planB(n, { motivo: 'sin_whatsapp' }, deps);
  assert.equal(otra.ya, true);
  assert.equal(correos.length, 1);
  assert.equal(avisos.length, 1);
});

test('pasada de entregas: solo el fallo 131026 reciente entra al plan B; los viejos solo se anotan', async () => {
  const ahora = new Date();
  const envios = [
    { id: 1, negocio_id: 7, destino: '529991234567', creado: ahora, detalle: { ycloud_id: 'm1', enviado: ahora.toISOString(), variables: { liga: 'https://timewins.site/p/abc123' }, texto: TEXTO } },
    { id: 2, negocio_id: 8, destino: '529990000000', creado: ahora, detalle: { ycloud_id: 'm2', enviado: ahora.toISOString() } },
    { id: 3, negocio_id: 9, destino: '529990000001', creado: ahora, detalle: { ycloud_id: 'm3', enviado: '2026-12-01T00:00:00Z' } },
  ];
  const estados = { m1: { status: 'failed', errorCode: '131026', errorMessage: 'Message undeliverable' }, m2: { status: 'delivered' }, m3: { status: 'failed', errorCode: '131026' } };
  const n = { ...N };
  const { q } = baseFalsa(n);
  const qq = async (sql, params) => (/FROM prospeccion\.envios v WHERE v\.canal='whatsapp'/.test(sql) ? { rows: envios } : q(sql, params));
  const planes = [];
  const r = await pasadaEntregas({ q: qq, estado: async (id) => estados[id], desde: new Date(ahora.getTime() - 60000).toISOString(),
    deps: { q: qq, correo: async () => ({ contactId: 'c' }), redes: async () => ({ instagram: null, facebook: null, messenger: null }), avisar: async (x, t) => { planes.push(t); return {}; } } });
  assert.equal(r.revisados, 3);
  assert.equal(r.entregados, 1);
  assert.deepEqual(r.fallidos.map((f) => f.envio), [1]);
  assert.equal(r.otros[0].envio, 3);
  assert.equal(r.otros[0].viejo, true);
  assert.equal(planes.length, 1);
});
