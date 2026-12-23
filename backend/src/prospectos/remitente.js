// Correo y WhatsApp propios de cada operadora (pedido de Sebastián, 16-dic-2026):
// "Cada operador [que] envíe mensajes por WhatsApp y por correo debe tener su propio número de WhatsApp y su propio correo
// que no sea ni Gmail ni Hotmail; entonces antes de hacer el envío por correo se le debe pedir un correo válido, el cual se
// debe de validar mediante el envío de un código."
//
// - La cuenta de la operadora (su login de timewins.ai) puede ser Gmail; su CORREO DE ENVÍO es aparte y vive aquí
//   (prospeccion.remitentes, una fila por cuenta).
// - Correo de envío: formato válido, dominio propio (nada de Gmail, Hotmail, Outlook, Live, Yahoo, iCloud, Proton…) y con
//   registros MX (que el dominio reciba correo). Se valida con un código de 6 dígitos que le llega a ese correo; vence en
//   10 minutos, 5 intentos por código y 5 códigos por hora.
// - Sin correo validado no sale ningún correo a un prospecto a nombre de esa operadora: queda pendiente y se le pide.
// - El correo al prospecto sale DESDE su correo ("Jessica · Intiviso <jessica@intiviso.com>") y las respuestas le llegan
//   a ella. Para que no caiga en spam, su dominio tiene que estar autenticado (SPF/DKIM) en el proveedor de envío.
//   Proveedor (16-dic-2026, Sebastián eligió GoHighLevel): la subcuenta de Intiviso en GHL (GHL_PIT_INTIVISO,
//   GHL_LOCATION_ID_INTIVISO, por omisión 0tvX7sNL9S6q7maOmp6K), cuyo LC Email ya usa el dominio dedicado intiviso.com
//   (GHL_DOMINIO_INTIVISO). Nunca la subcuenta de timewins.ai. Si no hay token de GHL y sí RESEND_API_KEY, Resend.
//   Mientras no se pueda, el correo espera y se reintenta solo cada 30 minutos.
// - WhatsApp propio: su número (52 + 10 dígitos). Sale por YCloud solo si ese número ya está dado de alta en la cuenta de
//   WhatsApp Business (Meta) de YCloud; el de Intiviso (+52 55 3575 3914) es el de Jessica.
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import * as pdb from './db.js';

/* ---------------- Correo propio: reglas ---------------- */

/** Proveedores gratuitos (por nombre, sin importar el país: hotmail.es, outlook.com.mx, yahoo.com.ar…). */
export const GRATUITOS = new Set(['gmail', 'googlemail', 'hotmail', 'outlook', 'live', 'msn', 'passport', 'windowslive', 'yahoo', 'ymail', 'rocketmail',
  'aol', 'aim', 'icloud', 'protonmail', 'proton', 'gmx', 'yandex', 'zoho', 'zohomail', 'tutanota', 'tuta', 'tutamail', 'hushmail', 'fastmail',
  'mail', 'email', 'inbox', 'prodigy', 'terra', 'qq', '163', '126', 'sina', 'rediffmail', 'lycos', 'mailinator', 'guerrillamail', 'temp-mail',
  '10minutemail', 'yopmail', 'outlookmail', 'att', 'comcast', 'verizon', 'telmex', 'infinitum', 'uol', 'bol', 'hey']);
/** Dominios gratuitos que no se detectan por nombre. */
export const GRATUITOS_EXACTOS = new Set(['me.com', 'mac.com', 'pm.me', 'proton.me', 'tuta.io', 'gmx.net', 'gmx.de', 'gmx.es', 'web.de', 't-online.de',
  'orange.fr', 'free.fr', 'laposte.net', 'libero.it', 'virgilio.it', 'wp.pl', 'o2.pl', 'seznam.cz', 'mail.ru', 'bk.ru', 'list.ru', 'inbox.ru',
  'rambler.ru', 'naver.com', 'daum.net', 'hanmail.net', 'prodigy.net.mx']);
const SUFIJO = /\.(com|net|org|co|es|mx|ar|cl|pe|uy|ve|ec|bo|py|gt|sv|hn|ni|cr|pa|do|pr|cu|br|pt|fr|de|it|nl|be|ch|at|uk|us|ca|au|nz|in|jp|cn|kr|ru|pl|cz|se|no|dk|fi|ie|io|me|info|biz|tv)(\.[a-z]{2,3})?$/;

