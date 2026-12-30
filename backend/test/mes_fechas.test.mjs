// Las fechas desde el día que el negocio elige su página, cómo se ven en su calendario y el gasto. Sin base de datos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avisoConectar, fechaDe, sumarDias } from '../src/mes/fechas.js';
import { nuevoGasto, textoGasto, usd } from '../src/mes/gasto.js';
import { ponerAlDia } from '../src/mes/generar.js';
import { paginaCalendario } from '../src/calendario/pagina.js';

test('la muestra enseña lo que ve el negocio al elegir, los planes y la revisión', async () => {
  const { Hono } = await import('hono'), C = await import('../src/calendario/index.js'), app = new Hono();
  C.registerCalendarioRoutes(app, (h) => async (c) => { const r = await h(c); return r instanceof Response ? r : c.json(r); }, { mira: async () => ({}) });
  const ver = async (u) => { const r = await app.request(u); assert.equal(r.status, 200, u); return r.text(); };
  const a = await ver('/calendario/ejemplo?ver=elegida'); assert.match(a, /Ya elegiste tu página/); assert.match(a, /conecta tu Instagram y tu Facebook hoy mismo/); assert.match(a, /Elegir mi dominio/);
  { const p = await ver('/calendario/ejemplo/plan'); assert.match(p, /<h1>Tu primer mes ya está hecho\. Solo falta publicarlo\.<\/h1>/); assert.equal((p.match(/>Publicar mi primer mes<\/button>/g) || []).length, 3); } assert.match(await ver('/calendario/ejemplo?ver=revisar'), /<h1>Revisa sus 30 publicaciones<\/h1>[^]*id="revisadas"/);
  const n = await ver('/calendario/ejemplo'); assert.match(n, /Tu enero ya está listo/); assert.match(n, /id="planes"/); assert.match(n, /id="oferta"/);
  // Con un mes del año, lo nombra: sale del calendario, no está escrito fijo.
  assert.match(n, /<h2>Tu enero ya está hecho\. Solo falta publicarlo\.<\/h2>/); assert.match(n, />Publicar mi enero<\/button>/);
  const { paginaCalendario } = await import('../src/calendario/pagina.js'), marzo = paginaCalendario({ ...(await C.ejemplo()), mes: '2027-03' }, C.PLANES);
  assert.match(marzo, /Tu marzo ya está hecho/); assert.match(marzo, /Con tu marzo de regalo/); assert.match(marzo, /Por publicar tu marzo/); assert.doesNotMatch(marzo, /tu enero/i);
  assert.deepEqual(C.PLANES.map((x) => [x.total, x.con_regalo.meses, x.con_regalo.al_mes, x.con_regalo.ahorro]), [[600, 1, 600, 0], [1350, 4, 337.5, 1050], [4320, 13, 332, 3480]]);
});
const PLANES = [{ clave: 'mes', nombre: 'Mes a mes', meses: 1, total: 600, al_mes: 600, ahorro: 0, por_publicacion: 10 }];
const pubs = (k = 30) => Array.from({ length: k }, (_, i) => ({ dia: i + 1, imagen: `https://x.mx/${i}.jpg`, video: `https://x.mx/${i}.mp4`, texto: `T${i + 1}`, redes: ['facebook', 'instagram'], decision: null }));

