// Publicaciones del mes: qué se encarga y cuándo corre (22-dic-2026).
// Se encarga al tocar "Aprobar propuestas" y corre de fondo, un negocio a la vez. Nada de aquí le escribe a nadie.
import * as pdb from '../prospectos/db.js';
import { encargar, encargarPrimero, migrar, preparar, mesSiguiente, escritosDe, alistar, reabrirCorregidos, reabrirSiCambio, reabrirSinOir, haciendose, conservar, soltar, versionDe } from './generar.js';
import { delAnuncio } from './ruta.js';
import { encendido } from '../prospectos/automaticos.js';
import * as Lote from './lote.js';
import * as Rehacer from './regenerar.js';
import { frenoAnuncio, frenadosAnuncio } from '../prospectos/anuncio_gasto.js';
import { frenadosAgencia, frenoAgencia } from '../agencias/produccion.js';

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
    if (n.prueba) { await (await import('./prueba.js')).ponerMes(n); return null; } const f = await encargarPrimero(n); console.log(`[mes] ${n.folio} encargado (${f.estado})`); await reabrirSiCambio(n); return f; } catch (e) { console.error('[mes] encargar', n?.folio, e.message); return null; }
}

/**
 * La fila de los que están por revisar (23-dic-2026, Sebastián: "que vaya metiendo en cola y haciendo automáticamente todas las 30
 * publicaciones (...) para cada uno de los negocios que están por revisar"). Entran solos, también los que lleguen después, y van
 * detrás de los ya aprobados. Con el interruptor 'fila_mes' apagado solo entran los de MUESTRA.
 */
// Crush (vegano, ya con sus seis propuestas revisadas): con él se mide cuánto tarda y cuánto cuesta un negocio antes de encenderla.
export const MUESTRA = ['74gn7a'];
const POR_REVISAR_CADA = 15 * 60000;
export async function encargarPorRevisar({ prendido = encendido, muestra = MUESTRA, maximo = Infinity } = {}) {
  await migrar();
  const N = await import('../prospectos/negocios.js'), { visibles } = await import('../prospectos/rutas.js');
  await N.migrarNegocios();
  const todos = await prendido('fila_mes'), out = [];
  if (!todos && !muestra.length) return out;
  const filas = (await pdb.q(`SELECT * FROM (${N.SQL_NEGOCIOS}) t WHERE NOT t.baja AND NOT t.prueba AND t.anuncio_en IS NULL AND t.place_id NOT LIKE 'chat:%' AND t.mes_pub IS NULL ORDER BY t.primera_revision NULLS LAST, t.id`)).rows;
  for (const f of filas) {
    if (out.length >= maximo) break;
    if (!(todos || muestra.includes(f.folio)) || N.etapaDe(f, visibles(f).length).e !== 'revisar') continue;
    await encargarPrimero(f, { porRevisar: true }); out.push(f.folio);
  }
  if (out.length) console.log(`[mes] entran a la fila ${out.length} por revisar: ${out.join(', ')}`);
  return out;
}

