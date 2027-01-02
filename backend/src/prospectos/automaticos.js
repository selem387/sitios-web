// Interruptores de los mensajes automáticos a prospectos y clientes (12-dic-2026, decisión de Sebastián: todo mensaje
// automático nuevo queda APAGADO hasta que él diga). Viven en prospeccion.config (clave 'auto_<nombre>', valor 'si'/'no'),
// así se prenden o apagan sin redesplegar: POST /prospectos/v1/automaticos con la llave del servicio.
// - seguimiento: plantilla a quien abrió sus propuestas y no contestó, y recordatorio antes de que suba el precio (seguimiento.js).
// - bienvenida: mensaje completo justo después del pago, con la liga para conectar sus redes (bienvenida.js).
import * as pdb from './db.js';

// - revision_telegram: el prospecto que le toca revisar a la operadora le llega también a su Telegram (13-dic-2026).
// - entrega: al cliente que pagó le llegan por WhatsApp los avisos de su dominio, su página publicada y su panel
//   (publicacion_pagada.js, 17-dic-2026). Apagado, le llegan a la operadora para que los mande ella.
// - carrusel: la operadora puede mandarle a un negocio el WhatsApp con las portadas de sus páginas, uno por uno y solo con sus páginas y
//   sus 30 publicaciones aprobadas (carrusel.js). Encenderlo no manda nada: hace que aparezca el botón.
// - calentamiento: antes del primer WhatsApp, la operadora comenta su publicación estrella y sale al día siguiente (16-dic-2026).
// - mes: al otro día en la mañana se manda la liga del calendario con sus publicaciones (mes/venta.js, 22-dic-2026).
// - planes: los tres planes, cuando terminó de ver su calendario (mes/venta.js).
// - cobro_planes: el calendario abre el pago real de Stripe al elegir plan. Apagado, solo se anota y se avisa al equipo.
// - publicar_mes: cada día sale en sus redes la publicación que el cliente aprobó (mes/publicar.js).
// - aviso9: a las 9 de la mañana le llega a la operadora, por Telegram, el mensaje con la liga de cada negocio al que le tocó "Generar
//   propuestas" un día antes (recorrido.js, 23-dic-2026). Encendido, Negocios cambia "Enviar Propuestas" por "Generar propuestas".
// - fila_mes: los negocios que están por revisar entran solos a la fila de sus 30 publicaciones (mes/index.js). No le escribe a nadie.
// - estudio_giro: renueva el estudio de cada giro, competencia y anuncios cada mes y lo viral cada semana. Gasta consultas (mes/estudio).
// - estudio_textos: las publicaciones que se escriban desde entonces usan las fórmulas de ese estudio (mes/estudio).
// - ofertas: las publicaciones del mes usan las promociones y precios que alguien confirmó, y ningún otro (mes/ofertas.js, 23-dic-2026).
// - ofertas_dueno: además, el equipo puede pasarle al dueño la liga para que él las confirme. Nada se manda solo.
// - resenas_100: antes de escribir un mes nuevo se leen unas 100 reseñas de Google del negocio (mes/resenas.js). Cada lectura se paga en Apify.
// - tono_propio: las publicaciones que se escriban desde entonces suenan como el negocio y parten de lo que más gustó en sus redes (mes/tono.js).
// - ideas: antes de escribir las publicaciones del mes se califican 60 ideas y se escriben las 30 mejores (mes/ideas.js). No le escribe a nadie.
// - tendencias_mes: cuatro de las 30 publicaciones se escriben con un formato de tendencia (mes/tendencias.js, 23-dic-2026). No le escribe a nadie.
// - resultados: cada lunes se leen los likes, comentarios, envíos y alcance de lo publicado y se ajusta qué le funciona a cada negocio y
//   a su giro (mes/resultados.js, 23-dic-2026). Solo lee y calcula.
// - resultados_pesan: lo aprendido influye en las ideas de las publicaciones que se escriban de ahí en adelante.
// - fechas_locales: hasta dos publicaciones de cada cliente hablan de una fecha de Mérida (mes/fechas_mes.js, 23-dic-2026). Hacer cada una
//   cuesta lo mismo que rehacer un video. No le escribe a nadie.
// - revision_dueno: a Sebastián le llega a su Telegram cada negocio terminado, uno por uno, y al aprobarlo el siguiente (revision_dueno.js,
//   23-dic-2026). Apagada desde el 27-dic-2026: el reparto ya no espera su aprobación.
// - ver_carrusel: en la llamada se le pide al negocio que escriba "ver" y le llegan las portadas de sus páginas (escribe_ver.js, 28-dic-2026). Al
//   encenderlo cambia también el guion de la llamada.
// - ver_prueba: lo mismo, solo con el celular de Sebastián y su negocio de prueba (mes/prueba_ver.js).
// - turnos: los negocios terminados que nadie tiene les llegan a todo el equipo por Telegram con el botón "Lo tomo yo"; se lo
//   queda el primero (turnos.js, 26-dic-2026). No le escribe a ningún negocio.
// - turnos_prueba: lo mismo, solo con Sebastián y su negocio de prueba.
// - anuncio: el café que escribe desde el anuncio recibe la pregunta por su nombre y se le prepara todo (anuncio.js, 27-dic-2026). Le escribe
//   a negocios: apagado hasta que Sebastián diga.
// - anuncio_solo: lo que pasó la revisión con capturas sale sin que Sebastián lo vea. Apagado, cada uno espera su "Mandárselo" en Telegram.
// - anuncio_rehacer: al negocio del anuncio que mande fotos por WhatsApp después de recibir su liga se le pregunta, una vez por tanda, si se rehacen
//   publicaciones con ellas. Si dice que sí se rehacen hasta 15, unos 0.45 dólares. Apagado, esas fotos se guardan y nada más (mes/fotos_anuncio.js, 28-dic-2026).
// - anuncio_ghl: cada negocio que escribe por el anuncio aparece en su propio pipeline del GoHighLevel de TimeWins, con la etapa en la que va y cuántas
//   publicaciones vio (anuncio_ghl.js, 31-dic-2026). No le escribe a nadie: esos contactos van sin teléfono y sin correo.
// - anuncio_meta: a Meta se le avisa quién confirmó su negocio, quién vio los planes y quién pagó de los que tocaron un anuncio (anuncio_meta.js, 2-ene-2027).
//   Sale de aquí el toque del anuncio, el navegador y el monto; nunca un nombre, un teléfono ni un mensaje.
// - pedir_fotos: con menos de 12 fotos, en la ventana de cada publicación se le dice con cuántas se hizo y puede agregar más, y la
//   operadora tiene en Negocios el botón para pedírselas (mes/fotos_dueno.js, 23-dic-2026). No le escribe a nadie.
// - pedir_fotos_wa: además, el sistema le manda solo el WhatsApp para pedirlas y las gracias. Apagado hasta que Sebastián revise cómo está todo.
// - analizador_clientes: cualquier cuenta de timewins.ai puede entrar a /analizador (analizador/index.js, 27-dic-2026). Apagado, solo entra el
//   operador general. No le escribe a nadie; lo que puede gastar es buscar en Google el negocio de quien entra.
export const NOMBRES = ['seguimiento', 'bienvenida', 'revision_telegram', 'carrusel', 'calentamiento', 'entrega', 'mes', 'planes', 'cobro_planes', 'publicar_mes', 'aviso9', 'fila_mes', 'estudio_giro', 'estudio_textos', 'ofertas', 'ofertas_dueno', 'resenas_100', 'tono_propio', 'ideas', 'tendencias_mes', 'resultados', 'resultados_pesan', 'fechas_locales', 'revision_dueno', 'ver_carrusel', 'ver_prueba', 'turnos', 'turnos_prueba', 'anuncio', 'anuncio_solo', 'anuncio_rehacer', 'anuncio_ghl', 'anuncio_meta', 'pedir_fotos', 'pedir_fotos_wa', 'analizador_clientes'];
let cache = { en: 0, v: null };

