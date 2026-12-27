// Quien renta mobiliario o brincolines nombra "salón" al final del anuncio: lo que vende un anuncio se dice al principio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { anunciosDe } from '../src/mes/estudio/reglas.js';
import { giroPorClave } from '../src/mes/estudio/giros.js';

const ahora = new Date('2026-12-27T18:00:00Z'), relleno = 'Uruapan: es primavera. ¿Vas a dejar que tus peques se derritan de aburrimiento este fin de semana? El mejor clima del año ya llegó y tenemos la solución perfecta para una tarde llena de agua, risas y diversión para toda la familia, con entrega y montaje incluidos en tu casa. ';
const ad = (i, page_name, text) => ({ ad_archive_id: String(i), page_name, start_date: (+ahora - 60 * 86400e3) / 1000, is_active: true, collation_count: 1, snapshot: { body: { text } } });
test('el lugar tiene que salir al principio del anuncio', () => {
  const l = [ad(1, 'Fiestas Alegres', `${relleno}Vamos a tu casa, jardín o salón de fiestas.`), ad(2, 'La Joya', `Un jardín para tu boda en Uruapan. ${relleno}`)];
  assert.deepEqual(anunciosDe(l, { giro: giroPorClave('eventos'), ciudad: 'Uruapan', estado: 'Michoacán', ahora }).map((a) => a.autor), ['La Joya']);
});
