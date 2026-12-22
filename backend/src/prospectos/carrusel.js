// Carrusel de WhatsApp (13-dic-2026, Sebastián: "un carrusel con miniaturas de las opciones", "muestra solo tres y vamos a
// poner el botón ver tres diseños más", y que Jessica lo envíe "tocando un botón de Telegram o del chat web").
// 1. Plantilla de Meta "propuesta_carrusel": texto de presentación + 3 tarjetas, cada una con la miniatura de un diseño,
//    botón "Ver diseño" (liga a ese diseño) y respuesta rápida "Ver 3 diseños más". Se manda a revisión al arrancar.
// 2. enviarCarrusel: la operadora la manda por la API de YCloud desde el número de Intiviso (coexistencia: se ve en la app
//    de WhatsApp Business y Ari contesta). Van los 3 diseños mejor calificados por ella.
// 3. Si el negocio toca "Ver 3 diseños más" (ya dentro de las 24 horas), le llegan los 3 siguientes sin plantilla, hasta
//    acabarlos.
// Todo queda APAGADO hasta que Meta apruebe la plantilla y Sebastián encienda el interruptor 'carrusel'.
import crypto from 'node:crypto';
import * as pdb from './db.js';
import { visibles } from './rutas.js';
import { DOMINIOS } from './correos.js';
import { conLigaUnica } from './ligas.js';

export const PLANTILLA_CARRUSEL_NOMBRE = 'propuesta_carrusel';
export const POR_CARRUSEL = 3;
export const BOTON_MAS = 'Ver 3 diseños más';
export const BOTON_VER = 'Ver diseño';
export const CUERPO_CARRUSEL = 'Hola, {{1}} 👋 Soy {{2}}, de Intiviso. Le preparamos sin costo varios diseños de página web para su negocio con sus fotos de Google. Aquí van los 3 que más nos gustan; todos están en {{3}} y en cada tarjeta puede pedir 3 más. Si alguno le gusta, contésteme por aquí y le cuento cómo dejarlo publicado con su propio dominio. Si no le interesa, responda BAJA.';
export const CUERPO_TARJETA = 'Diseño {{1}} de su nueva página web.';
// Variante con calentamiento (16-dic-2026, Sebastián): un día antes la operadora comentó su publicación estrella y el
// WhatsApp lo menciona. {{3}} es la referencia corta a esa publicación ("su foto del pan de elote en Instagram").
export const PLANTILLA_CARRUSEL_COMENTARIO = 'propuesta_carrusel_comentario';
export const CUERPO_CARRUSEL_COMENTARIO = 'Hola, {{1}} 👋 Soy {{2}}, de Intiviso. Ayer le dejamos un comentario en {{3}} y nos inspiró a prepararle sin costo varios diseños de página web para su negocio. Aquí van los 3 que más nos gustan; todos están en {{4}} y en cada tarjeta puede pedir 3 más. Si alguno le gusta, contésteme por aquí y le cuento cómo dejarlo publicado con su propio dominio. Si no le interesa, responda BAJA.';

const dom = () => DOMINIOS()[0];
const API = () => (process.env.YCLOUD_API_URL || 'https://api.ycloud.com/v2').replace(/\/$/, '');
const KEY = () => process.env.YCLOUD_API_KEY || '';
const FROM = () => `+${String(process.env.YCLOUD_FROM || '525535753914').replace(/\D/g, '')}`;
const IDIOMA = () => process.env.YCLOUD_IDIOMA || 'es_MX';

