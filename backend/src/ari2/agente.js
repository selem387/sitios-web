// Ari 2: un turno de conversación. Registra lo que mandó el cliente, arma el ESTADO real (datos, archivos, redes,
// opciones, página), deja que el modelo decida y llame herramientas, y devuelve su respuesta con el mismo contrato
// que la Ari de guion (entrevista/agente.js → procesarMensaje), más `botones` y `motor`.
import crypto from 'node:crypto';
import { SISTEMA, HERRAMIENTAS } from './instrucciones.js';
import { conversar, fallo, leerRespuesta } from './modelo.js';
import { etiquetarFotos, estadoFotosPorSeccion } from '../generador/fotos_por_seccion.js';
import { crearEjecutor, faltaParaOpciones, estadoOpciones, lanzarOpciones, redesLeyendo, resumenOpciones, fallaNuestra, trabajoNuevas, nuevasCorriendo, LATIDO_MS } from './herramientas.js';

export const MOTOR = 'ari2';
export const esAri2 = (e) => e?.metadata?.motor === MOTOR;
const FALLA = 'Tuve un problema técnico y no alcancé a procesar tu mensaje. ¿Me lo mandas otra vez, por favor? 🙏';

const tipoMedia = (t, mime = '') => {
  t = String(t || '').toLowerCase(); mime = String(mime).toLowerCase();
  if (t.startsWith('im') || mime.startsWith('image/')) return 'imagen';
  if (t.startsWith('vid') || mime.startsWith('video/')) return 'video';
  if (t.startsWith('au') || mime.startsWith('audio/')) return 'audio';
  if (t.startsWith('ub') || t.startsWith('loc')) return 'ubicacion';
  return 'documento';
};

/** Guarda el texto y cada archivo del cliente (fotos descritas con IA, 4 a la vez; audios transcritos). → claves nuevas */
async function registrarEntrada(e, texto, entrantes, deps) {
  const { db } = deps;
  if (texto) await db.insertarMensaje(e.id, { rol: 'cliente', tipo: 'texto', contenido: texto });
  let n = (await db.assetsDe(e.id)).length;
  const desc = new Map();
  const cola = entrantes.filter((m) => tipoMedia(m.tipo, m.mime) === 'imagen');
  const obrero = async () => { for (let m = cola.shift(); m; m = cola.shift()) desc.set(m, await deps.describirImagen(m.url).catch(() => null)); };
  await Promise.all([obrero(), obrero(), obrero(), obrero()]);
  const claves = [];
  for (const m of entrantes) {
    const tipo = tipoMedia(m.tipo, m.mime);
    if (tipo === 'audio') {
      const t = await deps.transcribirAudio(m.url).catch(() => null);
      await db.insertarMensaje(e.id, { rol: 'cliente', tipo: 'audio', contenido: t?.texto ? null : '[audio sin transcripción]', transcripcion: t?.texto || null });
      continue;
    }
    if (tipo === 'ubicacion') { await db.insertarMensaje(e.id, { rol: 'cliente', tipo, contenido: `[ubicación] ${m.url}${m.caption ? ` ${m.caption}` : ''}` }); continue; }
    const clave = `a${++n}`;
    const d = tipo === 'imagen' ? desc.get(m) : null;
    const msgId = await db.insertarMensaje(e.id, { rol: 'cliente', tipo, contenido: `[${tipo} ${clave}${m.caption ? `: ${m.caption}` : ''}${d ? ` — ${d.descripcion} (calidad ${d.calidad})` : ''}]` });
    await db.insertarAsset(e.id, { mensaje_id: msgId, clave, tipo: d?.tipo || (tipo === 'documento' ? 'documento' : tipo === 'video' ? 'video' : 'foto_otro'), url: m.url, mime: m.mime, nota: m.caption, descripcion_ia: d?.descripcion, calidad: d?.calidad, usar: d?.calidad !== 'mala' });
    if (tipo === 'imagen') claves.push(clave);
  }
  return claves;
}

