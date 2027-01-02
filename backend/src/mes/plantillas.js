// Formatos de video para las publicaciones del mes (22-dic-2026, Sebastián: "que respondan a diferentes formatos de plantillas de
// video.timewins.ai"). Cada formato es una plantilla que hoy funciona ahí: 16 estilos de fotos del guion técnico (video_spec),
// el video animado con fotos en sus variantes, y los montajes Recap y Vidrio roto. Los clips hechos con IA están apagados:
// aquí las fotos solo se mueven con la cámara.
import { conSuNombre, loNombra, pareceDeOtro } from './voz.js';
import { estorba, hayCara, porId, tapa, comoSale, conEncuadre } from './caras.js';

const E = (clave, nombre, efecto, letra, pista, tono, ritmo, min = 2) => ({ clave, nombre, tipo: 'video_spec', efecto, letra, pista, tono, ritmo, min });
const M = (clave, nombre, letra, formato, entrada, ritmo, energia, tono) => ({ clave, nombre, tipo: 'motion', letra, formato, entrada, ritmo, energia, tono, min: 1 });

export const FORMATOS = [
  E('revelacion', 'Revelación', 'revelacion', 'anton', 'vol-11', 'entusiasta', 'normal'),
  M('motion_rustica', 'Foto con sello, letra de letrero', 'rustica', '9:16', 'palabra', 'medio', 'alta', 'entusiasta'),
  E('album', 'Álbum de fotos', 'album', 'par_firma', 'vol-9', 'calida', 'normal', 3),
  E('cine', 'Cinematográfico', 'cine', 'bebas', 'vol-10', 'elegante', 'pausado'),
  E('dinamico', 'Dinámico tipo Reels', 'dinamico', 'montserrat', 'vol-12', 'emocionante', 'agil', 3),
  // Retirados el 23-dic los dos montajes: las fotos salen sin una sola palabra y el cierre, casi medio video, deja un hueco donde va el título.
  { clave: 'recap', nombre: 'Recap de fotos', tipo: 'plantilla', min: 6, max: 12, retirado: true },
  M('motion_elegante', 'Foto y panel, letra elegante', 'elegante', '9:16', 'linea', 'lento', 'baja', 'elegante'),
  E('mosaico', 'Mosaico', 'mosaico', 'poppins', 'vol-9', 'divertida', 'agil', 4),
  E('enfoque', 'Del desenfoque al enfoque', 'enfoque', 'dmserif', 'vol-10', 'calida', 'normal'),
  E('carrusel', 'Carrusel', 'carrusel', 'righteous', 'vol-12', 'entusiasta', 'normal', 3),
  M('motion_moderna', 'Foto y cinta, letra moderna', 'moderna', '4:5', 'golpe', 'rapido', 'alta', 'emocionante'),
  E('marco', 'Marco con sus colores', 'marco', 'par_impacto', 'vol-11', 'entusiasta', 'normal'),
  E('profundidad', 'Efecto 3D', 'profundidad', 'par_editorial', 'vol-1', 'calida', 'normal'),
  { clave: 'vidrio', nombre: 'Vidrio roto', tipo: 'plantilla', min: 6, max: 12, retirado: true },
  E('mesa', 'Mesa de recuerdos', 'mesa', 'lobster', 'vol-9', 'calida', 'normal', 3),
  E('dividida', 'Pantalla dividida', 'dividida', 'bangers', 'vol-12', 'divertida', 'normal', 4),
  E('recuerdo', 'Recuerdo de película', 'recuerdo', 'lobster', 'vol-9', 'calida', 'pausado'),
  E('tira', 'Tira de película', 'tira', 'bebas', 'vol-1', 'divertida', 'normal', 3),
  // Con par_premium el cierre salía con la g, la y y la Q rebanadas por abajo (Café Orgánico, 30-dic-2026): la caja de cada palabra mide lo mismo con
  // cualquier letra. En montserrat caben; solo se recorta un poco el acento de una mayúscula. Con todas, se arregla en creador_video (render/hyperframes.mjs, .w).
  E('bn_color', 'Del blanco y negro al color', 'bn_color', 'montserrat', 'vol-10', 'elegante', 'normal'),
  E('elegante', 'Suave y elegante', 'elegante', 'dmserif', 'vol-10', 'elegante', 'pausado'),
  M('motion_rustica_45', 'Foto con sello, formato cuadro', 'rustica', '4:5', 'golpe', 'medio', 'media', 'divertida'),
  // Retirado el 23-dic: pinta todo de morado y la comida se ve de un color que no es.
  { ...E('y2k', 'Brillo', 'y2k', 'righteous', 'vol-12', 'divertida', 'agil'), retirado: true },
  M('motion_elegante_45', 'Foto y panel, formato cuadro', 'elegante', '4:5', 'palabra', 'medio', 'media', 'calida'),
  M('motion_moderna_v', 'Foto y cinta, formato vertical', 'moderna', '9:16', 'linea', 'medio', 'media', 'calida'),
];
/**
 * Los de texto animado, para los negocios del anuncio con pocas fotos (ruta.js, 31-dic-2026). No entran al reparto de los demás. Quien hace el video acepta escenas de
 * gancho, dato, lista, texto y cierre sin foto. `foto_en`: la única escena que la enseña, siempre a pantalla completa: con foto en otro tipo de escena arma un
 * panel que deja casi la mitad de la pantalla oscura. null: va sin foto y lo hace "retencion", que trae barra de avance y cambios de ritmo; desde el 2-ene-2027 solo
 * le toca a la que se corrigió y siguió sin ir con ninguna de sus fotos (ruta.js, ponerDetalle).
 */
