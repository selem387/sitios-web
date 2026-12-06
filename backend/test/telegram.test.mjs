// Canal de Telegram: lo que decide el código entre Telegram y Ari (sin red, sin base, sin modelo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearCanal, leerMensaje, partir, armarEnvios, usuarioDe, chatDe, MAX_ADJ } from '../src/telegram/canal.js';

const privado = (id = 77) => ({ id, type: 'private' });
const de = { id: 77, first_name: 'Ana', last_name: 'Pech', username: 'anapech' };
let serie = 0;
const msg = (extra, chat = privado()) => ({ update_id: ++serie, message: { message_id: serie, chat, from: de, ...extra } });

function mundo({ respuesta = { respuestas: ['Hola'], botones: [] }, falla = null, fallaArchivo = () => false } = {}) {
  const m = { enviados: [], turnos: [], guardados: [] };
  const canal = crearCanal({
    enviar: async (metodo, cuerpo) => { m.enviados.push({ metodo, ...cuerpo }); return {}; },
    guardar: async (a) => { if (fallaArchivo(a)) throw new Error('descarga 500'); m.guardados.push(a.file_id); return { url: `https://x.test/chat/archivos/${a.file_id}.jpg`, mime: a.mime, tipo: a.tipo }; },
    procesar: async (b) => { m.turnos.push(b); if (falla) throw falla; return typeof respuesta === 'function' ? respuesta(b) : respuesta; },
    enSerie: (_, fn) => fn(),
    esperaTextoMs: 5, esperaArchivosMs: 15, cadaEscribiendoMs: 1000,
  });
  m.canal = canal;
  m.textos = () => m.enviados.filter((x) => x.metodo === 'sendMessage');
  return m;
}

test('usuario de Telegram: ida y vuelta, y no confunde a los del chat web', () => {
  assert.equal(usuarioDe(123456), 'tg-123456');
  assert.equal(chatDe('tg-123456'), 123456);
  assert.equal(chatDe('web-abc-123-def'), null);
  assert.equal(chatDe('tg-12x'), null);
});

test('leerMensaje: foto (la más grande), nota de voz, video, PDF, ubicación y lo que no sirve', () => {
  const foto = leerMensaje({ caption: 'mi local', photo: [{ file_id: 'chica', width: 90, height: 90 }, { file_id: 'grande', width: 1280, height: 960, file_size: 500 }, { file_id: 'media', width: 320, height: 240 }] });
  assert.deepEqual(foto.archivos.map((a) => [a.file_id, a.tipo, a.mime]), [['grande', 'imagen', 'image/jpeg']]);
  assert.equal(foto.texto, 'mi local');
  assert.equal(leerMensaje({ voice: { file_id: 'v', mime_type: 'audio/ogg' } }).archivos[0].tipo, 'audio');
  assert.equal(leerMensaje({ video: { file_id: 'v', mime_type: 'video/quicktime' } }).archivos[0].mime, 'video/quicktime');
  assert.equal(leerMensaje({ document: { file_id: 'd', mime_type: 'application/pdf' } }).archivos[0].tipo, 'documento');
  // Foto mandada "como archivo" sin tipo: se toma de la extensión.
  assert.equal(leerMensaje({ document: { file_id: 'd', file_name: 'LOGO.PNG' } }).archivos[0].mime, 'image/png');
  assert.equal(leerMensaje({ document: { file_id: 'd', mime_type: 'application/zip', file_name: 'a.zip' } }).omitido, 'archivo');
  assert.equal(leerMensaje({ sticker: { file_id: 's' } }).omitido, 'sticker');
  const u = leerMensaje({ location: { latitude: 20.97, longitude: -89.62 } }).ubicacion;
  assert.match(u.url, /^https:\/\/www\.google\.com\/maps\?q=20\.97,-89\.62$/);
  const cmd = leerMensaje({ text: '/start@Creador_websites_bot abc' });
  assert.equal(cmd.comando, 'start');
});

test('partir: corta en saltos de línea y ningún trozo pasa del tope', () => {
  const largo = Array.from({ length: 300 }, (_, i) => `Renglón número ${i} con algo de texto para llenar.`).join('\n');
  const partes = partir(largo, 1000);
  assert.ok(partes.length > 1);
  assert.ok(partes.every((p) => p.length <= 1000));
  assert.equal(partes.join('\n'), largo);
  assert.deepEqual(partir('corto'), ['corto']);
  assert.deepEqual(partir(''), []);
});

