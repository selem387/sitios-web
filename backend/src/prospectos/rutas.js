// Ligas cortas y páginas de prospección en timewins.site y timewins.online (modo "prospeccion" de dominios_cliente).
//   /p/<folio>            prospecto: sus opciones con el botón "Me gusta esta" · Blanca/Sebastián (con sesión): ficha completa
//   /p/<folio>/<1-6>      una opción a pantalla completa con la barra borrador (generador/barra_borrador.js)
//   /w/<folio>/<1-6>?r=   registra la reacción (cambios|tal|no) en la sesión del constructor y abre WhatsApp a Blanca
//   /w/<folio>            WhatsApp a Blanca sin opción
//   /baja/<folio>         no recibir más correos
//   /acceso/<token>       enlace mágico permanente (Blanca: atención · Sebastián: admin)
//   /prospectos           lista por giro; el admin autoriza la construcción por negocio o por giro
//   /prospectos/chat/<folio>  abre el chat de Ari en la sesión de ese prospecto
// En el host de la API todo cuelga de /pr (pruebas antes del DNS): /pr/p/<folio>, /pr/prospectos…
import { ordenarPorPuntaje, puntajesDe } from './puntajes.js';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { SignJWT, jwtVerify } from 'jose';
import { config } from '../config.js';
import * as edb from '../entrevista/db.js';
import { DIR_PROPUESTAS } from '../generador/propuestas_html.js';
import { registrarModo } from '../generador/dominios.js';
import { conBarraBorrador, textoReaccion } from '../generador/barra_borrador.js';
import { conCuadriculasCompletas } from '../generador/kit/cuadriculas.js';
import * as pdb from './db.js';
import { registrarEditor, atenderEditorNegocio } from './editor.js';
import { encolar, enCola, usuarioDe, reanudar } from './construir.js';
import { registrarMiEnvio } from './mi_envio.js';
import { registrarNegocios } from './negocios.js';
import { ajeno, cartel } from './asignacion.js';
import { LETRAS } from '../generador/opciones/registro.js';
import { enRecorrido, sinRedes, pasoDe, atenderRecorrido, dondeIba, mesDelNegocio, yaLasVio, migrarRecorrido, pasosHtml, CSS_PASOS, RUTA as RUTA_RECORRIDO } from './recorrido.js';
import { RUTA_PUBLICACION, atenderPublicacion } from './publicacion_liga.js';
import { RUTA_LIGA, deCodigo, abierta, abrioPagina, codigoRecordado, jsAbierta, esEquipo, marcarEquipo, ligaDePrueba, recordarCodigo } from './ligas.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WA_BLANCA = () => (process.env.PROSPECCION_WA_ATENCION || '529992632568').replace(/\D/g, '');
const DOMINIOS = () => String(process.env.PROSPECCION_DOMINIOS || 'timewins.site,timewins.online').split(',').map((x) => x.trim()).filter(Boolean);
const COOKIE = 'tw_pr';
const secreto = () => new TextEncoder().encode(`pr:${config.panelSecret || 'cambia-PANEL_SECRET'}`);
const hash = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');

