// 16-dic-2026 (Bistró de Mare Que Burger): la corrección automática agregó el correo con ::after y en la página se veía dos veces.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cssSeguro, sinTextoGenerado } from '../src/generador/revision_visual.js';

const real = `.bi-cont > a[href^="mailto:"]{font-size: clamp(18px, 2.2vw, 26px);text-transform: none} .bi-cont > a[href="mailto:x@y.com"]::after{content: "x@y.com";font-size: inherit}`;

test('la corrección automática no puede escribir texto con content', () => {
  const c = cssSeguro(real);
  assert.doesNotMatch(c, /content/);
  assert.match(c, /text-transform: none/);
});

test('content vacío o none sí se permite (adornos sin texto)', () => {
  assert.match(cssSeguro('.x::before{content:"";height:2px}'), /content:""/);
  assert.match(cssSeguro('.x::after{content:none}'), /content:none/);
  assert.doesNotMatch(cssSeguro('.x::after{content:attr(href)}'), /content/);
});

test('limpieza de correcciones ya guardadas: quita solo el texto generado y deja lo demás', () => {
  const c = sinTextoGenerado(`@media (max-width:600px){${real}}`);
  assert.doesNotMatch(c, /content/);
  assert.match(c, /font-size: clamp\(18px/);
  assert.match(c, /font-size: inherit/);
});

test('limpiarTextoGenerado arregla las propuestas guardadas y no toca las demás', async () => {
  const { mkdtemp, mkdir, writeFile, readFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { limpiarTextoGenerado } = await import('../src/generador/revision_visual.js');
  const d = await mkdtemp(join(tmpdir(), 'prop-'));
  await mkdir(join(d, 'tok1'));
  const malo = `<html><head><style data-correccion="agente">\n${real}\n</style></head><body><a href="mailto:x@y.com">x@y.com</a></body></html>`;
  const bueno = '<html><head><style data-correccion="agente">.a{font-size:20px}</style></head></html>';
  await writeFile(join(d, 'tok1', 'AI.html'), malo);
  await writeFile(join(d, 'tok1', 'AG.html'), bueno);
  assert.deepEqual(await limpiarTextoGenerado(d), ['tok1/AI.html']);
  const ai = await readFile(join(d, 'tok1', 'AI.html'), 'utf8');
  assert.doesNotMatch(ai, /content:/);
  assert.doesNotMatch(ai, /content: "x@y.com"/);
  assert.equal(await readFile(join(d, 'tok1', 'AG.html'), 'utf8'), bueno);
});
