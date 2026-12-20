// Comprobación de los cambios que pide el cliente a su página en vivo (19-dic-2026).
// Caso real La Trankera: pidió 4 veces el logo más grande, Ari dijo "Ya quedó ✅" las 4 y el logo siguió en 129×40 px:
// la regla "#inicio .bi-cab .bi-marca img" no le aplicaba a nada (la cabecera está en main.bi-izq, fuera de #inicio).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  pideTamano, tamanoSinCambio, problemasHuerfanas, textoMedidas, afirmaRevision, sinAfirmarRevision,
  problemasParaCliente, mensajeConfirmacion, selectoresVerificar,
} from '../src/panel/verificacion.js';

// Lo que midió el navegador en latrankera.com.mx el 19-dic (antes y después de los 4 "Ya quedó").
const LOGO = { existe: true, n: 1, ancho: 129, alto: 40, visible: true };
const cajasTrankera = { 1366: { 'header .logo': LOGO }, 390: { 'header .logo': LOGO } };
// Lo que devolvió el análisis del servicio render sobre la página real con el CSS que escribió el editor.
const huerfanasTrankera = [
  { selector: '#inicio .bi-cab .bi-marca img', pista: '".bi-marca img" sí existe, pero está en: div.bi-todo > main.bi-izq > header.bi-caja.bi-cab > span.bi-marca > img.logo' },
  { selector: '#inicio .bi-cab .bi-marca img', pista: '".bi-marca img" sí existe, pero está en: div.bi-todo > main.bi-izq > header.bi-caja.bi-cab > span.bi-marca > img.logo' },
  { selector: '#inicio .bi-cab', pista: '".bi-cab" sí existe, pero está en: div.bi-todo > main.bi-izq > header.bi-caja.bi-cab' },
];
const PEDIDOS_LOGO = [
  'haz mas grande el logo de la trankera',
  'no se ve mas grande aumentalo al doble',
  'no aumenta parece que el tamaño de la cabecera lo limita',
  'sigue igual no aumenta, antes de decirme que ya esta revisa visualmente que haya aumentado el tamaño',
];

test('los 4 pedidos del logo de La Trankera se reconocen como pedidos de tamaño', () => {
  for (const p of PEDIDOS_LOGO) assert.ok(pideTamano(p), p);
  assert.ok(pideTamano('haz el logo un 40% mas grande'));
  assert.ok(!pideTamano('cambiame la letra al azul que tenia antes'));
  assert.ok(!pideTamano('cambia destacados por promociones'));
});

test('La Trankera: el logo pedido "al doble" que sigue en 129×40 se marca como no hecho', () => {
  const p = tamanoSinCambio(PEDIDOS_LOGO[1], cajasTrankera, cajasTrankera);
  assert.equal(p.length, 1);
  assert.match(p[0], /no cambió/);
  assert.match(p[0], /129×40 px en computadora/);
  assert.match(p[0], /129×40 px en celular/);
});

test('si el logo sí cambió de tamaño no hay problema', () => {
  const despues = { 1366: { 'header .logo': { ...LOGO, ancho: 258, alto: 80 } }, 390: { 'header .logo': { ...LOGO, ancho: 258, alto: 80 } } };
  assert.deepEqual(tamanoSinCambio(PEDIDOS_LOGO[1], cajasTrankera, despues), []);
});

test('sin medidas (sin servicio de capturas) o sin pedido de tamaño no se inventa un problema', () => {
  assert.deepEqual(tamanoSinCambio(PEDIDOS_LOGO[0], {}, {}), []);
  assert.deepEqual(tamanoSinCambio('cambia la letra a azul', cajasTrankera, cajasTrankera), []);
});

