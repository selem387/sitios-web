// Regla de Sebastián (17-dic-2026): se generan mínimo 6 propuestas; el negocio ve primero 4 y las demás con "Ver más" (22-dic-2026, negocio_ve_todas.test.mjs); el revisor del
// equipo muestra primero esas 4 (mismo orden) y un botón "Ver las otras N" con las de reserva y las ocultas; con menos de
// 4 visibles no sale el WhatsApp.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paquete, ordenRevisor, PAQUETE, MINIMO_GENERADAS, selectorProspecto } from '../src/prospectos/rutas.js';
import { opcionesEditor, paginaEditor } from '../src/prospectos/editor.js';
import { faltanVisibles, masSinReemplazar } from '../src/prospectos/agente_operadora.js';
import { cortos } from '../src/prospectos/mas_propuestas.js';
import { visibles } from '../src/prospectos/rutas.js';

const neg = (k, ocultas = [], extra = {}) => ({ id: 1, folio: 'nprsx9', nombre: 'Cafetería Impala', token: 't0k', opciones: Array.from({ length: k }, (_, j) => ({ letra: `L${j + 1}`, nombre: `Diseño ${j + 1}`, url: `/x/${j + 1}` })), ocultas, ...extra });

test('constantes de la regla', () => {
  assert.equal(PAQUETE, 4);
  assert.equal(MINIMO_GENERADAS, 6);
});

test('el paquete (mínimo para mandar y orden del equipo) sigue siendo de 4; sin revisión aprobada el negocio ve solo esas', () => {
  assert.deepEqual(paquete(neg(6)).map((o) => o.i), [1, 2, 3, 4]);
  assert.deepEqual(paquete(neg(6, [2])).map((o) => o.i), [1, 3, 4, 5]);
  const ops = opcionesEditor(neg(6, [2]), { negocio: true });
  assert.deepEqual(ops.map((o) => o.etq), ['Opción 1', 'Opción 2', 'Opción 3', 'Opción 4']);
  const html = selectorProspecto(neg(6), 'https://timewins.site');
  assert.match(html, /Te hicimos varias opciones de página web/);
  assert.doesNotMatch(html, /\/p\/nprsx9\/5\?vista/);
});

test('revisor del equipo: primero el paquete (mismo orden que el negocio), luego reserva y ocultas', () => {
  const n = neg(6, [2]);
  const r = ordenRevisor(n);
  assert.deepEqual(r.map((o) => o.i), [1, 3, 4, 5, 6, 2]);
  assert.deepEqual(r.filter((o) => !o.extra).map((o) => o.i), paquete(n).map((o) => o.i));
  const ops = opcionesEditor(n);
  assert.equal(ops.length, 6, 'el equipo puede ver las 6');
  assert.match(ops.find((o) => o.i === 6) && `${ops.find((o) => o.i === 6).reserva}`, /true/);
  assert.equal(ops.find((o) => o.i === 2).oculta, true);
});

test('la página del revisor trae el botón "Ver las otras 2" y marca las extras', () => {
  const html = paginaEditor(neg(6, [2]), 1, {});
  assert.match(html, /id="vermas"[^>]*>Ver las otras 2</);
  assert.equal((html.match(/data-extra="1"/g) || []).length, 2);
  assert.match(html, /Propuesta 6 · Diseño 6 \(reserva\)/);
  assert.match(html, /Propuesta 2 · Diseño 2 \(oculta\)/);
  // el negocio no ve botón ni extras
  const nh = paginaEditor(neg(6, [2]), 1, { negocio: true });
  assert.doesNotMatch(nh, /id="vermas"/);
  assert.doesNotMatch(nh, /data-extra="1"/);
  // sin extras no hay botón
  assert.doesNotMatch(paginaEditor(neg(4), 1, {}), /id="vermas"/);
});