export const normalizar = (s) => String(s || '').trim().toLowerCase();
export const dominioDe = (correo) => normalizar(correo).split('@')[1] || '';

/** ¿Es de un proveedor gratuito (Gmail, Hotmail, Outlook, Yahoo…)? */
export function esGratuito(correo) {
  const d = dominioDe(correo);
  if (!d) return false;
  if (GRATUITOS_EXACTOS.has(d)) return true;
  const base = d.replace(SUFIJO, '');
  return GRATUITOS.has(base);
}

const FORMATO = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
/** Revisa el correo de envío sin red. → {ok, correo, dominio} | {ok:false, motivo} (motivo en palabras para la operadora) */
export function revisarCorreo(s) {
  const correo = normalizar(s);
  if (!FORMATO.test(correo) || correo.length > 120) return { ok: false, motivo: 'Ese no parece un correo válido. Escríbelo completo, por ejemplo nombre@tuempresa.com.' };
  if (esGratuito(correo)) return { ok: false, motivo: `No puede ser de Gmail, Hotmail, Outlook, Yahoo ni otro correo gratuito: tiene que ser de un dominio propio (por ejemplo nombre@tuempresa.com). ${correo} es de ${dominioDe(correo)}.` };
  return { ok: true, correo, dominio: dominioDe(correo) };
}

/** ¿El dominio recibe correo? (registros MX). Sin red de DNS se da por bueno para no trabar a nadie. */
export async function tieneMx(dominio, { resolver = dns.resolveMx } = {}) {
  try { return (await resolver(dominio)).length > 0; }
  catch (err) { return ['ENOTFOUND', 'ENODATA', 'ENOTIMP', 'EBADNAME'].includes(err.code) ? false : true; }
}

/* ---------------- Almacén ---------------- */

let listo = false;
export async function migrarRemitentes({ q = pdb.q } = {}) {
  if (listo && q === pdb.q) return;
  await q(`CREATE SCHEMA IF NOT EXISTS prospeccion`);
  await q(`CREATE TABLE IF NOT EXISTS prospeccion.remitentes (cuenta text PRIMARY KEY, nombre text, correo text, correo_validado timestamptz,
    correo_pendiente text, codigo_hash text, codigo_vence timestamptz, intentos int NOT NULL DEFAULT 0, codigos jsonb NOT NULL DEFAULT '[]',
    whatsapp text, actualizado timestamptz NOT NULL DEFAULT now())`);
  if (q === pdb.q) listo = true;
}

/** Almacén en la base de prospección. Las pruebas pueden pasar otro con la misma forma. */
export const almacenPg = (q = pdb.q) => ({
  async leer(cuenta) {
    await migrarRemitentes({ q });
    return (await q(`SELECT * FROM prospeccion.remitentes WHERE cuenta = $1`, [cuenta])).rows[0] || null;
  },
  async guardar(cuenta, campos) {
    await migrarRemitentes({ q });
    const cols = Object.keys(campos);
    const vals = cols.map((k) => (k === 'codigos' ? JSON.stringify(campos[k]) : campos[k]));
    await q(`INSERT INTO prospeccion.remitentes (cuenta, ${cols.join(', ')}) VALUES ($1, ${cols.map((_, i) => `$${i + 2}`).join(', ')})
      ON CONFLICT (cuenta) DO UPDATE SET ${cols.map((k) => `${k} = EXCLUDED.${k}`).join(', ')}, actualizado = now()`, [cuenta, ...vals]);
    return this.leer(cuenta);
  },
  async todos() {
    await migrarRemitentes({ q });
    return (await q(`SELECT * FROM prospeccion.remitentes ORDER BY cuenta`)).rows;
  },
});

const hash = (cuenta, codigo) => crypto.createHash('sha256').update(`${normalizar(cuenta)}:${String(codigo).trim()}`).digest('hex');
const VIGENCIA_MIN = 10;
const MAX_INTENTOS = 5;
const MAX_CODIGOS_HORA = 5;

