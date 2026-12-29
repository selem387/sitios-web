// Editor con chat de una propuesta (Sebastián, 14-dic-2026): pantalla dividida, chat a la izquierda y la propuesta a la
// derecha. Lo que se pide en el chat se aplica sobre el HTML de esa propuesta (editarHtml, con respaldo .orig la primera
// vez y .prev antes de cada cambio para "Deshacer") y la vista de la derecha se recarga en cuanto queda.
// Cada pedido se guarda en prospeccion.pedidos_operadora (canal 'editor'); de fondo, reglas_candidatas.js los clasifica
// para decidir si el cambio se queda solo en ese HTML o se vuelve una regla candidata del generador (Sebastián aprueba).
//
// Lo usan el equipo y el negocio (Sebastián, 14-dic-2026: "Lo puede usar el negocio también si quiere mejorar algo").
// Límites para el negocio: solo su propia propuesta (por su folio) y solo las que puede ver; antes de su primer cambio
// se guarda la versión que le mandamos (.negocio) y puede regresar a ella; tope de cambios por hora
// (PROSPECCION_EDITOR_TOPE_HORA, 12 por defecto); lo que pide un negocio se registra con canal 'negocio' y, como todo
// pedido, solo llega al generador si reglas_candidatas lo junta con otros y Sebastián aprueba la regla.
//
// Negocio, en su dominio de propuestas (timewins.site), sin cuenta: /p/<folio>/<n>/editar (+ /html, /pedir,
// /deshacer, /original) y /editar/trabajo/<id>; lo abre el botón "Pedir cambios" de la barra borrador.
// Equipo (operadores con cuenta de timewins.ai, mismo candado que /arranque):
//   GET  /editor/<folio>/<n>          la pantalla dividida
//   GET  /editor/<folio>/<n>/html     el HTML actual de la propuesta, sin barra borrador (lo que carga la vista)
//   POST /editor/<folio>/<n>/pedir    {texto} → {trabajo}
//   GET  /editor/trabajo/<id>         {estado: 'trabajando'|'listo'|'error', mensaje}
//   POST /editor/<folio>/<n>/deshacer regresa al HTML de antes del último cambio
import { enRecorrido } from './recorrido.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import * as pdb from './db.js';
import { DIR_PROPUESTAS } from '../generador/propuestas_html.js';
import { conCuadriculasCompletas } from '../generador/kit/cuadriculas.js';
import { letraDe, ocultas, visibles, paraNegocio, conRevision, ordenRevisor, sesion } from './rutas.js';
import { puntajesDe } from './puntajes.js';
import { DOMINIOS } from './correos.js';
import { botonSalir } from '../cuentas/salir.js';
import * as A from './asignacion.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const trabajos = new Map();
const limpiar = () => { const lim = Date.now() - 3600e3; for (const [k, v] of trabajos) if (v.t < lim) trabajos.delete(k); };

export const archivoDe = (n, i) => path.join(DIR_PROPUESTAS, n.token, `${letraDe(n, i)}.html`);
/** Versión del HTML de una propuesta (fecha de modificación en ms; null si no existe). */
export async function versionDe(n, i) { try { return Math.round((await fs.stat(archivoDe(n, i))).mtimeMs); } catch { return null; } }
export const numeroValido = (n, i) => Number.isInteger(i) && i >= 1 && i <= (n?.opciones || []).length;

export const PIDE_SLIDER = /slider|carrusel|portada|fotos?|im[aá]gen/i;
// Captura del slider con TODAS sus fotos, una debajo de otra, cada una con su recorte real (14-dic-2026: mostrar solo
// "la primera foto entera" dependía de la clase que pone el script y la captura salía con la foto 1 o vacía).
// Las clases "entera" ya quedaron puestas por el script con el tamaño real del slider antes de que entre este CSS.
export const CSS_SLIDER_ENTERA = '.sl{height:auto!important;min-height:0!important;max-height:none!important;aspect-ratio:auto!important;display:flex!important;flex-direction:column!important;gap:10px!important;overflow:visible!important;background:none!important}'
  + '.sl>.sl-d{position:relative!important;inset:auto!important;display:block!important;opacity:1!important;visibility:visible!important;clip-path:none!important;transform:none!important;z-index:1!important;width:100%!important;height:600px!important;flex:none!important;overflow:hidden!important;transition:none!important}'
  + '.sl>.sl-ctrl,.sl>.sl-car{display:none!important}';
export const capturaSlider = (url, cap) => cap(url, { ancho: 1366, selector: '.sl', css: CSS_SLIDER_ENTERA }).catch(() => null);

/**
 * Revisa con capturas (computadora y celular, antes y después) que el cambio pedido sí se vea (14-dic-2026: el editor
 * decía "Listo" en un cambio a las fotos del slider que no se veía). → { ok: true|false|null, nota }; null = no se pudo revisar.
 * 15-dic-2026: la captura era solo la primera pantalla y el modelo por defecto (el de la entrevista); un cambio en la
 * carta nunca salía y la revisión regresaba null ("no pude revisarlo con captura"). Ahora la página completa en tramos
 * (celular 3, computadora 2), con el modelo de las revisiones visuales, y el error se registra.
 */
export const TRAMOS = { cel: 3, pc: 2 };
const lista = (x) => [].concat(x || []).filter(Boolean);
export async function fotosPagina(url, cap) {
  const [pc, cel] = await Promise.all([cap(url, { ancho: 1366, tramos: TRAMOS.pc }).catch(() => null), cap(url, { ancho: 390, tramos: TRAMOS.cel }).catch(() => null)]);
  return { pc: lista(pc), cel: lista(cel) };
}
/**
 * Selector de la sección donde cambió el HTML (15-dic-2026): las capturas en tramos no cubren toda la página y un cambio
 * en la carta de Impala no salía en ninguna; con el selector se toma una captura justo de esa sección.
 * Busca el primer carácter distinto y el último elemento con id abierto antes de él (section, header, footer, main, div…).
 */
export function seccionCambiada(antes, despues) {
  const a = String(antes || ''), d = String(despues || '');
  let k = 0;
  while (k < a.length && k < d.length && a[k] === d[k]) k++;
  if (k >= d.length && k >= a.length) return null;
  const cuerpo = d.search(/<body\b/i);
  if (cuerpo < 0 || k < cuerpo) return null; // cambio en <head> (estilos): no hay una sección
  const re = /<(section|header|footer|main|article|div|ul|nav)\b[^>]*\sid="([A-Za-z][\w-]*)"/gi;
  let ultimo = null, m;
  while ((m = re.exec(d)) && m.index < k) ultimo = m[2];
  return ultimo ? `#${ultimo}` : null;
}

/**
 * ¿Las ediciones solo cambian textos (texto visible, alt, title o aria-label) y no etiquetas, clases ni estilos?
 * En ese caso el cambio se comprueba en el HTML: la revisión con captura no lo deshace (15-dic-2026: en Impala la IA
 * vio bien los 4 textos nuevos en la captura de la carta, pero contestó "no" porque esperaba ver los textos viejos).
 */
export function soloTexto(cambios) {
  const esqueleto = (h) => String(h || '').replace(/\s(alt|title|aria-label)="[^"]*"/g, ' $1=""').replace(/>[^<]*</g, '><').replace(/^[^<]*/, '').replace(/[^>]*$/, '');
  return Array.isArray(cambios) && cambios.length > 0 && cambios.every((c) => !/<style|<script|style=/i.test(`${c.buscar}${c.reemplazar}`) && esqueleto(c.buscar) === esqueleto(c.reemplazar));
}

