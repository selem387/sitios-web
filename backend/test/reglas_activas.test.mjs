// Reglas que Sebastián manda "Al generador": cómo se aplican a una página y qué no tocan (27-dic-2026).
process.env.RENDER_URL = ''; process.env.PUBLIC_URL = 'https://ejemplo.test'; process.env.NODE_ENV = 'test';
import test from 'node:test';
import assert from 'node:assert/strict';

const A = await import('../src/generador/reglas_activas.js');
const { textoGeneral, nuevosProblemas, paresPasan, sinNombres, textoRegla, pagina } = await import('../src/prospectos/reglas_generador.js');
const HTML = `<html><head><title>Bacon House</title><style>.bacon{color:red}</style></head><body><h1>Bacon House</h1><p>Hamburguesa con bacon</p><h2>BACON y queso</h2><img src="/m/bacon.jpg" alt="Papas con bacon"><blockquote>El mejor bacon de la ciudad, sin duda alguna</blockquote><script>var bacon=1</script></body></html>`;
const R = { id: 7, textos: [{ de: 'bacon', a: 'tocino' }] };
const proteger = ['Bacon House', 'El mejor bacon de la ciudad, sin duda alguna'];

test('cambia la palabra donde se lee, sin tocar el nombre del negocio, las reseñas, las ligas ni el código', () => {
  const h = A.conReglas(HTML, 'AG', [R], { proteger });
  assert.match(h, /<p>Hamburguesa con tocino<\/p><h2>TOCINO y queso<\/h2>/);
  assert.match(h, /src="\/m\/bacon\.jpg" alt="Papas con tocino"/);
  for (const x of ['<h1>Bacon House</h1>', '<title>Bacon House</title>', '.bacon{color:red}', 'var bacon=1', '<blockquote>El mejor bacon de la ciudad']) assert.ok(h.includes(x), x);
  assert.deepEqual(A.reglasDe(h), [7]);
  assert.equal(A.conReglas(h, 'AG', [R], { proteger }), h, 'aplicarla dos veces deja lo mismo');
  assert.equal(A.conReglas(HTML, 'AG', []), HTML, 'sin reglas no cambia nada');
});

test('los estilos solo entran en su plantilla y no pueden esconder, traer archivos ni tocar toda la página', () => {
  const r = { id: 8, css: [{ letra: 'AG', css: '.slide img{object-fit:cover}' }] };
  assert.match(A.conReglas(HTML, 'AG', [r]), /<style data-reglas="8">\n\.slide img\{object-fit:cover\}/);
  assert.ok(!A.conReglas(HTML, 'CD', [r]).includes('data-reglas="8"'));
  assert.equal(A.cssDeRegla('body{color:red} img{width:9px} .a{display:none} .b{background:url(https://x.y/z.png)} .c::after{content:"hola"}'), '');
  assert.match(A.cssDeRegla('@media (max-width:600px){.slide img{object-fit:cover!important;display:none}}'), /\.slide img\{object-fit:cover!important\}/);
});

test('cada IA recibe solo sus indicaciones y la revisión solo exige las reglas con que nació la página', () => {
  A.fijarReglas([{ id: 1, regla: 'nombres', efecto: { instruccion: 'Nombres cortos.', donde: ['nombres'], revision: 'Los nombres son cortos' } }, { id: 2, regla: 'x', efecto: null }]);
  try {
    assert.equal(A.reglasActivas().length, 1);
    assert.match(A.instrucciones('nombres'), /- Nombres cortos\./);
    assert.equal(A.instrucciones('textos'), '');
    assert.deepEqual(A.revisionesDe(HTML), [], 'una página de antes no se mide con la regla nueva');
    const h = A.conReglas(HTML, 'AG', A.paraPropuesta());
    assert.deepEqual(A.revisionesDe(h), [{ id: 1, texto: 'Los nombres son cortos' }]);
    assert.deepEqual(A.motivosDe(A.revisionesDe(h), [1, 99]), ['regla 1 del dueño: Los nombres son cortos']);
  } finally { A.fijarReglas([]); }
  assert.equal(A.instrucciones('nombres'), '');
});

