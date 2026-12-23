// Rehacer las propuestas de un negocio solo con plantillas aprobadas (14-dic-2026, Sebastián sobre Café Montejo:
// "con todas las modificaciones rehaz todas las propuestas de 'cafe montejo' y no uses las opciones de la 'a' la 'g'").
// Se generan de nuevo las letras pedidas (aunque al negocio le falte material: lo que falte lleva el ejemplo ilustrativo),
// se copian a su mismo token (misma liga), se revisan con capturas y se corrigen una vez. Las que pasan reemplazan su
// lista; la lista anterior, las ocultas y los puntajes quedan respaldados en prospeccion.config y los archivos viejos
// siguen en disco. No le escribe a nadie: ni a la operadora ni al negocio.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';
import { copiarDiseno } from './mas_propuestas.js';

// 17-dic-2026: después de las 4 de restaurante, la P y las generales que sirven a restaurantes (Sebastián: "apruébalas todas").
import { giro as GIRO_RESTAURANTE } from '../generador/giros/restaurante.js';
// 17-dic-2026: CD Pizarra, CE Rincón, CF Taberna y CG Once (nuevas de restaurante, aprobadas) van después de AG/AI/AJ/AK.
export const APROBADAS_RESTAURANTE = ['AG', 'AI', 'AJ', 'AK', 'CD', 'CE', 'CF', 'CG', 'P', ...(GIRO_RESTAURANTE.variantes.base.generales || [])];
/** Las 6 primeras: las que se generan al rehacer un restaurante (mínimo 6 por negocio). */
export const SEIS_RESTAURANTE = APROBADAS_RESTAURANTE.slice(0, 6);
/** Las 4 de restaurante (AG, AI, AJ, AK): lo que se completaba antes del 17-dic-2026, si no se piden otras. */
export const CUATRO_RESTAURANTE = APROBADAS_RESTAURANTE.slice(0, 4);

/** Cuánto material propio tiene el negocio (para saber por qué no le salían las aprobadas). */
export function resumenMaterial(mat = {}) {
  const fotos = (mat.fotos || []).filter((x) => !x.sin_fondo && x.tipo !== 'foto_producto');
  return {
    portada: mat.hero?.url ? 1 : 0, local: (mat.local || []).length, trabajos: (mat.trabajos || []).length, fotos: fotos.length,
    productos_con_foto: (mat.fotos || []).filter((x) => x.sin_fondo || x.tipo === 'foto_producto').length,
    menu: String(mat.menu_texto || '').trim().length,
  };
}

async function generar(e, mat, letras, mostrar) {
  try {
    const m = await mostrar(e, e.brief, mat, { solo: letras, minimoLimpias: 1 });
    return [{ token: m.propuestas.token, opciones: m.propuestas.opciones || [] }];
  } catch (err) {
    if (letras.length === 1) { console.error(`[aprobadas] ${letras[0]} no se pudo armar: ${err.message}`); return []; }
    console.error(`[aprobadas] juntas no se armaron (${err.message}); van una por una`);
    const out = [];
    for (const l of letras) out.push(...await generar(e, mat, [l], mostrar));
    return out;
  }
}

