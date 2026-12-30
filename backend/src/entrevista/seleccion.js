// Paleta y letra al inicio (decisión de Sebastián, 24-nov-2026): en cuanto Ari conoce el giro, antes de seguir con la
// entrevista, se pide el logo, se muestran las paletas (una imagen en cuadrícula) y después las parejas de letras con los
// colores elegidos. Lo maneja el código, no el modelo: cada paso guarda su estado en brief.marca.seleccion.
// Lo elegido queda en brief.marca.paleta_elegida y brief.marca.tipografia_elegida ({disenador:true} si dejó que lo decida
// el diseñador) y se aplica a todas las propuestas (generador/propuestas_html.js).
import { config } from '../config.js';
import { esNegativa } from './requisitos.js';
import { opcionesPaleta, opcionesFuente, opcionesLetraParte, htmlLetrasParte, htmlPaletas, htmlFuentes, leerRespuesta, porQueFuente, paletaDeLogo, nombresColores, coloresVisibles } from '../generador/seleccion_marca.js';
import { nombreColor } from '../generador/asesor_color.js';
import { ajustarContraste, wcag } from '../generador/tipo_color.js';
import { resolverSubtipo } from './subtipo.js';

/**
 * Giro dicho pero sin arquetipo todavía (Ari lo pone a veces un turno después): se infiere por palabras clave entre
 * todos los arquetipos para poder mostrar paletas de su giro sin esperar. null si ninguno coincide.
 */
export function inferirArquetipo(brief = {}, arquetipos = []) {
  const n = brief.negocio || {};
  if (vacio(n.giro_texto) || !vacio(n.arquetipo)) return null;
  let mejor = null;
  for (const a of arquetipos) {
    const r = resolverSubtipo({ ...brief, negocio: { ...n, arquetipo: a.slug, subtipo: null } }, arquetipos);
    const pts = r.fuente === 'inferido' ? Math.max(0, ...Object.values(r.puntajes || {})) : 0;
    if (pts > 0 && (!mejor || pts > mejor.pts)) mejor = { arquetipo: a.slug, subtipo: r.subtipo, pts };
  }
  return mejor;
}

const vacio = (v) => v === null || v === undefined || (typeof v === 'string' && !v.trim());

/** ¿Ya eligió paleta y letra (o dejó que lo decida el diseñador)? */
export const seleccionHecha = (brief = {}) => !!brief?.marca?.paleta_elegida && !!brief?.marca?.tipografia_elegida;

/** ¿Toca esta etapa? Giro conocido, sin opciones de diseño todavía y sin terminar la elección. */
export function seleccionAplica(brief = {}) {
  const n = brief?.negocio || {};
  if (vacio(n.giro_texto) || vacio(n.arquetipo)) return false;
  if (brief?.marca?.propuestas) return false; // a quien ya recibió propuestas no se le cambia el camino
  return !seleccionHecha(brief);
}

/** ¿Está en medio de la etapa (esperando logo, paleta o letra)? */
export const seleccionEnCurso = (brief = {}) => seleccionAplica(brief) && ['logo', 'paleta', 'fuente'].includes(brief?.marca?.seleccion?.paso);

async function imagenDeHtml(html, prefijo) {
  if (!config.renderUrl) return null;
  const r = await fetch(`${config.renderUrl}/v1/imagen`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': config.renderApiKey },
    body: JSON.stringify({ html, ancho: 480, prefijo }), signal: AbortSignal.timeout(60000),
  }).catch(() => null);
  return r?.ok ? (await r.json()).url || null : null;
}

async function coloresDeLogo(url) {
  const { coloresDeUrl } = await import('../generador/materiales.js');
  return coloresDeUrl(url);
}

/* ---------- Texto libre durante la elección (3-dic-2026, caso Tacuara) ----------
 * Antes, si el cliente escribía algo que no era una letra ("usa estrictamente los del logo"), Ari repetía "respóndeme
 * con la letra" sin entenderlo. Ahora el modelo interpreta el mensaje: elegir, ver más, que decida el diseñador, ajustar
 * colores (quitar, agregar, cambiar, "solo los del logo") o contestar su duda y volver a invitarlo a elegir. */
