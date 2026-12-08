import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono, partir, cifra, primeraOracion } from './balanza.js';
import { tinta } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(20, 'foto_fundador'), fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Sala de juntas' }), foto(3), foto(4), foto(5), foto(6), foto(7), foto(8), foto(9)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Ríos & Ávila Contadores', arquetipo: 'servicios', subtipo: 'contador_consultor', giro_texto: 'Despacho contable', ciudad: 'Puebla' },
  contacto: { whatsapp: '5212224318820', email: 'hola@riosavila.mx', horarios: 'Lunes a viernes 9:00–18:30', direccion: 'Av. Juárez 2915, Puebla' },
  zona: { cobertura: ['Puebla capital', 'Atlixco', 'En línea'] },
  confianza: { historia_corta: 'Contabilidad con más cabeza detrás.', fundador: { nombre: 'C.P. Mariana Ríos', rol: 'Socia' }, cifras: ['120+ empresas', '$0 en multas', '100% a tiempo'], testimonios: [{ nombre: 'Rodrigo P.', texto: 'Claros y cercanos.' }, { nombre: 'Lucía H.', texto: 'Por fin entiendo mis números.' }] },
  oferta: { diferenciador: 'No trabajamos solo una vez al año. Revisamos tus números cada trimestre.', items: [{ nombre: 'Contabilidad para empresas', descripcion_corta: 'Declaraciones', precio: '$3,500' }, { nombre: 'Personas físicas' }, { nombre: 'Nómina e IMSS' }], proceso_pasos: ['Plática\nSin costo.', 'Orden\nRevisamos.', 'Acompañamiento\nTodo el año.'] },
  faq: [{ pregunta: '¿Atienden en línea?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(63).fill({ titular: 'Contadores en Puebla y asesores fiscales para tu negocio', subtitulo: 'Contabilidad a la medida.', cta: 'Agenda una consulta' }), info: ['Tus números, en orden.', 'Tus números, trabajando más.'], sobre: 'Llevamos tu contabilidad todo el año.\n\nTrabajamos con tu banco.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BS' });

test('la BS sale sola cuando se pide, con su letra y su nombre; teléfono, titular partido, cifras y tinta', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BS', 'balanza', 'Balanza']]);
  assert.equal(telefono('5212224318820'), '222 431 8820');
  assert.deepEqual(partir('Contadores en Puebla y asesores fiscales para tu negocio'), ['Contadores en Puebla', 'y asesores fiscales para tu negocio']);
  assert.deepEqual(partir('Cómo te ayudamos'), ['Cómo', 'te ayudamos']);
  assert.deepEqual(cifra('120+ empresas'), { n: '120+', t: 'empresas' });
  assert.equal(primeraOracion('La C.P. Ríos atiende. Y más.'), 'La C.P. Ríos atiende.');
  assert.equal(tinta('#777777'), '#2C5058');
  assert.equal(tinta('#0e4f5c'), '#0E4F5C');
});

test('la BS tiene la forma de su modelo: barra tinta, portada con titular delgado y grueso y tarjetas de vidrio, tarjeta tinta, proceso con foto fija, servicios tinta y caqui, cifras, mazo, banda caqui y pie con el nombre enorme', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-balanza">/);
  assert.match(p.html, /<header class="barra bz-barra">[\s\S]*?<span class="bz-marca"><b>Ríos &amp; Ávila Contadores<\/b>/);
  assert.match(p.html, /<section class="bz-hero" id="inicio"><figure class="bz-hero-foto"><img src="https:\/\/x\/1\.jpg"[\s\S]*?<h1>Contadores en Puebla <b>y asesores fiscales para tu negocio<\/b><\/h1>[\s\S]*?<ul class="bz-hero-tjs n2"><li><h2>Contabilidad para empresas<\/h2><p class="bz-lema-b">Tus números, en orden\.<\/p>/);
  assert.match(p.html, /<section class="bz-sobre" id="sobre">[\s\S]*?<div class="bz-tinta-tj">[\s\S]*?Sobre <b>Ríos &amp; Ávila Contadores<\/b>/);
  assert.match(p.html, /<section class="bz-proceso" id="proceso">[\s\S]*?<div class="bz-pr-fija"><figure class="on"><img src="https:\/\/x\/20\.jpg"[\s\S]*?&gt; Paso 01 &lt;/);
  assert.match(p.html, /<ul class="bz-tjs-g n2"><li class="grande"><p class="bz-eti">&gt; \$3,500 &lt;<\/p>[\s\S]*?<ul class="bz-tjs-c n1">/);
  assert.match(p.html, /<section class="bz-cifras">[\s\S]*?<b>120\+<\/b><span>empresas<\/span>/);
  assert.match(p.html, /<section class="bz-trabajo" id="trabajo">[\s\S]*?<div class="bz-mazo n\d"><figure style="--k:0"><img src="https:\/\/x\/2\.jpg"[^>]*><figcaption>Sala de juntas<\/figcaption>/);
  assert.match(p.html, /<section class="bz-banda[^"]*">[\s\S]*?<section class="bz-res" id="resenas">[\s\S]*?<section class="bz-zonas">/);
  assert.match(p.html, /<section class="bz-contacto" id="contacto"><div class="bz-in"><p class="bz-enorme" style="--n:\d+" aria-hidden="true">/);
  assert.match(p.html, /family=Open\+Sans/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BS lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
