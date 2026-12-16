// Calentamiento antes del primer WhatsApp (16-dic-2026): publicación estrella, hora de mañana, plantilla con mención. Sin red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicacionDe, valeLaPena, horaManana, textoOperadora, sugerir, BOTON_YA_COMENTE, BOTON_SIN_COMENTAR } from '../src/prospectos/calentamiento.js';
import { estrellaDeRedes } from '../src/prospectos/redes_enriquecer.js';
import { defCarrusel, cuerpoCarrusel, textoCarrusel, PLANTILLA_CARRUSEL_COMENTARIO, PLANTILLA_CARRUSEL_NOMBRE } from '../src/prospectos/carrusel.js';
import { destacadasDe } from '../../extractor/src/fuentes.js';

test('extractor: cada publicación con liga trae me gusta y comentarios (Instagram y Facebook)', () => {
  const ig = destacadasDe([{ url: 'https://www.instagram.com/p/a/', caption: 'Pan de elote', likesCount: 120, commentsCount: 8 }, { caption: 'sin liga' }], 'instagram');
  assert.deepEqual(ig.map((p) => [p.liga, p.me_gusta, p.comentarios]), [['https://www.instagram.com/p/a/', 120, 8]]);
  const fb = destacadasDe([{ url: 'https://www.facebook.com/x/posts/1', text: 'Hoy', likes: 30, comments: 4 }], 'facebook');
  assert.equal(fb[0].me_gusta, 30);
});

test('estrella: la de más interacción (comentario vale 3) entre redes; sin publicaciones, nada', () => {
  const e = estrellaDeRedes({ destacadas: [
    { fuente: 'instagram', liga: 'https://i/1', me_gusta: 50, comentarios: 0 },
    { fuente: 'facebook', liga: 'https://f/2', me_gusta: 20, comentarios: 12 },
  ] });
  assert.equal(e.liga, 'https://f/2');
  assert.equal(estrellaDeRedes({}), null);
});

test('qué comentar: estrella → blog → perfil de Instagram → Facebook → nada', () => {
  assert.equal(publicacionDe({ redes_datos: { estrella: { fuente: 'facebook', liga: 'https://f/2', texto: 'x' } } }).red, 'facebook');
  assert.equal(publicacionDe({ redes_datos: { blog: [{ texto: 'y', redes: [{ red: 'instagram', url: 'https://i/9' }] }] } }).liga, 'https://i/9');
  const p = publicacionDe({ redes_datos: { ligas: { instagram: 'latrankera', facebook: 'https://facebook.com/lt' } } });
  assert.deepEqual([p.red, p.liga, p.perfil], ['instagram', 'https://www.instagram.com/latrankera/', true]);
  assert.equal(publicacionDe({ redes_datos: {} }), null);
  assert.equal(publicacionDe({}), null);
});

test('hora: mañana entre 10:00 y 11:59 de Mérida, aunque se comente de noche', () => {
  const noche = new Date('2026-12-16T05:30:00Z'); // 23:30 del 15 en Mérida
  const h = horaManana(noche, 0);
  assert.equal(h.toISOString(), '2026-12-16T16:00:00.000Z'); // 10:00 del 16 en Mérida
  assert.equal(horaManana(new Date('2026-12-16T20:00:00Z'), 0.999).toISOString(), '2026-12-17T17:59:00.000Z');
});

test('sugerencia: sin texto o si falla la IA, comentario genérico y referencia a la red', async () => {
  const n = { nombre: 'La Trankera', folio: 'ab' };
  assert.match((await sugerir(n, { red: 'instagram', perfil: true, texto: '' })).referencia, /Instagram/);
  const r = await sugerir(n, { red: 'facebook', perfil: false, texto: 'Hoy hay cochinita' }, { pedir: async () => { throw new Error('sin red'); } });
  assert.match(r.referencia, /Facebook/);
  const ok = await sugerir(n, { red: 'instagram', perfil: false, texto: 'Pan de elote' }, { pedir: async () => ({ comentario: '¡Se ve delicioso ese pan de elote! 😋', referencia: 'su foto del pan de elote en Instagram.' }) });
  assert.equal(ok.referencia, 'su foto del pan de elote en Instagram');
});

test('texto para la operadora: liga, comentario y los dos botones', () => {
  const t = textoOperadora({ nombre: 'La Trankera' }, { red: 'instagram', liga: 'https://i/1', comentario: '¡Qué rico!', me_gusta: 120, comentarios: 8 });
  assert.match(t, /https:\/\/i\/1/);
  assert.match(t, /120 me gusta, 8 comentarios/);
  assert.ok(t.includes(BOTON_YA_COMENTE) && t.includes(BOTON_SIN_COMENTAR));
});

test('plantilla con comentario: 4 variables, no empieza ni termina en variable; el envío usa la referencia', () => {
  const d = defCarrusel('https://r/x.png', { dominio: 'timewins.site', comentario: true });
  assert.equal(d.nombre, PLANTILLA_CARRUSEL_COMENTARIO);
  const cuerpo = d.componentes[0];
  assert.equal(cuerpo.example.body_text[0].length, 4);
  assert.match(cuerpo.text, /^Hola,/);
  assert.doesNotMatch(cuerpo.text.trim(), /\}\}$/);
  const v = { negocio: 'La Trankera', operadora: 'Jessica', liga: 'https://timewins.site/p/ab', folio: 'ab', tarjetas: [], referencia: 'su foto del pan de elote en Instagram' };
  const c = cuerpoCarrusel('529991234567', v);
  assert.equal(c.template.name, PLANTILLA_CARRUSEL_COMENTARIO);
  assert.deepEqual(c.template.components[0].parameters.map((p) => p.text), ['La Trankera', 'Jessica', 'su foto del pan de elote en Instagram', 'https://timewins.site/p/ab']);
  assert.match(textoCarrusel(v), /Ayer le dejamos un comentario en su foto del pan de elote en Instagram/);
  assert.equal(cuerpoCarrusel('529991234567', { ...v, referencia: null }).template.name, PLANTILLA_CARRUSEL_NOMBRE);
});

test('solo los que valen la pena: 100 reseñas o 50 de interacción en su estrella; el perfil solo no cuenta', () => {
  assert.equal(valeLaPena({ resenas: 150 }, { perfil: true }), true);
  assert.equal(valeLaPena({ resenas: 20 }, { perfil: false, me_gusta: 30, comentarios: 7 }), true);
  assert.equal(valeLaPena({ resenas: 20 }, { perfil: false, me_gusta: 30, comentarios: 2 }), false);
  assert.equal(valeLaPena({ resenas: 20 }, { perfil: true, me_gusta: 900 }), false);
});
