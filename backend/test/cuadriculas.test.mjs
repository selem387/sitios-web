import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conCuadriculasCompletas } from '../src/generador/kit/cuadriculas.js';
import { resumenMaterial, rehacerConAprobadas } from '../src/prospectos/rehacer_aprobadas.js';
import { FALLAS_TECNICAS } from '../src/generador/revision_visual.js';

const pag = '<html><body><section id="destacados"><h2>Lo más pedido</h2><div class="prods"><article class="prod"><img src="a.jpg"><h3>Mole</h3></article></div></section></body></html>';

test('cuadrículas: agrega el script una sola vez, con la palabra del giro y JS válido', () => {
  const h = conCuadriculasCompletas(pag);
  assert.equal(conCuadriculasCompletas(h), h);
  assert.equal((h.match(/id="tw-cuadriculas"/g) || []).length, 1);
  const cfg = JSON.parse(h.match(/window\.__twRTcfg=(\{[^;]*\});/)[1]);
  assert.equal(cfg.giro, 'platillo');
  const js = h.match(/<script id="tw-cuadriculas-js">([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(() => new Function(js));
  assert.match(js, /Aquí va la descripción de uno de tus productos más pedidos/);
  assert.ok(h.indexOf('tw-cuadriculas') < h.indexOf('</body>'));
});

test('cuadrículas: inmobiliaria usa "propiedad"', () => {
  const h = conCuadriculasCompletas('<body><section id="propiedades"></section></body>', { negocio: { giro: 'inmobiliaria', nombre: 'Casas Sol' } });
  assert.equal(JSON.parse(h.match(/window\.__twRTcfg=(\{[^;]*\});/)[1]).giro, 'propiedad');
});

test('la revisión técnica cuenta la cuadrícula incompleta para todas las opciones', () => {
  assert.ok(FALLAS_TECNICAS.test('celular: cuadrícula incompleta: #destacados tiene 1 tarjetas en 2 columnas y deja un hueco de 48% del ancho'));
});

test('resumen de material', () => {
  assert.deepEqual(resumenMaterial({ hero: { url: 'x' }, local: [1], fotos: [{ tipo: 'foto' }, { sin_fondo: true }], menu_texto: 'abc' }), { portada: 1, local: 1, trabajos: 0, fotos: 1, productos_con_foto: 1, menu: 3 });
});

test('rehacer con aprobadas: pide solo esas letras y deja solo las que pasan', async () => {
  const fs = await import('node:fs/promises');
  const os = await import('node:os');
  const path = await import('node:path');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'apr-'));
  await fs.mkdir(path.join(dir, 'nuevo1'), { recursive: true });
  await fs.mkdir(path.join(dir, 'viejo'), { recursive: true });
  for (const l of ['AG', 'AI']) await fs.writeFile(path.join(dir, 'nuevo1', `${l}.html`), `<p>nuevo1 ${l}</p>`);
  let pedido = null;
  const r = await rehacerConAprobadas({ folio: 'x', token: 'viejo', entrevista_id: 'e1', opciones: [{ letra: 'A' }] }, {
    dir, letras: ['AG', 'AI'], entrevista: { id: 'e1', brief: {} }, procesarMateriales: async () => ({}), fotos: [],
    mostrar: async (e, b, m, o) => { pedido = o.solo; return { propuestas: { token: 'nuevo1', opciones: [{ letra: 'AG', url: 'https://t/p/nuevo1/AG' }, { letra: 'AI', url: 'https://t/p/nuevo1/AI' }] } }; },
    ra: { revisarOpcion: async (n, o) => ({ ok: o.letra === 'AG', motivos: o.letra === 'AG' ? [] : ['no se pudo revisar: x'] }) },
    corregir: async () => false,
  }).catch((e) => e);
  assert.deepEqual(pedido, ['AG', 'AI']);
  // Copiadas al token del negocio (misma liga) con el token cambiado; sin base de datos la escritura final falla.
  assert.equal(await fs.readFile(path.join(dir, 'viejo', 'AG.html'), 'utf8'), '<p>viejo AG</p>');
  assert.ok(r instanceof Error || r.agregadas.length === 1);
});

// La palabra de las tarjetas de ejemplo según la sección y el giro (16-dic-2026, Santa Albahaca AK: su galería decía
// "Aquí va una foto de tu trabajo terminado" en un restaurante).
function palabrasDe(giro, ctx) {
  const js = conCuadriculasCompletas(pag).match(/<script id="tw-cuadriculas-js">([\s\S]*?)<\/script>/)[1];
  const src = js.slice(js.indexOf('function palabras'), js.indexOf('function excluido'));
  return new Function('CFG', 'contexto', `${src}; return palabras(null);`)({ giro }, () => ctx);
}

test('cuadrículas: la galería de un restaurante pide fotos de platillo, no de trabajo terminado', () => {
  assert.equal(palabrasDe('platillo', 'galeria fotos Fotos de Santa Albahaca').foto, 'platillo');
  assert.equal(palabrasDe('platillo', 'galeria').tit, 'Nombre de tu platillo');
});

test('cuadrículas: trabajo terminado sigue para oficios, para secciones de trabajos y galerías sin giro', () => {
  assert.equal(palabrasDe('trabajo terminado', 'galeria').foto, 'trabajo terminado');
  // 22-dic-2026 (Taco árabe): en un restaurante manda el giro aunque la sección se llame "trabajos".
  assert.equal(palabrasDe('platillo', 'nuestros trabajos').foto, 'platillo');
  assert.equal(palabrasDe('', 'nuestros trabajos').foto, 'trabajo terminado');
  assert.equal(palabrasDe('', 'galeria').foto, 'trabajo terminado');
  assert.equal(palabrasDe('platillo', 'destacados Lo más pedido').foto, 'platillo');
});
