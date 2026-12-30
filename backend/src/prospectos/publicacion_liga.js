// La página de una publicación: a donde llega el negocio al tocar "Ver esta publicación" en una tarjeta del WhatsApp (30-dic-2026).
// Sebastián, por voz: arriba "dos botones, uno que diga ver las 30 publicaciones y otro que diga ver mis páginas web", y abajo uno que diga
// que no le interesa publicar en redes sociales, "en esta landing page de la publicación".
//   timewins.site/p/<folio>[/<codigo>]/ver/<dia>   una publicación
//   timewins.site/p/<folio>[/<codigo>]/paginas     sus páginas web (el otro botón de cada tarjeta)
//   POST .../ver/<dia>      la tiene a la vista: cuenta la visita, y esa publicación como vista en su calendario
//   POST .../sin-redes      "No me interesa publicar en redes sociales"
//   timewins.site/p/<folio>/tarjeta/<dia>          la imagen de la tarjeta (carrusel_publicaciones.js la fotografía)
// - Abrir una publicación no es haber visto las 30: al elegir su página se le enseñan, salvo que diga que no le interesan.
// - "No me interesa publicar en redes" NO es BAJA: sigue recibiendo mensajes y pasa a sus páginas web. Queda en
//   negocios.recorrido.sin_redes_en y en prospeccion.clics (tipo 'sin_redes'), y lo sabe quien lo lleva. Si luego pide ver sus publicaciones, se quita.
// - Las visitas del equipo no cuentan, y las vistas previas de WhatsApp tampoco: avisa la página cuando alguien la tiene a la vista.
import * as pdb from './db.js';
import { abierta, deCodigo, esEquipo, FORMA_CODIGO, recordarCodigo } from './ligas.js';
import { anotar, enRecorrido, mesDelNegocio, migrarRecorrido, sinRedes } from './recorrido.js';
import { porPreguntar } from './que_primero.js';

