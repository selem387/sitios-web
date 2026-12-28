// Bienvenida tras el pago y paso al servicio de publicación (12-dic-2026, pedido de Sebastián).
// Al pagar (webhook de Stripe → vendedora.procesarPagoProspecto):
//  1. Se pide al publicador (publicador.timewins.ai) la liga para que el cliente conecte su Facebook e Instagram:
//     - Con PUBLICADOR_SERVICIO_CLAVE (= SERVICIO_CLAVE del servicio api del publicador): POST /v1/servicio/conexiones/meta/liga
//       crea un cliente propio del negocio en el publicador (externo intiviso-prospectos:<id>) y suscribe el webhook
//       'conexion.conectada' hacia /prospectos/v1/publicador/webhook (firma HMAC con un secreto por negocio).
//     - Si solo hay PUBLICADOR_API_KEY: marca del negocio dentro del cliente de sitios-web + /v1/conexiones/meta/iniciar
//       (como el panel de sitios en vivo). Así no hay aviso automático de conexión.
//  2. Con el interruptor 'bienvenida' ENCENDIDO: el cliente recibe por WhatsApp (sigue abierta la ventana de 24 h porque
//     acaba de platicar con Ari) qué sigue, su dominio, la propuesta, sus publicaciones y la liga para conectar sus redes.
//     APAGADO (como nace): recibe el "gracias" corto de siempre y la liga solo le llega a la operadora en su aviso.
//  3. Cuando conecta sus redes, el webhook avisa a la operadora y (encendido) le confirma al cliente.
// La creación de cuentas, la aceptación de permisos y de términos de Meta las hace el propio cliente; Ari solo lo guía.
import crypto from 'node:crypto';
import * as pdb from './db.js';
import { config } from '../config.js';
import { marcaDe } from './marca.js';
import { NOMBRE_RED, redUnica } from './oferta.js';

export const SISTEMA_EXTERNO = 'intiviso-prospectos';
const API_PUBLICA = () => (process.env.SITIOS_API_URL || 'https://sitios-web-api.x6jqxs.easypanel.host').replace(/\/$/, '');
export const URL_WEBHOOK = () => `${API_PUBLICA()}/prospectos/v1/publicador/webhook`;
const CLAVE_SERVICIO = () => process.env.PUBLICADOR_SERVICIO_CLAVE || '';

