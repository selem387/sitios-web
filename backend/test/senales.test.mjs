import test from 'node:test';
import assert from 'node:assert/strict';
import { agrupar, reglas, tamanoConClaude, norm } from '../src/senales/filtro.js';
import * as adzuna from '../src/senales/fuentes/adzuna.js';
import * as jooble from '../src/senales/fuentes/jooble.js';
import { mensajeSugerido, textoAviso } from '../src/senales/scout.js';

const v = (empresa, puesto, extra = {}) => ({ fuente: 'adzuna', empresa, puesto, ubicacion: 'Mérida, Yucatán', fecha: null, liga: 'https://x.test/1', descripcion: '', ...extra });

test('normaliza nombres y quita la razón social', () => {
  assert.equal(norm('Grupo Cruces, S.A. de C.V.'), norm('GRUPO CRUCES'));
});

test('agrupa por empresa sin repetir puestos', () => {
  const g = agrupar([v('PoloTab', 'Community Manager'), v('Polotab S.A. de C.V.', 'community manager'), v('PoloTab', 'Diseñador gráfico')]);
  assert.equal(g.length, 1);
  assert.equal(g[0].vacantes.length, 2);
});

test('las reglas quitan confidenciales, reclutadoras, muchas vacantes y tamaño fuera de rango', () => {
  const muchas = Array.from({ length: 8 }, (_, i) => v('Bimbo', `puesto ${i}`));
  const g = agrupar([v('Empresa confidencial', 'Gerente de ventas'), v('Manpower', 'Asesor comercial'), ...muchas, v('Café Rico', 'Community manager'),
    v('Chica', 'Gerente de ventas', { empleados: 2 })]);
  const r = reglas(g);
  assert.deepEqual(r.quedan.map((x) => x.empresa), ['Café Rico']);
  assert.deepEqual(r.descartes, { sin_nombre: 1, reclutadora: 1, muchas_vacantes: 1, tamano: 1 });
});

test('Claude quita grandes y reclutadoras; si falla, se quedan todas', async () => {
  const g = agrupar([v('A', 'x'), v('B', 'x'), v('C', 'x')]);
  const r = await tamanoConClaude(g, { pedir: async () => ({ data: { empresas: [{ i: 0, tamano: 'grande', reclutadora: false }, { i: 1, tamano: 'pequena', reclutadora: true }, { i: 2, tamano: 'mediana', reclutadora: false }] } }) });
  assert.deepEqual(r.quedan.map((x) => [x.empresa, x.tamano]), [['C', 'mediana']]);
  const f = await tamanoConClaude(g, { pedir: async () => { throw new Error('caído'); } });
  assert.equal(f.quedan.length, 3);
});

test('normaliza Adzuna y Jooble al formato común', () => {
  const a = adzuna.normalizar({ company: { display_name: 'PoloTab' }, title: 'Community <strong>Manager</strong>', location: { display_name: 'Mérida' }, created: '2026-12-13T10:00:00Z', redirect_url: 'https://a.test', description: 'x' });
  assert.deepEqual([a.fuente, a.empresa, a.puesto, a.ubicacion], ['adzuna', 'PoloTab', 'Community Manager', 'Mérida']);
  const j = jooble.normalizar({ company: 'GO LIFE', title: 'Asesor comercial', location: 'CDMX', updated: '2026-12-13T10:00:00', link: 'https://j.test', snippet: 's' });
  assert.deepEqual([j.fuente, j.empresa, j.liga], ['jooble', 'GO LIFE', 'https://j.test']);
});

test('Adzuna pide una consulta por puesto con frase exacta', async () => {
  process.env.ADZUNA_APP_ID = 'id'; process.env.ADZUNA_APP_KEY = 'k';
  const urls = [];
  const out = await adzuna.buscar({ puestos: ['community manager', 'gerente de ventas'], llamar: async (u) => { urls.push(new URL(u)); return { results: [{ company: { display_name: 'X' }, title: 't' }] }; } });
  assert.equal(urls.length, 2);
  assert.equal(urls[0].pathname, '/v1/api/jobs/mx/search/1');
  assert.equal(urls[1].searchParams.get('what_phrase'), 'gerente de ventas');
  assert.equal(out.length, 2);
  delete process.env.ADZUNA_APP_ID; delete process.env.ADZUNA_APP_KEY;
});

test('el aviso trae la vacante y un mensaje sugerido según el puesto', () => {
  const [g] = agrupar([v('Café Rico', 'Gerente de ventas')]);
  assert.match(mensajeSugerido(g), /Vender más/);
  const [h] = agrupar([v('Café Rico', 'Community manager')]);
  assert.match(mensajeSugerido(h), /Mientras lo encuentran/);
  assert.match(textoAviso(h), /Señal: Café Rico[\s\S]*Vacante: https:\/\/x\.test\/1/);
});

test('Jooble: una consulta por puesto, usa jooble.org y si falla prueba mx.jooble.org', async () => {
  process.env.JOOBLE_API_KEY = 'k-prueba';
  delete process.env.JOOBLE_HOST;
  jooble._reiniciar();
  const llamadas = [];
  const llamar = async (url, op) => {
    llamadas.push(new URL(url).host);
    if (new URL(url).host === 'jooble.org') throw new Error('jooble.org 403: {}');
    const { keywords, location } = JSON.parse(op.body);
    assert.equal(location, 'México');
    return { jobs: [
      { company: 'Agencia X', title: keywords, location: 'Mérida', updated: new Date().toISOString(), link: 'https://j.test/1', snippet: '' },
      { company: 'Vieja SA', title: keywords, location: 'CDMX', updated: '2020-01-01T00:00:00.0000000', link: 'https://j.test/2', snippet: '' },
      { company: 'Sin fecha', title: keywords, location: 'CDMX', updated: 'hace 2 días', link: 'https://j.test/3', snippet: '' },
    ] };
  };
  const out = await jooble.buscar({ puestos: ['community manager', 'ejecutivo de ventas'], dias: 1, llamar });
  assert.deepEqual(llamadas, ['jooble.org', 'mx.jooble.org', 'mx.jooble.org']);
  assert.deepEqual(out.map((v) => v.empresa), ['Agencia X', 'Sin fecha', 'Agencia X', 'Sin fecha']);
  assert.equal(out[1].fecha, null);
  delete process.env.JOOBLE_API_KEY;
});

test('Jooble sin llave no consulta', async () => {
  delete process.env.JOOBLE_API_KEY;
  await assert.rejects(() => jooble.buscar({ puestos: ['x'], llamar: async () => { throw new Error('no debía llamar'); } }), /JOOBLE_API_KEY/);
});

test('Jooble: el diagnóstico no deja la llave en el resultado', async () => {
  process.env.JOOBLE_API_KEY = 'llave-secreta';
  const crudo = async (url) => {
    const mx = url.includes('mx.');
    return { status: mx ? 403 : 200, headers: new Map([['content-type', mx ? 'text/html' : 'application/json']]),
      text: async () => (mx ? '<html>bloqueado llave-secreta</html>' : JSON.stringify({ totalCount: 3, jobs: [{ company: 'A', location: 'CDMX' }] })) };
  };
  const d = await jooble.diagnostico({ crudo });
  assert.equal(d.length, 6);
  assert.ok(!JSON.stringify(d).includes('llave-secreta'));
  assert.equal(d[4].status, 403);
  delete process.env.JOOBLE_API_KEY;
});
