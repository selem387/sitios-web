// Correo y WhatsApp propios de cada operadora (16-dic-2026). Pruebas de la regla (dominio propio, código), del chat de la
// operadora, del envío desde su correo, del plan B que espera su correo y de la página /mi-envio de punta a punta.
// Con PRUEBAS_PG_URL (en CI hay un Postgres) también corre contra una base real.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import * as R from '../src/prospectos/remitente.js';
import { planB, pasadaPendientes } from '../src/prospectos/sin_whatsapp.js';
import { registrarMiEnvio } from '../src/prospectos/mi_envio.js';

/** Almacén en memoria con la misma forma que el de Postgres. */
export function almacenMemoria() {
  const m = new Map();
  return {
    m,
    async leer(c) { return m.has(c) ? { ...m.get(c) } : null; },
    async guardar(c, campos) { const x = { cuenta: c, intentos: 0, codigos: [], ...(m.get(c) || {}), ...campos }; m.set(c, x); return { ...x }; },
    async todos() { return [...m.values()]; },
  };
}
const mxSi = async () => true;
const JESSICA = 'intiviso.lab@gmail.com';

test('correo de envío: rechaza Gmail, Hotmail, Outlook, Yahoo e iCloud (de cualquier país) y acepta dominio propio', () => {
  for (const c of ['ana@gmail.com', 'ana@googlemail.com', 'ana@hotmail.com', 'ana@hotmail.es', 'ana@outlook.com.mx', 'ana@live.com.mx', 'ana@yahoo.com.ar', 'ana@icloud.com', 'ana@me.com', 'ana@proton.me', 'ana@prodigy.net.mx']) {
    const r = R.revisarCorreo(c);
    assert.equal(r.ok, false, c);
    assert.match(r.motivo, /Gmail, Hotmail/);
  }
  for (const c of ['jessica@intiviso.com', 'Ventas@Mi-Empresa.com.MX ', 'ana@mail.empresa.com']) assert.equal(R.revisarCorreo(c).ok, true, c);
  assert.equal(R.revisarCorreo('no es correo').ok, false);
  assert.equal(R.revisarCorreo('ana@intiviso').ok, false);
});

test('el dominio tiene que recibir correo (MX)', async () => {
  assert.equal(await R.tieneMx('intiviso.com', { resolver: async () => [{ exchange: 'mx.intiviso.com' }] }), true);
  assert.equal(await R.tieneMx('noexiste.mx', { resolver: async () => { const e = new Error('x'); e.code = 'ENOTFOUND'; throw e; } }), false);
  const almacen = almacenMemoria();
  const r = await R.pedirCodigo(JESSICA, 'jessica@noexiste.mx', { almacen, mx: async () => false, enviar: async () => assert.fail('no debe mandar') });
  assert.equal(r.ok, false);
  assert.match(r.motivo, /no recibe correo/);
});

