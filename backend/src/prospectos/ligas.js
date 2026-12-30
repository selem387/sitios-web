// Liga única por envío (22-dic-2026, Sebastián: "que el enlace de aquí en adelante sea único de manera tal de identificar
// unívocamente que el usuario entró al enlace"). Cada mensaje que sale a un negocio lleva su propia liga:
//   timewins.site/p/<folio>/<codigo>        su página de propuestas
//   timewins.site/p/<folio>/<codigo>/<n>    una propuesta (correos y carrusel)
// El código nace al mandar, no antes: el mensaje que el equipo ve en pantalla lleva la liga sin código, así que abrirla ahí
// no cuenta. La apertura la avisa la propia página cuando alguien la tiene a la vista (abierta()), no la petición del HTML:
// las vistas previas de WhatsApp y los robots que revisan ligas piden el HTML pero no lo ven.
// Un navegador que abrió la "Vista del negocio" desde websites.timewins.ai queda como del equipo y tampoco cuenta.
import crypto from 'node:crypto';
import * as pdb from './db.js';

const LETRAS = 'bcdfghjkmnpqrstvwxyz', TODO = `${LETRAS}23456789`; // sin vocales: no forma palabras; empieza con letra: no se confunde con el número de una propuesta
const LARGO = 7;
const FORMA = `[${LETRAS}][${TODO}]{${LARGO - 1}}`;
export const FORMA_CODIGO = FORMA;
/** /p/<folio>/<codigo>, con /<n>, /abierta o /<n>/abierta (los avisos de la página al quedar a la vista). */
export const RUTA_LIGA = new RegExp(`^/p/([a-z0-9]{4,12})/(${FORMA})(?:/((?:[1-9]|1[0-2])(?:/abierta)?|abierta))?$`);
export const nuevoCodigo = () => Array.from({ length: LARGO }, (_, i) => { const de = i ? TODO : LETRAS; return de[crypto.randomInt(de.length)]; }).join('');

/** Aparta un código para un envío. canal: whatsapp | correo | redes | respuesta; paso: 0 primer mensaje, 1 seguimiento… */
export async function crearCodigo(n, { canal, paso = 0, q = pdb.q } = {}) {
  if (q === pdb.q) await pdb.migrar();
  const codigo = nuevoCodigo();
  await q(`INSERT INTO prospeccion.ligas (codigo, negocio_id, canal, paso) VALUES ($1,$2,$3,$4)`, [codigo, n.id, canal, paso]);
  return codigo;
}

/** Cambia en un texto las ligas de las propuestas de ese negocio (con o sin código) por las de este código. No toca las del editor. */
export function ponerCodigo(texto, folio, codigo) {
  return String(texto ?? '').replace(new RegExp(`(/p/${folio})(?:/${FORMA})?(/(?:1[0-2]|[1-9]))?(?![\\w/])`, 'g'), (_, a, num = '') => `${a}/${codigo}${num}`);
}
const llevaLiga = (t, folio) => ponerCodigo(t, folio, '-') !== String(t ?? '');

/**
 * Le pone su propia liga a lo que está por salir. partes: textos del mismo mensaje (el texto y la liga suelta) → los mismos,
 * con código, y {codigo}. Si no llevan liga o la base no contesta, salen como estaban: un mensaje no se detiene por esto.
 */
export async function conLigaUnica(n, partes, { canal, paso = 0, q = pdb.q } = {}) {
  if (!n?.folio || !Object.values(partes).some((t) => llevaLiga(t, n.folio))) return { ...partes, codigo: null };
  try {
    const codigo = await crearCodigo(n, { canal, paso, q });
    return { ...Object.fromEntries(Object.entries(partes).map(([k, t]) => [k, t == null ? t : ponerCodigo(t, n.folio, codigo)])), codigo };
  } catch (err) {
    console.error('[ligas] sale sin código', n.folio, canal, err.message);
    return { ...partes, codigo: null };
  }
}

/** Código fijo de un mensaje que el equipo copia y pega (no hay un momento de envío): siempre el mismo por canal y paso. */
export async function codigoFijo(n, { canal, paso = 0, q = pdb.q } = {}) {
  const ya = (await q(`SELECT codigo FROM prospeccion.ligas WHERE negocio_id=$1 AND canal=$2 AND paso=$3 ORDER BY creado DESC LIMIT 1`, [n.id, canal, paso])).rows[0];
  return ya?.codigo || crearCodigo(n, { canal, paso, q });
}

/** El envío al que pertenece un código, solo si es de ese negocio. */
export const deCodigo = async (n, codigo, { q = pdb.q } = {}) => (await q(`SELECT codigo, canal, paso FROM prospeccion.ligas WHERE codigo=$1 AND negocio_id=$2`, [codigo, n.id])).rows[0] || null;

/** Lo que avisa la página al quedar a la vista. pagina: el número de la propuesta, para saber cuáles abrió (que_vio.js). */
export const jsAbierta = (base, folio, codigo, pagina = null) => `<script>(function(){var ya=0;function ve(){if(ya||document.visibilityState!=='visible')return;ya=1;fetch('${base}/p/${folio}/${codigo}${pagina ? `/${pagina}` : ''}/abierta',{method:'POST',keepalive:true,credentials:'same-origin'}).catch(function(){ya=0})}ve();document.addEventListener('visibilitychange',ve)})()</script>`;

