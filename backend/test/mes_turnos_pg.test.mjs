// Los meses de los negocios que llegaron por el anuncio (31-dic-2026), con Postgres (PRUEBAS_PG_URL): un video a la vez mientras los demás se revisan, reinicio a medias, el freno de tres seguidas,
// reanudar, sus fotos nuevas, las primeras de a una y las dos rutas. La IA, el publicador y ffmpeg están simulados. Al final, que los demás meses sigan igual.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';

const PG = process.env.PRUEBAS_PG_URL;
test('Meses del anuncio', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('turnos');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  const edb = await import('../src/entrevista/db.js'); await edb.migrar(); await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  const G = await import('../src/mes/generar.js'), I = await import('../src/mes/index.js'), R = await import('../src/mes/ruta.js'), { PANTALLAS_V } = await import('../src/mes/pantallas.js');
  t.after(async () => { await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await G.migrar(); await q('ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS anuncio_en timestamptz');
  let s = 0; const negocio = async (anuncio = true) => { s++; return (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token, anuncio_en) VALUES ($1,$2,'cafeteria','z',$3,$4,$5) RETURNING *`, [`p${s}`, `caf${s}aa`, `Café ${s}`, `tok${s}`, anuncio ? new Date() : null])).rows[0]; };
  const fila = async (id) => (await q('SELECT * FROM prospeccion.meses WHERE id=$1', [id])).rows[0], foto = (i, x = {}) => ({ id: String(i), url: `https://x.mx/${i}.jpg`, nombre: `platillo ${i}`, que: `plato ${i}`, ancho: 1080, alto: 1920, ...x });
  const abc = (k) => String.fromCharCode(97 + (k % 26)) + String.fromCharCode(97 + (Math.floor(k / 26) % 26)), espera = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
  /** Un negocio con su mes y todo simulado. x: lo que cambia en cada prueba */
  const mundo = (x = {}) => {
    const v = { pedidas: [], escritas: [], corregidas: [], aLaVez: 0, masALaVez: 0, revisando: 0, masRevisando: 0, encimadas: 0, manos: new Map(), k: 0 }, { cuantas = 14, ...mas } = x;
    const fotos = Array.from({ length: cuantas }, (_, i) => foto(i + 1));
    v.deps = {
      materialDe: async (n) => ({ folio: n.folio, nombre: n.nombre, giro: 'Cafetería', direccion: { ciudad: 'Mérida' }, whatsapp: '9990000000', redes: {}, logo: null, fotos: [...fotos, ...(v.nuevas || [])], productos: [], resenas: [], preguntas: [], publicaciones: [] }),
      catalogar: async (m) => m.fotos, ...APRUEBA, colores: async () => ['#1b2452', '#ffcc33'], escritos: async () => [], conIdeas: async () => false, prendido: async () => false, formulas: async () => [], acomodar: async (ps) => { for (const p of ps) p.pantallas = PANTALLAS_V; return []; },
      escribir: async (m, o) => { v.escritas.push(o); return { publicaciones: Array.from({ length: o.cuantas }, (_, j) => { const y = `tema ${abc(v.k)}`, van = o.suyas?.[j] || [0, 1, 2].map((d) => m.fotos[(v.k * 3 + d) % m.fotos.length].id); v.k++; return { angulo: ['producto', 'antojo', 'pregunta'][v.k % 3], tema: y, fuente: { cita: 'x' }, texto: `Texto de ${y}`, ...(m.ruta ? { ruta: m.ruta } : {}), escenas: van.map((id, d) => ({ foto: String(id), pantalla: `${y} ${d}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos ya.' } }; }) }; },
      corregir: async (p, m, o) => { v.corregidas.push({ n: p.n, ...o }); return { ...p, escenas: p.escenas.map((e, i) => (o.toca.todo || o.toca.escenas.includes(i) ? { ...e, pantalla: `${e.pantalla}!` } : e)) }; },
      pieza: async (n, ref) => { v.aLaVez++; v.masALaVez = Math.max(v.masALaVez, v.aLaVez); await espera(3); v.aLaVez--; v.pedidas.push(ref); return { url: `https://pub.mx/${ref}.mp4` }; },
      bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/x'], duracion: 14 }), oir: async () => 'uno dos tres uno dos tres uno dos tres Escríbenos ya.', guardarImagen: async () => 'https://x.mx/p.jpg',
      mirar: async (p) => { const y = v.manos.get(p.n) || 0; if (y) v.encimadas++; v.manos.set(p.n, y + 1); v.revisando++; v.masRevisando = Math.max(v.masRevisando, v.revisando); await espera(8); v.revisando--; v.manos.set(p.n, y); return { ok: true, motivos: [] }; }, ...mas,
    };
    return v;
  };
  const suMes = async (n, adelanto = 0) => (await G.encargarPrimero(n, { adelanto })).id, hacer = (id, v, o = {}) => G.preparar(id, { deps: v.deps, log: () => {}, ...o });

  await t.test('un video a la vez, y una revisión lenta no detiene a las que siguen', async () => {
    let soltar, van = 0; const lenta = new Promise((ok) => { soltar = ok; }), v = mundo({ revisarPieza: async (p) => { if (p.n === 1) { await lenta; van = v.pedidas.length; } return { aprobada: true, motivos: [] }; } }), id = await suMes(await negocio());
    const va = hacer(id, v); for (let i = 0; i < 400 && v.pedidas.length < 12; i++) await espera(10);
    assert.ok(v.pedidas.length >= 12, `con la primera todavía en revisión ya van ${v.pedidas.length}`); assert.equal((await fila(id)).publicaciones.find((p) => p.n === 1).estado, 'pendiente'); soltar(); const f = await va;
    assert.ok(van >= 12); assert.equal(f.estado, 'listo'); assert.equal(v.masALaVez, 1, 'video.timewins.ai hace uno a la vez'); assert.ok(v.masRevisando >= 1 && v.masRevisando <= G.A_LA_VEZ); assert.equal(v.encimadas, 0);
    assert.equal(v.pedidas.length, 30); const g = await fila(id); assert.ok(g.publicaciones.every((p) => p.estado === 'lista' && p.hecha_en && !p.en_revision && !p.va)); assert.deepEqual([g.ruta.cual, g.ruta.fase, g.ruta.buenas, g.detenido], ['fotos', 'todas', 14, null]);
  });
  await t.test('un reinicio a medias: la que estaba en revisión se retoma con su mismo video, sin pedirlo ni contarlo otra vez', async () => {
    const v = mundo(), id = await suMes(await negocio()); await hacer(id, v); const f = await fila(id), ps = f.publicaciones, p = ps[4], url = p.video; for (const k of ['video', 'imagen', 'hecha_en', 'oido']) delete p[k]; Object.assign(p, { estado: 'pendiente', intentos: 1, en_revision: { url, ref: 'r5' } }); p.revisor.pieza = false;
    await q(`UPDATE prospeccion.meses SET estado='videos', publicaciones=$2 WHERE id=$1`, [id, JSON.stringify(ps)]); v.pedidas.length = 0;
    await hacer(id, v); const r = (await fila(id)).publicaciones[4]; assert.deepEqual([v.pedidas.length, r.estado, r.video, r.intentos, r.en_revision], [0, 'lista', url, 1, undefined]);
  });
  await t.test('cada falla en su parte: la que falló se corrige mientras las demás avanzan, y nadie más la toca', async () => {
    let una = true; const v = mundo({ revisarPieza: async (p) => (p.n === 3 && una ? (una = false, { aprobada: false, motivos: ['gancho: genérico'] }) : { aprobada: true, motivos: [] }) }), id = await suMes(await negocio()); await hacer(id, v);
    const f = await fila(id), p = f.publicaciones.find((x) => x.n === 3); assert.deepEqual([f.estado, v.pedidas.length, v.corregidas.length, v.encimadas, p.intentos], ['listo', 31, 1, 0, 2]); assert.deepEqual(p.escenas.map((e) => /!$/.test(e.pantalla)), [true, false, false]);
    assert.ok(v.pedidas.findIndex((r) => r.includes('-03-') && /-v1-/.test(r)) < 29, 'la corregida pasa antes que las nuevas');
  });
  let parado, detenido;
  await t.test('tres seguidas que se apartan por la misma causa detienen ese mes; nadie lo vuelve a tomar', async () => {
    const v = mundo({ oir: async () => 'otra cosa que nadie escribió' }); parado = await negocio(); detenido = await suMes(parado); await hacer(detenido, v);
    const f = await fila(detenido), fuera = f.publicaciones.filter((p) => p.estado === 'apartada'); assert.equal(f.detenido.causa, 'voz'); assert.equal(f.detenido.dias.length, 3); assert.ok(f.detenido.detalle && f.detenido.en); assert.ok(fuera.length >= 3 && fuera.length <= 6); assert.ok(v.pedidas.length <= 20, `se pidieron ${v.pedidas.length} de 90 posibles`);
    assert.ok(fuera.every((p) => p.apartada.causa === 'voz' && p.intentos === 3)); assert.ok(f.publicaciones.some((p) => p.estado === 'pendiente')); assert.equal(f.calendario === null || f.listo_en === null, true);
    const x = v.pedidas.length; await hacer(detenido, v); assert.equal(v.pedidas.length, x); assert.notEqual((await I.siguiente({ enEspera: [] }))?.id, detenido);
  });
  await t.test('reanudar: sigue donde iba, con esas tres otra vez y la misma idea; las apartadas de antes ya no lo detienen', async () => {
    const antes = await fila(detenido), r = await G.reanudar(detenido); assert.deepEqual([r.ok, r.dias], [true, [...antes.detenido.dias].sort((a, b) => a - b)]);
    const f = await fila(detenido); assert.deepEqual([f.detenido, f.estado, f.error], [null, 'videos', null]); for (const n of r.dias) { const p = f.publicaciones.find((x) => x.n === n); assert.deepEqual([p.estado, p.tema, p.apartada], ['pendiente', antes.publicaciones.find((x) => x.n === n).tema, undefined]); }
    const v = mundo(); await hacer(detenido, v); const g = await fila(detenido); assert.equal(g.estado, 'listo'); assert.ok(g.publicaciones.filter((p) => p.estado === 'lista').length >= 27); assert.deepEqual(await G.reanudar(detenido), { ok: false, dias: [] });
  });
  await t.test('si fallan por causas distintas no se detiene: se apartan y salen las demás', async () => {
    const causas = { 1: 'legible: cortada', 2: 'voz: no se entiende', 3: 'cara: tapada', 4: 'legible: cortada' }, v = mundo({ revisarPieza: async (p) => (causas[p.n] ? { aprobada: false, motivos: [causas[p.n]] } : { aprobada: true, motivos: [] }) }), id = await suMes(await negocio()); await hacer(id, v);
    const f = await fila(id); assert.equal(f.detenido, null); assert.equal(f.estado, 'listo'); assert.deepEqual(f.publicaciones.filter((p) => p.estado === 'apartada').map((p) => p.apartada.causa).sort(), ['cara', 'letras', 'letras', 'voz']); assert.match(f.error, /26 de 30/);
  });
  await t.test('también en los guiones: el freno se ve de cuatro en cuatro, no después de gastar en los treinta', async () => {
    let veces = 0; const v = mundo({ revisarGuion: async () => { veces++; return { aprobada: false, motivos: ['cierre: no pide nada'] }; } }), id = await suMes(await negocio()); await hacer(id, v);
    const f = await fila(id); assert.equal(f.detenido.causa, 'cierre'); assert.equal(v.pedidas.length, 0); assert.ok(veces <= 12, `${veces} revisiones`);
  });
  await t.test('el tope cuenta lo que va en camino: con otras en el aire no se empieza una que no cabe, y no se queda atorado', async () => {
    let conAlgo = 0; const v = mundo(), id = await suMes(await negocio()), tope = 0.5; const r = await hacer(id, v, { frenar: (g) => { if (g.otros > 0) conAlgo++; return v.pedidas.length * 0.05 + (g.otros || 0) > tope ? 'pasó de su tope de 0.5 USD' : null; } });
    assert.ok(conAlgo > 0); assert.match(r.error, /pasó de su tope/); assert.ok(v.pedidas.length * 0.05 <= tope + 0.0501, `${v.pedidas.length} videos`); assert.ok((await fila(id)).publicaciones.every((p) => ['lista', 'pendiente'].includes(p.estado) && !p.en_revision), 'lo que ya se pagó se terminó de revisar');
  });
  await t.test('con adelanto de una: se hace solo la mejor posible y se suelta en cuanto pasa; si no pasa se aparta y se escribe otra, que es la que ve', async () => {
    const n = await negocio(), id = await suMes(n, 1), v = mundo(); let f = await hacer(id, v); assert.deepEqual([f.estado, f.publicaciones.length, v.pedidas.length, f.publicaciones[0].primera], ['adelanto', 1, 1, true]); assert.equal((await fila(id)).ruta.fase, 'primeras');
    assert.equal(await G.soltar(id), true); await hacer(id, v); f = await fila(id); assert.equal(f.estado, 'listo'); assert.equal(f.publicaciones.length, 30); assert.deepEqual([f.publicaciones[0].tema, f.publicaciones[0].n, f.publicaciones[0].dia], ['tema aa', 1, 1]); assert.equal(f.ruta.fase, 'todas');
    const o = await negocio(), x = await suMes(o, 1), w = mundo({ revisarPieza: async (p) => (p.tema === 'tema aa' ? { aprobada: false, motivos: ['legible: cortada'] } : { aprobada: true, motivos: [] }) }); await hacer(x, w); f = await fila(x);
    assert.equal(f.estado, 'adelanto'); assert.deepEqual(f.publicaciones.map((p) => [p.n, p.estado]), [[1, 'apartada'], [2, 'lista']]); assert.match(w.escritas.at(-1).nota, /tema aa/); await G.soltar(x); await hacer(x, w); f = await fila(x); assert.equal(f.publicaciones.filter((p) => p.estado === 'lista').length, 30, 'la apartada no le quita lugar a ninguna'); assert.equal(f.error, null);
  });
  await t.test('con pocas fotos: ruta de texto animado, sin la misma foto en publicaciones seguidas', async () => {
    const v = mundo({ cuantas: 4 }), id = await suMes(await negocio()); await hacer(id, v); const f = await fila(id); assert.deepEqual([f.ruta.cual, f.ruta.buenas, f.ruta.minimo, f.estado], ['graficos', 4, R.MIN_BUENAS, 'listo']); assert.ok(f.publicaciones.every((p) => /^graf_/.test(p.formato)));
    const ult = new Map(); for (const p of f.publicaciones.filter((y) => y.detalle)) { const id2 = p.escenas[0].foto; if (ult.has(id2)) assert.ok(p.n - ult.get(id2) >= R.DISTANCIA); ult.set(id2, p.n); } assert.ok(f.publicaciones.every((p) => p.detalle), 'ninguna sin foto (2-ene-2027)');
  });
  await t.test('la imagen fija va antes del video: acomoda lo cortado sin volver a revisar el guion, y si nombra algo que no se ve corrige esa frase una vez', async () => {
    const V = await import('../src/mes/vista.js'), orden = [], v = mundo(); let guiones = 0; const pieza = v.deps.pieza, base2 = v.deps.materialDe;
    v.deps.revisarGuion = async () => { guiones++; return { aprobada: true, motivos: [] }; }; v.deps.pieza = async (n, ref, x) => { orden.push(['video', Number(ref.slice(8, 10)), JSON.stringify(x)]); return pieza(n, ref, x); };
    v.deps.materialDe = async (n) => { const m = await base2(n); Object.assign(m.fotos[0], { entera: { url: 'https://x.mx/entera.jpg', ancho: 3000, alto: 3000 }, corte: { izq: 0, der: 0.56 }, sujeto: { izq: 0.5, der: 0.95, arriba: 0.4, abajo: 0.8 } }); return m; };
    v.deps.previa = async (p, m, o) => { orden.push(['fija', p.n]); const r = await V.previa(p, m, { ...o, como: 'sin_ia', recortar: async (f, w) => ({ url: 'https://x.mx/recortada.jpg', ...w }) }); return p.n === 5 && p.escenas[1].pantalla.slice(-1) !== '!' ? { hizo: [], falla: { escena: 1, nombra: 'mole', detalle: 'nombra mole y se ve otra cosa' } } : r; };
    const id = await suMes(await negocio()); await hacer(id, v); const f = await fila(id); assert.equal(f.estado, 'listo'); assert.equal(v.pedidas.length, 30, 'ningún video se hizo dos veces');
    for (const p of f.publicaciones) assert.ok(orden.findIndex((x) => x[0] === 'fija' && x[1] === p.n) < orden.findIndex((x) => x[0] === 'video' && x[1] === p.n), `${p.n}`);
    const cortadas = f.publicaciones.filter((p) => p.escenas.some((e) => e.foto === '1')); assert.ok(cortadas.length > 3); for (const p of cortadas) assert.match(orden.find((x) => x[0] === 'video' && x[1] === p.n)[2], /recortada\.jpg/); assert.equal(guiones, 31, 'acomodar la foto no vuelve a pagar la revisión del guion; corregir la frase sí');
    assert.deepEqual(v.corregidas.map((c) => [c.n, c.toca.escenas]), [[5, [1]]]); assert.equal(f.publicaciones.find((p) => p.n === 5).estado, 'lista');
  });
  // Sus fotos ya no caben en el adelanto: la producción está soltada.
  const conEntrevista = async () => { const n = await negocio(), e = (await edb.q(`INSERT INTO entrevistas DEFAULT VALUES RETURNING id`).catch(async () => (await edb.q(`SELECT gen_random_uuid() AS id`)))).rows[0]; await q('UPDATE prospeccion.negocios SET entrevista_id=$2 WHERE id=$1', [n.id, e.id]); return { ...n, entrevista_id: e.id }; };
  await t.test('fotos nuevas con el mes a medias: entran en tres sin video, se escriben a partir de ellas y lo hecho no se toca', async () => {
    const n = await conEntrevista(), id = await suMes(n), v = mundo(); let k = 0; await hacer(id, v, { frenar: () => (v.pedidas.length >= 8 ? 'pausa' : null) }); const antes = await fila(id), hechas = antes.publicaciones.filter((p) => p.estado === 'lista'); assert.ok(hechas.length >= 6 && hechas.length <= 9);
    const url = 'https://x.mx/nueva.jpg', edbFalso = { l: [], assetsDe: async () => edbFalso.l, insertarAsset: async (_, a) => { const y = { id: 900 + ++k, ...a }; edbFalso.l.push(y); v.nuevas = [foto(y.id, { url, nombre: 'pan de elote', origen: 'dueno' })]; return y; }, q: async () => ({ rows: [] }) };
    const deps = { ...v.deps, edb: edbFalso, analizar: async () => ({ huella: 'h' }), misma: () => false, frenar: null }, r = await G.conFotosNuevas(n.id, [url], { deps, log: () => {} }); assert.equal(r.ok, true); assert.equal(r.dias.length, 3); assert.ok(r.dias.every((d) => !hechas.some((p) => p.n === d)));
    for (let i = 1; i < 3; i++) assert.ok(r.dias[i] - r.dias[i - 1] >= R.DISTANCIA); v.escritas.length = 0; await hacer(id, v); const f = await fila(id); assert.equal(f.estado, 'listo'); assert.ok(f.fotos.some((x) => x.id === '901')); assert.equal(v.escritas.length, 1); assert.deepEqual(v.escritas[0].suyas.map((l) => l[0]), ['901', '901', '901']);
    assert.deepEqual(f.publicaciones.filter((p) => p.escenas.some((e) => e.foto === '901')).map((p) => p.n), r.dias); for (const p of hechas) assert.deepEqual(f.publicaciones.find((y) => y.n === p.n), p, 'lo hecho no se toca'); assert.ok(f.publicaciones.every((p) => !p.por_fotos && !p.con_foto));
    assert.deepEqual(await G.conFotosNuevas(n.id, [url], { deps, log: () => {} }), { ok: false, dias: [] }, 'el mes ya terminó');
  });
  await t.test('fotos nuevas mientras se está haciendo, y si la reescritura no sale se queda el guion que tenía', async () => {
    const n = await conEntrevista(), id = await suMes(n), url = 'https://x.mx/n2.jpg', l = []; let k = 950, dias = null, llego = false; const v = mundo(), base2 = v.deps.pieza, escribe = v.deps.escribir;
    const edbFalso = { assetsDe: async () => l, insertarAsset: async (_, a) => { const y = { id: ++k, ...a }; l.push(y); v.nuevas = [foto(y.id, { url, nombre: 'mollete', origen: 'dueno' })]; }, q: async () => ({ rows: [] }) };
    v.deps.pieza = async (...a) => { if (v.pedidas.length === 4 && !llego) { llego = true; dias = (await G.conFotosNuevas(n.id, [url], { deps: { ...v.deps, edb: edbFalso, analizar: async () => ({}), misma: () => false, frenar: null }, log: () => {} })).dias; } return base2(...a); }; v.deps.escribir = async (m, o) => (o.suyas ? { publicaciones: (await escribe(m, o)).publicaciones.slice(0, 2) } : escribe(m, o));
    await hacer(id, v); const f = await fila(id); assert.equal(f.estado, 'listo'); assert.equal(dias.length, 3); assert.equal(f.publicaciones.filter((p) => p.escenas.some((e) => e.foto === '951')).length, 2); assert.equal(f.publicaciones.filter((p) => p.estado === 'lista').length, 30); assert.ok(dias.includes(f.publicaciones.find((p) => p.escenas.some((e) => e.foto === '951')).n));
  });
  await t.test('con pocas fotos, la nueva entra como detalle en tres y no se escribe nada otra vez; no se cambian más de las que alcanza', async () => {
    const n = await conEntrevista(), id = await suMes(n), v = mundo({ cuantas: 3 }), l = []; await hacer(id, v, { solo: 'guiones' }); v.escritas.length = 0; const url = 'https://x.mx/n3.jpg', edbFalso = { assetsDe: async () => l, insertarAsset: async (_, a) => { l.push({ id: 970, ...a }); v.nuevas = [foto(970, { url, origen: 'dueno' })]; }, q: async () => ({ rows: [] }) }, deps = { ...v.deps, edb: edbFalso, analizar: async () => ({}), misma: () => false };
    const textos = (await fila(id)).publicaciones.map((p) => p.texto), r = await G.conFotosNuevas(n.id, [url], { deps: { ...deps, frenar: null }, log: () => {} }); assert.equal(r.dias.length, 3); const f = await fila(id); assert.deepEqual(f.publicaciones.map((p) => p.texto), textos); assert.deepEqual(f.publicaciones.filter((p) => p.detalle && p.escenas[0].foto === '970').map((p) => p.n), r.dias); assert.equal(v.escritas.length, 0);
    const x = await conEntrevista(), y = await suMes(x), w = mundo(), l2 = []; await hacer(y, w, { solo: 'guiones' }); const e2 = { ...edbFalso, assetsDe: async () => l2, insertarAsset: async (_, a) => { l2.push({ id: 980, ...a }); w.nuevas = [foto(980, { url, origen: 'dueno' })]; } }, falta = 30 * 0.035;
    assert.equal((await G.conFotosNuevas(x.id, [url], { deps: { ...w.deps, edb: e2, analizar: async () => ({}), misma: () => false, frenar: (g) => (g.otros > falta + 0.02 ? 'tope' : null) }, log: () => {} })).dias.length, 1, 'solo alcanza para una');
  });
  await t.test('los meses que no son del anuncio siguen igual: tres a la vez, sin ruta, sin freno, y si fallan se apartan sin detener nada', async () => {
    const v = mundo({ cuantas: 4, revisarPieza: async (p) => ([1, 2, 3, 4].includes(p.n) ? { aprobada: false, motivos: ['legible: cortada'] } : { aprobada: true, motivos: [] }) }), n = await negocio(false), id = await suMes(n); await hacer(id, v); const f = await fila(id);
    assert.equal(f.estado, 'listo'); assert.deepEqual([f.ruta, f.detenido, v.masALaVez], [null, null, 3]); assert.ok(f.publicaciones.every((p) => !p.ruta && p.detalle === undefined && !p.vista && !/^graf_/.test(p.formato))); assert.equal(f.publicaciones.filter((p) => p.estado === 'apartada').length, 4); assert.equal((await G.conFotosNuevas(n.id, ['x'], { deps: v.deps })).ok, false);
    const ag = await negocio(); await q(`UPDATE prospeccion.negocios SET agencia='{"id":1}' WHERE id=$1`, [ag.id]); const w = mundo({ cuantas: 4 }), y = await suMes(ag); await hacer(y, w); const g = await fila(y); assert.deepEqual([g.ruta, w.masALaVez, g.estado], [null, 3, 'listo'], 'los de una agencia también llevan anuncio_en');
  });
});
