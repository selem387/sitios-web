// Registro de pedidos de la operadora (12-dic-2026): la fila lleva sitio, plantilla y giro; nada de esto toca la base real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { filaPedido, registrarPedido, registrarPedidoTelegram, referenciasDe } from '../src/prospectos/pedidos.js';
import { editarHtml } from '../src/prospectos/agente_operadora.js';
import { porLetra } from '../src/generador/opciones/registro.js';

const n = { id: 7, folio: 'ab12cd', nombre: 'La Trankera', giro: 'restaurante', tipo: 'Restaurante mexicano', revision_estado: 'en_revision',
  opciones: [{ letra: 'A', nombre: 'Uno' }, { letra: 'P', nombre: 'Dos' }, { letra: 'AG', nombre: 'Estrellas' }] };
const brief = { negocio: { arquetipo: 'restaurante', subtipo: 'taqueria' } };

// q falsa: guarda cada consulta y contesta lo que diga `filas`.
const falsa = (filas = () => []) => {
  const llamadas = [];
  const q = async (sql, params) => { llamadas.push({ sql, params }); return { rows: /^\s*INSERT/i.test(sql) ? [{ id: 41 }] : filas(sql, params) }; };
  return { q, llamadas, insert: () => llamadas.find((l) => /INSERT INTO prospeccion\.pedidos_operadora/.test(l.sql)) };
};

test('pedido aplicado en el chat: sitio, plantilla, modelo, giro, liga y los cambios exactos', () => {
  const f = filaPedido({ canal: 'chat', operadora: 'op@x.mx', n, brief, numero: 3, pedido: 'logo más grande', r: { ok: true, resumen: 'Agrandé el logo.', cambios: [{ buscar: 'h:40px', reemplazar: 'h:80px' }] }, dominio: 'timewins.site' });
  assert.equal(f.canal, 'chat');
  assert.equal(f.folio, 'ab12cd');
  assert.equal(f.negocio_id, 7);
  assert.equal(f.numero, 3);
  assert.equal(f.letra, 'AG');
  assert.equal(f.plantilla, 'Estrellas');
  assert.equal(f.plantilla_modelo, porLetra('AG')?.modelo || null);
  assert.equal(f.giro, 'restaurante');
  assert.equal(f.tipo_google, 'Restaurante mexicano');
  assert.equal(f.arquetipo, 'restaurante');
  assert.equal(f.subtipo, 'taqueria');
  assert.equal(f.liga, 'https://timewins.site/p/ab12cd/3');
  assert.equal(f.resultado, 'aplicado');
  assert.equal(f.resumen, 'Agrandé el logo.');
  assert.deepEqual(f.ediciones, [{ buscar: 'h:40px', reemplazar: 'h:80px' }]);
});

test('pedido que no se pudo aplicar también queda, con el motivo y sin ediciones', () => {
  const f = filaPedido({ canal: 'chat', n, numero: 1, pedido: 'pon un video', r: { ok: false, motivo: 'Eso no está en la página.' } });
  assert.equal(f.resultado, 'no_aplicado');
  assert.equal(f.resumen, 'Eso no está en la página.');
  assert.equal(f.ediciones, null);
  assert.equal(f.letra, 'A');
});

test('registrarPedido inserta la fila (con la tabla creada antes) y nunca tumba el flujo', async () => {
  const b = falsa();
  const id = await registrarPedido(filaPedido({ canal: 'chat', n, numero: 2, pedido: 'otro color', r: { ok: true, resumen: 'ok', cambios: [] } }), { q: b.q });
  assert.equal(id, 41);
  assert.ok(b.llamadas.some((l) => /CREATE TABLE IF NOT EXISTS prospeccion\.pedidos_operadora/.test(l.sql)));
  const ins = b.insert();
  assert.ok(ins.params.includes('ab12cd') && ins.params.includes('P') && ins.params.includes('restaurante') && ins.params.includes('otro color'));
  const roto = await registrarPedido({ canal: 'chat', pedido: 'x', resultado: 'sin_editar' }, { q: async () => { throw new Error('caída'); } });
  assert.equal(roto, null);
});

test('referencias en texto libre: folio y número de propuesta', () => {
  assert.deepEqual(referenciasDe('En ab12cd la propuesta 2 quita el mapa'), { folios: ['ab12cd'], numero: 2 });
  assert.deepEqual(referenciasDe('cambia el color del botón'), { folios: [], numero: null });
});

test('Telegram: liga el negocio por folio y, si no lo dice, al único en revisión', async () => {
  const conFolio = falsa((sql) => (/folio = ANY/.test(sql) ? [n] : []));
  await registrarPedidoTelegram({ texto: 'ab12cd propuesta 3: logo más grande', operadora: 'telegram:Jessica', dominio: 'timewins.site' }, { q: conFolio.q });
  let p = conFolio.insert().params;
  assert.ok(p.includes('telegram') && p.includes('ab12cd') && p.includes('AG') && p.includes('restaurante') && p.includes('sin_editar'));

  const unico = falsa((sql) => (/revision_estado = 'en_revision'/.test(sql) ? [n] : []));
  await registrarPedidoTelegram({ texto: 'el logo se ve chico' }, { q: unico.q });
  p = unico.insert().params;
  assert.ok(p.includes('ab12cd') && p.includes('el logo se ve chico'));

  const varios = falsa((sql) => (/revision_estado = 'en_revision'/.test(sql) ? [n, { ...n, id: 8, folio: 'zz99yy' }] : []));
  await registrarPedidoTelegram({ texto: 'el logo se ve chico' }, { q: varios.q });
  assert.equal(varios.insert().params[3], null); // sin negocio: se guarda el texto igual, sin adivinar
});

test('editarHtml devuelve los cambios exactos que aplicó (para el registro)', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ped-'));
  const archivo = path.join(dir, 'A.html');
  await fs.writeFile(archivo, '<html><body><h1 class="t">Hola mundo grande</h1></body></html>');
  const r = await editarHtml(archivo, 'cambia el título', { pedir: async () => ({ data: { ediciones: [{ buscar: '<h1 class="t">Hola mundo grande</h1>', reemplazar: '<h1 class="t">Bienvenidos</h1>' }], resumen: 'Cambié el título.' } }) });
  assert.equal(r.ok, true);
  assert.equal(r.ediciones, 1);
  assert.deepEqual(r.cambios, [{ buscar: '<h1 class="t">Hola mundo grande</h1>', reemplazar: '<h1 class="t">Bienvenidos</h1>' }]);
});