/** Guarda la apertura. Recargar o volver atrás en el mismo equipo dentro de 30 minutos es la misma visita. → ¿es nueva? */
export async function abierta(n, codigo, { ip = null, agente = '', equipo = false, prueba = false, q = pdb.q } = {}) {
  const r = await q(`INSERT INTO prospeccion.clics (negocio_id, tipo, ip, agente, codigo) SELECT $1::int,$2::text,$3::text,$4::text,$5::text
    WHERE NOT EXISTS (SELECT 1 FROM prospeccion.clics k WHERE k.codigo=$5 AND k.tipo=$2 AND coalesce(k.ip,'')=coalesce($3,'') AND coalesce(k.agente,'')=$4 AND k.creado > now() - interval '30 minutes') RETURNING id`,
    [n.id, prueba ? 'ver_prueba' : equipo ? 'ver_equipo' : 'ver', ip, String(agente).slice(0, 200), codigo]);
  return r.rows.length > 0;
}

/* ---------------- Qué páginas abrió (30-dic-2026, Sebastián: "de si vio alguna página, todo, cuántas páginas vio") ---------------- */
// De la lista a cada propuesta las ligas van sin código. Para saber que quien la abre es quien entró por la liga de su mensaje, ese
// navegador se queda con el código. Solo cuenta con código: una propuesta abierta por fuera pudo ser cualquiera.
const DE_LIGA = 'tw_lg';
export const recordarCodigo = (c, folio, codigo) => c.header('set-cookie', `${DE_LIGA}=${folio}.${codigo}; Path=/p/; HttpOnly; Secure; SameSite=Lax; Max-Age=${60 * 86400}`, { append: true });
/** El código con el que este navegador entró a la liga de ese negocio, o null. */
export const codigoRecordado = (c, folio) => String(c.req.header('cookie') || '').match(new RegExp(`(?:^|;\\s*)${DE_LIGA}=${folio}\\.(${FORMA})(?:;|$)`))?.[1] || null;
/** Guarda que abrió esa propuesta completa. La misma dentro de 30 minutos es la misma visita. */
export const abrioPagina = (n, codigo, pagina, { ip = null, agente = '', q = pdb.q } = {}) => q(`INSERT INTO prospeccion.clics (negocio_id, tipo, opcion, ip, agente, codigo) SELECT $1::int,'ver_pagina',$2::int,$3::text,$4::text,$5::text
  WHERE NOT EXISTS (SELECT 1 FROM prospeccion.clics k WHERE k.codigo=$5 AND k.tipo='ver_pagina' AND k.opcion=$2 AND k.creado > now() - interval '30 minutes')`, [n.id, pagina, ip, String(agente).slice(0, 200), codigo]);

/**
 * Liga de prueba en vivo: una fija, de un negocio al que no se le ha escrito, con canal 'prueba'. Abrirla recorre lo mismo que
 * la de un negocio, pero se guarda como 'ver_prueba' y no cuenta en ningún lado. Sale en el registro al arrancar.
 */
export async function ligaDePrueba({ q = pdb.q, dominio, decir = console.log } = {}) {
  if (q === pdb.q) await pdb.migrar();
  const l = (await q(`SELECT l.codigo, l.negocio_id AS id, n.folio FROM prospeccion.ligas l JOIN prospeccion.negocios n ON n.id = l.negocio_id WHERE l.canal='prueba' ORDER BY l.creado LIMIT 1`)).rows[0]
    || (await q(`SELECT n.id, n.folio FROM prospeccion.negocios n WHERE n.token IS NOT NULL AND NOT n.baja AND NOT EXISTS (SELECT 1 FROM prospeccion.envios v WHERE v.negocio_id = n.id) ORDER BY n.id LIMIT 1`)).rows[0];
  if (!l) return null;
  const codigo = l.codigo || await crearCodigo(l, { canal: 'prueba', q });
  const v = (await q(`SELECT count(*)::int c, max(creado) u FROM prospeccion.clics WHERE codigo=$1 AND tipo='ver_prueba'`, [codigo])).rows[0];
  decir(`[ligas] de prueba https://${dominio}/p/${l.folio}/${codigo} · abierta ${v.c} veces${v.u ? `, la última ${new Date(v.u).toISOString()}` : ''}`);
  return { folio: l.folio, codigo, veces: v.c };
}

/* ---------------- Navegadores del equipo ---------------- */
const COOKIE = 'tw_eq';
const deEquipo = () => new URL(process.env.PROSPECCION_EQUIPO_URL || 'https://websites.timewins.ai').host;
export const esEquipo = (c) => new RegExp(`(?:^|;\\s*)${COOKIE}=1(?:;|$)`).test(String(c.req.header('cookie') || ''));
/** Marca el navegador solo si llegó desde la página del equipo: si alguien le pasa una liga con ?eq=1 a un negocio, no lo marca. */
export function marcarEquipo(c) {
  let de = null;
  try { de = new URL(c.req.header('referer') || '').host; } catch {}
  if (de === deEquipo()) c.header('set-cookie', `${COOKIE}=1; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${400 * 86400}`, { append: true });
}

/* ---------------- Consultas ---------------- */
// Los envíos de antes de esto no llevan código: de esos se sabe que alguien abrió la liga, no quién.
/** Condición de una visita (clic k) que cuenta como del negocio, dado si su primer envío salió sin código. */
export const SQL_ES_DEL_NEGOCIO = (sinCodigo) => `(k.codigo IS NOT NULL OR ${sinCodigo})`;