/* ---------------- Sesión (enlace mágico permanente) ---------------- */
export async function crearAcceso(nombre, rol) {
  await pdb.migrar();
  const token = crypto.randomBytes(18).toString('base64url');
  await pdb.q(`INSERT INTO prospeccion.accesos (token_hash, nombre, rol) VALUES ($1,$2,$3)`, [hash(token), nombre, rol]);
  return token;
}
export async function sesion(c) {
  const m = String(c.req.header('cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return null;
  try {
    const { payload } = await jwtVerify(m[1], secreto());
    const a = (await pdb.q(`SELECT * FROM prospeccion.accesos WHERE id=$1 AND activo`, [payload.aid])).rows[0];
    return a ? { id: a.id, nombre: a.nombre, rol: a.rol } : null;
  } catch { return null; }
}
async function ponerSesion(c, a) {
  const jwt = await new SignJWT({ aid: a.id }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('3650d').sign(secreto());
  c.header('set-cookie', `${COOKIE}=${jwt}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${3650 * 86400}; Secure`, { append: true });
}

/* ---------------- Páginas ---------------- */
const FUENTES = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=Hanken+Grotesk:wght@400;600;700&display=swap" rel="stylesheet">';
const BASE_CSS = `*{box-sizing:border-box;margin:0}body{background:#F6F1E8;color:#2A2420;font-family:'Hanken Grotesk',system-ui,sans-serif;line-height:1.5}
a{color:inherit}.w{max-width:1080px;margin:0 auto;padding:28px 16px 64px}h1,h2{font-family:'Bricolage Grotesque',sans-serif;line-height:1.1}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:10px 18px;border-radius:999px;font-weight:700;text-decoration:none;border:0;cursor:pointer;font:inherit;font-weight:700}
.wa{background:#1F7A4D;color:#fff}.sec{background:#fff;color:#2A2420;border:1px solid #DDD2C2}.btn:focus-visible{outline:3px solid #2A2420;outline-offset:3px}
.muted{color:#6B5E52}`;
const pagina = (titulo, cuerpo, extraCss = '') => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(titulo)}</title>${FUENTES}<style>${BASE_CSS}${extraCss}</style></head><body>${cuerpo}</body></html>`;

// 22-dic-2026 (Sebastián: "tienen que aparecer todas", "que no diga cuántas", "que diga simplemente ver más"): primero 4 y
// un botón "Ver más" que muestra todas las demás. Ningún texto de la página dice cuántas son.
export const POR_TANDA = 4;
export const TEXTO_VER_MAS = 'Ver más';

/** Barra de la "Vista del negocio" cuando se abre desde la lista: dice qué es y regresa a su solapa. Colores del chat de websites.timewins.ai. */
function barraVista(n) {
  const lista = `${String(process.env.PROSPECCION_EQUIPO_URL || 'https://websites.timewins.ai').replace(/\/$/, '')}/negocios#por-enviar`;
  return `<style>.vb{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid #DEE0E3;display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px;padding:10px 16px;color:#1A1D23;font-family:'Plus Jakarta Sans',system-ui,sans-serif}.vb div{flex:1 1 220px}.vb b{display:block;font-size:14px}.vb p{font-size:13px;color:#4F5664}.vb a{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:0 14px;border:1px solid #DEE0E3;border-radius:8px;color:#385E94;font-weight:600;font-size:14px;text-decoration:none}@media(max-width:520px){.vb a{width:100%}}</style>
<div class="vb"><div><b>Vista del negocio</b><p>Así ve ${esc(n.nombre)} sus páginas. Aquí no se manda nada.</p></div><a href="${esc(lista)}">Volver a Por enviar</a></div>`;
}
/** Botones que en la vista del equipo no hacen nada: lo dicen al tocarlos. */
const JS_SOLO = `document.addEventListener('click',function(e){var a=e.target.closest('[data-solo]');if(!a)return;e.preventDefault();var t=document.getElementById('solo');if(!t){t=document.createElement('p');t.id='solo';t.setAttribute('role','status');t.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9;background:#fff;color:#1A1D23;border:1px solid #DEE0E3;border-radius:12px;padding:14px;width:max-content;max-width:calc(100vw - 32px);box-shadow:0 4px 10px rgba(56,94,148,.25);font-size:14px';document.body.appendChild(t)}t.textContent='Ese botón es del negocio. En esta vista no hace nada.';t.hidden=false;clearTimeout(window.solo_t);window.solo_t=setTimeout(function(){t.hidden=true},5000)});`;

/** equipo: la "Vista del negocio" (22-dic-2026): se ve igual, pero no cuenta como visita y los botones del negocio no hacen nada. */
export function selectorProspecto(n, base, { equipo = false, desdeLista = false, codigo = null, mes = null } = {}) {
  const ops = paraNegocio(n);
  const eq = equipo ? `?eq=1${desdeLista ? '&de=negocios' : ''}` : '';
  const suyo = (href) => (equipo ? 'href="#" data-solo' : `href="${href}"`);
  // Con una sola liga (recorrido.js): elegir aquí lleva al paso que sigue, no a WhatsApp.
  const guiado = enRecorrido(n), cliente = guiado && n.pago_estado === 'pagado', elige = (i) => (cliente ? '' : guiado && !equipo ? `<form method="post" action="${base}/r/${n.folio}/elegir/${i}"><button class="btn wa" type="submit">Me gusta esta</button></form>` : `<a class="btn wa" ${suyo(`${base}/w/${n.folio}/${i}`)}>Me gusta esta</a>`);
  // Lo que sigue depende de qué quiso ver primero (que_primero.js) y de si sus publicaciones ya se pueden ver. mes: recorrido.mesDelNegocio().
  const sin = guiado && sinRedes(n), antes = guiado && !sin && mes && yaLasVio(n, mes) ? 'publicaciones' : null, eligio = Boolean(n.recorrido?.eligio_en);
  const luego = sin ? 'Después escoges tu dominio.' : antes || eligio ? 'Después escoges tu dominio y tu plan.' : mes ? `Enseguida ves las ${mes.total} publicaciones que preparamos para ti.` : 'Estamos terminando tus publicaciones y las vas a ver en esta misma liga.';
  const otra = cliente || !guiado || !mes ? '' : !sin && (antes || eligio) ? `<p class="otra"><a ${suyo(esc(mes.liga))}>Volver a ver mis publicaciones</a></p>` : !mes.completo ? '' : `<form class="otra" method="post" action="${base}/r/${n.folio}/primero"><input type="hidden" name="que" value="publicaciones"><button type="${equipo ? 'button" data-solo="1' : 'submit'}">${sin ? 'Sí quiero ver mis publicaciones' : 'Ver primero mis publicaciones'}</button></form>`;
  const css = `${guiado ? '.otra{text-align:center;margin-top:26px}.otra a,.otra button{background:none;border:0;padding:12px;font:inherit;color:#6B5E52;text-decoration:underline;cursor:pointer}' : ''}${guiado ? `${CSS_PASOS}${sin ? 'header .sinr{background:#fff;border:1px solid #E5DACB;border-radius:14px;padding:12px 16px;margin:0 0 20px;color:#2A2420}' : ''}.acc form{flex:1 1 120px;display:flex}` : ''}header{text-align:center;max-width:640px;margin:0 auto}h1{font-size:clamp(28px,6vw,42px);margin-top:6px}header p{margin-top:10px;color:#6B5E52}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:18px;max-width:720px;margin:28px auto 0}
.op{background:#fff;border:1px solid #E5DACB;border-radius:20px;overflow:hidden;display:flex;flex-direction:column}
.vista{position:relative;aspect-ratio:4/5;overflow:hidden;background:#EFE7DA}.vista iframe{position:absolute;top:0;left:0;width:390px;height:780px;border:0;transform-origin:0 0;pointer-events:none}
.pie{padding:14px 16px;display:flex;flex-direction:column;gap:10px}.pie b{font-size:17px}.acc{display:flex;gap:10px;flex-wrap:wrap}.acc .btn{flex:1 1 120px;white-space:nowrap}
footer{text-align:center;margin-top:36px;font-size:14px}
.op.mas{display:none}.mas-box{text-align:center;margin-top:26px}.mas-btn{font-size:20px;font-weight:800;padding:18px 34px;border-radius:999px;border:0;background:#1F5E4B;color:#fff;cursor:pointer;box-shadow:0 6px 18px rgba(31,94,75,.35)}.mas-btn:hover{filter:brightness(1.1)}`;
  const cards = ops.map((o, k) => `<article class="op${k >= POR_TANDA ? ' mas' : ''}"><a class="vista" href="${base}/p/${n.folio}/${o.i}${eq}" aria-label="Ver la opción ${k + 1} completa"><iframe src="${base}/p/${n.folio}/${o.i}?vista=1" loading="lazy" tabindex="-1" title="Vista previa de la opción ${k + 1}"></iframe></a>
<div class="pie"><b>Opción ${k + 1} · ${esc(o.nombre)}</b><div class="acc"><a class="btn sec" href="${base}/p/${n.folio}/${o.i}${eq}">Verla completa</a>${elige(o.i)}</div></div></article>`).join('');
  const hayMas = ops.length > POR_TANDA;
  const boton = hayMas ? `<div class="mas-box" id="mas"><button class="mas-btn" type="button" onclick="verMas()">${TEXTO_VER_MAS}</button></div><noscript><style>.op.mas{display:flex}#mas{display:none}</style></noscript>` : '';
  const js = `<script>function ajustar(){document.querySelectorAll('.vista').forEach(function(v){var f=v.querySelector('iframe');f.style.transform='scale('+(v.clientWidth/390)+')'})}addEventListener('resize',ajustar);ajustar();
function verMas(){document.querySelectorAll('.op.mas').forEach(function(x){x.classList.remove('mas')});document.getElementById('mas').style.display='none';ajustar()}${equipo ? JS_SOLO : ''}</script>${codigo ? jsAbierta(base, n.folio, codigo) : ''}`;
  return pagina(`${n.nombre} · opciones de página`, `${equipo && desdeLista ? barraVista(n) : ''}<div class="w">${guiado && !cliente ? pasosHtml('pagina', antes, sin) : ''}<header>${sin ? '<p class="sinr" role="status"><b>Entendido, sin publicaciones en redes.</b> Estas son tus páginas web.</p>' : ''}<p class="muted">Hecho para ${esc(n.nombre)}</p><h1>${cliente ? 'Tus páginas web' : ops.length === 1 ? 'Te hicimos una propuesta de página web' : 'Te hicimos varias opciones de página web'}</h1><p>Las armamos con tus fotos de Google Maps y tus redes. ${hayMas ? 'Aquí van primero las que más nos gustan; abajo puedes ver las demás. ' : ''}${cliente ? 'Si quieres cambiar la que elegiste, escríbenos por WhatsApp.' : guiado ? `Ábrelas y elige la que más te guste. ${luego}` : 'Ábrelas en tu celular y, si alguna te gusta, elígela: te atendemos por WhatsApp para terminarla con tu información.'}</p></header><div class="g">${cards}</div>${boton}${otra}
<footer class="muted">¿Dudas? <a ${suyo(`${base}/w/${n.folio}`)}>Escríbenos por WhatsApp</a>${n.pago_estado === 'pagado' ? '' : ` · <a ${suyo(`${base}/baja/${n.folio}`)}>No quiero recibir más correos</a>`}</footer></div>${js}`, css);
}

/** Página del equipo (15-dic-2026, Sebastián: "una sola liga donde se pudieran ver todas las propuestas"): todas en una
 *  página con su número fijo (el mismo de Telegram, el chat y el editor), su puntaje y las ocultas aparte. No cuenta
 *  como visita del negocio. /p/<folio>?equipo=1 */
/** Página de una propuesta oculta: el negocio no la ve; el equipo la abre en su editor. */
export function paginaOculta(n, i, liga) {
  return pagina('Propuesta oculta', `<div class="w"><h1>Esta propuesta está oculta</h1><p class="muted">No está disponible para el negocio.</p><p><a href="${esc(liga)}">Si eres del equipo, ábrela en el editor</a></p></div>`);
}

export function vistaEquipo(n, base) {
  const p = puntajesDe(n), oc = ocultas(n);
  const todas = (n.opciones || []).map((o, k) => ({ i: k + 1, nombre: o?.nombre || `Propuesta ${k + 1}`, puntaje: p.get(k + 1) ?? null, oculta: oc.has(k + 1) }));
  const vis = todas.filter((o) => !o.oculta), escondidas = todas.filter((o) => o.oculta);
  const orden = visibles(n).map((o) => o.i);
  const css = `header{max-width:760px}h1{font-size:clamp(26px,5vw,38px);margin-top:6px}header p{margin-top:10px;color:#6B5E52}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:18px;margin-top:22px}
.op{background:#fff;border:1px solid #E5DACB;border-radius:20px;overflow:hidden;display:flex;flex-direction:column}.op.oc{opacity:.75}
.vista{position:relative;aspect-ratio:4/5;overflow:hidden;background:#EFE7DA;display:block}.vista iframe{position:absolute;top:0;left:0;width:390px;height:780px;border:0;transform-origin:0 0;pointer-events:none}
.num{position:absolute;top:12px;left:12px;z-index:2;background:#2A2420;color:#fff;font-weight:800;font-size:22px;min-width:44px;height:44px;border-radius:999px;display:flex;align-items:center;justify-content:center;padding:0 12px;box-shadow:0 4px 12px rgba(0,0,0,.3)}
.pie{padding:14px 16px;display:flex;flex-direction:column;gap:8px}.pie b{font-size:18px}
h2{font-size:22px;margin-top:34px}details{margin-top:30px}summary{cursor:pointer;font-size:20px;font-weight:700}`;
  const card = (o) => `<article class="op${o.oculta ? ' oc' : ''}"><a class="vista" href="${base}/p/${n.folio}/${o.i}?${o.oculta ? 'vista=1' : 'eq=1'}" target="_blank" rel="noopener" aria-label="Ver la propuesta ${o.i} completa"><span class="num">${o.i}</span><iframe src="${base}/p/${n.folio}/${o.i}?vista=1" loading="lazy" tabindex="-1" title="Propuesta ${o.i}"></iframe></a>
<div class="pie"><b>Propuesta ${o.i} · ${esc(o.nombre)}</b><span class="muted">${o.puntaje != null ? `Calificación ${o.puntaje}/10` : 'Sin calificar'}${o.oculta ? ' · oculta' : ''}</span><a class="btn sec" href="${base}/p/${n.folio}/${o.i}?${o.oculta ? 'vista=1' : 'eq=1'}" target="_blank" rel="noopener">Verla completa</a></div></article>`;
  const js = `<script>function ajustar(){document.querySelectorAll('.vista').forEach(function(v){var f=v.querySelector('iframe');f.style.transform='scale('+(v.clientWidth/390)+')'})}addEventListener('resize',ajustar);document.addEventListener('toggle',ajustar,true);ajustar();</script>`;
  return pagina(`Revisión · ${n.nombre}`, `<div class="w"><header><p class="muted">Revisión del equipo · folio ${esc(n.folio)}</p><h1>${esc(n.nombre)}: ${vis.length} ${vis.length === 1 ? 'propuesta' : 'propuestas'} para el negocio</h1>
<p>Cada propuesta tiene su número, el mismo en Telegram y en el chat de revisión. Para cambiar, calificar o descartar una, usa su número allá.${orden.length > 1 && vis.some((o) => o.puntaje != null) ? ` El negocio las verá en este orden: ${orden.join(', ')}.` : ''}</p></header>
<div class="g">${vis.map(card).join('') || '<p class="muted">Todas están ocultas.</p>'}</div>
${escondidas.length ? `<details><summary>Ocultas: el negocio no las ve (${escondidas.length})</summary><div class="g">${escondidas.map(card).join('')}</div></details>` : ''}</div>${js}`, css);
}

// La i-ésima opción del prospecto no siempre es la letra i del registro (restaurantes: A–F, P, AG, AI…).
export const letraDe = (n, i) => n.opciones?.[i - 1]?.letra || LETRAS[i - 1];
// Opciones que la operadora ocultó (11-dic-2026): el prospecto solo ve las demás.
export const ocultas = (n) => new Set((Array.isArray(n.ocultas) ? n.ocultas : []).map(Number));
// Orden (13-dic-2026): las que la operadora calificó, de mayor a menor puntaje; después las demás en su orden.
export const visibles = (n) => ordenarPorPuntaje(n, (n.opciones || []).map((o, i) => ({ ...o, i: i + 1 })).filter((o) => !ocultas(n).has(o.i)));
// Regla de Sebastián (17-dic-2026): se generan mínimo 6 propuestas y en el primer paquete el negocio ve 4. Desde el
// 22-dic-2026 ve las demás con "Ver más" (paraNegocio).
export const MINIMO_GENERADAS = 6;
export const PAQUETE = 4;
/** Las primeras 4 visibles, en el orden en que las ve el negocio (mínimo para mandar y orden del editor del equipo). */
export const paquete = (n) => visibles(n).slice(0, PAQUETE);
/** Las que ve el negocio (22-dic-2026, Sebastián: "tienen que aparecer todas"): todas las que no se quitaron. Las que pasan
 *  de 4 salen solo si su última revisión automática las aprobó (n.aprobadas, lo pone conRevision); sin ese dato, solo 4. */
export const paraNegocio = (n) => visibles(n).filter((o, k) => k < PAQUETE || aprobadasPorEquipo(n) || (n.aprobadas || []).includes(o.i));
/** ¿Alguien del equipo aprobó sus propuestas con el botón (negocios.js), y son las de ahora? Entonces el negocio ve todas las que dejó a la vista. */
export const aprobadasPorEquipo = (n) => Boolean(n.propuestas_aprobadas_en) && (!n.regenerado_en || new Date(n.propuestas_aprobadas_en) >= new Date(n.regenerado_en));
/** Números de las propuestas aprobadas en una revisión: mismo número y misma plantilla que la lista actual. */
export const aprobadasEn = (n, rev) => (rev?.opciones || []).filter((x) => x.ok === true && letraDe(n, x.numero) === x.letra).map((x) => Number(x.numero));
/** Le pone a un negocio las propuestas aprobadas en su revisión vigente. Si no se puede leer, ninguna (solo ve 4). */
export async function conRevision(n, { vigente = null } = {}) {
  if (!n) return n;
  const rev = visibles(n).length > PAQUETE ? await (vigente || (async (x) => (await import('./revision_auto.js')).revisionVigente(x)))(n).catch((err) => { console.error('[negocio ve todas] revisión', n.folio, err.message); return null; }) : null;
  return { ...n, aprobadas: aprobadasEn(n, rev) };
}
/** Bitácora (22-dic-2026): propuestas que todavía no se le muestran al negocio por no tener la revisión aprobada, y negocios con menos de 6 a la vista. */
export async function bitacoraNegocioVe({ negocios = null, vigente = null, decir = console.log } = {}) {
  const lista = negocios || (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token IS NOT NULL AND baja IS NOT TRUE ORDER BY folio`)).rows;
  const faltan = [], cortos = [], porCuantas = {};
  for (const x of lista) {
    const n = await conRevision(x, { vigente }), v = visibles(n), ve = new Set(paraNegocio(n).map((o) => o.i));
    porCuantas[ve.size] = [...(porCuantas[ve.size] || []), n.folio];
    const sin = v.filter((o) => !ve.has(o.i)).map((o) => o.i);
    if (sin.length) faltan.push({ folio: n.folio, nombre: n.nombre, sin });
    if (v.length < MINIMO_GENERADAS) cortos.push({ folio: n.folio, nombre: n.nombre, visibles: v.length });
  }
  decir(`[negocio ve todas] ${lista.length} negocios · ${Object.entries(porCuantas).map(([k, f]) => `ven ${k}: ${f.length} (${f.slice(0, 5).join(',')})`).join(' · ')}`);
  decir(`[negocio ve todas] sin revisión aprobada, no se muestran: ${faltan.length} negocios`);
  for (const f of faltan) decir(`[negocio ve todas] pendiente ${f.folio} ${f.nombre}: ${f.sin.join(',')}`);
  decir(`[negocio ve todas] con menos de ${MINIMO_GENERADAS} a la vista: ${cortos.length} · ${cortos.map((x) => `${x.folio} ${x.nombre} (${x.visibles})`).join(', ')}`);
  return { faltan, cortos, porCuantas };
}
/** Texto para volver a la página de propuestas, sin decir cuántas son. */
export const textoVerLas = (n) => (visibles(n).length === 1 ? 'Ver la propuesta' : 'Ver todas');
/** Para el revisor del equipo: primero el paquete (igual que el negocio), después las de reserva y al final las ocultas. */
export function ordenRevisor(n) {
  const paq = paquete(n);
  const en = new Set(paq.map((o) => o.i));
  const resto = visibles(n).filter((o) => !en.has(o.i));
  const oc = (n.opciones || []).map((o, i) => ({ ...o, i: i + 1 })).filter((o) => ocultas(n).has(o.i));
  return [...paq.map((o) => ({ ...o, extra: false, reserva: false, oculta: false })), ...resto.map((o) => ({ ...o, extra: true, reserva: true, oculta: false })), ...oc.map((o) => ({ ...o, extra: true, reserva: false, oculta: true }))];
}

async function opcionHtml(n, i, base, { vista = false, equipo = false, desdeLista = false } = {}) {
  const letra = letraDe(n, i);
  // Cuadrículas sin huecos (14-dic-2026): tarjetas de ejemplo donde la última fila queda incompleta.
  let html = conCuadriculasCompletas(await fs.readFile(path.join(DIR_PROPUESTAS, n.token, `${letra}.html`), 'utf8'), { negocio: { giro: n.giro, tipo: n.tipo, nombre: n.nombre } });
  if (vista) return html;
  // Barra borrador: un solo botón "Pedir cambios" (Sebastián, 14-dic-2026) que abre el editor con chat (editor.js).
  // Una oculta solo la ve el equipo, y el equipo edita en su prueba (?eq=1): sin eso el editor decía "No encontrada".
  const acciones = { cambios: `${base}/p/${n.folio}/${i}/editar${equipo || ocultas(n).has(i) ? '?eq=1' : ''}` };
  const elegir = !equipo && enRecorrido(n) && n.pago_estado !== 'pagado' ? { url: `${base}/r/${n.folio}/elegir/${i}`, texto: 'Elegir esta página' } : null;
  return conBarraBorrador(html, { acciones, modo: 'ir', elegir, volver: { url: `${base}/p/${n.folio}${equipo ? `?eq=1${desdeLista ? '&de=negocios' : ''}` : n.pago_estado === 'pagado' ? '' : '?elegir=1'}`, texto: `‹ ${textoVerLas(n)}` } });
}

/** Lo que ha hecho el negocio y lo que se le ha mandado, para su ficha. */
async function actividadDe(n) {
  // La base entrega las fechas como texto: sin convertirlas salían como "2026-12-22T09:04:18.533Z".
  const act = [], cuando = (f) => new Date(f).toLocaleString('es-MX', { timeZone: 'America/Merida', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
  for (const x of (await pdb.q(`SELECT tipo, opcion, creado, codigo FROM prospeccion.clics WHERE negocio_id=$1 ORDER BY id DESC LIMIT 20`, [n.id])).rows) act.push(`${cuando(x.creado)}: ${x.tipo === 'elige' ? `le gustó la opción ${x.opcion} como está` : x.tipo === 'elige_cambios' ? `le gustó la opción ${x.opcion} con cambios` : x.tipo === 'no_gusta' ? `no le gustó la opción ${x.opcion}` : x.tipo === 'ver' ? (x.codigo ? 'abrió la liga que se le mandó' : 'se abrió su liga sin código') : x.tipo === 'ver_pagina' ? `abrió completa la propuesta ${x.opcion}` : x.tipo === 'ver_equipo' ? 'alguien del equipo abrió la liga que se le mandó' : x.tipo === 'ver_publicacion' ? `vio la publicación ${x.opcion}` : x.tipo === 'sin_redes' ? 'dijo que no le interesa publicar en redes' : x.tipo}`);
  for (const x of (await pdb.q(`SELECT canal, paso, dominio, estado, creado FROM prospeccion.envios WHERE negocio_id=$1 ORDER BY id DESC LIMIT 20`, [n.id])).rows) act.push(`${cuando(x.creado)}: ${x.canal} paso ${x.paso + 1} (${x.dominio || ''}) ${x.estado}`);
  return act;
}

/** Ficha con los datos del negocio. operador: la "Info del negocio" de la página Negocios; sus ligas no cuentan como visita del
 *  negocio, solo trae las propuestas que siguen a la vista y no lleva los botones del panel viejo (uno autoriza el correo). */
function fichaBlanca(n, s, base, extra, { operador = false } = {}) {
  const ig = n.redes?.instagram && typeof n.redes.instagram === 'object' ? n.redes.instagram : null;
  const fb = n.redes?.facebook && typeof n.redes.facebook === 'object' ? n.redes.facebook : null;
  const fila = (k, v) => (v ? `<tr><th>${esc(k)}</th><td>${v}</td></tr>` : '');
  const link = (u, t) => (u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t || u)}</a>` : '');
  const css = `.top{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}h1{font-size:clamp(26px,5vw,38px)}
.chip{display:inline-block;padding:4px 12px;border-radius:999px;background:#2A2420;color:#fff;font-size:13px;font-weight:700}
.card{background:#fff;border:1px solid #E5DACB;border-radius:18px;padding:18px;margin-top:18px}table{border-collapse:collapse;width:100%}th{text-align:left;color:#6B5E52;font-weight:600;padding:8px 12px 8px 0;vertical-align:top;width:34%}td{padding:8px 0;word-break:break-word}
.ops{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}.ops a{display:block;padding:12px 14px;border-radius:14px;border:1px solid #E5DACB;text-decoration:none;background:#FBF8F3}.ops a.si{border:2px solid #1F7A4D;background:#EAF5EE}
ul{padding-left:18px}`;
  const elegida = n.opcion_elegida, oc = operador ? ocultas(n) : new Set();
  const ops = (n.opciones || []).map((o, k) => ({ ...o, i: k + 1 })).filter((o) => !oc.has(o.i));
  const botones = operador ? `<a class="btn sec" href="/negocios">Regresar al listado de negocios</a>`
    : `${n.token && !n.aprobado_en ? `<a class="btn wa" href="${base}/prospectos/aprobar/${n.folio}">Autorizar envío del correo</a>` : ''}${n.entrevista_id ? `<a class="btn ${n.token && !n.aprobado_en ? 'sec' : 'wa'}" href="${base}/prospectos/chat/${n.folio}${n.aprobado_en ? '' : '?revision=1'}">${n.aprobado_en ? 'Continuar en el chat con Ari' : 'Revisar con Ari'}</a>` : ''}<a class="btn sec" href="${base}/prospectos">Todos los prospectos</a>`;
  return pagina(`Info del negocio · ${n.nombre}`, `<div class="w"><div class="top"><div><p class="muted"><b>Info del negocio</b> · Folio ${esc(n.folio)} · ${esc(n.giro)}</p><h1>${esc(n.nombre)}</h1></div><span class="chip">${esc(n.estado)}${elegida ? ` · eligió la ${elegida}` : ''}</span></div>
<p style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">${botones}</p>
${ops.length ? `<div class="card"><h2 style="font-size:20px;margin-bottom:12px">${ops.length === 1 ? 'Su propuesta' : `Sus ${ops.length} propuestas`}</h2><div class="ops">${ops.map(({ i, ...o }) => `<a class="${elegida === i ? 'si' : ''}" href="${base}/p/${n.folio}/${i}${operador ? '?eq=1' : ''}" target="_blank" rel="noopener"><b>${i} · ${esc(o.nombre)}</b>${puntajesDe(n).has(i) ? ` <span class="muted">· ${puntajesDe(n).get(i)}/10</span>` : ''}${elegida === i ? '<br><span class="muted">La eligió</span>' : ''}</a>`).join('')}</div></div>` : ''}
<div class="card"><table>
${fila('Reseñas en Google', `${(n.resenas || 0).toLocaleString('es-MX')}${n.rating ? ` · ${n.rating} ★` : ''}`)}
${fila('Tipo', esc(n.tipo))}${fila('Teléfono', n.telefono ? `<a href="tel:${esc(n.telefono.replace(/\s/g, ''))}">${esc(n.telefono)}</a>` : '')}${fila('Celular en redes', esc(n.celular))}
${fila('Correo', n.correo ? `<a href="mailto:${esc(n.correo)}">${esc(n.correo)}</a>` : '')}${fila('Dirección', esc(n.direccion))}${fila('Google Maps', link(n.maps_url, 'Abrir ficha'))}
${fila('Web que tiene', link(n.web))}${fila('Instagram', ig ? `${link(`https://www.instagram.com/${ig.usuario}/`, '@' + ig.usuario)} · ${(ig.seguidores || 0).toLocaleString('es-MX')} seguidores · ${ig.publicaciones || 0} publicaciones` : '')}
${fila('Facebook', fb ? `${link(fb.url, fb.nombre || 'Página')}${fb.seguidores ? ` · ${Number(fb.seguidores).toLocaleString('es-MX')} seguidores` : ''}${fb.anuncios ? ` · anuncios: ${esc(fb.anuncios)}` : ''}` : '')}
${fila('Bio', esc(ig?.bio || fb?.intro || ''))}</table></div>
<div class="card"><h2 style="font-size:20px;margin-bottom:8px">Actividad</h2><ul>${extra.map((x) => `<li>${esc(x)}</li>`).join('') || '<li class="muted">Sin actividad todavía</li>'}</ul></div>
<p class="muted" style="margin-top:18px;font-size:14px">Sesión de ${esc(s.nombre)}</p></div>`, css);
}

/** "Info del negocio" (23-dic-2026, Sebastián: "esa landing page no es vista de negocio, es información de negocio"). */
export const infoNegocio = async (n, cuenta, base) => fichaBlanca(n, { nombre: cuenta?.nombre || cuenta?.email || cuenta?.telefono || '' }, base, await actividadDe(n), { operador: true });

async function lista(c, s, base) {
  const giro = c.req.query('giro') || null;
  const estado = c.req.query('estado') || null;
  const min = Number(c.req.query('min') || 0);
  const giros = (await pdb.q(`SELECT giro, count(*)::int n, count(*) FILTER (WHERE estado='nuevo')::int nuevos, count(*) FILTER (WHERE estado IN ('construido','contactado','interesado'))::int listos FROM prospeccion.negocios WHERE zona IS DISTINCT FROM 'ensayo' GROUP BY giro ORDER BY giro`)).rows;
  const rows = (await pdb.q(`SELECT id, folio, nombre, tipo, giro, resenas, rating, telefono, correo, estado, opcion_elegida, web_tipo,
      (jsonb_typeof(redes->'instagram')='object') ig, (jsonb_typeof(redes->'facebook')='object') fb
    FROM prospeccion.negocios WHERE ($1::text IS NULL OR giro=$1) AND ($2::text IS NULL OR estado=$2) AND resenas >= $3 AND NOT baja AND zona IS DISTINCT FROM 'ensayo'
    ORDER BY (estado='interesado') DESC, resenas DESC LIMIT 400`, [giro, estado, min])).rows;
  const admin = s.rol === 'admin';
  const gasto = await pdb.gastoMes();
  const css = `h1{font-size:clamp(26px,5vw,36px)}.f{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0}.f a{padding:8px 14px;border-radius:999px;background:#fff;border:1px solid #DDD2C2;text-decoration:none;font-weight:600;font-size:14px}.f a.on{background:#2A2420;color:#fff;border-color:#2A2420}
.t{width:100%;border-collapse:collapse;background:#fff;border-radius:16px;overflow:hidden}.t th,.t td{padding:10px 12px;border-bottom:1px solid #EFE7DA;text-align:left;font-size:14px;vertical-align:middle}.t th{background:#FBF8F3;color:#6B5E52}
.wrap{overflow-x:auto;border:1px solid #E5DACB;border-radius:16px}.e{font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;background:#EFE7DA;white-space:nowrap}.e.interesado{background:#1F7A4D;color:#fff}.e.error{background:#B3261E;color:#fff}
.giro{background:#fff;border:1px solid #E5DACB;border-radius:16px;padding:14px 16px;display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:10px}`;
  const q = (o) => `${base}/prospectos?${new URLSearchParams({ ...(giro ? { giro } : {}), ...(estado ? { estado } : {}), ...(min ? { min } : {}), ...o }).toString()}`;
  const girosHtml = giros.map((g) => `<div class="giro"><div><b>${esc(g.giro)}</b><div class="muted" style="font-size:14px">${g.n} sin sitio · ${g.listos} con opciones · ${g.nuevos} por construir</div></div>${admin ? `<form method="post" action="${base}/prospectos/autorizar"><input type="hidden" name="giro" value="${esc(g.giro)}"><label class="muted" style="font-size:14px">Desde <input name="min" type="number" value="${min || 500}" min="0" style="width:84px;padding:6px;border-radius:8px;border:1px solid #DDD2C2"> reseñas</label> <button class="btn wa" type="submit">Autorizar todo el giro</button></form>` : ''}</div>`).join('');
  const filas = rows.map((r) => `<tr><td><a href="${base}/p/${r.folio}"><b>${esc(r.nombre)}</b></a><div class="muted" style="font-size:12px">${esc(r.tipo || '')}</div></td><td>${r.resenas.toLocaleString('es-MX')}${r.rating ? ` · ${r.rating}★` : ''}</td>
<td>${r.correo ? '✉️' : ''} ${r.ig ? 'IG' : ''} ${r.fb ? 'FB' : ''}</td><td>${esc(r.telefono || '')}</td><td><span class="e ${esc(r.estado)}">${esc(r.estado)}${r.opcion_elegida ? ` · ${r.opcion_elegida}` : ''}</span></td>
<td>${admin && ['nuevo', 'error'].includes(r.estado) ? `<form method="post" action="${base}/prospectos/autorizar"><input type="hidden" name="id" value="${r.id}"><button class="btn sec" style="min-height:36px;padding:6px 12px" type="submit">Construir</button></form>` : ''}</td></tr>`).join('');
  return pagina('Prospectos', `<div class="w"><h1>Prospectos sin sitio web</h1><p class="muted" style="margin-top:6px">Gasto de este mes: USD ${gasto.toFixed(2)} de ${Number(process.env.PROSPECCION_TOPE_USD || 20)} · en construcción: ${enCola()}</p>
<div style="margin-top:18px">${girosHtml}</div>
<div class="f">${[['', 'Todos'], ['interesado', 'Interesados'], ['construido', 'Con opciones'], ['contactado', 'Contactados'], ['nuevo', 'Por construir'], ['error', 'Con error']].map(([k, t]) => `<a class="${(estado || '') === k ? 'on' : ''}" href="${q({ estado: k })}">${t}</a>`).join('')}</div>
<div class="wrap"><table class="t"><thead><tr><th>Negocio</th><th>Reseñas</th><th>Datos</th><th>Teléfono</th><th>Estado</th><th></th></tr></thead><tbody>${filas || '<tr><td colspan="6" class="muted">Sin resultados</td></tr>'}</tbody></table></div></div>`, css);
}

/* ---------------- Elección (clic en "me gusta esta") ---------------- */
async function registrarEleccion(n, i, c, r = null) {
  const letra = letraDe(n, i);
  await pdb.q(`INSERT INTO prospeccion.clics (negocio_id, tipo, opcion, ip, agente) VALUES ($1,$2,$3,$4,$5)`, [n.id, r === 'cambios' ? 'elige_cambios' : 'elige', i, c.req.header('x-forwarded-for')?.split(',')[0] || null, String(c.req.header('user-agent') || '').slice(0, 200)]);
  // Ya pagó (17-dic-2026): si se está publicando, un clic no le cambia la página; si faltaba elegir, con esto se publica.
  const P = await import('./publicacion_pagada.js');
  if (n.pago_estado === 'pagado') {
    if (!['falta_opcion', 'falta_dominio', 'pendiente'].includes(n.publicar_estado)) return;
    await P.guardarEleccion(n, i, { comentario: 'La eligió en su página después de pagar' });
    P.avanzar(n.id).catch((err) => console.error('[publicacion] eleccion', err.message));
    return;
  }
  await pdb.actualizar(n.id, { opcion_elegida: i, estado: 'interesado' });
  if (!n.entrevista_id) return;
  const e = await edb.obtener(n.entrevista_id);
  const p = e?.brief?.marca?.propuestas;
  if (!p?.opciones) return;
  const op = p.opciones.find((o) => o.letra === letra);
  const brief = { ...e.brief, marca: { ...e.brief.marca, ...(op?.estilo ? { estilo: op.estilo } : {}), propuestas: { ...p, estado: 'elegida', elegido: letra, comentario: `Eligió la opción ${i} desde el correo${r === 'cambios' ? ', con cambios' : ''}` } } };
  await edb.guardar(e.id, { brief });
  await edb.insertarMensaje(e.id, { rol: 'cliente', contenido: r ? textoReaccion(r, `${i} (${letra}${op?.nombre ? ` · ${op.nombre}` : ''})`) : `Me gustó la opción ${i} (${letra}${op?.nombre ? ` · ${op.nombre}` : ''}).`, bloque: e.bloque_actual });
  await edb.evento(e.id, 'prospecto_eligio', { opcion: i, letra, reaccion: r || 'tal' });
}

// Prospectos que revisa una operadora de Intiviso (11-dic-2026): lo que escriban llega al número de Intiviso.
const WA_INTIVISO = () => (process.env.PROSPECCION_WA_INTIVISO || '525535753914').replace(/\D/g, '');
/** El cliente de una agencia le escribe a su agencia (agencias/). */
export const numeroWa = (n) => (n?.agencia?.wa ? `52${n.agencia.wa}` : n?.anuncio_wa && !n.agencia ? n.anuncio_wa : n?.operadora || n?.agencia ? WA_INTIVISO() : WA_BLANCA());
const waLink = (texto, n = null) => `https://wa.me/${numeroWa(n)}?text=${encodeURIComponent(texto)}`;

const visiblesDe = async (n) => paraNegocio(await conRevision(n));

/* ---------------- Router ---------------- */
export async function atender(c, ruta, base, host) {
  await pdb.migrar(); await migrarRecorrido();
  let m, codigo = null, ajeno = false;
  // La página de una publicación y los botones de las tarjetas del WhatsApp (publicacion_liga.js).
  if ((m = ruta.match(RUTA_PUBLICACION))) return atenderPublicacion(c, m, base, { pagina, sesion });
  // Liga única por envío (ligas.js): /p/<folio>/<codigo> es la misma página que /p/<folio>, y /p/<folio>/<codigo>/<n> que
  // /p/<folio>/<n>. Un código que no es de ese negocio abre la página igual, pero no cuenta.
  if ((m = ruta.match(RUTA_LIGA))) {
    const n = await pdb.porFolio(m[1]);
    if (!n) return c.text('No encontrado', 404);
    const suyo = await deCodigo(n, m[2]);
    if (m[3]?.endsWith('abierta')) {
      const num = parseInt(m[3], 10) || null;
      if (c.req.method !== 'POST') return c.redirect(`${base}/p/${n.folio}/${m[2]}${num ? `/${num}` : ''}`, 302);
      const agente = String(c.req.header('user-agent') || ''), equipo = esEquipo(c) || Boolean(await sesion(c));
      const ip = c.req.header('x-forwarded-for')?.split(',')[0] || null, cuenta = suyo && !(await import('./arranque.js')).esRobot(agente);
      if (num) { if (cuenta && !equipo && suyo.canal !== 'prueba' && num <= (n.opciones || []).length) await abrioPagina(n, m[2], num, { ip, agente }).catch((e) => console.error('[ligas] página', n.folio, e.message)); }
      else if (cuenta && await abierta(n, m[2], { ip, agente, equipo, prueba: suyo.canal === 'prueba' })) {
        console.log(`[ligas] ${n.folio} abrió la de ${suyo.canal} ${suyo.paso}${equipo ? ' (equipo, no cuenta)' : ''}`);
        if (!equipo && suyo.canal !== 'prueba') import('./ghl_embudo.js').then((g) => g.sincronizarUno(n.id)).catch(() => {});
      }
      return c.body(null, 204);
    }
    if (suyo) { codigo = m[2]; if (!esEquipo(c)) recordarCodigo(c, n.folio, codigo); } else ajeno = true;
    ruta = `/p/${n.folio}${m[3] ? `/${m[3]}` : ''}`;
  }
  if (c.req.query('eq') === '1') marcarEquipo(c);
  if ((m = ruta.match(/^\/acceso\/([A-Za-z0-9_-]{16,64})$/))) {
    const a = (await pdb.q(`SELECT * FROM prospeccion.accesos WHERE token_hash=$1 AND activo`, [hash(m[1])])).rows[0];
    if (!a) return c.html(pagina('Enlace inválido', '<div class="w"><h1>Este enlace ya no es válido</h1><p class="muted">Pide uno nuevo.</p></div>'), 404);
    await ponerSesion(c, a);
    // La sesión también se pone en el otro dominio de prospección (cada correo sale de uno de los dos).
    const otros = DOMINIOS().filter((d) => d !== host);
    const sig = c.req.query('d') ? null : otros[0];
    return c.redirect(sig && host && DOMINIOS().includes(host) ? `https://${sig}/acceso/${m[1]}?d=1` : `${base}/prospectos`, 302);
  }
  if ((m = ruta.match(/^\/p\/([a-z0-9]{4,12})$/))) {
    const n = await pdb.porFolio(m[1]);
    if (!n) return c.text('No encontrado', 404);
    // La liga del equipo de antes (?equipo=1, sin chat) lleva ahora al editor: chat a la izquierda, lista arriba y vista
    // a la derecha (16-dic-2026). Así las ligas viejas que quedaron en Telegram y en el chat llevan al mismo lugar.
    if (c.req.query('equipo') === '1' && n.token) return c.redirect((await import('./revision_flujo.js')).ligaEquipo(n), 302);
    // Con ?eq=1 se pidió ver lo que ve el negocio: la sesión del panel viejo no la cambia por su ficha (23-dic-2026: el botón
    // "Vista del negocio" abría la ficha en las computadoras con esa sesión y las miniaturas en las demás).
    const s = c.req.query('eq') === '1' ? null : await sesion(c);
    if (s) return c.html(fichaBlanca(n, s, base, await actividadDe(n)), 200, { 'cache-control': 'no-store' });
    if (!n.token) return c.html(pagina(n.nombre, '<div class="w"><h1>Estamos terminando tus opciones</h1><p class="muted">Vuelve en unos minutos.</p></div>'));
    // "Abrió" del embudo: sin las vistas previas de WhatsApp/Telegram ni las revisiones del equipo (?eq=1).
    const agente = String(c.req.header('user-agent') || '');
    const { esRobot } = await import('./arranque.js');
    // La liga con código no se cuenta aquí: avisa la propia página cuando alguien la tiene a la vista.
    if (!codigo && !ajeno && !c.req.query('eq') && !esRobot(agente) && !esEquipo(c)) {
      await pdb.q(`INSERT INTO prospeccion.clics (negocio_id, tipo, ip, agente) VALUES ($1,'ver',$2,$3)`, [n.id, c.req.header('x-forwarded-for')?.split(',')[0] || null, agente.slice(0, 200)]).catch(() => {});
      import('./ghl_embudo.js').then((g) => g.sincronizarUno(n.id)).catch(() => {});
    }
    // Con una sola liga, al volver a abrirla sigue en el paso donde se quedó (recorrido.js).
    // Antes de eso, la pregunta de qué quiere ver primero (que_primero.js); esa también sale a los que tienen la liga de antes.
    if (!c.req.query('eq') && c.req.query('elegir') !== '1') {
      if (enRecorrido(n) && pasoDe(n) === 'cliente') { const l = await (await import('../mes/venta.js')).ligaListo(n); if (l) return c.redirect(l, 302); }
      const h = await dondeIba(n, base, { pagina, visiblesDe, extra: codigo ? jsAbierta(base, n.folio, codigo) : '' });
      if (h) return c.html(h, 200, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
    }
    return c.html(selectorProspecto(await conRevision(n), base, { equipo: c.req.query('eq') === '1', desdeLista: c.req.query('de') === 'negocios', codigo: c.req.query('eq') ? null : codigo, mes: enRecorrido(n) ? await mesDelNegocio(n).catch((e) => { console.error('[recorrido] mes', n.folio, e.message); return null; }) : null }), 200, { 'cache-control': 'no-store' });
  }
  if (ruta.startsWith('/editar/') || /^\/p\/[a-z0-9]{4,12}\/\d{1,2}\/editar/.test(ruta)) { const r = await atenderEditorNegocio(c, ruta, base); if (r) return r; }
  // La portada de una propuesta con el nombre del negocio, para la tarjeta del carrusel de WhatsApp (carrusel.js). No cuenta como visita.
  if (ruta.includes('/portada/')) {
    const C = await import('./carrusel.js'), n = (m = ruta.match(C.RUTA_PORTADA)) && await pdb.porFolio(m[1]);
    if (!n?.token || Number(m[2]) > (n.opciones || []).length || ocultas(n).has(Number(m[2]))) return c.text('No encontrado', 404);
    return c.html(C.paginaPortada(n, Number(m[2]), base, (await import('../generador/revision_visual.js')).CSS_REVISION), 200, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
  }
  if ((m = ruta.match(/^\/p\/([a-z0-9]{4,12})\/([1-9]|1[0-2])$/))) {
    const n = await pdb.porFolio(m[1]);
    if (!n?.token) return c.text('No encontrado', 404);
    // Un número que ya no existe (15-dic-2026: la 6 de Impala servía el F.html viejo de A–F, quitadas el 14-dic): a la lista.
    if (Number(m[2]) > (n.opciones || []).length) return c.redirect(`${base}/p/${n.folio}${c.req.query('eq') === '1' ? '?equipo=1' : ''}`, 302);
    // Oculta: el negocio no la ve. Antes era un "No encontrada" seco y el equipo llegaba ahí con ligas viejas de la
    // lista (16-dic-2026, Impala); ahora dice que está oculta y lleva al editor del equipo (pide cuenta).
    if (ocultas(n).has(Number(m[2])) && !(await sesion(c)) && c.req.query('vista') !== '1') return c.html(paginaOculta(n, Number(m[2]), (await import('./revision_flujo.js')).ligaEquipo(n, Number(m[2]))), 404, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
    // Con código en la liga, avisa que entró. Y si este navegador entró por la liga de su mensaje, cuál propuesta abrió.
    const mira = !c.req.query('eq') && !c.req.query('vista'), con = mira && (codigo || codigoRecordado(c, n.folio));
    const avisa = (mira && codigo ? jsAbierta(base, n.folio, codigo) : '') + (con ? jsAbierta(base, n.folio, con, Number(m[2])) : '');
    try { return c.html((await opcionHtml(n, Number(m[2]), base, { vista: c.req.query('vista') === '1', equipo: c.req.query('eq') === '1', desdeLista: c.req.query('de') === 'negocios' })) + avisa, 200, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }); }
    catch { return c.text('No encontrada', 404); }
  }
  if ((m = ruta.match(RUTA_RECORRIDO))) return atenderRecorrido(c, m, base, { pagina, visiblesDe, registrarEleccion });
  if ((m = ruta.match(/^\/w\/([a-z0-9]{4,12})(?:\/([1-9]|1[0-2]))?$/))) {
    const n = await pdb.porFolio(m[1]);
    if (!n) return c.redirect(waLink('Hola, vi las páginas que me hicieron y me interesa.'), 302);
    const i = m[2] ? Number(m[2]) : null;
    const o = i && n.opciones?.[i - 1];
    // ?r=cambios|tal|no (barra borrador). Sin r: el "Sí, quiero esta" de siempre (= como está).
    const r = ['cambios', 'tal', 'no'].includes(c.req.query('r')) ? c.req.query('r') : null;
    // Alguien del equipo mirando la liga de un negocio de verdad: abre el WhatsApp, pero no se anota que el negocio escogió.
    if (esEquipo(c) && !n.prueba) console.log(`[prospectos] ${n.folio}: tocó alguien del equipo, no cuenta`);
    else if (i && r === 'no') await pdb.q(`INSERT INTO prospeccion.clics (negocio_id, tipo, opcion) VALUES ($1,'no_gusta',$2)`, [n.id, i]).catch(() => {});
    else if (i) await registrarEleccion(n, i, c, r).catch((err) => console.error('[prospectos] eleccion', err.message));
    else await pdb.q(`INSERT INTO prospeccion.clics (negocio_id, tipo) VALUES ($1,'whatsapp')`, [n.id]).catch(() => {});
    const corto = `${DOMINIOS()[0]}/p/${n.folio}${i ? `/${i}` : ''}`;
    // El número que el negocio vio en su página (las ordena el puntaje de la operadora), no el interno.
    const pos = i ? paraNegocio(await conRevision(n)).findIndex((x) => x.i === i) + 1 : 0;
    const nom = `la opción ${pos || i}${o?.nombre ? ` (${o.nombre})` : ''}`;
    const texto = !i ? `Hola, vi las páginas que me hicieron para ${n.nombre} y me interesa.\n${corto}`
      : r === 'no' ? `Hola, vi ${nom} para ${n.nombre} y no me gustó. Te cuento qué cambiaría:\n${corto}`
      : r === 'cambios' ? `Hola, me gustó ${nom} para ${n.nombre}, pero con algunos cambios:\n${corto}`
      : `Hola, me gustó ${nom} para ${n.nombre} como está.\n${corto}`;
    return c.redirect(waLink(texto, n), 302);
  }
  if ((m = ruta.match(/^\/baja\/([a-z0-9]{4,12})$/))) {
    const n = await pdb.porFolio(m[1]);
    if (n && c.req.method === 'POST') {
      await pdb.actualizar(n.id, { baja: true });
      await pdb.q(`INSERT INTO prospeccion.clics (negocio_id, tipo) VALUES ($1,'baja')`, [n.id]).catch(() => {});
      return c.html(pagina('Listo', '<div class="w"><h1>Listo, no te escribiremos más</h1><p class="muted">Perdón por la molestia.</p></div>'));
    }
    return c.html(pagina('Dejar de recibir correos', `<div class="w" style="max-width:560px"><h1>¿Dejar de recibir correos?</h1><p class="muted" style="margin:12px 0 20px">No te volveremos a escribir sobre tu página.</p><form method="post"><button class="btn sec" type="submit">Sí, ya no quiero recibir correos</button></form></div>`));
  }
  if (ruta === '/prospectos' || ruta.startsWith('/prospectos/')) {
    const s = await sesion(c);
    if (!s) return c.html(pagina('Acceso', '<div class="w"><h1>Necesitas tu enlace de acceso</h1><p class="muted">Ábrelo desde el mensaje donde te lo mandaron.</p></div>'), 401);
    if (ruta === '/prospectos') return c.html(await lista(c, s, base), 200, { 'cache-control': 'no-store' });
    if (ruta === '/prospectos/autorizar' && c.req.method === 'POST') {
      if (s.rol !== 'admin') return c.text('Solo el administrador autoriza', 403);
      const b = await c.req.parseBody();
      let ids = [];
      if (b.id) ids = [Number(b.id)];
      else if (b.giro) ids = (await pdb.q(`SELECT id FROM prospeccion.negocios WHERE giro=$1 AND estado IN ('nuevo','error') AND NOT baja AND resenas >= $2 ORDER BY resenas DESC`, [b.giro, Number(b.min || 0)])).rows.map((r) => r.id);
      if (ids.length) {
        await pdb.q(`UPDATE prospeccion.negocios SET estado='autorizado', autorizado_en=now() WHERE id = ANY($1)`, [ids]);
        encolar(ids);
      }
      return c.redirect(`${base}/prospectos`, 303);
    }
    if ((m = ruta.match(/^\/prospectos\/aprobar\/([a-z0-9]{4,12})$/))) {
      const n = await pdb.porFolio(m[1]);
      if (!n?.token) return c.text('Este prospecto aún no tiene opciones', 404);
      if (c.req.method === 'POST') {
        // Si en la revisión Ari rehízo las propuestas, el correo debe llevar las nuevas.
        const e = n.entrevista_id ? await edb.obtener(n.entrevista_id) : null;
        const p = e?.brief?.marca?.propuestas;
        const cambios = { aprobado_en: new Date(), aprobado_por: s.nombre };
        if (p?.token && p.token !== n.token && Array.isArray(p.opciones) && p.opciones.length) {
          cambios.token = p.token;
          cambios.opciones = p.opciones.map((o) => ({ letra: o.letra, nombre: o.nombre, url: o.url }));
        }
        await pdb.actualizar(n.id, cambios);
        await pdb.q(`INSERT INTO prospeccion.clics (negocio_id, tipo) VALUES ($1,'aprobado')`, [n.id]).catch(() => {});
        return c.html(pagina('Autorizado', `<div class="w" style="max-width:560px"><h1>Listo, ${esc(n.nombre)} queda autorizado</h1><p class="muted" style="margin:12px 0 20px">Su correo sale en el siguiente turno de envíos (lunes a sábado de 9:00 a 18:45).</p><a class="btn sec" href="${base}/p/${n.folio}">Ver su ficha</a></div>`));
      }
      if (n.aprobado_en) return c.html(pagina('Ya autorizado', `<div class="w" style="max-width:560px"><h1>${esc(n.nombre)} ya estaba autorizado</h1><p class="muted" style="margin-top:12px">Por ${esc(n.aprobado_por || '')} el ${new Date(n.aprobado_en).toLocaleString('es-MX', { timeZone: 'America/Merida' })}.</p></div>`));
      return c.html(pagina('Autorizar envío', `<div class="w" style="max-width:560px"><p class="muted">Folio ${esc(n.folio)}</p><h1>¿Autorizar el correo a ${esc(n.nombre)}?</h1>
<p class="muted" style="margin:12px 0 20px">Se le mandarán sus opciones a ${esc(n.correo || 'su correo')}. Si aún quieres cambios, primero pídeselos a Ari.</p>
<form method="post" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn wa" type="submit">Sí, autorizar envío</button><a class="btn sec" href="${base}/prospectos/chat/${n.folio}?revision=1">Pedir cambios a Ari</a><a class="btn sec" href="${base}/p/${n.folio}">${textoVerLas(n)}</a></form></div>`), 200, { 'cache-control': 'no-store' });
    }
    if ((m = ruta.match(/^\/prospectos\/chat\/([a-z0-9]{4,12})$/))) {
      const n = await pdb.porFolio(m[1]);
      if (!n?.entrevista_id) return c.text('Este prospecto aún no tiene sesión', 404);
      const msgs = (await edb.q(`SELECT rol, contenido, transcripcion FROM mensajes WHERE entrevista_id=$1 ORDER BY id DESC LIMIT 120`, [n.entrevista_id])).rows.reverse();
      const hist = msgs.map((x) => ({ de: x.rol === 'cliente' ? 'yo' : 'ari', texto: x.contenido || x.transcripcion || '' })).filter((x) => x.texto);
      hist.unshift({ tipo: 'sis', texto: c.req.query('revision')
        ? `Revisión de ${n.nombre} (folio ${n.folio}). Pídele a Ari los cambios que quieras en sus opciones. Cuando estén bien, autoriza el envío en ${DOMINIOS()[0]}/prospectos/aprobar/${n.folio}`
        : `Atendiendo a ${n.nombre} (folio ${n.folio}). Escribe lo que te diga el cliente; Ari continúa desde aquí.` });
      const datos = JSON.stringify({ u: usuarioDe(n.folio), c: process.env.CHAT_CODIGO || '', h: hist, n: n.nombre }).replace(/</g, '\\u003c');
      return c.html(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><script>var d=${datos};try{localStorage.setItem('ari_usuario',d.u);localStorage.setItem('ari_codigo',d.c);localStorage.setItem('ari_historial',JSON.stringify(d.h));localStorage.setItem('ari_nombre',d.n);sessionStorage.setItem('tw_pr','1')}catch(e){}location.replace('/chat')</script>`, 200, { 'cache-control': 'no-store' });
    }
  }
  if (ruta === '/robots.txt') return c.text('User-agent: *\nDisallow: /\n');
  if (ruta === '/' ) return c.redirect('https://websites.timewins.ai/', 302);
  return null;
}

// 11-dic-2026: una prueba con curl de la liga "Me gusta como está" de Café La Habana (folio wykczb) registró una elección
// falsa en su sesión de revisión. Se deshace una sola vez: clic, estado del negocio, elección en el brief y mensaje.
async function limpiarClicPrueba() {
  const n = await pdb.porFolio('wykczb');
  if (!n) return;
  const c = await pdb.q(`DELETE FROM prospeccion.clics WHERE negocio_id=$1 AND agente LIKE 'curl/%' AND creado > '2026-12-11T22:30:00Z' RETURNING id`, [n.id]);
  if (!c.rows.length) return;
  await pdb.actualizar(n.id, { opcion_elegida: null, estado: 'construido' });
  if (!n.entrevista_id) return;
  const e = await edb.obtener(n.entrevista_id);
  const p = e?.brief?.marca?.propuestas;
  if (p?.estado === 'elegida') {
    const { elegido, comentario, ...resto } = p;
    await edb.guardar(e.id, { brief: { ...e.brief, marca: { ...e.brief.marca, propuestas: { ...resto, estado: 'mostradas' } } } });
  }
  await edb.q(`DELETE FROM mensajes WHERE entrevista_id=$1 AND rol='cliente' AND creado > '2026-12-11T22:30:00Z' AND contenido ILIKE '%opción 1%'`, [e.id]);
  await edb.q(`DELETE FROM eventos WHERE entrevista_id=$1 AND tipo='prospecto_eligio' AND creado > '2026-12-11T22:30:00Z'`, [e.id]).catch(() => {});
  console.log('[operadora] prueba de clic deshecha en wykczb');
}

export function registerProspectosRoutes(app) {
  if (!pdb.activo()) { console.log('[prospectos] sin PROSPECCION_DATABASE_URL: módulo apagado'); return; }
  registrarModo('prospeccion', async (c, reg, next, host) => {
    const ruta = c.req.path.replace(/\/+$/, '') || '/';
    if (ruta === '/chat' || ruta.startsWith('/chat/') || ruta.startsWith('/clips/') || ruta.startsWith('/vendor/')) return next();
    try { return (await atender(c, ruta, '', host)) || c.text('No encontrado', 404); }
    catch (err) { console.error('[prospectos]', err); return c.text('Error', 500); }
  });
  // API interna (X-API-Key = ENTREVISTA_API_KEY): accesos, construir y correo de prueba.
  const llave = (c) => {
    const a = Buffer.from(String(c.req.header('x-api-key') || '')), b = Buffer.from(String(config.entrevistaApiKey || ''));
    return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  app.post('/prospectos/v1/accesos', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const b = await c.req.json();
    const token = await crearAcceso(String(b.nombre || '').slice(0, 60), b.rol === 'admin' ? 'admin' : 'atencion');
    return c.json({ token, ligas: DOMINIOS().map((d) => `https://${d}/acceso/${token}`) });
  });
  app.post('/prospectos/v1/construir', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const b = await c.req.json();
    const ids = (Array.isArray(b.ids) ? b.ids : [b.id]).map(Number).filter(Boolean);
    await pdb.migrar();
    await pdb.q(`UPDATE prospeccion.negocios SET estado='autorizado', autorizado_en=now() WHERE id = ANY($1)`, [ids]);
    encolar(ids);
    return c.json({ ok: true, en_cola: enCola() });
  });
  app.post('/prospectos/v1/prueba-correo', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const b = await c.req.json();
    const n = await pdb.porFolio(b.folio);
    if (!n?.token) return c.json({ error: 'sin opciones' }, 404);
    const { enviarCorreo, armarCorreo } = await import('./correos.js');
    const dominio = DOMINIOS().includes(b.dominio) ? b.dominio : DOMINIOS()[0];
    if (!b.destino) return c.json(armarCorreo(n, Number(b.paso || 0), dominio));
    return c.json(await enviarCorreo(n, Number(b.paso || 0), dominio, { destino: b.destino }));
  });
  // WhatsApp de Intiviso (etapa 2, 11-dic-2026): el workflow de n8n pregunta aquí antes de pasarle el mensaje a su Ari.
  app.post('/prospectos/v1/whatsapp/entrante', async (c) => {
    const clave = String(process.env.PROSPECCION_WEBHOOK_CLAVE || '');
    const a = Buffer.from(String(c.req.header('x-clave') || '')), b = Buffer.from(clave);
    if (!clave || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return c.json({ error: 'no' }, 401);
    const cuerpo = await c.req.json().catch(() => ({}));
    // El aviso de que leyó un mensaje nuestro (whatsapp.message.updated): solo se anota en las del anuncio, nunca se contesta.
    const { leerEstado, alLeer } = await import('./anuncio_platica.js'), leyo = leerEstado(cuerpo);
    if (leyo) { alLeer(leyo).catch((err) => console.error('[anuncio] leído', err.message)); return c.json({ atiende: false, estado: true }); }
    const [{ entrante }, { atenderProspecto }, { avisarOperadora }] = await Promise.all([import('./whatsapp.js'), import('./vendedora.js'), import('./telegram_revision.js')]);
    try { return c.json(await entrante(cuerpo, { atender: (n, t) => atenderProspecto(n, t), avisar: avisarOperadora })); }
    catch (err) { console.error('[whatsapp] entrante', err.message); return c.json({ atiende: false, error: true }); }
  });
  app.post('/telegram/revision/webhook', async (c) => {
    const { SECRETO, atenderUpdate } = await import('./telegram_revision.js');
    const s = SECRETO();
    if (!s || c.req.header('x-telegram-bot-api-secret-token') !== s) return c.json({ error: 'no' }, 401);
    const u = await c.req.json().catch(() => null);
    const { enviarTexto } = await import('./whatsapp.js');
    atenderUpdate(u, { enviar: enviarTexto }).catch((err) => console.error('[revision] update', err.message));
    return c.json({ ok: true });
  });
  import('./whatsapp.js').then((m) => m.programarWhatsapp()).catch((e) => console.error('[whatsapp] cron', e.message));
  import('./carrusel_medicion.js').then((m) => m.programarMedicion()).catch((e) => console.error('[carrusel] cron', e.message));
  // Negocios sin WhatsApp (Sebastián, 15-dic-2026): revisa si llegaron los primeros WhatsApp y, si no, plan B (correo + aviso a la operadora).
  import('./sin_whatsapp.js').then((m) => { m.programarSinWhatsapp(); if (process.env.NODE_ENV !== 'test') setTimeout(() => m.diagnosticoUnaVez().catch((e) => console.error('[sin whatsapp] diagnóstico', e.message)), 70000).unref?.(); }).catch((e) => console.error('[sin whatsapp] cron', e.message));
  // Configuración de YCloud (webhook a n8n y plantilla del primer mensaje) con la llave del servicio: corre al arrancar.
  app.get('/prospectos/v1/whatsapp/ycloud', async (c) => c.json((await import('./ycloud_config.js')).resultadoConfiguracion()));
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./ycloud_config.js').then((m) => m.configurarYcloud()).catch((e) => console.error('[ycloud]', e.message)), 20000).unref?.();
  // Webhook de Stripe hacia /pagos/stripe/webhook (lo crea si falta) y estado general de la venta, sin datos ni llaves.
  app.get('/prospectos/v1/stripe', async (c) => c.json((await import('./stripe_config.js')).resultadoStripe()));
  app.get('/prospectos/v1/venta/estado', async (c) => c.json(await (await import('./estado_venta.js')).estadoVenta()));
  // Mensajes automáticos (12-dic-2026): seguimiento a quien abrió y no contestó, recordatorio antes de las 11 y bienvenida
  // tras el pago. Cada uno tiene su interruptor en prospeccion.config y nace APAGADO; solo Sebastián decide encenderlos.
  const claveInterna = (c) => {
    if (llave(c)) return true;
    const clave = String(process.env.PROSPECCION_WEBHOOK_CLAVE || '');
    const a = Buffer.from(String(c.req.header('x-clave') || '')), b = Buffer.from(clave);
    return Boolean(clave) && a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  app.get('/prospectos/v1/automaticos', async (c) => c.json(await (await import('./automaticos.js')).interruptores({ fresco: true })));
  app.post('/prospectos/v1/automaticos', async (c) => {
    if (!claveInterna(c)) return c.json({ error: 'no' }, 401);
    const b = await c.req.json().catch(() => ({}));
    try { return c.json(await (await import('./automaticos.js')).cambiar(b.nombre, b.encendido)); }
    catch (err) { return c.json({ error: err.message }, 400); }
  });
  // Estudio por giro (mes/estudio): verlo con sus ligas y lo gastado, y hacer uno solo sin encender la renovación. Este sí gasta consultas.
  app.get('/prospectos/v1/estudios', async (c) => (claveInterna(c) ? c.json(await (await import('../mes/estudio/index.js')).resumen({ clave: c.req.query('giro') || null })) : c.json({ error: 'no' }, 401)));
  app.post('/prospectos/v1/estudios', async (c) => {
    if (!claveInterna(c)) return c.json({ error: 'no' }, 401);
    const b = await c.req.json().catch(() => ({}));
    try { return c.json(await (await import('../mes/estudio/index.js')).estudiar(String(b.giro || ''), String(b.tipo || 'mes'), { ciudad: String(b.ciudad || 'Mérida') })); }
    catch (err) { return c.json({ error: err.message }, 400); }
  });
  // Vista sin mandar nada: a quién le llegaría el seguimiento ahora mismo.
  app.get('/prospectos/v1/seguimiento/vista', async (c) => {
    if (!claveInterna(c)) return c.json({ error: 'no' }, 401);
    return c.json(await (await import('./seguimiento.js')).pasadaSeguimiento({ mandar: false }));
  });
  // Avisos del publicador (conexion.conectada) para los clientes que pagaron; firma HMAC por negocio.
  app.post('/prospectos/v1/publicador/webhook', async (c) => {
    const crudo = await c.req.text();
    const [{ webhookPublicador }, { encendido }, { avisarOperadora }, { enviarTexto }] = await Promise.all([import('./bienvenida.js'), import('./automaticos.js'), import('./telegram_revision.js'), import('./whatsapp.js')]);
    try {
      const r = await webhookPublicador(crudo, c.req.header('x-publicador-firma'), { avisar: avisarOperadora, enviar: (n, t) => enviarTexto(n, t, { de: 'ari' }), encendida: await encendido('bienvenida').catch(() => false),
        alBlog: async (pub, dominio) => { const B = await import('../panel/blog.js'); const S = await import('../panel/sitios.js'); return B.recibirPublicacion(pub, { dominio, invalidar: S.invalidar }); } });
      return c.json(r.cuerpo, r.status);
    } catch (err) { console.error('[publicador] webhook', err.message); return c.json({ error: true }, 500); }
  });
  import('./seguimiento.js').then((m) => m.programarSeguimiento()).catch((e) => console.error('[seguimiento] cron', e.message));
  import('./calentamiento.js').then((m) => m.migrarCalentamiento().catch(() => {}).then(() => m.programarCalentamiento())).catch((e) => console.error('[calentamiento] cron', e.message));
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./stripe_config.js').then((m) => m.configurarStripe().then(() => m.revisarAvisos())).catch((e) => console.error('[stripe]', e.message)), 25000).unref?.();
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./automaticos.js').then((m) => m.encenderBienvenidaUnaVez().then(() => m.encenderSeguimientoUnaVez()).then(() => m.encenderCalentamientoUnaVez()).then(() => m.encenderOfertasUnaVez()).then(() => m.encenderVerPruebaUnaVez()).then(async (r) => ((await (await import('../mes/publicar.js')).encenderPublicarUnaVez()) ? m.interruptores({ fresco: true }) : r))).then((r) => console.log('[automaticos] interruptores', JSON.stringify(r))).then(() => import('./seguimiento.js')).then((S) => S.pasadaSeguimiento({ mandar: false })).then((v) => console.log('[seguimiento] fila', JSON.stringify({ abrio: v.abrio.length, precio: v.precio.length, plantilla_aprobada: v.plantilla_aprobada }))).catch((e) => console.error('[automaticos] encender bienvenida', e.message)), 30000).unref?.();
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./bienvenida.js').then((m) => m.probarPublicador()).then((r) => console.log('[publicador] prueba', JSON.stringify(r))).catch((e) => console.error('[publicador] prueba', e.message)), 40000).unref?.();
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./arranque.js').then((m) => m.resumenPrimeraTanda()).then((l) => l.forEach((x) => console.log('[arranque] primera tanda', JSON.stringify(x)))).catch((e) => console.error('[arranque] primera tanda', e.message)), 45000).unref?.();
  import('./telegram_revision.js').then((m) => m.iniciarRevision()).catch((e) => console.error('[revision]', e.message));
  // Revisión de Sebastián, un negocio a la vez por su Telegram (23-dic-2026).
  if (process.env.NODE_ENV !== 'test') import('./revision_dueno.js').then((m) => m.iniciarDueno()).catch((e) => console.error('[dueño]', e.message));
  // Los que él aprueba le llegan a todo el equipo en el bot de revisión y los toma el primero (26-dic-2026). Nace apagado.
  if (process.env.NODE_ENV !== 'test') import('./turnos.js').then((m) => m.iniciarTurnos()).catch((e) => console.error('[turnos]', e.message));
  // El embudo del anuncio (anuncio.js). Con su interruptor apagado no le contesta a nadie.
  if (process.env.NODE_ENV !== 'test') import('./anuncio_produccion.js').then((m) => m.iniciarAnuncio()).catch((e) => console.error('[anuncio]', e.message));
  // Reporte diario de propuestas enviadas por Telegram, de lunes a viernes a las 7 pm (Sebastián, 15-dic-2026).
  import('./reporte_diario.js').then((m) => m.programarReporte()).catch((e) => console.error('[reporte]', e.message));
  // Cada mañana, qué hizo cada negocio con su mensaje (30-dic-2026). Solo a Sebastián.
  import('./reporte_manana.js').then((m) => m.programarReporteManana()).catch((e) => console.error('[reporte mañana]', e.message));
  if (process.env.NODE_ENV !== 'test') import('./operadora.js').then((m) => m.reenviarCorreoFlujoUnaVez()).catch((e) => console.error('[operadora] reenvío correo flujo', e.message));
  // Siguiente prospecto elegido a mano (Cafetería Impala después de Café La Habana, 13-dic-2026).
  if (process.env.NODE_ENV !== 'test') import('./operadora.js').then((m) => { m.vigilarSiguiente(); setTimeout(() => m.habanaRevisionUnaVez().catch((e) => console.error('[descartes]', e.message)), 15000); setTimeout(() => m.diagHabanaUnaVez().catch((e) => console.error('[diag habana]', e.message)), 20000); setTimeout(() => m.diagImpalaUnaVez().catch((e) => console.error('[diag]', e.message)), 30000); setTimeout(() => m.impalaSiguienteUnaVez().catch((e) => console.error('[operadora] impala', e.message)), 45000); }).catch((e) => console.error('[operadora] siguiente elegido', e.message));
  // Fotos que la herramienta del logo cambió por el logo (14-dic-2026): diagnóstico y reparación de una vez.
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./diag_fotos.js').then((m) => m.diagFotosUnaVez().then(() => m.repararFotosUnaVez()).then(() => m.corregirHabanaUnaVez()).then(() => m.avisoFotosHabanaUnaVez()).then(() => m.repetidasUnaVez()).then(() => m.limpiarRepetidasUnaVez()).then(() => m.rellenoRepetidasUnaVez()).then(() => m.rellenoV2UnaVez()).then(() => m.rellenoV3UnaVez()).then(() => m.rellenoV4UnaVez()).then(() => m.rellenoV5UnaVez()).then(() => m.rellenoV6UnaVez()).then(() => m.rellenoV7UnaVez()).then(() => import('./mas_propuestas.js')).then((mp) => mp.bandaEstrellasUnaVez().then(() => m.rellenoV8UnaVez()).then(() => mp.masPropuestasUnaVez()).then(() => mp.masPropuestasV2UnaVez()).then(() => mp.menuSinLugaresUnaVez()).then(() => mp.masPropuestasV3UnaVez()).then(() => mp.diagPizzaUnaVez()).then(() => mp.masPropuestasV4UnaVez()).then(() => mp.menuSinLugaresV2UnaVez()).then(() => import("./sin_spectral.js")).then((ss) => ss.sinSpectralUnaVez()).then(() => import("./plantillas_usadas.js")).then((pu) => pu.plantillasUsadasUnaVez().then(() => pu.revisarTodosUnaVez())))).catch((e) => console.error('[diag fotos]', e.message)), 35000);
  // Logo de Café La Habana y reenvío a Jessica (13-dic-2026), un minuto después de arrancar para que ya se sirvan las propuestas.
  // 14-dic-2026 (Sebastián): rehacer sin plantillas A–F todas las propuestas que las tengan; retoma donde se quedó.
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./sin_af.js').then((m) => m.rehacerSinAFTodos()).catch((e) => console.error('[sin A-F]', e.message)), 90000).unref?.();
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./logo_propuestas.js').then((m) => m.logoWykczbUnaVez().then(() => m.logoWykczbBarraUnaVez())).catch((e) => console.error('[logo] wykczb', e.message)), 60000);
  // Café Montejo solo con plantillas aprobadas (14-dic-2026, Sebastián): una vez, marcada al final.
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./rehacer_aprobadas.js').then((m) => m.rehacerMontejoUnaVez().then(() => m.completarMontejoUnaVez()).then(() => m.rehacerMontejoAJUnaVez()).then(() => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_montejo_aj_2_14dic' })).then(() => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_montejo_aj_3_14dic' })).then(() => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_montejo_aj_4_14dic', mantener: true })).then(() => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_montejo_aj_5_14dic', mantener: true })).then(() => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_montejo_aj_6_14dic', mantener: true })).then(() => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_montejo_aj_7_14dic', mantener: true })).then(() => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_montejo_aj_8_14dic', mantener: true })).then(() => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_montejo_aj_9_14dic', mantener: true })).then(() => import('./fotos_excluir.js')).then((fx) => fx.excluirFotosUnaVez({ clave: 'montejo_sin_contenedores_ni_ilustraciones_14dic', folio: 'w9dja9' }).then(() => fx.excluirFotosUnaVez({ clave: 'montejo_sin_personas_ia_14dic', folio: 'w9dja9', claves: ['redes_mxmapbq2_2'] }).then(() => fx.excluirFotosUnaVez({ clave: 'montejo_mas_cuadricula_14dic', folio: 'w9dja9', forzar: true, letras: ['AG', 'AI', 'AK'] }))
      .then(() => fx.excluirFotosUnaVez({ clave: 'montejo_mas_margen_14dic', folio: 'w9dja9', forzar: true }))))).catch((e) => console.error('[aprobadas]', e.message)), 50000);
  // Santa Albahaca (16-dic-2026, Sebastián: "Sí, rehazlas"): ya se completaron AJ y AK (clave completar_aprobadas_yw5ubh_16dic).
  // Su AJ: el mosaico dejaba huecos y recortes mal cortados; se rehace con el mosaico parejo.
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./rehacer_aprobadas.js').then((m) => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_aj_mosaico_yw5ubh_16dic', folio: 'yw5ubh', letra: 'AJ', mantener: true })).catch((e) => console.error('[aj-portada]', e.message)), 75000).unref?.();
  // Santa Albahaca AK (16-dic-2026): dos tarjetas iguales en "(Casi) famosos" y galería con huecos; se rehace con filas parejas.
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./rehacer_aprobadas.js').then((m) => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_ak_filas_yw5ubh_16dic', folio: 'yw5ubh', letra: 'AK', mantener: true })).catch((e) => console.error('[aj-portada]', e.message)), 75000).unref?.();
  // Mare Que Burger (16-dic-2026, regla de Sebastián: cada negocio recibe por lo menos 4): solo tenía AG y AI; se completan las aprobadas que falten.
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./rehacer_aprobadas.js').then((m) => m.completarAprobadasUnaVez({ clave: 'completar_aprobadas_rka7xa_16dic', folio: 'rka7xa' })).catch((e) => console.error('[completar]', e.message)), 75000).unref?.();
  // 17-dic-2026 (Sebastián: "habilítaselas a Impala para Jessica"): las nuevas de restaurante (CD–CG) que pasen la prueba se agregan a Impala.
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./nuevas_restaurante.js').then((m) => m.agregarNuevasUnaVez({ folio: 'nprsx9' })).catch((e) => console.error('[nuevas restaurante]', e.message)), 240000).unref?.();
  // 17-dic-2026: Impala llega a 6 propuestas a la vista con las plantillas generales que sirven a restaurantes (puente de propuestas_html.js).
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./mas_propuestas.js').then((mp) => mp.diagMenosDeSeis()).catch((e) => console.error('[menos de 6]', e.message)).then(() => import('./rehacer_aprobadas.js')).then((m) => m.completarAprobadasUnaVez({ clave: 'completar_seis_nprsx9_17dic', folio: 'nprsx9', hasta: 6 })).catch((e) => console.error('[completar]', e.message)), 50000).unref?.();
  // 17-dic-2026 (Sebastián: "Sí, claro, complétalos."): los demás restaurantes con menos de 6 a la vista llegan a 6 como Impala, de 5 en 5 (el servidor casi no se ocupa con 2).
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./completar_seis.js').then((m) => m.completarSeisTodos({ concurrencia: 5 })).catch((e) => console.error('[seis]', e.message)), 120000).unref?.();
  // 17-dic-2026: Café La Habana tenía la D (A–F) a la vista; se ocultan las A–F que sigan a la vista en restaurantes y se completa a 6 (regla del 14 dic).
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./completar_seis.js').then((m) => m.ocultarViejasTodos()).catch((e) => console.error('[sin A-F]', e.message)), 150000).unref?.();
  // Mare Que Burger AJ y AK (16-dic-2026): el sello negro del logo no se veía en fondos oscuros y "Bolsas de entrega" salía como platillo.
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./rehacer_aprobadas.js').then((m) => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_aj_logo_rka7xa_16dic', folio: 'rka7xa', letra: 'AJ', mantener: true }).then(() => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_ak_logo_rka7xa_16dic', folio: 'rka7xa', letra: 'AK', mantener: true }))).catch((e) => console.error('[aj-portada]', e.message)), 75000).unref?.();
  // Mare Que Burger AJ y AK otra vez (16-dic-2026): el camino de restaurantes no le pasaba a Cantina ni a Antojo el logo para fondo oscuro.
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./rehacer_aprobadas.js').then((m) => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_aj_logo2_rka7xa_16dic', folio: 'rka7xa', letra: 'AJ', mantener: true }).then(() => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_ak_logo2_rka7xa_16dic', folio: 'rka7xa', letra: 'AK', mantener: true }))).catch((e) => console.error('[aj-portada]', e.message)), 75000).unref?.();
// Mare Que Burger AI, AJ y AK (16-dic-2026): horario agrupado y sin bolsas como platillo en Bistró; "Visítanos" de Cantina sin repetir el subtítulo.
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./rehacer_aprobadas.js').then(async (m) => { for (const letra of ['AI', 'AJ', 'AK']) await m.rehacerMontejoAJUnaVez({ clave: `rehacer_${letra.toLowerCase()}_v3_rka7xa_16dic`, folio: 'rka7xa', letra, mantener: true }); }).catch((e) => console.error('[aj-portada]', e.message)), 75000).unref?.();
// 16-dic-2026 (Bistró de Mare Que Burger: el correo salía dos veces): la corrección automática ya no escribe texto con
// "content"; una sola vez se limpian las correcciones guardadas que sí lo hacían.
if (process.env.NODE_ENV !== 'test') setTimeout(async () => {
  try {
    const pdb = await import('./db.js');
    if (!pdb.activo() || (await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = 'limpiar_texto_generado_16dic'`)).rows.length) return;
    const { limpiarTextoGenerado } = await import('../generador/revision_visual.js');
    const cambiados = await limpiarTextoGenerado();
    console.log(`[texto-generado] limpiadas ${cambiados.length}: ${cambiados.join(', ').slice(0, 1500)}`);
    await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, ['limpiar_texto_generado_16dic', JSON.stringify(cambiados)]);
  } catch (e) { console.error('[texto-generado]', e.message); }
}, 75000).unref?.();
// Mare Que Burger (19-dic-2026, Sebastián: "arreglalo"): rehacer Estrellas (sin fotos repetidas ni frase repetida, logo
// visible y horario agrupado) y Antojo (horario agrupado). Una sola vez cada una.
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./rehacer_aprobadas.js').then(async (m) => { for (const letra of ['AG', 'AK']) await m.rehacerMontejoAJUnaVez({ clave: `rehacer_${letra.toLowerCase()}_v1_rka7xa_19dic`, folio: 'rka7xa', letra, mantener: true }); }).catch((e) => console.error('[aj-portada]', e.message)), 75000).unref?.();
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./rehacer_aprobadas.js').then((m) => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_ag_v2_rka7xa_19dic', folio: 'rka7xa', letra: 'AG', mantener: true })).catch((e) => console.error('[aj-portada]', e.message)), 90000).unref?.();
// Crush (22-dic-2026, revisión de la primera tanda): rehacer sus propuestas con el generador de hoy (horario agrupado,
// sin fotos ni frase repetidas, sin "en minutos", sin nombres con "posiblemente" y sin carne: es vegano). v2 tras
// el filtro de carne. Una sola vez cada letra.
if (process.env.NODE_ENV !== 'test') setTimeout(async () => {
  try {
    const pdb = await import('./db.js');
    if (!pdb.activo()) return;
    const n = await pdb.porFolio('74gn7a');
    const letras = [...new Set((n?.opciones || []).map((o) => o.letra).filter(Boolean))];
    console.log(`[crush] letras ${letras.join(',')} ocultas ${JSON.stringify(n?.ocultas || [])}`);
    const m = await import('./rehacer_aprobadas.js');
    for (const letra of letras) await m.rehacerMontejoAJUnaVez({ clave: `rehacer_${letra.toLowerCase()}_v3_74gn7a_22dic`, folio: '74gn7a', letra, mantener: true });
  } catch (e) { console.error('[crush]', e.message); }
}, 75000).unref?.();
// Crush (23-dic-2026, Sebastián: "Sí"): su nombre en letras en lugar del logo borroso y sin la foto de Canul Jr.
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./sin_logo.js').then((m) => m.sinLogoUnaVez({ clave: 'crush_sin_logo_23dic', folio: '74gn7a', fotoFuera: /canul/i, rehacerClave: 'rehacer_v4_74gn7a_23dic' })).catch((e) => console.error('[sin-logo]', e.message)), 80000).unref?.();
// La Espiga (23-dic-2026, Sebastián: "Por supuesto"): sin quejas como recomendaciones; reseñas buenas y reales de Google.
// Luego solo se cuentan las demás propuestas ya hechas que muestran una queja (no se cambian: solo pidió La Espiga).
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./espiga_resenas.js').then((m) => m.resenasBuenasUnaVez({ clave: 'espiga_sin_quejas_23dic', folio: '62zsfr' })).then(() => import('./resenas_malas.js')).then((m) => m.contarResenasMalas({ clave: 'resenas_malas_23dic' })).then(() => import('./pedidos_23dic.js')).then((m) => m.revisarDatos().then(() => m.logosReales()).then(() => import('./sin_logo.js')).then((sl) => sl.sinLogoUnaVez({ clave: 'osteria_sin_logo_23dic', folio: 'bggac4', rehacerClave: 'rehacer_bggac4_sin_logo_23dic', soloVisibles: true }).then(() => sl.sinLogoUnaVez({ clave: 'coyote_sin_logo_23dic', folio: 'vamgfr', rehacerClave: 'rehacer_vamgfr_sin_logo_23dic', soloVisibles: true }))).then(() => m.seisNuevas()).then(() => import('./rehacer_aprobadas.js')).then((r) => r.rehacerMontejoAJUnaVez({ clave: 'rehacer_bggac4_ag_oficio_23dic', folio: 'bggac4', letra: 'AG', mantener: true }).then(() => r.rehacerMontejoAJUnaVez({ clave: 'rehacer_bggac4_cf_oficio_23dic', folio: 'bggac4', letra: 'CF', mantener: true }).then(() => r.rehacerMontejoAJUnaVez({ clave: 'rehacer_vamgfr_i_sobre_23dic', folio: 'vamgfr', letra: 'I', mantener: true }))).then(() => m.osteriaSinRepetidaUnaVez()).then(() => m.osteriaSinRepetidaUnaVez({ clave: 'coyote_sin_recorte_23dic', folio: 'vamgfr', fuera: [84] }).then(() => m.osteriaSinRepetidaUnaVez({ clave: 'osteria_titulos_23dic', folio: 'bggac4', fuera: [886] }).then(() => m.osteriaSinRepetidaUnaVez({ clave: 'coyote_huella_23dic', folio: 'vamgfr', fuera: [84] }).then(() => m.osteriaSinRepetidaUnaVez({ clave: 'osteria_casero_23dic', folio: 'bggac4', fuera: [886] }).then(() => import('./rehacer_aprobadas.js')).then((r) => r.rehacerMontejoAJUnaVez({ clave: 'rehacer_vamgfr_ak_relleno_23dic', folio: 'vamgfr', letra: 'AK', mantener: true }).then(() => m.rellenoProporcionUnaVez()).then(() => m.cambiarPorAprobadasUnaVez()).then(() => import('./rehacer_aprobadas.js')).then((r2) => r2.rehacerMontejoAJUnaVez({ clave: 'rehacer_vamgfr_ai_huella_23dic', folio: 'vamgfr', letra: 'AI', mantener: true }).then(() => r2.rehacerMontejoAJUnaVez({ clave: 'rehacer_vamgfr_cf_huella_23dic', folio: 'vamgfr', letra: 'CF', mantener: true }).then(() => m.porQueNoSalioUnaVez()).then(() => m.repetidasPorCentroUnaVez()).then(() => m.fotosDeUnaVez()).then(() => m.repetidasPorCentroUnaVez({ clave: 'coyote_remotas_23dic', folio: 'vamgfr' })).then(() => m.repetidasPorCentroUnaVez({ clave: 'osteria_remotas_23dic', folio: 'bggac4' })).then(() => m.sinAutenticaUnaVez())))))))))).catch((e) => console.error('[sin-quejas]', e.message)), 85000).unref?.();
// Crush (23-dic-2026): "Crush" en letras, no el nombre registrado completo, en las 6.
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./sin_logo.js').then((m) => m.nombreMarcaUnaVez({ clave: 'crush_nombre_marca_23dic', folio: '74gn7a', marca: 'Crush', rehacerClave: 'rehacer_v5_74gn7a_23dic' })).catch((e) => console.error('[nombre-marca]', e.message)), 70000).unref?.();
// La Espiga y Burger's 66 (23-dic-2026): el sello de Antojo partía o desbordaba el nombre; se rehace su AK con el sello arreglado.
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./rehacer_aprobadas.js').then((m) => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_ak_sello_62zsfr_23dic', folio: '62zsfr', letra: 'AK', mantener: true }).then(() => m.rehacerMontejoAJUnaVez({ clave: 'rehacer_ak_sello_6yg3pc_23dic', folio: '6yg3pc', letra: 'AK', mantener: true }))).catch((e) => console.error('[sello]', e.message)), 95000).unref?.();
// La Coronela (23-dic-2026, "Sí, por favor" a su logo verdadero o el nombre en letras): el "logo" era un recorte de una foto
// con una persona delante del letrero; queda el nombre en letras en sus propuestas a la vista.
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./sin_logo.js').then((m) => m.sinLogoUnaVez({ clave: 'coronela_sin_logo_23dic', folio: 'pkmbak', rehacerClave: 'corregir_pkmbak_sin_logo_23dic', soloVisibles: true, conMaterialRevisado: true }).then(() => import('./corregir_17.js')).then((c) => c.corregir17UnaVez({ clave: 'corregir_6yg3pc_ak_23dic', lista: [{ folio: '6yg3pc', numero: 2, letra: 'AK' }] }))).catch((e) => console.error('[sin-logo]', e.message)), 100000).unref?.();
// Fotos que se perdieron con un cambio de texto (23-dic-2026, Biggy Burguer propuesta 1): las regresa, una vez.
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./fotos_perdidas.js').then((m) => m.regresarFotosUnaVez()).catch((e) => console.error('[fotos perdidas]', e.message)), 45000).unref?.();
// Revisión por operadora (11-dic-2026): manda el correo del siguiente prospecto (o el primero).
  app.post('/prospectos/v1/operadora/siguiente', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const b = await c.req.json().catch(() => ({}));
    const { mandarSiguiente } = await import('./operadora.js');
    return c.json(await mandarSiguiente({ correo: b.correo || undefined, forzar: b.forzar === true }));
  });
  // Revisión automática con IA (12-dic-2026, revision_auto.js). /probar revisa en segundo plano prospectos que ya tienen
  // propuestas, SIN tocarlos (filas marcadas como prueba); /resultados las lista. Nunca manda nada a nadie.
  app.post('/prospectos/v1/revision-auto/probar', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const b = await c.req.json().catch(() => ({}));
    const A = await import('./revision_auto.js');
    await A.migrarAuto();
    const limite = Math.min(20, Math.max(1, Number(b.limite || 5)));
    const folios = Array.isArray(b.folios) ? b.folios.map(String) : null;
    const ns = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token IS NOT NULL AND jsonb_array_length(coalesce(opciones,'[]'::jsonb)) > 0 AND NOT baja
      AND ($1::text[] IS NULL OR folio = ANY($1)) ORDER BY regenerado_en DESC NULLS LAST, resenas DESC NULLS LAST LIMIT $2`, [folios, limite])).rows;
    (async () => { for (const n of ns) await A.revisarProspecto(n, { prueba: true }).catch((err) => console.error('[revision auto] prueba', n.folio, err.message)); })();
    return c.json({ iniciado: true, folios: ns.map((n) => n.folio) });
  });
  app.get('/prospectos/v1/revision-auto/resultados', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const A = await import('./revision_auto.js');
    await A.migrarAuto();
    const filas = (await pdb.q(`SELECT r.id, n.folio, n.nombre, n.giro, r.veredicto, r.buenas, r.total, r.ocultar, r.motivos, r.prueba, r.ms, r.creado,
        ${c.req.query('detalle') ? 'r.opciones' : "NULL AS opciones"}
      FROM prospeccion.revision_auto r JOIN prospeccion.negocios n ON n.id = r.negocio_id ORDER BY r.creado DESC LIMIT $1`, [Math.min(100, Number(c.req.query('limite') || 20))])).rows;
    return c.json({ auto_aprobar: A.autoActiva(), minimo: A.minimoOpciones(), tope_dia: A.topeDia(), filas });
  });
  // Publicaciones del mes (22-dic-2026, mes/index.js): se preparan de fondo. No le escriben a nadie ni publican.
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('../mes/index.js').then((m) => m.iniciar()).catch((e) => console.error('[mes]', e.message)), 40000).unref?.();
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./negocios.js').then((m) => m.bitacoraNegocios()).catch((e) => console.error('[negocios] bitácora', e.message)), 25000).unref?.();
  if (process.env.NODE_ENV !== 'test') setTimeout(() => ligaDePrueba({ dominio: DOMINIOS()[0] }).catch((e) => console.error('[ligas] prueba', e.message)), 22000).unref?.();
  if (process.env.NODE_ENV !== 'test') setTimeout(() => bitacoraNegocioVe().catch((e) => console.error('[negocio ve todas]', e.message)), 20000).unref?.();
  // 22-dic-2026 (Sebastián): pasarles la revisión a las propuestas que el negocio no ve por no tenerla aprobada. Una vez; no le escribe a nadie.
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./revisar_faltantes.js').then((m) => m.revisarFaltantesUnaVez().then(() => m.nombrePartidoUnaVez())).then(() => import('./mostrar_17.js')).then((m) => m.mostrar17UnaVez()).then(() => import('./corregir_17.js')).then((m) => m.corregir17UnaVez().then(() => m.corregir17UnaVez({ clave: 'corregir_17c_22dic', lista: m.OTRA_VEZ })).then(() => m.corregir17UnaVez({ clave: 'corregir_17d_22dic', lista: m.CUARTA })).then(() => m.corregir17UnaVez({ clave: 'corregir_17e_22dic', lista: m.QUINTA }))).then(() => import('./resenas_malas.js')).then((m) => m.contarResenasMalas()).catch((e) => console.error('[faltantes]', e.message)), 45000).unref?.();
  // 26-dic-2026 (Sebastián: "Sí, por favor"): propuesta de prueba del acomodo de fotos, en página aparte. Una vez; no le escribe a nadie.
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./prueba_acomodo.js').then((m) => m.pruebaAcomodoUnaVez()).catch((e) => console.error('[prueba acomodo]', e.message)), 60000).unref?.();
  // 30-dic-2026 (Sebastián: las fotos de productos van con su fondo): cambia las recortadas por su original en las propuestas ya hechas, con respaldo. Una vez; no le escribe a nadie ni toca sitios en vivo.
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./fondo_original.js').then((m) => m.fondoOriginalUnaVez().then(() => m.sinParecidasUnaVez())).catch((e) => console.error('[fondo original]', e.message)), 50000).unref?.();
  // 22-dic-2026 (Sebastián: "si"): propuestas 1, 3 y 4 de Cafetería Impala, primero en una página de ensayo. Una vez; no le escribe a nadie.
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./corregir_impala.js').then((m) => m.corregirImpalaUnaVez()).catch((e) => console.error('[impala]', e.message)), 30000).unref?.();
  if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./asignar_yesica.js').then((m) => m.asignarYesicaUnaVez()).catch((e) => console.error('[negocios] asignar a Yesica', e.message)), 20000).unref?.();
  import('./operadora.js').then((m) => m.programarAuto()).catch((e) => console.error('[operadora] auto', e.message));
  // Lote de revisión automática sobre la fila (12-dic-2026): al arrancar sigue el lote vigente (muestra de 50) donde se
  // quedó; revisa, corrige o regenera las que no pasan. No le escribe a nadie. Avance en el log "[revision lote]" y en
  // /prospectos/v1/venta/estado.
  if (process.env.NODE_ENV !== 'test') setTimeout(async () => {
    try {
      const A = await import('./revision_auto.js');
      try { console.log(`[revision fila] ${JSON.stringify(await A.filtrosFila())}`); } catch (e) { console.log(`[revision fila] error ${e.message}`); }
      try { console.log(`[revision lote] iconos de redes en un renglón: ${await A.redesEnLineaEnArchivos()} archivos de propuestas actualizados`); } catch (e) { console.log(`[revision lote] redes en línea error ${e.message}`); }
      const lote = A.loteConfigurado();
      if (lote) await A.correrLote(lote);
    } catch (err) { console.log('[revision lote] error', err.message); }
  }, 90000).unref?.();
  // Revisión por Telegram (13-dic-2026). Sin mandar: devuelve el texto que le llegaría a la operadora por el prospecto que
  // tiene abierto. Con {mandar:true} y el interruptor revision_telegram encendido, se lo manda a su Telegram.
  app.post('/prospectos/v1/operadora/telegram', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const b = await c.req.json().catch(() => ({}));
    const [T, O, { usuarioDe }] = await Promise.all([import('./telegram_revision.js'), import('./operadora.js'), import('./construir.js')]);
    const n = await O.enRevision();
    if (!n) return c.json({ ok: false, motivo: 'no tiene prospecto abierto' });
    const liga = `${String(process.env.PROSPECCION_CHAT_URL || 'https://websites.timewins.ai/chat').replace(/\/$/, '')}?c=${encodeURIComponent(usuarioDe(n.folio))}`;
    const encendido = await T.revisionTgEncendida();
    if (!b.mandar) return c.json({ ok: true, encendido, texto: T.textoRevisionTg(n, { liga }) });
    if (!encendido) return c.json({ ok: false, motivo: 'interruptor revision_telegram apagado' });
    return c.json({ ok: true, ...(await T.enviarRevisionTg(n, { liga })) });
  });
  app.post('/prospectos/v1/operadora/adelantar', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const { adelantarSiguiente } = await import('./operadora.js');
    return c.json({ regenerando: await adelantarSiguiente() });
  });
  // Registro de pedidos de la operadora (12-dic-2026). /salud prueba en vivo que la tabla acepta una fila (dentro de
  // una transacción que se deshace: no deja nada) y solo devuelve si funcionó; la lista pide la llave.
  app.get('/prospectos/v1/pedidos/salud', async (c) => {
    const { comprobar } = await import('./pedidos.js');
    return c.json(await comprobar());
  });
  app.get('/prospectos/v1/pedidos', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    if (!pdb.activo()) return c.json({ error: 'sin base' }, 503);
    const { listarPedidos } = await import('./pedidos.js');
    return c.json({ pedidos: await listarPedidos({ dias: c.req.query('dias'), limite: c.req.query('limite') }) });
  });
  // Reglas candidatas desde los pedidos de la operadora (13-dic-2026). Evaluar clasifica y agrupa; decidir solo cambia
  // el estado (aprobada/rechazada): nada entra al generador sin programarse y probarse aparte. Todo pide la llave.
  // Puntajes de la operadora por plantilla y giro (13-dic-2026), para decidir qué plantillas mejorar.
  app.get('/prospectos/v1/puntajes', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const P = await import('./puntajes.js');
    return c.json({ plantillas: await P.resumenPlantillas() });
  });
  app.get('/prospectos/v1/reglas', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const R = await import('./reglas_candidatas.js');
    return c.json(await R.listarReglas({ estado: c.req.query('estado') || null }));
  });
  app.post('/prospectos/v1/reglas/evaluar', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const R = await import('./reglas_candidatas.js');
    return c.json(await R.evaluar());
  });
  app.post('/prospectos/v1/reglas/:id', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const R = await import('./reglas_candidatas.js');
    const b = await c.req.json().catch(() => ({}));
    return c.json(await R.decidirRegla(c.req.param('id'), { estado: b.estado, nota: b.nota }));
  });
  import('./reglas_candidatas.js').then((R) => R.iniciarEvaluacion()).catch((e) => console.error('[reglas] inicio', e.message));
  if (process.env.NODE_ENV !== 'test') {
    import('./reglas_candidatas.js').then((R) => R.sembrarReglaSlider()).then((id) => id && console.log(`[reglas] candidata nueva #${id}: fotos del slider llenan el ancho`)).catch((e) => console.error('[reglas] slider', e.message));
    setTimeout(() => import('./pedidos.js').then((P) => P.logDecididos()).catch((e) => console.error('[decididos]', e.message)), 25000).unref?.();
    setTimeout(() => import('./editor.js').then((E) => E.logPedidosRecientes()).catch((e) => console.error('[editor] pedidos recientes', e.message)), 20000).unref?.();
  }
  // Redes de cada prospecto con propuesta (logo, fotos, promociones y blog), de uno en uno y de fondo (13-dic-2026).
  import('./redes_enriquecer.js').then((R) => R.iniciarRedes()).catch((e) => console.error('[redes] inicio', e.message));
  app.get('/prospectos/v1/redes/estado', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    return c.json(await (await import('./redes_enriquecer.js')).estadoRedes());
  });
  app.post('/prospectos/v1/avisar-revision', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const { avisarRevision } = await import('./correos.js');
    return c.json(await avisarRevision());
  });
  registrarArranque(app);
  reanudar();
  // Arranque de la revisión por operadora: si nunca se le ha mandado ningún prospecto, el primero sale solo
  // (los siguientes los pide ella desde el chat). Para apagarlo: PROSPECCION_OPERADORA_INICIO=0.
  if (process.env.PROSPECCION_OPERADORA_INICIO !== '0' && process.env.NODE_ENV !== 'test') setTimeout(async () => {
    try {
      const op = await import('./operadora.js');
      await op.migrarOperadora();
      await limpiarClicPrueba().catch((err) => console.error('[operadora] limpiar prueba', err.message));
      const ya = (await pdb.q(`SELECT count(*)::int n FROM prospeccion.envios WHERE canal='revision'`)).rows[0].n;
      if (!ya) console.log('[operadora] primer correo', JSON.stringify(await op.mandarSiguiente()));
    } catch (err) { console.error('[operadora] arranque', err.message); }
  }, 45000).unref?.();
  import('./correos.js').then((m) => m.programarCorreos()).catch((e) => console.error('[prospectos] cron', e.message));
  app.all('/pr/*', async (c) => {
    const ruta = c.req.path.slice(3).replace(/\/+$/, '') || '/';
    try { return (await atender(c, ruta, '/pr', null)) || c.text('No encontrado', 404); }
    catch (err) { console.error('[prospectos]', err); return c.text('Error', 500); }
  });
}

