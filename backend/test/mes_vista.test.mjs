// La imagen fija antes del video (31-dic-2026): dónde cae cada cosa, qué detecta y cómo lo acomoda. Lo que mide se comparó con cuadros de verdad, hechos con las letras y el código de quien hace el video.
import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import * as V from '../src/mes/vista.js';
import { FOTO_GRANDE } from '../src/mes/plantillas.js';

const real = typeof sharp.versions?.vips === 'string';
const foto = (id, x = {}) => ({ id: String(id), nombre: `platillo ${id}`, que: '', url: `https://x.mx/${id}.jpg`, ancho: 1080, alto: 1920, cara: null, ...x });
const pub = (x = {}) => ({ n: 1, ruta: 'fotos', formato: 'dinamico', escenas: [1, 2, 3].map((i) => ({ foto: String(i), pantalla: ['¿Dulce o *salado*?', 'Lleva dos horas', 'Recién salido'][i - 1], voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'x' }, ...x });
const mat = (...f) => ({ nombre: 'Café', giro: 'Cafetería', fotos: f });
const nada = async () => assert.fail('no debía pedir nada');

test('la caja de las letras cae donde cae en el video', () => {
  // Medidas del 31-dic-2026: ass.mjs de creador_video con ffmpeg y libass, la caja que ocupa el letrero en un cuadro de 1080x1920. [letra, recuadro, texto, x0, y0, x1, y1]
  const DE_VERDAD = [['montserrat', false, '¿Dulce o salado?', 272, 313, 810, 381], ['montserrat', false, 'Trae a quien siempre llega tarde', 322, 309, 758, 547], ['montserrat', true, 'Hay desayunos que se olvidan fácil', 288, 278, 792, 574], ['dmserif', false, 'Internacionalmente rico', 245, 314, 836, 464], ['dmserif', true, '¿Dulce o salado?', 283, 278, 797, 406],
    ['righteous', false, 'Lleva dos horas', 270, 310, 815, 380], ['righteous', true, 'Internacionalmente rico', 206, 278, 874, 490], ['poppins', false, '¿Quién trajo pan?', 372, 307, 710, 467], ['poppins', true, 'Café de olla', 368, 278, 712, 406]];
  for (const [letra, caja, pantalla, x0, y0, x1, y1] of DE_VERDAD) { const l = V.escena({ n: 1, ruta: 'fotos', formato: 'dinamico', letra, caja, escenas: [{ foto: '1', pantalla }], cta: {} }, 0, mat(foto(1))).letras; assert.ok(Math.abs(l.x0 - x0) <= 5 && Math.abs(l.x1 - x1) <= 5, `${letra} "${pantalla}": ${l.x0} a ${l.x1}`); assert.ok(Math.abs(l.y0 - y0) <= 10 && Math.abs(l.y1 - y1) <= 22, `${letra} "${pantalla}" alto: ${l.y0} a ${l.y1}`); }
});
test('ve lo que está mal sin gastar: foto que no llena, corte que parte el platillo, letras que no caben o tapan', () => {
  const que = (p, m) => V.problemas(p, m).map((x) => `${x.escena}: ${x.que}`).join(' | ');
  assert.equal(que(pub(), mat(foto(1), foto(2), foto(3))), '');
  assert.match(que(pub(), mat(foto(1), foto(2, { ancho: 1200, alto: 1200 }), foto(3))), /1: la foto no llena/);
  assert.match(que(pub(), mat(foto(1), foto(2), foto(3, { entera: { url: 'e', ancho: 3000, alto: 3000 }, corte: { izq: 0, der: 0.56 }, sujeto: { izq: 0.3, der: 0.9, arriba: 0.3, abajo: 0.8 } }))), /2: se corta lo principal/);
  assert.match(que(pub({ letra: 'righteous', escenas: [{ foto: '1', pantalla: 'Desafortunadamente rico', voz: '' }, { foto: '2', pantalla: '@panaderiaartesanaldelcentro', voz: '' }] }), mat(foto(1), foto(2))), /1: el letrero no cabe/);
  assert.match(que(pub(), mat(foto(1, { sujeto: { izq: 0.3, der: 0.7, arriba: 0.14, abajo: 0.24 } }), foto(2), foto(3))), /0: las letras tapan lo principal/);
  assert.match(que(pub({ cta: { titulo: 'Extraordinariamentebueno', accion: 'x', voz: '' } }), mat(foto(1), foto(2), foto(3))), /cta: el título del cierre no cabe/);
});
test('un corte: se recorta otra vez alrededor de lo principal, y ya no queda nada mal', async () => {
  const mala = foto(1, { entera: { url: 'https://x.mx/entera.jpg', ancho: 3000, alto: 3000 }, corte: { izq: 0, der: 0.56 }, sujeto: { izq: 0.5, der: 0.95, arriba: 0.4, abajo: 0.8 } }), m = mat(mala, foto(2), foto(3)), p = pub(), pide = [];
  const r = await V.previa(p, m, { como: 'sin_ia', pedir: nada, recortar: async (f, v) => { pide.push(v); return { url: 'https://x.mx/otra.jpg', ...v }; }, log: () => {} });
  assert.equal(pide.length, 1); assert.ok(pide[0].izq <= 0.5 && pide[0].der >= 0.95, JSON.stringify(pide[0])); assert.equal(p.escenas[0].encuadre.url, 'https://x.mx/otra.jpg'); assert.deepEqual(V.problemas(p, m), []); assert.match(r.hizo.join(), /otro encuadre/); assert.equal(p.escenas[0].pantalla, pub().escenas[0].pantalla, 'las palabras no se tocan');
  assert.deepEqual((await V.previa(p, m, { como: 'sin_ia', pedir: nada, recortar: nada })).hizo, [], 'si nada cambió no se repite');
});
test('una cara tapada: otro encuadre, otra foto que muestre lo mismo u otro estilo; nunca se queda encima', async () => {
  const cara = { arriba: 0.12, abajo: 0.24, varias: true }, m = mat(foto(1, { nombre: 'barista', que: 'barista sirviendo café', cara }), foto(2), foto(3), foto(4, { nombre: 'café', que: 'café servido en la barra, taza' })), p = pub({ escenas: [{ foto: '1', pantalla: 'El café de la barra', voz: 'Un café servido en la barra.' }, ...pub().escenas.slice(1)] });
  assert.match(V.problemas(p, m).map((x) => x.que).join(), /cara/); await V.previa(p, m, { como: 'sin_ia', pedir: nada, recortar: async () => null, log: () => {} });
  assert.equal(p.escenas[0].foto, '4'); assert.deepEqual(V.problemas(p, m), []);
  const g = { n: 2, ruta: 'graficos', detalle: true, formato: 'graf_letrero', escenas: [0, 1, 2].map(() => ({ foto: '1', pantalla: 'Hoy se antoja un pan recién hecho', voz: 'x' })), cta: { titulo: 'Ven', accion: 'x', voz: '' } }, abajo = mat(foto(1, { cara: { arriba: 0.6, abajo: 0.75 } }));
  assert.match(V.problemas(g, abajo).map((x) => x.que).join(), /sobre una cara/);
});
test('un letrero que no cabe cambia de letra, y los estilos no se amontonan', async () => {
  const p = pub({ letra: 'righteous', formato: 'carrusel', escenas: [{ foto: '1', pantalla: '@panaderiaartesanaldelcentro', voz: '' }, ...pub().escenas.slice(1)] }), m = mat(foto(1), foto(2), foto(3)); assert.match(V.problemas(p, m)[0].que, /no cabe/);
  await V.previa(p, m, { como: 'sin_ia', pedir: nada, log: () => {} }); assert.ok(!V.problemas(p, m).some((x) => /ancho/.test(x.que)), `${p.formato} ${p.letra}`); assert.ok(FOTO_GRANDE.includes(p.formato));
});
test('se puede apagar, y si algo falla el video se pide como estaba', async () => {
  const p = pub(), m = mat(foto(1), foto(2), foto(3)); assert.deepEqual(await V.previa(p, m, { como: 'no', pedir: nada }), { hizo: [], falla: null }); assert.equal(p.vista, undefined);
  const dicho = [], antes = structuredClone(p); const r = await V.previa(p, m, { como: 'si', bajar: async () => { throw new Error('sin red'); }, pedir: nada, log: (t) => dicho.push(t) }); assert.deepEqual(r, { hizo: [], falla: null }); assert.deepEqual(p, antes); assert.match(dicho.join(), /el video se pide como estaba/);
  const viejo = process.env.MES_IMAGEN_FIJA; process.env.MES_IMAGEN_FIJA = 'no'; assert.equal(V.modo(), 'no'); if (viejo === undefined) delete process.env.MES_IMAGEN_FIJA; else process.env.MES_IMAGEN_FIJA = viejo;
});
test('la mirada: una sola pregunta por hoja; lo que dice cuenta solo si está escrito y la foto no lo tiene', async () => {
  const p = pub({ escenas: [{ foto: '1', pantalla: 'Chilaquiles *verdes*', voz: 'Con salsa.' }, { foto: '2', pantalla: 'Ven temprano', voz: 'Abrimos.' }] }), m = mat(foto(1, { nombre: 'croissant' }), foto(2), foto(3)); let veces = 0;
  const c = (numero, x) => ({ numero, nombra: '', se_ve: true, cortado: false, tapado: false, ...x }), con = (cuadros) => V.mirarHoja({ jpg: Buffer.from('x'), escenas: [0, 1] }, p, m, { pedir: async (o) => { veces++; assert.equal(o.contenido.filter((x) => x.type === 'image').length, 1); return { data: { cuadros } }; } });
  assert.deepEqual(await con([c(1, { nombra: 'Chilaquiles', se_ve: false }), c(2, { nombra: 'molletes', se_ve: false })]), [{ escena: 0, que: 'no_se_ve', nombra: 'Chilaquiles' }], 'los molletes no están escritos'); assert.equal(veces, 1);
  assert.deepEqual(await V.mirarHoja({ jpg: Buffer.from('x'), escenas: [0] }, p, mat(foto(1, { nombre: 'chilaquiles con huevo' })), { pedir: async () => ({ data: { cuadros: [c(1, { nombra: 'Chilaquiles', se_ve: false })] } }) }), [], 'su descripción dice que sí son');
});
const jpg = (w, h, c = '#a06030') => sharp({ create: { width: w, height: h, channels: 3, background: c } }).jpeg().toBuffer();
test('con sharp de verdad: la hoja lleva un cuadro por escena, con sus letras donde van; y si nombra algo que ninguna foto enseña, avisa antes de gastar en el video', { skip: !real && 'necesita sharp' }, async () => {
  const p = pub(), m = mat(foto(1), foto(2), foto(3)), hoja = await V.componer(p, m, { bajar: async () => jpg(1080, 1920) }), i = await sharp(hoja.jpg).metadata(); assert.deepEqual([i.width, i.height, hoja.escenas], [3 * 324 + 24, 576, [0, 1, 2]]);
  const { data, info } = await sharp(hoja.jpg).raw().toBuffer({ resolveWithObject: true }), luz = (x, y) => data[(y * info.width + x) * info.channels + 2]; let claras = 0; for (let x = 80; x < 245; x++) for (let y = 92; y < 116; y++) if (luz(x, y) > 200) claras++; // Una máquina sin ninguna tipografía no dibuja letras: ahí solo cuenta que no se caiga.
  const sola = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80"><text x="10" y="60" font-size="60" font-family="Poppins, DejaVu Sans, sans-serif" fill="#fff">Mm</text></svg>')).raw().toBuffer(); if (sola.some((x) => x > 200)) assert.ok(claras > 100, `letras en su lugar: ${claras}`); let abajo = 0; for (let x = 80; x < 245; x++) for (let y = 300; y < 500; y++) if (luz(x, y) > 200) abajo++; assert.equal(abajo, 0);
  const q = pub({ escenas: [{ foto: '1', pantalla: 'Chilaquiles verdes', voz: 'x' }, ...pub().escenas.slice(1)] }), r = await V.previa(q, m, { como: 'si', bajar: async () => jpg(1080, 1920), pedir: async () => ({ data: { cuadros: [{ numero: 1, nombra: 'Chilaquiles', se_ve: false, cortado: false, tapado: false }] } }), log: () => {} }); assert.deepEqual([r.falla.escena, r.falla.nombra], [0, 'Chilaquiles']);
});
