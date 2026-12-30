// La plática del anuncio (30-dic-2026): qué cuenta como sí y no, los botones que acepta WhatsApp, encontrar sus redes sin inventarlas y entender qué pide cambiar.
import test from 'node:test';
import assert from 'node:assert/strict';

const P = await import('../src/prospectos/anuncio_platica.js');

test('sí y no, como los escribe la gente; lo demás no se adivina', () => {
  for (const t of ['Sí', 'si', 'Claro que sí', 'Sí, me encanta', 'Está muy bien', 'me gusta mucho', 'ok gracias', '👍', '😍', 'Es ese', 'sí, ese es el mío', 'dale']) assert.equal(P.esSi(t), true, t);
  for (const t of ['No', 'no gracias', 'No me gusta', 'no me convence', '👎', 'Ninguno', 'más o menos']) { assert.equal(P.esNo(t), true, t); assert.equal(P.esSi(t), false, t); }
  for (const t of ['Sí pero más corta', 'no me gusta la voz', '¿cuánto cuesta?', 'mi página es otra', 'Siempre abierto']) { assert.equal(P.esSi(t), false, t); assert.equal(P.esNo(t), false, t); }
});

test('los botones y las listas caben en lo que acepta WhatsApp', () => {
  const b = P.conBotones('¿Te gusta?', [{ id: 'a', title: 'Sí' }, { id: 'b', title: 'No' }], { video: 'https://x.mx/v.mp4' }).interactivo;
  assert.deepEqual(b.header, { type: 'video', video: { link: 'https://x.mx/v.mp4' } }); assert.deepEqual(b.action.buttons.map((x) => x.reply), [{ id: 'a', title: 'Sí' }, { id: 'b', title: 'No' }]);
  const l = P.conLista('¿Cuál?', 'Escoger', Array.from({ length: 12 }, (_, i) => ({ id: `${i}`, title: 'Un nombre larguísimo de cafetería', description: 'x'.repeat(100) }))).interactivo.action;
  assert.equal(l.sections[0].rows.length, 10); for (const r of l.sections[0].rows) { assert.ok(r.title.length <= 24); assert.ok(r.description.length <= 72); }
});

test('un botón de otra plática no cuenta', () => {
  assert.deepEqual(P.tocoDe({ id: 7 }, { payload: 'anu:7:gusta:2:si' }), ['gusta', '2', 'si']);
  for (const p of ['anu:8:gusta:2:si', 'VER_PROPUESTAS', null]) assert.equal(P.tocoDe({ id: 7 }, { payload: p }), null);
});

test('una sola pregunta por mensaje, sin guiones largos ni palabras de máquina', () => {
  const T = P.TEXTOS, l = 'https://www.instagram.com/x/';
  for (const t of [T.buscando, T.esta.instagram(l), T.esta.facebook(l), T.cual.instagram, T.cual.facebook, T.escribe.instagram, T.escribe.facebook, T.armando, T.primera, T.corregida, T.otra(1), T.otra(5), T.gusta, T.mandoOtra(1), T.mandoOtra(2), T.comoSeguimos, T.cambiarias, T.cambiado, T.cambiadoYaNo, T.conEquipo, T.mandaFotos, T.enCuanto, T.esperar, T.escribelo, T.gratis]) {
    assert.ok((t.match(/\?/g) || []).length <= 1, t); assert.doesNotMatch(t, /—|–|undefined/, t);
  }
  assert.equal(T.mandoOtra(1), '¿Te mando la segunda?'); assert.equal(T.mandoOtra(2), '¿Te mando la tercera?');
});

test('su Instagram buscado por nombre: el que se llama igual y es de Mérida va solo; los de otro lado no se ofrecen', async () => {
  const con = (profiles) => ({ cliente: () => ({ pedir: async (r, o) => { assert.equal(r, '/v1/instagram/search/profiles'); assert.equal(o.query, 'Café Lunares Mérida'); return { profiles }; } }) });
  const n = { nombre: 'Café Lunares', giro: 'cafeteria' };
  assert.deepEqual(await P.enInstagram(n, n.nombre, con([{ username: 'cafelunares', full_name: 'Café Lunares', biography: 'Mérida, Yucatán' }, { username: 'lunares.cafe.gdl', full_name: 'Café Lunares', biography: 'Guadalajara' }])), ['https://www.instagram.com/cafelunares/']);
  assert.deepEqual(await P.enInstagram(n, n.nombre, con([{ username: 'cafe_lunares', full_name: 'Café Lunares', biography: '' }, { username: 'lunarescafe', full_name: 'Lunares Café', biography: '' }])), ['https://www.instagram.com/cafe_lunares/', 'https://www.instagram.com/lunarescafe/']);
  assert.deepEqual(await P.enInstagram(n, n.nombre, con([{ username: 'otracosa', full_name: 'Tacos El Güero', biography: 'Mérida' }])), []);
});

