// Herramientas de Ari 2: lo que el modelo puede HACER. Cada una valida en código y devuelve la verdad de lo que pasó;
// el modelo decide cuándo llamarlas y cómo contárselo al cliente. Las reglas duras (qué falta para generar, qué opción
// existe, si hay página que editar) viven aquí como validaciones, no como frases fijas que adivinan la intención.
// Todo lo externo (base, generador, extractor) entra por `deps` para poder probar conversaciones completas sin servicios.

const vacio = (v) => v === null || v === undefined || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length);
const esObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

import { seccionesFotosDe, marcarPidiendo, estadoFotosPorSeccion } from '../generador/fotos_por_seccion.js';

// Lo que el modelo puede escribir en los datos. El resto (propuestas, pagos, dirección, extracción) lo lleva el sistema.
export const PERMITIDO = {
  cliente: ['nombre', 'como_se_entero'],
  negocio: ['nombre', 'giro_texto', 'ciudad', 'estado', 'anios', 'modalidad', 'tamano'],
  contacto: ['whatsapp', 'telefono', 'email', 'direccion', 'horarios', 'google_maps_url'],
  objetivo: ['principal', 'secundario'],
  oferta: ['items', 'diferenciador', 'promocion_actual', 'mostrar_precios'],
  marca: ['tiene_logo', 'colores', 'estilo', 'personalidad', 'referencias_sitios', 'referencias_que_gusta', 'evitar', 'tono_textos'],
  fotos: ['sin_fotos', 'sin_mas', 'temas', 'tiene'],
  zona: ['cobertura'],
  cliente_ideal: ['descripcion'],
  confianza: ['testimonios', 'link_resenas'],
  faq: true,
};

/** Deja pasar solo los campos permitidos. → { limpio, descartado: [rutas] } */
export function filtrarDatos(datos = {}) {
  const limpio = {}, descartado = [];
  for (const [k, v] of Object.entries(esObj(datos) ? datos : {})) {
    if (k === 'no_tiene') continue;
    const regla = PERMITIDO[k];
    if (!regla) { descartado.push(k); continue; }
    if (regla === true) { limpio[k] = v; continue; }
    if (!esObj(v)) { descartado.push(k); continue; }
    for (const [k2, v2] of Object.entries(v)) {
      if (regla.includes(k2)) (limpio[k] ||= {})[k2] = v2; else descartado.push(`${k}.${k2}`);
    }
  }
  return { limpio, descartado };
}

// Estilo por omisión según el giro (decisión del 5-dic-2026: lo demás se deduce del giro y se ajusta después).
const ESTILO_GIRO = { restaurante: 'calido', clinica: 'fresco', inmobiliaria: 'elegante', servicios: 'minimalista', tienda: 'fresco', oficios: 'calido', educacion: 'fresco', turismo: 'calido' };
// La lectura falló por algo NUESTRO (credencial del lector vencida, tope de gasto, servicio caído), no por la cuenta
// del cliente. 7-dic-2026, caso La Tranquera: el lector contestó "401 … authentication token is not valid" y Ari le
// dijo al cliente que su cuenta estaba privada.
export const fallaNuestra = (rx) => !!rx && rx.estado !== 'lista' && /apify|token|401|402|403|429|5\d\d|tope|timeout|fetch failed|ECONN/i.test(String(rx.error || ''));
export const redesLeyendo = (brief = {}) => { const rx = brief.redes_extraccion; return !!rx && !rx.aplicada && rx.estado !== 'error'; };
const noTiene = (brief, id) => Array.isArray(brief?.no_tiene) && brief.no_tiene.includes(id);

/** Qué falta para poder generar las opciones (los 3 datos). 'espera_redes' = se están leyendo sus redes. */
export function faltaParaOpciones(brief = {}, assets = [], fotosUtiles = (a) => a) {
  const falta = [];
  if (vacio(brief.negocio?.nombre)) falta.push('nombre del negocio');
  if (vacio(brief.negocio?.giro_texto)) falta.push('a qué se dedica');
  const conFotos = fotosUtiles(assets).length > 0;
  const sinFotos = brief.fotos?.sin_fotos === true || noTiene(brief, 'fotos');
  // Mandó imágenes pero ninguna quedó como foto útil (calidad baja, capturas, volantes): primero se le piden mejores;
  // si dice que no tiene más (fotos.sin_mas), se sigue con lo que mandó (regla del 24-nov-2026).
  const mandoImagenes = assets.some((a) => !['documento', 'video', 'logo'].includes(a.tipo));
  if (!conFotos && !sinFotos && !(mandoImagenes && brief.fotos?.sin_mas === true)) {
    falta.push(redesLeyendo(brief) ? 'espera_redes' : mandoImagenes ? 'fotos que se puedan usar: las que mandó no sirven como fotos del negocio (mira ESTADO.archivos); dile cuáles y por qué, y pídele otras; si dice que no tiene más, guarda fotos.sin_mas = true' : 'sus redes (Facebook o Instagram) o fotos');
  }
  return falta;
}