let listo = false;
export async function migrarBienvenida({ q = pdb.q } = {}) {
  if (listo) return;
  for (const col of ['publicador_cliente_id text', 'publicador_marca_id text', 'redes_liga_en timestamptz', 'redes_conectadas jsonb', 'redes_conectadas_en timestamptz', 'bienvenida_en timestamptz']) {
    await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS ${col}`);
  }
  listo = true;
}

/** Secreto del webhook del publicador para un negocio (derivado; no se guarda en ningún lado). */
export function secretoWebhook(negocioId) {
  const base = process.env.PROSPECCION_WEBHOOK_CLAVE || process.env.ENTREVISTA_API_KEY || '';
  return base ? crypto.createHmac('sha256', base).update(`publicador:${negocioId}`).digest('hex') : '';
}
export function firmaValida(cuerpoCrudo, firma, negocioId) {
  const s = secretoWebhook(negocioId);
  if (!s || !firma) return false;
  const a = Buffer.from(crypto.createHmac('sha256', s).update(cuerpoCrudo).digest('hex')), b = Buffer.from(String(firma));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function llamar(metodo, ruta, cuerpo, { servicio = false, fetchFn = fetch } = {}) {
  const r = await fetchFn(`${config.publicadorUrl}${ruta}`, {
    method: metodo,
    headers: { ...(servicio ? { 'x-servicio': CLAVE_SERVICIO() } : { authorization: `Bearer ${config.publicadorClave}` }), ...(cuerpo ? { 'content-type': 'application/json' } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: AbortSignal.timeout(30000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`publicador ${ruta} ${r.status}: ${String(j.error || '').slice(0, 200)}`);
  return j;
}

/** Liga de Facebook del negocio, si la sacamos de Google: el publicador la usa para reconocer su página. */
export const facebookDe = (n) => (n?.redes?.facebook && typeof n.redes.facebook === 'object' && n.redes.facebook.url) || null;

export const viaPublicador = () => (CLAVE_SERVICIO() ? 'servicio' : config.publicadorClave ? 'api' : null);

/** Liga para conectar Facebook e Instagram en el publicador. → { url, via } | null (sin configuración). */
export async function ligaRedes(n, { q = pdb.q, fetchFn = fetch, whatsapp = null } = {}) {
  await migrarBienvenida({ q });
  const via = viaPublicador();
  if (!via) return null;
  let url, modo = 'oauth';
  if (via === 'servicio') {
    const r = await llamar('POST', '/v1/servicio/conexiones/meta/liga', {
      externo: { sistema: SISTEMA_EXTERNO, id: String(n.id) }, nombre: String(n.nombre || `Negocio ${n.id}`).slice(0, 120),
      ...(whatsapp ? { whatsapp } : {}), ...(facebookDe(n) ? { facebook: facebookDe(n) } : {}), webhook: { url: URL_WEBHOOK(), secreto: secretoWebhook(n.id) },
    }, { servicio: true, fetchFn });
    url = r.url_compartible || r.url; // la que dura días (21-dic-2026)
    modo = r.modo === 'socio' ? 'socio' : 'oauth';
    await q(`UPDATE prospeccion.negocios SET publicador_cliente_id=$2, redes_liga_en=now() WHERE id=$1`, [n.id, r.cliente_id]);
  } else {
    let marca = n.publicador_marca_id;
    if (!marca) {
      const sitio = n.dominio_elegido ? `https://${n.dominio_elegido}/` : undefined;
      marca = (await llamar('POST', '/v1/marcas', { nombre: String(n.nombre || `Negocio ${n.id}`).slice(0, 120), ...(sitio ? { sitio } : {}), descripcion: n.giro || undefined }, { fetchFn })).id;
    }
    url = (await llamar('POST', '/v1/conexiones/meta/iniciar', { marca_id: marca }, { fetchFn })).url;
    await q(`UPDATE prospeccion.negocios SET publicador_marca_id=$2, redes_liga_en=now() WHERE id=$1`, [n.id, marca]);
  }
  return url ? { url, via, modo } : null;
}

