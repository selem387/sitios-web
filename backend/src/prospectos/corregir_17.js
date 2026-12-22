// 22-dic-2026 (Sebastián: "si" a corregir las 17 propuestas que siguen sin aparecer). Se rehacen en su misma liga con los
// diseños ya corregidos y solo con material que sirve: sin logos que no son del negocio (una foto de personas, un collage,
// otro nombre) y sin fotos con fecha, texto, teléfonos o marcos encima. No se borra ni se apaga ningún material: solo se
// deja fuera de esta vuelta. Quedan escondidas al negocio (su revisión guardada no cambia) hasta abrirlas una por una; las
// que se ven bien se listan en BUENAS. No le escribe a nadie.
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';
import { soloBuenas } from './resenas_malas.js';
import { enNuestraVoz, sinEmojis } from '../generador/kit/voz.js';

export const LAS_17 = [
  ['62zsfr', 5, 'CE'], ['62zsfr', 6, 'P'], ['dz35xs', 5, 'CE'], ['76e6s9', 6, 'CE'], ['t5cwj3', 5, 'CG'],
  ['pkmbak', 6, 'CE'], ['pkmbak', 7, 'CF'], ['pkmbak', 8, 'CG'], ['6yg3pc', 5, 'CE'], ['6yg3pc', 6, 'P'],
  ['3h32t7', 5, 'CE'], ['3h32t7', 6, 'CF'], ['6354qd', 5, 'CE'], ['2ww53h', 6, 'CF'], ['bn58uy', 6, 'CF'],
  ['zewrfc', 6, 'AG'], ['2uub36', 5, 'Z'],
].map(([folio, numero, letra]) => ({ folio, numero, letra }));

// Tercera vuelta, solo las que al abrirlas todavía traían algo: foto con franja negra, nombres de foto en la carta, índice chueco.
export const OTRA_VEZ = LAS_17.filter((x) => ['dz35xs 5', '76e6s9 6', '2ww53h 6', 't5cwj3 5', 'pkmbak 8', '62zsfr 6', '6yg3pc 6', '6354qd 5', '2uub36 5', 'bn58uy 6', 'zewrfc 6'].includes(`${x.folio} ${x.numero}`));

// Cuarta vuelta: la tercera le quitó fotos buenas a Barbacoa por tomarlas como sobras; en las P faltaba el correo entero y sobraban rellenos.
export const CUARTA = LAS_17.filter((x) => ['76e6s9 6', '62zsfr 6', '6yg3pc 6', 'zewrfc 6', 'bn58uy 6', '2uub36 5'].includes(`${x.folio} ${x.numero}`));

// Quinta vuelta: Villa Italia enseñaba una mesa usada con vasos vacíos; en Taco árabe el WhatsApp de una foto decía "el plato platillo de…".
export const QUINTA = LAS_17.filter((x) => ['bn58uy', '2uub36'].includes(x.folio));

const MINIMO_FOTOS = 4;
const FOTOS_DE_SOBRA = 8; // con estas o más fotos buenas, las de sobras ya no hacen falta
const LARGO_RESENA = 300;

