// Comprobación de los cambios que el cliente pide por chat a su página en vivo (19-dic-2026).
// Caso La Trankera: pidió 4 veces el logo más grande y Ari contestó "Ya quedó ✅" las 4; el CSS apuntaba a
// "#inicio .bi-cab .bi-marca img" pero la cabecera no está dentro de #inicio, así que no le aplicaba a nada.
// Desde el 4-dic la revisión con capturas estaba apagada (`revisar = false`) porque deshacía cambios válidos.
// Ahora: después de cada cambio se mide y se captura la página (computadora y celular) con el servicio render y:
//   - reglas CSS nuevas que no le aplican a nada → el editor lo corrige (con la pista de dónde está el elemento);
//   - pidió otro tamaño y nada cambió de tamaño → el editor lo corrige;
//   - la IA compara antes/después con lo pedido.
// Si en el último intento sigue sin cumplir, el cambio NO se deshace: Ari le dice al cliente qué no quedó y se avisa al equipo.
// Ari solo dice "Ya quedó" / "lo revisé" cuando de verdad se revisó con capturas.
// Este módulo no importa nada: las funciones puras se prueban en test/verificacion_cambios.test.mjs.

export const ANCHOS = [1366, 390];
export const nombreAncho = (a) => (a <= 500 ? 'celular' : 'computadora');

/** ¿El pedido es de tamaño (más grande, más chico, al doble, 40%…)? */
export function pideTamano(texto) {
  return /(\bm[aá]s\s+(grande|chic[oa]|peque[ñn][oa]|ancho|alto|angosto|delgado)|\bagr[aá]nd|\bachic|\b(reduc|aument)\w*\s+(el |la |los |las )?(tama[ñn]o|logo|letra|foto|imagen|t[ií]tulo|texto)|\bal (doble|triple)\b|\ba la mitad\b|\bel (doble|triple) de grande|\btama[ñn]o\b(?!\s+(carta|oficio))|\d+\s*(%|por\s*ciento)\s+m[aá]s|\d+\s*px)/i.test(String(texto || ''));
}

/**
 * Pidió cambiar un tamaño y ninguno de los elementos medidos cambió de tamaño en ningún ancho.
 * @param {string} pedido texto del pedido
 * @param {Object<number, Object<string, {existe:boolean, ancho?:number, alto?:number}>>} antes cajas por ancho
 * @param {Object<number, Object<string, {existe:boolean, ancho?:number, alto?:number}>>} despues cajas por ancho
 * @returns {string[]} problemas (vacío si cambió algo o no aplica)
 */
export function tamanoSinCambio(pedido, antes = {}, despues = {}) {
  if (!pideTamano(pedido)) return [];
  const iguales = [];
  let medidos = 0;
  for (const ancho of Object.keys(despues)) {
    for (const [sel, d] of Object.entries(despues[ancho] || {})) {
      const a = antes?.[ancho]?.[sel];
      if (!d?.existe || !a?.existe) continue;
      medidos++;
      if (a.ancho !== d.ancho || a.alto !== d.alto) return [];
      iguales.push(`${sel} sigue en ${d.ancho}×${d.alto} px en ${nombreAncho(Number(ancho))}`);
    }
  }
  if (!medidos) return [];
  return [`Pidió cambiar el tamaño y no cambió nada: ${[...new Set(iguales)].join('; ')}. Revisa qué regla del tema le gana a la tuya (especificidad, height fijo, max-height, el alto de su contenedor) y usa el selector real del elemento en HTML ACTUAL.`];
}

/** Reglas CSS nuevas que no le aplican a ningún elemento → instrucciones para el editor. */
export function problemasHuerfanas(huerfanas = []) {
  const vistas = new Set();
  const out = [];
  for (const h of huerfanas) {
    if (!h?.selector || vistas.has(h.selector)) continue;
    vistas.add(h.selector);
    out.push(`La regla "${h.selector}" no le aplica a ningún elemento de la página, así que el cambio no se ve.${h.pista ? ` ${h.pista}.` : ''} Usa el selector real copiado de HTML ACTUAL.`);
  }
  return out;
}

