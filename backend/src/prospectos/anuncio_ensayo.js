// Ensayo del embudo del anuncio en el servidor de verdad (27-dic-2026): Google, la IA, las capturas y los videos son los reales; lo único que
// no es real es quién escribe. Nada sale por WhatsApp ni por Telegram: lo que saldría queda en el registro, con [ensayo anuncio].
// Corre una vez por `paso`. Los celulares empiezan con ceros: no existen. El café que se prepara es uno de verdad, al que no se le avisa nada; su
// negocio queda marcado como del anuncio, así que nadie del equipo lo ve ni lo llama.
import * as pdb from './db.js';
import { alLlegar, migrarAnuncio } from './anuncio.js';

export const PLAN = { paso: 'ensayo-1', platicas: [
  { cel: '0000000001', que: 'no aparece en Google Maps', dice: ['¡Hola! Lo quiero para mi café', '¿Cuánto cuesta?', 'Se llama Café Zuhuy Quetzalmitl', 'Cafetería Zuhuy Quetzalmitl, en la García Ginerés'] },
  { cel: '0000000002', que: 'hay varios con ese nombre', dice: ['Hola, lo quiero', 'Manifiesto', '0', 'Mi café se llama Manifiesto'] },
  { cel: '0000000003', que: 'de punta a punta', dice: ['¡Hola! Lo quiero para mi café', 'Tinoc café', '¿Ya mero está?'] },
] };

export async function ensayar({ plan = PLAN, deps = {}, log = console.log } = {}) {
  if (!plan) return null;
  await migrarAnuncio();
  const mio = await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,now()::text) ON CONFLICT DO NOTHING RETURNING clave', [`anuncio_${plan.paso}`]);
  if (!mio.rows.length) return null;
  const out = [];
  for (const [i, p] of plan.platicas.entries()) {
    log(`[ensayo anuncio] ${plan.paso}, plática ${i + 1}: ${p.que}`);
    const dijo = [];
    for (const [k, texto] of p.dice.entries()) {
      log(`[ensayo anuncio] ${i + 1} el café: ${texto}`);
      const t0 = Date.now(), trabajos = [];
      await alLlegar({ de: p.cel, texto, id: `${plan.paso}-${i}-${k}`, nombre: null }, { ...deps, ensayo: true, segundoPlano: (f) => trabajos.push(f().catch((e) => log(`[ensayo anuncio] ${i + 1} FALLA: ${e.message}`))),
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
  log(`[ensayo anuncio] al café le llegaría: ${texto.replace(/\n+/g, ' / ')}`);
  return texto;
}