const SISTEMA_LIBRE = `Eres Ari, asistente que ayuda a un dueño de negocio a crear su página web. Estás en el paso de elegir {QUE}.
Ya le mostraste opciones con letra. El cliente escribió algo que no es solo una letra: entiende qué quiere y decide.
Acciones:
- "elegir": SOLO si dice claramente que se queda con una opción (pon "letra"). Pedir verla, mostrarla o repetirla NO es elegir.
- "mostrar": quiere volver a ver las opciones (de nuevo, las primeras, las de antes, la primera imagen).
- "mas": quiere ver otras opciones nuevas.
- "disenador": quiere que lo decida el diseñador.
{AJUSTAR}- "responder": pregunta algo, duda o no se entiende: contesta breve y vuelve a invitarlo a elegir.
"respuesta": mensaje para el cliente en español de México, de tú, cálido y corto (1 a 3 frases), sin tecnicismos ni códigos hex, sin decir "anotado". Si eliges "ajustar", di en una frase qué cambiaste (con nombres de colores) y pregúntale si así le gusta.
Nunca contestes temas ajenos a la creación de su página.`;
const AJUSTAR = `- "ajustar": pide cambiar colores (quitar, agregar, cambiar uno, más claro/oscuro, "solo los de mi logo", "falta el azul"…). Devuelve "colores" con hex: marca (principal), acento (botones), fondo (claro, casi blanco, salvo que pida oscuro), texto (oscuro y legible sobre el fondo) y extra (otros colores que deban aparecer). Si pide usar solo o estrictamente los colores del logo, usa ÚNICAMENTE los colores del logo (todos), con fondo blanco y texto con el color más oscuro del logo o una versión muy oscura del color principal; nunca agregues un color que no esté en el logo.
`;
const ESQUEMA_LIBRE = {
  type: 'object', required: ['accion', 'respuesta'],
  properties: {
    accion: { type: 'string', enum: ['elegir', 'mostrar', 'mas', 'disenador', 'ajustar', 'responder'] },
    letra: { type: 'string' },
    respuesta: { type: 'string' },
    colores: { type: 'object', properties: { marca: { type: 'string' }, acento: { type: 'string' }, fondo: { type: 'string' }, texto: { type: 'string' }, extra: { type: 'array', items: { type: 'string' } } } },
  },
};
async function interpretarConModelo({ paso, texto, opciones, logo }) {
  const { pedirJSON, MODELO_ARI } = await import('./claude.js');
  const desc = paso === 'paleta'
    ? opciones.map((o) => `${o.letra}) ${o.nombre}${o.origen === 'logo' ? ' (sale de su logo)' : ''}: marca ${o.colores.marca}, acento ${o.colores.acento}, fondo ${o.colores.fondo}, texto ${o.colores.texto}${o.colores.extra?.length ? `, extra ${o.colores.extra.join(' ')}` : ''}`).join('\n')
    : opciones.map((o) => `${o.letra}) ${o.titulos} en títulos y ${o.cuerpo} en textos`).join('\n');
  const contenido = `Opciones mostradas:\n${desc}${logo?.length ? `\n\nColores de su logo (del que más ocupa al que menos): ${logo.map((h) => `${h} (${nombreColor(h)})`).join(', ')}` : '\n\nNo mandó logo.'}\n\nMensaje del cliente: "${String(texto).slice(0, 600)}"`;
  const system = SISTEMA_LIBRE.replace('{QUE}', paso === 'paleta' ? 'los colores de su página' : 'la letra (tipografía) de su página').replace('{AJUSTAR}', paso === 'paleta' ? AJUSTAR : '');
  const r = await pedirJSON({ system, contenido, schema: ESQUEMA_LIBRE, model: MODELO_ARI, max_tokens: 700, timeoutMs: 60000 });
  return r.data;
}

export const DEPS = { imagen: imagenDeHtml, coloresLogo: coloresDeLogo, interpretar: interpretarConModelo };

