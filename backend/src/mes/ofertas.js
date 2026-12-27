// Promociones y precios en las publicaciones del mes (23-dic-2026, Sebastián: "Sí, vamos a hacerla"). Un negocio anuncia "café + pan por
// $80" en su Facebook y su mes salía sin eso: los precios estaban prohibidos y Facebook casi nunca trae fecha, así que no se sabía si seguía.
// Ahora se busca en lo que ya está guardado, se le pregunta a la operadora o al dueño (ofertas_confirmar.js) y solo lo confirmado se escribe.
// Lo que nadie confirma no sale, tampoco disfrazado: se quita de los datos antes de escribir.
// Aquí solo hay reglas: ni base de datos ni IA. Encontrarlas no cuesta nada.
import crypto from 'node:crypto';
import { fechaLocal, sumarDias } from './fechas.js';

export const ANGULOS_OFERTA = ['promocion', 'precio'];
/** Días que vale una confirmación sin fecha de fin; después se pregunta otra vez. */
export const VALE_DIAS = 60;
/** Cuántas del mes hablan de una promoción o un precio, y cuántas de la misma. */
export const TOPE_MES = 5, TOPE_CADA = 2;

const plano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const norm = (s) => plano(s).replace(/[^a-z0-9ñ]+/g, ' ').trim();

export const PRECIO = /\$+\s?\d|\b\d[\d.,]*\s*(pesos|mxn)\b/i;
/** Palabras de oferta. "Perdonar gratis… jamás" es una broma (Biggy Burguer). También lo que un cliente cuenta que le regalaron: Osteria Piccoli iba a prometer un postre. */
export const OFERTA = /\b(promo|promoci[oó]n|promociones|descuentos?|(?<!\b(?:con|la|su|mucha|gran|tanta) )cortes[ií]as?|cortes[ií]a de (?:la casa|nuestr[oa])|ofertas?|dos por uno|rebajas?|rebajad[oa]s?|cup[oó]n(es)?|preventa|regalamos|de regalo|sin costo)\b|\bgratis\b(?![\s.…]*(jam[aá]s|nunca))|\b(?:nos|me|te|les?) (?:regal|obsequi)(?![a-záéíóú]* (?:un[ao]?s? |mucha |su )?(?:sonrisa|momento|tarde|noche|experiencia|vista|recuerdo))[a-záéíóú]+|\bobsequios?\b|\b(?:nos|me) invit(?:aron|[oó]) (?:el|la|los|las|un|una|unos|unas) |\b(?:detalle|cuenta) de la casa\b|\b\d\s?[x×]\s?\$*\s?\d|\b\d{1,2}\s?%/i;
/** Las que por sí solas ya dicen algo que se puede confirmar ("promociones" a secas, no). */
const CONCRETA = /\bpromoci[oó]n (de|en)\b|\b(descuento|cortes[ií]a|dos por uno|gratis|regalamos|de regalo)\b|\b\d\s?[x×]\s?\$*\s?\d|\b\d{1,2}\s?% (de )?(desc|menos|off)/i;
/** Cargos y condiciones, no ofertas: "anticipo del 50%", "15% de servicio", "tienen costo extra". */
const CARGO = /\b(anticipo|servicio en eventos|% de servicio|costo extra|costo de (env[ií]o|recuperaci[oó]n)|cambio de \w+ por|aparta\w*)\b/i;

const MES = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre';
/** Una fecha que ya pasó o que no sirve cualquier día: no se da por vigente, aunque se puede confirmar. */
const DE_FECHA = new RegExp(`\\b(solo hoy|hoy|ma[ñn]ana (lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)|esta (semana|noche|temporada|navidad)|este (mes|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|fin de semana)|navid[\\wñ]*|nochebuena|posadas?|a[ñn]o nuevo|fin de a[ñn]o|noche del a[ñn]o|reyes|san valent[ií]n|carnaval|cuaresma|semana santa|d[ií]a (del?|de las?|de los) (ni[ñn]\\w*|padres?|madres?|muertos|amor)|hij\\S* en su d[ií]a|buen fin|halloween|s[uú]per ?bowl|mundial|la selecci[oó]n|el partido|el grito|preventa|hasta el (lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)|temporada|tiempo limitado|\\d{1,2} (al \\d{1,2} )?de (${MES})|${MES})\\b`, 'i');
export const deFecha = (t) => DE_FECHA.exec(String(t || ''))?.[0] || null;