test('código: llega al correo que escribió, valida con el bueno, cuenta intentos, vence y limita 5 por hora', async () => {
  const almacen = almacenMemoria();
  const mandados = [];
  const enviar = async (correo, codigo) => { mandados.push({ correo, codigo }); return { entregado: true }; };
  let r = await R.pedirCodigo(JESSICA, ' Jessica@Intiviso.com ', { almacen, enviar, mx: mxSi, codigo: '123456' });
  assert.deepEqual(r, { ok: true, correo: 'jessica@intiviso.com' });
  assert.deepEqual(mandados, [{ correo: 'jessica@intiviso.com', codigo: '123456' }]);
  assert.equal((await R.remitenteDe(JESSICA, { almacen })).validado, false);
  assert.equal(almacen.m.get(JESSICA).codigo_hash.includes('123456'), false, 'el código no se guarda en claro');
  r = await R.confirmarCodigo(JESSICA, '000000', { almacen });
  assert.equal(r.ok, false);
  assert.match(r.motivo, /Te quedan 4 intentos/);
  r = await R.confirmarCodigo(JESSICA, '123 456', { almacen });
  assert.deepEqual(r, { ok: true, correo: 'jessica@intiviso.com' });
  const rem = await R.remitenteDe(JESSICA, { almacen });
  assert.equal(rem.validado, true);
  assert.equal(rem.correo, 'jessica@intiviso.com');
  assert.equal((await R.confirmarCodigo(JESSICA, '123456', { almacen })).ok, false, 'el código sirve una sola vez');

  // Vence a los 10 minutos.
  const a2 = almacenMemoria();
  const t0 = new Date('2026-12-16T20:00:00Z');
  await R.pedirCodigo('otra@x.com', 'ana@empresa.mx', { almacen: a2, enviar, mx: mxSi, codigo: '654321', ahora: t0 });
  r = await R.confirmarCodigo('otra@x.com', '654321', { almacen: a2, ahora: new Date(+t0 + 11 * 60000) });
  assert.match(r.motivo, /venció/);

  // Cinco intentos fallidos agotan el código.
  await R.pedirCodigo('otra@x.com', 'ana@empresa.mx', { almacen: a2, enviar, mx: mxSi, codigo: '111111', ahora: t0 });
  for (let i = 0; i < 5; i++) await R.confirmarCodigo('otra@x.com', '999999', { almacen: a2, ahora: t0 });
  r = await R.confirmarCodigo('otra@x.com', '111111', { almacen: a2, ahora: t0 });
  assert.equal(r.ok, false);

  // Máximo 5 códigos por hora.
  const a3 = almacenMemoria();
  for (let i = 0; i < 5; i++) assert.equal((await R.pedirCodigo('z@x.com', 'ana@empresa.mx', { almacen: a3, enviar, mx: mxSi, ahora: t0 })).ok, true);
  r = await R.pedirCodigo('z@x.com', 'ana@empresa.mx', { almacen: a3, enviar, mx: mxSi, ahora: t0 });
  assert.match(r.motivo, /5 códigos/);
  assert.equal((await R.pedirCodigo('z@x.com', 'ana@empresa.mx', { almacen: a3, enviar, mx: mxSi, ahora: new Date(+t0 + 61 * 60000) })).ok, true);

  // Si el código no salió, no se promete nada.
  r = await R.pedirCodigo('w@x.com', 'ana@empresa.mx', { almacen: almacenMemoria(), enviar: async () => ({ entregado: false, error: 'sin proveedor' }), mx: mxSi });
  assert.equal(r.ok, false);
  assert.match(r.motivo, /No pude mandar el código a ana@empresa\.mx/);
});

test('chat de la operadora: registra su correo y el código sin pasar por la IA; el correo de un negocio no lo toca', async () => {
  const almacen = almacenMemoria();
  const mandados = [];
  const deps = { almacen, mx: mxSi, codigo: '246810', enviar: async (c, k) => { mandados.push([c, k]); return { entregado: true }; }, alValidar: async () => ({ dominio: false, enviados: 0 }) };
  assert.equal(await R.turnoRemitente(JESSICA, 'cámbiale el color a la 2', deps), null);
  assert.equal(await R.turnoRemitente(JESSICA, 'su correo es contacto@tacos.mx, ponlo en el pie', deps), null, 'un correo dentro de un pedido no es su registro');
  let r = await R.turnoRemitente(JESSICA, 'jessica@gmail.com', deps);
  assert.match(r.texto, /No puede ser de Gmail/);
  r = await R.turnoRemitente(JESSICA, 'jessica@intiviso.com', deps);
  assert.match(r.texto, /Te mandé un código de 6 dígitos a jessica@intiviso\.com/);
  assert.deepEqual(mandados, [['jessica@intiviso.com', '246810']]);
  assert.equal(await R.turnoRemitente('sin-pendiente@x.com', '123456', deps), null, 'sin código pendiente, 6 dígitos no se interceptan');
  r = await R.turnoRemitente(JESSICA, 'código 246810', deps);
  assert.equal(r.validado, true);
  assert.match(r.texto, /jessica@intiviso\.com quedó validado/);
  assert.match(r.texto, /dominio quede autenticado/);
  // Ya validada, un correo suelto es de un negocio; para cambiar el suyo dice "mi correo".
  assert.equal(await R.turnoRemitente(JESSICA, 'contacto@tacos.mx', deps), null);
  r = await R.turnoRemitente(JESSICA, 'mi correo de envío es jessica@intiviso.com', deps);
  assert.match(r.texto, /ya es tu correo de envío validado/);
});

