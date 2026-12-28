// "Escribe ver" (28-dic-2026, Sebastián por voz: "que Carrusel se envíe como respuesta automática"; la palabra pasó de "hola" a "quiero" y quedó
// en "ver": "¿la gente no se sentirá condicionada con la palabra quiero?"). Con la llamada en curso:
//   1. La operadora le pide al negocio que escriba "ver" al WhatsApp de Intiviso. Ella no manda nada.
//   2. Le llega un carrusel con las portadas de sus propias páginas (de 4 a 6), una sola vez. Al elegir una ve sus 30 publicaciones.
// Quién es se sabe por el número: el de su ficha, aunque nunca se le haya escrito (whatsapp.js solo reconoce a los que ya tienen envío).
// - QUÉ CUENTA: pideVer(). El mensaje completo tiene que ser la palabra, sola o con cortesía ("Hola, ver por favor", "Quiero ver mis páginas").
//   No basta con que aparezca: "a ver", "vamos a ver", "ver si me interesa" o "quiero ver el precio" no lo mandan.
// - Si escribe solo "hola", o la palabra dentro de otra cosa, no se le manda nada, se le avisa a quien lo lleva y el mensaje sigue por donde siempre.
// - Un WhatsApp que está en la ficha de dos negocios no recibe nada: no se sabe de cuál es. Se les avisa a quienes los llevan.
// - negocios.wa_ver dice que le está saliendo ({ en, enviando }). Si el servidor se reinicia a media entrega, revisarAtorados() lo suelta y avisa.
// - No sale nada sin sus páginas y sus 30 publicaciones aprobadas (carrusel.js, candado). Al negocio no se le dice nada: el motivo va a quien
//   lo lleva. La aprobación de Sebastián ya no se pide: la quitó el 27-dic-2026 ("que lo reciban sin esperarme").
// - No usa las plantillas de Meta: él escribió primero, así que se contesta con un mensaje libre (dura 24 horas) y el texto es el que queramos.
//   Meta lo cobra como mensaje de servicio: los primeros 1,000 al mes de cada número son gratis.
// - Después de mandarlo Ari no entra: lo que escriba el negocio le llega a quien habló con él.
// Interruptores (automaticos.js), los dos nacen APAGADOS: 'ver_carrusel' para los negocios y 'ver_prueba' solo para el celular de Sebastián,
// con el negocio de prueba de mes/prueba_ver.js. Apagados, whatsapp.js trabaja igual que antes y el guion de la llamada no cambia.
import * as pdb from './db.js';
import { interruptores } from './automaticos.js';
import { SQL_MES } from '../mes/venta.js';
import { BOTON_VER, candado, migrarCarrusel, nombreCorto, portadasDe, portadasGuardadas } from './carrusel.js';
import { SEBASTIAN } from './reporte_diario.js';
import { DOMINIOS } from './correos.js';
import { conLigaUnica } from './ligas.js';

export const PALABRA = 'ver';
/** De quién es el negocio de esta prueba (asignado_a). Los de prueba de los operadores son otros y aquí no entran. */
export const CUENTA_PRUEBA = 'prueba.hola';
const API = () => (process.env.YCLOUD_API_URL || 'https://api.ycloud.com/v2').replace(/\/$/, '');
const FROM = () => String(process.env.YCLOUD_FROM || '525535753914').replace(/\D/g, '');
/** El WhatsApp al que escriben, para decirlo en la llamada: "55 3575 3914". */
export const numeroParaDecir = () => FROM().slice(-10).replace(/^(55|56|33|81)(\d{4})(\d{4})$/, '$1 $2 $3').replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');

/* ---------------- La palabra ---------------- */