const sinAcentos = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** ¿Pide usar solo los colores del logo? ("usa estrictamente los del logo", "solo los colores de mi logo") */
export const pideSoloLogo = (t) => {
  const s = sinAcentos(t);
  return /\blogo\b/.test(s) && /\b(solo|solamente|unicamente|estrictamente|exactamente|nada mas|puros?|tal cual|mismos|iguales)\b/.test(s);
};
/** "Muéstrame de nuevo las paletas / la primera opción / las de antes": volver a mandar la primera imagen. */
export const pideVerDeNuevo = (t) => {
  const s = sinAcentos(t);
  return /\b(muestra|muestrame|ensena|ensename|manda|mandame|pasame|vuelve|ver|verlas|repite|repiteme)\b/.test(s)
    && /\b(de nuevo|otra vez|nuevamente|primera|primer|primeras|anterior|anteriores|de antes|las del principio)\b/.test(s);
};
/** Habla de colores o paletas (estando en el paso de la letra): regresa al paso de colores. */
const hablaDeColores = (t) => /\b(paleta|paletas|color|colores|logo)\b/.test(sinAcentos(t));
/** Imagen nueva que, durante la elección de colores o letra, es su logo (la manda sola, dice "logo" o ya viene como logo). */
function logoNuevo(nuevosAssets = [], texto = '') {
  const imgs = nuevosAssets.filter((a) => !['documento', 'video'].includes(a.tipo) && /^https?:/.test(a.url || ''));
  return imgs.find((a) => a.tipo === 'logo') || (imgs.length === 1 && (!String(texto).trim() || /\blogo/.test(sinAcentos(texto))) ? imgs[0] : null);
}
const esAfirmativa = (t) => /^(si|sip|simon|va|ok|okey|dale|claro|perfecto|me gusta|me encanta|asi|asi esta bien|asi me gusta|esa|esta bien|de acuerdo|listo|a)\b/.test(sinAcentos(t).replace(/[^a-z ]/g, ' ').trim());
const esHex = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ''));
/** Colores que propuso el modelo, validados: hex reales, fondo claro y texto legible. */
function coloresAjustados(c = {}, base = {}) {
  const v = (x, d) => (esHex(x) ? x.toUpperCase() : d);
  const fondo = v(c.fondo, base.fondo || '#FFFFFF');
  const marca = v(c.marca, base.marca);
  if (!marca) return null;
  const acento = v(c.acento, base.acento || marca);
  let texto = v(c.texto, base.texto || '#1C1C1C');
  if (wcag(texto, fondo) < 7) texto = ajustarContraste(texto, fondo, 'cuerpo');
  const extra = [...new Set((Array.isArray(c.extra) ? c.extra : []).filter(esHex).map((x) => x.toUpperCase()))].filter((x) => ![marca, acento, fondo, texto].includes(x));
  return { marca, acento, fondo, texto, ...(extra.length ? { extra } : {}) };
}

const negocioDe = (b) => String(b?.negocio?.nombre || '').trim();
const frase = (b) => { const g = String(b?.negocio?.giro_texto || '').trim(); return g ? (g[0].toUpperCase() + g.slice(1)).slice(0, 48) : ''; };
const minus = (s) => String(s || '').replace(/^./, (c) => c.toLowerCase()).replace(/\.$/, '');

const PIDE_LOGO = 'Antes de seguir, vamos a definir los colores y la letra de tu página 🎨\n\n¿Tienes logotipo? Mándamelo por aquí y lo uso para proponerte colores que combinen con tu marca. Si no tienes, dime y te muestro opciones pensadas para tu giro.';

/** Mensaje y media de la cuadrícula de paletas de la ronda actual. */
/** Regresa al paso de colores y manda otra vez la primera imagen de paletas; deshace la paleta elegida. */
async function volverAPaletas(b, sel, deps, previo = []) {
  sel.paso = 'paleta'; sel.ronda_paleta = 0; sel.paletas_mostradas = [];
  delete sel.paletas;
  const m = await mandarPaletas(b, sel, deps);
  return { textos: [...previo, ...m.textos], media: m.media };
}