export async function revisarCambio(url, pedido, resumen, antes, { captura = null, pedir = null, modelo = null, seccion = null } = {}) {
  const cap = captura || (await import('../generador/revision_visual.js')).captura;
  const pj = pedir || (await import('../entrevista/claude.js')).pedirJSON;
  const { pc, cel } = await fotosPagina(url, cap);
  if (!pc.length && !cel.length) return { ok: null, nota: 'no se pudo tomar la captura' };
  // Pedidos sobre fotos del slider: además, una captura del slider con todas sus fotos.
  const sl = PIDE_SLIDER.test(pedido) ? await capturaSlider(url, cap) : null; // todas las fotos del slider, una debajo de otra
  const [secPc, secCel] = seccion ? await Promise.all([cap(url, { ancho: 1366, selector: seccion }).catch(() => null), cap(url, { ancho: 390, selector: seccion }).catch(() => null)]) : [null, null];
  const contenido = [{ type: 'text', text: `Pedido de cambio a una página web: "${pedido}".\nLo que el editor dice que cambió: "${resumen || ''}".\nCompara las capturas de ANTES y DESPUÉS (la página completa, en tramos de arriba hacia abajo). ¿En DESPUÉS se ve hecho lo pedido? Contesta se_ve="si" o "no". Si hay capturas de LA SECCIÓN QUE CAMBIÓ, esas son las que deciden para cambios de texto o de esa sección. Si hay capturas del slider (sus fotos una debajo de otra, cada una con el recorte que tiene en la página), para pedidos sobre fotos del slider esas son las que deciden: revisa cada foto. Si lo pedido está en una parte de la página que no sale en las capturas, contesta se_ve="no_sale". Si no se ve, di en una frase sencilla qué se ve en su lugar.` }];
  const grupos = [['ANTES, celular', lista(antes?.cel)], ['ANTES, computadora', lista(antes?.pc)], ['ANTES, todas las fotos del slider', lista(antes?.sl)], ['DESPUÉS, celular', cel], ['DESPUÉS, computadora', pc], ['DESPUÉS, todas las fotos del slider', lista(sl)], ['DESPUÉS, LA SECCIÓN QUE CAMBIÓ, computadora', lista(secPc)], ['DESPUÉS, LA SECCIÓN QUE CAMBIÓ, celular', lista(secCel)]];
  for (const [et, us] of grupos) us.forEach((u, k) => contenido.push({ type: 'text', text: us.length > 1 ? `${et}, tramo ${k + 1} de ${us.length}` : et }, { type: 'image', source: { type: 'url', url: u } }));
  const model = modelo || (await import('../config.js')).config.anthropicModel;
  const r = await pj({ system: 'Revisas capturas de páginas web. Contesta solo lo que se pregunta.', contenido, schema: { type: 'object', properties: { se_ve: { type: 'string', enum: ['si', 'no', 'no_sale'] }, nota: { type: 'string' } }, required: ['se_ve'] }, model, max_tokens: 400, timeoutMs: 150000 })
    .catch((e) => { console.error(`[editor] revisión con captura falló: ${e?.message || e}`); return null; });
  if (!r?.data) return { ok: null, nota: 'no se pudo revisar la captura', capturas: { pc, cel, sl, secPc, secCel } };
  const sv = r.data.se_ve;
  return { ok: sv === 'si' || sv === true ? true : sv === 'no' || sv === false ? false : null, nota: r.data.nota || '', capturas: { pc, cel, sl, secPc, secCel } };
}

const urlVista = (n, i) => `https://${DOMINIOS()[0]}/p/${n.folio}/${i}?vista=1&r=${Date.now()}`;

/**
 * Aplica un pedido del chat sobre la propuesta i. Deja .prev para deshacer y registra el pedido. Con `verificar`
 * (por defecto) revisa con captura que el cambio se vea; si no se ve, lo intenta una vez más con lo que vio la captura
 * y, si sigue sin verse, deja la propuesta como estaba y lo dice.
 */
export async function aplicarPedido(n, i, texto, { correo = null, canal = 'editor', editar = null, registrar = null, verificar = true, captura = null, pedir = null, url = null } = {}) {
  const archivo = archivoDe(n, i);
  const antes = await fs.readFile(archivo, 'utf8');
  // La versión que le mandamos al negocio, antes de su primer cambio (para "Regresar a la original").
  // También en la prueba del equipo (?eq=1), que usa la misma pantalla: sin esto "Regresar a la original" decía
  // "sigue como te la mandamos" y no deshacía la prueba (14-dic-2026).
  if (canal === 'negocio' || canal === 'prueba') await fs.access(`${archivo}.negocio`).catch(() => fs.writeFile(`${archivo}.negocio`, antes));
  const { editarHtml } = await import('./agente_operadora.js');
  const ed = editar || editarHtml;
  const liga = () => url || urlVista(n, i);
  const cap = captura || (verificar ? (await import('../generador/revision_visual.js')).captura : null);
  const fotosAntes = verificar ? await Promise.all([fotosPagina(liga(), cap), PIDE_SLIDER.test(texto) ? capturaSlider(liga(), cap) : null]).then(([f, sl]) => ({ ...f, sl })) : null;
  let r = await ed(archivo, texto).catch((e) => ({ ok: false, motivo: e.message }));
  if (r.ok && verificar) {
    const seccion = seccionCambiada(antes, await fs.readFile(archivo, 'utf8').catch(() => ''));
    let v = await revisarCambio(liga(), texto, r.resumen, fotosAntes, { captura: cap, pedir, seccion });
    console.log(`[editor] revisión ${n.folio}/${i}: ${v.ok} · ${r.resumen || ''} · ${v.nota || ''} · antes ${JSON.stringify(fotosAntes)} · después ${JSON.stringify(v.capturas || {})}`);
    if (v.ok === false && soloTexto(r.cambios)) {
      // Cambio solo de texto: ya está en el HTML, no lo deshacemos ni intentamos un truco de estilos.
      console.log(`[editor] revisión ${n.folio}/${i}: cambio solo de texto, se queda aunque la IA dijo que no`);
      v = { ...v, ok: true, nota: 'cambio de texto revisado en la página' };
    }
    if (v.ok === false) {
      const r2 = await ed(archivo, `${texto}\n\nYa se intentó así: ${r.resumen || ''}. Pero en la captura NO se ve hecho: ${v.nota || 'la página se ve igual'}. Hazlo de forma que sí se vea (por ejemplo con una regla nueva con !important justo antes de </head> que alcance a todos los elementos).`).catch((e) => ({ ok: false, motivo: e.message }));
      if (r2.ok) { r = r2; v = await revisarCambio(liga(), texto, r.resumen, fotosAntes, { captura: cap, pedir, seccion: seccionCambiada(antes, await fs.readFile(archivo, 'utf8').catch(() => '')) }); console.log(`[editor] revisión 2 ${n.folio}/${i}: ${v.ok} · ${r.resumen || ''} · ${v.nota || ''} · después ${JSON.stringify(v.capturas || {})}`); }
      else console.log(`[editor] reintento ${n.folio}/${i} no se aplicó: ${r2.motivo || ''} ${r2.detalle || ''}`);
    }
    if (v.ok === false) {
      await fs.writeFile(archivo, antes);
      r = { ok: false, motivo: `hice el cambio, pero en la captura no se ve: ${String(v.nota || 'la página se ve igual').replace(/[.\s]+$/, '')}. Dejé la propuesta como estaba. Intenta decirlo con otras palabras o di en qué sección está.`, verificado: false };
    } else r = { ...r, verificado: v.ok, nota_captura: v.nota };
  }
  if (r.ok) await fs.writeFile(`${archivo}.prev`, antes).catch(() => {});
  else console.log(`[editor] no se aplicó ${n.folio}/${i}: ${r.motivo || ''} · ${r.detalle || ''} · pedido: ${String(texto).slice(0, 200)}`);
  const { filaPedido, registrarPedido } = await import('./pedidos.js');
  await (registrar || registrarPedido)(filaPedido({ canal, operadora: correo, n, numero: i, pedido: texto, r, dominio: DOMINIOS()[0] }));
  return r;
}