/** Su correo de envío, si ya lo validó. */
export async function remitenteDe(cuenta, { almacen = almacenPg() } = {}) {
  const r = cuenta ? await almacen.leer(normalizar(cuenta)) : null;
  return {
    cuenta: normalizar(cuenta), nombre: r?.nombre || null,
    correo: r?.correo_validado ? r.correo : null, validado: Boolean(r?.correo_validado && r?.correo),
    pendiente: r?.correo_pendiente && r?.codigo_vence && new Date(r.codigo_vence) > new Date() ? r.correo_pendiente : null,
    whatsapp: r?.whatsapp || null,
  };
}

/**
 * Pide (o vuelve a pedir) el código para validar su correo de envío. Valida el correo, que su dominio reciba correo y
 * el límite de códigos; le manda el código a ESE correo. → {ok:true, correo} | {ok:false, motivo}
 * deps: almacen, enviar(correo, codigo) → {entregado, error?}, mx(dominio) → bool, ahora, codigo (pruebas).
 */
export async function pedirCodigo(cuenta, correoEscrito, deps = {}) {
  const almacen = deps.almacen || almacenPg();
  const ahora = deps.ahora ? new Date(deps.ahora) : new Date();
  cuenta = normalizar(cuenta);
  if (!cuenta) return { ok: false, motivo: 'No sé quién eres: entra con tu cuenta de timewins.ai.' };
  const rv = revisarCorreo(correoEscrito);
  if (!rv.ok) return rv;
  if (!(await (deps.mx || tieneMx)(rv.dominio))) return { ok: false, motivo: `El dominio ${rv.dominio} no recibe correo (no tiene registros MX). Revisa que esté bien escrito.` };
  const fila = await almacen.leer(cuenta);
  const recientes = (Array.isArray(fila?.codigos) ? fila.codigos : []).filter((t) => ahora - new Date(t) < 3600000);
  if (recientes.length >= MAX_CODIGOS_HORA) return { ok: false, motivo: 'Ya te mandé 5 códigos en la última hora. Espera un rato y vuelve a pedirlo.' };
  const codigo = String(deps.codigo || crypto.randomInt(100000, 1000000));
  const envio = await (deps.enviar || enviarCodigoRemitente)(rv.correo, codigo);
  if (!envio?.entregado) return { ok: false, motivo: `No pude mandar el código a ${rv.correo}${envio?.error ? ` (${String(envio.error).slice(0, 120)})` : ''}. Intenta de nuevo en un momento.` };
  await almacen.guardar(cuenta, { correo_pendiente: rv.correo, codigo_hash: hash(cuenta, codigo), codigo_vence: new Date(+ahora + VIGENCIA_MIN * 60000), intentos: 0,
    codigos: [...recientes, ahora.toISOString()] });
  return { ok: true, correo: rv.correo };
}

/** Confirma el código. Con éxito su correo de envío queda validado. → {ok:true, correo} | {ok:false, motivo} */
export async function confirmarCodigo(cuenta, codigoEscrito, deps = {}) {
  const almacen = deps.almacen || almacenPg();
  const ahora = deps.ahora ? new Date(deps.ahora) : new Date();
  cuenta = normalizar(cuenta);
  const codigo = String(codigoEscrito || '').replace(/\D/g, '');
  const fila = await almacen.leer(cuenta);
  if (!fila?.correo_pendiente || !fila.codigo_hash) return { ok: false, motivo: 'No hay un código pendiente. Escríbeme primero tu correo de envío.' };
  if (new Date(fila.codigo_vence) <= ahora) return { ok: false, motivo: `El código ya venció (dura ${VIGENCIA_MIN} minutos). Pídeme otro escribiendo otra vez tu correo.` };
  if (fila.intentos >= MAX_INTENTOS) return { ok: false, motivo: 'Ese código ya tuvo 5 intentos. Pídeme otro escribiendo otra vez tu correo.' };
  const bien = codigo.length === 6 && crypto.timingSafeEqual(Buffer.from(hash(cuenta, codigo)), Buffer.from(fila.codigo_hash));
  if (!bien) {
    await almacen.guardar(cuenta, { intentos: fila.intentos + 1 });
    const quedan = MAX_INTENTOS - fila.intentos - 1;
    return { ok: false, motivo: quedan > 0 ? `Ese código no es. Te quedan ${quedan} ${quedan === 1 ? 'intento' : 'intentos'}.` : 'Ese código no es y ya no quedan intentos. Pídeme otro escribiendo otra vez tu correo.' };
  }
  await almacen.guardar(cuenta, { correo: fila.correo_pendiente, correo_validado: ahora, correo_pendiente: null, codigo_hash: null, codigo_vence: null, intentos: 0 });
  return { ok: true, correo: fila.correo_pendiente };
}

