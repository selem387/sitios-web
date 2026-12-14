// Logo en el encabezado de las propuestas de un prospecto (13-dic-2026, Sebastián: Jessica mandó el logo de Café La
// Habana en el chat de revisión y la asistente le pidió copiar el HTML de la propuesta 6). La asistente ya no pide HTML:
// guarda la imagen y la pone en la barra de arriba de cada propuesta visible. Primero lo intenta con código (cambia el
// logo que ya hay, o el nombre del negocio en la barra); si la plantilla no deja, le pide la edición a Claude con la
// etiqueta exacta; al final revisa con una captura de la barra que el logo se vea.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { DIR_PROPUESTAS } from '../generador/propuestas_html.js';
import * as pdb from './db.js';
import { letraDe, ocultas } from './rutas.js';
import { DOMINIOS } from './correos.js';
import { ponerLogoEnHtml as ponerEnBarra } from '../generador/logo_barra.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

export const MARCA_LOGO = 'data-logo-operadora';
export function etiquetaLogo(url, nombre) {
  return `<img class="logo" ${MARCA_LOGO}="1" src="${esc(url)}" alt="${esc(nombre)}" style="height:56px;width:auto;max-width:200px;max-height:56px;object-fit:contain;display:inline-block;vertical-align:middle;filter:none">`;
}

/** Dónde empieza la barra de arriba: <header>, <nav> o un elemento con clase barra/nav/top/header. */
export function zonaBarra(html) {
  const body = html.search(/<body\b/i);
  const desde = body >= 0 ? body : 0;
  const re = /<(header|nav)\b[^>]*>|<[a-z]+\b[^>]*class="[^"]*\b(barra|navbar|nav|topbar|top|header|encabezado|cabecera)\b[^"]*"[^>]*>/gi;
  re.lastIndex = desde;
  const m = re.exec(html);
  if (!m) return null;
  // Hasta donde cierra ese elemento (contando los del mismo tipo que se abren dentro), para no confundir la barra con
  // lo que viene después.
  const nombre = (m[0].match(/^<([a-z0-9]+)/i) || [])[1].toLowerCase();
  const t = new RegExp(`<(/?)${nombre}\\b[^>]*>`, 'gi');
  t.lastIndex = m.index + m[0].length;
  let prof = 1, x;
  while ((x = t.exec(html))) { prof += x[1] ? -1 : 1; if (!prof) return { inicio: m.index, fin: x.index + x[0].length }; }
  return { inicio: m.index, fin: Math.min(html.length, m.index + 4000) };
}

/**
 * Pone el logo en la barra con código. → { html, como } o null si la plantilla no deja hacerlo sin ver el HTML.
 * Orden: el logo que ya pusimos antes → un <img class="logo…"> en la barra → <span class="nombre"> → el nombre del
 * negocio escrito como texto en la barra.
 */
const srcDe = (t) => (String(t).match(/\bsrc="([^"]*)"/i) || [])[1] || '';
const archivoDe = (u) => String(u || '').split('?')[0].split('/').pop();

/**
 * Logos puestos antes en una página: los que pusimos nosotros (marca), los de alt="logo" y, de los archivos del chat,
 * solo los que dicen ser logo (clase, alt o id) o son un logo anterior conocido (`logosPrevios`).
 * 14-dic-2026 (Café La Habana): antes contaba como "logo anterior" CUALQUIER imagen de /chat/archivos/, y ahí viven
 * también las fotos del negocio (Google Maps y redes): al poner el logo, todas las fotos de las propuestas 3, 6 y 7 se
 * cambiaron por el logo. Las fotos del negocio (`fotos`) nunca cuentan como logo.
 */