export const TOPE_HORA = () => Math.max(1, Number(process.env.PROSPECCION_EDITOR_TOPE_HORA || 12));

/** ¿El negocio ya llegó a su tope de cambios en la última hora? */
export async function excedeTope(n, { q = pdb.q, tope = TOPE_HORA() } = {}) {
  try {
    const r = await q(`SELECT count(*)::int c FROM prospeccion.pedidos_operadora WHERE folio=$1 AND canal='negocio' AND creado > now() - interval '1 hour'`, [n.folio]);
    return (r.rows?.[0]?.c || 0) >= tope;
  } catch { return false; }
}

/** Regresa la propuesta i a la versión que le mandamos al negocio (antes de sus cambios). */
export async function original(n, i) {
  const archivo = archivoDe(n, i);
  const v = await fs.readFile(`${archivo}.negocio`, 'utf8').catch(() => null);
  if (v == null) return { ok: false, motivo: 'Esta propuesta sigue como te la mandamos.' };
  const actual = await fs.readFile(archivo, 'utf8').catch(() => null);
  if (actual != null) await fs.writeFile(`${archivo}.prev`, actual);
  await fs.writeFile(archivo, v);
  return { ok: true };
}

/** Regresa la propuesta i al HTML de antes de su último cambio (un paso). */
export async function deshacer(n, i) {
  const archivo = archivoDe(n, i);
  const prev = await fs.readFile(`${archivo}.prev`, 'utf8').catch(() => null);
  if (prev == null) return { ok: false, motivo: 'No hay un cambio que deshacer.' };
  await fs.writeFile(archivo, prev);
  await fs.rm(`${archivo}.prev`, { force: true });
  return { ok: true };
}

async function historial(n, i, canal) {
  try {
    return (await pdb.q(`SELECT pedido, resumen, resultado FROM prospeccion.pedidos_operadora WHERE folio=$1 AND numero=$2 AND canal=$3 ORDER BY id DESC LIMIT 15`, [n.folio, i, canal])).rows.reverse();
  } catch { return []; }
}

// Las listas viejas de ligas ("Propuestas para *X* … Propuesta 1 · … https://timewins.site/p/<folio>/1 …") y el saludo de
// Ari al negocio se quedaron guardados en la plática de antes del 16-dic-2026. En el editor no se muestran: la única liga
// es la del editor y la lista de propuestas está arriba (Sebastián: "solo aparezca una liga"). 17-dic-2026.
const LISTA_VIEJA = /^\s*Propuestas para \*/;
const LIGA_PROPUESTA = /\/p\/[a-z0-9]{4,12}\/\d/;
const SALUDO_ARI = /^\s*¡Hola! 👋 Soy Ari\b/;
export function limpiarHistorial(msgs = []) {
  return msgs.filter((m) => !(m.rol === 'ellos' && ((LISTA_VIEJA.test(m.texto) && LIGA_PROPUESTA.test(m.texto)) || SALUDO_ARI.test(m.texto))));
}

/** Plática de revisión del prospecto (la misma del chat web y de Telegram, 16-dic-2026), para el chat del editor. */
export async function historialSesion(n, { q = null, cuantos = 30 } = {}) {
  try {
    const { usuarioDe } = await import('./construir.js');
    const edb = await import('../entrevista/db.js');
    const qq = q || edb.q;
    const e = (await qq(`SELECT id FROM entrevistas WHERE usuario_id=$1 AND estado <> 'cancelada' ORDER BY creado DESC LIMIT 1`, [usuarioDe(n.folio)])).rows[0];
    if (!e) return [];
    const r = await qq(`SELECT * FROM (SELECT rol, contenido FROM mensajes WHERE entrevista_id=$1 AND contenido IS NOT NULL AND contenido <> '' ORDER BY id DESC LIMIT $2) t`, [e.id, cuantos]);
    return limpiarHistorial(r.rows.reverse().map((m) => ({ rol: m.rol === 'cliente' ? 'yo' : 'ellos', texto: String(m.contenido) })));
  } catch { return []; }
}

/** Opciones del desplegable (número fijo, nombre, puntaje y si está oculta). */
export function opcionesEditor(n, { negocio = false, prueba = false } = {}) {
  // El negocio ve las mismas que en su página (paraNegocio, 22-dic-2026). El equipo (17-dic-2026, Sebastián): primero las 4 del paquete en el mismo orden y, con el
  // botón "Ver las otras N", las de reserva y las ocultas (extra: true), para cambiar alguna.
  // Una agencia abre las de su cliente con ?eq=1: ve solo las que ve su cliente, con el mismo número.
  if (n.agencia && negocio && prueba) return visibles(n).map((o, k) => ({ i: o.i, etq: `Página ${k + 1}`, nombre: o.nombre || '', oculta: false, extra: false }));
  return negocio && !prueba ? paraNegocio(n).map((o, k) => ({ i: o.i, etq: `Opción ${k + 1}`, nombre: o.nombre || '', oculta: false, extra: false }))
    : ordenRevisor(n).map((o) => ({ i: o.i, etq: `Propuesta ${o.i}`, nombre: o.nombre || '', oculta: o.oculta, reserva: o.reserva, extra: o.extra, puntaje: puntajesDe(n).get(o.i) ?? null }));
}
export const textoOpcion = (o) => `${o.etq}${o.nombre ? ` · ${o.nombre}` : ''}${o.puntaje != null ? ` · ${o.puntaje}/10` : ''}${o.oculta ? ' (oculta)' : o.reserva ? ' (reserva)' : ''}`;

/** Marca arriba a la izquierda de los dos editores (negocio y equipo), en PC y celular (Sebastián, 17-dic-2026). */
export const MARCA_EDITOR = 'websites.timewins.ai';

/**
 * Celular (25-dic-2026, Sebastián: "no deja espacio para ver la bitácora de mensajes"): los botones ocupaban unos 250 px y
 * a la conversación le quedaban 24. Ahora la conversación tiene un alto mínimo (cede la vista de la página), a la mano
 * quedan la propuesta, Deshacer y el botón verde, y los demás se abren encima con "Más". Con el teclado abierto (clase
 * .tecla, la pone GUION_CELULAR) se quitan la barra y el nombre, y si queda muy poco alto (.corta) también la vista.
 * Acostado: conversación y página lado a lado. En computadora no aplica nada de esto.
 */
