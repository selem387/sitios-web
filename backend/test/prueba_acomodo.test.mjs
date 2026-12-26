import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pruebaAcomodo, PAGINA, LETRAS } from '../src/prospectos/prueba_acomodo.js';

test('la propuesta de prueba va en su propia página y no usa la del negocio', async () => {
  const llamadas = [];
  const d = { procesar: async () => ({ fotos: [{ tipo: 'foto_local', alt: 'Interior', nombre: 'Interior' }] }), tema: () => 'local', mapa: () => 'nuevo', textos: async () => ({ variantes: [], acomodo: 1 }),
    crear: async (b, m, t, o) => { llamadas.push(o); return { opciones: o.solo.map((letra) => ({ letra, nombre: letra, url: `https://x.test/p/${o.token}/${letra}` })) }; } };
  const r = await pruebaAcomodo({ folio: 'vamgfr', token: 'delnegocio', entrevista_id: 'e' }, { d, obtener: async () => ({ id: 'e', brief: {} }), decir: () => {} });
  assert.deepEqual(r, LETRAS); assert.equal(llamadas.length, 1); assert.equal(llamadas[0].token, PAGINA); assert.match(PAGINA, /^[A-Za-z0-9]{8,40}$/);
});
