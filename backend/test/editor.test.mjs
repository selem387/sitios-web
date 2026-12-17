// Editor con chat de cada propuesta y botón único "Pedir cambios" (Sebastián, 14-dic-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const E = await import('../src/prospectos/editor.js');
const B = await import('../src/generador/barra_borrador.js');

const n = { id: 1, folio: 'abc123', token: 'tok12345', nombre: 'Tacos Don Pepe', opciones: [{ nombre: 'Uno' }, { nombre: 'Dos' }, { nombre: 'Tres' }, { nombre: 'Cuatro' }], ocultas: [2] };

test('barra: un solo botón "Pedir cambios", sin los tres de antes', () => {
  const h = B.conBarraBorrador('<html><body><p>x</p></body></html>', { acciones: { cambios: '/p/abc123/1/editar' }, modo: 'ir' });
  assert.match(h, /Pedir cambios/);
  assert.doesNotMatch(h, /Me gusta como est|No me gusta/);
  assert.match(h, /\/p\/abc123\/1\/editar/);
  assert.match(h, /"modo":"ir"/);
  assert.equal(B.conBarraBorrador('<body></body>', { acciones: {} }), '<body></body>');
});

test('editor del negocio: solo sus propuestas visibles, numeradas como las ve, sin las ocultas', () => {
  const h = E.paginaEditor(n, 3, { negocio: true });
  assert.match(h, /Opción 2 · Tres/);
  assert.doesNotMatch(h, /Dos/);
  assert.match(h, /Regresar a la original/);
  assert.match(h, /\/p\/abc123\/3\/editar\/html/);
  assert.doesNotMatch(h, /Solo el equipo/);
});

test('editor del equipo: todas, con las ocultas marcadas', () => {
  const h = E.paginaEditor(n, 1, {});
  assert.match(h, /Propuesta 2 · Dos \(oculta\)/);
  assert.match(h, /\/editor\/abc123\/1\/html/);
  assert.match(h, /Solo el equipo/);
});

test('el texto del negocio se escapa en el historial', () => {
  const h = E.paginaEditor(n, 1, { negocio: true, hist: [{ pedido: '<script>x</script>', resultado: 'aplicado', resumen: 'ok' }] });
  assert.doesNotMatch(h, /<script>x<\/script>/);
});

test('tope por hora del negocio', async () => {
  const q = async () => ({ rows: [{ c: 12 }] });
  assert.equal(await E.excedeTope(n, { q, tope: 12 }), true);
  assert.equal(await E.excedeTope(n, { q: async () => ({ rows: [{ c: 3 }] }), tope: 12 }), false);
});

test('aplicarPedido: si la captura no ve el cambio, reintenta y si sigue sin verse deja la propuesta como estaba', async () => {
  const fs = await import('node:fs/promises');
  const os = await import('node:os');
  const path = await import('node:path');
  const { aplicarPedido, archivoDe } = await import('../src/prospectos/editor.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ed-'));
  const n = { folio: 'abc123', token: path.relative((await import('../src/generador/propuestas_html.js')).DIR_PROPUESTAS, dir), opciones: [{ letra: 'A' }], letras: ['A'] };
  const archivo = archivoDe(n, 1);
  await fs.mkdir(path.dirname(archivo), { recursive: true });
  await fs.writeFile(archivo, '<html><head></head><body>hola</body></html>');
  let llamadas = 0;
  const editar = async (a) => { llamadas++; await fs.writeFile(a, `<html><head><style>x${llamadas}</style></head><body>hola</body></html>`); return { ok: true, resumen: 'cambié las fotos' }; };
  const captura = async () => 'https://ejemplo/cap.png';
  const pedir = async () => ({ data: { se_ve: 'no', nota: 'las fotos siguen igual' } });
  const r = await aplicarPedido(n, 1, 'que las fotos llenen el slider', { editar, captura, pedir, registrar: async () => {}, url: 'https://ejemplo/p' });
  assert.equal(r.ok, false);
  assert.equal(llamadas, 2);
  assert.match(r.motivo, /no se ve: las fotos siguen igual/);
  assert.equal(await fs.readFile(archivo, 'utf8'), '<html><head></head><body>hola</body></html>');
});

