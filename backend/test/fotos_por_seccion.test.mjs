// Fotos por sección del giro (12-dic-2026): el chat pide las fotos por sección y cada foto queda donde el cliente la
// espera. Prueban lo que decide el CÓDIGO: secciones por giro, etiquetado, tipo con que se coloca y la sección Promociones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  seccionesFotosDe, giroProbable, etiquetarFotos, marcarPidiendo, pidiendoVigente, tipoColocado, estadoFotosPorSeccion,
  guiaFotosPorSeccion, seccionValida, VIGENCIA_MS,
} from '../src/generador/fotos_por_seccion.js';
import { completarMaterial, conPromociones } from '../src/generador/validar_material.js';
import { sinRevisarPromo, PROMO_V } from '../src/generador/materiales.js';
import { filtrarDatos, crearEjecutor } from '../src/ari2/herramientas.js';

const restaurante = { negocio: { nombre: 'Tacos El Güero', arquetipo: 'restaurante' } };

test('cada giro tiene sus secciones con fotos; el restaurante pide promociones, platillos, menú y local', () => {
  assert.deepEqual(seccionesFotosDe(restaurante).map((s) => s.id), ['promociones', 'platillos', 'menu', 'local']);
  const r = seccionesFotosDe(restaurante);
  assert.equal(r.find((s) => s.id === 'promociones').tipo, 'promocion');
  assert.equal(r.find((s) => s.id === 'platillos').tipo, 'foto_producto');
  assert.ok(seccionesFotosDe({ negocio: { arquetipo: 'tienda' } }).some((s) => s.id === 'productos'));
  for (const arquetipo of ['servicios', 'clinica', 'inmobiliaria', 'oficios', 'educacion', 'turismo', 'generico', 'xyz']) {
    const secs = seccionesFotosDe({ negocio: { arquetipo } });
    assert.ok(secs.length >= 2, arquetipo);
    for (const s of secs) assert.ok(s.tipo && s.pide && s.titulo, `${arquetipo}.${s.id}`);
  }
});

test('sin arquetipo todavía (Ari 2 lo deduce al final), el giro sale del texto', () => {
  assert.equal(giroProbable({ giro_texto: 'taquería' }), 'restaurante');
  assert.equal(giroProbable({ nombre: 'Cafetería La Luna' }), 'restaurante');
  assert.equal(giroProbable({ arquetipo: 'clinica', giro_texto: 'taquería' }), 'clinica', 'el arquetipo manda');
  assert.ok(giroProbable({ giro_texto: 'algo raro' }));
});

test('las fotos que llegan mientras se pide una sección quedan en esa sección', () => {
  const ahora = Date.parse('2026-12-12T12:00:00Z');
  let b = marcarPidiendo(restaurante, 'promociones', new Date(ahora));
  assert.equal(pidiendoVigente(b, ahora), 'promociones');
  b = etiquetarFotos(b, ['a1', 'a2'], ahora);
  assert.deepEqual(b.fotos.secciones, { a1: 'promociones', a2: 'promociones' });
  assert.equal(b.fotos.tiene.promociones, true);
  const st = estadoFotosPorSeccion(b, ahora);
  assert.equal(st.pidiendo, 'promociones');
  assert.equal(st.secciones.find((s) => s.id === 'promociones').recibidas, 2);
  assert.match(guiaFotosPorSeccion(b, ahora), /PIDIENDO AHORA: promociones/);
  // Sin sección pedida, o vencida, o con la página ya elegida, no se etiqueta nada.
  assert.equal(etiquetarFotos(restaurante, ['a3']), restaurante);
  assert.equal(pidiendoVigente(b, ahora + VIGENCIA_MS + 1), null);
  const elegida = { ...b, marca: { propuestas: { estado: 'elegida' } } };
  assert.equal(etiquetarFotos(elegida, ['a3'], ahora), elegida);
  assert.equal(pidiendoVigente(marcarPidiendo(restaurante, 'inventada'), ahora), null);
  assert.equal(seccionValida(restaurante, 'menu'), true);
  assert.equal(marcarPidiendo(b, null).fotos.pidiendo, undefined);
});