async function migrar(q) {
  await q(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`);
}

/** → { seguimiento: bool, bienvenida: bool }. Sin fila (o sin base) = apagado. Caché de 30 s. */
export async function interruptores({ q = pdb.q, fresco = false } = {}) {
  if (!fresco && cache.v && Date.now() - cache.en < 30000) return cache.v;
  const v = Object.fromEntries(NOMBRES.map((k) => [k, false]));
  try {
    if (q === pdb.q && !pdb.activo()) return v;
    await migrar(q);
    for (const r of (await q(`SELECT clave, valor FROM prospeccion.config WHERE clave = ANY($1)`, [NOMBRES.map((k) => `auto_${k}`)])).rows) v[r.clave.slice(5)] = r.valor === 'si';
  } catch (err) { console.error('[automaticos] leer', err.message); }
  cache = { en: Date.now(), v };
  return v;
}

export const encendido = async (nombre, opts) => Boolean((await interruptores(opts))[nombre]);

export async function cambiar(nombre, valor, { q = pdb.q } = {}) {
  if (!NOMBRES.includes(nombre)) throw new Error(`interruptor desconocido: ${nombre}`);
  await migrar(q);
  await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now()`, [`auto_${nombre}`, valor ? 'si' : 'no']);
  cache = { en: 0, v: null };
  return interruptores({ q, fresco: true });
}

/**
 * Encendido de "pedir fotos" (Sebastián aprobó el texto y subirlo el 27-dic-2026; el 23: "todavía que no envíe ningún mensaje. Eso lo tiene
 * que hacer a mano la operadora por ahora"). Una sola vez, con su marca, para no volver a encenderlo si luego se apaga. 'pedir_fotos_wa' no se toca: sigue apagado.
 */
