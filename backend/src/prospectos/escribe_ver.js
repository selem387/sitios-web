// "Escribe ver" (28-dic-2026, Sebastián por voz: "que Carrusel se envíe como respuesta automática"; la palabra pasó de "hola" a "quiero" y quedó
// en "ver": "¿la gente no se sentirá condicionada con la palabra quiero?"). Con la llamada en curso:
//   1. La operadora le pide al negocio que escriba "ver" al WhatsApp de Intiviso. Ella no manda nada.
//   2. Le llega un carrusel con las portadas de sus propias páginas (de 4 a 6), una sola vez. Al elegir una ve sus 30 publicaciones.
// Quién es se sabe por el número: el de su ficha, aunque nunca se le haya escrito (whatsapp.js solo reconoce a los que ya tienen envío).
// - QUÉ CUENTA: pideVer(). El mensaje completo tiene que ser la palabra, sola o con cortesía ("Hola, ver por favor", "Quiero ver mis páginas").
//   No basta con que aparezca: "a ver", "vamos a ver", "ver si me interesa" o "quiero ver el precio" no lo mandan.
// - Si escribe solo "hola", o la palabra dentro de otra cosa, no sale nada y se le avisa a quien lo lleva, que está en la llamada.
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
import { BOTON_VER, candado, migrarCarrusel, portadasDe, portadasGuardadas } from './carrusel.js';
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

const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const SALUDO = /^(?:hol+a+s?|buen(?:os|as)?(?: (?:dias?|tardes?|noches?))?|que tal|si|claro(?: que si)?|ok(?:ay|ey)?|listo)\b ?/;
const DESPEDIDA = / ?\b(?:por favor|por fa|porfa(?:vor)?|(?:muchas |mil )?gracias)$/;
const COSAS = '(?:portadas?|paginas?|publicaciones|propuestas?|opciones)(?: web)?', DE_QUIEN = '(?:las?|los|mis?|sus?|nuestr[ao]s)';
const PIDE = new RegExp(`^(?:(?:quiero|queremos|quisiera|quisieramos) )?(?:v+e+r+|ber|verl[ao]s?)(?: (?:${DE_QUIEN} )?${COSAS}(?: y (?:${DE_QUIEN} )?${COSAS})?)?$`);
/** Sin saludos, cortesías ni el nombre del negocio. */
function nucleo(texto, negocio) {
  let t = plano(texto);
  const n = plano(negocio);
  if (n.length > 2) t = ` ${t} `.split(` ${n} `).join(' ').trim();
  for (let a = null; a !== t;) { a = t; t = t.replace(SALUDO, '').replace(DESPEDIDA, '').trim(); }
  return t;
}
/** ¿El mensaje es la palabra? Mayúsculas, acentos, signos y emojis no importan. */
export const pideVer = (texto, negocio = '') => String(texto || '').length <= 80 && PIDE.test(nucleo(texto, negocio));
/** Casi: solo saludó, o usó la palabra (o las de antes, "quiero") dentro de otra cosa. No manda nada: se le avisa a quien lo lleva. */
export const casi = (texto, negocio = '') => {
  const t = plano(texto);
  return Boolean(t) && t.length <= 160 && !pideVer(texto, negocio) && (!nucleo(texto, negocio) || /\b(?:ver|quiero|queremos)\b/.test(t));
};

/* ---------------- Qué se le manda ---------------- */

/** Va en cuanto lo pide: ya habló con la operadora, así que no se presenta, no vende ni pone precios. */
export const textoVer = (n, k) => `¡Gracias, equipo de *${n.nombre}*! Estas son las ${k} páginas web que les hicimos, con su propio contenido. Toquen cada una para verla. Al elegir la que más les guste, ven enseguida sus 30 publicaciones gratuitas para Facebook e Instagram.\n\nDíganos qué les parecen. Si quieren cambiar algo, lo ajustamos.\n\nEquipo de Intiviso`;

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
const migrar = () => { listo ||= (async () => { await (await import('./negocios.js')).migrarNegocios(); await migrarCarrusel(); })().catch((e) => { listo = null; throw e; }); return listo; };
const FILA = `SELECT n.*, ${SQL_MES}, (SELECT v.estado FROM prospeccion.envios v WHERE v.negocio_id=n.id AND v.canal='whatsapp' AND v.paso=0) AS wa_estado,
    EXISTS (SELECT 1 FROM prospeccion.wa_mensajes w WHERE w.negocio_id=n.id AND w.de='prospecto') AS hablo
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
/** Los clientes, los del anuncio, a quien ya le llegó y quien ya platica con Ari siguen por donde iban. El de prueba se puede repetir. */
const leToca = (f) => f.prueba || (!f.anuncio_en && !['pagado', 'baja', 'liga_enviada'].includes(f.pago_estado) && !yaLoTiene(f) && !(f.wa_estado && f.hablo));

const guardar = async (id, de, texto, externo) => (await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id`, [id, de, texto, externo])).rows.length > 0;

