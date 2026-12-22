// Opción P reconstruida solo a partir de la referencia (onyxcoffeelab.com): página propia, sin piezas de otras opciones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales, LETRAS } from '../../propuestas_general.js';
import { interpretarEleccion } from '../../opciones.js';
import { fotosRepetidas } from '../../validar_material.js';
import { datosFicha, paginaFicha } from './ficha.js';

const foto = (n, x = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `foto ${n}`, tipo: 'foto_trabajo', clave: `a${n}`, ...x });
const matDe = (n, extra = {}) => ({ logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: Array.from({ length: n }, (_, k) => foto(k + 2, { nombre: `Trabajo ${k + 2}` })), equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [], ...extra });
const textos = { variantes: Array(16).fill({ titular: 'Defendemos tu patrimonio', subtitulo: 'Despacho en Mérida', cta: 'Agenda tu consulta' }), info: ['Primera consulta sin costo', 'Atención por WhatsApp', 'Más de 10 años'], sobre: 'Somos un despacho familiar. Acompañamos cada paso del proceso con trato directo y costos claros desde el primer día, sin sorpresas ni letra chica, porque creemos que la tranquilidad de nuestros clientes vale más que cualquier caso. Llevamos más de diez años en Mérida.' };
const pares = [{ titulos: 'Fraunces', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }];
const oferta = { proceso_pasos: ['Consulta', 'Estrategia', 'Trámite'], items: [
  { nombre: 'Divorcio', grupo: 'Familiar', precio_o_rango: 'Desde $8,000', descripcion_corta: 'Mutuo acuerdo o contencioso' }, { nombre: 'Pensión', grupo: 'Familiar' },
  { nombre: 'Contratos', grupo: 'Civil', precio_o_rango: '$3,500' }, { nombre: 'Testamentos', grupo: 'Civil', precio_o_rango: '$2,500' } ] };
const brief = { negocio: { nombre: 'Punto Legal', arquetipo: 'servicios', giro_texto: 'Despacho jurídico', ciudad: 'Mérida' }, contacto: { whatsapp: '9991234567', horarios: 'Lun-Vie 9:00-18:00' }, oferta,
  faq: [{ pregunta: '¿Cuánto cuesta?', respuesta: 'Depende del caso.' }, { pregunta: '¿Atienden en línea?', respuesta: 'Sí.' }] };
const gen = (o = {}) => paginasGenerales({ brief, mat: matDe(5), textos, pares, urlFuentes: () => '', ...o });

test('la P sale como decimosexta, solo cuando se pide', () => {
  assert.equal(LETRAS[15], 'P');
  assert.deepEqual(gen({ solo: 'P' }).map((p) => [p.letra, p.layout]), [['P', 'ficha']]);
  assert.equal(gen().some((p) => p.layout === 'ficha'), false);
});

test('la P es una página propia: no usa la plantilla general ni los efectos de otras opciones', () => {
  const [p] = gen({ solo: 'P' });
  assert.match(p.html, /<body class="l-ficha">/);
  assert.doesNotMatch(p.html, /class="[^"]*\b(sl-|sl |ct-|hs-|gu-|fx-|g-car|tr-nav|sec\b)|data-fx=/);
  assert.doesNotMatch(p.html, /gsap|lenis|swiper|anime|<script src/i);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la P sigue el recorrido de la referencia', () => {
  const [p] = gen({ solo: 'P' });
  for (const re of [/class="fp-esc"/, /class="fp-nombre"/, /class="fp-notas"/, /class="fp-centro"/, /<template id="fp-d0">/, /class="fp-hist"/, /class="fp-anillo"/,
    /class="fp-guia"/, /role="tablist"/, /class="fp-tira"/, /¿listo para pedir\?/, /class="fp-claros"/, /class="fp-sellos"/, /class="fp-pares"/, /id="contacto"/, /class="fp-pedido"/]) assert.match(p.html, re);
  assert.ok((p.html.match(/class="fp-dato"/g) || []).length >= 6);
  assert.match(p.html, /data-wa="529991234567"/);
});

test('la P usa solo datos reales: sin reseñas no hay sección ni estrellas', () => {
  const [p] = gen({ solo: 'P' });
  assert.doesNotMatch(p.html, /<section class="fp-resenas"|★/);
  const D = datosFicha({ brief, mat: matDe(2), t: { info: [] } });
  assert.ok(D.datos.every((x) => x.valor));
  assert.equal(D.claros.cols.length, 2);
});

// Desde el 24-nov-2026 las reglas duras (color incluido) no aplican a las plantillas: la P queda como su modelo.
test('la P: fotos del cliente sin repetir fuera de lo permitido', () => {
  const [p] = gen({ solo: 'P' });
  assert.match(p.html, /https:\/\/x\/1\.jpg/);
  assert.deepEqual(fotosRepetidas(p.html, matDe(5)), []);
});