/** Secciones del panel del dueño y qué cambia cada una (lo que hay de verdad en panel/pagina.js). */
export function panelDe(brief = {}) {
  const menu = brief.negocio?.arquetipo === 'restaurante' || /restaur|caf[eé]|panad|bar\b|parrill|taquer|comida/i.test(String(brief.negocio?.giro || ''));
  return {
    no_existe: 'No hay más secciones que estas. No inventes pasos ni botones del panel.',
    de_donde_sale: 'Todo lo que se ve en su página (textos, precios, fotos, destacados o promociones) sale de sus datos guardados y se cambia desde su panel. Nada viene de sus redes.',
    secciones: [
      'Nombre de tu negocio',
      'Primera pantalla (titular, frase y botón)',
      menu ? 'Menú, precios y fotos: cada platillo con nombre, precio, descripción, su foto y la casilla "Destacar en Lo más pedido". Los destacados con foto son los que salen en la tira de platillos con foto ("Lo más pedido").' : 'Productos y servicios con precios',
      ...(menu ? ['Código QR para tus mesas: descarga el QR (en su propio dominio, lleva a la página de su menú) y las tarjetas de mesa en PDF', 'Imagen de tu menú: el botón "Generar imagen del menú" arma una imagen con los colores, letras y logo de su página y todos sus platillos, en una hoja carta (o dos si el menú es largo), para imprimir (PDF) o compartir (imagen). Además se le entrega sola aquí en el chat al publicar su página y otra vez unos minutos después de cada cambio en su menú, logo o colores (no tiene que pedirla).'] : []),
      'Promociones: la sección "Promociones" de su página; cada promoción con su foto, nombre, precio y descripción, con botones para agregar, quitar y reordenar (si las quita todas, la sección deja de salir)',
      'Promoción: un solo aviso de texto (sin fotos) que sale arriba en la página',
      'Horarios y contacto',
      'Redes sociales',
      'Fotos y logo',
      'Historia',
      'Preguntas frecuentes',
      'Comentarios de clientes',
      'Otros textos de tu página (botones, títulos y frases)',
    ],
  };
}

/** Respuestas de Ari que culpan a las redes (cuenta privada, no se pudieron leer…). */
export const culpaRedes = (texto) => /(instagram|facebook|redes)[^.]{0,120}(privad|no se pud|no respond|no funcion|no pudimos)|(no se pud|no pudimos)[^.]{0,60}(leer|traer)[^.]{0,40}(instagram|facebook|redes)/i.test(String(texto || ''));

/** La plática como la lee el modelo. Con la página elegida, se quitan las respuestas viejas de Ari que culpaban a las redes. */
export function platicaParaModelo(mensajes, elegida) {
  return mensajes.map((m) => {
    if (elegida && m.rol !== 'cliente' && culpaRedes(m.contenido)) return 'Ari: (respuesta anterior quitada porque tenía un error)';
    return `${m.rol === 'cliente' ? 'Cliente' : 'Ari'}: ${m.transcripcion ? `[nota de voz] ${m.transcripcion}` : m.contenido || ''}`;
  }).join('\n');
}

/** Quita asteriscos y guiones bajos de negritas/cursivas que el modelo a veces pone; deja las ligas intactas. */
export const sinMarcas = (t) => String(t || '').replace(/(\*\*|\*|__)(?=\S)([^*\n]+?)(?<=\S)\1/g, '$2');

