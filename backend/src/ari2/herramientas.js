// Herramientas de Ari 2: lo que el modelo puede HACER. Cada una valida en código y devuelve la verdad de lo que pasó;
// el modelo decide cuándo llamarlas y cómo contárselo al cliente. Las reglas duras (qué falta para generar, qué opción
// existe, si hay página que editar) viven aquí como validaciones, no como frases fijas que adivinan la intención.
// Todo lo externo (base, generador, extractor) entra por `deps` para poder probar conversaciones completas sin servicios.

const vacio = (v) => v === null || v === undefined || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length);
const esObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Lo que el modelo puede escribir en los datos. El resto (propuestas, pagos, dirección, extracción) lo lleva el sistema.
export const PERMITIDO = {
  cliente: ['nombre', 'como_se_entero'],
  negocio: ['nombre', 'giro_texto', 'ciudad', 'estado', 'anios', 'modalidad', 'tamano'],
  contacto: ['whatsapp', 'telefono', 'email', 'direccion', 'horarios', 'google_maps_url'],
  objetivo: ['principal', 'secundario'],
  oferta: ['items', 'diferenciador', 'promocion_actual', 'mostrar_precios'],
  marca: ['tiene_logo', 'colores', 'estilo', 'personalidad', 'referencias_sitios', 'referencias_que_gusta', 'evitar', 'tono_textos'],
  fotos: ['sin_fotos', 'sin_mas', 'temas'],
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

// Claro u oscuro según la luminosidad del fondo, para que "la del fondo oscuro" se pueda comparar sin adivinar.
const tonoDe = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim()); if (!m) return null; const n = parseInt(m[1], 16); const l = (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; return l < 0.35 ? 'oscuro' : l > 0.7 ? 'claro' : 'medio'; };
export const resumenOpciones = (p = {}) => (p.opciones || []).filter((o) => o.url).map((o) => {
  const pal = o.paleta || {}, fondo = pal.bg || pal.fondo || null;
  return { letra: o.letra || o.etiqueta, nombre: o.nombre, liga: o.url, ...(fondo ? { fondo, fondo_tono: tonoDe(fondo) } : {}), ...(pal.primary || pal.p ? { color_principal: pal.primary || pal.p } : {}), ...(o.estilo ? { estilo: o.estilo } : {}) };
});
export const estadoOpciones = (brief = {}) => {
  const p = brief.marca?.propuestas, t = brief.marca?.opciones_trabajo;
  if (p?.estado === 'elegida') return 'elegida';
  if (p?.opciones?.length && ['mostradas', 'rechazadas'].includes(p.estado)) return 'mostradas';
  if (t?.estado === 'en_proceso' && Date.now() - new Date(t.desde).getTime() < 20 * 60e3) return 'preparando';
  if (t?.estado === 'esperando_redes' && redesLeyendo(brief)) return 'esperando_redes';
  if (t?.estado === 'fallo') return 'fallo';
  return 'sin_generar';
};

const aLiga = (v, base) => { const s = String(v || '').trim(); if (!s) return ''; return /\./.test(s) ? s : `${base}${s.replace(/^@/, '')}`; };

/**
 * Trabajo en segundo plano: genera las opciones (con su revisión visual) y se las manda al cliente por aviso.
 * Reintenta una vez; si no salen, le avisa al cliente que siguen en proceso y a Sebastián que no pasaron.
 */
export async function trabajoOpciones(id, deps) {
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
      if (!fb && !ig) return { ok: false, motivo: 'Falta la liga o el usuario de Facebook o Instagram.' };
      const e = await fresca();
      const r = await deps.atenderExtraccion(e, [fb, ig].filter(Boolean).join(' '), []);
      if (!r?.brief?.redes_extraccion) return { ok: false, motivo: 'Ahorita no puedo leer redes. Pídele que mande fotos de su negocio por aquí.' };
      ctx.e = { ...e, brief: r.brief };
      ctx.vigilarRedes = true;
      return { ok: true, estado: 'leyendo', nota: 'Tarda de 1 a 3 minutos. El sistema toma de ahí logo, fotos y datos.' };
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
      return { ok: true, estado: 'preparando', nota: 'Tardan unos minutos. El sistema se las manda solo a este chat; el cliente no tiene que escribir nada.', di_al_cliente: `Con esto ya te puedo enseñar opciones. Si ya tienes colores o un estilo en mente, dímelo y los uso.${sinFotos ? ' Como no tengo fotos tuyas, van con imágenes de ejemplo que luego cambiamos por las tuyas.' : ''}` };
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
      return { ok: true, opcion: L, nombre: disp.find((o) => o.letra === L).nombre, pagina: await deps.urlPagina(e.id).catch(() => null), nota: 'Su página ya se arma con ese diseño. Dile cuál quedó (letra y nombre) y mándale la liga completa. Desde ahora puede pedir cambios.' };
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
