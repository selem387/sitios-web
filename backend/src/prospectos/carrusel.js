// WhatsApp con carrusel de portadas (13-dic-2026; rehecho el 24-dic-2026). Sebastián: "un WhatsApp con un carrusel con las miniaturas de
// la portada de cada página", "las cuatro o incluso hasta las seis portadas", "para que vea que no es un mensaje de spam normal".
// - Una tarjeta por página aprobada, de 4 a 6: la portada con el nombre del negocio, y un botón que abre esa página.
// - Meta fija el número de tarjetas en cada plantilla ("An approved template can only be used to send the same number of cards as
//   defined during its creation"): por eso hay tres, propuesta_portadas_4, _5 y _6, y a cada negocio le toca la suya.
// - No lleva pie (el carrusel no lo admite): el "responda BAJA" va en el texto.
// CANDADOS (Sebastián, 23-dic-2026: "no vamos a enviar todo de golpe porque [Yesica] tiene que aprobar las páginas y sus publicaciones").
// Se manda de un negocio en uno, cuando la operadora toca el botón, y el botón solo existe si ella ya aprobó sus páginas Y sus 30
// publicaciones. candado() es el único lugar donde se decide, y se vuelve a revisar con lo que hay en la base justo antes de mandar.
// Además: interruptor 'carrusel' (lo enciende Sebastián), plantilla aprobada por Meta y un tope para la prueba.
import crypto from 'node:crypto';
import * as pdb from './db.js';
import { visibles, aprobadasPorEquipo } from './rutas.js';
import { DOMINIOS } from './correos.js';
import { conLigaUnica } from './ligas.js';
import { MARCAS, marcaDe } from './marca.js';

/** true: al arrancar, el servidor manda a revisión de Meta las que falten. Sebastián, 23-dic-2026: "Sube carrusel apagado y manda las tres
 *  plantillas a revisión de meta." Eso no enciende el envío: sigue el interruptor 'carrusel'. */
export const PLANTILLAS_A_META = true;
/** La portada de ejemplo que ve Meta: una de las que vio Sebastián (Café Montejo Mérida, página 2). */
export const EJEMPLO = { folio: 'w9dja9', pagina: 2 };
export const MINIMO = 4, MAXIMO = 6, PUBLICACIONES = 30;
/** Cuántos negocios lo reciben en la prueba antes de que se detenga solo. Se cambia en prospeccion.ajustes, clave 'carrusel_tope'. */
export const TOPE_PRUEBA = 20;
export const BOTON_VER = 'Ver esta página';
export const nombrePlantilla = (k) => `propuesta_portadas_${k}`;
export const TAMANOS = Array.from({ length: MAXIMO - MINIMO + 1 }, (_, i) => MINIMO + i);
// El texto que Sebastián aprobó el 23-dic-2026 para el primer mensaje. Cambia solo "Pueden verlas aquí: (liga)", porque aquí cada página
// trae su botón, y se agrega la baja, que en las otras plantillas va en el pie.
export const cuerpo = (negocio) => `Hola, equipo de ${negocio}. Soy Yesica, de Intiviso. Les hicimos propuestas de página web y 30 publicaciones con video para su Facebook e Instagram, con su propio contenido. Díganos si les gustan las páginas y qué les parecen las publicaciones. Las páginas están aquí abajo. Al elegir una, ven enseguida sus 30 publicaciones. Si no les interesa, respondan BAJA.`;
export const cuerpoTarjeta = (numero, negocio) => `Opción ${numero} de página web para ${negocio}, con su propio contenido.`;

const dom = () => DOMINIOS()[0];
const API = () => (process.env.YCLOUD_API_URL || 'https://api.ycloud.com/v2').replace(/\/$/, '');
const KEY = () => process.env.YCLOUD_API_KEY || '';
const FROM = () => `+${String(process.env.YCLOUD_FROM || '525535753914').replace(/\D/g, '')}`;
const IDIOMA = () => process.env.YCLOUD_IDIOMA || 'es_MX';
/** Meta rechaza un dato con saltos de línea, tabuladores o más de 4 espacios seguidos. */
const limpio = (t, max) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s; };