/** Medidas antes → después en texto, para la revisión con IA y para el registro. */
export function textoMedidas(antes = {}, despues = {}) {
  const lineas = [];
  for (const ancho of Object.keys(despues)) {
    for (const [sel, d] of Object.entries(despues[ancho] || {})) {
      const a = antes?.[ancho]?.[sel];
      const f = (x) => (x === undefined ? 'sin medir' : x?.existe ? `${x.ancho}×${x.alto} px${x.visible === false ? ' (oculto)' : ''}` : 'no existe');
      lineas.push(`${sel} · ${nombreAncho(Number(ancho))}: antes ${f(a)} → después ${f(d)}`);
    }
  }
  return lineas.join('\n');
}

const AFIRMA_REVISION = /(revis|comprob|verific|confirm|chec)\w*[^.!?\n]{0,60}(visual|captur|pantall|celular|computadora|que (se )?(vea|aplique|quede))|visualmente/i;
/** ¿El texto dice que se revisó/comprobó el resultado? */
export const afirmaRevision = (t) => AFIRMA_REVISION.test(String(t || ''));

/** Quita del resumen del editor las frases que afirman una revisión (solo el sistema puede decirlo, y solo si la hizo). */
export function sinAfirmarRevision(texto) {
  const t = String(texto || '');
  // Partes de la frase unidas con ", " o " y " que hablan de revisar: se quitan; si toda la frase lo es, se quita la frase.
  const frases = t.split(/(?<=[.!?])\s+/);
  const quedan = frases.map((f) => {
    if (!afirmaRevision(f)) return f;
    const sin = f.replace(/,?\s*(y\s+)?(lo\s+|la\s+)?(revis|comprob|verific|confirm|chec)\w*[^.!?]*/i, '').trim();
    if (!sin || afirmaRevision(sin) || sin.replace(/[.!?,]/g, '').trim().split(/\s+/).length < 3) return '';
    return /[.!?]$/.test(sin) ? sin : `${sin}.`;
  }).filter(Boolean);
  return quedan.join(' ').trim();
}

/**
 * Problemas en palabras del cliente (sin selectores ni términos técnicos).
 * @param {{problemas?: string[], huerfanas?: any[], tamano?: string[]}} v
 */
