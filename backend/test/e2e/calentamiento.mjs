// Prueba de punta a punta del calentamiento con Postgres real y Telegram/YCloud/render falsos (servidor local).
// Uso: PROSPECCION_DATABASE_URL=postgres://... (base vacía de prueba: borra y crea tablas de prospeccion) node test/e2e/calentamiento.mjs
import http from 'node:http';
import assert from 'node:assert/strict';

const llamadas = [];
const srv = http.createServer((req, res) => {
  let b = ''; req.on('data', (c) => { b += c; });
  req.on('end', () => {
    const cuerpo = b ? JSON.parse(b) : null;
    llamadas.push({ ruta: req.url, metodo: req.method, cuerpo });
    let r = {};
    if (req.url.startsWith('/bot')) r = { ok: true, result: { message_id: Math.floor(Math.random() * 1e6) } };
    else if (req.url.startsWith('/whatsapp/phoneNumbers')) r = { items: [{ phoneNumber: '+525535753914', wabaId: 'waba1' }] };
    else if (req.url.startsWith('/whatsapp/templates/')) r = { status: 'APPROVED' };
    else if (req.url.startsWith('/whatsapp/messages/sendDirectly')) r = { id: `yc-${llamadas.length}` };
    else if (req.url.startsWith('/v1/captura')) r = { url: 'https://render.test/mini.png' };
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(r));
  });
});
await new Promise((ok) => srv.listen(0, ok));
const base = `http://127.0.0.1:${srv.address().port}`;
Object.assign(process.env, { TELEGRAM_REVISION_TOKEN: 'tok', TELEGRAM_API_URL: base, YCLOUD_API_KEY: 'k', YCLOUD_API_URL: base, RENDER_URL: base });

const pdb = await import('../../src/prospectos/db.js');
await pdb.q(`CREATE SCHEMA IF NOT EXISTS prospeccion`);
await pdb.q(`DROP TABLE IF EXISTS prospeccion.negocios, prospeccion.envios, prospeccion.config, prospeccion.wa_mensajes, prospeccion.tg_revision, prospeccion.operadoras_tg CASCADE`);
await pdb.q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, folio text, token text, nombre text, giro text, tipo text, resenas int, rating numeric,
  celular text, telefono text, baja boolean NOT NULL DEFAULT false, redes_datos jsonb, revision_estado text, wa_texto text, estado text, operadora text,
  opciones jsonb, ocultas jsonb, puntajes jsonb, actualizado timestamptz DEFAULT now())`);
await pdb.migrar();
const C = await import('../../src/prospectos/calentamiento.js');
const A = await import('../../src/prospectos/automaticos.js');
const T = await import('../../src/prospectos/telegram_revision.js');
const O = await import('../../src/prospectos/agente_operadora.js');
await (await import('../../src/prospectos/whatsapp.js')).migrarWhatsapp();
await (await import('../../src/prospectos/carrusel.js')).migrarCarrusel();
await C.migrarCalentamiento();
await (await import('../../src/prospectos/negocios.js')).migrarNegocios();
await T.migrar();
await pdb.q(`INSERT INTO prospeccion.operadoras_tg (chat_id, celular) VALUES (777, '5535753914')`);
await A.encenderCalentamientoUnaVez();
await A.cambiar('carrusel', true);
assert.equal((await A.interruptores({ fresco: true })).calentamiento, true, 'interruptor encendido');

const ops = Array.from({ length: 6 }, (_, i) => ({ letra: String.fromCharCode(65 + i), nombre: `P${i + 1}` }));
const estrella = { fuente: 'instagram', liga: 'https://www.instagram.com/p/PANELOTE/', texto: 'Pan de elote recién horneado', me_gusta: 120, comentarios: 8 };
const alta = async (folio, extra) => (await pdb.q(`INSERT INTO prospeccion.negocios (folio, token, nombre, giro, resenas, celular, redes_datos, revision_estado, wa_texto, opciones)
  VALUES ($1,$1,$2,'panadería',$3,'9991234567',$4,'en_revision','Hola',$5) RETURNING id`, [folio, extra.nombre, extra.resenas, JSON.stringify(extra.redes || {}), JSON.stringify(ops)])).rows[0].id;
// El carrusel solo sale con sus páginas y sus 30 publicaciones aprobadas (carrusel.js, candado).
const aprobado = async (id) => { await pdb.q(`UPDATE prospeccion.negocios SET propuestas_aprobadas_en=now() WHERE id=$1`, [id]); await pdb.q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, revisado_en) VALUES ($1::int,'2027-01','listo',$2,'cal-'||$1::int,now())`, [id, JSON.stringify(Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, estado: 'lista' })))]); };
const idTg = await alta('aaa111', { nombre: 'Panadería Grande', resenas: 150, redes: { estrella } });
const idWeb = await alta('bbb222', { nombre: 'Café Mediano', resenas: 30, redes: { estrella: { ...estrella, liga: 'https://www.facebook.com/x/posts/9', fuente: 'facebook', me_gusta: 40, comentarios: 5 } } });
const idChico = await alta('ccc333', { nombre: 'Tacos Chicos', resenas: 8, redes: { estrella: { ...estrella, me_gusta: 3, comentarios: 0 } } });
const idSinRedes = await alta('ddd444', { nombre: 'Sin Redes', resenas: 400, redes: {} });
const idSaltar = await alta('eee555', { nombre: 'Saltar Comentario', resenas: 200, redes: { estrella } });