/** Los que no deben empezar. Los que se están rehaciendo con las mejoras (regenerar.js) llevan su propio freno, no el de la fila de los 29. */
async function frenados() {
  const t = await Rehacer.estadoTanda().catch(() => null), suyos = new Set(t?.folios || []);
  return [...(await Lote.frenados()).filter((x) => !suyos.has(x)), ...Rehacer.frenadosTanda(t), ...await frenadosAnuncio(), ...await frenadosAgencia()];
}
/** El que sigue: antes que nada un calendario ya entregado al que le pidieron otro video (la operadora está esperando; también en el negocio de prueba); luego el primero de la lista si le falta algún video, luego los que se quedaron a medias y luego en orden de llegada. */
export async function siguiente({ enEspera = EN_ESPERA, sinGuiones = false } = {}) {
  await migrar();
  return (await pdb.q(`SELECT m.* FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id = m.negocio_id
    WHERE NOT n.baja AND m.detenido IS NULL AND n.folio <> ALL($2) AND m.id <> ALL($4) AND (m.adelanto IS NULL OR m.adelanto->>'suelto_en' IS NOT NULL) ${sinGuiones ? `AND ((m.estado='pendiente' AND (m.publicaciones='[]' OR (m.por_revisar AND m.revisado_en IS NULL AND m.guion_v < ${versionDe([])}))) OR m.estado='guiones') AND (m.error IS NULL OR m.error LIKE 'el material dio%')` : ''} AND m.intentos < $1 AND (NOT coalesce((to_jsonb(n)->>'prueba')::boolean, false) OR m.estado='videos' OR (m.estado='error' AND m.listo_en IS NOT NULL)) AND (m.estado IN ('pendiente','guiones') OR (m.estado='videos' AND (coalesce(m.error,'') !~ '^(publicador|fetch failed|falta PUBLICADOR|revisor sin)' OR m.latido < now() - (CASE WHEN n.anuncio_en IS NULL THEN interval '10 minutes' ELSE interval '3 minutes' END))) OR (m.estado='error' AND m.latido < now() - interval '10 minutes'))
    ORDER BY (m.estado='error'), (m.listo_en IS NOT NULL AND m.estado='videos') DESC, (n.folio = $3 AND m.estado='videos') DESC, m.por_revisar, (m.estado IN ('guiones','videos') AND m.error IS NULL) DESC, m.id LIMIT 1`, [TOPE_INTENTOS, [...enEspera, ...await sinEscribir(), ...await frenados()], PRIMEROS[0], haciendose()])).rows[0] || null;
}

let corriendo = false;
/** Una pasada: prepara el siguiente. Si el publicador no contesta se queda en pausa y no gasta intentos. */
export async function pasada({ deps } = {}) {
  if (corriendo) return { ocupado: true };
  corriendo = true;
  try {
    const f = await siguiente();
    if (!f) return { nada: true };
    if (f.estado === 'error') await pdb.q(`UPDATE prospeccion.meses SET estado=CASE WHEN listo_en IS NULL THEN 'pendiente' ELSE 'videos' END, publicaciones=(SELECT coalesce(jsonb_agg(CASE WHEN p->>'estado'='fallo' OR (p->>'estado'='apartada' AND NOT $2::boolean) THEN (p - 'apartada') || '{"estado":"pendiente","intentos":0,"sin":[]}'::jsonb ELSE p END ORDER BY i), '[]'::jsonb) FROM jsonb_array_elements(publicaciones) WITH ORDINALITY x(p, i)) WHERE id=$1`, [f.id, delAnuncio(await pdb.porId(f.negocio_id))]); // en las del anuncio, apartada es apartada: ya gastó sus intentos
    let r;
    // Al último intento, un calendario ya entregado se queda con el video de antes.
    const rendirse = async () => { const x = f.intentos + 1 >= TOPE_INTENTOS && (await pdb.q('SELECT * FROM prospeccion.meses WHERE id=$1', [f.id])).rows[0]; return x ? conservar(x) : false; };
    try { r = await preparar(f.id, { deps, frenar: await frenoAnuncio(f) || await frenoAgencia(f) || await Rehacer.frenoDe(f) }); } catch (e) {
      console.error('[mes]', f.id, e.message);
      await pdb.q(`UPDATE prospeccion.meses SET estado='error', error=$2, intentos=intentos+1, latido=now() WHERE id=$1`, [f.id, String(e.message).slice(0, 300)]);
      await rendirse();
      return { id: f.id, error: e.message };
    }
    if (r?.estado === 'error') { await pdb.q('UPDATE prospeccion.meses SET intentos=intentos+1 WHERE id=$1', [f.id]); await rendirse(); }
    return { id: f.id, estado: r?.estado, pausa: r?.estado === 'videos' ? r.error : null };
  } finally { corriendo = false; }
}