test('fechas: cuentan desde el día que eligió, cruzan de mes y de año, y no se mueven', () => {
  const x = { flotante: true, mes: '2027-01', inicio: '2026-12-23' };
  assert.deepEqual([1, 9, 10, 30].map((d) => fechaDe(x, d)), ['2026-12-23', '2026-12-31', '2027-01-01', '2027-01-21']);
  assert.equal(fechaDe({ flotante: true, inicio: null }, 1), null); assert.equal(fechaDe({ mes: '2027-01' }, 5), '2027-01-05'); assert.equal(sumarDias('2027-02-28', 1), '2027-03-01');
  assert.match(avisoConectar(x, { ahora: new Date('2026-12-24T03:00:00Z') }), /Aprovecha desde hoy tu primera publicación: conecta tu Instagram y tu Facebook hoy mismo\.$/, '9 de la noche del mismo día');
  assert.match(avisoConectar(x, { ahora: new Date('2026-12-26T18:00:00Z') }), /No te pierdas más publicaciones/);
  assert.equal(avisoConectar(x, { ahora: new Date('2027-01-22T18:00:00Z') }), null); assert.equal(avisoConectar({ mes: '2027-01' }), null);
});
test('calendario con fechas propias: números reales, el mes en el cambio y sin "enero" en el título', () => {
  const cal = { token: 'x', negocio: 'Sol', mes: '2027-01', flotante: true, inicio: '2026-12-23', publicaciones: pubs() }, h = paginaCalendario(cal, PLANES);
  assert.match(h, /style="grid-column-start:3" aria-label="miércoles 23 de diciembre, ver video"><span class="num">23 <small>dic<\/small>/);
  assert.match(h, /aria-label="viernes 1 de enero, ver video"><span class="num">1 <small>ene<\/small>/); assert.match(h, /aria-label="jueves 21 de enero/);
  assert.ok(!/Tu enero|para enero/.test(h)); assert.equal((h.match(/class="dia"/g) || []).length, 30);
  const s = paginaCalendario({ ...cal, inicio: null }, PLANES, { equipo: true, operador: true, revisa: { faltan: [2] }, espera: true });
  assert.match(s, /aria-label="día 1, ver video"/); assert.match(s, /Las fechas se acomodan desde el día en que el negocio elija su página/); assert.equal((s.match(/>Aprobada</g) || []).length, 29); assert.ok(!/id="oferta"|id="planes"/.test(s));
});
test('la operadora ve en qué fijarse; el negocio nunca', () => {
  const cal = { token: 'x', negocio: 'Sol', mes: '2027-01', flotante: true, inicio: null, publicaciones: pubs() };
  assert.match(paginaCalendario(cal, PLANES, { equipo: true, operador: true, revisa: { faltan: [2], notas: { 2: 'el tercer cuadro' } } }), /"fijate":"el tercer cuadro"/); assert.doesNotMatch(paginaCalendario(cal, PLANES), /"fijate"/);
});
test('gasto: suma por modelo y se lee en una línea', () => {
  const g = nuevoGasto(); g.ia['claude-sonnet-5-5'] = { veces: 3, entra: 1e6, sale: 1e5 }; g.letras = 1e4;
  assert.deepEqual(usd(g), { ia: 3, voz: 0.3, oir: 0 }); assert.match(textoGasto(g), /gasto 3\.300 USD/);
});
test('si quitan una foto o cambian el logo, solo se rehace lo que toca', () => {
  const f = { fotos: [{ id: '1' }, { id: '2' }, { id: '3' }], logo: 'a', publicaciones: [{ escenas: [{ foto: '1' }], video: 'v', estado: 'lista' }, { escenas: [{ foto: '3' }], video: 'v', estado: 'lista' }] };
  assert.equal(ponerAlDia(structuredClone(f), { fotos: [{ id: '1' }, { id: '2' }, { id: '3' }], logo: 'a' }), 0);
  const g = structuredClone(f); assert.equal(ponerAlDia(g, { fotos: [{ id: '1' }, { id: '2' }], logo: 'a' }), 1); assert.deepEqual(g.publicaciones.map((p) => p.estado), ['lista', 'reescribir']);
  const l = structuredClone(f); assert.equal(ponerAlDia(l, { fotos: f.fotos, logo: 'b' }), 2); assert.ok(l.publicaciones.every((p) => p.estado === 'pendiente' && !p.video));
  assert.equal(ponerAlDia({ ...structuredClone(f), logo: null }, { fotos: f.fotos, logo: 'b' }), 0, 'los de antes no saben con qué logo se hicieron: no se tocan');
});

