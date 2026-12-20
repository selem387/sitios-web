// Una sola liga del equipo, siempre la misma (Sebastián, 16-dic-2026): "que solo aparezca una liga y esa liga te lleve a
// la pagina donde esta el chat a la izquierda, con la lista desplegable de las propuestas arriba y la vista previa auto
// actualizable a la derecha". Igual en el chat web, Telegram y el correo a Jessica.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import * as F from '../src/prospectos/revision_flujo.js';
import * as T from '../src/prospectos/telegram_revision.js';
import * as E from '../src/prospectos/editor.js';
import { volverA, paginaOculta } from '../src/prospectos/rutas.js';
import { SISTEMA_OPERADORA } from '../src/prospectos/agente_operadora.js';
import { desdeChat } from '../src/entrevista/avisos.js';

const ops = ['Producto protagonista', 'Tu menú al frente', 'Tu logo al centro', 'Dos tonos', 'Minimalista tipo carta', 'Estrellas', 'Bistró', 'Cantina', 'Antojo'].map((nombre) => ({ nombre }));
const impala = { id: 42, nombre: 'Cafetería Impala', folio: 'nprsx9', token: 'tk', giro: 'cafetería', ocultas: [1, 2, 3, 4, 5], opciones: ops, puntajes: { 6: 8 } };
const EDITOR = 'https://websites.timewins.ai/editor/nprsx9/6';
const ligas = (t) => t.match(/https?:\/\/\S+/g) || [];

test('la liga única es el editor del equipo, abierto en la primera propuesta visible', () => {
  assert.equal(F.ligaEquipo(impala), EDITOR);
  assert.equal(F.ligaEquipo({ ...impala, ocultas: [], puntajes: {} }), 'https://websites.timewins.ai/editor/nprsx9/1');
  assert.equal(F.ligaEquipo(impala, 3), 'https://websites.timewins.ai/editor/nprsx9/3');
});

test('chat web y Telegram: la misma y única liga', () => {
  const chat = F.textoResumen(impala, { canal: 'chat' });
  const tg = T.textoRevisionTg(impala, { liga: 'https://websites.timewins.ai/chat?c=web-prospecto-nprsx9', dom: 'timewins.site' });
  assert.deepEqual(ligas(chat), [EDITOR]);
  assert.deepEqual(ligas(tg), [EDITOR]);
});

test('si la IA copia la lista vieja de 7 ligas, se quitan las ligas y sus renglones', () => {
  const viejo = 'Listo, cambié el título.\n\nPropuesta 1 · Estrellas\nhttps://timewins.site/p/nprsx9/1\nPropuesta 2 · Bistró\nhttps://timewins.site/p/nprsx9/2\nPídeme cualquier cambio en cualquiera de ellas.';
  const r = F.sinLigasPropuestas(viejo);
  assert.equal(r.quito, true);
  assert.deepEqual(ligas(r.texto), []);
  assert.doesNotMatch(r.texto, /Propuesta 1 · Estrellas/);
  assert.match(r.texto, /Listo, cambié el título\./);
  // También la del editor y la de la página del equipo de antes.
  assert.equal(F.sinLigasPropuestas(`Ve aquí: ${EDITOR}`).quito, true);
  assert.equal(F.sinLigasPropuestas('Ve: https://timewins.site/p/nprsx9?equipo=1').quito, true);
  // Un texto sin ligas queda igual.
  assert.deepEqual(F.sinLigasPropuestas('La 6 quedó con 8.'), { texto: 'La 6 quedó con 8.', quito: false });
});

test('la asistente sabe que no escribe ligas y qué propuesta ve en el editor', () => {
  assert.match(SISTEMA_OPERADORA, /Nunca escribas ligas a las propuestas/);
  assert.match(SISTEMA_OPERADORA, /viendo_propuesta/);
});