test('la sección donde el cliente mandó la foto manda sobre lo que diga la IA (salvo el logo)', () => {
  const b = { ...restaurante, fotos: { secciones: { a1: 'promociones', a2: 'platillos', a3: 'menu' } } };
  assert.equal(tipoColocado('a1', 'foto_producto', b), 'promocion');
  assert.equal(tipoColocado('a2', 'otro', b), 'foto_producto');
  assert.equal(tipoColocado('a3', 'flyer', b), 'menu');
  assert.equal(tipoColocado('a1', 'logo', b), 'logo');
  assert.equal(tipoColocado('a9', 'foto_local', b), 'foto_local', 'sin sección, queda lo de la IA');
});

test('las fotos de Google ya clasificadas antes vuelven a revisarse una vez para ver si son promoción', () => {
  assert.equal(sinRevisarPromo({ tipo: 'flyer' }), true);
  assert.equal(sinRevisarPromo({ tipo: 'otro' }), true);
  assert.equal(sinRevisarPromo({ tipo: 'flyer', promo_v: PROMO_V }), false);
  assert.equal(sinRevisarPromo({ tipo: 'flyer', menu: [{ nombre: 'Taco' }] }), false, 'un flyer con precios es menú');
  assert.equal(sinRevisarPromo({ tipo: 'foto_producto' }), false);
});

test('una promoción que la plantilla no colocó va en su sección "Promociones", no en la galería del final', () => {
  const html = '<html><body><main><section class="promo" id="promocion"><p>2x1 martes</p></section><section id="menu"></section><section id="contacto"></section></main></body></html>';
  const mat = { usables: [{ clave: 'a1', tipo: 'promocion', urls: ['https://x.test/promo.jpg'] }, { clave: 'a2', tipo: 'foto_local', urls: ['https://x.test/local.jpg'] }] };
  const out = completarMaterial(html, mat).html;
  assert.match(out, /id="promocion"[\s\S]*?<\/section><section class="sec promos-fotos" id="promociones">[\s\S]*promo\.jpg/, 'justo después del aviso de promoción');
  assert.match(out, /<h2>Promociones<\/h2>/);
  const mas = out.match(/<section class="sec" id="mas">[\s\S]*?<\/section>/)[0];
  assert.doesNotMatch(mas, /promo\.jpg/);
  assert.match(mas, /local\.jpg/);
  // Sin aviso de promoción: antes de lo primero que vende (destacados, menú, servicios…).
  const sinAviso = conPromociones('<body><section id="hero"></section><section id="destacados"></section></body>', [{ url: 'https://x.test/p.jpg' }]);
  assert.match(sinAviso, /id="hero"><\/section><section class="sec promos-fotos"[\s\S]*<section id="destacados">/);
});

test('Ari 2: guardar_datos acepta fotos.tiene y pedir_fotos marca la sección del giro', async () => {
  assert.deepEqual(filtrarDatos({ fotos: { tiene: { promociones: true }, pidiendo: 'x', secciones: {} } }).limpio, { fotos: { tiene: { promociones: true } } });
  const guardado = new Map([['e1', { id: 'e1', brief: { negocio: { nombre: 'Tacos', giro_texto: 'taquería' } } }]]);
  const deps = { db: { obtener: async (id) => structuredClone(guardado.get(id)), guardar: async (id, c) => Object.assign(guardado.get(id), structuredClone(c)), assetsDe: async () => [] } };
  const ctx = { e: structuredClone(guardado.get('e1')), deps, trabajos: [] };
  const H = crearEjecutor(ctx);
  const pedir = (seccion) => (typeof H === 'function' ? H('pedir_fotos', { seccion }) : H.pedir_fotos({ seccion }));
  const mal = await pedir('albercas');
  assert.equal(mal.ok, false);
  assert.match(mal.motivo, /promociones/);
  const r = await pedir('promociones');
  assert.equal(r.ok, true);
  assert.match(r.nota, /promociones/);
  assert.equal(guardado.get('e1').brief.fotos.pidiendo.seccion, 'promociones');
  assert.equal(guardado.get('e1').brief.fotos.tiene.promociones, true);
  await pedir('ninguna');
  assert.equal(guardado.get('e1').brief.fotos.pidiendo, undefined);
});