export const RUTA_PUBLICACION = new RegExp(`^/p/([a-z0-9]{4,12})(?:/(${FORMA_CODIGO}))?/(ver/([1-9]|[12]\\d|3[01])|paginas|sin-redes|tarjeta/([1-9]|[12]\\d|3[01]))$`);
export const TEXTOS = { todas: (k) => `Ver las ${k} publicaciones`, paginas: 'Ver mis páginas web', no: 'No me interesa publicar en redes sociales' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** El negocio de prueba se llama "Prueba …" por dentro; en lo que se le enseña como cliente va su nombre. */
export const nombreLimpio = (n) => (n.prueba ? n.nombre.replace(/^Prueba /, '') : n.nombre);

/** Sus publicaciones tal como las ve el negocio, o null si todavía no se le enseñan. → { mes, cal, lista } */
export async function publicacionesDe(n) {
  const mes = await mesDelNegocio(n);
  if (!mes) return null;
  const V = await import('../mes/venta.js'), C = await import('../calendario/index.js'), F = await import('../mes/fotos_dueno.js');
  const m = await V.mesDe(n), cal = await C.leer(m.calendario);
  return { mes, cal, lista: C.conCambios(F.comoLoVe(cal, m)).filter((p) => p.dia <= 30) };
}

const CSS = `body{background:#fff;color:#1A1D23;font-family:'Plus Jakarta Sans',system-ui,sans-serif}.pu{max-width:520px;margin:0 auto;padding:16px 16px 48px}
.pu .dos{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pu .dos form{display:flex}.pu button,.pu .b{width:100%;min-height:58px;border-radius:12px;padding:10px 12px;font:700 17px/1.2 'Plus Jakarta Sans',system-ui,sans-serif;cursor:pointer;text-wrap:balance;display:flex;align-items:center;justify-content:center;text-align:center;text-decoration:none}
.pu .p1{background:#385E94;color:#fff;border:2px solid #385E94}.pu .p1:hover{background:#2F5080}.pu .p2{background:#fff;color:#35578D;border:2px solid #385E94}.pu .p2:hover{background:#EEF2F8}.pu button:focus-visible,.pu .b:focus-visible{outline:3px solid #1A1D23;outline-offset:3px}
.pu h1{font-family:inherit;font-weight:800;letter-spacing:-.02em;color:#35578D;font-size:clamp(26px,7vw,34px);line-height:1.12;margin:26px 0 4px;text-wrap:balance}.pu .sub{color:#4F5664;font-size:17px;margin-bottom:16px}
.pu .media{background:#EEF2F8;border-radius:16px;overflow:hidden;display:flex;justify-content:center}.pu video,.pu .media img{display:block;width:100%;height:auto;max-height:74vh;object-fit:contain;background:#14161A}
.pu .copy{white-space:pre-line;font-size:18px;line-height:1.55;margin-top:18px;overflow-wrap:anywhere}.pu .no{margin-top:34px;padding-top:24px;border-top:1px solid #DEE0E3}.pu .no button{background:#fff;color:#4F5664;border:1px solid #B9BEC8;font-weight:600}.pu .no button:hover{background:#F6F7F9}.pu .no p{color:#4F5664;font-size:16px;margin-top:10px;text-align:center}`;
const LETRA = '<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">';

/** x: { mes, p, codigo, anotaTodas y anotaPaginas: ¿el botón guarda qué quiso ver (recorrido.js) o solo abre?, contratado, equipo } */
export function paginaPublicacion(pagina, n, base, { mes, p, codigo = null, anotaTodas = true, anotaPaginas = true, contratado = false, equipo = false }) {
  const raiz = `${base}/p/${n.folio}${codigo ? `/${codigo}` : ''}`, r = `${base}/r/${n.folio}/primero`;
  const eq = equipo ? '?eq=1' : '', boton = (que, texto, clase, anota, liga) => (anota ? `<form method="post" action="${r}"><input type="hidden" name="que" value="${que}"><button class="${clase}" type="submit">${texto}</button></form>` : `<a class="b ${clase}" href="${esc(liga)}">${texto}</a>`);
  return pagina(`${nombreLimpio(n)} · publicación ${p.dia}`, `${LETRA}<main class="pu">
<nav class="dos" aria-label="Todo lo que les hicimos">${boton('publicaciones', TEXTOS.todas(mes.total), 'p1', anotaTodas, `${mes.liga}${eq}`)}${boton('pagina', TEXTOS.paginas, 'p2', anotaPaginas, `${raiz}/paginas${eq}`)}</nav>
<h1>Publicación ${p.dia} de ${mes.total}</h1><p class="sub">Hecha para ${esc(nombreLimpio(n))}, para su Facebook e Instagram.</p>
<div class="media">${p.video ? `<video src="${esc(p.video)}" poster="${esc(p.imagen)}" controls playsinline muted autoplay loop preload="metadata" aria-label="Video de la publicación ${p.dia}"></video>` : `<img src="${esc(p.imagen)}" alt="Imagen de la publicación ${p.dia}">`}</div>
<p class="copy">${esc(p.texto)}</p>
${contratado ? '' : `<form class="no" method="post" action="${raiz}/sin-redes${eq}"><button type="submit">${TEXTOS.no}</button><p>Les enseñamos sus páginas web.</p></form>`}</main>
<script>(function(){var ya=0;function ve(){if(ya||document.visibilityState!=='visible')return;ya=1;fetch(location.pathname+location.search,{method:'POST',keepalive:true,credentials:'same-origin'}).catch(function(){ya=0})}ve();document.addEventListener('visibilitychange',ve);
document.addEventListener('submit',function(e){if(e.target.dataset.ya){e.preventDefault();return}e.target.dataset.ya=1});addEventListener('pageshow',function(e){if(e.persisted)location.reload()})})()</script>`, CSS);
}

const SIN = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
/** m = RUTA_PUBLICACION. deps: { pagina, sesion } de rutas.js. */
export async function atenderPublicacion(c, m, base, { pagina, sesion }) {
  await migrarRecorrido();
  const n = await pdb.porFolio(m[1]), POST = c.req.method === 'POST';
  if (!n?.token) return c.text('No encontrado', 404);
  const suyo = m[2] ? await deCodigo(n, m[2]) : null, codigo = suyo ? m[2] : null, raiz = `${base}/p/${n.folio}${m[2] ? `/${m[2]}` : ''}`, que = m[3], eq = c.req.query('eq') === '1' ? '&eq=1' : '';
  if (que === 'paginas') return c.redirect(`${raiz}?elegir=1${eq}`, 302);
  if (m[5]) {
    const x = await publicacionesDe(n), p = x?.lista.find((y) => y.dia === Number(m[5]));
    if (!p) return c.text('No encontrado', 404);
    return c.html((await import('./carrusel_publicaciones.js')).paginaTarjeta(n, p, { color: x.cal.color, total: x.mes.total }), 200, { ...SIN, 'content-security-policy': `frame-ancestors 'self' ${new URL(process.env.PROSPECCION_EQUIPO_URL || 'https://websites.timewins.ai').origin}; base-uri 'self'; object-src 'none'` });
  }
  const agente = String(c.req.header('user-agent') || ''), ip = c.req.header('x-forwarded-for')?.split(',')[0] || null;
  // En el negocio de prueba alguien del equipo hace de negocio.
  // Con un código de prueba, o de otro negocio, tampoco cuenta (ligas.js).
  const equipo = !n.prueba && (suyo?.canal === 'prueba' || (m[2] && !suyo) || esEquipo(c) || c.req.query('eq') === '1' || Boolean(await sesion(c)));
  // Entró por la liga de su mensaje: de aquí pasa a sus páginas sin código, y así se sabe que quien las abre es él (que_vio.js).
  if (codigo && !equipo && !POST) recordarCodigo(c, n.folio, codigo);
  if (que === 'sin-redes') {
    if (!POST) return c.redirect(raiz, 303);
    if (!equipo && !(await import('./arranque.js')).esRobot(agente) && !n.baja && n.pago_estado !== 'pagado' && !sinRedes(n)) {
      const en = new Date().toISOString();
      // Los de la liga de antes entran aquí a la liga única, como al contestar qué ver primero (recorrido.js).
      await anotar(n, { sin_redes_en: en, ...(n.recorrido?.eligio_en ? {} : { primero: 'pagina', primero_en: en }), ...(enRecorrido(n) ? {} : { pedido_en: en, pedido_por: 'su liga', avisado_en: en }) });
      await pdb.q(`INSERT INTO prospeccion.clics (negocio_id, tipo, ip, agente, codigo) VALUES ($1,'sin_redes',$2,$3,$4)`, [n.id, ip, agente.slice(0, 200), codigo]);
      console.log(`[publicaciones] ${n.folio} no quiere publicar en redes; ve sus páginas`);
      import('./telegram_revision.js').then((T) => T.avisarOperadora(n, [`*${n.nombre}* tocó "${TEXTOS.no}". No es baja: le enseñamos sus páginas web.`])).catch((e) => console.error('[publicaciones] aviso', n.folio, e.message));
    }
    return c.redirect(`${raiz}?elegir=1${eq}`, 303);
  }
  const x = await publicacionesDe(n).catch((e) => { console.error('[publicaciones]', n.folio, e.message); return null; }), p = x?.lista.find((y) => y.dia === Number(m[4]));
  if (POST) {
    if (p && !equipo && !(await import('./arranque.js')).esRobot(agente)) {
      if (codigo) await abierta(n, codigo, { ip, agente, prueba: suyo.canal === 'prueba' });
      await pdb.q(`INSERT INTO prospeccion.clics (negocio_id, tipo, opcion, ip, agente, codigo) SELECT $1::int,'ver_publicacion',$2::int,$3::text,$4::text,$5::text
        WHERE NOT EXISTS (SELECT 1 FROM prospeccion.clics k WHERE k.negocio_id=$1 AND k.tipo='ver_publicacion' AND k.opcion=$2 AND coalesce(k.ip,'')=coalesce($3,'') AND k.creado > now() - interval '30 minutes')`, [n.id, p.dia, ip, agente.slice(0, 200), codigo]);
      if (n.pago_estado !== 'pagado') await (await import('../calendario/index.js')).anotar(x.cal.token, { tipo: 'dia', dia: p.dia }).catch((e) => console.error('[publicaciones] vista', n.folio, e.message));
    }
    return c.body(null, 204);
  }
  // Sin sus publicaciones a la vista (o si esa ya no está), su liga le enseña lo que le toca.
  if (!p) return c.redirect(raiz, 302);
  // El botón guarda qué quiso ver mientras escoge su página; a quien dijo que no quería redes, pedir las 30 le quita eso en cualquier paso.
  const decide = !equipo && n.pago_estado !== 'pagado' && x.mes.completo && (enRecorrido(n) || porPreguntar(n)), elige = decide && !n.recorrido?.eligio_en;
  return c.html(paginaPublicacion(pagina, n, base, { mes: x.mes, p, codigo, anotaTodas: elige || (decide && sinRedes(n)), anotaPaginas: elige, contratado: n.pago_estado === 'pagado', equipo }), 200, SIN);
}
