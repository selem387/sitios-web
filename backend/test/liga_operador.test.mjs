// Liga para que el cliente conecte su Facebook (21-dic-2026, Sebastián por voz): el operador no entra con la contraseña del
// cliente; recibe la liga y se la manda por WhatsApp, de forma personal. Sin base de datos: publicador y consultas falsos.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { Hono } from 'hono';
import { paginaChat } from '../src/chat/pagina.js';
import { ligaMeta } from '../src/referidos/index.js';
import { ligaRedes } from '../src/prospectos/bienvenida.js';
import { esCompartible, ligaDePagina, rutasLigaOperador, textoOperador, ligaTrankera } from '../src/referidos/liga_operador.js';

process.env.PUBLICADOR_SERVICIO_CLAVE ||= 'clave-prueba';
const LIGA = 'https://publicador.timewins.ai/conectar/AbCdEf123456GhIj';
const DIALOGO = 'https://www.facebook.com/v21.0/dialog/oauth?client_id=1&state=x';

function publicador({ compartible = true } = {}) {
  const p = { llamadas: [] };
  p.fetchFn = async (url, o) => {
    p.llamadas.push({ ruta: new URL(url).pathname, b: o?.body ? JSON.parse(o.body) : null });
    return { ok: true, status: 200, json: async () => ({ cliente_id: 'cli-1', url: DIALOGO, ...(compartible ? { url_compartible: LIGA } : {}), modo: 'oauth' }) };
  };
  return p;
}
const qFalso = (filas = {}) => { const hechas = []; const q = async (sql, params) => { hechas.push({ sql, params }); for (const [k, v] of Object.entries(filas)) if (sql.includes(k)) return { rows: v }; return { rows: [] }; }; q.hechas = hechas; return q; };
const ENTREVISTA = { id: 'e-1', usuario_id: 'tg-123', brief: { negocio: { nombre: 'La Trankera' }, contacto: { whatsapp: '+52 999 111 2222' } } };

// ---------- El chat web ----------
const html = paginaChat({});
const bloque = html.match(/\/\/ <liga-operador>[^\n]*\n([\s\S]*?)\/\/ <\/liga-operador>/)?.[1] ?? '';
const U = vm.runInNewContext(bloque + '\n({ RE_LIGA_REDES, cajaOperador })', { encodeURIComponent });

test('el chat reconoce las ligas para conectar Facebook en los mensajes de Ari', () => {
  assert.equal(U.RE_LIGA_REDES.exec(`Para empezar, conecta tu Facebook y tu Instagram aquí:\n${LIGA}\nEntras con tu Facebook…`)?.[0], LIGA);
  assert.equal(U.RE_LIGA_REDES.exec(`aquí: ${DIALOGO} listo`)?.[0], DIALOGO);
  assert.ok(U.RE_LIGA_REDES.exec('los pasos: https://publicador.timewins.ai/socio/abcdefghijklmnopqrstuvwx'));
  assert.equal(U.RE_LIGA_REDES.exec('Tu página ya está en https://latrankera.com.mx/menu'), null);
});

test('al operador le dice que se la mande al dueño por WhatsApp y que no le pida su contraseña', () => {
  const h = U.cajaOperador(LIGA, 30);
  assert.match(h, /Esta liga es para el dueño del negocio/);
  assert.match(h, /Mándasela por WhatsApp, de forma personal/);
  assert.match(h, /No le pidas su contraseña/);
  assert.match(h, /La liga sirve 30 días/);
  assert.match(h, /href="https:\/\/wa\.me\/\?text=[^"]*conectar%2FAbCdEf123456GhIj"/);
  assert.match(h, /value="https:\/\/publicador\.timewins\.ai\/conectar\/AbCdEf123456GhIj"/);
  assert.match(U.cajaOperador(DIALOGO, 0), /vence en 20 minutos/);
});

test('el chat solo muestra la caja a operadores y tiene el botón para pedir la liga', () => {
  assert.match(html, /if \(item\.de === 'ari' && item\.texto && esOperador\(\)\)/);
  assert.match(html, /<a id="ligaRedes" href="#" hidden>Liga de Facebook del cliente<\/a>/);
  assert.match(html, /\$\('#ligaRedes'\)\.hidden = !k\.operador;/);
  assert.match(html, /'\/chat\/v1\/redes\/liga'/);
});