test('aplicarPedido: con la captura que sí ve el cambio queda verificado', async () => {
  const fs = await import('node:fs/promises');
  const os = await import('node:os');
  const path = await import('node:path');
  const { aplicarPedido, archivoDe } = await import('../src/prospectos/editor.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ed-'));
  const n = { folio: 'abc124', token: path.relative((await import('../src/generador/propuestas_html.js')).DIR_PROPUESTAS, dir), opciones: [{ letra: 'A' }], letras: ['A'] };
  const archivo = archivoDe(n, 1);
  await fs.mkdir(path.dirname(archivo), { recursive: true });
  await fs.writeFile(archivo, '<p>a</p>');
  const editar = async (a) => { await fs.writeFile(a, '<p>b</p>'); return { ok: true, resumen: 'listo' }; };
  const r = await aplicarPedido(n, 1, 'cambia a b', { editar, captura: async () => 'u', pedir: async () => ({ data: { se_ve: 'si' } }), registrar: async () => {}, url: 'https://ejemplo/p' });
  assert.equal(r.ok, true);
  assert.equal(r.verificado, true);
});

test('motivoSencillo nunca queda vacío', async () => {
  const { motivoSencillo } = await import('../src/prospectos/agente_operadora.js');
  assert.ok(motivoSencillo([]).length > 20);
  assert.match(motivoSencillo(['ediciones_html[0]: "buscar" no está tal cual en HTML ACTUAL']), /pedazo exacto/);
  assert.match(motivoSencillo(['tus ediciones dejaban la página igual']), /dejaba la página igual/);
});

test('sembrarReglaSlider deja la regla del slider como propuesta sin duplicarla', async () => {
  const { sembrarReglaSlider, REGLA_SLIDER } = await import('../src/prospectos/reglas_candidatas.js');
  const llamadas = [];
  const q = async (sql, params) => { llamadas.push({ sql, params }); return { rows: /INSERT INTO prospeccion.reglas_candidatas/.test(sql) ? [{ id: 7 }] : [] }; };
  assert.equal(await sembrarReglaSlider({ q }), 7);
  const ins = llamadas.find((l) => /INSERT INTO prospeccion.reglas_candidatas/.test(l.sql));
  assert.match(ins.sql, /'propuesta'\) ON CONFLICT \(clave\) DO NOTHING/);
  assert.equal(ins.params[0], REGLA_SLIDER.clave);
  assert.match(REGLA_SLIDER.regla, /object-fit: cover/);
});

test('aplicarPedido en la prueba del equipo guarda la original y "Regresar a la original" la devuelve', async () => {
  const fs = await import('node:fs/promises');
  const os = await import('node:os');
  const path = await import('node:path');
  const { aplicarPedido, archivoDe, original } = await import('../src/prospectos/editor.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ed-'));
  const n = { folio: 'abc125', token: path.relative((await import('../src/generador/propuestas_html.js')).DIR_PROPUESTAS, dir), opciones: [{ letra: 'A' }], letras: ['A'] };
  const archivo = archivoDe(n, 1);
  await fs.mkdir(path.dirname(archivo), { recursive: true });
  const base = '<html><head></head><body>hola</body></html>';
  await fs.writeFile(archivo, base);
  const editar = async (a) => { await fs.writeFile(a, '<html><head></head><body>adios</body></html>'); return { ok: true, resumen: 'cambié' }; };
  const r = await aplicarPedido(n, 1, 'cambia hola', { canal: 'prueba', editar, captura: async () => 'u', pedir: async () => ({ data: { se_ve: 'si' } }), registrar: async () => {}, url: 'https://ejemplo/p' });
  assert.equal(r.ok, true);
  const o = await original(n, 1);
  assert.equal(o.ok, true);
  assert.equal(await fs.readFile(archivo, 'utf8'), base);
});

