// Ensayo del embudo del anuncio en el servidor de verdad (27-dic-2026): Google, la IA, las capturas y los videos son los reales; lo único que
// no es real es quién escribe. Nada sale por WhatsApp ni por Telegram: lo que saldría queda en el registro, con [ensayo anuncio].
// Corre una vez por `paso`. Los celulares empiezan con ceros: no existen. El café que se prepara es uno de verdad, al que no se le avisa nada; su
// negocio queda marcado como del anuncio, así que nadie del equipo lo ve ni lo llama.
import * as pdb from './db.js';
import { alLlegar, migrarAnuncio } from './anuncio.js';

// 1 (27-dic-2026): Tinoc Café, completo. 2 (28-dic-2026): dos restaurantes; el segundo no apareció en Google y ahí se quedó. 3: un restaurante
// completo, con su Instagram y tres fotos. si: solo lo dice si el sistema acaba de preguntar eso.
export const PLAN = { paso: 'ensayo-3', platicas: [
  { cel: '0000000013', giro: 'restaurante', que: 'de punta a punta, con su Instagram y sus fotos', dice: ['¡Hola! Lo quiero para mi restaurante', 'Se llama Micaela Mar y Leña', { texto: 'Sí', si: /¿Es este\?/ }, { texto: '1', si: /Encontré varios/ }, 'Mi insta es @micaelamarylena', { foto: 7 }, { foto: 8 }, { foto: 9 }, 'Ya son todas'] },
] };

/** "Sus fotos" en el ensayo: las de su ficha de Google que el generador no usa (toma las 7 más grandes). */
async function fotoDeGoogle(cel, i) {
  const lugar = (await pdb.q('SELECT opciones FROM prospeccion.anuncios WHERE cel=$1 AND ensayo ORDER BY id DESC LIMIT 1', [cel])).rows[0]?.opciones?.[0]?.place_id;
  const g = await (await import('./construir.js')).fichaGoogle(lugar), f = (g.photos || []).sort((a, b) => (b.widthPx * b.heightPx) - (a.widthPx * a.heightPx))[i];
  if (!f) throw new Error(`su ficha no tiene foto ${i}`);
  const j = await (await fetch(`https://places.googleapis.com/v1/${f.name}/media?maxWidthPx=1600&skipHttpRedirect=true`, { headers: { 'X-Goog-Api-Key': process.env.GOOGLE_PLACES_KEY || '' }, signal: AbortSignal.timeout(20000) })).json();
  await pdb.gasto('google_places', 'foto (ensayo del anuncio)', 0.007);
  return Buffer.from(await (await fetch(j.photoUri, { signal: AbortSignal.timeout(30000) })).arrayBuffer());
}

export async function ensayar({ plan = PLAN, deps = {}, log = console.log } = {}) {
  if (!plan) return null;
  await migrarAnuncio();
  const mio = await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,now()::text) ON CONFLICT DO NOTHING RETURNING clave', [`anuncio_${plan.paso}`]);
  if (!mio.rows.length) return null;
  const out = [];
  for (const [i, p] of plan.platicas.entries()) {
    log(`[ensayo anuncio] ${plan.paso}, plática ${i + 1}: ${p.que}`);
    const dijo = [];
    for (const [k, x] of p.dice.entries()) {
      if (x.si && !x.si.test(dijo.at(-1) || '')) continue;
      const texto = typeof x === 'string' ? x : x.texto || '(mandó una imagen)', imagen = x.foto === undefined ? {} : { imagen: { link: String(x.foto), pie: '' } };
      log(`[ensayo anuncio] ${i + 1} el negocio: ${texto}`);
      const t0 = Date.now(), trabajos = [];
      await alLlegar({ de: p.cel, texto, id: `${plan.paso}-${i}-${k}`, nombre: null, ...imagen }, { bajar: (im) => fotoDeGoogle(p.cel, Number(im.link)), ...deps, ensayo: true, giro: p.giro, segundoPlano: (f) => trabajos.push(f().catch((e) => log(`[ensayo anuncio] ${i + 1} FALLA: ${e.message}`))),
        mandar: async (_, t) => { dijo.push(t); log(`[ensayo anuncio] ${i + 1} el sistema (${((Date.now() - t0) / 1000).toFixed(1)} s): ${t.replace(/\n+/g, ' / ')}`); return { id: null }; } });
      await Promise.all(trabajos);
    }
    const f = (await pdb.q('SELECT * FROM prospeccion.anuncios WHERE cel=$1 AND ensayo ORDER BY id DESC LIMIT 1', [p.cel])).rows[0];
    log(`[ensayo anuncio] ${i + 1} queda en: ${f?.estado}${f?.motivo ? ` (${f.motivo})` : ''}`);
    out.push({ ...p, dijo, estado: f?.estado });
  }
  return out;
}

