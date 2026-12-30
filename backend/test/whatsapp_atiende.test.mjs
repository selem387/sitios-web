// Ari solo atiende lo de la página; lo demás pasa al equipo de Intiviso; y se apaga cuando alguien escribe desde
// WhatsApp Business (12-dic-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { entrante, leerSaliente, leerEntrante, clasificarTema, textoPasoAEquipo } = await import('../src/prospectos/whatsapp.js');

const entranteYC = (from, body, wamid = 'wamid.E1') => ({ id: 'evt_1', type: 'whatsapp.inbound_message.received',
  whatsappInboundMessage: { id: 'yc1', wamid, from: `+52${from}`, to: '+525535753914', type: 'text', text: { body } } });
const ecoYC = (to, body, tipo = 'whatsapp.smb.message.echoes') => ({ id: 'evt_2', type: tipo, apiVersion: 'v2',
  whatsappMessage: { id: 'yc2', wamid: 'wamid.S1', from: '+525535753914', to: `+52${to}`, type: 'text', text: { body }, status: 'sent' } });

function escenario({ negocio = { id: 7, nombre: 'Tacos Don Pepe', folio: 'F7', wa_humano: false }, tema = 'pagina', propio = false } = {}) {
  const r = { guardados: [], cambios: [], avisos: [], enviados: [], atendidos: [], trabajos: [], clasificados: [] };
  const deps = {
    db: {
      buscar: async (cel) => (cel === '9991234567' ? negocio : null),
      guardar: async (id, de, texto, ext) => { if (r.guardados.some((g) => g.ext && g.ext === ext)) return false; r.guardados.push({ id, de, texto, ext }); return true; },
      esPropio: async () => propio,
      actualizar: async (id, c) => { r.cambios.push(c); Object.assign(negocio, c); },
      platica: async () => 'NOSOTROS: Hola, te armamos 3 propuestas de página',
    },
    atender: async (n, t) => { r.atendidos.push(t); return { respuestas: ['¡Qué gusto! ¿Cuál te gustó más?'] }; },
    avisar: async (n, l) => { r.avisos.push(l.join('\n')); },
    enviar: async (n, t) => { r.enviados.push(t); },
    clasificar: async (x) => { r.clasificados.push(x); return { tema, motivo: tema === 'otro' ? 'pregunta por un pedido' : 'habla de su página' }; },
    operadora: async () => 'Jessica',
    segundoPlano: (f) => r.trabajos.push(f()),
  };
  return { r, deps, negocio, listo: () => Promise.all(r.trabajos) };
}

test('lee el mensaje que el equipo manda desde WhatsApp Business (eco de YCloud), directo o reenviado por n8n', () => {
  const ev = ecoYC('9991234567', 'Hola, soy Jessica');
  assert.deepEqual(leerSaliente(ev), { a: '9991234567', texto: 'Hola, soy Jessica', ids: ['wamid.S1', 'yc2'], id: 'yc2', en: null });
  assert.equal(leerSaliente({ body: ev }).a, '9991234567');
  assert.equal(leerSaliente([{ body: ev }]).a, '9991234567');
  assert.equal(leerSaliente(ecoYC('9991234567', 'x', 'whatsapp.smb.message.created')).a, '9991234567');
  // Lo que manda la API (estatus) y lo que escribe el cliente no son ecos.
  assert.equal(leerSaliente({ type: 'whatsapp.message.updated', whatsappMessage: { to: '+529991234567', type: 'text', text: { body: 'x' } } }), null);
  assert.equal(leerSaliente(entranteYC('9991234567', 'hola')), null);
  assert.equal(leerEntrante(ecoYC('9991234567', 'x')), null);
});

test('mensaje de su página: Ari lo atiende como antes', async () => {
  const { r, deps, listo } = escenario();
  assert.deepEqual(await entrante(entranteYC('9991234567', 'Me gustó la 2, ¿le cambian el color?'), deps), { atiende: true });
  await listo();
  assert.equal(r.clasificados.length, 1);
  assert.match(r.clasificados[0].plat, /propuestas/);
  assert.deepEqual(r.atendidos, ['Me gustó la 2, ¿le cambian el color?']);
  assert.equal(r.enviados.length, 0);
  assert.match(r.avisos[0], /Ari: ¡Qué gusto!/);
});

