// Lo que aprueba un cliente sale en sus redes a su hora (calendario/publicar_clientes.js). El publicador es de mentira: aquí no se publica nada.
process.env.NODE_ENV = 'test'; process.env.URL_CLIENTES = 'https://sitio.prueba';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL, pg = { skip: !PG && 'sin PRUEBAS_PG_URL' };
let base = null;
if (PG) { base = await (await import('./ayuda/pg.mjs')).basePropia('pubclientes'); process.env.DATABASE_URL = base.url; process.env.ENTREVISTA_DB = base.db; }
const cal = await import('../src/calendario/index.js'), K = await import('../src/calendario/clientes.js'), P = await import('../src/calendario/publicar_clientes.js');
const { q } = await import('../src/entrevista/db.js');
after(async () => { if (base) { await (await import('../src/db.js')).poolFor(base.db).end().catch(() => {}); await base.borrar(); } setTimeout(() => process.exit(), 200).unref(); });

const REF = 'cliente:latrankera:2027-01', fb = (o = {}) => ({ id: 'F1', red: 'facebook', nombre: 'La Trankera', pagina_id: '10', estado: 'activa', ...o }), ig = (o = {}) => ({ id: 'I1', red: 'instagram', nombre: 'La Trankera', usuario: '@latrankera', pagina_id: '10', estado: 'activa', ...o });
/** Se porta como /v1/servicio del publicador: una fila por cuenta y solicitud. falla(cuerpo, vez) puede lanzar antes o después de guardar. */
function publicador({ cuentas = { c1: [fb(), ig()] }, antes = () => {}, despues = () => {}, queda = (c) => ({ estado: 'publicada', permalink: `https://red/${c}` }) } = {}) {
  const filas = [], envios = [];
  const pedir = async (ruta, b) => {
    if (ruta.endsWith('/empresas/buscar')) return { empresas: Object.keys(cuentas).map((cliente_id) => ({ cliente_id })) };
    if (ruta.endsWith('/conexiones/listar')) return { conexiones: cuentas[b.cliente_id] || [] };
    assert.equal(ruta, '/v1/servicio/publicaciones');
    const suyas = filas.filter((f) => f.solicitud_id === b.solicitud_id && f.cliente_id === b.cliente_id && b.conexion_ids.includes(f.conexion_id)), faltan = b.conexion_ids.filter((c) => !suyas.some((f) => f.conexion_id === c));
    const mal = (status, m) => { throw Object.assign(new Error(m), { status }); }, di = (l) => ({ publicaciones: l.map((f) => ({ id: f.id, red: f.red, ...queda(f.conexion_id) })) });
    if (suyas.length && !faltan.length) return di(suyas);
    if (b.metadata?.historia && b.medios.length !== 1) mal(400, 'una historia lleva un solo video o una sola foto');
    envios.push(b); antes(b, envios.length);
    for (const c of faltan) { const k = cuentas[b.cliente_id].find((x) => x.id === c); if (k?.estado !== 'activa') mal(400, 'alguna cuenta no existe, no es tuya o no está activa'); filas.push({ id: `p${filas.length + 1}`, conexion_id: c, red: k.red, ...b }); }
    despues(b, envios.length);
    return di(filas.filter((f) => f.solicitud_id === b.solicitud_id));
  };
  return { pedir, filas, envios };
}
const a = (dia, hora) => new Date(`2027-01-${String(dia).padStart(2, '0')}T${hora}:00-06:00`);
let t;
async function empezar(decisiones) { await K.sembrar(); t = (await cal.porReferencia(REF)).token; await q('UPDATE calendarios SET decisiones=$2 WHERE token=$1', [t, JSON.stringify(decisiones)]); }
const si = (dia, hora = '09:00', x = {}) => ({ estado: 'aprobada', en: a(dia, hora).toISOString(), por: 'cliente', ...x });
const dec = async (d) => (await cal.leer(t)).decisiones[d], callado = (f) => async (...x) => { const [l, e] = [console.log, console.error]; console.log = console.error = () => {}; try { return await f(...x); } finally { console.log = l; console.error = e; } };
const pasar = (ahora, p, avisos = []) => P.pasadaClientes({ ahora, pedir: p.pedir, avisar: async (x) => avisos.push(x) });