// Solo letra, nombre y liga. Los colores guardados de cada opción no se le dan al modelo: en las plantillas no coinciden
// con lo que el cliente ve (prueba del 6-dic-2026: dijo "todas tienen fondo claro" y una era verde oscuro).
export const resumenOpciones = (p = {}) => (p.opciones || []).filter((o) => o.url).map((o) => ({ letra: o.letra || o.etiqueta, nombre: o.nombre, liga: o.url }));
export const estadoOpciones = (brief = {}) => {
  const p = brief.marca?.propuestas, t = brief.marca?.opciones_trabajo;
  // Un trabajo en curso manda: mientras se preparan opciones nuevas, las anteriores siguen a la vista pero el estado es "preparando".
  if (t?.estado === 'en_proceso' && Date.now() - new Date(t.desde).getTime() < 20 * 60e3) return 'preparando';
  if (p?.estado === 'elegida') return 'elegida';
  if (p?.opciones?.length && ['mostradas', 'rechazadas'].includes(p.estado)) return 'mostradas';
  if (t?.estado === 'esperando_redes' && redesLeyendo(brief)) return 'esperando_redes';
  if (t?.estado === 'fallo') return 'fallo';
  return 'sin_generar';
};

const aLiga = (v, base) => { const s = String(v || '').trim(); if (!s) return ''; return /\./.test(s) ? s : `${base}${s.replace(/^@/, '')}`; };

/**
 * Trabajo en segundo plano: genera las opciones (con su revisión visual) y se las manda al cliente por aviso.
 * Reintenta una vez; si no salen, le avisa al cliente que siguen en proceso y a Sebastián que no pasaron.
 */
/**
 * Latido de un trabajo de opciones (8-dic-2026): mientras corre, deja la hora en marca.opciones_latido cada 30 s. Si el
 * servicio se reinicia (cada despliegue lo hace), el latido se detiene y el barrido de reanudar lo nota en un par de
 * minutos, en vez de esperar 12 a que el trabajo "se vea viejo".
 */
export const LATIDO_MS = 30000;
export async function conLatido(id, deps, fn) {
  const latir = () => deps.fijarMarca(id, 'opciones_latido', new Date().toISOString()).catch(() => {});
  await latir();
  const t = setInterval(latir, LATIDO_MS); t.unref?.();
  try { return await fn(); } finally { clearInterval(t); }
}

export async function trabajoOpciones(id, deps) { return conLatido(id, deps, () => trabajoOpcionesUna(id, deps)); }

async function trabajoOpcionesUna(id, deps) {
  let r = null, ultimo = null;
  for (let intento = 0; intento < 2 && !r; intento++) {
    const e = await deps.db.obtener(id);
    if (!e) return { ok: false };
    try { r = await deps.iniciarPropuestas(e, e.brief || {}); } catch (err) {
      ultimo = err;
      await deps.db.evento(id, 'propuestas_error', { motor: 'ari2', intento, error: String(err?.message || err).slice(0, 500) }).catch(() => {});
    }
  }
  if (!r) {
    await deps.fijarMarca(id, 'opciones_trabajo', { estado: 'fallo', desde: new Date().toISOString(), error: String(ultimo?.message || ultimo).slice(0, 300) });
    await deps.avisar(id, ['Sigo afinando tus opciones de diseño para que queden bien. En cuanto estén te las mando por aquí; no tienes que escribir nada 🙏'], { evento: 'opciones_retrasadas' });
    await deps.avisarEquipo('Ari 2: las opciones de diseño no salieron', `Entrevista ${id}: ${String(ultimo?.message || ultimo).slice(0, 500)}`, id).catch(() => {});
    return { ok: false };
  }
  await deps.fijarMarca(id, 'propuestas', r.brief?.marca?.propuestas || {});
  await deps.fijarMarca(id, 'opciones_trabajo', { estado: 'listo', desde: new Date().toISOString() });
  await deps.avisar(id, r.responder?.textos || [], { evento: 'opciones_enviadas', datos: { motor: 'ari2' } });
  return { ok: true };
}

