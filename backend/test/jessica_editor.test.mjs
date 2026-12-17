// Jessica entró a revisar Cafetería Impala y cayó en el chat viejo (/chat): la liga al revisor salió vacía y en medio
// apareció el saludo de Ari para negocios (Sebastián, 17-dic-2026). La revisión va siempre al editor de una sola pantalla.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { sinLigasPropuestas } from '../src/prospectos/revision_flujo.js';
import * as E from '../src/prospectos/editor.js';
import { paginaChat } from '../src/chat/pagina.js';
import { llevaRecordatorio } from '../src/entrevista/index.js';

test('si la IA presenta una liga y el sistema la quita, no queda "El enlace … es:" vacío', () => {
  for (const t of [
    'El enlace al revisor de propuestas es:\nhttps://websites.timewins.ai/editor/nprsx9/1\n\nAhí puedes ver todas las propuestas visibles (1 y 3) y editar cualquiera directamente.',
    'El enlace al revisor de propuestas es: https://websites.timewins.ai/editor/nprsx9/1\n\nAhí puedes ver todas las propuestas visibles (1 y 3) y editar cualquiera directamente.',
    'El enlace al revisor de propuestas es:\n\n**https://websites.timewins.ai/editor/nprsx9/1**\n\nAhí puedes ver todas las propuestas visibles (1 y 3) y editar cualquiera directamente.',
  ]) {
    const r = sinLigasPropuestas(t);
    assert.equal(r.quito, true);
    assert.doesNotMatch(r.texto, /:\s*$/m, t);
    assert.doesNotMatch(r.texto, /enlace al revisor de propuestas es/);
    assert.match(r.texto, /^Ahí puedes ver todas las propuestas visibles/);
  }
  // Texto sin ligas: intacto, aunque tenga dos puntos.
  assert.equal(sinLigasPropuestas('Quedan visibles:\n1 y 3').texto, 'Quedan visibles:\n1 y 3');
});

test('el saludo "Soy Ari… ¿Cómo te llamas?" nunca le llega a una revisión de la operadora', () => {
  assert.equal(llevaRecordatorio({ usuario_id: 'web-prospecto-nprsx9', metadata: { motor: 'operadora', prospecto: { folio: 'nprsx9' } } }), false);
  assert.equal(llevaRecordatorio({ usuario_id: 'web-prospecto-nprsx9', metadata: { prospecto: { folio: 'nprsx9' } } }), false);
  assert.equal(llevaRecordatorio({ usuario_id: 'web-abc12345', metadata: { motor: 'ari2' } }), false);
  assert.equal(llevaRecordatorio({ usuario_id: 'web-abc12345', metadata: {} }), true);
});

test('/editor/<folio> sin número lleva a la primera propuesta visible', async () => {
  const impala = { id: 1, folio: 'nprsx9', token: 'tok12345', nombre: 'Cafetería Impala', opciones: [{ nombre: 'Uno' }, { nombre: 'Dos' }, { nombre: 'Tres' }], ocultas: [1] };
  const app = new Hono();
  E.registrarEditor(app, async () => ({ cuenta: { email: 'intiviso.lab@gmail.com', operador: 'general' } }), { porFolio: async (f) => (f === 'nprsx9' ? impala : null) });
  const r = await app.request('/editor/nprsx9');
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), '/editor/nprsx9/2');
  assert.equal((await app.request('/editor/zzzz99')).status, 404);
  // Sin sesión de operador, el candado de siempre.
  const app2 = new Hono();
  E.registrarEditor(app2, async (c) => ({ res: c.redirect('/entrar', 302) }), { porFolio: async () => impala });
  assert.equal((await app2.request('/editor/nprsx9')).headers.get('location'), '/entrar');
});

test('las ligas viejas /chat?c=web-prospecto-<folio> van al editor', async () => {
  const { editorDeUsuario } = await import('../src/chat/index.js');
  assert.equal(editorDeUsuario('web-prospecto-nprsx9'), '/editor/nprsx9');
  assert.equal(editorDeUsuario('web-1234abcd-5678'), null);
  assert.equal(editorDeUsuario('web-prospecto-../x'), null);
});

test('en /chat, abrir una revisión desde "Mis páginas" lleva al editor; al entrar se prefiere otra página', () => {
  const h = paginaChat();
  assert.match(h, /if \(editorDe\(u\)\) \{ location\.replace\(editorDe\(u\)\); return; \}/);
  assert.match(h, /if \(editorDe\(usuario\)\) \{ const otro = usuarios\(\)\.find/);
});
