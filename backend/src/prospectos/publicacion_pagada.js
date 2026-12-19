// Publicación automática al pagar (17-dic-2026, Sebastián: sí a la compra automática del dominio en cada pago confirmado,
// hasta $50 MXN por dominio). Antes el pago solo quedaba anotado y alguien tenía que comprar y publicar a mano.
//   pago confirmado → propuesta elegida → compra del dominio (dominio/compra.js, con tope) → sitio en vivo con la página
//   aprobada (panel/propuesta_fija.js) → avisos a la operadora (y al cliente, con el interruptor 'entrega').
// Estado en prospeccion.negocios.publicar_estado. NULL = cliente anterior a esto: nunca se le compra nada solo.
//   pendiente → comprando → publicando → publicada
//   falta_opcion / falta_dominio: se retoma solo en cuanto el cliente lo dice (Ari) o toca "Me gusta esta".
//   revision: se detuvo y la operadora ya fue avisada. · prueba: pago de prueba de Stripe, no compra.
import * as pdb from './db.js';
import * as edb from '../entrevista/db.js';
import { OFERTA } from './oferta.js';

export const EN_CURSO = ['comprando', 'publicando', 'publicada', 'revision'];
const MAX_INTENTOS = 5;

let listo = false;
export async function migrarPublicacion({ q = pdb.q } = {}) {
  if (listo) return;
  for (const col of ['publicar_estado text', 'publicar_en timestamptz', 'publicar_intentos int NOT NULL DEFAULT 0', 'publicar_error text']) await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS ${col}`);
  listo = true;
}

const R = () => import('./rutas.js');
const poner = (id, estado, extra = {}) => pdb.actualizar(id, { publicar_estado: estado, publicar_en: new Date(), publicar_error: null, ...extra });
async function avisarEquipoDe(n, lineas) {
  const { avisarOperadora } = await import('./telegram_revision.js');
  await avisarOperadora(n, lineas).catch((err) => console.error('[publicacion] aviso', n.folio, err.message));
}

/** Número con el que el negocio ve la propuesta i (las ordena el puntaje de la operadora). */
export async function numeroVisible(n, i) {
  const pos = (await R()).visibles(n).findIndex((x) => x.i === Number(i)) + 1;
  return pos || Number(i);
}

/** Deja la propuesta i como la elegida en el negocio y en su sesión. → letra | null si la sesión no la conoce */
export async function guardarEleccion(n, i, { comentario = '' } = {}) {
  const { letraDe } = await R();
  const letra = letraDe(n, i);
  await pdb.actualizar(n.id, { opcion_elegida: i });
  const e = n.entrevista_id ? await edb.obtener(n.entrevista_id) : null;
  const p = e?.brief?.marca?.propuestas;
  const op = (p?.opciones || []).find((o) => (o.letra || o.etiqueta) === letra);
  if (!op) return null;
  const brief = { ...e.brief, marca: { ...e.brief.marca, ...(op.estilo ? { estilo: op.estilo } : {}), propuestas: { ...p, estado: 'elegida', elegido: op.etiqueta || op.letra, colores_de: null, comentario } } };
  await edb.guardar(e.id, { brief });
  return letra;
}

/** La propuesta que se publica: la que eligió o, si solo tiene una visible, esa. → número interno | null */
async function propuestaAPublicar(n) {
  const { visibles } = await R();
  const v = visibles(n);
  const el = Number(n.opcion_elegida);
  if (el >= 1 && el <= (n.opciones || []).length) return el;
  return v.length === 1 ? v[0].i : null;
}

/** Al confirmarse el pago, antes de la bienvenida: marca el trabajo (lo retoma el cron si el servicio se reinicia). */
export async function alPagar(n, { prueba = false, cobrado = true } = {}) {
  await migrarPublicacion();
  if (prueba) { await poner(n.id, 'prueba'); return { linea: '🧪 Pago de PRUEBA de Stripe: no se compra dominio ni se publica.' }; }
  if (!cobrado) { await poner(n.id, 'revision', { publicar_error: 'sin cobro' }); return { linea: '⚠️ Stripe no cobró nada en este pago, así que no compré el dominio. Revísalo antes de publicar.' }; }
  const i = await propuestaAPublicar(n);
  if (i && !n.opcion_elegida) await guardarEleccion(n, i, { comentario: 'La única que tenía visible al pagar' });
  await poner(n.id, 'pendiente', { publicar_intentos: 0 });
  const falta = [!i && 'cuál de sus propuestas quiere', !n.dominio_elegido && 'qué dominio quiere'].filter(Boolean);
  return { linea: falta.length ? `⏳ Para publicar falta que diga ${falta.join(' y ')}. En cuanto se lo diga a Ari, compro el dominio y publico.`
    : `⚙️ Estoy comprando ${n.dominio_elegido} y publicando su Opción ${await numeroVisible(n, i)}. Te aviso cuando quede.` };
}

/**
 * Da el siguiente paso de un cliente que ya pagó. Se puede llamar las veces que sea: solo una ejecución compra.
 * → { estado, motivo? }
 */
export async function avanzar(negocioId, { compra = null, cabe = null } = {}) {
  await migrarPublicacion();
  const tomado = (await pdb.q(`UPDATE prospeccion.negocios SET publicar_estado='comprando', publicar_en=now()
    WHERE id=$1 AND pago_estado='pagado' AND (publicar_estado IN ('pendiente','falta_opcion','falta_dominio')
      OR (publicar_estado='comprando' AND publicar_en < now() - interval '15 minutes')) RETURNING *`, [negocioId])).rows[0];
  if (!tomado) return { estado: (await pdb.porId(negocioId))?.publicar_estado || null, motivo: 'nada que hacer' };
  const n = tomado;
  try {
    const i = await propuestaAPublicar(n);
    if (!i) { await poner(n.id, 'falta_opcion'); return { estado: 'falta_opcion' }; }
    const letra = await guardarEleccion(n, i, { comentario: `Publicada al pagar (Opción ${await numeroVisible(n, i)})` });
    if (!letra) return detener(n, 'la propuesta que eligió no está en su sesión; hay que publicarla a mano');
    const C = compra || await import('../dominio/compra.js');
    // ¿Ya hay una compra en marcha (reintento después de un corte)? Nunca se compran dos.
    const previa = (await edb.q(`SELECT id, dominio, estado FROM dominios_compras WHERE entrevista_id=$1 AND estado NOT IN ('reembolsada','pago_vencido') ORDER BY creado DESC LIMIT 1`, [n.entrevista_id])).rows[0];
    if (previa) {
      if (previa.estado === 'cotizada') await C.registrarIncluida(previa.id);
      await poner(n.id, previa.estado === 'lista' ? 'publicada' : previa.estado === 'requiere_revision' ? 'revision' : 'publicando');
      return { estado: 'publicando', compra_id: previa.id };
    }
    if (!n.dominio_elegido) { await poner(n.id, 'falta_dominio'); return { estado: 'falta_dominio' }; }
    let cot;
    try { cot = await C.cotizarParaCliente(n.dominio_elegido); }
    catch (err) {
      if (err.codigo === 'no_disponible') return otroDominio(n, `${n.dominio_elegido} ya no está libre`);
      throw err;
    }
    const entra = cabe || (await import('../entrevista/dominio.js')).cabeIncluido;
    if (!entra(cot.precio)) return otroDominio(n, `${n.dominio_elegido} cuesta $${Math.ceil(cot.precio.neto_mxn)} MXN y el tope para comprarlo solo es menor a $50`);
    const e = await edb.obtener(n.entrevista_id);
    const id = await C.crearCompra(e, { dominio: n.dominio_elegido, titularidad: 'iaprop', cotizacion: cot.cotizacion, precio: { ...cot.precio, incluido: true, oferta: OFERTA } });
    await poner(n.id, 'publicando');
    await C.registrarIncluida(id);
    return { estado: 'publicando', compra_id: id };
  } catch (err) {
    console.error('[publicacion]', n.folio, err.message);
    const intentos = (n.publicar_intentos || 0) + 1;
    if (intentos >= MAX_INTENTOS) return detener(n, `falló ${intentos} veces: ${err.message}`);
    await poner(n.id, 'pendiente', { publicar_intentos: intentos, publicar_error: String(err.message).slice(0, 300) });
    return { estado: 'pendiente', motivo: err.message };
  }
}

async function detener(n, motivo) {
  await poner(n.id, 'revision', { publicar_error: motivo.slice(0, 300) });
  await avisarEquipoDe(n, [`⚠️ *${n.nombre}* ya pagó y no pude publicar su página: ${motivo}.`]);
  return { estado: 'revision', motivo };
}
async function otroDominio(n, motivo) {
  await poner(n.id, 'falta_dominio', { dominio_elegido: null, publicar_error: motivo });
  await avisarEquipoDe(n, [`⚠️ *${n.nombre}* ya pagó, pero no compré su dominio: ${motivo}.`, 'Pregúntale por otro. Si se lo dice a Ari por WhatsApp, lo compro y publico solo.']);
  return { estado: 'falta_dominio', motivo };
}

// Avisos de la compra y de la entrega (entrevista/avisos.js) que le tocan al cliente que pagó por WhatsApp.
const PARA_CLIENTE = new Set(['dominio_registrado', 'dominio_listo', 'dominio_reembolsado', 'dominio_revision', 'acceso_entregado']);

/** Un aviso de la sesión de un prospecto que pagó: actualiza su estado y sale por WhatsApp o a la operadora. */
export async function alAvisar(e, textos, { evento = '' } = {}, { enviar = null, encendida = null } = {}) {
  const id = Number(e?.metadata?.prospecto?.negocio_id);
  if (!id || !PARA_CLIENTE.has(evento)) return null;
  await migrarPublicacion();
  const n = await pdb.porId(id);
  if (!n || n.pago_estado !== 'pagado') return null;
  if (evento === 'dominio_listo') await poner(n.id, 'publicada');
  if (evento === 'dominio_reembolsado') await poner(n.id, 'falta_dominio', { dominio_elegido: null });
  if (evento === 'dominio_revision') await poner(n.id, 'revision');
  const texto = textos.join('\n\n');
  const prendida = encendida ?? await (await import('./automaticos.js')).encendido('entrega').catch(() => false);
  let nota;
  if (n.wa_humano) nota = `La conversación la llevas tú. Mándale esto:\n\n${texto}`;
  else if (!prendida) nota = `Mándale esto por WhatsApp (si contestas este aviso, Ari se apaga con ese cliente; /ari la vuelve a prender):\n\n${texto}`;
  else {
    try { await (enviar || (await import('./whatsapp.js')).enviarTexto)(n, texto); nota = `🤖 Ari le dijo:\n\n${texto}`; }
    catch (err) { nota = `⚠️ No se le pudo mandar (${err.message.slice(0, 100)}). Mándale tú esto:\n\n${texto}`; }
  }
  const titulo = { dominio_registrado: `🌐 Ya compré ${n.dominio_elegido} para *${n.nombre}*.`, dominio_listo: `🎉 La página de *${n.nombre}* ya está publicada.`,
    dominio_reembolsado: `⚠️ No se pudo registrar el dominio de *${n.nombre}*.`, dominio_revision: `⚠️ El dominio de *${n.nombre}* necesita revisión.`, acceso_entregado: `🔑 Acceso al panel de *${n.nombre}*.` }[evento];
  await avisarEquipoDe(n, [titulo, nota]);
  return { nota };
}

/** Avisos internos (compra detenida, renovación sin apagar…) de un prospecto que pagó: también a la operadora. */
export async function alAvisarEquipo(entrevistaId, asunto, texto) {
  const e = await edb.obtener(entrevistaId);
  const id = Number(e?.metadata?.prospecto?.negocio_id);
  const n = id ? await pdb.porId(id) : null;
  if (!n || n.pago_estado !== 'pagado') return;
  await migrarPublicacion();
  if (/requiere revisión/i.test(asunto)) await poner(n.id, 'revision', { publicar_error: texto.slice(0, 300) });
  await avisarEquipoDe(n, [`⚠️ *${n.nombre}* · ${asunto}`, texto]);
}

/** Cada 10 min, junto con las compras de dominio: lo que quedó a medias por un error o un reinicio. */
export async function cronPublicacion() {
  if (!pdb.activo()) return;
  await pdb.migrar(); await (await import('./whatsapp.js')).migrarWhatsapp(); await migrarPublicacion();
  const rs = (await pdb.q(`SELECT id, entrevista_id, publicar_estado FROM prospeccion.negocios WHERE pago_estado='pagado' AND
    ((publicar_estado='pendiente' AND publicar_en < now() - interval '2 minutes') OR (publicar_estado='comprando' AND publicar_en < now() - interval '15 minutes') OR publicar_estado='publicando') LIMIT 20`)).rows;
  for (const r of rs) {
    if (r.publicar_estado !== 'publicando') { await avanzar(r.id).catch((err) => console.error('[publicacion] cron', r.id, err.message)); continue; }
    const c = (await edb.q(`SELECT estado FROM dominios_compras WHERE entrevista_id=$1 ORDER BY creado DESC LIMIT 1`, [r.entrevista_id])).rows[0];
    if (c?.estado === 'lista') await poner(r.id, 'publicada');
  }
}

/** Lo que Ari puede decir del avance (va en su ESTADO). */
export const textoAvance = (estado) => ({
  pendiente: 'se está preparando la compra de su dominio', comprando: 'se está comprando su dominio', publicando: 'su dominio se está registrando y conectando; su página se publica sola al terminar (suele tardar menos de una hora)',
  publicada: 'su página ya está publicada en su dominio', falta_opcion: 'falta que diga cuál propuesta se publica', falta_dominio: 'falta que elija su dominio', revision: 'una persona del equipo está revisando un detalle',
}[estado] || null);
