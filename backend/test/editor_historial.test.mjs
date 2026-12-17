// El chat del editor no muestra las listas viejas de ligas (Sebastián, 16-dic-2026: "solo aparezca una liga") y
// "Deshacer último cambio" deshace también lo que se pidió por la plática (17-dic-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { limpiarHistorial, deshacer } from '../src/prospectos/editor.js';
import { crearEjecutorOperadora } from '../src/prospectos/agente_operadora.js';
import { DIR_PROPUESTAS } from '../src/generador/propuestas_html.js';

const VIEJA = 'Propuestas para *Cafetería Impala* (folio nprsx9), hechas con sus fotos: *Propuesta 1* · Estrellas https://timewins.site/p/nprsx9/1 *Propuesta 2* · Bistró https://timewins.site/p/nprsx9/2';
const NUEVA = 'Propuestas para *Cafetería Impala* (folio nprsx9), hechas con sus fotos de Google Maps y sus redes.\n\nÁbrelas aquí (chat a la izquierda, lista de propuestas arriba y la vista a la derecha): https://websites.timewins.ai/editor/nprsx9/1';
const WA = 'WhatsApp para *Cafetería Impala* (+529999039659): Hola, equipo… https://timewins.site/p/nprsx9 Intiviso https://intiviso.com';

test('el editor quita las listas viejas de ligas y el saludo de Ari, y deja lo demás', () => {
  const h = limpiarHistorial([
    { rol: 'ellos', texto: VIEJA }, { rol: 'ellos', texto: '¡Hola! 👋 Soy Ari. Nos quedamos a medias con tu página; ¿Cómo te llamas?' },
    { rol: 'yo', texto: '2' }, { rol: 'ellos', texto: 'Oculté la Propuesta 2 (Bistró).' }, { rol: 'ellos', texto: NUEVA }, { rol: 'ellos', texto: WA },
  ]);
  assert.deepEqual(h.map((m) => m.texto), ['2', 'Oculté la Propuesta 2 (Bistró).', NUEVA, WA]);
  const ligasEquipo = h.flatMap((m) => m.texto.match(/https?:\/\/\S+/g) || []).filter((u) => !u.includes('intiviso.com') && m0(u));
  assert.deepEqual(ligasEquipo, ['https://websites.timewins.ai/editor/nprsx9/1']);
});
const m0 = (u) => !/^https:\/\/timewins\.site\/p\/nprsx9$/.test(u);

test('un cambio pedido por la plática se puede deshacer con el botón del editor', async () => {
  // Carpeta temporal (en CI /data no se puede crear): el token es su ruta relativa a DIR_PROPUESTAS, como en editor.test.mjs.
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'deshacer-'));
  const token = path.relative(DIR_PROPUESTAS, dir);
  const n = { id: 7, folio: 'abcd12', token, nombre: 'Prueba', opciones: [{ nombre: 'Uno', letra: 'AG' }], plantillas: ['AG'] };
  try {
    const { letraDe } = await import('../src/prospectos/rutas.js');
    const archivo = path.join(dir, `${letraDe(n, 1)}.html`);
    await fs.writeFile(archivo, '<p>Pide ya</p>');
    const ctx = { negocioId: 7, leer: async () => n, e: { id: 1 }, canal: 'editor', registrar: async () => {},
      editar: async (a, pedido) => { await fs.writeFile(a, '<p>Pide ahora</p>'); return { ok: true, resumen: pedido }; } };
    const r = await crearEjecutorOperadora(ctx)('editar_propuesta', { numero: 1, pedido: 'Pide ahora' });
    assert.equal(r.ok, true);
    assert.equal(await fs.readFile(archivo, 'utf8'), '<p>Pide ahora</p>');
    const d = await deshacer(n, 1);
    assert.equal(d.ok, true);
    assert.equal(await fs.readFile(archivo, 'utf8'), '<p>Pide ya</p>');
    assert.equal((await deshacer(n, 1)).ok, false);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});

test('los dos editores (negocio y equipo) dicen websites.timewins.ai arriba a la izquierda', async () => {
  const { paginaEditor, MARCA_EDITOR } = await import('../src/prospectos/editor.js');
  assert.equal(MARCA_EDITOR, 'websites.timewins.ai');
  const n = { folio: 'ab12cd', nombre: 'Tacos X', token: 't', opciones: [{ letra: 'AG', nombre: 'Uno' }, { letra: 'AI', nombre: 'Dos' }] };
  for (const negocio of [true, false]) {
    const h = paginaEditor(n, 1, { negocio, base: 'https://timewins.site' });
    const cab = h.slice(h.indexOf('<div class="cab">'));
    assert.match(cab, /^<div class="cab"><p class="marca">websites\.timewins\.ai<\/p><b>Tacos X<\/b>/);
    assert.match(h, /<title>[^<]*websites\.timewins\.ai<\/title>/);
  }
});
