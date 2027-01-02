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
/** Las cuentas del publicador ligadas a su sitio: c1 por su liga para conectar, c2 por su sitio. */
async function ligar(...ids) {
  const sitio = '00000000-0000-4000-8000-000000000001';
  await q(`CREATE TABLE IF NOT EXISTS sitios_vivos (entrevista_id uuid, dominio text, publicador jsonb); CREATE TABLE IF NOT EXISTS publicacion_vigencia (entrevista_id uuid PRIMARY KEY, publicador_cliente_id text); DELETE FROM sitios_vivos; DELETE FROM publicacion_vigencia`);
  await q(`INSERT INTO sitios_vivos VALUES ($1,'latrankera.com.mx',$2), ('00000000-0000-4000-8000-000000000002','otro.mx','{"cliente_id":"ajeno"}')`, [sitio, JSON.stringify(ids[1] ? { cliente_id: ids[1] } : {})]);
  if (ids[0]) await q('INSERT INTO publicacion_vigencia VALUES ($1,$2)', [sitio, ids[0]]);
}
async function empezar(decisiones) { await ligar('c1', 'c2'); await K.sembrar(); t = (await cal.porReferencia(REF)).token; await q('UPDATE calendarios SET decisiones=$2 WHERE token=$1', [t, JSON.stringify(decisiones)]); }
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
  assert.match((await dec(2)).envio.error, /no estuvo disponible a su hora/);
  await empezar({ 2: si(2, '12:20') }); assert.deepEqual((await P.estado(await cal.leer(t), { ahora: a(2, '12:30'), pedir: p.pedir })).tarde, [2]);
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
  await empezar({ 2: si(2) }); const v = publicador({ cuentas: { c1: [fb(), ig(), otra({ estado: 'inactiva' })], c2: [otra({ estado: 'inactiva' })] } }); await pasar(a(2, '12:00'), v); assert.deepEqual(v.filas.map((f) => f.conexion_id), ['F1', 'I1']);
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
    assert.deepEqual([p.envios.length, p.filas.length, avisos.length], [1, filas, nAvisos], cuando); assert.equal(Boolean((await dec(2)).publicada_en), filas === 2);
  }
  // Nunca pudo: al averiguar que el publicador no la tiene, un solo aviso y queda sin publicar.
  await empezar({ 2: si(2) }); avisos = []; p = publicador({ antes: () => cae('publicador 400: no', { status: 400 }) });
  for (let m = 0; m < 59; m++) await pasar(a(2, `12:${String(m).padStart(2, '0')}`), p, avisos);
  assert.deepEqual([p.envios.length, avisos.length], [3, 1]); assert.equal((await dec(2)).publicada_en, null);
  // Apagado del todo desde antes de preguntar por sus redes.
  await empezar({ 2: si(2) }); avisos = []; for (let m = 0; m < 30; m++) await pasar(a(2, `12:${String(m).padStart(2, '0')}`), { pedir: async () => cae('ECONNREFUSED', { nollego: true }) }, avisos);
  assert.equal(avisos.length, 1); assert.match(avisos[0], /no se pudieron revisar sus redes/);
  // Facebook sí, Instagram la rechazó.
  await empezar({ 2: si(2) }); avisos = []; p = publicador({ queda: (c) => (c === 'F1' ? { estado: 'publicada', permalink: 'https://red/F1' } : { estado: 'error', error: 'Meta dijo que no' }) });
  for (let m = 0; m < 30; m++) await pasar(a(2, `12:${String(m).padStart(2, '0')}`), p, avisos);
  assert.equal(avisos.length, 1); assert.match(avisos[0], /salió en facebook.*Meta dijo que no/);
  // Guardó Facebook y falló Instagram, siempre: no se dice que no salió, porque una sí salió.
  await empezar({ 2: si(2) }); avisos = []; p = publicador(); p.filas.push({ id: 'p0', red: 'facebook', conexion_id: 'F1', cliente_id: 'c1', solicitud_id: `${REF}:2` }); const real = p.pedir;
  p.pedir = async (ruta, b) => (b.directa ? cae('publicador 400: no pudo con Instagram', { status: 400 }) : real(ruta, b));
  for (let m = 0; m < 59; m++) await pasar(a(2, `12:${String(m).padStart(2, '0')}`), p, avisos);
  assert.equal(avisos.length, 1); assert.match(avisos[0], /solo salió en facebook.*no pudo con Instagram/); assert.ok((await dec(2)).publicada_en);
}));