test('sale la de hoy a su hora, con el texto del dueño, en sus dos redes, una sola vez', pg, callado(async () => {
  await empezar({ 2: si(2, '09:00', { texto: 'A mi modo, por WhatsApp: 999 271 0191 #LaTrankera' }), 3: si(2), 4: { estado: 'no', en: a(2, '09:00') } });
  const p = publicador(), avisos = [];
  assert.deepEqual(await pasar(a(2, '11:59'), p), [], 'antes de las 12 no');
  assert.deepEqual(await pasar(a(2, '12:00'), p, avisos), [{ ref: REF, dia: 2 }]);
  assert.equal(p.envios.length, 1); const b = p.envios[0], pub = (await cal.leer(t)).publicaciones[0];
  assert.equal(b.texto, 'A mi modo, por WhatsApp: 999 271 0191 #LaTrankera'); assert.deepEqual(b.conexion_ids, ['F1', 'I1']); assert.deepEqual(b.medios, [{ url: pub.imagen, tipo: 'imagen' }]); assert.equal(b.directa, true); assert.equal(b.solicitud_id, `${REF}:2`);
  assert.ok(b.texto.includes(b.codigo), 'el publicador no le agrega su pie');
  for (const h of ['12:01', '12:05', '12:14', '12:40', '18:00']) await pasar(a(2, h), p, avisos);
  assert.equal(p.filas.length, 2); assert.deepEqual(avisos, []);
  assert.deepEqual((await dec(2)).envio.ligas, { facebook: 'https://red/F1', instagram: 'https://red/I1' });
  await pasar(a(3, '12:03'), p); assert.equal(p.filas.length, 4, 'la del 3, al otro día'); await pasar(a(4, '12:00'), p); await pasar(a(5, '12:00'), p); assert.equal(p.filas.length, 4, 'ni la que no quiso ni la que no ha decidido');
}));

test('un día cuya hora ya pasó no sale solo', pg, callado(async () => {
  const p = publicador();
  await empezar({ 2: si(2, '12:03') }); for (const h of ['12:04', '12:10', '15:00']) await pasar(a(2, h), p);
  await empezar({ 2: si(2, '09:00') }); await pasar(a(2, '12:15'), p); await pasar(a(3, '12:00'), p);
  assert.equal(p.envios.length, 0);
  const e = await P.estado(await cal.leer(t), { ahora: a(2, '12:30'), pedir: p.pedir }); assert.deepEqual(e.tarde, [2]);
}));

test('dos servidores a la vez no publican dos veces', pg, callado(async () => {
  await empezar({ 2: si(2) }); const p = publicador();
  const otro = await import('../src/calendario/publicar_clientes.js?otro');
  await Promise.all([pasar(a(2, '12:00'), p), otro.pasadaClientes({ ahora: a(2, '12:00'), pedir: p.pedir, avisar: async () => {} })]);
  assert.equal(p.envios.length, 1); assert.equal(p.filas.length, 2);
}));