test('mensaje que no es de la página: lo pasa al equipo de Intiviso, avisa a la operadora y Ari se apaga', async () => {
  const { r, deps, negocio, listo } = escenario({ tema: 'otro' });
  assert.deepEqual(await entrante(entranteYC('9991234567', '¿Ya está mi pedido de lonas?'), deps), { atiende: true });
  await listo();
  assert.equal(r.atendidos.length, 0);
  assert.deepEqual(r.enviados, [textoPasoAEquipo('Jessica')]);
  assert.match(r.enviados[0], /Jessica, del equipo de Intiviso/);
  assert.equal(negocio.wa_humano, true);
  assert.equal(negocio.wa_humano_motivo, 'no_es_pagina');
  assert.match(r.avisos[0], /no es de su página: ¿Ya está mi pedido de lonas\?/);
  assert.match(r.avisos[0], /Ari ya no le contesta/);
  // El siguiente mensaje ya no lo contesta Ari ni se clasifica: solo se avisa.
  await entrante(entranteYC('9991234567', '¿Me pasas la factura?', 'wamid.E2'), deps);
  await listo();
  assert.equal(r.clasificados.length, 1);
  assert.equal(r.atendidos.length, 0);
  assert.equal(r.enviados.length, 1);
  assert.match(r.avisos[1], /la llevas tú/);
});

test('si alguien del equipo escribe desde WhatsApp Business, Ari se apaga en esa conversación', async () => {
  const { r, deps, negocio, listo } = escenario();
  assert.deepEqual(await entrante(ecoYC('9991234567', 'Hola, soy Jessica, ¿te llamo?'), deps), { atiende: true, operador: true });
  await listo();
  assert.equal(negocio.wa_humano, true);
  assert.equal(negocio.wa_humano_motivo, 'operador_app');
  assert.deepEqual(r.guardados.map((g) => g.de), ['operadora']);
  assert.match(r.avisos[0], /desde WhatsApp Business/);
  // Lo que contesta el prospecto después ya no lo atiende Ari.
  await entrante(entranteYC('9991234567', 'Sí, llámame'), deps);
  await listo();
  assert.equal(r.atendidos.length, 0);
  assert.equal(r.clasificados.length, 0);
  // Un segundo eco no repite el aviso.
  await entrante({ ...ecoYC('9991234567', 'Te marco'), whatsappMessage: { ...ecoYC('9991234567', 'Te marco').whatsappMessage, wamid: 'wamid.S2' } }, deps);
  await listo();
  assert.equal(r.avisos.filter((a) => /WhatsApp Business:/.test(a)).length, 1);
});

test('eco de un número que no es prospecto, o de un mensaje que mandó el bot: no apaga nada', async () => {
  const a = escenario();
  assert.deepEqual(await entrante(ecoYC('5550001111', 'Hola cliente'), a.deps), { atiende: false, operador: true });
  const b = escenario({ propio: true });
  assert.deepEqual(await entrante(ecoYC('9991234567', '¡Qué gusto!'), b.deps), { atiende: true, propio: true });
  assert.equal(b.negocio.wa_humano, false);
  assert.equal(b.r.avisos.length, 0);
});

test('mensaje de alguien que no es prospecto: Ari no lo toca', async () => {
  const { r, deps } = escenario();
  assert.deepEqual(await entrante(entranteYC('5550001111', 'Hola, quiero cotizar'), deps), { atiende: false });
  assert.equal(r.guardados.length + r.clasificados.length + r.trabajos.length, 0);
});

test('el clasificador lee el JSON del modelo y, si falla, deja que Ari siga', async () => {
  const resp = (t) => async () => ({ content: [{ type: 'text', text: t }] });
  assert.equal((await clasificarTema({ plat: '', texto: 'factura', llamar: resp('{"tema":"otro","motivo":"pide factura"}') })).tema, 'otro');
  assert.equal((await clasificarTema({ plat: '', texto: 'me gustó', llamar: resp('Claro: {"tema": "pagina", "motivo": "opina"}') })).tema, 'pagina');
  assert.equal((await clasificarTema({ plat: '', texto: 'x', llamar: async () => { throw new Error('caído'); } })).tema, 'pagina');
  assert.equal((await clasificarTema({ plat: '', texto: 'x', llamar: resp('no sé') })).tema, 'pagina');
});