const SISTEMA_INTERNO = ['propuestas', 'opciones_trabajo', 'seleccion', 'reseleccion', 'vistazo', 'rediseno_pendiente'];
/** Lo que el modelo ve de la situación real del cliente. */
export async function armarEstado(e, deps, { notaRedes = null } = {}) {
  const brief = e.brief || {};
  const assets = await deps.db.assetsDe(e.id).catch(() => []);
  const { redes_extraccion: rx, marca = {}, pago_pagina, tecnico, administracion, plataforma, ...datos } = brief;
  const marcaVisible = Object.fromEntries(Object.entries(marca).filter(([k]) => !SISTEMA_INTERNO.includes(k)));
  const p = marca.propuestas || {};
  const est = estadoOpciones(brief);
  return {
    datos: { ...datos, marca: marcaVisible },
    archivos: assets.slice(-40).map((a) => ({ clave: a.clave, tipo: a.tipo, calidad: a.calidad || null, se_usa: a.usar !== false, que_es: String(a.descripcion_ia || a.nota || '').slice(0, 140) })),
    fotos_utiles: deps.fotosUtiles(assets).length,
    // Con la página ya armada, la lectura de redes es historia: si se le pasa al modelo, la usa como explicación de todo
    // (9-dic-2026, La Trankera: contestaba "tu Instagram no se pudo leer" a preguntas del panel). Solo se dice que ya no aplica.
    redes: est === 'elegida' ? 'ya no aplica: su página ya está armada; no menciones sus redes salvo que él pregunte por ellas' : !rx ? 'sin leer' : redesLeyendo(brief) ? 'leyendo' : { estado: rx.estado === 'lista' ? 'leidas' : fallaNuestra(rx) ? 'no se pudieron leer por un problema nuestro (no de su cuenta)' : 'no se pudieron leer', fotos_tomadas: rx.n_fotos || 0, encontrado: rx.resumen || null, ...(notaRedes ? { nota: notaRedes } : {}) },
    opciones: { estado: est, lista: resumenOpciones(p), elegida: p.estado === 'elegida' ? p.elegido : null },
    pagina: est === 'elegida' ? await deps.urlPagina(e.id).catch(() => null) : null,
    // Qué se administra en su panel (9-dic-2026): con la página elegida, el modelo explica de dónde sale cada cosa con esto
    // y no con suposiciones.
    ...(est === 'elegida' ? { panel: panelDe(brief) } : {}),
    falta_para_opciones: faltaParaOpciones(brief, assets, deps.fotosUtiles),
    // Plan de referidos y cobro (15-dic-2026).
    recomendacion: deps.referidos ? await deps.referidos.recomendacionDe(e.usuario_id).then((r) => (!r ? 'sin preguntar' : r.via === 'ninguno' ? 'nadie lo recomendó' : r.de ? `lo recomendó ${r.de}` : 'ya se preguntó')).catch(() => 'ya se preguntó') : 'ya se preguntó',
    ...(est === 'elegida' ? { arranque: { estado: pago_pagina?.estado === 'pagado' ? (pago_pagina.fuente === 'arranque_gratis' ? 'arrancada_gratis' : 'pagada') : pago_pagina?.estado === 'pendiente' ? 'liga_de_pago_vieja' : 'falta_direccion', direccion: tecnico?.quiere_dominio === false ? 'sin dirección propia' : tecnico?.dominio || tecnico?.dominio_deseado || null, ...(brief.redes_interes ? { redes_interes: brief.redes_interes } : {}) } } : {}),
    // Secciones con fotos de su giro (12-dic-2026): qué tiene, qué ya mandó y cuál se le está pidiendo.
    ...(est === 'elegida' ? {} : { fotos_por_seccion: estadoFotosPorSeccion(brief) }),
  };
}

/**
 * Con las redes ya leídas (o fallidas): si todavía no hay opciones y ya está lo necesario, se preparan solas.
 * 7-dic-2026 (caso La Tranquera, por Telegram): Ari leyó el Instagram y prometió las opciones, pero el modelo no pidió
 * prepararlas y nunca llegaron. Leer redes ya implica que el cliente espera sus opciones: no depende de que el modelo
 * lo pida. Si de las redes no salió material, se le piden fotos una sola vez.
 */
export async function alTerminarRedes(e, deps, trabajos = []) {
  const brief = e.brief || {};
  if (!brief.redes_extraccion || redesLeyendo(brief)) return 'leyendo';
  if (!['sin_generar', 'esperando_redes'].includes(estadoOpciones(brief))) return 'nada';
  const assets = await deps.db.assetsDe(e.id).catch(() => []);
  const falta = faltaParaOpciones(brief, assets, deps.fotosUtiles);
  if (!falta.length) { await lanzarOpciones({ e, deps, trabajos }); return 'lanzadas'; }
  // Falta el nombre o el giro: eso lo pide Ari en la plática. Solo si lo único que falta es material se avisa.
  if (falta.length === 1 && /fotos|redes/.test(falta[0]) && brief.marca?.opciones_trabajo?.estado !== 'sin_material') {
    await deps.fijarMarca(e.id, 'opciones_trabajo', { estado: 'sin_material', desde: new Date().toISOString() });
    const rx = brief.redes_extraccion;
    const nuestra = fallaNuestra(rx);
    const que = rx.estado === 'lista'
      ? 'Leí tus redes, pero no encontré fotos que pueda usar en tu página (los anuncios y las imágenes con texto no sirven como fotos).'
      : nuestra
        ? 'Tuve un problema de mi lado para leer tus redes y no pude traer tus fotos.'
        : 'No pude leer tus redes: puede que la cuenta sea privada o que la liga no sea la del negocio.';
    // Regla básica (7-dic-2026): si el cliente da sus redes, o se traen sus fotos o se sabe por qué no. Una falla
    // nuestra se le avisa a Sebastián con el motivo exacto.
    if (nuestra) await deps.avisarEquipo('Ari 2: el lector de redes está fallando', `No se pudieron leer las redes de la entrevista ${e.id} (${rx.ligas?.instagram || rx.ligas?.facebook || ''}). Motivo: ${rx.error}`, e.id).catch(() => {});
    await deps.avisar(e.id, [`${que} ¿Me mandas por aquí algunas fotos de tu negocio? Si no tienes a la mano, dime y preparo tus opciones con imágenes de ejemplo.`], { evento: 'redes_sin_fotos', datos: { estado: rx.estado, error: rx.error || null, avisos: rx.avisos || null } });
    return 'sin_material';
  }
  return 'falta';
}