/** → {material, agregadas:[{numero, letra}], rechazadas:[{letra, motivos}], antes:[letras]} */
export async function rehacerConAprobadas(n, { letras = SEIS_RESTAURANTE, ...deps } = {}) {
  const { DIR_PROPUESTAS } = deps.dir ? { DIR_PROPUESTAS: deps.dir } : await import('../generador/propuestas_html.js');
  const RA = deps.ra || await import('./revision_auto.js');
  const mostrar = deps.mostrar || (await import('../entrevista/propuestas.js')).mostrar;
  const procesar = deps.procesarMateriales || (await import('../generador/materiales.js')).procesarMateriales;
  const corregir = deps.corregir || (await import('../generador/revision_visual.js')).corregirUna;
  if (!n?.token || !n.entrevista_id) throw new Error('el negocio no tiene propuestas');
  const e = deps.entrevista || await edb.obtener(n.entrevista_id);
  if (!e?.brief) throw new Error('no se encontró su entrevista');
  const mat = await procesar(e.id, e.brief, { aceptarLoQueHay: true });
  const material = resumenMaterial(mat);
  console.log(`[aprobadas] ${n.folio} ${n.nombre}: material ${JSON.stringify(material)}; antes ${(n.opciones || []).map((o) => o.letra).join(',')}`);
  // letras null: las que el generador escoge para su giro (14-dic-2026, negocios que no son restaurante); nunca las A–F.
  const tandas = letras ? await generar(e, mat, letras, mostrar)
    : await mostrar(e, e.brief, mat, { minimoLimpias: 1 }).then((m) => [{ token: m.propuestas.token, opciones: m.propuestas.opciones || [] }]).catch((err) => { console.error(`[aprobadas] ${n.folio} no se armaron: ${err.message}`); return []; });
  const sirve = (l) => (letras ? letras.includes(l) : !/^[A-F]$/.test(l));
  const candidatas = [];
  for (const t of tandas) {
    for (const o of t.opciones) {
      if (!sirve(o.letra) || candidatas.some((c) => c.letra === o.letra)) continue;
      const copiados = await copiarDiseno(DIR_PROPUESTAS, t.token, n.token, o.letra, { sobreescribir: true });
      if (copiados.includes(`${o.letra}.html`)) candidatas.push({ letra: o.letra, nombre: o.nombre, url: String(o.url).split(t.token).join(n.token), completa: o, tokenNuevo: t.token });
    }
  }
  console.log(`[aprobadas] ${n.folio}: el generador entregó ${candidatas.map((c) => c.letra).join(',') || 'ninguna'}`);
  const prueba = { ...n, ocultas: [], opciones: candidatas.map(({ letra, nombre, url }) => ({ letra, nombre, url })) };
  const fotos = deps.fotos !== undefined ? deps.fotos : await (await import('./logo_propuestas.js')).fotosDelNegocio(n).catch(() => []);
  const revisar = (numero, c) => RA.revisarOpcion(prueba, { numero, letra: c.letra, url: c.url }, { fotos }).catch((err) => ({ ok: false, motivos: [`no se pudo revisar: ${err.message}`] }));
  const agregadas = [], rechazadas = [];
  for (const [k, c] of candidatas.entries()) {
    let r = await revisar(k + 1, c);
    const corregibles = (r.motivos || []).filter((x) => !/no se pudo revisar|no se encontró el archivo|fotos del negocio|se repite \d+ veces|foto repetida/.test(x));
    if (!r.ok && corregibles.length) {
      const archivo = path.join(DIR_PROPUESTAS, n.token, `${c.letra}.html`);
      const caps = (r.capturas || []).slice(0, 1).map((u) => ({ url: u, vista: 'celular' })).concat((r.capturas || []).slice(-1).map((u) => ({ url: u, vista: 'computadora' })));
      const arreglo = await corregir({ letra: c.letra, nombre: `Propuesta ${k + 1}`, url: c.url, archivo }, corregibles, caps).catch(() => false);
      if (arreglo) {
        const otra = await revisar(k + 1, c);
        if (otra.ok) r = otra; else await fs.writeFile(arreglo.archivo, arreglo.original, 'utf8').catch(() => {});
      }
    }
    console.log(`[aprobadas] ${n.folio} ${c.letra}: ${r.ok ? 'pasa' : `no pasa (${(r.motivos || []).slice(0, 3).join('; ')})`}`);
    if (r.ok) { agregadas.push(c); continue; }
    // Última vuelta sin A–F (14-dic-2026): se queda la nueva si las comprobaciones con código no le encuentran fallas,
    // aunque la IA objete (como con la AJ de Café Montejo). La revisión la deja dudosa y no sale sin que Sebastián la vea.
    if (deps.mantenerSinFallasTecnicas) {
      const { objetivas, FALLAS_TECNICAS } = deps.objetivas ? deps : await import('../generador/revision_visual.js');
      const obj = await objetivas(c.url).catch(() => null);
      const tecnicas = obj ? obj.problemas.filter((p) => FALLAS_TECNICAS.test(p)) : null;
      if (tecnicas && !tecnicas.length) { console.log(`[aprobadas] ${n.folio} ${c.letra}: se queda (sin fallas técnicas)`); agregadas.push({ ...c, mantenida: true }); continue; }
    }
    rechazadas.push({ letra: c.letra, motivos: (r.motivos || []).slice(0, 3) });
  }
  const antes = (n.opciones || []).map((o) => o.letra);
  if (agregadas.length) {
    const fresco = await pdb.porId(n.id);
    if (fresco.token !== n.token) throw new Error('el token del negocio cambió mientras se generaban');
    await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT (clave) DO NOTHING`,
      [`${deps.claveRespaldo || 'opciones_antes_aprobadas'}_${n.folio}`, JSON.stringify({ fecha: new Date().toISOString(), opciones: fresco.opciones || [], ocultas: fresco.ocultas || [], puntajes: fresco.puntajes || {} })]);
    const opciones = agregadas.map(({ letra, nombre, url }) => ({ letra, nombre, url }));
    await pdb.actualizar(n.id, { opciones, ocultas: [], puntajes: {} });
    const e2 = await edb.obtener(n.entrevista_id);
    const p = e2?.brief?.marca?.propuestas;
    if (p && p.token === n.token) {
      const final = { ...e2.brief, marca: { ...e2.brief.marca, propuestas: { ...p, opciones: agregadas.map((c) => ({ ...c.completa, url: c.url })), usados: [...(p.usados || []), ...new Set(agregadas.map((c) => c.tokenNuevo))] } } };
      await edb.guardar(e2.id, { brief: final });
    }
  }
  return { material, antes, agregadas: agregadas.map((c, k) => ({ numero: k + 1, letra: c.letra, mantenida: !!c.mantenida })), rechazadas };
}

/** Completa las aprobadas que le faltan a un negocio (sin tocar las que ya tiene): hasta `intentos` vueltas por letra,
 * porque las fotos y los ejemplos ilustrativos cambian en cada vuelta. Las que pasan se agregan al final de su lista.
 * Con `mantenerSinFallasTecnicas` (16-dic-2026, Santa Albahaca), si tras las vueltas una sigue sin pasar solo por objeciones
 * de la IA y las comprobaciones con código no le encuentran fallas, se agrega también (como la AJ de Café Montejo); queda
 * marcada como mantenida y Sebastián la revisa antes de que salga.
 * → {faltaban:[letras], agregadas:[{numero, letra, mantenida}], siguenFaltando:[{letra, motivos}]} */
// hasta (17-dic-2026, Sebastián: "mínimo 6"): con hasta, se agregan letras de la lista en orden, de pocas en pocas, solo
// hasta que el negocio tenga esas propuestas a la vista (sin contar las ocultas); la que no pasa deja su lugar a la siguiente.
export async function completarAprobadas(n, { letras = CUATRO_RESTAURANTE, intentos = 3, mantenerSinFallasTecnicas = false, hasta = null, ...deps } = {}) {
  const { DIR_PROPUESTAS } = deps.dir ? { DIR_PROPUESTAS: deps.dir } : await import('../generador/propuestas_html.js');
  const RA = deps.ra || await import('./revision_auto.js');
  const mostrar = deps.mostrar || (await import('../entrevista/propuestas.js')).mostrar;
  const procesar = deps.procesarMateriales || (await import('../generador/materiales.js')).procesarMateriales;
  const corregir = deps.corregir || (await import('../generador/revision_visual.js')).corregirUna;
  const copiar = deps.copiar || copiarDiseno;
  const db = deps.db || pdb;
  const ent = deps.edb || edb;
  const escribir = deps.escribir || ((f, t) => fs.writeFile(f, t, 'utf8'));
  if (!n?.token || !n.entrevista_id) throw new Error('el negocio no tiene propuestas');
  const e = deps.entrevista || await ent.obtener(n.entrevista_id);
  if (!e?.brief) throw new Error('no se encontró su entrevista');
  const tiene = (n.opciones || []).map((o) => o.letra);
  const faltaban = letras.filter((l) => !tiene.includes(l));
  let faltan = [...faltaban];
  const ultimos = {};
  const ultimaCandidata = {};
  const agregadas = [];
  const fotos = deps.fotos !== undefined ? deps.fotos : await (await import('./logo_propuestas.js')).fotosDelNegocio(n).catch(() => []);
  const agregar = async (c, mantenida = false) => {
    const fresco = await db.porId(n.id);
    if (fresco.token !== n.token) throw new Error('el token del negocio cambió mientras se generaban');
    faltan = faltan.filter((l) => l !== c.letra);
    if ((fresco.opciones || []).some((x) => x.letra === c.letra)) return;
    await db.actualizar(n.id, { opciones: [...(fresco.opciones || []), { letra: c.letra, nombre: c.nombre, url: c.url }] });
    const e2 = await ent.obtener(n.entrevista_id);
    const p = e2?.brief?.marca?.propuestas;
    if (p && p.token === n.token && !(p.opciones || []).some((x) => x.letra === c.letra)) {
      await ent.guardar(e2.id, { brief: { ...e2.brief, marca: { ...e2.brief.marca, propuestas: { ...p, opciones: [...(p.opciones || []), { ...c.completa, url: c.url }], usados: [...(p.usados || []), c.tokenNuevo] } } } });
    }
    agregadas.push({ numero: (fresco.opciones || []).length + 1, letra: c.letra, mantenida });
  };
  const visibles = async () => { const f = await db.porId(n.id); return (f.opciones || []).length - (f.ocultas || []).length; };
  const descartadas = [];
  let mat = null;
  for (let vuelta = 1; (hasta ? vuelta <= intentos + letras.length : vuelta <= intentos) && faltan.length; vuelta++) {
    let lote = faltan;
    if (hasta) {
      const faltanVer = hasta - await visibles();
      if (faltanVer <= 0) break;
      lote = faltan.slice(0, faltanVer);
    }
    mat = mat || await procesar(e.id, e.brief, { aceptarLoQueHay: true });
    const tandas = await generar(e, mat, lote, mostrar);
    // Con hasta, la letra del lote que no se agregó deja su lugar a la siguiente de la lista.
    const quitarLote = () => { if (hasta) { for (const l of lote) if (faltan.includes(l)) { descartadas.push(l); faltan = faltan.filter((x) => x !== l); } } };
    for (const t of tandas) {
      for (const o of t.opciones) {
        if (!faltan.includes(o.letra)) continue;
        const copiados = await copiar(DIR_PROPUESTAS, t.token, n.token, o.letra, { sobreescribir: true });
        if (!copiados.includes(`${o.letra}.html`)) continue;
        // La misma foto con dos nombres de archivo (23-dic-2026, Coyote Maya: Bistró y Cantina no pasaban por la foto de la
        // plaza repetida): igual que en rehacerLetra, la copia se cambia por el relleno antes de revisar.
        {
          const archivoH = path.join(DIR_PROPUESTAS, n.token, `${o.letra}.html`);
          const huella = deps.sinRepetidasPorHuella || (await import('../generador/imagenes_repetidas.js')).sinRepetidasPorHuella;
          const html0 = await fs.readFile(archivoH, 'utf8').catch(() => null);
          if (html0 != null) {
            const logos = [mat?.logo?.url, ...Object.values(mat?.logo?.tenidos || {})].filter(Boolean);
            const sh = await huella(html0, { logos, negocio: e.brief?.negocio || null }).catch(() => ({ html: html0, quitadas: 0 }));
            if (sh.quitadas) { await escribir(archivoH, sh.html); console.log(`[aprobadas] ${n.folio} vuelta ${vuelta} ${o.letra}: ${sh.quitadas} foto(s) repetida(s) con otro nombre cambiadas por relleno`); }
          }
        }
        const c = { letra: o.letra, nombre: o.nombre, url: String(o.url).split(t.token).join(n.token), completa: o, tokenNuevo: t.token };
        const actual = await db.porId(n.id);
        const numero = (actual.opciones || []).length + 1;
        const prueba = { ...actual, opciones: [...(actual.opciones || []), { letra: c.letra, nombre: c.nombre, url: c.url }] };
        const revisar = () => RA.revisarOpcion(prueba, { numero, letra: c.letra, url: c.url }, { fotos }).catch((err) => ({ ok: false, motivos: [`no se pudo revisar: ${err.message}`] }));
        let r = await revisar();
        const corregibles = (r.motivos || []).filter((x) => !/no se pudo revisar|no se encontró el archivo|fotos del negocio|se repite \d+ veces|foto repetida/.test(x));
        if (!r.ok && corregibles.length) {
          const archivo = path.join(DIR_PROPUESTAS, n.token, `${c.letra}.html`);
          const caps = (r.capturas || []).slice(0, 1).map((u) => ({ url: u, vista: 'celular' })).concat((r.capturas || []).slice(-1).map((u) => ({ url: u, vista: 'computadora' })));
          const arreglo = await corregir({ letra: c.letra, nombre: `Propuesta ${numero}`, url: c.url, archivo }, corregibles, caps).catch(() => false);
          if (arreglo) { const otra = await revisar(); if (otra.ok) r = otra; else await escribir(arreglo.archivo, arreglo.original).catch(() => {}); }
        }
        console.log(`[aprobadas] ${n.folio} vuelta ${vuelta} ${c.letra}: ${r.ok ? 'pasa' : `no pasa (${(r.motivos || []).slice(0, 3).join('; ')})`}`);
        if (!r.ok) { ultimos[c.letra] = (r.motivos || []).slice(0, 3); ultimaCandidata[c.letra] = c; continue; }
        await agregar(c);
      }
    }
    quitarLote();
  }
  if (hasta) faltan = [...descartadas.filter((l) => ultimaCandidata[l] || ultimos[l]), ...faltan.filter(() => false)];
  if (mantenerSinFallasTecnicas && faltan.length) {
    const { objetivas, FALLAS_TECNICAS } = deps.objetivas ? deps : await import('../generador/revision_visual.js');
    for (const l of [...faltan]) {
      if (hasta && await visibles() >= hasta) break;
      const c = ultimaCandidata[l];
      if (!c) continue;
      const obj = await objetivas(c.url).catch(() => null);
      const tecnicas = obj ? obj.problemas.filter((p) => FALLAS_TECNICAS.test(p)) : null;
      if (tecnicas && !tecnicas.length) { console.log(`[aprobadas] ${n.folio} ${l}: se queda (sin fallas técnicas; la IA pide: ${(ultimos[l] || []).join('; ')})`); await agregar(c, true); }
      else ultimos[l] = [...(ultimos[l] || []), ...(tecnicas || ['no se pudo medir'])].slice(0, 4);
    }
  }
  return { faltaban, agregadas, siguenFaltando: faltan.map((l) => ({ letra: l, motivos: ultimos[l] || ['no se pudo armar'] })) };
}

/** Completa a por lo menos las 4 aprobadas de restaurante a un negocio, una vez, marcada al final (16-dic-2026). */
export async function completarAprobadasUnaVez({ clave, folio, mantenerSinFallasTecnicas = true, hasta = null } = {}) {
  if (!pdb.activo()) return null;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return null;
  const n = await pdb.porFolio(folio);
  if (!n) { console.error(`[completar] ${folio} no existe`); return null; }
  let r = null;
  try {
    console.log(`[completar] ${folio} ${n.nombre}: tiene ${(n.opciones || []).map((o) => o.letra).join(',')} · ocultas ${JSON.stringify(n.ocultas || [])}`);
    r = await completarAprobadas(n, { mantenerSinFallasTecnicas, hasta, letras: hasta ? APROBADAS_RESTAURANTE : CUATRO_RESTAURANTE });
    const fresco = await pdb.porId(n.id);
    console.log(`[completar] ${folio} faltaban ${r.faltaban.join(',') || 'ninguna'} · agregadas ${r.agregadas.map((a) => `${a.numero}=${a.letra}${a.mantenida ? ' (mantenida)' : ''}`).join(', ') || 'ninguna'}${r.siguenFaltando.length ? ` · siguen sin pasar ${r.siguenFaltando.map((x) => `${x.letra} (${x.motivos.join('; ')})`).join(' | ')}` : ''} · lista final ${(fresco.opciones || []).map((o, k) => `${k + 1}=${o.letra}`).join(', ')}`);
    if (r.agregadas.length) await (await import('./revision_auto.js')).revisarProspecto(fresco, { reusar: false }).catch((err) => console.error('[completar] revisar', err.message));
    const final = await pdb.porId(n.id);
    console.log(`[completar] ${folio} tras revisar: ocultas ${JSON.stringify(final.ocultas || [])} · visibles ${(final.opciones || []).length - (final.ocultas || []).length}`);
  } catch (err) { console.error('[completar]', folio, err.message); }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, JSON.stringify(r ? { agregadas: r.agregadas, siguenFaltando: r.siguenFaltando } : null)]);
  return r;
}

// Café Montejo: completar AJ y AK (14-dic-2026). La segunda vuelta de rehacer (repetida por un despliegue) dejó solo AG y AI.
export async function completarMontejoUnaVez({ clave = 'completar_montejo_aprobadas_14dic', folio = 'w9dja9' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  if (!(await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = 'rehacer_montejo_aprobadas_14dic'`)).rows.length) return;
  const n = await pdb.porFolio(folio);
  if (!n) return;
  try {
    const r = await completarAprobadas(n);
    console.log(`[aprobadas] ${folio} completar: faltaban ${r.faltaban.join(',') || 'ninguna'} · agregadas ${r.agregadas.map((a) => `${a.numero}=${a.letra}`).join(', ') || 'ninguna'}${r.siguenFaltando.length ? ` · siguen sin pasar ${r.siguenFaltando.map((x) => `${x.letra} (${x.motivos.join('; ')})`).join(' | ')}` : ''}`);
    const fresco = await pdb.porId(n.id);
    console.log(`[aprobadas] ${folio} lista final: ${(fresco.opciones || []).map((o, k) => `${k + 1}=${o.letra}`).join(', ')}`);
    if (r.agregadas.length) await (await import('./revision_auto.js')).revisarProspecto(fresco, { reusar: false }).catch((err) => console.error('[aprobadas] revisar', err.message));
  } catch (err) { console.error('[aprobadas] completar', folio, err.message); }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
}

