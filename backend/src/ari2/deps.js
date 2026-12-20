// Dependencias reales de Ari 2: la base, el generador de opciones, el extractor de redes y el editor de la página
// que ya existen. Se cargan al usarse para que las pruebas de conversación corran con sustitutos, sin servicios.
import { llamarAnthropic } from './modelo.js';

let listas = null;
export async function depsReales() {
  if (listas) return listas;
  const [db, agente, seleccion, extraccion, propuestas, cambios, vivo, avisos, claude, requisitos, pago, referidos] = await Promise.all([
    import('../entrevista/db.js'), import('../entrevista/agente.js'), import('../entrevista/seleccion.js'), import('../entrevista/redes_extraccion.js'),
    import('../entrevista/propuestas.js'), import('../entrevista/cambios.js'), import('../panel/cambios_vivo.js'), import('../entrevista/avisos.js'),
    import('../entrevista/claude.js'), import('../entrevista/requisitos.js'), import('../entrevista/pago_pagina.js'), import('../referidos/index.js'),
  ]);
  listas = {
    db,
    llamar: llamarAnthropic,
    mergeProfundo: agente.mergeProfundo,
    inferirArquetipo: seleccion.inferirArquetipo,
    atenderExtraccion: extraccion.atenderExtraccion,
    iniciarPropuestas: propuestas.iniciarPropuestas,
    atenderPropuestas: propuestas.atenderPropuestas,
    paginaEditable: cambios.paginaEditable,
    registrarPedido: cambios.registrarPedido,
    urlPagina: async (id) => { const sv = await cambios.sitioVivoDe(id); return sv ? vivo.urlSitio(sv) : null; },
    avisar: avisos.avisar,
    avisarEquipo: avisos.avisarEquipo,
    describirImagen: claude.describirImagen,
    transcribirAudio: claude.transcribirAudio,
    fotosUtiles: requisitos.fotosUtiles,
    esperar: (ms) => new Promise((r) => setTimeout(r, ms)),
    // Cobro de la página (15-dic-2026): estado pendiente, mensaje con la liga y lo que sigue después del pago.
    // Desde el 20-dic-2026 la página arranca gratis (arrancar); pendiente y mensaje quedan para quien ya tenía liga.
    pago: { pendiente: pago.pagoPendiente, mensaje: pago.mensajePago, postCierre: pago.atenderPostCierre, arrancar: pago.arrancarGratis },
    // Redes (20-dic-2026): ligas de Meta y TikTok otra vez, qué tiene conectado y su interés en YouTube y X.
    redes: {
      ligas: async (e) => {
        const meta = await referidos.ligaMeta(e);
        const tiktok = meta?.cliente_id ? await referidos.ligaTiktok(meta.cliente_id) : null;
        return { meta, tiktok };
      },
      conexiones: async (e) => {
        await referidos.migrar();
        const v = (await db.q(`SELECT publicador_cliente_id FROM publicacion_vigencia WHERE entrevista_id=$1`, [e.id])).rows[0];
        return v?.publicador_cliente_id ? referidos.conexionesDe(v.publicador_cliente_id) : null;
      },
      pasoMeta: referidos.pasoMeta,
    },
    planes: { texto: async (e) => (await import('../referidos/suscripcion.js')).textoPlanes(await referidos.codigoDe(e)) },
    // Plan de referidos (15-dic-2026).
    referidos: {
      recomendacionDe: referidos.recomendacionDe,
      registrarRecomendacion: referidos.registrarRecomendacion,
      sinRecomendacion: async (usuarioId) => { await referidos.migrar(); await db.q(`INSERT INTO referidos (usuario_id, via) VALUES ($1,'ninguno') ON CONFLICT (usuario_id) DO NOTHING`, [String(usuarioId)]); },
    },
    // Conversaciones de Ari 2 con actividad en las últimas 24 horas (para retomar trabajos a medias).
    pendientes: async () => (await db.q(`SELECT id FROM entrevistas WHERE estado = 'en_curso' AND metadata->>'motor' = 'ari2' AND actualizado > now() - interval '24 hours' ORDER BY actualizado DESC LIMIT 60`)).rows.map((r) => r.id),
    // Comentario con el que pidió opciones nuevas (para retomar trabajos guardados antes de que se guardara con el trabajo).
    ultimoComentarioNuevas: async (id) => (await db.q(`SELECT datos->>'comentario' AS c FROM eventos WHERE entrevista_id = $1 AND tipo = 'opciones_nuevas_lanzadas' ORDER BY id DESC LIMIT 1`, [id])).rows[0]?.c || null,
    // Liga de la página y liga mágica del panel del dueño (la misma que entrega la Ari de guion). → { pagina, panel } o null
    accesoPanel: async (id) => {
      const S = await import('../panel/sitios.js');
      const sv = await S.porEntrevista(id).catch(() => null);
      return sv?.llave ? { pagina: vivo.urlSitio(sv), panel: S.enlacePanel(sv) } : null;
    },
    // Cambia la página ya armada a otra de sus opciones (misma función que usa "me quedo con la N"). → brief nuevo o null
    cambiarOpcion: async (e, letra) => {
      const S = await import('../panel/sitios.js');
      const sv = await S.porEntrevista(e.id).catch(() => null);
      if (!sv) return null;
      await S.fijarFinal(sv, e.brief, letra);
      const brief = { ...e.brief, marca: { ...e.brief.marca, propuestas: { ...e.brief.marca.propuestas, elegido: letra } } };
      await db.guardar(e.id, { brief });
      return brief;
    },
    // Escribe solo una clave de brief.marca, sin pisar lo que el cliente haya guardado mientras corría un trabajo largo.
    fijarMarca: (id, clave, valor) => db.q(
      `UPDATE entrevistas SET brief = jsonb_set(jsonb_set(brief, '{marca}', COALESCE(brief->'marca', '{}'::jsonb), true), ARRAY['marca', $2::text], $3::jsonb, true), actualizado = now() WHERE id = $1`,
      [id, clave, JSON.stringify(valor)]),
  };
  return listas;
}

/** Arranca la revisión periódica de trabajos a medias (al iniciar el servicio y cada 5 minutos). */
export function iniciarReanudacion() {
  const correr = async () => {
    try { const { reanudar } = await import('./agente.js'); const h = await reanudar(await depsReales()); if (h.length) console.log('[ari2] retomado', JSON.stringify(h)); }
    catch (err) { console.error('[ari2] reanudación', err?.message || err); }
  };
  setTimeout(correr, 20000).unref?.();
  // Cada minuto (antes 5): con el latido, un trabajo que murió en un despliegue se retoma en 2 a 3 minutos.
  setInterval(correr, 60000).unref?.();
}
