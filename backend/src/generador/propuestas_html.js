// 6 propuestas de diseño como páginas HTML navegables (cada una con su liga), con los materiales reales del cliente:
// logo, productos sin fondo, precios y secciones de su menú, imágenes de su menú, contacto. Responsive (celular primero).
// Cada propuesta cambia composición, paleta y tipografía (poco común, acorde al estilo del cliente).
import { sinPromesasInventadas, esVegano, hablaDeCarne, sinCarne } from './kit/promesas.js';
import { conImagenesOptimizadas } from '../imagenes.js';
import { conMenuMovil, conContacto } from './movil.js';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { enlacesRedes, CSS_REDES, conRedesEnLinea } from './iconos_redes.js';
import { conLetraLegible } from './legibilidad.js';
import { config } from '../config.js';
import { mezclar, contraste } from '../entrevista/tema.js';
import { paresTipograficos, urlFuentes, parPorNombres } from './fuentes.js';
import { conTipografia } from './seleccion_marca.js';
import { corregirPaleta, auditarPaleta, cssTipografia, textoSobre, conPisoTexto, fuenteUI } from './tipo_color.js';
import { coloresParaPropuesta, avisosDeGiro } from './paletas_giro.js';
import { evaluarColoresCliente, asignarFuentes } from './asesor_color.js';
import { coloresDePalabras, logoTenido } from './materiales.js';
import { CSS_MOVIMIENTO, JS_MOVIMIENTO, sliderHTML, diapositivasDe, emparejarFotos, efectosDe, conSrcset } from './movimiento.js';
import { waUrl, formatoTel } from './bloques.js';
import { paginaFicha } from './opciones/ficha/ficha.js';
import { resolverMapa, esLegado, elegirLetras, suspendidas } from './giros/index.js';
import { esDireccionRef } from './estilo_ref.js';
import { logoLleno, JS_LOGO_UNICO, paginasGenerales, logoHTML, redes, urlsPorUbicacion, conOpcionP, conOpcionG, conOpcionH, conOpcionI, conOpcionJ, conOpcionK, conOpcionL, conOpcionM } from './propuestas_general.js';
import { completarMaterial } from './validar_material.js';
import { conCaras } from './giros/belleza_textos.js';
import { direccionTexto, testimoniosValidos } from './datos_brief.js';
import { indiceDeLetra, porLetra } from './opciones/registro.js';
import { paginasRestaurante } from './restaurante/plantilla.js';
import { giro as GIRO_RESTAURANTE } from './giros/restaurante.js';
import { LEGADO } from './giros/index.js';
import { refrescarAprobadas, aprobadasDe, listaConPlantillas } from './plantillas_ref.js';
import { conCorreccionPlantilla } from './correccion_plantilla.js';
import { conReglas, paraPropuesta, protegidosDe } from './reglas_activas.js';
import { anotarIA } from '../medidor.js';
// Solo si la página es de verdad esa opción del registro (las A–F de restaurantes son otras, con la misma letra).
const nombrePlantilla = (pg) => { const op = porLetra(pg.letra); return op && op.nombre === pg.layout ? op.nombre : null; };
import { ilustrativasActivas, RELLENABLES, rellenablesPara, construirRelleno, dependenciasReales, aplicarRelleno, conCredito } from './ilustrativas.js';

// Regla dura de tipografía: la escala, el interlineado y la medida se agregan al final del CSS (mandan sobre la plantilla).
const conReglaTipo = (html, par, estilo) => {
  let h = html.replace('</style>', `${cssTipografia(par, estilo)}</style>`);
  // Fuente de interfaz que no viene en el par: se carga aparte (pesos de botón y menú).
  const ui = fuenteUI(par);
  if (ui !== par.titulos && ui !== par.cuerpo) h = h.replace('</head>', `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(ui).replace(/%20/g, '+')}:wght@400;500;600;700&display=swap"></head>`);
  return h;
};

export const DIR_PROPUESTAS = path.join(config.dataDir, 'propuestas');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/**
 * Crea las 6 propuestas y las guarda como HTML. Devuelve [{letra, layout, nombre, url, fuentes, paleta}].
 * @param {object} brief
 * @param {object} mat     procesarMateriales(...)
 * @param {object} textos  {variantes:[{titular, subtitulo, cta}], info:[], destacados, categorias, visita}
 */
export async function crearPropuestasHTML(brief, mat, textos, { token = crypto.randomBytes(9).toString('base64url').replace(/[_-]/g, 'x'), ronda = 0, mapa = null, depsIlustrativas = null, desdeCero = false, solo = null } = {}) {
  const r = await renderPropuestas(brief, mat, textos, { ronda, mapa, depsIlustrativas, desdeCero, solo });
  await fs.mkdir(path.join(DIR_PROPUESTAS, token), { recursive: true });
  const opciones = [];
  for (const pg of r.paginas) {
    await fs.writeFile(path.join(DIR_PROPUESTAS, token, `${pg.letra}.html`), pg.html);
    opciones.push({ letra: pg.letra, layout: pg.layout, nombre: pg.nombre, url: `${config.urlClientes}/p/${token}/${pg.letra}`, fuentes: pg.fuentes, paleta: pg.paleta });
  }
  return { token, opciones, avisos_color: r.avisos_color, asesor: r.asesor, mapa: r.mapa, relleno: r.relleno || null, plano_ref: r.plano_ref || null, reglas: r.reglas || [] };
}