export function logosPreviosEn(html, { logosPrevios = [], fotos = [] } = {}) {
  const conocidos = new Set([...logosPrevios].filter(Boolean).map(archivoDe));
  const protegidas = new Set([...fotos].filter(Boolean).map(archivoDe));
  const esFoto = (t) => protegidas.has(archivoDe(srcDe(t)));
  const marcados = html.match(new RegExp(`<img\\b[^>]*${MARCA_LOGO}="1"[^>]*>`, 'g')) || [];
  const delChat = (html.match(/<img\b[^>]*src="[^"]*\/chat\/archivos\/[^"]*"[^>]*>/g) || [])
    .filter((t) => !esFoto(t) && (/\b(class|alt|id)="[^"]*\blogo/i.test(t) || conocidos.has(archivoDe(srcDe(t)))));
  const alt = (html.match(/<img\b[^>]*alt="logo"[^>]*>/gi) || []).filter((t) => !esFoto(t));
  return [...new Set([...marcados, ...delChat, ...alt])];
}

/** Imágenes distintas de una página (por archivo), sin contar `excepto`. */
export function imagenesDe(html, excepto = '') {
  const fuera = archivoDe(excepto);
  return new Set([...String(html).matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)].map((m) => archivoDe(m[1])).filter((f) => f && f !== fuera));
}

export function ponerLogoEnHtml(html0, url, nombre, { logosPrevios = [], fotos = [] } = {}) {
  const tag = etiquetaLogo(url, nombre);
  // Logos puestos antes (por nosotros o subidos por el chat en una edición): se cambian por el nuevo donde estén. Si
  // ninguno quedó en la barra de arriba, se pone también ahí (13-dic: en la 6 y la 7 la edición anterior los dejó abajo).
  const previos = logosPreviosEn(html0, { logosPrevios, fotos });
  let html = html0;
  for (const t of previos) html = html.split(t).join(tag);
  const z = zonaBarra(html);
  const enBarra = z && html.slice(z.inicio, z.fin).includes(MARCA_LOGO);
  if (previos.length && (enBarra || !z)) return { html, como: 'cambio del logo que ya estaba' };
  if (!z) return null;
  const zona = html.slice(z.inicio, z.fin);
  const cambia = (re, como) => {
    const m = zona.match(re);
    if (!m) return null;
    const i = z.inicio + m.index;
    return { html: html.slice(0, i) + tag + html.slice(i + m[0].length), como };
  };
  const r = cambia(/<img\b[^>]*class="[^"]*\blogo(-chico|-barra)?\b[^"]*"[^>]*>/i, 'cambio del logo de la barra')
    || cambia(/<span class="nombre">[\s\S]*?<\/span>/i, 'nombre de la barra cambiado por el logo')
    || (() => {
      // El nombre como texto (con o sin acentos, mayúsculas, o partido en etiquetas como <b>).
      const objetivo = norm(nombre);
      const re = /<(a|span|div|strong|b|p|h1|h2|h3)\b[^>]*>((?:[^<]|<(?:b|strong|em|i|span|br)\b[^>]*>|<\/(?:b|strong|em|i|span)>){1,200}?)<\/\1>/gi;
      let m;
      while ((m = re.exec(zona))) {
        if (norm(m[2].replace(/<[^>]+>/g, ' ')) === objetivo) {
          const abre = m[0].slice(0, m[0].indexOf('>') + 1);
          const i = z.inicio + m.index;
          return { html: html.slice(0, i) + `${abre}${tag}</${m[1]}>` + html.slice(i + m[0].length), como: 'nombre de la barra cambiado por el logo' };
        }
      }
      return null;
    })();
  return r ? { html: r.html, como: previos.length ? `${r.como} (y cambio del que ya estaba)` : r.como } : null;
}

export const pedidoLogo = (url, nombre) => `Pon el logo del negocio en el encabezado (la barra de arriba de la página). Usa EXACTAMENTE esta etiqueta, sin cambiarle nada: ${etiquetaLogo(url, nombre)}
Ponla donde ahora está el nombre del negocio en esa barra, reemplazando ese nombre como sea que esté escrito (mayúsculas, acentos o partido en varias etiquetas). Si ya hay un logo en la barra, cámbialo por esta etiqueta. Si en la barra no hay nombre ni logo, ponla al inicio de la barra. No cambies nada más.`;

