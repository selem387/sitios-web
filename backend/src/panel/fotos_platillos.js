// Foto de cada platillo del menú del panel, con las fotos que ya tiene la página (21-dic-2026, Sebastián: "¿Le pongo a
// cada platillo la foto que le corresponde, de las que ya tiene su página, y la dejo guardada en su panel? ... si").
// 1) diagnostico(): deja en el registro los platillos (con o sin foto) y las fotos que el panel deja elegir, para decidir
//    a mano qué foto le toca a cada uno (nada se adivina).
// 2) asignarFotos(): pone las fotos decididas, solo a platillos sin foto, sin repetir ninguna foto y solo con fotos que el
//    panel ofrece; se guarda igual que cuando el dueño lo hace en su panel (guardarSeccion: historial en panel_cambios).
import fs from 'node:fs/promises';
import path from 'node:path';
import * as db from '../entrevista/db.js';
import { config } from '../config.js';

const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

async function cargar(dominio) {
  const sv = (await db.q(`SELECT * FROM sitios_vivos WHERE dominio=$1`, [dominio])).rows[0];
  if (!sv) return null;
  const e = await db.obtener(sv.entrevista_id);
  const { procesarMateriales } = await import('../generador/materiales.js');
  const mat = await procesarMateriales(e.id, e.brief || {}, { aceptarLoQueHay: true });
  const { fotosElegibles } = await import('./index.js');
  const S = await import('./sitios.js');
  const k = S.contenidoActual(e, sv, mat);
  return { sv, e, mat, fotos: fotosElegibles(mat), menu: k.menu, S };
}

/** Lo que hay: platillos del menú (sección, nombre, si tiene foto) y fotos elegibles (url, nombre, descripción). */
export async function diagnostico(dominio) {
  const d = await cargar(dominio);
  if (!d) return null;
  const items = [];
  for (const s of d.menu?.secciones || []) for (const i of s.items || []) items.push({ seccion: s.seccion, nombre: i.nombre, precio: i.precio || '', foto: i.foto?.url || null, destacado: !!i.destacado });
  const alt = new Map();
  for (const f of [...(d.mat?.fotos || []), d.mat?.hero, ...(d.mat?.local || []), ...(d.mat?.trabajos || []), ...(d.mat?.promociones || [])]) if (f?.url && !alt.has(f.url)) alt.set(f.url, f.alt || '');
  return { sitio: d.sv.id, items, fotos: d.fotos.map((f) => ({ url: f.url, nombre: f.nombre || '', alt: String(alt.get(f.url) || '').slice(0, 160), recorte: !!f.recorte })) };
}

/**
 * Menú nuevo con las fotos decididas. asignaciones: [{seccion, nombre, url}]. Solo platillos SIN foto y solo fotos
 * elegibles. Una foto que hoy está suelta en "Lo más pedido" (sin platillo de la carta) se MUEVE al platillo que es: el
 * platillo se queda con su foto, su lugar en "Lo más pedido" y su destacado, y la entrada suelta se quita. Una foto que ya
 * tiene otro platillo de la carta no se repite. → { menu, puestas, omitidas }
 */
export function asignarFotos(menu, fotos, asignaciones) {
  const porUrl = new Map(fotos.map((f) => [f.url, f]));
  const nuevo = { ...menu, secciones: (menu?.secciones || []).map((s) => ({ ...s, items: (s.items || []).map((i) => ({ ...i })) })) };
  const suelta = (s) => !!s.solo_destacados || s.seccion === 'Solo en "Lo más pedido"';
  const duenoDe = (url) => { for (const s of nuevo.secciones) for (const i of s.items) if (i.foto?.url === url) return { s, i }; return null; };
  const puestas = [], omitidas = [];
  for (const a of asignaciones) {
    const f = porUrl.get(a.url);
    const s = nuevo.secciones.find((x) => !suelta(x) && norm(x.seccion) === norm(a.seccion));
    const i = s?.items.find((x) => norm(x.nombre) === norm(a.nombre));
    const d = f ? duenoDe(a.url) : null;
    const motivo = !f ? 'foto no elegible' : !i ? 'platillo no encontrado' : i.foto?.url ? 'ya tenía foto' : d && !suelta(d.s) ? 'foto ya usada' : null;
    if (motivo) { omitidas.push({ ...a, motivo }); continue; }
    if (d) {
      i.foto = { ...d.i.foto };
      if (d.i.destacado) i.destacado = true;
      if (Number.isFinite(d.i.orden)) i.orden = d.i.orden;
      d.s.items = d.s.items.filter((x) => x !== d.i);
    } else i.foto = { url: f.url, img: f.img || f.url, ancho: f.ancho || null, alto: f.alto || null, recortado: !!f.recortado, ...(f.recorte ? { recorte: true } : {}) };
    puestas.push({ seccion: s.seccion, nombre: i.nombre, url: f.url, movida: !!d });
  }
  nuevo.secciones = nuevo.secciones.filter((x) => x.items.length);
  return { menu: nuevo, puestas, omitidas };
}