/** Mínimo de propuestas que se generan por negocio (Sebastián, 17-dic-2026: "son mínimo 6"). */
export const MINIMO_PROPUESTAS = 6;
/** Plantillas generales aprobadas que también sirven a restaurantes, en orden de preferencia (giros/restaurante.js). */
export const generalesRestaurante = () => [...(GIRO_RESTAURANTE.variantes?.base?.generales || [])];
/** ¿La letra es una plantilla general (no de restaurante: AG/AI/AJ/AK, la P y las A–F de restaurante)? */
export function esGeneralRestaurante(l) {
  const op = porLetra(l);
  return !!op && !op.restaurante && !op.base && l !== 'P' && !/^[A-F]$/.test(l);
}
const letrasPedidas = (solo) => (solo == null ? null : [].concat(solo).flatMap((l) => {
  const t = String(l).toUpperCase().trim();
  if (porLetra(t)) return [t];
  return /[\s,]/.test(t) ? t.split(/[\s,]+/).filter(Boolean) : [...t];
}));
/** El menú del restaurante como lista de platillos (oferta.items) para las plantillas generales. */
export function briefRestauranteGeneral(brief = {}, mat = {}) {
  const items = (Array.isArray(mat.menu_texto) ? mat.menu_texto : []).flatMap((sec) => sec.items || [])
    .filter((it) => it?.nombre).sort((a, b) => (b.precio ? 1 : 0) - (a.precio ? 1 : 0)).slice(0, 9)
    .map((it) => ({ nombre: String(it.nombre), precio: it.precio || '', descripcion_corta: String(it.descripcion || '').slice(0, 140) }));
  const tiene = Array.isArray(brief.oferta?.items) && brief.oferta.items.length;
  return tiene || !items.length ? brief : { ...brief, oferta: { ...(brief.oferta || {}), items } };
}
/**
 * Arma letras generales para un restaurante, una por una (si una falla, entra la siguiente). Cada una toma un texto
 * distinto de los del restaurante. estricto: la que falla se avisa con error (se pidió por su letra).
 */
async function generalesParaRestaurante({ brief, mat, textos, letras, opts, faltanTodas, max = Infinity, estricto = false }) {
  const bg = briefRestauranteGeneral(brief, mat);
  const vs = textos.variantes || [];
  const out = [];
  for (const [k, l] of letras.entries()) {
    if (out.length >= max) break;
    const variantes = [];
    if (vs.length) variantes[indiceDeLetra(l)] = vs[(k + 4) % vs.length];
    try {
      const r = await armarPropuestas(bg, mat, { ...textos, variantes: vs.length ? variantes : textos.variantes }, { ...opts, solo: [l] });
      const pg = r.paginas.find((p) => p.letra === l);
      if (!pg) throw new Error('no se armó');
      out.push(pg); faltanTodas.push(...(r.faltan || []));
    } catch (err) {
      if (estricto) throw err;
      console.warn(`[propuestas] restaurante con plantilla general ${l}:`, err.message);
    }
  }
  return out;
}

/**
 * Arma el HTML de las propuestas sin escribirlo. Con fijo = {letra, fuentes, paleta} arma solo esa letra con la
 * tipografía y paleta que el cliente eligió (sitio en vivo): no valida material ni color para no tumbar el sitio.
 * mapa (etapa 2, generador/giros/): 'nuevo' para propuestas desde cero (mapa del giro de hoy); sin él, el guardado en
 * la propuesta o, si no hay, el de antes de la etapa 2 (LEGADO). Con mapa nuevo, las opciones salen de la lista del giro
 * y, si una falla al armarse, entra la siguiente de la lista.
 * → {paginas:[{letra, layout, nombre, html, fuentes, paleta}], avisos_color, asesor, faltan, mapa}
 */
export async function renderPropuestas(brief, mat, textos, opts = {}) {
  const r = await armarPropuestas(brief, mat, textos, opts);
  // Reglas que salieron de los pedidos (27-dic-2026, reglas_activas.js): las propuestas desde cero nacen con las activas de
  // hoy; volver a armar una que ya existe usa las que tenía, así que activar o quitar una regla no cambia páginas hechas.
  const reglas = opts.reglas ?? (opts.mapa === 'nuevo' || opts.desdeCero === true ? paraPropuesta() : brief.marca?.propuestas?.reglas || []);
  if (!reglas.length) return r;
  const proteger = protegidosDe(brief);
  return { ...r, reglas, paginas: r.paginas.map((pg) => ({ ...pg, html: conReglas(pg.html, pg.letra, reglas, { proteger }) })) };
}

