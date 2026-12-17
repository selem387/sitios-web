// El sitio en vivo de un prospecto conserva los cambios hechos en su propuesta, también cuando después edita en su panel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { piezas, unir, cuadra } from '../src/panel/propuesta_fija.js';

const base = '<html><head><style>:root{--c:#111;--f:#fff}\nh1{color:var(--c)}</style></head><body><h1 class="t"><span>Café de</span><br><b>aquí</b></h1><p>Horario: 8 a 20</p><ul><li>Capuchino</li><li>Pan</li></ul><footer>Tel 999</footer></body></html>';
const aprobada = base.replace('<span>Café de</span><br><b>aquí</b>', 'Café tostado en casa').replace('</head>', '<style>a{color:green!important}</style></head>');

test('piezas unidas dan el mismo HTML', () => { for (const h of [base, aprobada]) assert.equal(piezas(h).join(''), h); });

test('si el dueño no ha cambiado nada, sale la página aprobada tal cual', () => {
  assert.equal(unir(base, aprobada, base).html, aprobada);
});

test('lo que el dueño cambia en su panel entra sin perder las ediciones de la propuesta', () => {
  const actual = base.replace('8 a 20', '7 a 23').replace('<li>Pan</li>', '<li>Pan</li><li>Té</li>').replace('--c:#111', '--c:#7A1F2B');
  const { html, conflictos, unida } = unir(base, aprobada, actual);
  assert.equal(unida, true); assert.equal(conflictos, 0);
  for (const x of ['<h1 class="t">Café tostado en casa</h1>', 'a{color:green!important}', '7 a 23', '<li>Té</li>', '--c:#7A1F2B']) assert.ok(html.includes(x), x);
});

test('si el dueño cambia lo mismo que se editó en la propuesta, manda lo del dueño', () => {
  const { html, conflictos } = unir(base, aprobada, base.replace('<b>aquí</b>', '<b>para ti</b>'));
  assert.equal(conflictos, 1);
  assert.ok(html.includes('para ti') && !html.includes('tostado en casa'));
  assert.ok(html.includes('a{color:green!important}'), 'la otra edición se conserva');
});

test('cuadra detecta etiquetas sin cerrar e ignora scripts y svg', () => {
  assert.equal(cuadra(aprobada), true);
  assert.equal(cuadra('<div><p>a</div>'), false);
  assert.equal(cuadra('<div><img src="a"><br><script>if(a<b){}</script><svg><path d=""/></svg></div>'), true);
});
