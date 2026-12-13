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
      count(*) FILTER (WHERE NOT baja AND revision_correo IS NULL AND coalesce(revision_estado,'') NOT IN ('descartado','fallo'))::int por_revisar
    FROM prospeccion.negocios`);
  const rev = await import('./telegram_revision.js');
  await rev.migrar().catch(() => {});
  out.telegram = {
    bot: await rev.infoBot(),
    ligadas: await n(`SELECT count(*)::int operadoras_ligadas FROM prospeccion.operadoras_tg`),
    avisos: await n(`SELECT count(*)::int avisos, count(*) FILTER (WHERE coalesce(enviados,0) > 0)::int avisos_entregados, max(creado) ultimo_aviso FROM prospeccion.avisos_operadora`),
  };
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
    seguimiento_ahora: vista.error ? vista : { abrio_sin_contestar: vista.abrio.length, por_vencer_precio: vista.precio.length },
    publicador: bien.viaPublicador(),
    clientes: await n(`SELECT count(*) FILTER (WHERE pago_estado='pagado')::int pagados, count(*) FILTER (WHERE redes_liga_en IS NOT NULL)::int con_liga_redes,
        count(*) FILTER (WHERE redes_conectadas_en IS NOT NULL)::int redes_conectadas, count(*) FILTER (WHERE bienvenida_en IS NOT NULL)::int bienvenidas FROM prospeccion.negocios`),
  };
  return out;
}
