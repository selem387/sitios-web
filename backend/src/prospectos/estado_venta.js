// Estado de la venta de páginas de Intiviso (12-dic-2026): solo conteos y sí/no, sin datos de prospectos ni llaves.
import * as pdb from './db.js';

const n = async (sql) => { try { return (await pdb.q(sql)).rows[0]; } catch (e) { return { error: String(e.message).slice(0, 120) }; } };

export async function estadoVenta() {
  const [{ revisionActivo }, { resultadoConfiguracion }, { resultadoStripe }, { whatsappActivo }] = await Promise.all([
    import('./telegram_revision.js'), import('./ycloud_config.js'), import('./stripe_config.js'), import('./whatsapp.js')]);
  const yc = resultadoConfiguracion();
  const out = {
    cuando: new Date().toISOString(),
    variables: {
      ycloud: Boolean(process.env.YCLOUD_API_KEY), stripe_llave: Boolean(process.env.STRIPE_SECRET_KEY), stripe_firma: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
      telegram_revision: revisionActivo(), ghl_correos: Boolean(process.env.GHL_PIT_PROSPECTOS && process.env.GHL_LOCATION_ID_PROSPECTOS),
      clave_webhook: Boolean(process.env.PROSPECCION_WEBHOOK_CLAVE), base_prospectos: pdb.activo(), operadora_inicio: process.env.PROSPECCION_OPERADORA_INICIO !== '0',
    },
    whatsapp: { activo: whatsappActivo(), plantilla: yc.plantilla_estado, webhook_ycloud: yc.webhook?.estado || null, webhook_viejo: yc.webhook_viejo?.estado || null },
    stripe: resultadoStripe(),
  };
  if (!pdb.activo()) return out;
  out.revision_correo = await n(`SELECT count(*) FILTER (WHERE revision_estado='en_revision')::int en_revision,
      count(*) FILTER (WHERE revision_correo IS NOT NULL)::int correos_mandados, max(revision_correo) ultimo_correo,
      count(*) FILTER (WHERE revision_estado='fallo')::int fallos, count(*) FILTER (WHERE revision_estado='descartado')::int descartados,
      count(*) FILTER (WHERE NOT baja AND revision_correo IS NULL AND coalesce(revision_estado,'') NOT IN ('descartado','fallo') AND zona IS DISTINCT FROM 'ensayo')::int por_revisar
    FROM prospeccion.negocios`);
  const rev = await import('./telegram_revision.js');
  await rev.migrar().catch(() => {});
  out.telegram = {
    bot: await rev.infoBot(),
    ligadas: await n(`SELECT count(*)::int operadoras_ligadas FROM prospeccion.operadoras_tg`),
    avisos: await n(`SELECT count(*)::int avisos, count(*) FILTER (WHERE coalesce(enviados,0) > 0)::int avisos_entregados, max(creado) ultimo_aviso FROM prospeccion.avisos_operadora`),
  };
  // Reporte diario (15-dic-2026): quién ya abrió el bot y quién recibe el diario, sin números completos.
  out.telegram.reporte = await import('./reporte_diario.js').then((R) => R.estadoDestinos()).catch((e) => ({ error: String(e.message).slice(0, 120) }));
  out.revision_auto = await n(`SELECT count(*) FILTER (WHERE revision_auto='aprobada')::int aprobadas, count(*) FILTER (WHERE revision_auto='dudosa')::int dudosas FROM prospeccion.negocios`);
  out.revision_auto.encendida = process.env.PROSPECCION_AUTO_APROBAR === '1';
  // Resultado de las pruebas (sin nombres ni folios): veredicto, cuántas propuestas pasaron y los motivos de las que no.
  out.revision_auto.lote = await import('./revision_auto.js').then((A) => { const l = A.loteConfigurado(); return l ? A.resumenLote(l.nombre).then((r) => ({ ...r, limite: l.limite })) : null; }).catch(() => null);
  out.revision_auto.prueba = (await pdb.q(`SELECT veredicto, buenas, total, motivos, ms, creado FROM prospeccion.revision_auto WHERE prueba ORDER BY creado DESC LIMIT 20`).catch(() => ({ rows: [] }))).rows;
  // Arranque de ventas (arranque.js): embudo en conteos, tandas y el reflejo en GoHighLevel.
  const A = await import('./arranque.js');
  out.embudo = await A.embudo().then(({ filas, ...r }) => r).catch((e) => ({ error: String(e.message).slice(0, 120) }));
  // Lista de /arranque (solo conteos): cuántos están listos (todos con revisión vigente aprobada) y la primera tanda.
  out.arranque = await A.mejores(30).then((l) => ({ listos: l.length, primera_tanda: Math.min(10, l.length), con_celular_de_redes: l.filter((x) => String(x.celular || '').replace(/\D/g, '').length >= 10).length }))
    .catch((e) => ({ error: String(e.message).slice(0, 120) }));
  // Última revisión de cada prospecto (juego de propuestas actual): cuántas opciones tenía y cuántas pasaron.
  out.arranque.revisiones = await n(`SELECT count(*)::int prospectos, count(*) FILTER (WHERE u.buenas >= 4)::int con_4_o_mas_buenas,
      count(*) FILTER (WHERE u.buenas < 4)::int con_menos_de_4, round(avg(u.total), 1)::float opciones_promedio, min(u.total)::int opciones_min
    FROM prospeccion.negocios x JOIN LATERAL (SELECT r.buenas, r.total FROM prospeccion.revision_auto r WHERE r.negocio_id = x.id AND r.token = x.token
      AND NOT r.prueba ORDER BY r.creado DESC LIMIT 1) u ON true WHERE NOT x.baja`);
  out.tandas = await A.ajuste('tandas', {}).then((t) => ({ ...A.TANDAS_DEF, ...t })).catch(() => null);
  out.ghl_embudo = await import('./ghl_embudo.js').then((g) => g.estadoGhl()).catch((e) => ({ error: String(e.message).slice(0, 120) }));
  out.envios = (await pdb.q(`SELECT canal, estado, count(*)::int n FROM prospeccion.envios GROUP BY 1,2 ORDER BY 1,2`).catch(() => ({ rows: [] }))).rows;
  // Mensajes automáticos (interruptores, apagados de inicio) y cuántos recibirían el seguimiento ahora, sin mandar nada.
  const [auto, seg, bien] = await Promise.all([import('./automaticos.js'), import('./seguimiento.js'), import('./bienvenida.js')]);
  const vista = await seg.pasadaSeguimiento({ mandar: false }).catch((e) => ({ error: String(e.message).slice(0, 120) }));
  await bien.migrarBienvenida().catch(() => {});
  out.automaticos = {
    interruptores: await auto.interruptores({ fresco: true }),
    plantilla_seguimiento: yc.plantillas_extra?.[seg.PLANTILLA_SEGUIMIENTO.nombre]?.estado || null,
    plantilla_nueva: yc.plantillas_extra?.propuesta_pagina_web_v2?.estado || null,
    plantilla_pubs: yc.plantillas_extra?.propuesta_paginas_y_publicaciones?.estado || null,
    seguimiento_ahora: vista.error ? vista : { abrio_sin_contestar: vista.abrio.length, por_vencer_precio: vista.precio.length },
    publicador: bien.viaPublicador(),
    clientes: await n(`SELECT count(*) FILTER (WHERE pago_estado='pagado')::int pagados, count(*) FILTER (WHERE redes_liga_en IS NOT NULL)::int con_liga_redes,
        count(*) FILTER (WHERE redes_conectadas_en IS NOT NULL)::int redes_conectadas, count(*) FILTER (WHERE bienvenida_en IS NOT NULL)::int bienvenidas FROM prospeccion.negocios`),
    // Qué tan adelantada va la publicación de los que pagaron (publicacion_pagada.js): solo conteos por estado.
    publicacion: Object.fromEntries((await pdb.q(`SELECT coalesce(publicar_estado,'anterior') e, count(*)::int c FROM prospeccion.negocios WHERE pago_estado='pagado' GROUP BY 1`).catch(() => ({ rows: [] }))).rows.map((r) => [r.e, r.c])),
  };
  out.operadora = await estadoOperadora().catch((e) => ({ error: String(e.message).slice(0, 120) }));
  return out;
}

