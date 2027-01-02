import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

delete process.env.PROSPECCION_DATABASE_URL;
process.env.PROSPECCION_WEBHOOK_CLAVE = 'clave-prueba';
const auto = await import('../src/prospectos/automaticos.js');
const seg = await import('../src/prospectos/seguimiento.js');
const bien = await import('../src/prospectos/bienvenida.js');

// Base falsa mínima: guarda config y responde a lo que preguntan estos módulos.
function baseFalsa({ abrio = [], precio = [], negocio = null } = {}) {
  const cfg = new Map(), sql = [];
  const q = async (t, p = []) => {
    sql.push([t, p]);
    if (/INSERT INTO prospeccion.config/.test(t)) { cfg.set(p[0], p[1]); return { rows: [] }; }
    if (/FROM prospeccion.config/.test(t)) return { rows: [...cfg].filter(([k]) => p[0].includes(k)).map(([clave, valor]) => ({ clave, valor })) };
    if (/primera_vista/.test(t)) return { rows: abrio };
    if (/oferta_hasta BETWEEN|oferta_hasta >/.test(t)) return { rows: precio };
    if (/INSERT INTO prospeccion.envios/.test(t)) return { rows: [{ id: 1 }] };
    if (/SELECT \* FROM prospeccion.negocios WHERE publicador_cliente_id/.test(t)) return { rows: negocio && p[0] === negocio.publicador_cliente_id ? [negocio] : [] };
    if (/SELECT destino FROM prospeccion.envios/.test(t)) return { rows: [{ destino: '5219991234567' }] };
    return { rows: [] };
  };
  return { q, cfg, sql };
}

test('los interruptores nacen apagados y solo cambian con cambiar()', async () => {
  const b = baseFalsa();
  assert.deepEqual(await auto.interruptores({ q: b.q, fresco: true }), { seguimiento: false, bienvenida: false, revision_telegram: false, carrusel: false, calentamiento: false, entrega: false, mes: false, planes: false, cobro_planes: false, publicar_mes: false, aviso9: false, fila_mes: false, estudio_giro: false, estudio_textos: false, ofertas: false, ofertas_dueno: false, resenas_100: false, tono_propio: false, ideas: false, tendencias_mes: false, resultados: false, resultados_pesan: false, fechas_locales: false, revision_dueno: false, ver_carrusel: false, ver_prueba: false, turnos: false, turnos_prueba: false, anuncio: false, anuncio_solo: false, anuncio_rehacer: false, anuncio_ghl: false, anuncio_meta: false, pedir_fotos: false, pedir_fotos_wa: false, analizador_clientes: false });
  await auto.cambiar('bienvenida', true, { q: b.q });
  assert.equal((await auto.interruptores({ q: b.q, fresco: true })).bienvenida, true);
  await assert.rejects(() => auto.cambiar('otro', true, { q: b.q }), /desconocido/);
});

test('seguimiento apagado solo lista, no manda nada', async () => {
  const b = baseFalsa({ abrio: [{ id: 1, folio: 'abc1', nombre: 'Tacos Don Pepe', destino: '521999' }], precio: [{ id: 2, folio: 'xyz2', nombre: 'Estética Luz', destino: '521998' }] });
  let mandados = 0;
  const r = await seg.pasadaSeguimiento({ mandar: false, q: b.q, plantillaLista: async () => true, enviarPlantilla: async () => { mandados++; }, enviarTexto: async () => { mandados++; }, dominio: 'x.test', ahora: '2026-12-12T18:00:00Z' });
  assert.equal(r.activo, false);
  assert.equal(r.abrio.length, 1);
  assert.equal(r.precio.length, 0); // el recordatorio de precio está apagado desde el 17-dic-2026 (página de regalo, sin fecha límite)
  assert.equal(mandados, 0);
  assert.ok(!b.sql.some(([t]) => /INSERT INTO prospeccion.envios/.test(t)));
});

