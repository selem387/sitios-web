// El primer mensaje con las publicaciones en las tarjetas (30-dic-2026, Sebastián por voz: "podemos poner las publicaciones en las tarjetas").
// Por ahora es solo la MUESTRA que le llega a él, con un negocio de prueba, para que la vea "como si yo fuera un cliente". A Meta no se le
// manda ninguna plantilla y a ningún negocio le sale nada: eso espera a que él la vea.
// - Cada tarjeta es una publicación y, en el mensaje final, lleva dos botones: "Ver esta publicación" y "Ver mis páginas web".
// - La muestra sale como mensaje libre (él escribió en las últimas 24 horas), y ahí Meta solo deja UN botón con liga por tarjeta ("Cards must
//   include either one URL button, or one or more quick-reply buttons"). El segundo aparece con la plantilla, que admite dos por tarjeta. En la
//   página que abre ya están los dos.
// - Meta recorta la imagen a lo ancho y las publicaciones son verticales: va la publicación de arriba a abajo de la tarjeta, sin cortar
//   letreros ni caras, y junto su primera frase. Con video se vería solo una franja del centro, por eso es foto.
// - Número de tarjetas: TARJETAS (Meta admite de 2 a 10 y lo fija al aprobar la plantilla).
import * as pdb from './db.js';
import { DOMINIOS } from './correos.js';
import { conLigaUnica } from './ligas.js';
import { SEBASTIAN } from './reporte_diario.js';
import { nombreLimpio, publicacionesDe } from './publicacion_liga.js';
import { colorLegible } from '../calendario/pagina.js';

