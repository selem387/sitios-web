// El embudo del anuncio (27-dic-2026): entender lo que contesta el café, encontrar el suyo sin confundirlo con otro y decidir qué puede salir.
import test from 'node:test';
import assert from 'node:assert/strict';

const A = await import('../src/prospectos/anuncio.js'), L = await import('../src/prospectos/anuncio_lugares.js'), P = await import('../src/prospectos/anuncio_produccion.js');
const { leerEntrante } = await import('../src/prospectos/whatsapp.js'), { ajeno } = await import('../src/prospectos/asignacion.js'), { medirTodo, anotarIA, anotarPago } = await import('../src/medidor.js');

const lugar = (nombre, direccion = 'C. 60 491, Centro, 97000 Mérida, Yuc., México', x = {}) => ({ place_id: `g-${nombre}-${direccion}`, nombre, direccion, telefono: null, ...x });

test('el mensaje que llega de un anuncio dice de cuál, también reenviado por n8n', () => {
  const ev = { type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { id: 'y1', wamid: 'w1', from: '+5219991234567', type: 'text', text: { body: 'Lo quiero' },
    referral: { source_url: 'https://fb.me/x', source_type: 'ad', source_id: '120210000000000001', headline: 'Tu café', ctwa_clid: 'clic' } } };
  for (const b of [ev, { body: ev }, [{ body: ev }]]) assert.deepEqual(leerEntrante(b).anuncio, { tipo: 'ad', id: '120210000000000001', liga: 'https://fb.me/x', titulo: 'Tu café', clic: 'clic' });
  delete ev.whatsappInboundMessage.referral;
  assert.equal('anuncio' in leerEntrante(ev), false);
});

test('solo cuentan los anuncios dados de alta: a los clientes de Intiviso no se les pregunta por su café', () => {
  const a = { anuncios: { '120210000000000001': 'cafeteria' }, textos: ['¡Hola! Lo quiero para mi café'] };
  assert.deepEqual(A.esDelAnuncio({ texto: 'x', anuncio: { tipo: 'ad', id: '120210000000000001' } }, a), { giro: 'cafeteria' });
  assert.equal(A.esDelAnuncio({ texto: '¡Hola! Lo quiero para mi café', anuncio: { tipo: 'ad', id: '999999' } }, a), null, 'otro anuncio de Intiviso');
  assert.equal(A.esDelAnuncio({ texto: 'Hola, ¿ya está mi lona?' }, a), null);
  assert.deepEqual(A.esDelAnuncio({ texto: 'hola lo quiero para mi cafe' }, a), { giro: 'cafeteria' }, 'WhatsApp no mandó de qué anuncio viene');
  assert.equal(A.esDelAnuncio({ texto: 'Lo quiero' }, A.AJUSTES), null, 'sin nada dado de alta, nadie');
});

test('el primer mensaje: si solo dice que lo quiere se le pregunta; si ya trae el nombre, no', () => {
  for (const t of ['Hola', '¡Hola! Lo quiero', 'Lo quiero para mi café', 'Buenas tardes, me interesa', 'Quiero más información', 'info', '¿Cuánto cuesta?', '']) assert.equal(A.soloLoQuiere(t), true, t);
  for (const t of ['Lo quiero para Café Luna', 'Hola, soy del Tinoc Café', 'Café Luna']) assert.equal(A.soloLoQuiere(t), false, t);
});

test('entiende el nombre y no acepta uno que él no escribió', async () => {
  const con = (data) => ({ pedir: async () => ({ data }) });
  assert.deepEqual(await A.entender('se llama luna nueva, en la itzimná', con({ tipo: 'nombre', nombre: 'luna nueva', zona: 'itzimná' })), { tipo: 'nombre', nombre: 'luna nueva', zona: 'itzimná' });
  assert.deepEqual(await A.entender('Mi café se llama Luna', con({ tipo: 'nombre', nombre: 'Starbucks' })), { tipo: 'nombre', nombre: 'Luna' }, 'la IA inventó otro');
  assert.deepEqual(await A.entender('¿cuánto cuesta?', con({ tipo: 'pregunta' })), { tipo: 'pregunta' });
  const sin = { pedir: async () => { throw new Error('se cayó'); } };
  assert.deepEqual(await A.entender('Hola, mi café se llama La Negrita', sin), { tipo: 'nombre', nombre: 'La Negrita' });
  assert.deepEqual(await A.entender('¿y eso qué incluye?', sin), { tipo: 'otro' });
});

test('mismo nombre aunque lo escriba distinto; otro nombre no', () => {
  assert.equal(L.parecido('tinoc', 'Tinoc Café'), 'igual');
  assert.equal(L.parecido('Cafe Luna nueva', 'LunaNueva Coffee Shop'), 'igual');
  assert.equal(L.parecido('kiin cafe', "Ki'in Café"), 'igual');
  assert.equal(L.parecido('Manifesto', 'Manifiesto Casa Tostadora Calabrese'), 'contiene');
  assert.equal(L.parecido('Luna', 'Media Luna'), 'contiene');
  assert.equal(L.parecido('Café Sol', 'Café Luna'), null, 'compartir "café" no es parecerse');
  assert.equal(L.parecido('Café Roma', 'Café Rosa'), null, 'palabras cortas: una letra cambia el negocio');
});

