// "Escribe ver" (28-dic-2026, Sebastián por voz: "que Carrusel se envíe como respuesta automática"; la palabra pasó de "hola" a "quiero" y quedó
// en "ver": "¿la gente no se sentirá condicionada con la palabra quiero?"). Con la llamada en curso:
//   1. La operadora le pide al negocio que escriba "ver" al WhatsApp de Intiviso. Ella no manda nada.
//   2. Le llega un carrusel con las portadas de sus propias páginas (de 4 a 6), una sola vez. Al elegir una ve sus 30 publicaciones.
//   3. Enseguida, un mensaje corto con un botón a sus 30 publicaciones en su calendario (30-dic-2026, Sebastián por voz: "quisiera que también
//      aparecieran el enlace para ver las publicaciones en el calendario"). Va aparte porque una tarjeta más, al final del carrusel, casi no se ve.
//   4. Si WhatsApp no entrega el carrusel, sale otra vez solo; si tampoco, le llega un mensaje sin imágenes con un botón a sus páginas (31-dic-2026:
//      en la prueba de Sebastián YCloud lo aceptó y WhatsApp lo dio por fallido con 131000, "algo salió mal"; "las cosas deben llegar, ¿no?").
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
import { BOTON_VER, candado, migrarCarrusel, nombreCorto, pideBaja, portadasDe, portadasGuardadas } from './carrusel.js';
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

const plano = (t) => String(t || '').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const AQUI = 'nombredelnegocio'; // donde decía el nombre del negocio
const HOLA = 'hol+a+s?|holi+s?|buen(?:os|as)?(?: (?:dias?|tardes?|noches?))?';
const SALUDO = new RegExp(`^(?:${HOLA}|que tal|como estan?|si|claro(?: que si)?|ok(?:ay|ey)?|listo|bueno|orale|perfecto|(?:muchas )?gracias|yesi(?:ca)?|jessica|giancarlo|senor(?:it)?a?|joven|(?:la )?palabra|aqui esta|disculpe|(?:(?:soy|somos)(?: [a-z]+){0,3} (?:del? )?)?${AQUI})\\b ?`);
const DESPEDIDA = new RegExp(` ?\\b(?:(?:por|x) ?fa(?:vor|s|)|xfa(?:s|vor|)|porfis|pl[iea]?[sz]|si es tan amable|bendiciones|ok|yesi(?:ca)?|${AQUI}|${HOLA}|(?:muchas |mil )?(?:gracias|grax))$`);
const COSAS = '(?:tod[oa]s?|portadas?|paginas?|publicaciones|propuestas?|opciones)(?: web)?', DE_QUIEN = '(?:las?|los|mis?|sus?|nuestr[ao]s)';
const PIDE = new RegExp(`^(?:(?:quiero|queremos|quisiera|quisieramos|(?:me|nos) gustaria) )?(?:(?:v+e+r+|ber)(?: ver)?|verl[ao]s?)(?: (?:${DE_QUIEN} )?${COSAS}(?: y (?:${DE_QUIEN} )?${COSAS})?)?$`);
/** Sin saludos, cortesías ni el nombre del negocio. */
function nucleo(texto, negocio) {
  let t = plano(String(texto).replace(/^\s*(?:(?:s[ií]|ok)[\s,]+)?(?:va|sale)\s*[,.!\n]/i, '')); // "Va, ver" sí; "va ver" es otra cosa
  const n = plano(negocio);
  if (n.length > 2) t = ` ${t} `.split(` ${n} `).join(` ${AQUI} `).trim();
  for (let a = null; a !== t;) { a = t; t = t.replace(SALUDO, '').replace(DESPEDIDA, '').trim(); }
  return t;
}
/** ¿El mensaje es la palabra? Mayúsculas, acentos, signos y emojis no importan. "a ver" y "no ver" nunca, aunque el negocio se llame "Vamos A". */
export const pideVer = (texto, negocio = '') => String(texto || '').length <= 80 && !/\b(?:a|no|deja|dejame) ver\b/.test(plano(texto)) && (PIDE.test(nucleo(texto, negocio)) || PIDE.test(nucleo(texto, '')));
/** Casi: solo saludó, usó la palabra dentro de otra cosa, la escribió mal o puso la de antes ("quiero"). No manda nada: se le avisa a quien lo lleva. */
export const casi = (texto, negocio = '') => {
  if (String(texto || '').length > 200) return false;
  const t = plano(texto), x = nucleo(texto, negocio);
  return Boolean(t) && t.length <= 160 && !pideVer(texto, negocio) && (!x || /\bver(?:l[ao]s?)?\b/.test(t) || /^(?:quiero|queremos|v e r|vet|vwr|bver|be r|v er|ve r)$/.test(x));
};

/* ---------------- Qué se le manda ---------------- */