export const TARJETAS = 5;
export const BOTONES = ['Ver esta publicación', 'Ver mis páginas web'];
/** Texto de Sebastián, 30-dic-2026 10:48: no cambiarlo sin él. */
export const textoPrimero = (negocio) => `Hola, equipo de ${negocio}. Soy Yesica, de Intiviso. Les hicimos 30 publicaciones con video para su Facebook e Instagram, con su propio contenido, y una página web que las reúne. Díganos qué les parecen. Si no les interesa, nos avisan y no les volvemos a escribir.`;
const API = () => (process.env.YCLOUD_API_URL || 'https://api.ycloud.com/v2').replace(/\/$/, '');
const FROM = () => String(process.env.YCLOUD_FROM || '525535753914').replace(/\D/g, '');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Su primera frase, para leerla en la tarjeta. */
export function frase(texto, max = 90) {
  const l = String(texto || '').split('\n').map((x) => x.trim()).find((x) => x && !/^#/.test(x)) || '', t = l.replace(/\s+/g, ' ');
  if (t.length <= max) return t;
  const c = t.slice(0, max), punto = Math.max(c.lastIndexOf('. '), c.lastIndexOf('? '), c.lastIndexOf('! '));
  return punto >= 12 ? c.slice(0, punto + 1) : `${c.slice(0, c.lastIndexOf(' ')).replace(/[,;:]$/, '')}…`;
}
/** Las que van: las que se pidan o, si no, las primeras con video, en orden. */
export function escoger(lista, k = TARJETAS, dias = null) {
  if (dias) return dias.map((d) => lista.find((p) => p.dia === d)).filter(Boolean).slice(0, k);
  return [...lista.filter((p) => p.video), ...lista.filter((p) => !p.video)].slice(0, k).sort((a, b) => a.dia - b.dia);
}
/** Debajo de la imagen, que ya trae su primera frase. */
export const textoTarjeta = (p, total = 30) => `Publicación ${p.dia} de ${total}${p.video ? ', con video' : ''}.`;

/** La imagen de la tarjeta: 1200 × 628, la publicación a la izquierda y su primera frase a la derecha. Los videos son de 9:16 con sus letreros lejos de la orilla: se quita 10% de arriba y de abajo. Las menos altas (4:5) van enteras. */
export const paginaTarjeta = (n, p, { color = null, total = 30 } = {}) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Hanken+Grotesk:wght@600;700&display=swap" rel="stylesheet"><style>*{margin:0;box-sizing:border-box}
#portada{width:1200px;height:628px;overflow:hidden;display:grid;grid-template-columns:442px 1fr;background:${colorLegible(color)};color:#fff;font-family:"Hanken Grotesk",Arial,sans-serif}
#portada img{width:442px;height:628px;object-fit:cover;display:block}.t{padding:52px 56px;display:flex;flex-direction:column;justify-content:space-between;min-width:0}.t p{font-size:38px;font-weight:700;line-height:1.2}
#f{font:800 84px/1.06 "Bricolage Grotesque","Hanken Grotesk",Arial,sans-serif;letter-spacing:-.02em;height:380px;display:flex;align-items:center;overflow:hidden}</style></head><body><div id="portada"><img src="${esc(p.imagen)}" alt=""><div class="t"><p>${esc(nombreLimpio(n).split('|')[0].trim())}</p><div id="f"><span>${esc(frase(p.texto))}</span></div><p>Publicación ${p.dia} de ${total}</p></div></div>
<script>(function(){var i=document.images[0];function m(){if(i.naturalHeight/i.naturalWidth<1.6)i.style.objectFit='contain'}i.complete?m():i.addEventListener('load',m)})();(function(){var f=document.getElementById('f'),s=f.firstChild,t=84;function a(){while((s.offsetHeight>380||s.scrollWidth>f.clientWidth)&&t>40)f.style.fontSize=(t-=2)+'px'}a();document.fonts&&document.fonts.ready.then(a)})()</script></body></html>`;

/** El carrusel como mensaje libre (docs de Meta y YCloud): de 2 a 10 tarjetas, 160 de texto y 20 de botón. tarjetas: [{ imagen, texto, liga }] */
export const cuerpoMuestra = (destino, texto, tarjetas) => ({ from: `+${FROM()}`, to: `+${String(destino).replace(/\D/g, '')}`, type: 'interactive', interactive: { type: 'carousel', body: { text: texto.slice(0, 1024) },
  action: { cards: tarjetas.map((t, i) => ({ card_index: i, type: 'cta_url', header: { type: 'image', image: { link: t.imagen } }, body: { text: t.texto }, action: { name: 'cta_url', parameters: { display_text: BOTONES[0], url: t.liga } } })) } } });

/* ---------------- La muestra ---------------- */

export const CUENTA_MUESTRA = 'prueba.muestra';
/** Las cinco de la muestra: comida y local, cada una con otro diseño. */
export const DIAS_MUESTRA = [4, 2, 6, 14, 8];
const CLAVE = 'muestra_carrusel_30dic', CLAVE_ENVIO = 'muestra_carrusel_30dic_envio';
const config = async (clave) => { await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`); return (await pdb.q('SELECT valor FROM prospeccion.config WHERE clave=$1', [clave])).rows[0]?.valor || null; };

