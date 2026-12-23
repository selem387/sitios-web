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
  if (!cel) throw Object.assign(new Error('Escribe el celular del negocio a 10 dígitos.'), { amable: true });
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

/** Su mes: al aprobar las propuestas no espera a los videos; toma lo que ya tenga el original (foto y texto donde falte el video) o la muestra. */
export async function ponerMes(n) {
  await migrarVenta();
  const m = (await pdb.q(`SELECT m.* FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE n.folio=$1 AND m.calendario IS NOT NULL ORDER BY m.mes DESC LIMIT 1`, [ORIGEN])).rows[0];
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

/* ---------------- La página: un paso a la vez ----------------
 * 23-dic-2026: Sebastián y Yesica la probaron y no entendieron para qué era. Yesica escribió el número dos veces (8:01 y 8:02 pm),
 * la prueba sí se creó, pero la página solo enseñaba una lista sin nada que tocar. "Una página, si hay que explicarla, porque está mal
 * hecha." Ahora cada paso se abre, tiene su botón, dice de quién es y al hacerlo la página pasa sola al que sigue. */
const OPERADOR = 'Tú, como operador', NEGOCIO = 'Tú, como el negocio';
const bonito = (cel) => String(cel || '').replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');

/** x = { m: mes de mesDe(), decisiones: [...], enviada, wa: {propuestas, publicaciones, planes}, liga, solo: {publicaciones, planes} }. n null = sin empezar. */
export function pasosPrueba(n, { m = null, decisiones = [], enviada = false, wa = {}, liga = '', solo = {} } = {}) {
  const cal = m?.calendario ? `/calendario/${m.calendario}` : '', cel = bonito(n?.celular), f = n?.folio;
  const pagado = n?.pago_estado === 'pagado', salio = decisiones.some((d) => d.publicada_en), aprobo = salio || decisiones.some((d) => d.estado === 'aprobada');
  const eligio = pagado || Boolean(m?.plan), abrio = eligio || Boolean(m?.abierto_en), publico = abrio || Boolean(m?.enviado_en), envio = publico || enviada;
  const abre = (href, boton) => ({ href, boton, nueva: true }), manda = (accion, boton) => ({ accion, boton, nueva: true });
  const aviso = `Se abre WhatsApp con el mensaje escrito para el ${cel}. Mándalo y regresa aquí.`;
  const lista = [
    { titulo: 'Escribe el celular del negocio', quien: OPERADOR, hecho: Boolean(n), numero: true, texto: n ? `Los mensajes del negocio van al ${cel}.` : 'En esta prueba tú haces las dos partes. Primero, como operador, le mandas los mensajes al negocio. Después, como el negocio, los abres en ese celular.' },
    { titulo: 'Aprueba sus propuestas', quien: OPERADOR, hecho: envio || Boolean(n?.propuestas_aprobadas_en), texto: 'Son las páginas web que le hicimos. Ábrelas, cámbiales algo si quieres y apruébalas. Aprobar no manda nada.',
      hacer: [{ accion: '/negocios/prueba/aprobar', boton: 'Aprobar propuestas' }, abre(`/editor/${f}`, 'Verlas y editarlas')], despues: [abre(`/editor/${f}`, 'Verlas otra vez')] },
    { titulo: 'Mándale sus propuestas', quien: OPERADOR, hecho: envio, texto: aviso, hacer: [manda(`/negocios/${f}/enviar`, 'Mandar propuestas por WhatsApp')],
      hechoTexto: 'Ábrelas desde el mensaje, como lo haría el negocio. Si no lo mandaste o no llegó, aquí están las dos cosas.', despues: [wa.propuestas && abre(wa.propuestas, 'Abrir otra vez el mensaje'), abre(liga, 'Ver lo que abre el negocio')] },
    { titulo: 'Mándale sus publicaciones del mes', quien: OPERADOR, hecho: publico, texto: `Con un negocio real esto se manda al otro día en la mañana. Aquí no hay que esperar. ${aviso}`,
      hacer: [manda(`/negocios/${f}/publicaciones`, 'Mandar publicaciones por WhatsApp'), solo.publicaciones && { accion: '/negocios/prueba/adelantar', que: 'publicaciones', boton: 'Mandarlo solo, desde el WhatsApp de Intiviso' }],
      hechoTexto: 'Si no lo mandaste, ábrelo otra vez.', despues: [wa.publicaciones && abre(wa.publicaciones, 'Abrir otra vez el mensaje')] },
    { titulo: 'Abre el calendario y mira las publicaciones', quien: NEGOCIO, hecho: abrio, texto: 'Así ve el negocio su mes. Ábrelo desde el mensaje que te llegó o con este botón. Toca varios días para ver sus videos, fotos y textos, y baja hasta los planes.',
      hacer: [abre(cal, 'Abrir el calendario')], despues: [abre(cal, 'Abrirlo otra vez')] },
    { titulo: 'Mándale los planes', quien: OPERADOR, hecho: eligio || Boolean(m?.planes_en), texto: `Se mandan cuando el negocio ya vio su calendario. ${aviso}`,
      hacer: [manda(`/negocios/${f}/planes`, 'Mandar planes por WhatsApp'), solo.planes && { accion: '/negocios/prueba/adelantar', que: 'planes', boton: 'Mandarlo solo, desde el WhatsApp de Intiviso' }],
      hechoTexto: 'Si no lo mandaste, ábrelo otra vez.', despues: [!pagado && wa.planes && abre(wa.planes, 'Abrir otra vez el mensaje')] },
    { titulo: 'Elige un plan y págalo', quien: NEGOCIO, hecho: pagado, texto: 'El pago es de mentira: no pide tarjeta ni cobra.', hacer: [abre(`${cal}#planes`, 'Elegir un plan')], despues: [abre(`${cal}/listo`, 'Ver qué recibe al pagar')] },
    { titulo: 'Conecta su Facebook y su Instagram', quien: NEGOCIO, hecho: Boolean(n?.redes_conectadas_en), texto: 'También es de mentira: se conectan dos cuentas inventadas con un toque.', hacer: [abre(`${cal}/redes`, 'Conectar las redes de prueba')], despues: [abre(`${cal}/listo`, 'Ver las redes conectadas')] },
    { titulo: 'Aprueba publicaciones', quien: NEGOCIO, hecho: aprobo, texto: 'Toca un día del calendario y apruébalo, pide un cambio o di que no salga.', hacer: [abre(cal, 'Aprobar publicaciones')], despues: [abre(cal, 'Aprobar más')] },
    { titulo: 'Mira salir la primera', quien: NEGOCIO, hecho: salio, texto: 'Hace como que hoy tocó publicar. No sale nada en redes.', hacer: [manda(`${cal}/simular`, 'Simular la publicación de hoy')], despues: [abre(`${cal}/listo`, 'Ver cuántas salieron')] },
  ];
  const sigue = lista.findIndex((p) => !p.hecho);
  return lista.map((p, i) => ({ ...p, n: i + 1, estado: p.hecho ? 'ya' : i === sigue ? 'sigue' : 'falta', toca: sigue + 1, hacer: (p.hacer || []).filter(Boolean), despues: (p.despues || []).filter(Boolean) }));
}
/** Con esto la pestaña sabe si algo cambió mientras se hacía el paso en otra. */
export const avance = (pasos) => pasos.map((p) => (p.hecho ? 1 : 0)).join('');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const boton = (b, clase) => (b.href ? `<a class="${clase}" href="${esc(b.href)}" target="_blank" rel="noopener">${esc(b.boton)}</a>`
  : `<form method="post" action="${esc(b.accion)}"${b.nueva ? ' target="_blank"' : ''}>${b.que ? `<input type="hidden" name="que" value="${esc(b.que)}">` : ''}<button class="${clase}">${esc(b.boton)}</button></form>`);
const formaNumero = (n) => `<form method="post" action="/negocios/prueba" class="num"><label for="cel">Ingresa el número de celular del negocio (puedes usar el tuyo para probar)</label><input id="cel" name="celular" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="10 dígitos" required value="${esc(n?.celular || '')}"><button class="${n ? 'b2' : 'b1'}">${n ? 'Cambiarlo y empezar otra vez' : 'Empezar la prueba'}</button></form>`;

export function cuerpoPrueba(n, pasos, { error = '', aviso = '' } = {}) {
  const hechos = pasos.filter((p) => p.hecho).length, fin = hechos === pasos.length;
  const dentro = (p) => {
    if (p.numero) return `<p>${esc(p.texto)}</p>${formaNumero(n)}`;
    if (p.estado === 'falta') return `<p>${esc(p.texto.split('. ')[0].replace(/\.$/, ''))}.</p><p>Primero haz el paso ${p.toca}.</p><button type="button" class="b2" data-ir>Ir al paso ${p.toca}</button>`;
    const b = p.hecho ? p.despues : p.hacer;
    return `${p.hecho ? (p.hechoTexto ? `<p>${esc(p.hechoTexto)}</p>` : '') : `<p>${esc(p.texto)}</p>`}<div class="bot">${b.map((x, i) => boton(x, i || p.hecho ? 'b2' : 'b1')).join('')}</div>`;
  };
  const DICE = { ya: 'Hecho', sigue: 'Sigue este', falta: 'Falta' };
  return `<h1>Prueba todo el proceso con un negocio de mentira</h1>
<p>Haz los 10 pasos, desde aprobar sus propuestas hasta que sale su primera publicación. Es una copia de Mare Que Burger: nada se cobra, nada sale en redes y al negocio de verdad no le llega nada.</p>
${error ? `<p class="tarde" role="alert">${esc(error)}</p>` : ''}${aviso ? `<p role="status"><b>${esc(aviso)}</b></p>` : ''}
${n ? `<p class="llevas" role="status"><b>${fin ? 'Terminaste. Ya recorriste todo el proceso.' : `Llevas ${hechos} de ${pasos.length}. Sigue el paso ${hechos < pasos.length ? pasos.find((p) => p.estado === 'sigue').n : ''}.`}</b></p>` : ''}
<ol class="pasos" data-v="${avance(pasos)}">${pasos.map((p) => `<li class="${p.estado}"${p.estado === 'sigue' ? ' id="sigue"' : ''}><details${p.estado === 'sigue' ? ' open' : ''}><summary><span class="n" aria-hidden="true">${p.hecho ? '✓' : p.n}</span><span class="t"><b>${esc(p.titulo)}</b><small>${esc(p.quien)}</small></span><span class="e">${DICE[p.estado]}</span></summary><div class="d">${dentro(p)}</div></details></li>`).join('')}</ol>
${n ? `<form method="post" action="/negocios/prueba"><input type="hidden" name="celular" value="${esc(n.celular)}"><button class="b2">Empezar otra vez desde el paso 1</button></form>` : ''}
<script>${CLIENTE}</script>`;
}
/* Al volver de WhatsApp o del calendario, la lista se pone al día sola. Mientras escribe un número no se mueve nada. */
const CLIENTE = `(()=>{const ol=document.querySelector('.pasos'),s=document.getElementById('sigue');
if(s&&ol.dataset.v[0]==='1')s.scrollIntoView({block:'center'});
document.addEventListener('click',e=>{if(e.target.closest('[data-ir]')&&s){s.firstElementChild.open=true;s.scrollIntoView({block:'center',behavior:'smooth'});s.querySelector('summary').focus({preventScroll:true})}});
document.addEventListener('submit',e=>{const f=e.target,b=f.querySelector('button');if(f.target==='_blank')return;if(f.dataset.ya){e.preventDefault();return}f.dataset.ya=1;b.textContent='Un momento…'});
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
let va=false;const mira=async()=>{if(va||document.hidden||document.activeElement?.id==='cel')return;va=true;try{const r=await fetch('/negocios/prueba/estado',{cache:'no-store'});if(r.ok){const j=await r.json();if(j.v!==ol.dataset.v)return location.replace('/negocios/prueba')}}catch{}va=false};
document.addEventListener('visibilitychange',mira);addEventListener('focus',mira);if(ol.dataset.v[0]==='1')setInterval(mira,4000)})()`;

/** Todo lo que la página necesita saber de la prueba de este operador. */
async function leerPrueba(cuenta) {
  const n = await mio(cuenta);
  if (!n) return { n: null, pasos: pasosPrueba(null) };
  let m = await mesDe(n);
  if (n.propuestas_aprobadas_en && !m?.calendario) { await ponerMes(n); m = await mesDe(n); }
  const V = await import('./venta.js'), A = await import('../prospectos/arranque.js'), Y = await import('../prospectos/ycloud_config.js'), { DOMINIOS } = await import('../prospectos/correos.js');
  const e = (await pdb.q(`SELECT detalle FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0`, [n.id])).rows[0];
  const decisiones = m?.calendario ? Object.values((await C.leer(m.calendario))?.decisiones || {}) : [], cel = A.celular(n), wa = (t) => (t && cel ? A.waMe(cel, t) : '');
  return { n, pasos: pasosPrueba(n, { m, decisiones, enviada: Boolean(e), liga: `https://${DOMINIOS()[0]}/p/${n.folio}`,
    wa: { propuestas: wa(e?.detalle?.texto), publicaciones: m?.calendario ? wa(V.textoPublicaciones({ ...n, pago_estado: null }, m)) : '', planes: m?.calendario ? wa(V.textoPlanes(n, m)) : '' },
    solo: { publicaciones: Y.plantillaExtraAprobada(V.PLANTILLA_PUBLICACIONES.nombre), planes: Y.plantillaExtraAprobada(V.PLANTILLA_PLANES.nombre) } }) };
}

export function registrarPrueba(app, operador, { mismoSitio = null } = {}) {
  const sin = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
  const pinta = async (c, cuenta, x = {}) => {
    const { paginaSuelta } = await import('../prospectos/negocios_pagina.js'), { n, pasos } = await leerPrueba(cuenta);
    return c.html(paginaSuelta('Prueba del proceso', cuerpoPrueba(n, pasos, x)), x.error ? 400 : 200, sin);
  };
  const propio = async (c) => (mismoSitio || (await import('../cuentas/salir.js')).mismoSitio)(c);
  const post = (ruta, hacer) => app.post(ruta, async (c) => {
    const { res, cuenta } = await operador(c);
    if (res) return res;
    if (!(await propio(c))) return c.text('Solicitud no válida.', 403);
    const r = await hacer(c, cuenta).catch((e) => { if (!e.amable) console.error('[prueba]', e.message); return { motivo: e.amable ? e.message : 'No se pudo. Intenta otra vez.' }; });
    return r?.motivo ? pinta(c, cuenta, { error: r.motivo }) : c.redirect(`/negocios/prueba${r?.mandado ? '?mandado=1' : ''}`, 303);
  });
  app.get('/negocios/prueba', async (c) => { const { res, cuenta } = await operador(c); return res || pinta(c, cuenta, { aviso: c.req.query('mandado') ? 'Se mandó el mensaje al celular del negocio.' : '' }); });
  app.get('/negocios/prueba/estado', async (c) => { const { res, cuenta } = await operador(c); return res || c.json({ v: avance((await leerPrueba(cuenta)).pasos) }, 200, sin); });
  post('/negocios/prueba', async (c, cuenta) => { const n = await empezar(cuenta, (await c.req.parseBody()).celular); console.log(`[prueba] ${n.folio} de cero por ${claves(cuenta)[0]}`); });
  post('/negocios/prueba/aprobar', async (c, cuenta) => {
    const n = await mio(cuenta);
    if (!n) return { motivo: 'Primero escribe el celular del negocio.' };
    if (n.propuestas_aprobadas_en) return null;
    const r = await (await import('../prospectos/negocios.js')).aprobarPropuestas(n, { por: claves(cuenta)[0] });
    console.log(`[prueba] ${n.folio} aprobar: ${r.ok ? 'bien' : r.motivo}`);
    return r.ok ? null : { motivo: r.motivo };
  });
  post('/negocios/prueba/adelantar', async (c, cuenta) => {
    const r = await adelantar(await mio(cuenta), (await c.req.parseBody()).que === 'planes' ? 'planes' : 'publicaciones');
    return r.ok ? { mandado: true } : r;
  });
}