async function armarPropuestas(brief, mat, textos, { ronda = 0, fijo = null, solo = null, mapa: mapaPedido = null, depsIlustrativas = null, desdeCero: desdeCeroPedido = false, comoGeneral = false } = {}) {
  let mapa = resolverMapa(brief, mapaPedido);
  // Propuestas desde cero: con mapa 'nuevo' o con el mapa ya resuelto que pasa la entrevista (24-nov-2026: la entrevista
  // pasaba el mapa como objeto y por eso nunca entraban los elementos ilustrativos ni las plantillas aprobadas del giro).
  const desdeCero = mapaPedido === 'nuevo' || desdeCeroPedido === true;
  brief = conDescripciones(brief, textos);
  const faltanTodas = [];
  // Cada ronda ("ninguna me gustó") usa otras tipografías y otro orden de color/fotos.
  const estilo = brief.marca?.estilo || 'calido';
  const todosPares = paresTipograficos(estilo, brief, 18);
  const candidatos = [...todosPares.slice((ronda * 6) % todosPares.length), ...todosPares].filter((p, k, a) => a.findIndex((x) => x.titulos === p.titulos && x.cuerpo === p.cuerpo) === k);
  // Colores por propuesta (regla de paletas por giro) + asesor: si los colores del cliente tienen hallazgos sin aceptar,
  // la propuesta F se arma con los colores sugeridos para que pueda comparar.
  const coloresCliente = [...new Set([...coloresDePalabras(brief.marca?.colores || []), ...(mat.colores || [])])];
  const evitarHex = coloresDePalabras(String(brief.marca?.evitar || '').split(/[,;y]+/));
  const asesor = evaluarColoresCliente({ brief, colores: coloresCliente });
  // Paleta elegida al inicio de la entrevista (24-nov-2026): va en todas las propuestas, también en las plantillas.
  const palElegida = brief.marca?.paleta_elegida?.colores ? brief.marca.paleta_elegida : null;
  const cps = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (palElegida
    ? { colores: [palElegida.colores.marca, palElegida.colores.fondo, palElegida.colores.acento], acento: palElegida.colores.acento, acentoCta: false, familia: palElegida.nombre, origen: 'elegida', por: 'Paleta que eligió el cliente' }
    : coloresParaPropuesta({ brief, coloresCliente, i, ronda, evitarHex })));
  if (!palElegida && asesor.corregidos && !brief.marca?.colores_aviso_aceptado) cps[5] = { ...coloresParaPropuesta({ brief, coloresCliente: asesor.corregidos, i: 5, ronda, evitarHex }), origen: 'sugerencia', familia: 'Tus colores con el ajuste sugerido' };
  // Regla de coherencia letra–paleta: cada paleta recibe el par tipográfico que transmite la misma personalidad.
  // Letra elegida al inicio: la misma pareja en todas; en las plantillas se cambia sobre su página (conTipografia).
  const letraElegida = brief.marca?.tipografia_elegida?.titulos ? parPorNombres(brief.marca.tipografia_elegida) : null;
  const pares = letraElegida ? cps.map(() => letraElegida) : asignarFuentes(cps.map((c) => c.colores), candidatos);
  // Si después pidió otra letra con cambios (fijo.fuentes distinto), manda la de los cambios.
  const letraFinal = letraElegida && !(fijo?.fuentes?.titulos && fijo.fuentes.titulos !== letraElegida.titulos) ? letraElegida : null;
  const conLetra = (pg) => (letraFinal && pg.fuentes?.titulos !== letraFinal.titulos ? { ...pg, html: conTipografia(pg.html, letraFinal), fuentes: letraFinal } : pg);
  if (brief.negocio?.arquetipo !== 'restaurante' || comoGeneral) {
    // Logo de un color: versión pintada con la tinta de cada propuesta (contraste garantizado sobre fondos claros u oscuros).
    // Etapa 2: con mapa nuevo (y sin estilo de referencia ni letra pedida), las opciones salen de la lista del giro.
    // Con A–F suspendidas (giros/index.js → suspendidas), el estilo de referencia (que arma 6 variaciones de A–F) ya no
    // reemplaza la lista del giro: salen las opciones de la G en adelante.
    const baseSuspendida = suspendidas().some((l) => ['A', 'B', 'C', 'D', 'E', 'F'].includes(l));
    const conLista = !esLegado(mapa) && !fijo && !solo && (!esDireccionRef(brief.marca?.direccion_ref) || baseSuspendida);
    // Página de referencia (opción S, 18-nov-2026): la reconstrucción del cliente va primero + las 5 primeras de su lista.
    // Sin reconstrucción propia, una plantilla aprobada de su giro entra en el lugar que Sebastián le dio o al final.
    let plano_ref = brief.marca?.propuestas?.plano_ref || null;
    const propia = !!brief.marca?.plano_ref?.plano;
    if (conLista && desdeCero) {
      plano_ref = null;
      if (!propia) {
        await refrescarAprobadas().catch(() => {});
        const { lista, plantilla } = listaConPlantillas(mapa.lista, brief.negocio?.arquetipo || 'generico', aprobadasDe(brief.negocio?.arquetipo || 'generico'));
        if (plantilla) { plano_ref = { plano: plantilla.plano, plantilla_id: plantilla.id, origen: 'plantilla' }; mapa = { ...mapa, lista }; }
      }
      if (plano_ref) brief = { ...brief, marca: { ...(brief.marca || {}), propuestas: { ...(brief.marca?.propuestas || {}), plano_ref } } };
    }
    const primeroS = (e) => (conLista && propia ? { ...e, letras: ['S', ...e.letras.filter((l) => l !== 'S')].slice(0, 6), respaldo: [...e.letras.filter((l) => l !== 'S').slice(5), ...e.respaldo.filter((l) => l !== 'S')] } : e);
    let eleccion = conLista ? primeroS(elegirLetras(mapa, { brief, mat, textos, porLetra })) : null;
    // Elementos ilustrativos (etapa 2, parte 3): en propuestas desde cero salen las primeras 6 de la lista del giro y lo
    // que les falte se llena (fotos de Pixabay con marca, ejemplos sin precio, logo con letras). El relleno se guarda en
    // la propuesta; los cambios, el sitio en vivo y el rediseño lo vuelven a aplicar (solo lo que siga faltando).
    let relleno = brief.marca?.propuestas?.relleno || null;
    if (conLista && desdeCero && ilustrativasActivas(brief)) {
      const conRelleno = primeroS(elegirLetras(mapa, { brief, mat, textos, porLetra, rellenables: rellenablesPara({ brief, mat, textos }) }));
      try {
        relleno = await construirRelleno(conRelleno.letras.map(porLetra), { brief, mat, textos }, depsIlustrativas || await dependenciasReales());
        eleccion = conRelleno;
      } catch (err) { console.warn('[propuestas] ilustrativas:', err.message); relleno = null; }
    }
    if (relleno) ({ brief, mat } = aplicarRelleno(brief, mat, relleno));
    let matP = mat;
    const armar = async (letras) => {
      let pags = paginasGenerales({ brief, mat: matP, textos, pares, urlFuentes, ronda, cps, fijo, solo, mapa, letras });
      if (matP.logo?.url && matP.logo.mono !== false && !logoLleno(matP.logo)) {
        const tenidos = { ...(matP.logo.tenidos || {}) };
        for (const pg of pags) for (const hex of [pg.paleta.fg, '#FFFFFF']) if (!tenidos[hex]) tenidos[hex] = await logoTenido(matP.logo, hex).catch(() => null);
        matP = { ...matP, logo: { ...matP.logo, tenidos: Object.fromEntries(Object.entries(tenidos).filter(([, v]) => v)) } };
        pags = paginasGenerales({ brief, mat: matP, textos, pares, urlFuentes, ronda, cps, fijo, solo, mapa, letras });
      }
      return pags;
    };
    const procesar = async (pg0) => {
      const pg = conLetra(pg0);
      // Plantillas de sitios modelo externos (opcion.modelo): quedan idénticas a su modelo, sin la escala tipográfica,
      // el piso de letra ni la regla de color del proyecto (Sebastián, 24-nov-2026: si algo no le gusta al cliente, se
      // modifica después de la propuesta).
      const plantilla = !!porLetra(pg.letra)?.modelo;
      const errColor = fijo || plantilla ? [] : auditarPaleta(pg.paleta);
      if (errColor.length) throw new Error(`Propuesta ${pg.letra} no cumple la regla de color: ${errColor.join('; ')}`);
      const { html, faltan, repetidas } = completarMaterial(plantilla ? pg.html : conReglaTipo(pg.html, pg.fuentes, fijo?.fuentes?.estilo || estilo), matP, { negocio: brief?.negocio, acomodo: !!textos.acomodo });
      if (faltan.length && !fijo) throw new Error(`Propuesta ${pg.letra} sin material del cliente: ${faltan.map((f) => f.clave).join(', ')}`);
      if (repetidas.length && !fijo) throw new Error(`Propuesta ${pg.letra} con fotos repetidas: ${repetidas.map((f) => f.url.split('/').pop()).join(', ')}`);
      faltanTodas.push(...faltan);
      // La corrección que la prueba de plantillas le dejó a esta opción (correccion_plantilla.js) sale en todas sus páginas.
      return { letra: pg.letra, layout: pg.layout, nombre: pg.nombre, html: conCorreccionPlantilla(conLetraLegible(conRedesEnLinea(conCredito((plantilla ? (h) => h : conPisoTexto)(await conImagenesOptimizadas(conContacto(conMenuMovil(conCaras(html, brief)), brief)))))), nombrePlantilla(pg)), fuentes: pg.fuentes, paleta: pg.paleta };
    };
    const out = [];
    if (!conLista) {
      for (const pg of await armar(null)) out.push(await procesar(pg));
    } else {
      // Si una opción falla (regla de color, material, error), entra la siguiente de la lista del giro.
      const fallidas = [];
      const pendientes = [...eleccion.respaldo];
      let tanda = eleccion.letras;
      while (tanda.length) {
        let pags = [];
        try { pags = await armar(tanda); } catch (err) {
          // Falló el armado de la tanda: se prueba letra por letra para aislar la que falla.
          for (const l of tanda) { try { pags.push(...(await armar([l]))); } catch (e2) { fallidas.push({ letra: l, error: e2.message }); } }
        }
        for (const pg of pags) {
          try { out.push(await procesar(pg)); } catch (err) { fallidas.push({ letra: pg.letra, error: err.message }); }
        }
        tanda = pendientes.splice(0, 6 - out.length).filter((l) => !out.some((o) => o.letra === l));
        if (out.length >= 6) break;
      }
      if (fallidas.length) console.warn('[propuestas] opciones que no se armaron y se reemplazaron:', fallidas.map((f) => `${f.letra}: ${f.error}`).join(' | '));
      if (!out.length) throw new Error(`Ninguna opción se pudo armar: ${fallidas.map((f) => `${f.letra}: ${f.error}`).join(' | ')}`);
    }
    return { mapa, relleno, plano_ref, paginas: out, faltan: faltanTodas, avisos_color: avisosDeGiro({ arquetipo: brief.negocio?.arquetipo, subtipo: brief.negocio?.subtipo_resuelto || brief.negocio?.subtipo, colores: coloresCliente }), asesor };
  }
  // Restaurantes y cafeterías (etapa 3): plantilla común + una carpeta por opción (opciones/restaurante/<nombre>/).
  // Elementos ilustrativos también en restaurantes (etapa 3, decisión 6 del 19-nov-2026): solo en propuestas desde cero;
  // después se reaplica el relleno guardado (solo lo que siga faltando).
  let rellenoR = brief.marca?.propuestas?.relleno || null;
  if (desdeCero && ilustrativasActivas(brief)) {
    rellenoR = await construirRelleno([], { brief, mat, textos }, depsIlustrativas || await dependenciasReales()).catch((err) => { console.warn('[propuestas] ilustrativas restaurante:', err.message); return null; });
  }
  if (rellenoR) ({ brief, mat } = aplicarRelleno(brief, mat, rellenoR));
  // Puente (17-dic-2026, Sebastián: "apruébalas todas"): las plantillas generales aprobadas también salen para
  // restaurantes. Las de restaurante (AG, AI, AJ, AK, la P y las A–F de restaurante) las arma paginasRestaurante; las
  // generales, la rama general con el menú como lista de platillos. Sin letras pedidas, se completa hasta 6.
  const soloL = letrasPedidas(solo);
  const gen = fijo ? (esGeneralRestaurante(fijo.letra) ? [fijo.letra] : []) : (soloL || []).filter(esGeneralRestaurante);
  const soloRest = soloL ? soloL.filter((l) => !esGeneralRestaurante(l)) : null;
  let out0 = []; let colores = coloresCliente;
  if (!(fijo && gen.length) && !(soloL && !soloRest.length)) ({ paginas: out0, colores } = await paginasRestaurante({ brief, mat, textos, fijo, solo: soloRest ? soloRest : solo, cps, pares, estilo, coloresCliente, conReglaTipo, faltanTodas, mapa }));
  const excluir = mapa?.excluir || [];
  const opts = { ronda, fijo, mapa: LEGADO, comoGeneral: true };
  if (gen.length) out0.push(...await generalesParaRestaurante({ brief, mat, textos, letras: gen, opts, faltanTodas, estricto: true }));
  else if (!fijo && !soloL && out0.length < MINIMO_PROPUESTAS) {
    if (!excluir.includes('P') && !out0.some((p) => p.letra === 'P')) {
      try { out0.push(...(await paginasRestaurante({ brief, mat, textos, fijo: null, solo: ['P'], cps, pares, estilo, coloresCliente, conReglaTipo, faltanTodas, mapa })).paginas); } catch (err) { console.warn('[propuestas] restaurante P:', err.message); }
    }
    const letras = generalesRestaurante().filter((l) => !excluir.includes(l) && !out0.some((p) => p.letra === l));
    out0.push(...await generalesParaRestaurante({ brief, mat, textos, letras, opts, faltanTodas, max: MINIMO_PROPUESTAS - out0.length }));
  }
  const out = out0.map(conLetra).map((pg) => ({ ...pg, html: conCorreccionPlantilla(conLetraLegible(conRedesEnLinea(conCredito(pg.html))), nombrePlantilla(pg)) }));
  return { mapa, relleno: rellenoR, paginas: out, faltan: faltanTodas, avisos_color: avisosDeGiro({ arquetipo: brief.negocio?.arquetipo, subtipo: brief.negocio?.subtipo_resuelto || brief.negocio?.subtipo, colores }), asesor };
}