/** Las páginas del café del ensayo, hechas y revisadas otra vez después de corregir el generador: cuánto tardan, cuánto cuestan y cuántas pasan. Una vez por clave.
 * 1: su logo era una tira de la foto de su barra (materiales.js, elegirLogo). */
export const OTRA_VEZ = { clave: 'anuncio_ensayo_paginas_1', cel: '0000000003' };
export async function otraVezPaginas({ clave, cel } = OTRA_VEZ, { regenerar = null, revisar = null, log = console.log } = {}) {
  const a = (await pdb.q(`SELECT negocio_id, estado FROM prospeccion.anuncios WHERE cel=$1 AND ensayo AND negocio_id IS NOT NULL ORDER BY id DESC LIMIT 1`, [cel])).rows[0];
  if (!a || a.estado !== 'ensayado') return null; // primero termina el ensayo
  if (!(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, now()::text) ON CONFLICT DO NOTHING RETURNING clave`, [clave])).rows.length) return null;
  const { medirTodo } = await import('../medidor.js'), { dolares } = await import('./anuncio_gasto.js'), g = {}, t0 = Date.now();
  regenerar ||= (await import('./operadora.js')).regenerar; revisar ||= (await import('./revision_auto.js')).revisarYArreglar;
  const r = await medirTodo(g, async () => { await regenerar(a.negocio_id); const t1 = Date.now(), x = await revisar(await pdb.porId(a.negocio_id)); return { ...x.final, metodo: x.metodo, paginas: t1 - t0 }; });
  const { ocultas } = await import('./rutas.js'), n = await pdb.porId(a.negocio_id);
  await pdb.actualizar(n.id, { ocultas: [...new Set([...ocultas(n), ...(r.ocultar || [])])].sort((x, y) => x - y) });
  log(`[ensayo anuncio] ${n.folio} páginas otra vez: pasan ${r.buenas} de ${r.total} (${r.metodo}); hacerlas ${(r.paginas / 60000).toFixed(1)} min, revisarlas ${((Date.now() - t0 - r.paginas) / 60000).toFixed(1)} min; ${dolares(g).toFixed(3)} USD${(r.motivos || []).length ? ` · ${r.motivos.slice(0, 5).join(' | ').slice(0, 500)}` : ''}`);
  return r;
}

/** Cómo le quedaría hoy el mensaje de su liga al café del ensayo, con sus datos de verdad. Solo se escribe en el registro. Una vez por clave.
 * 1: el texto que dice con cuántas fotos se hizo (anuncio_produccion.js, textoListo). */
export const MENSAJE = { clave: 'anuncio_ensayo_mensaje_1', cel: '0000000003' };
export async function otraVezMensaje({ clave, cel } = MENSAJE, { log = console.log } = {}) {
  const a = (await pdb.q(`SELECT negocio_id FROM prospeccion.anuncios WHERE cel=$1 AND ensayo AND estado='ensayado' ORDER BY id DESC LIMIT 1`, [cel])).rows[0];
  if (!a || !(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, now()::text) ON CONFLICT DO NOTHING RETURNING clave`, [clave])).rows.length) return null;
  const { texto } = await (await import('./anuncio_produccion.js')).mensajeListo(await pdb.porId(a.negocio_id), 'prueba');
  log(`[ensayo anuncio] al negocio le llegaría: ${texto.replace(/\n+/g, ' / ')}`);
  return texto;
}