const plano = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const HOLA = 'hol+a+s?|holi+s?|buen(?:os|as)?(?: (?:dias?|tardes?|noches?))?';
const SALUDO = new RegExp(`^(?:${HOLA}|que tal|como estan?|si|claro(?: que si)?|ok(?:ay|ey)?|listo|va|sale|yesi(?:ca)?|jessica|giancarlo|senor(?:it)?a?|joven|(?:la )?palabra|aqui esta|disculpe|(?:soy|somos)(?: [a-z]+){0,3} del?(?= ver))\\b ?`);
const DESPEDIDA = new RegExp(` ?\\b(?:(?:por|x) ?fa(?:vor|s|)|xfa(?:s|vor|)|porfis|pl[iea]?[sz]|si es tan amable|bendiciones|ok|${HOLA}|(?:muchas |mil )?(?:gracias|grax))$`);
const COSAS = '(?:tod[oa]s?|portadas?|paginas?|publicaciones|propuestas?|opciones)(?: web)?', DE_QUIEN = '(?:las?|los|mis?|sus?|nuestr[ao]s)';
const PIDE = new RegExp(`^(?:(?:quiero|queremos|quisiera|quisieramos|(?:me|nos) gustaria) )?(?:(?:v+e+r+|ber)(?: ver)?|verl[ao]s?)(?: (?:${DE_QUIEN} )?${COSAS}(?: y (?:${DE_QUIEN} )?${COSAS})?)?$`);
/** Sin saludos, cortesías ni el nombre del negocio. */
function nucleo(texto, negocio) {
  let t = plano(texto);
  const n = plano(negocio);
  if (n.length > 2) t = ` ${t} `.split(` ${n} `).join(' ').trim();
  for (let a = null; a !== t;) { a = t; t = t.replace(SALUDO, '').replace(DESPEDIDA, '').trim(); }
  return t;
}
/** ¿El mensaje es la palabra? Mayúsculas, acentos, signos y emojis no importan. "a ver" y "no ver" nunca, aunque el negocio se llame "Vamos A". */
export const pideVer = (texto, negocio = '') => String(texto || '').length <= 80 && !/\b(?:a|no|deja|dejame) ver\b/.test(plano(texto)) && (PIDE.test(nucleo(texto, negocio)) || PIDE.test(nucleo(texto, '')));
/** Casi: solo saludó, usó la palabra dentro de otra cosa, la escribió mal o puso la de antes ("quiero"). No manda nada: se le avisa a quien lo lleva. */
export const casi = (texto, negocio = '') => {
  const t = plano(texto), x = nucleo(texto, negocio);
  return Boolean(t) && t.length <= 160 && !pideVer(texto, negocio) && (!x || /\bver(?:l[ao]s?)?\b/.test(t) || /^(?:quiero|queremos|v e r|vet|vwr|bver|be r|v er|ve r)$/.test(x));
};

/* ---------------- Qué se le manda ---------------- */

/** Va en cuanto lo pide: ya habló con la operadora, así que no se presenta, no vende ni pone precios. */
export const textoVer = (n, k) => `¡Gracias, equipo de *${nombreCorto(n.nombre).replace(/[*_~`]/g, '')}*! Estas son las ${k} páginas web que les hicimos, con su propio contenido. Toquen cada una para verla. Al elegir la que más les guste, ven enseguida sus 30 publicaciones gratuitas para Facebook e Instagram.\n\nDíganos qué les parecen. Si quieren cambiar algo, lo ajustamos.\n\nEquipo de Intiviso`;

/** El carrusel como mensaje libre (docs de YCloud, "interactive carousel": de 2 a 10 tarjetas, texto de 160 y botón de 20). tarjetas: [{ numero, liga, imagen }] */
export const cuerpoVer = (destino, texto, tarjetas) => ({ from: `+${FROM()}`, to: `+${String(destino).replace(/\D/g, '')}`, type: 'interactive', interactive: { type: 'carousel', body: { text: texto.slice(0, 1024) },
  action: { cards: tarjetas.map((t, i) => ({ card_index: i, type: 'cta_url', header: { type: 'image', image: { link: t.imagen } }, body: { text: `Opción ${t.numero} de página web` },
    action: { name: 'cta_url', parameters: { display_text: BOTON_VER, url: t.liga } } })) } } });

async function ycloud(cuerpo) {
  if (!process.env.YCLOUD_API_KEY) throw new Error('Falta YCLOUD_API_KEY en el servicio api');
  const r = await fetch(`${API()}/whatsapp/messages/sendDirectly`, { method: 'POST', headers: { 'X-API-Key': process.env.YCLOUD_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`YCloud ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
  return j;
}