/** Textos de las 6 propuestas con Claude (JSON en texto). Solo datos reales del brief y del menú. */
/** Fotos que pueden ir en la portada, numeradas para que la IA elija la que corresponde a cada texto. */
export function catalogoFotos(mat = {}) {
  const vistas = new Set();
  return [mat.hero, ...(mat.trabajos || []), ...(mat.local || []), ...(mat.fotos || []).filter((x) => !x.sin_fondo && x.tipo !== 'foto_producto')]
    .filter((x) => x?.url && !x.captura && x.calidad !== 'regular' && !vistas.has(x.url) && vistas.add(x.url)).slice(0, 24)
    .map((x, k) => ({ id: `F${k + 1}`, url: x.url, descripcion: String(x.alt || '').slice(0, 160), tipo: x.tipo || '' }));
}

/** Servicios sin descripción: se les pone la que escribió la IA con los textos (solo donde el cliente no dio una). */
export function conDescripciones(brief = {}, textos = {}) {
  const d = textos?.descripciones; const items = brief.oferta?.items;
  if (!d || typeof d !== 'object' || !Array.isArray(items)) return brief;
  const n = (x) => String(x || '').trim().toLowerCase();
  const mapa = new Map(Object.entries(d).map(([k, v]) => [n(k), String(v || '').trim()]));
  let cambio = false;
  const nuevos = items.map((it) => {
    if (!it || typeof it !== 'object' || String(it.descripcion_corta || '').trim() || !mapa.get(n(it.nombre))) return it;
    cambio = true; return { ...it, descripcion_corta: mapa.get(n(it.nombre)).slice(0, 140), descripcion_generada: true };
  });
  return cambio ? { ...brief, oferta: { ...brief.oferta, items: nuevos } } : brief;
}