// 15-dic-2026 (Cafetería Impala): el relleno de fotos trae un <svg> de cámara y un onerror; los pedidos que tocaban esas
// tarjetas fallaban con "no encontré en el código de la página el pedazo exacto".
const RELLENO = (txt) => `<li><span class="foto-pendiente" data-relleno-foto role="img" aria-label="Aquí va una foto de tu platillo"><img src="a.jpg" alt="" aria-hidden="true" loading="lazy" data-relleno-foto onerror="this.onerror=null;this.src='data:image/gif;base64,R0lG'"><span class="foto-pendiente-txt" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3"/><circle cx="12" cy="13" r="3.5"/></svg><span class="fp-t">Aquí va una foto de tu platillo</span></span></span><div><p class="eg-it-n">${txt}</p></div></li>`;
const PAGINA = `<html><head><style>p{}</style><script>var x=1</script></head><body><ul class="eg-items">${RELLENO('Sopa rojiza con carne en taza rayada')}${RELLENO('Milkshake de chocolate con Oreo')}</ul><ul class="eg-sueltos"><li><img src="e.jpg" alt="Enchiladas en mole oscuro con totopos" loading="lazy"><p>Enchiladas en mole oscuro con totopos</p></li></ul></body></html>`;

async function conPagina(fn) {
  const fs = await import('node:fs/promises');
  const os = await import('node:os');
  const path = await import('node:path');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ed-'));
  const f = path.join(dir, 'AG.html');
  await fs.writeFile(f, PAGINA);
  try { return await fn(f, fs); } finally { await fs.rm(dir, { recursive: true, force: true }); }
}

test('editarHtml: quita tarjetas con relleno copiando el svg como lo ve la IA (marca numerada)', async () => {
  const A = await import('../src/prospectos/agente_operadora.js');
  await conPagina(async (f, fs) => {
    let visto = '';
    const r = await A.editarHtml(f, 'quita Sopa rojiza con carne en taza rayada', { pedir: async ({ contenido }) => {
      visto = contenido;
      const li = contenido.match(/<li><span class="foto-pendiente"[\s\S]*?Sopa rojiza con carne en taza rayada<\/p><\/div><\/li>/)[0];
      return { data: { ediciones: [{ buscar: li, reemplazar: '' }], resumen: 'Quité la sopa.' } };
    } });
    assert.equal(r.ok, true, r.motivo);
    assert.match(visto, /<svg data-tw-oculto="\d+">…<\/svg>/);
    assert.doesNotMatch(visto, /var x=1/);
    const h = await fs.readFile(f, 'utf8');
    assert.doesNotMatch(h, /Sopa rojiza/);
    assert.match(h, /Milkshake de chocolate con Oreo/);
    assert.match(h, /<script>var x=1<\/script>/);
    assert.equal((h.match(/<svg\b/g) || []).length, 1);
  });
});

