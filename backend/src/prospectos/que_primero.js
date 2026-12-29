// "¿Qué prefieres ver primero, las publicaciones o el sitio?" (29-dic-2026, Sebastián por voz: "ya que el cliente elija qué quiere ver
// primero", y "va a ser también para los del scraper"). Es lo primero que ve el negocio al abrir su liga (timewins.site/p/<folio>).
// Reemplaza el orden fijo del 23-dic (página y después publicaciones); lo que sigue es igual: dominio, plan con tarjeta y redes.
//
//   primero='pagina':        páginas → elige una → publicaciones → dominio → plan
//   primero='publicaciones': publicaciones → páginas → elige una → dominio → plan
//
// - Solo se pregunta cuando de verdad puede ver las dos: sus 30 están hechas y la operadora ya las revisó. Si no, ve sus páginas y se le
//   pregunta la próxima vez que abra su liga, si todavía no elige página.
// - Las fechas cuentan desde que elige su página (mes/fechas.js). Quien ve antes las publicaciones las ve por número, del 1 al 30: no
//   pierde ningún día por verlas primero.
// - Sirve para cualquier negocio de prospeccion.negocios con páginas y mes, venga del scraper, del anuncio o de una agencia: no hay que
//   encender nada por negocio, basta con mandarle su liga.
export const OPCIONES = ['publicaciones', 'pagina'];
/** Lo que eligió, o null si todavía no se le pregunta. */
export const primeroDe = (n) => (OPCIONES.includes(n?.recorrido?.primero) ? n.recorrido.primero : null);
const NOMBRE_PASO = { pagina: 'Tu página', publicaciones: 'Tus publicaciones', dominio: 'Tu dominio', plan: 'Tu plan' };
/** Los pasos en el orden que eligió: [[clave, nombre], ...] */
export const pasosEnOrden = (primero) => (primero === 'publicaciones' ? ['publicaciones', 'pagina', 'dominio', 'plan'] : ['pagina', 'publicaciones', 'dominio', 'plan']).map((c) => [c, NOMBRE_PASO[c]]);

/** ¿A este negocio se le puede preguntar? Falta ver, aparte, que sus publicaciones ya estén a la vista (recorrido.mesDelNegocio). */
export function porPreguntar(n) {
  const r = n?.recorrido || {};
  if (!n?.token || n.baja || ['pagado', 'baja'].includes(n.pago_estado) || r.eligio_en || primeroDe(n)) return false;
  // Los que recibieron la liga de antes también, mientras no hayan elegido una página ni los esté atendiendo una persona.
  return Boolean(r.pedido_en) || (!n.opcion_elegida && !n.wa_humano);
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Los colores y la letra del chat de websites.timewins.ai (TEMA_TW de chat/pagina.js), siempre claro.
const CSS = `body{background:#fff;color:#1A1D23;font-family:'Plus Jakarta Sans',system-ui,sans-serif}.qp{max-width:860px;padding-top:clamp(28px,7vh,72px)}.qp h1{font-family:inherit;font-weight:800;letter-spacing:-.02em;color:#35578D;font-size:clamp(30px,7.4vw,46px);line-height:1.1;margin:8px 0 12px;text-wrap:balance}.qp .para,.qp .luego{color:#4F5664}.qp header p{font-size:18px;max-width:34em}
.dos{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:28px}.una{position:relative;background:#fff;border:1px solid #DEE0E3;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;transition:border-color .15s,box-shadow .15s}.una:hover,.una:focus-within{border-color:#385E94;box-shadow:0 8px 24px rgba(56,94,148,.18)}
.muestra{aspect-ratio:12/5;background:#EEF2F8;overflow:hidden;position:relative}.muestra.f{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:3px}.muestra img{width:100%;height:100%;min-width:0;min-height:0;object-fit:cover;display:block}.muestra iframe{position:absolute;top:0;left:0;width:1200px;height:500px;border:0;transform-origin:0 0;pointer-events:none}
.una .dice{padding:18px 18px 20px;display:flex;flex-direction:column;gap:6px;flex:1}.una h2{font-family:inherit;font-size:22px;font-weight:800;line-height:1.2}.una .dice p{color:#4F5664;margin-bottom:12px}.una button{margin-top:auto;min-height:52px;border:0;border-radius:10px;background:#385E94;color:#fff;font:700 17px/1.2 'Plus Jakarta Sans',system-ui,sans-serif;padding:12px 16px;cursor:pointer;width:100%}.una button::after{content:"";position:absolute;inset:0}.una button:hover{background:#2F5080}.una button:focus-visible{outline:3px solid #385E94;outline-offset:3px}.qp .luego{margin-top:22px;font-size:16px}
@media(max-width:560px){.dos{grid-template-columns:1fr;gap:14px;margin-top:22px}.una .dice{padding:14px 16px 16px}}`;
const LETRA = '<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;700;800&display=swap" rel="stylesheet">';

/** La pregunta. mes: lo que da recorrido.mesDelNegocio(); ops: las páginas que ve el negocio (se asoma la primera). */
export function paginaPrimero(pagina, n, base, { mes, ops, extra = '' }) {
  const tarjeta = (que, muestra, titulo, texto, boton) => `<form class="una" method="post" action="${base}/r/${n.folio}/primero"><input type="hidden" name="que" value="${que}">${muestra}<div class="dice"><h2>${titulo}</h2><p>${texto}</p><button type="submit">${boton}</button></div></form>`;
  return pagina(`${n.nombre} · qué quieres ver primero`, `${LETRA}<main class="w qp"><header><p class="para">Hecho para ${esc(n.nombre)}</p><h1>¿Qué prefieres ver primero?</h1><p>Te preparamos tus publicaciones para redes y tu sitio web.</p></header>
<div class="dos">${tarjeta('publicaciones', `<div class="muestra f" aria-hidden="true">${mes.fotos.slice(0, 3).map((u) => `<img src="${esc(u)}" alt="">`).join('')}</div>`, 'Tus publicaciones', `Son ${mes.total}, listas para tu Facebook y tu Instagram.`, 'Ver mis publicaciones')}
${tarjeta('pagina', `<div class="muestra" id="asoma" aria-hidden="true"><iframe src="${base}/p/${n.folio}/${ops[0].i}?vista=1" tabindex="-1" title="Vista previa de tu sitio"></iframe></div>`, 'Tu sitio web', ops.length === 1 ? 'Un diseño hecho con tus fotos.' : 'Varios diseños con tus fotos, para que escojas el que más te guste.', 'Ver mi sitio')}</div>
<p class="luego">Lo otro lo ves después, en esta misma liga.</p></main>
<script>(function(){function a(){var v=document.getElementById('asoma'),f=v&&v.querySelector('iframe');if(f)f.style.transform='scale('+(v.clientWidth/1200)+')'}addEventListener('resize',a);a();
document.addEventListener('submit',function(e){if(e.target.dataset.ya){e.preventDefault();return}e.target.dataset.ya=1});addEventListener('pageshow',function(e){if(e.persisted)location.reload()})})()</script>${extra}`, CSS);
}
