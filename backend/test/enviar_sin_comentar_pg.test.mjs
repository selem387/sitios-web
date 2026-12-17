// "Enviar sin comentar" de punta a punta con Postgres real (PRUEBAS_PG_URL; en CI hay uno). Archivo aparte y con imports
// dinámicos: la configuración de la base se lee al importar, así que primero van las variables de entorno.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

// De punta a punta con Postgres real: el chat de revisión recibe "Enviar sin comentar", la IA no interviene, el WhatsApp
// queda en la fila de salida (prospeccion.envios, pendiente) y el negocio pasa a whatsapp_pendiente; luego "Revisar otro
// prospecto" ya no lo bloquea.
const PG = process.env.PRUEBAS_PG_URL;
test('chat de revisión: "Enviar sin comentar" de punta a punta', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('sincomentar');
  process.env.DATABASE_URL = base.url;
  process.env.PROSPECCION_DATABASE_URL = base.url;
  process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default;
  const pool = new pg.Pool({ connectionString: base.url, max: 2 });
  const q = (s, p = []) => pool.query(s, p);
  await q(`CREATE SCHEMA prospeccion`);
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, folio text UNIQUE, nombre text, correo text, telefono text, giro text, estado text,
    revision_estado text, wa_texto text, calentamiento jsonb, baja boolean DEFAULT false, creado timestamptz DEFAULT now(), actualizado timestamptz DEFAULT now())`);
  await q(`CREATE TABLE prospeccion.envios (id serial PRIMARY KEY, negocio_id int, canal text, paso int, destino text, estado text, detalle jsonb,
    creado timestamptz DEFAULT now(), UNIQUE (negocio_id, canal, paso))`);
  const edb = await import('../src/entrevista/db.js');
  const { procesarOperadora } = await import('../src/prospectos/agente_operadora.js');
  const { BOTON_OTRO } = await import('../src/prospectos/revision_flujo.js');
  try {
    await edb.migrar();
    await (await import('../src/prospectos/operadora.js')).migrarOperadora();
    const envio = { tipo: 'plantilla', destino: '529991234567', wa_texto: 'Hola, equipo de Cafetería Impala…', detalle: { texto: 'Hola…', variables: { negocio: 'Cafetería Impala' } } };
    const n = (await q(`INSERT INTO prospeccion.negocios (folio, nombre, giro, revision_estado, calentamiento) VALUES ('nprsx9','Cafetería Impala','restaurante','en_revision',$1) RETURNING *`,
      [JSON.stringify({ estado: 'por_comentar', red: 'instagram', liga: 'https://www.instagram.com/p/x/', comentario: '¡Qué buena pinta!', referencia: 'su publicación de Instagram', envio })])).rows[0];
    const usuario = `prueba-op-${crypto.randomUUID().slice(0, 8)}`;
    await edb.q(`INSERT INTO entrevistas (id, usuario_id, canal, metadata, estado) VALUES ($1,$2,'chat',$3,'en_curso')`,
      [crypto.randomUUID(), usuario, JSON.stringify({ motor: 'operadora', prospecto: { negocio_id: n.id } })]);
    const llamadas = [];
    const deps = { llamar: async (x) => { llamadas.push(x); return { content: [{ type: 'text', text: 'Deja el comentario desde la cuenta de Intiviso y toca "Ya comenté".' }] }; },
      calentamientoDeps: { activo: () => true } };
    const r = await procesarOperadora({ usuario_id: usuario, texto: 'Enviar sin comentar', cuenta: { email: 'intiviso.lab@gmail.com' } }, deps);
    assert.equal(llamadas.length, 0, 'la IA no interviene');
    assert.equal(r.respuestas.length, 1);
    assert.match(r.respuestas[0], /Listo: el WhatsApp a Cafetería Impala va sin el comentario/);
    assert.deepEqual(r.botones, [BOTON_OTRO]);
    const fila = (await q(`SELECT destino, estado FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0`, [n.id])).rows;
    assert.deepEqual(fila, [{ destino: '529991234567', estado: 'pendiente' }]);
    const n2 = (await q(`SELECT revision_estado, calentamiento FROM prospeccion.negocios WHERE id=$1`, [n.id])).rows[0];
    assert.equal(n2.revision_estado, 'whatsapp_pendiente');
    assert.equal(n2.calentamiento.estado, 'omitido');
    // Tocarlo otra vez ya no hace nada raro: no hay comentario pendiente, va a la IA como cualquier mensaje.
    await procesarOperadora({ usuario_id: usuario, texto: 'Enviar sin comentar', cuenta: { email: 'intiviso.lab@gmail.com' } }, deps);
    assert.equal((await q(`SELECT count(*)::int AS c FROM prospeccion.envios WHERE negocio_id=$1`, [n.id])).rows[0].c, 1, 'no se duplica');
    const e = await edb.ultima(usuario);
    const hist = (await edb.ultimosMensajes(e.id, 20)).map((m) => m.contenido).join('\n');
    assert.match(hist, /va sin el comentario/);
  } finally {
    await pool.end();
  }
});