/** Definición de la plantilla de k tarjetas para Meta; `imagen` es una portada real de ejemplo. */
export function defPortadas(k, imagen, { dominio = dom() } = {}) {
  const tarjeta = (i) => ({ components: [
    { type: 'HEADER', format: 'IMAGE', example: { header_url: [imagen] } },
    { type: 'BODY', text: cuerpoTarjeta('{{1}}', '{{2}}'), example: { body_text: [[String(i + 1), 'Café Luna']] } },
    { type: 'BUTTONS', buttons: [{ type: 'URL', text: BOTON_VER, url: `https://${dominio}/p/{{1}}`, example: [`https://${dominio}/p/ab12cd/bcd2345/${i + 1}`] }] },
  ] });
  return { nombre: nombrePlantilla(k), categoria: 'MARKETING', componentes: [
    { type: 'BODY', text: cuerpo('{{1}}'), example: { body_text: [['Café Luna']] } },
    { type: 'CAROUSEL', cards: Array.from({ length: k }, (_, i) => tarjeta(i)) },
  ] };
}

/** Cuerpo para YCloud. tarjetas: [{ numero, ruta: 'folio/codigo/i', imagen }], tantas como la plantilla. */
export function cuerpoPortadas(destino, { negocio, tarjetas }) {
  const n = limpio(negocio, 80), texto = (t) => ({ type: 'text', text: String(t) });
  return { from: FROM(), to: `+${String(destino).replace(/\D/g, '')}`, type: 'template', externalId: `cp-${crypto.randomUUID()}`,
    template: { name: nombrePlantilla(tarjetas.length), language: { code: IDIOMA() }, components: [
      { type: 'body', parameters: [texto(n)] },
      { type: 'carousel', cards: tarjetas.map((t, k) => ({ card_index: k, components: [
        { type: 'header', parameters: [{ type: 'image', image: { link: t.imagen } }] },
        { type: 'body', parameters: [texto(t.numero), texto(n)] },
        { type: 'button', sub_type: 'url', index: 0, parameters: [texto(t.ruta)] },
      ] })) },
    ] } };
}

/** Las páginas que van: las que la operadora dejó a la vista, en el orden en que las ve el negocio, hasta 6. */
export const portadasDe = (n) => visibles(n).slice(0, MAXIMO);

/* ---------------- La imagen de cada tarjeta ---------------- */

export const ANCHO = 1200, ALTO = 628, FRANJA = 116;
export const RUTA_PORTADA = /^\/p\/([a-z0-9]{4,12})\/portada\/([1-9]|1[0-2])$/;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** "Vida Mía Restaurante | Desayuno & Brunch Mérida" → "Vida Mía Restaurante". */
export const nombreCorto = (t) => limpio(String(t || '').split('|')[0], 48);
/** La portada tal como sale en la tarjeta: arriba el nombre del negocio y abajo su página, en computadora. WhatsApp recorta a lo ancho. */
export function paginaPortada(n, i, base, css = '') {
  const alto = ALTO - FRANJA, escala = ANCHO / 1280;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><style>*{margin:0;box-sizing:border-box}#portada{width:${ANCHO}px;height:${ALTO}px;overflow:hidden;background:#fff}
#nom{height:${FRANJA}px;background:#141414;color:#fff;font:700 62px/${FRANJA}px "Hanken Grotesk","Helvetica Neue",Arial,sans-serif;text-align:center;white-space:nowrap;padding:0 90px;overflow:hidden}
iframe{border:0;width:1280px;height:${Math.ceil(alto / escala)}px;transform:scale(${escala});transform-origin:0 0;display:block}</style></head><body><div id="portada"><div id="nom">${esc(nombreCorto(n.nombre))}</div><iframe id="f" src="${base}/p/${n.folio}/${i}?vista=1" scrolling="no" title="Portada"></iframe></div>
<script>(function(){var e=document.getElementById('nom'),t=62;while(e.scrollWidth>e.clientWidth&&t>30)e.style.fontSize=(t-=2)+'px';
var f=document.getElementById('f');f.addEventListener('load',function(){try{var s=f.contentDocument.createElement('style');s.textContent=${JSON.stringify(css).replace(/</g, '\\u003c')};f.contentDocument.head.appendChild(s)}catch(_){}})})()</script></body></html>`;
}
/** Foto de la portada: png público del servicio render. */
export async function portada(n, i) {
  const { captura } = await import('../generador/revision_visual.js');
  return captura(`https://${dom()}/p/${n.folio}/portada/${i}`, { ancho: ANCHO, selector: '#portada' });
}
/** Captura de computadora de una propuesta (miniaturas de Negocios, negocios_minis.js). */
export async function miniatura(n, i) {
  const { captura } = await import('../generador/revision_visual.js');
  return captura(`https://${dom()}/p/${n.folio}/${i}?vista=1`, { ancho: 1280 });
}

