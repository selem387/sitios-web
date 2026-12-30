// El certificado de un dominio asignado siempre queda bien (30-dic-2026, tacuara.space).
import test from 'node:test';
import assert from 'node:assert/strict';
import https from 'node:https';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import pg from 'pg';
import { crearCertificados, ESQUEMA, ESPERAS } from '../src/certificados.js';
import { ejecutarTrabajo } from '../src/trabajo.js';
import { revisarHost } from '../src/revision.js';
import { apuntaAqui, partes } from '../src/dns.js';

const PG = process.env.PRUEBAS_PG_URL;
const MIN = 60e3;

/** Un servidor de mentira con las reglas del de verdad: el certificado se pide al prender HTTPS y solo sale si el DNS ya apunta. */
function mundo({ dns = {}, emite = () => true } = {}) {
  const m = { t: Date.parse('2026-12-30T21:00:00Z'), rutas: new Map(), certs: new Set(), dns: { ...dns }, pedidos: [], bitacora: [], pagina: true, emite };
  m.pedirCert = (h) => { m.pedidos.push({ host: h, t: m.t, dns: !!m.dns[h] }); if (m.dns[h] && m.emite(h, m.pedidos.filter((p) => p.host === h).length)) m.certs.add(h); };
  m.P = {
    mapearDominio: async () => { m.bitacora.push('mapeo'); return { modo: 'vivo' }; },
    easypanelDominios: async (hs) => { m.bitacora.push('rutas'); for (const h of hs) if (!m.rutas.has(h)) m.rutas.set(h, false); return { creados: hs }; },
    easypanelPedirCertificado: async (h) => { m.rutas.set(h, true); m.pedirCert(h); },
  };
  m.DNS = {
    partes, dnsPublico: async (h) => (m.dns[h] ? ['1.1.1.1'] : ['34.1.1.1']), registros: async () => ({ proveedor: 'godaddy', zona: 'z', registros: [] }),
    apuntar: async (d) => { m.bitacora.push('dns'); m.alApuntar?.(d); return { cambios: [] }; }, apuntaAqui: async (h) => !!m.dns[h],
  };
  m.revisar = async (h) => (!m.certs.has(h) ? { estado: 'sin_certificado', error: 'DEPTH_ZERO_SELF_SIGNED_CERT' } : m.pagina ? { estado: 'listo', vence: new Date(m.t + 90 * 864e5) } : { estado: 'pagina_falla', error: 'la página contestó 502' });
  return m;
}