/**
 * Opciones nuevas cuando ninguna convenció: usa el mismo camino de siempre (entender el comentario → ajustar estilo,
 * colores y qué evitar → generar otra ronda sin repetir letras), en segundo plano y con aviso al terminar.
 */
/** Trabajos de opciones nuevas vivos en este proceso: el barrido de reanudar no relanza los que siguen corriendo. */
export const nuevasCorriendo = new Set();

export async function trabajoNuevas(id, comentario, deps) {
  if (nuevasCorriendo.has(id)) return { ok: false, corriendo: true };
  nuevasCorriendo.add(id);
  try { return await conLatido(id, deps, () => trabajoNuevasUna(id, comentario, deps)); } finally { nuevasCorriendo.delete(id); }
}

async function trabajoNuevasUna(id, comentario, deps) {
  let r = null, ultimo = null;
  for (let intento = 0; intento < 2 && !r; intento++) {
    const e = await deps.db.obtener(id);
    if (!e) return { ok: false };
    const p = e.brief?.marca?.propuestas || {};
    const brief = { ...e.brief, marca: { ...e.brief.marca, propuestas: { ...p, estado: 'rechazadas', comentarios_rechazo: [] } } };
    try { r = await deps.atenderPropuestas(e, brief, { texto: comentario, forzar: true }); } catch (err) {
      ultimo = err;
      await deps.db.evento(id, 'propuestas_error', { motor: 'ari2', nuevas: true, intento, error: String(err?.message || err).slice(0, 500) }).catch(() => {});
    }
    if (r && !(r.brief?.marca?.propuestas?.opciones || []).some((o) => o.url)) { ultimo = new Error('sin opciones nuevas'); r = null; }
  }
  if (!r) {
    await deps.fijarMarca(id, 'opciones_trabajo', { estado: 'fallo', desde: new Date().toISOString(), error: String(ultimo?.message || ultimo).slice(0, 300) });
    await deps.avisar(id, ['Sigo trabajando en tus opciones nuevas para que queden bien. En cuanto estén te las mando por aquí; no tienes que escribir nada 🙏'], { evento: 'opciones_retrasadas' });
    await deps.avisarEquipo('Ari 2: las opciones nuevas no salieron', `Entrevista ${id}: ${String(ultimo?.message || ultimo).slice(0, 500)}`, id).catch(() => {});
    return { ok: false };
  }
  // El comentario ajusta estilo, colores y qué evitar: esas claves de marca se guardan una por una.
  for (const k of ['estilo', 'colores', 'evitar', 'referencias_sitios', 'referencias_que_gusta', 'direccion_ref', 'propuestas']) if (r.brief.marca?.[k] !== undefined) await deps.fijarMarca(id, k, r.brief.marca[k]);
  await deps.fijarMarca(id, 'opciones_trabajo', { estado: 'listo', desde: new Date().toISOString() });
  await deps.avisar(id, r.responder?.textos || [], { evento: 'opciones_enviadas', datos: { motor: 'ari2', nuevas: true } });
  return { ok: true };
}

/** Deja listos los datos que se deducen y arranca el trabajo de opciones sin esperar a que termine. */
export async function lanzarOpciones(ctx) {
  const { deps } = ctx;
  const e = await deps.db.obtener(ctx.e.id);
  let brief = e.brief || {};
  const arquetipos = await deps.db.arquetipos().catch(() => []);
  const negocio = { ...(brief.negocio || {}) };
  if (vacio(negocio.arquetipo)) { const inf = deps.inferirArquetipo(brief, arquetipos); negocio.arquetipo = inf?.arquetipo || 'generico'; if (inf?.subtipo && !negocio.subtipo) negocio.subtipo = inf.subtipo; }
  const marca = { ...(brief.marca || {}) };
  if (vacio(marca.estilo)) { marca.estilo = ESTILO_GIRO[negocio.arquetipo] || 'minimalista'; marca.estilo_inferido = true; }
  if (vacio(marca.tono_textos)) marca.tono_textos = 'tu';
  marca.opciones_trabajo = { estado: 'en_proceso', desde: new Date().toISOString() };
  const objetivo = { ...(brief.objetivo || {}) };
  if (vacio(objetivo.principal)) { objetivo.principal = 'me_contacten_whatsapp'; objetivo.inferido = true; }
  brief = { ...brief, negocio, marca, objetivo };
  await deps.db.guardar(e.id, { brief, arquetipo_slug: negocio.arquetipo });
  ctx.e = { ...e, brief };
  await deps.db.evento(e.id, 'opciones_lanzadas', { motor: 'ari2' }).catch(() => {});
  // El trabajo corre aparte: aquí no se espera a que termine.
  ctx.trabajos.push(trabajoOpciones(e.id, deps).catch((err) => console.error('[ari2] trabajo opciones', err)));
}