/* ---------------- Quién escribe ---------------- */

let listo = null;
const migrar = () => { listo ||= (async () => { await (await import('./negocios.js')).migrarNegocios(); await migrarCarrusel(); await pdb.q('ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS wa_ver jsonb'); })().catch((e) => { listo = null; throw e; }); return listo; };
const FILA = `SELECT n.*, ${SQL_MES}, (SELECT v.estado FROM prospeccion.envios v WHERE v.negocio_id=n.id AND v.canal='whatsapp' AND v.paso=0) AS wa_estado,
    (SELECT v.detalle->>'error' FROM prospeccion.envios v WHERE v.negocio_id=n.id AND v.canal='whatsapp' AND v.paso=0) AS wa_error
  FROM prospeccion.negocios n`;
const diezSql = (col) => `right(regexp_replace(coalesce(${col},''), '\\D', '', 'g'), 10)`;
/** Los negocios que tienen ese número, en su ficha o porque ya se les escribió ahí. */
export async function candidatos(cel10) {
  if (!/^\d{10}$/.test(cel10)) return [];
  return (await pdb.q(`${FILA} WHERE ${diezSql('n.celular')}=$1 OR ${diezSql('n.telefono')}=$1
    OR EXISTS (SELECT 1 FROM prospeccion.envios v WHERE v.negocio_id=n.id AND v.canal='whatsapp' AND ${diezSql('v.destino')}=$1) ORDER BY n.id`, [cel10])).rows;
}
/** ¿Se atiende a este negocio en este número? cel = 10 dígitos de quien escribe, que es también a donde se contesta. */
export const prendido = (v, f, cel) => Boolean(f.prueba ? v.ver_prueba && f.asignado_a === CUENTA_PRUEBA && cel === SEBASTIAN : v.ver_carrusel);
/** Qué le falta para poder recibirlo, o null. */
export function falta(f) {
  const x = candado(f, f.mes_pub);
  return x?.startsWith('es de TimeWins') ? 'es un negocio de TimeWins y este WhatsApp es el de Intiviso' : x;
}
const yaLoTiene = (f) => Array.isArray(f.wa_carrusel) && f.wa_carrusel.length > 0;
const CLIENTE = { pagado: 'ya es cliente', baja: 'canceló su plan', liga_enviada: 'ya tiene su liga para pagar' };
/** Los clientes, los del anuncio y a quien ya le llegó siguen por donde iban. El de prueba se puede repetir. */
const leToca = (f) => f.prueba || (!f.anuncio_en && !CLIENTE[f.pago_estado] && !yaLoTiene(f));

