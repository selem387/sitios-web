// Cambiar un texto por otro sin IA (26-dic-2026). Los pedidos son los reales de Yesica del 23-dic-2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { citas, cambiosDe, pedidoLiteral, resolverLiteral, pistas, alReves, veces } from '../src/prospectos/texto_literal.js';
import { editarHtml } from '../src/prospectos/agente_operadora.js';

const DE = 'Barbacoa deshebrada en plato de madera';
const PEDIDO = `cambia '${DE}' por 'Barbacoa'`;
const LARGO = `${PEDIDO} en el texto visible y en el atributo alt de la imagen correspondiente`;
const BOWL = "quitar la palabra 'bowl' de todo el texto y de los atributos alt de las imágenes";
const img = (alt) => `<img src="https://a.mx/x.jpg" alt="${alt}">`;
// Propuesta 5 (Pizarra): lista del menú, foto y nombre del negocio.
const CINCO = `<html><head><title>Barbacoa Tulancingo</title><style>.barbacoa{color:red}</style></head><body><h1>Barbacoa Tulancingo</h1><ul><li><span>${DE}</span></li><li><span>Consomé</span></li></ul>${img(DE)}<p>${img('Caldo de barbacoa')}Caldo de barbacoa</p><script>var a="x>y"</script></body></html>`;
// Propuesta 1 (Estrellas): no trae ese texto, pero sí "Bowl de barbacoa con caldo".
const UNO = `<html><body><h1><span>Barbacoa</span> <span>Tulancingo</span></h1><ul><li><p>Barbacoa</p></li><li>${img('Bowl de barbacoa con caldo y trozos de carne, servido en mesa amarilla.')}<p>Bowl de barbacoa con caldo</p></li></ul><p>Taco de barbacoa sobre tortilla de maíz azul, servido en plato blanco sobre mesa roja.</p></body></html>`;

const conPagina = async (html, fn) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lit-')), f = path.join(dir, 'CD.html');
  await fs.writeFile(f, html);
  try { return await fn(f, () => fs.readFile(f, 'utf8')); } finally { await fs.rm(dir, { recursive: true, force: true }); }
};
const sinIA = { pedir: async () => assert.fail('no debe llamar a la IA') };

test('comillas y pares: de cualquier tipo, y "Burger\'s 66" no se parte', () => {
  assert.deepEqual(citas(`cambia "Burger's 66" por ‘Burger’ y «x» 'La Burger's' `).map((c) => c.texto), ["Burger's 66", 'Burger', 'x', "La Burger's"]);
  assert.deepEqual(cambiosDe("Cambia 'Hot dog con tocino' por 'Hot Dogs', 'Pastas ricas' a 'Pastas'"), [{ de: 'Hot dog con tocino', a: 'Hot Dogs' }, { de: 'Pastas ricas', a: 'Pastas' }]);
});

test('solo es literal cuando no pide nada más', () => {
  assert.deepEqual(pedidoLiteral(PEDIDO), { cambiar: [{ de: DE, a: 'Barbacoa' }] });
  assert.deepEqual(pedidoLiteral(LARGO), { cambiar: [{ de: DE, a: 'Barbacoa' }] });
  assert.equal(pedidoLiteral("Cambia 'Hot dog con tocino' por 'Hot Dogs', 'Pasta con pollo empanizado y queso' por 'Pastas', y 'Hamburguesas' por 'Burguers'").cambiar.length, 3);
  assert.equal(pedidoLiteral("Cambia 'Tamales verdes con crema y queso' por 'Tlacoyos' en todo el texto").cambiar.length, 1);
  assert.deepEqual(pedidoLiteral(BOWL), { quitar: 'bowl' });
  for (const p of [`${PEDIDO} y pon el logo más grande`, "Cambia 'A' por 'B' en la sección de menú titulada 'Nuestro Menú'", "Cambia 'A' por 'B' solo en el menú", "cambia el color de 'Reserva' por 'rojo'",
    "Agrega 'Alitas' al menú", "quita 'Patio'", "quita la foto de 'Patio'", 'cambia el título', "cambia la foto 'uno' por 'dos'", '']) assert.equal(pedidoLiteral(p), null, p);
});

test('propuesta 5: se cambia en el menú y en la foto, sin IA y sin tocar lo demás', () => conPagina(CINCO, async (f, leer) => {
  const r = await editarHtml(f, PEDIDO, sinIA);
  assert.equal(r.ok, true, r.motivo);
  const h = await leer();
  assert.equal(h, CINCO.replaceAll(DE, 'Barbacoa'));
  assert.equal(r.resumen, `Cambié "${DE}" por "Barbacoa".`);
  assert.deepEqual(r.cambios.map((c) => c.buscar), [`>${DE}<`, ` alt="${DE}"`]);
  assert.equal(await fs.readFile(`${f}.orig`, 'utf8'), CINCO, 'deja el respaldo');
}));