test('cuál es: sigue sin preguntar solo si no hay duda', () => {
  const u = L.elegir('Tinoc café', [lugar('Tinoc Café'), lugar('Café Montejo')]);
  assert.equal(u.es, 'uno'); assert.equal(u.seguro, true); assert.equal(u.lugar.nombre, 'Tinoc Café'); assert.equal('p' in u.lugar, false);
  assert.equal(L.elegir('Luna', [lugar('Media Luna')]).seguro, false, 'se le pregunta si es ese');
  const v = L.elegir('Manifiesto', [lugar('Manifiesto Casa Tostadora', 'C. 59 508, Centro'), lugar('Manifiesto Casa Tostadora', 'C. 18 99, México')]);
  assert.equal(v.es, 'varios'); assert.equal(v.lugares.length, 2);
  assert.equal(L.elegir('Café Luna', [lugar('Café Luna'), lugar('Café Luna Norte')]).es, 'varios', 'puede ser la otra sucursal');
  assert.equal(L.elegir('Café Luna', [lugar('Café Luna'), lugar('Media Luna Bistro')]).seguro, true);
  assert.equal(L.elegir('Zuhuy', [lugar('Café Montejo'), lugar('Tinoc Café')]).es, 'ninguno');
  const s = L.elegir('Café Luna', [lugar('Café Luna', 'Centro'), lugar('Café Luna', 'Norte', { telefono: '999 123 4567' })], { cel: '9991234567' });
  assert.equal(s.es, 'uno'); assert.equal(s.lugar.direccion, 'Norte', 'escribe desde el número de su ficha');
});

test('de Google solo pasan los abiertos, de comida y de Yucatán', async () => {
  process.env.GOOGLE_PLACES_KEY = 'k';
  const p = (nombre, x = {}) => ({ id: nombre, displayName: { text: nombre }, formattedAddress: 'C. 60 1, Centro, 97000 Mérida, Yuc., México', types: ['cafe', 'food'], ...x });
  let pidio;
  const l = await L.buscarEnGoogle('Luna', { zona: 'Itzimná', pedir: async (u, o) => { pidio = JSON.parse(o.body); return new Response(JSON.stringify({ places: [p('Luna'), p('Cerrado', { businessStatus: 'CLOSED_PERMANENTLY' }), p('Luna CDMX', { formattedAddress: 'Roma, Ciudad de México, CDMX, México' }), p('Luna Spa', { types: ['spa'] })] })); } });
  assert.deepEqual(l.map((x) => x.nombre), ['Luna']);
  assert.equal(pidio.textQuery, 'Luna cafetería Itzimná Mérida, Yucatán');
  assert.equal(L.donde('C. 60 491, Parque Santa Lucia, Centro, 97000 Mérida, Yuc., México'), 'C. 60 491, Parque Santa Lucia');
});

test('cuál eligió', () => {
  const l = [lugar('Manifiesto', 'Calle 59 508, Centro'), lugar('Manifiesto', 'Calle 18 99, México')];
  for (const [t, i] of [['1', 0], ['la 2', 1], ['El segundo', 1], ['el del centro', 0], ['calle 18', 1], ['0', -1], ['Ninguno de estos', -1], ['7', null], ['el de siempre', null], ['Manifiesto', null]]) assert.equal(A.cualEligio(t, l), i, t);
  for (const [t, i] of [['Sí', 0], ['si, ese', 0], ['no', -1], ['cuál', null]]) assert.equal(A.cualEligio(t, l.slice(0, 1)), i, t);
});

test('dice que no, o que no es ese', () => {
  for (const t of ['No gracias', 'ya no lo quiero', 'BAJA', 'me equivoqué']) assert.equal(A.noQuiere(t), true, t);
  for (const t of ['No Name Café', 'no', 'Lo quiero']) assert.equal(A.noQuiere(t), false, t);
  for (const t of ['No es ese', 'ese no es mi café', 'es otro']) assert.equal(A.noEsEse(t), true, t);
  for (const t of ['¿ya está?', 'gracias', '¿no es muy caro?']) assert.equal(A.noEsEse(t), false, t);
});

