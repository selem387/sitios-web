// Prueba de plantillas (13-dic-2026): toda opción se puede armar en modo de prueba con el generador general.
import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.RENDER_URL = ''; process.env.PUBLIC_URL = 'https://ejemplo.test'; process.env.NODE_ENV = 'test';
const pp = await import('../src/generador/prueba_plantillas.js');
const { OPCIONES } = await import('../src/generador/opciones/registro.js');
const { conCorreccionPlantilla, sinCorreccionPlantilla, fijarCorrecciones } = await import('../src/generador/correccion_plantilla.js');
const { renderPropuestas } = await import('../src/generador/propuestas_html.js');

const fotos = Array.from({ length: 12 }, (_, k) => ({ url: `https://x.test/p${k}.jpg`, ancho: k >= 10 ? 900 : 1600, alto: k >= 10 ? 1300 : 1000 }));

test('cada plantilla tiene un negocio de prueba de un giro conocido', async () => {
  for (const o of OPCIONES) {
    const p = await pp.perfilDe(o);
    assert.ok(['servicios', 'clinica', 'inmobiliaria', 'tienda', 'oficios', 'educacion', 'turismo', 'restaurante', 'generico'].includes(p.arquetipo), `${o.letra}: ${p.arquetipo}`);
  }
});

test('todas las plantillas se arman en modo de prueba (menos la S, que necesita la página del cliente)', async () => {
  const fallas = [];
  for (const o of OPCIONES.filter((x) => !pp.SIN_PRUEBA.has(x.nombre))) {
    try {
      const { html } = await pp.armarPrueba(o, { fotos, logo: null });
      assert.match(html, /<\/html>/i);
    } catch (err) { fallas.push(`${o.letra} ${o.nombre}: ${err.message}`); }
  }
  assert.deepEqual(fallas, []);
});

test('la huella cambia si cambia la carpeta y no por sus pruebas', () => {
  assert.equal(pp.huella('tejado'), pp.huella('tejado'));
  assert.notEqual(pp.huella('tejado'), pp.huella('hogaza'));
});

test('la corrección de una plantilla sale en todas sus páginas y se puede quitar', async () => {
  const h = '<html><head><title>x</title></head><body></body></html>';
  const c = conCorreccionPlantilla(h, 'tejado', '.a{gap:4px}');
  assert.match(c, /<style data-correccion="plantilla">\n\.a\{gap:4px\}\n<\/style>\n<\/head>/);
  assert.equal(sinCorreccionPlantilla(c), h);
  assert.equal(conCorreccionPlantilla(c, 'tejado', '.b{gap:1px}').match(/data-correccion="plantilla"/g).length, 1);
  fijarCorrecciones([{ nombre: 'tejado', correccion: '.zz-prueba{gap:3px}' }]);
  const perfil = await pp.perfilDe(OPCIONES.find((o) => o.nombre === 'tejado'));
  const d = pp.datosRespaldo(perfil);
  const { brief, textos } = pp.briefDePrueba(perfil, d);
  const r = await renderPropuestas(brief, pp.matDePrueba(perfil, d, { fotos }), textos, { solo: 'BA' });
  assert.match(r.paginas[0].html, /\.zz-prueba\{gap:3px\}/);
  const otra = await renderPropuestas(brief, pp.matDePrueba(perfil, d, { fotos }), textos, { solo: 'CC' });
  assert.doesNotMatch(otra.paginas[0].html, /zz-prueba/);
  fijarCorrecciones([]);
});