/** Definición de la plantilla para Meta; `imagen` es una miniatura real de ejemplo (png público). */
export function defCarrusel(imagen, { dominio = dom(), comentario = false } = {}) {
  const tarjeta = {
    components: [
      { type: 'HEADER', format: 'IMAGE', example: { header_url: [imagen] } },
      { type: 'BODY', text: CUERPO_TARJETA, example: { body_text: [['1']] } },
      { type: 'BUTTONS', buttons: [
        { type: 'URL', text: BOTON_VER, url: `https://${dominio}/p/{{1}}`, example: [`https://${dominio}/p/ab12cd/1`] },
        { type: 'QUICK_REPLY', text: BOTON_MAS },
      ] },
    ],
  };
  return {
    nombre: comentario ? PLANTILLA_CARRUSEL_COMENTARIO : PLANTILLA_CARRUSEL_NOMBRE, categoria: 'MARKETING',
    componentes: [
      comentario
        ? { type: 'BODY', text: CUERPO_CARRUSEL_COMENTARIO, example: { body_text: [['Taquería Los Arcos', 'Jessica', 'su foto de los tacos de cochinita en Instagram', `https://${dominio}/p/ab12cd`]] } }
        : { type: 'BODY', text: CUERPO_CARRUSEL, example: { body_text: [['Taquería Los Arcos', 'Jessica', `https://${dominio}/p/ab12cd`]] } },
      { type: 'CAROUSEL', cards: Array.from({ length: POR_CARRUSEL }, () => tarjeta) },
    ],
  };
}

/** Texto que se guarda en la plática (lo que el negocio lee arriba de las tarjetas). */
export const textoCarrusel = (v) => (v.referencia
  ? CUERPO_CARRUSEL_COMENTARIO.replace('{{1}}', v.negocio).replace('{{2}}', v.operadora).replace('{{3}}', v.referencia).replace('{{4}}', v.liga)
  : CUERPO_CARRUSEL.replace('{{1}}', v.negocio).replace('{{2}}', v.operadora).replace('{{3}}', v.liga));

/** Cuerpo para YCloud /whatsapp/messages/sendDirectly. tarjetas: [{numero, ruta: 'folio/i', imagen}] */
export function cuerpoCarrusel(destino, { negocio, operadora, liga, folio, tarjetas, referencia = null }) {
  return {
    from: FROM(), to: `+${String(destino).replace(/\D/g, '')}`, type: 'template', externalId: `cr-${crypto.randomUUID()}`,
    template: {
      name: referencia ? PLANTILLA_CARRUSEL_COMENTARIO : PLANTILLA_CARRUSEL_NOMBRE, language: { code: IDIOMA() },
      components: [
        { type: 'body', parameters: (referencia ? [negocio, operadora, referencia, liga] : [negocio, operadora, liga]).map((text) => ({ type: 'text', text: String(text) })) },
        { type: 'carousel', cards: tarjetas.map((t, k) => ({ card_index: k, components: [
          { type: 'header', parameters: [{ type: 'image', image: { link: t.imagen } }] },
          { type: 'body', parameters: [{ type: 'text', text: String(t.numero) }] },
          { type: 'button', sub_type: 'url', index: 0, parameters: [{ type: 'text', text: t.ruta }] },
          { type: 'button', sub_type: 'quick_reply', index: 1, parameters: [{ type: 'payload', payload: `mas:${folio}` }] },
        ] })) },
      ],
    },
  };
}

/** Siguiente carrusel (sin plantilla, dentro de las 24 horas): tarjetas con liga, sin respuesta rápida (Meta no las mezcla). */
export function cuerpoMas(destino, { texto, tarjetas }) {
  const base = { from: FROM(), to: `+${String(destino).replace(/\D/g, '')}`, type: 'interactive' };
  if (tarjetas.length === 1) {
    const t = tarjetas[0];
    return { ...base, interactive: { type: 'cta_url', header: { type: 'image', image: { link: t.imagen } }, body: { text: texto },
      action: { name: 'cta_url', parameters: { display_text: BOTON_VER, url: t.url } } } };
  }
  return { ...base, interactive: { type: 'carousel', body: { text: texto }, action: { cards: tarjetas.map((t, k) => ({
    card_index: k, type: 'cta_url', header: { type: 'image', image: { link: t.imagen } }, body: { text: `Diseño ${t.numero} de su nueva página web.` },
    action: { name: 'cta_url', parameters: { display_text: BOTON_VER, url: t.url } } })) } } };
}