test('nunca a otro negocio que se llame parecido, ni a otra cuenta en el reintento', pg, callado(async () => {
  const cuentas = { c1: [], c2: [], ajeno: [fb({ nombre: 'Trankera Cancún', pagina_id: '30' }), ig({ pagina_id: '30' })] };
  await empezar({ 2: si(2) }); let p = publicador({ cuentas }); const pedidas = [];
  const [r] = await pasar(a(2, '12:00'), { pedir: async (ruta, b) => { pedidas.push([ruta, b.cliente_id]); return p.pedir(ruta, b); } });
  assert.match(r.falta, /todavía no conecta/); assert.ok(pedidas.every(([ruta, c]) => ruta.endsWith('/listar') && c !== 'ajeno'), JSON.stringify(pedidas));
  await ligar(); assert.match((await pasar(a(2, '12:01'), p))[0].falta, /no encuentro la cuenta/); assert.equal(p.envios.length, 0);
  // La misma página en dos cuentas: se guardó en c1, contestó 502 y c1 se venció.
  const dos = { c1: [fb(), ig()], c2: [fb({ id: 'F9' }), ig({ id: 'I9' })] }, avisos = [];
  await empezar({ 2: si(2) }); p = publicador({ cuentas: dos, despues: () => { dos.c1[0].estado = 'vencida'; throw Object.assign(new Error('502'), { status: 502 }); } });
  for (let m = 0; m < 30; m++) await pasar(a(2, `12:${String(m).padStart(2, '0')}`), p, avisos);
  assert.deepEqual(p.filas.map((f) => f.conexion_id), ['F1', 'I1']); assert.deepEqual(avisos, []); assert.equal((await dec(2)).envio.error, null);
}));

test('aprobada a tiempo y no salió: se dice una vez y con el motivo', pg, callado(async () => {
  for (const [cuentas, n] of [[[fb({ estado: 'vencida' }), ig()], 1], [[], 0]]) {
    await empezar({ 2: si(2) }); const avisos = [], p = publicador({ cuentas: { c1: cuentas } });
    for (let m = 0; m < 30; m++) await pasar(a(2, `12:${String(m).padStart(2, '0')}`), p, avisos);
    assert.equal(avisos.length, n); if (n) assert.match(avisos[0], /ya estaba aprobada.*conectarla otra vez/); assert.ok((await dec(2)).envio.avisado);
    const e = await P.estado(await cal.leer(t), { ahora: a(2, '12:30'), pedir: p.pedir }); assert.deepEqual([e.tarde, e.problemas.length], [[], 1]);
  }
}));

