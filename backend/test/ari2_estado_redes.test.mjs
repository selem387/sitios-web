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

import { platicaParaModelo, culpaRedes, panelDe } from '../src/ari2/agente.js';

test('con la página elegida se quitan de la plática las respuestas que culpaban a las redes', () => {
  const m = [
    { rol: 'cliente', contenido: 'quiero que sean administrables' },
    { rol: 'agente', contenido: '¡Entendido! Como tu Instagram no se pudo leer (está privado o la liga no responde), las promociones no aparecen.' },
    { rol: 'agente', contenido: 'Reemplacé la foto de Promociones.' },
  ];
  const t = platicaParaModelo(m, true);
  assert.doesNotMatch(t, /Instagram/);
  assert.match(t, /quitada porque tenía un error/);
  assert.match(t, /Reemplacé la foto/);
  assert.match(platicaParaModelo(m, false), /Instagram no se pudo leer/);
  assert.equal(culpaRedes('No pudimos leer tu Facebook'), true);
  assert.equal(culpaRedes('Pásame la liga de tu Instagram'), false);
});

test('ESTADO.panel dice dónde se cambian los destacados de un restaurante', () => {
  const p = panelDe({ negocio: { arquetipo: 'restaurante' } });
  assert.ok(p.secciones.some((s) => /Menú, precios y fotos.*Destacar/.test(s)));
  assert.ok(!panelDe({ negocio: { giro: 'abogados' } }).secciones.some((s) => /Menú/.test(s)));
});