test('seguimiento encendido sin plantilla aprobada no manda la de "abrió"', async () => {
  const b = baseFalsa({ abrio: [{ id: 1, folio: 'abc1', nombre: 'Tacos', destino: '521999' }] });
  let mandados = 0;
  const r = await seg.pasadaSeguimiento({ que: 'abrio', mandar: true, q: b.q, plantillaLista: async () => false, enviarPlantilla: async () => { mandados++; }, dominio: 'x.test', ahora: '2026-12-12T18:00:00Z' });
  assert.equal(r.plantilla_aprobada, false);
  assert.equal(mandados, 0);
});

test('seguimiento encendido con plantilla aprobada manda dentro del horario y fuera no', async () => {
  const b = baseFalsa({ abrio: [{ id: 1, folio: 'abc1', nombre: 'Tacos', destino: '521999' }] });
  const vars = [];
  const deps = { que: 'abrio', mandar: true, q: b.q, plantillaLista: async () => true, enviarPlantilla: async (id, dest, nom, v) => { vars.push(v); return { id: 'y1' }; }, dominio: 'x.test' };
  await seg.pasadaSeguimiento({ ...deps, ahora: '2026-12-13T04:00:00Z' }); // 10 pm Mérida
  assert.equal(vars.length, 0);
  const r = await seg.pasadaSeguimiento({ ...deps, ahora: '2026-12-12T18:00:00Z' }); // 12 pm Mérida
  assert.deepEqual(r.mandados, ['abc1']);
  assert.equal(vars[0][0], 'Tacos'); assert.match(vars[0][1], /^https:\/\/x\.test\/p\/abc1\/[a-z0-9]{7}$/);
});

test('el recordatorio de precio está apagado y su texto ya no tiene precio de página ni urgencia', () => {
  assert.equal(seg.RECORDATORIO_PRECIO_ACTIVO, false);
  const t = seg.textoRecordatorio({ nombre: 'Tacos', liga_enviada: false });
  assert.match(t, /regalo/);
  assert.doesNotMatch(t, /1,?290|2,?190|11 de la noche|hoy/);
  assert.ok(t.length < 500);
});

test('seguimiento: la pasada de precio no manda nada aunque esté encendido', async () => {
  const b = baseFalsa({ precio: [{ id: 2, folio: 'xyz2', nombre: 'Estética Luz', destino: '521998' }] });
  let mandados = 0;
  const r = await seg.pasadaSeguimiento({ que: 'precio', mandar: true, q: b.q, enviarTexto: async () => { mandados++; }, dominio: 'x.test', ahora: '2026-12-13T02:00:00Z' });
  assert.equal(mandados, 0);
  assert.deepEqual(r.precio, []);
});

test('la plantilla de seguimiento tiene sus dos variables y opción de baja', () => {
  const cuerpo = seg.PLANTILLA_SEGUIMIENTO.cuerpo;
  assert.match(cuerpo, /\{\{1\}\}/);
  assert.match(cuerpo, /\{\{2\}\}/);
  assert.match(JSON.stringify(seg.PLANTILLA_SEGUIMIENTO.componentes), /BAJA/);
});

test('bienvenida: con liga explica los pasos y que sus publicaciones arrancan al conectar (sin mes gratis)', () => {
  const t = bien.textoBienvenida({ nombre: 'Tacos', opcion_elegida: 2, dominio_elegido: 'tacosdonpepe.com' }, { liga: 'https://publicador.test/x', frecuencia: 'Todos los días' });
  assert.match(t, /tacosdonpepe\.com/);
  assert.match(t, /propuesta 2/);
  assert.match(t, /Tus publicaciones \(todos los días\) arrancan/);
  assert.doesNotMatch(t, /gratis/);
  assert.match(t, /https:\/\/publicador\.test\/x/);
  assert.match(t, /no tengo/);
  // Con mes gratis: no dice "Recibimos tu pago"; dice que hoy no se cobró nada y la fecha y el monto del primer cobro.
  const g = bien.textoBienvenida({ nombre: 'Tacos', opcion_elegida: 2, dominio_elegido: 'tacosdonpepe.com' }, { liga: 'https://publicador.test/x', frecuencia: 'Todos los días', mesGratis: { hasta: new Date('2027-01-20T18:00:00Z'), mensual: 600 } });
  assert.doesNotMatch(g, /Recibimos tu pago/);
  assert.match(g, /quedó activado tu mes gratis/);
  assert.match(g, /Hoy no se te cobró nada; tu primer cobro \(\$600\) es el miércoles, 20 de enero/);
  assert.match(g, /tacosdonpepe\.com/);
});