test('lo que el dueño toca en ese mismo instante no borra que ya salió', pg, callado(async () => {
  await empezar({ 2: si(2) }); const p = publicador(); let metido = false;
  const consulta = async (sql, x) => { if (/^UPDATE calendarios SET decisiones = decisiones \|\|/.test(sql) && !metido) { metido = true; await pasar(a(2, '12:00'), p); } return q(sql, x); };
  await assert.rejects(cal.decidir(t, { dia: 2, que: 'no' }, { q: consulta }), (e) => e.status === 409); assert.ok((await dec(2)).publicada_en); assert.equal((await dec(2)).estado, 'aprobada');
  // Ni mientras espera el reintento.
  await empezar({ 2: si(2) }); await pasar(a(2, '12:00'), publicador({ antes: () => { throw Object.assign(new Error('500'), { status: 500 }); } }));
  for (const que of ['aprobar', 'texto']) await assert.rejects(cal.decidir(t, { dia: 2, que, texto: 'x' }), (e) => e.status === 409 && /a medio salir/.test(e.message));
  await cal.olvidar(t, 2, { siNoHaSalido: true }); assert.ok((await dec(2)).publicada_en);
  assert.equal((await cal.decidir(t, { dia: 3, que: 'no' }))[3].estado, 'no');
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

test('mientras espera el reintento, el dueño todavía puede decir que no', pg, callado(async () => {
  for (const n of [0, 1]) {
    await empezar({ 2: si(2) }); const avisos = [], p = publicador({ [n ? 'despues' : 'antes']: () => { throw Object.assign(new Error('500'), { status: 500 }); } });
    await pasar(a(2, '12:00'), p, avisos); await cal.decidir(t, { dia: 2, que: 'no' }); for (let m = 1; m < 40; m++) await pasar(a(2, `12:${String(m).padStart(2, '0')}`), p, avisos);
    assert.equal(p.envios.length, 1); assert.equal((await dec(2)).estado, 'no'); assert.equal(Boolean((await dec(2)).publicada_en), Boolean(n));
    if (n) { assert.equal(avisos.length, 1); assert.match(avisos[0], /día 2: salió en facebook y instagram\. El dueño pidió que no saliera/); } else assert.deepEqual(avisos, []);
  }
}));

test('corregir el texto después de la hora no la vuelve tardía, y el reintento manda lo mismo que el primero', pg, callado(async () => {
  await empezar({ 2: si(2) }); await cal.decidir(t, { dia: 2, que: 'texto', texto: 'Corregida' }); assert.ok(new Date((await dec(2)).en) > 0);
  await empezar({}); await cal.decidir(t, { dia: 2, que: 'aprobar' }); await q(`UPDATE calendarios SET decisiones=jsonb_set(decisiones,'{2,aprobada_en}',$2) WHERE token=$1`, [t, JSON.stringify(a(2, '09:00').toISOString())]);
  await cal.decidir(t, { dia: 2, que: 'texto', texto: 'Corregida a las 12:03' }); await q(`UPDATE calendarios SET decisiones=jsonb_set(decisiones,'{2,en}',$2) WHERE token=$1`, [t, JSON.stringify(a(2, '12:03').toISOString())]);
  const p = publicador({ antes: (b, n) => { if (n === 1) throw Object.assign(new Error('500'), { status: 500 }); } }); await pasar(a(2, '12:05'), p);
  await q(`UPDATE calendarios SET decisiones=jsonb_set(decisiones,'{2,texto}','"Otra cosa"') WHERE token=$1`, [t]); await pasar(a(2, '12:09'), p);
  assert.deepEqual(p.envios.map((b) => b.texto), ['Corregida a las 12:03', 'Corregida a las 12:03']); assert.equal(p.filas.length, 2);
}));

test('un servidor con lectura vieja no la manda a otra cuenta', pg, callado(async () => {
  const cuentas = { c1: [fb(), ig()], c2: [fb({ id: 'F9' }), ig({ id: 'I9' })] }, p = publicador({ cuentas, despues: () => { cuentas.c1[0].estado = 'vencida'; throw Object.assign(new Error('500'), { status: 500 }); } });
  await empezar({ 2: si(2) }); const otro = await import('../src/calendario/publicar_clientes.js?viejo'); let primera = true;
  // El segundo leyó el día antes del primer intento; mientras pregunta por las cuentas, el primero manda, falla y c1 se vence.
  await otro.pasadaClientes({ ahora: a(2, '12:00'), avisar: async () => {}, pedir: async (r, b) => { if (primera) { primera = false; await pasar(a(2, '12:00'), p); } return p.pedir(r, b); } });
  assert.deepEqual(p.filas.map((f) => f.conexion_id), ['F1', 'I1']);
}));

test('un aviso que no se pudo mandar se repite, y lo de ayer también se dice', pg, callado(async () => {
  await empezar({ 2: si(2) }); const avisos = []; let n = 0; const p = publicador();
  const avisar = async (x) => { if (++n < 3) throw new Error('Telegram caído'); avisos.push(x); };
  for (const h of ['00:10', '00:11', '00:12', '00:13']) await P.pasadaClientes({ ahora: a(3, h), pedir: p.pedir, avisar });
  assert.equal(avisos.length, 1); assert.match(avisos[0], /del día 2, que ya estaba aprobada/); assert.equal(p.envios.length, 0);
}));

test('una falla del publicador al preguntar no se toma como que no salió', pg, callado(async () => {
  await empezar({ 2: si(2) }); const p = publicador(), avisos = []; await pasar(a(2, '12:00'), p, avisos);
  for (let m = 2; m < 20; m++) await P.pasadaClientes({ ahora: a(2, `12:${String(m).padStart(2, '0')}`), avisar: async (x) => avisos.push(x), pedir: async () => { throw Object.assign(new Error('publicador 400: connection terminated'), { status: 400 }); } });
  assert.ok((await dec(2)).publicada_en); assert.deepEqual(avisos, []); await pasar(a(2, '12:30'), p, avisos); assert.ok((await dec(2)).envio.ligas.facebook);
}));

test('un error con un emoji cortado en la de ayer no detiene la de hoy', pg, callado(async () => {
  await empezar({ 2: si(2), 3: si(2) }); const p = publicador(), avisos = []; let falla = true;
  const pedir = async (r, b) => { if (falla) { falla = false; throw new Error('x'.repeat(249) + '🔥'); } return p.pedir(r, b); };
  await P.pasadaClientes({ ahora: a(3, '12:00'), pedir, avisar: async (x) => avisos.push(x) });
  assert.deepEqual(p.envios.map((b) => b.solicitud_id), [`${REF}:3`]); assert.equal(avisos.length, 1);
}));

test('si la base falla al anotar la de ayer, la de hoy sale y los avisos también', pg, callado(async () => {
  await empezar({ 2: si(2), 3: si(2) }); await q(`UPDATE calendarios SET decisiones=jsonb_set(decisiones,'{9}','{"envio":{"aviso":"uno pendiente"}}') WHERE token=$1`, [t]);
  const p = publicador(), avisos = [], rota = async (sql, v) => { if (/jsonb_set/.test(sql) && v?.[1] === '2') throw new Error('se cayó la base'); return q(sql, v); };
  await P.pasadaClientes({ ahora: a(3, '12:00'), q: rota, pedir: p.pedir, avisar: async (x) => avisos.push(x) });
  assert.deepEqual(p.envios.map((b) => b.solicitud_id), [`${REF}:3`]); assert.deepEqual(avisos, ['uno pendiente']);
}));

test('lo que se guarda no lleva emojis cortados ni caracteres nulos', pg, callado(async () => {
  await empezar({}); await cal.decidir(t, { dia: 2, que: 'texto', texto: 'x'.repeat(2199) + '🔥' }); assert.equal((await dec(2)).texto, 'x'.repeat(2199));
  await cal.decidir(t, { dia: 3, que: 'cambio', nota: 'otra\0 foto 🔥' }); assert.equal((await dec(3)).nota, 'otra foto 🔥');
  await assert.rejects(cal.decidir(t, { dia: 2, que: 'texto', texto: '\0' }), /vacío/);
  const avisos = []; await empezar({ 2: si(2) }); await P.pasadaClientes({ ahora: a(2, '13:00'), pedir: async () => { throw new Error('mal\0o'); }, avisar: async (x) => avisos.push(x) });
  assert.match(avisos[0], /malo/);
}));

test('la página del dueño dice cómo va: se reintenta, saliendo, publicada o por revisar', pg, callado(async () => {
  const { Hono } = await import('hono'), app = new Hono(); cal.registerCalendarioRoutes(app, (h) => h, { mira: async () => ({}), mismoSitio: () => true });
  const ve = async () => { const h = await (await app.request(`/calendario/${t}`)).text(); return h.match(/<i class="marca aprobada">([^<]+)/)?.[1]; }, falla = (x = {}) => () => { throw Object.assign(new Error('500'), x); };
  await empezar({ 2: si(2) }); await pasar(a(2, '12:00'), publicador({ antes: falla({ status: 500 }) })); assert.equal(await ve(), 'Aprobada');
  await assert.rejects(cal.decidir(t, { dia: 2, que: 'texto', texto: 'Otro' }), /a medio salir/);
  const p = publicador(); await pasar(a(2, '12:04'), p); assert.equal(await ve(), 'Saliendo');
  await assert.rejects(cal.decidir(t, { dia: 2, que: 'no' }), /ya está saliendo/); await pasar(a(2, '12:07'), p); assert.equal(await ve(), 'Publicada');
  await empezar({ 2: si(2) }); await pasar(a(2, '12:00'), publicador({ antes: falla() })); assert.equal(await ve(), 'Saliendo');
  const avisos = []; await P.pasadaClientes({ ahora: a(2, '12:50'), pedir: async () => falla()(), avisar: async (x) => avisos.push(x) }); assert.equal(await ve(), 'Revisando'); assert.match(avisos[0], /no está confirmado/);
}));

test('si dijo que no y no se sabe si salió, o lo dijo mientras se preguntaba, el aviso lo cuenta', pg, callado(async () => {
  const falla = (status) => { throw Object.assign(new Error('500'), { status }); };
  await empezar({ 2: si(2) }); await pasar(a(2, '12:00'), publicador({ antes: () => falla(500) })); await cal.decidir(t, { dia: 2, que: 'no' });
  const avisos = []; await P.pasadaClientes({ ahora: a(2, '12:50'), pedir: async () => falla(), avisar: async (x) => avisos.push(x) });
  assert.equal(avisos.length, 1); assert.match(avisos[0], /no está confirmado.*El dueño pidió que no saliera.*revisa sus redes/);
  await empezar({ 2: si(2) }); const p = publicador({ despues: () => falla(500) }), otros = []; await pasar(a(2, '12:00'), p); let dijo = false;
  await P.pasadaClientes({ ahora: a(2, '12:20'), avisar: async (x) => otros.push(x), pedir: async (r, b) => { if (b.metadata && !dijo) { dijo = true; await cal.decidir(t, { dia: 2, que: 'no' }); } return p.pedir(r, b); } });
  assert.ok(dijo); assert.equal(otros.length, 1); assert.match(otros[0], /salió en facebook y instagram.*pidió que no saliera/);
}));

test('en el navegador la marca y la ventana también dicen saliendo o revisando', async () => {
  const { paginaCalendario } = await import('../src/calendario/pagina.js'), pub = { dia: 2, titulo: 'x', texto: 'x', imagen: 'https://x/x.jpg', decision: 'aprobada', publicada: '2027-01-02' };
  const h = paginaCalendario({ token: 'tttttttttttttttttttttttt', negocio: 'X', mes: '2027-01', publicaciones: [{ ...pub, va: 'Saliendo' }] }, [], { cliente: true, soloAprobar: true });
  assert.match(h, /marca aprobada">Saliendo</); assert.ok(h.includes("p.publicada?p.va||'Publicada'")); assert.ok(h.includes("Saliendo:'Está saliendo en tus redes.'"));
});
