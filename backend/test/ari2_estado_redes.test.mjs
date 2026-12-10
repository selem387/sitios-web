// 9-dic-2026 (La Trankera): con la página ya elegida, Ari no debe recibir la falla de lectura de redes como dato vigente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armarEstado } from '../src/ari2/agente.js';
import { SISTEMA } from '../src/ari2/instrucciones.js';

const deps = { db: { assetsDe: async () => [] }, urlPagina: async () => 'https://x/s/a', fotosUtiles: () => [] };
const rx = { estado: 'sin_datos', ligas: { instagram: 'https://www.instagram.com/latrankeraa' }, aplicada: true };

test('con la página elegida, las redes ya no aplican', async () => {
  const e = { id: 'e1', brief: { negocio: { nombre: 'La Trankera' }, redes_extraccion: rx, marca: { propuestas: { estado: 'elegida', elegido: 'AI', opciones: [{ letra: 'AI' }] } } } };
  const s = await armarEstado(e, deps);
  assert.match(String(s.redes), /ya no aplica/);
});

test('antes de elegir, sí se dice que no se pudieron leer', async () => {
  const s = await armarEstado({ id: 'e2', brief: { redes_extraccion: rx } }, deps);
  assert.equal(s.redes.estado, 'no se pudieron leer');
});

test('las instrucciones explican qué administra su panel', () => {
  assert.match(SISTEMA, /SU PÁGINA Y SU PANEL/);
  assert.match(SISTEMA, /ni culpes a sus redes/);
});
