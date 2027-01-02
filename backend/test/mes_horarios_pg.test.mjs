// El día y la hora de punta a punta con Postgres (PRUEBAS_PG_URL): el negocio elige su página → fechas y horas → contrata → sus
// publicaciones de fecha local → aprueba → salen a su hora, una por día, todo el mes. La IA, los videos y las redes están simulados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';

const PG = process.env.PRUEBAS_PG_URL;
test('Día y hora por giro', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('horas');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`; process.env.URL_CLIENTES = 'https://websites.timewins.ai';
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, opcion_elegida int, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  const edb = await import('../src/entrevista/db.js'); await edb.migrar();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora(); await (await import('../src/prospectos/redes_enriquecer.js')).migrar(); await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  const V = await import('../src/mes/venta.js'), I = await import('../src/mes/index.js'), G = await import('../src/mes/generar.js'), F = await import('../src/mes/fechas.js'), Pub = await import('../src/mes/publicar.js'), C = await import('../src/calendario/index.js'), M = await import('../src/mes/fechas_mes.js'), A = await import('../src/prospectos/automaticos.js'), pdb = await import('../src/prospectos/db.js');
  await V.migrarVenta(); await (await import('../src/prospectos/bienvenida.js')).migrarBienvenida(); await (await import('../src/prospectos/suscripcion_prospecto.js')).migrarSuscripcion(); await C.migrar();
  const original = globalThis.fetch, salio = []; globalThis.fetch = async (u) => { salio.push(String(u?.url || u)); throw new Error('sin internet en la prueba'); };
  t.after(async () => { globalThis.fetch = original; await pool.end(); setTimeout(() => process.exit(), 300).unref(); });

  const ent = '22222222-2222-4222-8222-222222222222', NOCHE = `lunes: Cerrado; ${['martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'].map((d) => `${d}: 6:00–11:30 p.m.`).join('; ')}`;
  await edb.crear({ id: ent, usuario_id: 'biggy', canal: 'x' }); await edb.q('UPDATE entrevistas SET brief=$2 WHERE id=$1', [ent, JSON.stringify({ negocio: { giro_texto: 'Biggy Burguer' }, contacto: { horarios: NOCHE } })]);
  await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, tipo, token, entrevista_id) VALUES ('p1','bigg11','restaurante','z','Biggy Burguer','Restaurante','t1',$1), ('p2','viej22','restaurante','z','Fonda','Restaurante','t2',null)`, [ent]);
  const neg = (f) => pdb.porFolio(f), mes = async (f) => (await q('SELECT m.* FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE folio=$1 ORDER BY mes DESC', [f])).rows;
  const fotos = Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, que: `foto ${i + 1}`, nombre: '' })), pedidas = [], ANG = ['producto', 'ocasion', 'pregunta', 'resena', 'horario'];
  const deps = {
    materialDe: async (n) => ({ folio: n.folio, nombre: n.nombre, giro: 'hamburguesas', direccion: {}, whatsapp: '9991234567', redes: {}, logo: null, fotos: [...fotos], productos: [], resenas: [], preguntas: [], publicaciones: [] }), catalogar: async (m) => m.fotos, ...APRUEBA, colores: async () => ['#1b2452', '#ffcc33'],
    escribir: async (m, { cuantas, previas }) => { if (m.fecha_local) pedidas.push(m.fecha_local.clave); return { publicaciones: Array.from({ length: cuantas }, (_, i) => { const k = previas.length + i; return { angulo: m.fecha_local ? 'fecha_local' : ANG[k % 5], tema: `t${k}`, fuente: { cita: 'x' }, texto: m.fecha_local ? `Habla de ${m.fecha_local.nombre}` : `Texto ${k + 1}`,
      escenas: [0, 1, 2].map((j) => ({ foto: String(((k + j) % 8) + 1), pantalla: `P${k}${j}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos ya.' } }; }) }; },
    pieza: async (n, ref) => ({ url: `https://pub.mx/media/${ref}.mp4`, duracion: 14 }), bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/tmp/a.jpg'], duracion: 14 }), mirar: async () => ({ ok: true, motivos: [] }), guardarImagen: async () => 'https://x.mx/p.jpg', acomodar: async () => [], oir: async () => null,
  };
  const eligio = new Date('2026-12-28T18:00:00Z'); let token, n;

  await t.test('se hacen sin fechas y, al elegir su página, cada una recibe su día y su hora; su número no cambia', async () => {
    n = await neg('bigg11'); await G.encargar(n.id, { mes: '2027-01', flotante: true }); assert.equal((await I.pasada({ deps })).estado, 'listo');
    let [m] = await mes('bigg11'); token = m.calendario; const antes = await C.leer(token); assert.equal(antes.agenda, null); assert.deepEqual(antes.publicaciones.map((p) => p.dia), Array.from({ length: 30 }, (_, i) => i + 1));
    await F.alAceptar(n, { ahora: eligio });
    const c = await C.leer(token), h = Object.values(c.agenda); assert.equal(c.inicio, '2026-12-28'); assert.deepEqual(c.publicaciones, antes.publicaciones);
    assert.equal(new Set(h.map((x) => x.f)).size, 30); assert.ok(h.every((x) => x.h >= '17:00' && x.h <= '21:00'), 'abre a las 18:00'); assert.notDeepEqual(antes.publicaciones.map((p) => F.fechaDe(c, p.dia)), [...h.map((x) => x.f)].sort());
    await F.alAceptar(n, { ahora: new Date('2026-12-29T18:00:00Z') }); assert.equal(Object.values((await C.leer(token)).agenda).map((x) => x.f).sort()[0], '2026-12-29', 'cambió de página: se cuenta otra vez');
    await F.alAceptar(n, { ahora: eligio });
  });
  await t.test('un calendario que ya tenía fechas no se mueve, ni al rehacer un video', async () => {
    const x = await neg('viej22'); await G.encargarPrimero(x); await I.pasada({ deps }); const [m] = await mes('viej22');
    await q(`UPDATE prospeccion.meses SET inicio='2026-12-20' WHERE id=$1`, [m.id]); await edb.q(`UPDATE calendarios SET inicio='2026-12-20' WHERE token=$1`, [m.calendario]);
    await G.rehacer(await C.leer(m.calendario), 9); assert.equal((await I.pasada({ deps })).estado, 'listo');
    const c = await C.leer(m.calendario); assert.equal(c.agenda, null); assert.equal(F.fechaDe(c, 9), '2026-12-28'); assert.equal(F.horaDe(c, 9), '11:00');
  });
  const pagar = async () => { await q(`UPDATE prospeccion.negocios SET pago_estado='pagado', publicador_cliente_id='c1', redes_conectadas_en=now() WHERE folio='bigg11'`); await V.alPagar(await neg('bigg11'), { metadata: { plan: 'trimestre' } }, { ahora: new Date('2026-12-29T18:00:00Z') }); };
  await t.test('con el interruptor apagado, contratar no cambia ninguna publicación', async () => {
    const antes = (await mes('bigg11'))[0].publicaciones; assert.equal(await A.encendido('fechas_locales', { fresco: true }), false); await pagar(); const [m] = await mes('bigg11'); assert.deepEqual(m.publicaciones, antes); assert.equal(m.estado, 'listo');
  });
  await t.test('encendido: una habla del Mérida Fest en su día; mientras se hace se ve la de antes, y lo aprobado de la anterior no cuenta', async () => {
    const antes = await C.leer(token); await A.cambiar('fechas_locales', true); await pagar();
    const [m] = await mes('bigg11'), p = m.publicaciones.filter((x) => x.fecha_local); assert.equal(p.length, 1); assert.equal(p[0].fecha_local.clave, 'merida-fest-2027'); assert.equal(antes.agenda[p[0].dia].f, '2027-01-05'); assert.equal(m.estado, 'videos');
    assert.deepEqual((await C.leer(token)).publicaciones, antes.publicaciones); await C.decidir(token, { dia: p[0].dia, que: 'aprobar' });
    assert.equal((await I.pasada({ deps })).estado, 'listo'); assert.deepEqual(pedidas, ['merida-fest-2027']);
    const c = await C.leer(token), x = c.publicaciones.find((y) => y.dia === p[0].dia); assert.match(x.texto, /Mérida Fest/); assert.equal(x.vence, '2027-01-24'); assert.equal(c.decisiones[x.dia], undefined, 'se aprueba otra vez'); assert.deepEqual(c.agenda, antes.agenda);
    assert.deepEqual(c.publicaciones.filter((y) => y.dia !== x.dia), antes.publicaciones.filter((y) => y.dia !== x.dia)); await pagar(); assert.equal((await mes('bigg11'))[0].estado, 'listo', 'el mismo aviso de pago dos veces no repite');
  });
  await t.test('si no sale la nueva, se queda la de antes y sin fecha de fiesta', async () => {
    const [m] = await mes('bigg11'), guarda = structuredClone(m.publicaciones); for (const p of m.publicaciones) for (const k of ['fecha', 'vence', 'fecha_local']) delete p[k];
    await q('UPDATE prospeccion.meses SET publicaciones=$2 WHERE id=$1', [m.id, JSON.stringify(m.publicaciones)]); assert.equal((await M.sumarLocales(await neg('bigg11'), { ahora: new Date('2026-12-29T18:00:00Z') })).length, 1);
    await I.pasada({ deps: { ...deps, escribir: async () => ({ publicaciones: [] }) } }); const [d] = await mes('bigg11'); assert.equal(d.estado, 'listo'); assert.ok(d.publicaciones.every((p) => p.estado === 'lista' && !p.fecha_local && !p.vence && !p.estrena && !p.anterior));
    await q('UPDATE prospeccion.meses SET publicaciones=$2 WHERE id=$1', [m.id, JSON.stringify(guarda)]); await G.ponerCalendario({ ...m, publicaciones: guarda }, await neg('bigg11'), { logo: null });
  });
  await t.test('al contratar, la de una fiesta usa la idea especial de su giro; si con ella no sale, se escribe sin ella', async () => {
    const E = await import('../src/mes/estudio/index.js'); await E.migrar(); await A.cambiar('estudio_textos', true);
    await q(`INSERT INTO prospeccion.estudios (giro, ciudad, tipo, periodo, estado, hallazgos, formulas, listo_en) VALUES ('hamburgueseria','Mérida','mes','x','listo',$1,$2, now())`, [JSON.stringify([{ id: 'h1', texto: 'Feliz navidad 🎄' }]), JSON.stringify([{ id: 'ham-1', nombre: 'Para la ocasión', gancho: 'Abre diciendo que [una festividad] se vive aquí', pasos: ['Muestra', 'Invita'], angulos: ['ocasion'], evidencias: ['h1'], con_fotos: true }])]);
    const FIESTA = { clave: 'fiesta', nombre: 'Día de Prueba', ocasion: 'reyes', tipo: 'fija', desde: '2027-01-06', hasta: '2027-01-06', cuando: 'el 6 de enero', que: 'Se celebra.', antes: 2, para: ['hamburguesas'], confirmada: true };
    const [m] = await mes('bigg11'), guarda = structuredClone(m.publicaciones);
    for (const falla of [false, true]) {
      for (const p of m.publicaciones) for (const k of ['fecha', 'vence', 'fecha_local', 'formula']) delete p[k];
      await q('UPDATE prospeccion.meses SET publicaciones=$2 WHERE id=$1', [m.id, JSON.stringify(m.publicaciones)]); await G.ponerCalendario({ ...m }, await neg('bigg11'), { logo: null });
      assert.deepEqual(await M.sumarLocales(await neg('bigg11'), { ahora: new Date('2026-12-29T18:00:00Z'), fechas: [FIESTA] }), ['fiesta']);
      const ideas = []; assert.equal((await I.pasada({ deps: { ...deps, escribir: async (mm, o) => { ideas.push(mm.fecha_local?.idea?.id || null); return falla && mm.fecha_local?.idea ? { publicaciones: [] } : deps.escribir(mm, o); } } })).estado, 'listo');
      assert.deepEqual(ideas, falla ? ['ham-1', null] : ['ham-1']);
      const p = (await mes('bigg11'))[0].publicaciones.find((x) => x.fecha_local); assert.equal(p.estado, 'lista'); assert.match(p.texto, /Día de Prueba/); assert.equal(Boolean(p.fecha_local.idea), !falla);
      assert.equal((await C.leer(token)).agenda[p.dia].f, '2027-01-04'); assert.ok(!JSON.stringify((await C.leer(token)).publicaciones).includes('ham-1'), 'el negocio no ve de dónde salió');
    }
    await A.cambiar('estudio_textos', false); await q('UPDATE prospeccion.meses SET publicaciones=$2 WHERE id=$1', [m.id, JSON.stringify(guarda)]); await G.ponerCalendario({ ...m, publicaciones: guarda }, await neg('bigg11'), { logo: null });
  });
  await t.test('todo el mes, revisando cada 5 minutos: sale una por día, en su fecha y a su hora', async () => {
    await C.decidir(token, { dia: 'todas', que: 'aprobar' }); const pedir = async (r) => (r.endsWith('listar') ? { conexiones: [{ id: 'fb', red: 'facebook', estado: 'activa' }] } : { publicaciones: [{ id: 'p' }] });
    const c = await C.leer(token), salieron = []; assert.deepEqual(await Pub.pasadaPublicar({ ahora: new Date('2026-12-28T23:59:00Z'), prendido: async () => false, pedir }), []);
    for (let d = 0; d < 32; d++) for (let k = 6 * 60; k < 23 * 60; k += 5) { // desde las 6 de la mañana de Mérida
      const ahora = new Date(Date.parse('2026-12-28T06:00:00Z') + d * 864e5 + k * 6e4), f = F.fechaLocal(ahora), h = `${String(Math.floor(k / 60)).padStart(2, '0')}:${String(k % 60).padStart(2, '0')}`;
      if (k % 60 && !Object.values(c.agenda).some((x) => x.f === f && Math.abs(Date.parse(`${f}T${x.h}Z`) - Date.parse(`${f}T${h}Z`)) <= 6e5)) continue; // cerca de su hora, cada 5; el resto del día, cada hora
      for (const r of await Pub.pasadaPublicar({ ahora, prendido: async () => true, pedir, avisar: async () => {} })) salieron.push([r.dia, f, h]);
    }
    assert.equal(salieron.length, 30); for (const [dia, f, h] of salieron) assert.deepEqual([f, h], [c.agenda[dia].f, c.agenda[dia].h]);
  });
  await t.test('desde el segundo mes las de fecha se escriben con las demás, y su calendario nace con día y hora', async () => {
    pedidas.length = 0; await G.encargar(n.id, { mes: '2027-02', flotante: true, inicio: '2027-01-28' }); assert.equal((await I.pasada({ deps })).estado, 'listo');
    const [m] = await mes('bigg11'), c = await C.leer(m.calendario), loc = m.publicaciones.filter((p) => p.fecha_local); assert.equal(m.publicaciones.length, 30); assert.deepEqual(pedidas, ['amor-2027']);
    assert.equal(c.agenda[loc[0].dia].f, '2027-02-11'); assert.equal(c.publicaciones.find((p) => p.dia === loc[0].dia).vence, '2027-02-14'); assert.equal(new Set(Object.values(c.agenda).map((x) => x.f)).size, 30); assert.ok(Object.values(c.agenda).every((x) => x.h >= '17:00'));
  });
  await t.test('publicar tiene su propia ronda, que no espera a que termine un negocio y no se encima', async () => {
    let suelta; const lento = I.rondaPublicar({ prendido: () => new Promise((ok) => { suelta = ok; }), ahora: new Date('2027-01-28T18:00:00Z') }); await new Promise((ok) => setTimeout(ok, 50));
    assert.equal(await I.rondaPublicar({ prendido: async () => true, ahora: new Date('2027-01-28T18:00:00Z') }), null); suelta(false); assert.deepEqual(await lento, []);
  });
  await t.test('ajustar las horas de un giro desde la configuración', async () => {
    await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('horarios_giro', '{"hamburguesas":["20:00"]}')`); const a = await F.agendaPara(await neg('bigg11'), [{ dia: 1, angulo: 'producto', texto: 'x' }], '2027-01-28'); assert.ok(Object.values(a).every((x) => x.h === '20:00'));
    await q(`UPDATE prospeccion.config SET valor='no es json' WHERE clave='horarios_giro'`); assert.equal(Object.values(await F.agendaPara(await neg('bigg11'), [{ dia: 1 }], '2027-01-28')).length, 30);
  });
  await t.test('nada salió a internet', () => assert.deepEqual(salio, []));
});