const G = (clave, nombre, letra, foto_en, tono, ritmo, energia, mas = {}) => ({ clave, nombre, tipo: 'grafico', letra, formato: '9:16', foto_en, tono, ritmo, energia, min: 1, ...mas });
export const GRAFICOS = [
  G('graf_letrero', 'Texto animado, letra de letrero, abre con su foto', 'rustica', 0, 'entusiasta', 'medio', 'alta'),
  G('graf_fina_2', 'Texto animado, letra elegante, su foto a la mitad', 'elegante', 1, 'calida', 'medio', 'media'),
  G('graf_ritmo', 'Texto animado con ritmo, sin foto', null, null, 'emocionante', 'rapido', 'alta', { perfil: 'producto', entrada: 'golpe' }),
  G('graf_fuerte', 'Texto animado, letra moderna, abre con su foto', 'moderna', 0, 'emocionante', 'rapido', 'alta'),
  G('graf_letrero_2', 'Texto animado, letra de letrero, su foto a la mitad', 'rustica', 1, 'divertida', 'medio', 'media'),
  G('graf_paso', 'Texto animado palabra por palabra, sin foto', null, null, 'calida', 'medio', 'media', { perfil: 'viaje', entrada: 'palabra' }),
  G('graf_fina', 'Texto animado, letra elegante, abre con su foto', 'elegante', 0, 'elegante', 'lento', 'baja'),
  G('graf_fuerte_2', 'Texto animado, letra moderna, su foto a la mitad', 'moderna', 1, 'entusiasta', 'rapido', 'alta'),
  G('graf_idea', 'Texto animado por renglones, sin foto', null, null, 'elegante', 'medio', 'media', { perfil: 'insight', entrada: 'linea' }),
];
export const porClave = new Map([...FORMATOS, ...GRAFICOS].map((f) => [f.clave, f]));
/** La escena que enseña su foto en un video de texto animado, o -1. */
export const conFotoDe = (p, clave = p?.formato) => { const f = porClave.get(clave); return f?.tipo !== 'grafico' || f.foto_en === null || !p.detalle ? -1 : Math.min(f.foto_en, p.escenas.length - 1); };
/** Lo que se lee en una escena: su frase y, en los de texto animado, su cifra y su lista. */
export const leeEn = (e) => [e.cifra, e.pantalla, ...(e.items || [])].filter(Boolean).join(' ');
/**
 * Las que llenan la pantalla con la foto de principio a fin y llevan subtítulos: con estas salen las primeras que ve el dueño. Las animadas (motion) dejan
 * un panel oscuro abajo desde la segunda escena, en "profundidad" y "mesa" la foto va chica, y en "revelacion" se encoge al entrar y su letra corta la tilde de
 * la Ñ en el cierre (30-dic-2026, al ver las de cuatro cafés).
 */