/** Las portadas de un negocio, sin tomarlas dos veces: se guarda la liga de cada captura y se vuelve a tomar si la página cambió o si la imagen ya no abre
 *  (el servicio render borra las viejas). Así, a quien escribe "ver" en la llamada le llegan en segundos. → ligas en el orden de `tanda`, null donde no se pudo. */
const tomando = new Map();
export function portadasGuardadas(n, tanda = portadasDe(n), deps = {}) {
  const k = `${n.id}:${tanda.map((o) => o.i)}`;
  if (!tomando.has(k)) tomando.set(k, tomarPortadas(n, tanda, deps).finally(() => tomando.delete(k)));
  return tomando.get(k);
}
async function tomarPortadas(n, tanda, { portada: tomar = portada, version = null } = {}) {
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.portadas_wa (negocio_id int NOT NULL, opcion int NOT NULL, clave text NOT NULL, url text NOT NULL, creado timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (negocio_id, opcion))`);
  version ||= (await import('./editor.js')).versionDe;
  const ya = new Map((await pdb.q('SELECT opcion, clave, url FROM prospeccion.portadas_wa WHERE negocio_id=$1', [n.id])).rows.map((r) => [r.opcion, r]));
  return Promise.all(tanda.map(async (o) => {
    const v = await version(n, o.i), clave = v ? `${n.token}|${o.letra || ''}|${v}|${nombreCorto(n.nombre)}` : null, r = ya.get(o.i);
    if (clave && r?.clave === clave && await fetch(r.url, { method: 'HEAD', signal: AbortSignal.timeout(8000) }).then((x) => x.ok, () => false)) return r.url;
    const url = await tomar(n, o.i).catch(() => null);
    if (url && clave) await pdb.q(`INSERT INTO prospeccion.portadas_wa (negocio_id, opcion, clave, url) VALUES ($1,$2,$3,$4) ON CONFLICT (negocio_id, opcion) DO UPDATE SET clave=EXCLUDED.clave, url=EXCLUDED.url, creado=now()`, [n.id, o.i, clave, url]);
    return url;
  }));
}

/* ---------------- Candados ---------------- */

/**
 * ¿Qué falta para poderle mandar el carrusel a este negocio? → null (nada) o el motivo. m: su mes de publicaciones (mes/venta.js, mesDe).
 * Las dos aprobaciones son de una persona: "Aprobar propuestas" en Negocios (si las páginas se rehacen, se pide otra vez) y "Terminar y
 * mostrárselas al negocio" en su calendario (si una publicación cambia, mes/revision.js la quita). Aquí no vale haberlas enviado antes ni
 * que sea un negocio de prueba.
 */
export function candado(n, m) {
  if (n.baja) return 'pidió no recibir mensajes';
  if (!aprobadasPorEquipo(n)) return 'falta aprobar sus páginas';
  const k = visibles(n).length;
  if (k < MINIMO) return `tiene ${k} páginas a la vista y el carrusel lleva al menos ${MINIMO}`;
  if (m?.estado !== 'listo' || Number(m.listas) < PUBLICACIONES) return `sus publicaciones van en ${Number(m?.listas) || 0} de ${PUBLICACIONES}`;
  if (!m.revisado_en) return `falta aprobar sus ${PUBLICACIONES} publicaciones`;
  if (marcaDe(n) !== MARCAS.intiviso) return 'es de TimeWins, y este mensaje sale del número de Intiviso firmado por Yesica';
  return null;
}
const mesDe = async (n) => (n.mes_pub !== undefined ? n.mes_pub : (await import('../mes/venta.js')).mesDe(n));

/** ¿Se le puede mandar a este negocio, ahora? → { listo, motivo }. Lo usan todos los botones: sin listo, el botón no aparece. */
export async function estadoCarrusel(n) {
  if (!KEY()) return { listo: false, motivo: 'falta la llave de YCloud' };
  if (!(await (await import('./automaticos.js')).encendido('carrusel'))) return { listo: false, motivo: 'el envío del carrusel está apagado; lo enciende Sebastián' };
  const falta = candado(n, await mesDe(n));
  if (falta) return { listo: false, motivo: falta };
  const nombre = nombrePlantilla(portadasDe(n).length);
  const e = await (await import('./ycloud_config.js')).refrescarPlantillaExtra(nombre).catch(() => ({}));
  if (e.estado !== 'APPROVED') return { listo: false, motivo: `Meta aún no aprueba la plantilla ${nombre} (${e.estado || 'sin dato'})` };
  const tope = Number(await (await import('./arranque.js')).ajuste('carrusel_tope', TOPE_PRUEBA)) || 0;
  const van = (await pdb.q(`SELECT count(*)::int c FROM prospeccion.envios WHERE canal='whatsapp' AND detalle->>'carrusel' = 'portadas'`)).rows[0].c;
  if (van >= tope) return { listo: false, motivo: `la prueba llegó a su tope de ${tope} negocios; Sebastián decide si sigue` };
  return { listo: true };
}

/* ---------------- Con red y base ---------------- */

async function ycloud(ruta, contenido) {
  if (!KEY()) throw new Error('Falta YCLOUD_API_KEY en el servicio api');
  const r = await fetch(`${API()}${ruta}`, { method: 'POST', headers: { 'X-API-Key': KEY(), 'content-type': 'application/json' }, body: JSON.stringify(contenido), signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`YCloud ${ruta} ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
  return j;
}

