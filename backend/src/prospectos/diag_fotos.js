// Diagnóstico de una vez (14-dic-2026, pedido de Sebastián): las propuestas nuevas de Café La Habana salieron con logo
// pero sin fotos. Registra en el log sus fotos (assets), qué entrega procesarMateriales y qué imágenes trae cada HTML.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';

const base = (u) => String(u || '').split('?')[0].split('/').pop();

export async function diagFotosUnaVez(folio = 'wykczb', clave = 'diag_fotos_habana_14dic') {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const L = (t) => console.log(`[diag fotos] ${folio} ${t}`);
  const n = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE folio = $1`, [folio])).rows[0];
  if (!n) return L('no está');
  L(`token=${n.token} estado=${n.revision_estado} regenerado=${n.regenerado_en} redes=${n.redes_estado} redes_en=${n.redes_en} logo_url=${n.logo_url ? 'sí' : 'no'} opciones=${(n.opciones || []).map((o) => o.letra).join(',')} ocultas=${JSON.stringify(n.ocultas)} auto=${JSON.stringify(n.revision_auto ? { v: n.revision_auto.veredicto, b: n.revision_auto.buenas, t: n.revision_auto.total } : null)}`);
  const e = n.entrevista_id ? await edb.obtener(n.entrevista_id).catch(() => null) : null;
  if (!e) return L('sin entrevista');
  const assets = await edb.assetsDe(e.id);
  L(`assets ${assets.length}, usar ${assets.filter((a) => a.usar).length}`);
  for (const a of assets) L(`asset ${a.id} ${a.clave} tipo=${a.tipo} origen=${a.origen || '-'} usar=${a.usar} ia=${a.analisis?.tipo || '-'} cal=${a.analisis?.calidad || a.calidad || '-'} cap=${a.analisis?.es_captura ? 1 : 0} ver=${a.analisis?.version || '-'} url=${base(a.url)} cont=${base(a.analisis?.contenido?.url)} nota=${String(a.nota || '').slice(0, 60)}`);
  try {
    const { procesarMateriales } = await import('../generador/materiales.js');
    const m = await procesarMateriales(e.id, e.brief || {}, { aceptarLoQueHay: true });
    L(`materiales logo=${base(m.logo?.url)} hero=${base(m.hero?.url)} trabajos=${m.trabajos.length} local=${m.local.length} fotos=${m.fotos.length} otras=${m.otras.length} promos=${m.promociones.length} logos_extra=${m.logos_extra.length} duplicadas=${(m.duplicadas || []).length} avisos=${JSON.stringify(m.avisos).slice(0, 300)}`);
  } catch (err) { L(`materiales error ${err.message}`); }
  const p = e.brief?.marca?.propuestas;
  L(`brief token=${p?.token} opciones=${(p?.opciones || []).map((o) => o.letra).join(',')} fotos=${JSON.stringify(e.brief?.fotos || {}).slice(0, 200)}`);
  const conocidas = new Map();
  for (const a of assets) { conocidas.set(base(a.url), a.clave); if (a.analisis?.contenido?.url) conocidas.set(base(a.analisis.contenido.url), a.clave); if (a.analisis?.sin_fondo?.url) conocidas.set(base(a.analisis.sin_fondo.url), a.clave); }
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  for (const [i, o] of (n.opciones || []).entries()) {
    const f = path.join(DIR_PROPUESTAS, n.token, `${o.letra}.html`);
    const html = await fs.readFile(f, 'utf8').catch(() => null);
    if (!html) { L(`propuesta ${i + 1} (${o.letra}) sin archivo`); continue; }
    const st = await fs.stat(f).catch(() => null);
    const urls = [...html.matchAll(/(?:src|data-src|href)=["']([^"']+\.(?:jpe?g|png|webp|avif)(?:\?[^"']*)?)["']|url\(\s*["']?([^"')]+\.(?:jpe?g|png|webp|avif)[^"')]*)["']?\s*\)/gi)].map((x) => x[1] || x[2]);
    const unicas = [...new Set(urls.map(base))];
    const deAssets = unicas.filter((u) => conocidas.has(u)).map((u) => conocidas.get(u));
    L(`propuesta ${i + 1} (${o.letra}) ${st?.mtime?.toISOString?.() || ''} img=${(html.match(/<img\b/gi) || []).length} imagenes=${unicas.length} de_assets=${deAssets.join(',') || 'ninguna'} otras=${unicas.filter((u) => !conocidas.has(u)).slice(0, 8).join(',')}`);
  }
  const ev = (await edb.q(`SELECT tipo, datos, creado FROM eventos WHERE entrevista_id = $1 AND tipo IN ('revision_opciones','prospecto_construido','opciones_retenidas') ORDER BY id DESC LIMIT 6`, [e.id]).catch(() => ({ rows: [] }))).rows;
  for (const x of ev.reverse()) L(`evento ${x.creado?.toISOString?.() || x.creado} ${x.tipo} ${JSON.stringify(x.datos).slice(0, 400)}`);
}

// Reparación de una vez (14-dic-2026): la herramienta del logo cambió por el logo las fotos de las propuestas que tocó
// (Café La Habana 3, 6 y 7). Revisa todas las propuestas de la fila con la regla nueva de fotos; donde se ve esa falla y
// hay respaldo .orig, devuelve las fotos (restaurarFotos, conserva las ediciones) y guarda la versión rota en .sinfotos.
// Luego revisa Café La Habana completa con la revisión automática. No le escribe a nadie.
export async function repararFotosUnaVez({ clave = 'reparar_fotos_logo_14dic', folioPrueba = 'wykczb', numeroPrueba = 6 } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const { fotosDelNegocio, restaurarFotos, MARCA_LOGO } = await import('./logo_propuestas.js');
  const RA = await import('./revision_auto.js');
  const { letraDe } = await import('./rutas.js');
  const negocios = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token IS NOT NULL AND jsonb_array_length(COALESCE(opciones, '[]'::jsonb)) > 0 ORDER BY id`)).rows;
  console.log(`[fotos] revisando ${negocios.length} negocios con propuestas`);
  let malas = 0, arregladas = 0;
  for (const n of negocios) {
    const fotos = await fotosDelNegocio(n).catch(() => []);
    // Prueba de la revisión automática sobre la página rota, antes de arreglarla.
    if (n.folio === folioPrueba) {
      const o = { numero: numeroPrueba, letra: letraDe(n, numeroPrueba), url: n.opciones?.[numeroPrueba - 1]?.url };
      const r = await RA.revisarOpcion(n, o, { fotos }).catch((err) => ({ ok: null, motivos: [err.message] }));
      console.log(`[fotos] prueba ${n.folio} propuesta ${numeroPrueba} ANTES de arreglar: ok=${r.ok} motivos=${JSON.stringify((r.motivos || []).slice(0, 4))}`);
    }
    for (let i = 1; i <= n.opciones.length; i++) {
      const archivo = path.join(DIR_PROPUESTAS, n.token, `${letraDe(n, i)}.html`);
      const html = await fs.readFile(archivo, 'utf8').catch(() => null);
      if (!html) continue;
      const motivos = RA.revisarFotos(html, { fotos, logo: n.logo_url });
      if (!motivos.length) continue;
      malas++;
      const logos = (html.match(new RegExp(`${MARCA_LOGO}="1"`, 'g')) || []).length;
      const orig = await fs.readFile(`${archivo}.orig`, 'utf8').catch(() => null);
      let como = 'sin tocar';
      if (logos >= 2 && orig) {
        const r = restaurarFotos(html, orig, { fotos });
        const despues = RA.revisarFotos(r.html, { fotos, logo: n.logo_url });
        if (r.restauradas && despues.length < motivos.length) {
          await fs.access(`${archivo}.sinfotos`).catch(() => fs.writeFile(`${archivo}.sinfotos`, html));
          await fs.writeFile(archivo, r.html);
          arregladas++;
          como = `restauradas ${r.restauradas} fotos; logos ${logos}→${(r.html.match(new RegExp(`${MARCA_LOGO}="1"`, 'g')) || []).length}; queda: ${JSON.stringify(despues)}`;
        } else como = `no se pudo restaurar (restauradas ${r.restauradas}, queda ${JSON.stringify(despues)})`;
      }
      console.log(`[fotos] ${n.folio} ${n.nombre} propuesta ${i} (${letraDe(n, i)}): ${motivos.join('; ')} · logos=${logos} orig=${orig ? 'sí' : 'no'} · ${como}`);
    }
  }
  console.log(`[fotos] total: ${malas} propuestas sin fotos, ${arregladas} arregladas`);
  const n = await pdb.porFolio(folioPrueba);
  if (!n) return;
  try {
    const rev = await RA.revisarProspecto(n, { reusar: false });
    console.log(`[fotos] revisión ${n.folio} después: ${rev.veredicto} ${rev.buenas}/${rev.total}`);
    for (const o of rev.opciones || []) console.log(`[fotos] revisión ${n.folio} propuesta ${o.numero}: ok=${o.ok} ${JSON.stringify((o.motivos || []).slice(0, 3))}`);
  } catch (err) { console.error('[fotos] revisión', err.message); }
}

