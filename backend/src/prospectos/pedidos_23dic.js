// Pedidos de Sebastián en la llamada del 23-dic-2026 (todos con su "sí"). Nada de esto le escribe a nadie.
//  - La Coronela (pkmbak) y Burger's 66 (6yg3pc): algunas propuestas llevan un logo que no es el suyo. Se rehacen sus
//    propuestas a la vista con el material revisado (corregir_17.js: el logo de redes o recortado pasa por la IA y, si no
//    es el de ese negocio, queda el nombre en letras; el logo que puso la operadora no se toca).
//  - Osteria Piccoli (bggac4) y Coyote Maya (vamgfr): sin ninguna propuesta a la vista; se les completan 6 con plantillas
//    aprobadas de restaurante.
//    Su logo guardado trae piezas sueltas (foto o texto alrededor) y el revisor rechazaba todas: va el nombre en letras.
//  - Solo lectura: correo y Facebook guardados de La Espiga (62zsfr) y Sushi BaRa (zewrfc); estado de Pizza & Corre (2ww53h).
import fs from 'node:fs/promises';
import path from 'node:path';
import * as pdb from './db.js';
import * as edb from '../entrevista/db.js';

const L = (t) => console.log(`[pedidos-23dic] ${t}`);
const logoEn = (html) => {
  const m = String(html).match(/<img\b[^>]*class="[^"]*\blogo[^"]*"[^>]*>|<img\b[^>]*data-logo-operadora[^>]*>/i);
  return m ? (m[0].match(/\bsrc="([^"]+)"/i) || [])[1]?.split('/').pop() || 'sí' : 'no';
};

/** Lista para corregir17UnaVez: las propuestas a la vista de cada negocio. */
export function listaDe(negocios, visiblesDe) {
  return negocios.flatMap((n) => visiblesDe(n).map((o) => ({ folio: n.folio, numero: o.i, letra: o.letra })));
}

export async function logosReales({ clave = 'logos_reales_23dic', folios = ['pkmbak', '6yg3pc'] } = {}) {
  if (!pdb.activo()) return;
  const { visibles } = await import('./rutas.js');
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const negocios = [];
  for (const f of folios) {
    const n = await pdb.porFolio(f);
    if (!n) { L(`${f} no existe`); continue; }
    negocios.push(n);
    const assets = n.entrevista_id ? await edb.assetsDe(n.entrevista_id) : [];
    L(`${f} ${n.nombre}: logos guardados ${assets.filter((a) => a.tipo === 'logo' || a.analisis?.tipo === 'logo' || a.analisis?.logo).map((a) => `${a.id} ${a.clave} tipo=${a.tipo} origen=${a.origen || '-'} usar=${a.usar} · ${(a.nota || a.descripcion_ia || '').slice(0, 60)}`).join(' | ') || 'ninguno'} · redes ${JSON.stringify(n.redes || {}).slice(0, 200)}`);
    for (const o of visibles(n)) L(`${f} propuesta ${o.i} (${o.letra}): logo ${logoEn(await fs.readFile(path.join(DIR_PROPUESTAS, n.token, `${o.letra}.html`), 'utf8').catch(() => ''))}`);
  }
  const { corregir17UnaVez } = await import('./corregir_17.js');
  await corregir17UnaVez({ clave, lista: listaDe(negocios, visibles) });
}

export async function seisNuevas({ folios = ['bggac4', 'vamgfr'] } = {}) {
  if (!pdb.activo()) return;
  const { visibles } = await import('./rutas.js');
  const { completarAprobadasUnaVez } = await import('./rehacer_aprobadas.js');
  for (const f of folios) {
    const n = await pdb.porFolio(f);
    if (!n) { L(`${f} no existe`); continue; }
    const giro = n.entrevista_id ? (await edb.obtener(n.entrevista_id).catch(() => null))?.brief?.negocio?.arquetipo : null;
    L(`${f} ${n.nombre}: giro ${giro || '-'} · a la vista ${visibles(n).length} · tiene ${(n.opciones || []).map((o) => o.letra).join(',')} · ocultas ${JSON.stringify(n.ocultas || [])}`);
    if (giro !== 'restaurante') { L(`${f}: no es restaurante, no se completa`); continue; }
    await completarAprobadasUnaVez({ clave: `completar_seis_${f}_23dic`, folio: f, hasta: 6 });
  }
}