const vigilando = new Set();
/** Revisa en segundo plano si ya terminaron de leerse las redes y entonces prepara las opciones (alTerminarRedes). */
export async function vigilarRedes(id, deps, { cadaMs = 20000, maxMs = 8 * 60000 } = {}) {
  if (vigilando.has(id)) return;
  vigilando.add(id);
  try {
    const fin = Date.now() + maxMs;
    while (Date.now() < fin) {
      await deps.esperar(cadaMs);
      const e = await deps.db.obtener(id);
      if (!e || !esAri2(e)) return;
      const r = await deps.atenderExtraccion(e, '', []).catch(() => null);
      const brief = r?.brief || e.brief || {};
      if (redesLeyendo(brief)) continue;
      await alTerminarRedes({ ...e, brief }, deps);
      return;
    }
  } finally { vigilando.delete(id); }
}

/**
 * Retoma lo que quedó a medias (corre al arrancar el servicio y cada 5 minutos). Los trabajos de Ari 2 viven en la
 * memoria del proceso: un despliegue o reinicio los corta, y el cliente se quedaba esperando opciones que ya nadie
 * preparaba. Revisa las conversaciones de Ari 2 de las últimas 24 horas.
 */
/**
 * ¿Murió el trabajo de opciones? Con latido (desde 8-dic-2026): si dejó de latir hace más de 3 latidos. Sin latido
 * (trabajos lanzados antes): si lleva más de viejoMs en proceso.
 */
export function trabajoMuerto(brief, viejoMs, ahora = Date.now()) {
  const t = brief?.marca?.opciones_trabajo, desde = new Date(t?.desde).getTime(), l = new Date(brief?.marca?.opciones_latido).getTime();
  if (t?.estado !== 'en_proceso') return false;
  if (l >= desde - 1000) return ahora - l > 3 * LATIDO_MS;
  return ahora - desde > viejoMs;
}

/** Lo que hace /reintentar. Devuelve los textos para el cliente. Más impaciente que el barrido: 3 min sin latido. */
export async function reintentar(e, deps) {
  const brief = e.brief || {}, t = brief.marca?.opciones_trabajo;
  const vivo = t?.estado === 'en_proceso' && (nuevasCorriendo.has(e.id) || !trabajoMuerto(brief, 3 * 60000));
  if (vivo) return ['Tus opciones se están preparando en este momento. En cuanto estén te llegan aquí solas; no tienes que escribir nada.'];
  if (t?.nuevas && (t.estado === 'en_proceso' || t.estado === 'fallo')) {
    const comentario = t.comentario || await deps.ultimoComentarioNuevas?.(e.id).catch(() => null) || 'Opciones distintas a las anteriores.';
    await deps.fijarMarca(e.id, 'opciones_trabajo', { ...t, estado: 'en_proceso', desde: new Date().toISOString(), comentario, reintentada: (t.reintentada || 0) + 1 });
    trabajoNuevas(e.id, comentario, deps).catch((err) => console.error('[ari2] /reintentar nuevas', e.id, err?.message || err));
    return ['Listo, volví a preparar tus opciones nuevas con lo que me pediste. En unos minutos te llegan aquí mismo; no tienes que escribir nada.'];
  }
  const est = estadoOpciones(brief);
  if (est === 'mostradas' || est === 'elegida') return ['No hay nada atorado: tus opciones ya te llegaron. Si ninguna te convence, dime qué te gustaría distinto y te preparo otras.'];
  const falta = faltaParaOpciones(brief, await deps.db.assetsDe(e.id).catch(() => []), deps.fotosUtiles);
  if (falta?.length) return [`Todavía no puedo preparar tus opciones: me falta ${falta.join(', ')}.`];
  await lanzarOpciones({ e, deps, trabajos: [] });
  return ['Listo, volví a preparar tus opciones. En unos minutos te llegan aquí mismo; no tienes que escribir nada.'];
}