export async function migrarCarrusel() {
  await pdb.migrar();
  await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS wa_carrusel jsonb`);
}

/** Al arrancar: cómo va cada plantilla en Meta. Solo las crea con PLANTILLAS_A_META. Crearlas no le escribe a ningún negocio. */
export async function configurarPortadas({ fetchFn, crear = PLANTILLAS_A_META, imagen = null } = {}) {
  const Y = await import('./ycloud_config.js'), r = {};
  for (const k of TAMANOS) {
    const nombre = nombrePlantilla(k), e = await Y.refrescarPlantillaExtra(nombre, { fetchFn, forzar: true });
    r[nombre] = { estado: e.estado, motivo: e.motivo || null };
    if (!crear || e.estado !== 'NO_EXISTE') continue;
    if (!imagen) {
      const n = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE folio=$1 AND NOT baja`, [EJEMPLO.folio])).rows[0];
      imagen = n ? await portada(n, EJEMPLO.pagina) : null;
      console.log(`[carrusel] portada de ejemplo para Meta: ${imagen || 'no se pudo tomar'}`);
    }
    r[nombre] = imagen ? await Y.configurarPlantillaExtra(defPortadas(k, imagen), { fetchFn }) : { ok: false, error: 'no se pudo tomar la portada de ejemplo' };
  }
  return r;
}