// Café Montejo (w9dja9), una vez; se marca al final para que un despliegue a media vuelta no la deje sin hacer.
export async function rehacerMontejoUnaVez({ clave = 'rehacer_montejo_aprobadas_14dic', folio = 'w9dja9' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  const n = await pdb.porFolio(folio);
  if (!n) { console.log(`[aprobadas] ${folio} no encontrado`); return; }
  try {
    const r = await rehacerConAprobadas(n);
    console.log(`[aprobadas] ${folio} listo: pasan ${r.agregadas.map((a) => `${a.numero}=${a.letra}`).join(', ') || 'ninguna'}${r.rechazadas.length ? ` · no pasan ${r.rechazadas.map((x) => `${x.letra} (${x.motivos.join('; ')})`).join(' | ')}` : ''} · antes ${r.antes.join(',')}`);
    const RA = await import('./revision_auto.js');
    if (r.agregadas.length) await RA.revisarProspecto(await pdb.porId(n.id), { reusar: false }).catch((err) => console.error('[aprobadas] revisar', err.message));
  } catch (err) { console.error('[aprobadas]', folio, err.message); }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
}

/** Rehace en su mismo lugar (misma liga) una letra de un negocio: hasta `intentos` vueltas; se queda la primera que pasa la
 * revisión y, si ninguna pasa, vuelve el archivo anterior. No toca la lista ni le escribe a nadie.
 * → {ok, vuelta, motivos} */
export async function rehacerLetra(n, letra, { intentos = 3, mantenerSiSinFallasTecnicas = false, ...deps } = {}) {
  const { DIR_PROPUESTAS } = deps.dir ? { DIR_PROPUESTAS: deps.dir } : await import('../generador/propuestas_html.js');
  const RA = deps.ra || await import('./revision_auto.js');
  const mostrar = deps.mostrar || (await import('../entrevista/propuestas.js')).mostrar;
  const procesar = deps.procesarMateriales || (await import('../generador/materiales.js')).procesarMateriales;
  const corregir = deps.corregir || (await import('../generador/revision_visual.js')).corregirUna;
  const k = (n.opciones || []).findIndex((o) => o.letra === letra);
  if (k < 0) throw new Error(`el negocio no tiene la ${letra}`);
  const actual = n.opciones[k];
  const e = deps.entrevista || await edb.obtener(n.entrevista_id);
  if (!e?.brief) throw new Error('no se encontró su entrevista');
  const archivo = path.join(DIR_PROPUESTAS, n.token, `${letra}.html`);
  const antes = await fs.readFile(archivo, 'utf8').catch(() => null);
  const fotos = deps.fotos !== undefined ? deps.fotos : await (await import('./logo_propuestas.js')).fotosDelNegocio(n).catch(() => []);
  const revisar = () => RA.revisarOpcion(n, { numero: k + 1, letra, url: actual.url }, { fotos }).catch((err) => ({ ok: false, motivos: [`no se pudo revisar: ${err.message}`] }));
  let ultimos = [];
  for (let vuelta = 1; vuelta <= intentos; vuelta++) {
    const mat = await procesar(e.id, e.brief, { aceptarLoQueHay: true });
    const tandas = await generar(e, mat, [letra], mostrar);
    const t = tandas.find((x) => x.opciones.some((o) => o.letra === letra));
    if (!t) { ultimos = ['no se pudo armar']; continue; }
    const copiados = await copiarDiseno(DIR_PROPUESTAS, t.token, n.token, letra, { sobreescribir: true });
    if (!copiados.includes(`${letra}.html`)) { ultimos = ['no se pudo copiar']; continue; }
    // La misma foto con dos nombres de archivo (23-dic-2026, Coyote Maya AK): la copia se cambia por el relleno antes de revisar.
    const huella = deps.sinRepetidasPorHuella || (await import('../generador/imagenes_repetidas.js')).sinRepetidasPorHuella;
    const html0 = await fs.readFile(archivo, 'utf8').catch(() => null);
    if (html0 != null) {
      const logos = [mat?.logo?.url, ...Object.values(mat?.logo?.tenidos || {})].filter(Boolean);
      const sh = await huella(html0, { logos, negocio: e.brief?.negocio || null }).catch(() => ({ html: html0, quitadas: 0 }));
      if (sh.quitadas) { await fs.writeFile(archivo, sh.html, 'utf8'); console.log(`[aprobadas] ${n.folio} ${letra} vuelta ${vuelta}: ${sh.quitadas} foto(s) repetida(s) con otro nombre cambiadas por relleno`); }
    }
    let r = await revisar();
    const corregibles = (r.motivos || []).filter((x) => !/no se pudo revisar|no se encontró el archivo|fotos del negocio|se repite \d+ veces|foto repetida/.test(x));
    if (!r.ok && corregibles.length) {
      const caps = (r.capturas || []).slice(0, 1).map((u) => ({ url: u, vista: 'celular' })).concat((r.capturas || []).slice(-1).map((u) => ({ url: u, vista: 'computadora' })));
      const arreglo = await corregir({ letra, nombre: `Propuesta ${k + 1}`, url: actual.url, archivo }, corregibles, caps).catch(() => false);
      if (arreglo) { const otra = await revisar(); if (otra.ok) r = otra; else await fs.writeFile(arreglo.archivo, arreglo.original, 'utf8').catch(() => {}); }
    }
    console.log(`[aprobadas] ${n.folio} ${letra} vuelta ${vuelta}: ${r.ok ? 'pasa' : `no pasa (${(r.motivos || []).slice(0, 4).join('; ')})`}`);
    if (r.ok) return { ok: true, vuelta, motivos: [] };
    ultimos = (r.motivos || []).slice(0, 4);
  }
  // Si la anterior estaba rota con una falla medida con código (p. ej. la portada de la AJ en celular) y la nueva ya no
  // tiene ninguna, se queda la nueva aunque la revisión con IA pida más: es mejor que la rota (14-dic-2026, AJ Montejo).
  if (mantenerSiSinFallasTecnicas) {
    const { objetivas, FALLAS_TECNICAS } = deps.objetivas ? deps : await import('../generador/revision_visual.js');
    const obj = await objetivas(actual.url).catch(() => null);
    const tecnicas = obj ? obj.problemas.filter((p) => FALLAS_TECNICAS.test(p)) : null;
    if (tecnicas && !tecnicas.length) return { ok: false, mantenida: true, vuelta: intentos, motivos: ultimos };
  }
  if (antes != null) await fs.writeFile(archivo, antes, 'utf8').catch(() => {});
  return { ok: false, vuelta: intentos, motivos: ultimos };
}

// Café Montejo AJ (14-dic-2026, Sebastián: portada rota en celular y el analizador no la detectó). Primero deja en el
// registro qué CSS le había puesto la corrección automática y qué dicen ahora las comprobaciones de código; luego la rehace.
export async function rehacerMontejoAJUnaVez({ clave = 'rehacer_montejo_aj_portada_14dic', folio = 'w9dja9', letra = 'AJ', mantener = null } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  const n = await pdb.porFolio(folio);
  if (!n) return;
  try {
    const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
    const html = await fs.readFile(path.join(DIR_PROPUESTAS, n.token, `${letra}.html`), 'utf8').catch(() => '');
    const agente = (html.match(/<style data-correccion="agente">([\s\S]*?)<\/style>/) || [])[1];
    console.log(`[aj-portada] ${folio} ${letra} corrección automática que tenía: ${agente ? agente.trim().replace(/\s+/g, ' ').slice(0, 1500) : 'ninguna'}`);
    const url = (n.opciones || []).find((o) => o.letra === letra)?.url;
    const { objetivas, FALLAS_TECNICAS } = await import('../generador/revision_visual.js');
    const obj = url ? await objetivas(url).catch(() => null) : null;
    console.log(`[aj-portada] ${folio} ${letra} comprobaciones con código sobre la que estaba: ${obj ? (obj.problemas.filter((p) => FALLAS_TECNICAS.test(p)).join(' | ') || 'sin fallas técnicas') : 'no se pudo medir'}`);
    const r = await rehacerLetra(n, letra, { mantenerSiSinFallasTecnicas: mantener ?? Boolean(obj?.problemas?.some((p) => FALLAS_TECNICAS.test(p))) });
    console.log(`[aj-portada] ${folio} ${letra} rehecha: ${r.ok ? `pasa (vuelta ${r.vuelta})` : r.mantenida ? `se quedó la nueva (sin fallas técnicas; la IA pide: ${r.motivos.join('; ')})` : `no pasa, se dejó la anterior (${r.motivos.join('; ')})`}`);
  } catch (err) { console.error('[aj-portada]', folio, err.message); }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
}

/** Rehace en su mismo lugar las opciones ocultas de un negocio (16-dic-2026, Sebastián sobre Santa Albahaca: "Sí, rehazlas",
 * para que el negocio vea por lo menos 4). La que pasa la revisión vuelve a verse; la que no, sigue oculta con la anterior.
 * No le escribe a nadie. → {resultados:[{numero, letra, ok, motivos}], ocultas} */
export async function rehacerOcultas(n, { rehacer = rehacerLetra, ...deps } = {}) {
  const ocultas = [...new Set((Array.isArray(n.ocultas) ? n.ocultas : []).map(Number))].sort((a, b) => a - b);
  const resultados = [];
  const siguen = [];
  for (const numero of ocultas) {
    const letra = n.opciones?.[numero - 1]?.letra;
    if (!letra) { resultados.push({ numero, letra: null, ok: false, motivos: ['ya no existe esa opción'] }); continue; }
    const r = await rehacer(n, letra, deps).catch((err) => ({ ok: false, motivos: [err.message] }));
    resultados.push({ numero, letra, ok: Boolean(r.ok), motivos: r.motivos || [] });
    if (!r.ok) siguen.push(numero);
  }
  return { resultados, ocultas: siguen };
}

export async function rehacerOcultasUnaVez({ clave, folio, deps = {} } = {}) {
  if (!pdb.activo()) return null;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return null;
  const n = await pdb.porFolio(folio);
  if (!n) { console.error(`[ocultas] ${folio} no existe`); return null; }
  let r = null;
  try {
    console.log(`[ocultas] ${folio} ${n.nombre}: rehaciendo ocultas ${JSON.stringify(n.ocultas || [])}`);
    r = await rehacerOcultas(n, deps);
    const fresco = await pdb.porFolio(folio);
    // Solo quita de las ocultas las que pasaron; si alguien ocultó otra mientras tanto, se respeta.
    const pasaron = new Set(r.resultados.filter((x) => x.ok).map((x) => x.numero));
    const ocultas = (fresco.ocultas || []).map(Number).filter((k) => !pasaron.has(k));
    await pdb.actualizar(n.id, { ocultas });
    console.log(`[ocultas] ${folio} listo: ${r.resultados.map((x) => `${x.numero} ${x.letra} ${x.ok ? 'pasa' : `no pasa (${x.motivos.slice(0, 4).join('; ')})`}`).join(' · ')} · visibles ${(fresco.opciones || []).length - ocultas.length}`);
  } catch (err) { console.error('[ocultas]', folio, err.message); }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, JSON.stringify(r?.resultados || null)]);
  return r;
}