test('el correo al negocio sale DESDE su correo validado, con su nombre y las respuestas a ella', async () => {
  const almacen = almacenMemoria();
  const msj = { para: 'contacto@tacos.mx', asunto: 'Propuestas', html: '<p>hola</p>' };
  await assert.rejects(R.enviarComoOperadora(JESSICA, msj, { almacen, dominio: async () => ({ listo: true }), enviar: async () => assert.fail() }), (e) => e.pendiente === 'sin_correo');
  await almacen.guardar(JESSICA, { correo: 'jessica@intiviso.com', correo_validado: new Date(), nombre: 'Jessica' });
  await assert.rejects(R.enviarComoOperadora(JESSICA, msj, { almacen, dominio: async () => ({ listo: false, estado: 'not_started', proveedor: 'resend' }), enviar: async () => assert.fail() }), (e) => e.pendiente === 'dominio');
  const salieron = [];
  const r = await R.enviarComoOperadora(JESSICA, msj, { almacen, dominio: async (d) => { assert.equal(d, 'intiviso.com'); return { listo: true, proveedor: 'resend' }; }, enviar: async (m) => { salieron.push(m); return { id: 'em_1' }; } });
  assert.deepEqual(salieron, [{ from: 'Jessica · Intiviso <jessica@intiviso.com>', to: ['contacto@tacos.mx'], subject: 'Propuestas', html: '<p>hola</p>', reply_to: 'jessica@intiviso.com' }]);
  assert.deepEqual(r, { via: 'resend', id: 'em_1', desde: 'jessica@intiviso.com' });
});

