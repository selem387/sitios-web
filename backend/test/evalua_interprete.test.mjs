// La tabla con la que se mide la comprensión: que esté bien hecha (lo esperado pasa los cuidados) y que cuente bien.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CASOS, RESERVA, CONTEXTOS, contextoDe, evaluar, acierta } from '../src/entrevista/evalua_interprete.js';

const planDe = (esperado) => { const uno = esperado.split('|')[0]; return uno === '?' ? { acciones: [], pregunta: '¿Cuál?' } : { acciones: uno.split(' + ').map((x) => { const [s, d] = x.split('='), [servicio, parte] = s.split(':'); return { servicio, parte, opcion: d, letra_nombre: d, dominio: d, respuesta: 'Claro' }; }) }; };

test('cada respuesta esperada pasa los cuidados y cuenta como acierto; una equivocada no', async () => {
  const casos = [...CASOS, ...RESERVA];
  assert.ok(casos.length >= 160); assert.equal(new Set(casos.map((c) => `${c[0]}|${c[1]}`)).size, casos.length);
  const por = new Map(casos.map(([c, t, e]) => [contextoDe(c, t), e]));
  const bien = await evaluar({ casos, pedir: async (ctx) => planDe(por.get(ctx)) });
  assert.deepEqual(bien.filter((x) => !x.ok), []);
  const mal = await evaluar({ pedir: async () => ({ acciones: [{ servicio: 'ver_disenos' }] }) });
  assert.equal(mal.filter((x) => x.ok).length, 1);
  assert.equal(acierta({ acciones: [{ servicio: 'mostrar_letras', parte: 'toda' }] }, 'mostrar_letras:menu'), false, 'toda la página no es el menú');
});
test('un dominio que no dijo no se usa', async () => {
  const [r] = await evaluar({ casos: [['libre', 'ponla en mi dominio', 'direccion']], pedir: async () => ({ acciones: [{ servicio: 'direccion', dominio: 'inventado.com' }] }) });
  assert.equal(r.dio, 'direccion');
});
test('el contexto lleva la página, la lista y la conversación', () => {
  const t = contextoDe('letras_menu', 'la B');
  assert.match(t, /MENÚ DE ARRIBA: Inicio · Murales/); assert.match(t, /LISTA ABIERTA \(tipos de letra para el menú\)/); assert.match(t, /navbar/);
  assert.equal(Object.keys(CONTEXTOS).length, 12);
});
