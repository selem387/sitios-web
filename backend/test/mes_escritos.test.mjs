import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { revisar, sinGuion } from '../src/mes/guion.js';
import { PRIMEROS, sinEscribir } from '../src/mes/index.js';
import { escritosDe } from '../src/mes/generar.js';

const DIR = new URL('../src/mes/escritos/', import.meta.url);
const archivos = fs.readdirSync(DIR).filter((x) => x.endsWith('.json'));
for (const a of archivos) test(`guiones a mano de ${a}: pasan las mismas reglas que los de la IA`, () => {
  const l = JSON.parse(fs.readFileSync(new URL(a, DIR), 'utf8'));
  assert.ok(l.length >= 28 && l.length <= 31, `${l.length} publicaciones`);
  // En Mare Que Burger los horarios de Google y de sus redes no coinciden: ahí no se mencionan.
  // El material real no se guarda aquí: que cada cita, foto y número exista se comprueba al hacer el mes (generar.js).
  const fotos = [...new Set(l.flatMap((p) => p.escenas.map((e) => e.foto)))].map((id) => ({ id, nombre: '', que: 'x' }));
  const m = { nombre: 'x', giro: 'x', horarios: a.startsWith('rka7xa') ? '' : 'sí', productos: [], preguntas: [], direccion: {}, publicaciones: [], fotos, resenas: l.map((p) => ({ nombre: 'x', texto: p.fuente.cita })) };
  l.forEach((p, i) => {
    const mal = revisar(p, m, { previas: l.slice(0, i) }).filter((x) => !/^el número|^promete/.test(x));
    assert.deepEqual(mal, [], p.tema);
    for (const e of p.escenas) assert.doesNotMatch(e.voz, /\d/, `${p.tema}: las cifras de la voz van con letra`);
    assert.equal(sinGuion(p.texto), p.texto);
  });
});
test('los cinco primeros esperan a que alguien escriba sus guiones, y solo sirven para su mes', async () => {
  assert.deepEqual(await sinEscribir(async (f) => (f === PRIMEROS[0] ? [1] : [])), PRIMEROS.slice(1));
  assert.equal((await escritosDe('rka7xa')).length >= 28, true); assert.deepEqual(await escritosDe('rka7xa', '2027-02'), []);
});
test('los cinco primeros ya tienen sus guiones escritos y ninguno repite un tema', async () => {
  assert.deepEqual(await sinEscribir(escritosDe), []);
  for (const f of PRIMEROS) { const l = await escritosDe(f); assert.equal(new Set(l.map((p) => `${p.angulo}|${p.tema}`)).size, l.length, f); }
});