/** Botón para pedir los siguientes (mensaje aparte: el carrusel libre no deja mezclar liga y respuesta rápida). */
export function cuerpoBotonMas(destino, { folio, quedan }) {
  return { from: FROM(), to: `+${String(destino).replace(/\D/g, '')}`, type: 'interactive', interactive: { type: 'button',
    body: { text: `Tenemos ${quedan} ${quedan === 1 ? 'diseño más' : 'diseños más'} para su negocio. ¿Quiere verlos?` },
    action: { buttons: [{ type: 'reply', reply: { id: `mas:${folio}`, title: quedan >= POR_CARRUSEL ? BOTON_MAS : quedan === 1 ? 'Ver 1 diseño más' : `Ver ${quedan} diseños más` } }] } } };
}

/** ¿El negocio pidió los siguientes? (botón de la plantilla, botón del mensaje o el mismo texto escrito). */
export function pideMas(m) {
  if (/^mas:/.test(String(m?.payload || ''))) return true;
  const t = String(m?.texto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  return /^ver (\d+ )?disenos? mas$/.test(t);
}

/** Qué diseños van en el siguiente carrusel: los visibles (ordenados por puntaje) que aún no se le mostraron. */
export function siguientes(n, mostradas) {
  const ya = new Set((mostradas || []).map(Number));
  const resto = visibles(n).filter((o) => !ya.has(o.i));
  return { tanda: resto.slice(0, POR_CARRUSEL), quedan: Math.max(0, resto.length - POR_CARRUSEL) };
}

/* ---------------- Con red y base ---------------- */

async function ycloud(ruta, cuerpo, { fetchFn = fetch } = {}) {
  if (!KEY()) throw new Error('Falta YCLOUD_API_KEY en el servicio api');
  const r = await fetchFn(`${API()}${ruta}`, { method: 'POST', headers: { 'X-API-Key': KEY(), 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`YCloud ${ruta} ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
  return j;
}

/** Miniatura de un diseño: captura de computadora (lo de arriba de la página), png público del servicio render. */
export async function miniatura(n, i) {
  const { captura } = await import('../generador/revision_visual.js');
  return captura(`https://${dom()}/p/${n.folio}/${i}?vista=1`, { ancho: 1280 });
}

export async function migrarCarrusel() {
  await pdb.migrar();
  await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS wa_carrusel jsonb`);
}

/** Crea la plantilla en YCloud si no existe (usa la miniatura de una propuesta real como ejemplo para Meta). */
export async function configurarCarrusel({ fetchFn, comentario = false } = {}) {
  const Y = await import('./ycloud_config.js');
  const nombre = comentario ? PLANTILLA_CARRUSEL_COMENTARIO : PLANTILLA_CARRUSEL_NOMBRE;
  const e = await Y.refrescarPlantillaExtra(nombre, { fetchFn, forzar: true });
  if (e.estado && e.estado !== 'NO_EXISTE' && !e.estado.startsWith('ERROR')) return { ok: true, ya: true, nombre, estado: e.estado, motivo: e.motivo || null };
  const n = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token IS NOT NULL AND jsonb_array_length(coalesce(opciones, '[]'::jsonb)) > 0 AND NOT baja ORDER BY resenas DESC NULLS LAST LIMIT 1`)).rows[0];
  const imagen = n ? await miniatura(n, visibles(n)[0]?.i || 1) : null;
  if (!imagen) return { ok: false, nombre, error: 'no se pudo tomar la miniatura de ejemplo' };
  return Y.configurarPlantillaExtra(defCarrusel(imagen, { comentario }), { fetchFn });
}

/** ¿Meta ya aprobó la variante que menciona el comentario? Sin aprobar, el carrusel sale con la plantilla de siempre. */
export async function comentarioAprobado() {
  if (!KEY()) return false;
  const Y = await import('./ycloud_config.js');
  return (await Y.refrescarPlantillaExtra(PLANTILLA_CARRUSEL_COMENTARIO).catch(() => ({}))).estado === 'APPROVED';
}

/** ¿Se puede mandar? Interruptor de Sebastián + plantilla aprobada por Meta + llave de YCloud. → {listo, motivo} */
export async function estadoCarrusel() {
  const [{ encendido }, Y] = await Promise.all([import('./automaticos.js'), import('./ycloud_config.js')]);
  if (!KEY()) return { listo: false, motivo: 'falta la llave de YCloud' };
  const e = await Y.refrescarPlantillaExtra(PLANTILLA_CARRUSEL_NOMBRE).catch(() => ({}));
  if (e.estado !== 'APPROVED') return { listo: false, motivo: `Meta aún no aprueba la plantilla del carrusel (${e.estado || 'sin dato'})` };
  if (!(await encendido('carrusel'))) return { listo: false, motivo: 'el envío del carrusel está apagado; lo enciende Sebastián' };
  return { listo: true };
}

/**
 * La operadora manda el carrusel (botón de Telegram, chat de revisión o /arranque). Una sola vez por negocio.
 * deps: { estado, enviar(cuerpo), miniatura(n,i), operadora(n) } para las pruebas.
 */
export async function enviarCarrusel(n, { correo = null, nombre = null, referencia = null, deps = {} } = {}) {
  const est = await (deps.estado || estadoCarrusel)();
  if (!est.listo) return { ok: false, motivo: est.motivo };
  const A = await import('./arranque.js');
  const O = await import('./operadora.js');
  const cel = A.celular(n);
  if (!cel) return { ok: false, motivo: 'este negocio no tiene celular' };
  if (n.baja) return { ok: false, motivo: 'pidió no recibir mensajes' };
  const ops = visibles(n);
  if (ops.length < A.MINIMO_OPCIONES) return { ok: false, motivo: `tiene ${ops.length} diseños visibles y la regla pide al menos ${A.MINIMO_OPCIONES}` };
  await migrarCarrusel();
  const tanda = ops.slice(0, POR_CARRUSEL);
  const imagenes = await Promise.all(tanda.map((o) => (deps.miniatura || miniatura)(n, o.i)));
  if (imagenes.some((x) => !x)) return { ok: false, motivo: 'no se pudieron tomar las miniaturas de los diseños; intenta otra vez' };
  const operadora = nombre || O.nombreOperadora(correo || n.operadora || O.CORREO_OPERADORA());
  // La mención del comentario solo si Meta ya aprobó esa variante.
  const ref = referencia && (await (deps.comentarioAprobado || comentarioAprobado)().catch(() => false)) ? String(referencia).slice(0, 80) : null;
  const { liga, codigo } = await conLigaUnica(n, { liga: `https://${dom()}/p/${n.folio}` }, { canal: 'whatsapp' });
  const v = { negocio: n.nombre, operadora, liga, folio: n.folio, referencia: ref,
    tarjetas: tanda.map((o, k) => ({ numero: k + 1, ruta: `${n.folio}/${codigo ? `${codigo}/` : ''}${o.i}`, imagen: imagenes[k] })) };
  const texto = textoCarrusel(v);
  // Apartado: si ya hay un primer WhatsApp (a mano, plantilla o carrusel), no se manda otro.
  const r0 = await pdb.q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,'enviando',$3)
    ON CONFLICT (negocio_id, canal, paso) DO NOTHING RETURNING id`, [n.id, cel, JSON.stringify({ texto, codigo, carrusel: true, por: correo })]);
  if (!r0.rows.length) return { ok: false, motivo: 'a este negocio ya se le escribió por WhatsApp' };
  let r;
  try { r = await (deps.enviar || ((c) => ycloud('/whatsapp/messages/sendDirectly', c)))(cuerpoCarrusel(cel, v)); }
  catch (err) {
    await pdb.q(`DELETE FROM prospeccion.envios WHERE id=$1`, [r0.rows[0].id]);
    console.error('[carrusel] envío', n.folio, err.message);
    return { ok: false, motivo: `YCloud no lo aceptó: ${err.message.slice(0, 200)}` };
  }
  await pdb.q(`UPDATE prospeccion.envios SET estado='enviado', detalle = detalle || $2::jsonb WHERE id=$1`, [r0.rows[0].id, JSON.stringify({ ycloud_id: r?.id || null, enviado: new Date().toISOString() })]);
  await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,'plantilla',$2,$3)`, [n.id, texto, r?.id || null]);
  await pdb.actualizar(n.id, { wa_carrusel: tanda.map((o) => o.i), wa_texto: texto, revision_estado: 'whatsapp_enviado', estado: 'contactado',
    ...(n.operadora ? {} : { operadora: correo || O.CORREO_OPERADORA() }) });
  import('./ghl_embudo.js').then((g) => g.sincronizarUno(n.id)).catch(() => {});
  console.log(`[carrusel] enviado ${n.folio} (${tanda.map((o) => o.i).join(',')})`);
  return { ok: true, enviados: tanda.map((o) => o.i), a: `+${cel}` };
}