test('armarEnvios: botones solo en el último mensaje; sin botones se quita el teclado; avisos no lo tocan', () => {
  const con = armarEnvios(1, ['uno', 'dos'], ['Sí', 'No']);
  assert.equal(con[0].reply_markup, undefined);
  assert.deepEqual(con[1].reply_markup.keyboard, [[{ text: 'Sí' }], [{ text: 'No' }]]);
  assert.equal(con[1].reply_markup.one_time_keyboard, true);
  assert.deepEqual(armarEnvios(1, ['uno'], []).at(-1).reply_markup, { remove_keyboard: true });
  assert.equal(armarEnvios(1, ['uno'], null).at(-1).reply_markup, undefined);
  // Varias ligas (las opciones): sin vista previa. Una sola liga: con vista previa.
  assert.equal(armarEnvios(1, ['A https://a.test/p/x/H\nB https://a.test/p/x/I'])[0].link_preview_options.is_disabled, true);
  assert.equal(armarEnvios(1, ['Tu página: https://a.test/s/x'])[0].link_preview_options, undefined);
});

test('texto: llega a Ari con usuario tg-<chat>, canal telegram y sus datos; la respuesta sale con botones', async () => {
  const m = mundo({ respuesta: { respuestas: ['¿Cómo se llama tu negocio?'], botones: ['Aún no tiene nombre'] } });
  await m.canal.recibir(msg({ text: 'Hola' }));
  assert.equal(m.turnos.length, 1);
  assert.deepEqual({ ...m.turnos[0], metadata: undefined }, { usuario_id: 'tg-77', texto: 'Hola', media: [], canal: 'telegram', reiniciar: false, metadata: undefined });
  assert.deepEqual(m.turnos[0].metadata.telegram, { chat_id: 77, usuario: 'anapech', nombre: 'Ana Pech' });
  assert.ok(m.enviados.some((x) => x.metodo === 'sendChatAction' && x.action === 'typing'));
  const t = m.textos();
  assert.equal(t.length, 1);
  assert.equal(t[0].chat_id, 77);
  assert.equal(t[0].text, '¿Cómo se llama tu negocio?');
  assert.deepEqual(t[0].reply_markup.keyboard, [[{ text: 'Aún no tiene nombre' }]]);
});

test('/start abre o retoma la plática sin pasarle texto a Ari', async () => {
  const m = mundo();
  await m.canal.recibir(msg({ text: '/start' }));
  assert.equal(m.turnos.length, 1);
  assert.equal(m.turnos[0].texto, '');
  assert.equal(m.turnos[0].reiniciar, false);
});

test('álbum: varias fotos seguidas son un solo turno, con su pie de foto como texto y aviso de recibido', async () => {
  const m = mundo();
  const foto = (id, caption) => msg({ media_group_id: 'g1', ...(caption ? { caption } : {}), photo: [{ file_id: id, width: 800, height: 600, file_size: 1000 }] });
  const p = m.canal.recibir(foto('f1', 'Fotos de mi cafetería'));
  m.canal.recibir(foto('f2'));
  m.canal.recibir(foto('f3'));
  await p;
  assert.equal(m.turnos.length, 1);
  assert.equal(m.turnos[0].texto, 'Fotos de mi cafetería');
  assert.deepEqual(m.turnos[0].media.map((x) => x.url), ['f1', 'f2', 'f3'].map((x) => `https://x.test/chat/archivos/${x}.jpg`));
  assert.equal(m.textos()[0].text, 'Recibí tus 3 archivos, los estoy revisando…');
});

test(`más de ${MAX_ADJ} archivos: se usan los primeros ${MAX_ADJ} y se le dice`, async () => {
  const m = mundo();
  let p;
  for (let i = 0; i < MAX_ADJ + 3; i++) p = m.canal.recibir(msg({ photo: [{ file_id: `f${i}`, width: 10, height: 10 }] }));
  await p;
  assert.equal(m.turnos[0].media.length, MAX_ADJ);
  assert.ok(m.textos().some((x) => x.text.includes(`primeros ${MAX_ADJ} archivos`)));
});