test('dominio en Resend: lee el estado y si no existe lo da de alta para tener los registros DNS (no manda nada)', async () => {
  const antes = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = 're_prueba';
  const llamadas = [];
  const llamar = async (url, o) => {
    llamadas.push([o.method, url]);
    const j = o.method === 'POST' ? { id: 'd1', name: 'intiviso.com', status: 'not_started', records: [{ type: 'TXT', name: 'resend._domainkey', value: 'p=MIG', status: 'not_started' }] } : { data: [] };
    return { ok: true, json: async () => j };
  };
  const r = await R.estadoDominio('intiviso.com', { llamar });
  assert.equal(r.listo, false);
  assert.equal(r.registros[0].nombre, 'resend._domainkey');
  assert.deepEqual(llamadas.map((l) => l[0]), ['GET', 'POST']);
  assert.ok(llamadas.every((l) => !l[1].includes('/emails')));
  const ok = await R.estadoDominio('intiviso.com', { llamar: async () => ({ ok: true, json: async () => ({ data: [{ id: 'd1', name: 'intiviso.com', status: 'verified' }] }) }) });
  assert.equal(ok.listo, true);
  if (antes === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = antes;
  assert.deepEqual(await R.estadoDominio('intiviso.com'), antes ? await R.estadoDominio('intiviso.com') : { proveedor: null, listo: false, estado: 'sin_proveedor' });
});

test('WhatsApp propio: número de 10 dígitos; el de Jessica es el de Intiviso; listo solo si está dado de alta en YCloud', async () => {
  assert.equal(R.whatsappValido('55 3575 3914'), '525535753914');
  assert.equal(R.whatsappValido('+52 1 55 3575 3914'), '525535753914');
  assert.equal(R.whatsappValido('12345'), null);
  const almacen = almacenMemoria();
  assert.equal(await R.whatsappDe(JESSICA, { almacen }), '525535753914');
  const leer = async () => [{ numero: '525535753914', estado: 'CONNECTED' }];
  assert.deepEqual(await R.whatsappListo(JESSICA, { almacen, leer }), { numero: '525535753914', listo: true, estado: 'CONNECTED' });
  assert.equal((await R.guardarWhatsapp('nueva@x.com', '9991234567', { almacen })).whatsapp, '529991234567');
  assert.deepEqual(await R.whatsappListo('nueva@x.com', { almacen, leer }), { numero: '529991234567', listo: false, motivo: 'no_dado_de_alta' });
});

/** Base falsa mínima para el plan B (negocios y envíos en memoria). */
function baseFalsa(negocio) {
  const envios = [];
  const q = async (sql, p = []) => {
    if (/UPDATE prospeccion\.negocios SET wa_invalido/.test(sql)) { if (negocio.plan_b_en) return { rows: [] }; negocio.plan_b_en = new Date(); return { rows: [{ ...negocio }] }; }
    if (/INSERT INTO prospeccion\.envios/.test(sql)) { if (!envios.some((v) => v.negocio_id === p[0])) envios.push({ id: envios.length + 1, negocio_id: p[0], canal: 'correo', dominio: p[1], destino: p[2], estado: /'pendiente'/.test(sql) ? 'pendiente' : 'enviado', detalle: JSON.parse(p[3]), creado: new Date() }); return { rows: [] }; }
    if (/FROM prospeccion\.envios v\s+JOIN/.test(sql)) return { rows: envios.filter((v) => v.estado === 'pendiente' && (!p[0] || v.detalle.operadora === p[0])).map((v) => ({ ...v, nombre: negocio.nombre, folio: negocio.folio, correo_negocio: negocio.correo, baja: negocio.baja })) };
    if (/UPDATE prospeccion\.envios SET estado='enviado'/.test(sql)) { const v = envios.find((x) => x.id === p[0]); v.estado = 'enviado'; Object.assign(v.detalle, JSON.parse(p[1])); return { rows: [] }; }
    return { rows: [] };
  };
  return { q, envios };
}

test('plan B sin correo de envío validado: el correo queda pendiente, se le pide a ella, y sale desde su correo al validarlo', async () => {
  const almacen = almacenMemoria();
  const n = { id: 7, folio: 'abc123', nombre: 'Tacos Prueba', correo: 'contacto@tacos.mx', telefono: null, giro: 'restaurante', baja: false, plan_b_en: null, operadora: JESSICA };
  const { q, envios } = baseFalsa(n);
  const enviar = (dominioListo, salieron) => (x, liga, dominio, operadora) => R.enviarComoOperadora(operadora, { para: x.correo, asunto: 'a', html: liga }, { almacen, dominio: async () => ({ listo: dominioListo, proveedor: 'resend' }), enviar: async (m) => { salieron.push(m); return { id: 'em' }; } });
  const salieron = [];
  const avisos = [];
  const r = await planB(n, { motivo: 'sin_celular', liga: 'https://timewins.site/p/abc123', texto: 'Hola' },
    { q, correo: enviar(true, salieron), redes: async () => ({ instagram: null, facebook: null, messenger: null }), avisar: async (x, t) => { avisos.push(t); return {}; } });
  assert.equal(r.correo.pendiente, 'sin_correo');
  assert.equal(salieron.length, 0, 'sin su correo validado no sale nada');
  assert.equal(envios[0].estado, 'pendiente');
  assert.equal(envios[0].detalle.operadora, JESSICA);
  assert.match(avisos[0], /quedó pendiente/);
  assert.match(avisos[0], /no Gmail ni Hotmail/);

  // Valida su correo, pero el dominio todavía no está autenticado: sigue esperando.
  await almacen.guardar(JESSICA, { correo: 'jessica@intiviso.com', correo_validado: new Date(), nombre: 'Jessica' });
  let p = await pasadaPendientes({ q, operadora: JESSICA, enviar: enviar(false, salieron) });
  assert.deepEqual([p.enviados, p.esperan], [0, 1]);
  // Dominio listo: sale desde su correo.
  p = await pasadaPendientes({ q, operadora: JESSICA, enviar: enviar(true, salieron) });
  assert.equal(p.enviados, 1);
  assert.equal(salieron[0].from, 'Jessica · Intiviso <jessica@intiviso.com>');
  assert.deepEqual(salieron[0].to, ['contacto@tacos.mx']);
  assert.equal(envios[0].estado, 'enviado');
  assert.equal((await pasadaPendientes({ q, operadora: JESSICA, enviar: enviar(true, salieron) })).enviados, 0, 'no sale dos veces');
});

/** Candado falso de operador: cabecera x-prueba = cuenta. */
const operadorFalso = async (c) => {
  const quien = c.req.header('x-prueba');
  if (!quien) return { res: c.text('Solo para el equipo (operadores de timewins.ai).', 403) };
  return { cuenta: { email: quien, operador: quien === 'sebastian@iaprop.tech' ? 'general' : 'operadora' } };
};

test('página /mi-envio de punta a punta: pide el correo, manda el código, lo valida y Sebastián ve a todas', async () => {
  const almacen = almacenMemoria();
  const mandados = [];
  const app = new Hono();
  registrarMiEnvio(app, operadorFalso, { almacen, mx: mxSi, enviar: async (c, k) => { mandados.push([c, k]); return { entregado: true }; },
    dominio: async () => ({ listo: false, estado: 'not_started', registros: [{ tipo: 'TXT', nombre: 'resend._domainkey', valor: 'p=MIG', prioridad: null }] }),
    whatsapp: async () => ({ numero: '525535753914', listo: true }), alValidar: async () => ({ dominio: false, enviados: 0 }) });
  const yo = { 'x-prueba': JESSICA };
  const form = (o) => ({ method: 'POST', headers: { ...yo, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() });
  assert.equal((await app.request('/mi-envio')).status, 403);
  let html = await (await app.request('/mi-envio', { headers: yo })).text();
  assert.match(html, /Sin validar/);
  assert.match(html, /no Gmail, Hotmail/);
  let res = await app.request('/mi-envio/correo', form({ correo: 'jessica@hotmail.com' }));
  assert.equal(res.status, 303);
  assert.match(decodeURIComponent(res.headers.get('location')), /No puede ser de Gmail/);
  res = await app.request('/mi-envio/correo', form({ correo: 'jessica@intiviso.com' }));
  assert.match(decodeURIComponent(res.headers.get('location')), /Te mandé un código de 6 dígitos a jessica@intiviso\.com/);
  assert.equal(mandados.length, 1);
  html = await (await app.request('/mi-envio', { headers: yo })).text();
  assert.match(html, /Te mandé un código a jessica@intiviso\.com/);
  res = await app.request('/mi-envio/codigo', form({ codigo: '000000' }));
  assert.match(decodeURIComponent(res.headers.get('location')), /Ese código no es/);
  res = await app.request('/mi-envio/codigo', form({ codigo: mandados[0][1] }));
  assert.match(decodeURIComponent(res.headers.get('location')), /jessica@intiviso\.com quedó validado/);
  html = await (await app.request('/mi-envio', { headers: yo })).text();
  assert.match(html, /falta autenticar el dominio/);
  assert.match(html, /\+525535753914 <b[^>]*>listo para enviar/);
  assert.doesNotMatch(html, /Todas las operadoras/);
  await app.request('/mi-envio/nombre', form({ nombre: 'Jessica <b>' }));
  assert.equal((await R.remitenteDe(JESSICA, { almacen })).nombre, 'Jessica b');
  // Sebastián ve a todas y los registros DNS de su propio dominio.
  await almacen.guardar('sebastian@iaprop.tech', { correo: 'sebastian@intiviso.com', correo_validado: new Date() });
  html = await (await app.request('/mi-envio', { headers: { 'x-prueba': 'sebastian@iaprop.tech' } })).text();
  assert.match(html, /Todas las operadoras/);
  assert.match(html, /jessica@intiviso\.com/);
  assert.match(html, /resend\._domainkey/);
});

const PG = process.env.PRUEBAS_PG_URL;
test('con Postgres real: tabla de remitentes, código y plan B pendiente que sale al validar', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  const pg = (await import('pg')).default;
  const base = await (await import('./ayuda/pg.mjs')).basePropia('remitente');
  const pool = new pg.Pool({ connectionString: base.url, max: 2 });
  const q = (s, p = []) => pool.query(s, p);
  try {
    await q(`CREATE SCHEMA prospeccion`);
    await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, folio text, nombre text, correo text, telefono text, giro text, baja boolean NOT NULL DEFAULT false, operadora text, revision_estado text, dominio_envio text)`);
    await q(`CREATE TABLE prospeccion.envios (id serial PRIMARY KEY, negocio_id int NOT NULL, canal text NOT NULL, paso int NOT NULL, dominio text, destino text, estado text NOT NULL,
      detalle jsonb NOT NULL DEFAULT '{}', creado timestamptz NOT NULL DEFAULT now(), UNIQUE (negocio_id, canal, paso))`);
    const almacen = R.almacenPg(q);
    const mandados = [];
    const r = await R.pedirCodigo(JESSICA, 'jessica@intiviso.com', { almacen, mx: mxSi, enviar: async (c, k) => { mandados.push(k); return { entregado: true }; } });
    assert.equal(r.ok, true);
    assert.equal((await R.confirmarCodigo(JESSICA, '000000', { almacen })).ok, false);
    assert.equal((await q(`SELECT intentos FROM prospeccion.remitentes WHERE cuenta=$1`, [JESSICA])).rows[0].intentos, 1);
    assert.equal((await R.confirmarCodigo(JESSICA, mandados[0], { almacen })).ok, true);
    await R.guardarNombre(JESSICA, 'Jessica', { almacen });
    const fila = (await q(`SELECT * FROM prospeccion.remitentes WHERE cuenta=$1`, [JESSICA])).rows[0];
    assert.equal(fila.correo, 'jessica@intiviso.com');
    assert.ok(fila.correo_validado);
    assert.equal(fila.codigo_hash, null);

    const n = (await q(`INSERT INTO prospeccion.negocios (folio, nombre, correo, giro, operadora) VALUES ('abc123','Tacos Prueba','contacto@tacos.mx','restaurante',$1) RETURNING *`, [JESSICA])).rows[0];
    const salieron = [];
    let listo = false;
    const correo = (x, liga, dominio, op) => R.enviarComoOperadora(op, { para: x.correo, asunto: 'a', html: liga }, { almacen, dominio: async () => ({ listo, proveedor: 'resend' }), enviar: async (m) => { salieron.push(m); return { id: 'em' }; } });
    const pb = await planB(n, { motivo: 'sin_celular', liga: 'https://timewins.site/p/abc123', texto: 'Hola' }, { q, correo, redes: async () => ({ instagram: null, facebook: null, messenger: null }), avisar: async () => ({}) });
    assert.equal(pb.correo.pendiente, 'dominio');
    assert.equal((await q(`SELECT estado FROM prospeccion.envios WHERE negocio_id=$1`, [n.id])).rows[0].estado, 'pendiente');
    listo = true;
    const p = await pasadaPendientes({ q, operadora: JESSICA, enviar: correo });
    assert.equal(p.enviados, 1);
    assert.equal(salieron[0].from, 'Jessica · Intiviso <jessica@intiviso.com>');
    const v = (await q(`SELECT estado, detalle FROM prospeccion.envios WHERE negocio_id=$1`, [n.id])).rows[0];
    assert.equal(v.estado, 'enviado');
    assert.equal(v.detalle.desde, 'jessica@intiviso.com');
  } finally {
    await pool.end();
    await base.borrar();
  }
});