/**
 * La operadora le manda el carrusel a un negocio (botón de Negocios, de Telegram o del chat de revisión). Una sola vez por negocio.
 * deps: { enviar(cuerpo), portada(n, i) } para las pruebas. → { ok, enviados, a } | { ok: false, motivo }
 */
export async function enviarCarrusel({ id }, { correo = null, deps = {} } = {}) {
  await migrarCarrusel();
  // Lo que la operadora tenía en pantalla pudo cambiar: se decide con lo que hay ahora en la base.
  const n = await pdb.porId(id);
  if (!n) return { ok: false, motivo: 'no encontré ese negocio' };
  const est = await estadoCarrusel(n);
  if (!est.listo) return { ok: false, motivo: est.motivo };
  const cel = (await import('./arranque.js')).celular(n);
  if (!cel) return { ok: false, motivo: 'este negocio no tiene celular' };
  const tanda = portadasDe(n);
  const imagenes = await Promise.all(tanda.map((o) => (deps.portada || portada)(n, o.i)));
  if (imagenes.some((x) => !/^https:\/\//.test(x || ''))) return { ok: false, motivo: 'no se pudieron tomar las portadas; intenta otra vez' };
  // El código identifica su envío: así se sabe si abrió desde este mensaje (ligas.js).
  const { codigo } = await conLigaUnica(n, { liga: `https://${dom()}/p/${n.folio}` }, { canal: 'whatsapp' });
  const contenido = cuerpoPortadas(cel, { negocio: n.nombre, tarjetas: tanda.map((o, k) => ({ numero: k + 1, ruta: `${n.folio}/${codigo ? `${codigo}/` : ''}${o.i}`, imagen: imagenes[k] })) });
  const mensaje = cuerpo(limpio(n.nombre, 80));
  // Apartado: si ya hay un primer WhatsApp (a mano, plantilla o carrusel), no se manda otro. `mensaje` y no `texto`: si el número no tiene
  // WhatsApp, el plan B arma el suyo con la liga (sin_whatsapp.js); este habla de las tarjetas.
  const r0 = (await pdb.q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,'enviando',$3)
    ON CONFLICT (negocio_id, canal, paso) DO NOTHING RETURNING id`, [n.id, cel, JSON.stringify({ carrusel: 'portadas', tarjetas: tanda.map((o) => o.i), mensaje, codigo, por: correo })])).rows[0];
  if (!r0) return { ok: false, motivo: 'a este negocio ya se le escribió por WhatsApp' };
  let r;
  try { r = await (deps.enviar || ((c) => ycloud('/whatsapp/messages/sendDirectly', c)))(contenido); } catch (err) {
    console.error('[carrusel] envío', n.folio, err.message);
    // Sin respuesta (se acabó el tiempo, se cortó la red) no se sabe si salió: se queda apartado para no mandarlo dos veces.
    if (!/^YCloud \S+ 4\d\d/.test(err.message)) {
      await pdb.q(`UPDATE prospeccion.envios SET estado='error', detalle = detalle || $2::jsonb WHERE id=$1`, [r0.id, JSON.stringify({ error: err.message.slice(0, 300) })]);
      return { ok: false, motivo: 'YCloud no contestó y no se sabe si salió. Revisa el WhatsApp de Intiviso antes de escribirle otra vez.' };
    }
    await pdb.q(`DELETE FROM prospeccion.envios WHERE id=$1`, [r0.id]);
    return { ok: false, motivo: `YCloud no lo aceptó: ${err.message.slice(0, 200)}` };
  }
  await pdb.q(`UPDATE prospeccion.envios SET estado='enviado', detalle = detalle || $2::jsonb WHERE id=$1`, [r0.id, JSON.stringify({ ycloud_id: r?.id || null, enviado: new Date().toISOString() })]);
  await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,'plantilla',$2,$3)`, [n.id, mensaje, r?.id || null]);
  // "Al elegir una, ven enseguida sus 30 publicaciones": eso lo hace el recorrido de una sola liga (recorrido.js).
  const R = await import('./recorrido.js');
  if (!R.enRecorrido(n)) await R.anotar(n, { pedido_en: new Date().toISOString(), pedido_por: correo });
  await pdb.q(`UPDATE prospeccion.meses SET enviado_en=coalesce(enviado_en, now()), enviado_por=coalesce(enviado_por, $2) WHERE negocio_id=$1 AND calendario IS NOT NULL AND revisado_en IS NOT NULL`, [n.id, correo || 'carrusel']);
  await pdb.actualizar(n.id, { wa_carrusel: tanda.map((o) => o.i), wa_texto: mensaje, revision_estado: 'whatsapp_enviado', estado: 'contactado',
    ...(n.operadora ? {} : { operadora: correo || (await import('./operadora.js')).CORREO_OPERADORA() }) });
  import('./ghl_embudo.js').then((g) => g.sincronizarUno(n.id)).catch(() => {});
  console.log(`[carrusel] enviado ${n.folio} (${tanda.map((o) => o.i).join(',')}) por ${correo || '-'}`);
  return { ok: true, enviados: tanda.map((o) => o.i), a: `+${cel}` };
}

/** "BAJA", tal como se lo pide el mensaje. No cuenta dentro de otra frase. */
export const pideBaja = (t) => /^(por favor )?baja( por favor| gracias)?$/.test(String(t || '').toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim());

/**
 * ¿No quiere que le escribamos más? El mensaje nuevo ya no pide la palabra BAJA: dice "Si no les interesa, nos avisan y no les volvemos a escribir"
 * (30-dic-2026), así que cada quien lo contesta a su manera. → 'baja' (claro: no se le escribe más) | 'duda' (decide una persona) | null
 * - Lo claro tiene que ser el mensaje completo: "No me interesa publicar en redes, pero la página sí" no es baja.
 * - Lo que aquí no se reconozca lo ve además el clasificador de cada mensaje (whatsapp.js, SISTEMA_TEMA, no_escribir): también decide una persona.
 * - primera: es lo primero que contesta. Ahí "No, gracias" es la respuesta a ese mensaje; a media plática contesta cualquier otra pregunta
 *   ("¿quieres cambiar algo más?"), y solo es baja si pide que no le escriban.
 */
const CORTESIA = /\b(?:hola|buen(?:os|as)?(?: (?:dias?|tardes?|noches?))?|muchas gracias|mil gracias|gracias|por favor|porfa(?:vor)?|disculpen?|perdon|oigan?|la verdad|saludos|amig[oa]s?|senorita|yesica)\b/g;
const MAS = '(?: (?:mas|nada|nada mas|mensajes|mas mensajes))?';
/** Pide que no se le escriba: vale en cualquier momento. */
const NO_ESCRIBAN = [
  /^(?:(?:me|nos) (?:das?|dan|pueden dar|puede dar) de |(?:quiero|queremos|solicito) (?:la |darme de |darnos de )?|den?(?:me|nos) de )?baja$/, /^stop$/,
  new RegExp(`^(?:ya )?no (?:me|nos) (?:vuelvan?|vuelvas) a (?:escribir|mandar|contactar|molestar|enviar)${MAS}$`),
  new RegExp(`^(?:ya )?no (?:me|nos) (?:escriban?|escribas|manden?|mandes|envien?|envies|contacten?|contactes|molesten?|molestes)${MAS}$`),
  /^(?:ya )?no (?:quiero|queremos|deseo|deseamos)(?: recibir)? (?:mas )?mensajes(?: suyos| de ustedes)?$/, new RegExp(`^(?:ya )?no (?:quiero|queremos|autorizo|autorizamos) que (?:me|nos) (?:escriban|manden|envien|contacten)${MAS}$`),
  /^(?:ya )?dejen? de (?:escribir(?:me|nos)?|mandar(?:me|nos)?(?: mensajes)?|molestar(?:me|nos)?)$/,
  new RegExp(`^(?:ya )?no (?:manden?|escriban?|envien?|molesten?)${MAS}$`), /^(?:favor de )?no volver a (?:escribir|mandar|contactar|molestar)(?:me|nos)?$/, /^(?:le |les )?(?:pido|pedimos)(?: que)? no (?:me|nos) (?:escriban?|manden?|envien?)(?: (?:mas )?mensajes)?$/, /^dejen?(?:me|nos) en paz$/,
  /^(?:borren?|eliminen?|quiten?|saquen?)(?:me|nos) de (?:sus?|las?|los|esta) (?:lista|listas|contactos|base|base de datos)$/,
];
/** Contesta que no al primer mensaje. */
const NO_QUIERE = [/^(?:ya )?no (?:me|nos) interesan?(?: (?:nada|eso|esto|ya|para nada|su servicio|sus servicios|la propuesta|su propuesta))?$/, /^no (?:estoy|estamos) interesad[oa]s?$/, /^(?:ya )?no (?:quiero|queremos|deseo|deseamos)(?: nada(?: mas)?)?$/, /^no$/, /^(?:borren?|eliminen?|quiten?) (?:mi|nuestro|este) (?:numero|contacto|telefono)$/];
/** Algo de eso, sin ser claro. A media plática: solo si habla de no interesarle o de que no le escriban. */
const QUIZA = /\bno (?:me |nos )?(?:interesa|escrib|molest|contact|vuelv|autoriz)|\bno (?:estoy|estamos) interesad|\bno (?:me|nos) (?:mand|envi)\w* (?:mas|nada)|\b(?:baja|stop|spam)\b|\b(?:report|bloque|denunci)[a-z]*r(?:los|las|me|nos)?\b|\b(?:quien|como|donde) (?:les |le )?(?:dio|dieron|consiguieron|obtuvieron|sacaron)\b|\bdej(?:en?|ar) de (?:escrib|mand|molest|envi)|\b(?:quit|elimin|sac|saqu|borr)[a-z]* (?:de )?(?:su|la|esta|mi|nuestro|este) (?:lista|numero|contactos?|telefono)\b|\ben paz\b|\bnumero equivocado\b/;
const QUIZA_PRIMERA = /^(?:ya )?no\b|\bpero no\b|\b(?:por (?:el momento|ahora)|de momento|ahorita|ahora|asi estamos) (?:no|bien)\b/;
export function quiereBaja(texto, { primera = true } = {}) {
  const t = String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), solo = (y) => y.replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim(), sin = (y) => solo(solo(y).replace(CORTESIA, ' '));
  const entero = solo(t), x = sin(t), claro = (y) => NO_ESCRIBAN.some((r) => r.test(y)) || (primera && NO_QUIERE.some((r) => r.test(y)));
  // Dos frases que dicen lo mismo ("No gracias. No nos interesa.") también cuentan.
  const partes = t.split(/[.,;!\n]+/).map(sin).filter(Boolean);
  // "No, me interesa" y "No, manden más" dicen lo contrario sin la coma: ahí cuenta cada parte por separado.
  const coma = /^[^a-z]*(?:[a-z ]*[^a-z ]\s*)?no\s*[^a-z\s]/.test(t);
  if (!t.includes('?') && x && ((!coma && claro(x)) || (partes.length && partes.every(claro)))) return 'baja';
  return entero.length <= 300 && (QUIZA.test(entero) || (primera && QUIZA_PRIMERA.test(x))) ? 'duda' : null;
}