/** El negocio de la muestra: una copia de Mare Que Burger, aparte de las otras pruebas. Se crea una vez. No manda nada. */
export async function prepararMuestra() {
  const P = await import('../mes/prueba.js');
  await config(CLAVE);
  let n = await P.mio({ email: CUENTA_MUESTRA });
  if (n && await config(CLAVE)) return n;
  n = await P.empezar({ email: CUENTA_MUESTRA }, SEBASTIAN);
  await P.ponerMes(n);
  await pdb.actualizar(n.id, { propuestas_aprobadas_en: new Date(), propuestas_aprobadas_por: CUENTA_MUESTRA, wa_humano: true, wa_humano_motivo: 'muestra' });
  await pdb.q('UPDATE prospeccion.meses SET revisado_en=now(), revisado_por=$2 WHERE negocio_id=$1', [n.id, CUENTA_MUESTRA]);
  await (await import('./recorrido.js')).anotar(n, { pedido_en: new Date().toISOString(), pedido_por: 'muestra', avisado_en: new Date().toISOString() });
  await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING', [CLAVE, n.folio]);
  console.log(`[muestra] ${n.folio} listo`);
  return pdb.porId(n.id);
}
const base = () => `https://${DOMINIOS()[0]}`;
/** Lo que lleva el mensaje. codigo: el del envío; sin él, sus ligas no cuentan como abiertas. */
export async function armar(n, { codigo = null, dias = DIAS_MUESTRA } = {}) {
  const x = await publicacionesDe(n);
  if (!x?.mes.completo) throw new Error('sus 30 publicaciones no están a la vista');
  const l = escoger(x.lista, TARJETAS, dias), raiz = `${base()}/p/${n.folio}${codigo ? `/${codigo}` : ''}`;
  if (l.length !== TARJETAS) throw new Error(`salieron ${l.length} tarjetas y van ${TARJETAS}`);
  return { texto: textoPrimero(nombreLimpio(n)), tarjetas: l.map((p) => ({ dia: p.dia, texto: textoTarjeta(p, x.mes.total), liga: `${raiz}/ver/${p.dia}`, paginas: `${raiz}/paginas`, tarjeta: `${base()}/p/${n.folio}/tarjeta/${p.dia}` })) };
}
/** Las 24 horas en que WhatsApp deja contestarle sin plantilla, desde lo último que escribió él. → { abierta, hasta } */
export async function ventana({ ahora = new Date() } = {}) {
  const u = (await pdb.q(`SELECT max(w.creado) AS en FROM prospeccion.wa_mensajes w JOIN prospeccion.negocios n ON n.id=w.negocio_id WHERE n.prueba AND w.de='prospecto' AND right(regexp_replace(coalesce(n.celular,''),'\\D','','g'),10)=$1`, [SEBASTIAN])).rows[0]?.en;
  const hasta = u && new Date(new Date(u).getTime() + 24 * 3600e3);
  return { abierta: Boolean(hasta && hasta - ahora > 5 * 60e3), hasta: hasta || null };
}
export const estadoEnvio = async () => { const v = await config(CLAVE_ENVIO); return v ? JSON.parse(v) : null; };
async function ycloud(cuerpo) {
  if (!process.env.YCLOUD_API_KEY) throw new Error('Falta YCLOUD_API_KEY en el servicio api');
  const r = await fetch(`${API()}/whatsapp/messages/sendDirectly`, { method: 'POST', headers: { 'X-API-Key': process.env.YCLOUD_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`YCloud ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
  return j;
}
async function fotografiar(url) { return (await import('../generador/revision_visual.js')).captura(url, { ancho: 1200, selector: '#portada' }); }

/** Se la manda SOLO al celular de Sebastián, una vez. → { ok } | { motivo } */
export async function enviarMuestra({ enviar = ycloud, foto = fotografiar, ahora = new Date() } = {}) {
  if (await estadoEnvio()) return { motivo: 'La muestra ya se mandó una vez.' };
  const n = await prepararMuestra();
  if (!n?.prueba || String(n.celular).replace(/\D/g, '').slice(-10) !== SEBASTIAN) return { motivo: 'El negocio de la muestra no tiene el celular de Sebastián.' };
  if (!(await ventana({ ahora })).abierta) return { motivo: `Ya pasaron 24 horas desde lo último que escribió. Primero tiene que escribirle a Intiviso por WhatsApp.` };
  const { codigo } = await conLigaUnica(n, { liga: `${base()}/p/${n.folio}` }, { canal: 'whatsapp' });
  if (!codigo) return { motivo: 'No se pudo crear su liga.' };
  const { texto, tarjetas } = await armar(n, { codigo });
  const fotos = await Promise.all(tarjetas.map((t) => foto(t.tarjeta).catch(() => null)));
  if (fotos.some((f) => !/^https:\/\//.test(f || ''))) return { motivo: 'No se pudieron tomar las imágenes de las tarjetas.' };
  // Se aparta antes de mandar: dos toques no mandan dos.
  const guarda = (x) => pdb.q('UPDATE prospeccion.config SET valor=$2, actualizado=now() WHERE clave=$1', [CLAVE_ENVIO, JSON.stringify(x)]);
  const en = ahora.toISOString();
  if (!(await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING clave', [CLAVE_ENVIO, JSON.stringify({ en, estado: 'saliendo' })])).rows.length) return { motivo: 'La muestra ya se mandó una vez.' };
  let r;
  try { r = await enviar(cuerpoMuestra(`52${SEBASTIAN}`, texto, tarjetas.map((t, i) => ({ ...t, imagen: fotos[i] })))); } catch (e) {
    console.error('[muestra] envío', e.message);
    // Un rechazo (4xx) es seguro que no salió: se puede intentar otra vez. Sin respuesta no se sabe.
    if (/^YCloud 4\d\d/.test(e.message)) { await pdb.q('DELETE FROM prospeccion.config WHERE clave=$1', [CLAVE_ENVIO]); return { motivo: `WhatsApp no la aceptó: ${e.message.slice(0, 200)}` }; }
    await guarda({ en, estado: 'no se sabe si salió' });
    return { motivo: 'YCloud no contestó y no se sabe si salió.' };
  }
  await guarda({ en, id: r?.id || null, estado: 'enviado', codigo });
  // Así lo que conteste llega a este negocio de prueba y no a otro.
  await pdb.q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,'enviado',$3) ON CONFLICT (negocio_id, canal, paso) DO UPDATE SET detalle=EXCLUDED.detalle, creado=now()`,
    [n.id, `52${SEBASTIAN}`, JSON.stringify({ carrusel: 'muestra', tarjetas: tarjetas.map((t) => t.dia), mensaje: texto, codigo, ycloud_id: r?.id || null, enviado: en, entrega: 'muestra' })]);
  await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,'plantilla',$2,$3) ON CONFLICT DO NOTHING`, [n.id, texto, r?.id || null]);
  await pdb.actualizar(n.id, { wa_carrusel: tarjetas.map((t) => t.dia), wa_texto: texto, revision_estado: 'whatsapp_enviado', estado: 'contactado' });
  console.log(`[muestra] salió al celular que termina en ${SEBASTIAN.slice(-4)}: ${r?.id || 'sin id'}`);
  return { ok: true, id: r?.id || null };
}
/** Pregunta en YCloud si ya le llegó. Solo lee. */
export async function comoVa({ estado = null } = {}) {
  const e = await estadoEnvio();
  if (!e?.id || ['delivered', 'read', 'failed'].includes(e.estado)) return e;
  estado ||= (await import('./sin_whatsapp.js')).estadoMensaje;
  const s = String((await estado(e.id).catch(() => null))?.status || '').toLowerCase();
  if (s && s !== e.estado) { e.estado = s; await pdb.q('UPDATE prospeccion.config SET valor=$2, actualizado=now() WHERE clave=$1', [CLAVE_ENVIO, JSON.stringify(e)]); console.log(`[muestra] ${s}`); }
  return e;
}

/* ---------------- Cómo se ve, para la cuenta general: websites.timewins.ai/negocios/muestra ---------------- */

const DICE = { delivered: 'WhatsApp confirma que ya llegó.', read: 'Ya la abrió.', failed: 'WhatsApp no la entregó.', saliendo: 'Está saliendo.' };
export const vistaCelular = ({ texto, tarjetas }) => `<style>.cel{max-width:430px;background:#EFE7DD;border:1px solid #DEE0E3;border-radius:22px;padding:18px 0 22px;margin:18px 0;font-family:system-ui,Arial,sans-serif;color:#111;overflow:hidden}.cel .m{background:#fff;border-radius:0 12px 12px 12px;margin:0 60px 8px 12px;padding:9px 11px;font-size:15.5px;line-height:1.38}
.cel .fila{display:flex;gap:8px;overflow-x:auto;padding:0 12px 6px;scroll-snap-type:x proximity}.cel .tj{flex:0 0 270px;scroll-snap-align:start;background:#fff;border-radius:12px;overflow:hidden;display:flex;flex-direction:column}.cel .im{height:141px;overflow:hidden;position:relative;background:#ddd}.cel iframe{position:absolute;top:0;left:0;width:1200px;height:628px;border:0;transform:scale(.225);transform-origin:0 0;pointer-events:none}
.cel .tj p{padding:9px 11px 11px;margin:0;font-size:14.5px;line-height:1.35;flex:1}.cel .tj a{display:block;border-top:1px solid #E4E6E8;padding:11px 6px;text-align:center;color:#0B7A5E;text-decoration:none;font-size:15px;font-weight:500}</style>
<div class="cel" id="cel"><div class="m">${esc(texto)}</div><div class="fila">${tarjetas.map((t) => `<div class="tj"><div class="im"><iframe src="${esc(t.tarjeta)}" scrolling="no" tabindex="-1" title="Tarjeta de la publicación ${t.dia}"></iframe></div><p>${esc(t.texto)}</p><a href="${esc(t.liga)}" target="_blank" rel="noopener">↗ ${BOTONES[0]}</a><a href="${esc(t.paginas)}" target="_blank" rel="noopener">↗ ${BOTONES[1]}</a></div>`).join('')}</div></div>`;

export function registrarMuestra(app, operador, { mismoSitio = null } = {}) {
  const sin = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
  const solo = async (c) => { const { res, cuenta } = await operador(c); return res ? { res } : cuenta?.operador === 'general' ? {} : { res: c.text('No encontrado', 404) }; };
  const pinta = async (c, aviso = '') => {
    const { paginaSuelta } = await import('./negocios_pagina.js'), n = await prepararMuestra(), a = await armar(n).catch((e) => { console.error('[muestra]', e.message); return null; }), v = await ventana(), e = await comoVa();
    const hora = (d) => new Date(d).toLocaleString('es-MX', { timeZone: 'America/Merida', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
    if (!a) return c.html(paginaSuelta('Muestra del primer mensaje', '<h1>Muestra del primer mensaje</h1><p>El negocio de prueba no tiene a la vista sus 30 publicaciones, así que la muestra no se puede armar.</p>'), 200, sin);
    return c.html(paginaSuelta('Muestra del primer mensaje', `<h1>Muestra del primer mensaje</h1><p>Así le llegaría a un negocio. Es una copia de Mare Que Burger: no se le manda nada a ningún negocio ni a Meta.</p>${aviso ? `<p role="status"><b>${esc(aviso)}</b></p>` : ''}
${vistaCelular(a)}
<p>En la muestra por WhatsApp cada tarjeta trae solo "${BOTONES[0]}": Meta permite el segundo botón cuando apruebe la plantilla.</p>
${e ? `<p><b>Se mandó el ${esc(hora(e.en))} al celular que termina en ${SEBASTIAN.slice(-4)}.</b> ${esc(DICE[e.estado] || 'WhatsApp todavía no confirma que llegó.')}</p>` : v.abierta ? `<p>Se manda una sola vez, al celular que termina en ${SEBASTIAN.slice(-4)}. Se puede hasta el ${esc(hora(v.hasta))}.</p><form method="post" action="/negocios/muestra"><button class="b1">Mandar la muestra a ese WhatsApp</button></form>` : `<p>Para mandarla, primero hay que escribirle a Intiviso por WhatsApp desde el celular que termina en ${SEBASTIAN.slice(-4)}.</p>`}`), 200, sin);
  };
  app.get('/negocios/muestra', async (c) => (await solo(c)).res || pinta(c));
  app.post('/negocios/muestra', async (c) => {
    const { res } = await solo(c);
    if (res) return res;
    if (!(await (mismoSitio || (await import('../cuentas/salir.js')).mismoSitio)(c))) return c.text('Solicitud no válida.', 403);
    const r = await enviarMuestra();
    return r.ok ? c.redirect('/negocios/muestra', 303) : pinta(c, r.motivo);
  });
}