test('sin sus dos redes, o sin saber cuál es su página, no sale nada', pg, callado(async () => {
  const otra = (o = {}) => fb({ id: 'F2', nombre: 'Taller Hernán', pagina_id: '20', ...o });
  for (const [cuentas, dice] of [
    [[], /todavía no conecta su Facebook/], [[fb()], /no tiene un Instagram ligado/], [[fb(), ig({ pagina_id: '20' })], /no tiene un Instagram ligado/],
    [[fb({ estado: 'inactiva' }), ig({ estado: 'inactiva' }), otra({ estado: 'inactiva' })], /administra varias.*La Trankera.*Taller Hernán/], [[otra(), ig({ pagina_id: '20' })], /ninguna dice «trankera»/],
    [[fb(), ig(), fb({ id: 'F3', nombre: 'Trankera Cancún', pagina_id: '30' })], /varias páginas con su nombre/], [[fb({ estado: 'vencida' }), ig()], /conectarla otra vez/], [[fb(), ig({ estado: 'inactiva' })], /su Instagram @latrankera está sin activar/],
  ]) {
    await empezar({ 2: si(2) }); const p = publicador({ cuentas: { c1: cuentas } }), [r] = await pasar(a(2, '12:00'), p);
    assert.match(r.falta, dice); assert.equal(p.envios.length, 0); assert.equal((await dec(2)).publicada_en, undefined);
  }
  // Conecta a las 12:05, dentro de los minutos de gracia, y ya la había aprobado.
  const p = publicador(); await pasar(a(2, '12:05'), p); assert.equal(p.filas.length, 2);
  // Con varias páginas y la suya ya activada, sale solo en la suya.
  await empezar({ 2: si(2) }); const v = publicador({ cuentas: { c1: [fb(), ig(), otra({ estado: 'inactiva' })], c2: [otra()] } }); await pasar(a(2, '12:00'), v); assert.deepEqual(v.filas.map((f) => f.conexion_id), ['F1', 'I1']);
  const publica = { hora: '12:00', dominio: 'latrankera.com.mx', pagina: 'trankera', pagina_id: '30' }, tres = publicador({ cuentas: { c1: [fb(), ig(), fb({ id: 'F3', pagina_id: '30' }), ig({ id: 'I3', pagina_id: '30' })] } });
  assert.deepEqual((await P.susRedes(publica, { pedir: tres.pedir })).ids, ['F3', 'I3'], 'la que se escogió a mano');
}));

test('si el publicador falla: reintenta sin repetir, y avisa', pg, callado(async () => {
  const cae = (m, x) => { throw Object.assign(new Error(m), x); };
  // Rechaza dos veces y a la tercera sí.
  await empezar({ 2: si(2) }); let avisos = [], p = publicador({ antes: (b, n) => n < 3 && cae('publicador 500', { status: 500 }) });
  for (let m = 0; m < 15; m++) await pasar(a(2, `12:${String(m).padStart(2, '0')}`), p, avisos);
  assert.deepEqual([p.envios.length, p.filas.length, avisos.length], [3, 2, 0]);
  // Guardó las dos y luego se cayó: el reintento no las repite.
  await empezar({ 2: si(2) }); p = publicador({ despues: (b, n) => n === 1 && cae('publicador 502', { status: 502 }) });
  for (let m = 0; m < 15; m++) await pasar(a(2, `12:${String(m).padStart(2, '0')}`), p, avisos);
  assert.deepEqual([p.filas.length, avisos.length], [2, 0]); assert.equal((await dec(2)).envio.error, null);
  // No contestó: no se vuelve a mandar. Si sí había salido, se sabe al revisar; si no, avisa una vez.
  for (const [cuando, filas, nAvisos] of [['despues', 2, 0], ['antes', 0, 1]]) {
    await empezar({ 2: si(2) }); avisos = []; p = publicador({ [cuando]: () => cae('The operation was aborted due to timeout', {}) });
    for (let m = 0; m < 59; m++) await pasar(a(2, `12:${String(m).padStart(2, '0')}`), p, avisos);
    assert.deepEqual([p.envios.length, p.filas.length, avisos.length], [1, filas, nAvisos], cuando); assert.ok((await dec(2)).publicada_en);
  }
  // Nunca pudo: un solo aviso y queda sin publicar.
  await empezar({ 2: si(2) }); avisos = []; p = publicador({ antes: () => cae('publicador 400: no', { status: 400 }) });
  for (let m = 0; m < 59; m++) await pasar(a(2, `12:${String(m).padStart(2, '0')}`), p, avisos);
  assert.deepEqual([p.envios.length, avisos.length], [3, 1]); assert.equal((await dec(2)).publicada_en, null);
  // Apagado del todo desde antes de preguntar por sus redes.
  await empezar({ 2: si(2) }); avisos = []; for (let m = 0; m < 30; m++) await pasar(a(2, `12:${String(m).padStart(2, '0')}`), { pedir: () => cae('ECONNREFUSED', { nollego: true }) }, avisos);
  assert.equal(avisos.length, 1); assert.match(avisos[0], /no se pudieron revisar sus redes/);
  // Facebook sí, Instagram la rechazó.
  await empezar({ 2: si(2) }); avisos = []; p = publicador({ queda: (c) => (c === 'F1' ? { estado: 'publicada', permalink: 'https://red/F1' } : { estado: 'error', error: 'Meta dijo que no' }) });
  for (let m = 0; m < 30; m++) await pasar(a(2, `12:${String(m).padStart(2, '0')}`), p, avisos);
  assert.equal(avisos.length, 1); assert.match(avisos[0], /salió en facebook.*Meta dijo que no/);
}));

