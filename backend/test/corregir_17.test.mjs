// Corrección de las 17 propuestas que no aparecían (22-dic-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { LAS_17, resenaCorta, mirar, materialQueSirve, corregirNegocio } from '../src/prospectos/corregir_17.js';
import { giroCorto } from '../src/generador/kit/utiles.js';
import { direccionSinRepetir } from '../src/generador/kit/datos_restaurante.js';
import { anchoEm, renglones, tamanoQueCabe } from '../src/generador/kit/nombre_cabe.js';

const foto = (id, x = {}) => ({ id, clave: `f${id}`, url: `https://x.test/${id}.jpg`, usar: true, origen: 'google', analisis: { tipo: 'foto_producto' }, ...x });
const NEG = { id: 1, folio: 'pkmbak', nombre: 'La Coronela', entrevista_id: 9 };

test('son 17, sin repetir', () => {
  assert.equal(LAS_17.length, 17);
  assert.equal(new Set(LAS_17.map((x) => `${x.folio}${x.numero}`)).size, 17);
});

test('la foto y el logo que no sirven se quedan fuera; el logo de la operadora no se toca', async () => {
  const assets = [foto(1), foto(2), foto(3), foto(4), foto(5), foto(6, { usar: false }), foto(7, { analisis: { tipo: 'logo' } }), foto(8, { analisis: { tipo: 'logo' }, origen: 'operadora' })];
  const vistos = [], pedidos = [];
  const r = await materialQueSirve(NEG, { id: 9, brief: {} }, {
    assetsDe: async () => assets,
    procesar: async (id, b, o) => { pedidos.push(o.solo || null); return { logo: null, fotos: [] }; },
    ver: async (clase, url) => { vistos.push(`${clase} ${url.match(/(\d)\.jpg/)[1]}`); return { sirve: !/[27]\.jpg/.test(url), calidad: 3, motivo: 'x' }; },
  });
  assert.deepEqual(pedidos, [null, [1, 3, 4, 5, 8]]);
  assert.ok(!vistos.includes('logo 8') && !vistos.some((x) => x.endsWith('6')));
  assert.deepEqual(r.fuera.map((f) => f.clave).sort(), ['f2', 'f7']);
  assert.ok(assets[1].usar && assets[6].usar, 'no apaga ningún material');
});

test('nunca quedan menos de 4 fotos si las había: regresan las mejores', async () => {
  let solo;
  await materialQueSirve(NEG, { id: 9, brief: {} }, {
    assetsDe: async () => [1, 2, 3, 4, 5].map((k) => foto(k)),
    procesar: async (id, b, o) => { solo = o.solo; return { logo: null, fotos: [] }; },
    ver: async (c, url) => ({ sirve: false, calidad: Number(url.match(/(\d)\.jpg/)[1]), motivo: 'texto' }),
  });
  assert.deepEqual(solo, [2, 3, 4, 5]);
});

test('un logo recortado de otra imagen también se mira', async () => {
  const a = foto(1, { analisis: { tipo: 'foto_local', logo: { url: 'https://x.test/recorte.png' } } });
  const r = await materialQueSirve(NEG, { id: 9, brief: {} }, { assetsDe: async () => [a], procesar: async () => ({ logo: { url: 'https://x.test/recorte.png' }, fotos: [] }), ver: async (c) => ({ sirve: c === 'foto', calidad: 8, motivo: 'collage' }) });
  assert.equal(r.mat.logo, null);
});

test('mirar: sin respuesta de la IA la foto se queda y el logo no se usa', async () => {
  const falla = { pedir: async () => { throw new Error('caída'); } };
  assert.equal((await mirar('foto', 'u', 'N', falla)).sirve, true);
  assert.equal((await mirar('logo', 'u', 'N', falla)).sirve, false);
  assert.equal((await mirar('logo', 'u', 'N', { pedir: async () => ({ data: { sirve: true, motivo: 'ok' } }) })).sirve, true);
  const f = (d) => mirar('foto', 'u', 'N', { pedir: async () => ({ data: { texto_encima: false, collage_o_anuncio: false, cartel: false, borrosa: false, ajena: false, calidad: 7, ...d } }) });
  assert.equal((await f({})).sirve, true);
  assert.equal((await f({ calidad: 3 })).sirve, false);
  assert.deepEqual(await f({ restos: true }), { sirve: true, calidad: 4, motivo: '', restos: true });
  assert.deepEqual(await f({ texto_encima: true, cartel: true }), { sirve: false, calidad: 7, motivo: 'texto encima, es un cartel' });
});

test('rehace solo la que sigue igual y sin cambios pedidos, con el mismo material limpio', async () => {
  const n = { ...NEG, opciones: ['A1', 'B1', 'C1', 'D1', 'E1', 'CE', 'CX', 'CG'].map((letra) => ({ letra })) };
  const hechas = [], fin = []; let materiales = 0;
  await corregirNegocio(n, LAS_17.filter((x) => x.folio === 'pkmbak'), {
    obtener: async () => ({ id: 9, brief: { confianza: { testimonios: [{ texto: 'Muy rico todo. '.repeat(40), nombre: 'Ana' }, { texto: 'queja' }] } } }),
    buenas: async (t) => t.filter((x) => x.texto !== 'queja'),
    fresco: async () => n, editada: async (_, x) => x.letra === 'CG', decir: () => {},
    material: async () => { materiales++; return { mat: { logo: null, fotos: [1] }, fuera: [] }; },
    rehacer: async (_, letra, o) => { hechas.push(letra); assert.equal(o.entrevista.brief.confianza.testimonios.length, 1); assert.ok(o.entrevista.brief.confianza.testimonios[0].texto.length <= 302); assert.deepEqual(await o.procesarMateriales(), { logo: null, fotos: [1] }); return { ok: true, motivos: [] }; },
    alTerminar: async (x, r) => fin.push([x.letra, r.ok]),
  });
  assert.deepEqual(hechas, ['CE']); assert.equal(materiales, 1);
  assert.deepEqual(fin, [['CE', true], ['CF', false], ['CG', false]]);
});