/** JSON de la respuesta de Claude; si falla, intenta repararlo (comillas sin escapar dentro de los textos, comas sobrantes). */
export function parsearJSONTextos(t) {
  const crudo = String(t || '').slice(String(t || '').indexOf('{'), String(t || '').lastIndexOf('}') + 1);
  try { return JSON.parse(crudo); } catch { /* se intenta reparar */ }
  // Comillas dobles internas: una " que no abre ni cierra un valor (no va pegada a : , [ { } ]) se cambia por «/».
  let abierta = false;
  const reparado = crudo.replace(/"/g, (q, i, todo) => {
    const antes = todo.slice(0, i).trimEnd().slice(-1); const despues = todo.slice(i + 1).trimStart()[0];
    const estructural = (!abierta && [':', ',', '[', '{', ''].includes(antes)) || (abierta && [':', ',', ']', '}', undefined].includes(despues));
    if (estructural) { abierta = !abierta; return q; }
    return abierta ? '»' : q;
  }).replace(/,\s*([}\]])/g, '$1');
  return JSON.parse(reparado);
}

/**
 * Ubicación real del negocio según el brief (dirección, colonia, ciudad, estado, cobertura), o '' si no hay.
 * 8-dic-2026, caso La Trankera (Mérida): sin ciudad en el brief, los textos decían "En el corazón de Coyoacán, a unos pasos
 * del Jardín Centenario" y "Coyoacán, CDMX": el prompt pedía un enfoque de "ubicación" y datos de "zona" sin tenerlos.
 */