test('certificados', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = `cert_${process.pid}_${Date.now()}`;
  const raiz = new pg.Client({ connectionString: PG }); await raiz.connect(); await raiz.query(`CREATE DATABASE ${base}`);
  const u = new URL(PG); u.pathname = `/${base}`;
  const pool = new pg.Pool({ connectionString: u.href }); const q = (s, v = []) => pool.query(s, v);
  t.after(async () => { await pool.end(); await raiz.query(`DROP DATABASE ${base} WITH (FORCE)`); await raiz.end(); });
  await q(ESQUEMA);
  const armar = (m) => crearCertificados({ q, hosts: (d) => (partes(d).nombre === '@' ? [d, `www.${d}`] : [d]), dns: async (h) => !!m.dns[h], revisar: m.revisar, pedir: m.P.easypanelPedirCertificado, ahora: () => new Date(m.t), log: () => {} });
  const correr = async (m, d, x = {}) => {
    const c = armar(m), estados = [];
    const r = await ejecutarTrabajo({ dominio: d, sesion_id: 's', modo: 'vivo', ...x }, { DNS: m.DNS, P: m.P, certificados: c, guardar: async (e) => estados.push(e.estado), dormir: async (ms) => { m.t += ms; m.alPasar?.(); }, vueltasDns: 90, vueltasCert: 40 });
    return { ...r, estados, c };
  };

  await t.test('lo que pasó en Tacuara: asignado antes de que el DNS apunte; se espera y el certificado sale a la primera', async () => {
    const m = mundo(); let cambio = 0;
    m.alApuntar = () => { cambio = m.t; };
    m.alPasar = () => { if (cambio && m.t - cambio > 10 * MIN) { m.dns['uno.mx'] = true; m.dns['www.uno.mx'] = true; } };
    const r = await correr(m, 'uno.mx');
    assert.equal(r.estado, 'listo');
    assert.ok(m.pedidos.length === 2 && m.pedidos.every((p) => p.dns), 'nunca se pide antes de que apunte');
    assert.deepEqual([...m.certs].sort(), ['uno.mx', 'www.uno.mx']);
    assert.equal(r.estados.at(-1), 'listo'); assert.ok(!r.estados.slice(0, -1).includes('listo'));
  });

  await t.test('ruta que ya existía con HTTPS y sin certificado (así quedó tacuara.space): lo detecta y lo vuelve a pedir', async () => {
    const m = mundo({ dns: { 'dos.mx': true, 'www.dos.mx': true } });
    m.rutas.set('dos.mx', true); m.rutas.set('www.dos.mx', true);
    const [r] = await armar(m).vigilar(['dos.mx']); assert.equal(r.listo, false); assert.equal(m.pedidos.length, 2);
    const [r2] = await armar(m).vigilar(['dos.mx']); assert.equal(r2.listo, true); assert.equal(m.pedidos.length, 2);
  });

  await t.test('sin DNS no se pide nada; el trabajo queda esperando y la vigilancia lo termina', async () => {
    const m = mundo(), r = await correr(m, 'tres.mx');
    assert.equal(r.estado, 'espera_certificado'); assert.equal(m.pedidos.length, 0);
    m.dns['tres.mx'] = m.dns['www.tres.mx'] = true;
    await r.c.vigilar(['tres.mx']); assert.equal((await r.c.vigilar(['tres.mx']))[0].listo, true);
  });

  await t.test('con el certificado del dominio pero no el de www, no está listo', async () => {
    const m = mundo({ dns: { 'cuatro.mx': true, 'www.cuatro.mx': true }, emite: (h) => !h.startsWith('www.') });
    const r = await correr(m, 'cuatro.mx');
    assert.equal(r.estado, 'espera_certificado'); assert.ok(!r.estados.includes('listo'));
    assert.deepEqual(r.resultado.hosts.map((h) => h.estado), ['listo', 'pedido']);
  });

  await t.test('con certificado pero la página no abre: no está listo y no se gastan pedidos', async () => {
    const m = mundo({ dns: { 'cinco.mx': true, 'www.cinco.mx': true } }); m.certs.add('cinco.mx'); m.certs.add('www.cinco.mx'); m.pagina = false;
    const [r] = await armar(m).vigilar(['cinco.mx']); assert.equal(r.listo, false); assert.equal(r.hosts[0].estado, 'pagina_falla'); assert.equal(m.pedidos.length, 0);
  });

  await t.test('si no sale: reintenta espaciado, sin pasar de 5 por hora, y alerta una vez; al salir, queda listo', async () => {
    const m = mundo({ dns: { 'seis.mx': true, 'www.seis.mx': true }, emite: () => false }), c = armar(m);
    const alertas = []; const t0 = m.t;
    for (; m.t < t0 + 48 * 60 * MIN; m.t += 5 * MIN) { await c.vigilar(['seis.mx']); const a = (await c.alertas()).filter((x) => x.dominio === 'seis.mx'); alertas.push(...a); if (a.length) await c.alertasVistas(a.map((x) => x.host)); }
    const mios = m.pedidos.filter((p) => p.host === 'seis.mx').map((p) => p.t);
    for (const x of mios) assert.ok(mios.filter((y) => y >= x && y < x + 60 * MIN).length <= 3);
    assert.ok(mios.length >= 6 && mios.length <= 9, `pedidos ${mios.length}`);
    assert.equal(alertas.length, 2, 'el dominio y su www, una vez cada uno');
    m.emite = () => true; for (let i = 0; i < 300; i++) { m.t += 10 * MIN; await c.vigilar(['seis.mx']); }
    const g = await c.guardado('seis.mx'); assert.equal(g.listo, true); assert.equal(g.hosts[0].intentos, 0);
  });

  await t.test('DNS que va y viene: conserva la espera y no pasa de 3 pedidos por hora', async () => {
    const m = mundo({ emite: () => false }), c = armar(m);
    for (let i = 0; i < 240; i++) { m.dns['diez.mx'] = m.dns['www.diez.mx'] = i % 2 === 1; await c.vigilar(['diez.mx']); m.t += 15000; }
    const n = m.pedidos.filter((p) => p.host === 'diez.mx').length; assert.ok(n >= 2 && n <= 3, `pedidos ${n}`);
  });

  await t.test('certificado de antes pero el dominio apunta a otro lado: no está listo hasta que apunte', async () => {
    const m = mundo(); m.certs.add('once.mx'); m.certs.add('www.once.mx');
    const r = await correr(m, 'once.mx'); assert.equal(r.estado, 'espera_certificado');
    m.dns['once.mx'] = m.dns['www.once.mx'] = true; assert.equal((await r.c.vigilar(['once.mx']))[0].listo, true); assert.equal(m.pedidos.length, 0);
    m.dns = {}; m.t += 7 * 60 * MIN; assert.equal((await r.c.vigilar(['once.mx']))[0].listo, true, 'una consulta fallida no tumba al que ya estaba');
  });

  await t.test('primero alerta por DNS; si después tampoco sale el certificado, alerta otra vez, y no antes de intentarlo', async () => {
    const m = mundo({ emite: () => false }), c = armar(m), vistas = [];
    const paso = async () => { await c.vigilar(['doce.mx']); const a = (await c.alertas()).filter((x) => x.host === 'doce.mx'); for (const x of a) vistas.push([x.estado, x.intentos]); await c.alertasVistas(a.map((x) => x.host)); m.t += 5 * MIN; };
    for (let i = 0; i < 25 * 12; i++) await paso();
    assert.deepEqual(vistas, [['sin_dns', 0]]);
    m.dns['doce.mx'] = m.dns['www.doce.mx'] = true; await paso(); assert.equal(vistas.length, 1);
    for (let i = 0; i < 72 * 12; i++) await paso();
    assert.equal(vistas.length, 2); assert.equal(vistas[1][0], 'pedido');
  });

  await t.test('estaba listo y el dominio se va a otro servidor: deja de estar listo a la segunda consulta; al volver a asignarlo, a la primera', async () => {
    const m = mundo({ dns: { 'catorce.mx': true, 'www.catorce.mx': true } }), c = armar(m); m.certs.add('catorce.mx'); m.certs.add('www.catorce.mx');
    assert.equal((await c.vigilar(['catorce.mx']))[0].listo, true); m.dns = {};
    assert.equal((await c.vigilar(['catorce.mx'], { estricto: () => true }))[0].listo, false);
    m.dns['catorce.mx'] = m.dns['www.catorce.mx'] = true; assert.equal((await c.vigilar(['catorce.mx']))[0].listo, true); m.dns = {};
    m.t += 7 * 60 * MIN; assert.equal((await c.vigilar(['catorce.mx']))[0].listo, true); m.t += 7 * 60 * MIN; assert.equal((await c.vigilar(['catorce.mx']))[0].hosts[0].estado, 'sin_dns');
  });

  await t.test('un pedido, el DNS se cae un día, vuelve y el certificado no sale: también se alerta', async () => {
    const m = mundo({ dns: { 'quince.com.mx': true, 'www.quince.com.mx': true }, emite: () => false }), c = armar(m), v = [];
    const paso = async () => { await c.vigilar(['quince.com.mx']); const a = (await c.alertas()).filter((x) => x.host === 'quince.com.mx'); v.push(...a.map((x) => x.estado)); await c.alertasVistas(a.map((x) => x.host)); m.t += 5 * MIN; };
    await paso(); m.dns = {}; for (let i = 0; i < 26 * 12; i++) await paso(); assert.deepEqual(v, ['sin_dns']);
    m.dns['quince.com.mx'] = m.dns['www.quince.com.mx'] = true; for (let i = 0; i < 48 * 12; i++) await paso(); assert.deepEqual(v, ['sin_dns', 'pedido']);
  });

  await t.test('sitio en pausa o dirección propia: cuenta el certificado, no la página', async () => {
    const m = mundo({ dns: { 'chat.trece.mx': true } }); m.certs.add('chat.trece.mx'); m.pagina = false;
    assert.equal((await armar(m).vigilar(['chat.trece.mx'], { soloCertificado: () => true }))[0].listo, true);
  });

  await t.test('un dominio que estaba bien y pierde su certificado se repara solo', async () => {
    const m = mundo({ dns: { 'siete.mx': true, 'www.siete.mx': true } }), c = armar(m);
    await c.vigilar(['siete.mx']); assert.equal((await c.vigilar(['siete.mx']))[0].listo, true);
    m.certs.clear(); m.t += 7 * 60 * MIN;
    assert.equal((await c.vigilar(['siete.mx']))[0].listo, false); assert.equal((await c.vigilar(['siete.mx']))[0].listo, true);
  });

  await t.test('DNS del cliente sin www: se le pone al dominio, se marca que falta www y se termina cuando lo agrega', async () => {
    const m = mundo({ dns: { 'ocho.mx': true } }), r = await correr(m, 'ocho.mx', { dnsCliente: true });
    assert.equal(r.estado, 'espera_certificado'); assert.equal(r.resultado.falta_www, true); assert.ok(m.certs.has('ocho.mx'));
    m.dns['www.ocho.mx'] = true; await r.c.vigilar(['ocho.mx']); assert.equal((await r.c.vigilar(['ocho.mx']))[0].listo, true);
  });

  await t.test('un subdominio no necesita www', async () => {
    const m = mundo({ dns: { 'xinhua.nueve.com': true } }), r = await correr(m, 'xinhua.nueve.com');
    assert.equal(r.estado, 'listo'); assert.equal(m.pedidos.length, 1);
  });
  assert.equal(ESPERAS[0] + ESPERAS[1] + ESPERAS[2] >= 60, true);
});