test('las publicaciones que no pasan: la que nombra lo que no se ve, la que dice otra cosa y la que no salió. La forma no cuenta', () => {
  const bien = { estado: 'lista', video: 'v', oido: 'algo' }, pubs = Array.from({ length: 30 }, (_, i) => ({ n: i + 1, ...bien }));
  assert.deepEqual(P.revisarPublicaciones(pubs), { buenas: 30, malas: [], dudas: 0 });
  pubs[0].aviso = 'fíjate: dice tacos y se ve una pizza'; pubs[1].aviso = 'por revisar: letras cortadas'; pubs[2] = { n: 3, estado: 'fallo', motivo: 'tiene un tramo en negro' }; pubs[3].aviso = 'no se pudo mirar: 500'; pubs[4].oido = null;
  const r = P.revisarPublicaciones(pubs);
  assert.equal(r.buenas, 28); assert.deepEqual(r.malas, [{ n: 1, porque: 'dice tacos y se ve una pizza' }, { n: 3, porque: 'tiene un tramo en negro' }]); assert.equal(r.dudas, 2);
  assert.equal(P.revisarPublicaciones(pubs.slice(0, 20)).buenas, 18);
  const voz = { n: 1, ...bien, escenas: [{ voz: 'Esa frase dura poco.', pantalla: 'Uno' }] };
  assert.deepEqual(P.revisarPublicaciones([{ ...voz, aviso: 'la voz dice 40% de lo escrito' }]).malas.length, 1, 'se quedó con un video que no dice su texto');
  assert.match(P.revisarPublicaciones([{ ...voz, oido: 'Esa frafradura poco' }]).malas[0].porque, /se traba en "frafradura"/); assert.equal(P.revisarPublicaciones([{ ...voz, oido: 'Esa frase dura poco' }]).malas.length, 0);
});

test('una apartada no es buena ni mala: va por su lado, con su causa, y no se escribe otra vez como las demás', () => {
  const pubs = Array.from({ length: 30 }, (_, i) => ({ n: i + 1, estado: 'lista', video: 'v', oido: 'algo' })); Object.assign(pubs[6], { estado: 'apartada', video: null, apartada: { causa: 'cara', detalle: 'el título  cae sobre la clienta', en: 'x' } });
  assert.deepEqual(P.revisarPublicaciones(pubs), { buenas: 29, malas: [], dudas: 0, apartadas: [{ n: 7, porque: 'las letras tapan una cara: el título cae sobre la clienta' }] });
  assert.deepEqual(P.revisarPublicaciones([...pubs.map((p) => (p.n === 7 ? { ...p, repuesta: true } : p)), { n: 31, estado: 'lista', video: 'v', oido: 'algo' }]), { buenas: 30, malas: [], dudas: 0 }, 'ya tiene otra en su lugar');
  delete pubs[6].apartada; assert.equal(P.revisarPublicaciones(pubs).apartadas[0].porque, 'no pasó la revisión');
});

test('a qué hora se recuerda: entre 20 y 23 horas después, y si cae de noche, la última hora de envíos de antes', () => {
  const v = (iso) => { const x = P.cuandoRecordar(iso); return [new Date(x.desde).toISOString(), new Date(x.hasta).toISOString()].map((y) => y.slice(5, 16)); }; // Mérida = UTC-6
  assert.deepEqual(v('2026-12-28T18:00:00Z'), ['12-29T14:00', '12-29T17:00'], 'escribió a las 12: entre las 8 y las 11');
  assert.deepEqual(v('2026-12-28T16:30:00Z'), ['12-29T14:00', '12-29T15:30'], 'a las 10:30: desde las 8');
  assert.deepEqual(v('2026-12-29T04:00:00Z'), ['12-30T00:00', '12-30T03:00'], 'a las 10 de la noche: de 6 a 9 de la noche');
  assert.deepEqual(v('2026-12-28T14:30:00Z'), ['12-29T02:00', '12-29T03:00'], 'a las 8:30 de la mañana caería de madrugada: esa noche de 8 a 9');
  assert.deepEqual(v('2026-12-28T09:00:00Z'), ['12-29T02:00', '12-29T03:00'], 'a las 3 de la mañana caería de 11 a 2: esa noche de 8 a 9');
  for (let h = 0; h < 48; h++) { const u = Date.parse('2026-12-28T06:00:00Z') + h * 1800e3, { desde, hasta } = P.cuandoRecordar(new Date(u)), hora = (t) => new Date(t - 6 * 3600e3).getUTCHours(); assert.ok(desde > u + 9 * 3600e3 && hasta <= u + 23 * 3600e3 && desde < hasta, `${h}`); assert.ok(hora(desde) >= 8 && hora(hasta - 1) < 21, `${h}`); }
});

test('solo cuenta como falta suya una pregunta abierta', () => {
  const f = (estado, platica = {}, mas = {}) => P.faltaQueConteste({ estado, platica, ...mas });
  assert.equal(f('nombre', {}, { ultimo_de: 'nosotros' }), true); assert.equal(f('elegir', {}, { ultimo_de: 'cafe' }), false, 'le debemos la respuesta');
  assert.equal(f('preparando', { instagram: { que: 'escribe', hecha: true } }), true); assert.equal(f('preparando', { instagram: { que: 'escribe' } }), false, 'todavía no se le pregunta');
  assert.equal(f('preparando', { muestra: { vistas: [{ n: 1, salio: true }], espera: 'gusta', de: 1 } }), true); assert.equal(f('preparando', { muestra: { vistas: [{ n: 1, salio: true }], espera: null } }), false, 'lo que falta es nuestro');
  for (const x of ['aprobado', 'enviando', 'persona', 'no_quiere']) assert.equal(f(x, { muestra: { vistas: [{ n: 1, salio: true }], espera: 'gusta' } }), false, x);
  assert.equal(f('enviado', {}, { wa_de: 'plantilla' }), true); assert.equal(f('enviado', {}, { wa_de: 'prospecto' }), false); assert.equal(f('enviado', {}, { wa_de: 'plantilla', eligio: true }), false);
});