const guardar = async (id, de, texto, externo) => (await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id`, [id, de, texto, externo])).rows.length > 0;

/** El mismo mensaje puede llegar dos veces: se avisa una. */
const vistos = new Set();
const nuevo = (id) => { if (!id || vistos.has(id)) return !id; if (vistos.size > 500) vistos.clear(); vistos.add(id); return true; };

/** m = leerEntrante(). → lo que contesta el webhook, o null si no es de aquí (sigue lo de siempre). avisar: a quien lleva el negocio. */
export async function alEscribir(m, { avisar, segundoPlano, ...deps }) {
  const v = await interruptores();
  if ((!v.ver_carrusel && !v.ver_prueba) || m.anuncio) return null;
  await migrar();
  const suyos = async () => { const x = (await candidatos(m.de)).filter((f) => prendido(v, f, m.de)), p = x.find((f) => f.prueba); return p ? [p] : x; };
  let todos = await suyos();
  if (!todos.length) return null;
  // Se quedó a medias en un reinicio: se suelta antes de ver qué pidió.
  if (await revisarAtorados({ avisar, ids: todos.map((f) => f.id) })) todos = await suyos();
  const filas = todos.filter(leToca), dijo = (f) => `💬 *${f.nombre}*: ${m.texto}`, pide = todos.some((f) => pideVer(m.texto, f.nombre));
  // Le está saliendo en este momento (tomar las portadas puede tardar): lo que escriba mientras le llega a quien lo lleva, no se pierde.
  const saliendo = todos.find((f) => f.wa_ver && !f.prueba);
  if (saliendo) {
    if (await guardar(saliendo.id, 'prospecto', m.texto, m.id)) segundoPlano(() => avisar(saliendo, [dijo(saliendo)]));
    return { atiende: true, saliendo: true };
  }
  if (!pide) {
    // A quien ya se le escribió antes, Ari le contesta como siempre. A los demás el mensaje también les sigue su camino: no todo el que saluda está en la llamada.
    const f = !todos.some((x) => x.wa_estado) && filas.find((x) => casi(m.texto, x.nombre));
    if (f && nuevo(m.id)) segundoPlano(() => avisar(f, [dijo(f), `No se le mandaron sus páginas, porque no escribió solo "${PALABRA}". Si estás en la llamada, pídele que escriba "${PALABRA}".`]));
    return null;
  }
  if (!filas.length) {
    // Cliente al que nunca se le escribió por aquí: nadie más se enteraría.
    const f = todos.find((x) => CLIENTE[x.pago_estado]);
    if (!f || todos.some((x) => x.wa_estado || x.anuncio_en)) return null;
    if (await guardar(f.id, 'prospecto', m.texto, m.id)) segundoPlano(() => avisar(f, [dijo(f), `No se le mandó nada: ${CLIENTE[f.pago_estado]}. Contéstale tú desde WhatsApp Business.`]));
    return { atiende: true, cliente: true };
  }
  const f = filas[0], motivo = falta(f);
  if (!(await guardar(f.id, 'prospecto', m.texto, m.id))) return { atiende: true, repetido: true };
  await pdb.actualizar(f.id, { ultimo_entrante: new Date() });
  if (todos.length > 1) {
    const texto = `⚠️ Escribieron "${PALABRA}" desde un WhatsApp que está en la ficha de ${todos.length} negocios: ${todos.map((x) => x.nombre).join(', ')}. No se sabe de cuál es, así que no se mandó nada. Si es de tu llamada, mándale tú su liga desde Negocios.`;
    segundoPlano(async () => { for (const x of new Map([...todos].reverse().map((y) => [y.operadora || '', y])).values()) await avisar(x, [texto]); });
  } else if (motivo) segundoPlano(() => avisar(f, [dijo(f), `⚠️ No se le mandaron sus páginas. Motivo: ${motivo}.${f.baja ? '' : ` Cuando quede, pídele que escriba "${PALABRA}" otra vez.`}`]));
  else segundoPlano(() => mandar(f, m, { avisar, segundoPlano, ...deps }));
  return { atiende: true, ver: true };
}

/** "ver" desde un número que no está en ninguna ficha: no se contesta, porque no se sabe de quién es. Le llega a Sebastián, una vez por hora y número. */
const dichos = new Map();
export async function desconocido(m, { decir = aSebastian } = {}) {
  if (m.anuncio || !pideVer(m.texto) || !(await interruptores()).ver_carrusel || (await candidatos(m.de)).length) return null;
  if (Date.now() - (dichos.get(m.de) || 0) < 3600e3) return null;
  dichos.set(m.de, Date.now());
  await decir(`Alguien escribió "${PALABRA}" desde el ${m.de}, que no está en la ficha de ningún negocio. No se le contestó. Si es de una llamada, hay que mandarle su liga desde Negocios.`);
  return null;
}
async function aSebastian(texto) {
  const { chatsDe } = await import('./reporte_diario.js'), T = await import('./telegram_revision.js');
  if (!T.revisionActivo()) return console.log('[ver] (bot apagado)', texto);
  for (const chat of new Set((await chatsDe(SEBASTIAN)).map(Number))) await T.tgRevision('sendMessage', { chat_id: chat, text: texto }).catch((e) => console.error('[ver] aviso', e.message));
}

/* ---------------- Mandarlo ---------------- */

/** Cuándo se pregunta si llegó (ms). */
export const ESPERAS = [20000, 60000];
async function mandar(n, m, { avisar, segundoPlano, enviar = ycloud, portada }) {
  const tanda = portadasDe(n), aMano = 'Mándale tú su liga desde Negocios.';
  // Se aparta antes de mandar: si escribe dos veces seguidas, sale uno solo.
  const en = (await pdb.q(`UPDATE prospeccion.negocios SET wa_carrusel=$2, wa_ver=jsonb_build_object('en', clock_timestamp()) WHERE id=$1 AND ((wa_carrusel IS NULL AND wa_ver IS NULL) OR prueba) RETURNING wa_ver->>'en' AS en`, [n.id, JSON.stringify(tanda.map((o) => o.i))])).rows[0]?.en;
  if (!en) return null;
  const soltar = () => pdb.q(`UPDATE prospeccion.negocios SET wa_carrusel=NULL, wa_ver=NULL WHERE id=$1 AND wa_ver->>'en'=$2`, [n.id, en]);
  const imagenes = await portadasGuardadas(n, tanda, portada ? { portada } : {}).catch((e) => { console.error('[ver] portadas', n.folio, e.message); return []; });
  if (imagenes.length !== tanda.length || imagenes.some((x) => !/^https:\/\//.test(x || ''))) {
    await soltar();
    return avisar(n, [`⚠️ *${n.nombre}* escribió "${PALABRA}", pero no se pudieron tomar las portadas de sus páginas. ${aMano}`]);
  }
  const { codigo } = await conLigaUnica(n, { liga: `https://${DOMINIOS()[0]}/p/${n.folio}` }, { canal: 'whatsapp' });
  const destino = `52${m.de}`, texto = textoVer(n, tanda.length), detalle = { carrusel: PALABRA, tarjetas: tanda.map((o) => o.i), mensaje: texto, codigo };
  const cuerpo = cuerpoVer(destino, texto, tanda.map((o, k) => ({ numero: k + 1, imagen: imagenes[k], liga: `https://${DOMINIOS()[0]}/p/${n.folio}/${codigo ? `${codigo}/` : ''}${o.i}` })));
  // Mientras se tomaban las portadas, quien está en la llamada pudo mandarle su liga a mano: no le llegan las dos cosas.
  const aManoYa = (await pdb.q(`SELECT 1 FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp' AND creado > $2::timestamptz
    UNION ALL SELECT 1 FROM prospeccion.wa_mensajes WHERE negocio_id=$1 AND de IN ('plantilla','operadora') AND creado > $2::timestamptz AND texto LIKE $3 LIMIT 1`, [n.id, en, `%/p/${n.folio}%`])).rows.length;
  if (aManoYa && !n.prueba) { await soltar(); return avisar(n, [`Ya le mandaste su liga a *${n.nombre}*, así que el carrusel no salió.`]); }
  // Desde aquí, si el servidor se reinicia, ya no se sabe si salió. Si revisarAtorados() lo soltó antes, no se manda.
  if (!(await pdb.q(`UPDATE prospeccion.negocios SET wa_ver=wa_ver || '{"enviando":true}' WHERE id=$1 AND wa_ver->>'en'=$2 RETURNING id`, [n.id, en])).rows.length) return null;
  let r;
  try { r = await enviar(cuerpo); } catch (e) {
    console.error('[ver] envío', n.folio, e.message);
    // Un rechazo (4xx) es seguro que no salió: puede pedirlo otra vez. Sin respuesta no se sabe: no se repite solo.
    if (/^YCloud 4\d\d/.test(e.message)) { await soltar(); return avisar(n, [`⚠️ *${n.nombre}* escribió "${PALABRA}", pero WhatsApp no aceptó el mensaje con sus páginas. ${aMano}`]); }
    await dudoso(n, destino, { ...detalle, error: e.message.slice(0, 300) });
    return avisar(n, [textoDudoso(n)]);
  }
  console.log(`[ver] ${n.folio} ${n.nombre}: le salieron sus ${tanda.length} páginas`);
  // Ya salió: si algo de esto falla queda en el registro, pero no se manda otra vez.
  await anotar(n, { destino, texto, detalle: { ...detalle, error: null, entrega: null, ycloud_id: r?.id || null, enviado: new Date().toISOString() } }).catch((e) => console.error('[ver] anotar', n.folio, e.message));
  await avisar(n, [`✅ *${n.nombre}* escribió "${PALABRA}" y ya le salieron sus ${tanda.length} páginas. Al elegir una ve sus 30 publicaciones.`, 'Desde aquí le contestas tú por WhatsApp Business. Lo que escriba te llega también aquí.']);
  if (r?.id) segundoPlano(() => comprobar(n, r.id, avisar));
}