/** Menú con la foto quitada a los platillos indicados ([{seccion, nombre}]); la foto vuelve a quedar libre. */
export function quitarFotos(menu, quitar) {
  if (!quitar.length) return menu;
  return { ...menu, secciones: (menu?.secciones || []).map((s) => ({ ...s, items: (s.items || []).map((i) => (quitar.some((x) => norm(x.seccion) === norm(s.seccion) && norm(x.nombre) === norm(i.nombre)) ? { ...i, foto: null } : i)) })) };
}

/** Pone y guarda las fotos decididas (como el panel). → { puestas, omitidas } */
export async function aplicar(dominio, asignaciones, { quitar = [] } = {}) {
  const d = await cargar(dominio);
  if (!d) throw new Error(`no existe el sitio ${dominio}`);
  const r = asignarFotos(quitarFotos(d.menu, quitar), d.fotos, asignaciones);
  if (r.puestas.length) await d.S.guardarSeccion(d.sv, 'menu', r.menu);
  await db.evento(d.e.id, 'fotos_platillos', { puestas: r.puestas.length, omitidas: r.omitidas }).catch(() => {});
  return { puestas: r.puestas, omitidas: r.omitidas };
}

/** Una sola vez por clave (marca en DATA_DIR). */
export async function unaVez(clave, f) {
  const marca = path.join(config.dataDir || process.env.DATA_DIR || '/data', `.una_vez_${clave}`);
  try { await fs.access(marca); return null; } catch { /* no se ha hecho */ }
  const r = await f();
  await fs.writeFile(marca, new Date().toISOString()).catch(() => {});
  return r;
}

/** Diagnóstico de La Trankera en el registro, una línea por platillo y por foto (se lee con los logs del servicio). */
export async function diagnosticoTrankeraUnaVez() {
  return unaVez('diag_fotos_platillos_trankera_v1', async () => {
    const d = await diagnostico('latrankera.com.mx');
    if (!d) { console.log('[fotos platillos] sin sitio latrankera.com.mx'); return null; }
    console.log(`[fotos platillos] ${d.items.length} platillos, ${d.fotos.length} fotos elegibles`);
    d.items.forEach((i, n) => console.log(`[fotos platillos] item ${n} | ${i.seccion} | ${i.nombre} | ${i.precio} | ${i.foto || '-'}${i.destacado ? ' | destacado' : ''}`));
    d.fotos.forEach((f, n) => console.log(`[fotos platillos] foto ${n} | ${f.url} | ${f.nombre} | ${f.alt}${f.recorte ? ' | recorte' : ''}`));
    return d;
  });
}

/**
 * Antes de mandarle a La Trankera la oferta nueva (página sin cobro, mes de publicaciones gratis), cómo está su chat:
 * últimos mensajes, pago de la página, plan de publicación, avisos sin entregar y cambios pendientes. Solo lee.
 */