test('apuntaAqui: los dos resolvedores deben decir solo nuestra dirección', async () => {
  const ip = '72.62.163.198', con = (a, b, v6 = []) => (u, h, tipo) => Promise.resolve(tipo === 'AAAA' ? v6 : u.includes('google') ? a : b);
  assert.equal(await apuntaAqui('a.mx', { pedirDns: con([ip], [ip]) }), true);
  assert.equal(await apuntaAqui('a.mx', { pedirDns: con([ip], ['34.1.1.1']) }), false);
  assert.equal(await apuntaAqui('a.mx', { pedirDns: con([ip, '34.1.1.1'], [ip]) }), false);
  assert.equal(await apuntaAqui('a.mx', { pedirDns: con([], []) }), false);
  assert.equal(await apuntaAqui('a.mx', { pedirDns: con([ip], [ip], ['::1']) }), false);
  assert.equal(await apuntaAqui('a.mx', { pedirDns: con([ip], null) }), true);
  assert.equal(await apuntaAqui('a.mx', { pedirDns: con(null, null) }), false);
});

test('la revisión entra a nuestro servidor, sin DNS, y exige un certificado válido para ese nombre', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cert-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const f = (n) => path.join(dir, n), ssl = (...a) => execFileSync('openssl', a, { stdio: 'pipe' });
  ssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', f('ca.key'), '-out', f('ca.pem'), '-days', '2', '-subj', '/CN=Prueba');
  ssl('req', '-newkey', 'rsa:2048', '-nodes', '-keyout', f('s.key'), '-out', f('s.csr'), '-subj', '/CN=bien.mx');
  fs.writeFileSync(f('ext'), 'subjectAltName=DNS:bien.mx,DNS:www.bien.mx,DNS:roto.mx');
  ssl('x509', '-req', '-in', f('s.csr'), '-CA', f('ca.pem'), '-CAkey', f('ca.key'), '-CAcreateserial', '-out', f('s.pem'), '-days', '2', '-extfile', f('ext'));
  const srv = https.createServer({ key: fs.readFileSync(f('s.key')), cert: fs.readFileSync(f('s.pem')) }, (req, res) => {
    if (req.headers.host === 'www.bien.mx') { res.writeHead(301, { location: 'https://bien.mx/' }); return res.end(); }
    if (req.headers.host === 'roto.mx') { res.writeHead(502); return res.end('x'); }
    res.end('<html><body>hola</body></html>');
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); t.after(() => srv.close());
  const o = { ip: '127.0.0.1', puerto: srv.address().port, ca: fs.readFileSync(f('ca.pem')), timeout: 3000 };
  const r = await revisarHost('bien.mx', o); assert.equal(r.estado, 'listo'); assert.ok(r.vence > new Date());
  assert.equal((await revisarHost('www.bien.mx', o)).estado, 'listo');
  assert.equal((await revisarHost('otro.mx', o)).estado, 'sin_certificado', 'el certificado de otro nombre no vale');
  assert.equal((await revisarHost('bien.mx', { ...o, ca: undefined })).estado, 'sin_certificado', 'el provisional del servidor no vale');
  assert.equal((await revisarHost('roto.mx', o)).estado, 'pagina_falla');
  assert.equal((await revisarHost('bien.mx', { ...o, puerto: 1 })).estado, 'sin_conexion');
});