/** El nombre dentro de *negritas*, sin signos que las rompan. */
const nombreSeguro = (n) => nombreCorto(n.nombre).replace(/[*_~`]|[\ud800-\udbff](?![\udc00-\udfff])/g, '');
/** Va en cuanto lo pide: ya habló con la operadora, así que no se presenta, no vende ni pone precios. Texto de Sebastián, 29-dic-2026: no cambiarlo sin él. */
export const textoVer = (n, k) => `¡Gracias, equipo de *${nombreSeguro(n)}*! Estas son las ${k} páginas web que les hicimos, con su propio contenido. Pueden tocar cada una para verla. Al elegir la que más les guste, ven enseguida sus 30 publicaciones gratuitas para Facebook e Instagram.\n\nDígannos qué les parecen. Si quieren cambiar algo, lo ajustamos.\n\nEquipo de Intiviso`;

/** El carrusel como mensaje libre (docs de YCloud, "interactive carousel": de 2 a 10 tarjetas, texto de 160 y botón de 20). tarjetas: [{ numero, liga, imagen }] */
export const cuerpoVer = (destino, texto, tarjetas) => ({ from: `+${FROM()}`, to: `+${String(destino).replace(/\D/g, '')}`, type: 'interactive', interactive: { type: 'carousel', body: { text: texto.slice(0, 1024) },
  action: { cards: tarjetas.map((t, i) => ({ card_index: i, type: 'cta_url', header: { type: 'image', image: { link: t.imagen } }, body: { text: `Opción ${t.numero} de página web` },
    action: { name: 'cta_url', parameters: { display_text: BOTON_VER, url: t.liga } } })) } } });

/** Cuando el carrusel no se entrega ni a la segunda: el mismo texto, con un solo botón a la página que las junta. Sin imágenes. */
export const BOTON_PAGINAS = 'Ver páginas web';
export const textoPaginas = (n, k) => textoVer(n, k).replace('Pueden tocar cada una para verla.', 'Pueden tocar el botón para verlas.');

/** El segundo mensaje: sus publicaciones. Su botón abre el calendario que ve el negocio, por número y con "Elegir mi página" al final. */
export const TEXTO_PUBLICACIONES = 'Y aquí está el calendario con sus 30 publicaciones gratuitas para Facebook e Instagram. Pueden tocar el botón para verlas.';
export const BOTON_PUBLICACIONES = 'Ver publicaciones';
/** El mismo, cuando WhatsApp todavía no confirma las portadas: se entiende aunque sea lo primero, o lo único, que ve. */
export const textoPublicacionesSolo = (n) => `¡Gracias, equipo de *${nombreSeguro(n)}*! Aquí está el calendario con sus 30 publicaciones gratuitas para Facebook e Instagram. Pueden tocar el botón para verlas. También les mandamos las páginas web que les hicimos.`;
/** Botón con enlace en un mensaje libre (docs de YCloud y de Meta, "cta_url": texto de 1,024 y botón de 20). */
const cuerpoBoton = (destino, texto, boton, liga) => ({ from: `+${FROM()}`, to: `+${String(destino).replace(/\D/g, '')}`, type: 'interactive', interactive: { type: 'cta_url', body: { text: texto.slice(0, 1024) },
  action: { name: 'cta_url', parameters: { display_text: boton, url: liga } } } });
export const cuerpoPublicaciones = (destino, liga, texto = TEXTO_PUBLICACIONES) => cuerpoBoton(destino, texto, BOTON_PUBLICACIONES, liga);
export const cuerpoPaginas = (destino, texto, liga) => cuerpoBoton(destino, texto, BOTON_PAGINAS, liga);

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
    (SELECT v.detalle->>'entrega' FROM prospeccion.envios v WHERE v.negocio_id=n.id AND v.canal='whatsapp' AND v.paso=0) AS wa_entrega
  FROM prospeccion.negocios n`;
const diezSql = (col) => `right(regexp_replace(coalesce(${col},''), '\\D', '', 'g'), 10)`;
/** Los negocios que tienen ese número, en su ficha o porque ya se les escribió ahí. */
export async function candidatos(cel10) {
  if (!/^\d{10}$/.test(cel10)) return [];
  return (await pdb.q(`${FILA} WHERE ${pdb.SIN_AGENCIA('n')} AND (${diezSql('n.celular')}=$1 OR ${diezSql('n.telefono')}=$1
    OR EXISTS (SELECT 1 FROM prospeccion.envios v WHERE v.negocio_id=n.id AND v.canal='whatsapp' AND ${diezSql('v.destino')}=$1)) ORDER BY n.id`, [cel10])).rows;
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
    // El mensaje no dice "respondan BAJA", pero si la pide ya no le sale nada, ni lo que iba en camino.
    if (pideBaja(m.texto)) {
      await guardar(saliendo.id, 'prospecto', m.texto, m.id);
      await pdb.q(`UPDATE prospeccion.negocios SET baja=true, wa_carrusel=CASE WHEN wa_ver ? 'enviando' THEN wa_carrusel END, wa_ver=CASE WHEN wa_ver ? 'enviando' THEN wa_ver END WHERE id=$1`, [saliendo.id]);
      segundoPlano(() => avisar(saliendo, [`🚫 *${saliendo.nombre}* pidió la baja. Ya no le sale ningún mensaje; no le escribas otra vez.`]));
      return { atiende: true, baja: true };
    }
    if (await guardar(saliendo.id, 'prospecto', m.texto, m.id)) segundoPlano(() => avisar(saliendo, [dijo(saliendo)]));
    return { atiende: true, saliendo: true };
  }
  // Un aviso a cada quien que lleve alguno (avisos_quien.js reparte por asignado_a).
  const varios = todos.length > 1, aTodos = (texto) => segundoPlano(async () => { for (const x of new Map([...todos].reverse().map((y) => [String(y.asignado_a || '').toLowerCase(), y])).values()) await avisar(x, [texto]); });
  const deVarios = `Ese WhatsApp está en la ficha de ${todos.length} negocios: ${todos.map((x) => x.nombre).join(', ')}. No se sabe de cuál es, así que ahí "${PALABRA}" no manda nada. Si es de tu llamada, mándale tú su liga desde Negocios.`;
  if (!pide) {
    // A quien ya se le escribió antes, Ari le contesta como siempre. A los demás el mensaje también les sigue su camino: no todo el que saluda está en la llamada.
    const f = !todos.some((x) => x.wa_estado) && filas.find((x) => casi(m.texto, x.nombre));
    if (f && nuevo(m.id)) varios ? aTodos(`💬 Escribieron: ${m.texto}\n\n${deVarios}`) : segundoPlano(() => avisar(f, [dijo(f), `No se le mandaron sus páginas, porque no escribió solo "${PALABRA}". Si estás en la llamada, pídele que escriba "${PALABRA}".`]));
    return null;
  }
  if (varios && !todos.every((x) => yaLoTiene(x) || x.anuncio_en)) {
    if (await guardar(todos[0].id, 'prospecto', m.texto, m.id)) aTodos(`⚠️ Escribieron "${PALABRA}". ${deVarios}`);
    return { atiende: true, varios: true };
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
  if (motivo) segundoPlano(() => avisar(f, [dijo(f), `⚠️ No se le mandaron sus páginas. Motivo: ${motivo}.${f.baja ? '' : ` Cuando quede, pídele que escriba "${PALABRA}" otra vez.`}`]));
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

/** Cuándo se pregunta si llegó (ms). En la última se avisa que no se confirma. */
export const ESPERAS = [20000, 60000];
/** Y después, por si falla tarde: el 31-dic-2026 WhatsApp avisó entre 80 segundos y 3 minutos y medio después. */
export const TARDE = { cada: 10000, veces: 12 };
/** Lo que se supo del mensaje anterior (aquí, carrusel_medicion.js y que_vio.js): el que sale empieza sin nada de eso. */
const DE_CERO = { error: null, motivo: null, entrega: null, sin_confirmar: null, sin_atender: null, medida: null, no_llego: null, recibido: null, preguntado: null, leido: null, sin_lectura: null, publicaciones_de: null, publicaciones_id: null, publicaciones_en: null, reenvio: null, reenvio_en: null };
const armar = (n, destino, texto, tanda, imagenes, codigo) => cuerpoVer(destino, texto, tanda.map((o, k) => ({ numero: k + 1, imagen: imagenes[k], liga: `https://${DOMINIOS()[0]}/p/${n.folio}/${codigo ? `${codigo}/` : ''}${o.i}` })));
async function mandar(n, m, { avisar, segundoPlano, enviar = ycloud, portada }) {
  const tanda = portadasDe(n), destino = `52${m.de}`, aMano = 'Mándale tú su liga desde Negocios.';
  // Se aparta antes de mandar: si escribe dos veces seguidas, sale uno solo.
  const en = (await pdb.q(`UPDATE prospeccion.negocios SET wa_carrusel=$2, wa_ver=jsonb_build_object('en', clock_timestamp(), 'destino', $3::text) WHERE id=$1 AND ((wa_carrusel IS NULL AND wa_ver IS NULL) OR prueba) RETURNING wa_ver->>'en' AS en`, [n.id, JSON.stringify(tanda.map((o) => o.i)), destino])).rows[0]?.en;
  if (!en) return null;
  const soltar = () => pdb.q(`UPDATE prospeccion.negocios SET wa_carrusel=NULL, wa_ver=NULL WHERE id=$1 AND wa_ver->>'en'=$2`, [n.id, en]);
  const imagenes = await portadasGuardadas(n, tanda, portada ? { portada } : {}).catch((e) => { console.error('[ver] portadas', n.folio, e.message); return []; });
  if (imagenes.length !== tanda.length || imagenes.some((x) => !/^https:\/\//.test(x || ''))) {
    await soltar();
    return avisar(n, [`⚠️ *${n.nombre}* escribió "${PALABRA}", pero no se pudieron tomar las portadas de sus páginas. ${aMano}`]);
  }
  const { codigo } = await conLigaUnica(n, { liga: `https://${DOMINIOS()[0]}/p/${n.folio}` }, { canal: 'whatsapp' });
  const texto = textoVer(n, tanda.length), detalle = { carrusel: PALABRA, tarjetas: tanda.map((o) => o.i), mensaje: texto, codigo, codigo_liga: codigo }; // si falla, `codigo` pasa a ser el del error
  const cuerpo = armar(n, destino, texto, tanda, imagenes, codigo);
  // Mientras se tomaban las portadas, quien está en la llamada pudo mandarle su liga a mano: no le llegan las dos cosas.
  const aManoYa = (await pdb.q(`SELECT 1 FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp' AND creado > $2::timestamptz
    UNION ALL SELECT 1 FROM prospeccion.wa_mensajes WHERE negocio_id=$1 AND de IN ('plantilla','operadora') AND creado > $2::timestamptz AND texto LIKE $3 LIMIT 1`, [n.id, en, `%/p/${n.folio}%`])).rows.length;
  if (aManoYa && !n.prueba) { await soltar(); return avisar(n, [`Ya le mandaste su liga a *${n.nombre}*, así que el carrusel no salió.`]); }
  if (!(await prendidoAhora(n))) { await soltar(); return avisar(n, [`*${n.nombre}* escribió "${PALABRA}", pero el envío se apagó antes de que salieran sus páginas. ${aMano}`]); }
  // Desde aquí, si el servidor se reinicia, ya no se sabe si salió. Si revisarAtorados() lo soltó antes, no se manda.
  if (!(await pdb.q(`UPDATE prospeccion.negocios SET wa_ver=wa_ver || '{"enviando":true}' WHERE id=$1 AND wa_ver->>'en'=$2 AND NOT baja RETURNING id`, [n.id, en])).rows.length) return null;
  let r;
  try { r = await enviar(cuerpo); } catch (e) {
    console.error('[ver] envío', n.folio, e.message);
    // Un rechazo (4xx) es seguro que no salió: puede pedirlo otra vez. Sin respuesta no se sabe: no se repite solo.
    if (/^YCloud 4\d\d/.test(e.message)) { await soltar(); return avisar(n, [`⚠️ *${n.nombre}* escribió "${PALABRA}", pero WhatsApp no aceptó el mensaje con sus páginas. ${aMano}`]); }
    return (await dudoso(n, en, destino, { ...detalle, error: e.message.slice(0, 300) })) ? avisar(n, [textoDudoso(n)]) : null;
  }
  console.log(`[ver] ${n.folio} ${n.nombre}: le salieron sus ${tanda.length} páginas`);
  // Ya salió: si algo de esto falla queda en el registro, pero no se manda otra vez.
  const quedo = await anotar(n, { destino, texto, en, detalle: { ...detalle, ...DE_CERO, publicaciones: null, ycloud_id: r?.id || null, enviado: new Date().toISOString() } }).then(() => true, (e) => console.error('[ver] anotar', n.folio, e.message));
  await avisar(n, [`✅ *${n.nombre}* escribió "${PALABRA}" y ya le salieron sus ${tanda.length} páginas. En unos segundos le sale también el enlace a sus 30 publicaciones.`, 'Desde aquí le contestas tú por WhatsApp Business. Lo que escriba te llega también aquí.']);
  const sigue = { avisar, segundoPlano, enviar, portada };
  if (r?.id) segundoPlano(() => comprobar(n, r.id, sigue));
  if (!r?.id || !quedo) {
    // No hay con qué seguirlo: se da por perdido, para que la pasada de cada minuto no lo mande ni lo avise otra vez.
    await pdb.q(`UPDATE prospeccion.envios SET detalle=detalle || '{"publicaciones":"error"}' WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0 AND detalle->>'carrusel'=$2`, [n.id, PALABRA]).catch((e) => console.error('[ver] enlace', n.folio, e.message));
    return avisar(n, [sinEnlace(n)]);
  }
  segundoPlano(() => mandarPublicaciones(n, r.id, destino, sigue));
}

/* ---------------- Sus publicaciones, después de las portadas ---------------- */

/** Las portadas pesan más y tardan más en llegar: el enlace espera a que WhatsApp las entregue, y si no lo confirma sale de todos modos. */
export const TURNO = { cada: 3000, veces: 7 };
const sinEnlace = (n) => `⚠️ A *${n.nombre}* no le salió el enlace a sus publicaciones. Las ve al elegir una de sus páginas; si las quiere ver antes, mándale tú su liga desde Negocios.`;
const quizaEnlace = (n) => `⚠️ No se sabe si a *${n.nombre}* le llegó el enlace a sus publicaciones. Pregúntale en la llamada; si no lo ve, al elegir una de sus páginas le salen.`;
/** Una sola vez por carrusel (id = el suyo en YCloud): se aparta antes de mandar, en envios.detalle.publicaciones. Si algo falla no toca el carrusel, que ya le llegó. */
async function mandarPublicaciones(n, id, destino, { avisar, enviar = ycloud, turno = TURNO, ...deps }) {
  const { estadoMensaje } = await import('./sin_whatsapp.js');
  let llegaron = false;
  for (let i = 0; i < turno.veces; i++) {
    const e = String((await estadoMensaje(id).catch(() => null))?.status || '').toLowerCase();
    if (e === 'failed') return mirar(n, id, { avisar, enviar, ...deps }); // sus páginas salen otra vez, y este mensaje va después de ellas
    if ((llegaron = ['delivered', 'read'].includes(e))) break;
    await new Promise((ok) => setTimeout(ok, turno.cada));
  }
  // publicaciones_de: el carrusel con el que salió. ycloud_id cambia si las portadas salen otra vez.
  const queda = (que, antes) => pdb.q(`UPDATE prospeccion.envios v SET detalle=v.detalle || jsonb_build_object('publicaciones', $3::text, 'publicaciones_de', $2::text) FROM prospeccion.negocios n WHERE n.id=v.negocio_id AND NOT n.baja AND v.negocio_id=$1 AND v.canal='whatsapp' AND v.paso=0
    AND CASE WHEN $4::text IS NULL THEN v.detalle->>'ycloud_id' ELSE v.detalle->>'publicaciones_de' END = $2 AND v.detalle->>'publicaciones' IS NOT DISTINCT FROM $4 RETURNING v.id`, [n.id, id, que, antes]).then((r) => r.rows.length > 0);
  if (!(await vigente(n, id))) {
    // Lo apagaron entre las portadas y esto: a quien lo lleva ya se le había dicho que salía.
    if (!(await prendidoAhora(n)) && await esElDeAhora(n, id) && await queda('error', null)) await avisarEnlace(n, sinEnlace(n), avisar);
    return;
  }
  if (!(await queda('enviando', null))) return;
  /** → su número en YCloud, o null si no salió o no se sabe (ya se avisó). */
  const sale = async () => {
    try {
      // completo: a la vista del negocio y las 30. Si mientras tanto dejaron de verse, no sale un enlace vacío.
      const mes = await (await import('./recorrido.js')).mesDelNegocio(n);
      if (!mes?.completo) throw new Error('sus 30 publicaciones no están a la vista');
      const texto = llegaron ? TEXTO_PUBLICACIONES : textoPublicacionesSolo(n), r = await enviar(cuerpoPublicaciones(destino, mes.liga, texto));
      console.log(`[ver] ${n.folio} ${n.nombre}: le salió el enlace a sus publicaciones${llegaron ? '' : ', con las portadas sin confirmar'}`);
      await guardar(n.id, 'plantilla', `${texto}\n${mes.liga}`, r?.id || null).catch((e) => console.error('[ver] anotar enlace', n.folio, e.message));
      await queda('enviado', 'enviando');
      if (r?.id) await pdb.q(`UPDATE prospeccion.envios SET detalle=detalle || jsonb_build_object('publicaciones_id', $3::text, 'publicaciones_en', now()) WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0 AND detalle->>'publicaciones_de'=$2`, [n.id, id, r.id]).catch((e) => console.error('[ver] anotar enlace', n.folio, e.message));
      return r?.id || null;
    } catch (e) {
      console.error('[ver] enlace a publicaciones', n.folio, e.message);
      await queda('error', 'enviando');
      // YCloud no contestó o falló de su lado (5xx): pudo haber salido.
      await avisarEnlace(n, /^YCloud 4\d\d|a la vista/.test(e.message) ? sinEnlace(n) : quizaEnlace(n), avisar);
      return null;
    }
  };
  // YCloud lo acepta y a veces falla después: sale otra vez, una, y si tampoco se avisa.
  const seguir = async (yid, repite) => {
    const x = yid && await fallo(yid);
    if (x) await enlaceVisto(n, yid);
    if (!x?.fallo) return;
    console.error('[ver] el enlace no se entregó', n.folio, x.codigo, x.motivo || '');
    if (repite && !NO_REPETIR.includes(x.codigo) && await vigente(n, id) && await queda('enviando', 'enviado')) return seguir(await sale(), false);
    if (await queda('error', 'enviado')) await avisarEnlace(n, sinEnlace(n), avisar);
  };
  const yid = await sale();
  (deps.segundoPlano || alFondo)(() => seguir(yid, true));
}
const alFondo = (f) => { f().catch((e) => console.error('[ver]', e.message)); };
const pausas = () => [...ESPERAS, ...Array(TARDE.veces).fill(TARDE.cada)];
/** Si ya le mandaron su liga a mano, ahí las ve: no hay nada que decirle a quien lo lleva. */
const avisarEnlace = async (n, texto, avisar) => { if (!(await yaNo(n))) await avisar(n, [texto]); };
/** Ya se sabe si llegó: la pasada de cada minuto deja de preguntar por él. */
const enlaceVisto = (n, yid) => pdb.q(`UPDATE prospeccion.envios SET detalle=detalle || '{"publicaciones_id":null}' WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0 AND detalle->>'publicaciones_id'=$2 RETURNING id`, [n.id, yid]).then((r) => r.rows.length > 0);
/** Pregunta por un mensaje hasta saber si llegó. → { fallo, codigo, motivo }, o null si no se supo. */
async function fallo(id) {
  const S = await import('./sin_whatsapp.js');
  for (const ms of pausas()) {
    await new Promise((ok) => setTimeout(ok, ms).unref?.());
    const x = await S.estadoMensaje(id).catch(() => null), e = String(x?.status || '').toLowerCase();
    if (e === 'failed') return { fallo: true, codigo: S.codigoDe(x), motivo: motivoDe(x) };
    if (['delivered', 'read'].includes(e)) return { fallo: false };
  }
  return null;
}
/** Un reinicio entre las portadas y el enlace: se manda en la pasada siguiente. Pasados 10 minutos ya no, para que no le llegue de la nada: lo sabe
 *  quien lo lleva, igual que si se cortó justo al mandarlo. → cuántos se retomaron. */
export async function revisarPublicaciones({ avisar, desde = '1 minute', ...deps } = {}) {
  await migrar();
  const perdidos = (await pdb.q(`WITH p AS (SELECT id, detalle->>'publicaciones' AS que FROM prospeccion.envios WHERE canal='whatsapp' AND paso=0 AND detalle->>'carrusel'=$1 AND detalle ? 'publicaciones' AND detalle->>'entrega' IS DISTINCT FROM 'failed'
      AND (detalle->>'enviado')::timestamptz > now() - interval '1 day' AND ((detalle->>'publicaciones' IS NULL AND (detalle->>'enviado')::timestamptz < now() - interval '10 minutes') OR (detalle->>'publicaciones'='enviando' AND (detalle->>'enviado')::timestamptz < now() - interval '15 minutes')) FOR UPDATE SKIP LOCKED)
    UPDATE prospeccion.envios v SET detalle=v.detalle || '{"publicaciones":"error"}' FROM p, prospeccion.negocios n WHERE v.id=p.id AND n.id=v.negocio_id RETURNING n.*, p.que`, [PALABRA])).rows;
  for (const n of perdidos) if (!n.baja) await avisarEnlace(n, n.que ? quizaEnlace(n) : sinEnlace(n), avisar).catch((e) => console.error('[ver] aviso', n.folio, e.message));
  // Un reinicio cortó la pregunta de si el enlace llegó: aquí ya no se repite, solo se avisa.
  const { estadoMensaje } = await import('./sin_whatsapp.js');
  for (const n of (await pdb.q(`SELECT n.*, v.detalle->>'publicaciones_id' AS enlace_id FROM prospeccion.envios v JOIN prospeccion.negocios n ON n.id=v.negocio_id WHERE v.canal='whatsapp' AND v.paso=0 AND v.detalle->>'carrusel'=$1 AND v.detalle->>'publicaciones'='enviado' AND v.detalle->>'publicaciones_id' IS NOT NULL
      AND (v.detalle->>'publicaciones_en')::timestamptz BETWEEN now() - interval '1 day' AND now() - interval '5 minutes' ORDER BY v.id DESC LIMIT 20`, [PALABRA])).rows) {
    const e = String((await estadoMensaje(n.enlace_id).catch(() => null))?.status || '').toLowerCase();
    if (['delivered', 'read'].includes(e)) await enlaceVisto(n, n.enlace_id);
    else if (e === 'failed' && await enlaceVisto(n, n.enlace_id)) {
      await pdb.q(`UPDATE prospeccion.envios SET detalle=detalle || '{"publicaciones":"error"}' WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0 AND detalle->>'publicaciones'='enviado'`, [n.id]);
      await avisarEnlace(n, sinEnlace(n), avisar).catch((err) => console.error('[ver] aviso', n.folio, err.message));
    }
  }
  const i = await interruptores(), l = (await pdb.q(`SELECT n.*, v.destino AS a_donde, v.detalle->>'ycloud_id' AS mensaje_id FROM prospeccion.envios v JOIN prospeccion.negocios n ON n.id=v.negocio_id WHERE v.canal='whatsapp' AND v.paso=0 AND v.detalle->>'carrusel'=$1 AND NOT n.baja
    AND v.detalle ? 'publicaciones' AND v.detalle->>'publicaciones' IS NULL AND v.detalle->>'ycloud_id' IS NOT NULL AND v.detalle->>'entrega' IS DISTINCT FROM 'failed' AND (v.detalle->>'enviado')::timestamptz > now() - interval '10 minutes' AND coalesce(v.detalle->>'reenvio_en', v.detalle->>'enviado')::timestamptz < now() - $2::interval ORDER BY v.id LIMIT 20`, [PALABRA, desde])).rows;
  for (const n of l) if (n.prueba ? i.ver_prueba : i.ver_carrusel) await mandarPublicaciones(n, n.mensaje_id, n.a_donde, { avisar, turno: { cada: 0, veces: 1 }, ...deps }).catch((e) => console.error('[ver] enlace', n.folio, e.message));
  return l.length;
}

const textoDudoso = (n) => `⚠️ *${n.nombre}* escribió "${PALABRA}" y no se sabe si le llegaron sus páginas. Pregúntale en la llamada y, si no están, mándale tú su liga desde Negocios.`;
/** Pudo haber salido: no se repite solo y desde ahí lo lleva una persona. Se suelta y se anota de un golpe, para que un corte no lo deje a la mitad. → si lo soltó este. */
const dudoso = async (n, en, destino, detalle) => (await pdb.q(`WITH s AS (UPDATE prospeccion.negocios SET wa_ver=NULL, wa_humano=true, wa_humano_motivo=$3 WHERE id=$1 AND wa_ver->>'en'=$2 RETURNING id)
  INSERT INTO prospeccion.envios AS v (negocio_id, canal, paso, destino, estado, detalle) SELECT id, 'whatsapp', 0, $4::text, 'error', $5::jsonb FROM s ${AL_REPETIR} RETURNING v.id`, [n.id, en, PALABRA, destino, JSON.stringify({ ...DE_CERO, ycloud_id: null, publicaciones: 'error', ...detalle })])).rows.length > 0;

/** Lo que tarda como mucho: portadas (90 s cada una, todas a la vez) y envío (30 s). Pasado esto, es que el servidor se reinició a la mitad. */
const ATORADO = '5 minutes';
/** Los que se quedaron a medias: si aún no se mandaba, se sueltan y lo pueden pedir otra vez; si ya se mandaba, no se sabe. → cuántos. Corre cada minuto (mes/index.js). */
export async function revisarAtorados({ avisar, ids = null, plazo = ATORADO } = {}) {
  await migrar();
  const l = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE wa_ver IS NOT NULL AND (wa_ver->>'en')::timestamptz < now() - $1::interval AND ($2::int[] IS NULL OR id = ANY($2::int[]))`, [plazo, ids])).rows;
  let k = 0;
  for (const n of l) {
    const salio = Boolean(n.wa_ver.enviando);
    const mio = salio ? await dudoso(n, n.wa_ver.en, n.wa_ver.destino, { carrusel: PALABRA, error: 'el servidor se reinició al mandarlo' })
      : (await pdb.q(`UPDATE prospeccion.negocios SET wa_ver=NULL, wa_carrusel=NULL WHERE id=$1 AND wa_ver->>'en'=$2 AND NOT wa_ver ? 'enviando' RETURNING id`, [n.id, n.wa_ver.en])).rows.length;
    if (!mio) continue;
    k++; console.error('[ver] a medias', n.folio, salio ? 'no se sabe si salió' : 'no salió');
    await avisar(n, [salio ? textoDudoso(n) : `⚠️ *${n.nombre}* escribió "${PALABRA}", pero se interrumpió antes de mandarle sus páginas. No le llegó nada. Pídele que escriba "${PALABRA}" otra vez o mándale tú su liga desde Negocios.`]).catch((e) => console.error('[ver] aviso', n.folio, e.message));
  }
  return k;
}

/** YCloud acepta el mensaje y a veces falla después: se le pregunta hasta saberlo. Pasado este rato sigue la pasada de cada minuto. */
async function comprobar(n, id, deps) {
  for (const [k, ms] of pausas().entries()) {
    await new Promise((ok) => setTimeout(ok, ms).unref?.());
    if (await mirar(n, id, { ...deps, ultima: k === ESPERAS.length - 1 })) return;
  }
}
/** Todo lo que dice WhatsApp de la falla: 131000 ("algo salió mal") no explica nada sin su detalle. */
const motivoDe = (x) => [x?.errorMessage, x?.whatsappApiError && JSON.stringify(x.whatsappApiError)].filter(Boolean).join(' ').slice(0, 400) || null;
/** → true si ya se sabe. `ultima`: si todavía no se confirma, se avisa (una vez). */
async function mirar(n, id, { avisar, ultima = false, ...deps }) {
  const S = await import('./sin_whatsapp.js'), x = await S.estadoMensaje(id).catch(() => null), e = String(x?.status || '').toLowerCase();
  // Solo el primero que lo anota avisa.
  const queda = async (d, si) => (await pdb.q(`UPDATE prospeccion.envios SET detalle=detalle || $2::jsonb WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0 AND detalle->>'ycloud_id'=$3 AND detalle->>'${si}' IS NULL RETURNING id`, [n.id, JSON.stringify(d), id])).rows.length > 0;
  if (['delivered', 'read'].includes(e)) { await queda({ entrega: e }, 'entrega'); return true; }
  if (e === 'failed') {
    const codigo = S.codigoDe(x), motivo = motivoDe(x);
    if (await queda({ entrega: 'failed', codigo, motivo, error: 'WhatsApp no lo entregó', sin_atender: new Date().toISOString() }, 'entrega')) {
      console.error('[ver] no se entregó', n.folio, codigo, motivo || '');
      await atender(n, id, codigo, { avisar, ...deps });
    }
    return true;
  }
  if (ultima && await queda({ sin_confirmar: true }, 'sin_confirmar')) {
    console.log(`[ver] ${n.folio} sin confirmar: ${e || 'YCloud no contestó'}`);
    await avisar(n, [`⚠️ WhatsApp todavía no confirma que a *${n.nombre}* le llegaron sus páginas. Pregúntale en la llamada y, si no están, mándale tú su liga desde Negocios.`]);
  }
  return false;
}
/** Repetirlo o avisar. Mientras no pase una de las dos queda `sin_atender`, y la pasada de cada minuto lo retoma si el servidor se reinició. */
async function atender(n, id, codigo, { avisar, ...deps }) {
  if (!NO_REPETIR.includes(codigo) && await otraVez(n, id, { avisar, ...deps })) return;
  if (!(await esElDeAhora(n, id))) return; // escribió "ver" otra vez: lo que sigue es del nuevo
  // Si pidió la baja o ya le mandaron su liga a mano, quien lo lleva ya lo sabe y no hay nada que hacer.
  if (!(await yaNo(n))) await avisar(n, [noLlegaron(n)]);
  await pdb.q(`UPDATE prospeccion.envios SET detalle=detalle || '{"sin_atender":null}' WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0 AND detalle->>'ycloud_id'=$2`, [n.id, id]);
}
const noLlegaron = (n) => `⚠️ A *${n.nombre}* no le llegaron sus páginas: WhatsApp no las entregó. Mándale tú su liga desde Negocios.`;

/* ---------------- Si WhatsApp no lo entrega ---------------- */

/** Con estos, repetirlo falla igual o molesta: pasaron 24 horas (131047), Meta le frena la publicidad (131049) o pidió no recibirla (131050). */
const NO_REPETIR = ['131047', '131049', '131050'];
/** "No se puede entregar": acaba de escribir, así que WhatsApp sí tiene. Puede ser uno viejo, que no abre carruseles (códigos de error de Meta): va directo el botón. */
const SIN_CARRUSEL = '131026';
/** Hasta cuándo se repite solo: después ya no está en la llamada y le llegaría de la nada. */
const VIGENTE = '10 minutes';
const LIGA_A_MANO = `EXISTS (SELECT 1 FROM prospeccion.wa_mensajes w WHERE w.negocio_id=n.id AND w.de IN ('plantilla','operadora') AND w.creado > (v.detalle->>'enviado')::timestamptz AND w.texto LIKE '%/p/' || n.folio || '%')`;
const DEL_ENVIO = `prospeccion.envios v JOIN prospeccion.negocios n ON n.id=v.negocio_id WHERE v.negocio_id=$1 AND v.canal='whatsapp' AND v.paso=0`;
/** Pidió la baja, o ya le mandaron su liga a mano (en la prueba no cuenta). */
const yaNo = async (n) => (await pdb.q(`SELECT 1 FROM ${DEL_ENVIO} AND (n.baja OR (NOT n.prueba AND ${LIGA_A_MANO}))`, [n.id])).rows.length > 0;
const prendidoAhora = async (n) => { const i = await interruptores({ fresco: true }); return Boolean(n.prueba ? i.ver_prueba : i.ver_carrusel); };
/** Este carrusel sigue siendo el suyo: en la prueba puede escribir "ver" otra vez a medio camino, y desde ahí manda el nuevo. */
const esElDeAhora = async (n, id) => (await pdb.q(`SELECT 1 FROM ${DEL_ENVIO} AND n.wa_ver IS NULL AND $2 IN (v.detalle->>'ycloud_id', v.detalle->>'publicaciones_de')`, [n.id, id])).rows.length > 0;
/** ¿Todavía se le puede mandar algo solo? Se pregunta justo antes de cada envío: tomar las portadas tarda, y mientras puede cambiar. */
const vigente = async (n, id) => await prendidoAhora(n) && await esElDeAhora(n, id) && !(await yaNo(n))
  && (await pdb.q(`SELECT 1 FROM ${DEL_ENVIO} AND (v.detalle->>'enviado')::timestamptz > now() - $2::interval`, [n.id, VIGENTE])).rows.length > 0;
/** Lo que sigue: el carrusel otra vez y, si tampoco, un botón a sus páginas. "failed" es definitivo (no le llegó), así que no le queda repetido.
 *  Se aparta antes de mandar, en envios.detalle.reenvio (null → enviando → carrusel → enviando → boton). → false si ya no toca: se avisa. */
async function otraVez(n, id, { avisar, enviar = ycloud, segundoPlano = null, portada }) {
  if (!(await vigente(n, id))) return false;
  // Como está ahora: pudieron ocultarle páginas o quitarle la aprobación.
  const f = (await pdb.q(`${FILA} WHERE n.id=$1`, [n.id])).rows[0];
  if (!f || falta(f)) return false;
  const v = (await pdb.q(`WITH antes AS (SELECT v.id, v.detalle->>'reenvio' AS iba FROM ${DEL_ENVIO} AND NOT n.baja AND v.detalle->>'ycloud_id'=$2 AND v.detalle->>'entrega'='failed'
      AND coalesce(v.detalle->>'reenvio', 'carrusel')='carrusel' FOR UPDATE OF v)
    UPDATE prospeccion.envios v SET detalle=v.detalle || jsonb_build_object('reenvio', 'enviando', 'reenvio_en', now(), 'sin_atender', null) FROM antes WHERE v.id=antes.id RETURNING v.destino, v.detalle, antes.iba`, [n.id, id])).rows[0];
  if (!v) return false;
  const anota = (d) => pdb.q(`UPDATE prospeccion.envios SET detalle=detalle || $3::jsonb WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0 AND detalle->>'ycloud_id'=$2`, [n.id, id, JSON.stringify(d)]);
  const base = `https://${DOMINIOS()[0]}/p/${n.folio}`, codigo = v.detalle.codigo_liga || null, tanda = portadasDe(f), textos = { carrusel: textoVer(f, tanda.length), boton: textoPaginas(f, tanda.length) };
  let como = v.iba || v.detalle.codigo === SIN_CARRUSEL ? 'boton' : 'carrusel', r = null;
  for (;;) {
    let cuerpo = null;
    if (como === 'carrusel') {
      const imagenes = await portadasGuardadas(f, tanda, portada ? { portada } : {}).catch(() => []);
      if (imagenes.length === tanda.length && imagenes.every((x) => /^https:\/\//.test(x || ''))) cuerpo = armar(f, v.destino, textos.carrusel, tanda, imagenes, codigo);
      else como = 'boton';
    }
    if (!(await vigente(n, id))) { await anota({ reenvio: 'error', sin_atender: new Date().toISOString() }); return false; }
    try {
      // elegir=1: abre la lista de sus páginas y no "¿Qué prefieres ver primero?" (rutas.js).
      r = await enviar(cuerpo || cuerpoPaginas(v.destino, textos.boton, `${codigo ? `${base}/${codigo}` : base}?elegir=1`));
      break;
    } catch (e) {
      console.error('[ver] otra vez', n.folio, como, e.message);
      const rechazo = /^YCloud 4\d\d/.test(e.message);
      if (rechazo && como === 'carrusel') { como = 'boton'; continue; }
      await anota({ reenvio: 'error', ...(rechazo ? { sin_atender: new Date().toISOString() } : {}) });
      if (rechazo) return false;
      await avisar(n, [textoDudoso(n)]); // sin respuesta: pudo haber salido
      return true;
    }
  }
  console.log(`[ver] ${n.folio} ${n.nombre}: WhatsApp no entregó sus páginas; salieron otra vez (${como})`);
  const { publicaciones_de, publicaciones_id, publicaciones_en, reenvio_en, ...limpio } = DE_CERO; // el calendario pudo salir ya: lo suyo se queda
  await anota({ ...limpio, reenvio: como, ycloud_id: r?.id || null, codigo, codigo_antes: v.detalle.codigo, motivo_antes: v.detalle.motivo || null, tarjetas: tanda.map((o) => o.i), mensaje: textos[como] });
  // Sin la liga: así no se confunde con una que mande una persona.
  await guardar(n.id, 'plantilla', textos[como], r?.id || null).catch((e) => console.error('[ver] anotar otra vez', n.folio, e.message));
  await avisar(n, [`🔁 WhatsApp no le entregó sus páginas a *${n.nombre}*, así que le salieron otra vez${como === 'boton' ? ', ahora con un botón y sin portadas' : ''}.${r?.id ? '' : ' No se podrá saber si le llegan: pregúntale en la llamada.'}`]);
  if (r?.id && segundoPlano) {
    const deps = { avisar, enviar, segundoPlano, portada };
    segundoPlano(() => comprobar(n, r.id, deps)); segundoPlano(() => mandarPublicaciones(n, r.id, v.destino, deps));
  }
  return true;
}

/** Los que siguen sin confirmarse, por si un reinicio cortó comprobar() o WhatsApp tardó. Corre cada minuto. */
export async function revisarEntregas({ avisar, desde = '3 minutes', ...deps } = {}) {
  await migrar();
  // Un reinicio justo al repetirlo: no se sabe si salió, y no se repite solo.
  for (const n of (await pdb.q(`UPDATE prospeccion.envios v SET detalle=v.detalle || '{"reenvio":"error"}' FROM prospeccion.negocios n WHERE n.id=v.negocio_id AND v.canal='whatsapp' AND v.paso=0 AND v.detalle->>'carrusel'=$1 AND v.detalle->>'reenvio'='enviando' AND (v.detalle->>'reenvio_en')::timestamptz < now() - $2::interval RETURNING n.*`, [PALABRA, ATORADO])).rows)
    if (!n.baja) await avisar(n, [textoDudoso(n)]).catch((e) => console.error('[ver] aviso', n.folio, e.message));
  // Falló y el servidor se reinició antes de repetirlo o de avisar.
  for (const n of (await pdb.q(`UPDATE prospeccion.envios v SET detalle=v.detalle || jsonb_build_object('sin_atender', now()) FROM prospeccion.negocios n WHERE n.id=v.negocio_id AND v.canal='whatsapp' AND v.paso=0 AND v.detalle->>'carrusel'=$1 AND v.detalle->>'entrega'='failed' AND (v.detalle->>'sin_atender')::timestamptz < now() - interval '2 minutes' RETURNING n.*, v.detalle->>'ycloud_id' AS mensaje_id, v.detalle->>'codigo' AS codigo_error`, [PALABRA])).rows)
    await atender(n, n.mensaje_id, n.codigo_error, { avisar, ...deps }).catch((e) => console.error('[ver] sin atender', n.folio, e.message));
  const l = (await pdb.q(`SELECT n.*, coalesce(v.detalle->>'reenvio_en', v.detalle->>'enviado')::timestamptz < now() - $2::interval AS ultima, v.detalle->>'ycloud_id' AS mensaje_id FROM prospeccion.envios v JOIN prospeccion.negocios n ON n.id=v.negocio_id WHERE v.canal='whatsapp' AND v.paso=0 AND v.detalle->>'carrusel'=$1
    AND v.detalle->>'ycloud_id' IS NOT NULL AND v.detalle->>'entrega' IS NULL AND (v.detalle->>'enviado')::timestamptz BETWEEN now() - interval '1 day' AND now() - $2::interval ORDER BY v.id DESC LIMIT 20`, [PALABRA, desde])).rows;
  for (const n of l) await mirar(n, n.mensaje_id, { avisar, ultima: n.ultima, ...deps }).catch((e) => console.error('[ver] entrega', n.folio, e.message));
  return l.length;
}

const AL_REPETIR = `ON CONFLICT (negocio_id, canal, paso) DO UPDATE SET estado=CASE WHEN v.estado='manual' THEN 'manual' ELSE EXCLUDED.estado END, destino=coalesce(EXCLUDED.destino, v.destino), detalle=v.detalle || EXCLUDED.detalle`;
const anotarEnvio = (n, destino, estado, detalle) => pdb.q(`INSERT INTO prospeccion.envios AS v (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,$3,$4) ${AL_REPETIR}`, [n.id, destino, estado, JSON.stringify(detalle)]);

/** Queda como los demás negocios a los que ya se les escribió: en Negocios pasa a Interesados y ya no se le manda un primer mensaje. */
async function anotar(n, { destino, texto, en, detalle }) {
  await guardar(n.id, 'plantilla', texto, detalle.ycloud_id);
  await anotarEnvio(n, destino, 'enviado', detalle);
  // "Al elegir la que más les guste, ven enseguida sus 30 publicaciones": eso lo hace el recorrido de una sola liga (recorrido.js).
  const R = await import('./recorrido.js');
  if (!R.enRecorrido(n)) await R.anotar(n, { pedido_en: new Date().toISOString(), pedido_por: PALABRA });
  await pdb.q(`UPDATE prospeccion.meses SET enviado_en=coalesce(enviado_en, now()), enviado_por=coalesce(enviado_por, $2) WHERE id=$1`, [n.mes_pub.id, PALABRA]);
  await pdb.actualizar(n.id, { wa_texto: texto, revision_estado: 'whatsapp_enviado', estado: 'contactado', wa_humano: true, wa_humano_motivo: PALABRA,
    ...(n.operadora ? {} : { operadora: (await import('./operadora.js')).CORREO_OPERADORA() }) });
  await pdb.q(`UPDATE prospeccion.negocios SET wa_ver=NULL WHERE id=$1 AND wa_ver->>'en'=$2`, [n.id, en]); // solo el suyo: en la prueba pudo escribir "ver" otra vez
  if (!n.prueba) import('./ghl_embudo.js').then((g) => g.sincronizarUno(n.id)).catch(() => {});
}

/* ---------------- Para quien va a llamar ---------------- */

/** Para el guion (mes/ofertas_confirmar.js). null con el interruptor apagado, o si a este negocio "ver" no le va a servir (cliente, WhatsApp de dos negocios,
 *  un envío que no está confirmado): el guion es el de siempre, con la liga a mano. De paso deja tomadas sus portadas, para que en la llamada no se esperen. */
export async function paraLlamar(id, { segundoPlano = (f) => f().catch((e) => console.error('[ver] preparar', e.message)), ...deps } = {}) {
  if (!(await interruptores()).ver_carrusel) return null;
  await migrar();
  const f = (await pdb.q(`${FILA} WHERE n.id=$1`, [id])).rows[0];
  if (!f) return null;
  const ya = yaLoTiene(f) && !f.wa_ver && ['delivered', 'read'].includes(f.wa_entrega), cel = [f.celular, f.telefono].map((x) => String(x || '').replace(/\D/g, '').slice(-10)).find((x) => x.length === 10);
  if (!ya && ((!leToca(f) && !f.wa_ver) || !cel || (await candidatos(cel)).filter((y) => !y.prueba).length > 1)) return null;
  const x = ya ? null : falta(f);
  if (!ya && !x) segundoPlano(() => portadasGuardadas(f, portadasDe(f), deps));
  return { falta: x, ya, numero: numeroParaDecir() };
}