export async function diagnosticoChatTrankeraUnaVez() {
  return unaVez('diag_chat_trankera_v1', async () => {
    const sv = (await db.q(`SELECT * FROM sitios_vivos WHERE dominio='latrankera.com.mx'`)).rows[0];
    if (!sv) return null;
    const e = await db.obtener(sv.entrevista_id);
    const L = (x) => console.log(`[chat trankera] ${x}`);
    L(`entrevista ${e.id} usuario ${e.usuario_id} canal ${e.canal} estado ${e.estado} actualizado ${new Date(e.actualizado).toISOString()} callback ${e.callback_url ? 'sí' : 'no'} prospecto ${e.metadata?.prospecto ? 'sí' : 'no'}`);
    L(`pago_pagina ${JSON.stringify(e.brief?.pago_pagina || null)}`);
    L(`suscripcion_publicacion ${JSON.stringify(e.brief?.suscripcion_publicacion || null)} tecnico ${JSON.stringify({ dominio: e.brief?.tecnico?.dominio || null, quiere_dominio: e.brief?.tecnico?.quiere_dominio ?? null })}`);
    const v = (await db.q(`SELECT * FROM publicacion_vigencia WHERE entrevista_id=$1`, [e.id]).catch(() => ({ rows: [] }))).rows[0];
    L(`publicacion_vigencia ${JSON.stringify(v || null)}`);
    const ch = (await db.q(`SELECT chat_id, creado FROM publicador_chats WHERE entrevista_id=$1`, [e.id]).catch(() => ({ rows: [] }))).rows[0];
    L(`publicador_chat ${JSON.stringify(ch || null)}`);
    const ev = (await db.q(`SELECT tipo, creado, left(datos::text, 160) AS d FROM eventos WHERE entrevista_id=$1 AND (tipo ~ 'pago|cobro|referid|redes|arranque|suscrip|publicador|dominio') ORDER BY id DESC LIMIT 25`, [e.id]).catch(() => ({ rows: [] }))).rows;
    for (const x of ev.reverse()) L(`evento ${new Date(x.creado).toISOString()} ${x.tipo} ${x.d}`);
    const av = (await db.q(`SELECT id, creado, entregado, evento, left(texto, 160) AS t FROM avisos WHERE entrevista_id=$1 ORDER BY id DESC LIMIT 10`, [e.id])).rows;
    for (const x of av.reverse()) L(`aviso ${x.id} ${new Date(x.creado).toISOString()} ${x.entregado ? 'entregado' : 'SIN ENTREGAR'} ${x.evento} | ${String(x.t).replace(/\n/g, ' / ')}`);
    const cs = (await db.q(`SELECT id, estado, creado, left(pedidos::text, 200) AS p FROM cambios_sitio WHERE entrevista_id=$1 ORDER BY id DESC LIMIT 5`, [e.id]).catch(() => ({ rows: [] }))).rows;
    for (const x of cs.reverse()) L(`cambio ${x.id} ${x.estado} ${new Date(x.creado).toISOString()} ${x.p}`);
    const ms = (await db.q(`SELECT rol, tipo, creado, left(coalesce(transcripcion, contenido), 300) AS t FROM mensajes WHERE entrevista_id=$1 ORDER BY id DESC LIMIT 30`, [e.id])).rows;
    for (const x of ms.reverse()) L(`msg ${new Date(x.creado).toISOString()} ${x.rol}/${x.tipo} | ${String(x.t || '').replace(/\n/g, ' / ')}`);
    return true;
  });
}

/**
 * 21-dic-2026, Sebastián no recuerda de quién es el chat de Telegram de La Trankera y pidió el teléfono. Deja en el
 * registro todo lo que hay de ese usuario: sus páginas, teléfonos que compartió, nombre y @usuario de Telegram (getChat,
 * solo lectura), cuenta ligada y primer mensaje. No manda nada.
 */