test('propuesta 1: si el texto no está se dice así, sin IA y sin tocar la página', () => conPagina(UNO, async (f, leer) => {
  for (const p of [PEDIDO, LARGO, "quita la palabra 'mariscos'"]) {
    const r = await editarHtml(f, p, sinIA);
    assert.equal(r.ok, false);
    assert.equal(r.noEsta, true);
    assert.match(r.motivo, /no está en esta propuesta, así que no había nada que cambiar/);
  }
  assert.equal(await leer(), UNO);
}));

test('no se dice "no está" si hay algo parecido, partido entre etiquetas o en un dibujo: decide la IA', () => {
  assert.equal(resolverLiteral(UNO, "cambia 'Barbacoa Tulancingo' por 'Barbacoa Tula'"), null, 'partido en dos etiquetas');
  assert.equal(resolverLiteral('<p>Barbacoa desebrada en plato de madera</p>', PEDIDO), null, 'otra ortografía');
  assert.equal(resolverLiteral('<p>Consomé de la casa</p>', "cambia 'Consome de la casa' por 'Caldo'"), null, 'sin acento');
  assert.equal(resolverLiteral('<p>x</p><svg><text>Ven a vernos</text></svg>', "cambia 'Ven a vernos' por 'Visítanos'"), null, 'en un dibujo');
  assert.equal(resolverLiteral(UNO, BOWL), null, 'quitar una palabra que sí está la acomoda la IA');
});

test('una palabra suelta dentro de una frase o del nombre va a la IA; sola en su lugar, no', () => {
  assert.equal(resolverLiteral(CINCO, "cambia 'Barbacoa' por 'Birria'"), null);
  assert.equal(resolverLiteral('<li>Hamburguesas</li><p>Tacos</p>', "cambia 'Hamburguesas' por 'Burguers'").ediciones[0].reemplazar, '>Burguers<');
});

test('mayúsculas, acentos, & y comillas quedan bien; lo que falta se menciona', () => {
  const h = '<h2>TACOS AL PASTOR</h2><p>Los tacos al pastor de Beto &amp; Ana</p><p>Tacos al pastores</p>';
  const r = resolverLiteral(h, "cambia 'Tacos al pastor' por 'Gringas \"dobles\"' y 'Beto & Ana' por 'Ana & Beto' y 'Nieve de coco fresco' por 'Nieve'");
  let out = h; for (const e of r.ediciones) out = out.split(e.buscar).join(e.reemplazar);
  assert.equal(out, '<h2>GRINGAS &quot;DOBLES&quot;</h2><p>Los gringas &quot;dobles&quot; de Ana &amp; Beto</p><p>Tacos al pastores</p>');
  assert.match(r.resumen, /En esta propuesta no está "Nieve de coco fresco"/);
  // Intercambiar dos textos no los deja iguales.
  assert.deepEqual(resolverLiteral('<p>Uno dos y tres cuatro</p>', "cambia 'Uno dos' por 'Tres cuatro' y 'tres cuatro' por 'uno dos'").ediciones[0].reemplazar, '>Tres cuatro y uno dos<');
});

test('"quita bowl": la IA recibe los pedazos exactos donde sale', () => conPagina(UNO, async (f, leer) => {
  let visto = '';
  const r = await editarHtml(f, BOWL, { pedir: async ({ contenido }) => { visto = contenido; return { data: { ediciones: [{ buscar: '<p>Bowl de barbacoa con caldo', reemplazar: '<p>Barbacoa con caldo' }], resumen: 'ok' } }; } });
  assert.equal(r.ok, true, r.motivo);
  assert.match(visto, /DÓNDE ESTÁ LO QUE VA ENTRE COMILLAS[\s\S]*- <p>Bowl de barbacoa con caldo\n/);
  assert.equal(pistas(UNO, BOWL).length, 2);
  for (const x of pistas(UNO, BOWL)) assert.ok(UNO.includes(x), x);
  assert.match(await leer(), /<p>Barbacoa con caldo<\/p>/);
}));

test('la IA no puede hacer el cambio al revés y decir que quedó', () => conPagina(CINCO.replaceAll(DE, 'Barbacoa'), async (f, leer) => {
  const antes = await leer();
  const pedido = `${PEDIDO} en la sección del menú`;
  const mala = { ediciones: [{ buscar: '<li><span>Barbacoa</span>', reemplazar: `<li><span>${DE}</span>` }], resumen: 'Cambié el nombre.' };
  const vistos = [];
  const r = await editarHtml(f, pedido, { pedir: async ({ contenido }) => { vistos.push(contenido); return { data: mala }; } });
  assert.equal(r.ok, false);
  assert.match(vistos[1], /cambio al revés/);
  assert.match(r.motivo, /me salió al revés, así que no lo guardé/);
  assert.equal(await leer(), antes);
  assert.equal(alReves(CINCO, CINCO.replaceAll(DE, 'Barbacoa'), pedido), null);
  assert.equal(veces(CINCO, DE), 2);
}));

test('una página grande se resuelve rápido', () => {
  const h = `<body>${'<div class="a"><p>Texto de relleno con varias palabras</p><img alt="una foto" src="x"></div>'.repeat(6000)}<p>${DE}</p></body>`;
  const t = Date.now();
  assert.equal(resolverLiteral(h, PEDIDO).ediciones.length, 1);
  assert.ok(Date.now() - t < 3000);
});