test('los ajustes: sin máximo por día, y a los de prueba solo entran celulares de diez dígitos', () => {
  assert.deepEqual(A.AJUSTES, { anuncios: {}, textos: [], avisar_desde: 20, pruebas: [] });
});

test('la voz trabada se nota; una palabra normal que repite sílabas, no', async () => {
  const { trabada } = await import('../src/mes/voz.js'), p = { escenas: [{ voz: 'Esa frase dura poco con papaya y cocoa', pantalla: 'x' }], cta: { voz: 'Ven' }, texto: '' };
  assert.equal(trabada(p, 'Esa frafradura poco'), 'frafradura'); assert.equal(trabada(p, 'Esa fra-fra frase dura poco'), 'fra-fra');
  for (const t of ['Esa frase dura poco con papaya y cocoa', 'expreso a las 7:30, súper-especial', '', null]) assert.equal(trabada(p, t), null, String(t));
});

test('cuándo se manda: de día, y de noche solo si esperar pasa de las 24 horas de WhatsApp', () => {
  const a = (iso) => ({ ultimo_entrante: iso }); // Mérida = UTC-6
  assert.equal(P.momento(a('2026-12-28T15:00:00Z'), new Date('2026-12-28T17:00:00Z')), 'ya');
  assert.equal(P.momento(a('2026-12-28T23:00:00Z'), new Date('2026-12-29T05:00:00Z')), 'espera', '11 de la noche');
  assert.equal(P.momento(a('2026-12-28T08:00:00Z'), new Date('2026-12-29T04:00:00Z')), 'ya', 'a las 8 ya no se podría');
  assert.equal(P.momento(a('2026-12-27T15:00:00Z'), new Date('2026-12-28T17:00:00Z')), 'tarde');
});

test('el que llegó por el anuncio solo lo ve la cuenta general, hasta que se le asigne a alguien', () => {
  const yo = { email: 'op@x.mx', operador: 'limitado' }, g = { email: 'g@x.mx', operador: 'general' }, n = { anuncio_en: new Date(), asignado_a: null };
  assert.equal(ajeno(n, yo), true); assert.equal(ajeno(n, g), false); assert.equal(ajeno({ ...n, asignado_a: 'op@x.mx' }, yo), false); assert.equal(ajeno({ asignado_a: null }, yo), false);
});

test('el medidor junta lo que se gasta adentro, aunque falle, y nada de afuera', async () => {
  const g = {}, r = (e, s) => ({ usage: { input_tokens: e, output_tokens: s }, _gateway: { modelo: 'qwen-plus' } });
  anotarIA(r(9, 9)); anotarPago(9);
  await assert.rejects(medirTodo(g, async () => { await Promise.all([1, 2].map(async () => { await null; anotarIA(r(10, 5)); })); anotarPago(0.035); throw new Error('x'); }));
  assert.deepEqual(g, { ia: { 'qwen-plus': { veces: 2, entra: 20, sale: 10 } }, otros: 0.035 });
});

test('el mensaje con su liga: con pocas fotos le dice con cuántas se hizo y le pide más; con suficientes, no', async () => {
  const { cuenta, MIN_FOTOS } = await import('../src/mes/fotos_dueno.js'), liga = 'https://timewins.site/p/abc123';
  const mes = (hay, usa) => cuenta({ fotos: Array.from({ length: hay }, (_, i) => ({ id: i })), publicaciones: Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, estado: 'lista', escenas: [{ foto: i % usa }] })) });
  const abre = `Ya están tus 30 publicaciones. Aquí las ves todas:\n${liga}\n\n`, cierra = 'Cuando las veas, toca el botón y te enseño tu página web.';
  assert.equal(P.textoListo(liga, mes(5, 5)), `${abre}Las hicimos con solo 5 fotos tuyas. Si nos mandas más y de mejor calidad, podemos armarte algo mucho mejor.\n\n${cierra}`);
  assert.match(P.textoListo(liga, mes(7, 4)), /con solo 4 fotos tuyas\./, 'cuentan las que se usaron');
  assert.match(P.textoListo(liga, mes(1, 1)), /con solo 1 foto tuya\./);
  assert.match(P.textoListo(liga, mes(MIN_FOTOS - 1, MIN_FOTOS - 1)), /con solo 11 fotos tuyas/);
  for (const f of [mes(MIN_FOTOS, 9), mes(30, 20), null, cuenta({})]) assert.equal(P.textoListo(liga, f), `${abre}${cierra}`);
  // Alguna se apartó: se le dice cuántas hay de verdad (31-dic-2026).
  assert.equal(P.textoListo(liga, null, 28), `Ya están 28 de tus 30 publicaciones. Las que faltan las ve una persona del equipo. Aquí ves las que ya están:\n${liga}\n\n${cierra}`); assert.match(P.textoListo(liga, null, 29), /^Ya están 29 de tus 30 publicaciones\. La que falta la ve una persona/);
});