export async function revisarDatos() {
  if (!pdb.activo()) return;
  const { visibles } = await import('./rutas.js');
  for (const f of ['62zsfr', 'zewrfc', '2ww53h']) {
    const n = await pdb.porFolio(f);
    if (!n) { L(`${f} no existe`); continue; }
    const e = n.entrevista_id ? await edb.obtener(n.entrevista_id).catch(() => null) : null;
    L(`datos ${f} ${n.nombre}: correo ${n.correo || '-'} · web ${n.web || n.sitio || '-'} · redes ${JSON.stringify(n.redes || {}).slice(0, 400)} · brief redes ${JSON.stringify(e?.brief?.contacto?.redes || {})} · brief correo ${e?.brief?.contacto?.email || '-'} · maps ${n.maps_url || '-'}`);
    L(`datos ${f}: opciones ${(n.opciones || []).map((o, k) => `${k + 1}=${o.letra}`).join(',')} · ocultas ${JSON.stringify(n.ocultas || [])} · a la vista ${visibles(n).map((o) => `${o.i}=${o.letra}`).join(',')} · revisión ${JSON.stringify(n.revision || n.revision_auto || null)?.slice(0, 600)}`);
  }
}

/** Solo lectura: por qué no se arman las propuestas de un negocio (eventos revision_opciones y opciones_retenidas). */
export async function diagnostico({ folios = ['bggac4', 'vamgfr'], limite = 8 } = {}) {
  const D = (t) => console.log(`[diag-23dic] ${t}`);
  for (const f of folios) {
    const n = await pdb.porFolio(f).catch(() => null);
    if (!n) { D(`${f} no existe`); continue; }
    const e = await edb.obtener(n.entrevista_id).catch(() => null);
    const a = await edb.assetsDe(n.entrevista_id).catch(() => []);
    D(`${f} ${n.nombre}: entrevista ${n.entrevista_id} · brief ${e?.brief ? 'sí' : 'no'} · arquetipo ${e?.brief?.negocio?.arquetipo || '-'} · assets ${a.length} (usar ${a.filter((x) => x.usar !== false).length}) · tipos ${JSON.stringify(a.reduce((m, x) => ({ ...m, [x.tipo || '?']: (m[x.tipo || '?'] || 0) + 1 }), {}))}`);
    const r = await edb.q(`SELECT tipo, datos, creado FROM eventos WHERE entrevista_id = $1 AND tipo IN ('revision_opciones','opciones_retenidas') ORDER BY id DESC LIMIT $2`, [n.entrevista_id, limite]).catch((err) => { D(`${f} eventos: ${err.message}`); return { rows: [] }; });
    for (const ev of r.rows) {
      const d = ev.datos || {};
      const rev = (d.revision || []).map((x) => `${x.letra}${x.ok ? ' ok' : ''} med=${x.medibles}: ${(x.problemas || []).slice(0, 3).join(' / ').slice(0, 400)}`).join(' | ');
      D(`${f} ${ev.tipo} ${ev.creado ? new Date(ev.creado).toISOString() : ''} intento=${d.intento ?? '-'} sin_defectos=${JSON.stringify(d.sin_defectos || [])} ${rev}`);
    }
  }
}

/** Solo lectura: en qué parte de sus datos aparece una frase (23-dic-2026: "hecha a mano" en Osteria Piccoli). */
export async function dondeDice({ folio = 'bggac4', patron = /hech[oa]s?\s+a\s+mano|artesanal|casera/i } = {}) {
  const D = (t) => console.log(`[donde-dice] ${folio} ${t}`);
  const n = await pdb.porFolio(folio).catch(() => null);
  const e = n?.entrevista_id ? await edb.obtener(n.entrevista_id).catch(() => null) : null;
  if (!e?.brief) { D('sin brief'); return; }
  const hallados = [];
  const rec = (x, ruta) => {
    if (typeof x === 'string') { if (patron.test(x)) hallados.push(`${ruta}: ${x.slice(0, 300)}`); return; }
    if (Array.isArray(x)) x.forEach((v, i) => rec(v, `${ruta}[${i}]`));
    else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) rec(v, ruta ? `${ruta}.${k}` : k);
  };
  rec(e.brief, 'brief');
  const a = await edb.assetsDe(n.entrevista_id).catch(() => []);
  for (const x of a) rec({ descripcion: x.descripcion_ia, nota: x.nota }, `asset ${x.id}`);
  D(hallados.length ? hallados.join(' || ') : 'no aparece en el brief ni en las fotos');
}

/**
 * Osteria Piccoli (23-dic-2026): la foto de la charola caprese está dos veces (de Google y de su Facebook, archivos
 * distintos) y salía repetida en sus propuestas. Se deja fuera la copia y se rehacen sus propuestas a la vista, ya sin
 * "Pasta hecha a mano" (venía solo de textos nuestros de antes, no de sus datos). Coyote Maya: la foto del platillo con
 * cerveza (asset 84) salía recortada sin fondo, como mancha borrosa; se deja fuera y se rehacen sus 6.
 */
