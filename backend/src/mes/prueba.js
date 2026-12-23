// Negocio de prueba (22-dic-2026): cada operador tiene el suyo para recorrer todo el proceso como lo vería un negocio real,
// con SU WhatsApp. Es una copia de Mare Que Burger (propuestas, entrevista y calendario propios): cambiarlo no toca al original.
// No sale en el reporte, ni en GHL, ni en seguimientos, ni le avisa a nadie por Telegram; su pago es simulado y no compra
// dominio ni publica en redes. "Empezar de cero" lo deja como recién hecho, las veces que haga falta.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as pdb from '../prospectos/db.js';
import * as edb from '../entrevista/db.js';
import { DIR_PROPUESTAS } from '../generador/propuestas_html.js';
import { claves } from '../prospectos/asignacion.js';
import { migrarVenta, mesDe, pasadaMensajes, urlDe } from './venta.js';
import * as C from '../calendario/index.js';

export const ORIGEN = 'rka7xa';
/** Folio fijo por operador: sus ligas de prueba no cambian al reiniciar. */
export const folioDe = (cuenta) => `pr${crypto.createHash('sha256').update(String(claves(cuenta)[0] || 'x')).digest('hex').replace(/[01]/g, 'x').slice(0, 6)}`;
export const celularLimpio = (t) => { const d = String(t || '').replace(/\D/g, '').replace(/^521?(?=\d{10}$)/, ''); return d.length === 10 ? d : null; };
const cambia = (x, de, a) => (x == null ? x : JSON.parse(JSON.stringify(x).split(de).join(a)));

export async function mio(cuenta) { await migrarVenta(); const n = await pdb.porFolio(folioDe(cuenta)); return n?.prueba ? n : null; }

/** Crea el negocio de prueba de este operador o lo deja como nuevo. → negocio */
export async function empezar(cuenta, celular) {
  const cel = celularLimpio(celular);
  if (!cel) throw Object.assign(new Error('Escribe tu WhatsApp a 10 dígitos.'), { amable: true });
  await (await import('../prospectos/negocios.js')).migrarNegocios();
  await (await import('../prospectos/bienvenida.js')).migrarBienvenida();
  await (await import('../prospectos/publicacion_pagada.js')).migrarPublicacion();
  const o = await pdb.porFolio(ORIGEN);
  if (!o?.token) throw Object.assign(new Error('El negocio que se copia para la prueba no tiene propuestas.'), { amable: true });
  const folio = folioDe(cuenta), token = `prueba${folio}`, nombre = `Prueba ${o.nombre}`;
  // Propuestas propias.
  const de = path.join(DIR_PROPUESTAS, o.token), a = path.join(DIR_PROPUESTAS, token);
  await fs.mkdir(a, { recursive: true });
  for (const f of await fs.readdir(de)) if (/\.html$/.test(f)) await fs.writeFile(path.join(a, f), (await fs.readFile(path.join(de, f), 'utf8')).split(o.token).join(token).split(`/p/${o.folio}`).join(`/p/${folio}`));
  // Entrevista propia (el editor y la elección escriben en ella).
  const ya = await pdb.porFolio(folio);
  if (ya && !ya.prueba) throw new Error('ese folio ya es de un negocio real');
  let ent = ya?.entrevista_id || null;
  if (o.entrevista_id) {
    const e = await edb.obtener(o.entrevista_id);
    if (e) {
      const brief = cambia(e.brief, o.token, token), memoria = cambia(e.memoria, o.token, token);
      if (ent) await edb.q(`UPDATE entrevistas SET brief=$2, memoria=$3, estado='completada' WHERE id=$1`, [ent, JSON.stringify(brief), JSON.stringify(memoria)]);
      else {
        ent = crypto.randomUUID();
        await edb.q(`INSERT INTO entrevistas (id, usuario_id, canal, metadata, nombre, estado, bloque_actual, arquetipo_slug, brief, memoria) VALUES ($1,$2,$3,$4,$5,'completada',$6,$7,$8,$9)`,
          [ent, `prueba:${folio}`, e.canal, JSON.stringify({ prueba: true }), e.nombre, e.bloque_actual, e.arquetipo_slug, JSON.stringify(brief), JSON.stringify(memoria)]);
      }
    }
  }
  // Renglón propio: el del original, sin lo que ya pasó con él.
  const cols = (await pdb.q(`SELECT column_name c FROM information_schema.columns WHERE table_schema='prospeccion' AND table_name='negocios' AND column_name NOT IN ('id','creado')`)).rows.map((r) => r.c);
  const COPIA = new Set(['giro', 'zona', 'tipo', 'direccion', 'maps_url', 'rating', 'resenas', 'redes', 'ocultas', 'puntajes', 'redes_estado', 'redes_en', 'redes_datos', 'revision_auto', 'regenerado_en', 'horario', 'fotos', 'opciones']);
  const v = { ...Object.fromEntries(cols.filter((k) => COPIA.has(k)).map((k) => [k, k === 'opciones' ? cambia(o[k], o.token, token) : o[k]])),
    place_id: `prueba:${folio}`, folio, nombre, celular: cel, telefono: null, correo: null, token, entrevista_id: ent, estado: 'construido', prueba: true, baja: false, asignado_a: claves(cuenta)[0], asignado_en: new Date(), actualizado: new Date() };
  const limpia = { pago_estado: null, pago_sesion: null, plan_clave: null, plan_hasta: null, frecuencia: null, redes_pago: null, mes_gratis_hasta: null, opcion_elegida: null, dominio_elegido: null, propuestas_aprobadas_en: null, propuestas_aprobadas_por: null, wa_humano: false, wa_humano_motivo: null, wa_texto: null, ultimo_entrante: null,
    revision_estado: null, publicar_estado: null, publicar_error: null, redes_conectadas: null, redes_conectadas_en: null, bienvenida_en: null, suscripcion_id: null, suscripcion_estado: null, pausa_en: null, pausada: null, oferta_hasta: null, calentamiento: null, generando_desde: null, operadora: null };
  const todo = Object.entries({ ...limpia, ...v }).filter(([k]) => cols.includes(k));
  const val = todo.map(([, x]) => (x && typeof x === 'object' && !(x instanceof Date) ? JSON.stringify(x) : x));
  const id = (await pdb.q(`INSERT INTO prospeccion.negocios (${todo.map(([k]) => k).join(',')}) VALUES (${todo.map((_, i) => `$${i + 1}`).join(',')})
    ON CONFLICT (folio) DO UPDATE SET ${todo.filter(([k]) => k !== 'folio').map(([k]) => `${k}=EXCLUDED.${k}`).join(', ')} RETURNING id`, val)).rows[0].id;
  // Lo que pasó en la prueba anterior (solo de este negocio de prueba).
  for (const t of ['envios', 'clics', 'wa_mensajes', 'ligas']) await pdb.q(`DELETE FROM prospeccion.${t} WHERE negocio_id=$1`, [id]);
  await edb.q(`UPDATE calendarios SET decisiones='{}', abierto=NULL, dias_vistos='{}', planes_vistos=NULL, plan=NULL, plan_elegido=NULL WHERE referencia LIKE $1`, [`prospecto:${folio}:%`]).catch(() => {});
  await pdb.q(`DELETE FROM prospeccion.meses WHERE negocio_id=$1`, [id]);
  await pdb.q(`INSERT INTO prospeccion.revision_auto (negocio_id, token, veredicto, creado) SELECT $1, $2, 'aprobada', now() WHERE NOT EXISTS (SELECT 1 FROM prospeccion.revision_auto WHERE negocio_id=$1)`, [id, token]).catch(() => {});
  return pdb.porId(id);
}