export const MENCIONA_LUGAR = /\b(CDMX|Ciudad de M[eé]xico|colonia|col\.|barrio|metro|jard[ií]n|plaza|centro hist[oó]rico|a (unos|solo unos|pocos) pasos|en el coraz[oó]n de)\b/i;

export function ubicacionDelBrief(brief = {}) {
  const d = brief.contacto?.direccion;
  const dir = typeof d === 'string' ? d : d && typeof d === 'object' ? [d.calle, d.colonia, d.ciudad, d.estado].filter(Boolean).join(', ') : '';
  const z = brief.zona?.cobertura;
  return [dir, brief.negocio?.colonia, brief.negocio?.ciudad, brief.negocio?.estado, Array.isArray(z) ? z.join(', ') : z]
    .map((x) => String(x || '').trim()).filter(Boolean).filter((x, i, a) => a.findIndex((y) => y.toLowerCase().includes(x.toLowerCase())) === i).join(' · ');
}

/** Un texto por letra de la lista (repetidos si hay menos), cada uno en el índice de su letra; los demás índices también llevan uno. */
export function porLetraDeLaLista(vs, lista) {
  if (!vs?.length) return vs || [];
  const out = Array.from({ length: Math.max(...lista.map((l) => porLetra(l)?.indice ?? 0)) + 1 }, (_, i) => vs[i % vs.length]);
  lista.forEach((l, k) => { const i = porLetra(l)?.indice; if (i >= 0) out[i] = vs[k % vs.length]; });
  return out;
}

/** Las frases que cuentan un origen que nadie dio o dicen lo que el negocio no tiene se quitan (28-dic-2026, George Márquez Salón: "No hay historia
 * larga ni fundaciones remotas"). */
export function sinAusencias(texto, historia = '') {
  const fuera = /\bno (?:hay|cuenta|tiene|tenemos|contamos|existe)\b|\bsin (?:historia|una historia|datos|informaci[oó]n)\b|\bni fundaci/i, origen = /\b(?:nace|naci[oó]|surge|surgi[oó]|se fund[oó]|fundad[oa]|fundaci[oó]n)\b/i;
  return (String(texto || '').match(/[^.!?]+[.!?]*/g) || []).filter((f) => !fuera.test(f) && (String(historia || '').trim() || !origen.test(f))).join('').trim();
}