export async function osteriaSinRepetidaUnaVez({ clave = 'osteria_sin_repetida_23dic', folio = 'bggac4', fuera = [886] } = {}) {
  if (!pdb.activo()) return;
  const n = await pdb.porFolio(folio);
  if (!n?.entrevista_id) return;
  const hecho = (await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length > 0;
  if (!hecho) {
    await edb.q(`UPDATE assets SET usar = false WHERE entrevista_id = $1 AND id = ANY($2::int[])`, [n.entrevista_id, fuera]);
    await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor`, [clave, JSON.stringify({ fuera })]);
    L(`${folio} foto repetida fuera: ${fuera.join(',')}`);
  }
  const { visibles } = await import('./rutas.js');
  const m = await import('./rehacer_aprobadas.js');
  for (const o of visibles(n)) await m.rehacerMontejoAJUnaVez({ clave: `${clave}_${o.letra.toLowerCase()}`, folio, letra: o.letra, mantener: true });
}

/** Pone al día la hoja de estilos del relleno en las propuestas de un negocio, sin tocar nada más del archivo
 * (23-dic-2026, Coyote Maya AK: el relleno de "Más de nosotros" salía altísimo con un hueco blanco al lado). */
export async function rellenoProporcionUnaVez({ clave = 'coyote_relleno_43_23dic', folio = 'vamgfr' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  const n = await pdb.porFolio(folio);
  if (n?.token) {
    const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
    const { conCssRelleno } = await import('../generador/imagenes_repetidas.js');
    const dir = path.join(DIR_PROPUESTAS, n.token);
    for (const f of await fs.readdir(dir).catch(() => [])) {
      if (!f.endsWith('.html')) continue;
      const archivo = path.join(dir, f);
      const html = await fs.readFile(archivo, 'utf8').catch(() => null);
      if (!html || !html.includes('class="foto-pendiente"')) continue;
      const nuevo = conCssRelleno(html);
      if (nuevo === html) continue;
      await fs.writeFile(archivo, nuevo, 'utf8');
      L(`${folio} ${f}: hoja del relleno al día (proporción 4:3)`);
    }
  }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
}

/** Cambia propuestas a la vista por plantillas aprobadas de restaurante (23-dic-2026, Coyote Maya: la 11 "Hogaza" y la 12
 * "I" salieron con fallas a la vista). Las que salen se ocultan, no se borran; se completan las que faltan para llegar a
 * `hasta` con las letras dadas, en ese orden. No le escribe a nadie ni aprueba nada para envío. */
export async function cambiarPorAprobadasUnaVez({ clave = 'coyote_cambio_cc_i_23dic', folio = 'vamgfr', fuera = ['CC', 'I'], letras = ['AI', 'AJ', 'CF', 'CG'], hasta = 6 } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  const { APROBADAS_RESTAURANTE, completarAprobadas } = await import('./rehacer_aprobadas.js');
  let r = null;
  try {
    const n = await pdb.porFolio(folio);
    if (!n) { L(`${folio} no existe`); return; }
    const noAprobadas = letras.filter((l) => !APROBADAS_RESTAURANTE.includes(l));
    if (noAprobadas.length) { L(`${folio}: ${noAprobadas.join(',')} no están aprobadas; no se cambia nada`); return; }
    const nums = (n.opciones || []).map((o, k) => (fuera.includes(o.letra) ? k + 1 : null)).filter(Boolean);
    const ocultas = [...new Set([...(n.ocultas || []).map(Number), ...nums])].sort((a, b) => a - b);
    await pdb.actualizar(n.id, { ocultas });
    L(`${folio} ${n.nombre}: ocultas ahora ${JSON.stringify(ocultas)} (salen ${fuera.join(',')} = ${nums.join(',')})`);
    r = await completarAprobadas(await pdb.porId(n.id), { letras, hasta, mantenerSinFallasTecnicas: true });
    const f = await pdb.porId(n.id);
    L(`${folio}: agregadas ${r.agregadas.map((a) => `${a.numero}=${a.letra}${a.mantenida ? ' (mantenida)' : ''}`).join(', ') || 'ninguna'}${r.siguenFaltando?.length ? ` · no pasan ${r.siguenFaltando.map((x) => `${x.letra} (${x.motivos.join('; ')})`).join(' | ')}` : ''} · lista ${(f.opciones || []).map((o, k) => `${k + 1}=${o.letra}`).join(', ')} · ocultas ${JSON.stringify(f.ocultas || [])}`);
  } catch (err) { console.error('[pedidos-23dic] cambiar', folio, err.message); }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, JSON.stringify(r ? { agregadas: r.agregadas, siguenFaltando: r.siguenFaltando } : null)]);
}

/** Solo lee (23-dic-2026, Coyote Maya): por qué una letra no salió al completar. Escribe en la bitácora lo que la revisión
 * de las propuestas guardó sobre esa letra en los últimos intentos. No cambia nada. */
export async function porQueNoSalioUnaVez({ clave = 'diag_vamgfr_aj_23dic', folio = 'vamgfr', letra = 'AJ', limite = 8 } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  try {
    const n = await pdb.porFolio(folio);
    if (!n?.entrevista_id) return;
    const r = await edb.q(`SELECT creado, datos FROM eventos WHERE entrevista_id = $1 AND tipo = 'revision_opciones' ORDER BY id DESC LIMIT 40`, [n.entrevista_id]).catch(async () => edb.q(`SELECT datos FROM eventos WHERE entrevista_id = $1 AND tipo = 'revision_opciones' ORDER BY id DESC LIMIT 40`, [n.entrevista_id]));
    let vistos = 0;
    for (const fila of r.rows) {
      const d = typeof fila.datos === 'string' ? JSON.parse(fila.datos) : fila.datos;
      const v = (d?.revision || []).find((x) => x.letra === letra);
      const genero = (d?.sin_defectos || []).includes(letra) || (d?.pasan || []).includes(letra) || v;
      if (!genero) continue;
      L(`${folio} ${letra} ${fila.creado ? new Date(fila.creado).toISOString() : ''} intento ${d.intento}: ${v ? `ok=${v.ok} medibles=${v.medibles} · ${(v.problemas || []).slice(0, 4).join(' | ').slice(0, 700)}` : 'sin revisión guardada'} · sin defectos: ${(d.sin_defectos || []).join(',')}`);
      if (++vistos >= limite) break;
    }
    if (!vistos) L(`${folio} ${letra}: ningún intento guardado con esa letra (${r.rows.length} revisiones vistas)`);
  } catch (err) { console.error('[pedidos-23dic] por qué no salió', folio, letra, err.message); }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
}

/** Vuelve a buscar fotos repetidas en las propuestas a la vista de un negocio, ahora también por el centro de la foto
 * (23-dic-2026, Coyote Maya Bistró: los chilaquiles salían dos veces, una copia recortada). Cambia la copia por el relleno
 * y no toca nada más del archivo. No le escribe a nadie. */
export async function repetidasPorCentroUnaVez({ clave = 'coyote_centro_23dic', folio = 'vamgfr' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  try {
    const n = await pdb.porFolio(folio);
    if (n?.token && n.entrevista_id) {
      const e = await edb.obtener(n.entrevista_id);
      const mat = await (await import('../generador/materiales.js')).procesarMateriales(e.id, e.brief, { aceptarLoQueHay: true });
      const logos = [mat?.logo?.url, ...Object.values(mat?.logo?.tenidos || {})].filter(Boolean);
      const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
      const { sinRepetidasPorHuella } = await import('../generador/imagenes_repetidas.js');
      const { visibles } = await import('./rutas.js');
      for (const o of visibles(n)) {
        const archivo = path.join(DIR_PROPUESTAS, n.token, `${o.letra}.html`);
        const html = await fs.readFile(archivo, 'utf8').catch(() => null);
        if (!html) continue;
        const r = await sinRepetidasPorHuella(html, { logos, negocio: e.brief?.negocio || null });
        if (r.quitadas) await fs.writeFile(archivo, r.html, 'utf8');
        L(`${folio} ${o.letra}: ${r.quitadas} foto(s) repetida(s) por el centro cambiadas por relleno`);
      }
    }
  } catch (err) { console.error('[pedidos-23dic] repetidas por centro', folio, err.message); }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
}

/** Solo lee (23-dic-2026, Coyote Maya Bistró): cada foto del archivo con su excepción, si es nuestra en disco y sus
 * huellas, para ver por qué los chilaquiles repetidos no se detectan. No cambia nada. */
export async function fotosDeUnaVez({ clave = 'diag_vamgfr_ai_fotos_23dic', folio = 'vamgfr', letra = 'AI' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  try {
    const n = await pdb.porFolio(folio);
    const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
    const IR = await import('../generador/imagenes_repetidas.js');
    const { rutaLocal } = await import('../imagenes.js');
    const html = await fs.readFile(path.join(DIR_PROPUESTAS, n.token, `${letra}.html`), 'utf8');
    const imgs = IR.imagenesEn(html);
    L(`${folio} ${letra}: ${imgs.length} imágenes`);
    for (const o of imgs) {
      const k = IR.claveUrl(o.src);
      const h = await IR.huellaDe(k).catch(() => null);
      const c = await IR.huellaCentroDe(k).catch(() => null);
      const sec = [...o.ancestros].reverse().find((a) => a.name === 'section');
      const papa = o.ancestros[o.ancestros.length - 1];
      L(`${folio} ${letra} · ${o.tipo} ${k.slice(-48)} · exenta=${IR.exenta(o, {}) || '-'} · disco=${rutaLocal(k) ? 'sí' : 'no'} · h=${typeof h === 'bigint' ? h.toString(16) : h} · c=${typeof c === 'bigint' ? c.toString(16) : c} · sección=${sec ? (sec.attrs.match(/id="([^"]+)"/) || [])[1] || (sec.attrs.match(/class="([^"]+)"/) || [])[1] || '?' : '-'} · padre=${papa ? `${papa.name}.${(papa.attrs.match(/class="([^"]+)"/) || [])[1] || ''}` : '-'} · attrs=${o.el.attrs.replace(/\s+/g, ' ').slice(0, 160)}`);
    }
  } catch (err) { console.error('[pedidos-23dic] fotos de', folio, letra, err.message); }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
}

/** Quita una palabra que los datos del negocio no respaldan (23-dic-2026, Coyote Maya: "Comida yucateca auténtica" en
 * Estrellas y Taberna; nada en sus datos dice "auténtica"). El título grande se vuelve a armar con el mismo acomodo de su
 * plantilla; en el resto del texto solo se quita la palabra. No toca nada más ni le escribe a nadie. */
export function sinPalabra(html, palabra = /auténtic[ao]s?/i) {
  let s = String(html || '');
  let cambios = 0;
  const quitar = (t) => t.replace(new RegExp(`\\s+${palabra.source}(?=[\\s.,;:!?)]|$)`, 'giu'), '').replace(new RegExp(`^${palabra.source}\\s+`, 'iu'), '');
  s = s.replace(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/gi, (todo, attrs, dentro) => {
    const texto = dentro.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (!palabra.test(texto)) return todo;
    cambios++;
    const nuevo = quitar(texto);
    if (/\beg-tit\b/.test(attrs)) {
      const ps = nuevo.split(/\s+/).filter(Boolean);
      const n = Math.min(3, ps.length);
      const por = Math.ceil(ps.length / n);
      const rs = [];
      for (let k = 0; k < ps.length; k += por) rs.push(ps.slice(k, k + por).join(' '));
      return `<h1${attrs}>${ps.length < 2 ? `<b>${nuevo}</b>` : rs.map((r, k) => (k === rs.length - 1 ? `<b>${r}</b>` : `<span class="eg-cont">${r}</span>`)).join('<br>')}</h1>`;
    }
    return `<h1${attrs}>${nuevo}</h1>`;
  });
  // Resto del texto visible, el título de la pestaña y las descripciones (sin tocar estilos ni scripts).
  s = s.replace(/(<(script|style)\b[\s\S]*?<\/\2>)|>([^<]+)</g, (todo, bloque, _t, texto) => {
    if (bloque) return todo;
    if (!palabra.test(texto)) return todo;
    cambios++;
    return `>${quitar(texto)}<`;
  });
  s = s.replace(/(<meta\b[^>]*\bcontent=")([^"]*)(")/gi, (todo, a, c, b) => (palabra.test(c) ? (cambios++, `${a}${quitar(c)}${b}`) : todo));
  return { html: s, cambios };
}

export async function sinAutenticaUnaVez({ clave = 'coyote_sin_autentica_23dic', folio = 'vamgfr' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  try {
    const n = await pdb.porFolio(folio);
    const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
    const { visibles } = await import('./rutas.js');
    for (const o of visibles(n)) {
      const archivo = path.join(DIR_PROPUESTAS, n.token, `${o.letra}.html`);
      const html = await fs.readFile(archivo, 'utf8').catch(() => null);
      if (!html) continue;
      const r = sinPalabra(html);
      if (r.cambios) await fs.writeFile(archivo, r.html, 'utf8');
      L(`${folio} ${o.letra}: "auténtica" quitada en ${r.cambios} lugar(es)`);
    }
  } catch (err) { console.error('[pedidos-23dic] sin auténtica', folio, err.message); }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
}