const EMOJI = '[\\p{Extended_Pictographic}\\p{Emoji_Modifier}\\p{Regional_Indicator}\\u200d\\ufe0f\\u200b]';
/** Un texto de Facebook en pedazos: frases, y lo que separan los emojis, las viñetas o los asteriscos. */
export function pedazos(t) {
  return String(t || '').replace(/https?:\/\/\S+/g, '\n').replace(new RegExp(`(?:${EMOJI}\\s*)+(?=[a-zñáéíóú])`, 'gu'), ' ').replace(new RegExp(`${EMOJI}+`, 'gu'), '\n').replace(/\$\$+/g, '$').split(/\n+|(?<=[.!?…])(?<!\b(?:[Ss]uc|[Aa]v|[Cc]ol|[Nn]o|p\.? ?m|a\.? ?m)\.)\s+(?=[¡¿"“A-ZÁÉÍÓÚÑ0-9$*#])|\s+[•|]\s+|\s+(?=\*\p{L})/u)
    .map((x) => x.replace(/^[\s*•\-–·.,:]+|[\s*•\-–·,:]+$/g, '').replace(/\s+/g, ' ').trim()).filter((x) => x && !/^#|^https?:|^[^\p{L}\d]*$/u.test(x));
}
const habla = (x) => (PRECIO.test(x) || OFERTA.test(x)) && !CARGO.test(x);
const CONDICION = /\b(v[aá]lid[ao]|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bados?|domingos?|participantes?|restricciones|participan)\b|\b\d{1,2}([:.]\d\d)?\s?(am|pm|a\.m|p\.m)/i;
const LETRA_CHICA = /\bparticipa(ntes?|n)\b|\brestricciones\b/i;
const palabras = (x) => plano(x).replace(/\$?\s?\d[\d.,]*/g, ' ').match(/[a-zñ]{4,}/g) || [];
const RELLENO = new Set('todo solo solos precio pesos valida valido promocion especial incluye desde hasta cada'.split(' '));

/** Lo que dice la oferta en un texto largo, sin el resto: el pedazo con el precio, el de antes si hace falta para saber qué es, y sus condiciones. */
function ventana(t) {
  const l = pedazos(t), con = l.map((x, i) => (habla(x) ? i : -1)).filter((i) => i >= 0);
  if (!con.length) return { l, van: [] };
  const van = new Set(con);
  const primera = con[0];
  // "Todo por solo $115" no dice qué es: se toma lo de antes, hasta encontrar un nombre.
  for (let i = primera - 1; i >= 0 && primera - i <= 3 && [...van].sort((a, b) => a - b).every((k) => palabras(l[k]).filter((w) => !RELLENO.has(w)).length < 2); i--) van.add(i);
  for (let i = con.at(-1) + 1; i < l.length && i - con.at(-1) <= 2 && CONDICION.test(l[i]) && !/^(abierto|abrimos|horario)/i.test(l[i]); i++) van.add(i);
  // "Aplican restricciones" y "consulta bebidas participantes" suelen ir hasta abajo, y son parte de la promoción.
  l.forEach((x, i) => { if (i > primera && LETRA_CHICA.test(x) && x.length <= 110) van.add(i); });
  return { l, van: [...van].sort((a, b) => a - b) };
}
export function resumir(t) {
  const { l, van } = ventana(t), vistos = new Set();
  return van.map((i) => l[i]).filter((x) => { const k = norm(x); if (vistos.has(k)) return false; vistos.add(k); return true; })
    .map((x) => (/[.!?…]$/.test(x) ? x : `${x}.`)).join(' ').replace(/¡+/g, '').replace(/!+/g, '.').replace(/(?<!m)\.\s+(?=(y|con|a|de|por)\s)/g, ' ').replace(/\.(\s*\.)+/g, '.').trim().slice(0, TEXTO_MAX);
}

export const TEXTO_MAX = 240;
export const claveDe = (t) => crypto.createHash('sha1').update(norm(t)).digest('hex').slice(0, 12);
const tipoDe = (t) => (OFERTA.test(t) || PRECIO.test(t) && /\bcombo|paquete|por solo|a solo\b/i.test(t) ? 'promocion' : 'precio');

/** Una nota que cuenta cómo se ve la imagen y no lo que anuncia: "Flyer con oferta '2x1'; no sirve para página web por texto grande" (Biggy Burguer y Surf and Turf, 25-dic). */
const COMO_SE_VE = /p[aá]gina web|\btexto (grande|encima|promocional)|gr[aá]fic[oa]|\bdise[ñn]o\b|\b(flyer|cartel|p[oó]ster|banner|logo(tipo)?|imagen|foto)\b|\bno (sirve|es apt[ao]|apt[ao])\b/i;
/** Lo que hay en las imágenes guardadas del negocio: anuncios ya leídos y precios de su menú. assets = los de su entrevista. */
export function anunciosDe(assets) {
  const out = [];
  for (const a of assets || []) {
    const r = a.analisis || {}, imagen = /^https:\/\//.test(a.url || '') ? a.url : null, p = r.promo_texto;
    if (p?.titulo && (p.precio || CONCRETA.test(`${p.titulo} ${p.descripcion}`))) out.push({ texto: [p.titulo, p.precio].filter(Boolean).join(': ') + (p.descripcion ? `. ${p.descripcion}` : ''), fuente: 'un anuncio en imagen', imagen });
    else if (/^Promoci[oó]n en su /.test(a.nota || '')) out.push({ texto: String(a.nota).replace(/^Promoci[oó]n en su [^:]*:?\s*/, ''), fuente: 'un anuncio en imagen', imagen, descrita: COMO_SE_VE.test(a.nota) });
    for (const s of ['menu', 'catalogo', 'flyer', 'promocion'].includes(r.tipo) && Array.isArray(r.menu) ? r.menu : []) for (const x of s?.items || []) if (x?.nombre && /\d/.test(x.precio || '')) out.push({ texto: `${x.nombre}: ${/\$/.test(x.precio) ? x.precio : `$${x.precio}`}`, fuente: 'su menú', imagen, menu: true });
  }
  return out;
}

/**
 * Las promociones y precios que el negocio anuncia en lo que ya está guardado. m = materialDe(n).
 * → [{ clave, tipo, texto (como se propone decirlo), original, fuente, fecha, liga, imagen, pasada: motivo | null, descrita? }], primero las que parecen seguir.
 * descrita: su texto cuenta cómo se ve la imagen ("texto grande; no sirve para página web"). No se enseña ni se dice: hay que ver la imagen.
 */
export function candidatas(m) {
  const out = [], vistas = new Set();
  const poner = (original, x) => {
    const o = String(original || '').replace(/\s+/g, ' ').trim(), texto = resumir(o), k = norm(texto).replace(/\b(hoy|solo|de)\b/g, '').replace(/ +/g, ' ').slice(0, 60);
    if (!texto || !(PRECIO.test(texto) || CONCRETA.test(texto)) || vistas.has(k)) return;
    vistas.add(k);
    out.push({ clave: claveDe(o), tipo: tipoDe(texto), texto, original: o.slice(0, 900), fecha: null, liga: null, imagen: null, pasada: deFecha(o), ...x });
  };
  for (const p of m.publicaciones || []) poner(p.texto, { fuente: `su ${p.red === 'instagram' ? 'Instagram' : p.red === 'facebook' ? 'Facebook' : 'red social'}`, fecha: p.fecha || null, liga: /^https:\/\//.test(p.liga || '') ? p.liga : null });
  for (const a of (m.anuncios || []).filter((x) => !x.menu)) poner(a.texto, { fuente: a.fuente, imagen: a.imagen, ...(a.descrita ? { descrita: true } : {}) });
  for (const q of m.preguntas || []) if (/promo|descuento|oferta|2 ?x ?1/i.test(q.pregunta)) poner(q.respuesta, { fuente: 'las preguntas de su página' });
  for (const x of m.precios || []) poner(`${x.nombre}: ${x.precio}`, { fuente: 'la lista de sus productos', tipo: 'precio' });
  for (const a of (m.anuncios || []).filter((x) => x.menu).slice(0, 12)) poner(a.texto, { fuente: a.fuente, imagen: a.imagen, tipo: 'precio' });
  return out.sort((a, b) => Boolean(a.pasada) - Boolean(b.pasada) || (a.tipo === 'precio') - (b.tipo === 'precio')).slice(0, 24);
}

/** Un texto sin sus frases de oferta o precio: lo que no está confirmado no llega a quien escribe. */
export function sinOferta(t) {
  const s = String(t || '');
  if (!PRECIO.test(s) && !OFERTA.test(s)) return s;
  const { l, van } = ventana(s);
  return l.filter((x, i) => !van.includes(i) && !PRECIO.test(x) && !OFERTA.test(x) && !/^(v[aá]lid|todo por|aplican|consulta )/i.test(x)).map((x) => (/[.!?…]$/.test(x) ? x : `${x}.`)).join(' ');
}
/** El material sin ninguna oferta sin confirmar, y con las que se le pasen. Cambia m. */
export function limpiarMaterial(m, ofertas = []) {
  const corta = (x) => sinOferta(x).trim();
  m.publicaciones = (m.publicaciones || []).map((p) => ({ ...p, texto: corta(p.texto) })).filter((p) => p.texto.length >= 15);
  m.resenas = (m.resenas || []).map((r) => ({ ...r, texto: corta(r.texto) })).filter((r) => r.texto);
  m.preguntas = (m.preguntas || []).filter((q) => !PRECIO.test(q.respuesta) && !OFERTA.test(q.respuesta));
  m.productos = (m.productos || []).map((p) => ({ ...p, detalle: corta(p.detalle) }));
  for (const k of ['bio', 'diferenciador', 'historia']) if (m[k]) m[k] = corta(m[k]);
  m.ofertas = ofertas;
  return m;
}
export const lineaDe = (o) => `${o.tipo === 'precio' ? 'Precio vigente' : 'Promoción vigente'}, lo confirmó el negocio: ${o.texto}`;

/* ---------------- Vigencia ---------------- */
/** x: { estado, hasta: 'AAAA-MM-DD' | null, respondida_en }. */
export function vigente(x, ahora = new Date()) {
  if (x?.estado !== 'vigente' || (x.hasta && x.hasta < fechaLocal(ahora))) return false;
  return Boolean(x.hasta) || ahora - new Date(x.respondida_en) < VALE_DIAS * 86400e3;
}
/** ¿Alcanza para un mes completo de publicaciones? Con fecha de fin cercana se quedaría anunciando algo que ya terminó. */
export const alcanza = (x, { inicio = null, ahora = new Date() } = {}) => !x.hasta || x.hasta >= sumarDias(inicio && inicio > fechaLocal(ahora) ? inicio : fechaLocal(ahora), 30);
/** Cuáles faltan por escribir en el mes: cada una hasta dos veces y cinco en total, las promociones antes que los precios. */
export function porEscribir(ofertas, ya = []) {
  const uso = new Map(), out = [], l = [...ofertas].sort((a, b) => (a.tipo === 'precio') - (b.tipo === 'precio'));
  for (const p of ya) if (p.oferta) uso.set(p.oferta.id, (uso.get(p.oferta.id) || 0) + 1);
  let van = [...uso.values()].reduce((t, k) => t + k, 0);
  for (let v = 1; v <= TOPE_CADA; v++) for (const o of l) if (van < TOPE_MES && (uso.get(o.id) || 0) < v) { uso.set(o.id, (uso.get(o.id) || 0) + 1); van++; out.push(o); }
  return out;
}

/** Lo que escribe la operadora o el dueño, revisado. → { texto } o { mal: qué corregir } */
export function revisarTexto(t) {
  const texto = String(t || '').replace(/\s+/g, ' ').trim();
  if (texto.length < 8) return { mal: 'Escribe la promoción completa: qué incluye y cuánto cuesta.' };
  if (texto.length > TEXTO_MAX) return { mal: `Está muy larga. Déjala en ${TEXTO_MAX} letras o menos.` };
  if (/https?:|www\.|wa\.me|\b\d{3}[\s-]?\d{3}[\s-]?\d{4}\b/i.test(texto)) return { mal: 'Quita la liga o el teléfono: solo va la promoción.' };
  if (!PRECIO.test(texto) && !OFERTA.test(texto)) return { mal: 'Falta el precio o la oferta, por ejemplo "$80" o "2x1".' };
  if (/^(y|adem[aá]s|todo|por|te|incluye|a)\s/i.test(texto)) return { mal: 'Falta decir qué es. Empieza por el producto, por ejemplo "Hamburguesa con papas por $149".' };
  const f = deFecha(texto);
  if (f) return { mal: `Quita "${f}": la publicación puede salir cualquier día. Si termina en una fecha, ponla en "Termina el".` };
  return { texto, tipo: tipoDe(texto) };
}

/* ---------------- Revisión de lo que escribe la IA ---------------- */
const cifra = (x) => String(Number(String(x).replace(/,(?=\d{3})/g, '').replace(/[.,]$/, '')));
/** Los precios que dice un texto, sin formato: "$1,200" y "1200 pesos" → "1200". */
export const preciosDe = (t) => [...String(t || '').matchAll(/\$+\s?(\d[\d.,]*)|\b(\d[\d.,]*)\s*(?:pesos|mxn)\b/gi)].map((x) => cifra(x[1] || x[2]));
const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'], RE_DIA = '(lunes|martes|miercoles|jueves|viernes|sabado|domingo)s?';
/** Los días que nombra: "de lunes a viernes" son cinco. → [índices] */
export function diasDe(t) {
  const s = plano(t), out = new Set(), i = (d) => DIAS.indexOf(d);
  for (const [, a, b] of s.matchAll(new RegExp(`${RE_DIA}\\s+(?:a|al|hasta)\\s+(?:el\\s+)?${RE_DIA}\\b`, 'g'))) for (let k = i(a); ; k = (k + 1) % 7) { out.add(k); if (k === i(b)) break; }
  for (const [, a] of s.matchAll(new RegExp(`\\b${RE_DIA}\\b`, 'g'))) out.add(i(a));
  return [...out].sort();
}
/** Las horas que nombra, de 0 a 11 para no distinguir "3 pm" de "15:00". */
export const horasDe = (t) => [...new Set([...String(t || '').matchAll(/\b(\d{1,2})(?:[:.]\d\d)?\s*(?:a\.? ?m\b|p\.? ?m\b|hrs?\b|de la (?:ma[ñn]ana|tarde|noche))|\b(\d{1,2}):\d\d\b/gi)].map((x) => Number(x[1] || x[2]) % 12))];
// Una clase de oferta que la publicación dice y la promoción no: eso es inventar.
/** Un descuento dicho con palabras: "la cuenta a la mitad", "cincuenta por ciento menos", "precio especial". */
// "El café lo ponemos nosotros" se entiende como que es gratis (ensayo del 27-dic-2026); "nosotros ponemos la mesa", no.
export const DISFRAZADA = /\bmitad de precio\b|\b(cuenta|precio|total|costo)s? (a|por) la mitad\b|\b(?!cien por ciento)[a-zñáéíóú]+ por ciento (de )?(descuento|menos|en (toda|tu|todo)|off)\b|\b(\d{1,2}|veinte|treinta|cuarenta|cincuenta|sesenta|setenta) por ciento\b|\bprecios? (especial(es)?|de (locura|regalo|promo\w*))\b|\b(ahorr(a|as|en|ar) (dinero|pesos|en tu)|te ahorras)\b|\b(segund[oa]|tercer[oa]) (va|corre|sale) (por nuestra cuenta|a mitad)\b|\bpor nuestra cuenta\b|\binvita la casa\b|\b(?:el|la|los|las) (?!mesa|lugar|terraza|ambiente|m[uú]sica|espacio|calma|parte|sombra|buen)[a-zñáéíóú]+ (?:lo|la|los|las) ponemos nosotros\b|\bnosotros (?:te |les |le )?ponemos (?:el|la|los|las) (?!mesas?\b|lugar|terraza|ambiente|m[uú]sica|espacio|calma|(?:otra |primera )?parte|sombra|buen)[a-zñáéíóú]+|\b(dos|tres|cuatro) por (uno|dos|tres)\b/i;
const EN_LETRA = { diez: 10, quince: 15, veinte: 20, veinticinco: 25, treinta: 30, 'treinta y cinco': 35, cuarenta: 40, 'cuarenta y cinco': 45, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const porcientos = (t) => [...plano(t).matchAll(/(\d{1,2}|treinta y cinco|cuarenta y cinco|[a-z]+) ?(?:%|por ciento)/g)].map((x) => EN_LETRA[x[1]] ?? Number(x[1])).filter((x) => x > 0 && x < 100);
const CLASES = [[/\bgratis\b|cortes[ií]a|regalamos|de regalo|sin costo/i, 'algo gratis'], [/\bdescuentos?\b|\brebaja|\b\d{1,2}\s?%|\bpor ciento\b|\bmitad de precio\b|\ba (la )?mitad\b(?! de(l)? (camino|la|d[ií]a|semana|mes))/i, 'un descuento'], [/\b\d\s?[x×]\s?\$*\s?\d|\b(dos|tres) por (uno|dos)\b/i, 'un 2x1'], [/tiempo limitado|[uú]ltim[oa]s (d[ií]as|piezas|lugares)|antes de que se (acabe|termine)|por hoy|hasta agotar/i, 'que se acaba pronto'], [/\bahorr(a|as|en|o)\b|precio (normal|regular|de antes)|m[aá]s barat/i, 'un ahorro']];
// Condiciones que no se pueden callar.
const CONDICIONES = [[/particip/i, 'que solo aplica en participantes'], [/\bsuc(ursal)?\b/i, 'la sucursal'], [/restricci|aplican/i, 'que aplican restricciones'], [/comedor|consumo en|comer aqu[ií]/i, 'que es para comer ahí'], [/para llevar|domicilio/i, 'cómo se pide']];

/** ¿Los días y horas que dice son los de su promoción? */
export function soloSuHorario(todo, o) {
  const d = diasDe(o.texto), h = horasDe(o.texto);
  return diasDe(todo).every((x) => d.includes(x)) && horasDe(todo).every((x) => h.includes(x));
}
/**
 * Motivos por los que una publicación no sirve por lo que dice de precios o promociones; vacío = pasa. m.ofertas son las confirmadas
 * que se le dieron para escribir. Las publicaciones de otros ángulos no pueden decir ninguna.
 */
export function revisarOferta(p, m, todo) {
  const mal = [], cita = norm(p.fuente?.cita);
  if (!ANGULOS_OFERTA.includes(p.angulo)) {
    const x = PRECIO.exec(todo) || OFERTA.exec(todo) || DISFRAZADA.exec(todo);
    return x ? [`habla de un precio o una promoción ("${x[0]}") y aquí no va ninguna`] : [];
  }
  const o = cita.length >= 4 ? (m.ofertas || []).find((x) => norm(x.texto).includes(cita)) : null;
  if (!o) return ['fuente.cita tiene que salir de la promoción confirmada'];
  const voces = [...p.escenas.map((e) => e.voz), p.cta.voz].join('\n'), texto = String(p.texto || ''), suyos = preciosDe(o.texto);
  for (const x of preciosDe(todo)) if (!suyos.includes(x)) mal.push(`el precio ${x} no es el de la promoción (${o.texto})`);
  if (/\$/.test(voces)) mal.push('en la voz el precio va así: "80 pesos", sin $');
  if (/\b[a-zñáéíóú]+ pesos\b/i.test(voces.replace(/\b(los|unos|tus|en|de|sin|con) pesos\b/gi, ''))) mal.push('en la voz el precio va con número: "80 pesos"');
  if (suyos.length && !preciosDe(texto).length) mal.push('el texto de la publicación tiene que decir el precio');
  // El porcentaje, también el dicho con palabras, es el de la promoción.
  const suyosPct = porcientos(o.texto);
  for (const x of porcientos(todo)) if (!suyosPct.includes(x)) mal.push(`el ${x}% no es el de la promoción`);
  const d = diasDe(o.texto), dt = diasDe(texto);
  if (d.length && d.length < 7 && !d.every((x) => dt.includes(x))) mal.push(`el texto de la publicación tiene que decir todos sus días: ${d.map((x) => DIAS[x]).join(', ')}`);
  if (d.length && diasDe(todo).some((x) => !d.includes(x))) mal.push('dice un día que no es de la promoción');
  const h = horasDe(o.texto), ht = horasDe(texto);
  if (h.some((x) => !ht.includes(x))) mal.push('el texto de la publicación tiene que decir su horario, con números y a. m. o p. m.');
  for (const [re, que] of CLASES) if (re.test(todo) && !re.test(o.texto)) mal.push(`dice ${que} ("${re.exec(todo)[0]}") y la promoción no`);
  if (p.angulo === 'precio' && /\b(promo|promoci[oó]n|oferta)\b/i.test(todo)) mal.push('es su precio de siempre, no una promoción');
  for (const [re, que] of CONDICIONES) if (re.test(o.texto) && !re.test(texto)) mal.push(`el texto de la publicación tiene que decir ${que}`);
  return mal;
}

/** La regla para quien escribe, según lo que se le dio. null: sin cambios (interruptor apagado). */
export function reglaPara(m) {
  if (!Array.isArray(m.ofertas)) return null;
  if (!m.ofertas.length) return '- Promociones y precios: en estas publicaciones no va ninguno, ni la palabra promoción. Eventos: solo si el negocio los publicó hace poco Y su publicación dice que se repiten.';
  return `- ESTA PUBLICACIÓN ES DE ${m.ofertas[0].tipo === 'precio' ? 'UN PRODUCTO CON SU PRECIO' : 'UNA PROMOCIÓN'}, confirmada por el negocio (está en los datos como "vigente"). Dila exacta: qué es, su precio y TODAS sus condiciones (días, horario, sucursal, participantes) en el texto de la publicación. fuente.cita sale de ese renglón.
- En pantalla y en el texto el precio va con $ ("$80"). En la voz va con número y la palabra pesos ("80 pesos").
- El gancho dice lo concreto: el producto y el precio, o la oferta. Los días de la promoción sí se dicen ("de martes a jueves"). Si ninguna foto muestra ese producto, en pantalla van el precio o los días y el producto lo dice la voz.
- No le agregues nada: ni ahorro, ni "por tiempo limitado", ni regalos, ni otro precio.${m.ofertas[0].tipo === 'precio' ? ' No la llames promoción ni oferta: es su precio de siempre.' : ''}`;
}