test('cafetería: portada con el producto recortado y guía por categoría del menú', () => {
  const menu = { categorias: [{ nombre: 'Frappés', desde: 60, items: [{ nombre: 'Moka', precio: '$60' }, { nombre: 'Taro', precio: '$70' }] }, { nombre: 'Café', desde: 45, items: [{ nombre: 'Latte', precio: '$55' }] }],
    productos: [{ nombre: 'Moka', precio: '$60', img: 'https://x/moka.png', recortado: true }, { nombre: 'Latte', precio: '$55', img: 'https://x/latte.png', recortado: true }] };
  const html = paginaFicha({ letra: 'P', brief: { negocio: { nombre: 'Toolatte', giro_texto: 'Cafetería', ciudad: 'Mérida' }, contacto: {} }, mat: matDe(1), t: { titular: 'T', cta: 'Pide' }, menu });
  assert.match(html, /class="fp-pf recorte"><img class="fp-pimg rep-ok" src="https:\/\/x\/moka\.png"/);
  assert.match(html, /nuestro menú/);
  assert.equal((html.match(/role="tab"/g) || []).length, 2);
  assert.match(html, /class="fp-notas">Frappés/);
});

test('elegir la P por chat: letra, "la 16" y "decimosexta"', () => {
  assert.equal(interpretarEleccion('me quedo con la P').elegido, 'P');
  assert.equal(interpretarEleccion('la decimosexta').elegido, 'P');
  assert.equal(interpretarEleccion('la 16').elegido, 'P');
});

test('22-dic (La Espiga): una reseña va grande al centro, "va bien con" sin fotos repetidas y el negocio habla de "nosotros"', async () => {
  const { enNuestraVoz, sinEmojis } = await import('../../kit/voz.js');
  assert.equal(sinEmojis('Nunca fallan 👌🏻. Están deli ❤️'), 'Nunca fallan. Están deli');
  assert.equal(enNuestraVoz('Sí, ofrecen servicio a domicilio.'), 'Sí, ofrecemos servicio a domicilio.');
  assert.equal(enNuestraVoz('Tienen terraza.'), 'Tenemos terraza.');
  assert.equal(enNuestraVoz('Depende del caso.'), 'Depende del caso.');
  const [p] = gen({ solo: 'P', testimonios: [{ nombre: 'Ana', texto: 'Muy rico todo.' }] });
  if (/id="resenas"/.test(p.html)) { assert.match(p.html, /class="fp-una"/); assert.doesNotMatch(p.html, /<div class="fp-rbar"/); }
  const D = datosFicha({ nombre: 'La Espiga', brief: { negocio: { nombre: 'La Espiga', giro_texto: 'Taquería', ciudad: 'Mérida' }, contacto: {}, confianza: { historia_corta: 'Rico.' }, oferta: { items: [{ nombre: 'Tacos' }] } },
    textos: { info: ['Local en Mérida', '537 reseñas en Google'] }, mat: { hero: foto(1), trabajos: [foto(2, { nombre: 'Plato de tacos' }), foto(3, { nombre: 'Área de cocina' })], local: [], equipo: [], fotos: [] } });
  assert.deepEqual(D.pares, []);
  assert.ok(!D.notas.includes('Local en Mérida'));
});

test('22-dic (Burger\'s 66): "va bien con" de 2 o 3 fotos no abre columnas de más y el correo se parte solo en la arroba', () => {
  const mat = matDe(5); mat.trabajos = mat.trabajos.slice(0, 4);
  const [p] = gen({ solo: 'P', mat, brief: { ...brief, contacto: { ...brief.contacto, email: 'hola@puntolegal.mx' } } });
  const n = (p.html.match(/fp-plist2 n(\d)/) || [])[1];
  if (n) assert.ok(Number(n) >= 2);
  assert.match(p.html, /hola@<wbr>puntolegal\.mx/);
  assert.match(p.html, /\.fp-plist2\.n2\{grid-template-columns:repeat\(2/);
});

test('22-dic: la barra de muestra vuelve a medir los encabezados sin dejarlos flotando', async () => {
  const src = await import('node:fs').then((f) => f.readFileSync(new URL('../../barra_borrador.js', import.meta.url), 'utf8'));
  assert.match(src, /function medirFijos\(\)\{for\([^)]*\)fijos\[j\]\.style\.removeProperty\('top'\);fijos=\[\]/);
});

test('22-dic (Burger\'s 66): el título de una reseña es una frase entera, no un pedazo', async () => {
  const { partirResena } = await import('./ficha.js');
  assert.deepEqual(partirResena('¡Qué lugar tan bueno! Se nota el amor.'), { titulo: '¡Qué lugar tan bueno!', cuerpo: 'Se nota el amor.' });
  assert.equal(partirResena('La verdad la pasé muy bien, todo muy rico, la decoración muy bonita. Volveré.').titulo, '');
  assert.equal(partirResena('Delicioso.').titulo, '');
});