/** Reseña larga: solo sus primeras frases enteras, con "…" al final. Las cortas quedan igual. */
export function resenaCorta(texto, max = LARGO_RESENA) {
  const t = sinEmojis(texto);
  if (t.length <= max) return t;
  const frases = t.match(/[^.!?…]+[.!?…]+["”)]*\s*/g) || [];
  let out = '';
  for (const f of frases) { if ((out + f).trim().length > max) break; out += f; }
  if (out.trim().length < 60) out = t.slice(0, max).replace(/\s+\S*$/, '');
  return `${out.trim().replace(/[,;:]$/, '')} …`;
}

const LOGO = (n) => `Negocio: "${n}". ¿Esta imagen es el logotipo de ESTE negocio (letras, símbolo o emblema diseñado) y serviría sola en el encabezado de su página web? NO sirve: una foto de personas, de comida o de un lugar; un collage; un anuncio; un logotipo con otro nombre que no corresponde a este negocio. SÍ sirve si el logotipo dice el nombre abreviado, sin la sucursal, la calle o la ciudad, o con una palabra más.`;
const FOTO = (n) => `Foto de "${n}" para su página web. Marca solo lo que de verdad se ve:
- texto_encima: trae letras, fecha u hora, teléfono, precio, marca de agua, logotipo o adornos AGREGADOS encima de la foto. No cuenta lo que está en la escena real: el nombre en la fachada, un mantel, un vaso, una servilleta o un uniforme.
- collage_o_anuncio: es un collage, una captura de pantalla, un anuncio o un menú.
- cartel: lo principal de la foto es un cartel, letrero o cuadro con datos o letras (no una fachada).
- borrosa: está movida, pixelada (cuadro de un video) o tan desenfocada que no se distingue.
- ajena: no muestra su comida, sus bebidas, su local ni a su gente atendiendo o a clientes comiendo (por ejemplo un grupo posando con motos, un objeto suelto o un empaque sin chiste).
- restos: plato ya comido en buena parte o revuelto, con sobras; o una mesa usada, con vasos vacíos o a medias, migas o manchas y sin un platillo a la vista. No cuenta un platillo recién servido, un taco en la mano ni una mesa con comida.
- calidad: de 1 a 10 qué tan antojable y profesional se ve en su página.`;
const DEFECTOS = { texto_encima: 'texto encima', collage_o_anuncio: 'collage o anuncio', cartel: 'es un cartel', borrosa: 'borrosa', ajena: 'no es de su comida ni de su local' };

/** ¿Trae una franja negra lisa arriba, abajo o a un lado (captura de historia mal recortada)? 22-dic-2026, Biggy Burguer. */
export async function franjaNegra(buffer) {
  const sharp = (await import('sharp')).default;
  const L = 50;
  const px = await sharp(buffer).flatten({ background: '#ffffff' }).greyscale().resize(L, L, { fit: 'fill' }).raw().toBuffer();
  const negra = (f) => { for (let i = 0; i < L; i++) if (f(i) > 10) return false; return true; };
  const cuenta = (g) => { let n = 0; while (n < L && negra((i) => g(n, i))) n++; return n; };
  return Math.max(cuenta((n, i) => px[n * L + i]), cuenta((n, i) => px[(L - 1 - n) * L + i]), cuenta((n, i) => px[i * L + n]), cuenta((n, i) => px[i * L + L - 1 - n])) >= 5;
}

/** ¿Sirve la imagen? → { sirve, calidad, motivo }. Si la IA no contesta, la foto se queda y el logo no se usa. */
export async function mirar(clase, url, negocio, { pedir = null } = {}) {
  try {
    const f = pedir || (await import('../entrevista/claude.js')).pedirJSON;
    const bool = { type: 'boolean' };
    const preguntar = () => f({
      system: 'Escoges qué imágenes de un negocio se usan en su página web. Contestas solo por lo que se ve.',
      contenido: [{ type: 'image', source: { type: 'url', url } }, { type: 'text', text: (clase === 'logo' ? LOGO : FOTO)(negocio) }],
      schema: clase === 'logo'
        ? { type: 'object', properties: { motivo: { type: 'string', description: 'en pocas palabras' }, sirve: bool }, required: ['motivo', 'sirve'] }
        : { type: 'object', properties: { ...Object.fromEntries(Object.keys(DEFECTOS).map((k) => [k, bool])), restos: bool, calidad: { type: 'integer' } }, required: [...Object.keys(DEFECTOS), 'calidad'] },
      max_tokens: 300, timeoutMs: 60000,
    });
    const contesto = (x) => typeof (x?.data || x)?.[clase === 'logo' ? 'sirve' : 'texto_encima'] === 'boolean';
    let r = await preguntar().catch(() => null);
    if (!contesto(r)) r = await preguntar(); // una vez más antes de darlo por no visto
    const d = r?.data || r;
    if (clase === 'logo') {
      if (typeof d?.sirve !== 'boolean') throw new Error('sin respuesta');
      return { sirve: d.sirve, calidad: 5, motivo: String(d.motivo || '').slice(0, 120) };
    }
    if (typeof d?.texto_encima !== 'boolean') throw new Error('sin respuesta');
    const malos = Object.keys(DEFECTOS).filter((k) => d[k] === true).map((k) => DEFECTOS[k]);
    const calidad = Number(d.calidad) || 5;
    if (!pedir && await fetch(url, { signal: AbortSignal.timeout(20000) }).then(async (x) => franjaNegra(Buffer.from(await x.arrayBuffer()))).catch(() => false)) malos.push('franja negra');
    if (!malos.length && calidad < 5) malos.push(`se ve mal (${calidad} de 10)`);
    // Con sobras se queda, pero al final: nunca en la portada si hay otra.
    return { sirve: !malos.length, calidad: d.restos === true ? Math.min(calidad, 4) : calidad, motivo: malos.join(', '), ...(d.restos === true ? { restos: true } : {}) };
  } catch (err) { return { sirve: clase === 'foto', calidad: 5, motivo: `no se pudo mirar: ${err.message}`.slice(0, 120) }; }
}

const esImagen = (a) => /\.(jpe?g|png|webp|heic)(\?|$)/i.test(a.url) || /^image\//.test(a.mime || '');

/**
 * Material del negocio sin lo que no sirve. Las fotos que no sirven se dejan fuera, pero nunca quedan menos de
 * MINIMO_FOTOS si las había: regresan las de mejor calidad. El logo que puso la operadora no se toca.
 * → { mat, fuera:[{clave, motivo}] }
 */
export async function materialQueSirve(n, e, { procesar, assetsDe, ver = mirar } = {}) {
  const P = procesar || (await import('../generador/materiales.js')).procesarMateriales;
  const listar = assetsDe || edb.assetsDe;
  await P(e.id, e.brief, { aceptarLoQueHay: true }); // deja analizado todo lo que tiene
  const usables = (await listar(e.id)).filter((a) => a.usar !== false);
  const imagenes = usables.filter(esImagen).slice(0, 60);
  const url = (a) => a.analisis?.contenido?.url || a.url;
  const malas = [], fuera = [], sobras = [], notas = new Map();
  const revisar = async (a) => {
    const tipo = a.analisis?.tipo || a.tipo;
    if (tipo === 'logo') {
      if (a.origen === 'operadora') return;
      const v = await ver('logo', a.url, n.nombre);
      if (!v.sirve) fuera.push({ id: a.id, clave: a.clave, motivo: `logo: ${v.motivo}` });
    } else if (/^foto_|^otro$|^flyer$/.test(tipo || '')) {
      const v = await ver('foto', url(a), n.nombre);
      notas.set(url(a), v.calidad);
      if (!v.sirve) malas.push({ id: a.id, clave: a.clave, calidad: v.calidad, motivo: `foto: ${v.motivo}` });
      else if (v.restos) sobras.push({ id: a.id, clave: a.clave, calidad: v.calidad, motivo: 'foto: mesa usada o con sobras' });
    }
  };
  for (let i = 0; i < imagenes.length; i += 4) await Promise.all(imagenes.slice(i, i + 4).map(revisar));
  const fotos = imagenes.filter((a) => /^foto_/.test(a.analisis?.tipo || a.tipo || ''));
  const quedan = () => fotos.filter((a) => !malas.some((m) => m.id === a.id)).length;
  malas.sort((a, b) => a.calidad - b.calidad);
  while (malas.length && quedan() < Math.min(MINIMO_FOTOS, fotos.length)) {
    const k = malas.findLastIndex((m) => fotos.some((a) => a.id === m.id));
    if (k < 0) break;
    malas.splice(k, 1);
  }
  fuera.push(...malas);
  const limpias = fotos.filter((a) => ![...malas, ...sobras].some((m) => m.id === a.id)).length;
  if (limpias >= FOTOS_DE_SOBRA) fuera.push(...sobras); // si hay pocas, se quedan al final
  const ids = usables.filter((a) => !fuera.some((f) => f.id === a.id)).map((a) => a.id);
  const mat = await P(e.id, e.brief, { aceptarLoQueHay: true, solo: ids });
  mejorPrimero(mat, notas);
  // Platillos recortados de un menú: a veces traen letras y precios del menú (22-dic-2026, Korean Grill). También se miran.
  const recortes = (mat.fotos || []).filter((f) => f.recorte && f.url);
  const mal = new Set();
  for (let i = 0; i < recortes.length; i += 4) await Promise.all(recortes.slice(i, i + 4).map(async (f) => {
    const v = await ver('foto', typeof f.sin_fondo === 'string' ? f.sin_fondo : f.url, n.nombre);
    if (!v.sirve) { mal.add(f.url); fuera.push({ clave: `recorte ${f.nombre || f.alt || ''}`.trim(), motivo: `foto: ${v.motivo}` }); }
  }));
  if (mal.size) mat.fotos = mat.fotos.filter((f) => !mal.has(f.url));
  // Logo recortado de otra imagen (un menú, una fachada): también se mira.
  const origen = mat.logo && usables.find((a) => a.analisis?.logo?.url === mat.logo.url);
  if (mat.logo && (origen?.analisis?.tipo || origen?.tipo) !== 'logo' && origen?.origen !== 'operadora') {
    const v = await ver('logo', mat.logo.url, n.nombre);
    if (!v.sirve) { fuera.push({ clave: `recorte de ${origen?.clave || '?'}`, motivo: `logo: ${v.motivo}` }); mat.logo = null; }
  }
  return { mat, fuera };
}

/** Las fotos mejor calificadas van primero, y la mejor de tamaño suficiente a la portada (22-dic-2026, Villa Italia: abría con un cuadro de video pixelado). */
export function mejorPrimero(mat, notas) {
  const nota = (f) => notas.get(f?.url) ?? 5;
  for (const k of ['trabajos', 'local', 'equipo', 'fotos', 'otras']) if (Array.isArray(mat[k])) mat[k] = [...mat[k]].sort((a, b) => nota(b) - nota(a));
  const mejor = (mat.fotos || []).filter((f) => f.ancho >= 900 && !f.recorte && !f.sin_fondo).sort((a, b) => nota(b) - nota(a))[0];
  if (mejor && (!mat.hero || nota(mejor) > nota(mat.hero))) mat.hero = mejor;
  return mat;
}

/** Rehace las de un negocio, una tras otra. */
export async function corregirNegocio(n, lista, { rehacer, buenas = soloBuenas, material = materialQueSirve, obtener = edb.obtener, fresco = pdb.porId, hecha = async () => false, alTerminar = async () => {}, editada = async () => false, decir = console.log } = {}) {
  const R = rehacer || (await import('./rehacer_aprobadas.js')).rehacerLetra;
  const e0 = await obtener(n.entrevista_id);
  if (!e0?.brief) throw new Error('no se encontró su entrevista');
  const tes = e0.brief.confianza?.testimonios;
  const tesBuenas = Array.isArray(tes) && tes.length ? await buenas(tes) : tes;
  if (tes?.length !== tesBuenas?.length) decir(`${n.folio} ${n.nombre}: fuera ${tes.length - tesBuenas.length} de ${tes.length} reseñas por ser quejas`);
  const faq = Array.isArray(e0.brief.faq) ? { faq: e0.brief.faq.map((x) => (x?.respuesta ? { ...x, respuesta: enNuestraVoz(x.respuesta) } : x)) } : {};
  const e = Array.isArray(tes) ? { ...e0, brief: { ...e0.brief, ...faq, confianza: { ...e0.brief.confianza, testimonios: tesBuenas.map((x) => ({ ...x, texto: resenaCorta(x?.texto) })) } } } : e0;
  let m = null;
  for (const x of lista) {
    if (await hecha(x)) continue;
    const act = await fresco(n.id);
    if ((act?.opciones || [])[x.numero - 1]?.letra !== x.letra) { decir(`${x.folio} · ${x.numero}: ya no es la ${x.letra}, no se toca`); await alTerminar(x, { ok: false, motivos: ['cambió'] }); continue; }
    if (await editada(act, x)) { decir(`${x.folio} · ${x.numero}: tiene cambios pedidos, no se rehace para no perderlos`); await alTerminar(x, { ok: false, motivos: ['tiene cambios pedidos'] }); continue; }
    if (!m) { m = await material(n, e); decir(`${x.folio} ${n.nombre}: logo ${m.mat.logo ? 'sí' : 'no'}, fotos ${(m.mat.fotos || []).length}; fuera ${m.fuera.map((f) => `${f.clave} (${f.motivo})`).join(', ') || 'nada'}`); }
    const r = await R(act, x.letra, { entrevista: e, procesarMateriales: async () => structuredClone(m.mat), mantenerSiSinFallasTecnicas: true }).catch((err) => ({ ok: false, motivos: [err.message] }));
    decir(`${r.ok ? 'PASA' : r.mantenida ? 'NUEVA, la IA objeta' : 'SE QUEDÓ LA ANTERIOR'} ${x.folio} ${n.nombre} · ${x.numero} (${x.letra})${r.motivos?.length ? ` · ${r.motivos.join(' | ').slice(0, 700)}` : ''}`);
    await alTerminar(x, r);
  }
}

/** Una vez por propuesta; si un despliegue corta la vuelta, sigue con las que falten. */
export async function corregir17UnaVez({ clave = 'corregir_17b_22dic', lista = LAS_17 } = {}) {
  if (!pdb.activo()) return;
  const hecho = async (k) => (await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [k])).rows.length > 0;
  const marcar = (k, v) => pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [k, v]);
  if (await hecho(clave)) return;
  const decir = (t) => console.log(`[corregir17] ${t}`);
  const llave = (x) => `${clave}_${x.folio}_${x.letra}`;
  const cola = [...new Set(lista.map((x) => x.folio))];
  decir(`empieza: ${cola.length} negocios`);
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const editada = async (n, x) => {
    const st = await fs.stat(path.join(DIR_PROPUESTAS, n.token, `${x.letra}.html`)).catch(() => null);
    if (!st) return false;
    return (await pdb.q(`SELECT 1 FROM prospeccion.pedidos_operadora WHERE folio = $1 AND letra = $2 AND creado > $3 LIMIT 1`, [x.folio, x.letra, st.mtime]).catch(() => ({ rows: [] }))).rows.length > 0;
  };
  const trabajador = async () => {
    for (let folio = cola.shift(); folio; folio = cola.shift()) {
      const n = await pdb.porFolio(folio);
      if (!n) { decir(`${folio} no existe`); continue; }
      await corregirNegocio(n, lista.filter((x) => x.folio === folio), { hecha: (x) => hecho(llave(x)), alTerminar: (x, r) => marcar(llave(x), JSON.stringify(r)), editada, decir }).catch((err) => decir(`${folio} no se pudo: ${err.message}`));
    }
  };
  await Promise.all([trabajador(), trabajador(), trabajador()]);
  const faltan = [];
  for (const x of lista) if (!await hecho(llave(x))) faltan.push(`${x.folio} ${x.numero}`);
  if (!faltan.length) await marcar(clave, new Date().toISOString());
  decir(`listo${faltan.length ? `; sin terminar ${faltan.join(', ')}` : ''}`);
}
