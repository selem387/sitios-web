// Página del negocio (timewins.site/p/<folio>), 22-dic-2026. Sebastián: "tienen que aparecer todas", "que no diga cuántas",
// "que diga simplemente ver más". Primero 4 y "Ver más" muestra las demás. Las que pasan de 4 solo salen si su revisión
// vigente las aprobó; las quitadas nunca salen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectorProspecto, paraNegocio, paquete, conRevision, aprobadasEn, bitacoraNegocioVe, letraDe } from '../src/prospectos/rutas.js';
import { opcionesEditor, paginaEditor } from '../src/prospectos/editor.js';
import { faltanVisibles } from '../src/prospectos/agente_operadora.js';

const neg = (k, ocultas = [], extra = {}) => ({ id: 1, folio: 'nprsx9', nombre: 'Cafetería Impala', token: 't0k', opciones: Array.from({ length: k }, (_, j) => ({ letra: `L${j + 1}`, nombre: `Diseño ${'ABCDEFGH'[j]}` })), ocultas, ...extra });
const rev = (n, malas = []) => ({ opciones: n.opciones.map((o, j) => ({ numero: j + 1, letra: o.letra, ok: !malas.includes(j + 1) })) });
const lista = async (n, r) => paraNegocio(await conRevision(n, { vigente: async () => r })).map((o) => o.i);
const texto = (h) => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/Opción \d+/g, '');
const B = 'https://timewins.site';

test('con 4, 5 y 6 aprobadas el negocio las ve todas; "Ver más" sale solo si pasan de 4', async () => {
  for (const k of [4, 5, 6]) {
    const n = await conRevision(neg(k), { vigente: async () => rev(neg(k)) });
    const h = selectorProspecto(n, B);
    assert.equal((h.match(/<article class="op"/g) || []).length, 4, `${k}: entrada`);
    assert.equal((h.match(/<article class="op mas"/g) || []).length, k - 4, `${k}: ver más`);
    assert.equal((h.match(/class="mas-btn"/g) || []).length, k > 4 ? 1 : 0);
    assert.equal(/abajo puedes ver las demás/.test(h), k > 4);
  }
});

test('ningún texto de la página dice cuántas son', async () => {
  for (const k of [2, 4, 5, 6, 8]) {
    const h = selectorProspecto(await conRevision(neg(k), { vigente: async () => rev(neg(k)) }), B);
    assert.doesNotMatch(texto(h), /\d/, `${k}`);
    assert.doesNotMatch(h.match(/<title>.*?<\/title>/)[0], /\d/);
    assert.doesNotMatch(texto(h), /\b(tres|cuatro|cinco|seis|siete|ocho)\b/i);
  }
  assert.match(selectorProspecto(neg(1), B), /Te hicimos una propuesta de página web/);
});

test('el botón "Ver más" muestra todas las demás de una vez (script de la página)', async () => {
  const h = selectorProspecto(await conRevision(neg(8), { vigente: async () => rev(neg(8)) }), B);
  const js = [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()[1];
  const mas = Array.from({ length: 4 }, () => ({ quitada: false, classList: { remove(c) { if (c === 'mas') this.p.quitada = true; } } }));
  mas.forEach((m) => { m.classList.p = m; });
  const caja = { style: {} };
  const ver = new Function('document', 'addEventListener', `${js};return verMas`)({ querySelectorAll: (q) => (q === '.op.mas' ? mas : []), getElementById: () => caja }, () => {});
  ver();
  assert.ok(mas.every((m) => m.quitada));
  assert.equal(caja.style.display, 'none');
});

test('las quitadas no salen nunca y las de más de 4 sin revisión aprobada todavía no', async () => {
  assert.deepEqual(await lista(neg(6, [2]), rev(neg(6))), [1, 3, 4, 5, 6]);
  assert.deepEqual(await lista(neg(6), rev(neg(6), [5])), [1, 2, 3, 4, 6]);
  assert.deepEqual(await lista(neg(6), null), [1, 2, 3, 4], 'sin revisión vigente');
  assert.deepEqual(await lista(neg(6), rev(neg(4))), [1, 2, 3, 4], 'agregadas después de la revisión');
  const falla = await conRevision(neg(6), { vigente: async () => { throw new Error('base'); } });
  assert.deepEqual(paraNegocio(falla).map((o) => o.i), [1, 2, 3, 4], 'si no se puede leer');
});

test('la revisión cuenta solo si es de la misma plantilla en el mismo número', () => {
  const n = neg(6);
  assert.deepEqual(aprobadasEn(n, { opciones: [{ numero: 5, letra: 'OTRA', ok: true }, { numero: 6, letra: letraDe(n, 6), ok: true }] }), [6]);
});

test('el editor del negocio ofrece las mismas que su página; el del equipo y el mínimo de 4 para mandar no cambian', async () => {
  const n = await conRevision(neg(6, [2]), { vigente: async () => rev(neg(6)) });
  assert.deepEqual(opcionesEditor(n, { negocio: true }).map((o) => [o.i, o.etq]), [[1, 'Opción 1'], [3, 'Opción 2'], [4, 'Opción 3'], [5, 'Opción 4'], [6, 'Opción 5']]);
  assert.match(paginaEditor(n, 6, { negocio: true }), /<option value="6" selected>Opción 5/);
  assert.deepEqual(opcionesEditor(n), opcionesEditor(neg(6, [2])));
  assert.deepEqual(paquete(n).map((o) => o.i), [1, 3, 4, 5]);
  assert.equal(faltanVisibles(neg(4)), null);
  assert.equal(faltanVisibles(neg(3)).ok, false);
});

test('la bitácora dice qué falta por aprobar y quién tiene menos de 6', async () => {
  const dicho = [];
  const r = await bitacoraNegocioVe({ negocios: [neg(6, [], { folio: 'aaaa' }), neg(5, [], { folio: 'bbbb' })], vigente: async (n) => (n.folio === 'aaaa' ? rev(n, [6]) : rev(n)), decir: (x) => dicho.push(x) });
  assert.deepEqual(r.faltan.map((f) => [f.folio, f.sin]), [['aaaa', [6]]]);
  assert.deepEqual(r.cortos.map((x) => x.folio), ['bbbb']);
  assert.ok(dicho.every((x) => x.startsWith('[negocio ve todas]')));
});
