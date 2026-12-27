import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/prospectos/reglas_candidatas.js';

// Base falsa: solo lo que usan clasificar, agrupar, listar y decidir.
function baseFalsa(pedidos) {
  const reglas = [];
  const q = async (sql, p = []) => {
    if (/^\s*(CREATE|ALTER)|CREATE INDEX/.test(sql)) return { rows: [] };
    if (/FROM prospeccion\.pedidos_operadora\s+WHERE estado = 'nuevo'/.test(sql)) return { rows: pedidos.filter((x) => x.estado === 'nuevo' && x.canal !== 'prueba') };
    if (/SET categoria = \$2, clasificacion = \$3, estado = 'clasificado'/.test(sql)) { Object.assign(pedidos.find((x) => x.id === p[0]), { categoria: p[1], clasificacion: p[2], estado: 'clasificado' }); return { rows: [] }; }
    if (/WHERE estado = 'clasificado' AND categoria IN/.test(sql)) return { rows: pedidos.filter((x) => x.estado === 'clasificado' && ['diseno_general', 'falla_generador'].includes(x.categoria)) };
    if (/SELECT id, clave, regla, estado, pedidos FROM prospeccion\.reglas_candidatas/.test(sql)) return { rows: reglas.map((r) => ({ ...r })) };
    if (/count\(DISTINCT coalesce/.test(sql)) {
      const fs = pedidos.filter((x) => p[0].includes(x.id));
      return { rows: [{ negocios: new Set(fs.map((x) => x.negocio_id)).size, giros: [...new Set(fs.map((x) => x.giro))], letras: [...new Set(fs.map((x) => x.letra))] }] };
    }
    if (/INSERT INTO prospeccion\.reglas_candidatas/.test(sql)) {
      const [clave, regla, alcance, por_que, ids, negocios, giros, letras, estado] = p;
      let r = reglas.find((x) => x.clave === clave);
      if (r) Object.assign(r, { pedidos: ids, negocios, giros, letras, estado }, ['aprobada', 'rechazada', 'aplicada'].includes(r.estado) ? {} : { regla, alcance, por_que });
      else reglas.push(r = { id: reglas.length + 1, clave, regla, alcance, por_que, pedidos: ids, negocios, giros, letras, estado });
      return { rows: [{ id: r.id }] };
    }
    if (/SET estado = 'agrupado', regla = \$2/.test(sql)) { for (const x of pedidos) if (p[0].includes(x.id)) Object.assign(x, { estado: 'agrupado', regla: p[1] }); return { rows: [] }; }
    if (/SET estado = 'sin_grupo'/.test(sql)) { for (const x of pedidos) if (p[0].includes(x.id)) x.estado = 'sin_grupo'; return { rows: [] }; }
    if (/UPDATE prospeccion\.reglas_candidatas SET estado = \$2/.test(sql)) {
      const r = reglas.find((x) => x.id === p[0]);
      if (!r) return { rows: [] };
      Object.assign(r, { estado: p[1], nota: p[2] ?? r.nota });
      return { rows: [{ id: r.id, clave: r.clave, estado: r.estado }] };
    }
    throw new Error(`SQL no esperado: ${sql.slice(0, 80)}`);
  };
  return { q, reglas, pedidos };
}

const pedido = (id, negocio_id, giro, letra, texto) => ({ id, negocio_id, folio: `f${negocio_id}`, giro, letra, plantilla: 'X', canal: 'chat', resultado: 'aplicado', pedido: texto, resumen: null, estado: 'nuevo' });

test('clasifica, agrupa y solo propone lo que se repite en negocios distintos', async () => {
  const db = baseFalsa([
    pedido(1, 10, 'restaurante', 'AG', 'El botón de whatsapp tapa el texto del pie en el celular'),
    pedido(2, 11, 'dentista', 'BC', 'en celular el botón verde se encima con el pie'),
    pedido(3, 12, 'taller', 'AG', 'cambia el teléfono a 222 111 2233'),
    pedido(4, 13, 'estética', 'BC', 'el título de la portada se ve en inglés'),
    { ...pedido(5, 14, 'x', 'AG', 'prueba'), canal: 'prueba' },
  ]);
  const llamadas = [];
  const pedir = async ({ contenido, schema }) => {
    llamadas.push(contenido);
    if (schema.properties.pedidos) return { pedidos: [
      { id: 1, categoria: 'diseno_general', problema: 'El botón de WhatsApp tapa el pie en celular' },
      { id: 2, categoria: 'diseno_general', problema: 'El botón de WhatsApp se encima con el pie en celular' },
      { id: 3, categoria: 'detalle_negocio', problema: 'Cambiar teléfono' },
      { id: 4, categoria: 'falla_generador', problema: 'Título en inglés' },
      { id: 99, categoria: 'diseno_general', problema: 'no existe' },
    ] };
    return { grupos: [
      { clave: 'WhatsApp tapa pie celular', regla: 'Dejar espacio abajo del pie para el botón flotante de WhatsApp en celular.', alcance: 'ambos', por_que: 'Pasó en dos negocios con plantillas distintas.', ids: [1, 2] },
      { clave: 'titulo-en-ingles', regla: 'Ningún texto visible en inglés.', alcance: 'revision', por_que: 'Un solo caso por ahora.', ids: [4, 1] },
    ] };
  };
  const r = await R.evaluar({ q: db.q, pedir });
  assert.deepEqual(r, { ok: true, clasificados: 4, candidatas: 2, propuestas: 1 });
  assert.ok(!llamadas[0].includes('prueba'), 'las filas de prueba no se mandan');
  const [wa, ing] = db.reglas;
  assert.equal(wa.clave, 'whatsapp-tapa-pie-celular');
  assert.equal(wa.estado, 'propuesta');
  assert.equal(wa.negocios, 2);
  assert.deepEqual(wa.letras.sort(), ['AG', 'BC']);
  assert.equal(ing.estado, 'observando', 'un solo negocio queda en observación');
  assert.deepEqual(ing.pedidos, [4], 'un pedido va a lo más en un grupo');
  assert.equal(db.pedidos.find((x) => x.id === 3).estado, 'clasificado', 'el detalle del negocio no se agrupa');
});

test('una decisión de Sebastián no se pisa y un caso nuevo suma a la candidata', async () => {
  const db = baseFalsa([pedido(1, 10, 'restaurante', 'AG', 'título en inglés')]);
  const pedir1 = async ({ schema }) => schema.properties.pedidos
    ? { pedidos: [{ id: 1, categoria: 'falla_generador', problema: 'Título en inglés' }] }
    : { grupos: [{ clave: 'titulo-en-ingles', regla: 'Ningún texto en inglés.', alcance: 'revision', por_que: 'x', ids: [1] }] };
  await R.evaluar({ q: db.q, pedir: pedir1 });
  assert.equal(db.reglas[0].estado, 'observando');
  assert.deepEqual(await R.decidirRegla(1, { estado: 'rechazada', nota: 'lo veo después' }, { q: db.q }), { ok: true, id: 1, clave: 'titulo-en-ingles', estado: 'rechazada' });
  db.pedidos.push(pedido(2, 11, 'dentista', 'BC', 'otra vez en inglés'));
  const pedir2 = async ({ schema }) => schema.properties.pedidos
    ? { pedidos: [{ id: 2, categoria: 'falla_generador', problema: 'Texto en inglés' }] }
    : { grupos: [{ clave: 'titulo-en-ingles', regla: 'Otra redacción', alcance: 'generador', por_que: 'y', ids: [2] }] };
  await R.evaluar({ q: db.q, pedir: pedir2 });
  const c = db.reglas[0];
  assert.equal(c.estado, 'rechazada');
  assert.equal(c.regla, 'Ningún texto en inglés.');
  assert.deepEqual(c.pedidos, [1, 2]);
  assert.equal(c.negocios, 2);
});

test('lee la respuesta como la da pedirJSON ({data}) y no toca las reglas del botón', async () => {
  const db = baseFalsa([pedido(1, 10, 'x', 'AG', 'a'), pedido(2, 11, 'y', 'AG', 'b')]);
  db.reglas.push({ id: 1, clave: 'pedido-9', regla: 'ya activa', estado: 'aplicada', pedidos: [9] });
  let visto = '';
  const pedir = async ({ contenido, schema }) => (schema.properties.pedidos ? { data: { pedidos: [1, 2].map((id) => ({ id, categoria: 'diseno_general', problema: 'p' })) }, usage: {} }
    : (visto = contenido, { data: { grupos: [{ clave: 'pedido-9', regla: 'pisar', alcance: 'ambos', por_que: '', ids: [1] }, { clave: 'nueva', regla: 'regla nueva', alcance: 'ambos', por_que: '', ids: [1, 2] }] } }));
  assert.deepEqual(await R.evaluar({ q: db.q, pedir }), { ok: true, clasificados: 2, candidatas: 1, propuestas: 1 });
  assert.match(visto, /ya están activas[^]*ya activa/);
  assert.equal(db.reglas[0].regla, 'ya activa');
});

test('decidir solo acepta estados válidos', async () => {
  const db = baseFalsa([]);
  assert.equal((await R.decidirRegla(1, { estado: 'aplicada' }, { q: db.q })).ok, false);
  assert.equal((await R.decidirRegla(7, { estado: 'aprobada' }, { q: db.q })).motivo, 'no existe');
});

test('lineaPedido no trae datos de más y las reglas vigentes viajan en el prompt', () => {
  const l = R.lineaPedido({ id: 3, giro: 'taller', letra: 'AG', plantilla: 'Motor', resultado: 'aplicado', pedido: 'x'.repeat(900), resumen: 'hecho' });
  assert.ok(l.startsWith('#3 [giro: taller · plantilla AG "Motor" · aplicado]'));
  assert.ok(l.length < 800);
  assert.ok(R.REGLAS_VIGENTES.some((r) => /un solo renglón/.test(r)));
});