/** reglas: lo que las reglas del generador le piden a esta IA; solo se manda en propuestas nuevas. gasto(json): para medir. */
export async function textosPropuestas(brief, mat, { mapa: mapaPedido = null, reglas = '', gasto = null } = {}) {
  const menu = brief.negocio?.arquetipo === 'restaurante';
  // Etapa 2: con mapa nuevo, un texto por cada letra que puede salir de la lista del giro (cada opción usa el de su índice).
  const mapa = mapaPedido ? resolverMapa(brief, mapaPedido) : null;
  const conLista = mapa && !esLegado(mapa) && (!esDireccionRef(brief.marca?.direccion_ref) || suspendidas().some((l) => 'ABCDEF'.includes(l)));
  const cat = catalogoFotos(mat);
  const ubic = ubicacionDelBrief(brief);
  // Un salón (28-dic-2026): sus letras llegan al índice 68, y 69 textos no caben en la respuesta. Se piden 12 y se reparten por letra.
  const salon = !menu && conLista && mapa.variante === 'belleza';
  const enfoques = salon ? `el servicio más fuerte, el trato, cómo es venir, ${ubic ? 'la zona, ' : ''}la variedad de servicios, agendar una cita, llegar con dudas o con fotos de lo que le gusta; nunca un resultado en el cabello, la piel o las uñas, ni la edad o el aspecto de nadie`
    : menu ? `producto, antojo, pedir para llevar (sin prometer tiempos de espera), ${ubic ? 'ubicación, ' : ''}variedad del menú, experiencia`
    : `el resultado que se lleva el cliente, la especialidad más fuerte, la experiencia/años, ${ubic ? 'la zona, ' : ''}la variedad de servicios o paquetes, el trato personal`;
  const reglaUbic = ubic
    ? `Ubicación: la ÚNICA es "${ubic}". No agregues colonias, barrios, calles, plazas, parques, estaciones de metro ni lugares cercanos que no estén ahí.`
    : 'Ubicación: el brief no la trae. No menciones ciudad, colonia, barrio, zona, calle ni lugares cercanos en ningún texto (ni en "info").';
  const nVar = menu ? 6 : salon ? 12 : conLista ? Math.max(6, ...[...mapa.lista, 'E', 'F', 'A', 'B', 'C', 'D'].map((l) => (porLetra(l)?.indice ?? -1) + 1)) : conOpcionM() ? 13 : conOpcionL() ? 12 : conOpcionK() ? 11 : conOpcionJ() ? 10 : conOpcionI() ? 9 : conOpcionH() ? 8 : conOpcionG() ? 7 : 6; // G (collage), H (recorrido con índice) I (historia con scroll), J (narrativa) K (movimiento) y M (guía) solo en la plantilla general
  const sinDescripcion = menu ? [] : (brief.oferta?.items || []).filter((x) => x && typeof x === 'object' && x.nombre && !x.ejemplo && !String(x.descripcion_corta || '').trim()).map((x) => x.nombre).slice(0, 12);
  const pideSobre = salon ? 'qué hacen, dónde y cómo es venir, solo con lo que dice el brief, 2 o 3 frases, ≤ 280 caracteres; nunca digas cómo o para qué nació, ni lo que no tiene, no se sabe o falta' : 'la historia real del brief, pulida, ≤ 380 caracteres, sin agregar datos';
  const prompt = `Escribe los textos de ${nVar} propuestas de página de inicio para este negocio mexicano (giro: ${brief.negocio?.giro_texto || brief.negocio?.arquetipo || ''}). Español de México, trato "${brief?.marca?.tono_textos === 'usted' ? 'usted' : 'tú'}", ${brief.negocio?.tamano === 'solo_tu' ? 'en primera persona del singular (es una sola persona), ' : ''}sin emojis, sin frases genéricas de IA, sin inventar datos (nada de años, clientes, premios ni promociones que no estén abajo). ${esVegano(brief) ? 'Es un negocio vegano o vegetariano: nunca menciones carne, pollo, res, cerdo, pescado ni mariscos. ' : ''}${reglaUbic} Cada titular con un enfoque distinto (${enfoques}).
Además, "diapositivas": los textos que van encima de las fotos 2 a 5 del slider de la portada (la foto 1 usa el titular de cada propuesta). En este orden y solo si el brief trae el dato real: diferenciador (oferta.diferenciador: lo que lo distingue de la competencia o su ventaja injusta), oferta (servicio o producto estrella, o la promoción vigente), prueba (cifra, años, certificación o reseña real del brief), vision (su historia o visión). Si un dato no está en el brief, omite esa diapositiva; nunca inventes. Cada una: una sola idea, beneficio antes que característica, titular de 3 a 8 palabras.
Fotos del cliente (cada una con su descripción hecha por IA): ${JSON.stringify(cat.map(({ id, descripcion, tipo }) => ({ id, descripcion, tipo })))}
Regla de fotos: en cada variante y en cada diapositiva pon "foto" con el id de la foto que muestra EXACTAMENTE lo que dice ese texto. Si el texto habla de un producto o servicio (p. ej. smash cake, newborn, maternidad, un platillo), la foto debe ser de ese mismo producto o servicio; nunca la de otro. Si el texto es general (años, visión, trato, zona), elige una foto general que no muestre un producto distinto al que mencionan otros textos. Si ninguna foto corresponde, deja "foto":"". Procura que las ${nVar} variantes abran con fotos distintas cuando el texto lo permita.
Brief: ${JSON.stringify({ negocio: brief.negocio, oferta: brief.oferta, cliente_ideal: brief.cliente_ideal, confianza: { historia_corta: brief.confianza?.historia_corta, cifras: brief.confianza?.cifras }, marca: { personalidad: brief.marca?.personalidad, evitar: brief.marca?.evitar, comentarios_del_cliente: brief.marca?.referencias_que_gusta }, zona: brief.zona, contacto: { ubicacion: ubic || null, horarios: brief.contacto?.horarios } })}
${menu ? `Menú real (resumen): ${JSON.stringify((mat.menu_texto || []).map((s) => ({ seccion: s.seccion, items: (s.items || []).slice(0, 6).map((i) => `${i.nombre} ${i.precio || ''}`) })))}` : ''}
${sinDescripcion.length ? `Además, "descripciones": una línea (≤ 90 caracteres) para cada uno de estos servicios que el cliente nombró sin describir: ${JSON.stringify(sinDescripcion)}. Di qué recibe el cliente con ese servicio, con lo que se sabe del negocio; sin cifras, promesas ni datos inventados. Usa el nombre EXACTO como llave.` : ''}${reglas}
Responde SOLO JSON: {${sinDescripcion.length ? '"descripciones":{"nombre exacto del servicio":"≤ 90 caracteres"},' : ''}"variantes":[{"titular":"≤ 55 caracteres","subtitulo":"≤ 120 caracteres","cta":"≤ 22 caracteres, abre WhatsApp","foto":"F#"} ×${nVar}],"info":["3 datos cortos y reales del brief (≤ 30 caracteres) p. ej. modalidad, entrega${ubic ? ', zona' : ''}"],"diapositivas":[{"tipo":"diferenciador|oferta|prueba|vision","titular":"3 a 8 palabras, ≤ 50 caracteres","apoyo":"≤ 90 caracteres o vacío","cta":"≤ 22 caracteres o vacío","foto":"F#"}],"destacados":"título ≤ 22","categorias":"título ≤ 22","visita":"título ≤ 22"${menu ? '' : ',"secciones":{"trabajo":"≤ 22","servicios":"≤ 22","sobre":"≤ 22","resenas":"≤ 30","faq":"≤ 24","contacto":"≤ 22","galeria":"≤ 22"},"sobre":"' + pideSobre + '"'}}`;
  // JSON mal formado (23-nov-2026, Intiviso Lab: una comilla sin escapar tumbó las opciones y Ari siguió sin mandarlas):
  // se reintenta hasta 2 veces más, con más espacio y pidiendo JSON válido.
  let d = null; let ultimoError = null;
  for (let intento = 0; intento < 3 && !d; intento++) {
    const nota = intento ? '\nIMPORTANTE: tu respuesta anterior no era JSON válido. Responde SOLO el objeto JSON, sin texto antes ni después; dentro de los textos usa comillas angulares « » en lugar de comillas dobles.' : '';
    const res = await fetch(`${config.anthropicBaseUrl}/v1/messages`, {
      method: 'POST', headers: { 'x-api-key': config.anthropicApiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: config.generadorModel || config.anthropicModel, max_tokens: intento ? 7000 : 5500, messages: [{ role: 'user', content: prompt + nota }] }),
      signal: AbortSignal.timeout(120000),
    });
    const j = await res.json();
    anotarIA(j, config.anthropicModel);
    if (res.ok) gasto?.(j);
    if (!res.ok) throw new Error(`Claude: ${j?.error?.message || res.status}`);
    const t = (j.content || []).filter((x) => x.type === 'text').map((x) => x.text).join('');
    try { d = parsearJSONTextos(t); } catch (err) { ultimoError = err; console.error('[textosPropuestas] JSON inválido, intento', intento + 1, err.message); }
  }
  if (!d) throw ultimoError || new Error('textosPropuestas: sin JSON');
  const limpio = (s) => String(s || '').replace(/\p{Extended_Pictographic}/gu, '').replace(/\s*→\s*/g, ' ').trim();
  const urlDe = (id) => cat.find((f) => f.id === String(id || '').trim())?.url || null;
  // Tiempos de espera que el negocio no dio ("recoge en menos de 15 minutos") se quitan (16-dic-2026, Mare Que Burger).
  // Sin los textos que ya generamos antes (brief.marca.propuestas): si no, una frase inventada en una ronda pasada
  // contaba como dato del negocio en la siguiente (23-dic-2026, Osteria Piccoli: "Pasta hecha a mano").
  const fuenteDatos = JSON.stringify({ brief: { ...brief, marca: { ...(brief.marca || {}), propuestas: undefined } }, menu: mat.menu_texto || [] });
  const veg = esVegano(brief);
  const sinProm = (x, modo) => { const t = sinPromesasInventadas(limpio(x), fuenteDatos, { modo }); return veg ? (modo === 'frase' ? (hablaDeCarne(t) ? '' : t) : sinCarne(t)) : t; };
  d.variantes = (d.variantes || []).map((v) => ({ titular: sinProm(v.titular, 'frase'), subtitulo: sinProm(v.subtitulo), cta: sinProm(v.cta, 'frase'), foto_url: urlDe(v.foto) })).filter((v, i, a) => v.titular || a.every((x) => !x.titular));
  if (salon) d.variantes = porLetraDeLaLista(d.variantes, mapa.lista);
  d.diapositivas = (Array.isArray(d.diapositivas) ? d.diapositivas : []).map((x) => ({ tipo: limpio(x?.tipo), titular: sinProm(x?.titular, 'frase'), apoyo: sinProm(x?.apoyo), cta: sinProm(x?.cta, 'frase'), foto_url: urlDe(x?.foto) })).filter((x) => x.titular && x.titular.length <= 60).slice(0, 4);
  if (d.sobre) d.sobre = sinProm(d.sobre);
  if (d.sobre && salon) d.sobre = sinAusencias(d.sobre, brief.confianza?.historia_corta);
  // Marca de las propuestas nuevas: cada foto va al lugar de lo que muestra (kit/acomodo_fotos.js). Se guarda con los
  // textos, así el sitio que salga de esta propuesta se vuelve a armar igual; los ya hechos no la traen y no cambian.
  d.acomodo = 1;
  // Títulos de sección cortos (23-dic-2026, Osteria Piccoli, Cantina: "Pasta hecha a mano" salía como título de la
  // sección de destacados): pasan por el mismo filtro; si quedan vacíos, cada plantilla pone su título de siempre.
  for (const k of ['destacados', 'categorias', 'visita']) if (typeof d[k] === 'string') { const t = sinProm(d[k], 'frase'); if (t) d[k] = t; else delete d[k]; }
  if (d.secciones && typeof d.secciones === 'object') for (const [k, v] of Object.entries(d.secciones)) { const t = typeof v === 'string' ? sinProm(v, 'frase') : ''; if (t) d.secciones[k] = t; else delete d.secciones[k]; }
  if (Array.isArray(d.info)) d.info = d.info.map((x) => sinProm(x, 'frase')).filter(Boolean);
  // Red de seguridad: sin ubicación en el brief, ningún dato corto puede nombrar un lugar (el modelo a veces la inventa).
  if (!ubic && Array.isArray(d.info)) d.info = d.info.map(limpio).filter((x) => x && !MENCIONA_LUGAR.test(x));
  if (d.descripciones && typeof d.descripciones === 'object') d.descripciones = Object.fromEntries(Object.entries(d.descripciones).filter(([k, v]) => sinDescripcion.includes(k) && typeof v === 'string' && v.trim()).map(([k, v]) => [k, limpio(v)])); else delete d.descripciones;
  // Con mapa nuevo los nombres de las secciones son los del giro; en textos.secciones solo quedan los que pida el cliente.
  if (mapa && !esLegado(mapa)) delete d.secciones;
  return d;
}
