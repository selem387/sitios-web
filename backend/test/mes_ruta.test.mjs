// Las dos rutas de los negocios del anuncio según sus fotos (31-dic-2026): cuál toca, cómo se reparten, que con pocas no se repita la misma cerca y que los videos de texto no hablen de la foto.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/mes/ruta.js';
import { armarPieza, contraste, conFotoDe, FOTO_GRANDE, GRAFICOS, porClave, repartir } from '../src/mes/plantillas.js';
import { escribir } from '../src/mes/guion.js';
import { fila } from '../src/mes/ideas.js';

const foto = (id, x = {}) => ({ id: String(id), nombre: `platillo ${id}`, que: `plato número ${id}`, url: `https://x.mx/${id}.jpg`, ancho: 1080, alto: 1920, ...x }), fotos = (k, x) => Array.from({ length: k }, (_, i) => foto(i + 1, x));
test('solo los que llegaron por el anuncio y no son de una agencia', () => {
  assert.deepEqual([R.delAnuncio({ anuncio_en: 'x' }), R.delAnuncio({ anuncio_en: 'x', agencia: 3 }), R.delAnuncio({}), R.delAnuncio(null)], [true, false, false, false]);
});
test('buena es la que llena la pantalla, no se corta y enseña algo; con doce alcanza', () => {
  assert.equal(R.buena(foto(1)), true); assert.equal(R.buena(foto(1, { ancho: 1920, alto: 1080 })), false, 'acostada'); assert.equal(R.buena(foto(1, { corta: true })), false, 'no cabe su platillo'); assert.equal(R.buena(foto(1, { nombre: 'pasillo', que: 'pasillo vacío' })), false);
  assert.equal(R.buena(foto(1, { entera: { ancho: 600, alto: 800, url: 'e' } })), false, 'la original era chica');
  const doce = R.escogerRuta(fotos(R.MIN_BUENAS)); assert.deepEqual([doce.cual, doce.buenas, doce.de], ['fotos', 12, 12]); assert.equal(R.escogerRuta(fotos(11)).cual, 'graficos'); assert.equal(R.escogerRuta([...fotos(11), foto(20, { ancho: 1600, alto: 900 })]).cual, 'graficos', 'cuentan las buenas, no todas');
});
test('con buenas fotos cada publicación recibe las suyas, sin repetir la de al lado, y la primera abre con la mejor', () => {
  const l = [foto(1, { nombre: 'terraza', que: 'mesas' }), ...fotos(13).slice(1), foto(50, { nombre: 'chilaquiles verdes', origen: 'dueno' })], van = R.repartirFotos(l, 30, { primera: true });
  assert.equal(van.length, 30); assert.equal(van[0][0], '50'); for (const v of van) assert.equal(new Set(v).size, 3); for (let i = 1; i < 30; i++) assert.ok(!van[i].some((f) => van[i - 1].includes(f)), `${i} repite la de antes`);
  const uso = new Map(); van.flat().forEach((f) => uso.set(f, (uso.get(f) || 0) + 1)); assert.ok(Math.max(...uso.values()) - Math.min(...uso.values()) <= 4, 'parejo');
});
// Hasta el 2-ene-2027 una de cada vuelta iba sin foto; Sebastián pidió corregirlo: todas llevan la suya, menos una de cada dos si solo hay una foto.
test('con pocas fotos todas llevan una, y la misma no sale en publicaciones seguidas', () => {
  for (const k of [1, 2, 3, 5, 9]) {
    const ps = Array.from({ length: 30 }, (_, i) => ({ n: i + 1, ruta: 'graficos', escenas: [0, 1, 2].map(() => ({ foto: '1', pantalla: 'x', voz: 'y' })) })); R.ponerDetalle(ps, fotos(k));
    const ult = new Map(); let con = 0; ps.forEach((p, i) => { assert.equal(new Set(p.escenas.map((e) => e.foto)).size, 1); if (!p.detalle) return; con++; const f = p.escenas[0].foto; if (ult.has(f)) assert.ok(i - ult.get(f) >= Math.min(R.DISTANCIA, Math.max(2, k)), `${k} fotos: la ${f} a ${i - ult.get(f)}`); ult.set(f, i); });
    assert.equal(con, k === 1 ? 15 : 30, `${k} fotos: ${con} con foto`);
    // Una que se escribe otra vez a la mitad tampoco queda junto a la misma.
    delete ps[10].detalle; R.ponerDetalle(ps, fotos(k)); if (ps[10].detalle) for (const j of [9, 11]) assert.ok(!(ps[j].detalle && ps[j].escenas[0].foto === ps[10].escenas[0].foto));
  }
});
test('los de pocas fotos son de texto animado: la foto en una sola escena a pantalla completa, o ninguna; variados y sin los acomodos que salieron mal', () => {
  const m = { nombre: 'Café', giro: 'Cafetería', whatsapp: '9990000000', contacto: '@cafe', fotos: fotos(3), redes: {}, direccion: {} };
  const ps = Array.from({ length: 30 }, (_, i) => ({ n: i + 1, ruta: 'graficos', escenas: [{ pantalla: '¿Pan o café?', voz: 'a' }, { pantalla: 'Dos días', voz: 'b', ...(i % 3 ? {} : { cifra: '48 h' }) }, { pantalla: 'Lleva', voz: 'c', ...(i % 2 ? {} : { items: ['Harina', 'Agua'] }) }].map((e) => ({ foto: '1', ...e })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'd' } }));
  R.ponerDetalle(ps, m.fotos); assert.ok(ps.every((p) => p.detalle)); for (const p of ps.filter((_, i) => i % 5 === 4)) p.detalle = false; // las que se corrigieron y no fueron con ninguna
  const l = repartir(ps, { fotos: 3 }), tipos = new Set();
  ps.forEach((p, i) => { const { tipo, cuerpo } = armarPieza(p, l[i], m, { voz: 'v' }), con = cuerpo.escenas.filter((e) => e.foto); assert.equal(porClave.get(l[i]).tipo, 'grafico'); assert.equal(con.length, p.detalle ? 1 : 0); if (con[0]) assert.equal(con[0].tipo, 'gancho', 'cualquier otra escena con foto deja un panel vacío'); assert.equal(tipo, p.detalle ? 'motion' : 'retencion'); assert.equal(cuerpo.formato, '9:16'); cuerpo.escenas.forEach((e) => tipos.add(e.tipo)); if (i) assert.notEqual(l[i], l[i - 1]); assert.equal(conFotoDe({ ...p, formato: l[i] }, l[i]) >= 0, p.detalle); });
  assert.deepEqual([...tipos].sort(), ['cta', 'dato', 'gancho', 'lista', 'pregunta', 'texto']); assert.ok(new Set(l).size >= 6); assert.ok(GRAFICOS.length >= 9);
  const f = Array.from({ length: 10 }, (_, i) => ({ n: i + 1, ruta: 'fotos', escenas: [1, 2, 3].map((k) => ({ foto: String(k), pantalla: 'x', voz: 'y' })) })); assert.ok(repartir(f, { fotos: 14 }).every((c) => FOTO_GRANDE.includes(c)));
});
test('al escribir: con fotos, cada publicación sabe cuáles son las suyas; con pocas, cuál es la única que lleva; los demás meses se piden igual que antes', async () => {
  const m = { nombre: 'Café', giro: 'Cafetería', fotos: fotos(13), productos: ['Café de olla'], resenas: [], preguntas: [], publicaciones: [], redes: {}, direccion: {} }, vio = {};
  for (const ruta of ['fotos', 'graficos', undefined]) { vio[ruta] = null; await escribir({ ...m, ruta }, { cuantas: 1, vueltas: 1, pedir: async (o) => { vio[ruta] ||= o; return { data: { publicaciones: [] } }; }, log: () => {} }).catch(() => {}); }
  assert.match(vio.fotos.contenido, /CON QUÉ FOTOS VA CADA UNA/); assert.doesNotMatch(vio.graficos.contenido, /CON QUÉ FOTOS/); assert.match(vio.graficos.contenido, /CUÁL ES LA FOTO DE CADA UNA, en ese orden\nPublicación 1: foto \d+\n/); assert.match(vio.graficos.system, /ya está escogida/); assert.doesNotMatch(vio.undefined.contenido, /CON QUÉ FOTOS/); assert.notEqual(vio.graficos.system, vio.undefined.system); assert.ok(!JSON.stringify(vio.undefined.schema).includes('cifra')); assert.ok(JSON.stringify(vio.graficos.schema).includes('cifra'));
  // Con las ideas ya calificadas (ideas.js) es igual: cada una lleva sus tres fotos, primero en la que se ve.
  const idea = { n: 1, angulo: 'producto', tipo: 'producto', tema: 'platillo 7 a media tarde', idea: 'x', concreto: 'platillo 7', cita: 'plato número 7', fotos: ['7'], puntos: 80 }, encargo = (ruta) => { const f = fila({ elegidas: [idea], reservas: [] }, { ...m, ruta }); return f.encargo(f.tomar(1)); };
  const conFotos = /sus fotos: (\d+), (\d+), (\d+)\. Escribe cada escena para la suya/.exec(encargo('fotos')); assert.equal(conFotos[1], '7'); assert.equal(new Set(conFotos.slice(1, 4)).size, 3); assert.match(encargo('graficos'), /su foto: 7 \(platillo 7\), detrás de la escena 1 o de la 2 *\n/); assert.match(encargo(undefined), /fotos donde se ve: 7/);
});
test('con pocas fotos, la de detalle es una de lo que habla esa publicación si la hay, sin juntar la misma', () => {
  const l = [foto(1, { nombre: 'latte con espuma', que: 'taza blanca' }), foto(2, { nombre: 'croissant relleno', que: 'plato' }), foto(3, { nombre: 'terraza', que: 'mesas' }), foto(4, { nombre: 'chilaquiles verdes', que: 'plato' })], dice = ['El croissant de siempre', 'Unos chilaquiles', 'Llueve y ya', 'Tu latte', 'Otro croissant', 'Más chilaquiles'];
  const ps = dice.map((t, i) => ({ n: i + 1, ruta: 'graficos', escenas: [{ foto: '1', pantalla: 'Hoy', voz: t }, { foto: '1', pantalla: 'x', voz: 'y' }] })); R.ponerDetalle(ps, l);
  assert.deepEqual([0, 1, 3, 4, 5].map((i) => ps[i].detalle && ps[i].escenas[0].foto), ['2', '4', '1', '2', '4']);
});
test('en los de puro texto la palabra resaltada se lee: blanco sobre su color, aunque sea amarillo', () => {
  const m = { nombre: 'Café', giro: 'Cafetería', whatsapp: '9990000000', fotos: fotos(3), redes: {}, direccion: {} }, p = { n: 1, ruta: 'graficos', detalle: false, escenas: [0, 1].map(() => ({ foto: '1', pantalla: 'El *latte*', voz: 'a b c' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'd' } };
  for (const colores of [['#1b2452', '#ffcc33'], ['#17130f', '#fff176'], []]) for (const f of GRAFICOS.filter((x) => x.foto_en === null)) { const [fondo, acento] = armarPieza(p, f.clave, m, { colores, voz: 'v' }).cuerpo.marca.colores; assert.ok(contraste('#ffffff', acento) >= 2 && contraste(acento, fondo) >= 3, `${acento} sobre ${fondo}: ${contraste('#ffffff', acento).toFixed(2)}`); }
  assert.equal(armarPieza({ ...p, detalle: true }, 'graf_letrero', m, { colores: ['#1b2452', '#ffcc33'], voz: 'v' }).cuerpo.marca.colores[1], '#ffcc33', 'con foto va su color tal cual');
});

test('las fotos horizontales de cámara llenan la pantalla si su platillo cabe; si no, se quedan como estaban y no cuentan', async () => {
  const { respetarSujeto } = await import('../src/mes/recorte.js'), ancha = (i, sujeto, x = {}) => foto(i, { ancho: 1080, alto: 1350, entera: { url: `https://x.mx/e${i}.jpg`, ancho: 3000, alto: 2000 }, corte: { izq: 0.23, der: 0.77 }, sujeto, ...x }), l = [];
  for (let i = 1; i <= 40; i++) l.push(ancha(i, i <= 30 ? { izq: 0.35, der: 0.65, arriba: 0.2, abajo: 0.9 } : { izq: 0.05, der: 0.95, arriba: 0.2, abajo: 0.9 }));
  assert.equal(R.escogerRuta(l).cual, 'graficos'); const hechos = []; await respetarSujeto(l, { recortar: async (f, v) => { hechos.push(v); return { url: `https://x.mx/r${f.id}.jpg`, ...v }; } });
  assert.deepEqual([hechos.length, R.escogerRuta(l).cual, R.escogerRuta(l).buenas], [30, 'fotos', 30]); assert.deepEqual([l[0].ancho, l[0].alto, l[0].corta], [1080, 1920, false]); assert.ok(l[0].corte.izq <= 0.35 + 0.03 && l[0].corte.der >= 0.65 - 0.03); assert.deepEqual([l[35].alto, l[35].corta, l[35].url], [1350, true, 'https://x.mx/36.jpg']);
  const salon = [ancha(1, { izq: 0.35, der: 0.65, arriba: 0.2, abajo: 0.9 })]; await respetarSujeto(salon, { anchas: false, recortar: () => assert.fail('en un salón, un antes y después perdería una mitad') }); assert.deepEqual([salon[0].alto, salon[0].corta], [1350, false]);
});
test('con doce fotos o más, la misma no vuelve antes de tres publicaciones, aunque se parezcan', () => {
  for (const k of [12, 13, 20, 40]) { const l = Array.from({ length: k }, (_, i) => foto(i + 1, { nombre: `${['latte', 'croissant', 'terraza', 'chilaquiles', 'pastel'][i % 5]} ${i}`, que: 'x' })), van = R.repartirFotos(l, 30, { primera: true }), ult = new Map(); van.forEach((v, i) => v.forEach((x) => { if (ult.has(x)) assert.ok(i - ult.get(x) >= 3, `${k} fotos: la ${x} en ${ult.get(x)} y ${i}`); ult.set(x, i); })); }
});