export const FOTO_GRANDE = ['dinamico', 'elegante', 'enfoque', 'carrusel', 'bn_color'];
const VOCES = ['es-US-Chirp3-HD-Aoede', 'es-US-Chirp3-HD-Despina', 'es-US-Chirp3-HD-Sulafat', 'es-US-Chirp3-HD-Charon', 'es-US-Chirp3-HD-Puck'];
const suma = (s) => [...String(s)].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7);
/** La misma voz todo el mes: es la voz del negocio. */
export const vozDe = (folio, pide = null) => {
  const suya = VOCES[suma(folio) % VOCES.length], deHombre = (v) => /Charon|Puck/.test(v);
  if (!pide || (pide === 'hombre' && deHombre(suya)) || (pide === 'mujer' && !deHombre(suya))) return suya;
  // Pidió otra: de quien dijo o, si solo dijo "otra", la que sigue.
  const l = pide === 'otra' ? VOCES.filter((v) => v !== suya) : VOCES.filter((v) => deHombre(v) === (pide === 'hombre'));
  return l[suma(folio) % l.length];
};

/** En la ruta de fotos, los mismos con otra letra que también le va: con cinco estilos para 30 videos, así se ven diez. La primera es la de siempre. */
export const OTRAS_LETRAS = { dinamico: ['montserrat', 'poppins'], elegante: ['dmserif', 'montserrat'], enfoque: ['dmserif', 'righteous'], carrusel: ['righteous', 'poppins'], bn_color: ['montserrat', 'dmserif'] };
/** La letra de sus letreros: la que se le puso al acomodarla (vista.js) o la que le toca. */
export const letraDe = (p, clave) => p.letra || (p.ruta === 'fotos' && OTRAS_LETRAS[clave]?.[Math.floor(((p.n || 1) - 1) / FOTO_GRANDE.length) % 2]) || porClave.get(clave)?.letra;
/** Un formato por publicación, sin repetir hasta usarlos todos y respetando cuántas fotos pide cada uno. Con `pesos` (aprender.js) sale más el que mejor funciona. Con `junto` (los estilos que ya llevan las que se ven junto a estas) se prefieren los demás. Con `caras` (caras.js, porId) solo entran los que menos letreros ponen sobre la cara de alguien. */
export function repartir(posts, { fotos = 99, desde = 0, pesos = null, caras = null, solo = null, junto = [] } = {}) {
  const uso = new Map(), out = [];
  for (const c of junto) uso.set(c, (uso.get(c) || 0) + 1);
  for (const p of posts) {
    const n = Math.min(fotos, p.escenas.length);
    const sirve = (f) => !f.retirado && (f.tipo === 'plantilla' ? fotos >= f.min : n >= Math.min(f.min, 4)) && !(p.sin || []).includes(f.clave);
    const grafico = p.ruta === 'graficos', lista = grafico ? GRAFICOS : FORMATOS;
    // Los de texto animado: con foto o sin ella, según le tocó (ruta.js). A la mitad no va sobre una escena que trae cifra o lista: ahí no se arma a pantalla completa.
    const va = (f) => (grafico ? (f.foto_en === null) === !p.detalle && !(f.foto_en === 1 && (!p.escenas[1] || p.escenas[1].cifra || p.escenas[1].items?.length)) && !(p.sin || []).includes(f.clave) : sirve(f));
    let orden = lista.map((f, i) => ({ f, i: (i - desde + lista.length * 9) % lista.length })).filter((x) => va(x.f));
    if (!orden.length) orden = lista.filter((f) => !f.retirado && (!grafico || (f.foto_en === null) === !p.detalle) && f.min <= Math.max(1, n)).map((f, i) => ({ f, i })); // ya se probaron todos
    // Con su foto en toda la pantalla: las primeras que ve el dueño y, en la ruta de fotos, todas.
    const entran = grafico ? null : solo || (p.primera || p.ruta === 'fotos' ? FOTO_GRANDE : null);
    if (entran) { const suyos = orden.filter((x) => entran.includes(x.f.clave)); if (suyos.length) orden = suyos; }
    if (caras?.size) { const e = orden.map((x) => estorba(x.f.clave, p, caras)), menos = Math.min(...e); orden = orden.filter((_, i) => e[i] === menos); }
    const van = (f) => ((uso.get(f.clave) || 0) + 1) / (pesos?.formato?.[f.clave] ?? 1);
    orden.sort((a, b) => van(a.f) - van(b.f) || a.i - b.i);
    const f = (orden.find((x) => x.f.clave !== out.at(-1)) || orden[0]).f;
    uso.set(f.clave, (uso.get(f.clave) || 0) + 1); out.push(f.clave);
  }
  return out;
}

