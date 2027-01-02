// Cada falla se arregla en la parte que falló y la idea se queda (31-dic-2026): voz, foto, letras, gancho, cierre y guion; a la tercera se aparta. Todo simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/mes/arreglo.js';
import { corregir, juntar } from '../src/mes/guion.js';
import { armarPieza, FOTO_GRANDE } from '../src/mes/plantillas.js';
import { hacerUna } from '../src/mes/generar.js';
import { rechazar } from '../src/mes/revisor.js';
import { APRUEBA } from './ayuda/revisor.mjs';

const foto = (id, nombre, que = '') => ({ id: String(id), nombre, que, url: `https://x.mx/${id}.jpg`, ancho: 1080, alto: 1920 });
const m = { nombre: 'Café Sol', giro: 'Cafetería', fotos: [foto(1, 'capuchino', 'taza con espuma'), foto(2, 'croissant', 'pan sobre un plato'), foto(3, 'terraza', 'mesas afuera'), foto(4, 'chilaquiles', 'plato con salsa verde'), foto(5, 'pastel', 'rebanada de chocolate')], productos: [], resenas: [], preguntas: [], publicaciones: [], redes: {}, direccion: {} };
const pub = (x = {}) => ({ n: 4, dia: 4, estado: 'pendiente', intentos: 0, formato: 'dinamico', ruta: 'fotos', angulo: 'producto', tema: 'el desayuno', fuente: { cita: 'foto 1' }, texto: 'El desayuno se platica despacio.', objetivo: 'Que se le antoje.',
  escenas: [{ foto: '1', pantalla: 'Primero el *café*', voz: 'Todo empieza con un capuchino.' }, { foto: '2', pantalla: 'Luego los *chilaquiles*', voz: 'Después llegan los chilaquiles.' }, { foto: '3', pantalla: 'Y la terraza', voz: 'Y se platica en la terraza.' }], cta: { titulo: 'Ven a desayunar', accion: 'Escríbenos', voz: 'Escríbenos y aparta tu mesa.' }, ...x });
