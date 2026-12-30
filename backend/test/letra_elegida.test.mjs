// La letra elegida se ve en cualquier diseño, y se comprueba con lo que pinta el navegador (30-dic-2026, caso Tacuara).
import test from 'node:test';
import assert from 'node:assert/strict';
import { conLetraElegida } from '../src/generador/letra_elegida.js';
import { comprobarLetra, selectoresDelCambio, diferenciasDePagina, problemasParaCliente, mensajeConfirmacion } from '../src/panel/verificacion.js';
import { sinLetraCss } from '../src/panel/sitios.js';
import { pideGeneral } from '../src/entrevista/reseleccion.js';

const par = { titulos: 'Familjen Grotesk', cuerpo: 'Newsreader' };
const L = (letra, n = 5, cargada = true) => ({ letra, n, cargada, ejemplo: 'Pintura que cambia tu calle' });

test('un diseño con su letra escrita en la hoja toma la elegida, y conserva la manuscrita de adorno', () => {
  const h = conLetraElegida(`<html><head><style>body.l-pizarra{font-family:'Source Sans 3',sans-serif}h1,h2{font-family:'Roboto Slab',serif}.pz-n{font-family:'Roboto Slab',serif}.firma{font-family:'Caveat',cursive}@media (max-width:600px){.pz-c p{font:400 15px/1.4 'Lora',serif}}</style></head><body><h1>Hola</h1></body></html>`, par);
  assert.match(h, /family=Familjen\+Grotesk[^"]*family=Newsreader/);
  assert.match(h, /\.pz-n\{font-family:'Familjen Grotesk',serif!important\}/);
  assert.match(h, /\.pz-c p\{font-family:'Newsreader',sans-serif!important\}/);
  assert.doesNotMatch(h, /\.firma\{font-family:'(Familjen|Newsreader)/);
});
test('comprobarLetra: dice qué parte sigue con otra letra, y si no se midió no afirma nada', () => {
  assert.deepEqual(comprobarLetra({ titulos: [L(par.titulos)], textos: [L(par.cuerpo)] }, par), { ok: true, medida: true, problemas: [] });
  assert.match(comprobarLetra({ titulos: [L('Oswald')], textos: [L(par.cuerpo)] }, par).problemas[0], /los títulos siguen en Oswald/);
  assert.match(comprobarLetra({ titulos: [L(par.titulos, 5, false)], textos: [] }, par).problemas[0], /no terminó de cargar/);
  assert.deepEqual(comprobarLetra(null, par), { ok: false, medida: false, problemas: [] });
});
test('la letra que se pidió antes a mano en el CSS no le gana a la nueva', () => {
  assert.equal(sinLetraCss(`#x h2{font-family:'Lora',serif;color:red}.y{font-family:Lora}`), '#x h2{color:red;}');
});
test('se revisa la sección que cambió aunque el editor no lo diga o diga una que no existe', () => {
  const a = '<section id="servicios"><p>uno</p></section><section id="galeria"><img src="/a.jpg" alt="x"></section>', d = a.replace('alt="x"', 'alt="Zona Roma"');
  assert.deepEqual(selectoresDelCambio({ verificar: ['#espacios'], htmlAntes: a, htmlDespues: d }), ['#galeria']);
  assert.deepEqual(diferenciasDePagina(a, d), ['- ya no está (foto): foto a.jpg · descripción: "x"', '+ ahora está (foto): foto a.jpg · descripción: "Zona Roma"']);
});
test('al cliente no se le habla de capturas ni se le pide explicarlo otra vez', () => {
  const p = problemasParaCliente({ problemas: ["No se ve la sección 'Espacios'; solo se muestran capturas de la primera pantalla", 'el botón se encima con la foto'] });
  assert.deepEqual(p, ['el botón se encima con la foto']);
  assert.doesNotMatch(mensajeConfirmacion({ url: 'https://x.mx/', vista: { ok: false }, pendientesVista: p }), /me explicas|captura/i);
});
test('quejarse de un cambio no vuelve a abrir la lista de letras', () => {
  for (const t of ['no cambió la letra, sigue igual', 'otra vez la misma letra, no se ve el cambio', 'sigue la otra letra']) assert.equal(pideGeneral(t), null, t);
  assert.equal(pideGeneral('no me gusta la letra'), 'letra');
});