// Una vez (14-dic-2026): tras devolverle las fotos, la revisión de Café La Habana solo marcó la propuesta 6 (mapa
// recortado y botón "Abrir en Maps" cortado en celular). Se corrige con CSS como en el repaso y se revisa otra vez; si no
// queda bien, se deshace sola. No le escribe a nadie.
export async function corregirHabanaUnaVez({ clave = 'habana_corregir_6_14dic', folio = 'wykczb' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const RA = await import('./revision_auto.js');
  const n = await pdb.porFolio(folio);
  const rev = n && await RA.revisionVigente(n);
  if (!rev) return console.log(`[fotos] ${folio}: sin revisión vigente, no corrijo`);
  const r = await RA.corregirProspecto(n, rev).catch((err) => { console.error('[fotos] corregir', err.message); return null; });
  if (!r) return console.log(`[fotos] ${folio}: la corrección no dejó mejor ninguna (se deshizo)`);
  console.log(`[fotos] ${folio} corregida: ${r.veredicto} ${r.buenas}/${r.total}`);
  for (const o of r.opciones || []) console.log(`[fotos] ${folio} propuesta ${o.numero}: ok=${o.ok}${o.corregida ? ' (corregida)' : ''} ${JSON.stringify((o.motivos || []).slice(0, 3))}`);
}

// Aviso a Jessica (14-dic-2026, Sebastián: "Sí, avísale"). Una sola vez: le dice por Telegram y por correo que las fotos
// de Café La Habana ya volvieron a sus propuestas visibles y que le falta una cuarta para el mínimo de 4. Al negocio nada.
export async function avisoFotosHabanaUnaVez({ clave = 'aviso_fotos_habana_14dic', folio = 'wykczb' } = {}) {
  if (!pdb.activo()) return;
  await pdb.migrar();
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  const n = await pdb.porFolio(folio);
  if (!n) { console.log(`[fotos] aviso ${folio}: no encontré el negocio`); return; }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const { ocultas: ocultasDe } = await import('./rutas.js');
  const ocultas = [...ocultasDe(n)].map(Number).sort((a, b) => a - b);
  const total = (n.opciones || []).length;
  const visibles = Array.from({ length: total }, (_, i) => i + 1).filter((x) => !ocultas.includes(x));
  if (!visibles.length) { console.log(`[fotos] aviso ${folio}: sin propuestas visibles, no aviso`); return; }
  const lista = (xs) => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : String(xs[0]);
  const falta = Math.max(0, 4 - visibles.length);
  const nota = `Ya volvieron las fotos de ${n.nombre} a las propuestas ${lista(visibles)}. Al poner el logo se habían cambiado por el logo; eso ya está corregido y tus cambios se conservaron.`
    + (falta ? ` Te ${falta > 1 ? `faltan ${falta} propuestas` : 'falta una propuesta'} para llegar al mínimo de 4: pídele a la asistente que vuelva a mostrar alguna de las que ocultaste${ocultas.length ? ` (${lista(ocultas)})` : ''} o que genere más.` : '');
  console.log(`[fotos] aviso ${folio}: visibles=${visibles.join(',')} ocultas=${ocultas.join(',')} nota="${nota}"`);
  try {
    const { enviarRevisionTg } = await import('./telegram_revision.js');
    const { usuarioDe } = await import('./construir.js');
    const liga = `${String(process.env.PROSPECCION_CHAT_URL || 'https://websites.timewins.ai/chat').replace(/\/$/, '')}?c=${encodeURIComponent(usuarioDe(n.folio))}`;
    const t = await enviarRevisionTg(n, { liga, nota });
    console.log(`[fotos] aviso ${folio} telegram: ${t.enviados} chats${t.motivo ? `, ${t.motivo}` : ''}`);
  } catch (err) { console.log(`[fotos] aviso ${folio} telegram error ${err.message}`); }
  try {
    const { reenviarCorreoRevision } = await import('./operadora.js');
    const c = await reenviarCorreoRevision(n, nota);
    console.log(`[fotos] aviso ${folio} correo a ${c.correo}`);
  } catch (err) { console.log(`[fotos] aviso ${folio} correo error ${err.message}`); }
}

// Fotos repetidas (14-dic-2026, Sebastián: "no puede haber dos fotos iguales repetidas"). Una sola vez y sin tocar nada:
// cuenta cuántas propuestas actuales caerían con la regla nueva (visibles y ocultas), cuáles están con la operadora, y
// cuántas quedarían limpias si el generador les quitara las copias.
export async function repetidasUnaVez({ clave = 'conteo_fotos_repetidas_14dic' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const { revisarRepetidas, sinRepetidas } = await import('../generador/imagenes_repetidas.js');
  const { letraDe, ocultas } = await import('./rutas.js');
  const negocios = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token IS NOT NULL AND jsonb_array_length(COALESCE(opciones, '[]'::jsonb)) > 0 ORDER BY id`)).rows;
  const t = { negocios: negocios.length, propuestas: 0, con_repetidas: 0, visibles: 0, visibles_con_repetidas: 0, negocios_afectados: 0, negocios_bajo_minimo: 0, se_limpian: 0, solo_por_huella: 0 };
  const operadora = [];
  for (const n of negocios) {
    const oc = ocultas(n);
    let afectado = false, visiblesBuenas = 0, visiblesMalas = 0;
    for (let i = 1; i <= n.opciones.length; i++) {
      const html = await fs.readFile(path.join(DIR_PROPUESTAS, n.token, `${letraDe(n, i)}.html`), 'utf8').catch(() => null);
      if (!html) continue;
      t.propuestas++;
      const visible = !oc.has(i);
      if (visible) t.visibles++;
      const m = await revisarRepetidas(html, { logos: [n.logo_url].filter(Boolean) });
      if (!m.length) { if (visible) visiblesBuenas++; continue; }
      t.con_repetidas++; afectado = true;
      if (visible) { t.visibles_con_repetidas++; visiblesMalas++; }
      const limpia = sinRepetidas(html, { logos: [n.logo_url].filter(Boolean) }).html;
      const despues = await revisarRepetidas(limpia, { logos: [n.logo_url].filter(Boolean) });
      if (!despues.length) t.se_limpian++; else t.solo_por_huella++;
      if (n.folio === 'wykczb' || n.revision_estado === 'en_revision' || t.con_repetidas <= 6) console.log(`[repetidas] ${n.folio} ${n.nombre} propuesta ${i}${visible ? '' : ' (oculta)'}: ${m.slice(0, 3).join(' | ')}${despues.length ? ` · tras limpiar: ${despues.length}` : ' · se limpia'}`);
    }
    if (afectado) t.negocios_afectados++;
    if (visiblesBuenas < 4 && visiblesBuenas + visiblesMalas >= 4) t.negocios_bajo_minimo++;
    if (n.revision_estado === 'en_revision') operadora.push(`${n.folio} ${n.nombre}: ${visiblesMalas} de ${visiblesBuenas + visiblesMalas} visibles con repetidas`);
  }
  console.log(`[repetidas] resumen ${JSON.stringify(t)}`);
  console.log(`[repetidas] con la operadora: ${operadora.join(' | ') || 'ninguno'}`);
}

// Limpieza de fotos repetidas (14-dic-2026, Sebastián: "Si" a quitar las copias de las 10 propuestas que las tienen).
// Una sola vez: a cada propuesta (visible u oculta) que rompe la regla le quita las copias con el mismo limpiador del
// generador, encima del archivo actual, así que los cambios de la operadora se conservan. Respaldo en .conrepetidas.
// Luego vuelve a revisar los negocios tocados y deja en el log cuántas buenas tiene cada uno. A nadie se le escribe.
export async function limpiarRepetidasUnaVez({ clave = 'limpiar_fotos_repetidas_14dic' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const { revisarRepetidas, sinRepetidas } = await import('../generador/imagenes_repetidas.js');
  const { letraDe } = await import('./rutas.js');
  const negocios = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token IS NOT NULL AND jsonb_array_length(COALESCE(opciones, '[]'::jsonb)) > 0 ORDER BY id`)).rows;
  const tocados = [];
  let limpias = 0, quedan = 0;
  for (const n of negocios) {
    const logos = [n.logo_url].filter(Boolean);
    const cambiadas = [];
    for (let i = 1; i <= n.opciones.length; i++) {
      const archivo = path.join(DIR_PROPUESTAS, n.token, `${letraDe(n, i)}.html`);
      const html = await fs.readFile(archivo, 'utf8').catch(() => null);
      if (!html || !(await revisarRepetidas(html, { logos })).length) continue;
      const r = sinRepetidas(html, { logos });
      if (r.html === html) { quedan++; console.log(`[repetidas] ${n.folio} propuesta ${i}: el limpiador no cambió nada`); continue; }
      const resp = `${archivo}.conrepetidas`;
      await fs.access(resp).catch(() => fs.writeFile(resp, html, 'utf8'));
      await fs.writeFile(archivo, r.html, 'utf8');
      const despues = await revisarRepetidas(r.html, { logos });
      if (despues.length) { quedan++; console.log(`[repetidas] ${n.folio} propuesta ${i}: todavía ${despues.join(' | ')}`); } else limpias++;
      cambiadas.push(i);
      console.log(`[repetidas] ${n.folio} ${n.nombre} propuesta ${i}: quité ${r.quitadas ?? '?'} copias`);
    }
    if (cambiadas.length) tocados.push({ n, cambiadas });
  }
  console.log(`[repetidas] limpieza: ${limpias} limpias, ${quedan} con repetidas todavía, ${tocados.length} negocios tocados`);
  const RA = await import('./revision_auto.js');
  const bajo = [];
  for (const { n, cambiadas } of tocados) {
    const fresco = await pdb.porId(n.id);
    const rev = await RA.revisarProspecto(fresco, { reusar: false }).catch((err) => { console.error('[repetidas] revisar', n.folio, err.message); return null; });
    if (!rev) continue;
    const ops = Array.isArray(rev.opciones) ? rev.opciones : [];
    const malas = ops.filter((o) => !o.ok).map((o) => `${o.numero}: ${(o.motivos || []).slice(0, 2).join('; ')}`);
    console.log(`[repetidas] revisión ${n.folio} ${n.nombre} (limpié ${cambiadas.join(',')}): ${rev.veredicto} ${rev.buenas}/${rev.total}${fresco.revision_estado ? ` · ${fresco.revision_estado}` : ''}${malas.length ? ` · malas ${malas.join(' | ')}` : ''}`);
    if (rev.buenas < RA.minimoOpciones()) bajo.push(`${n.folio} ${n.nombre} ${rev.buenas}/${rev.total}`);
  }
  console.log(`[repetidas] bajo el mínimo: ${bajo.join(' | ') || 'ninguno'}`);
}