export async function diagnosticoUsuarioTrankeraUnaVez({ tgFn } = {}) {
  return unaVez('diag_usuario_tg_trankera_v1', async () => {
    const L = (x) => console.log(`[usuario trankera] ${x}`);
    const sv = (await db.q(`SELECT entrevista_id FROM sitios_vivos WHERE dominio='latrankera.com.mx'`)).rows[0];
    const u = sv ? (await db.obtener(sv.entrevista_id))?.usuario_id : null;
    if (!u) { L('sin usuario'); return null; }
    L(`usuario ${u}`);
    const es = (await db.q(`SELECT id, canal, estado, creado, actualizado, nombre, metadata, brief->'contacto' AS contacto, brief->'negocio' AS negocio, brief->'dueno' AS dueno FROM entrevistas WHERE usuario_id=$1 ORDER BY creado`, [u])).rows;
    for (const e of es) {
      L(`pagina ${e.id} canal ${e.canal} estado ${e.estado} creada ${new Date(e.creado).toISOString()} nombre ${e.nombre || '-'}`);
      L(`metadata ${JSON.stringify(e.metadata || {}).slice(0, 400)}`);
      L(`contacto ${JSON.stringify(e.contacto || null).slice(0, 300)} dueno ${JSON.stringify(e.dueno || null).slice(0, 200)}`);
      const n = e.negocio || {};
      L(`negocio ${JSON.stringify({ nombre: n.nombre, telefono: n.telefono, whatsapp: n.whatsapp, direccion: n.direccion, ciudad: n.ciudad }).slice(0, 300)}`);
      const m = (await db.q(`SELECT min(creado) AS p, max(creado) AS u, count(*) AS n, count(*) FILTER (WHERE rol='cliente') AS c FROM mensajes WHERE entrevista_id=$1`, [e.id])).rows[0];
      L(`mensajes ${m.n} (cliente ${m.c}) primero ${m.p ? new Date(m.p).toISOString() : '-'} ultimo ${m.u ? new Date(m.u).toISOString() : '-'}`);
      const pr = (await db.q(`SELECT creado, tipo, left(coalesce(transcripcion, contenido), 200) AS t FROM mensajes WHERE entrevista_id=$1 AND rol='cliente' ORDER BY id LIMIT 6`, [e.id])).rows;
      for (const x of pr) L(`primeros ${new Date(x.creado).toISOString()} ${x.tipo} | ${String(x.t || '').replace(/\n/g, ' / ')}`);
      const ct = (await db.q(`SELECT creado, left(contenido, 200) AS t FROM mensajes WHERE entrevista_id=$1 AND contenido ~* '(contacto:|\\+?52 ?\\d|\\y\\d{10}\\y)' ORDER BY id LIMIT 10`, [e.id]).catch(() => ({ rows: [] }))).rows;
      for (const x of ct) L(`con_numero ${new Date(x.creado).toISOString()} | ${String(x.t || '').replace(/\n/g, ' / ')}`);
    }
    const tel = (await db.q(`SELECT telefono, creado FROM usuario_telefonos WHERE usuario_id=$1`, [u]).catch(() => ({ rows: [] }))).rows;
    L(`usuario_telefonos ${JSON.stringify(tel)}`);
    const cp = (await db.q(`SELECT cuenta_id, creado FROM cuentas_paginas WHERE usuario_id=$1`, [u]).catch(() => ({ rows: [] }))).rows;
    L(`cuentas_paginas ${JSON.stringify(cp)}`);
    if (cp[0]) {
      const otras = (await db.q(`SELECT cp.usuario_id, e.brief->'negocio'->>'nombre' AS n FROM cuentas_paginas cp LEFT JOIN LATERAL (SELECT brief FROM entrevistas WHERE usuario_id=cp.usuario_id ORDER BY creado DESC LIMIT 1) e ON true WHERE cp.cuenta_id=$1`, [cp[0].cuenta_id]).catch(() => ({ rows: [] }))).rows;
      L(`misma_cuenta ${JSON.stringify(otras).slice(0, 600)}`);
    }
    const op = (await db.q(`SELECT email FROM operador_paginas WHERE usuario_id=$1`, [u]).catch(() => ({ rows: [] }))).rows;
    L(`operador_paginas ${JSON.stringify(op)}`);
    const chat = /^tg-(\d+)$/.exec(u)?.[1];
    if (chat) {
      try {
        const f = tgFn || (await import('../telegram/index.js')).tg;
        const c = await f('getChat', { chat_id: Number(chat) });
        L(`telegram ${JSON.stringify({ nombre: c.first_name, apellido: c.last_name, usuario: c.username, bio: c.bio })}`);
      } catch (err) { L(`telegram error ${err.message}`); }
    }
    return true;
  });
}