test('el botón agrega las extras al desplegable (simulación del script de la página)', () => {
  const html = paginaEditor(neg(6, [2]), 1, {});
  const js = html.match(/var SE=document[\s\S]*?SE\.addEventListener\('change',/)[0].replace(/SE\.addEventListener\('change',$/, '');
  const mk = (v, extra) => ({ value: String(v), getAttribute: (a) => (a === 'data-extra' && extra ? '1' : null) });
  const sel = { options: [mk(1), mk(3), mk(4), mk(5), mk(6, 1), mk(2, 1)], selectedIndex: 0,
    removeChild(o) { this.options.splice(this.options.indexOf(o), 1); return o; }, appendChild(o) { this.options.push(o); }, focus() {} };
  let click = null;
  const btn = { addEventListener: (_, f) => { click = f; }, remove() {} };
  const document = { getElementById: (id) => (id === 'sel' ? sel : id === 'vermas' ? btn : null) };
  new Function('document', js)(document);
  assert.deepEqual(sel.options.map((o) => o.value), ['1', '3', '4', '5']);
  click();
  assert.deepEqual(sel.options.map((o) => o.value), ['1', '3', '4', '5', '6', '2']);
});

test('con la propuesta abierta fuera del paquete, el desplegable ya trae todas', () => {
  const html = paginaEditor(neg(6, [2]), 2, {});
  const js = html.match(/var SE=document[\s\S]*?SE\.addEventListener\('change',/)[0].replace(/SE\.addEventListener\('change',$/, '');
  const mk = (v, extra) => ({ value: String(v), getAttribute: (a) => (a === 'data-extra' && extra ? '1' : null) });
  const sel = { options: [mk(1), mk(3), mk(4), mk(5), mk(6, 1), mk(2, 1)], selectedIndex: 5, removeChild() { throw new Error('no'); }, appendChild() {}, focus() {} };
  let quitado = false;
  const btn = { addEventListener() {}, remove() { quitado = true; } };
  new Function('document', js)({ getElementById: (id) => (id === 'sel' ? sel : id === 'vermas' ? btn : null) });
  assert.equal(sel.options.length, 6);
  assert.equal(quitado, true);
});

test('no se genera ni se envía el WhatsApp con menos de 4 visibles', () => {
  assert.equal(faltanVisibles(neg(6)), null);
  assert.equal(faltanVisibles(neg(4)), null);
  const r = faltanVisibles(neg(3, [2]));
  assert.equal(r.ok, false);
  assert.equal(r.faltan, 2);
  assert.match(r.motivo, /Solo quedan 2/);
});

test('generar más con visibles agrega sin reemplazar (restaurante: aprobadas que faltan)', async () => {
  const llamadas = [];
  const n = neg(3, [2]);
  const out = await masSinReemplazar(n, {
    entrevista: { brief: { negocio: { arquetipo: 'restaurante' } } },
    rap: { APROBADAS_RESTAURANTE: ['AG', 'AI', 'AJ', 'AK'], completarAprobadas: async (x, o) => { llamadas.push(['completar', o.letras]); return { agregadas: [{ letra: 'AJ' }], siguenFaltando: [] }; } },
    db: { porId: async () => ({ ...n, opciones: [...n.opciones, { letra: 'AJ' }] }) },
  });
  assert.deepEqual(llamadas, [['completar', ['AG', 'AI', 'AJ', 'AK']]]);
  assert.equal(out.opciones.length, 4);
  assert.deepEqual(out.ocultas, [2]);
  const otros = [];
  await masSinReemplazar(n, { entrevista: { brief: { negocio: { arquetipo: 'oficios' } } }, mp: { agregarPropuestas: async () => { otros.push(1); return { agregadas: ['AO'] }; } }, db: { porId: async () => n } });
  assert.equal(otros.length, 1);
});

test('lista de negocios con menos de 6 generadas o menos de 4 visibles', () => {
  const c = cortos([neg(6), neg(3, [2], { folio: 'nprsx9' }), neg(6, [1, 2, 3], { folio: 'zzz' })], { visiblesDe: visibles });
  assert.deepEqual(c.map((x) => [x.folio, x.total, x.visibles]), [['nprsx9', 3, 2], ['zzz', 6, 3]]);
});
