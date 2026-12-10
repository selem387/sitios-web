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

import { sinMarcas, revisar } from '../src/ari2/agente.js';

test('sin asteriscos de negritas ni cursivas', () => {
  assert.equal(sinMarcas('entra a **Menú, precios y fotos** y marca *Destacar*'), 'entra a Menú, precios y fotos y marca Destacar');
  assert.equal(sinMarcas('2 * 3 = 6 y https://x.com/a_b_c'), '2 * 3 = 6 y https://x.com/a_b_c');
});

test('el revisor no ve la respuesta vieja que culpaba a las redes y sí ve el panel', async () => {
  let visto = '';
  const deps = { llamar: async ({ messages }) => { visto = messages[0].content; return { content: [{ type: 'text', text: '{"ok":true}' }] }; } };
  await revisar({ borrador: 'Están en Menú, precios y fotos.', nuevo: '¿de dónde salen?', anterior: 'Tu Instagram está privado, no se pudieron leer.', estado: { redes: 'ya no aplica', panel: panelDe({ negocio: { arquetipo: 'restaurante' } }) }, llamadas: [], deps });
  assert.doesNotMatch(visto, /Instagram está privado/);
  assert.match(visto, /Menú, precios y fotos/);
});

import { conLigaPanel } from '../src/ari2/agente.js';

test('si manda al dueño a su panel, va la liga del panel', async () => {
  const e = { id: 'e1', brief: { marca: { propuestas: { estado: 'elegida', elegido: 'AI', opciones: [{ letra: 'AI' }] } } } };
  const deps = { accesoPanel: async () => ({ panel: 'https://websites.timewins.ai/s/la-trankera/admin' }) };
  assert.equal(await conLigaPanel('Entra a tu panel → Menú, precios y fotos.', e, deps), 'Entra a tu panel → Menú, precios y fotos.\n\nTu panel: https://websites.timewins.ai/s/la-trankera/admin');
  assert.equal(await conLigaPanel('Tu página se ve bien.', e, deps), 'Tu página se ve bien.');
  assert.equal(await conLigaPanel('Tu panel: https://x/s/a/admin', e, deps), 'Tu panel: https://x/s/a/admin');
  assert.equal(await conLigaPanel('Entra a tu panel.', { id: 'e2', brief: {} }, deps), 'Entra a tu panel.');
});
