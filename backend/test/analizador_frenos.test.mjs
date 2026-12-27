// Los frenos de la mejora automática del analizador (27-dic-2026). La mejora automática no puede cambiar este archivo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, appendFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import * as F from '../src/mes/estudio/frenos.js';
import { aciertoDe, casos } from '../src/mes/estudio/calidad.js';
import { giroPorClave } from '../src/mes/estudio/giros.js';
import { medidasDe } from '../src/mes/estudio/reglas.js';
import { cliente, SinPresupuesto } from '../src/mes/estudio/consultas.js';

const REPO = new URL('../../', import.meta.url).pathname, oro = JSON.parse(readFileSync(new URL('./analizador_oro.json', import.meta.url)));

test('Los casos revisados: todos bien, y no hay menos que el primer día', () => {
  const r = casos(oro); assert.deepEqual(r.fallas, []); assert.equal(r.bien, r.total); assert.ok(r.total >= 71);
  // Y miden de verdad: con la respuesta al revés, salen mal.
  assert.equal(casos({ anuncios: oro.anuncios.map((c) => ({ ...c, va: !c.va })) }).bien, 0);
});
test('El tope del mes solo se puede bajar, y ningún estudio pasa de lo suyo', () => {
  const antes = process.env.ESTUDIO_TOPE_MES; delete process.env.ESTUDIO_TOPE_MES; assert.equal(F.topeMes(), 434);
  for (const [v, n] of [['100', 100], ['9999', 434], ['-1', 434], ['x', 434], ['0', 0]]) { process.env.ESTUDIO_TOPE_MES = v; assert.equal(F.topeMes(), n); }
  if (antes == null) delete process.env.ESTUDIO_TOPE_MES; else process.env.ESTUDIO_TOPE_MES = antes;
  assert.equal(F.noCabe('mes', 14, 420), null); assert.match(F.noCabe('mes', 14, 421), /quedan 13 consultas del tope de 434/); assert.match(F.noCabe('mes', 19, 0), /no puede usar más de 18/); assert.match(F.noCabe('semana', 10, 0), /más de 9/);
});
test('A ScrapeCreators solo se le pide lo de la lista, y al llegar al tope no se pide nada', async () => {
  const urls = [], fetchFn = async (u) => { urls.push(String(u)); return { ok: true, status: 200, json: async () => ({ success: true }) }; };
  const sc = cliente({ clave: 'x', fetchFn, gastadas: async () => 0 }); await sc.pedir('/v2/instagram/post/comments', { url: 'u' }); assert.equal(urls.length, 1);
  await assert.rejects(sc.pedir('/v1/instagram/profile', { handle: 'x' }), /no está en la lista/); await assert.rejects(sc.pedir('/v1/tiktok/user/followers', {}), /no está en la lista/); await assert.rejects(sc.pedir('/v2/instagram/post/comments', { include_replies: true }), /cuesta de más/);
  await assert.rejects(cliente({ clave: 'x', fetchFn, gastadas: async () => 434 }).pedir('/v2/instagram/post/comments', {}), SinPresupuesto); assert.equal(urls.length, 1);
});
test('Una versión que predice peor o saca menos no se queda', () => {
  const a = { acierto: 1.8, nuevas: 40, secciones: 5 };
  assert.equal(F.empeora(a, { acierto: 1.5, nuevas: 40, secciones: 5 }), true); assert.equal(F.empeora(a, { acierto: 1.7, nuevas: 40, secciones: 5 }), false); assert.equal(F.empeora(a, { acierto: 2, nuevas: 40, secciones: 4 }), true); assert.equal(F.empeora(a, { secciones: 5 }), true);
  assert.equal(F.empeora({ acierto: 1.8, nuevas: 12, secciones: 5 }, { acierto: 1.2, nuevas: 12, secciones: 5 }), false, 'con pocas no se juzga'); assert.equal(F.empeora(undefined, { secciones: 1 }), false);
});
test('El acierto distingue cuando hay algo que aprender de cuando es puro azar', () => {
  const giro = giroPorClave('eventos'), ahora = new Date('2026-12-27T18:00:00Z'); let s = 7; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hacer = (regla) => Array.from({ length: 6 }, (_, c) => medidasDe(Array.from({ length: 24 }, (_, i) => { const video = azar() < 0.4; return { autor: `c${c}`, url: `u${c}-${i}`, fecha: new Date(+ahora - (i + 4) * 2.3 * 86400e3), texto: 'Nuestro salón', me_gusta: Math.round((regla && video ? 90 : 20) * (0.7 + 0.6 * azar())), comentarios: 0, vistas: null, formato: video ? 'video' : 'foto', duracion: null }; }), { ahora })).flat();
  const con = aciertoDe(hacer(true), { giro }), sin = aciertoDe(hacer(false), { giro }); assert.ok(con.acierto > 2, JSON.stringify(con)); assert.ok(sin.acierto < 1.4, JSON.stringify(sin)); assert.ok(con.nuevas >= 20);
  assert.equal(aciertoDe([], { giro }), null);
});
test('La libreta de mejoras se entiende y cada una dice de dónde salió y cuánto cuesta', () => {
  const l = JSON.parse(readFileSync(join(REPO, 'docs/analizador/mejoras.json'))).mejoras, vistos = new Set();
  for (const m of l) {
    assert.match(m.id, /^[a-z0-9-]{3,60}$/); assert.ok(!vistos.has(m.id), m.id); vistos.add(m.id);
    assert.ok(['idea', 'en_prueba', 'en_vivo', 'descartada', 'revertida', 'espera_a_sebastian'].includes(m.estado), m.id); assert.ok(m.que && m.por_que, m.id); assert.match(m.fecha, /^20\d\d-\d\d-\d\d$/); assert.ok(Number.isInteger(m.busquedas) && m.busquedas >= 0, m.id);
    assert.ok(Array.isArray(m.fuentes)); for (const f of m.fuentes) assert.match(f.url, /^https:\/\//);
    if (['descartada', 'revertida', 'espera_a_sebastian'].includes(m.estado)) assert.ok(m.motivo, m.id);
    if (['en_vivo', 'revertida'].includes(m.estado)) assert.ok(m.medida, m.id);
  }
});

test('La revisión de los cambios automáticos', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'frenos-')), g = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); t.after(() => rmSync(dir, { recursive: true, force: true }));
  const pon = (f, x) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), x); }, M = 'backend/src/mes/estudio/medidas.js', ORO = 'backend/test/analizador_oro.json', LIB = 'docs/analizador/mejoras.json', CAM = 'docs/analizador/CAMBIOS.md';
  g('init', '-q', '-b', 'main'); g('config', 'user.name', 'x'); g('config', 'user.email', 'x@x'); g('config', 'commit.gpgsign', 'false');
  pon(M, 'export const a = 1;\n'); pon('backend/src/mes/estudio/frenos.js', 'export const TOPE_MES = 434;\n'); pon('backend/src/mes/estudio/consultas.js', '//\n'); pon('backend/src/analizador/index.js', '//\n'); pon('backend/test/analizador_frenos.test.mjs', '//\n'); pon('backend/test/analizador_mejora_vieja.test.mjs', '//\n'); pon(ORO, JSON.stringify({ nota: 'n', dudas: [{ texto: 'a' }, { texto: 'b' }] })); pon(LIB, '{}'); pon(CAM, '#\n'); pon('.github/frenos-analizador.sh', '#\n'); pon('.github/workflows/pruebas.yml', '#\n');
  g('add', '-A'); g('commit', '-qm', 'base');
  const revisa = (rama, base = 'main') => { const r = spawnSync('bash', [join(REPO, '.github/frenos-analizador.sh'), base, 'HEAD', rama], { cwd: dir, encoding: 'utf8' }); return { ok: r.status === 0, dice: r.stdout + r.stderr }; };
  const prueba = (hacer, { libreta = true, rama = 'mejora-analizador/algo' } = {}) => { g('checkout', '-qB', 'x', 'main'); hacer(); if (libreta) { pon(LIB, '{"mejoras":[1]}'); pon(CAM, '# algo\n'); } g('add', '-A'); g('commit', '-qm', 'cambio', '--allow-empty'); return revisa(rama); };
  const mas = (f, x) => () => appendFileSync(join(dir, f), x);

  await t.test('deja pasar una mejora normal, con su prueba y un caso más', () => {
    const r = prueba(() => { mas(M, "import { mediana } from './reglas.js';\nexport const b = 2;\n")(); pon('backend/test/analizador_mejora_algo.test.mjs', "import test from 'node:test';\nimport { b } from '../src/mes/estudio/medidas.js';\n"); pon(ORO, JSON.stringify({ nota: 'n', dudas: [{ texto: 'a' }, { texto: 'b' }, { texto: 'c' }] })); }); assert.ok(r.ok, r.dice);
  });
  const NO = [['un freno', mas('backend/src/mes/estudio/frenos.js', '//\n'), /frenos\.js no lo puede tocar/], ['quien gasta', mas('backend/src/mes/estudio/consultas.js', '//\n'), /consultas\.js no lo puede/], ['la revisión', mas('.github/frenos-analizador.sh', '#\n'), /frenos-analizador\.sh no lo puede/], ['el arranque de las pruebas', mas('.github/workflows/pruebas.yml', '#\n'), /pruebas\.yml no lo puede/], ['quién entra al analizador', mas('backend/src/analizador/index.js', '//\n'), /index\.js no lo puede/],
    ['la prueba de los frenos', mas('backend/test/analizador_frenos.test.mjs', '//\n'), /no lo puede tocar/], ['una prueba que ya existe', mas('backend/test/analizador_mejora_vieja.test.mjs', '//\n'), /las pruebas que ya existen no se cambian/], ['borrar', () => rmSync(join(dir, M)), /no se borran/], ['otra parte del sitio', () => pon('backend/src/index.js', '//\n'), /no lo puede tocar/],
    ['quitar un caso revisado', () => pon(ORO, JSON.stringify({ nota: 'n', dudas: [{ texto: 'a' }, { texto: 'c' }, { texto: 'd' }] })), /no quitar ni cambiar/], ['una liga a otro archivo', () => { rmSync(join(dir, M)); symlinkSync('frenos.js', join(dir, M)); }, /solo archivos normales/], ['demasiado de una vez', mas(M, 'x;\n'.repeat(251)), /una mejora por cambio/],
    ...[['las claves', 'const k = process.env.SECRETO;'], ['la red', "await fetch('https://x.mx');"], ['archivos', "import fs from 'node:fs';"], ['los interruptores', "await cambiar('estudio_giro', true);"], ['abrirlo a clientes', "if (analizador_clientes) x();"], ['borrar datos', 'q(`DELETE FROM prospeccion.estudios`);'], ['código armado al vuelo', 'eval(x);']].map(([n, x]) => [n, mas(M, `${x}\n`), /usa algo que la mejora automática no puede usar/]),
    ['tablas de otros', mas(M, 'q(`UPDATE prospeccion.negocios SET baja=true`);\n'), /solo se escribe en las tablas del estudio/], ['cosas de fuera', mas(M, "import { mandar } from '../../telegram/canal.js';\n"), /fuera del analizador/]];
  for (const [que, hacer, dice] of NO) await t.test(`no deja tocar: ${que}`, () => { const r = prueba(hacer); assert.ok(!r.ok, 'lo dejó pasar'); assert.match(r.dice, dice); });
  await t.test('pide anotarla en la libreta y un nombre de rama limpio', () => { assert.match(prueba(mas(M, '//\n'), { libreta: false }).dice, /falta anotar[\s\S]*falta contar/); assert.ok(!prueba(mas(M, '//\n'), { rama: 'otra/cosa' }).ok); assert.ok(!prueba(() => {}, { libreta: false }).ok); });
  await t.test('la marcha atrás: solo de una mejora, y exacta', () => {
    g('checkout', '-q', 'main'); mas(M, 'export const mala = 1;\n')(); pon('backend/test/analizador_mejora_mala.test.mjs', '//\n'); g('add', '-A'); g('commit', '-qm', 'Mejora del analizador: mala'); const mala = g('rev-parse', '--short=10', 'HEAD'), rama = `mejora-analizador/revertir-${mala}`;
    mas('backend/src/analizador/index.js', '// lo de otro, después\n')(); g('commit', '-qam', 'Otra cosa'); const otra = g('rev-parse', '--short=10', 'HEAD');
    g('checkout', '-qB', 'x', 'main'); g('revert', '--no-edit', mala); pon(CAM, '# se dio marcha atrás\n'); g('commit', '-qam', 'libreta'); let r = revisa(rama); assert.ok(r.ok, r.dice);
    mas(M, 'export const colado = 1;\n')(); g('commit', '-qam', 'colado'); r = revisa(rama); assert.ok(!r.ok); assert.match(r.dice, /no deja estos archivos/);
    g('checkout', '-qB', 'x', 'main'); g('revert', '--no-edit', otra); assert.match(revisa(`mejora-analizador/revertir-${otra}`).dice, /solo se da marcha atrás a una mejora automática/);
  });
});