test('"BAJA": queda de baja sin pasar por Ari, con cualquier mensaje; con sus palabras, a quien le llegaron tarjetas; en duda decide una persona', async () => {
  const con = (texto, wa_carrusel, wa_humano = false) => { const s = escenario({ negocio: { id: 7, nombre: 'Tacos Don Pepe', folio: 'F7', wa_humano, wa_carrusel } }); return entrante(entranteYC('9991234567', texto), s.deps).then(() => s.listo()).then(() => s); };
  for (const [t, humano] of [['BAJA', false], ['Baja.', false], ['baja, por favor', true]]) {
    const s = await con(t, [1, 2, 3, 4], humano);
    assert.equal(s.negocio.baja, true, t);
    assert.equal(s.r.atendidos.length, 0);
    assert.match(s.r.avisos[0], /pidió la baja/);
  }
  assert.notEqual((await con('¿Me bajan el precio?', [1, 2, 3, 4])).negocio.baja, true);
  // Los demás mensajes también le dicen "responda BAJA".
  assert.equal((await con('BAJA', undefined)).negocio.baja, true);
  // 30-dic-2026: el mensaje dice "Si no les interesa, nos avisan y no les volvemos a escribir".
  for (const t of ['No me interesa', 'No, gracias', 'Hola buenas tardes, no nos interesa, gracias.', 'Ya no me escriban por favor', 'No quiero más mensajes', 'dejen de molestar', 'No']) {
    const s = await con(t, [1, 2, 3, 4]); assert.equal(s.negocio.baja, true, t); assert.equal(s.r.atendidos.length, 0, t);
  }
  for (const t of ['No me interesa publicar en redes, pero la página sí', 'por el momento no', '¿Quién les dio mi número?', 'no me interesan las publicaciones', '¿No me interesa?', 'No gracias, ya tenemos página', 'Gracias pero no', 'Ya no', '¿Pueden dejar de escribirme?', 'Número equivocado', 'Ahorita no, gracias', 'De momento no']) {
    const s = await con(t, [1, 2, 3, 4]); assert.notEqual(s.negocio.baja, true, t); assert.equal(s.negocio.wa_humano, true, t); assert.equal(s.r.atendidos.length, 0, t); assert.match(s.r.avisos[0], /Quizá no quiere/);
  }
  for (const t of ['Me encantó, ¿cuánto cuesta?', '¿Me bajan el precio?', 'Nos interesa', 'A ver', 'Notable']) assert.notEqual((await con(t, [1, 2, 3, 4])).negocio.wa_humano, true, t);
  // A quien no le llegaron tarjetas le contesta Ari, como antes. Y un "no" a media plática contesta otra cosa.
  { const s = await con('No me interesa', undefined); assert.notEqual(s.negocio.baja, true); assert.equal(s.r.atendidos.length, 1); }
  const K = await import('../src/prospectos/carrusel.js'); for (const x of ['No', 'No, gracias', 'No quiero nada más', 'No queremos nada más, gracias', 'No quiero que cambien la foto', 'No necesito dominio, ya tengo uno', 'No me gustó la 3', '¿Me bajan el precio?']) assert.equal(K.quiereBaja(x, { primera: false }), null, x);
  for (const x of ['No me interesa', 'No me interesa eso', 'no me interesan las publicaciones', 'Quiten este teléfono', 'Quiten mi número']) assert.equal(K.quiereBaja(x, { primera: false }), 'duda', x);
  for (const x of ['Ya no me escriban', 'No quiero más mensajes', 'Quítenme de su lista', 'Elimíneme de su lista', 'Stop', 'No autorizo que me escriban', 'Dejen de molestar', 'Déjenme en paz', 'Le pido no me mande mensajes', 'No manden mensajes', 'Por favor ya no manden nada', 'Favor de no volver a escribir', 'Bórrenme de sus contactos']) assert.equal(K.quiereBaja(x, { primera: false }), 'baja', x);
  // La coma cambia lo que dice.
  for (const x of ['No, manden más', 'No. Manden más', 'No, envíen más', 'No, me interesa', 'No, nos interesa', 'Hola, no, me interesa']) for (const primera of [true, false]) assert.notEqual(K.quiereBaja(x, { primera }), 'baja', x);
  assert.equal(K.quiereBaja('No, no nos interesa, gracias'), 'baja'); assert.equal(K.quiereBaja('Hola, no me interesa'), 'baja'); assert.equal(K.quiereBaja('No, ya no me escriban', { primera: false }), 'duda');
  // Lo que la lista de frases no reconoce lo dice el clasificador, en cualquier plática: Ari no contesta.
  { const s = escenario(); s.deps.clasificar = async () => ({ tema: 'pagina', no_escribir: true }); await entrante(entranteYC('9991234567', 'Qué lata con ustedes, ya basta'), s.deps); await s.listo(); assert.equal(s.negocio.wa_humano, true); assert.notEqual(s.negocio.baja, true); assert.equal(s.r.atendidos.length, 0); assert.equal(s.r.enviados.length, 0); assert.match(s.r.avisos[0], /Quizá no quiere/); }
  assert.equal((await clasificarTema({ plat: '', texto: 'ya basta', llamar: async () => ({ content: [{ text: '{"tema":"pagina","no_escribir":true}' }] }) })).no_escribir, true); assert.equal((await clasificarTema({ plat: '', texto: 'x', llamar: async () => ({ content: [{ text: '{"tema":"pagina","no_escribir":false}' }] }) })).no_escribir, undefined);
  // Un cliente que ya pagó no pierde sus publicaciones por escribir BAJA: lo ve una persona.
  { const s = escenario({ negocio: { id: 7, nombre: 'Tacos Don Pepe', folio: 'F7', wa_humano: false, wa_carrusel: [1, 2, 3, 4], pago_estado: 'pagado' } }); await entrante(entranteYC('9991234567', 'BAJA'), s.deps); await s.listo(); assert.notEqual(s.negocio.baja, true); assert.equal(s.negocio.wa_humano, true); assert.equal(s.r.atendidos.length, 0); assert.match(s.r.avisos[0], /es cliente y escribió/); }
});