/** Mensaje de bienvenida (de tú, como Ari). */
export function textoBienvenida(n, { liga = null, frecuencia = null, propuestaLiga = null, modo = 'oauth', numero = null, mesGratis = null, calendario = null } = {}) {
  const pasos = [], sola = NOMBRE_RED[redUnica(n)], cuentas = sola ? `tu ${sola}` : 'tu Facebook y tu Instagram';
  pasos.push(n.opcion_elegida
    ? `1. Dejamos publicada tu página (la propuesta ${numero || n.opcion_elegida})${n.dominio_elegido ? ` en ${n.dominio_elegido}. En cuanto esté arriba te mando la liga.` : '. ¿Qué nombre quieres para tu dirección en internet? Dime una idea y busco las que están libres.'}`
    : `1. Dejamos publicada tu página${n.dominio_elegido ? ` en ${n.dominio_elegido}` : ''}. ¿Cuál de tus propuestas quieres que publiquemos? Dime el número${propuestaLiga ? ` (aquí las ves: ${propuestaLiga})` : ''}.`);
  pasos.push(liga
    ? (modo === 'socio'
      ? `2. Tus publicaciones${frecuencia ? ` (${frecuencia.toLowerCase()})` : ''} arrancan en cuanto conectes ${cuentas} con los pasos de esta página: ${liga}\nDesde tu Meta Business nos agregas como socio de tu página y tu Instagram; no compartes contraseñas y lo puedes quitar cuando quieras. Son unos 3 minutos.${sola ? ` Solo publicamos en tu ${sola}.` : ''}`
      : `2. Tus publicaciones${frecuencia ? ` (${frecuencia.toLowerCase()})` : ''} arrancan en cuanto conectes ${cuentas} aquí: ${liga}\nEntras con tu Facebook, aceptas los permisos y eliges la página de tu negocio. Es un solo paso.${sola ? ` Solo publicamos en tu ${sola}.` : ''}`)
    : `2. Tus publicaciones${frecuencia ? ` (${frecuencia.toLowerCase()})` : ''} arrancan en cuanto conectes ${cuentas}. En un momento te mando la liga para hacerlo.`);
  if (calendario) pasos.push(`3. Aprueba tus publicaciones en tu calendario; solo sale lo que tú apruebes. Aquí ves todos tus pasos: ${calendario}`);
  pasos.push(`${pasos.length + 1}. ¿No tienes página de Facebook o cuenta de Instagram de negocio? Contéstame "no tengo" y te ayudo a crearlas paso a paso.`);
  // Mes gratis (21-dic-2026): no hubo cobro; se le dice cuándo llega el primero.
  const inicio = mesGratis
    ? `¡Listo, quedó activado tu mes gratis! ✅ Muchas gracias por confiar en ${marcaDe(n).nombre}. Hoy no se te cobró nada; tu primer cobro${mesGratis.mensual ? ` ($${Number(mesGratis.mensual).toLocaleString('es-MX')})` : ''} es el ${new Date(mesGratis.hasta).toLocaleDateString('es-MX', { timeZone: 'America/Merida', weekday: 'long', day: 'numeric', month: 'long' })}, y cancelas cuando quieras.`
    : `¡Recibimos tu pago! ✅ Muchas gracias por confiar en ${marcaDe(n).nombre}.`;
  return `${inicio}\n\nEsto sigue:\n${pasos.join('\n')}\n\nCualquier duda, aquí estoy.`;
}

/** Texto cuando ya conectó sus redes. */
export function textoConectadas(cuentas, nuevas, red = null) {
  const activas = cuentas.filter((c) => c.estado === 'activa');
  if (!cuentas.length) return 'No encontré páginas de Facebook a tu nombre. ¿Quieres que te ayude a crear la página de tu negocio? Contéstame "no tengo" y te digo cómo.';
  if (nuevas !== 'activa' && !activas.length) return `Encontré ${cuentas.length} cuentas en tu Facebook. Para no publicar en una equivocada, dime cuál es la de tu negocio: ${cuentas.map((c) => c.usuario || c.nombre).join(', ')}.`;
  const lista = activas.map((c) => `${c.red === 'instagram' ? 'Instagram' : 'Facebook'} ${c.usuario || c.nombre}`).join(' y ');
  const sinIg = red !== 'facebook' && !activas.some((c) => c.red === 'instagram'), publica = red && activas.some((c) => c.red === red) ? ` Publicamos solo en tu ${NOMBRE_RED[red]}, como en tu plan.` : '';
  return `¡Listo! Quedaron conectadas tus redes: ${lista} ✅${publica}${sinIg ? '\nNo vi un Instagram de negocio ligado a tu página. Si tienes Instagram, contéstame "instagram" y te digo cómo ligarlo.' : ''}`;
}