export async function mandarPaletas(b, sel, deps = DEPS) {
  const p = opcionesPaleta({ brief: b, coloresLogo: sel.logo_colores || [], ronda: sel.ronda_paleta || 0, mostradas: sel.paletas_mostradas || [] });
  if (!p.opciones.length) {
    // Ya vio todas: se vuelve a empezar por las de su giro.
    sel.paletas_mostradas = []; sel.ronda_paleta = 1;
    return mandarPaletas(b, sel, deps);
  }
  sel.paletas = { opciones: p.opciones, recomendada: p.recomendada, disenador: p.disenador };
  sel.paletas_mostradas = [...new Set([...(sel.paletas_mostradas || []), ...p.opciones.filter((o) => o.origen !== 'logo').map((o) => o.id)])];
  const url = await deps.imagen(htmlPaletas({ ...p, negocio: negocioDe(b) }), 'paletas').catch(() => null);
  const rec = p.opciones.find((o) => o.letra === p.recomendada);
  const conLogo = p.opciones.some((o) => o.origen === 'logo');
  const lista = url ? '' : `\n\n${p.opciones.map((o) => `*${o.letra}* · ${o.nombre}: ${nombresColores(coloresVisibles(o))}`).join('\n')}\n*${p.disenador}* · Que lo decida el diseñador`;
  const textos = [
    `${(sel.ronda_paleta || 0) ? 'Aquí van otras combinaciones de color' : 'Te preparé estas combinaciones de color para tu página'}${conLogo ? ' (la *A* sale de tu logo)' : ''} 👇${lista}`,
    `${rec ? `Te recomiendo la *${rec.letra}*: ${minus(rec.por)}.\n\n` : ''}¿Cuál te gusta más? Respóndeme con la letra. Si quieres ver otras, escribe *más*; si prefieres que lo decida el diseñador, la *${p.disenador}*.`,
  ];
  return { textos, media: url ? [{ url, caption: 'Paletas de color' }] : [] };
}

/** Mensaje y media de la cuadrícula de letras (con los colores elegidos). */
export async function mandarFuentes(b, sel, deps = DEPS) {
  const paleta = b.marca?.paleta_elegida?.colores ? b.marca.paleta_elegida : null;
  let f = opcionesFuente({ brief: b, paleta, mostradas: sel.fuentes_mostradas || [] });
  if (!f.opciones.length) { sel.fuentes_mostradas = []; f = opcionesFuente({ brief: b, paleta, mostradas: [] }); }
  sel.fuentes = { opciones: f.opciones, recomendada: f.recomendada, disenador: f.disenador };
  sel.fuentes_mostradas = [...new Set([...(sel.fuentes_mostradas || []), ...f.opciones.map((o) => o.id)])];
  const url = await deps.imagen(htmlFuentes({ ...f, negocio: negocioDe(b), paleta, frase: frase(b) }), 'letras').catch(() => null);
  const rec = f.opciones.find((o) => o.letra === f.recomendada);
  const lista = url ? '' : `\n\n${f.opciones.map((o) => `*${o.letra}* · ${o.titulos} en títulos y ${o.cuerpo} en textos`).join('\n')}\n*${f.disenador}* · Que lo decida el diseñador`;
  const textos = [
    `${(sel.ronda_fuente || 0) ? 'Aquí van otras letras' : 'Ahora la letra de tu página'}${paleta ? ', ya con tus colores' : ''} 👇${lista}`,
    `${rec ? `Te recomiendo la *${rec.letra}*: ${porQueFuente(rec)}.\n\n` : ''}¿Cuál te gusta más? Respóndeme con la letra. Si quieres ver otras, escribe *más*; si prefieres que lo decida el diseñador, la *${f.disenador}*.`,
  ];
  return { textos, media: url ? [{ url, caption: 'Letras para tu página' }] : [] };
}

/** Letras para UNA parte de la página (el menú, los títulos…): sin la que ya tiene, y enseñadas con lo que dice esa parte. */
export async function mandarLetrasParte(b, sel, deps = DEPS) {
  const paleta = b.marca?.paleta_elegida?.colores ? b.marca.paleta_elegida : null;
  const nombre = { menu: 'el menú', titulos: 'los títulos', textos: 'los textos', botones: 'los botones' }[sel.parte];
  const hoy = sel.letra_actual?.[{ menu: 'menu', titulos: 'titulos', textos: 'cuerpo', botones: 'botones' }[sel.parte]] || null;
  sel.letras_mostradas = [...new Set([...(sel.letras_mostradas || []), hoy].filter(Boolean))];
  let f = opcionesLetraParte({ brief: b, paleta, parte: sel.parte, mostradas: sel.letras_mostradas });
  if (!f.opciones.length) { sel.letras_mostradas = [hoy].filter(Boolean); f = opcionesLetraParte({ brief: b, paleta, parte: sel.parte, mostradas: sel.letras_mostradas }); }
  sel.fuentes = f;
  sel.letras_mostradas = [...new Set([...sel.letras_mostradas, ...f.opciones.map((o) => o.titulos)])];
  const muestra = sel.muestra || { menu: 'Inicio · Servicios · Contacto', titulos: frase(b) || 'Lo que mejor sabemos hacer', textos: 'Así se leen los textos de tu página: claros y cómodos en el celular.', botones: 'Escríbenos' }[sel.parte];
  const url = await deps.imagen(htmlLetrasParte({ ...f, negocio: negocioDe(b), paleta, muestra, nombre }), 'letras').catch(() => null);
  const lista = url ? '' : `\n\n${f.opciones.map((o) => `*${o.letra}* · ${o.titulos}`).join('\n')}\n*${f.disenador}* · Dejar la original del diseño`;
  return { textos: [
    `${(sel.ronda_fuente || 0) ? 'Aquí van otras' : 'Así se vería cada una'} en ${nombre} 👇${lista}`,
    `${f.recomendada ? `Te recomiendo la *${f.recomendada}*. ` : ''}${hoy ? `Hoy ${sel.parte === 'menu' ? 'tiene' : 'tienen'} *${hoy}*, por eso no viene en la lista. ` : ''}¿Cuál te gusta más? Lo demás de tu página se queda igual. Si quieres ver otras, escribe *más*.`,
  ], media: url ? [{ url, caption: `Letras para ${nombre}` }] : [] };
}