// ---------- La liga que dura días ----------
test('websites usa la liga que dura días cuando el publicador la da, y la de Meta si no', async () => {
  const p = publicador();
  const m = await ligaMeta(ENTREVISTA, { fetchFn: p.fetchFn, q: qFalso() });
  assert.equal(m.url, LIGA);
  assert.equal(esCompartible(m), true);
  const viejo = await ligaMeta(ENTREVISTA, { fetchFn: publicador({ compartible: false }).fetchFn, q: qFalso() });
  assert.equal(viejo.url, DIALOGO);
  assert.equal(esCompartible(viejo), false);
  assert.equal(esCompartible({ url: 'https://p.mx/socio/x', modo: 'socio' }), true);
  // Prospectos de la operadora (Intiviso): también la que dura días.
  const r = await ligaRedes({ id: 7, nombre: 'Negocio', redes: {} }, { fetchFn: p.fetchFn, q: qFalso() });
  assert.equal(r.url, LIGA);
});

test('texto para el operador', () => {
  assert.match(textoOperador(LIGA, true), /no su perfil personal[\s\S]*No le pidas su contraseña\. La liga sirve 30 días\.\n/);
  assert.match(textoOperador(DIALOGO, false), /vence en 20 minutos/);
});

// ---------- La ruta para el operador ----------
function app({ cuenta, ve = true }) {
  const a = new Hono();
  const wrap = (h) => async (c) => { try { return c.json(await h(c)); } catch (e) { return c.json({ error: e.message }, e.status || 500); } };
  const p = publicador();
  rutasLigaOperador(a, wrap, { auth: async () => cuenta, puedeVer: async () => ve, fetchFn: p.fetchFn, q: qFalso(), obtener: async (u) => (u === 'tg-123' ? ENTREVISTA : null) });
  return { a, p };
}
const pedir = (a, cuerpo) => a.request('/chat/v1/redes/liga', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });

test('el operador pide la liga de una de sus páginas y recibe la que dura días', async () => {
  const { a, p } = app({ cuenta: { id: 'c1', operador: 'asignado' } });
  const r = await pedir(a, { usuario_id: 'tg-123' });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.url, LIGA);
  assert.equal(j.dura_dias, 30);
  assert.match(j.texto, /Mándasela por WhatsApp/);
  assert.equal(p.llamadas[0].ruta, '/v1/servicio/conexiones/meta/liga');
  assert.equal(p.llamadas[0].b.externo.id, 'e-1');
});

test('quien no es operador, o no maneja esa página, no recibe la liga', async () => {
  assert.equal((await pedir(app({ cuenta: { id: 'c2', operador: null } }).a, { usuario_id: 'tg-123' })).status, 403);
  assert.equal((await pedir(app({ cuenta: { id: 'c1', operador: 'asignado' }, ve: false }).a, { usuario_id: 'tg-123' })).status, 403);
  assert.equal((await pedir(app({ cuenta: { id: 'c1', operador: 'general' } }).a, { usuario_id: '../x' })).status, 400);
  assert.equal((await pedir(app({ cuenta: { id: 'c1', operador: 'general' } }).a, { usuario_id: 'tg-999' })).status, 404);
});

// ---------- La Trankera ----------
test('la liga de La Trankera queda en el registro solo cuando ya dura días, y no se manda a nadie', async () => {
  const q = qFalso({ 'FROM sitios_vivos': [{ id: 5, entrevista_id: 'e-1', publicador: { blog_secreto: 'x' } }] });
  const lineas = [];
  const obtener = async () => ENTREVISTA;
  const r = await ligaTrankera({ q, fetchFn: publicador().fetchFn, log: (x) => lineas.push(x), obtener });
  assert.equal(r.listo, true);
  assert.equal(r.url, LIGA);
  assert.match(lineas.at(-1), /^\[redes trankera\] liga https:\/\/publicador\.timewins\.ai\/conectar\/AbCdEf123456GhIj modo oauth cliente cli-1/);
  assert.doesNotMatch(lineas.join('\n'), /blog_secreto: x|"x"/, 'no se imprimen secretos, solo nombres de llaves');
  const antes = await ligaTrankera({ q, fetchFn: publicador({ compartible: false }).fetchFn, log: (x) => lineas.push(x), obtener });
  assert.equal(antes.listo, false, 'con la liga de 20 minutos se reintenta después');
  const socio = async () => ({ ok: true, status: 200, json: async () => ({ cliente_id: 'cli-1', url: 'https://p.mx/socio/abcdefghijklmnop', url_compartible: 'https://p.mx/socio/abcdefghijklmnop', modo: 'socio' }) });
  assert.equal((await ligaTrankera({ q, fetchFn: socio, log: (x) => lineas.push(x), obtener })).listo, false, 'la de socio ya no sirve: se espera la /conectar');
  assert.ok(!q.hechas.some((h) => /avisos|mensajes/.test(h.sql)), 'no escribe en el chat');
});
