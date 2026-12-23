import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completarAprobadas } from '../src/prospectos/rehacer_aprobadas.js';

// Negocio con solo AG y AI, como Santa Albahaca (yw5ubh) el 16-dic-2026.
function armar({ pasa = () => true, tecnicas = () => [] } = {}) {
  const fila = { id: 1, folio: 'yw5ubh', token: 'tok', entrevista_id: 9, opciones: [{ letra: 'AG', nombre: 'Estrellas', url: 'https://x/tok/AG' }, { letra: 'AI', nombre: 'Bistró', url: 'https://x/tok/AI' }], ocultas: [] };
  const brief = { marca: { propuestas: { token: 'tok', opciones: [{ letra: 'AG' }, { letra: 'AI' }], usados: [] } } };
  let vueltas = 0;
  const deps = {
    dir: '/tmp/no', fotos: [], entrevista: { id: 9, brief },
    procesarMateriales: async () => ({}),
    mostrar: async (e, b, m, { solo }) => { vueltas++; return { propuestas: { token: `nuevo${vueltas}`, opciones: solo.map((l) => ({ letra: l, nombre: l, url: `https://x/nuevo${vueltas}/${l}` })) } }; },
    copiar: async (dir, tn, tv, letra) => [`${letra}.html`],
    ra: { revisarOpcion: async (n, { letra }) => (pasa(letra, vueltas) ? { ok: true } : { ok: false, motivos: ['la IA objeta las fotos'] }) },
    corregir: async () => false,
    db: { porId: async () => structuredClone(fila), actualizar: async (id, c) => Object.assign(fila, c) },
    edb: { obtener: async () => ({ id: 9, brief }), guardar: async (id, { brief: b }) => { brief.marca = b.marca; } },
    objetivas: async (url) => ({ problemas: tecnicas(url) }), FALLAS_TECNICAS: /portada en celular|franja vacía/,
  };
  return { fila, brief, deps, vueltas: () => vueltas };
}

test('agrega al final las que faltan y pasan, con la liga del negocio', async () => {
  const { fila, brief, deps } = armar();
  const r = await completarAprobadas(fila, deps);
  assert.deepEqual(r.faltaban, ['AJ', 'AK']);
  assert.deepEqual(fila.opciones.map((o) => o.letra), ['AG', 'AI', 'AJ', 'AK']);
  assert.equal(fila.opciones[2].url, 'https://x/tok/AJ');
  assert.deepEqual(r.agregadas.map((a) => [a.numero, a.letra, a.mantenida]), [[3, 'AJ', false], [4, 'AK', false]]);
  assert.deepEqual(brief.marca.propuestas.opciones.map((o) => o.letra), ['AG', 'AI', 'AJ', 'AK']);
});

test('reintenta solo la que no pasó y para cuando ya están todas', async () => {
  const { fila, deps, vueltas } = armar({ pasa: (l, v) => l === 'AJ' || v >= 2 });
  const r = await completarAprobadas(fila, deps);
  assert.equal(vueltas(), 2);
  assert.deepEqual(fila.opciones.map((o) => o.letra), ['AG', 'AI', 'AJ', 'AK']);
  assert.deepEqual(r.siguenFaltando, []);
});

test('sin mantener: si nunca pasa, no se agrega y se dice por qué', async () => {
  const { fila, deps } = armar({ pasa: (l) => l === 'AJ' });
  const r = await completarAprobadas(fila, deps);
  assert.deepEqual(fila.opciones.map((o) => o.letra), ['AG', 'AI', 'AJ']);
  assert.deepEqual(r.siguenFaltando, [{ letra: 'AK', motivos: ['la IA objeta las fotos'] }]);
});

test('con mantener: la que solo objeta la IA y no tiene fallas técnicas se agrega marcada', async () => {
  const { fila, deps } = armar({ pasa: (l) => l === 'AJ' });
  const r = await completarAprobadas(fila, { ...deps, mantenerSinFallasTecnicas: true });
  assert.deepEqual(fila.opciones.map((o) => o.letra), ['AG', 'AI', 'AJ', 'AK']);
  assert.deepEqual(r.agregadas.find((a) => a.letra === 'AK'), { numero: 4, letra: 'AK', mantenida: true });
});

test('con mantener: si tiene una falla técnica, no se agrega', async () => {
  const { fila, deps } = armar({ pasa: (l) => l === 'AJ', tecnicas: (url) => (url.endsWith('/AK') ? ['portada en celular'] : []) });
  const r = await completarAprobadas(fila, { ...deps, mantenerSinFallasTecnicas: true });
  assert.deepEqual(fila.opciones.map((o) => o.letra), ['AG', 'AI', 'AJ']);
  assert.match(r.siguenFaltando[0].motivos.join(' '), /portada en celular/);
});

test('si ya tiene las 4, no genera nada', async () => {
  const { fila, deps, vueltas } = armar();
  fila.opciones.push({ letra: 'AJ' }, { letra: 'AK' });
  const r = await completarAprobadas(fila, deps);
  assert.equal(vueltas(), 0);
  assert.deepEqual(r.agregadas, []);
});

test('cambia por relleno la foto repetida con otro nombre antes de revisar (Coyote Maya, 23-dic)', async () => {
  const fsp = await import('node:fs/promises');
  const os = await import('node:os');
  const path = await import('node:path');
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'compl-'));
  await fsp.mkdir(path.join(dir, 'tok'), { recursive: true });
  await fsp.writeFile(path.join(dir, 'tok', 'AJ.html'), '<img src="a.jpg"><img src="b.jpg">');
  await fsp.writeFile(path.join(dir, 'tok', 'AK.html'), '<img src="c.jpg">');
  const { fila, deps } = armar();
  const escritos = {};
  const vistoAlRevisar = {};
  deps.dir = dir;
  deps.escribir = async (f, t) => { escritos[path.basename(f)] = t; await fsp.writeFile(f, t); };
  deps.sinRepetidasPorHuella = async (html) => (html.includes('b.jpg') ? { html: html.replace('<img src="b.jpg">', '<span class="foto-pendiente"></span>'), quitadas: 1 } : { html, quitadas: 0 });
  deps.ra = { revisarOpcion: async (n, { letra }) => { vistoAlRevisar[letra] = await fsp.readFile(path.join(dir, 'tok', `${letra}.html`), 'utf8'); return { ok: true }; } };
  await completarAprobadas(fila, deps);
  assert.match(escritos['AJ.html'], /foto-pendiente/);
  assert.equal(escritos['AK.html'], undefined);
  assert.match(vistoAlRevisar.AJ, /foto-pendiente/);
  assert.doesNotMatch(vistoAlRevisar.AJ, /b\.jpg/);
});