/** Su mes: al aprobar las propuestas no espera a los videos; toma los del original o, si aún no están, los de la muestra. */
export async function ponerMes(n) {
  await migrarVenta();
  const m = (await pdb.q(`SELECT m.* FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE n.folio=$1 AND m.estado='listo' AND m.calendario IS NOT NULL ORDER BY m.mes DESC LIMIT 1`, [ORIGEN])).rows[0];
  const cal = m ? await C.leer(m.calendario) : null, e = cal || await C.ejemplo(), abs = (u) => (u && u.startsWith('/') ? `${urlDe('').replace(/\/calendario\/$/, '')}${u}` : u);
  const { mesSiguiente } = await import('./generar.js'), mes = cal ? cal.mes : mesSiguiente();
  const publicaciones = e.publicaciones.map((p) => ({ dia: p.dia, imagen: abs(p.imagen), video: abs(p.video), texto: p.texto, redes: p.redes }));
  const { token } = await C.guardar({ referencia: `prospecto:${n.folio}:${mes}`, negocio: n.nombre, mes, color: e.color, logo: e.logo, publicaciones });
  await pdb.q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en) VALUES ($1,$2,'listo',$3,$4,now())
    ON CONFLICT (negocio_id, mes) DO UPDATE SET estado='listo', publicaciones=EXCLUDED.publicaciones, calendario=EXCLUDED.calendario, listo_en=now()`, [n.id, mes, JSON.stringify(publicaciones.map((p, i) => ({ ...p, n: i + 1, estado: 'lista' }))), token]);
  return token;
}

/** Hace ya, y solo con este negocio, lo que los mensajes solos harían más tarde. El mensaje le llega al WhatsApp de quien prueba. */
export async function adelantar(n, que, deps = {}) {
  if (!n?.prueba) return { ok: false, motivo: 'Solo se puede con el negocio de prueba.' };
  const r = await pasadaMensajes({ ...deps, solo: { id: n.id, que } });
  return r[que]?.length ? { ok: true } : { ok: false, motivo: r.motivo || (que === 'planes' ? 'Primero abre el calendario desde el mensaje que te llegó.' : 'Primero aprueba y envía sus propuestas.') };
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function registrarPrueba(app, operador, { mismoSitio = null } = {}) {
  const pinta = async (c, cuenta, { error = '', aviso = '' } = {}) => {
    const { paginaSuelta } = await import('../prospectos/negocios_pagina.js'), n = await mio(cuenta), m = n && await mesDe(n);
    const paso = (h, t) => `<li${h ? ' class="ya"' : ''}>${esc(t)}</li>`;
    const enviada = n && (await pdb.q(`SELECT 1 FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0`, [n.id])).rows.length > 0;
    const redes = Boolean(n?.redes_conectadas_en), dec = m?.calendario ? Object.values((await C.leer(m.calendario))?.decisiones || {}) : [];
    const estado = n ? `<h2>Cómo va tu prueba</h2><ol class="pasos">${paso(n.propuestas_aprobadas_en, 'Aprobar sus propuestas')}${paso(enviada, 'Enviar sus propuestas')}${paso(m?.enviado_en, 'Enviar sus publicaciones')}${paso(m?.abierto_en, 'Abrir el calendario como negocio')}${paso(m?.planes_en, 'Enviar los planes')}${paso(n.pago_estado === 'pagado', 'Pagar un plan (simulado)')}${paso(redes, 'Conectar redes (simulado)')}${paso(dec.some((d) => d.estado === 'aprobada'), 'Aprobar publicaciones')}${paso(dec.some((d) => d.publicada_en), 'Ver salir la primera (simulado)')}</ol>