/** Código por correo con el texto de "correo de envío" (correo_codigos.js: GHL, Resend o SMTP). */
export async function enviarCodigoRemitente(correo, codigo) {
  const { enviarCodigo } = await import('../correo_codigos.js');
  return enviarCodigo(correo, codigo, { motivo: 'remitente' });
}

/**
 * Correos de envío que Sebastián dio por buenos él mismo (no pasan por el código). 16-dic-2026, por llamada: Jessica
 * manda desde yesica@intiviso.com ("es con Y y con una sola S"), que ya existe. Solo se pone si esa cuenta todavía no
 * tiene un correo validado; si ella valida otro después, se respeta el suyo.
 */
// 22-dic-2026 (Sebastián, voz): "Jessica se escribe con Y y con una sola S" → el remitente se lee "Yesica · Intiviso".
// Se pone si no tiene nombre o si tenía el viejo "Jessica"; si ella escribe otro en /mi-envio, se respeta.
export const PRESEMBRADOS = [{ cuenta: 'intiviso.lab@gmail.com', correo: 'yesica@intiviso.com', nombre: 'Yesica', reemplaza: ['jessica'] }];
export async function sembrarRemitentes({ almacen = almacenPg(), lista = PRESEMBRADOS, ahora = () => new Date() } = {}) {
  const hechos = [];
  for (const x of lista) {
    const r = await remitenteDe(x.cuenta, { almacen });
    if (!r.validado) {
      await almacen.guardar(normalizar(x.cuenta), { correo: normalizar(x.correo), correo_validado: ahora() });
      hechos.push(`${normalizar(x.cuenta)} → ${normalizar(x.correo)}`);
    }
    if (x.nombre && (!r.nombre || (x.reemplaza || []).includes(String(r.nombre).trim().toLowerCase()))) {
      await almacen.guardar(normalizar(x.cuenta), { nombre: x.nombre });
      hechos.push(`${normalizar(x.cuenta)} firma "${x.nombre}"`);
    }
  }
  return hechos;
}

/** Nombre con el que firma (el que guardó o el de la lista de operadoras). */
export async function nombreDe(cuenta, { almacen = almacenPg() } = {}) {
  const r = await remitenteDe(cuenta, { almacen });
  if (r.nombre) return r.nombre;
  const { nombreOperadora } = await import('./operadora.js');
  const n = nombreOperadora(cuenta);
  return n === 'el equipo' ? null : n;
}
export async function guardarNombre(cuenta, nombre, { almacen = almacenPg() } = {}) {
  const limpio = String(nombre || '').replace(/[<>"\r\n]/g, '').trim().slice(0, 60);
  if (!limpio) return { ok: false, motivo: 'Escribe tu nombre.' };
  await almacen.guardar(normalizar(cuenta), { nombre: limpio });
  return { ok: true, nombre: limpio };
}

/* ---------------- WhatsApp propio ---------------- */

/** Número a 52 + 10 dígitos (México). null si no es válido. */
export function whatsappValido(s) {
  const d = String(s || '').replace(/\D/g, '').replace(/^521?(?=\d{10}$)/, '');
  return d.length === 10 ? `52${d}` : null;
}
/** Números conocidos por cuenta (variable PROSPECCION_OPERADORAS_WA = {"correo": "52…"}). El de Jessica es el de Intiviso. */
export function whatsappsConocidos() {
  let m = { 'intiviso.lab@gmail.com': String(process.env.YCLOUD_FROM || '525535753914').replace(/\D/g, '') };
  try { m = { ...m, ...JSON.parse(process.env.PROSPECCION_OPERADORAS_WA || '{}') }; } catch {}
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [normalizar(k), whatsappValido(v)]).filter(([, v]) => v));
}
export async function guardarWhatsapp(cuenta, numero, { almacen = almacenPg() } = {}) {
  const wa = whatsappValido(numero);
  if (!wa) return { ok: false, motivo: 'Escribe tu número de WhatsApp de 10 dígitos (México).' };
  await almacen.guardar(normalizar(cuenta), { whatsapp: wa });
  return { ok: true, whatsapp: wa };
}
/** Su número de WhatsApp: el que guardó o el conocido. */
export async function whatsappDe(cuenta, { almacen = almacenPg() } = {}) {
  const r = await remitenteDe(cuenta, { almacen });
  return r.whatsapp || whatsappsConocidos()[normalizar(cuenta)] || null;
}