export function problemasParaCliente(v = {}) {
  const out = [];
  if (v.tamano?.length) out.push('el tamaño no cambió');
  else if (v.huerfanas?.length) out.push('el ajuste no se aplicó en la parte que pediste');
  // Lo que traiga selectores, medidas en px o código se queda para el equipo; al cliente, solo palabras sencillas.
  for (const p of v.problemas || []) if (p && !/[#{}<>]|\.[a-z][\w-]|\d\s*px\b/i.test(p) && !hablaDeLaRevision(p)) out.push(p.replace(/\.$/, ''));
  return [...new Set(out)].slice(0, 3);
}

/**
 * Mensaje de Ari después de aplicar un cambio. Solo dice "Ya quedó" si la revisión con capturas pasó.
 * @param {{resumen?: string, url: string, vista?: {ok:boolean, revisada?:boolean}|null, pendientesVista?: string[], extra?: string, cierre?: string, encabezado?: string}} o
 */
export function mensajeConfirmacion({ resumen = '', url, vista = null, pendientesVista = [], extra = '', cierre = '¿Hay algo más que quieras ajustar?', encabezado = '' }) {
  const r = sinAfirmarRevision(resumen);
  const cab = encabezado ? `${encabezado}\n` : '';
  if (pendientesVista.length) {
    return `${cab}Todavía no quedó como lo pediste: ${pendientesVista.join('; ')} 😔\nLo revisé en computadora y en celular, y ya le avisé al equipo para terminarlo. Así se ve ahora:\n${url}${extra}`;
  }
  if (vista?.ok && vista.revisada) return `${cab}${r ? `${r}\n` : ''}Ya quedó ✅ Lo revisé en computadora y en celular. Recarga para verlo:\n${url}${extra}\n${cierre}`;
  return `${cab}${r ? `${r}\n` : 'Listo, hice el cambio.\n'}Recarga tu página para verlo:\n${url}${extra}\nSi algo no se ve como querías, dime qué parte y lo ajusto. ${cierre}`;
}

/** Selectores para medir/capturar: los que dio el editor (válidos), máximo 3. */
export function selectoresVerificar(verificar = []) {
  return [...new Set((verificar || []).map((x) => String(x || '').trim()).filter((x) => /^[#.a-z\[][\w\s#.>:()\-\[\]="'*~+^$|,]{0,100}$/i.test(x)))].slice(0, 3);
}

/* ---------------- 30-dic-2026, caso Tacuara: revisar la parte que cambió, no solo la primera pantalla ---------------- */

// Sección de los datos → id de esa sección en la página.
const ID_DE_SECCION = { testimonios: ['resenas'], oferta: ['servicios'], historia: ['sobre'], faq: ['faq'], contacto: ['contacto'], promociones: ['promociones'], promocion: ['promocion'], menu: ['menu', 'pedido'], trabajo: ['trabajo'], galeria: ['galeria'], titulos: [], pies: [] };

/** Ids de las secciones de la página, en orden. */
export const idsDePagina = (html) => [...String(html || '').matchAll(/<section\b[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);

/** Trozo de HTML de cada sección de la página: {id: html}. */
export function seccionesDeHtml(html) {
  const t = String(html || ''), out = {};
  const marcas = [...t.matchAll(/<section\b[^>]*\sid="([^"]+)"/g)];
  marcas.forEach((m, i) => { out[m[1]] = t.slice(m.index, marcas[i + 1]?.index ?? t.length).replace(/<script[\s\S]*?<\/script>/g, ''); });
  return out;
}

/**
 * Qué secciones capturar para revisar un cambio, aunque el editor no lo diga o diga un selector que no existe:
 * primero lo que indicó, luego las secciones cuyo HTML sí cambió y las de los datos que tocó.
 */
export function selectoresDelCambio({ verificar = [], secciones = [], htmlAntes = '', htmlDespues = '', max = 4 }) {
  const a = seccionesDeHtml(htmlAntes), d = seccionesDeHtml(htmlDespues);
  const hay = new Set([...Object.keys(a), ...Object.keys(d)]);
  const existe = (sel) => { const m = String(sel).match(/^#([\w-]+)/); return !m || hay.has(m[1]) || htmlDespues.includes(`id="${m[1]}"`) || htmlAntes.includes(`id="${m[1]}"`); };
  const cambiaron = [...hay].filter((id) => a[id] !== d[id]);
  const deDatos = secciones.flatMap((s) => ID_DE_SECCION[s] || [s]).filter((id) => hay.has(id));
  return [...new Set([...selectoresVerificar(verificar).filter(existe), ...[...cambiaron, ...deDatos].map((id) => `#${id}`)])].slice(0, max);
}

const visibles = (html) => String(html || '').replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, ' ');
const textos = (html) => visibles(html).replace(/<[^>]+>/g, '\n').split('\n').map((x) => x.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()).filter((x) => x.length > 1);
const deFotos = (html) => [...visibles(html).matchAll(/<img\b[^>]*>/g)].map((m) => `foto ${(m[0].match(/\ssrc="([^"?]*)/) || [])[1]?.split('/').pop() || '?'} · descripción: "${(m[0].match(/\salt="([^"]*)"/) || [])[1] || ''}"`);
const cuentas = (l) => l.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map());
const resta = (l, otra) => { const c = cuentas(otra); return l.filter((x) => { const n = c.get(x) || 0; if (n) { c.set(x, n - 1); return false; } return true; }); };

/** Textos, fotos y descripciones de fotos que entraron y salieron: lo que cambió y no se nota en una captura. */
export function diferenciasDePagina(htmlAntes, htmlDespues, { max = 60 } = {}) {
  const lineas = [];
  for (const [f, nombre] of [[textos, 'texto'], [deFotos, 'foto']]) {
    const a = f(htmlAntes), d = f(htmlDespues);
    for (const x of resta(a, d)) lineas.push(`- ya no está (${nombre}): ${x.slice(0, 200)}`);
    for (const x of resta(d, a)) lineas.push(`+ ahora está (${nombre}): ${x.slice(0, 200)}`);
  }
  return lineas.length > max ? [...lineas.slice(0, max), `… y ${lineas.length - max} diferencias más`] : lineas;
}

const HABLA_DE_CAPTURAS = /captur|primera pantalla|screenshot|selector/i, ANTES_DESPUES = /\bDESPU[EÉ]S\b|\bANTES\b/;
/** ¿El texto habla de cómo se revisa y no de la página? Eso no se le dice al cliente. */
export const hablaDeLaRevision = (t) => HABLA_DE_CAPTURAS.test(String(t || '')) || ANTES_DESPUES.test(String(t || ''));

const nombreLetra = (f) => String(f || '').replace(/["']/g, '').trim().toLowerCase();
/**
 * ¿La página usa de verdad la letra elegida? Con lo que midió el navegador (render /v1/verificar → letras).
 * @param {{titulos?: Array<{letra:string, cargada:boolean, n:number, ejemplo?:string}>, textos?: Array}|null} letras
 * @returns {{ok: boolean, medida: boolean, problemas: string[]}} medida=false: no se pudo medir (no se afirma nada)
 */
export function comprobarLetra(letras, { titulos, cuerpo, parte = null, familia = null } = {}) {
  if (parte) {
    // Solo la parte que se cambió: el menú, los botones, los títulos o los textos.
    const lista = letras?.[parte] || [], nombre = { menu: 'el menú', botones: 'los botones', titulos: 'los títulos', textos: 'los textos' }[parte];
    if (!lista.length) return { ok: false, medida: false, problemas: [] };
    const suyos = lista.filter((x) => nombreLetra(x.letra) === nombreLetra(familia)), n = (l) => l.reduce((t, x) => t + x.n, 0);
    const problemas = !suyos.length ? [`${nombre} ${parte === 'menu' ? 'sigue' : 'siguen'} en ${lista[0].letra || 'otra letra'}`]
      : n(suyos) / n(lista) < 0.6 ? [`una parte de ${nombre} sigue en ${lista.find((x) => !suyos.includes(x)).letra}`]
        : !suyos.some((x) => x.cargada) ? [`la letra ${familia} de ${nombre} no terminó de cargar`] : [];
    return { ok: !problemas.length, medida: true, problemas };
  }
  if (!letras?.titulos?.length && !letras?.textos?.length) return { ok: false, medida: false, problemas: [] };
  const problemas = [];
  const es = (x, f) => nombreLetra(x.letra) === nombreLetra(f), cuantas = (l) => l.reduce((n, x) => n + x.n, 0);
  for (const [lista, quiere, que] of [[letras.titulos || [], titulos, 'los títulos'], [letras.textos || [], cuerpo, 'los textos']]) {
    const total = cuantas(lista);
    if (!total) continue;
    const suyos = lista.filter((x) => es(x, quiere));
    // Hay diseños que escriben alguna frase con la letra de los títulos a propósito: en los textos no cuenta como falla.
    const ajenas = lista.filter((x) => !es(x, quiere) && !(quiere === cuerpo && es(x, titulos))).sort((a, b) => b.n - a.n);
    if (ajenas.length && !suyos.length) problemas.push(`${que} siguen en ${ajenas[0].letra || 'otra letra'}`);
    else if (cuantas(ajenas) / total > 0.4) problemas.push(`parte de ${que} sigue en ${ajenas[0].letra}${ajenas[0].ejemplo ? ` (por ejemplo «${ajenas[0].ejemplo}»)` : ''}`);
    else if (suyos.length && !suyos.some((x) => x.cargada)) problemas.push(`la letra ${quiere} de ${que} no terminó de cargar`);
  }
  return { ok: !problemas.length, medida: true, problemas };
}