export const MEDIA_CELULAR = '(max-width:760px),(max-height:500px) and (pointer:coarse)';
const CSS_CELULAR = `@media ${MEDIA_CELULAR}{
.app{position:fixed;top:var(--arriba,0px);left:0;right:0;height:var(--alto,100dvh);flex-direction:column;overflow:hidden}
.marca-cel{display:block;order:0;flex:none;margin:0;padding:8px 12px;font-size:14px;font-weight:800;letter-spacing:.02em;color:#fff;background:linear-gradient(135deg,#4A74B2 0%,#385E94 55%,#2C4A78 100%)}
.vista{order:1;flex:0 1 32%;overflow:hidden}
.chat{order:2;width:auto;flex:1 0 auto;border-right:0;border-top:1px solid #D3DEEE}
.cab{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 8px;padding:8px 12px;flex:none;z-index:2}
.cab .marca{display:none}.cab small{display:none}.cab b{grid-column:1/-1;font-size:14px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cab select{min-height:40px;min-width:0}
.b-mas{display:block;font:inherit;font-size:14px;font-weight:700;color:#fff;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.7);border-radius:10px;padding:0 14px;min-height:40px;cursor:pointer}
.fila{grid-column:1/-1;display:flex;gap:8px}.fila>button,.fila>a,.fila>form>button{flex:1 1 0;min-width:0;padding:6px 8px}.fila .b-quiero{flex-grow:1.3;font-size:14px;min-height:40px}
.mas-p{display:none;position:absolute;top:100%;left:8px;right:8px;grid-template-columns:1fr 1fr;gap:8px;padding:12px;background:#2C4A78;border-radius:0 0 14px 14px;box-shadow:0 12px 24px rgba(10,25,55,.35);max-height:calc(var(--alto,100dvh) * .5);overflow-y:auto}
.cab.abierto .mas-p{display:grid}.mas-p button,.mas-p a{min-height:44px}.mas-p .b-vermas{grid-column:1/-1;background:transparent;color:#fff;border-color:rgba(255,255,255,.7);box-shadow:none}
.fila .b-salir{position:fixed;top:3px;right:6px;width:auto;min-height:30px;padding:4px 8px;background:none;border:0;box-shadow:none;color:#fff;font-weight:600}
.msgs{flex:1 1 0px;min-height:160px;overscroll-behavior:contain}
.chips{flex:none;flex-wrap:nowrap;overflow-x:auto;padding-top:2px}.chips button{flex:none;min-height:36px}
.chat>form{flex:none;padding:8px 10px}.chat textarea{height:44px}
.tecla .marca-cel,.tecla .cab b,.tecla .fila .b-salir{display:none}.tecla textarea{max-height:92px}
.corta .vista{display:none}.corta .msgs{min-height:60px}.minima .cab{display:none}
}
@media (max-width:760px) and (max-height:560px){.cab b{display:none}}
@media (min-width:560px) and (max-height:500px) and (pointer:coarse){.app{flex-direction:row}.marca-cel,.fila .b-salir,.cab b{display:none}.chat{order:0;width:50%;flex:none;border-right:1px solid #D3DEEE;border-top:0}.vista,.corta .vista{display:block;flex:1}.msgs{min-height:0}}`;
/** Alto real a la vista (teclado abierto o no), menú "Más" y último mensaje siempre visible. Solo actúa en celular. */
const GUION_CELULAR = `(function(){var MQ=matchMedia(${JSON.stringify(MEDIA_CELULAR)}),app=document.querySelector('.app'),cab=document.querySelector('.cab'),mas=document.getElementById('mas'),panel=document.getElementById('masP'),vv=window.visualViewport,maxH=0,ancho=0,pegado=true,altoVista=0;
function menu(si){cab.classList.toggle('abierto',si);mas.setAttribute('aria-expanded',si?'true':'false')}
mas.addEventListener('click',function(){menu(!cab.classList.contains('abierto'))});
document.addEventListener('click',function(e){if(cab.classList.contains('abierto')&&!mas.contains(e.target)&&(!panel.contains(e.target)||e.target.closest('button,a')))menu(false)});
document.addEventListener('keydown',function(e){if(e.key==='Escape')menu(false)});
if(MQ.matches&&VM)panel.insertBefore(VM,panel.firstChild);
msgs.addEventListener('scroll',function(){pegado=msgs.scrollHeight-msgs.scrollTop-msgs.clientHeight<40},{passive:true});
function abajo(){if(MQ.matches&&pegado)msgs.scrollTop=msgs.scrollHeight}
function medir(){if(!MQ.matches){app.style.removeProperty('--alto');app.style.removeProperty('--arriba');app.classList.remove('tecla','corta','minima');fr.style.height='';return}
if(vv&&Math.abs(vv.scale-1)>.02)return;
var h=Math.round(vv?vv.height:innerHeight),w=innerWidth;if(w!==ancho){ancho=w;maxH=0}maxH=Math.max(maxH,h);
var tecla=h<maxH*.78,v=fr.parentNode;if(!tecla)fr.style.height='';else if(!app.classList.contains('tecla')&&altoVista)fr.style.height=altoVista+'px';
app.style.setProperty('--alto',h+'px');app.style.setProperty('--arriba',Math.round(vv?vv.offsetTop:0)+'px');
app.classList.toggle('tecla',tecla);app.classList.toggle('corta',h<440);app.classList.toggle('minima',h<300);if(!tecla)altoVista=v.clientHeight;abajo()}
if(vv){vv.addEventListener('resize',medir);vv.addEventListener('scroll',medir)}addEventListener('resize',medir);MQ.addEventListener('change',medir);
document.getElementById('f').addEventListener('submit',function(){if(MQ.matches&&!t.value)t.style.height=''});
if(window.ResizeObserver)new ResizeObserver(abajo).observe(msgs);
new MutationObserver(function(){if(MQ.matches){var u=msgs.lastElementChild;msgs.scrollTop=Math.min(msgs.scrollHeight,u.offsetTop-msgs.offsetTop-10)}}).observe(msgs,{childList:true,characterData:true,subtree:true});
medir();if(MQ.matches)msgs.scrollTop=msgs.scrollHeight})();`;

/** Mínimo de propuestas a la vista para aprobarlas (cada negocio recibe por lo menos 4). */
const MINIMO_APROBAR = 4;
/** Botones de la lista "Negocios" (22-dic-2026): quitar o volver a mostrar la que se ve, y aprobar todas si está Por revisar. */
export function accionesLista(n, i, etapa, nuevo = false) {
  const v = visibles(n).length, oc = ocultas(n).has(i);
  const quitar = `<button type="button" id="quitar" class="b-orig" data-a="${oc ? 'mostrar' : 'quitar'}">${oc ? 'Volver a mostrar' : 'Quitar propuesta'}</button>`;
  // Ya aprobadas: lo que sigue es "Generar propuestas" (recorrido.js), que abre su ventana en Negocios.
  if (etapa !== 'revisar') return { quitar, aprobar: etapa === 'listos' && nuevo ? '<button type="button" class="b-quiero" data-lista="pedir">Generar propuestas</button>' : '' };
  return { quitar, faltan: v >= MINIMO_APROBAR ? '' : `<p class="faltan">${v === 1 ? 'Queda 1' : `Quedan ${v}`}. Cada negocio recibe por lo menos ${MINIMO_APROBAR}.</p>`, aprobar: v >= MINIMO_APROBAR ? '<button type="button" class="b-quiero" data-lista="aprobar">Aprobar propuestas</button>'
    : '<button type="button" class="b-quiero" data-lista="generar">Generar más propuestas</button>' };
}