// Relleno en vez de quitar (14-dic-2026, Sebastián: "Sí, agrégalo así a ver qué tal sale"). Una sola vez: las propuestas
// que limpió limpiarRepetidasUnaVez se rehacen desde su respaldo .conrepetidas con el relleno (foto en espejo y
// desenfocada con "Aquí va una foto de tu negocio"), solo si nadie las cambió desde la limpieza. Luego se revisan.
export async function rellenoRepetidasUnaVez({ clave = 'relleno_fotos_repetidas_14dic' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const { revisarRepetidas, sinRepetidas } = await import('../generador/imagenes_repetidas.js');
  const { letraDe } = await import('./rutas.js');
  const negocios = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token IS NOT NULL AND jsonb_array_length(COALESCE(opciones, '[]'::jsonb)) > 0 ORDER BY id`)).rows;
  const tocados = [];
  for (const n of negocios) {
    const logos = [n.logo_url].filter(Boolean);
    const hechas = [];
    for (let i = 1; i <= n.opciones.length; i++) {
      const archivo = path.join(DIR_PROPUESTAS, n.token, `${letraDe(n, i)}.html`);
      const resp = await fs.readFile(`${archivo}.conrepetidas`, 'utf8').catch(() => null);
      if (!resp) continue;
      const actual = await fs.readFile(archivo, 'utf8').catch(() => null);
      if (actual !== sinRepetidas(resp, { logos, relleno: false }).html) { console.log(`[repetidas] ${n.folio} propuesta ${i}: cambió desde la limpieza, no le pongo relleno`); continue; }
      const r = sinRepetidas(resp, { logos });
      await fs.writeFile(archivo, r.html, 'utf8');
      const quedan = await revisarRepetidas(r.html, { logos });
      hechas.push(i);
      console.log(`[repetidas] relleno ${n.folio} ${n.nombre} propuesta ${i}: ${r.quitadas} rellenos${quedan.length ? ` · todavía ${quedan.join(' | ')}` : ''}${n.opciones[i - 1]?.url ? ` · ${n.opciones[i - 1].url}` : ''}`);
    }
    if (hechas.length) tocados.push({ n, hechas });
  }
  console.log(`[repetidas] relleno: ${tocados.reduce((a, t) => a + t.hechas.length, 0)} propuestas en ${tocados.length} negocios`);
  const RA = await import('./revision_auto.js');
  const bajo = [];
  for (const { n, hechas } of tocados) {
    const fresco = await pdb.porId(n.id);
    const rev = await RA.revisarProspecto(fresco, { reusar: false }).catch((err) => { console.error('[repetidas] revisar', n.folio, err.message); return null; });
    if (!rev) continue;
    const ops = Array.isArray(rev.opciones) ? rev.opciones : [];
    const rell = ops.filter((o) => hechas.includes(o.numero)).map((o) => `${o.numero} ${o.ok ? 'pasa' : `no pasa: ${(o.motivos || []).slice(0, 2).join('; ')}`}`);
    console.log(`[repetidas] revisión con relleno ${n.folio} ${n.nombre}: ${rev.veredicto} ${rev.buenas}/${rev.total}${fresco.revision_estado ? ` · ${fresco.revision_estado}` : ''} · con relleno: ${rell.join(' | ')}`);
    if (rev.buenas < RA.minimoOpciones()) bajo.push(`${n.folio} ${n.nombre} ${rev.buenas}/${rev.total}`);
  }
  console.log(`[repetidas] con relleno, bajo el mínimo: ${bajo.join(' | ') || 'ninguno'}`);
}

// Relleno, segunda versión (14-dic-2026): color principal del sitio (en La Habana salía gris) y, en miniaturas chicas,
// una cámara en vez del texto para que no se corte. Una sola vez: actualiza los rellenos ya puestos (sin tocar lo demás
// del archivo, así que los cambios de la operadora se conservan) y vuelve a revisar esos negocios.
export async function rellenoV2UnaVez({ clave = 'relleno_fotos_v2_14dic', v = 'v2' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const { actualizarRellenos, colorPrincipal } = await import('../generador/imagenes_repetidas.js');
  const tokens = new Set();
  for (const tok of await fs.readdir(DIR_PROPUESTAS).catch(() => [])) {
    let negocio;
    for (const f of await fs.readdir(path.join(DIR_PROPUESTAS, tok)).catch(() => [])) {
      if (!f.endsWith('.html')) continue;
      const archivo = path.join(DIR_PROPUESTAS, tok, f);
      const html = await fs.readFile(archivo, 'utf8').catch(() => null);
      if (!html || !html.includes('foto-pendiente')) continue;
      if (negocio === undefined) negocio = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token = $1`, [tok]).catch(() => ({ rows: [] }))).rows[0] || null;
      const nuevo = actualizarRellenos(html, { negocio });
      if (nuevo === html) continue;
      await fs.writeFile(archivo, nuevo, 'utf8');
      tokens.add(tok);
      console.log(`[repetidas] relleno ${v} ${tok}/${f}: color ${colorPrincipal(nuevo)} · ${[...new Set([...nuevo.matchAll(/class="fp-t">([^<]*)</g)].map((m) => m[1]))].join(' / ')}`);
    }
  }
  const RA = await import('./revision_auto.js');
  const bajo = [];
  for (const tok of tokens) {
    const n = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token = $1`, [tok])).rows[0];
    if (!n) continue;
    const rev = await RA.revisarProspecto(n, { reusar: false }).catch((err) => { console.error('[repetidas] revisar', n.folio, err.message); return null; });
    if (!rev) continue;
    const malas = (Array.isArray(rev.opciones) ? rev.opciones : []).filter((o) => !o.ok).map((o) => `${o.numero}: ${(o.motivos || []).slice(0, 2).join('; ')}`);
    console.log(`[repetidas] revisión ${v} ${n.folio} ${n.nombre}: ${rev.veredicto} ${rev.buenas}/${rev.total}${n.revision_estado ? ` · ${n.revision_estado}` : ''}${malas.length ? ` · malas ${malas.join(' | ')}` : ''}`);
    if (rev.buenas < RA.minimoOpciones()) bajo.push(`${n.folio} ${n.nombre} ${rev.buenas}/${rev.total}`);
  }
  console.log(`[repetidas] ${v}: ${tokens.size} negocios; bajo el mínimo: ${bajo.join(' | ') || 'ninguno'}`);
}

// 14-dic-2026: el relleno tomaba toda la altura de la tarjeta en cuadrículas y el nombre del platillo se encimaba
// con la fila de abajo. Vuelve a poner la hoja de estilos corregida y revisa otra vez.
export function rellenoV3UnaVez() { return rellenoV2UnaVez({ clave: 'relleno_fotos_v3_14dic', v: 'v3' }); }

// 14-dic-2026: en celular las fotos de la carta medían menos de 170 px y solo mostraban la cámara; el texto ahora se ve
// hasta en 110 px. Vuelve a poner la hoja de estilos y revisa otra vez.
export function rellenoV4UnaVez() { return rellenoV2UnaVez({ clave: 'relleno_fotos_v4_14dic', v: 'v4' }); }

// 14-dic-2026: si la foto del relleno no carga, el recuadro se aplastaba; ahora queda del tamaño de la foto con fondo
// del color del sitio. Actualiza los rellenos puestos y revisa otra vez.
export function rellenoV5UnaVez() { return rellenoV2UnaVez({ clave: 'relleno_fotos_v5_14dic', v: 'v5' }); }

// 14-dic-2026: un relleno de Café La Habana salía aplastado. Deja en el log la etiqueta de cada relleno y quita del
// relleno alto o proporción propios de la foto (los pone la plantilla). Revisa otra vez.
export async function rellenoV6UnaVez() {
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const f = path.join(DIR_PROPUESTAS, '2NDLgG7mangx', 'AG.html');
  const html = await fs.readFile(f, 'utf8').catch(() => '');
  for (const m of html.matchAll(/<span class="foto-pendiente"[^>]*>(<img\b[^>]*>)[\s\S]*?<\/span><\/span><\/span>\s*(<p>[^<]{0,60})?/g)) {
    console.log(`[repetidas] diag v6 ${(m[1] || '').replace(/onerror="[^"]*"/, '').replace(/srcset="[^"]*"/, 'srcset=…').slice(0, 400)} → ${(m[2] || '').slice(0, 60)}`);
  }
  return rellenoV2UnaVez({ clave: 'relleno_fotos_v6_14dic', v: 'v6' });
}

// 14-dic-2026 (Sebastián): el texto del relleno dice qué foto falta según el giro y la sección ("tu platillo",
// "tu propiedad", "tu promoción"…). Actualiza los rellenos puestos y revisa otra vez.
export function rellenoV7UnaVez() { return rellenoV2UnaVez({ clave: 'relleno_fotos_v7_14dic', v: 'v7' }); }

// 14-dic-2026 (La Burg): el relleno de una foto de fondo (bandas y portadas) ahora ocupa todo el fondo y no lleva letrero.
export function rellenoV8UnaVez() { return rellenoV2UnaVez({ clave: 'relleno_fotos_v8_14dic', v: 'v8' }); }