// Lo que decidí viendo cada foto (21-dic-2026). Solo donde la foto es claramente ese platillo; lo demás se queda sin foto.
export const FOTOS_TRANKERA = [
  ['EMPANADAS ARGENTINAS', 'ORDEN DE 3 (sabores a elegir)', 'rec-obZ4OXml6PSQ.jpg'],
  ['EMPANADAS ARGENTINAS', 'PRECIO ESPECIAL POR DOCENA', '4NE-vLBigWOo-ktf.jpg'],
  ['TORTAS', 'CHORIPAN (tamaño de 1 bolillo)', 'rec-EIFbFtylKJyk.jpg'],
  ['HAMBURGUESAS CON PAPAS', 'BURGUER ESPECIAL', 'rec-l0gEAR6ZOjpM.jpg'],
  ['PASTAS', 'RAVIOLES 4 QUESOS C/SALSA BOLOGNESA', 'rec-WCvL54KJkKA-.jpg'],
  ['CORTES AL CARBON', 'MILANESA DE TERNERA NAPOLITANA', 'rec-L-EkGdQoKJsN.jpg'],
  ['CORTES AL CARBON', 'POLLO AL CHIMICHURRI', 'rec-QYTazvLE4X9L.jpg'],
  ['BEBIDAS', 'REFRESCOS', 'rec-E4-HcL3UFbym.jpg'],
  ['BEBIDAS', 'JAMAICA', 'rec-dy7oeHfDk7M3.jpg'],
  ['BEBIDAS', 'HORCHATA', 'rec-IQEjHPN-SG4b.jpg'],
  ['POSTRES Y CAFÉ', 'CAFÉ', 'sinfondo-Edb5zkXtDMOM.png'],
  ['POSTRES Y CAFÉ', 'ALFAJOR ARGENTINO', 'sinfondo-dMEw-vqzIuom.png'],
].map(([seccion, nombre, archivo]) => ({ seccion, nombre, url: `https://sitios-web-api.x6jqxs.easypanel.host/chat/archivos/${archivo}` }));

/** Pone las fotos de La Trankera una sola vez y deja en el registro qué quedó y qué no. */
export async function fotosTrankeraUnaVez() {
  return unaVez('fotos_platillos_trankera_v1', async () => {
    const r = await aplicar('latrankera.com.mx', FOTOS_TRANKERA);
    for (const p of r.puestas) console.log(`[fotos platillos] puesta | ${p.seccion} | ${p.nombre} | ${p.url}${p.movida ? ' | movida de Lo más pedido' : ''}`);
    for (const o of r.omitidas) console.log(`[fotos platillos] omitida | ${o.seccion} | ${o.nombre} | ${o.motivo}`);
    return r;
  });
}

// 21-dic-2026, vista en vivo: la foto del ravioli que puse a la bolognesa era también la de la galería de la portada y dejó
// ahí un hueco ("Aquí va una foto de tu platillo"). Se le pone la otra foto de ravioles (la suelta en "Lo más pedido") y
// la de la galería vuelve a quedar libre.
export async function fotosTrankeraV2UnaVez() {
  return unaVez('fotos_platillos_trankera_v2', async () => {
    const r = await aplicar('latrankera.com.mx',
      [{ seccion: 'PASTAS', nombre: 'RAVIOLES 4 QUESOS C/SALSA BOLOGNESA', url: 'https://sitios-web-api.x6jqxs.easypanel.host/chat/archivos/itj7hjSee-cNBd9W.jpg' }],
      { quitar: [{ seccion: 'PASTAS', nombre: 'RAVIOLES 4 QUESOS C/SALSA BOLOGNESA' }] });
    for (const p of r.puestas) console.log(`[fotos platillos] v2 puesta | ${p.seccion} | ${p.nombre} | ${p.url}${p.movida ? ' | movida de Lo más pedido' : ''}`);
    for (const o of r.omitidas) console.log(`[fotos platillos] v2 omitida | ${o.seccion} | ${o.nombre} | ${o.motivo}`);
    return r;
  });
}
