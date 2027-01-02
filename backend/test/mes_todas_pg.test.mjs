// Todas las mejoras de las publicaciones encendidas a la vez (23-dic-2026), con Postgres (PRUEBAS_PG_URL). Pasan por el código de verdad
// (promociones, tendencias, tono, estudio, ideas, revisar); solo están simulados la IA, los videos y el publicador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';

const PG = process.env.PRUEBAS_PG_URL;
test('Todas las mejoras juntas en un mes', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('todas');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  const G = await import('../src/mes/generar.js'), A = await import('../src/prospectos/automaticos.js'), T = await import('../src/mes/tendencias.js'), { escribir } = await import('../src/mes/guion.js'), { escribirConIdeas } = await import('../src/mes/ideas.js'), { tonoDe } = await import('../src/mes/tono.js');
  t.after(async () => { await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token, tipo) VALUES ('p1','aaaa11','restaurante','z','Nube Azul','tok1','Cafetería')`);

  const cosas = Array.from({ length: 40 }, (_, i) => `${'bcdfglmnpr'[i % 10]}${'aeio'[Math.floor(i / 10)]}${'tlmrsnpdcv'[i % 10]}ona`), w = (n) => String(n).replace(/\d/g, (d) => 'qwertyuiop'[d]);
  const material = () => ({ nombre: 'Nube Azul', giro: 'Cafetería', giro_clave: 'restaurante', direccion: { ciudad: 'Mérida' }, whatsapp: '9991234567', redes: {}, logo: null, productos: cosas.map((nombre) => ({ nombre })), resenas: [], preguntas: [], publicaciones: [],
    fotos: Array.from({ length: 12 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, nombre: cosas[i], que: `${cosas[i]} servida` })) });
  const suyas = ['Hoy se antoja algo dulce y tú lo sabes 🍰', 'Tu tarde pide una pausa, ven por ella ☕', 'Dime que te gusta el postre sin decirme nada 🍰', 'Tu mesa de siempre te está esperando ☕', '¿Y si hoy te consientes tantito? 🍰', 'Trae a tu amiga la que siempre dice que no 😄'];
  const destacadas = suyas.map((texto, i) => ({ fuente: 'instagram', liga: `https://x.mx/p${i}`, texto, me_gusta: [500, 40, 60, 50, 45, 55][i], comentarios: 2 }));
  let k = 0; const vio = { sistemas: new Set(), formulas: 0, formatos: 0, ideas: 0 };
  const pub = (x) => { const a = w(k++); return { angulo: 'producto', tema: `cosa ${a}`, inspirada: '', fuente: { cita: cosas[k % 40] }, escenas: [0, 1, 2].map((j) => ({ foto: String(((k + j) % 12) + 1), pantalla: `Gancho ${a} ${'abc'[j]}`, voz: `Va ${a}` })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Aquí estamos.' },
    texto: `${a} abre distinto para que ninguna empiece igual que otra y completa el largo que pide la revisión. #cafe`, ...x }; };
  const pedir = async (o) => {
    const P = o.schema.properties;
    if (P.revision) return { data: { revision: [{ publicacion: 1, afirmaciones: [] }] } };
    if (P.juicio) return { data: { juicio: [] } };
    if (P.sigue) return { data: { sigue: true } };
    if (P.ideas) { vio.ideas++; const ang = P.ideas.items.properties.angulo.enum, mitad = ang.includes('producto') ? 0 : 1; assert.ok(!ang.includes('promocion') && !ang.includes('precio')); assert.match(o.contenido, /El veredicto/);
      return { data: { ideas: cosas.map((c, i) => ({ angulo: ang[i % ang.length], tema: c, idea: `una de ${c} para llevar la plática`, concreto: c, cita: c, fotos: [], inspirada: i % 5 ? '' : 'G1' })).filter((_, i) => i % 2 === mitad) } }; }
    vio.sistemas.add(o.system);
    if (/80 pesos|\$80/.test(o.contenido) && /DE QUÉ ES ESTA PUBLICACIÓN/.test(o.contenido)) return { data: { publicaciones: [pub({ angulo: 'precio', tema: `batona ${w(k)}`, fuente: { cita: 'batona a $80' }, texto: `${w(k)} La batona está a $80, para probarla sin pensarlo mucho, volver por otra y contarle a quien siempre pregunta. #cafe`, escenas: [1, 2, 3].map((f) => ({ foto: String(f), pantalla: `${w(k)} *$80* la batona ${'abc'[f - 1]}`, voz: 'La batona sale en 80 pesos.' })) })] } };
    if (/FORMATO DE ESTA PUBLICACIÓN/.test(o.contenido)) { vio.formatos++; const c = T.CONOCIDOS.find((x) => o.contenido.includes(`Nombre: ${x.nombre}`)), g = { punto_de_vista: 'Cuando *dices* que no', esto_o_aquello: '¿Dulce *o* salado?', dime_sin_decirme: 'Dime que te gusta sin decirme', solo_venia: 'Solo *venía* por uno', tiene_sentido: 'Cosas con todo el *sentido*', dime_que_pides: 'Dime qué *pides*', primera_vez: 'Es tu *primera vez*', tres_cosas: '3 cosas que no *sabías*' }[c?.id];
      return { data: { publicaciones: [pub({ angulo: ['pregunta', 'etiqueta', 'comparacion', 'ocasion'][vio.formatos % 4], escenas: [0, 1, 2, 3].map((j) => ({ foto: String(((k + j) % 12) + 1), pantalla: j ? `Parte ${w(k)} ${'abcd'[j]}` : g, voz: j ? `Sigue ${w(k)}` : g.replace(/\*/g, '') })) })] } }; }
    if (/FÓRMULAS|El veredicto/.test(o.contenido)) vio.formulas++;
    return { data: { publicaciones: [...o.contenido.matchAll(/^Idea (\d+)\. ángulo (\w+) \| tema: ([^|]+) \| .*?fuente\.cita: ([^|]+) \|/gm)].map(([, n, angulo, tema, cita]) => pub({ idea: Number(n), angulo, tema: tema.trim(), fuente: { cita: cita.trim() }, formula: 'S1' })) } };
  };
  const acepta = async (ps) => ({ buenas: ps, rechazos: [] }), log = [];
  const deps = { materialDe: async () => material(), catalogar: async (m) => m.fotos, ...APRUEBA, colores: async () => [], acomodar: async () => {}, estudio: async () => [], formulas: async () => [{ id: 'S1', nombre: 'El veredicto', gancho: '¿[A] o [B]?', pasos: ['uno', 'dos'], ritmo: 'rápido', angulos: ['comparacion'] }],
    tonoDe: async (n) => tonoDe({ ...n, redes_estado: 'listo', redes: { instagram: { ultimas: suyas.map((texto) => ({ texto })) } }, redes_datos: { destacadas } }, { destacadas }),
    ofertas: async (m) => { m.ofertas = []; return [{ id: 9, tipo: 'precio', texto: 'batona a $80', estado: 'vigente', respondida_en: new Date().toISOString() }]; },
    escribir: (m, o) => escribir(m, { ...o, pedir, ...(o.comprueba ? {} : { comprueba: acepta }) }), escribirIdeas: (m, o) => escribirConIdeas(m, { ...o, pedir, comprueba: acepta }), seguir: (p, x) => T.siguio(p, x, { pedir }) };

  for (const x of ['ofertas', 'tono_propio', 'estudio_textos', 'ideas', 'tendencias_mes']) await A.cambiar(x, true);
  const id = (await G.encargar(1, { mes: '2027-01', flotante: true })).id, f = await G.preparar(id, { deps, solo: 'guiones', log: (x) => log.push(x) }), ps = f.publicaciones, cuantas = (c) => ps.filter((p) => p[c]).length;
  assert.equal(ps.length, 30, log.filter((x) => /no pasa|no sirve|no salió/.test(x)).slice(0, 12).join('\n'));
  assert.deepEqual([cuantas('oferta'), cuantas('tendencia')], [2, 4]); assert.ok(cuantas('idea') >= 24, `con idea: ${cuantas('idea')}`);
  assert.deepEqual(ps.filter((p) => p.tendencia).map((p) => Math.ceil(p.dia / 7)), [1, 2, 3, 4], 'una por semana');
  assert.ok(ps.filter((p) => /\$/.test(p.texto)).every((p) => p.oferta), 'los precios, solo en la suya'); assert.ok(cuantas('inspirada') >= 1 && cuantas('inspirada') <= 10);
  assert.ok([...vio.sistemas].every((s) => /CÓMO ESCRIBE ESTE NEGOCIO/.test(s)), 'el tono, en todas'); assert.ok(vio.formulas > 0); assert.equal(new Set(ps.map((p) => p.n)).size, 30);
  const g = (await q('SELECT mejoras, ideas FROM prospeccion.meses WHERE id=$1', [id])).rows[0];
  assert.deepEqual(g.mejoras.con, ['giro', 'ofertas', 'tono_propio', 'estudio_textos', 'ideas', 'tendencias_mes']); assert.deepEqual(g.mejoras.van, { ideas: cuantas('idea'), tendencias: 4, ofertas: 2, inspiradas: cuantas('inspirada') });
  assert.ok(g.ideas.elegidas.length <= 25 && g.ideas.elegidas.every((x) => !['promocion', 'precio'].includes(x.angulo)));
  const antes = vio.ideas; await G.preparar(id, { deps, solo: 'guiones', log: () => {} }); assert.equal(vio.ideas, antes, 'un reinicio no paga las ideas otra vez');
});