const n = { id: 1, folio: 'aaaa11', nombre: 'Café Sol' }, DICE = 'Todo empieza con un capuchino. Después llegan los chilaquiles. Y se platica en la terraza. Escríbenos y aparta tu mesa.';
const armar = (mas = {}) => { const pedidas = []; return { pedidas, deps: { ...APRUEBA, pieza: async (_, ref, p) => { pedidas.push({ ref, p }); return { url: `u-${ref}` }; }, bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/x'], duracion: 12 }), mirar: async () => ({ ok: true, motivos: [] }), oir: async () => DICE, guardarImagen: async () => 'i', ...mas } }; };
const idea = (p) => [p.tema, p.angulo, p.fuente.cita, p.objetivo, p.texto];
const palabras = (p) => p.escenas.map((e) => [e.pantalla, e.voz]);
const no = (...motivos) => async () => ({ aprobada: false, motivos });

test('la voz: otra toma de la frase que salió mal, con el mismo guion, las mismas fotos y el mismo estilo', async () => {
  const x = armar({ oir: async () => 'Todo empieza con un capuchino. Y se platica en la terraza. Escríbenos y aparta tu mesa.', revisarPieza: no('voz: se come los chilaquiles') }), p = await hacerUna(n, '2027-01', pub(), m, { deps: x.deps, estricta: true });
  assert.equal(p.estado, 'pendiente'); assert.deepEqual([idea(p), palabras(p), p.escenas.map((e) => e.foto), p.formato, p.sin], [idea(pub()), palabras(pub()), ['1', '2', '3'], 'dinamico', undefined]);
  assert.deepEqual(p.tomas, { 1: 1 }, 'solo la segunda');
  await hacerUna(n, '2027-01', p, m, { deps: x.deps, estricta: true });
  const [a, b] = x.pedidas; assert.notEqual(a.ref, b.ref, 'con la misma referencia regresaría el mismo video');
  const sin = (q) => q.p.cuerpo.escenas.map(({ emocion, ...e }) => e); assert.deepEqual(sin(a), sin(b)); assert.deepEqual(b.p.cuerpo.escenas.map((e) => Boolean(e.emocion)), [false, true, false, false], 'las otras frases salen de lo ya grabado');
});
test('la foto que no muestra lo que se dice: otra que sí lo muestre; si no hay, se corrige solo esa frase', async () => {
  const falla = (nombra) => async () => ({ ok: false, falso: true, motivos: [`dice ${nombra} y se ve otra cosa`], fallas: [{ detalle: `dice ${nombra} y se ve otra cosa`, nombra }] });
  const con = await hacerUna(n, '2027-01', pub(), m, { deps: armar({ mirar: falla('chilaquiles') }).deps, estricta: true });
  assert.equal(con.estado, 'pendiente'); assert.deepEqual([idea(con), palabras(con), con.escenas.map((e) => e.foto), con.formato], [idea(pub()), palabras(pub()), ['1', '4', '3'], 'dinamico']);
  const sinEsa = { ...m, fotos: m.fotos.filter((f) => f.id !== '4') }, sin = await hacerUna(n, '2027-01', pub(), sinEsa, { deps: armar({ mirar: falla('chilaquiles') }).deps, estricta: true });
  assert.equal(sin.estado, 'reescribir'); assert.deepEqual(sin.corrige.toca, { escenas: [1], cta: false, todo: false }); assert.deepEqual([idea(sin), sin.escenas], [idea(pub()), pub().escenas]); assert.match(sin.nota, /es la misma idea/); assert.doesNotMatch(sin.nota, /Escribe otra/);
});
test('las letras, la imagen o una cara tapada: solo el acomodo', async () => {
  for (const motivo of ['legible: letras cortadas', 'imagen: se ve chica', 'cara: el título tapa los ojos']) {
    const p = await hacerUna(n, '2027-01', pub(), m, { deps: armar({ revisarPieza: no(motivo) }).deps, estricta: true });
    assert.equal(p.estado, 'pendiente', motivo); assert.deepEqual([idea(p), p.escenas, p.cta], [idea(pub()), pub().escenas, pub().cta]); assert.notEqual(p.formato, 'dinamico'); assert.ok(FOTO_GRANDE.includes(p.formato)); assert.equal(p.tomas, undefined);
  }
});
test('el gancho y el cierre: solo esa escena; un criterio del guion: el mismo guion con su motivo; si no se sabe, primero el acomodo y luego el guion', async () => {
  const con = async (motivo, x = {}) => hacerUna(n, '2027-01', pub(x), m, { deps: armar({ revisarPieza: no(motivo) }).deps, estricta: true });
  assert.deepEqual((await con('gancho: genérico')).corrige.toca, { escenas: [0], cta: false, todo: false });
  assert.deepEqual((await con('cierre: pide dos cosas')).corrige.toca, { escenas: [], cta: true, todo: false });
  const g = await con('una_idea: habla de dos cosas'); assert.deepEqual([g.estado, g.corrige.toca.todo, g.corrige.causa], ['reescribir', true, 'guion']); assert.deepEqual(idea(g), idea(pub()));
  const o = await con('publicable: no la publicaría'); assert.deepEqual([o.estado, o.formato === 'dinamico', o.corrige], ['pendiente', false, undefined]);
  assert.equal((await con('publicable: no la publicaría', { intentos: 1, revisor: { guion_no: 0, pieza_no: 1, motivos: [] } })).estado, 'reescribir');
});
test('a la tercera se aparta con su causa, sin cambiar de idea; al que se estaba rehaciendo se le queda el de antes', async () => {
  let p = pub(); const x = armar({ revisarPieza: no('legible: letras cortadas') });
  for (let i = 0; i < 3; i++) p = await hacerUna(n, '2027-01', p, m, { deps: x.deps, estricta: true });
  assert.deepEqual([p.estado, p.apartada.causa, p.apartada.detalle.includes('letras cortadas'), x.pedidas.length], ['apartada', 'letras', true, 3]); assert.ok(!Number.isNaN(Date.parse(p.apartada.en))); assert.deepEqual([idea(p), p.video, p.en_revision], [idea(pub()), undefined, undefined]);
  let v = pub(); const y = armar({ oir: async () => 'nada que ver con lo escrito' }); for (let i = 0; i < 3; i++) v = await hacerUna(n, '2027-01', v, m, { deps: y.deps, estricta: true });
  assert.deepEqual([v.estado, v.apartada.causa, y.pedidas.length], ['apartada', 'voz', 3], 'sin operadora, la voz que no dice su texto no pasa ni al último intento');
  const w = await hacerUna(n, '2027-01', pub({ intentos: 2, anterior: { texto: 'el de antes', video: 'viejo' } }), m, { deps: x.deps }); assert.deepEqual([w.estado, w.video, w.apartada], ['lista', 'viejo', undefined]);
});
test('el publicador caído no gasta intentos ni cambia nada; si no se pudo bajar, se pide el mismo', async () => {
  const p = await hacerUna(n, '2027-01', pub(), m, { deps: armar({ pieza: async () => { throw new Error('publicador 502: x'); } }).deps, estricta: true }); assert.deepEqual([p.estado, p.intentos, p.formato, p.sin], ['pendiente', 0, 'dinamico', undefined]);
  let falla = true; const x = armar({ bajar: async () => { if (falla) throw new Error('video 403'); } }), q = await hacerUna(n, '2027-01', pub(), m, { deps: x.deps }); assert.deepEqual([q.estado, q.intentos, q.formato], ['pendiente', 1, 'dinamico']);
  falla = false; await hacerUna(n, '2027-01', q, m, { deps: x.deps }); assert.deepEqual([q.estado, q.intentos, new Set(x.pedidas.map((r) => r.ref)).size], ['lista', 1, 1]);
});
test('solo si repite la idea de otra se escribe otra', () => {
  const p = pub(); rechazar(p, ['distinta: dice lo mismo que la 3'], 'guion'); assert.equal(p.corrige, undefined); assert.match(p.nota, /Escribe otra/);
  const q = pub(); rechazar(q, ['objetivo: no antoja'], 'guion'); assert.equal(q.corrige.toca.todo, true); assert.match(q.nota, /es la misma idea/);
});
test('corregir le pide a la IA esa misma publicación y no deja que cambie lo que no falló', async () => {
  const vio = [], otra = { ...pub(), tema: 'otro tema', angulo: 'pregunta', texto: 'Otro texto que nadie pidió cambiar, con otras palabras.', escenas: pub().escenas.map((e, i) => ({ foto: '5', pantalla: ['¿Y tú *qué* pides?', 'Cambió', 'Cambió'][i], voz: ['¿Tú con qué empiezas el día?', 'Cambió.', 'Cambió.'][i] })), cta: { titulo: 'Cambió', accion: 'Cambió', voz: 'Cambió.' } };
  const pedir = async (o) => { if (o.schema?.properties?.publicaciones && /no pasó la revisión/.test(o.contenido)) { vio.push(o.contenido); return { data: { publicaciones: [otra] } }; } return { data: { revision: [{ publicacion: 1, afirmaciones: [] }] } }; };
  const toca = { escenas: [0], cta: false, todo: false }, g = await corregir(pub(), m, { motivos: ['gancho: genérico'], toca, pedir, log: () => {} });
  assert.match(vio[0], /MISMA idea/); assert.match(vio[0], /gancho: genérico/); assert.match(vio[0], /Cambia solo la escena 1/);
  assert.ok(g, 'quedó'); assert.deepEqual(idea(g), idea(pub())); assert.match(g.escenas[0].pantalla, /qué/); assert.deepEqual([g.escenas.slice(1), g.cta, g.escenas[0].foto], [pub().escenas.slice(1), pub().cta, '1']);
  const j = juntar(pub(), otra, toca); assert.deepEqual([idea(j), j.escenas[0].foto, j.escenas[1], j.cta], [idea(pub()), '1', pub().escenas[1], pub().cta]);
  assert.equal(await corregir(pub(), m, { motivos: ['x'], toca, parar: () => 'tope', pedir: async () => assert.fail('con el tope encima no se pide nada') }), null);
});
test('tres seguidas apartadas por la misma causa detienen; con una buena en medio o por causas distintas, no', () => {
  const ap = (k, causa, min) => ({ n: k, estado: 'apartada', apartada: { causa, detalle: `d${k}`, en: `2027-01-01T00:0${min}:00.000Z` } }), ok = (k, min) => ({ n: k, estado: 'lista', hecha_en: `2027-01-01T00:0${min}:00.000Z` });
  const r = A.racha([ok(1, 1), ap(2, 'voz', 2), ap(5, 'voz', 3), ap(3, 'voz', 4), { n: 9, estado: 'pendiente' }]); assert.deepEqual([r.causa, r.detalle, r.dias], ['voz', 'd3', [2, 5, 3]]); assert.ok(r.en);
  assert.equal(A.racha([ap(2, 'voz', 2), ap(3, 'voz', 3), ap(4, 'foto', 4)]), null); assert.equal(A.racha([ap(2, 'voz', 2), ok(1, 3), ap(3, 'voz', 4), ap(4, 'voz', 5)]), null); assert.equal(A.racha([ap(2, 'voz', 2), ap(3, 'voz', 3)]), null);
  const sinNombre = (d) => A.racha([1, 2, 3].map((k) => { const p = ap(k, 'otro', k); p.apartada.detalle = d(k); return p; })); assert.equal(sinNombre((k) => `algo ${k}`), null, 'tres cosas distintas sin nombre no son la misma causa'); assert.equal(sinNombre(() => 'tiene un tramo en negro').causa, 'otro');
  assert.equal(A.racha([1, 2, 3].map((k) => { const p = ap(k, 'voz', k); p.apartada.contada = true; return p; })), null, 'ya se revisaron');
});
test('de qué escena habla la falla', () => {
  const p = pub(); assert.equal(A.escenaDe(p, { detalle: 'dice "chilaquiles" y se ve un pan' }), 1); assert.equal(A.escenaDe(p, { detalle: 'x', cita: 'Ven a desayunar' }), 'cta'); assert.equal(A.escenaDe(p, { detalle: 'x', cuadro: 1 }), 0); assert.equal(A.escenaDe(p, { detalle: 'se ve mal' }), null);
  assert.deepEqual(A.malOidas(p, null), [0, 1, 2, 'cta']); assert.equal(armarPieza({ ...p, tomas: { cta: 1 } }, 'dinamico', m, { voz: 'v' }).cuerpo.escenas.at(-1).emocion?.length > 5, true);
});
test('una de texto animado se corrige con su cifra y su lista aunque el mes ya vaya por fotos, y lo que pide el dueño también les llega', async () => {
  const { retocar } = await import('../src/mes/guion.js'), de = pub({ ruta: 'graficos', detalle: false, escenas: [{ foto: '1', pantalla: '¿Qué *pides*?', voz: 'Todo empieza con un capuchino.' }, { foto: '1', pantalla: 'estrellas en Google', cifra: '4.8', voz: 'Cuatro punto ocho estrellas en Google.' }, { foto: '1', pantalla: 'Para el *antojo*', items: ['Capuchino', 'Croissant'], voz: 'Capuchino y croissant.' }] });
  const responde = (x) => async (o) => ({ data: o.schema?.properties?.publicaciones ? { publicaciones: [x] } : { revision: [{ publicacion: 1, afirmaciones: [] }] } }), datos = { ...m, resenas: [], productos: ['Capuchino', 'Croissant', 'Calificación 4.8'] };
  const g = await corregir(de, { ...datos, ruta: 'fotos' }, { motivos: ['guion: x'], toca: { escenas: [1], cta: false, todo: false }, pedir: responde({ ...de, escenas: de.escenas.map((e, i) => (i === 1 ? { ...e, pantalla: 'estrellas de sus clientes' } : e)) }), log: () => {} });
  assert.deepEqual([g?.escenas[1].cifra, g?.escenas[1].pantalla, g?.escenas[2].items.length, g?.ruta], ['4.8', 'estrellas de sus clientes', 2, 'graficos']);
  const [r] = await retocar([de], { ...datos, ruta: 'fotos' }, ['quita el croissant, ya no lo vendemos'], { pedir: responde({ ...de, escenas: de.escenas.map((e, i) => (i === 2 ? { ...e, foto: '3', items: ['Capuchino', 'Pastel'], voz: 'Capuchino y pastel.' } : { ...e, foto: '3' })) }), log: () => {} });
  assert.deepEqual(r?.escenas[2].items, ['Capuchino', 'Pastel']); assert.deepEqual([r.mismoVideo, r.escenas[2].foto, r.escenas[1].cifra], [false, '1', '4.8']);
});
test('el publicador que no contesta a tiempo está caído: no es una falla del video ni se paga otro', async () => {
  const antes = globalThis.fetch, clave = process.env.PUBLICADOR_SERVICIO_CLAVE; process.env.PUBLICADOR_SERVICIO_CLAVE = 'x'; globalThis.fetch = async () => { throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' }); };
  try { const { pieza } = await import('../src/mes/generar.js'), p = await hacerUna(n, '2027-01', pub(), m, { deps: { ...armar().deps, pieza } }); assert.deepEqual([p.estado, p.intentos, p.formato, p.sin], ['pendiente', 0, 'dinamico', undefined]); assert.match(p.motivo, /^publicador 504/); } finally { globalThis.fetch = antes; if (clave === undefined) delete process.env.PUBLICADOR_SERVICIO_CLAVE; else process.env.PUBLICADOR_SERVICIO_CLAVE = clave; }
});
