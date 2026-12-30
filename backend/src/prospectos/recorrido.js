// El recorrido del negocio con una sola liga (23-dic-2026, Sebastián por voz: "Mejor con una sola liga, que lo lleve por el proceso
// paso a paso", "para que al cliente le llegue todo junto y no se olvide de pagar"):
//   ¿qué quieres ver primero? → sus páginas y sus 30 publicaciones, en el orden que eligió → su dominio → planes y pago → redes.
// Desde el 29-dic-2026 el negocio escoge si empieza por las publicaciones o por el sitio (que_primero.js). Si empieza por el sitio, sus
// publicaciones salen en cuanto elige una página (Sebastián, 23-dic-2026), antes de pedirle nada.
// Todo en la página, sin saltar a WhatsApp. Lo tienen los negocios a los que se les tocó "Generar propuestas"
// (negocios.recorrido.pedido_en); los que recibieron la liga de antes siguen viendo lo de antes.
// Elegir dominio no lo compra: se compra al contratar, con las reglas de siempre (libre y con precio incluido).
import * as pdb from './db.js';
import { OPCIONES, porPreguntar, primeroDe, pasosEnOrden, paginaPrimero } from './que_primero.js';

export const COLUMNA = 'recorrido jsonb';
let listo = false;
export async function migrarRecorrido({ q = pdb.q } = {}) {
  if (listo && q === pdb.q) return;
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS ${COLUMNA}`);
  if (q === pdb.q) listo = true;
}
/** Tocó "No me interesa publicar en redes sociales" (publicacion_liga.js): ve sus páginas y su dominio, sin publicaciones ni planes en medio. No es baja. */
export const sinRedes = (n) => Boolean(n?.recorrido?.sin_redes_en);
export const enRecorrido = (n) => Boolean(n?.recorrido?.pedido_en);
export async function anotar(n, x) {
  await migrarRecorrido();
  const r = (await pdb.q(`UPDATE prospeccion.negocios SET recorrido = coalesce(recorrido,'{}'::jsonb) || $2::jsonb, actualizado=now() WHERE id=$1 RETURNING recorrido`, [n.id, JSON.stringify(x)])).rows[0];
  if (r) n.recorrido = r.recorrido;
  return n;
}
/** En qué paso va: pagina → publicaciones → dominio → plan → cliente. Solo cuenta lo que eligió aquí, no lo que tocó alguien del equipo antes.
 *  Quien vio primero sus publicaciones ya trae pubs_en: al elegir su página pasa directo al dominio. */
export function pasoDe(n) {
  if (n.pago_estado === 'pagado') return 'cliente';
  const r = n.recorrido || {};
  return !r.eligio_en || !n.opcion_elegida ? 'pagina' : r.dominio_en ? 'plan' : r.pubs_en || r.sin_redes_en ? 'dominio' : 'publicaciones';
}

/* ---------------- Dominio ---------------- */
const VIGENCIA = 12 * 3600e3;
const formaDominio = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(\.[a-z]{2,})+$/;
// Primero las terminaciones que la gente reconoce.
const ORDEN = ['com', 'com.mx', 'mx', 'online', 'store', 'shop', 'site'], rango = (d) => { const k = ORDEN.indexOf(d.slice(d.indexOf('.') + 1)); return k < 0 ? 99 : k; };
/** Dominios libres e incluidos. Los de su nombre se guardan unas horas: buscarlos tarda varios segundos. → { opciones: [..], ocupados: [..] } */
export async function opcionesDominio(n, { idea = '', buscar = null, ahora = Date.now() } = {}) {
  const suya = String(idea || '').trim().slice(0, 60), g = n.recorrido?.dominios;
  if (!suya && g?.opciones?.length && ahora - Date.parse(g.en) < VIGENCIA) return { opciones: g.opciones, ocupados: [], aparte: [] };
  buscar ||= (await import('../entrevista/dominio.js')).buscarOpciones;
  const nombre = n.prueba ? n.nombre.replace(/^Prueba /, '') : n.nombre;
  const r = await buscar(suya || nombre, { negocio: { nombre } });
  const opciones = (r.opciones || []).map((o) => o.dominio).sort((a, b) => rango(a) - rango(b)), vistos = { ...(n.recorrido?.vistos || {}), ...Object.fromEntries(opciones.map((d) => [d, ahora])) };
  await anotar(n, { ...(suya ? {} : { dominios: { en: new Date(ahora).toISOString(), opciones } }), vistos });
  return { opciones, ocupados: r.pedidoNoLibre || [], aparte: (r.aparte || []).map((o) => o.dominio) };
}
/** Guarda el dominio que eligió. Si no salió en su búsqueda de hace rato, se vuelve a revisar que esté libre y entre en lo incluido. */
export async function elegirDominio(n, dominio, { cotizar = null, cabe = null, ahora = Date.now() } = {}) {
  const d = String(dominio || '').trim().toLowerCase();
  if (!formaDominio.test(d)) return { ok: false, motivo: 'Ese dominio no es válido. Elige uno de la lista.' };
  if (!(ahora - Number(n.recorrido?.vistos?.[d] || 0) < VIGENCIA)) {
    cotizar ||= (await import('../dominio/compra.js')).cotizarParaCliente; cabe ||= (await import('../entrevista/dominio.js')).cabeIncluido;
    const c = await cotizar(d).catch((e) => ({ error: e.codigo || e.message }));
    if (c.error === 'no_disponible') return { ok: false, motivo: `${d} ya está ocupado. Elige otro.` };
    if (c.error || !cabe(c.precio)) return { ok: false, motivo: `No pudimos apartar ${d}. Elige uno de la lista.` };
  }
  await pdb.actualizar(n.id, { dominio_elegido: d });
  await anotar(n, { dominio_en: new Date(ahora).toISOString(), dominio_despues: false });
  n.dominio_elegido = d;
  return { ok: true, dominio: d };
}

/* ---------------- Páginas ---------------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const CSS_PASOS = `.rec{list-style:none;padding:0;margin:0 auto 26px;max-width:640px;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px;font-size:14px;line-height:1.25}.rec li{border-top:4px solid #DDD2C2;padding-top:8px;color:#6B5E52}.rec .ya{border-color:#1F7A4D}.rec .aqui{border-color:#1F7A4D;color:#2A2420;font-weight:700}`;
export const pasosHtml = (aqui, primero = null, sin = false) => { const pasos = pasosEnOrden(primero).filter(([c]) => !sin || c === 'pagina' || c === 'dominio'), k = pasos.findIndex(([c]) => c === aqui); return `<ol class="rec" aria-label="Pasos">${pasos.map(([, t], i) => `<li class="${i < k ? 'ya' : i === k ? 'aqui' : ''}"${i === k ? ' aria-current="step"' : ''}>${t}${i < k ? ' ✓' : ''}</li>`).join('')}</ol>`; };
const CSS = `${CSS_PASOS}.rw{max-width:640px}h1{font-size:clamp(30px,7vw,44px)}.rw>p{margin-top:12px;font-size:18px}.rw h2{font-size:21px;margin-top:30px}.feli{background:#fff;border:1px solid #E5DACB;border-radius:16px;padding:16px 18px;margin-bottom:28px;font-size:18px}.feli p+p{margin-top:6px}
.doms{list-style:none;padding:0;margin:22px 0 0;display:grid;gap:10px}.doms form{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:#fff;border:1px solid #E5DACB;border-radius:16px;padding:12px 14px 12px 18px}.doms b{font-size:19px;overflow-wrap:anywhere;flex:1 1 180px}
.otro{display:flex;gap:10px;flex-wrap:wrap;margin-top:10px}.otro input{flex:1 1 200px;min-height:48px;border:1px solid #B9AC9B;border-radius:14px;padding:0 14px;font:inherit;background:#fff}.mal{color:#9C2A1C;font-weight:600}.links{margin-top:30px;display:flex;flex-wrap:wrap;gap:8px 22px}.links a,.links button{background:none;border:0;padding:8px 0;font:inherit;color:#6B5E52;text-decoration:underline;cursor:pointer}
.eleg{background:#fff;border:1px solid #E5DACB;border-radius:16px;padding:14px 18px;margin-top:20px;font-size:21px;font-weight:700;overflow-wrap:anywhere}.fotos{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:22px 0}.fotos img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:12px;display:block}.g1{font-size:19px;min-height:56px;padding:14px 28px}@media(max-width:520px){.fotos img:nth-child(4){display:none}.fotos{grid-template-columns:repeat(3,1fr)}.g1{width:100%}}`;

/** Lo que entra en la lista de dominios. */
export const listaDominios = (n, base, r, { idea = '' } = {}) => `${r.ocupados.length && idea ? `<p class="muted">${r.ocupados.map(esc).join(' y ')} ya ${r.ocupados.length === 1 ? 'está ocupado' : 'están ocupados'}.</p>` : ''}${r.aparte?.length && idea && /\./.test(idea) ? `<p class="muted">${r.aparte.map(esc).join(' y ')} no ${r.aparte.length === 1 ? 'entra' : 'entran'} en el regalo.${r.opciones.length ? ' Estos sí.' : ''}</p>` : ''}${r.opciones.length ? `<ul class="doms">${r.opciones.map((d) => `<li><form method="post" action="${base}/r/${n.folio}/dominio"><input type="hidden" name="dominio" value="${esc(d)}"><b>${esc(d)}</b><button class="btn wa" type="submit" aria-label="Elegir ${esc(d)}">Elegir este</button></form></li>`).join('')}</ul>` : '<p>No encontramos uno libre con ese nombre. Prueba con otro más corto o más específico.</p>'}`;

/** Había dicho que no le interesaba publicar en redes y cambia de idea. */
const SI_QUIERO = (n, base) => `<form method="post" action="${base}/r/${n.folio}/primero"><input type="hidden" name="que" value="publicaciones"><button type="submit">Sí quiero ver mis publicaciones</button></form>`;
export function paginaDominio(pagina, n, base, { numero = null, error = '', extra = '', publicaciones = '', completo = true, aviso = '' } = {}) {
  return pagina(`${n.nombre} · elige tu dominio`, `<div class="w rw">${pasosHtml('dominio', primeroDe(n), sinRedes(n))}${primeroDe(n) === 'publicaciones' && !sinRedes(n) ? `<div class="feli"><p><b>¡Felicidades! Ya elegiste tu página.</b></p>${aviso ? `<p>${esc(aviso)}</p>` : ''}</div>` : ''}<h1>Elige tu dominio</h1>
<p>Es la dirección con la que te van a encontrar en internet.${sinRedes(n) ? '' : ' Va de regalo mientras sigan tus publicaciones, y lo renovamos nosotros.'}</p>
${error ? `<p class="mal" role="alert">${esc(error)}</p>` : ''}
<h2>Estos están libres para ti</h2><div id="doms" aria-live="polite"><p class="muted">Buscando dominios libres para tu negocio. Tarda unos segundos.</p></div>
<h2>¿Prefieres otro nombre?</h2><form class="otro" id="otro"><input name="idea" maxlength="60" aria-label="Otro nombre para tu dominio" placeholder="Escríbelo aquí" autocomplete="off" required><button class="btn sec" type="submit">Buscar</button></form>
<div class="links">${!publicaciones ? '' : sinRedes(n) && completo ? SI_QUIERO(n, base) : `<a href="${esc(publicaciones)}">Ver mis publicaciones</a>`}<a href="${base}/p/${n.folio}?elegir=1">Cambiar de página${numero ? ` (elegiste la opción ${numero})` : ''}</a><form method="post" action="${base}/r/${n.folio}/dominio"><input type="hidden" name="despues" value="1"><button type="submit">Elegir mi dominio después</button></form></div></div>
<script>(function(){var d=document.getElementById('doms'),f=document.getElementById('otro'),v=0;
function pide(i){var k=++v;d.innerHTML='<p class="muted">Buscando dominios libres'+(i?'':' para tu negocio')+'. Tarda unos segundos.</p>';
fetch('${base}/r/${n.folio}/dominios'+(i?'?idea='+encodeURIComponent(i):''),{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(h){if(k===v)d.innerHTML=h}).catch(function(){if(k===v){d.innerHTML='<p>No pudimos buscar en este momento. </p><button class="btn sec" type="button">Intentar otra vez</button>';d.querySelector('button').onclick=function(){pide(i)}}})}
f.addEventListener('submit',function(e){e.preventDefault();pide(f.idea.value.trim())});
document.addEventListener('submit',function(e){if(e.target===f)return;if(e.target.dataset.ya){e.preventDefault();return}e.target.dataset.ya=1});
addEventListener('pageshow',function(e){if(e.persisted)location.reload()});pide('')})()</script>${extra}`, CSS);
}

/** Donde va: por ver sus publicaciones o por elegir su plan. mes: { nombre, liga, plan, fotos } o null si su mes todavía no se puede ver. */
export function paginaTuyo(pagina, n, base, { mes = null, extra = '' } = {}) {
  const d = n.recorrido?.dominio_despues ? null : n.dominio_elegido, plan = pasoDe(n) === 'plan';
  // No quiso publicar en redes: aquí termina lo que puede hacer solo; sigue una persona (se le avisa al elegir, abajo).
  if (sinRedes(n)) return pagina(`${n.nombre} · tu página`, `<div class="w rw">${pasosHtml('dominio', 'pagina', true)}<h1>¡Felicidades! ${d ? 'Ya tienes tu página y tu dominio' : 'Ya elegiste tu página'}</h1>
${d ? `<p class="eleg">${esc(d)}</p>` : ''}<p>Una persona del equipo te escribe por WhatsApp para contarte lo que sigue con tu página.</p>
<div class="links"><a href="${base}/r/${n.folio}/dominio">${d ? 'Cambiar de dominio' : 'Elegir mi dominio'}</a><a href="${base}/p/${n.folio}?elegir=1">Cambiar de página</a>${mes?.completo ? SI_QUIERO(n, base) : ''}</div></div>
<script>addEventListener('pageshow',function(e){if(e.persisted)location.reload()})</script>${extra}`, CSS);
  return pagina(`${n.nombre} · tu página`, `<div class="w rw">${pasosHtml(plan ? 'plan' : 'publicaciones', primeroDe(n))}<h1>¡Felicidades! ${d ? 'Ya tienes tu página y tu dominio' : plan ? 'Ya tienes tu página' : 'Ya elegiste tu página'}</h1>
${d ? `<p class="eleg">${esc(d)}</p>` : ''}
${mes ? `<p>${plan ? 'Tus publicaciones ya están hechas. Elige tu plan y nosotros las publicamos.' : 'Estas son las publicaciones que preparamos para ti, una por día desde hoy.'}</p>${mes.fotos.length ? `<div class="fotos">${mes.fotos.map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</div>` : ''}<p><a class="btn wa g1" href="${esc(plan ? mes.plan : mes.liga)}">${plan ? 'Elegir mi plan' : `Ver mis publicaciones${mes.nombre ? ` de ${esc(mes.nombre)}` : ' del mes'}`}</a></p>` : '<p>Estamos terminando el mes de publicaciones que preparamos para ti. Vuelve a abrir esta liga más tarde y aquí estará.</p>'}${!mes && !plan ? `<p><a class="btn wa g1" href="${base}/r/${n.folio}/dominio">Mientras, elegir mi dominio</a></p>` : ''}
<p class="muted" style="font-size:16px">Tu página se publica${d ? ` en ${esc(d)}` : ''} cuando actives tu plan.</p>
<div class="links">${plan && mes ? `<a href="${esc(mes.liga)}">Ver mis publicaciones</a>` : ''}${plan ? `<a href="${base}/r/${n.folio}/dominio">${d ? 'Cambiar de dominio' : 'Elegir mi dominio'}</a>` : ''}<a href="${base}/p/${n.folio}?elegir=1">Cambiar de página</a></div></div>
<script>addEventListener('pageshow',function(e){if(e.persisted)location.reload()})</script>${extra}`, CSS);
}

/** Lo que ve alguien del equipo si toca un botón del negocio en una liga de verdad: no se anota nada. */
const paginaEquipo = (pagina, n, base) => pagina(`${n.nombre} · vista del equipo`, `<div class="w rw"><h1>Este botón es del negocio</h1><p>Abriste la liga de ${esc(n.nombre)} en un navegador del equipo, así que no anotamos nada por él. Para recorrer todo el proceso usa el negocio de prueba.</p><div class="links"><a href="${base}/p/${n.folio}">Volver a su liga</a></div></div>`, CSS);
/** Escogió ver primero sus publicaciones, cerró, y volvió a abrir su liga sin haber pasado a las páginas. */
export const paginaSigue = (pagina, n, base, { mes, extra = '' }) => pagina(`${n.nombre} · tus publicaciones`, `<div class="w rw">${pasosHtml('publicaciones', 'publicaciones')}<h1>Tus publicaciones te esperan</h1>
<p>Son las ${mes.total} que preparamos para ti. Cuando termines de verlas, eliges tu página.</p>${mes.fotos.length ? `<div class="fotos">${mes.fotos.map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</div>` : ''}<p><a class="btn wa g1" href="${esc(mes.liga)}">Ver mis publicaciones</a></p>
<div class="links"><a href="${base}/r/${n.folio}/pagina">Pasar a elegir mi página</a></div></div>
<script>addEventListener('pageshow',function(e){if(e.persisted)location.reload()})</script>${extra}`, CSS);

/** Su mes, si ya se puede ver. */
export async function mesDelNegocio(n) {
  const V = await import('../mes/venta.js'), C = await import('../calendario/index.js'), m = await V.mesDe(n);
  // Si se están rehaciendo algunas con las fotos que mandó, o porque su agencia cambió una, sigue viendo las de antes.
  const cal = (m?.estado === 'listo' || (m?.estado === 'videos' && m.listo_en && (m.fotos_dueno?.usadas_a || n.agencia))) && m.calendario ? await C.leer(m.calendario) : null;
  if (!cal || C.enAdelanto(cal)) return null;
  if (!(await import('../mes/revision.js')).visible(n, m)) return null;
  // completo: sus 30, ni una menos. Un mes puede quedar listo con menos (mes/generar.js); ese se le enseña después de elegir página, como antes.
  const total = Math.min(30, cal.publicaciones.length);
  return { inicio: m.inicio || null, abierto: Boolean(m.abierto_en), total, completo: total >= 30 && (n.prueba || m.estado !== 'listo' || Number(m.listas) >= 30), // si se rehacen algunas con sus fotos, ve las 30 de antes
    nombre: m.flotante ? '' : V.nombreMes(m.mes), liga: V.urlDe(m.calendario), plan: `${V.urlDe(m.calendario)}/plan`, fotos: (await import('../mes/fotos_dueno.js')).comoLoVe(cal, m).publicaciones.map((p) => p.imagen).filter(Boolean).slice(0, 4) };
}

/** Escogió ver primero sus publicaciones y las abrió, haya pasado a las páginas con el botón o con Atrás. */
export const yaLasVio = (n, mes) => primeroDe(n) === 'publicaciones' && Boolean(n.recorrido.pubs_en || mes?.abierto);
/** A dónde sigue: directo a sus publicaciones o a los planes si ya se pueden ver; si no, a la página que se lo dice. */
async function siguiente(n, base) {
  const p = pasoDe(n);
  if (p === 'dominio') return `${base}/r/${n.folio}/dominio`;
  if (sinRedes(n)) return `${base}/r/${n.folio}/tuyo`;
  const mes = await mesDelNegocio(n).catch((e) => { console.error('[recorrido] mes', n.folio, e.message); return null; });
  return !mes ? `${base}/r/${n.folio}/tuyo` : p === 'plan' ? mes.plan : mes.liga;
}
export const RUTA = /^\/r\/([a-z0-9]{4,12})\/(elegir\/([1-9]|1[0-2])|primero|pagina|dominio|dominios|tuyo)$/;
/** Alguien del equipo mirando la liga de un negocio de verdad: puede pasear, pero no se anota que el negocio escogió. */
const delEquipo = async (c, n) => !n.prueba && (await import('./ligas.js')).esEquipo(c);
/** Quien lo lleva se entera: la página le dice al negocio que una persona le va a escribir. */
const avisarSinRedes = (n, que) => import('./telegram_revision.js').then((T) => T.avisarOperadora(n, [`*${n.nombre}* ${que}. No le interesa publicar en redes, así que la página ya no le enseña planes: escríbele tú por WhatsApp para contarle lo que sigue.`])).catch((e) => console.error('[recorrido] aviso', n.folio, e.message));
const SIN = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
/** deps: { pagina, visiblesDe, registrarEleccion, numeroDe } de rutas.js. */
export async function atenderRecorrido(c, m, base, { pagina, visiblesDe, registrarEleccion, buscar = null, cotizar = null, cabe = null }) {
  await migrarRecorrido();
  const n = await pdb.porFolio(m[1]);
  const a = m[2];
  if (!n?.token) return c.text('No encontrado', 404);
  const POST = c.req.method === 'POST', va = (r) => c.redirect(`${base}${r}`, 303);
  // Dejó la pregunta abierta y mientras tanto cambió algo (lo atiende una persona, ya eligió en otra pestaña): su liga le enseña lo que le toca.
  if (!enRecorrido(n) && !(a === 'primero' && porPreguntar(n))) return ['primero', 'pagina'].includes(a) ? va(`/p/${n.folio}`) : c.text('No encontrado', 404);
  if (n.pago_estado === 'pagado') { const l = await (await import('../mes/venta.js')).ligaListo(n); return a === 'dominios' || !l ? c.text('No encontrado', 404) : c.redirect(l, 303); }
  // Escogió qué ver primero. Puede cambiar de idea mientras no elija su página.
  if (a === 'primero') {
    const que = POST ? (await c.req.parseBody()).que : null, cambia = que === 'publicaciones' && sinRedes(n), mes = OPCIONES.includes(que) && (!n.recorrido?.eligio_en || cambia) ? await mesDelNegocio(n) : null;
    if (!mes?.completo) return va(`/p/${n.folio}`);
    const sigue = () => (que === 'pagina' ? va(`/p/${n.folio}?elegir=1`) : c.redirect(mes.liga, 303));
    if (await delEquipo(c, n)) return que === 'pagina' ? sigue() : c.redirect(`${mes.liga}?eq=1`, 303);
    const en = new Date().toISOString();
    // Los de la liga de antes entran aquí a la liga única: sigue paso a paso y no se le pide nada a la operadora.
    // Si ya las había visto, el orden no cambia aunque toque el otro botón en una pestaña vieja.
    await anotar(n, { primero: n.recorrido?.pubs_en ? 'publicaciones' : n.recorrido?.eligio_en ? 'pagina' : que, primero_en: en, ...(cambia ? { sin_redes_en: null } : {}), ...(enRecorrido(n) ? {} : { pedido_en: en, pedido_por: 'su liga', avisado_en: en }) });
    console.log(`[recorrido] ${n.folio} quiere ver primero ${que === 'pagina' ? 'su sitio' : 'sus publicaciones'}`);
    return sigue();
  }
  // Pasa a escoger su página. Solo cuenta que ya vio sus publicaciones si de verdad las abrió; si se las saltó, le salen al elegir página.
  if (a === 'pagina') {
    if (!n.recorrido.eligio_en && !n.recorrido.pubs_en && !await delEquipo(c, n)) {
      const mes = await mesDelNegocio(n);
      if (mes?.abierto) await anotar(n, { pubs_en: new Date().toISOString(), primero: 'publicaciones' });
      else if (primeroDe(n)) await anotar(n, { primero: 'pagina' });
      else return va(`/p/${n.folio}`);
    }
    return va(`/p/${n.folio}?elegir=1`);
  }
  if (m[3]) {
    if (!POST) return va(`/p/${n.folio}/${m[3]}`);
    const i = Number(m[3]);
    if (!(await visiblesDe(n)).some((o) => o.i === i)) return va(`/p/${n.folio}?elegir=1`);
    if (await delEquipo(c, n)) return c.html(paginaEquipo(pagina, n, base), 200, SIN);
    await registrarEleccion(n, i, c);
    const en = new Date().toISOString(), vio = yaLasVio(n, await mesDelNegocio(n).catch(() => null));
    await anotar(n, { eligio_en: en, ...(vio ? { pubs_en: n.recorrido.pubs_en || en } : { primero: 'pagina' }) });
    if (sinRedes(n)) avisarSinRedes(n, `eligió su página (la opción ${(await visiblesDe(n)).findIndex((o) => o.i === i) + 1})`);
    // Sus 30 publicaciones cuentan desde hoy.
    await (await import('../mes/fechas.js')).alAceptar(n).catch((e) => console.error('[recorrido] fechas', n.folio, e.message));
    console.log(`[recorrido] ${n.folio} eligió la ${i}`);
    n.opcion_elegida = i;
    return c.redirect(await siguiente(n, base), 303);
  }
  if (pasoDe(n) === 'pagina') return a === 'dominios' ? c.text('No encontrado', 404) : va(`/p/${n.folio}`);
  // Pasó a elegir su dominio: ya vio sus publicaciones.
  const equipo = await delEquipo(c, n);
  if (a !== 'tuyo' && !n.recorrido.pubs_en && !equipo && !sinRedes(n)) await anotar(n, { pubs_en: new Date().toISOString() });
  const ver = async (error = '') => c.html(paginaDominio(pagina, n, base, { error, ...await paraDominio(n, visiblesDe) }), error ? 409 : 200, SIN);
  if (a === 'dominios') {
    const idea = String(c.req.query('idea') || '').trim();
    try { return c.html(listaDominios(n, base, await opcionesDominio(n, { idea, buscar }), { idea }), 200, SIN); }
    catch (e) { console.error('[recorrido] dominios', n.folio, e.message); return c.text('No se pudo', 502, SIN); }
  }
  if (a === 'dominio') {
    if (!POST) return ver();
    if (equipo) return c.html(paginaEquipo(pagina, n, base), 200, SIN);
    const b = await c.req.parseBody();
    if (b.despues) { await pdb.actualizar(n.id, { dominio_elegido: null }); await anotar(n, { dominio_en: new Date().toISOString(), dominio_despues: true }); return c.redirect(await siguiente(n, base), 303); }
    const r = await elegirDominio(n, b.dominio, { cotizar, cabe });
    if (!r.ok) return ver(r.motivo);
    console.log(`[recorrido] ${n.folio} eligió ${r.dominio}`);
    if (sinRedes(n)) avisarSinRedes(n, `eligió su dominio: ${r.dominio}`);
    return c.redirect(await siguiente(n, base), 303);
  }
  if (pasoDe(n) === 'dominio') return va(`/r/${n.folio}/dominio`);
  return c.html(paginaTuyo(pagina, n, base, { mes: await mesDelNegocio(n) }), 200, SIN);
}

/** Lo que enseña el paso del dominio, además de los dominios. */
async function paraDominio(n, visiblesDe) {
  const mes = await mesDelNegocio(n).catch(() => null);
  return { publicaciones: mes?.liga, completo: mes?.completo, aviso: mes && (await import('../mes/fechas.js')).avisoConectar({ flotante: true, inicio: mes.inicio }), numero: (await visiblesDe(n)).findIndex((o) => o.i === n.opcion_elegida) + 1 || null };
}
/** Al abrir su liga: la pregunta de qué ver primero o, si ya la contestó, donde se quedó. → HTML, o null si le tocan las miniaturas. extra: el aviso de apertura. */
export async function dondeIba(n, base, { pagina, visiblesDe, extra = '' }) {
  const p = pasoDe(n);
  if (p === 'pagina') {
    const sigue = enRecorrido(n) && primeroDe(n) === 'publicaciones' && !n.recorrido.pubs_en && !sinRedes(n);
    if (!sigue && !porPreguntar(n)) return null;
    const mes = await mesDelNegocio(n).catch((e) => { console.error('[recorrido] mes', n.folio, e.message); return null; });
    if (!mes || (!sigue && !mes.completo)) return null;
    if (sigue) return paginaSigue(pagina, n, base, { mes, extra });
    const ops = await visiblesDe(n);
    return ops.length ? paginaPrimero(pagina, n, base, { mes, ops, extra }) : null;
  }
  if (!enRecorrido(n)) return null;
  if (p === 'dominio') return paginaDominio(pagina, n, base, { extra, ...await paraDominio(n, visiblesDe) });
  if (p === 'publicaciones' || p === 'plan') return paginaTuyo(pagina, n, base, { mes: await mesDelNegocio(n), extra });
  return null;
}

/* ---------------- "Generar propuestas" y el aviso de las 9 ---------------- */
const MERIDA_MS = 6 * 3600e3, HORA = 9;
const diaLocal = (x) => new Date(new Date(x).getTime() - MERIDA_MS).toISOString().slice(0, 10);
export const AVISO_9 = 'Mañana a las 9 de la mañana te llega un Telegram con el mensaje para mandarle por WhatsApp. Lleva una sola liga, con sus páginas y sus publicaciones del mes, que se terminan durante la noche.';
/** Toca "Generar propuestas": se encarga su mes y queda para el aviso de mañana. No le manda nada a nadie. */
export async function pedir(n, { por = null, ahora = new Date() } = {}) {
  await migrarRecorrido();
  // Si entró por contestar en su liga, todavía no hay aviso que mandar: se pide aquí, sin borrar lo que ya eligió.
  const porSuLiga = n.recorrido?.pedido_por === 'su liga';
  if (enRecorrido(n) && !porSuLiga) return { ok: true, ya: true, mensaje: AVISO_9 };
  await anotar(n, { pedido_en: ahora.toISOString(), pedido_por: por, avisado_en: null, ...(porSuLiga ? {} : { primero: null, eligio_en: null, pubs_en: null, dominio_en: null, dominio_despues: null }) });
  await (await import('../mes/index.js')).alAprobar(n);
  // Los dominios se buscan desde ahora: cuando el negocio elija su página, ya están.
  opcionesDominio(n).catch((e) => console.error('[recorrido] dominios', n.folio, e.message));
  console.log(`[recorrido] ${n.folio} pedido por ${por || '-'}`);
  return { ok: true, mensaje: AVISO_9 };
}
export async function cancelar(n) {
  if (!enRecorrido(n)) return { ok: true, ya: true };
  await anotar(n, { pedido_en: null, primero: null, pubs_en: null });
  return { ok: true, mensaje: `${n.nombre} ya no sale en el aviso de mañana.` };
}
/** ¿Su mes se puede mandar? Completo y revisado por la operadora (mes/revision.js). → null o qué falta. */
export async function queFalta(n, m) {
  if (!m) return 'su mes de publicaciones no se ha empezado';
  if (m.estado === 'error') return `sus publicaciones no se pudieron terminar (${m.error || 'hay que revisarlas'})`;
  if (m.estado !== 'listo' || Number(m.listas) < Number(m.total)) return `sus publicaciones van en ${m.listas || 0} de ${m.total || 30}`;
  if (!(await import('../mes/revision.js')).visible(n, m)) return 'falta que revises sus publicaciones y toques "Terminar y mostrárselas al negocio" en su calendario';
  return null;
}
/** El mensaje para el negocio, con su liga única. fijo: el mismo código siempre (se copia de Telegram). */
export async function mensajeDe(n, { fijo = false } = {}) {
  const O = await import('./operadora.js'), L = await import('./ligas.js'), t = O.textoWhatsApp(await O.conMes(n));
  return fijo ? L.ponerCodigo(t, n.folio, await L.codigoFijo(n, { canal: 'whatsapp', paso: 0 })) : t;
}
/** Lo que le llega a la operadora: a quién y, aparte, el mensaje tal como se manda. */
export async function telegramDe(n, opts) {
  const A = await import('./arranque.js'), { conMas } = await import('./negocios.js');
  return [`Ya está listo ${n.nombre}. Mándale este mensaje por WhatsApp al ${conMas(A.celular(n)) || '(no tiene celular)'}:`, await mensajeDe(n, opts)];
}
/**
 * A las 9 de la mañana (Mérida), una vez por negocio: el mensaje de los que ya están; de los que no, qué les falta (una vez al día).
 * Apagado con el interruptor 'aviso9' hasta que Sebastián diga que sí. Los negocios de prueba no pasan por aquí.
 */
export async function avisar9({ ahora = new Date(), prendido = null, avisar = null } = {}) {
  const r = { listos: [], faltan: [] }, h = new Date(ahora.getTime() - MERIDA_MS).getUTCHours();
  if (h !== HORA) return r;
  prendido ||= (await import('./automaticos.js')).encendido;
  if (!(await prendido('aviso9'))) return r;
  avisar ||= (await import('./telegram_revision.js')).avisarOperadora;
  await pdb.migrar(); await migrarRecorrido();
  const V = await import('../mes/venta.js'), hoy = diaLocal(ahora);
  const filas = (await pdb.q(`SELECT n.* FROM prospeccion.negocios n WHERE n.recorrido->>'pedido_en' IS NOT NULL AND n.recorrido->>'avisado_en' IS NULL AND NOT n.baja AND NOT n.prueba AND n.anuncio_en IS NULL
    AND coalesce(n.pago_estado,'') <> 'pagado' AND NOT EXISTS (SELECT 1 FROM prospeccion.envios v WHERE v.negocio_id=n.id AND v.canal='whatsapp' AND v.paso=0) ORDER BY n.recorrido->>'pedido_en'`)).rows;
  for (const n of filas) {
    if (diaLocal(n.recorrido.pedido_en) >= hoy) continue;
    const falta = await queFalta(n, await V.mesDe(n));
    if (falta && n.recorrido.falta_dia === hoy) continue;
    await anotar(n, falta ? { falta_dia: hoy } : { avisado_en: ahora.toISOString() }); // se aparta antes: dos pasadas no mandan dos
    try { await avisar(n, falta ? [`${n.nombre} todavía no se puede mandar: ${falta}. Mañana a las 9 te vuelvo a decir.`] : await telegramDe(n, { fijo: true })); (falta ? r.faltan : r.listos).push(n.folio); }
    catch (e) { console.error('[recorrido] aviso', n.folio, e.message); }
  }
  if (r.listos.length || r.faltan.length) console.log(`[recorrido] 9 am: listos ${r.listos.join(',') || '-'} · faltan ${r.faltan.join(',') || '-'}`);
  return r;
}
