// Lo que enseñó la primera lectura de verdad de Uruapan (27-dic-2026): los salones publican poco, tienen fijadas viejas y sus anuncios no siempre dicen la ciudad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { medidasDe, anunciosDe, competenciaDe } from '../src/mes/estudio/reglas.js';
import { ritmoDe, loQueBuscan } from '../src/mes/estudio/medidas.js';
import { cadaCuanto, paginaAnalisis } from '../src/analizador/pagina.js';
import { giroPorClave } from '../src/mes/estudio/giros.js';

const AHORA = new Date('2026-12-27T18:00:00Z'), hace = (d) => new Date(+AHORA - d * 86400e3), giro = giroPorClave('eventos');
const pub = (d, me_gusta = 10) => ({ autor: 'jardin', url: `u${d}`, fecha: hace(d), me_gusta, comentarios: 0, vistas: null, formato: 'foto', texto: 'x' });
test('una cuenta que publica poco se mide con un año; una que publica seguido, con cuatro meses', () => {
  assert.equal(medidasDe([10, 50, 90, 130, 170, 210, 250, 900].map((d) => pub(d)), { ahora: AHORA }).length, 7);
  assert.equal(medidasDe([10, 20, 30, 40, 50, 60, 200, 300].map((d) => pub(d)), { ahora: AHORA }).length, 6);
  assert.deepEqual(medidasDe([10, 50, 90].map((d) => pub(d)), { ahora: AHORA }), []);
  // Con pocas en el año se compara contra todo lo leído, y lo viejo no se enseña.
  assert.deepEqual(medidasDe([pub(108, 142), pub(139, 88), pub(290, 17), ...[1150, 1151, 1280, 1330].map((d) => pub(d, 20))], { ahora: AHORA }).map((p) => Math.round(p.veces * 10) / 10), [7.1, 4.4, 0.9]);
});
test('las fijadas de hace años no cambian cada cuánto publica', () => {
  assert.equal(ritmoDe([[900, 800, 3, 10, 17, 24].map((d) => pub(d))])[0].por_semana, 1);
  assert.equal(ritmoDe([[3, 10, 17, 24].map((d) => pub(d))])[0].por_semana, 1);
});
const ad = (page_name, text, dias = 60) => ({ ad_archive_id: `${page_name}${dias}`.replace(/\W/g, ''), page_name, start_date: +hace(dias) / 1000, is_active: true, collation_count: 1, snapshot: { body: { text } } });
test('un salón de fiestas entra aunque su anuncio no diga la ciudad; el cliente mismo y quien vende otra cosa, no', () => {
  const l = [ad('Circus salón de fiestas', 'Salón circus, tu mejor opción para fiestas infantiles'), ad('Cherangueran Eventos', 'Tu boda en un jardín de ensueño en Uruapan'), ad('Eventos Tany', 'Uruapan: ¿planeas unos XV Años y el salón se ve vacío? Mobiliario de gala'), ad('Firenze Michoacán', 'Descubre Firenze, la marca profesional que revolucionará tu salón. Tecnología italiana para cabelleras latinas'), ad('Salón de Eventos R&S', 'Descuento especial en fechas de enero', 8), ad('Local en Uruapan', 'Local comercial en renta frente al mercado de Uruapan')];
  assert.deepEqual(anunciosDe(l, { giro, ciudad: 'Uruapan', estado: 'Michoacán', propia: 'cherangueraneventos', ahora: AHORA }).map((a) => a.autor), ['Circus salón de fiestas']);
});
test('de lo que se busca solo queda lo que quiere la gente, no nombres de salones ni otras ciudades', () => {
  const s = ['salón de eventos cerca de mí', 'salón de eventos con piscina', 'Salón de eventos Majo ✨', 'salón de eventos los portales', 'salon de eventos en houston tx', 'Salón de eventos', 'salón de eventos cochabamba', 'salón para eventos diseños', 'salón de eventos culiacán', 'salon de eventos para xv', 'salon de eventos uruapan precios'];
  assert.deepEqual(loQueBuscan(s, { giro, ciudad: 'Uruapan' }), ['salón de eventos cerca de mí', 'salón de eventos con piscina', 'salón para eventos diseños', 'salon de eventos para xv', 'salon de eventos uruapan precios']);
});
test('el doble de casi nada no es destacar', () => {
  const l = (n) => [...[10, 20, 30, 40, 50, 60].map((d) => ({ ...pub(d, 4), texto: 'Cotiza tu evento con nosotros' })), { ...pub(70, n), url: 'https://www.instagram.com/p/a/', texto: 'Cotiza tu evento con nosotros' }];
  assert.equal(competenciaDe([l(10)], { ahora: AHORA }).mejores.length, 0); assert.equal(competenciaDe([l(40)], { ahora: AHORA }).mejores.length, 1);
});
test('en la pantalla: quien dejó de publicar no publica "1.6 por semana", y los huecos de las ideas se leen bien', () => {
  assert.equal(cadaCuanto({ por_semana: 1.6, ultima: '2026-06-15' }, '2026-12-27T18:00:00Z').startsWith('sin publicar desde el 15 de junio'), true);
  assert.equal(cadaCuanto({ por_semana: 1.6, ultima: '2026-12-15' }, '2026-12-27T18:00:00Z'), '1.6 por semana'); assert.equal(cadaCuanto({ por_semana: 0.4 }, null), 'menos de una por semana');
  const t = paginaAnalisis({ id: 1, nombre: 'Jardín Real', ciudad: 'Uruapan', frases: {} }, { giro, competencia: [], anuncios: [], virales: [], visto: {}, falta: [], sin_datos: [], ideas: [{ id: 'a', nombre: 'Lugar', gancho: 'Gracias a [nombre del salón]', pasos: ['Decorado para [ocasion]'], de: 'mes', vistas: [] }] });
  assert.ok(t.includes('Gracias a Jardín Real')); assert.ok(t.includes('Decorado para [la ocasión]')); assert.ok(!t.includes('[ocasion]'));
});