const M = await import('../src/prospectos/anuncio_material.js');
test('los textos salen para el giro del anuncio, y ninguno le dice "café" a un restaurante', () => {
  const todos = (g) => Object.values(A.textosDe(g)).map((t) => (typeof t === 'string' ? t : t === A.textosDe(g).cual ? '' : null)).filter(Boolean), l = lugar('Apoala', 'C. 60 471, Centro, 97000 Mérida, Yuc., México');
  const R = A.textosDe('restaurante'), C = A.textosDe('cafeteria'), S = A.textosDe('belleza');
  // 30-dic-2026, Sebastián: una sola pregunta por mensaje, sin pedirle la zona, y siempre "¿Ese es tu negocio?".
  // 31-dic-2026: la página se anuncia desde el primer mensaje.
  for (const T of [R, C, S]) { assert.equal(T.nombre, '¡Hola! Te preparamos gratis 30 publicaciones para tus redes y al final te regalamos tu página web. ¿Cómo se llama tu negocio?'); assert.match(T.esEste(l), /^\*Apoala\*\nC\. 60 471, Centro\n\n¿Ese es tu negocio\?$/); assert.match(T.cual([l, l]), /¿Cuál es tu negocio\?/); }
  for (const g of ['restaurante', 'cafeteria', 'belleza']) for (const t of [...todos(g), A.textosDe(g).esEste(l), A.textosDe(g).cual([l, l]), A.textosDe(g).noAparece('x')]) { assert.ok((t.match(/\?/g) || []).length <= 1, `más de una pregunta: ${t}`); assert.doesNotMatch(t, /colonia|zona|calle/i, t); }
  for (const t of [...todos('restaurante'), R.esEste(l), R.cual([l, l]), R.noAparece('x')]) assert.doesNotMatch(t, /caf[eé]|undefined|\blo de\b/i, t);
  for (const t of todos('cafeteria')) assert.doesNotMatch(t, /restaurante|undefined|\blo de (?:tu|\*)/i, t);
  // 28-dic-2026, Sebastián: "Sí, salones". A un salón no se le habla de comida.
  for (const t of todos('belleza')) assert.doesNotMatch(t, /caf[eé]|restaurante|comida|platillo|men[uú]|undefined|\blo de\b/i, t);
});
test('de qué giro es el anuncio: por su número o por el mensaje que trae escrito', () => {
  const a = { anuncios: { '120210000000000001': 'cafeteria', '120210000000000002': 'restaurante' }, textos: ['¡Hola! Lo quiero para mi café', { texto: '¡Hola! Lo quiero para mi restaurante', giro: 'restaurante' }] };
  assert.deepEqual(A.esDelAnuncio({ texto: 'x', anuncio: { tipo: 'ad', id: '120210000000000002' } }, a), { giro: 'restaurante' });
  assert.deepEqual(A.esDelAnuncio({ texto: 'hola lo quiero para mi restaurante' }, a), { giro: 'restaurante' }); assert.deepEqual(A.esDelAnuncio({ texto: 'hola lo quiero para mi cafe' }, a), { giro: 'cafeteria' });
  assert.equal(A.soloLoQuiere('¡Hola! Lo quiero para mi restaurante', a.textos), true); assert.equal(A.soloLoQuiere('Lo quiero para mi restaurante'), true); assert.equal(A.soloLoQuiere('Lo quiero para Apoala'), false);
});
test('a Google se le pregunta por el giro del anuncio', async () => {
  process.env.GOOGLE_PLACES_KEY = 'k'; const pidio = [], pedir = async (u, o) => { pidio.push(JSON.parse(o.body).textQuery); return new Response('{"error":{"message":"x"}}', { status: 500 }); };
  for (const [n, giro] of [['Apoala', 'restaurante'], ['Restaurante Kinich', 'restaurante'], ['Luna', 'cafeteria'], ['Café Luna', undefined]]) await L.buscarEnGoogle(n, { giro, pedir }).catch(() => {});
  assert.deepEqual(pidio, ['Apoala restaurante Mérida, Yucatán', 'Restaurante Kinich Mérida, Yucatán', 'Luna cafetería Mérida, Yucatán', 'Café Luna Mérida, Yucatán']);
});
test('un salón de belleza: su anuncio, lo que contesta y cómo se busca en Google', async () => {
  const a = { anuncios: { '120210000000000003': 'belleza' }, textos: ['¡Hola! Lo quiero para mi café', { texto: '¡Hola! Lo quiero para mi salón', giro: 'belleza' }] };
  assert.deepEqual(A.esDelAnuncio({ texto: 'x', anuncio: { tipo: 'ad', id: '120210000000000003' } }, a), { giro: 'belleza' }); assert.deepEqual(A.esDelAnuncio({ texto: 'Hola! lo quiero para mi salon' }, a), { giro: 'belleza' });
  for (const t of ['¡Hola! Lo quiero para mi salón', 'Lo quiero para mi salón de belleza', 'hola, para mi estética', 'Lo quiero para mi barbería']) assert.equal(A.soloLoQuiere(t, a.textos), true, t);
  for (const t of ['Lo quiero para Luna Studio', 'Estética Karla', 'Salón Karla']) assert.equal(A.soloLoQuiere(t, a.textos), false, t);
  for (const [t, n] of [['Mi salón se llama Luna Studio', 'Luna Studio'], ['Mi salón de belleza es Karla', 'Karla'], ['mi estética se llama Karla', 'Karla'], ['Estética Karla', 'Estética Karla']]) assert.deepEqual(A.nombreAMano(t), { tipo: 'nombre', nombre: n }, t);
  let dicho; await A.entender('Luna', { giro: 'belleza', pedir: async (o) => { dicho = o.system; return { data: { tipo: 'nombre', nombre: 'Luna' } }; } }); assert.match(dicho, /a quien lleva un salón de belleza cómo se llama su salón/); assert.doesNotMatch(dicho, /caf|restauran/i);
  await A.entender('Luna', { giro: 'cafeteria', pedir: async (o) => { dicho = o.system; return { data: { tipo: 'nombre', nombre: 'Luna' } }; } }); assert.match(dicho, /al dueño de un café cómo se llama su café/);

  // De lo que da Google solo cuentan los salones: ni un café con el mismo nombre ni un salón de eventos.
  process.env.GOOGLE_PLACES_KEY = 'k'; const pidio = [], p = (id, nombre, types, x = {}) => ({ id, displayName: { text: nombre }, formattedAddress: 'C. 1, Centro, Mérida, Yuc., México', types, ...x });
  const pedir = async (u, o) => { pidio.push(JSON.parse(o.body).textQuery); return new Response(JSON.stringify({ places: [p('1', 'Luna Studio', ['hair_salon']), p('2', 'Luna Uñas', ['nail_salon']), p('3', 'Café Luna', ['cafe']), p('4', 'Salón Luna', ['event_venue']), p('5', 'Luna Barber', ['barber_shop'], { businessStatus: 'CLOSED_PERMANENTLY' }), p('6', 'Luna Spa', ['spa']), p('7', 'Clínica Luna', ['dental_clinic'])] })); };
  const van = async (n, giro) => (await L.buscarEnGoogle(n, { giro, pedir }).catch(() => [])).map((x) => x.place_id);
  assert.deepEqual(await van('Luna', 'belleza'), ['1', '2', '6']); assert.deepEqual(await van('Estética Luna', 'belleza'), ['1', '2', '6']); assert.deepEqual(await van('Luna', 'cafeteria'), ['3']);
  assert.deepEqual(pidio, ['Luna salón de belleza Mérida, Yucatán', 'Estética Luna Mérida, Yucatán', 'Luna cafetería Mérida, Yucatán']);
  // "Salón de belleza Karla" y "Estética Karla" son la misma Karla; "Karla" y "Karina", no. En un café esas palabras siguen distinguiendo.
  assert.equal(L.parecido('Salón de belleza Karla', 'Estética Unisex Karla', 'belleza'), 'igual'); assert.equal(L.parecido('Karla', 'Karina Hair Studio', 'belleza'), null); assert.equal(L.parecido('Café Estudio', 'Café Luna'), null); assert.equal(L.parecido('Salón Gallos', 'Gallos'), 'parte');
  assert.equal(L.elegir('karla', [{ nombre: 'Estética Karla', direccion: 'x' }], { giro: 'belleza' }).seguro, true);
});
test('reconoce su Instagram como lo escriba, y no confunde un "gracias" ni un correo con una cuenta', () => {
  const ig = (t, n) => M.redesEn(t, n)?.instagram || null, de = (u) => `https://www.instagram.com/${u}/`;
  for (const [t, u, n] of [['@tinoccafe', 'tinoccafe'], ['Es @Tinoc.Cafe.', 'tinoc.cafe'], ['https://www.instagram.com/tinoc.cafe?igsh=MzRl', 'tinoc.cafe'], ['mi insta es tinoccafe', 'tinoccafe', 'Tinoc Café'], ['Instagram: tinoc_merida', 'tinoc_merida'], ['tinoccafe', 'tinoccafe', 'Tinoc Café']]) assert.equal(ig(t, n), de(u), t);
  for (const t of ['gracias', 'ok', 'perfecto', 'mi insta no tiene fotos', 'No tengo Instagram', 'escríbeme a hola@gmail.com', 'https://www.instagram.com/p/ABC123/', '¿para qué quieres mi Instagram?']) assert.equal(M.redesEn(t, 'Tinoc Café'), null, t);
  assert.equal(M.redesEn('https://facebook.com/tinoccafe').facebook, 'https://www.facebook.com/tinoccafe');
  assert.equal(M.quitarRedes('Tinoc Café, @tinoccafe'), 'Tinoc Café'); assert.equal(M.quitarRedes('Tinoc Café, mi instagram es @tinoccafe'), 'Tinoc Café'); for (const t of ['@tinoccafe', 'Mi insta es @tinoccafe', 'es @tinoccafe', 'Instagram: https://instagram.com/tinoccafe']) assert.equal(M.quitarRedes(t), '', t);
  assert.equal(M.quitarRedes('Sí, @tinoccafe'), 'Sí', 'está confirmando su negocio');
});
test('su página de Facebook con "Copiar enlace": la limpia y no confunde una publicación con la página', async () => {
  const fb = (t) => M.redesEn(t)?.facebook || null, de = (x) => `https://www.facebook.com/${x}`;
  for (const [t, u] of [['https://www.facebook.com/share/1AbCdE9/?mibextid=wwXIfr', de('share/1AbCdE9/')], ['https://m.facebook.com/cafeluna?ref=share', de('cafeluna')], ['fb.com/cafeluna', de('cafeluna')], ['https://fb.me/cafeluna', 'https://fb.me/cafeluna'], ['https://www.facebook.com/profile.php?id=61550&mibextid=Z', de('profile.php?id=61550')],
    ['Es esta https://es-la.facebook.com/cafeluna/photos/.', de('cafeluna')], ['https://www.facebook.com/people/Cafe-Luna/61550123/', de('profile.php?id=61550123')], ['https://www.facebook.com/p/Cafe-Luna-61550123/', de('profile.php?id=61550123')]]) assert.equal(fb(t), u, t);
  const otras = ['https://www.facebook.com/share/p/1Ab/', 'https://www.facebook.com/share/r/1Ab/?mibextid=x', 'https://www.facebook.com/share/v/1Ab/', 'https://www.facebook.com/cafeluna/posts/123', 'https://www.facebook.com/reel/123', 'https://www.facebook.com/photo/?fbid=1', 'https://www.facebook.com/photo.php?fbid=1', 'https://www.facebook.com/watch/?v=1', 'https://www.facebook.com/story.php?id=1'];
  for (const t of otras) { assert.equal(fb(t), null, t); assert.deepEqual(await M.redesDe(t), { instagram: null, facebook: null, otra: true }, t); assert.equal(M.quitarRedes(t), '', t); }
  for (const t of ['https://notfacebook.com/cafe', 'https://facebook.com.mx/cafe', 'https://www.facebook.com/login']) { assert.equal(fb(t), null, t); assert.equal(await M.redesDe(t), null, t); }
});
test('el enlace de share se resuelve sin salir de Facebook; si no se puede, se queda tal cual', async () => {
  const S = 'https://www.facebook.com/share/1AbCdE9/', fui = [], con = (mapa) => async (u, o) => { fui.push(u); assert.equal(o.redirect, 'manual'); assert.ok(o.signal); const a = mapa[u]; return new Response(null, a ? { status: 302, headers: { location: a } } : { status: 200 }); }, r = (mapa) => M.redesDe(`${S}?mibextid=x`, '', { seguir: con(mapa) });
  assert.equal((await r({ [S]: 'https://www.facebook.com/CafeLuna/?rdid=abc&share_url=https%3A%2F%2Fx' })).facebook, 'https://www.facebook.com/CafeLuna'); assert.equal(fui.length, 1);
  assert.equal((await r({ [S]: 'https://www.facebook.com/login/?next=https%3A%2F%2Fwww.facebook.com%2FCafeLuna%2F%3Frdid%3D1' })).facebook, 'https://www.facebook.com/CafeLuna');
  assert.equal((await r({ [S]: 'https://m.facebook.com/profile.php?id=61550&rdid=1' })).facebook, 'https://www.facebook.com/profile.php?id=61550');
  assert.deepEqual(await r({ [S]: 'https://www.facebook.com/cafeluna/posts/123' }), { instagram: null, facebook: null, otra: true }, 'era una publicación');
  // Fuera de Facebook, sin https, en círculos o caído: el enlace tal cual, sin ir a ningún otro lado.
  for (const a of ['https://malo.mx/x', 'http://www.facebook.com/cafeluna', 'https://facebook.com.malo.mx/x', 'https://127.0.0.1/']) { fui.length = 0; assert.equal((await r({ [S]: a })).facebook, S, a); assert.deepEqual(fui, [S], a); }
  fui.length = 0; assert.equal((await r({ [S]: S })).facebook, S); assert.ok(fui.length <= 4); assert.equal((await r({})).facebook, S);
  assert.equal((await M.redesDe(S, '', { seguir: async () => { throw new Error('se tardó'); } })).facebook, S);
  assert.equal((await M.redesDe('https://facebook.com/cafeluna', '', { seguir: async () => assert.fail('no hace falta seguirlo') })).facebook, 'https://www.facebook.com/cafeluna');
});
test('"no gracias" a mandar fotos no es "ya no lo quiero"', () => {
  for (const t of ['No', 'No, gracias', 'No tengo Instagram', 'ahorita no tengo', 'Ya son todas', 'listo', 'Es todo.', 'luego te las mando']) assert.equal(M.yaEsTodo(t), true, t);
  for (const t of ['Ya no me interesa', 'No es ese', 'Baja', 'gracias', '¿cuánto falta?', '¿Ya está?', 'ya está?', 'no gracias, ya no lo quiero']) assert.equal(M.yaEsTodo(t), false, t);
});
test('la foto que manda como archivo también es foto; un PDF no', () => {
  const ev = (x) => leerEntrante({ type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { id: 'y', from: '+5219991234567', ...x } }), link = 'https://api.ycloud.com/v2/x';
  assert.deepEqual(ev({ type: 'image', image: { link, caption: ' el pan ' } }).imagen, { link, pie: 'el pan' });
  assert.deepEqual(ev({ type: 'document', document: { link, mime_type: 'image/jpeg' } }).imagen, { link, pie: '' }); assert.equal(ev({ type: 'document', document: { link, mime_type: 'image/jpeg' } }).texto, '(mandó una imagen)');
  assert.equal('imagen' in ev({ type: 'document', document: { link, mime_type: 'application/pdf' } }), false);
});
test('el Instagram que dio el negocio va antes que el de su ficha de Google', async () => {
  const { candidatosDe } = await import('../src/prospectos/redes_enriquecer.js');
  const c = candidatosDe({ web: 'https://instagram.com/otra', redes: { instagram: { usuario: 'lasuya', del_dueno: true } } }); assert.equal(c.instagram, 'https://www.instagram.com/lasuya/'); assert.equal(c.fuente.instagram, 'el negocio');
  assert.equal(candidatosDe({ web: 'https://instagram.com/otra', redes: { instagram: { usuario: 'encontrada' } } }).instagram, 'https://www.instagram.com/otra/');
});