test('si el dueño se arrepiente justo antes de mandarla, no sale', pg, callado(async () => {
  await empezar({ 2: si(2) }); const p = publicador(), pedir = async (r, b) => { if (r.endsWith('/conexiones/listar')) await cal.decidir(t, { dia: 2, que: 'no' }); return p.pedir(r, b); };
  await P.pasadaClientes({ ahora: a(2, '12:00'), pedir, avisar: async () => {} }); assert.equal(p.envios.length, 0);
}));

test('solo los que dicen cómo publicar: ni Prospectos ni un cliente sin "publica"', pg, callado(async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pubcli-')); await fs.cp(path.join(K.DIR, 'latrankera'), path.join(dir, 'latrankera'), { recursive: true });
  const f = path.join(dir, 'latrankera', '2027-01.json'), j = JSON.parse(await fs.readFile(f, 'utf8')); delete j.publica; await fs.writeFile(f, JSON.stringify(j));
  await empezar({ 2: si(2) }); const p = publicador(), c = await cal.leer(t);
  await q(`INSERT INTO calendarios (token, referencia, negocio, mes, publicaciones, decisiones) VALUES ('x','prospecto:abc:2027-01','Otro','2027-01',$1,$2)`, [JSON.stringify(c.publicaciones), JSON.stringify({ 2: si(2) })]);
  assert.deepEqual(await P.pasadaClientes({ ahora: a(2, '12:00'), pedir: p.pedir, dir }), []); assert.equal(await P.estado(c, { pedir: p.pedir, dir }), null);
  await pasar(a(2, '12:00'), p); assert.deepEqual(p.envios.map((b) => b.solicitud_id), [`${REF}:2`]); assert.equal((await q(`SELECT decisiones FROM calendarios WHERE token='x'`)).rows[0].decisiones[2].publicada_en, undefined);
}));

test('el equipo ve cómo están sus redes y qué salió', pg, callado(async () => {
  await empezar({ 2: si(2) }); const p = publicador(); await pasar(a(2, '12:00'), p); await pasar(a(2, '12:05'), p);
  const c = await cal.leer(t), { paginaCalendario } = await import('../src/calendario/pagina.js'), sale = await P.estado(c, { pedir: p.pedir });
  const h = paginaCalendario({ ...c, publicaciones: cal.conCambios(c) }, [], { equipo: true, cliente: true, soloAprobar: true, resumen: { ...K.resumen(c), sale } });
  for (const x of ['Conectadas: Facebook «La Trankera» e Instagram @latrankera.', 'sale a las 12:00, hora de Mérida', 'Ya salieron: 2 <a href="https://red/F1"']) assert.ok(h.includes(x), x);
  const dueno = paginaCalendario({ ...c, publicaciones: cal.conCambios(c) }, [], { cliente: true, soloAprobar: true }); assert.doesNotMatch(dueno.replace(/<(script|style)>[^]*?<\/\1>/g, ''), /Sus redes\.|Conectadas/);
}));
