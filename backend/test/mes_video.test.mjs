// Revisión del archivo de video con ffmpeg de verdad: uno bueno pasa; sin sonido, en negro o muy corto no.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { revisarVideo, pieza } from '../src/mes/generar.js';

const hay = !spawnSync('ffmpeg', ['-version']).error;
test('revisión del archivo de video', { skip: !hay && 'sin ffmpeg' }, async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qa-'));
  const hacer = (nombre, video, dur, audio = true) => { const f = path.join(dir, nombre);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `${video.includes("=") ? `${video}:` : `${video}=`}s=720x1280:r=10:d=${dur}`, ...(audio ? ['-f', 'lavfi', '-i', `sine=440:d=${dur}`, '-shortest'] : []), '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', f]); return f; };
  try {
    const bueno = await revisarVideo(hacer('b.mp4', 'testsrc2', 8), dir);
    assert.deepEqual([bueno.ok, bueno.motivos, bueno.cuadros.length], [true, [], 4]);
    assert.match((await revisarVideo(hacer('m.mp4', 'testsrc2', 8, false), dir)).motivos.join(), /sonido/);
    assert.match((await revisarVideo(hacer('n.mp4', 'color=black', 8), dir)).motivos.join(), /negro/);
    assert.match((await revisarVideo(hacer('c.mp4', 'testsrc2', 2), dir)).motivos.join(), /dura 2/);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
test('si el publicador choca al dar de alta al negocio, la pieza se pide otra vez; otro error no se repite', async () => {
  let n = 0; const neg = { id: 1, nombre: 'A' };
  const r = await pieza(neg, 'r', {}, { cada: 1, pedir: async () => { n++; if (n === 1) throw new Error('publicador 500: duplicate key value violates unique constraint "clientes_externo"'); return { estado: 'lista', url: 'u' }; } });
  assert.deepEqual([n, r.url], [2, 'u']);
  n = 0; await assert.rejects(pieza(neg, 'r', {}, { cada: 1, pedir: async () => { n++; throw new Error('publicador 404'); } }), /404/); assert.equal(n, 1);
});
test('un video que dice algo que la foto no muestra no se queda, ni al último intento; uno con un detalle de forma sí', async () => {
  const { hacerUna, mirar } = await import('../src/mes/generar.js');
  const m = { nombre: 'A', giro: 'pizzas', fotos: ['1', '2', '3'].map((id) => ({ id, url: `https://x.mx/${id}.jpg` })), redes: {}, direccion: {} };
  const nueva = () => ({ n: 1, dia: 1, estado: 'pendiente', intentos: 2, formato: 'cine', texto: 't', escenas: m.fotos.map((f) => ({ foto: f.id, pantalla: 'P', voz: 'uno dos tres' })), cta: { titulo: 'a', accion: 'b', voz: 'c' } });
  const deps = (falso) => ({ ...APRUEBA, pieza: async () => ({ url: 'u' }), bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/x'], duracion: 12 }), oir: async () => null, guardarImagen: async () => 'i', mirar: async () => ({ ok: false, motivos: ['algo'], falso }) });
  const a = await hacerUna({ id: 1, folio: 'aaaa11', nombre: 'A' }, '2027-01', nueva(), m, { deps: deps(true) }), b = await hacerUna({ id: 1, folio: 'aaaa11', nombre: 'A' }, '2027-01', nueva(), m, { deps: deps(false) });
  assert.deepEqual([a.estado, a.apartada.causa, b.estado, b.aviso], ['apartada', 'foto', 'lista', 'algo']); // antes 'fallo': desde el 31-dic-2026 se aparta con su causa
  const c = await hacerUna({ id: 1, folio: 'aaaa11', nombre: 'A' }, '2027-01', { ...nueva(), intentos: 0 }, m, { deps: deps(true), aMano: true });
  assert.deepEqual([c.estado, c.aviso], ['lista', 'por revisar: algo'], 'un guion escrito a mano ya se comparó con su foto: se anota');
  const d = await hacerUna({ id: 1, folio: 'aaaa11', nombre: 'A' }, '2027-01', { ...nueva(), intentos: 0 }, m, { deps: deps(true), revisada: true });
  assert.deepEqual([d.estado, d.aviso], ['lista', 'fíjate: algo'], 'si la operadora las revisa, se le dice a ella');
  let pide = ''; await mirar(nueva(), [], { ...m, vegano: true }, { pedir: async (o) => { pide = o.system; return { data: { ok: true } }; } }); assert.match(pide, /es vegano: lo que parece carne/); assert.match(pide, /equipo croqueta/);
  await mirar(nueva(), [], m, { pedir: async (o) => { pide = o.system; return { data: { ok: true } }; } }); assert.doesNotMatch(pide, /es vegano/);
  const r = (fallas, cierta = true) => { let n = 0; return mirar(nueva(), [], m, { pedir: async () => (n++ ? { data: { revision: fallas.map((_, i) => ({ numero: i + 1, lee: 'x', cierta })) } } : { data: { ok: false, fallas } }) }); };
  assert.deepEqual(await r([{ falla: 'letra cortada', tipo: 'forma' }], false), { ok: true, motivos: [], falso: false }, 'una falla que no se confirma no rechaza el video');
  assert.equal((await r([{ falla: 'no hay huevo', tipo: 'foto_no_corresponde' }])).falso, true); assert.deepEqual(await r([{ falla: 'letra cortada', tipo: 'forma' }]), { ok: true, motivos: [], falso: false, aviso: 'por revisar: letra cortada' }, 'lo de forma se anota, no rechaza');
});

test('si la fila de los videos con estilo de fotos se traba, los animados siguen', async () => {
  const { tomarDe } = await import('../src/mes/generar.js');
  const cola = ['cine', 'motion_moderna', 'album', 'recap'].map((formato) => ({ formato }));
  assert.equal(tomarDe(cola, true).formato, 'motion_moderna'); assert.equal(tomarDe(cola, false).formato, 'cine'); assert.equal(tomarDe(cola, true).formato, 'recap');
  assert.equal(tomarDe(cola, true), undefined, 'no toma de la fila trabada'); assert.equal(tomarDe(cola, false).formato, 'album'); assert.equal(tomarDe(cola, false), undefined);
});

test('que un platillo no sea típico de esa hora es una opinión: se anota y la publicación sale', async () => {
  const { mirar } = await import('../src/mes/generar.js'), p = { formato: 'elegante', escenas: [{ pantalla: 'Aquí se desayuna temprano', voz: 'Abrimos a las siete.' }], cta: { titulo: 'Ven', accion: 'Ven' } }, m = { nombre: 'Café', giro: 'Cafetería' };
  const con = (falla, tipo) => async (o) => { if (!o.schema.properties.revision) assert.ok(o.schema.properties.fallas.items.properties.tipo.enum.includes(tipo)); return { data: o.schema.properties.revision ? { revision: [{ numero: 1, lee: 'x', cierta: true }] } : { ok: false, fallas: [{ falla, tipo }] } }; };
  const r = await mirar(p, [], m, { pedir: con('La foto muestra un sándwich, que no es típico de desayuno', 'hora_del_dia') }); assert.equal(r.ok, true); assert.match(r.aviso, /no es típico/);
  assert.equal((await mirar(p, [], m, { pedir: con('Dice chilaquiles y la foto muestra una hamburguesa, que no es típica del desayuno', 'foto_no_corresponde') })).falso, true);
});

test('solo es falsa si el texto nombra un producto: una dirección sobre un platillo se anota y sale', async () => {
  const { mirar } = await import('../src/mes/generar.js'), m = { nombre: 'Café', giro: 'Cafetería' }, p = { formato: 'elegante', escenas: [{ pantalla: 'La calle 37', voz: 'Estamos en San Ramón. Pide tus tacos.' }], cta: { titulo: 'Ven', accion: 'Ven' } };
  const con = (nombra) => async (o) => ({ data: o.schema.properties.revision ? { revision: [{ numero: 1, lee: 'x', nombra, cierta: true }] } : { ok: false, fallas: [{ falla: 'no va con la foto', tipo: 'foto_no_corresponde' }] } });
  for (const x of ['', 'pizza']) { const r = await mirar(p, [], m, { pedir: con(x) }); assert.equal(r.falso, false, x); assert.match(r.aviso, /no va con la foto/); }
  assert.equal((await mirar(p, [], m, { pedir: con('tacos') })).falso, true); assert.equal((await mirar(p, [], m, { pedir: con(undefined) })).falso, true);
  for (const [dice, x] of [['Un té caliente', 'té'], ['El pan de hoy', 'pan'], ['Un taco bien servido', 'tacos'], ['Uñas en gel', 'uña'], ['Corte listo', 'cortes']]) assert.equal((await mirar({ ...p, escenas: [{ pantalla: dice, voz: '' }] }, [], m, { pedir: con(x) })).falso, true, dice);
});