test('la pregunta de sus fotos: qué es un sí, qué es un no y qué se deja para Ari', async () => {
  const { respuestaDe, PREGUNTA, DIJO_SI, DIJO_NO } = await import('../src/mes/fotos_anuncio.js'), todas = (l, x, o) => { for (const t of l) assert.equal(respuestaDe(t, o), x, t); };
  todas(['Sí', 'si', 'Sí, por favor', 'Claro que sí', 'ok', 'Va', 'Sí, rehagan las publicaciones con mis fotos', 'Sí, muchas gracias', '¡Perfecto, adelante!', 'Me gustaría', '👍', '👍🏽'], 'si');
  todas(['No', 'No, gracias', 'Por ahora no', 'Así están bien', 'Están bien así', 'Me gustan como están', 'No hace falta', 'Déjenlas así'], 'no');
  todas(['Sí, ¿cuánto cuesta?', '¿Y si mando más?', 'Me gustó la página 2', 'Sí pero solo la del lunes', 'Sí, no me gustó la primera', 'gracias', 'Mañana les digo', ''], null);
  // Si después de la pregunta se le dijo otra cosa, un "sí" suelto puede contestar eso otro.
  todas(['Sí', 'No', 'ok'], null, { recien: false }); todas(['Sí, rehaganlas con mis fotos'], 'si', { recien: false });
  for (const t of [PREGUNTA, DIJO_SI, DIJO_NO]) assert.doesNotMatch(t, /—|–|café|restaurante|comida|platillo/i);
  assert.match(PREGUNTA, /hasta 15/);
});