/** Revisa con una captura de la parte de arriba que el logo se vea bien en la barra. → { ok, nota } (ok null si no se pudo revisar). */
export async function revisarLogo(url, { captura = null, pedir = null } = {}) {
  const cap = captura || (await import('../generador/revision_visual.js')).captura;
  const pj = pedir || (await import('../entrevista/claude.js')).pedirJSON;
  const [pc, cel] = await Promise.all([cap(url, { ancho: 1366 }), cap(url, { ancho: 390 })]);
  if (!pc && !cel) return { ok: null, nota: 'no se pudo capturar' };
  const contenido = [{ type: 'text', text: 'Capturas de la primera pantalla de una página web (computadora y celular). ¿Se ve el logo del negocio (un sello circular de "Café La Habana" o el logo que corresponda) en la barra de arriba, completo, sin cortar, de buen tamaño y legible? Si no, di qué falla en una frase.' }];
  for (const [v, u] of [['computadora', pc], ['celular', cel]]) if (u) contenido.push({ type: 'text', text: v }, { type: 'image', source: { type: 'url', url: u } });
  const r = await pj({ system: 'Revisas capturas de páginas web. Contesta solo lo que se pregunta.', contenido, schema: { type: 'object', properties: { se_ve: { type: 'boolean' }, nota: { type: 'string' } }, required: ['se_ve'] }, max_tokens: 400, timeoutMs: 90000 }).catch(() => null);
  return r?.data ? { ok: Boolean(r.data.se_ve), nota: r.data.nota || '', capturas: { pc, cel } } : { ok: null, nota: 'no se pudo revisar', capturas: { pc, cel } };
}

/**
 * Pone el logo en las propuestas visibles (o en `numeros`) de un negocio. `editar` = editarHtml del agente (respaldo con
 * Claude). Guarda la liga del logo en el negocio. → { ok, resultados: [{numero, ok, como, motivo, revision}] }
 */