test('no muestra nada al negocio, no apaga material y no manda nada', async () => {
  const src = (await fs.readFile(new URL('../src/prospectos/corregir_17.js', import.meta.url), 'utf8')).replace(/^\s*(\/\/|\*|\/\*).*$/gm, '');
  assert.doesNotMatch(src, /guardarRevision|actualizar\(|UPDATE|DELETE|aprobad[oa]s?_en|enviar|telegram|envios/i);
});

test('reseña larga, giro, dirección y nombre', () => {
  assert.equal(resenaCorta('Muy rico.'), 'Muy rico.');
  const l = resenaCorta('Buen sazón y excelente atención. '.repeat(20));
  assert.ok(l.length <= 302 && l.endsWith('. …'));
  assert.equal(giroCorto('Taquería especializada en tacos árabes', 28), 'Taquería');
  assert.equal(giroCorto('Restaurante de comida italiana'), 'Restaurante de comida italiana');
  assert.equal(direccionSinRepetir('Av 21 Jose Diaz Bolio 69 X 10 y 12, México, 97125 Mérida, Yuc., México, 97125, Mérida, Yucatán'), 'Av 21 Jose Diaz Bolio 69 X 10 y 12, México, 97125 Mérida, Yuc.');
  const t = tamanoQueCabe('TAQUERÍA LA ESPIGA', { ancho: 60, max: 20, min: 2 });
  assert.ok(anchoEm('TAQUERÍA') * t <= 60 && Number.isFinite(renglones('TAQUERÍA LA ESPIGA', t, 60)));
});

test('foto con franja negra lisa no se usa; una foto de noche sí', async () => {
  const { franjaNegra, OTRA_VEZ } = await import('../src/prospectos/corregir_17.js');
  const sharp = (await import('sharp')).default;
  const color = (background, height = 200) => ({ create: { width: 200, height, channels: 3, background } });
  const foto = await sharp(color({ r: 180, g: 120, b: 60 })).png().toBuffer();
  const conFranja = await sharp(color({ r: 0, g: 0, b: 0 }, 330)).composite([{ input: foto, top: 0, left: 0 }]).png().toBuffer();
  assert.equal(await franjaNegra(foto), false);
  assert.equal(await franjaNegra(conFranja), true);
  assert.equal(await franjaNegra(await sharp(color({ r: 25, g: 22, b: 30 })).png().toBuffer()), false);
  const recorte = await sharp({ create: { width: 200, height: 330, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: foto, top: 0, left: 0 }]).png().toBuffer();
  assert.equal(await franjaNegra(recorte), false, 'un recorte sin fondo no trae franja');
  assert.equal(OTRA_VEZ.length, 11);
});

test('platillos recortados de un menú con letras se quedan fuera', async () => {
  const mat0 = { logo: null, fotos: [{ url: 'r1.png', recorte: true, nombre: 'Sopa' }, { url: 'r2.png', recorte: true, nombre: 'Kimchi' }, { url: 'f.jpg', tipo: 'foto_trabajo' }] };
  const { mat, fuera } = await materialQueSirve({ nombre: 'N' }, { id: 1, brief: {} }, { procesar: async () => structuredClone(mat0), assetsDe: async () => [], ver: async (c, u) => (u === 'r1.png' ? { sirve: false, calidad: 3, motivo: 'texto encima' } : { sirve: true, calidad: 7, motivo: '' }) });
  assert.deepEqual(mat.fotos.map((f) => f.url), ['r2.png', 'f.jpg']);
  assert.match(fuera[0].clave, /Sopa/);
});

test('la mejor foto va primero y a la portada', async () => {
  const { mejorPrimero } = await import('../src/prospectos/corregir_17.js');
  const [a, b, c] = [['a', 1200], ['b', 1200], ['c', 400]].map(([url, ancho]) => ({ url, ancho }));
  const m = mejorPrimero({ hero: a, fotos: [a, b, c], local: [a, b] }, new Map([['a', 5], ['b', 8], ['c', 9]]));
  assert.equal(m.hero.url, 'b'); assert.deepEqual(m.local.map((x) => x.url), ['b', 'a']); assert.equal(m.fotos.length, 3);
});

test('mesa usada o con sobras: fuera si hay 8 fotos buenas; con pocas se queda', async () => {
  const con = async (k) => {
    let solo;
    const r = await materialQueSirve(NEG, { id: 9, brief: {} }, {
      assetsDe: async () => Array.from({ length: k }, (_, i) => foto(i + 1)),
      procesar: async (id, b, o) => { solo = o.solo; return { logo: null, fotos: [] }; },
      ver: async (c, url) => (/\D1\.jpg/.test(url) ? { sirve: true, calidad: 4, motivo: '', restos: true } : { sirve: true, calidad: 7, motivo: '' }),
    });
    return { solo, fuera: r.fuera.length };
  };
  const muchas = await con(9);
  assert.equal(muchas.fuera, 1); assert.ok(!muchas.solo.includes(1)); assert.equal(muchas.solo.length, 8);
  const pocas = await con(6);
  assert.equal(pocas.fuera, 0); assert.ok(pocas.solo.includes(1));
});