test('el ensayo escoge un salón que está una sola vez en Google y tiene fotos de sobra', async () => {
  const { escogerParaEnsayo } = await import('../src/prospectos/anuncio_ensayo.js'), l = (nombre, resenas, place_id = nombre) => ({ place_id, nombre, direccion: 'C. 1, Centro', resenas }), vistas = [];
  const google = { 'Salón Uno': [l('Salón Uno', 80, 'a'), l('Salón Uno', 80, 'b')], 'Salón Dos': [l('Salón Dos', 5)], 'Salón Tres': [l('Salón Tres', 90)], 'Salón Cuatro': [l('Salón Cuatro', 40)] };
  const deps = { libre: async () => true, buscar: async (n) => google[n], ficha: async (id) => { vistas.push(id); return { photos: Array(id === 'Salón Tres' ? 4 : 10).fill({}) }; }, log: () => {} };
  assert.equal(await escogerParaEnsayo(Object.keys(google), 'belleza', deps), 'Salón Cuatro'); assert.deepEqual(vistas, ['Salón Tres', 'Salón Cuatro'], 'no se paga la ficha del que ya no sirve');
  assert.equal(await escogerParaEnsayo(['Salón Tres'], 'belleza', deps), null);
  vistas.length = 0; assert.equal(await escogerParaEnsayo(Object.keys(google), 'belleza', { ...deps, ciudad: 'Mérida' }), null, 'solo de esa ciudad'); assert.deepEqual(vistas, [], 'no se paga la ficha del que es de otra');
});
