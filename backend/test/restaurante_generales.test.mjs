// 17-dic-2026 (Sebastián: "apruébalas todas", menos A–F y Spectral; "la cantidad de propuestas que vamos a generar son
// mínimo 6"): las plantillas generales aprobadas también salen para restaurantes, hasta llegar a 6 por negocio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
delete process.env.RESTAURANTE_AF;
process.env.RENDER_URL = ''; process.env.PUBLIC_URL = 'https://ejemplo.test';
const { renderPropuestas, generalesRestaurante, esGeneralRestaurante, briefRestauranteGeneral, MINIMO_PROPUESTAS } = await import('../src/generador/propuestas_html.js');
const { APROBADAS_RESTAURANTE } = await import('../src/prospectos/rehacer_aprobadas.js');

const foto = (n, extra = {}) => ({ url: `https://x.test/${n}.jpg`, ancho: 1200, alto: 900, alt: `Foto ${n}`, tipo: 'foto_producto', clave: `a${n}`, ...extra });
const brief = { negocio: { nombre: 'Café Prueba', arquetipo: 'restaurante', ciudad: 'Mérida' }, contacto: { whatsapp: '5219990000000' }, marca: { estilo: 'calido' } };
const mat = () => ({ logo: null, logos_extra: [], colores: ['#7A3E2B'], hero: foto(1, { tipo: 'foto_local' }), fundador: null,
  fotos: [foto(2, { nombre: 'Latte' }), foto(3, { nombre: 'Frappé' }), foto(4, { nombre: 'Pay' }), foto(7, { tipo: 'foto_local' }), foto(8, { tipo: 'foto_local' })], trabajos: [], equipo: [],
  local: [foto(5, { tipo: 'foto_local' }), foto(6, { tipo: 'foto_local' })],
  resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [],
  menu_texto: [{ seccion: 'Bebidas', items: [{ nombre: 'Latte', precio: '$55' }, { nombre: 'Frappé', precio: '$70' }, { nombre: 'Americano', precio: '$40' }] }, { seccion: 'Postres', items: [{ nombre: 'Pay de queso', precio: '$65', descripcion: 'De la casa' }] }] });
const textos = { variantes: Array.from({ length: 6 }, (_, k) => ({ titular: `Café de especialidad ${k}`, subtitulo: 'En el centro', cta: 'Pide por WhatsApp' })), info: [] };

test('la lista de generales para restaurante no trae A–F, G, S ni plantillas de restaurante', () => {
  const g = generalesRestaurante();
  assert.ok(g.length >= 10, g.join());
  for (const l of g) {
    assert.ok(!/^[A-G]$/.test(l) && l !== 'S', l);
    assert.ok(esGeneralRestaurante(l), `${l} debe ser general`);
  }
  for (const l of ['AG', 'AI', 'AJ', 'AK', 'P', 'A', 'B', 'F']) assert.equal(esGeneralRestaurante(l), false, l);
});

test('las aprobadas de restaurante para completar negocios incluyen las generales', () => {
  assert.deepEqual(APROBADAS_RESTAURANTE.slice(0, 4), ['AG', 'AI', 'AJ', 'AK']);
  for (const l of generalesRestaurante()) assert.ok(APROBADAS_RESTAURANTE.includes(l), l);
});

test('el menú pasa como lista de platillos con precio a las plantillas generales', () => {
  const b = briefRestauranteGeneral(brief, mat());
  assert.equal(b.oferta.items.length, 4);
  assert.deepEqual(b.oferta.items[0], { nombre: 'Latte', precio: '$55', descripcion_corta: '' });
  assert.equal(b.negocio.arquetipo, 'restaurante');
});

test('restaurante nuevo: salen por lo menos 6 propuestas, sin repetir plantilla ni A–F', async () => {
  const r = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo' });
  const letras = r.paginas.map((p) => p.letra);
  assert.ok(letras.length >= MINIMO_PROPUESTAS, letras.join());
  assert.equal(new Set(letras).size, letras.length, letras.join());
  assert.deepEqual(letras.filter((l) => /^[A-F]$/.test(l)), []);
  // 17-dic-2026: con CD–CG ya hay 8 propias de restaurante; las generales entran solo si faltan (ver la prueba de abajo).
  for (const l of ['CD', 'CE', 'CF', 'CG']) assert.ok(letras.includes(l), letras.join());
  for (const p of r.paginas) assert.ok(/Café Prueba/.test(p.html), p.letra);
});

test('restaurante: una general pedida por su letra (más propuestas o sitio en vivo) se arma con el menú', async () => {
  const l = generalesRestaurante()[0];
  const r = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo', solo: [l] });
  assert.deepEqual(r.paginas.map((p) => p.letra), [l]);
  assert.match(r.paginas[0].html, /Latte/);
  const mix = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo', solo: ['AG', l] });
  assert.deepEqual(mix.paginas.map((p) => p.letra).sort(), ['AG', l].sort());
});

test('restaurante: respeta las letras excluidas al completar', async () => {
  const ex = generalesRestaurante().slice(0, 3);
  const r = await renderPropuestas(brief, mat(), textos, { mapa: { ...(await import('../src/generador/giros/index.js')).mapaNuevo(brief), excluir: ex } });
  for (const l of ex) assert.ok(!r.paginas.some((p) => p.letra === l), l);
});

test('completar con hasta: agrega en orden solo hasta tener esas propuestas a la vista; la que no pasa deja lugar', async () => {
  const { completarAprobadas } = await import('../src/prospectos/rehacer_aprobadas.js');
  let fila = { id: 1, folio: 'x1', token: 'tok', entrevista_id: 9, opciones: [{ letra: 'AG' }, { letra: 'AI' }, { letra: 'AK' }, { letra: 'AJ' }], ocultas: [2] };
  const pedidas = [];
  const db = { porId: async () => fila, actualizar: async (_, c) => { fila = { ...fila, ...c }; } };
  const r = await completarAprobadas(fila, {
    hasta: 6, letras: ['AG', 'AI', 'AJ', 'AK', 'P', 'AF', 'CC', 'I', 'Z'],
    entrevista: { id: 9, brief: {} }, edb: { obtener: async () => null, guardar: async () => {} }, db, dir: '/tmp', fotos: [],
    procesarMateriales: async () => ({}),
    mostrar: async (_e, _b, _m, { solo }) => { pedidas.push(solo.join()); return { propuestas: { token: 'nuevo', opciones: solo.map((l) => ({ letra: l, nombre: l, url: `https://x.test/p/nuevo/${l}` })) } }; },
    copiar: async (_d, _t, _n, l) => [`${l}.html`],
    ra: { revisarOpcion: async (_p, { letra }) => (letra === 'AF' ? { ok: false, motivos: ['letra chica'] } : { ok: true }) },
    corregir: async () => false,
  });
  assert.deepEqual(fila.opciones.map((o) => o.letra), ['AG', 'AI', 'AK', 'AJ', 'P', 'CC', 'I']);
  assert.equal(fila.opciones.length - fila.ocultas.length, 6);
  assert.equal(pedidas[0], 'P,AF,CC');
  assert.deepEqual(r.agregadas.map((a) => a.letra), ['P', 'CC', 'I']);
  assert.ok(r.siguenFaltando.some((x) => x.letra === 'AF'));
});
