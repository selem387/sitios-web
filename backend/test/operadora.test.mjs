// Revisión de prospectos por la operadora (11-dic-2026): lo que se decide en código, sin base, sin red y sin modelo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { textoWhatsApp, celularDe, mensajeRevision, correoRevision, nombreOperadora, ligaPropuestas, ligaWhatsApp } from '../src/prospectos/operadora.js';
import { editarHtml } from '../src/prospectos/agente_operadora.js';
import { letraDe, visibles, ocultas, numeroWa } from '../src/prospectos/rutas.js';

const n = { folio: 'ab12cd', nombre: 'La Trankera', celular: '999 123 4567', telefono: null, resenas: 812, rating: 4.6, giro: 'restaurante', tipo: 'Restaurante',
  opciones: [{ letra: 'A', nombre: 'Uno' }, { letra: 'P', nombre: 'Dos' }, { letra: 'AG', nombre: 'Estrellas' }], redes: { instagram: { usuario: 'latrankera', seguidores: 1200 } } };

test('el WhatsApp usa el texto de Sebastián, una liga de propuestas y firma con intiviso.com', () => {
  const t = textoWhatsApp(n, 'Jessica');
  assert.match(t, /^Hola, equipo de \*La Trankera\*,\nVimos que no tienen página web, donde los pueda encontrar la IA y Google\./);
  assert.ok(t.includes(ligaWhatsApp(n) + '\n') && ligaWhatsApp(n) === ligaPropuestas(n));
  assert.equal((t.match(/https?:\/\//g) || []).length, 2);
  assert.match(t, /\n\nIntiviso\nhttps:\/\/intiviso\.com$/);
});

test('celular a 52 + 10 dígitos y nombre de la operadora por correo', () => {
  assert.equal(celularDe(n), '529991234567');
  assert.equal(celularDe({ celular: '+52 1 55 3575 3914' }), '525535753914');
  assert.equal(celularDe({ telefono: '12345' }), null);
  assert.equal(nombreOperadora('INTIVISO.LAB@gmail.com'), 'Yesica');
});

test('opciones: letra real de cada una y ocultas fuera de lo que ve el prospecto', () => {
  assert.equal(letraDe(n, 3), 'AG');
  const m = { ...n, ocultas: [2] };
  assert.deepEqual(visibles(m).map((o) => o.i), [1, 3]);
  assert.ok(ocultas(m).has(2));
});

test('primer mensaje y correo de revisión llevan las propuestas, los datos y la liga a la sesión', () => {
  const msg = mensajeRevision(n, n.opciones, 'timewins.site');
  // Una sola liga, la del editor del equipo (16-dic-2026): chat a la izquierda, lista arriba y vista a la derecha.
  assert.ok(msg.includes('https://websites.timewins.ai/editor/ab12cd/1'));
  assert.equal((msg.match(/https:\/\//g) || []).length, 1);
  assert.ok(!msg.includes('https://timewins.site/p/ab12cd/3'));
  assert.match(msg, /Generar WhatsApp del negocio/);
  const { asunto, html } = correoRevision(n, { operadora: 'Jessica', liga: 'https://websites.timewins.ai/chat?c=web-prospecto-ab12cd' });
  assert.equal(asunto, 'Revisar propuestas: La Trankera');
  assert.ok(html.includes('chat?c=web-prospecto-ab12cd'));
  assert.ok(html.includes('999 123 4567') && html.includes('@latrankera') && html.includes('812'));
});

test('editarHtml aplica ediciones válidas, respalda el original y rechaza scripts', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'op-'));
  const f = path.join(dir, 'A.html');
  await fs.writeFile(f, '<html><body><h1>Hola mundo</h1><p>Texto</p></body></html>');
  const ok = await editarHtml(f, 'cambia el título', { pedir: async () => ({ data: { ediciones: [{ buscar: '<h1>Hola mundo</h1>', reemplazar: '<h1>Bienvenidos</h1>' }], resumen: 'Cambié el título.' } }) });
  assert.equal(ok.ok, true);
  assert.match(await fs.readFile(f, 'utf8'), /Bienvenidos/);
  assert.match(await fs.readFile(`${f}.orig`, 'utf8'), /Hola mundo/);
  const malo = await editarHtml(f, 'mete un script', { pedir: async () => ({ data: { ediciones: [{ buscar: '<p>Texto</p>', reemplazar: '<p onclick="x()">Texto</p>' }] } }) });
  assert.equal(malo.ok, false);
  assert.doesNotMatch(await fs.readFile(f, 'utf8'), /onclick/);
  const nada = await editarHtml(f, 'imposible', { pedir: async () => ({ data: { ediciones: [], imposible: 'Eso no está en la página.' } }) });
  assert.deepEqual(nada, { ok: false, motivo: 'Eso no está en la página.' });
});

test('lo que escribe un prospecto de la operadora llega al número de Intiviso', () => {
  assert.equal(numeroWa({ operadora: 'intiviso.lab@gmail.com' }), '525535753914');
  assert.notEqual(numeroWa({}), '525535753914');
  assert.equal(numeroWa({ anuncio_wa: '5219990001111' }), '5219990001111', 'el que llegó por el anuncio le escribe al número del anuncio');
  assert.equal(numeroWa({ anuncio_wa: '5219990001111', agencia: { wa: '6145559999' } }), '526145559999');
});

// ---- Etapa 2: WhatsApp, vendedora y pago ----
const { crearPago, esReferenciaProspecto, FRECUENCIAS } = await import('../src/prospectos/vendedora.js');
const OF = await import('../src/prospectos/oferta.js');
const { leerEntrante, cuerpoPlantilla, diez } = await import('../src/prospectos/whatsapp.js');

test('oferta: $10 por publicación por red, 2 redes (Facebook e Instagram), tres frecuencias (diario $600, 3 por semana $260, 2 por semana $180)', () => {
  assert.equal(OF.PRECIO_PUBLICACION, 10);
  assert.equal(OF.REDES_BASE, 2);
  assert.deepEqual(Object.keys(FRECUENCIAS).sort(), ['diario', 'dos', 'tres']);
  assert.equal(FRECUENCIAS.diario.mensual, 600);
  assert.equal(FRECUENCIAS.tres.mensual, 260);
  assert.equal(FRECUENCIAS.dos.mensual, 180);
  for (const f of Object.values(FRECUENCIAS)) assert.equal(f.mensual, f.publicaciones_por_red * 10 * 2);
  assert.equal(OF.mensualDe('tres'), 260);
  assert.equal(OF.mensualDe(null), 600);
  // Solo Facebook e Instagram: con una red sale la mitad; más de 2 se queda en 2 (no se promete TikTok).
  assert.equal(OF.mensualDe('diario', 1), 300);
  assert.equal(OF.mensualDe('diario', 3), 600);
  assert.equal(OF.redesValidas(5), 2);
  assert.equal(OF.redesValidas(undefined), 2);
  assert.equal(OF.redesValidas(0), 2);
  assert.equal(OF.nombreFrecuencia('cuatro'), '4 veces por semana');
});

test('el guion de Ari: sin precio de página ni urgencia; lo de conectar redes queda en la parte de cliente que ya pagó', async () => {
  const { SISTEMA_VENDEDORA: S } = await import('../src/prospectos/vendedora.js');
  assert.doesNotMatch(S, /1,290|2,190|11 de la noche/);
  // 23-dic-2026: hacer las publicaciones no cuesta; publicarlas sí. Mes a mes se paga desde hoy, y se dice en el paso 4, no antes.
  assert.match(S, /El pago mensual se cobra desde hoy, y luego cada mes en la misma fecha/);
  assert.match(S, /No hay mes gratis en el pago mensual/);
  assert.match(S, /si ESTADO\.mes_gratis_prometido es true/);
  // 30-dic-2026: los precios de los planes cambian con el día, así que van en ESTADO y no en el guion fijo.
  assert.match(S, /ESTADO\.calendario\.planes/); assert.match(S, /ESTADO\.calendario\.limite_de_precio/); assert.doesNotMatch(S, /3,600|4,320|7,200|1,350|1,800|No hay fecha límite/);
  const { oferta, paraAri } = await import('../src/calendario/precio_del_dia.js'), vio = '2026-12-30T17:00:00Z', dice = (desde, ahora) => paraAri(oferta({ desde, ahora: new Date(ahora) }));
  assert.deepEqual(dice(vio, '2026-12-30T20:00:00Z'), { planes: [
    '1 año: $4,320 en un solo pago hoy, con el primer mes de regalo (son 13 meses a $332 cada uno y ahorra $3,480 contra pagar mes a mes). Es el que más conviene',
    '3 meses: $1,350 en un solo pago hoy, con el primer mes de regalo (son 4 meses a $337.50 cada uno y ahorra $1,050 contra pagar mes a mes)',
    'Mes a mes: $600 hoy por publicar su primer mes y $600 cada mes, sin mes de regalo'],
    limite_de_precio: 'Los precios de 1 año y 3 meses son solo por hoy, 30 de diciembre, hasta las 11:59 PM hora de Mérida. Después cuestan $7,200 y $1,800.' });
  assert.match(dice(null, vio).limite_de_precio, /solo por el día en que abra los planes en su calendario, hasta las 11:59 PM/);
  const despues = dice(vio, '2026-12-31T06:00:00Z'); assert.match(despues.planes[0], /^1 año: \$7,200 .*\$554.*\$600/); assert.match(despues.planes[1], /^3 meses: \$1,800/); assert.doesNotMatch(JSON.stringify(despues), /conviene|4,320|1,350/); assert.match(despues.limite_de_precio, /Ya terminó.*30 de diciembre/);
  const paso4 = S.indexOf('4. Cuando ya eligió y ajustó su página');
  assert.ok(paso4 > S.indexOf('2. Pregúntale qué le cambiaría'), 'los montos van después de elegir y ajustar');
  assert.match(S.slice(paso4, paso4 + 400), /lo único que paga son sus publicaciones/);
  assert.match(S, /antes no hables de montos/);
  assert.doesNotMatch(S, /GRATIS el primer mes|primer mes de publicaciones en sus redes también es gratis|van de regalo en los tres/);
  assert.match(S, /DE REGALO/);
  assert.match(S, /\$600 al mes/); assert.match(S, /\$260 al mes/); assert.match(S, /\$180 al mes/);
  assert.match(S, /Facebook e Instagram/);
  // No promete TikTok: solo lo menciona para decir que por ahora no.
  for (const m of S.matchAll(/TikTok/g)) assert.match(S.slice(Math.max(0, m.index - 60), m.index + 120), /por ahora publicamos en Facebook e Instagram|No ofrezcas ni prometas/);
  assert.doesNotMatch(S, /Facebook, Instagram y TikTok/);
  const pagado = S.indexOf('SI ESTADO.pago ES "pagado"'), baja = S.indexOf('SI ESTADO.pago ES "baja"'), redes = S.indexOf('usa liga_redes');
  assert.ok(pagado < redes && redes < baja, 'liga_redes va en la parte de "pagado", antes de "baja"');
});

test('la liga de pago cobra solo las publicaciones, en pesos, desde hoy; la página va de regalo', async () => {
  let cuerpo;
  const p = await crearPago({ id: 7, folio: 'ab12cd', nombre: 'La Trankera', dominio_elegido: 'latrankera.online' }, 'diario',
    { crear: async (c) => { cuerpo = c; return { url: 'https://checkout.stripe.com/x', id: 'cs_1' }; } });
  assert.equal(p.mensual, 600);
  assert.equal(cuerpo.mode, 'subscription');
  assert.equal(cuerpo.client_reference_id, 'pro_7');
  assert.ok(esReferenciaProspecto(cuerpo.client_reference_id));
  assert.equal(cuerpo.line_items.length, 1);
  assert.deepEqual(cuerpo.line_items[0].price_data.recurring, { interval: 'month' });
  assert.equal(cuerpo.line_items[0].price_data.unit_amount, 60000);
  assert.equal(cuerpo.line_items[0].price_data.currency, 'mxn');
  // Se cobra hoy y luego cada mes en la misma fecha: sin prueba.
  assert.equal(cuerpo.subscription_data.trial_period_days, undefined);
  assert.equal(cuerpo.subscription_data.metadata.mes_gratis, '0');
  assert.match(cuerpo.line_items[0].price_data.product_data.description, /^Se cobra hoy y luego cada mes en la misma fecha; cancelas cuando quieras\. /);
  assert.doesNotMatch(cuerpo.line_items[0].price_data.product_data.description, /gratis/);
  assert.equal(p.mes_gratis, false);
  // Quien ya lo había elegido con el mes gratis (mes_gratis_prometido) lo conserva: 30 días de prueba con su tarjeta.
  { let c; const g = await crearPago({ id: 7, folio: 'ab12cd', nombre: 'X', mes_gratis_prometido: true }, 'diario', { crear: async (x) => { c = x; return {}; } });
    assert.equal(c.subscription_data.trial_period_days, 30); assert.equal(c.payment_method_collection, 'always'); assert.equal(c.subscription_data.metadata.mes_gratis, '1'); assert.match(c.line_items[0].price_data.product_data.description, /^Primer mes gratis: hoy no se cobra nada/); assert.equal(Math.round((g.primer_cobro - Date.now()) / 86400e3), 30); }
  assert.equal(cuerpo.subscription_data.metadata.oferta, 'pagina_gratis');
  assert.equal(cuerpo.subscription_data.metadata.negocio_id, '7');
  assert.match(JSON.stringify(cuerpo.line_items[0].price_data.product_data), /regalo/i);
  const dos = await crearPago({ id: 7, folio: 'ab12cd', nombre: 'X' }, 'dos', { crear: async () => ({}) });
  assert.equal(dos.mensual, 180);
  assert.equal(cuerpo.subscription_data.metadata.redes, '2');
  assert.match(cuerpo.line_items[0].price_data.product_data.description, /Facebook e Instagram/);
  assert.doesNotMatch(JSON.stringify(cuerpo), /TikTok/);
  // Si solo quiere una red: se calcula con 1.
  let c2;
  const fi = await crearPago({ id: 7, folio: 'ab12cd', nombre: 'X' }, 'diario', { crear: async (c) => { c2 = c; return {}; }, redes: 1 });
  assert.equal(fi.mensual, 300);
  assert.equal(c2.subscription_data.metadata.redes, '1');
  assert.match(c2.line_items[0].price_data.product_data.description, /una red/);
  assert.equal(c2.subscription_data.metadata.red, undefined);
  // Y con la que escogió: el pago dice cuál, para publicar solo en esa.
  let c4; await crearPago({ id: 7, folio: 'ab12cd', nombre: 'X' }, 'diario', { crear: async (c) => { c4 = c; return {}; }, redes: 1, red: 'instagram' });
  assert.equal(c4.line_items[0].price_data.unit_amount, 30000); assert.equal(c4.metadata.red, 'instagram'); assert.equal(c4.subscription_data.metadata.red, 'instagram'); assert.equal(c4.metadata.plan, 'mes');
  assert.match(c4.line_items[0].price_data.product_data.name, /^Publicaciones en tu Instagram: /); assert.match(c4.line_items[0].price_data.product_data.description, /30 publicaciones al mes en tu Instagram, a \$10 cada una/); assert.doesNotMatch(JSON.stringify(c4.line_items), /Facebook/);
  assert.equal(OF.redUnica({ redes_pago: 1, red_pago: 'instagram' }), 'instagram'); for (const x of [{}, null, { redes_pago: 2, red_pago: 'instagram' }, { redes_pago: 1 }, { redes_pago: 1, red_pago: 'toString' }]) assert.equal(OF.redUnica(x), null);
  assert.equal(OF.mensualDe('tres', 2), 260);
  assert.equal(OF.mensualDe('tres', 99), 260, 'más de 2 redes: se queda en 2');
  // Vuelve después de una baja (ya tuvo su mes gratis): se cobra desde hoy, sin prueba.
  let c3, llave;
  const vuelve = await crearPago({ id: 7, folio: 'ab12cd', nombre: 'X', mes_gratis_prometido: true, pago_estado: 'baja', suscripcion_id: 'sub_1' }, 'tres', { crear: async (c, k) => { c3 = c; llave = k; return {}; } });
  assert.equal(vuelve.mes_gratis, false);
  assert.equal(c3.subscription_data.trial_period_days, undefined);
  assert.equal(c3.subscription_data.metadata.mes_gratis, '0');
  assert.doesNotMatch(c3.line_items[0].price_data.product_data.description, /gratis/);
  assert.doesNotMatch(llave, /g30/);
  // La llave de la sesión con mes gratis es distinta a la de antes (Stripe no devuelve una sesión vieja sin prueba).
  let llave2; await crearPago({ id: 7, folio: 'ab12cd', nombre: 'X', mes_gratis_prometido: true }, 'tres', { crear: async (c, k) => { llave2 = k; return {}; } });
  assert.match(llave2, /-g30-[0-9a-f]{16}$/);
  // Tocar dos veces manda lo mismo con la misma llave (Stripe rechaza la llave repetida con otro contenido); otra hora, otra llave.
  const pide = async (iso) => { let x; await crearPago({ id: 7, folio: 'ab12cd', nombre: 'X' }, 'diario', { ahora: new Date(iso), crear: async (c, k) => { x = [JSON.stringify(c), k]; return {}; } }); return x; };
  assert.deepEqual(await pide('2026-12-23T18:01:00Z'), await pide('2026-12-23T18:40:07Z')); assert.notEqual((await pide('2026-12-23T18:01:00Z'))[1], (await pide('2026-12-23T19:01:00Z'))[1]);
  assert.equal(OF.tocaMesGratis({}), false);
  assert.equal(OF.tocaMesGratis({ mes_gratis_prometido: true }), true);
  assert.equal(OF.tocaMesGratis({ mes_gratis_prometido: true, pago_estado: 'baja' }), false);
  assert.equal(OF.tocaMesGratis({ mes_gratis_prometido: true, suscripcion_id: 'sub_9' }), false);
});

test('mensaje entrante de YCloud (directo o reenviado por n8n) y plantilla con sus 3 variables', () => {
  const ev = { type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { from: '+5219991234567', to: '+525535753914', type: 'text', text: { body: '¡Me encantó la 2!' }, wamid: 'wamid.X' } };
  assert.deepEqual(leerEntrante(ev), { de: '9991234567', a: '525535753914', texto: '¡Me encantó la 2!', id: 'wamid.X', nombre: null, payload: null });
  assert.equal(leerEntrante({ body: ev }).texto, '¡Me encantó la 2!');
  assert.equal(leerEntrante([{ body: ev }]).de, '9991234567');
  assert.equal(leerEntrante({}), null);
  assert.equal(diez('+52 1 999 123 4567'), '9991234567');
  const c = cuerpoPlantilla('529991234567', { negocio: 'La Trankera', operadora: 'Jessica', liga: 'https://timewins.site/p/ab12cd' });
  assert.equal(c.to, '+529991234567');
  assert.deepEqual(c.template.components[0].parameters.map((x) => x.text), ['La Trankera', 'Jessica', 'https://timewins.site/p/ab12cd']);
});

test('correo de revisión: explica puntaje 1–10, las 4 mejores con "Ver más" y la nota del reenvío', async () => {
  const O = await import('../src/prospectos/operadora.js');
  const n = { folio: 'wykczb', nombre: 'Café La Habana', opciones: [{}, {}, {}, {}] };
  const { html } = O.correoRevision(n, { operadora: 'Jessica', liga: 'https://websites.timewins.ai/chat?c=x', nota: O.REENVIO_CORREO_FLUJO.nota });
  assert.ok(html.includes('del 1 al 10'));
  assert.ok(html.includes('El negocio verá primero las <b>4 mejor calificadas</b> y un botón <b>"Ver más"</b> para las demás.'));
  assert.ok(O.mensajeRevision(n, n.opciones, 'timewins.site').includes('El negocio verá primero las 4 mejor calificadas y un botón *Ver más* para las demás.'));
  assert.doesNotMatch(html + O.mensajeRevision(n, n.opciones, 'timewins.site'), /3 diseños|3 más|3 mejor/);
  assert.ok(html.includes('Te lo mando otra vez'));
  assert.ok(!O.correoRevision(n, { operadora: 'Jessica', liga: 'x' }).html.includes('Te lo mando otra vez'));
  assert.equal(O.REENVIO_CORREO_FLUJO.folio, 'wykczb');
});

test('Yesica con Y y una sola S en lo que la gente lee, aunque la variable vieja diga Jessica (22-dic-2026)', async () => {
  const viejo = process.env.PROSPECCION_OPERADORAS;
  try {
    process.env.PROSPECCION_OPERADORAS = JSON.stringify({ 'intiviso.lab@gmail.com': 'Jessica' });
    assert.equal(nombreOperadora('intiviso.lab@gmail.com'), 'Yesica');
    const { mensajeManual } = await import('../src/prospectos/arranque.js');
    assert.doesNotMatch(JSON.stringify(mensajeManual({ nombre: 'Tacos', folio: 'ab12cd' })), /Jessica/);
  } finally { if (viejo === undefined) delete process.env.PROSPECCION_OPERADORAS; else process.env.PROSPECCION_OPERADORAS = viejo; }
});
