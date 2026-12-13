// Logo en el encabezado de las propuestas (13-dic-2026): Jessica mandó el logo de Café La Habana en el chat y la
// asistente le pidió copiar el HTML. Ahora la imagen le llega y ella lo pone sola en la barra de cada propuesta visible.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { config } from '../src/config.js';
import { ponerLogoEnHtml, ponerLogo, MARCA_LOGO, resumenRedes } from '../src/prospectos/logo_propuestas.js';
import { crearEjecutorOperadora } from '../src/prospectos/agente_operadora.js';

const URL_LOGO = `${config.publicUrl}/chat/archivos/logo-wykczb.png`;
const pagina = (barra, resto = '<section><h1>Café La Habana</h1></section>') => `<html><head></head><body><header class="barra">${barra}<nav><a href="#menu">Menú</a></nav></header>${resto}</body></html>`;

test('cambia el nombre de la barra por el logo y deja igual el resto de la página', () => {
  const r = ponerLogoEnHtml(pagina('<a class="marca" href="#">CAFÉ  LA HABANA</a>'), URL_LOGO, 'Café La Habana');
  assert.ok(r);
  assert.match(r.html, new RegExp(`<a class="marca" href="#"><img class="logo" ${MARCA_LOGO}="1" src="${URL_LOGO.replace(/[.]/g, '\\.')}"`));
  assert.ok(r.html.includes('<h1>Café La Habana</h1>'), 'el titular no se toca');
});

test('usa el <span class="nombre"> del generador y el logo que ya había', () => {
  assert.match(ponerLogoEnHtml(pagina('<span class="nombre">Café La Habana</span>'), URL_LOGO, 'Café La Habana').html, /<header class="barra"><img class="logo"/);
  const conLogo = ponerLogoEnHtml(pagina('<img class="logo" src="https://x.test/ig.jpg" alt="x">'), URL_LOGO, 'Café La Habana');
  assert.ok(!conLogo.html.includes('ig.jpg'));
  // Ya puesto: volver a ponerlo cambia el mismo, no agrega otro.
  const otra = ponerLogoEnHtml(conLogo.html, `${config.publicUrl}/chat/archivos/otro.png`, 'Café La Habana');
  assert.equal((otra.html.match(new RegExp(MARCA_LOGO, 'g')) || []).length, 1);
  assert.ok(otra.html.includes('otro.png'));
});

test('un logo que una edición dejó más abajo se cambia y además se pone en la barra', () => {
  const html = pagina('<span class="nombre">Café La Habana</span>', `<section><img src="${config.publicUrl}/chat/archivos/viejo.png" alt="x"></section>`);
  const r = ponerLogoEnHtml(html, URL_LOGO, 'Café La Habana');
  assert.equal((r.html.match(new RegExp(MARCA_LOGO, 'g')) || []).length, 2);
  assert.match(r.html, /<header class="barra"><img class="logo"/);
  assert.ok(!r.html.includes('viejo.png'));
});

test('sin barra reconocible no inventa: pide la edición', () => {
  assert.equal(ponerLogoEnHtml('<html><body><main><p>Hola</p></main></body></html>', URL_LOGO, 'Café La Habana'), null);
});

test('ponerLogo pone el logo en las visibles, respalda el original y usa la edición cuando hace falta', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'logo-'));
  await fs.mkdir(path.join(dir, 'tk'));
  await fs.writeFile(path.join(dir, 'tk', 'A.html'), pagina('<span class="nombre">Café La Habana</span>'));
  await fs.writeFile(path.join(dir, 'tk', 'B.html'), pagina('<b>Otro</b>'));
  await fs.writeFile(path.join(dir, 'tk', 'C.html'), '<html><body><div>sin barra</div></body></html>');
  const n = { id: 1, folio: 'wykczb', token: 'tk', nombre: 'Café La Habana', opciones: [{ letra: 'A' }, { letra: 'B' }, { letra: 'C' }], ocultas: [2] };
  const pedidos = [];
  const editar = async (archivo, pedido) => { pedidos.push(pedido); await fs.writeFile(archivo, `<html><body>${pedido.match(/<img[^>]+>/)[0]}</body></html>`); return { ok: true }; };
  const r = await ponerLogo(n, URL_LOGO, { editar, dir, revisarFn: async () => ({ ok: true }) });
  assert.deepEqual(r.resultados.map((x) => [x.numero, x.ok]), [[1, true], [3, true]], 'la 2 está oculta');
  assert.equal(pedidos.length, 1);
  assert.match(pedidos[0], /EXACTAMENTE esta etiqueta/);
  assert.ok((await fs.readFile(path.join(dir, 'tk', 'A.html.orig'), 'utf8')).includes('class="nombre"'));
  assert.ok(!(await fs.readFile(path.join(dir, 'tk', 'B.html'), 'utf8')).includes(MARCA_LOGO));
});

test('la asistente pone el logo con la última imagen que mandó, sin pedirle HTML', async () => {
  const n = { id: 7, folio: 'wykczb', opciones: [{ letra: 'A' }, { letra: 'B' }] };
  const llamadas = [];
  const ejecutar = crearEjecutorOperadora({ negocioId: 7, leer: async () => n, ultimaImagen: URL_LOGO,
    ponerLogo: async (x, url, o) => { llamadas.push([x.id, url, o.numeros]); return { ok: true, resultados: [{ numero: 1, ok: true, liga: 'https://d/p/wykczb/1', revision: { ok: true } }] }; } });
  const r = await ejecutar('poner_logo', {});
  assert.deepEqual(llamadas, [[7, URL_LOGO, null]]);
  assert.deepEqual(r.propuestas, [{ numero: 1, quedo: true, liga: 'https://d/p/wykczb/1', se_ve_en_captura: true, nota: '' }]);
  // Una liga que no es de las subidas al chat no se acepta.
  assert.equal((await ejecutar('poner_logo', { imagen_url: 'https://otro.test/x.png' })).ok, false);
});

test('resumen de redes sin datos', () => {
  assert.deepEqual(resumenRedes({}), { ig: null, fb: null, pubs: [] });
});

test('si la captura no lo ve en la barra, pide una edición y revisa otra vez', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'logo-'));
  await fs.mkdir(path.join(dir, 'tk'));
  await fs.writeFile(path.join(dir, 'tk', 'A.html'), pagina('<span class="nombre">Café La Habana</span>'));
  const n = { id: 1, folio: 'wykczb', token: 'tk', nombre: 'Café La Habana', opciones: [{ letra: 'A' }] };
  const pedidos = []; let vueltas = 0;
  const r = await ponerLogo(n, URL_LOGO, { dir, editar: async (a, p) => { pedidos.push(p); return { ok: true }; },
    revisarFn: async () => (++vueltas === 1 ? { ok: false, nota: 'en computadora no se ve' } : { ok: true }) });
  assert.equal(pedidos.length, 1);
  assert.match(pedidos[0], /en computadora no se ve/);
  assert.equal(r.resultados[0].revision.ok, true);
});
