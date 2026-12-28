// El mes completo con el revisor de por medio (PRUEBAS_PG_URL): lo que rechaza se hace otra vez con su motivo, y lo que no aprueba nunca
// llega al calendario. El revisor es el de verdad (revisor.js); la IA que le contesta, el publicador y ffmpeg están simulados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('Mes con revisor', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('revisor');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar(); await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  const G = await import('../src/mes/generar.js'), I = await import('../src/mes/index.js'), C = await import('../src/calendario/index.js'), R = await import('../src/mes/revision.js'), V = await import('../src/mes/revisor.js'), { PANTALLAS_V } = await import('../src/mes/pantallas.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'revpg-')), cuadro = path.join(dir, 'c.jpg'); await fs.writeFile(cuadro, 'x');
  t.after(async () => { await pool.end(); await fs.rm(dir, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });
  await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token) VALUES ('p1','aaaa11','restaurante','z','Burger Sol','tok1'), ('p2','bbbb11','restaurante','z','Fonda','tok2'), ('p3','cccc11','restaurante','z','Pizza','tok3')`);
  const fotos = Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, que: `foto ${i + 1}`, nombre: '' }));
  const tema = (k) => String.fromCharCode(97 + (k % 26)) + String.fromCharCode(97 + Math.floor(k / 26));
  let k = 0, notas = [], piezas = [], juicio = () => ({}), muda = false;
  /** La IA del revisor: contesta cada criterio según `juicio(texto, cuál)`. */
  const ia = async (o) => {
    if (muda) throw new Error('la pasarela no contesta');
    const claves = o.schema.properties.revision.items.properties.criterio?.enum, texto = typeof o.contenido === 'string' ? o.contenido : o.contenido.at(-1).text;
    if (!claves) return { data: { revision: [1, 2, 3].map((numero) => ({ numero, lee: 'x', cierta: true })) } };
    const mal = juicio(texto, claves.includes('foto') ? 'pieza' : 'guion');
    return { data: { revision: claves.map((c) => (mal[c] ? { criterio: c, cumple: false, cita: '', falla: mal[c] } : { criterio: c, cumple: true })) } };
  };
  const deps = {
    materialDe: async (n) => ({ folio: n.folio, nombre: n.nombre, giro: 'hamburguesas', direccion: { ciudad: 'Mérida' }, whatsapp: '9991234567', redes: {}, logo: null, fotos: [...fotos], productos: [], resenas: [], preguntas: [], publicaciones: [] }),
    catalogar: async (m) => m.fotos, colores: async () => ['#1b2452', '#ffcc33'], escritos: async () => [], acomodar: async (ps) => { for (const p of ps) p.pantallas = PANTALLAS_V; return []; },
    escribir: async (m, { cuantas, nota, texto }) => { if (nota) notas.push(nota); return { publicaciones: Array.from({ length: cuantas }, () => { const x = `tema-${tema(k++)}`; return { angulo: ['producto', 'antojo', 'pregunta'][k % 3], tema: x, fuente: { cita: 'x' }, texto: texto || `Texto de ${x}`,
      escenas: [0, 1, 2, 3].map((j) => ({ foto: String(((k + j) % 8) + 1), pantalla: `${x} ${j}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos ya.' } }; }) }; },
    pieza: async (n, ref, p) => { piezas.push({ ref, p: JSON.stringify(p) }); return { url: `https://pub.mx/${ref}.mp4`, duracion: 14 }; }, bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: [cuadro, cuadro], duracion: 14 }),
    mirar: async () => ({ ok: true, motivos: [] }), oir: async () => 'uno dos tres uno dos tres uno dos tres uno dos tres Escríbenos ya.', guardarImagen: async () => 'https://x.mx/portada.jpg',
    revisarGuion: (p, m, o) => V.revisarGuion(p, m, { ...o, pedir: ia, log: () => {} }), revisarPieza: (p, c, m, o) => V.revisarPieza(p, c, m, { ...o, pedir: ia, log: () => {} }),
  };
  const fila = async (id) => (await q('SELECT * FROM prospeccion.meses WHERE id=$1', [id])).rows[0];
  const vencer = (id) => q(`UPDATE prospeccion.meses SET latido=now() - interval '11 minutes' WHERE id=$1`, [id]);
  await C.migrar();
  let id, malos;

  await t.test('si el revisor no contesta, nada pasa: ni videos ni adelanto; el mes espera y no gasta intentos', async () => {
    id = (await G.encargar(1, { mes: '2027-02', flotante: true })).id; muda = true;
    assert.match((await I.pasada({ deps })).pausa, /revisor sin respuesta/);
    const f = await fila(id); assert.equal(f.publicaciones.length, 30); assert.equal(piezas.length, 0); assert.deepEqual([f.estado, f.intentos, f.calendario], ['videos', 0, null]);
    assert.equal((await (await import('../src/entrevista/db.js')).q(`SELECT count(*)::int AS n FROM calendarios WHERE referencia LIKE 'prospecto:aaaa11:%'`)).rows[0].n, 0, 'nadie ve guiones que él no aprobó');
    assert.equal(await I.siguiente(), null, 'espera 10 minutos'); muda = false; await vencer(id);
  });
  await t.test('rechaza dos guiones y una pieza: se hacen otra vez con su motivo, y el calendario solo lleva lo aprobado', async () => {
    const f0 = await fila(id), t0 = f0.publicaciones.map((p) => p.tema); malos = [t0[2], t0[9]]; const pieza = t0[20]; let revisadas = 0;
    juicio = (x, cual) => { revisadas++; return cual === 'guion' && malos.some((y) => x.includes(`${y}\n`)) ? { gancho: 'serviría para cualquier negocio' } : cual === 'pieza' && x.includes(`Texto de ${pieza}`) ? { foto: 'nombra tacos y se ve una pizza' } : {}; };
    const r = await I.pasada({ deps }); assert.equal(r.estado, 'listo');
    const f = await fila(id), c = await C.leer(f.calendario), textos = c.publicaciones.map((p) => p.texto);
    assert.equal(c.publicaciones.length, 30); for (const y of [...malos, pieza]) assert.ok(!textos.includes(`Texto de ${y}`), `${y} no llegó`);
    assert.ok(!piezas.some((x) => malos.some((y) => x.p.includes(y))), 'un guion rechazado no llega a hacerse video');
    assert.equal(piezas.length, 31); assert.equal(notas.length, 3); assert.ok(notas.some((x) => /gancho: serviría/.test(x))); assert.ok(notas.some((x) => /foto: nombra tacos/.test(x))); assert.ok(notas.every((x) => /Su objetivo es: Que/.test(x)));
    assert.ok(f.publicaciones.every((p) => p.objetivo && p.revisor.guion && p.revisor.pieza && p.estado === 'lista')); assert.equal(revisadas, 30 + 3 + 31, 'cada guion y cada pieza, una vez');
    // La revisión de la operadora sigue igual, después de esta.
    assert.equal(f.revisado_en, null); assert.equal(R.visible({ prueba: false }, f), false); assert.equal(f.enviado_en, null);
  });
  await t.test('un mes ya terminado no se vuelve a revisar ni se toca', async () => {
    const antes = JSON.stringify((await fila(id)).publicaciones); piezas = []; juicio = () => ({ cuida: 'todo mal' });
    assert.deepEqual(await I.pasada({ deps }), { nada: true }); assert.equal(JSON.stringify((await fila(id)).publicaciones), antes); assert.equal(piezas.length, 0);
  });
  await t.test('"Modificar video": si el revisor no aprueba el nuevo, se queda el de antes con su aviso; si lo aprueba, el texto no cambia', async () => {
    const token = (await fila(id)).calendario, antes = (await C.leer(token)).publicaciones; notas = []; juicio = (x, cual) => (cual === 'guion' ? { cierre: 'no pide nada' } : {});
    await G.rehacer(await C.leer(token), 5, 'que salga la terraza'); assert.equal((await I.pasada({ deps })).estado, 'listo');
    assert.deepEqual((await C.leer(token)).publicaciones, antes); assert.match((await R.notas(await C.leer(token)))[5], /no salió el video nuevo/);
    assert.equal(notas.length, 3, 'el pedido y dos intentos más'); assert.ok(notas.every((x) => /que salga la terraza/.test(x)), 'no se olvida lo que pidió la operadora'); assert.match(notas[2], /cierre: no pide nada/);
    juicio = () => ({}); let una = true; juicio = (x, cual) => (cual === 'guion' && una ? (una = false, { cierre: 'no pide nada' }) : {});
    await G.rehacer(await C.leer(token), 5); assert.equal((await I.pasada({ deps })).estado, 'listo');
    const c = (await C.leer(token)).publicaciones, a = antes.find((p) => p.dia === 5), b = c.find((p) => p.dia === 5);
    assert.notEqual(b.video, a.video); assert.equal(b.texto, a.texto); assert.deepEqual(c.filter((p) => p.dia !== 5), antes.filter((p) => p.dia !== 5));
  });
  await t.test('la que no pasa en ningún intento no sale; si no pasa casi ninguna, el mes no se da por listo', async () => {
    const otro = (await G.encargar(2, { mes: '2027-02', flotante: true })).id; notas = []; let terca = null; piezas = [];
    juicio = (x, cual) => { terca ||= /esto: (\S+)|OBJETIVO DE ESTA PUBLICACIÓN: .*: (\S+)/.exec(x)?.slice(1).find(Boolean); return cual === 'guion' && (x.includes(terca) || /Texto de tema-/.test(x) && notas.length && x.includes(`tema-${tema(k - 1)}`)) ? { objetivo: 'no lo cumple' } : {}; };
    const r = await I.pasada({ deps }); assert.equal(r.estado, 'listo');
    const f = await fila(otro), mala = f.publicaciones.filter((p) => p.estado === 'fallo'); assert.equal(mala.length, 1); assert.equal(mala[0].video, undefined); assert.match(mala[0].motivo, /revisor no la aprobó \(guion, 3 de 3\)/);
    assert.equal((await C.leer(f.calendario)).publicaciones.length, 29); assert.match(f.error, /29 de 30/);
    juicio = (x, cual) => (cual === 'guion' ? { cuida: 'se burla del cliente' } : {}); piezas = [];
    const peor = (await G.encargar(3, { mes: '2027-02', flotante: true })).id; assert.equal((await I.pasada({ deps })).estado, 'error');
    const g = await fila(peor); assert.equal(piezas.length, 0); assert.equal(g.calendario, null); assert.match(g.error, /solo salieron 0/);
    // Al retomarlo se escriben otras: las rechazadas no se vuelven a proponer tal cual.
    const viejos = new Set(g.publicaciones.map((p) => p.texto)); juicio = () => ({}); await vencer(peor);
    assert.equal((await I.pasada({ deps })).estado, 'listo'); assert.ok((await fila(peor)).publicaciones.every((p) => !viejos.has(p.texto)));
  });
  await t.test('un mes a medias con videos de antes del revisor pasa por él, sin pagarlos otra vez si están bien', async () => {
    const x = (await fila(id)).publicaciones, viejas = x.map((p, i) => { const { revisor: _, objetivo: __, ...r } = p; return i < 16 ? r : { ...r, estado: 'pendiente', video: undefined, imagen: undefined, intentos: 0 }; });
    await q('DELETE FROM prospeccion.meses WHERE negocio_id=1'); const nuevo = (await G.encargar(1, { mes: '2027-03', flotante: true })).id;
    await q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='videos', guion_v=$3, fotos=$4, logo='' WHERE id=$1`, [nuevo, JSON.stringify(viejas), G.versionDe([]), JSON.stringify(fotos)]);
    piezas = []; const mala = viejas[3].texto; juicio = (y, cual) => (cual === 'pieza' && y.includes(mala) ? { publicable: 'nadie la publicaría' } : {});
    assert.equal((await I.pasada({ deps })).estado, 'listo'); const f = await fila(nuevo), c = await C.leer(f.calendario);
    assert.equal(c.publicaciones.length, 30); assert.ok(!c.publicaciones.some((p) => p.texto === mala)); assert.ok(f.publicaciones.every((p) => p.revisor?.pieza)); assert.equal(piezas.length, 31);
  });
});