test('La Trankera: la regla que no le aplica a nada se le explica al editor con dónde está de verdad el logo', () => {
  const p = problemasHuerfanas(huerfanasTrankera);
  assert.equal(p.length, 2, 'una vez por selector');
  assert.match(p[0], /#inicio \.bi-cab \.bi-marca img/);
  assert.match(p[0], /no le aplica a ningún elemento/);
  assert.match(p[0], /main\.bi-izq > header\.bi-caja\.bi-cab > span\.bi-marca > img\.logo/);
  assert.deepEqual(problemasHuerfanas([]), []);
});

test('las medidas salen en texto para la revisión con IA', () => {
  const t = textoMedidas(cajasTrankera, { 1366: { 'header .logo': { ...LOGO, ancho: 258, alto: 80 } }, 390: { 'header .logo': { existe: false } } });
  assert.match(t, /header \.logo · computadora: antes 129×40 px → después 258×80 px/);
  assert.match(t, /header \.logo · celular: antes 129×40 px → después no existe/);
});

test('el resumen del editor no puede decir que revisó (lo que escribió en el caso La Trankera)', () => {
  const real = 'Aumenté al doble el tamaño del logo de La Trankera en la cabecera y ajusté la altura de la cabecera para que no lo limite, revisando visualmente el HTML actual para asegurar que el cambio se aplique correctamente.';
  assert.ok(afirmaRevision(real));
  const limpio = sinAfirmarRevision(real);
  assert.ok(!afirmaRevision(limpio), limpio);
  assert.match(limpio, /^Aumenté al doble el tamaño del logo/);
  assert.equal(sinAfirmarRevision('Cambié la letra al azul que tenía antes.'), 'Cambié la letra al azul que tenía antes.');
  assert.equal(sinAfirmarRevision('Ya lo revisé en tu celular y se ve bien.'), '');
});

test('sin revisión con capturas Ari no dice "Ya quedó" ni "lo revisé"', () => {
  const url = 'https://latrankera.com.mx/';
  const m = mensajeConfirmacion({ resumen: 'Aumenté al doble el tamaño del logo, revisando visualmente el HTML actual.', url, vista: null });
  assert.ok(!/Ya quedó/.test(m), m);
  assert.ok(!afirmaRevision(m), m);
  assert.ok(m.includes(url));
  const sinCapturas = mensajeConfirmacion({ resumen: 'Cambié la letra.', url, vista: { ok: true, revisada: false, sin_capturas: true } });
  assert.ok(!/Ya quedó/.test(sinCapturas));
});

test('con la revisión con capturas aprobada Ari sí dice "Ya quedó" y que lo revisó', () => {
  const m = mensajeConfirmacion({ resumen: 'Hice más grande el logo.', url: 'https://latrankera.com.mx/', vista: { ok: true, revisada: true } });
  assert.match(m, /Ya quedó ✅ Lo revisé en computadora y en celular/);
});

test('La Trankera: si después de los intentos el logo sigue igual, Ari dice la verdad en palabras sencillas', () => {
  const vista = { ok: false, revisada: true, huerfanas: huerfanasTrankera, tamano: tamanoSinCambio(PEDIDOS_LOGO[1], cajasTrankera, cajasTrankera), problemas: ['el logo se ve del mismo tamaño', 'en "header .logo" la altura sigue en 40px'] };
  const pend = problemasParaCliente(vista);
  assert.ok(pend.includes('el tamaño no cambió'));
  assert.ok(pend.includes('el logo se ve del mismo tamaño'));
  assert.ok(!pend.some((x) => /[#{}]|\.logo/.test(x)), 'sin selectores ni términos técnicos');
  const m = mensajeConfirmacion({ resumen: 'Aumenté al doble el tamaño del logo.', url: 'https://latrankera.com.mx/', vista, pendientesVista: pend });
  assert.ok(!/Ya quedó/.test(m), m);
  assert.match(m, /todavía no quedó como lo pediste: el tamaño no cambió/);
  assert.match(m, /avisé al equipo/);
});

test('selectores para medir: válidos, sin repetir, máximo 3', () => {
  assert.deepEqual(selectoresVerificar(['header .logo', '#promociones', 'header .logo', '<script>', '#a', '#b']), ['header .logo', '#promociones', '#a']);
  assert.deepEqual(selectoresVerificar(undefined), []);
});

test('el editor en vivo ya no tiene la revisión apagada y usa la verificación con capturas', () => {
  const fuente = fs.readFileSync(new URL('../src/panel/cambios_vivo.js', import.meta.url), 'utf8');
  assert.ok(!/const revisar = false/.test(fuente), 'la revisión no puede volver a apagarse');
  assert.match(fuente, /verificarAmbos\(nuevo/);
  assert.match(fuente, /tamanoSinCambio\(/);
  assert.match(fuente, /problemasHuerfanas\(/);
  assert.match(fuente, /mensajeConfirmacion\(\{ resumen: plan\.resumen_cliente/);
  assert.ok(!/`\$\{plan\.resumen_cliente\}\\nYa quedó/.test(fuente), 'ya no se dice "Ya quedó" sin revisar');
});

test('el servicio render tiene el análisis de reglas que no aplican y la verificación en una carga', () => {
  const medir = fs.readFileSync(new URL('../../render/src/medir.js', import.meta.url), 'utf8');
  const index = fs.readFileSync(new URL('../../render/src/index.js', import.meta.url), 'utf8');
  assert.match(medir, /export function analizarEnPagina/);
  assert.match(index, /app\.post\('\/v1\/verificar'/);
  assert.match(index, /page\.evaluate\(analizarEnPagina/);
});