test('plan de una sola red: solo se le pide esa y se le dice que solo se publica ahí', () => {
  const ig = { nombre: 'Tacos', opcion_elegida: 2, dominio_elegido: 'tacosdonpepe.com', redes_pago: 1, red_pago: 'instagram' }, liga = 'https://publicador.test/x';
  for (const modo of ['oauth', 'socio']) { const t = bien.textoBienvenida(ig, { liga, modo }); assert.match(t, /en cuanto conectes tu Instagram /); assert.match(t, /Solo publicamos en tu Instagram\./); assert.doesNotMatch(t, /conectes tu Facebook/); }
  assert.match(bien.textoBienvenida(ig, {}), /en cuanto conectes tu Instagram\. En un momento/);
  const fb = { red: 'facebook', nombre: 'Tacos', estado: 'activa' }, insta = { red: 'instagram', usuario: '@t', estado: 'activa' };
  assert.match(bien.textoConectadas([fb, insta], 'activa', 'instagram'), /Publicamos solo en tu Instagram, como en tu plan\./);
  assert.match(bien.textoConectadas([fb], 'activa', 'instagram'), /No vi un Instagram/); assert.doesNotMatch(bien.textoConectadas([fb], 'activa', 'instagram'), /Publicamos solo/);
  assert.doesNotMatch(bien.textoConectadas([fb], 'activa', 'facebook'), /No vi un Instagram/);
  assert.doesNotMatch(bien.textoConectadas([fb, insta], 'activa'), /Publicamos solo/);
});

test('después del pago con bienvenida apagada no le escribe al cliente pero sí avisa con la liga', async () => {
  const b = baseFalsa();
  process.env.PUBLICADOR_SERVICIO_CLAVE = 'svc';
  const llamadas = [];
  const fetchFn = async (url, o) => { llamadas.push([url, o.headers, JSON.parse(o.body)]); return { ok: true, status: 200, json: async () => ({ cliente_id: 'cli_1', url: 'https://publicador.test/conectar/abc' }) }; };
  let escritos = 0; const avisos = [];
  const r = await bien.despuesDelPago({ id: 7, folio: 'f7', nombre: 'Tacos' }, { q: b.q, fetchFn, encendida: false, enviar: async () => { escritos++; }, avisar: async (n, l) => { avisos.push(...l); } });
  assert.equal(r.liga, 'https://publicador.test/conectar/abc');
  assert.equal(r.bienvenida, false);
  assert.equal(escritos, 0);
  assert.match(llamadas[0][0], /\/v1\/servicio\/conexiones\/meta\/liga$/);
  assert.equal(llamadas[0][1]['x-servicio'], 'svc');
  assert.equal(llamadas[0][2].externo.id, '7');
  assert.equal(llamadas[0][2].webhook.secreto, bien.secretoWebhook(7));
  assert.ok(avisos.some((l) => l.includes('https://publicador.test/conectar/abc')));
  assert.ok(avisos.some((l) => /apagada/.test(l)));
  delete process.env.PUBLICADOR_SERVICIO_CLAVE;
});