/** El negocio tocó "Ver 3 diseños más": le llegan los siguientes. → {mandadas, quedan} | {acabadas: true} */
export async function mandarMas(n, { deps = {} } = {}) {
  const enviar = deps.enviar || ((c) => ycloud('/whatsapp/messages/sendDirectly', c));
  const W = await import('./whatsapp.js');
  const destino = (await pdb.q(`SELECT destino FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0`, [n.id])).rows[0]?.destino;
  if (!destino) return { error: 'sin WhatsApp' };
  const { tanda, quedan } = siguientes(n, n.wa_carrusel);
  const liga = `https://${dom()}/p/${n.folio}`;
  if (!tanda.length) {
    await W.enviarTexto(n, `Esos son todos los diseños que le preparamos. Aquí los puede ver juntos: ${liga}\n¿Cuál le gustó más?`);
    return { acabadas: true };
  }
  const yaVistas = (n.wa_carrusel || []).length;
  const imagenes = await Promise.all(tanda.map((o) => (deps.miniatura || miniatura)(n, o.i)));
  const { liga: suya } = await conLigaUnica(n, { liga }, { canal: 'respuesta' });
  const tarjetas = tanda.map((o, k) => ({ numero: yaVistas + k + 1, url: `${suya}/${o.i}`, imagen: imagenes[k] }));
  const texto = `Aquí van ${tanda.length === 1 ? 'otro diseño' : `${tanda.length} diseños más`} para ${n.nombre}. Si alguno le gusta, dígame cuál y le cuento cómo dejarlo publicado.`;
  try {
    if (imagenes.some((x) => !x)) throw new Error('sin miniaturas');
    const r = await enviar(cuerpoMas(destino, { texto, tarjetas }));
    await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,'ari',$2,$3)`, [n.id, `${texto} (${tarjetas.map((t) => `Diseño ${t.numero}: ${t.url}`).join(' · ')})`, r?.id || null]);
  } catch (err) {
    // Si el carrusel libre no sale, van las ligas en texto.
    console.error('[carrusel] más', n.folio, err.message);
    await W.enviarTexto(n, `${texto}\n${tarjetas.map((t) => `Diseño ${t.numero}: ${t.url}`).join('\n')}`);
  }
  await pdb.actualizar(n.id, { wa_carrusel: [...(n.wa_carrusel || []), ...tanda.map((o) => o.i)] });
  if (quedan) {
    const r = await enviar(cuerpoBotonMas(destino, { folio: n.folio, quedan })).catch((e) => { console.error('[carrusel] botón más', e.message); return null; });
    if (r) await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,'ari',$2,$3)`, [n.id, `Tenemos ${quedan} diseños más. [${BOTON_MAS}]`, r?.id || null]);
  }
  return { mandadas: tanda.map((o) => o.i), quedan };
}