const lum = (h) => { const [r, g, b] = h.slice(1).match(/../g).map((x) => { const s = parseInt(x, 16) / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
/** Colores del negocio (de su logo o su página) en los papeles del video: fondo oscuro, acento que se vea y segundo color. */
export function coloresVideo(colores) {
  const c = (colores || []).filter((x) => /^#[0-9a-f]{6}$/i.test(x || '')).map((x) => x.toLowerCase());
  const fondo = c.filter((x) => lum(x) < 0.09).sort((a, b) => lum(b) - lum(a))[0] || '#17130f';
  const vivos = c.filter((x) => x !== fondo && contraste(x, fondo) >= 3);
  const acento = vivos[0] || '#f0a53a';
  return { fondo, acento, segundo: vivos.find((x) => x !== acento && contraste(x, acento) > 1.4) || '#fff4e0', texto: '#ffffff' };
}

/** El signo pegado a la palabra resaltada va dentro del resaltado; si no, el video lo separa ("entras ?"). */
export const pegarSignos = (t) => String(t || '').replace(/\*([^*]+)\*([^\s*]+)/g, '*$1$2*').replace(/(^|\s)([^\s*]+)\*([^*]+)\*/g, '$1*$2$3*');
const sinMarcas = (t) => String(t || '').replace(/\*/g, '');
/** Guion + formato → lo que se le pide al publicador ({ tipo, cuerpo }). `m`: material; fotos: Map id → {url, que}. */
const NUM = 'cero una dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' ');
const enLetra = (n) => (n < 30 ? NUM[n] : `${['treinta', 'cuarenta', 'cincuenta'][Math.floor(n / 10) - 3]}${n % 10 ? ` y ${n % 10 === 1 ? 'uno' : NUM[n % 10]}` : ''}`);
/**
 * Las horas, con letra para la voz: con "12:30 de la noche" dijo "doce y media del día de la noche" (Los Taquitos Árabes, 23-dic-2026).
 * Si no dice de qué parte del día es, solo se le agrega cuando viene en 24 horas o con AM o PM.
 */
/** "Pan & Koffee" se oía "Panic Coffee": la voz leía el signo en inglés, pegado (30-dic-2026). */
const conY = (t) => String(t || '').replace(/\s*&(?:amp;)?\s*(?=(h?[ií](?![aeoué]))?)/giu, (_, i) => (i ? ' e ' : ' y '));
export const horasDichas = (t) => conY(t).replace(/(?<![\d:.])([01]?\d|2[0-4]):([0-5]\d)(?::00)?(?![\d:])(?:\s*(a|p)\.?\s?m\b\.?)?(?:\s*(?:hrs?|horas)\b\.?)?(\s+(?:de la|del|en la) (?:ma[ñn]ana|tarde|noche|madrugada|mediod[ií]a|d[ií]a))?/gi, (todo, hh, mm, ap, parte, i, s) => {
  const h = (Number(hh) % 12) + (ap ? (/p/i.test(ap) ? 12 : 0) : Number(hh) >= 12 ? 12 : 0), min = Number(mm), doce = h % 12 || 12, solas = ap || Number(hh) > 12 || Number(hh) === 0 || Number(hh) === 24;
  const real = Number(hh) === 24 ? 0 : h;
  const de = parte || (solas ? ` ${real < 1 ? 'de la noche' : real < 6 ? 'de la madrugada' : real < 12 ? 'de la mañana' : real < 13 ? 'del mediodía' : real < 19 ? 'de la tarde' : 'de la noche'}` : '');
  return `${NUM[doce]}${min === 0 ? '' : min === 30 ? ' y media' : min === 15 ? ' y cuarto' : ` ${min < 30 ? 'y ' : ''}${enLetra(min)}`}${de}${todo.endsWith('.') && /^(\s+[A-ZÁÉÍÓÚÑ¿¡]|\s*$)/.test(s.slice(i + todo.length)) ? '.' : ''}`;
});
/** Las escenas que salen sin letrero porque taparía una cara y no hay dónde más ponerlo. Los animados llevan siempre el suyo: ahí se escoge otro estilo. → [número de escena] */
export const letrerosFuera = (p, clave, m) => { if (porClave.get(clave)?.tipo !== 'video_spec') return []; const c = porId(m.fotos); return c.size ? p.escenas.map((_, i) => i).filter((i) => tapa(clave, p, i, c)) : []; };
/** Cuánto mide una palabra en el cierre: Poppins ExtraBold de 78 px, con los anchos de su archivo. En pantalla caben 1080. */
const ancho = (t) => [...t].reduce((n, x) => n + 78 * (/[.,:'ijlI|]/.test(x) ? 0.33 : /[frt1]/.test(x) ? 0.44 : /[mwMW@]/.test(x) ? 1.1 : /[A-ZÁÉÍÓÚÑ_]/.test(x) ? 0.76 : 0.69), 0);
const cabe = (t) => Boolean(t) && String(t).split(/\s+/).every((x) => ancho(x) <= 1000);
/** "@escargotpanaderiaartesanal" salía cortada por las dos orillas (30-dic-2026). Lo que lleva espacios pasa a otro renglón. Si no cabe: su WhatsApp o su nombre. */
export const contactoDe = (p, m) => { const dato = p.dato || m.contacto || ''; return !dato || cabe(dato) ? dato : [m.whatsapp && String(m.whatsapp).replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3'), m.nombre].find(cabe) || ''; };
/**
 * Otra toma de la voz para una frase que salió mal (arreglo.js). Quien hace la voz guarda cada audio por su frase, voz, tono y emoción: pedir lo mismo regresa el mismo.
 * Con otra indicación de cómo decirla se graba otra vez solo esa frase; las demás salen de lo guardado. p.tomas: { 0: 1, cta: 2 } → cuántas veces se ha repetido cada una.
 */
const TOMAS = ['clara y completa, sin comerse ninguna palabra', 'pausada, pronunciando cada palabra', 'natural y tranquila, sin prisa'];
/** La frase que dice un nombre que no parece español: cómo leerlo (voz.js). Cada toma, con otras palabras. Solo se leen 80 letras. */
const NOMBRE = [(x) => `todo en español de México, también "${x}"`, (x) => `"${x}", despacio y con acento mexicano`, (x) => `sin acento inglés: "${x}" como lo diría un mexicano`];
const deNombre = (n, k) => { const x = NOMBRE[k % NOMBRE.length](n); return x.length <= 80 ? x : ['todo en español de México, también los nombres propios', 'los nombres propios, despacio y con acento mexicano', 'sin acento inglés, tampoco en los nombres propios'][k % 3]; };
export const otraToma = (p, i) => { const k = p.tomas?.[i] || 0; return p.nombra?.includes(i) ? { emocion: deNombre(p.seDice, k) } : k ? { emocion: TOMAS[(k - 1) % TOMAS.length] } : {}; };
/** En los que van sin foto, la palabra resaltada va en blanco sobre el acento: con un amarillo no se leía (1.5 a 1). Se oscurece lo justo, sin que se pierda sobre el fondo. */
export function acentoConBlanco(acento, fondo) {
  const mas = (k) => `#${acento.slice(1).match(/../g).map((x) => Math.round(parseInt(x, 16) * k).toString(16).padStart(2, '0')).join('')}`; let va = acento;
  for (let k = 0.96; k > 0.5 && contraste('#ffffff', va) < 2.2; k -= 0.04) { if (contraste(mas(k), fondo) < 3) break; va = mas(k); }
  return va;
}
/** Un video de texto animado: sus escenas según lo que trae cada una y su foto en una sola, a pantalla completa. */
function deTexto(p, f, m, { c, voz, foto }) {
  const contacto = contactoDe(p, m), con = conFotoDe(p, f.clave), solo = con < 0;
  const escenas = p.escenas.map((e, i) => {
    const texto = pegarSignos(e.pantalla), base = { texto, locucion: e.voz, ...otraToma(p, i) };
    if (i === con) return { tipo: 'gancho', ...base, foto: foto(e.foto, i) };
    if (i === 0) return { tipo: solo && /^¿/.test(sinMarcas(e.pantalla)) ? 'pregunta' : 'gancho', ...base };
    if (e.items?.length > 1) return { tipo: 'lista', ...base, items: e.items.slice(0, 4) };
    if (e.cifra) return { tipo: 'dato', ...base, cifra: e.cifra };
    return { tipo: 'texto', ...base };
  });
  const marca = { nombre: m.nombre, sitio: contacto, colores: [c.fondo, solo ? acentoConBlanco(c.acento, c.fondo) : c.acento, c.texto, c.segundo], ...(m.logo ? { logo_url: m.logo } : {}) }, conNombre = [...new Set([...(m.logo ? [] : [m.nombre]), contacto])].filter(Boolean).join(' · ');
  // En los que van sin foto el cierre no lleva título: el suyo va arriba del botón.
  const fin = { tipo: 'cta', texto: p.cta.accion, locucion: p.cta.voz, ...otraToma(p, 'cta'), ...(solo ? { apoyo: p.cta.titulo } : { titular: p.cta.titulo, ...(m.logo ? {} : { apoyo: conNombre }) }) };
  const cuerpo = { formato: f.formato, voz: { voz_id: voz, tono: f.tono }, marca, escenas: [...escenas, fin], estilo: { ...(f.letra ? { letra: f.letra } : {}), ...(f.entrada ? { entrada: f.entrada } : {}), ritmo: f.ritmo, musica: { energia: f.energia } } };
  return solo ? { tipo: 'retencion', cuerpo: { perfil: f.perfil, etiqueta: false, ...cuerpo } } : { tipo: 'motion', cuerpo };
}
export function armarPieza(q, clave, m, { colores, voz } = {}) {
  const f = porClave.get(clave), pintada = !['grafico', 'motion'].includes(f.tipo), suya = (t) => (pintada ? horasDichas(t) : conSuNombre(horasDichas(t), m.nombre)), nombra = pareceDeOtro(m.nombre) ? [...q.escenas.map((e, i) => [i, e.voz]), ['cta', q.cta?.voz]].filter(([, v]) => loNombra(v, m.nombre)).map(([k]) => k) : [];
  const p = { ...q, escenas: q.escenas.map((e) => ({ ...e, voz: suya(e.voz) })), cta: { ...q.cta, voz: suya(q.cta?.voz) }, nombra, seDice: conSuNombre(conY(m.nombre), m.nombre) };
  const c = coloresVideo(colores), fotos = new Map(m.fotos.map((x) => [x.id, x]));
  const url = (id, i = 0) => comoSale(p.escenas[i]?.foto === id ? conEncuadre(fotos.get(id), p.escenas[i]) : fotos.get(id), clave, i)?.url;
  if (f.tipo === 'grafico') return deTexto(p, f, m, { c, voz, foto: url });
  const contacto = contactoDe(p, m);
  if (f.tipo === 'motion') return { tipo: 'motion', cuerpo: {
    formato: f.formato, voz: { voz_id: voz, tono: f.tono }, estilo: { letra: f.letra, entrada: f.entrada, ritmo: f.ritmo, musica: { energia: f.energia } },
    marca: { nombre: m.nombre, sitio: contacto, colores: [c.fondo, c.acento, c.texto, c.segundo], ...(m.logo ? { logo_url: m.logo } : {}) },
    escenas: [...p.escenas.map((e, i) => ({ tipo: i === 0 ? 'gancho' : 'texto', texto: pegarSignos(e.pantalla), locucion: e.voz, ...otraToma(p, i), foto: url(e.foto, i) })),
      // Sin logo, el cierre no decía de quién es.
      { tipo: 'cta', titular: p.cta.titulo, texto: p.cta.accion, locucion: p.cta.voz, ...otraToma(p, 'cta'), ...(m.logo ? {} : { apoyo: [...new Set([m.nombre, contacto])].filter(Boolean).join(' · ') }) }],
  } };
  if (f.tipo === 'plantilla') {
    const propias = p.escenas.map((e) => e.foto), ids = [...new Set([...propias, ...m.fotos.map((x) => x.id)])].slice(0, f.max);
    return { tipo: 'plantilla', cuerpo: { plantilla: f.clave, logo: m.logo || undefined, fotos: ids.map((id) => ({ url: url(id), nota: fotos.get(id).que?.slice(0, 120) })).filter((x) => x.url),
      brief: { nombre: m.nombre, giro: m.giro, texto_usuario: `${p.escenas.map((e) => e.voz).join(' ')} (Usa estas frases tal cual, sin agregar datos, precios, promociones ni horarios.)`,
        cta: p.cta.accion, contacto, voz_id: voz, colores: [c.acento, '#ffffff', c.fondo] } } };
  }
  // Los estilos con varias fotos a la vez (mosaico y dividida) juntan las fotos en cada escena. En los demás cada frase
  // se queda con su foto: antes se le sumaba la de la primera escena y "Tocino ahumado" terminaba sobre la foto de las sillas.
  const sinLetrero = new Set(letrerosFuera(p, f.clave, m));
  const deFoto = p.escenas.map((e, i) => {
    const extra = f.min >= 4 ? p.escenas.map((x) => x.foto).filter((x) => x !== e.foto) : [];
    const ids = [e.foto, ...(f.min >= 4 ? extra.slice(0, 3) : [])].map((id) => url(id, i)).filter(Boolean);
    return { id: `s${i + 1}`, rol: i === 0 ? 'gancho' : i === p.escenas.length - 1 ? 'prueba' : 'beneficio', duracion: 3, locucion: e.voz, ...otraToma(p, i), ...(sinLetrero.has(i) ? {} : { texto_pantalla: sinMarcas(e.pantalla) }),
      visual: { tipo: 'foto', media_url: ids[0], ...(ids.length > 1 ? { fotos: ids } : {}) } };
  });
  return { tipo: 'video_spec', cuerpo: {
    version: '1.0', objetivo: 'visitas', negocio: { nombre: m.nombre, giro: m.giro.slice(0, 80), ciudad: m.ciudad || '', contacto },
    marca: { estilo: 'cercano', primario: c.acento, secundario: c.segundo, fondo: c.fondo, texto: c.texto, fuente_textos: letraDe(p, f.clave), ...(m.logo ? { logo_url: m.logo } : {}) },
    voz: { modo: 'ia', voz_id: voz, tono: f.tono }, musica: { pista: f.pista }, ritmo_visual: p.primera ? 'pausado' : f.ritmo, // pausado: en escenas de hasta seis segundos no hay segunda toma de cerca, que cortaba el platillo
     efecto_fotos: f.efecto,
    // Cuando una foto dura mucho, el video la repite más de cerca. Ese acercamiento lo centra en lo que cree que es el producto (el cabello, la ropa) y le cortaba los
    // ojos a la persona en 8 de las 23 del salón. Sin buscar ese punto, el acercamiento deja casi toda la parte de arriba de la foto, donde va la cara.
    ...(hayCara(p, porId(m.fotos)) ? { cortes: { encuadre: false } } : {}), subtitulos: { activo: true, estilo: 'palabra', ...(p.caja ? { titulos: 'caja' } : {}) },
    escenas: [...deFoto, { id: 'fin', rol: 'cta', duracion: 3, locucion: p.cta.voz, ...otraToma(p, 'cta'), visual: { tipo: 'motion', plantilla: 'cta', datos: { titulo: p.cta.titulo, accion: p.cta.accion, dato: contacto } } }],
    cta: { texto: p.cta.accion, dato: contacto },
  } };
}