test('después del pago con bienvenida encendida le manda la bienvenida con la liga', async () => {
  const b = baseFalsa();
  process.env.PUBLICADOR_SERVICIO_CLAVE = 'svc';
  const fetchFn = async () => ({ ok: true, status: 200, json: async () => ({ cliente_id: 'cli_1', url: 'https://publicador.test/conectar/abc' }) });
  const textos = [];
  const r = await bien.despuesDelPago({ id: 7, folio: 'f7', nombre: 'Tacos' }, { q: b.q, fetchFn, encendida: true, enviar: async (n, t) => { textos.push(t); } });
  assert.equal(r.bienvenida, true);
  assert.match(textos[0], /https:\/\/publicador\.test\/conectar\/abc/);
  delete process.env.PUBLICADOR_SERVICIO_CLAVE;
});

test('modo socio: manda la liga de Facebook del negocio y explica los pasos de socio a Jessica y al cliente', async () => {
  const b = baseFalsa();
  process.env.PUBLICADOR_SERVICIO_CLAVE = 'svc';
  const cuerpos = [];
  const fetchFn = async (url, o) => { cuerpos.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ cliente_id: 'cli_1', url: 'https://publicador.test/socio/k1', modo: 'socio' }) }; };
  const textos = [], avisos = [];
  const n = { id: 8, folio: 'f8', nombre: 'Café Rico', redes: { facebook: { url: 'https://www.facebook.com/cafe.rico' } } };
  const r = await bien.despuesDelPago(n, { q: b.q, fetchFn, encendida: true, enviar: async (x, t) => { textos.push(t); }, avisar: async (x, l) => { avisos.push(...l); } });
  assert.equal(r.modo, 'socio');
  assert.equal(cuerpos[0].facebook, 'https://www.facebook.com/cafe.rico');
  assert.match(textos[0], /socio/);
  assert.match(textos[0], /publicador\.test\/socio\/k1/);
  assert.ok(avisos.some((l) => /IAProp como socio/.test(l)));
  delete process.env.PUBLICADOR_SERVICIO_CLAVE;
});

test('webhook del publicador: rechaza firma mala y acepta la buena', async () => {
  const negocio = { id: 7, folio: 'f7', nombre: 'Tacos', publicador_cliente_id: 'cli_1' };
  const b = baseFalsa({ negocio });
  const cuerpo = JSON.stringify({ evento: 'conexion.conectada', datos: { cliente_id: 'cli_1', nuevas: 'activa', conexiones: [{ red: 'facebook', nombre: 'Tacos Don Pepe', estado: 'activa' }, { red: 'instagram', usuario: '@tacosdp', estado: 'activa' }] }, enviado: 'x' });
  const mala = await bien.webhookPublicador(cuerpo, 'abc', { q: b.q });
  assert.equal(mala.status, 401);
  const firma = crypto.createHmac('sha256', bien.secretoWebhook(7)).update(cuerpo).digest('hex');
  const textos = [], avisos = [];
  const ok = await bien.webhookPublicador(cuerpo, firma, { q: b.q, encendida: false, enviar: async (n, t) => textos.push(t), avisar: async (n, l) => avisos.push(...l) });
  assert.equal(ok.status, 200);
  assert.equal(textos.length, 0);
  assert.ok(avisos[0].includes('@tacosdp'));
});

test('texto de redes conectadas: pide escoger cuando hay varias páginas', () => {
  const t = bien.textoConectadas([{ red: 'facebook', nombre: 'A', estado: 'inactiva' }, { red: 'facebook', nombre: 'B', estado: 'inactiva' }], 'inactiva');
  assert.match(t, /cuál es la de tu negocio/);
  assert.match(bien.textoConectadas([], 'activa'), /no tengo/);
});

test('la plantilla de seguimiento no empieza ni termina con variable (Meta lo rechaza)', () => {
  const t = seg.PLANTILLA_SEGUIMIENTO.componentes[0].text.trim();
  assert.ok(!/^\{\{\d\}\}/.test(t) && !/\{\{\d\}\}$/.test(t));
  assert.equal(t, seg.PLANTILLA_SEGUIMIENTO.cuerpo);
});