<p><a class="b1" href="/negocios">Ir a Negocios</a></p>
${enviada && !m?.enviado_en ? '<form method="post" action="/negocios/prueba/adelantar"><input type="hidden" name="que" value="publicaciones"><button class="b2">Recibir ya el mensaje de mañana</button></form>' : ''}${m?.abierto_en && !m.planes_en && n.pago_estado !== 'pagado' ? '<form method="post" action="/negocios/prueba/adelantar"><input type="hidden" name="que" value="planes"><button class="b2">Recibir ya el mensaje de los planes</button></form>' : ''}` : '';
    return c.html(paginaSuelta('Negocio de prueba', `<h1>Negocio de prueba</h1><p>Sirve para recorrer todo el proceso como si fueras el negocio. Los mensajes llegan a tu WhatsApp, el pago es simulado y nada sale en redes.</p>${error ? `<p class="tarde" role="alert">${esc(error)}</p>` : ''}${aviso ? `<p role="status"><b>${esc(aviso)}</b></p>` : ''}${estado}
<h2>${n ? 'Empezar de cero' : 'Empezar'}</h2><form method="post" action="/negocios/prueba"><label for="cel">Tu WhatsApp, a 10 dígitos</label><input id="cel" name="celular" inputmode="numeric" autocomplete="tel-national" required value="${esc(n?.celular || '')}"><button class="${n ? 'b2' : 'b1'}">${n ? 'Borrar lo que hice y empezar de cero' : 'Empezar la prueba'}</button></form>`), error ? 400 : 200, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
  };
  const propio = async (c) => (mismoSitio || (await import('../cuentas/salir.js')).mismoSitio)(c);
  app.get('/negocios/prueba', async (c) => { const { res, cuenta } = await operador(c); return res || pinta(c, cuenta, { aviso: c.req.query('listo') ? 'Listo. Está en Por revisar, en Negocios.' : c.req.query('mandado') ? 'Se mandó el mensaje a tu WhatsApp.' : '' }); });
  app.post('/negocios/prueba', async (c) => {
    const { res, cuenta } = await operador(c);
    if (res) return res;
    if (!(await propio(c))) return c.text('Solicitud no válida.', 403);
    try { const n = await empezar(cuenta, (await c.req.parseBody()).celular); console.log(`[prueba] ${n.folio} de cero`); return c.redirect('/negocios/prueba?listo=1', 303); } catch (e) { if (!e.amable) console.error('[prueba]', e.message); return pinta(c, cuenta, { error: e.amable ? e.message : 'No se pudo. Intenta otra vez.' }); }
  });
  app.post('/negocios/prueba/adelantar', async (c) => {
    const { res, cuenta } = await operador(c);
    if (res) return res;
    if (!(await propio(c))) return c.text('Solicitud no válida.', 403);
    const que = (await c.req.parseBody()).que === 'planes' ? 'planes' : 'publicaciones', n = await mio(cuenta);
    const r = await adelantar(n, que).catch((e) => { console.error('[prueba]', e.message); return { ok: false, motivo: 'No se pudo mandar. Intenta otra vez.' }; });
    return r.ok ? c.redirect('/negocios/prueba?mandado=1', 303) : pinta(c, cuenta, { error: r.motivo });
  });
}