export async function reanudar(deps, { viejoMs = 12 * 60000 } = {}) {
  const ids = await deps.pendientes().catch(() => []);
  const hecho = [];
  for (const id of ids) {
    try {
      const e = await deps.db.obtener(id);
      if (!e || !esAri2(e) || e.estado !== 'en_curso') continue;
      const brief = e.brief || {}, t = brief.marca?.opciones_trabajo;
      if (redesLeyendo(brief)) { if (!vigilando.has(id)) { vigilarRedes(id, deps).catch(() => {}); hecho.push([id, 'vigilar']); } continue; }
      // Opciones "en proceso" desde hace rato: el trabajo murió con un reinicio. Se vuelven a preparar.
      if (t?.estado === 'en_proceso' && !t.nuevas && trabajoMuerto(brief, viejoMs)) { await lanzarOpciones({ e, deps, trabajos: [] }); hecho.push([id, 'relanzadas']); continue; }
      // Lo mismo con las opciones nuevas ("ninguna me convence"). Antes no se retomaban: el 8-dic-2026 La Tranquera pidió
      // opciones nuevas, el servicio se reinició a medias y nunca le llegaron, ni la respuesta de que tardaban.
      if (t?.estado === 'en_proceso' && t.nuevas && !nuevasCorriendo.has(id) && trabajoMuerto(brief, viejoMs)) {
        const comentario = t.comentario || await deps.ultimoComentarioNuevas?.(id).catch(() => null) || 'Opciones distintas a las anteriores.';
        await deps.fijarMarca(id, 'opciones_trabajo', { ...t, desde: new Date().toISOString(), comentario, retomada: (t.retomada || 0) + 1 });
        trabajoNuevas(id, comentario, deps).catch((err) => console.error('[ari2] opciones nuevas retomadas', id, err?.message || err));
        hecho.push([id, 'nuevas_relanzadas']); continue;
      }
      const r = await alTerminarRedes(e, deps);
      if (r === 'lanzadas' || r === 'sin_material') hecho.push([id, r]);
    } catch (err) { console.error('[ari2] reanudar', id, err?.message || err); }
  }
  return hecho;
}

/**
 * Revisor (6-dic-2026). En pruebas reales el modelo, ya metido en su plática, afirmó cosas que no pasaron ("ya empecé a
 * preparar tus opciones" con la acción fallida) y se saltó preguntas del cliente. Cuando en el turno quedó una acción
 * sin lograrse o el cliente preguntó algo, el borrador pasa por una segunda lectura con contexto limpio: solo los
 * hechos, lo que dijo el cliente y el borrador. Devuelve el mensaje que sí sale. Si el revisor falla, sale el borrador.
 */