test('prueba del publicador: 400 = clave aceptada, webhook 401 = responde, sin mostrar la clave', async () => {
  process.env.PUBLICADOR_SERVICIO_CLAVE = 'svc-secreta';
  const fetchFn = async (url) => /socio\/prueba/.test(url)
    ? { status: 200, ok: true, json: async () => ({ activo: true, usuario_sistema: 'Bot', paginas: 14 }) }
    : { status: /servicio/.test(url) ? 400 : 401 };
  const r = await bien.probarPublicador({ fetchFn });
  assert.deepEqual(r, { clave_servicio: true, via: 'servicio', publicador_acepta_clave: true, modo_socio: true, socio_paginas: 14, webhook_responde: true });
  assert.ok(!JSON.stringify(r).includes('svc-secreta'));
  delete process.env.PUBLICADOR_SERVICIO_CLAVE;
});

test('encender la bienvenida una sola vez: la segunda vez respeta si se apagó a mano y no toca el seguimiento', async () => {
  const A = await import('../src/prospectos/automaticos.js');
  const filas = new Map();
  const q = async (sql, p = []) => {
    if (/^CREATE/.test(sql)) return { rows: [] };
    if (/SELECT 1 FROM prospeccion.config WHERE clave = 'bienvenida_inicio'/.test(sql)) return { rows: filas.has('bienvenida_inicio') ? [{}] : [] };
    if (/INSERT INTO prospeccion.config \(clave, valor\) VALUES \('bienvenida_inicio'/.test(sql)) { if (!filas.has('bienvenida_inicio')) filas.set('bienvenida_inicio', p[0]); return { rows: [] }; }
    if (/INSERT INTO prospeccion.config/.test(sql)) { filas.set(p[0], p[1]); return { rows: [] }; }
    if (/SELECT clave, valor FROM prospeccion.config/.test(sql)) return { rows: [...filas].filter(([k]) => p[0].includes(k)).map(([clave, valor]) => ({ clave, valor })) };
    return { rows: [] };
  };
  const r1 = await A.encenderBienvenidaUnaVez({ q });
  assert.equal(r1.bienvenida, true);
  assert.equal(r1.seguimiento, false);
  await A.cambiar('bienvenida', false, { q });
  const r2 = await A.encenderBienvenidaUnaVez({ q });
  assert.equal(r2.bienvenida, false);
});

test('encender el seguimiento una sola vez: la segunda vez respeta si se apagó a mano', async () => {
  const A = await import('../src/prospectos/automaticos.js');
  const filas = new Map();
  const q = async (sql, p = []) => {
    if (/^CREATE/.test(sql)) return { rows: [] };
    if (/SELECT 1 FROM prospeccion.config WHERE clave = 'seguimiento_inicio'/.test(sql)) return { rows: filas.has('seguimiento_inicio') ? [{}] : [] };
    if (/INSERT INTO prospeccion.config \(clave, valor\) VALUES \('seguimiento_inicio'/.test(sql)) { if (!filas.has('seguimiento_inicio')) filas.set('seguimiento_inicio', p[0]); return { rows: [] }; }
    if (/INSERT INTO prospeccion.config/.test(sql)) { filas.set(p[0], p[1]); return { rows: [] }; }
    if (/SELECT clave, valor FROM prospeccion.config/.test(sql)) return { rows: [...filas].filter(([k]) => p[0].includes(k)).map(([clave, valor]) => ({ clave, valor })) };
    return { rows: [] };
  };
  const r1 = await A.encenderSeguimientoUnaVez({ q });
  assert.equal(r1.seguimiento, true);
  await A.cambiar('seguimiento', false, { q });
  const r2 = await A.encenderSeguimientoUnaVez({ q });
  assert.equal(r2.seguimiento, false);
});