for (const id of [idTg, idWeb, idChico, idSinRedes, idSaltar]) await aprobado(id);

const tgTextos = () => llamadas.filter((l) => l.ruta.endsWith('/sendMessage')).map((l) => l.cuerpo.text);
const boton = (id, texto) => T.atenderUpdate({ callback_query: { id: 'q', data: T.datoBoton(id, texto), message: { chat: { id: 777 }, message_id: 5, reply_markup: { inline_keyboard: [] } } } }, { enviar: async () => {} });
const enviosDe = async (id) => (await pdb.q(`SELECT * FROM prospeccion.envios WHERE negocio_id=$1`, [id])).rows;
const sends = () => llamadas.filter((l) => l.ruta.startsWith('/whatsapp/messages/sendDirectly'));

// 1) Telegram, prospecto que vale la pena: "Enviar por WhatsApp" NO manda; da liga y comentario.
await boton(idTg, T.BOTON_ENVIAR);
let ult = tgTextos().at(-1);
assert.match(ult, /instagram\.com\/p\/PANELOTE/, 'Telegram muestra la liga de la publicación');
assert.match(ult, /Comentario sugerido/);
assert.equal(sends().length, 0, 'todavía no sale ningún WhatsApp');
assert.equal((await enviosDe(idTg)).length, 0);
// 2) "Ya comenté" → programado mañana 10-12
await boton(idTg, C.BOTON_YA_COMENTE);
let n = await pdb.porId(idTg);
assert.equal(n.calentamiento.estado, 'comentado');
const h = new Date(new Date(n.calentamiento.programado).getTime() - 6 * 3600000).getUTCHours();
assert.ok(h >= 10 && h < 12, `programado entre 10 y 12 de Mérida (${h})`);
assert.match(tgTextos().at(-1), /sale mañana a las 1[01]:/);
// Volver a tocar enviar no duplica
await boton(idTg, T.BOTON_ENVIAR);
assert.match(tgTextos().at(-1), /Ya comentaste/);
// 3) La pasada antes de la hora no manda; después sí, con sus portadas
assert.equal((await C.pasadaCalentamiento()).enviados, 0);
await pdb.q(`UPDATE prospeccion.negocios SET calentamiento = jsonb_set(calentamiento, '{programado}', to_jsonb((now() - interval '1 minute')::text)) WHERE id=$1`, [idTg]);
assert.equal((await C.pasadaCalentamiento()).enviados, 1);
const s1 = sends().at(-1).cuerpo;
assert.equal(s1.template.name, 'propuesta_portadas_6');
n = await pdb.porId(idTg);
assert.equal(n.calentamiento.estado, 'enviado');
assert.equal(n.revision_estado, 'whatsapp_enviado');
assert.equal((await C.pasadaCalentamiento()).enviados, 0, 'no se repite');

// 4) Telegram, "Enviar sin comentar": sale ya, plantilla de siempre
await boton(idSaltar, T.BOTON_ENVIAR);
await boton(idSaltar, C.BOTON_SIN_COMENTAR);
assert.equal(sends().at(-1).cuerpo.template.name, 'propuesta_portadas_6');
assert.equal((await pdb.porId(idSaltar)).calentamiento.estado, 'omitido');
assert.match(tgTextos().at(-1), /sin el comentario/);

// 5) Telegram, prospecto chico: sale directo como antes (sin calentar)
const antes = sends().length;
await boton(idChico, T.BOTON_ENVIAR);
assert.equal(sends().length, antes + 1, 'el chico sale directo');
assert.equal((await pdb.porId(idChico)).calentamiento, null);
await boton(idSinRedes, T.BOTON_ENVIAR);
assert.equal(sends().length, antes + 2, 'sin redes sale directo aunque tenga muchas reseñas');

// 6) Chat web, plantilla con liga (enviar_whatsapp): vale la pena por interacción (40 + 15 = 55)
await A.cambiar('carrusel', false);
const ctx = { negocioId: idWeb, correo: 'intiviso.lab@gmail.com', e: { id: '00000000-0000-0000-0000-000000000000' } };
const H = O.crearEjecutorOperadora(ctx);
let r = await H('enviar_whatsapp', { liga: 'previas' });
assert.equal(r.calentar, true);
assert.match(ctx.final, /facebook\.com\/x\/posts\/9/);
assert.deepEqual(ctx.botonesFijos, [C.BOTON_YA_COMENTE, C.BOTON_SIN_COMENTAR]);
assert.equal((await enviosDe(idWeb)).length, 0);
r = await H('siguiente_prospecto', {});
assert.equal(r.ok, false, 'no puede pasar al siguiente sin comentar o enviar');
r = await H('ya_comente', {});
assert.equal(r.ok, true);
await pdb.q(`UPDATE prospeccion.negocios SET calentamiento = jsonb_set(calentamiento, '{programado}', to_jsonb((now() - interval '1 minute')::text)) WHERE id=$1`, [idWeb]);
assert.equal((await C.pasadaCalentamiento()).enviados, 1);
const e = await enviosDe(idWeb);
assert.equal(e.length, 1);
assert.equal(e[0].estado, 'pendiente', 'queda en la fila de la plantilla de siempre');
assert.equal(e[0].detalle.variables.negocio, 'Café Mediano');

console.log('OK: punta a punta del calentamiento');
await srv.close();
process.exit(0);