export async function ponerLogo(n, url, { numeros = null, editar, revisar = true, revisarFn = revisarLogo, dir = DIR_PROPUESTAS, fotos = null, logosPrevios = [] } = {}) {
  if (!/^https?:\/\//.test(String(url || ''))) return { ok: false, motivo: 'Falta la imagen del logo.' };
  const total = (n.opciones || []).length;
  const oc = ocultas(n);
  const lista = (numeros?.length ? numeros.map(Number) : Array.from({ length: total }, (_, k) => k + 1).filter((i) => !oc.has(i))).filter((i) => i >= 1 && i <= total);
  const dom = DOMINIOS()[0];
  // Fotos del negocio: nunca se cambian por el logo.
  if (!fotos) fotos = await fotosDelNegocio(n).catch(() => []);
  const resultados = [];
  for (const i of lista) {
    const archivo = path.join(dir, n.token, `${letraDe(n, i)}.html`);
    let html;
    try { html = await fs.readFile(archivo, 'utf8'); } catch { resultados.push({ numero: i, ok: false, motivo: 'no encontré el archivo' }); continue; }
    // Si la plantilla no deja con las reglas de arriba, la marca de la barra de cualquier plantilla (sin IA) antes de editar con Claude.
    const r0 = ponerLogoEnHtml(html, url, n.nombre, { logosPrevios: [n.logo_url, ...logosPrevios], fotos }) || (() => {
      const b = /^https:\/\//.test(url) ? ponerEnBarra(html, { url, nombre: n.nombre, reemplazar: true }) : null;
      return b?.ok && b.html !== html ? { html: b.html.replace(/<img class="logo logo-cliente"/g, `<img class="logo logo-cliente" ${MARCA_LOGO}="1"`), como: 'logo en la marca de la barra' } : null;
    })();
    // Candado (14-dic-2026, Café La Habana): poner el logo cambia como mucho una o dos imágenes. Si desaparecen más, algo
    // salió mal y no se guarda.
    const perdidas = r0 ? [...imagenesDe(html, url)].filter((f) => !imagenesDe(r0.html, url).has(f)) : [];
    const r = perdidas.length > 2 ? null : r0;
    if (r0 && !r) console.error(`[logo] ${n.folio} propuesta ${i}: no lo guardo, se perderían ${perdidas.length} imágenes`);
    let ok = false, como = '', motivo = '';
    if (r) {
      await fs.access(`${archivo}.orig`).catch(() => fs.writeFile(`${archivo}.orig`, html));
      await fs.writeFile(archivo, r.html);
      ok = true; como = r.como;
    } else if (editar) {
      const e = await editar(archivo, pedidoLogo(url, n.nombre)).catch((err) => ({ ok: false, motivo: err.message }));
      ok = Boolean(e.ok) && (await fs.readFile(archivo, 'utf8')).includes(MARCA_LOGO);
      como = ok ? 'puesto por edición' : ''; motivo = ok ? '' : (e.motivo || 'la edición no dejó el logo');
    } else motivo = 'no encontré la barra';
    const liga = `https://${dom}/p/${n.folio}/${i}`;
    let revision = ok && revisar ? await revisarFn(`${liga}?vista=1`).catch(() => ({ ok: null })) : null;
    // La captura dice que no se ve en la barra: una edición con lo que vio la revisión y se revisa otra vez.
    if (revision?.ok === false && editar) {
      const e = await editar(archivo, `${pedidoLogo(url, n.nombre)}\nLa revisión con captura dijo: ${revision.nota || 'no se ve en la barra de arriba'}. Si en la barra de arriba (en computadora y en celular) no está esta etiqueta, ponla ahí, en lugar del nombre del negocio.`).catch((err) => ({ ok: false, motivo: err.message }));
      if (e.ok) { como += ' + edición'; revision = await revisarFn(`${liga}?vista=1`).catch(() => ({ ok: null })); }
    }
    resultados.push({ numero: i, ok, como, motivo, liga, revision });
  }
  if (resultados.some((x) => x.ok) && pdb.activo()) {
    await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS logo_url text`).catch(() => {});
    await pdb.actualizar(n.id, { logo_url: url }).catch(() => {});
  }
  return { ok: resultados.some((x) => x.ok), resultados };
}

/**
 * Devuelve las fotos que la herramienta del logo cambió por el logo (14-dic-2026, Café La Habana). Recorre la página
 * actual y, en cada logo puesto por nosotros, busca en el respaldo `.orig` el mismo texto que lo precede seguido de una
 * foto del negocio: si lo encuentra una sola vez, pone esa foto; si no (el logo de la barra, o texto que cambió), deja
 * el logo. Así se conservan las ediciones de la operadora. → { html, restauradas }
 */
export function restaurarFotos(actual, orig, { fotos = [] } = {}) {
  const protegidas = new Set(fotos.filter(Boolean).map(archivoDe));
  const re = new RegExp(`<img\\b[^>]*${MARCA_LOGO}="1"[^>]*>`, 'g');
  let salida = '', desde = 0, restauradas = 0, finLogo = 0; // finLogo: dónde termina el último logo que se quedó
  for (let m; (m = re.exec(actual));) {
    salida += actual.slice(desde, m.index);
    desde = m.index + m[0].length;
    let puesta = null;
    for (const largo of [160, 80, 40, 24, 14]) {
      const ctx = salida.slice(Math.max(finLogo, salida.length - largo));
      if (ctx.length < 12) break;
      const hallados = [];
      for (let i = orig.indexOf(ctx); i >= 0 && hallados.length < 2; i = orig.indexOf(ctx, i + 1)) {
        const resto = orig.slice(i + ctx.length);
        const img = (resto.match(/^<img\b[^>]*>/i) || [])[0];
        if (img && protegidas.has(archivoDe(srcDe(img)))) hallados.push(img);
      }
      if (hallados.length === 1) { puesta = hallados[0]; break; }
      if (hallados.length > 1) break;
    }
    if (puesta) restauradas++;
    salida += puesta || m[0];
    if (!puesta) finLogo = salida.length;
  }
  return { html: salida + actual.slice(desde), restauradas };
}

/** URLs de las fotos del negocio (assets de su entrevista, con sus recortes y versiones sin fondo), sin los logos. */
export async function fotosDelNegocio(n) {
  if (!n?.entrevista_id) return [];
  const edb = await import('../entrevista/db.js');
  const assets = await edb.assetsDe(n.entrevista_id);
  return assets.filter((a) => a.tipo !== 'logo' && a.analisis?.tipo !== 'logo')
    .flatMap((a) => [a.url, a.analisis?.contenido?.url, a.analisis?.sin_fondo?.url, ...(a.analisis?.productos || []).map((p) => p.url)]).filter(Boolean);
}

/** Logo de Café La Habana (recorte del que mandó Jessica) copiado a los archivos públicos del chat. → liga https. */
export async function logoGuardado(folio) {
  const origen = new URL(`./logos/${folio}.png`, import.meta.url);
  const nombre = `logo-${folio}.png`;
  const dir = path.join(config.dataDir, 'chat');
  await fs.mkdir(dir, { recursive: true });
  await fs.copyFile(origen, path.join(dir, nombre));
  return `${config.publicUrl}/chat/archivos/${nombre}`;
}

/** Resumen de lo que tenemos de sus redes (de la ficha de Google y la búsqueda de redes del prospecto). */
export function resumenRedes(n) {
  const ig = n.redes?.instagram && typeof n.redes.instagram === 'object' ? n.redes.instagram : null;
  const fb = n.redes?.facebook && typeof n.redes.facebook === 'object' ? n.redes.facebook : null;
  const pubs = (ig?.ultimas || []).filter((p) => p && (p.img || p.texto || p.caption));
  return { ig: ig ? { usuario: ig.usuario || null, foto: Boolean(ig.foto), seguidores: ig.seguidores ?? null, publicaciones: pubs.length } : null,
    fb: fb ? { url: fb.url || null, foto: Boolean(fb.foto), seguidores: fb.seguidores ?? null } : null, pubs };
}

/**
 * Entradas de blog a partir de sus publicaciones de Instagram (texto e imagen). El prospecto todavía no tiene sitio en
 * vivo, así que quedan en negocios.blog_pendiente y pasan a su blog cuando compre. → número de entradas.
 */
export async function blogDeRedes(n, { pedir = null } = {}) {
  const { pubs } = resumenRedes(n);
  if (!pubs.length) return 0;
  const pj = pedir || (await import('../entrevista/claude.js')).pedirJSON;
  const contenido = [{ type: 'text', text: `Negocio: ${n.nombre} (${n.tipo || 'negocio local'}${n.direccion ? `, ${n.direccion}` : ''}). Estas son sus publicaciones recientes de Instagram. Escribe una entrada de blog corta por cada publicación que tenga algo que contar (un platillo, una promoción, un evento, una novedad); salta las que no digan nada. En español de México, en voz del negocio, sin inventar precios, fechas ni datos que no estén en la publicación.` }];
  pubs.slice(0, 8).forEach((p, k) => {
    contenido.push({ type: 'text', text: `Publicación ${k + 1}: ${String(p.texto || p.caption || '(sin texto)').slice(0, 1200)}` });
    if (/^https:\/\//.test(String(p.img || ''))) contenido.push({ type: 'image', source: { type: 'url', url: p.img } });
  });
  const r = await pj({ system: 'Escribes entradas de blog cortas para negocios locales a partir de lo que publican en redes.', contenido,
    schema: { type: 'object', properties: { entradas: { type: 'array', items: { type: 'object', properties: { publicacion: { type: 'integer' }, titulo: { type: 'string' }, texto: { type: 'string' }, tipo: { type: 'string', enum: ['producto', 'promocion', 'evento', 'novedad'] } }, required: ['publicacion', 'titulo', 'texto'] } } }, required: ['entradas'] },
    max_tokens: 4000, timeoutMs: 180000 });
  const entradas = (r?.data?.entradas || []).map((x) => { const p = pubs[x.publicacion - 1] || {}; return { titulo: x.titulo, texto: x.texto, tipo: x.tipo || 'novedad', imagen: p.img || null, permalink: p.url || p.permalink || null, fuente: 'instagram' }; });
  await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS blog_pendiente jsonb`).catch(() => {});
  if (entradas.length) await pdb.actualizar(n.id, { blog_pendiente: entradas });
  return entradas.length;
}

// Café La Habana (13-dic-2026, Sebastián): Jessica mandó su logo en el chat y no entró. Una sola vez: pone el logo en sus
// propuestas visibles, revisa con captura, arma el blog de sus redes si hay publicaciones, y le reenvía la propuesta a
// Jessica por Telegram y por correo (Sebastián: "envíale automáticamente el Telegram y el correo a Jessica"). Al
// negocio no le llega nada.
export const LOGO_WYKCZB = { clave: 'logo_wykczb_reenvio_13dic', folio: 'wykczb' };
export async function logoWykczbUnaVez({ editar = null } = {}) {
  if (!pdb.activo()) return;
  await pdb.migrar();
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [LOGO_WYKCZB.clave])).rows.length) return;
  const n = await pdb.porFolio(LOGO_WYKCZB.folio);
  if (!n) { console.log(`[logo] ${LOGO_WYKCZB.folio}: no encontré el negocio`); return; }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [LOGO_WYKCZB.clave, new Date().toISOString()]);
  const red = resumenRedes(n);
  console.log(`[logo] ${n.folio} redes: ig=${red.ig ? `${red.ig.usuario} foto=${red.ig.foto} pubs=${red.ig.publicaciones}` : 'no'} fb=${red.fb ? `${red.fb.url} foto=${red.fb.foto}` : 'no'}`);
  const url = await logoGuardado(n.folio);
  const ed = editar || (await import('./agente_operadora.js')).editarHtml;
  const r = await ponerLogo(n, url, { editar: ed });
  for (const x of r.resultados || []) console.log(`[logo] ${n.folio} propuesta ${x.numero}: ${x.ok ? `ok (${x.como})` : `no (${x.motivo})`} captura=${x.revision?.ok ?? '-'}${x.revision?.nota ? ` ${x.revision.nota}` : ''}${x.revision?.capturas?.pc ? ` ${x.revision.capturas.pc}` : ''}`);
  let blog = 0;
  try { blog = await blogDeRedes(n); } catch (err) { console.log(`[logo] ${n.folio} blog error ${err.message}`); }
  console.log(`[logo] ${n.folio} blog: ${blog} entradas pendientes`);
  const puestas = (r.resultados || []).filter((x) => x.ok).map((x) => x.numero);
  if (!puestas.length) { console.log(`[logo] ${n.folio}: no quedó en ninguna, no reenvío`); return; }
  const nota = `Ya quedó el logo de ${n.nombre} en el encabezado de las propuestas ${puestas.join(', ')}. Desde ahora, si mandas una imagen en el chat o aquí y pides ponerla como logo, la asistente lo hace sola en todas.`;
  const n2 = await pdb.porId(n.id);
  try {
    const { enviarRevisionTg } = await import('./telegram_revision.js');
    const { usuarioDe } = await import('./construir.js');
    const liga = `${String(process.env.PROSPECCION_CHAT_URL || 'https://websites.timewins.ai/chat').replace(/\/$/, '')}?c=${encodeURIComponent(usuarioDe(n2.folio))}`;
    const t = await enviarRevisionTg(n2, { liga, nota });
    console.log(`[logo] ${n.folio} reenvío telegram: ${t.enviados} chats${t.motivo ? `, ${t.motivo}` : ''}`);
  } catch (err) { console.log(`[logo] ${n.folio} telegram error ${err.message}`); }
  try {
    const { reenviarCorreoRevision } = await import('./operadora.js');
    const c = await reenviarCorreoRevision(n2, nota);
    console.log(`[logo] ${n.folio} reenvío correo a ${c.correo}`);
  } catch (err) { console.log(`[logo] ${n.folio} correo error ${err.message}`); }
}