const textoDudoso = (n) => `⚠️ *${n.nombre}* escribió "${PALABRA}" y no se sabe si le llegaron sus páginas. Pregúntale en la llamada y, si no están, mándale tú su liga desde Negocios.`;
/** Pudo haber salido: no se repite solo y desde ahí lo lleva una persona. */
async function dudoso(n, destino, detalle) {
  await anotarEnvio(n, destino, 'error', detalle);
  await pdb.actualizar(n.id, { wa_ver: null, wa_humano: true, wa_humano_motivo: PALABRA });
}

/** Lo que tarda como mucho: portadas (90 s cada una, todas a la vez) y envío (30 s). Pasado esto, es que el servidor se reinició a la mitad. */
const ATORADO = '5 minutes';
/** Los que se quedaron a medias: si aún no se mandaba, se sueltan y lo pueden pedir otra vez; si ya se mandaba, no se sabe. → cuántos. Corre cada minuto (mes/index.js). */
export async function revisarAtorados({ avisar, ids = null, plazo = ATORADO } = {}) {
  await migrar();
  const l = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE wa_ver IS NOT NULL AND (wa_ver->>'en')::timestamptz < now() - $1::interval AND ($2::int[] IS NULL OR id = ANY($2::int[]))`, [plazo, ids])).rows;
  let k = 0;
  for (const n of l) {
    const salio = Boolean(n.wa_ver.enviando);
    if (!(await pdb.q(`UPDATE prospeccion.negocios SET wa_ver=NULL${salio ? '' : ', wa_carrusel=NULL'} WHERE id=$1 AND wa_ver=$2::jsonb RETURNING id`, [n.id, JSON.stringify(n.wa_ver)])).rows.length) continue;
    k++; console.error('[ver] a medias', n.folio, salio ? 'no se sabe si salió' : 'no salió');
    if (salio) await dudoso(n, null, { carrusel: PALABRA, error: 'el servidor se reinició al mandarlo' });
    await avisar(n, [salio ? textoDudoso(n) : `⚠️ *${n.nombre}* escribió "${PALABRA}", pero se interrumpió antes de mandarle sus páginas. No le llegó nada. Pídele que escriba "${PALABRA}" otra vez o mándale tú su liga desde Negocios.`]);
  }
  return k;
}

/** YCloud acepta el mensaje y a veces falla después: se pregunta dos veces y, si no llegó, lo sabe quien está en la llamada. */
async function comprobar(n, id, avisar) {
  const S = await import('./sin_whatsapp.js');
  for (const ms of ESPERAS) {
    await new Promise((ok) => setTimeout(ok, ms).unref?.());
    const x = await S.estadoMensaje(id).catch(() => null), e = String(x?.status || '').toLowerCase();
    const queda = (d) => pdb.q(`UPDATE prospeccion.envios SET detalle=detalle || $2::jsonb WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0`, [n.id, JSON.stringify(d)]);
    if (['delivered', 'read'].includes(e)) return queda({ entrega: e });
    if (e !== 'failed') continue;
    console.error('[ver] no se entregó', n.folio, S.codigoDe(x));
    await queda({ entrega: 'failed', codigo: S.codigoDe(x), error: 'WhatsApp no lo entregó' });
    return avisar(n, [`⚠️ A *${n.nombre}* no le llegaron sus páginas: WhatsApp no las entregó. Mándale tú su liga desde Negocios.`]);
  }
  return avisar(n, [`⚠️ WhatsApp todavía no confirma que a *${n.nombre}* le llegaron sus páginas. Pregúntale en la llamada y, si no están, mándale tú su liga desde Negocios.`]);
}

const anotarEnvio = (n, destino, estado, detalle) => pdb.q(`INSERT INTO prospeccion.envios AS v (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,$3,$4)
    ON CONFLICT (negocio_id, canal, paso) DO UPDATE SET estado=CASE WHEN v.estado='manual' THEN 'manual' ELSE EXCLUDED.estado END, destino=coalesce(EXCLUDED.destino, v.destino), detalle=v.detalle || EXCLUDED.detalle`, [n.id, destino, estado, JSON.stringify(detalle)]);

/** Queda como los demás negocios a los que ya se les escribió: en Negocios pasa a Interesados y ya no se le manda un primer mensaje. */
async function anotar(n, { destino, texto, detalle }) {
  await guardar(n.id, 'plantilla', texto, detalle.ycloud_id);
  await anotarEnvio(n, destino, 'enviado', detalle);
  // "Al elegir la que más les guste, ven enseguida sus 30 publicaciones": eso lo hace el recorrido de una sola liga (recorrido.js).
  const R = await import('./recorrido.js');
  if (!R.enRecorrido(n)) await R.anotar(n, { pedido_en: new Date().toISOString(), pedido_por: PALABRA });
  await pdb.q(`UPDATE prospeccion.meses SET enviado_en=coalesce(enviado_en, now()), enviado_por=coalesce(enviado_por, $2) WHERE id=$1`, [n.mes_pub.id, PALABRA]);
  await pdb.actualizar(n.id, { wa_texto: texto, revision_estado: 'whatsapp_enviado', estado: 'contactado', wa_ver: null, wa_humano: true, wa_humano_motivo: PALABRA,
    ...(n.operadora ? {} : { operadora: (await import('./operadora.js')).CORREO_OPERADORA() }) });
  if (!n.prueba) import('./ghl_embudo.js').then((g) => g.sincronizarUno(n.id)).catch(() => {});
}

/* ---------------- Para quien va a llamar ---------------- */

/** Para el guion (mes/ofertas_confirmar.js). null con el interruptor apagado, o si a este negocio "ver" no le va a servir (cliente, WhatsApp de dos negocios,
 *  un envío que no se sabe si llegó): el guion es el de siempre, con la liga a mano. De paso deja tomadas sus portadas, para que en la llamada no se esperen. */
export async function paraLlamar(id, { segundoPlano = (f) => f().catch((e) => console.error('[ver] preparar', e.message)), ...deps } = {}) {
  if (!(await interruptores()).ver_carrusel) return null;
  await migrar();
  const f = (await pdb.q(`${FILA} WHERE n.id=$1`, [id])).rows[0];
  if (!f) return null;
  const ya = yaLoTiene(f) && !f.wa_ver && !f.wa_error, cel = [f.celular, f.telefono].map((x) => String(x || '').replace(/\D/g, '').slice(-10)).find((x) => x.length === 10);
  if (!ya && ((!leToca(f) && !f.wa_ver) || !cel || (await candidatos(cel)).filter((y) => !y.prueba).length > 1)) return null;
  const x = ya ? null : falta(f);
  if (!ya && !x) segundoPlano(() => portadasGuardadas(f, portadasDe(f), deps));
  return { falta: x, ya, numero: numeroParaDecir() };
}