export async function revisar({ borrador, nuevo, anterior = '', estado, llamadas, deps }) {
  // Lo que quedó sin hacer: acciones que fallaron y no se lograron después en el mismo turno.
  const pendientes = llamadas.filter((l, i) => fallo(l) && !llamadas.slice(i + 1).some((x) => x.nombre === l.nombre && !fallo(x)));
  const pregunta = /\?/.test(nuevo || '');
  if (!pendientes.length && !pregunta) return { texto: borrador, revisado: false };
  const hechos = llamadas.filter((l) => !fallo(l)).map((l) => l.nombre);
  const contenido = [
    `ESTADO REAL: ${JSON.stringify({ opciones: estado.opciones?.estado, falta_para_opciones: estado.falta_para_opciones, pagina: estado.pagina, archivos: (estado.archivos || []).length, fotos_utiles: estado.fotos_utiles, ...(estado.panel ? { redes: estado.redes, panel: estado.panel } : {}) })}`,
    `EN ESTE TURNO SÍ SE HIZO: ${hechos.join(', ') || 'nada'}`,
    `EN ESTE TURNO NO SE LOGRÓ: ${pendientes.map((l) => `${l.nombre} — ${l.error || l.resultado?.motivo || 'falló'}${l.resultado?.falta ? ` (falta: ${l.resultado.falta.join('; ')})` : ''}`).join(' | ') || 'nada'}`,
    // Con la página elegida, una respuesta vieja que culpaba a las redes no se le enseña al revisor: la volvía a meter
    // (10-dic-2026, La Trankera).
    `LO ÚLTIMO QUE TÚ LE HABÍAS DICHO: ${estado.panel && culpaRedes(anterior) ? '(una respuesta con un error; no la uses)' : anterior || '(nada: es el inicio)'}`,
    `EL CLIENTE ESCRIBIÓ: ${nuevo || '(nada)'}`,
    `BORRADOR DE RESPUESTA: ${borrador}`,
    'Revisa el borrador con dos reglas. 1) No puede decir ni dar a entender que se hizo algo de la lista NO SE LOGRÓ; si lo hace, corrígelo: di qué falta o qué no se pudo, en sencillo, y pide lo que haga falta. 2) Si el cliente preguntó algo, la respuesta debe contestarlo primero, con lo que sabes por tus instrucciones y el ESTADO; si no lo sabes, dilo. Nunca agregues explicaciones que no estén en ESTADO REAL (por ejemplo, culpar a sus redes). La plática ya va avanzada: no saludes ni te presentes. Si el borrador ya cumple las dos reglas, responde {"ok":true}. Si no, responde {"mensaje":"..."} con la versión corregida: conserva el tono y lo que sí es cierto, máximo 4 líneas y una sola pregunta. Responde solo con ese JSON.',
  ].join('\n');
  try {
    const r = await deps.llamar({ system: SISTEMA, messages: [{ role: 'user', content: contenido }] });
    const txt = (Array.isArray(r.content) ? r.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n') : String(r.content || ''));
    const o = leerRespuesta(txt);
    return o?.mensaje ? { texto: o.mensaje, revisado: true, pendientes: pendientes.map((l) => l.nombre) } : { texto: borrador, revisado: false, pendientes: [] };
  } catch { return { texto: borrador, revisado: false }; }
}

export async function procesarMensaje2(b, deps) {
  const { db } = deps;
  const usuario_id = String(b.usuario_id || '').trim().slice(0, 120);
  if (!usuario_id) throw Object.assign(new Error('falta usuario_id'), { status: 400 });
  let texto = String(b.texto || '').trim().slice(0, 4000);
  const entrantes = (Array.isArray(b.media) ? b.media : []).filter((m) => /^https?:\/\//.test(m?.url || '')).slice(0, 18);
  // El chat web manda la palabra "pagina" para arrancar: no es un mensaje del cliente.
  if (/^p[aá]gina\W*$/i.test(texto)) texto = '';
  const reiniciar = b.reiniciar === true || /^reiniciar\W*$/i.test(texto);
  const t0 = Date.now();

  let e = await db.activa(usuario_id);
  if (reiniciar && e) { await db.guardar(e.id, { estado: 'cancelada' }); await db.evento(e.id, 'reiniciada'); e = null; texto = ''; }
  let nueva = false;
  if (!e) {
    e = await db.crear({ id: crypto.randomUUID(), usuario_id, canal: b.canal, callback_url: b.callback_url, metadata: { ...(b.metadata || {}), motor: MOTOR } });
    nueva = true;
    await db.evento(e.id, 'entrevista_creada', { canal: b.canal, motor: MOTOR });
  }

  const clavesNuevas = await registrarEntrada(e, texto, entrantes, deps);
  // Fotos que llegan cuando Ari pidió las de una sección (fotos_por_seccion.js): quedan en esa sección.
  if (clavesNuevas.length) {
    const b2 = etiquetarFotos(e.brief || {}, clavesNuevas);
    if (b2 !== e.brief) { await db.guardar(e.id, { brief: b2 }); e = { ...e, brief: b2 }; await db.evento(e.id, 'fotos_en_seccion', { seccion: b2.fotos.pidiendo?.seccion, claves: clavesNuevas }).catch(() => {}); }
  }

  // /reintentar (8-dic-2026, pedido de Sebastián tras el caso La Tranquera): relanza la preparación de opciones si se
  // atoró, sin pasar por el modelo y sin tocar nada más. Si el trabajo sigue vivo, solo lo dice.
  if (!nueva && /^\/?reintentar\W*$/i.test(texto)) {
    const textos = await reintentar(e, deps);
    for (const t of textos) await db.insertarMensaje(e.id, { rol: 'agente', contenido: t });
    await db.evento(e.id, 'reintentar', { respuesta: textos[0].slice(0, 120) }).catch(() => {});
    const fin = (await db.obtener(e.id)) || e;
    return { sesion_id: fin.id, usuario_id, estado: fin.estado, nombre: fin.nombre || null, bloque: null, paso: 0, total_pasos: 0, esperando: 'texto', respuestas: textos, botones: [], acciones: [{ n: 'reintentar', ok: true }], revisado: false, metadata: fin.metadata || {}, motor: MOTOR, trabajos: [] };
  }
  if (!texto && !entrantes.length) await db.insertarMensaje(e.id, { rol: 'sistema', contenido: nueva ? '(inició la conversación)' : '(mensaje vacío)' });

  // Ya pagó (o dice que pagó) y va lo de su dirección: lo atiende el flujo de la dirección de siempre (pago_pagina.js).
  if (!nueva && texto && e.brief?.pago_pagina && deps.pago?.postCierre) {
    const textos = await deps.pago.postCierre(e, texto).catch((err) => { console.error('[ari2] postcierre', err?.message || err); return null; });
    if (textos?.length) {
      for (const t of textos) await db.insertarMensaje(e.id, { rol: 'agente', contenido: t });
      await db.evento(e.id, 'ari2_postcierre', { respuesta: String(textos[0]).slice(0, 120) }).catch(() => {});
      const fin = (await db.obtener(e.id)) || e;
      return { sesion_id: fin.id, usuario_id, estado: fin.estado, nombre: fin.nombre || null, bloque: null, paso: 0, total_pasos: 0, esperando: 'texto', respuestas: textos, botones: [], acciones: [{ n: 'postcierre', ok: true }], revisado: false, metadata: fin.metadata || {}, motor: MOTOR, trabajos: [] };
    }
  }

  // Redes: si ya terminaron de leerse, se aplican al brief antes de que el modelo vea el estado.
  let notaRedes = null;
  if (e.brief?.redes_extraccion && !e.brief.redes_extraccion.resumen_mostrado) {
    const rx = await deps.atenderExtraccion(e, '', []).catch(() => null);
    if (rx?.brief) e = { ...e, brief: rx.brief };
    notaRedes = rx?.nota || null;
  }
  const ctx = { e, deps, clavesNuevas, botones: [], trabajos: [], vigilarRedes: false, anuncio: null, entrega: null, reenvio: null, cobro: null, arranque: false };
  // Redes ya leídas y todavía sin opciones: se preparan sin que nadie lo pida otra vez.
  if (e.brief?.redes_extraccion && !redesLeyendo(e.brief) && (await alTerminarRedes(e, deps, ctx.trabajos)) === 'lanzadas') ctx.e = (await db.obtener(e.id)) || ctx.e;

  const estado = await armarEstado(ctx.e, deps, { notaRedes });
  const previos = (await db.ultimosMensajes(e.id, 30)).filter((m) => m.rol !== 'sistema');
  // Lo que el cliente acaba de mandar va aparte y al final (visto en pruebas, 6-dic-2026: metido en la plática, el modelo
  // se saltaba sus preguntas y repetía su mensaje anterior).
  let corte = previos.length;
  while (corte > 0 && previos[corte - 1].rol === 'cliente') corte--;
  // Con la página elegida, las respuestas viejas de Ari que culpaban a las redes se quitan de la plática: el modelo las
  // copiaba aunque ESTADO dijera otra cosa (9-dic-2026, La Trankera, probado con su conversación real).
  const platica = platicaParaModelo(previos.slice(0, corte), estadoOpciones(ctx.e.brief || {}) === 'elegida');
  const nuevo = previos.slice(corte).map((m) => (m.transcripcion ? `[nota de voz] ${m.transcripcion}` : m.contenido || '')).join('\n');
  const hoy = new Date().toLocaleDateString('es-MX', { timeZone: 'America/Mexico_City', day: 'numeric', month: 'long', year: 'numeric' });
  const contenido = [
    `HOY ES: ${hoy}`,
    `ESTADO (la situación real del cliente; el sistema lo actualiza):\n${JSON.stringify(estado)}`,
    `PLÁTICA HASTA AHORA:\n${platica || '(ninguna)'}`,
    nuevo
      ? `MENSAJE NUEVO DEL CLIENTE (esto es lo que contestas):\n${nuevo}${clavesNuevas.length ? `\n(archivos que acaba de mandar: ${clavesNuevas.join(', ')})` : ''}`
      : (platica ? 'El cliente abrió el chat sin escribir nada nuevo: retoma donde se quedaron, en una línea.' : 'Es su primer mensaje: preséntate en una línea como su asistente para crear su página web y empieza.'),
    'Si su mensaje trae una pregunta, contéstala primero. No repitas tu mensaje anterior.',
    'Si algo que dijiste antes en la plática no coincide con ESTADO (por ejemplo, de dónde sale algo de su página o qué se puede cambiar en su panel), lo que vale es ESTADO: contesta con ESTADO y, si hace falta, corrige en una frase lo que dijiste antes.',
  ].filter(Boolean).join('\n\n');

  let r;
  try {
    r = await conversar({ system: SISTEMA, tools: HERRAMIENTAS, messages: [{ role: 'user', content: contenido }], ejecutar: crearEjecutor(ctx), llamar: deps.llamar });
  } catch (err) {
    console.error('[ari2] turno', err);
    await db.evento(e.id, 'ari2_error', { error: String(err?.message || err).slice(0, 400) }).catch(() => {});
    r = { texto: FALLA, llamadas: [], uso: {}, vueltas: 0, error: String(err?.message || err).slice(0, 160) };
  }
  let rev = { revisado: false };
  // Al arrancar las opciones sale el aviso fijo acordado, no la redacción del modelo.
  if (!r.error && ctx.entrega) { r.texto = ctx.entrega[0]; r.botones = []; }
  else if (!r.error && ctx.anuncio) { r.texto = ctx.anuncio; r.botones = []; }
  else if (!r.error && !r.tope && r.texto) {
    rev = await revisar({ borrador: r.texto, nuevo, anterior: previos.slice(0, corte).filter((m) => m.rol === 'agente').map((m) => m.contenido).pop() || '', estado: await armarEstado((await db.obtener(e.id)) || ctx.e, deps), llamadas: r.llamadas, deps });
    r.texto = rev.texto;
  }
  // Sin asteriscos de negritas: el chat los muestra tal cual (10-dic-2026, visto en Telegram).
  const reply = sinMarcas(String(r.texto || '').trim()) || 'Listo, ya lo tengo 👍';
  const botones = r.error ? [] : (Array.isArray(r.botones) ? r.botones : []).map((x) => String(x).trim().slice(0, 28)).filter(Boolean).slice(0, 6).filter((x, i, t) => i < 4 || t.every((y) => y.length <= 3));
  // Qué acciones corrieron en este turno (solo nombres): sirve para probar y para revisar pláticas.
  const acciones = r.llamadas.map((l) => ({ n: l.nombre, ok: !l.error && l.resultado?.ok !== false, ...(l.error || l.resultado?.motivo ? { motivo: String(l.error || l.resultado.motivo).slice(0, 160) } : {}), ...(l.resultado?.estado ? { estado: l.resultado.estado } : {}) }));
  // Con la entrega del acceso van varios mensajes fijos seguidos.
  // Reenvío: si el modelo ya copió la llave del panel desde la plática, su mensaje se descarta y salen solo las ligas
  // del sistema (visto en real el 7-dic-2026: salían dos veces).
  let respuestas = !r.error && ctx.entrega ? ctx.entrega : !r.error && ctx.reenvio ? (/\/admin\/llave\//.test(reply) ? ctx.reenvio : [reply, ...ctx.reenvio]) : [reply];
  // La liga de pago la pone el sistema después del mensaje de Ari (si el modelo la copió, su mensaje se descarta).
  if (!r.error && ctx.cobro) respuestas = [...(/\/pg\//.test(reply) ? [] : respuestas), ...ctx.cobro.map(sinMarcas)];
  for (const t of respuestas) await db.insertarMensaje(e.id, { rol: 'agente', contenido: t });
  await db.evento(e.id, 'ari2_turno', { ms: Date.now() - t0, vueltas: r.vueltas, uso: r.uso, herramientas: acciones, revisado: rev.revisado }).catch(() => {});
  // Arranque gratis (20-dic-2026): después del mensaje de Ari, para que lo del sistema llegue en orden.
  if (!r.error && ctx.arranque && deps.pago?.arrancar) ctx.trabajos.push(Promise.resolve().then(() => deps.pago.arrancar(e.id)).catch((err) => console.error('[ari2] arranque', err)));
  if (ctx.vigilarRedes) ctx.trabajos.push(vigilarRedes(e.id, deps).catch((err) => console.error('[ari2] vigilar redes', err)));

  const fin = (await db.obtener(e.id)) || ctx.e;
  return {
    sesion_id: fin.id, usuario_id, estado: fin.estado, nombre: fin.nombre || fin.brief?.cliente?.nombre || null,
    bloque: null, paso: 0, total_pasos: 0, esperando: 'texto', ...(fin.brief?.redes_extraccion ? { redes: { estado: fin.brief.redes_extraccion.estado, aplicada: !!fin.brief.redes_extraccion.aplicada, fotos: fin.brief.redes_extraccion.n_fotos ?? null, error: fin.brief.redes_extraccion.error || null, avisos: fin.brief.redes_extraccion.avisos || null } } : {}),
    respuestas, botones: rev.pendientes?.length ? [] : botones, acciones, revisado: rev.revisado, ...(r.error ? { falla: r.error } : {}),
    metadata: fin.metadata || {}, motor: MOTOR, trabajos: ctx.trabajos,
  };
}