test('archivo de más de 20 MB: no se intenta bajar, se le pide más ligero y Ari no recibe un turno vacío', async () => {
  const m = mundo();
  await m.canal.recibir(msg({ video: { file_id: 'pesado', mime_type: 'video/mp4', file_size: 50 * 1024 * 1024 } }));
  assert.deepEqual(m.guardados, []);
  assert.equal(m.turnos.length, 0);
  assert.match(m.textos().at(-1).text, /más de 20 MB/);
});

test('archivo que no baja: los demás sí llegan a Ari y se le pide repetir el que falló', async () => {
  const m = mundo({ fallaArchivo: (a) => a.file_id === 'malo' });
  const p = m.canal.recibir(msg({ photo: [{ file_id: 'bueno', width: 10, height: 10 }] }));
  m.canal.recibir(msg({ photo: [{ file_id: 'malo', width: 10, height: 10 }] }));
  await p;
  assert.equal(m.turnos[0].media.length, 1);
  assert.ok(m.textos().some((x) => /No pude recibir uno de tus archivos/.test(x.text)));
});

test('ubicación: llega a Ari como liga de Google Maps', async () => {
  const m = mundo();
  await m.canal.recibir(msg({ location: { latitude: 20.97, longitude: -89.62 } }));
  assert.deepEqual(m.turnos[0].media, [{ url: 'https://www.google.com/maps?q=20.97,-89.62', tipo: 'ubicacion', caption: '' }]);
});

test('sticker solo: se le explica qué puede mandar y no se gasta un turno de Ari', async () => {
  const m = mundo();
  await m.canal.recibir(msg({ sticker: { file_id: 's' } }));
  assert.equal(m.turnos.length, 0);
  assert.match(m.textos()[0].text, /solo puedo recibir/);
});

test('grupos, bots y updates repetidos se ignoran', async () => {
  const m = mundo();
  assert.equal(m.canal.recibir(msg({ text: 'hola' }, { id: -100, type: 'group' })), null);
  assert.equal(m.canal.recibir({ update_id: ++serie, message: { chat: privado(), from: { id: 1, is_bot: true }, text: 'x' } }), null);
  const u = msg({ text: 'una vez' });
  const p = m.canal.recibir(u);
  assert.equal(m.canal.recibir(u), null);
  await p;
  assert.equal(m.turnos.length, 1);
  assert.equal(m.turnos[0].texto, 'una vez');
});

test('si Ari falla, el cliente recibe el aviso de problema técnico', async () => {
  const m = mundo({ falla: new Error('modelo caído') });
  await m.canal.recibir(msg({ text: 'hola' }));
  assert.match(m.textos().at(-1).text, /problema técnico/);
});

test('respuesta muy larga: se parte en varios mensajes y los botones van en el último', async () => {
  const largo = Array.from({ length: 400 }, (_, i) => `Línea ${i} de una respuesta muy larga.`).join('\n');
  const m = mundo({ respuesta: { respuestas: [largo], botones: ['Va'] } });
  await m.canal.recibir(msg({ text: 'cuéntame todo' }));
  const t = m.textos();
  assert.ok(t.length > 1);
  assert.ok(t.every((x) => x.text.length <= 4096));
  assert.ok(t.slice(0, -1).every((x) => !x.reply_markup));
  assert.ok(t.at(-1).reply_markup.keyboard);
});

test('avisos que Ari manda sola: al chat correcto, con sus archivos, sin tocar los botones pendientes', async () => {
  const m = mundo();
  const ok = await m.canal.avisar('tg-77', ['Ya están tus opciones:\nH https://a.test/p/t/H\nI https://a.test/p/t/I'], { media: [{ url: 'https://a.test/qr.png', tipo: 'imagen' }, { url: 'https://a.test/tarjetas.pdf', tipo: 'documento' }, { url: 'http://inseguro.test/x.png', tipo: 'imagen' }] });
  assert.equal(ok, true);
  assert.equal(m.textos()[0].chat_id, 77);
  assert.equal(m.textos()[0].reply_markup, undefined);
  assert.equal(m.textos()[0].link_preview_options.is_disabled, true);
  assert.deepEqual(m.enviados.filter((x) => x.metodo !== 'sendMessage').map((x) => [x.metodo, x.photo || x.document]), [['sendPhoto', 'https://a.test/qr.png'], ['sendDocument', 'https://a.test/tarjetas.pdf']]);
  assert.equal(await m.canal.avisar('web-abc-123-def', ['x']), false);
});