let adelantando = false;
const TOPE_ADELANTO = 3;
/**
 * Las primeras publicaciones de un negocio que está esperando en WhatsApp (prospectos/anuncio_platica.js): van por su propio carril, de a un negocio,
 * sin esperar al que se esté haciendo entero. Si no salen después de tres intentos, se sueltan y su mes sigue como los demás.
 */
export async function pasadaAdelanto({ deps } = {}) {
  if (adelantando) return { ocupado: true };
  adelantando = true;
  try {
    await migrar();
    const f = (await pdb.q(`SELECT m.* FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE NOT n.baja AND m.detenido IS NULL AND n.folio <> ALL($1) AND m.id <> ALL($2) AND m.adelanto IS NOT NULL AND m.adelanto->>'suelto_en' IS NULL AND m.adelanto->>'listo_en' IS NULL
      AND (m.estado IN ('pendiente','guiones') OR (m.estado='videos' AND (m.error IS NULL OR m.latido < now() - interval '2 minutes')) OR (m.estado='error' AND m.error !~ '^solo tiene' AND m.latido < now() - interval '1 minute')) ORDER BY m.intentos, m.id LIMIT 1`, [await frenadosAnuncio(), haciendose()])).rows[0];
    if (!f) return { nada: true };
    if (f.estado === 'error') await pdb.q(`UPDATE prospeccion.meses SET estado='pendiente' WHERE id=$1`, [f.id]);
    try { const r = await preparar(f.id, { deps, frenar: await frenoAnuncio(f) }); return { id: f.id, estado: r?.estado }; } catch (e) {
      console.error('[mes] las primeras', f.id, e.message);
      await pdb.q(`UPDATE prospeccion.meses SET estado='error', error=$2, intentos=intentos+1, latido=now() WHERE id=$1`, [f.id, String(e.message).slice(0, 300)]);
      if (f.intentos + 1 >= TOPE_ADELANTO) await soltar(f.id);
      return { id: f.id, error: e.message };
    }
  } finally { adelantando = false; }
}

let escribiendo = false;
/** Los guiones no usan el servicio de videos: se adelantan mientras otro negocio hace los suyos, uno a la vez. */
export async function pasadaGuiones({ deps } = {}) {
  if (escribiendo) return { ocupado: true };
  escribiendo = true;
  try {
    const f = await siguiente({ sinGuiones: true });
    if (!f) return { nada: true };
    try { const r = await preparar(f.id, { deps, solo: 'guiones', frenar: await frenoAnuncio(f) || await frenoAgencia(f) || await Rehacer.frenoDe(f) }); return { id: f.id, estado: r?.estado }; } catch (e) {
      console.error('[mes] guiones', f.id, e.message);
      await pdb.q(`UPDATE prospeccion.meses SET estado='error', error=$2, intentos=intentos+1, latido=now() WHERE id=$1`, [f.id, String(e.message).slice(0, 300)]);
      return { id: f.id, error: e.message };
    }
  } finally { escribiendo = false; }
}

/** Lo que va con la hora: mensajes y encargar el mes que sigue. Los interruptores mandan. */
export async function rondaDelDia({ ahora = new Date() } = {}) {
  try {
    const m = await (await import('./venta.js')).pasadaMensajes({ ahora });
    if (m.publicaciones.length || m.planes.length) console.log(`[mes] mensajes: publicaciones ${m.publicaciones.join(', ') || '-'}; planes ${m.planes.join(', ') || '-'}`);
    await (await import('./publicar.js')).encargarSiguientes({ ahora });
  } catch (e) { console.error('[mes] ronda', e.message); }
  await import('./resultados.js').then((R) => R.pasadaResultados({ ahora })).catch((e) => console.error('[resultados]', e.message));
}
let publicando = false;
/** Publicar va aparte, cada 5 minutos: la ronda espera a que termine el negocio que se está haciendo, que tarda más de media hora, y así ninguna saldría a su hora. */
export async function rondaPublicar({ ahora = new Date(), ...deps } = {}) {
  if (publicando) return null;
  publicando = true;
  try {
    const r = await (await import('./publicar.js')).pasadaPublicar({ ahora, ...deps });
    if (r.length) console.log(`[mes] publicadas: ${r.map((x) => `${x.folio}${x.error ? ' (error)' : ` día ${x.dia}`}`).join(', ')}`);
    return r;
  } catch (e) { console.error('[mes] publicar', e.message); return null; } finally { publicando = false; }
}