// Segunda pasada (13-dic-2026): en la 6 y la 7 la captura no vio el logo en la barra porque una edición anterior lo
// había dejado más abajo. Vuelve a ponerlo en la barra de las visibles, revisa con captura y le avisa a Jessica.
export const LOGO_WYKCZB_2 = { clave: 'logo_wykczb_barra_13dic_v2', folio: 'wykczb' };
export async function logoWykczbBarraUnaVez() {
  if (!pdb.activo()) return;
  await pdb.migrar();
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [LOGO_WYKCZB_2.clave])).rows.length) return;
  const n = await pdb.porFolio(LOGO_WYKCZB_2.folio);
  if (!n) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [LOGO_WYKCZB_2.clave, new Date().toISOString()]);
  const url = await logoGuardado(n.folio);
  const { editarHtml } = await import('./agente_operadora.js');
  const r = await ponerLogo(n, url, { editar: editarHtml });
  for (const x of r.resultados || []) console.log(`[logo2] ${n.folio} propuesta ${x.numero}: ${x.ok ? `ok (${x.como})` : `no (${x.motivo})`} captura=${x.revision?.ok ?? '-'}${x.revision?.nota ? ` ${x.revision.nota}` : ''}`);
  const bien = (r.resultados || []).filter((x) => x.ok && x.revision?.ok !== false).map((x) => x.numero);
  const mal = (r.resultados || []).filter((x) => !(x.ok && x.revision?.ok !== false)).map((x) => x.numero);
  if (!bien.length) { console.log(`[logo2] ${n.folio}: la captura no lo vio en ninguna, no aviso`); return; }
  const nota = `Corrección: en el mensaje anterior te dije que el logo ya estaba arriba en todas, pero en algunas había quedado más abajo. Ya lo revisé con captura: está en la barra de arriba de ${bien.length > 1 ? `las propuestas ${bien.join(', ')}` : `la propuesta ${bien[0]}`}.${mal.length ? ` En ${mal.length > 1 ? `las ${mal.join(', ')}` : `la ${mal[0]}`} todavía no se ve bien; pídeselo a la asistente con la imagen y se lo vuelvo a poner.` : ''}`;
  const n2 = await pdb.porId(n.id);
  try {
    const { enviarRevisionTg } = await import('./telegram_revision.js');
    const { usuarioDe } = await import('./construir.js');
    const liga = `${String(process.env.PROSPECCION_CHAT_URL || 'https://websites.timewins.ai/chat').replace(/\/$/, '')}?c=${encodeURIComponent(usuarioDe(n2.folio))}`;
    const t = await enviarRevisionTg(n2, { liga, nota });
    console.log(`[logo2] ${n.folio} reenvío telegram: ${t.enviados} chats${t.motivo ? `, ${t.motivo}` : ''}`);
  } catch (err) { console.log(`[logo2] ${n.folio} telegram error ${err.message}`); }
  try {
    const { reenviarCorreoRevision } = await import('./operadora.js');
    const c = await reenviarCorreoRevision(n2, nota);
    console.log(`[logo2] ${n.folio} reenvío correo a ${c.correo}`);
  } catch (err) { console.log(`[logo2] ${n.folio} correo error ${err.message}`); }
}