test('editarHtml: la forma vieja "<svg>…</svg>" también se encuentra y se conserva si se queda', async () => {
  const A = await import('../src/prospectos/agente_operadora.js');
  await conPagina(async (f, fs) => {
    const viejo = RELLENO('Milkshake de chocolate con Oreo').replace(/<svg\b[\s\S]*?<\/svg>/, '<svg>…</svg>');
    const r = await A.editarHtml(f, 'cambia Milkshake por Malteada', { pedir: async () => ({ data: { ediciones: [{ buscar: viejo, reemplazar: viejo.replace('Milkshake de chocolate con Oreo', 'Malteada') }] } }) });
    assert.equal(r.ok, true, r.motivo);
    const h = await fs.readFile(f, 'utf8');
    assert.match(h, /<p class="eg-it-n">Malteada<\/p>/);
    assert.equal((h.match(/<circle cx="12"/g) || []).length, 2, 'el svg de la cámara sigue completo');
    assert.match(h, /onerror="this.onerror=null/);
  });
});

test('editarHtml: copiar el onerror que ya trae el relleno no cuenta como código nuevo; uno nuevo sí se rechaza', async () => {
  const A = await import('../src/prospectos/agente_operadora.js');
  await conPagina(async (f) => {
    const li = RELLENO('Sopa rojiza con carne en taza rayada');
    const ok = await A.editarHtml(f, 'cambia el nombre', { pedir: async () => ({ data: { ediciones: [{ buscar: li, reemplazar: li.replace('Sopa rojiza con carne en taza rayada', 'Sopa del día') }] } }) });
    assert.equal(ok.ok, true, ok.motivo);
    const malo = await A.editarHtml(f, 'x', { pedir: async () => ({ data: { ediciones: [{ buscar: '<p>Enchiladas en mole oscuro con totopos</p>', reemplazar: '<p onclick="x()">Enchiladas</p>' }] } }) });
    assert.equal(malo.ok, false);
  });
});

test('editarHtml: si el segundo intento se rinde, dice por qué falló el primero', async () => {
  const A = await import('../src/prospectos/agente_operadora.js');
  await conPagina(async (f) => {
    let k = 0;
    const r = await A.editarHtml(f, 'x', { pedir: async () => (k++ ? { data: { ediciones: [] } } : { data: { ediciones: [{ buscar: '<p>No existe</p>', reemplazar: '<p>y</p>' }] } }) });
    assert.equal(r.ok, false);
    assert.match(r.motivo, /pedazo exacto/);
  });
});

test('revisarCambio: manda la página completa en tramos (antes y después) con el modelo de revisiones', async () => {
  const { revisarCambio } = await import('../src/prospectos/editor.js');
  const pedidas = [];
  const captura = async (u, o) => { pedidas.push(o); return o.tramos ? Array.from({ length: o.tramos }, (_, k) => `https://x/${o.ancho}-${k}.png`) : `https://x/${o.ancho}.png`; };
  let enviado;
  const pedir = async (o) => { enviado = o; return { data: { se_ve: 'si' } }; };
  const antes = { cel: ['a1', 'a2', 'a3'], pc: ['b1', 'b2'] };
  const v = await revisarCambio('https://p', 'cambia la carta', 'cambié', antes, { captura, pedir, modelo: 'm-vision' });
  assert.equal(v.ok, true);
  assert.deepEqual(pedidas.map((o) => o.tramos).sort(), [2, 3]);
  assert.equal(enviado.model, 'm-vision');
  assert.equal(enviado.contenido.filter((c) => c.type === 'image').length, 10);
  assert.ok(enviado.contenido.some((c) => c.type === 'text' && /DESPUÉS, celular, tramo 3 de 3/.test(c.text)));
});

test('revisarCambio: si la revisión falla lo registra y regresa null', async () => {
  const { revisarCambio } = await import('../src/prospectos/editor.js');
  const v = await revisarCambio('https://p', 'x', 'y', {}, { captura: async () => ['u'], pedir: async () => { throw new Error('boom'); }, modelo: 'm' });
  assert.equal(v.ok, null);
});

test('seccionCambiada: da el id de la sección donde cambió el texto', async () => {
  const { seccionCambiada } = await import('../src/prospectos/editor.js');
  const base = '<html><head><style>a{}</style></head><body><header id="inicio"><h1>Hola</h1></header><section id="carta"><div class="x"><p>Sopa rojiza</p></div></section><section id="contacto"><p>Calle</p></section></body></html>';
  assert.equal(seccionCambiada(base, base.replace('Sopa rojiza', 'Sopa')), '#carta');
  assert.equal(seccionCambiada(base, base.replace('Calle', 'Av')), '#contacto');
  assert.equal(seccionCambiada(base, base.replace('a{}', 'b{}')), null);
  assert.equal(seccionCambiada(base, base), null);
});

test('revisarCambio: con la sección que cambió agrega sus capturas', async () => {
  const { revisarCambio } = await import('../src/prospectos/editor.js');
  const sel = [];
  const captura = async (u, o) => { if (o.selector) { sel.push(o.selector); return `https://x/sec-${o.ancho}.png`; } return o.tramos ? ['https://x/t.png'] : 'https://x/a.png'; };
  let enviado;
  await revisarCambio('https://p', 'cambia la carta', 'ok', {}, { captura, pedir: async (o) => { enviado = o; return { data: { se_ve: 'si' } }; }, modelo: 'm', seccion: '#carta' });
  assert.deepEqual(sel.sort(), ['#carta', '#carta']);
  assert.ok(enviado.contenido.some((c) => c.type === 'text' && /LA SECCIÓN QUE CAMBIÓ, celular/.test(c.text)));
});

test('soloTexto: reconoce cambios de texto y descarta los de etiquetas o estilos', async () => {
  const { soloTexto } = await import('../src/prospectos/editor.js');
  assert.equal(soloTexto([{ buscar: '<h3 class="t">Sopa rojiza</h3>', reemplazar: '<h3 class="t">Aquí va la foto</h3>' }, { buscar: 'alt="Sopa"><h3>Sopa</h3>', reemplazar: 'alt="Foto"><h3>Foto</h3>' }]), true);
  assert.equal(soloTexto([{ buscar: '<h3 class="t">Sopa</h3>', reemplazar: '<h3 class="u">Sopa</h3>' }]), false);
  assert.equal(soloTexto([{ buscar: '</head>', reemplazar: '<style>h3{color:red}</style></head>' }]), false);
  assert.equal(soloTexto([]), false);
  assert.equal(soloTexto(undefined), false);
});

test('aplicarPedido: un cambio solo de texto no se deshace aunque la IA diga que no se ve', async () => {
  const fs = await import('node:fs/promises');
  const os = await import('node:os');
  const path = await import('node:path');
  const { aplicarPedido, archivoDe } = await import('../src/prospectos/editor.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ed-'));
  const n = { folio: 'abc125', token: path.relative((await import('../src/generador/propuestas_html.js')).DIR_PROPUESTAS, dir), opciones: [{ letra: 'A' }], letras: ['A'] };
  const archivo = archivoDe(n, 1);
  await fs.mkdir(path.dirname(archivo), { recursive: true });
  await fs.writeFile(archivo, '<html><body><h3>Sopa rojiza</h3></body></html>');
  let llamadas = 0;
  const editar = async (a) => { llamadas++; await fs.writeFile(a, '<html><body><h3>Aquí va la foto</h3></body></html>'); return { ok: true, resumen: 'cambié el texto', cambios: [{ buscar: '<h3>Sopa rojiza</h3>', reemplazar: '<h3>Aquí va la foto</h3>' }] }; };
  const r = await aplicarPedido(n, 1, 'cambia Sopa rojiza por Aquí va la foto', { editar, captura: async () => 'u', pedir: async () => ({ data: { se_ve: 'no', nota: 'no se ve la sopa' } }), registrar: async () => {}, url: 'https://ejemplo/p' });
  assert.equal(r.ok, true);
  assert.equal(r.verificado, true);
  assert.equal(llamadas, 1);
  assert.match(await fs.readFile(archivo, 'utf8'), /Aquí va la foto/);
});

test('prueba del equipo en el editor del negocio (?eq=1): todas con su número fijo, también la oculta abierta', () => {
  const h = E.paginaEditor(n, 2, { negocio: true, prueba: true });
  assert.match(h, /Propuesta 2 · Dos \(oculta\)/);
  assert.match(h, /<option value="2" selected[ >]/);
  assert.match(h, /\/p\/abc123\/2\/editar/);
  // La vista de la derecha también va con ?eq=1: sin eso la oculta salía "No encontrada" dentro del editor.
  assert.match(h, /\/p\/abc123\/2\/editar\/html\?eq=1"/);
  assert.doesNotMatch(E.paginaEditor(n, 1, { negocio: true }), /\/html\?eq=1"/);
});
