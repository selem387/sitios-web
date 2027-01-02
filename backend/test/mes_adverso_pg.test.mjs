// Casos difíciles de los meses del anuncio (31-dic-2026, revisión independiente), con Postgres (PRUEBAS_PG_URL): el revisor o el publicador caídos con otras a medias, un reinicio en cualquier
// momento, el tope a media revisión con lo que cuesta cada cosa, lo que pide el dueño mientras una se corrige, y la ruta de pocas fotos de punta a punta. La IA y ffmpeg están simulados.
import test from 'node:test';
import assert from 'node:assert/strict';

const PG = process.env.PRUEBAS_PG_URL;
test('Meses del anuncio, casos difíciles', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('adverso');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar(); await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  const G = await import('../src/mes/generar.js'), V = await import('../src/mes/vista.js'), { PANTALLAS_V } = await import('../src/mes/pantallas.js'), { SIN_REVISOR } = await import('../src/mes/revisor.js');
  t.after(async () => { await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await G.migrar(); await q('ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS anuncio_en timestamptz');
  let s = 0; const negocio = async (nombre = null) => { s++; return (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token, anuncio_en) VALUES ($1,$2,'cafeteria','z',$3,$4,now()) RETURNING *`, [`p${s}`, `dif${s}aa`, nombre || `Café ${s}`, `tok${s}`])).rows[0]; };
  const fila = async (id) => (await q('SELECT * FROM prospeccion.meses WHERE id=$1', [id])).rows[0], espera = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
  const abc = (k) => String.fromCharCode(97 + (k % 26)) + String.fromCharCode(97 + (Math.floor(k / 26) % 26)), si = { aprobada: true, motivos: [] }, no = (...motivos) => ({ aprobada: false, motivos });
  /** Un negocio con todo simulado y lo que cuesta cada cosa (v.usd). x: lo que cambia en cada prueba */
  const mundo = (x = {}) => {
    const v = { pedidas: [], hechos: new Map(), escritas: [], corregidas: [], acomodadas: [], usd: 0, k: 0 }, { cuantas = 14, foto = () => ({}), ...mas } = x;
    const fotos = Array.from({ length: cuantas }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, nombre: `platillo ${abc(i)}`, que: `plato ${abc(i)}`, ancho: 1080, alto: 1920, ...foto(i) }));
    v.deps = {
      materialDe: async (n) => ({ folio: n.folio, nombre: n.nombre, giro: 'Cafetería', direccion: { ciudad: 'Mérida' }, whatsapp: '9990000000', redes: {}, logo: null, fotos: structuredClone(fotos), productos: [], resenas: [], preguntas: [], publicaciones: [] }),
      catalogar: async (m) => m.fotos, revisarGuion: async () => si, revisarPieza: async () => si, colores: async () => ['#1b2452', '#ffcc33'], escritos: async () => [], conIdeas: async () => false, prendido: async () => false, formulas: async () => [],
      acomodar: async (ps) => { v.acomodadas.push(...ps.map((p) => p.n)); for (const p of ps) p.pantallas = PANTALLAS_V; return []; },
      escribir: async (m, o) => { v.escritas.push(o); return { publicaciones: Array.from({ length: o.cuantas }, (_, j) => { const y = `tema ${abc(v.k)}`, van = o.suyas?.[j] || [0, 1, 2].map((d) => m.fotos[(v.k * 3 + d) % m.fotos.length].id); v.k++; return { angulo: ['producto', 'antojo', 'pregunta'][v.k % 3], tema: y, fuente: { cita: 'x' }, texto: `Texto de ${y}`, ...(m.ruta ? { ruta: m.ruta } : {}), escenas: van.map((id, d) => ({ foto: String(id), pantalla: `${y} ${d}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos ya.' } }; }) }; },
      corregir: async (p, m, o) => { v.corregidas.push({ n: p.n, ruta: m.ruta, ...o }); return { ...p, escenas: p.escenas.map((e, i) => (o.toca.todo || o.toca.escenas.includes(i) ? { ...e, pantalla: `${e.pantalla}!` } : e)) }; },
      pieza: async (n, ref, c) => { await espera(2); if (!v.hechos.has(ref)) { v.pedidas.push(ref); v.hechos.set(ref, `https://pub.mx/${ref}.mp4`); v.cuerpos?.push(c); } return { url: v.hechos.get(ref) }; },
      bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/x'], duracion: 14 }), oir: async () => 'uno dos tres uno dos tres uno dos tres Escríbenos ya.', guardarImagen: async () => 'https://x.mx/p.jpg', mirar: async () => ({ ok: true, motivos: [] }), ...mas,
    };
    return v;
  };
  const suMes = async (n, adelanto = 0) => (await G.encargarPrimero(n, { adelanto })).id, hacer = (id, v, o = {}) => G.preparar(id, { deps: v.deps, log: v.log || (() => {}), ...o });
  const cuenta = (f, e) => f.publicaciones.filter((p) => p.estado === e).length;

  await t.test('el revisor deja de contestar mientras se alistan otras: el mes se pausa, no se siguen pidiendo videos', async () => {
    const v = mundo({ revisarGuion: async () => { await espera(40); return si; }, revisarPieza: async (p) => { if (p.n < 3) return si; await espera(15); return null; } }), id = await suMes(await negocio()); await hacer(id, v); const f = await fila(id);
    assert.equal(f.error, SIN_REVISOR); assert.equal(cuenta(f, 'apartada'), 0); assert.ok(v.pedidas.length <= 6, `${v.pedidas.length} videos sin nadie que los revise`);
  });
  await t.test('quien mira los videos lleva horas caído y quien lee los guiones no: ninguna se aparta ni se detiene el negocio; al volver, sale con los mismos videos', async () => {
    let caido = true; const v = mundo({ revisarPieza: async () => (caido ? null : si) }), id = await suMes(await negocio()); for (let i = 0; i < 8; i++) await hacer(id, v); let f = await fila(id);
    assert.deepEqual([cuenta(f, 'apartada'), f.detenido, f.error], [0, null, SIN_REVISOR]); caido = false; await hacer(id, v); f = await fila(id); assert.equal(f.estado, 'listo'); assert.equal(cuenta(f, 'lista'), 30); assert.equal(v.pedidas.length, 30);
  });
  await t.test('quien lee los guiones no contesta una vez sobre una: se le pregunta otra vez enseguida y nada se para; si se calla del todo, se pausa y no se pierde ninguna', async () => {
    const callo = new Set(), v = mundo({ revisarGuion: async (p) => { if (p.n % 7 === 0 && !callo.has(p.n)) { callo.add(p.n); return null; } return si; } }), id = await suMes(await negocio()); await hacer(id, v); let f = await fila(id);
    assert.ok(callo.size >= 4); assert.deepEqual([f.estado, f.error, cuenta(f, 'lista'), v.pedidas.length], ['listo', null, 30, 30]);
    let k = 0, caido = true; const w = mundo({ revisarGuion: async () => (caido && ++k > 9 ? null : si) }), otro = await suMes(await negocio()); for (let i = 0; i < 4; i++) { await hacer(otro, w); k = Math.max(k, 10); } f = await fila(otro);
    assert.deepEqual([cuenta(f, 'apartada'), f.detenido, f.error], [0, null, SIN_REVISOR]); caido = false; await hacer(otro, w); f = await fila(otro); assert.deepEqual([f.estado, cuenta(f, 'lista')], ['listo', 30]);
  });
  await t.test('un reinicio en cualquier momento no paga otro video ni pierde ninguna', async () => {
    for (const cuando of [1, 2, 5, 11, 29]) for (const donde of ['pieza', 'revisarPieza', 'revisarGuion', 'mirar']) {
      let k = 0, foto = null; const v = mundo({ cuantas: 13 }), base2 = v.deps[donde], n = await negocio(), id = await suMes(n);
      // Lo que hay en la base justo a la mitad de ese paso; el video que se estaba haciendo termina en el publicador aunque el sitio se reinicie.
      v.deps[donde] = async (...a) => { if (++k === cuando) { foto = await fila(id); if (donde === 'pieza') v.hechos.set(a[1], `https://pub.mx/${a[1]}.mp4`); foto.hechos = new Map(v.hechos); } return base2(...a); };
      await hacer(id, v); assert.ok(foto, `${donde} ${cuando}`);
      const o = await negocio(), otro = await suMes(o); await q('UPDATE prospeccion.meses SET publicaciones=$2, estado=$3, fotos=$4, ruta=$5, guion_v=$6, gasto=$7, calendario=$8, logo=$9 WHERE id=$1', [otro, JSON.stringify(foto.publicaciones), foto.estado, JSON.stringify(foto.fotos), JSON.stringify(foto.ruta), foto.guion_v, JSON.stringify(foto.gasto), null, foto.logo]);
      const w = mundo({ cuantas: 13 }); w.hechos = foto.hechos; w.k = 100; await hacer(otro, w); const f = await fila(otro); assert.equal(f.estado, 'listo', `${donde} ${cuando}: ${f.error}`); assert.equal(cuenta(f, 'lista'), 30);
      assert.equal(w.hechos.size, 30, `${donde} ${cuando}: ${w.hechos.size} videos pagados para 30`); assert.ok(f.publicaciones.every((p) => p.intentos === 1));
    }
  });
  await t.test('cada causa: una y dos veces se corrige con la misma idea y sale; tres se aparta con esa causa y las demás siguen', async () => {
    for (const [criterio, causa, texto] of [['foto', 'foto', 1], ['legible', 'letras', 0], ['imagen', 'letras', 0], ['voz', 'voz', 0], ['cara', 'cara', 0], ['gancho', 'gancho', 1], ['cierre', 'cierre', 1], ['objetivo', 'objetivo', null], ['publicable', 'otro', null]]) for (const veces of [1, 2, 3]) {
      let k = 0, tema = null; const v = mundo({ revisarPieza: async (p) => (p.n === 4 && (tema ||= p.tema) && k < veces ? (k++, no(`${criterio}: algo está mal`)) : si) }), id = await suMes(await negocio()); await hacer(id, v); const f = await fila(id), p = f.publicaciones.find((x) => x.n === 4), aqui = `${criterio} ${veces}`;
      assert.equal(f.estado, 'listo', aqui); assert.equal(f.detenido, null, aqui); assert.equal(p.tema, tema, aqui); assert.equal(v.escritas.length, 1, `${aqui}: no se escribe otra idea`);
      if (veces < 3) { assert.deepEqual([p.estado, p.intentos, v.pedidas.length], ['lista', veces + 1, 30 + veces], aqui); if (texto !== null) assert.equal(v.corregidas.length, texto * veces, aqui); } else assert.deepEqual([p.estado, p.apartada.causa, v.pedidas.length, cuenta(f, 'lista')], ['apartada', causa, 32, 29], aqui);
    }
  });
  await t.test('causas mezcladas en la misma: a la tercera se aparta, con la última causa', async () => {
    const l = ['voz: no se entiende', 'legible: cortada', 'cierre: no se ve']; let k = 0; const v = mundo({ revisarPieza: async (p) => (p.n === 2 && k < 3 ? no(l[k++]) : si) }), id = await suMes(await negocio()); await hacer(id, v); const f = await fila(id), p = f.publicaciones.find((x) => x.n === 2);
    assert.deepEqual([p.estado, p.apartada.causa, p.intentos, v.corregidas.length, f.estado], ['apartada', 'cierre', 3, 0, 'listo']);
  });
  await t.test('un error igual en todas, aunque traiga otro número cada vez, sí detiene el negocio', async () => {
    const v = mundo({ revisarVideo: async () => ({ ok: false, motivos: [`dura ${(60 + Math.random() * 30).toFixed(1)} segundos`], cuadros: [], duracion: 70 }) }), id = await suMes(await negocio()); await hacer(id, v); const f = await fila(id);
    assert.equal(f.detenido?.causa, 'otro'); assert.ok(v.pedidas.length <= 20, `${v.pedidas.length} videos`);
  });
  await t.test('pidió otra cosa mientras una se corregía: esa también se rehace con lo que pidió, no solo su cierre', async () => {
    let id, una = true; const v = mundo({ retocar: async (ps) => ps.map((p) => ({ ...p, texto: `${p.texto} como lo pidió`, mismoVideo: false })) }); v.deps.revisarPieza = async (p) => { if (p.n === 2 && una) { una = false; await G.pedirCambio(id, { dijo: 'menos formal', pide: 'que suene menos formal', escribe: true, en: 'x' }); return no('cierre: no pide nada'); } return si; };
    id = await suMes(await negocio()); await hacer(id, v); const f = await fila(id), p = f.publicaciones.find((x) => x.n === 2); assert.equal(f.estado, 'listo'); assert.match(p.texto, /como lo pidió/); assert.ok(f.publicaciones.every((x) => x.cambios === 1 && x.estado === 'lista' && !x.corrige));
  });
  await t.test('con pocas fotos nadie le quita el nombre del producto a la pantalla, y si su foto es de otra cosa se corrige esa frase una vez; solo si sigue igual va sin foto', async () => {
    const v = mundo({ cuantas: 5, revisarGuion: async (p) => (p.detalle && p.escenas[0].foto !== '5' ? { aprobada: false, motivos: ['foto_escena: nombra otra cosa'], fallas: [{ criterio: 'foto_escena', falla: 'nombra otra cosa', cita: p.escenas[0].pantalla }] } : si) }), id = await suMes(await negocio()); await hacer(id, v); const f = await fila(id);
    assert.deepEqual([f.estado, f.ruta.cual, cuenta(f, 'lista'), v.corregidas.length, v.acomodadas.length], ['listo', 'graficos', 30, f.publicaciones.filter((p) => p.escenas.some((e) => /!$/.test(e.pantalla))).length, 0]); assert.equal(v.pedidas.length, 30); assert.ok(v.corregidas.length > 0 && new Set(v.corregidas.map((x) => x.n)).size === v.corregidas.length, 'una sola vez cada una'); assert.deepEqual(f.publicaciones.filter((p) => !p.detalle).map((p) => p.n).sort(), v.corregidas.map((x) => x.n).sort()); assert.ok(f.publicaciones.every((p) => /^graf_/.test(p.formato)));
    const ult = new Map(); for (const p of f.publicaciones.filter((y) => y.detalle)) { const x = p.escenas[0].foto; if (ult.has(x)) assert.ok(p.n - ult.get(x) >= 4, `la ${x} en ${ult.get(x)} y ${p.n}`); ult.set(x, p.n); }
  });
  await t.test('si no sale una frase para su foto, la publicación no se pierde ni se detiene el negocio: va sin foto', async () => {
    const v = mundo({ cuantas: 5, revisarGuion: async (p) => (p.detalle && p.n % 2 ? { aprobada: false, motivos: ['foto_escena: nombra otra cosa'], fallas: [{ criterio: 'foto_escena', falla: 'nombra otra cosa', cita: p.escenas[0].pantalla }] } : si), corregir: async () => null }), id = await suMes(await negocio()); await hacer(id, v); const f = await fila(id);
    assert.deepEqual([f.estado, f.detenido, cuenta(f, 'lista'), v.pedidas.length, f.publicaciones.filter((p) => !p.detalle).length], ['listo', null, 30, 30, 15]);
  });
  await t.test('con una o dos fotos que sirvan también se le hacen; las que no son del anuncio siguen pidiendo tres', async () => {
    for (const cuantas of [1, 2]) { const v = mundo({ cuantas }), id = await suMes(await negocio()); await hacer(id, v); const f = await fila(id); assert.deepEqual([f.estado, f.ruta?.cual, cuenta(f, 'lista')], ['listo', 'graficos', 30], `${cuantas}: ${f.error}`); const con = f.publicaciones.filter((p) => p.detalle).map((p) => p.n); assert.equal(con.length, cuantas === 1 ? 15 : 30); }
    const v = mundo({ cuantas: 2 }), n = await negocio(); await q('UPDATE prospeccion.negocios SET anuncio_en=NULL WHERE id=$1', [n.id]); const id = await suMes(n); await hacer(id, v); assert.match((await fila(id)).error, /solo tiene 2 fotos/);
  });
  await t.test('el tope de 1.75 no se rebasa aunque todo falle al mismo tiempo cuando ya queda poco, y siempre avanza hasta donde alcanza', async () => {
    const { TOPE_CALENDARIO, topeDe, dolares } = await import('../src/prospectos/anuncio_gasto.js'), tope = topeDe({}), mal = (l, r) => no(`${l[Math.floor(r() * l.length)]}: x`);
    for (let k = 0; k < 20; k++) {
      let x = [11 + k * 97, 3 + k * 131][k % 2]; const r = () => (x = (x * 16807) % 2147483647) / 2147483647, v = mundo(), D = v.deps, corrige = D.corregir, pieza = D.pieza, ya = new Set(), paga = async (ms, usd) => { await espera(ms); v.usd += usd; };
      // Lo más que ha costado cada cosa: dos vueltas de quien redacta, dos segundas lecturas del guion.
      D.corregir = async (...a) => { await paga(9, 0.047); return corrige(...a); }; D.revisarGuion = async () => { const f = r() < 0.45; await paga(5, f ? 0.033 : 0.0021); return f ? mal(['gancho', 'cierre', 'concreta'], r) : si; };
      D.pieza = async (...a) => { await paga(12, 0.0085); return pieza(...a); }; D.revisarPieza = async () => { const f = r() < 0.6; await paga(6, f ? 0.0085 : 0.0047); return f ? mal(['gancho', 'cierre', 'voz', 'legible', 'objetivo'], r) : si; };
      D.escribir = ((e) => async (...a) => { const o = await e(...a); v.usd += 0.9 + k * 0.034; return o; })(D.escribir);
      const id = await suMes(await negocio()), frenar = (g) => (v.usd + dolares({ otros: g.otros }) > tope ? 'pasó de su tope de 1.75 USD' : null);
      let f; for (let i = 0; i < 6 && !(v.usd > tope) && !['listo', 'error'].includes(f?.estado) && !f?.detenido; i++) { await hacer(id, v, { frenar }); f = await fila(id); }
      assert.ok(v.usd <= TOPE_CALENDARIO, `con ${(0.9 + k * 0.034).toFixed(2)} de arranque llegó a ${v.usd.toFixed(3)}`); assert.ok(v.usd > tope || f.detenido || ['listo', 'error'].includes(f.estado), `se quedó atorado en ${v.usd.toFixed(3)}: ${f.estado} ${f.error}`);
    }
  });
  await t.test('al escribir y al retocar también se cuida: se deja de pedir antes del tope, y cerca de él los retoques van de uno en uno', async () => {
    const v = mundo(), D = v.deps, vueltas = []; let topados = 0; D.escribir = async (m, o) => { vueltas.push(o.cuantas); for (let i = 0; i < 40; i++) { if (o.parar()) { topados++; break; } v.usd += 0.14; } return { publicaciones: [] }; };
    const id = await suMes(await negocio()), frenar = (g) => (v.usd + (g.otros || 0) > 1.67 ? 'pasó de su tope de 1.75 USD' : null); await hacer(id, v, { frenar }).catch(() => {}); assert.equal(topados, 1); assert.ok(v.usd <= 1.75, `escribiendo llegó a ${v.usd.toFixed(2)}`);
    const w = mundo(), otro = await suMes(await negocio()), tandas = []; w.usd = 0; const f2 = (g) => (w.usd + (g.otros || 0) > 1.67 ? 'pasó de su tope de 1.75 USD' : null); await hacer(otro, w); w.usd = 1.42; w.deps.retocar = async (ps) => { tandas.push(ps.length); w.usd += ps.length > 1 ? 0.146 : 0.055; return ps.map((p) => ({ ...p, texto: `${p.texto} más`, mismoVideo: true })); };
    await G.pedirCambio(otro, { dijo: 'x', pide: 'más corto', escribe: true, solo_texto: true, en: 'x' }); await hacer(otro, w, { frenar: f2 }).catch(() => {}); assert.ok(tandas[0] === 4 && tandas.at(-1) === 1, tandas.join()); assert.ok(w.usd <= 1.75, `retocando llegó a ${w.usd.toFixed(2)}`);
  });
  await t.test('la primera sola, con dos fotos: sale con su foto, y al soltarla siguen las demás', async () => {
    const v = mundo({ cuantas: 2 }), n = await negocio(), id = await suMes(n, 1); let f = await hacer(id, v); assert.deepEqual([f.estado, f.publicaciones.length, f.publicaciones[0].estado, f.publicaciones[0].detalle, v.pedidas.length], ['adelanto', 1, 'lista', true, 1]);
    assert.equal(await G.soltar(id), true); await hacer(id, v); f = await fila(id); assert.deepEqual([f.estado, cuenta(f, 'lista'), v.pedidas.length, f.publicaciones[0].tema], ['listo', 30, 30, 'tema aa']);
  });
  await t.test('dos negocios a la vez: un solo video en marcha entre los dos, y ninguno se mezcla', async () => {
    let van = 0, mas = 0; const uno = mundo(), dos = mundo({ cuantas: 4 }); for (const v of [uno, dos]) { const p = v.deps.pieza; v.deps.pieza = async (...a) => { van++; mas = Math.max(mas, van); const r = await p(...a); van--; return r; }; }
    const a = await suMes(await negocio('Pan & Koffee')), b = await suMes(await negocio()); await Promise.all([hacer(a, uno), hacer(b, dos)]); const [f, g] = [await fila(a), await fila(b)];
    assert.deepEqual([mas, f.estado, g.estado, f.ruta.cual, g.ruta.cual, uno.pedidas.length, dos.pedidas.length], [1, 'listo', 'listo', 'fotos', 'graficos', 30, 30]);
  });
});
