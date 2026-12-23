// Publicaciones del mes: qué se encarga y cuándo corre (22-dic-2026).
// Se encarga al tocar "Aprobar propuestas" y corre de fondo, un negocio a la vez. Nada de aquí le escribe a nadie.
import * as pdb from '../prospectos/db.js';
import { encargar, migrar, preparar, mesSiguiente, escritosDe, alistar, reabrirCorregidos } from './generar.js';

/** Los cinco que Sebastián ya aprobó (22-dic-2026: "Género las 5"). Mare Que Burger va primero. */
export const PRIMEROS = ['rka7xa', 'yw5ubh', 'w9dja9', '76e6s9', 'zewrfc'];
/** Mare Que Burger ya se revisó completo (23-dic) y siguen los demás, de a uno. Sushi BaRa espera a confirmar que sus redes son suyas. */
export const EN_ESPERA = ['zewrfc'];
const TOPE_INTENTOS = 6;
/** Los guiones de esos cinco se escriben a mano (la IA inventaba datos): mientras no estén, su mes espera y no se gasta en IA. */
export async function sinEscribir(leer = escritosDe) {
  const out = [];
  for (const folio of PRIMEROS) if (!(await leer(folio)).length) out.push(folio);
  return out;
}

/** Encarga el mes de un negocio; si algo falla solo queda en el registro (aprobar propuestas nunca se detiene por esto). */
export async function alAprobar(n) {
  try {
    if (n.prueba) { await (await import('./prueba.js')).ponerMes(n); return null; } const f = await encargar(n.id); console.log(`[mes] ${n.folio} encargado para ${f.mes} (${f.estado})`); return f; } catch (e) { console.error('[mes] encargar', n?.folio, e.message); return null; }
}

/** El que sigue: el primero de la lista si le falta algún video, luego los que se quedaron a medias y luego en orden de llegada. */
export async function siguiente({ enEspera = EN_ESPERA } = {}) {
  await migrar();
  return (await pdb.q(`SELECT m.* FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id = m.negocio_id
    WHERE NOT n.baja AND n.folio <> ALL($2) AND m.intentos < $1 AND NOT coalesce((to_jsonb(n)->>'prueba')::boolean, false) AND (m.estado IN ('pendiente','guiones') OR (m.estado='videos' AND (coalesce(m.error,'') !~ '^(publicador|fetch failed|falta PUBLICADOR)' OR m.latido < now() - interval '10 minutes')) OR (m.estado='error' AND m.latido < now() - interval '10 minutes'))
    ORDER BY (m.estado='error'), (n.folio = $3 AND m.estado='videos') DESC, (m.estado IN ('guiones','videos') AND m.error IS NULL) DESC, m.id LIMIT 1`, [TOPE_INTENTOS, [...enEspera, ...await sinEscribir()], PRIMEROS[0]])).rows[0] || null;
}

let corriendo = false;
/** Una pasada: prepara el siguiente. Si el publicador no contesta se queda en pausa y no gasta intentos. */
export async function pasada({ deps } = {}) {
  if (corriendo) return { ocupado: true };
  corriendo = true;
  try {
    const f = await siguiente();
    if (!f) return { nada: true };
    if (f.estado === 'error') await pdb.q(`UPDATE prospeccion.meses SET estado='pendiente', publicaciones=(SELECT coalesce(jsonb_agg(CASE WHEN p->>'estado'='fallo' THEN p || '{"estado":"pendiente","intentos":0,"sin":[]}'::jsonb ELSE p END), '[]'::jsonb) FROM jsonb_array_elements(publicaciones) p) WHERE id=$1`, [f.id]);
    let r;
    try { r = await preparar(f.id, { deps }); } catch (e) {
      console.error('[mes]', f.id, e.message);
      await pdb.q(`UPDATE prospeccion.meses SET estado='error', error=$2, intentos=intentos+1, latido=now() WHERE id=$1`, [f.id, String(e.message).slice(0, 300)]);
      return { id: f.id, error: e.message };
    }
    if (r?.estado === 'error') await pdb.q('UPDATE prospeccion.meses SET intentos=intentos+1 WHERE id=$1', [f.id]);
    return { id: f.id, estado: r?.estado, pausa: r?.estado === 'videos' ? r.error : null };
  } finally { corriendo = false; }
}

/** Lo que va con la hora: mensajes, publicar lo aprobado y encargar el mes que sigue. Los interruptores mandan. */
export async function rondaDelDia({ ahora = new Date() } = {}) {
  try {
    const m = await (await import('./venta.js')).pasadaMensajes({ ahora });
    if (m.publicaciones.length || m.planes.length) console.log(`[mes] mensajes: publicaciones ${m.publicaciones.join(', ') || '-'}; planes ${m.planes.join(', ') || '-'}`);
    const P = await import('./publicar.js'), r = await P.pasadaPublicar({ ahora });
    if (r.length) console.log(`[mes] publicadas: ${r.map((x) => `${x.folio}${x.error ? ' (error)' : ` día ${x.dia}`}`).join(', ')}`);
    await P.encargarSiguientes({ ahora });
  } catch (e) { console.error('[mes] ronda', e.message); }
}

/** Al arrancar: encarga los cinco aprobados (una sola vez cada uno) y revisa cada 3 minutos si hay algo por hacer. */
export async function iniciar() {
  if (!pdb.activo()) return;
  await migrar();
  await (await import('./venta.js')).migrarVenta();
  for (const folio of PRIMEROS) { const n = await pdb.porFolio(folio); if (n) await encargar(n.id, { mes: '2027-01' }); }
  const otra = await reabrirCorregidos(PRIMEROS); if (otra.length) console.log(`[mes] guiones corregidos, se rehacen: ${otra.join(', ')}`);
  setTimeout(async () => { for (const folio of await sinEscribir()) { const n = await pdb.porFolio(folio); if (n) await alistar(n, '2027-01').catch((e) => console.error('[mes] material', folio, e.message)); } }, 8000).unref?.();
  const vuelta = async () => {
    let espera = 3 * 60000;
    await rondaDelDia();
    try { const r = await pasada(); if (r.estado === 'listo') espera = 5000; } catch (e) { console.error('[mes]', e.message); }
    setTimeout(vuelta, espera).unref?.();
  };
  setTimeout(vuelta, 20000).unref?.();
  // El Telegram de las 9 a la operadora (prospectos/recorrido.js). Apagado con el interruptor 'aviso9'.
  setInterval(() => { import('../prospectos/recorrido.js').then((x) => x.avisar9()).catch((e) => console.error('[recorrido] 9 am', e.message)); }, 5 * 60000).unref?.();
  setTimeout(() => { import('./ensayo.js').then((x) => x.ensayar()).catch((e) => console.error('[ensayo]', e.message)); }, 40000).unref?.();
  // Con espera, para que los avisos de Stripe ya lleguen a este arranque y no al anterior.
  setTimeout(async () => { try { const E = await import('./encender_cobro.js'); await E.encenderCobroUnaVez({ mes: mesSiguiente() }); await E.comprobarCalendarioUnaVez(PRIMEROS[0], '2027-01'); } catch (e) { console.error('[mes] cobro real', e.message); } }, 75000).unref?.();
  console.log(`[mes] de fondo; mes que se prepara: ${mesSiguiente()}`);
}