/** Al pagar. Nunca lanza: el pago ya quedó registrado. → { liga, bienvenida } */
export async function despuesDelPago(n, { avisar, enviar, encendida, q = pdb.q, fetchFn = fetch, frecuencia = null, propuestaLiga = null, numero = null, mesGratis = null, calendario = null } = {}) {
  let liga = null, modo = 'oauth';
  try {
    // Sin pasar su WhatsApp al publicador: así el publicador no le escribe por su cuenta.
    const r = await ligaRedes(n, { q, fetchFn });
    liga = r?.url || null;
    modo = r?.modo || 'oauth';
  } catch (err) { console.error('[bienvenida] liga', n.folio, err.message); }
  let bienvenida = false;
  if (encendida) {
    try {
      await enviar(n, textoBienvenida(n, { liga, frecuencia, propuestaLiga, modo, numero, mesGratis, calendario }));
      await q(`UPDATE prospeccion.negocios SET bienvenida_en=now() WHERE id=$1`, [n.id]).catch(() => {});
      bienvenida = true;
    } catch (err) { console.error('[bienvenida] mensaje', n.folio, err.message); }
  }
  if (avisar) {
    await avisar(n, [
      liga ? (modo === 'socio'
        ? `🔗 Liga con los pasos para que conecte su ${NOMBRE_RED[redUnica(n)] || 'Facebook e Instagram'}: ${liga}\nAhí agrega a IAProp como socio de su página y su Instagram desde su Meta Business y pega la liga de su página; el sistema lo detecta solo en unos minutos.`
        : `🔗 Liga para que conecte su ${NOMBRE_RED[redUnica(n)] || 'Facebook e Instagram'} al publicador: ${liga}\nLa conecta el dueño con su propio Facebook, desde su celular: entra, da el permiso y elige la página de su negocio (no su perfil personal). No le pidas su contraseña.`) : '⚠️ No se pudo sacar la liga para conectar sus redes (falta configurar el publicador en sitios-web).',
      bienvenida ? '🤖 Ari ya le mandó la bienvenida con qué sigue y esa liga.' : 'La bienvenida automática está apagada: mándale tú esa liga por WhatsApp, de forma personal, para que conecte sus redes.',
    ]).catch(() => {});
  }
  return { liga, bienvenida, modo };
}

/** Webhook del publicador (conexion.conectada). Cuerpo crudo para verificar la firma. */
export async function webhookPublicador(crudo, firma, { avisar, enviar, encendida, q = pdb.q, alBlog = null } = {}) {
  let b;
  try { b = JSON.parse(crudo); } catch { return { status: 400, cuerpo: { error: 'json' } }; }
  // publicacion.publicada (13-dic-2026): no trae cliente_id; el negocio se reconoce por la firma (secreto propio de cada uno)
  // y la publicación pasa al blog del sitio en vivo de su dominio.
  if (b?.evento === 'publicacion.publicada') {
    await migrarBienvenida({ q });
    const cand = (await q(`SELECT id, folio, dominio_elegido FROM prospeccion.negocios WHERE publicador_cliente_id IS NOT NULL`)).rows;
    const n = cand.find((x) => firmaValida(crudo, firma, x.id));
    if (!n) return { status: 401, cuerpo: { error: 'no' } };
    if (!alBlog || !n.dominio_elegido) return { status: 200, cuerpo: { ignorado: 'sin sitio' } };
    try { return { status: 200, cuerpo: await alBlog(b.datos || {}, n.dominio_elegido) }; }
    catch (err) { console.error('[publicador] blog', n.folio, err.message); return { status: 200, cuerpo: { error_blog: true } }; }
  }
  const clienteId = b?.datos?.cliente_id;
  if (!clienteId) return { status: 400, cuerpo: { error: 'sin cliente' } };
  await migrarBienvenida({ q });
  const n = (await q(`SELECT * FROM prospeccion.negocios WHERE publicador_cliente_id=$1`, [String(clienteId)])).rows[0];
  if (!n || !firmaValida(crudo, firma, n.id)) return { status: 401, cuerpo: { error: 'no' } };
  if (b.evento !== 'conexion.conectada') return { status: 200, cuerpo: { ignorado: b.evento } };
  const cuentas = Array.isArray(b.datos.conexiones) ? b.datos.conexiones : [];
  await q(`UPDATE prospeccion.negocios SET redes_conectadas=$2, redes_conectadas_en=now() WHERE id=$1`, [n.id, JSON.stringify(cuentas.map((c) => ({ red: c.red, nombre: c.nombre, usuario: c.usuario, estado: c.estado })))]);
  // Si ya aprobó alguna, la primera sale en cuanto se conecta (mes/publicar.js, interruptor 'publicar_mes').
  if (q === pdb.q && cuentas.some((c) => c.estado === 'activa')) import('../mes/publicar.js').then((P) => P.publicarPrimera(n)).catch((e) => console.error('[bienvenida] primera', n.folio, e.message));
  const red = redUnica(n), texto = textoConectadas(cuentas, b.datos.nuevas, red);
  let mandado = false;
  if (encendida && enviar) { try { await enviar(n, texto); mandado = true; } catch (err) { console.error('[bienvenida] conectadas', n.folio, err.message); } }
  if (avisar) await avisar(n, [`🔗 *${n.nombre}* conectó sus redes: ${cuentas.map((c) => `${c.red} ${c.usuario || c.nombre} (${c.estado})`).join(', ') || 'ninguna página encontrada'}`,
    ...(red ? [cuentas.some((c) => c.red === red && c.estado === 'activa') ? `Su plan es de una sola red: solo se publica en su ${NOMBRE_RED[red]}.` : `⚠️ Su plan es solo de ${NOMBRE_RED[red]} y todavía no está conectado: no sale nada hasta que lo conecte.`] : []),
    ...(b.datos.faltantes?.length ? [`Faltaron permisos: ${b.datos.faltantes.join(', ')}`] : []), mandado ? `🤖 Ari le dijo: ${texto}` : 'Ari no le escribió (bienvenida automática apagada).']).catch(() => {});
  return { status: 200, cuerpo: { ok: true } };
}