const conMarca = (b, patch) => ({ ...b, marca: { ...(b.marca || {}), ...patch } });

/**
 * Un turno de la etapa. inicio=true: se acaba de conocer el giro (arranca la etapa).
 * @returns {null | {brief, textos:string[], media:object[], assetsPatch:object[], terminado:boolean}}
 *   null si la etapa no aplica.
 */
export async function atenderSeleccion({ brief = {}, assets = [], texto = '', nuevosAssets = [], inicio = false } = {}, deps = DEPS) {
  if (!seleccionAplica(brief)) return null;
  let b = brief;
  const sel = { ...(b.marca?.seleccion || {}) };
  const assetsPatch = [];
  const fin = (r) => ({ brief: conMarca(b, { seleccion: sel }), assetsPatch, terminado: false, ...r });

  // 1) Logo
  if (!sel.paso || sel.paso === 'logo') {
    let logo = assets.find((a) => a.tipo === 'logo' && a.usar !== false);
    const sinLogo = b.marca?.tiene_logo === false || (b.no_tiene || []).includes('logo');
    if (!logo && sel.paso === 'logo') {
      // Lo que mande mientras se le pide el logo es su logo.
      const img = nuevosAssets.find((a) => !['documento', 'video'].includes(a.tipo) && /^https?:/.test(a.url || ''));
      if (img) { logo = { ...img, tipo: 'logo' }; assetsPatch.push({ clave: img.clave, tipo: 'logo' }); }
    }
    if (!logo && !sinLogo) {
      if (!sel.paso || inicio) { sel.paso = 'logo'; return fin({ textos: [PIDE_LOGO], media: [] }); }
      if (esNegativa(texto) || /\b(no tengo|no tenemos|sin logo|no hay logo|aun no tengo|todavia no tengo)\b/i.test(texto)) {
        b = conMarca(b, { tiene_logo: false });
      } else if (!sel.logo_insistido) {
        sel.logo_insistido = true;
        if (/\b(si|claro|ahorita|luego|despues|te lo mando|lo busco)\b/i.test(texto)) return fin({ textos: ['Va, mándamelo por aquí cuando lo tengas a la mano 👍 Si prefieres seguir sin él, dime y te muestro los colores.'], media: [] });
        return fin({ textos: ['¿Me mandas tu logotipo por aquí? Si no tienes o prefieres seguir sin él, dime y te muestro los colores para tu giro.'], media: [] });
      } else sel.sin_logo_ahora = true; // sigue sin él; el requisito de logo se vuelve a pedir más adelante
    }
    if (logo) sel.logo_colores = await deps.coloresLogo(logo.url).catch(() => []);
    sel.paso = 'paleta'; sel.ronda_paleta = 0; sel.paletas_mostradas = [];
    const m = await mandarPaletas(b, sel, deps);
    const previo = logo && !inicio ? ['¡Gracias por tu logo! 🙌'] : [];
    return fin({ textos: [...previo, ...m.textos], media: m.media });
  }

  // 3-dic-2026 (caso Tacuara): si manda su logo de nuevo mientras elige colores o letra, se vuelven a sacar sus colores
  // y se le manda otra vez la primera imagen de paletas (la A con los colores de su logo). Antes Ari solo contestaba texto.
  if (sel.paso === 'paleta' || sel.paso === 'fuente') {
    const nl = logoNuevo(nuevosAssets, texto);
    if (nl) {
      if (nl.tipo !== 'logo') assetsPatch.push({ clave: nl.clave, tipo: 'logo' });
      sel.logo_colores = await deps.coloresLogo(nl.url).catch(() => sel.logo_colores || []);
      b = conMarca(b, { paleta_elegida: undefined }); return fin(await volverAPaletas(b, sel, deps, ['¡Gracias por tu logo! 🙌']));
    }
  }

  // 2) Paleta
  if (sel.paso === 'paleta') {
    const ps = sel.paletas || { opciones: [] };
    const r = leerRespuesta(texto, { letras: ps.opciones.map((o) => o.letra), disenador: ps.disenador });
    const elegir = (o) => conMarca(b, { paleta_elegida: { nombre: o.nombre, colores: o.colores, origen: o.origen, estilo: o.estilo || null } });
    if (r.tipo === 'mas') {
      delete (sel.paletas || {}).ajuste;
      sel.ronda_paleta = (sel.ronda_paleta || 0) + 1;
      return fin(await mandarPaletas(b, sel, deps));
    }
    if (r.tipo === 'otro' && pideVerDeNuevo(texto)) { b = conMarca(b, { paleta_elegida: undefined }); return fin(await volverAPaletas(b, sel, deps)); }
    let elegida = null;
    let ok = null;
    // Paleta ajustada a su pedido y mostrada para confirmar: "sí" la elige.
    if (r.tipo === 'otro' && ps.ajuste && esAfirmativa(texto)) elegida = ps.opciones[0];
    // "Usa solo los colores de mi logo": la de su logo (solo colores del logo), sin preguntar de nuevo.
    if (!elegida && r.tipo === 'otro' && pideSoloLogo(texto)) {
      const pl = paletaDeLogo(sel.logo_colores || [], b);
      if (!pl) return fin({ textos: ['Todavía no tengo tu logo 🙏 Mándamelo por aquí y armo los colores solo con los de tu logo.'], media: [] });
      elegida = pl;
      ok = `¡Va! Tu página va solo con los colores de tu logo: *${nombresColores(coloresVisibles(pl))}*, sobre fondo blanco 🎨`;
    }
    if (!elegida && r.tipo === 'otro') {
      const i = await deps.interpretar({ paso: 'paleta', texto, opciones: ps.opciones, logo: sel.logo_colores || [] }).catch((err) => { console.error('seleccion interpretar', err?.message); return null; });
      if (i?.accion === 'mas') { sel.ronda_paleta = (sel.ronda_paleta || 0) + 1; return fin(await mandarPaletas(b, sel, deps)); }
      if (i?.accion === 'mostrar') { b = conMarca(b, { paleta_elegida: undefined }); return fin(await volverAPaletas(b, sel, deps)); }
      if (i?.accion === 'disenador') r.tipo = 'disenador';
      else if (i?.accion === 'elegir' && ps.opciones.some((o) => o.letra === String(i.letra || '').toUpperCase())) elegida = ps.opciones.find((o) => o.letra === String(i.letra).toUpperCase());
      else if (i?.accion === 'ajustar') {
        const base = ps.opciones.find((o) => o.origen === 'logo')?.colores || ps.opciones[0]?.colores || {};
        const colores = coloresAjustados(i.colores, base);
        if (colores) {
          const aj = { letra: 'A', id: 'ajustada', nombre: 'Tus colores a la medida', origen: 'ajustada', colores, por: 'la ajusté a lo que me pediste', estilo: ps.opciones[0]?.estilo || null };
          sel.paletas = { opciones: [aj], recomendada: null, disenador: 'B', ajuste: true };
          const url = await deps.imagen(htmlPaletas({ opciones: [aj], recomendada: null, disenador: 'B', negocio: negocioDe(b) }), 'paletas').catch(() => null);
          const resp = String(i.respuesta || '').trim() || `Así quedaría con *${nombresColores([colores.marca, colores.acento, ...(colores.extra || [])])}*. ¿Te gusta?`;
          return fin({ textos: [`${resp}\n\nSi te gusta, respóndeme *sí*; si no, dime qué más le cambio o escribe *más* para ver otras combinaciones.`], media: url ? [{ url, caption: 'Tus colores' }] : [] });
        }
      } else {
        const resp = String(i?.respuesta || '').trim() || 'No te entendí bien 🙏 ¿Me dices cuál de las combinaciones te gusta o qué color le cambio?';
        return fin({ textos: [`${resp}\n\nPuedes responderme con la letra (de la *A* a la *${ps.disenador}*), pedirme cambios a una, o escribir *más* para ver otras.`], media: [] });
      }
    }
    if (r.tipo === 'letra') elegida = ps.opciones.find((o) => o.letra === r.letra);
    if (r.tipo === 'recomendada') elegida = ps.opciones.find((o) => o.letra === ps.recomendada);
    b = elegida ? elegir(elegida) : conMarca(b, { paleta_elegida: { disenador: true } });
    sel.paso = 'fuente'; sel.ronda_fuente = 0; sel.fuentes_mostradas = [];
    const m = await mandarFuentes(b, sel, deps);
    ok = ok || (elegida ? (elegida.origen === 'ajustada' ? `¡Listo! Tu página va con *${nombresColores([elegida.colores.marca, elegida.colores.acento, ...(elegida.colores.extra || [])])}* 🎨` : `¡Buena elección! Tu página va con *${elegida.nombre.replace(/^./, (c) => c.toLowerCase())}* 🎨`) : 'Va, el diseñador decide los colores de cada diseño 👍');
    return fin({ textos: [ok, ...m.textos], media: m.media });
  }

  // 3) Letra
  if (sel.paso === 'fuente') {
    const fs = sel.fuentes || { opciones: [] };
    const r = leerRespuesta(texto, { letras: fs.opciones.map((o) => o.letra), disenador: fs.disenador });
    if (r.tipo === 'mas') {
      sel.ronda_fuente = (sel.ronda_fuente || 0) + 1;
      return fin(await mandarFuentes(b, sel, deps));
    }
    let elegida = null;
    if (r.tipo === 'otro' && hablaDeColores(texto)) { b = conMarca(b, { paleta_elegida: undefined }); return fin(await volverAPaletas(b, sel, deps, ['Va, regresamos a los colores 🎨'])); }
    if (r.tipo === 'otro') {
      const i = await deps.interpretar({ paso: 'fuente', texto, opciones: fs.opciones, logo: [] }).catch((err) => { console.error('seleccion interpretar', err?.message); return null; });
      if (i?.accion === 'mas') { sel.ronda_fuente = (sel.ronda_fuente || 0) + 1; return fin(await mandarFuentes(b, sel, deps)); }
      if (i?.accion === 'mostrar') { sel.ronda_fuente = 0; sel.fuentes_mostradas = []; return fin(await mandarFuentes(b, sel, deps)); }
      if (i?.accion === 'disenador') r.tipo = 'disenador';
      else if (i?.accion === 'elegir' && fs.opciones.some((o) => o.letra === String(i.letra || '').toUpperCase())) { r.tipo = 'letra'; r.letra = String(i.letra).toUpperCase(); }
      else {
        const resp = String(i?.respuesta || '').trim() || 'No te entendí bien 🙏 ¿Cuál de las letras te gusta más?';
        return fin({ textos: [`${resp}\n\nPuedes responderme con la letra (de la *A* a la *${fs.disenador}*) o escribir *más* para ver otras.`], media: [] });
      }
    }
    if (r.tipo === 'letra') elegida = fs.opciones.find((o) => o.letra === r.letra);
    if (r.tipo === 'recomendada') elegida = fs.opciones.find((o) => o.letra === fs.recomendada);
    b = conMarca(b, { tipografia_elegida: elegida ? { titulos: elegida.titulos, cuerpo: elegida.cuerpo, estilo: elegida.estilo } : { disenador: true } });
    // El estilo sale de lo que eligió: ya no se le pregunta "¿elegante, fresco, minimalista…?".
    if (vacio(b.marca?.estilo)) {
      const est = elegida?.estilo || b.marca?.paleta_elegida?.estilo;
      if (est) b = conMarca(b, { estilo: est });
    }
    sel.paso = 'lista';
    const ok = elegida ? `¡Listo! Tus opciones de diseño van a usar *${elegida.titulos}* en títulos y *${elegida.cuerpo}* en textos ✍️` : 'Va, el diseñador decide la letra de cada diseño 👍';
    return { brief: conMarca(b, { seleccion: sel }), assetsPatch, terminado: true, textos: [ok], media: [] };
  }
  return null;
}