test('una propuesta nueva nace con las reglas activas; una que ya existe se vuelve a armar igual', async () => {
  const PP = await import('../src/generador/prueba_plantillas.js');
  const { renderPropuestas } = await import('../src/generador/propuestas_html.js');
  const { porLetra } = await import('../src/generador/opciones/registro.js');
  const perfil = { arquetipo: 'restaurante', subtipo: null, giro_texto: 'Cafetería' };
  const d = PP.datosRespaldo(perfil), { brief, textos } = PP.briefDePrueba(perfil, d);
  textos.variantes = textos.variantes.map(() => ({ titular: 'El mejor Croissant del barrio', subtitulo: 'Pan recién hecho', cta: 'Escríbenos' }));
  const mat = PP.matDePrueba(perfil, d, {});
  assert.ok(porLetra('AG'));
  const armar = async (b, o = {}) => (await renderPropuestas(b, mat, textos, { solo: 'AG', ...o })).paginas.find((p) => p.letra === 'AG').html;
  const antes = await armar(brief);
  assert.match(antes, /Croissant/);
  A.fijarReglas([{ id: 3, regla: 'r', efecto: { textos: [{ de: 'croissant', a: 'cuernito' }] } }]);
  try {
    const nueva = await armar(brief, { desdeCero: true });
    assert.ok(!/croissant/i.test(nueva.replace(/<(script|style)[\s\S]*?<\/\1>/g, '')), 'la nueva ya no lo dice');
    assert.match(nueva, /Cuernito/);
    assert.equal(await armar({ ...brief, marca: { ...brief.marca, propuestas: {} } }), antes, 'la que ya existía sale igual');
    const conSuya = { ...brief, marca: { ...brief.marca, propuestas: { reglas: A.paraPropuesta() } } };
    A.fijarReglas([]);
    assert.match(await armar(conSuya), /Cuernito/, 'quitar la regla no cambia la que ya la tenía');
  } finally { A.fijarReglas([]); }
});

test('qué cuenta como palabra general, qué problema es nuevo y cuándo pasan los pares', () => {
  assert.ok(textoGeneral({ de: 'bacon', a: 'tocino' }));
  assert.ok(!textoGeneral({ de: 'la', a: 'el' }));
  assert.ok(!textoGeneral({ de: 'Barbacoa deshebrada en plato de madera', a: 'Barbacoa' }), 'el nombre de un platillo no es vocabulario');
  assert.ok(!textoGeneral({ de: 'paloma', a: 'Paloma' }, ['Fonda La Paloma']));
  assert.deepEqual(nuevosProblemas(['celular: desborde horizontal 12 px'], ['celular: desborde horizontal 14 px', 'celular: foto rota']), ['celular: foto rota']);
  const f = (cumple, dana = false) => ({ cumple, dana });
  assert.ok(paresPasan([f(true), f(true), f(true), f(true), f(false)]));
  assert.ok(!paresPasan([f(true), f(true), f(true), f(true, true)]), 'uno dañado de cuatro no pasa');
  assert.ok(!paresPasan([]));
  assert.equal(sinNombres('En Fonda La Paloma los nombres son cortos', [{ negocio: 'Fonda La Paloma' }]), 'En el negocio los nombres son cortos');
});

test('los avisos son cortos y la página pública no enseña el pedido de una operadora', () => {
  const r = { id: 4, clave: 'pedido-9', estado: 'aplicada', regla: 'Usar tocino', explicacion: 'Las páginas nuevas dirán tocino.', usd: 0.0312, efecto: { textos: [{}] }, prueba: { muestras: [{}, {}, {}] } };
  const t = textoRegla(r, { id: 9, grupo: 9, pedido: "cambia 'bacon' por 'tocino'" });
  assert.match(t, /^Regla 4 activa para las páginas nuevas\.\n\nLas páginas nuevas dirán tocino\./);
  assert.match(t, /3 sitios de muestra/); assert.match(t, /0\.03 dólares/); assert.ok(t.length < 700); assert.ok(!t.includes('—'));
  assert.match(textoRegla({ ...r, efecto: { css: [{ letra: 'F', css: '' }] } }, null), /vale para la plantilla F\./);
  const h = pagina([{ ...r, estado: 'en_fila', explicacion: null, regla: 'texto crudo de Fonda Lupita' }, r]);
  assert.ok(!h.includes('Fonda Lupita')); assert.match(h, /Usar tocino/); assert.match(h, /noindex/);
});