/**
 * Prueba al arrancar (sin crear nada ni avisar a nadie): ¿hay clave de servicio?, ¿el publicador la acepta? (cuerpo
 * vacío: 400 = clave buena, 401 = mala) y ¿el webhook público responde? (cliente inexistente: 401 esperado).
 * Nunca imprime la clave.
 */
export async function probarPublicador({ fetchFn = fetch } = {}) {
  const r = { clave_servicio: Boolean(CLAVE_SERVICIO()), via: viaPublicador() };
  if (r.clave_servicio) {
    try {
      const x = await fetchFn(`${config.publicadorUrl}/v1/servicio/conexiones/meta/liga`, { method: 'POST', headers: { 'x-servicio': CLAVE_SERVICIO(), 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(15000) });
      r.publicador_acepta_clave = x.status === 400 ? true : x.status === 401 ? false : `http ${x.status}`;
    } catch (err) { r.publicador_acepta_clave = `error: ${String(err.message).slice(0, 80)}`; }
    // Modo socio: el publicador entrega ligas de socio cuando su vía de socio está activa (mismo chequeo que usa la liga).
    try {
      const x = await fetchFn(`${config.publicadorUrl}/v1/servicio/socio/prueba`, { headers: { 'x-servicio': CLAVE_SERVICIO() }, signal: AbortSignal.timeout(15000) });
      const j = x.ok ? await x.json().catch(() => ({})) : {};
      r.modo_socio = x.ok ? Boolean(j.activo && !j.error) : `http ${x.status}`;
      if (x.ok && j.activo) r.socio_paginas = j.paginas ?? null;
    } catch (err) { r.modo_socio = `error: ${String(err.message).slice(0, 80)}`; }
  }
  try {
    const x = await fetchFn(URL_WEBHOOK(), { method: 'POST', headers: { 'content-type': 'application/json', 'x-publicador-firma': 'prueba' }, body: JSON.stringify({ evento: 'prueba', datos: { cliente_id: 'prueba-inexistente' } }), signal: AbortSignal.timeout(15000) });
    r.webhook_responde = x.status === 401 ? true : `http ${x.status}`;
  } catch (err) { r.webhook_responde = `error: ${String(err.message).slice(0, 80)}`; }
  return r;
}