test('editor del equipo: chat de revisión a la izquierda, lista arriba con puntajes y vista que se actualiza sola', () => {
  const h = E.paginaEditor(impala, 6, { chat: [{ rol: 'yo', texto: 'la 6: 8' }, { rol: 'ellos', texto: 'Guardé el 8 de la 6.' }] });
  assert.match(h, /<select id="sel"/);
  assert.match(h, /Propuesta 6 · Estrellas · 8\/10/);
  assert.match(h, /Propuesta 1 · Producto protagonista \(oculta\)/);
  assert.match(h, /<iframe id="fr"[^>]*src="\/editor\/nprsx9\/6\/html"/);
  assert.match(h, /fetch\(B\+'\/version'/, 'pregunta la versión para actualizarse sola');
  assert.match(h, /setInterval\(vigilar,4000\)/);
  assert.match(h, /<p class="m yo">la 6: 8<\/p><p class="m ellos">Guardé el 8 de la 6\.<\/p>/);
  assert.match(h, /id="chips"/);
  // El editor del negocio no pregunta versiones (nada cambia sin él).
  assert.doesNotMatch(E.paginaEditor(impala, 6, { negocio: true }), /vigilar/);
});

test('el chat del editor usa la misma asistente de revisión, en la sesión del prospecto y con la propuesta a la vista', async () => {
  const app = new Hono();
  E.registrarEditor(app, async () => ({ cuenta: { email: 'jessica@x' } }));
  const llamadas = [];
  const procesar = async (a) => { llamadas.push(a); return { respuestas: ['Le subí el tamaño al título de la 6.', 'Aquí va el WhatsApp.'], botones: ['Calificar la 6'] }; };
  const { trabajo } = E.encolarRevision(impala, 6, 'pon el título más grande', { email: 'jessica@x' }, { procesar });
  let d;
  for (let k = 0; k < 50; k++) {
    d = await (await app.request(`/editor/trabajo/${trabajo}`)).json();
    if (d.estado !== 'trabajando') break;
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.equal(d.estado, 'listo');
  assert.deepEqual(d.mensajes, ['Le subí el tamaño al título de la 6.', 'Aquí va el WhatsApp.']);
  assert.deepEqual(d.botones, ['Calificar la 6']);
  assert.equal(llamadas[0].usuario_id, 'web-prospecto-nprsx9');
  assert.equal(llamadas[0].canal, 'editor');
  assert.equal(llamadas[0].viendo, 6);
});

test('si la asistente falla, el chat del editor lo dice sin tronar', async () => {
  const app = new Hono();
  E.registrarEditor(app, async () => ({ cuenta: {} }));
  const { trabajo } = E.encolarRevision(impala, 6, 'x', {}, { procesar: async () => { throw new Error('caída'); } });
  let d;
  for (let k = 0; k < 50; k++) {
    d = await (await app.request(`/editor/trabajo/${trabajo}`)).json();
    if (d.estado !== 'trabajando') break;
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.equal(d.estado, 'error');
  assert.match(d.mensaje, /problema/);
});

test('al entrar con cuenta regresa al editor que pidió, no a /arranque', () => {
  const c = (path, method = 'GET') => ({ req: { path, method } });
  assert.equal(volverA(c('/editor/nprsx9/6')), '/editor/nprsx9/6');
  assert.equal(volverA(c('/editor/nprsx9/6/html')), '/arranque');
  assert.equal(volverA(c('/editor/nprsx9/6', 'POST')), '/arranque');
  assert.equal(volverA(c('/arranque')), '/arranque');
});

test('una propuesta oculta ya no es un "No encontrada" seco: lleva al editor del equipo', () => {
  const h = paginaOculta(impala, 2, F.ligaEquipo(impala, 2));
  assert.match(h, /Esta propuesta está oculta/);
  assert.match(h, /href="https:\/\/websites\.timewins\.ai\/editor\/nprsx9\/2"/);
});

test('avisos del chat: el cursor "en silencio" (999999999999) ya no truena ni reenvía avisos viejos', async () => {
  const consultas = [];
  const q = async (sql, params) => { consultas.push([sql, params]); return { rows: [] }; };
  assert.deepEqual(await desdeChat('web-prospecto-nprsx9', 999999999999, 40, { q }), []);
  assert.equal(consultas.length, 1);
  assert.match(consultas[0][0], /^UPDATE avisos SET entregado/);
  assert.deepEqual(consultas[0][1], ['web-prospecto-nprsx9', 40]);
  // Con un cursor normal sí busca lo nuevo.
  consultas.length = 0;
  await desdeChat('u', 10, 40, { q });
  assert.match(consultas[0][0], /^SELECT id, texto, evento, media, botones, mensaje_pub FROM avisos/);
});