/** Mensajes fijos con los que se entrega el acceso: vista previa, panel y qué sigue. */
export function textoAcceso({ letra, nombre, pagina, panel, reenvio = false }) {
  return [
    reenvio ? `Aquí está otra vez la vista previa de tu página:\n${pagina}` : `Quedó la opción ${letra} · ${nombre} 🎉 Esta es la vista previa de tu página, para que la revises y la ajustes:\n${pagina}`,
    `Para cambiar tú mismo textos, fotos, precios, servicios y horarios, entra a tu panel con esta liga:\n${panel}\n\nEs solo para ti: no la compartas. No necesitas contraseña; guárdala en tus favoritos. Lo que cambies ahí se ve en tu página al momento.`,
    ...(reenvio ? [] : ['También me puedes pedir los cambios por aquí, incluido el diseño (colores, letras, acomodo). La dirección propia de tu página la vemos después.']),
  ];
}

export function crearEjecutor(ctx) {
  const { deps } = ctx;
  const fresca = async () => { ctx.e = (await deps.db.obtener(ctx.e.id)) || ctx.e; return ctx.e; };
  const assets = () => deps.db.assetsDe(ctx.e.id).catch(() => []);
  const H = {
    async guardar_datos({ datos }) {
      const e = await fresca();
      const { limpio, descartado } = filtrarDatos(datos);
      let brief = deps.mergeProfundo(e.brief || {}, limpio);
      const nt = Array.isArray(datos?.no_tiene) ? datos.no_tiene.map((x) => String(x).trim()).filter(Boolean) : [];
      if (nt.length) brief.no_tiene = [...new Set([...(e.brief?.no_tiene || []), ...nt])];
      // Lo que lleva el sistema no se toca aunque el modelo lo mande.
      if (e.brief?.marca) for (const k of ['propuestas', 'opciones_trabajo', 'paleta_elegida', 'tipografia_elegida']) if (e.brief.marca[k] !== undefined) brief.marca = { ...(brief.marca || {}), [k]: e.brief.marca[k] };
      await deps.db.guardar(e.id, { brief, nombre: brief.cliente?.nombre || e.nombre });
      ctx.e = { ...e, brief };
      return { guardado: Object.keys(limpio), ...(descartado.length ? { no_guardado: descartado } : {}), falta_para_opciones: faltaParaOpciones(brief, await assets(), deps.fotosUtiles) };
    },
    async leer_redes({ facebook, instagram }) {
      const fb = aLiga(facebook, 'https://www.facebook.com/'), ig = aLiga(instagram, 'https://www.instagram.com/');
      // Sin liga no hay nada que leer: no es una falla, solo no se hizo nada.
      // Con la página ya elegida no se vuelven a leer redes: el modelo la llamaba para explicar el panel (9-dic-2026).
      if (estadoOpciones((await fresca()).brief || {}) === 'elegida') return { ok: false, estado: 'no_aplica', motivo: 'Su página ya está armada: leer redes ya no aplica. Para cambiar fotos o textos usa pedir_cambio o dile en qué parte de su panel se cambia (ESTADO.panel).' };
      if (!fb && !ig) return { ok: true, estado: 'omitido', nota: 'No se leyó nada: no diste liga ni usuario. Esta acción solo se usa cuando el cliente ya los dio.' };
      const e = await fresca();
      const r = await deps.atenderExtraccion(e, [fb, ig].filter(Boolean).join(' '), []);
      if (!r?.brief?.redes_extraccion) return { ok: false, motivo: 'Ahorita no puedo leer redes. Pídele que mande fotos de su negocio por aquí.' };
      ctx.e = { ...e, brief: r.brief };
      // Ya se habían leído estas mismas redes: se dice lo que salió, no "leyendo" (7-dic-2026: el modelo las volvía
      // a pedir en cada turno y le repetía al cliente que seguía leyendo).
      const rx = r.brief.redes_extraccion;
      if (!redesLeyendo(r.brief)) return rx.estado === 'lista'
        ? { ok: true, estado: 'ya_leidas', fotos_tomadas: rx.n_fotos || 0, encontrado: rx.resumen || null, nota: 'Estas redes ya se leyeron; no hay nada nuevo que leer. Si no salieron fotos, pídele fotos al cliente.' }
        : fallaNuestra(rx)
          ? { ok: false, estado: 'falla_nuestra', motivo: 'El lector de redes falló por un problema nuestro, NO por la cuenta del cliente. No le digas que su cuenta está privada ni que la liga está mal: dile que tuviste un problema de tu lado para leer sus redes y pídele fotos de su negocio por aquí.' }
          : { ok: false, estado: 'no_se_pudieron_leer', motivo: 'No se pudieron leer esas redes (cuenta privada, liga equivocada o sin publicaciones). Pídele fotos de su negocio o que confirme la liga.' };
      ctx.vigilarRedes = true;
      return { ok: true, estado: 'leyendo', nota: 'Tarda de 1 a 3 minutos. El sistema toma de ahí logo, fotos y datos, y al terminar prepara las opciones solo y se las manda a este chat (si ya están el nombre y el giro).' };
    },
    async generar_opciones() {
      const e = await fresca();
      const est = estadoOpciones(e.brief);
      if (est === 'preparando') return { ok: true, estado: 'preparando', nota: 'Ya se están preparando; le llegan solas a este chat.' };
      if (est === 'mostradas' || est === 'elegida') return { ok: false, estado: est, opciones: resumenOpciones(e.brief.marca.propuestas), motivo: 'Ya tiene opciones. Usa ver_opciones o elegir_opcion.' };
      const falta = faltaParaOpciones(e.brief, await assets(), deps.fotosUtiles);
      if (falta.includes('espera_redes') && falta.length === 1) {
        await deps.fijarMarca(e.id, 'opciones_trabajo', { estado: 'esperando_redes', desde: new Date().toISOString() });
        ctx.vigilarRedes = true;
        return { ok: true, estado: 'esperando_redes', nota: 'Estoy leyendo sus redes; en cuanto termine se preparan las opciones solas y le llegan a este chat.' };
      }
      if (falta.length) return { ok: false, falta: falta.filter((f) => f !== 'espera_redes'), motivo: 'Falta eso para poder preparar las opciones.' };
      await lanzarOpciones(ctx);
      const sinFotos = !deps.fotosUtiles(await assets()).length;
      // Este aviso es fijo (decisión del 5-dic-2026): el sistema lo manda tal cual en lugar del mensaje del modelo.
      ctx.anuncio = `Con esto ya te puedo enseñar opciones de tu página. Las estoy preparando y en unos minutos te llegan aquí mismo; no tienes que escribir nada.${sinFotos ? ' Como no tengo fotos tuyas, van con imágenes de ejemplo que luego cambiamos por las tuyas.' : ''}\n\nSi ya tienes colores o un estilo en mente, dímelo y los uso.`;
      return { ok: true, estado: 'preparando', nota: 'Tardan unos minutos. El sistema ya le avisó al cliente y se las manda solo a este chat.' };
    },
    async ver_opciones() {
      const e = await fresca();
      const p = e.brief?.marca?.propuestas || {};
      return { estado: estadoOpciones(e.brief), opciones: resumenOpciones(p), elegida: p.estado === 'elegida' ? p.elegido : null, pagina: p.estado === 'elegida' ? await deps.urlPagina(e.id).catch(() => null) : null };
    },
    async elegir_opcion({ letra }) {
      const e = await fresca();
      const p = e.brief?.marca?.propuestas || {};
      const L = String(letra || '').trim().toUpperCase();
      const disp = resumenOpciones(p);
      if (!disp.length) return { ok: false, motivo: 'Todavía no hay opciones que elegir.', estado: estadoOpciones(e.brief) };
      if (!disp.some((o) => o.letra === L)) return { ok: false, motivo: `La opción ${L} no está entre sus opciones.`, opciones: disp };
      // Ya había elegido y quiere otra de sus opciones: su página pasa a ese diseño.
      if (p.estado === 'elegida') {
        if (p.elegido === L) return { ok: true, opcion: L, nombre: disp.find((o) => o.letra === L).nombre, pagina: await deps.urlPagina(e.id).catch(() => null), nota: 'Ya iba con esa opción.' };
        const brief2 = await deps.cambiarOpcion(e, L);
        if (!brief2) return { ok: false, motivo: `No se pudo cambiar su página a la opción ${L}. Sigue con la ${p.elegido}.` };
        ctx.e = { ...e, brief: brief2 };
        await deps.db.evento(e.id, 'opcion_cambiada', { motor: 'ari2', de: p.elegido, a: L }).catch(() => {});
        return { ok: true, opcion: L, nombre: disp.find((o) => o.letra === L).nombre, antes: p.elegido, pagina: await deps.urlPagina(e.id).catch(() => null), nota: 'Su página ya usa ese diseño. Que la recargue.' };
      }
      const r = await deps.atenderPropuestas(e, e.brief, { texto: `opción ${L}` });
      const np = r?.brief?.marca?.propuestas;
      if (np?.estado !== 'elegida' || np.elegido !== L) return { ok: false, motivo: 'No se pudo registrar la elección.', detalle: r?.responder?.textos || [] };
      await deps.db.guardar(e.id, { brief: r.brief });
      ctx.e = { ...e, brief: r.brief };
      await deps.db.evento(e.id, 'opcion_elegida', { motor: 'ari2', letra: L }).catch(() => {});
      // Entrega del acceso (decisión del 7-dic-2026): justo al elegir diseño, sobre la dirección nuestra y sin pago.
      // Son mensajes fijos del sistema: la liga del panel es una llave y no se deja a la redacción del modelo.
      const acc = await deps.accesoPanel(e.id).catch(() => null);
      if (acc?.panel) {
        ctx.entrega = textoAcceso({ letra: L, nombre: disp.find((o) => o.letra === L).nombre, ...acc });
        await deps.db.evento(e.id, 'acceso_entregado', { motor: 'ari2', pagina: acc.pagina }).catch(() => {});
        return { ok: true, opcion: L, nombre: disp.find((o) => o.letra === L).nombre, pagina: acc.pagina, acceso_entregado: true, nota: 'El sistema ya le mandó la liga de su vista previa y la liga de su panel. No las repitas.' };
      }
      return { ok: true, opcion: L, nombre: disp.find((o) => o.letra === L).nombre, pagina: await deps.urlPagina(e.id).catch(() => null), nota: 'Su página ya se arma con ese diseño. Dile cuál quedó (letra y nombre) y mándale la liga completa. Desde ahora puede pedir cambios.' };
    },
    async opciones_nuevas({ comentario }) {
      const e = await fresca();
      const est = estadoOpciones(e.brief);
      const txt = String(comentario || '').trim();
      if (est === 'preparando') return { ok: true, estado: 'preparando', nota: 'Ya se están preparando; le llegan solas a este chat.' };
      if (est !== 'mostradas' && est !== 'elegida') return { ok: false, estado: est, motivo: 'Todavía no ha visto opciones: primero van las primeras (generar_opciones).' };
      if (txt.length < 8) return { ok: false, motivo: 'Falta saber qué quiere distinto. Pregúntale qué no le gustó o cómo le gustaría (colores, ambiente, letras, fotos).' };
      // El comentario se guarda con el trabajo para poder retomarlo si el servicio se reinicia a medias.
      await deps.fijarMarca(e.id, 'opciones_trabajo', { estado: 'en_proceso', desde: new Date().toISOString(), nuevas: true, comentario: txt.slice(0, 500) });
      await deps.db.evento(e.id, 'opciones_nuevas_lanzadas', { motor: 'ari2', comentario: txt.slice(0, 500) }).catch(() => {});
      ctx.trabajos.push(trabajoNuevas(e.id, txt, deps).catch((err) => console.error('[ari2] opciones nuevas', err)));
      return { ok: true, estado: 'preparando', nota: 'Se preparan opciones nuevas con lo que pidió. Tardan unos minutos y el sistema se las manda solo a este chat. Las anteriores siguen disponibles.' };
    },
    async mandar_acceso() {
      const e = await fresca();
      if (estadoOpciones(e.brief) !== 'elegida' && e.brief?.marca?.propuestas?.estado !== 'elegida') return { ok: false, motivo: 'Todavía no elige un diseño: el panel existe hasta que su página está armada.' };
      const acc = await deps.accesoPanel(e.id).catch(() => null);
      if (!acc?.panel) return { ok: false, motivo: 'No encontré su página armada.' };
      // En el reenvío las ligas van DESPUÉS de la respuesta del modelo, no en su lugar (7-dic-2026: una pregunta
      // del cliente se quedó sin contestar porque las ligas la reemplazaron).
      ctx.reenvio = textoAcceso({ ...acc, reenvio: true });
      return { ok: true, nota: 'El sistema ya le mandó otra vez sus dos ligas. No las repitas.' };
    },
    async pedir_fotos({ seccion }) {
      const e = await fresca();
      if (estadoOpciones(e.brief || {}) === 'elegida') return { ok: false, motivo: 'Su página ya está armada: si manda fotos nuevas, son un cambio (pedir_cambio con sus palabras, diciendo dónde las quiere).' };
      const s = String(seccion || '').trim().toLowerCase();
      const secs = seccionesFotosDe(e.brief || {});
      if (!s || s === 'ninguna') {
        const brief = marcarPidiendo(e.brief || {}, null);
        await deps.db.guardar(e.id, { brief }); ctx.e = { ...e, brief };
        return { ok: true, pidiendo: null, nota: 'Ya no se le está pidiendo ninguna sección: las fotos que mande se acomodan solas.' };
      }
      const sec = secs.find((x) => x.id === s);
      if (!sec) return { ok: false, motivo: `Esa sección no existe en su giro. Las que hay: ${secs.map((x) => x.id).join(', ')}.` };
      let brief = marcarPidiendo(e.brief || {}, sec.id);
      brief = { ...brief, fotos: { ...brief.fotos, tiene: { ...(brief.fotos?.tiene || {}), [sec.id]: true } } };
      await deps.db.guardar(e.id, { brief });
      ctx.e = { ...e, brief };
      return { ok: true, pidiendo: sec.id, nota: `Pídele ahora las fotos de ${sec.pide}, con esas palabras. Las que mande desde ahora quedan en "${sec.titulo}" de su página.`, fotos_por_seccion: estadoFotosPorSeccion(brief) };
    },
    // Plan de referidos (15-dic-2026): quién lo recomendó, por el celular de esa persona.
    async recomendado_por({ celular, nadie }) {
      const e = await fresca();
      if (!deps.referidos) return { ok: false, motivo: 'No disponible.' };
      if (nadie === true) { await deps.referidos.sinRecomendacion(e.usuario_id); return { ok: true, nota: 'Nadie lo recomendó. No se lo vuelvas a preguntar.' }; }
      const cel = String(celular || '').replace(/\D/g, '');
      if (cel.length < 10) return { ok: false, motivo: 'Falta el celular completo (10 dígitos) de quien lo recomendó.' };
      const r = await deps.referidos.registrarRecomendacion(e.usuario_id, cel);
      await deps.db.evento(e.id, 'recomendacion', { ok: r.ok, motivo: r.motivo || null }).catch(() => {});
      return r;
    },
    // Arranque (20-dic-2026, antes cobro): con la propuesta elegida, la dirección de su página; su página se publica sin
    // costo y arranca su mes de publicación gratis con la liga para conectar sus redes (lo manda el sistema después).
    async guardar_direccion({ tiene, direccion, ideas, sin_direccion }) {
      const e = await fresca();
      if (estadoOpciones(e.brief || {}) !== 'elegida') return { ok: false, motivo: 'Primero tiene que elegir el diseño de su página.' };
      if (e.brief?.pago_pagina?.estado === 'pagado') return { ok: false, motivo: 'Su página ya arrancó: lo de su dirección lo lleva el sistema con él.' };
      if (!deps.pago?.arrancar) return { ok: false, motivo: 'No disponible.' };
      let t;
      if (sin_direccion === true) t = { quiere_dominio: false };
      else if (tiene === true) {
        const d = String(direccion || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
        if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) return { ok: false, motivo: 'Falta la dirección completa que ya tiene, por ejemplo tunegocio.com.' };
        t = { quiere_dominio: true, tiene_dominio: true, dominio: d };
      } else {
        const x = String(ideas || direccion || '').trim();
        if (!x) return { ok: false, motivo: 'Pregúntale cómo le gustaría que se llamara su dirección (una o varias ideas).' };
        t = { quiere_dominio: true, tiene_dominio: false, dominio_deseado: x.slice(0, 200) };
      }
      const brief = { ...e.brief, tecnico: { ...(e.brief?.tecnico || {}), ...t } };
      await deps.db.guardar(e.id, { brief });
      ctx.e = { ...e, brief };
      ctx.arranque = true;
      await deps.db.evento(e.id, 'arranque_pedido', { motor: 'ari2', ...t }).catch(() => {});
      return { ok: true, nota: 'Justo después de tu mensaje el sistema publica su página sin costo y le manda su mes de publicaciones gratis con la liga para conectar sus redes. Tu mensaje es una línea corta y alegre; no repitas ligas, precios ni pasos.' };
    },
    // Redes (20-dic-2026): ligas otra vez, y su interés en YouTube y X (todavía no se conectan: se anota).
    async liga_redes() {
      const e = await fresca();
      if (e.brief?.pago_pagina?.estado !== 'pagado') return { ok: false, motivo: 'Primero tiene que arrancar su página (cuando ya le guste, pregúntale por su dirección).' };
      if (!deps.redes) return { ok: false, motivo: 'No disponible.' };
      const r = await deps.redes.ligas(e).catch(() => null);
      if (!r?.meta) return { ok: false, motivo: 'No pude sacar la liga ahorita; dile que en unos minutos se la mandas y usa liga_redes otra vez después.' };
      ctx.cobro = [`Conecta tu Facebook y tu Instagram aquí:\n${r.meta.url}\n${deps.redes.pasoMeta(r.meta.modo)}`, ...(r.tiktok ? [`Y tu TikTok, aquí:\n${r.tiktok}`] : [])];
      return { ok: true, nota: 'El sistema le manda las ligas después de tu mensaje. Tu mensaje es una línea corta; no copies ligas.' };
    },
    async interes_redes({ youtube, x, tiktok }) {
      const e = await fresca();
      const r = { ...(e.brief?.redes_interes || {}) };
      for (const [k, v] of Object.entries({ youtube, x, tiktok })) if (typeof v === 'boolean') r[k] = v;
      r.actualizado = new Date().toISOString();
      const brief = { ...e.brief, redes_interes: r };
      await deps.db.guardar(e.id, { brief });
      ctx.e = { ...e, brief };
      await deps.db.evento(e.id, 'redes_interes', r).catch(() => {});
      const anotadas = ['youtube', 'x'].filter((k) => r[k] === true).map((k) => (k === 'x' ? 'X' : 'YouTube'));
      return { ok: true, anotado: r, nota: anotadas.length ? `Quedó anotado que le interesa ${anotadas.join(' y ')}. Dile que por ahora arrancamos con Facebook e Instagram y que le avisamos cuando podamos conectar ${anotadas.join(' y ')}. No prometas fecha.` : 'Anotado.' };
    },
    // Suscripción al publicador (15-dic-2026): las tres ligas de plan mensual, solo a quien ya pagó su página.
    async mandar_planes() {
      const e = await fresca();
      if (e.brief?.pago_pagina?.estado !== 'pagado') return { ok: false, motivo: 'Los planes de publicación son para quien ya arrancó su página.' };
      if (!deps.planes) return { ok: false, motivo: 'No disponible.' };
      ctx.cobro = [await deps.planes.texto(e)];
      return { ok: true, nota: 'El sistema ya le mandó las tres ligas de plan después de tu mensaje. Tu mensaje es una línea corta; no repitas ligas ni precios.' };
    },
    async pedir_cambio({ pedido }) {
      const e = await fresca();
      const txt = String(pedido || '').trim();
      if (!txt && !ctx.clavesNuevas.length) return { ok: false, motivo: 'Falta decir qué cambio quiere.' };
      if (!(await deps.paginaEditable(e.id))) {
        const est = estadoOpciones(e.brief);
        return { ok: false, estado: est, motivo: est === 'mostradas' ? 'Todavía no elige una opción: pregúntale a cuál se lo aplicas.' : 'Todavía no hay página que cambiar.' };
      }
      const r = await deps.registrarPedido(e.id, { texto: txt, media: ctx.clavesNuevas });
      return { ok: true, en_cola: true, sumado_a_otro: r?.nuevo === false, nota: 'Se aplica en 1 a 2 minutos y el sistema le manda la liga a este chat.' };
    },
  };
  return async (nombre, entrada) => {
    if (!H[nombre]) throw new Error(`Herramienta desconocida: ${nombre}`);
    return H[nombre](entrada || {});
  };
}