/* ---------------- Arranque de ventas (12-dic-2026, arranque.js) ---------------- */
// websites.timewins.ai/arranque: solo operadores con cuenta de timewins.ai (Sebastián = general, Jessica = operadora).
export const volverA = (c) => {
  const ruta = String(c.req.path || '');
  return c.req.method === 'GET' && (ruta === '/negocios' || /^\/editor\/[a-z0-9]{4,12}\/\d{1,2}$/.test(ruta)) ? ruta : '/arranque';
};
function registrarArranque(app) {
  const operador = async (c) => {
    const { cuentaDe, pideCuenta, loginUrl } = await import('../cuentas/index.js');
    const cuenta = await cuentaDe(c).catch(() => null);
    if (cuenta?.operador) return { cuenta };
    const host = String(c.req.header('x-forwarded-host') || c.req.header('host') || '').split(':')[0];
    // Tras entrar vuelve a la página que pidió (el editor de la liga única, 16-dic-2026); si no, a /arranque.
    if (!cuenta && pideCuenta(c)) return { res: c.redirect(loginUrl(`https://${host}${volverA(c)}`), 302) };
    return { res: c.text('Solo para el equipo (operadores de timewins.ai).', 403) };
  };
  // Editor con chat de cada propuesta (14-dic-2026), con el mismo candado.
  registrarEditor(app, operador);
  // Correo y WhatsApp de envío de cada operadora (16-dic-2026), con el mismo candado.
  registrarMiEnvio(app, operador);
  // "Negocios" (22-dic-2026): la lista por etapas que reemplaza a /arranque.
  registrarNegocios(app, operador);
  const firma = (c, cuenta) => String(c.req.query('firma') || (cuenta.operador === 'general' ? 'Yesica' : String(cuenta.nombre || 'Yesica').split(' ')[0].replace(/^jessica$/i, 'Yesica'))).slice(0, 40);
  const A = () => import('./arranque.js');
  // 22-dic-2026: la lista es /negocios; las ligas viejas a /arranque siguen sirviendo. La página de antes, con el embudo y los
  // envíos por tandas (apagados), queda en /arranque/tandas solo para el operador general.
  app.get('/arranque', async (c) => {
    const { res } = await operador(c);
    return res || c.redirect('/negocios', 302);
  });
  app.get('/arranque/tandas', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    if (cuenta.operador !== 'general') return c.redirect('/negocios', 302);
    const a = await A();
    const { resultadoConfiguracion } = await import('./ycloud_config.js');
    const [lista, emb, tandas] = await Promise.all([a.mejores(30, { soloAprobadas: true }), a.embudo(), a.ajuste('tandas', {})]);
    return c.html(a.paginaArranque({ lista, emb, quien: firma(c, cuenta), general: cuenta.operador === 'general', tandas: { ...a.TANDAS_DEF, ...tandas }, plantilla: resultadoConfiguracion().plantilla_estado,
      aviso: String(c.req.query('aviso') || '').slice(0, 300) }),
      200, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
  });
  app.get('/arranque/enviar/:folio', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    const n = await pdb.porFolio(c.req.param('folio'));
    if (!n?.token) return c.text('No encontrado', 404);
    if (ajeno(n, cuenta)) return cartel(c, n);
    const a = await A();
    const r = await a.marcarEnviado(n, { quien: firma(c, cuenta), correo: cuenta.email || cuenta.telefono || null });
    return c.redirect(a.waMe(r.cel, r.texto), 302);
  });
  // Cómo va la prueba del carrusel de portadas (carrusel_medicion.js). Solo lee; el envío es desde Negocios, uno por uno.
  app.get('/arranque/carrusel', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    if (cuenta.operador !== 'general') return c.redirect('/negocios', 302);
    const M = await import('./carrusel_medicion.js'), { TOPE_PRUEBA } = await import('./carrusel.js');
    const cal = (await pdb.q(`SELECT valor FROM prospeccion.config WHERE clave='carrusel_calidad'`)).rows[0]?.valor;
    return c.html(M.paginaMedicion(await M.filasMedicion(), cal ? JSON.parse(cal) : null, await (await A()).ajuste('carrusel_tope', TOPE_PRUEBA)), 200, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
  });
  app.post('/arranque/deshacer/:folio', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    const n = await pdb.porFolio(c.req.param('folio'));
    if (ajeno(n, cuenta)) return cartel(c, n);
    if (n) await (await A()).deshacer(n);
    return c.redirect('/arranque', 303);
  });
  app.post('/arranque/respondio/:folio', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    const n = await pdb.porFolio(c.req.param('folio'));
    if (ajeno(n, cuenta)) return cartel(c, n);
    if (n) await (await A()).marcarRespondio(n);
    return c.redirect('/arranque', 303);
  });
  app.post('/arranque/tandas', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    if (cuenta.operador !== 'general') return c.text('Solo Sebastián enciende las tandas', 403);
    const b = await c.req.parseBody();
    const a = await A();
    const t = { ...a.TANDAS_DEF, ...(await a.ajuste('tandas', {})) };
    const num = (v, min, max, def) => Math.min(max, Math.max(min, Number(v) || def));
    await a.ponerAjuste('tandas', { ...t, encendido: b.encendido === '1', tamano: num(b.tamano, 1, 50, 10), cada_horas: num(b.cada_horas, 1, 24, 2), tope_dia: num(b.tope_dia, 1, 200, 30) });
    console.log(`[tandas] ${b.encendido === '1' ? 'encendidas' : 'apagadas'} por ${cuenta.email || cuenta.id}`);
    return c.redirect('/arranque/tandas', 303);
  });
  if (process.env.NODE_ENV !== 'test') {
    import('node-cron').then(({ default: cron }) => cron.schedule('*/10 * * * *', () => A().then((a) => a.pasadaTandas()).then((r) => { if (r.en_fila) console.log('[tandas]', JSON.stringify(r)); })
      .catch((e) => console.error('[tandas]', e.message)), { timezone: 'America/Merida' })).catch(() => {});
    import('./ghl_embudo.js').then((g) => { g.programarGhl(); setTimeout(() => g.conciliar().then((r) => console.log('[ghl embudo] inicio', JSON.stringify(r))).catch((e) => console.error('[ghl embudo]', e.message)), 60000).unref?.(); }).catch(() => {});
  }
}