/**
 * ¿Está la operadora lista y trabajando? (13-dic-2026). Solo sí/no, fechas y conteos: si su correo está dado de alta
 * como operadora en cuentas y cuándo entró por última vez, el prospecto que tiene abierto (días, cuántas propuestas
 * pasaron la revisión automática, cuántos mensajes escribió en su chat) y cuántas correcciones hay guardadas.
 */
export async function estadoOperadora() {
  const [{ CORREO_OPERADORA, enRevision }, C, edb] = await Promise.all([import('./operadora.js'), import('../cuentas/index.js'), import('../entrevista/db.js')]);
  const correo = CORREO_OPERADORA();
  const out = {};
  try {
    const ops = await C.interno('/interno/operadores', { method: 'GET' });
    const o = (Array.isArray(ops) ? ops : []).find((x) => String(x.email || '').toLowerCase() === correo);
    out.dada_de_alta = Boolean(o);
    out.ultimo_acceso = o?.ultimo_acceso || null;
    out.operadores = Array.isArray(ops) ? ops.length : null;
  } catch (e) { out.cuentas_error = String(e.message).slice(0, 120); }
  const n0 = await enRevision(correo).catch(() => null);
  if (n0) {
    const ab = { desde: n0.revision_correo, dias: Math.floor((Date.now() - new Date(n0.revision_correo)) / 86400000), revision_auto: n0.revision_auto || null, propuestas: (n0.opciones || []).length, ocultas: Array.isArray(n0.ocultas) ? n0.ocultas.length : 0 };
    const r = (await pdb.q(`SELECT buenas, total FROM prospeccion.revision_auto WHERE negocio_id = $1 AND NOT prueba ORDER BY creado DESC LIMIT 1`, [n0.id]).catch(() => ({ rows: [] }))).rows[0];
    if (r) Object.assign(ab, { buenas: r.buenas, total: r.total });
    if (n0.entrevista_id) {
      const m = (await edb.q(`SELECT count(*) FILTER (WHERE rol = 'cliente')::int escritos, count(*)::int mensajes, max(creado) FILTER (WHERE rol = 'cliente') ultimo FROM mensajes WHERE entrevista_id = $1`, [n0.entrevista_id]).catch(() => ({ rows: [{}] }))).rows[0] || {};
      Object.assign(ab, { mensajes_de_ella: m.escritos ?? null, mensajes_total: m.mensajes ?? null, ultimo_mensaje_de_ella: m.ultimo || null });
      const dueno = (await edb.q(`SELECT 1 FROM operador_paginas WHERE email = $1 AND usuario_id = $2`, [correo, `web-prospecto-${n0.folio}`]).catch(() => ({ rows: [] }))).rows.length > 0;
      ab.asignado_a_ella = dueno;
    }
    out.abierto = ab;
  } else out.abierto = null;
  out.correcciones_guardadas = (await n(`SELECT count(*)::int n FROM prospeccion.pedidos_operadora WHERE canal <> 'prueba'`))?.n ?? null;
  return out;
}