export function paginaEditor(n, i, { hist = [], chat = null, negocio = false, base = '', dominio = DOMINIOS()[0], prueba = false, etapa = null, nuevo = false } = {}) {
  // El negocio solo ve sus propuestas visibles, con el número en el orden en que las ve; el equipo, todas.
  // La prueba del equipo (?eq=1) también ve todas, con su número fijo (el de Telegram y la revisión, 15-dic-2026).
  const ops = opcionesEditor(n, { negocio, prueba });
  const yo = ops.find((o) => o.i === i) || { etq: `Propuesta ${i}` };
  const sel = ops.map((o) => `<option value="${o.i}"${o.i === i ? ' selected' : ''}${o.extra ? ' data-extra="1"' : ''}>${esc(textoOpcion(o))}</option>`).join('');
  // Revisor del equipo (17-dic-2026, Sebastián: "que se vieran 4, pero que hubiera un botón para ver más"): las 4 del
  // paquete del negocio y un botón que agrega las de reserva y las ocultas al desplegable.
  const extras = ops.filter((o) => o.extra).length;
  const verMas = !negocio && extras ? `<button type="button" id="vermas" class="b-vermas">${extras === 1 ? 'Ver la otra' : `Ver las otras ${extras}`}</button>` : '';
  const burbujas = chat ? chat.map((m) => `<p class="m ${m.rol === 'yo' ? 'yo' : 'ellos'}">${esc(m.texto)}</p>`).join('') : hist.flatMap((h) => [`<p class="m yo">${esc(h.pedido)}</p>`, `<p class="m ellos">${esc(h.resultado === 'aplicado' ? `Listo: ${h.resumen || 'hecho'}` : `No se pudo: ${h.resumen || ''}`)}</p>`]).join('');
  const dir = negocio ? `${base}/p/${n.folio}/${i}/editar` : `/editor/${n.folio}/${i}`;
  const trabajo = negocio ? `${base}/editar/trabajo/` : '/editor/trabajo/';
  const nota = negocio ? 'Escribe qué le cambiarías y lo vas viendo a la derecha. Sin costo.' : 'La vista de la derecha se actualiza sola, también con lo que cambies desde Telegram. Solo el equipo ve esta pantalla.';
  const lista = negocio ? null : accionesLista(n, i, etapa, nuevo);
  const links = negocio
    ? `<div class="mas-p" id="masP"><button type="button" id="orig" class="b-orig">Regresar a la original</button></div>${n.agencia && prueba ? '' : enRecorrido(n) && !prueba && n.pago_estado !== 'pagado' ? `<form method="post" action="${base}/r/${esc(n.folio)}/elegir/${i}" style="display:contents"><button type="submit" class="b-quiero">Me gusta así, la quiero</button></form>` : `<a class="b-quiero" href="${base}/w/${esc(n.folio)}/${i}">Me gusta así, la quiero</a>`}`
    : `<div class="mas-p" id="masP">${lista.quitar}<a class="b-azul" href="https://${esc(dominio)}/p/${esc(n.folio)}/${i}?eq=1" target="_blank" rel="noopener">Vista del negocio</a><a class="b-azul" href="/negocios">Volver a la lista</a>${lista.faltan || ''}</div>${lista.aprobar}<button type="submit" form="salirF" class="b-salir b-ancho">Cerrar sesión</button>`;
  const saludo = negocio ? `¿Qué le cambiarías a esta opción? Por ejemplo: "pon el título más grande", "cambia el color a verde", "quita la sección de equipo".`
    : `Aquí revisas las propuestas de ${n.nombre}. Pídeme cambios a la que ves a la derecha (la ${i}), califícalas ("la 6: 8"), oculta las que no sirvan o pide el WhatsApp del negocio. Es la misma plática que en Telegram.`;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,interactive-widget=resizes-content"><meta name="robots" content="noindex">
<title>${negocio ? 'Pide cambios' : 'Editar'} · ${esc(n.nombre)} · ${yo.etq} · ${MARCA_EDITOR}</title><style>
*{box-sizing:border-box}html,body{margin:0;height:100%;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#111}
.app{display:flex;height:100dvh}
.chat{width:380px;flex:none;display:flex;flex-direction:column;border-right:1px solid #D3DEEE;background:#fff;min-height:0;box-shadow:2px 0 12px rgba(44,74,120,.08)}
.cab{background:linear-gradient(135deg,#4A74B2 0%,#385E94 55%,#2C4A78 100%);box-shadow:0 2px 10px rgba(20,40,80,.25);position:relative;z-index:1;color:#fff;padding:10px 12px;display:flex;flex-direction:column;gap:6px}
.cab .marca{margin:0;font-size:13px;font-weight:800;letter-spacing:.02em;color:#fff;opacity:.95}.cab b{font-size:15px}.cab small{font-size:12px;color:#DCE6F4}
.b-vermas{font:inherit;font-size:13px;font-weight:700;align-self:flex-start;background:transparent;color:#fff;border:1px solid rgba(255,255,255,.7);border-radius:999px;padding:6px 14px;cursor:pointer}.b-vermas:hover,.b-vermas:focus-visible{background:rgba(255,255,255,.15);outline:none}
.cab select{width:100%;font-size:14px;padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.5);min-height:38px;color:#1E3557;background:#F5F8FC;font-weight:600;box-shadow:0 2px 6px rgba(10,25,55,.18)}
.fila{display:grid;grid-template-columns:1fr 1fr;gap:8px}.fila a,.fila button{font:inherit;font-size:13px;font-weight:700;line-height:1.2;text-align:center;justify-content:center;border-radius:12px;padding:8px 10px;min-height:40px;width:100%;text-decoration:none;cursor:pointer;display:inline-flex;align-items:center;border:1px solid transparent;box-shadow:0 2px 6px rgba(10,25,55,.22),inset 0 1px 0 rgba(255,255,255,.6);transition:transform .15s,box-shadow .2s,filter .2s;-webkit-tap-highlight-color:transparent}.fila a:hover,.fila button:hover,.fila a:focus-visible,.fila button:focus-visible{transform:translateY(-2px);filter:brightness(1.04);box-shadow:0 8px 18px rgba(10,25,55,.32),inset 0 1px 0 rgba(255,255,255,.6);outline:none}.fila a:active,.fila button:active{transform:scale(.97);box-shadow:0 1px 3px rgba(10,25,55,.3)}.fila .b-desh{background:linear-gradient(180deg,#FFE3C4,#FFD0A1);color:#7A3E00;border-color:#F2B877}.fila .b-orig{background:linear-gradient(180deg,#FFD9D9,#FDC2C2);color:#8A1C1C;border-color:#EFA0A0}.fila .b-quiero{grid-column:1/-1;background:linear-gradient(180deg,#D6F5DD,#B7EBC3);color:#11592A;border-color:#86D39A;font-size:15px;min-height:46px;box-shadow:0 0 0 3px rgba(183,235,195,.45),0 4px 12px rgba(10,25,55,.28),inset 0 1px 0 rgba(255,255,255,.7)}.fila .faltan{grid-column:1/-1;margin:2px 0 0;font-size:13px;line-height:1.35;color:#fff}.fila button:disabled{opacity:.6;cursor:default}.fila .b-azul{background:linear-gradient(180deg,#E4EEFA,#CFE0F5);color:#1E3557;border-color:#A9C3E6}.fila .b-ancho{grid-column:1/-1}.fila .b-salir{background:linear-gradient(180deg,#F4F6FA,#E3E8F0);color:#3A4658;border-color:#C5CEDB}
.msgs{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px;background:linear-gradient(180deg,#E4EEFA 0%,#D3E3F6 100%);min-height:0}
.m{max-width:88%;padding:10px 13px;border-radius:16px;font-size:14px;line-height:1.45;animation:entra .25s ease-out;white-space:pre-wrap;word-wrap:break-word;margin:0}
.m.ellos{background:#fff;color:#1E2A3B;align-self:flex-start;border-bottom-left-radius:4px;border:1px solid #D7E2F1;border-left:3px solid #4A74B2;box-shadow:0 2px 8px rgba(44,74,120,.08)}.m.yo{background:linear-gradient(135deg,#C9DBF2 0%,#B5CDEC 100%);box-shadow:0 2px 6px rgba(44,74,120,.15);color:#1E3557;border:1px solid #A9C3E6;align-self:flex-end;border-bottom-right-radius:4px}
.m.trab{opacity:.85;font-style:italic;color:#385E94}
.chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 10px 8px;background:linear-gradient(180deg,#D3E3F6,#D3E3F6)}.chips:empty{display:none}.chips button{font:inherit;font-size:13px;font-weight:600;border:1px solid #A9C3E6;background:#fff;color:#1E3557;border-radius:999px;padding:6px 12px;cursor:pointer}
@keyframes entra{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
form{display:flex;gap:8px;padding:10px;border-top:1px solid #C3D6EF;background:#EEF4FC;box-shadow:0 -4px 12px rgba(44,74,120,.06);margin:0;align-items:flex-end}
textarea{flex:1;resize:none;min-height:44px;max-height:140px;padding:10px 12px;border:1px solid #C5D4E9;border-radius:14px;font-size:16px;line-height:1.35;font-family:inherit;background:#fff;color:#1E2A3B;transition:border-color .2s,box-shadow .2s,background .2s}textarea::placeholder{color:#7C8DA6}
form button{background:linear-gradient(135deg,#7092C6 0%,#5579AF 100%);color:#fff;border:0;border-radius:999px;padding:0 18px;min-height:44px;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(85,121,175,.35),inset 0 1px 0 rgba(255,255,255,.3);transition:transform .15s,box-shadow .2s,filter .2s;-webkit-tap-highlight-color:transparent}form button:hover:not([disabled]),form button:focus-visible{transform:translateY(-1px);filter:brightness(1.08);box-shadow:0 8px 20px rgba(44,74,120,.45),inset 0 1px 0 rgba(255,255,255,.3);outline:none}form button:active:not([disabled]){transform:scale(.96);box-shadow:0 2px 6px rgba(44,74,120,.35)}form button[disabled]{opacity:.45;cursor:default;box-shadow:none}
textarea:focus{outline:none;background:#fff;border-color:#385E94;box-shadow:0 0 0 3px rgba(56,94,148,.2)}
@media (prefers-reduced-motion:reduce){.m{animation:none}.fila a,.fila button,form button{transition:none}.fila a:hover,.fila button:hover,form button:hover:not([disabled]),.fila a:active,.fila button:active,form button:active:not([disabled]){transform:none}}
.vista{flex:1;position:relative;background:#E6EDF7;min-width:0;min-height:0}
.vista iframe{width:100%;height:100%;border:0;background:#fff;display:block}
.cargando{position:absolute;top:10px;right:10px;background:linear-gradient(135deg,#4A74B2 0%,#385E94 55%,#2C4A78 100%);box-shadow:0 4px 12px rgba(44,74,120,.35);color:#fff;font-size:13px;padding:6px 12px;border-radius:999px;display:none}.cargando.on{display:block}
.marca-cel{display:none}.b-mas{display:none}.mas-p{display:contents}
${CSS_CELULAR}
</style></head><body><div class="app"><header class="marca-cel">${MARCA_EDITOR}</header>
<section class="chat" aria-label="Chat de cambios"><div class="cab"><p class="marca">${MARCA_EDITOR}</p><b>${esc(n.nombre)}</b><small>${nota}</small>
<select id="sel" aria-label="Propuesta">${sel}</select><button type="button" id="mas" class="b-mas" aria-expanded="false" aria-controls="masP">Más ▾</button>${verMas}
<div class="fila"><button type="button" id="desh" class="b-desh">Deshacer último cambio</button>${links}</div></div>
<div class="msgs" id="msgs" aria-live="polite"><p class="m ellos">${esc(saludo)}</p>${burbujas}</div>
<div class="chips" id="chips"></div><form id="f"><textarea id="t" rows="2" maxlength="2000" placeholder="Escribe el cambio…" aria-label="Cambio que quieres"></textarea><button id="env" type="submit" disabled>Enviar</button></form></section>
<section class="vista" aria-label="Propuesta"><span class="cargando" id="carg">Actualizando…</span><iframe id="fr" title="${yo.etq}" src="${dir}/html${prueba ? '?eq=1' : ''}"></iframe></section>
</div><script>
var B=${JSON.stringify(dir)},TR=${JSON.stringify(trabajo)},Q=${JSON.stringify(prueba ? '?eq=1' : '')},msgs=document.getElementById('msgs'),t=document.getElementById('t'),env=document.getElementById('env'),fr=document.getElementById('fr'),carg=document.getElementById('carg');
msgs.scrollTop=msgs.scrollHeight;
function bur(x,c){var p=document.createElement('p');p.className='m '+c;p.textContent=x;msgs.appendChild(p);msgs.scrollTop=msgs.scrollHeight;return p}
function recargar(){if(typeof VER!=='undefined')VER=null;carg.classList.add('on');var y=0;try{y=fr.contentWindow.scrollY}catch(e){}fr.onload=function(){carg.classList.remove('on');try{fr.contentWindow.scrollTo(0,y)}catch(e){}};fr.src=B+'/html'+(Q?Q+'&':'?')+'v='+Date.now()}
var SE=document.getElementById('sel'),VM=document.getElementById('vermas'),EXTRA=[];
if(VM){if(SE.options[SE.selectedIndex]&&SE.options[SE.selectedIndex].getAttribute('data-extra')){VM.remove();VM=null}else{for(var k=SE.options.length-1;k>=0;k--)if(SE.options[k].getAttribute('data-extra'))EXTRA.unshift(SE.removeChild(SE.options[k]))}}
if(VM)VM.addEventListener('click',function(){EXTRA.forEach(function(x){SE.appendChild(x)});EXTRA=[];VM.remove();VM=null;SE.focus()});
SE.addEventListener('change',function(e){location.href=B.replace(/\\/\\d+(\\/editar)?$/,'/'+e.target.value+'$1')+Q});
t.addEventListener('input',function(){env.disabled=!t.value.trim();t.style.height='auto';t.style.height=Math.min(140,t.scrollHeight)+'px'});
t.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey&&innerWidth>760){e.preventDefault();if(t.value.trim())document.getElementById('f').requestSubmit()}});
var ocupado=false;
document.getElementById('f').addEventListener('submit',function(e){e.preventDefault();var x=t.value.trim();if(!x||ocupado)return;ocupado=true;bur(x,'yo');t.value='';env.disabled=true;var w=bur(${JSON.stringify(negocio ? 'Haciendo el cambio y revisándolo en la página…' : 'Trabajando en eso…')},'ellos trab');
 chips([]);fetch(B+'/pedir'+Q,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({texto:x})}).then(function(r){return r.json()}).then(function(d){if(d.mensaje&&!d.trabajo){w.className='m ellos';w.textContent=d.mensaje;ocupado=false;return}if(!d.trabajo)throw new Error(d.error||'no');esperar(d.trabajo,w)}).catch(function(){w.className='m ellos';w.textContent='No se pudo mandar. Revisa tu conexión e inténtalo otra vez.';ocupado=false})});
function chips(bs){var c=document.getElementById('chips');c.innerHTML='';(bs||[]).forEach(function(x){var b=document.createElement('button');b.type='button';b.textContent=x;b.onclick=function(){if(ocupado)return;t.value=x;env.disabled=false;document.getElementById('f').requestSubmit()};c.appendChild(b)})}
function esperar(id,w){setTimeout(function(){fetch(TR+id).then(function(r){return r.json()}).then(function(d){if(d.estado==='trabajando')return esperar(id,w);var ms=(d.mensajes&&d.mensajes.length)?d.mensajes:[d.mensaje||'Listo.'];w.className='m ellos';w.textContent=ms[0];for(var k=1;k<ms.length;k++)bur(ms[k],'ellos');chips(d.botones);ocupado=false;if(d.estado==='listo')recargar()}).catch(function(){esperar(id,w)})},1500)}
document.getElementById('desh').addEventListener('click',function(){fetch(B+'/deshacer'+Q,{method:'POST'}).then(function(r){return r.json()}).then(function(d){bur(d.ok?'Regresé la propuesta a como estaba antes del último cambio.':(d.motivo||'No se pudo deshacer.'),'ellos');if(d.ok)recargar()})});
${negocio ? '' : `var VER=null;function vigilar(){if(document.hidden||ocupado)return;fetch(B+'/version',{cache:'no-store'}).then(function(r){return r.json()}).then(function(d){if(!d)return;if(d.ops){var se=document.getElementById('sel');var todas=[].slice.call(se.options).concat(EXTRA);d.ops.forEach(function(o){for(var k=0;k<todas.length;k++)if(Number(todas[k].value)===o.i&&todas[k].textContent!==o.t)todas[k].textContent=o.t})}if(d.v==null)return;if(VER!==null&&d.v!==VER)recargar();VER=d.v}).catch(function(){})}vigilar();setInterval(vigilar,4000);document.addEventListener('visibilitychange',vigilar);
function pideJ(u){return fetch(u,{method:'POST'}).then(function(r){return r.json()})}
var QU=document.getElementById('quitar');if(QU)QU.addEventListener('click',function(){QU.disabled=true;pideJ(B+'/'+QU.dataset.a).then(function(d){if(d.ok){location.reload();return}QU.disabled=false;bur(d.motivo||'No se pudo.','ellos')}).catch(function(){QU.disabled=false;bur('No se pudo. Revisa tu conexión e inténtalo otra vez.','ellos')})});
var LI=document.querySelector('[data-lista]');if(LI)LI.addEventListener('click',function(){if(ocupado){bur('Espera a que termine el cambio que está en curso.','ellos');return}LI.disabled=true;pideJ('/negocios/'+${JSON.stringify(n.folio)}+'/'+LI.dataset.lista).then(function(d){if(!d.ok){LI.disabled=false;bur(d.motivo||'No se pudo.','ellos');return}try{sessionStorage.setItem('neg_aviso',JSON.stringify({t:d.mensaje||'Listo.',v:LI.dataset.lista==='pedir'?1:0,f:${JSON.stringify(n.folio)},d:LI.dataset.lista==='aprobar'?{f:${JSON.stringify(n.folio)},a:'quitar-aprobacion'}:null}))}catch(e){}location.href='/negocios'}).catch(function(){LI.disabled=false;bur('No se pudo. Revisa tu conexión e inténtalo otra vez.','ellos')})});`}
var o=document.getElementById('orig');if(o)o.addEventListener('click',function(){fetch(B+'/original'+Q,{method:'POST'}).then(function(r){return r.json()}).then(function(d){bur(d.ok?'Listo, regresé esta opción a como te la mandamos.':(d.motivo||'No se pudo.'),'ellos');if(d.ok)recargar()})});
${GUION_CELULAR}
</script>${negocio ? '' : botonSalir({ clase: 'salir-oculto', oculto: true })}</body></html>`;
}

/** Rutas del editor. operador(c) → { cuenta } o { res } (mismo candado que /arranque). */
export function registrarEditor(app, operador, deps = {}) {
  // Quien abre el editor o cambia algo se queda con el negocio (22-dic-2026, asignacion.js). Si ya es de otro operador, no pasa.
  const cargar = async (c, { tomar = true } = {}) => {
    const { cuenta, res } = await operador(c);
    if (res) return { res };
    const n = await pdb.porFolio(c.req.param('folio'));
    const i = Number(c.req.param('n'));
    if (!n?.token || !numeroValido(n, i)) return { res: c.text('No encontrada', 404) };
    if (tomar ? !(await (deps.tomar || A.tomar)(n, cuenta)) : A.ajeno(n, cuenta)) return { ajeno: true, n, res: c.json({ ok: false, mensaje: A.AJENO, motivo: A.AJENO }, 409, sinCache) };
    return { cuenta, n, i };
  };
  const sinCache = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
  app.get('/editor/trabajo/:id', async (c) => {
    const { res } = await operador(c);
    if (res) return res;
    const w = trabajos.get(c.req.param('id'));
    return c.json(w ? { estado: w.estado, mensaje: w.mensaje, mensajes: w.mensajes || null, botones: w.botones || [] } : { estado: 'error', mensaje: 'No encontré ese cambio. Recarga la página.' }, 200, sinCache);
  });
  // /editor/<folio> sin número: a la primera propuesta visible (a donde llegan las ligas viejas del chat).
  app.get('/editor/:folio{[a-z0-9]{4,12}}', async (c) => {
    const { res } = await operador(c);
    if (res) return res;
    const n = await (deps.porFolio || pdb.porFolio)(c.req.param('folio'));
    if (!n?.token) return c.text('No encontrada', 404);
    return c.redirect(`/editor/${n.folio}/${visibles(n)[0]?.i || 1}`, 302);
  });
  app.get('/editor/:folio/:n{[0-9]+}', async (c) => {
    const { res, n, i, ajeno } = await cargar(c);
    if (ajeno) return A.cartel(c, n);
    if (res) return res;
    const etapa = await (deps.etapa || (async (x) => { const N = await import('./negocios.js'); const f = await N.unNegocio(x.folio); return f ? N.etapaDe(f, visibles(f).length).e : null; }))(n)
      .catch((e) => { console.error('[editor] etapa', n.folio, e.message); return null; });
    return c.html(paginaEditor(n, i, { chat: await historialSesion(n), etapa, nuevo: etapa === 'listos' && !enRecorrido(n) && (Boolean(n.prueba) || await (await import('./automaticos.js')).encendido('aviso9').catch(() => false)) }), 200, sinCache);
  });
  // Quitar la propuesta que se ve o volver a mostrarla (22-dic-2026): lo mismo que pedirlo en el chat, con un botón.
  for (const [accion, ver] of [['quitar', false], ['mostrar', true]]) app.post(`/editor/:folio/:n{[0-9]+}/${accion}`, async (c) => {
    const { res, n, i } = await cargar(c);
    if (res) return res;
    return c.json(await (await import('./negocios.js')).mostrarPropuesta(n, i, ver), 200, sinCache);
  });
  app.get('/editor/:folio/:n{[0-9]+}/html', async (c) => {
    const { res, n, i } = await cargar(c, { tomar: false });
    if (res) return res;
    const html = await fs.readFile(archivoDe(n, i), 'utf8').catch(() => null);
    return html == null ? c.text('No encontrada', 404) : c.html(conCuadriculasCompletas(html, { negocio: { giro: n.giro, tipo: n.tipo, nombre: n.nombre } }), 200, sinCache);
  });
  // Vista que se actualiza sola (16-dic-2026): la página pregunta cada 4 s la versión del HTML (fecha del archivo), así
  // también se ve lo que se cambió desde Telegram, el chat de revisión o el logo.
  app.get('/editor/:folio/:n{[0-9]+}/version', async (c) => {
    const { res, n, i } = await cargar(c, { tomar: false });
    if (res) return res;
    return c.json({ v: await versionDe(n, i), ops: opcionesEditor(n).map((o) => ({ i: o.i, t: textoOpcion(o) })) }, 200, sinCache);
  });
  app.post('/editor/:folio/:n{[0-9]+}/pedir', async (c) => {
    const { res, n, i, cuenta } = await cargar(c);
    if (res) return res;
    const texto = String((await c.req.json().catch(() => ({})))?.texto || '').trim().slice(0, 2000);
    if (!texto) return c.json({ error: 'vacio' }, 400);
    // El chat del editor es la plática de revisión (16-dic-2026): la misma asistente y la misma sesión que el chat web
    // y Telegram, sabiendo qué propuesta tiene a la vista.
    return c.json(encolarRevision(n, i, texto, cuenta, deps));
  });
  app.post('/editor/:folio/:n{[0-9]+}/deshacer', async (c) => {
    const { res, n, i } = await cargar(c);
    if (res) return res;
    return c.json(await deshacer(n, i));
  });
}

/** Encola un mensaje del equipo para la asistente de revisión y devuelve {trabajo}. */
export function encolarRevision(n, i, texto, cuenta, { procesar = null } = {}) {
  limpiar();
  const id = crypto.randomUUID();
  trabajos.set(id, { t: Date.now(), estado: 'trabajando', mensaje: null });
  (async () => {
    const { usuarioDe } = await import('./construir.js');
    const fn = procesar || (await import('./agente_operadora.js')).procesarOperadora;
    return fn({ usuario_id: usuarioDe(n.folio), texto, cuenta, canal: 'editor', viendo: i });
  })()
    .then((r) => { const ms = (r?.respuestas || []).filter(Boolean); trabajos.set(id, { t: Date.now(), estado: 'listo', mensaje: ms[0] || 'Listo.', mensajes: ms.length ? ms : null, botones: r?.botones || [] }); })
    .catch((e) => { console.error('[editor] revisión', n.folio, e.message); trabajos.set(id, { t: Date.now(), estado: 'error', mensaje: 'Tuve un problema para hacer eso. ¿Me lo pides otra vez?' }); });
  return { trabajo: id };
}

/** Encola un cambio y devuelve {trabajo}. */
function encolarCambio(n, i, texto, opciones) {
  limpiar();
  const id = crypto.randomUUID();
  trabajos.set(id, { t: Date.now(), estado: 'trabajando', mensaje: null });
  aplicarPedido(n, i, texto, opciones)
    .then((r) => trabajos.set(id, { t: Date.now(), estado: r.ok ? 'listo' : 'error', mensaje: r.ok ? `${r.verificado ? 'Listo, ya lo revisé en la página' : 'Listo (no pude revisarlo con captura, revísalo tú a la derecha)'}: ${r.resumen || 'hecho'}` : `No se pudo: ${r.motivo || 'no encontré cómo hacerlo. Intenta decirlo de otra forma.'}` }))
    .catch((e) => trabajos.set(id, { t: Date.now(), estado: 'error', mensaje: `No se pudo: ${e.message}` }));
  return { trabajo: id };
}

/**
 * Editor del negocio dentro del router de prospectos (atender en rutas.js). Devuelve la respuesta o null si la ruta no es
 * del editor. Solo su folio y solo propuestas que puede ver.
 */
export async function atenderEditorNegocio(c, ruta, base) {
  const sinCache = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
  let m;
  if ((m = ruta.match(/^\/editar\/trabajo\/([0-9a-f-]{36})$/))) {
    const w = trabajos.get(m[1]);
    return c.json(w ? { estado: w.estado, mensaje: w.mensaje } : { estado: 'error', mensaje: 'No encontré ese cambio. Recarga la página.' }, 200, sinCache);
  }
  if (!(m = ruta.match(/^\/p\/([a-z0-9]{4,12})\/([1-9]|1[0-2])\/editar(?:\/(html|pedir|deshacer|original))?$/))) return null;
  const n = await pdb.porFolio(m[1]);
  const i = Number(m[2]);
  // ?eq=1: prueba del equipo (no cuenta como visita y el pedido queda con canal 'prueba', fuera de las reglas).
  // Las ocultas (descartadas) solo las abre el equipo: con sesión o en la prueba (15-dic-2026: Sebastián abría la 6 de
  // Impala, oculta, con su sesión y "Pedir cambios" decía "No encontrada").
  const prueba = c.req.query('eq') === '1' || (ocultas(n || {}).has(i) && Boolean(await sesion(c)));
  if (!n?.token || n.baja || !numeroValido(n, i) || (ocultas(n).has(i) && !prueba)) return c.text('No encontrada', 404);
  const accion = m[3] || '';
  const post = c.req.method === 'POST';
  if (!accion && !post) {
    if (!prueba) await pdb.q(`INSERT INTO prospeccion.clics (negocio_id, tipo, opcion) VALUES ($1,'editor',$2)`, [n.id, i]).catch(() => {});
    return c.html(paginaEditor(await conRevision(n), i, { hist: await historial(n, i, prueba ? 'prueba' : 'negocio'), negocio: true, base, prueba }), 200, sinCache);
  }
  if (accion === 'html' && !post) {
    const html = await fs.readFile(archivoDe(n, i), 'utf8').catch(() => null);
    return html == null ? c.text('No encontrada', 404) : c.html(conCuadriculasCompletas(html, { negocio: { giro: n.giro, tipo: n.tipo, nombre: n.nombre } }), 200, sinCache);
  }
  if (!post) return c.text('No', 405);
  if (accion === 'deshacer') return c.json(await deshacer(n, i));
  if (accion === 'original') return c.json(await original(n, i));
  if (accion === 'pedir') {
    const texto = String((await c.req.json().catch(() => ({})))?.texto || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, 1500);
    if (!texto) return c.json({ error: 'vacio' }, 400);
    if (!prueba && await excedeTope(n)) return c.json({ mensaje: 'Ya hiciste muchos cambios en la última hora. Espera un rato y sigue; también puedes escribirnos por WhatsApp.' });
    return c.json(encolarCambio(n, i, texto, { canal: prueba ? 'prueba' : 'negocio', correo: null }));
  }
  return c.text('No', 404);
}

/** Al arrancar: deja en el log los últimos pedidos hechos desde el editor (para revisar qué se pidió y cómo salió). */
export async function logPedidosRecientes({ q = pdb.q, horas = 6 } = {}) {
  await (await import('./pedidos.js')).migrarPedidos({ q });
  const r = await q(`SELECT id, creado, canal, folio, negocio, numero, letra, grupo, (avisado IS NOT NULL) AS avisado, left(pedido, 200) pedido, resultado, left(resumen, 160) resumen
    FROM prospeccion.pedidos_operadora WHERE canal IN ('editor','negocio','prueba') AND creado > now() - ($1 || ' hours')::interval ORDER BY id DESC LIMIT 15`, [String(horas)]);
  for (const p of r.rows || []) console.log(`[editor] pedidos recientes #${p.id}${p.grupo && p.grupo !== p.id ? ` (junto con #${p.grupo})` : ''}${p.avisado ? '' : ' (sin aviso)'} ${new Date(p.creado).toISOString()} ${p.canal} ${p.folio}/${p.numero} (${p.letra}) ${p.negocio || ''} — ${p.resultado}: ${p.pedido} | ${p.resumen || ''}`);
  return r.rows || [];
}