test('lo que diga la IA se limpia: solo ligas de perfiles, y si no buscó de verdad no se ofrece nada', async () => {
  const n = { nombre: 'Café Lunares' }, ig = async () => [];
  let pidio; const r = await P.buscarCandidatas(n, ['instagram', 'facebook'], { ig, invocar: async (_, o) => { pidio = o; return { instagram: ['https://www.instagram.com/cafelunares/?hl=es', 'https://www.instagram.com/p/ABC/', 'no sé'], facebook: 'https://facebook.com/cafelunares' }; } });
  assert.equal(pidio.con_busqueda, true, 'exige que haya buscado'); assert.deepEqual(r, { instagram: ['https://www.instagram.com/cafelunares/'], facebook: ['https://www.facebook.com/cafelunares'] });
  assert.deepEqual(await P.buscarCandidatas(n, ['facebook'], { ig, invocar: async () => { throw new Error('contestó sin buscar'); } }), { instagram: [], facebook: [] });
});

test('qué pide cambiar: lo del texto, la voz, los colores, y lo que no se puede hacer solo', async () => {
  const p = { formato: 'album', escenas: [] }, con = (data) => ({ pedir: async () => ({ data }) });
  assert.deepEqual(await P.entenderCambio('más corto', p, con({ escribe: true, pide: 'Textos más cortos' })), { dijo: 'más corto', pide: 'Textos más cortos', escribe: true });
  assert.deepEqual(await P.entenderCambio('otra voz', p, con({ escribe: false, pide: 'Otra voz', voz: 'mujer' })), { dijo: 'otra voz', pide: 'Otra voz', escribe: false, voz: 'mujer' });
  const x = await P.entenderCambio('no me gustan los colores ni las letras', p, con({ escribe: false, pide: 'x', colores: ['#112233', '#aabbcc', 'rojo'], estilo: true })); assert.deepEqual(x.colores, ['#112233', '#aabbcc']); assert.deepEqual(x.sin, ['album']);
  assert.equal((await P.entenderCambio('pon mi logo nuevo', p, con({ escribe: false, pide: 'x', persona: 'cambiar el logo' }))).persona, 'cambiar el logo');
  assert.equal((await P.entenderCambio('mmm no sé, algo más nuestro', p, con({ escribe: false, pide: 'Algo más nuestro' }))).escribe, true, 'si no se ubica, son instrucciones para quien escribe');
  assert.deepEqual(await P.entenderCambio('más corto', p, { pedir: async () => { throw new Error('se cayó'); } }), { dijo: 'más corto', pide: 'más corto', escribe: true });
});

test('cuál sigue: la corregida primero, nunca una que no pasó, ni antes del visto bueno', () => {
  const pub = (n, x = {}) => ({ n, estado: 'lista', video: `v${n}`, primera: true, ...x }), s = (x = {}) => ({ vistas: [], pedidas: [], buenas: [], modo: null, corrige: null, ...x });
  const mes = { publicaciones: [pub(1), pub(2), pub(3), pub(4, { primera: false })] };
  assert.equal(P.siguienteDe(mes, s(), { solo: true }).p.n, 1); assert.equal(P.siguienteDe(mes, s(), { solo: true, malas: [{ n: 1 }] }).p.n, 2);
  assert.deepEqual([P.siguienteDe(mes, s()).p, P.siguienteDe(mes, s()).porVer.map((p) => p.n)], [null, [1, 2, 3]], 'sin el visto bueno no sale');
  assert.equal(P.siguienteDe(mes, s({ buenas: ['1.0'] })).p.n, 1);
  const vio = [{ n: 1, clave: '1.0', gusta: 'si' }, { n: 2, clave: '2.0', gusta: 'no' }];
  assert.equal(P.siguienteDe({ publicaciones: [pub(1), pub(2, { version: 1 }), pub(3)] }, s({ vistas: vio, corrige: 2 }), { solo: true }).p.n, 2);
  assert.equal(P.siguienteDe({ publicaciones: [pub(1), pub(2, { estado: 'pendiente', video: null }), pub(3)] }, s({ vistas: vio, corrige: 2 }), { solo: true }).p, null, 'espera a la corregida');
  assert.equal(P.siguienteDe({ publicaciones: [pub(1), pub(2, { estado: 'fallo' }), pub(3)] }, s({ vistas: vio, corrige: 2 }), { solo: true }).p.n, 3, 'si no salió, sigue la otra');
  assert.equal(P.siguienteDe(mes, s({ vistas: [1, 2, 3].map((n) => ({ n, clave: `${n}.0`, gusta: 'si' })), modo: 'una' }), { solo: true }).p.n, 4);
});