/** m = leerEntrante(). → lo que contesta el webhook, o null si no es de aquí (sigue lo de siempre). avisar: a quien lleva el negocio. */
export async function alEscribir(m, { avisar, segundoPlano, ...deps }) {
  const v = await interruptores();
  if ((!v.ver_carrusel && !v.ver_prueba) || m.anuncio) return null;
  await migrar();
  const todos = (await candidatos(m.de)).filter((f) => prendido(v, f, m.de)), filas = todos.filter(leToca), dijo = (f) => `💬 *${f.nombre}*: ${m.texto}`;
  // Le está saliendo en este momento (tomar las portadas puede tardar): lo que escriba mientras le llega a quien lo lleva, no se pierde.
  const saliendo = todos.find((f) => yaLoTiene(f) && !f.wa_estado && !f.prueba);
  if (saliendo) {
    if (await guardar(saliendo.id, 'prospecto', m.texto, m.id)) segundoPlano(() => avisar(saliendo, [dijo(saliendo)]));
    return { atiende: true, saliendo: true };
  }
  if (!filas.length) return null;
  if (!filas.some((f) => pideVer(m.texto, f.nombre))) {
    // A quien ya se le escribió antes, Ari le contesta como siempre.
    const f = filas.find((x) => !x.wa_estado && casi(m.texto, x.nombre));
    if (!f) return null;
    if (!(await guardar(f.id, 'prospecto', m.texto, m.id))) return { atiende: true, repetido: true };
    segundoPlano(() => avisar(f, [dijo(f), `No se le mandó nada, porque no escribió solo "${PALABRA}". Pídele en la llamada que escriba "${PALABRA}".`]));
    return { atiende: true, casi: true };
  }
  // Dos sucursales con el mismo número: solo si una sola está lista se sabe de cuál se habla.
  const listas = filas.filter((f) => !falta(f)), f = listas[0] || filas.find((x) => x.mes_pub) || filas[0];
  if (!(await guardar(f.id, 'prospecto', m.texto, m.id))) return { atiende: true, repetido: true };
  await pdb.actualizar(f.id, { ultimo_entrante: new Date() });
  if (listas.length > 1) segundoPlano(() => avisar(f, [`⚠️ Escribieron "${PALABRA}" desde un WhatsApp que es de ${listas.length} negocios: ${listas.map((x) => x.nombre).join(', ')}. No se sabe de cuál, así que no se mandó nada. Mándale tú su liga desde Negocios.`]));
  else if (!listas.length) segundoPlano(() => avisar(f, [dijo(f), `⚠️ No se le mandaron sus páginas. Motivo: ${falta(f)}. Cuando quede, pídele que escriba "${PALABRA}" otra vez.`]));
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
  const mio = (await pdb.q(`UPDATE prospeccion.negocios SET wa_carrusel=$2 WHERE id=$1 AND (wa_carrusel IS NULL OR prueba) RETURNING id`, [n.id, JSON.stringify(tanda.map((o) => o.i))])).rows.length;
  if (!mio) return null;
  const soltar = () => pdb.q('UPDATE prospeccion.negocios SET wa_carrusel=NULL WHERE id=$1', [n.id]);
  const imagenes = await portadasGuardadas(n, tanda, portada ? { portada } : {}).catch((e) => { console.error('[ver] portadas', n.folio, e.message); return []; });
  if (imagenes.length !== tanda.length || imagenes.some((x) => !/^https:\/\//.test(x || ''))) {
    await soltar();
    return avisar(n, [`⚠️ *${n.nombre}* escribió "${PALABRA}", pero no se pudieron tomar las portadas de sus páginas. ${aMano}`]);
  }
  const { codigo } = await conLigaUnica(n, { liga: `https://${DOMINIOS()[0]}/p/${n.folio}` }, { canal: 'whatsapp' });
  const destino = `52${m.de}`, texto = textoVer(n, tanda.length), detalle = { carrusel: PALABRA, tarjetas: tanda.map((o) => o.i), mensaje: texto, codigo };
  const cuerpo = cuerpoVer(destino, texto, tanda.map((o, k) => ({ numero: k + 1, imagen: imagenes[k], liga: `https://${DOMINIOS()[0]}/p/${n.folio}/${codigo ? `${codigo}/` : ''}${o.i}` })));
  let r;
  try { r = await enviar(cuerpo); } catch (e) {
    console.error('[ver] envío', n.folio, e.message);
    // Un rechazo (4xx) es seguro que no salió: puede pedirlo otra vez. Sin respuesta no se sabe: no se repite solo.
    if (/^YCloud 4\d\d/.test(e.message)) { await soltar(); return avisar(n, [`⚠️ *${n.nombre}* escribió "${PALABRA}", pero WhatsApp no aceptó el mensaje con sus páginas. ${aMano}`]); }
    await anotarEnvio(n, destino, 'error', { ...detalle, error: e.message.slice(0, 300) }); await pdb.actualizar(n.id, { wa_humano: true, wa_humano_motivo: PALABRA });
    return avisar(n, [`⚠️ *${n.nombre}* escribió "${PALABRA}" y no se sabe si le llegaron sus páginas. Pregúntale en la llamada y, si no están, mándale tú su liga desde Negocios.`]);
  }
  console.log(`[ver] ${n.folio} ${n.nombre}: le salieron sus ${tanda.length} páginas`);
  // Ya salió: si algo de esto falla queda en el registro, pero no se manda otra vez.
  await anotar(n, { destino, texto, detalle: { ...detalle, ycloud_id: r?.id || null, enviado: new Date().toISOString() } }).catch((e) => console.error('[ver] anotar', n.folio, e.message));
  await avisar(n, [`✅ *${n.nombre}* escribió "${PALABRA}" y ya le salieron sus ${tanda.length} páginas. Al elegir una ve sus 30 publicaciones.`, 'Desde aquí le contestas tú por WhatsApp Business. Lo que escriba te llega también aquí.']);
  if (r?.id) segundoPlano(() => comprobar(n, r.id, avisar));
}

/** YCloud acepta el mensaje y a veces falla después: se pregunta dos veces y, si no llegó, lo sabe quien está en la llamada. */
async function comprobar(n, id, avisar) {
  const S = await import('./sin_whatsapp.js');
  for (const ms of ESPERAS) {
    await new Promise((ok) => setTimeout(ok, ms).unref?.());
    const x = await S.estadoMensaje(id).catch(() => null), e = String(x?.status || '').toLowerCase();
    if (['delivered', 'read'].includes(e)) return null;
    if (e !== 'failed') continue;
    console.error('[ver] no se entregó', n.folio, S.codigoDe(x));
    return avisar(n, [`⚠️ A *${n.nombre}* no le llegaron sus páginas: WhatsApp no las entregó. Mándale tú su liga desde Negocios.`]);
  }
}

const anotarEnvio = (n, destino, estado, detalle) => pdb.q(`INSERT INTO prospeccion.envios AS v (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,$3,$4)
    ON CONFLICT (negocio_id, canal, paso) DO UPDATE SET estado=CASE WHEN v.estado='manual' THEN 'manual' ELSE EXCLUDED.estado END, destino=EXCLUDED.destino, detalle=v.detalle || EXCLUDED.detalle`, [n.id, destino, estado, JSON.stringify(detalle)]);

/** Queda como los demás negocios a los que ya se les escribió: en Negocios pasa a Interesados y ya no se le manda un primer mensaje. */
async function anotar(n, { destino, texto, detalle }) {
  await guardar(n.id, 'plantilla', texto, detalle.ycloud_id);
  await anotarEnvio(n, destino, 'enviado', detalle);
  // "Al elegir la que más les guste, ven enseguida sus 30 publicaciones": eso lo hace el recorrido de una sola liga (recorrido.js).
  const R = await import('./recorrido.js');
  if (!R.enRecorrido(n)) await R.anotar(n, { pedido_en: new Date().toISOString(), pedido_por: PALABRA });
  await pdb.q(`UPDATE prospeccion.meses SET enviado_en=coalesce(enviado_en, now()), enviado_por=coalesce(enviado_por, $2) WHERE id=$1`, [n.mes_pub.id, PALABRA]);
  await pdb.actualizar(n.id, { wa_texto: texto, revision_estado: 'whatsapp_enviado', estado: 'contactado', wa_humano: true, wa_humano_motivo: PALABRA,
    ...(n.operadora ? {} : { operadora: (await import('./operadora.js')).CORREO_OPERADORA() }) });
  if (!n.prueba) import('./ghl_embudo.js').then((g) => g.sincronizarUno(n.id)).catch(() => {});
}

/* ---------------- Para quien va a llamar ---------------- */

/** Para el guion (mes/ofertas_confirmar.js). null con el interruptor apagado: el guion no cambia. De paso deja tomadas sus portadas, para que en la llamada no se esperen. */
export async function paraLlamar(id, { segundoPlano = (f) => f().catch((e) => console.error('[ver] preparar', e.message)), ...deps } = {}) {
  if (!(await interruptores()).ver_carrusel) return null;
  await migrar();
  const f = (await pdb.q(`${FILA} WHERE n.id=$1`, [id])).rows[0];
  if (!f) return null;
  const ya = yaLoTiene(f), x = ya ? null : falta(f);
  if (!ya && !x) segundoPlano(() => portadasGuardadas(f, portadasDe(f), deps));
  return { falta: x, ya, numero: numeroParaDecir() };
}