/** Al arrancar: encarga los cinco aprobados (una sola vez cada uno) y revisa cada 3 minutos si hay algo por hacer. */
export async function iniciar() {
  if (!pdb.activo()) return;
  await migrar();
  await (await import('./venta.js')).migrarVenta();
  await Lote.detenerUnaVez();
  for (const folio of PRIMEROS) { const n = await pdb.porFolio(folio); if (n) await encargar(n.id, { mes: '2027-01' }); }
  const otra = await reabrirCorregidos(PRIMEROS); if (otra.length) console.log(`[mes] guiones corregidos, se rehacen: ${otra.join(', ')}`);
  const oir = await reabrirSinOir(); if (oir.length) console.log(`[mes] se vuelven a oír: ${oir.join(', ')}`);
  setTimeout(async () => { for (const folio of await sinEscribir()) { const n = await pdb.porFolio(folio); if (n) await alistar(n, '2027-01').catch((e) => console.error('[mes] material', folio, e.message)); } }, 8000).unref?.();
  const vuelta = async () => {
    let espera = 3 * 60000;
    await rondaDelDia();
    try { const r = await pasada(); if (r.estado === 'listo') espera = 5000; await Lote.decir(); await Rehacer.avanzar(); await Rehacer.decirTanda(); } catch (e) { console.error('[mes]', e.message); }
    setTimeout(vuelta, espera).unref?.();
  };
  await Lote.repetirUnaVez().catch((e) => console.error('[fila 29]', e.message));
  await Lote.corregirUnaVez().catch((e) => console.error('[fila 29]', e.message));
  await Rehacer.correrPlan().catch((e) => console.error('[rehacer]', e.message));
  setTimeout(vuelta, 20000).unref?.();
  setInterval(rondaPublicar, 5 * 60000).unref?.();
  const adelanta = async () => { let espera = 2 * 60000; try { if ((await pasadaGuiones()).id) espera = 5000; } catch (e) { console.error('[mes] guiones', e.message); } setTimeout(adelanta, espera).unref?.(); };
  setTimeout(adelanta, 45000).unref?.();
  setInterval(() => pasadaAdelanto().catch((e) => console.error('[mes] las primeras', e.message)), 20000).unref?.();
  const entran = () => Lote.soltarUnaVez({ encargar: encargarPorRevisar, muestra: MUESTRA }).then(() => encargarPorRevisar()).catch((e) => console.error('[mes] por revisar', e.message));
  setTimeout(entran, 30000).unref?.(); setInterval(entran, POR_REVISAR_CADA).unref?.();
  // El estudio por giro (mes/estudio): cada media hora ve si toca renovar alguno. Interruptores 'estudio_giro' y 'estudio_textos'.
  setTimeout(() => { import('./estudio/index.js').then((x) => x.arrancar()).catch((e) => console.error('[estudio] arrancar:', e.message)); }, 100000).unref?.();
  setInterval(() => { import('./estudio/index.js').then((x) => x.pasada()).catch((e) => console.error('[estudio]', e.message)); }, 30 * 60000).unref?.();
  // El crédito es el mismo que usa el analista: cada media hora se anota si cambió, para saber cuánto gasta al día. Verlo no gasta.
  setTimeout(() => { import('./estudio/index.js').then((x) => x.rehacerFormulas()).catch((e) => console.error('[estudio] rehacer:', e.message)); }, 70000).unref?.();
  setInterval(() => { import('./estudio/pagina.js').then((x) => x.mirarSaldo()).catch((e) => console.error('[estudio] saldo:', e.message)); }, 30 * 60000).unref?.();
  // El Telegram de las 9 a la operadora (prospectos/recorrido.js). Apagado con el interruptor 'aviso9'.
  setInterval(() => { import('../prospectos/recorrido.js').then((x) => x.avisar9()).catch((e) => console.error('[recorrido] 9 am', e.message)); }, 5 * 60000).unref?.();
  // Fotos que manda el dueño (fotos_dueno.js). Se enciende el aviso y el botón de la operadora; el envío solo sigue apagado ('pedir_fotos_wa').
  setTimeout(() => { import('../prospectos/automaticos.js').then((x) => x.encenderFotosUnaVez()).then((v) => v && console.log('[fotos dueño] aviso y botón:', v.pedir_fotos ? 'encendido' : 'apagado', '| envío solo:', v.pedir_fotos_wa ? 'encendido' : 'apagado')).catch((e) => console.error('[fotos dueño] encender', e.message)); }, 30000).unref?.();
  setInterval(() => { import('./fotos_dueno.js').then((x) => x.pasadaFotos()).catch((e) => console.error('[fotos dueño]', e.message)); }, 4 * 60000).unref?.();
  setTimeout(() => { import('./ofertas_ensayo.js').then((x) => x.ensayar()).catch((e) => console.error('[ensayo ofertas]', e.message)); }, 60000).unref?.();
  setTimeout(() => { import('./ensayo.js').then((x) => x.ensayar()).catch((e) => console.error('[ensayo]', e.message)); }, 40000).unref?.();
  setTimeout(() => { import('./ensayo_revisor.js').then((x) => x.ensayar()).catch((e) => console.error('[ensayo revisor]', e.message)); }, 50000).unref?.();
  setTimeout(() => { import('./fechas_ensayo.js').then(async (x) => { await x.ensayar(); await x.ensayarIdeas(); }).catch((e) => console.error('[ensayo fechas]', e.message)); }, 90000).unref?.();
  setTimeout(() => { import('./prueba_video.js').then((x) => x.prepararPruebaVideo()).catch((e) => console.error('[prueba video]', e.message)); }, 50000).unref?.();
  setTimeout(() => { import('./prueba_fotos.js').then((x) => x.prepararPruebaFotos()).catch((e) => console.error('[prueba fotos]', e.message)); }, 50000).unref?.();
  // "Escribe ver" (prospectos/escribe_ver.js), cada minuto: preparar el negocio de prueba si se encendió, y soltar lo que un reinicio dejó a medias. Apagado no hace nada.
  setInterval(() => { import('./prueba_ver.js').then((x) => x.pasadaVer()).catch((e) => console.error('[ver] pasada', e.message)); }, 60000).unref?.();
  // Las ligas de pago con el precio del día se cierran a la medianoche (ligas_del_dia.js). Sin ninguna por cerrar solo lee una tabla.
  { const L = await import('./ligas_del_dia.js'); setInterval(() => { L.cerrarVencidas().catch((e) => console.error('[planes] ligas del día', e.message)); }, L.VUELTA).unref?.(); }
  // Con espera, para que los avisos de Stripe ya lleguen a este arranque y no al anterior.
  setTimeout(async () => { try { const E = await import('./encender_cobro.js'); await E.encenderCobroUnaVez({ mes: mesSiguiente() }); await E.comprobarCalendarioUnaVez(PRIMEROS[0], '2027-01'); await E.comprobarUnaRedUnaVez(); await E.comprobarPreciosDelDiaUnaVez(PRIMEROS[0], '2027-01'); } catch (e) { console.error('[mes] cobro real', e.message); } }, 75000).unref?.();
  console.log(`[mes] de fondo; mes que se prepara: ${mesSiguiente()}`);
}