export async function encenderFotosUnaVez({ q = pdb.q } = {}) {
  if (q === pdb.q && !pdb.activo()) return null;
  await migrar(q);
  const mio = (await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('pedir_fotos_inicio','si') ON CONFLICT (clave) DO NOTHING RETURNING clave`)).rows.length > 0;
  return mio ? cambiar('pedir_fotos', true, { q }) : interruptores({ q, fresco: true });
}

/**
 * Encendido de la bienvenida al pagar (13-dic-2026, Sebastián: "Enciéndela"). Corre una sola vez: la marca
 * 'bienvenida_inicio' en prospeccion.config evita que vuelva a encenderla si luego se apaga a mano. No manda nada:
 * solo cambia el interruptor; el mensaje sale cuando un cliente paga.
 */
export async function encenderBienvenidaUnaVez({ q = pdb.q } = {}) {
  if (q === pdb.q && !pdb.activo()) return null;
  await migrar(q);
  const ya = (await q(`SELECT 1 FROM prospeccion.config WHERE clave = 'bienvenida_inicio'`)).rows.length > 0;
  if (ya) return interruptores({ q, fresco: true });
  await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('bienvenida_inicio', $1) ON CONFLICT DO NOTHING`, [new Date().toISOString()]);
  return cambiar('bienvenida', true, { q });
}

/**
 * Encendido del seguimiento a prospectos (14-dic-2026, Sebastián: "Que lo enciendas", ya con la plantilla
 * seguimiento_propuesta aprobada por Meta). Una sola vez, con la marca 'seguimiento_inicio': si luego se apaga a mano,
 * no se vuelve a prender. Solo cambia el interruptor; los mensajes los manda la pasada programada (seguimiento.js).
 */
export async function encenderSeguimientoUnaVez({ q = pdb.q } = {}) {
  if (q === pdb.q && !pdb.activo()) return null;
  await migrar(q);
  const ya = (await q(`SELECT 1 FROM prospeccion.config WHERE clave = 'seguimiento_inicio'`)).rows.length > 0;
  if (ya) return interruptores({ q, fresco: true });
  await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('seguimiento_inicio', $1) ON CONFLICT DO NOTHING`, [new Date().toISOString()]);
  return cambiar('seguimiento', true, { q });
}

/**
 * Encendido del calentamiento (16-dic-2026, Sebastián: "¿te parece que armemos eso?… sí"). Una sola vez, con la marca
 * 'calentamiento_inicio': si luego se apaga a mano, no se vuelve a prender.
 */
export async function encenderCalentamientoUnaVez({ q = pdb.q } = {}) {
  if (q === pdb.q && !pdb.activo()) return null;
  await migrar(q);
  const ya = (await q(`SELECT 1 FROM prospeccion.config WHERE clave = 'calentamiento_inicio'`)).rows.length > 0;
  if (ya) return interruptores({ q, fresco: true });
  await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('calentamiento_inicio', $1) ON CONFLICT DO NOTHING`, [new Date().toISOString()]);
  return cambiar('calentamiento', true, { q });
}

/**
 * Encendido de las promociones confirmadas por el equipo (23-dic-2026, Sebastián: "Sí, sí", tras ensayarlas con la IA real: 4 de 4). Una
 * sola vez, con la marca 'ofertas_inicio': si luego se apaga a mano, no se vuelve a prender. No le escribe a nadie; 'ofertas_dueno' sigue apagado.
 */
export async function encenderOfertasUnaVez({ q = pdb.q } = {}) {
  if (q === pdb.q && !pdb.activo()) return null;
  await migrar(q);
  const puesta = await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('ofertas_inicio', $1) ON CONFLICT DO NOTHING RETURNING clave`, [new Date().toISOString()]);
  return puesta.rows.length ? cambiar('ofertas', true, { q }) : interruptores({ q, fresco: true });
}

/**
 * La prueba de "Escribe ver" (30-dic-2026, Sebastián por voz: dio su WhatsApp para recibirla). Contesta solo a su celular y con su negocio de
 * prueba; 'ver_carrusel', el de los negocios, no se toca. Una sola vez, con su marca: si luego se apaga a mano, un reinicio no la prende.
 */
export async function encenderVerPruebaUnaVez({ q = pdb.q } = {}) {
  if (q === pdb.q && !pdb.activo()) return null;
  await migrar(q);
  const puesta = await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('ver_prueba_inicio', $1) ON CONFLICT DO NOTHING RETURNING clave`, [new Date().toISOString()]);
  return puesta.rows.length ? cambiar('ver_prueba', true, { q }) : interruptores({ q, fresco: true });
}

/** La revisión uno por uno se apaga una sola vez (27-dic-2026, Sebastián: "que lo reciban sin esperarme"), con la marca 'revision_dueno_fin'. Si luego se prende a mano, un reinicio no la apaga. → true si la apagó ahora */
export async function apagarDuenoUnaVez({ q = pdb.q } = {}) {
  if (q === pdb.q && !pdb.activo()) return false;
  await migrar(q);
  const puesta = await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('revision_dueno_fin', $1) ON CONFLICT DO NOTHING RETURNING clave`, [new Date().toISOString()]);
  if (!puesta.rows.length) return false;
  await cambiar('revision_dueno', false, { q });
  return true;
}