/** Números dados de alta en la cuenta de YCloud (solo lectura, 10 minutos en memoria). */
let numerosCache = null;
export async function numerosYcloud({ leer = null } = {}) {
  if (!leer && numerosCache && Date.now() - numerosCache.t < 600000) return numerosCache.v;
  const f = leer || (async () => {
    if (!process.env.YCLOUD_API_KEY) return [];
    const api = (process.env.YCLOUD_API_URL || 'https://api.ycloud.com/v2').replace(/\/$/, '');
    const r = await fetch(`${api}/whatsapp/phoneNumbers?limit=100`, { headers: { 'X-API-Key': process.env.YCLOUD_API_KEY }, signal: AbortSignal.timeout(20000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`YCloud números ${r.status}`);
    return (j.items || j.data || []).map((x) => ({ numero: String(x.phoneNumber || '').replace(/\D/g, ''), estado: x.status || null, nombre: x.verifiedName || null }));
  });
  const v = await f();
  if (!leer) numerosCache = { t: Date.now(), v };
  return v;
}
/** ¿Su número ya puede mandar por YCloud? → {numero, listo, motivo?} */
export async function whatsappListo(cuenta, deps = {}) {
  const numero = await whatsappDe(cuenta, deps);
  if (!numero) return { numero: null, listo: false, motivo: 'sin_numero' };
  const lista = await numerosYcloud(deps).catch(() => null);
  if (!lista) return { numero, listo: false, motivo: 'ycloud_sin_respuesta' };
  const x = lista.find((n) => n.numero.endsWith(numero.slice(-10)));
  return x ? { numero, listo: !x.estado || /connected|active|approved/i.test(x.estado), estado: x.estado } : { numero, listo: false, motivo: 'no_dado_de_alta' };
}

/* ---------------- Envío del correo desde su correo ---------------- */

export class Pendiente extends Error {
  constructor(motivo, datos = {}) { super(motivo); this.pendiente = motivo; this.datos = datos; }
}

/* GoHighLevel, subcuenta de Intiviso (nunca la de timewins.ai). */
export const LOCATION_INTIVISO = '0tvX7sNL9S6q7maOmp6K';
const GHL_API = 'https://services.leadconnectorhq.com';
export const ghlIntiviso = () => Boolean(process.env.GHL_PIT_INTIVISO);
export const locationIntiviso = () => process.env.GHL_LOCATION_ID_INTIVISO || LOCATION_INTIVISO;
/** Dominios con los que manda el LC Email de esa subcuenta (dominio dedicado). */
export const dominiosGhl = () => String(process.env.GHL_DOMINIO_INTIVISO || 'intiviso.com').split(',').map(normalizar).filter(Boolean);
async function ghl(ruta, { method = 'GET', body, version = '2021-07-28' } = {}, { llamar = fetch } = {}) {
  const r = await llamar(`${GHL_API}${ruta}`, { method, headers: { Authorization: `Bearer ${process.env.GHL_PIT_INTIVISO}`, Version: version,
    'content-type': 'application/json', accept: 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`GHL ${ruta} ${r.status}: ${JSON.stringify(j).slice(0, 200)}`);
  return j;
}
/**
 * Manda por la subcuenta de Intiviso: crea (o encuentra) el contacto SOLO con su correo y nombre, sin etiquetas, para que
 * ningún workflow lo tome, y manda el correo por Conversaciones con el remitente de la operadora.
 */
export async function enviarPorGhl({ from, to, subject, html }, { llamar } = {}) {
  const loc = locationIntiviso();
  if (loc !== LOCATION_INTIVISO && !process.env.GHL_LOCATION_ID_INTIVISO) throw new Error('sin subcuenta de Intiviso');
  const c = await ghl('/contacts/upsert', { method: 'POST', body: { locationId: loc, email: to[0], source: 'Correo de operadora (sitios-web)' } }, { llamar });
  const contactId = c.contact?.id || c.id;
  if (!contactId) throw new Error('GHL no devolvió el contacto');
  const m = await ghl('/conversations/messages', { method: 'POST', version: '2021-04-15',
    body: { type: 'Email', contactId, emailFrom: from, emailTo: to[0], subject, html } }, { llamar });
  return { id: m.messageId || m.emailMessageId || m.id || null, contactId };
}

const RESEND = 'https://api.resend.com';
async function resend(ruta, { method = 'GET', body } = {}, { llamar = fetch } = {}) {
  const r = await llamar(`${RESEND}${ruta}`, { method, headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Resend ${ruta} ${r.status}: ${JSON.stringify(j).slice(0, 200)}`);
  return j;
}

/**
 * Estado de su dominio en el proveedor de envío. → {proveedor, listo, estado, registros?}
 * Si el dominio no está dado de alta en Resend, lo da de alta (no manda nada) para tener los registros DNS a la mano.
 */
export async function estadoDominio(dominio, { llamar } = {}) {
  if (ghlIntiviso()) {
    const propio = dominiosGhl();
    const ok = propio.some((d) => dominio === d || dominio.endsWith(`.${d}`));
    return { proveedor: 'ghl', listo: ok, estado: ok ? 'verified' : 'otro_dominio', dominios: propio };
  }
  if (!process.env.RESEND_API_KEY) return { proveedor: null, listo: false, estado: 'sin_proveedor' };
  const lista = (await resend('/domains', {}, { llamar })).data || [];
  let d = lista.find((x) => x.name === dominio || dominio.endsWith(`.${x.name}`));
  if (!d) d = await resend('/domains', { method: 'POST', body: { name: dominio } }, { llamar });
  if (d.status !== 'verified' && d.id && !d.records) d = { ...d, ...(await resend(`/domains/${d.id}`, {}, { llamar }).catch(() => ({}))) };
  return { proveedor: 'resend', listo: d.status === 'verified', estado: d.status || 'desconocido', id: d.id || null,
    registros: (d.records || []).map((r) => ({ tipo: r.type, nombre: r.name, valor: r.value, prioridad: r.priority ?? null, estado: r.status || null })) };
}

/**
 * Manda un correo DESDE el correo validado de la operadora. Lanza Pendiente('sin_correo') si no lo ha validado y
 * Pendiente('dominio') si su dominio no está autenticado en el proveedor todavía.
 * deps: almacen, dominio(d) → estadoDominio, enviar({from, to, subject, html, reply_to}) → {id}.
 */
export async function enviarComoOperadora(cuenta, { para, asunto, html }, deps = {}) {
  const almacen = deps.almacen || almacenPg();
  const rem = await remitenteDe(cuenta, { almacen });
  if (!rem.validado) throw new Pendiente('sin_correo');
  const est = await (deps.dominio || estadoDominio)(dominioDe(rem.correo));
  if (!est.listo) throw new Pendiente('dominio', { estado: est.estado, proveedor: est.proveedor, dominios: est.dominios });
  const nombre = (await nombreDe(cuenta, { almacen })) || 'Intiviso';
  const from = `${nombre.replace(/[<>"]/g, '')} · ${(await import('./marca.js')).marcaDe(cuenta).nombre} <${rem.correo}>`;
  const porDefecto = est.proveedor === 'ghl' ? (m) => enviarPorGhl(m) : (m) => resend('/emails', { method: 'POST', body: m });
  const r = await (deps.enviar || porDefecto)({ from, to: [para], subject: asunto, html, reply_to: rem.correo });
  return { via: est.proveedor || 'resend', id: r?.id || null, desde: rem.correo };
}

/** Palabras para la operadora según por qué no salió el correo. */
export function textoPendiente(pendiente, { liga = ligaRemitente(), datos = {} } = {}) {
  if (pendiente === 'dominio' && datos.estado === 'otro_dominio') return `Los correos a los negocios salen por la cuenta de Intiviso, que solo puede mandar desde ${(datos.dominios || dominiosGhl()).map((d) => `@${d}`).join(' o ')}. Registra un correo de ese dominio como tu correo de envío en ${liga} y el correo sale solo.`;
  if (pendiente === 'espera_sebastian') return 'El correo al negocio quedó guardado y sale en cuanto Sebastián abra el envío de correos a negocios.';
  if (pendiente === 'sin_correo') return `Para mandar correos a los negocios necesito tu correo de envío, de un dominio propio (no Gmail ni Hotmail). Escríbemelo aquí y te mando un código para validarlo, o regístralo en ${liga}. En cuanto lo valides, sale el correo.`;
  if (pendiente === 'dominio') return 'El correo sale en cuanto tu dominio quede autenticado para enviar (eso lo ve Sebastián). Se reintenta solo cada 30 minutos.';
  return 'El correo quedó pendiente.';
}
export const ligaRemitente = () => `${String(process.env.PROSPECCION_EQUIPO_URL || 'https://websites.timewins.ai').replace(/\/$/, '')}/mi-envio`;

/* ---------------- En el chat de la operadora ---------------- */

const RE_CORREO = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i;
/**
 * Si el mensaje de la operadora es para registrar su correo de envío o es el código, lo atiende el sistema (no la IA).
 * Cuenta como registro: el mensaje es solo un correo y ella todavía no tiene uno validado, o dice "mi correo (de envío)
 * es …". El código: 6 dígitos solos (o "código 123456") mientras hay uno pendiente.
 * → null (no es para esto) | {texto, validado?, correo?}
 */
export async function turnoRemitente(cuenta, texto, deps = {}) {
  const t = String(texto || '').trim();
  if (!cuenta || !t || t.length > 200) return null;
  const almacen = deps.almacen || almacenPg();
  const rem = await remitenteDe(cuenta, { almacen });
  const codigo = t.match(/^(?:(?:el\s+)?c[oó]digo(?:\s+es)?[:\s]*)?(\d{3}\s?\d{3})\.?$/i);
  if (codigo && rem.pendiente) {
    const r = await confirmarCodigo(cuenta, codigo[1].replace(/\s/g, ''), { almacen, ahora: deps.ahora });
    if (!r.ok) return { texto: r.motivo };
    const despues = await (deps.alValidar || alValidar)(cuenta).catch((err) => { console.error('[remitente] al validar', err.message); return null; });
    return { texto: `Listo, ${r.correo} quedó validado como tu correo de envío.${despues?.enviados ? ` Ya salieron ${despues.enviados} ${despues.enviados === 1 ? 'correo que esperaba' : 'correos que esperaban'}.` : ''}${despues?.dominio === false ? ' Los correos a los negocios salen en cuanto tu dominio quede autenticado para enviar (eso lo ve Sebastián).' : ''}`, validado: true, correo: r.correo };
  }
  const m = t.match(RE_CORREO);
  if (!m) return null;
  const soloCorreo = t.replace(/[.\s]+$/, '').toLowerCase() === m[0].toLowerCase();
  const diceMio = /\bmi\s+correo\b|correo\s+de\s+env[ií]o|correo\s+para\s+(?:enviar|mandar)/i.test(t);
  if (!(diceMio || (soloCorreo && !rem.validado))) return null;
  if (rem.validado && rem.correo === normalizar(m[0])) return { texto: `${rem.correo} ya es tu correo de envío validado.` };
  const r = await pedirCodigo(cuenta, m[0], { almacen, enviar: deps.enviar, mx: deps.mx, ahora: deps.ahora, codigo: deps.codigo });
  if (!r.ok) return { texto: r.motivo };
  return { texto: `Te mandé un código de 6 dígitos a ${r.correo}. Escríbemelo aquí para validarlo (vence en ${VIGENCIA_MIN} minutos). Si no lo ves, revisa en spam.` };
}

/** Recién validado: estado de su dominio y salen los correos que esperaban. → {dominio: bool|null, enviados} */
export async function alValidar(cuenta) {
  const rem = await remitenteDe(cuenta);
  let dominio = null;
  try { dominio = (await estadoDominio(dominioDe(rem.correo))).listo; } catch (err) { console.error('[remitente] dominio', err.message); }
  console.log(`[remitente] ${cuenta} validó ${rem.correo} · dominio ${dominio === null ? '?' : dominio ? 'autenticado' : 'sin autenticar'}`);
  if (!dominio) return { dominio, enviados: 0 };
  const { pasadaPendientes } = await import('./sin_whatsapp.js');
  const r = await pasadaPendientes({ operadora: cuenta });
  return { dominio, enviados: r.enviados };
}
