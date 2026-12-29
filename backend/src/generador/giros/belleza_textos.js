// Lo que la página de un salón no puede afirmar (28-dic-2026, George Márquez Salón: "alisa, fortalece y da brillo sin formol", "recuperar la salud y
// vitalidad del cabello", y nadie lo había dicho). Es la misma regla de sus publicaciones (mes/belleza.js), más lo que se dice de un tratamiento.
import { PROMESAS_SALON } from '../../mes/belleza.js';

const TRATAMIENTO = [/\bformol\b|\bformald\w*|\b(?:sin|cero|0 ?%) (?:qu[ií]micos?|parabenos|sulfatos)\b/i, /\bsalud (?:de|del|y vitalidad|capilar)\b|\bvitalidad\b|\bsan(?:ar|a)\b|\bcura(?:r|n|tiv\w*)?\b/i,
  /\brepar(?:a|an|ar|ador|adora|adores)\b(?! (?:de )?(?:tus |las |una )?u[ñn]a)|\breconstru\w*|\bfortalec\w*|\bregenera\w*|\brestaura(?:r|ci[oó]n|dor\w*)?\b|\bprev(?:iene|ienen|enir)\b/i, /\bdurader\w*|\bgarantiz\w*|\bcertificaci[oó]n\w*|\bcertificad[oa]s? (?:en|por|internacional\w*)\b/i,
  /\bequipo (?:peque[ñn]o|chico|grande|familiar|de (?:\d+|dos|tres|cuatro|cinco|seis))\b/i, /\ba\u00f1os de experiencia\b|\bm[aá]s de \d+ a\u00f1os\b/i, /\bnanopart\w*|\b(?:k|qu)eratina pura\b|\bt[eé]cnicas?\b/i, /\breduc\w* el frizz\b|\bbrillo intenso\b(?! para)|\ba profundidad\b/i];
const REGLAS = [...PROMESAS_SALON, ...TRATAMIENTO];
/** Lo que se dice de un servicio cuando nadie contó en qué consiste: qué hacer para pedirlo, nunca cómo se hace ni qué logra (28-dic-2026: la IA, a la que se le
 * pidió no inventar, contestó "planchado suave con nanopartículas" y "keratina pura"). */
const DE_SERVICIO = [[/balayage|mechas|luces|babylights|rayitos/i, 'Manda una foto de referencia y lo platicamos.'], [/color|tinte/i, 'Manda una foto del tono que buscas.'], [/keratina|queratina/i, 'Pregúntanos cómo se hace y cuánto tarda.'],
  [/nanoplast|alisad|laciad|b[oó]tox/i, 'Escríbenos y te explicamos en qué consiste.'], [/tratamiento|hidrata/i, 'Cuéntanos cómo está tu cabello y te decimos cuál.'], [/corte/i, 'Dinos cómo lo quieres o manda una foto.'], [/peinad/i, 'Para una fiesta o para un día cualquiera.'],
  [/maquilla/i, 'Cuéntanos para qué ocasión lo quieres.'], [/manicur|pedicur|u[ñn]as|gel/i, 'Elige tu color o manda el diseño que te gusta.'], [/ceja|pesta/i, 'Dinos qué forma te gusta.'], [/barba/i, 'Dinos cómo la quieres.'], [/facial/i, 'Pregúntanos en qué consiste.'], [/depila/i, 'Pregúntanos por la zona que necesitas.']];
export const SIN_PROMESA = ['Escríbenos y te contamos cómo es.', 'Pregúntanos qué incluye.', 'Platícanos qué buscas y te decimos.'];
export const neutra = (nombre, k = 0) => DE_SERVICIO.find(([x]) => x.test(String(nombre || '')))?.[1] || SIN_PROMESA[k % SIN_PROMESA.length];
/** En voz del salón y sin comillas: elogios que se da solo, rapidez y ubicación "fácil". No valen aunque una clienta lo haya dicho: va en su reseña. */
const PRESUME = /\bincre[ií]ble|\bprecios[oa]s?\b|\b(?:el|la|los|las) mejor(?:es)?\b|\baccesibles?\b|\bf[aá]cil de encontrar\b|\br[aá]pid[oa]\w*|\bsin (?:perder|p[eé]rdida de) tiempo\b|\besperas?\b|\batenci[oó]n real\b|\bempieza con (?:la )?escucha|\bpensad[oa]s? para (?:ti|que)\b|\bdiseñad[oa]s? para (?:ti|que)\b|\btodo en un (?:solo|mismo) lugar\b|\bservicios completos\b|\bsin tener que ir\b/i;
/** Un botón que abre WhatsApp dice eso, o para qué. */
const BOTON = /\bcita\b|agend|reserv|escr[ií]b|pregunt|whats|mensaje|plat[ií]ca|cu[eé]nta/i;
const TITULARES = ['Cuéntanos qué te quieres hacer', 'Manda una foto de lo que buscas y lo platicamos', 'Agenda tu cita por WhatsApp'];

/** ¿Promete algo que no está en `dicho` (sus reseñas y su historia)? */
export const prometeDeMas = (texto, dicho = '') => REGLAS.some((x) => { const h = x.exec(String(texto || '').replace(/\bno (?:\S+ ){0,3}sin (?:previa )?cita\b/gi, '')); return h && !new RegExp(h[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(dicho); });

/** Lo que sí está dicho: sus reseñas y su historia. dueno: además lo que el dueño contó de sus servicios (el brief de Ari); el de un prospecto lo escribió la IA. */
const dichoDe = (brief = {}, dueno = false) => [dueno && JSON.stringify([brief.oferta, brief.faq, brief.negocio]), brief.confianza?.historia_corta, ...(brief.confianza?.testimonios || []).map((t) => t?.texto)].filter(Boolean).join(' · ');
/** El brief y los textos de un salón, sin promesas. Ninguno de los dos se cambia: devuelve copias. dueno: el brief es de su dueño (Ari) y se respeta. */
export function cuidarSalon(brief = {}, textos = {}, { dueno = false } = {}) {
  // Google llama "centro de estética" a un salón que en su nombre dice "Salón" (George Márquez Salón).
  const deBelleza = /centro de est[eé]tica/i.test(brief.negocio?.giro_texto || '') && /\bsal[oó]n\b|peluquer/i.test(brief.negocio?.nombre || '');
  if (deBelleza) { const x = (o) => JSON.parse(JSON.stringify(o).replace(/centro de est[eé]tica/g, 'salón de belleza').replace(/Centro de est[eé]tica/g, 'Salón de belleza')); brief = { ...brief, negocio: x(brief.negocio) }; textos = x(textos); }
  const dicho = dichoDe(brief, dueno), mal = (t) => prometeDeMas(t, dicho), presume = (t) => mal(t) || PRESUME.test(t || ''), frases = (l) => l.filter((x) => typeof x !== 'string' || !presume(x));
  const suelto = (t) => (String(t || '').match(/[^.!?]+[.!?]*/g) || []).filter((f) => !presume(f)).join('').trim();
  const items = (brief.oferta?.items || []).map((x, k) => (x && typeof x === 'object' ? { ...x, descripcion_corta: x.descripcion_corta && !mal(x.descripcion_corta) ? x.descripcion_corta : neutra(x.nombre, k) } : x));
  // Su dirección no es un titular.
  const calle = String(brief.contacto?.direccion?.calle || brief.ubicacion?.calle || '').split(',')[0].trim().toLowerCase(), sirve = (t) => t && !presume(t) && !(calle.length > 5 && t.toLowerCase().includes(calle));
  const nuevos = [...TITULARES, `Tu cita en ${brief.negocio?.nombre || 'el salón'}`]; let j = 0;
  const variantes = (textos.variantes || []).map((v) => v && { ...v, titular: sirve(v.titular) ? v.titular : nuevos[j++ % nuevos.length], subtitulo: suelto(v.subtitulo), cta: BOTON.test(v.cta || '') && !presume(v.cta) ? v.cta : 'Agenda tu cita' });
  return {
    brief: dueno ? brief : { ...brief, oferta: { ...brief.oferta, items, diferenciador: suelto(brief.oferta?.diferenciador) }, faq: (brief.faq || []).filter((x) => !mal(x?.respuesta)) },
    textos: { ...textos, sobre: suelto(textos.sobre), variantes,
      ...(Array.isArray(textos.info) ? { info: frases(textos.info) } : {}), ...Object.fromEntries(['destacados', 'categorias', 'visita'].filter((k) => typeof textos[k] === 'string').map((k) => [k, frases([textos[k]])[0] || ''])),
      ...(textos.descripciones ? { descripciones: Object.fromEntries(Object.entries(textos.descripciones).map(([n, t], k) => [n, t && !mal(t) ? t : neutra(n, k)])) } : {}),
      ...(textos.diapositivas ? { diapositivas: textos.diapositivas.filter((x) => !presume(`${x?.titular} ${x?.apoyo}`)).map((x) => ({ ...x, ...(x.cta && !BOTON.test(x.cta) ? { cta: 'Agenda tu cita' } : {}) })) } : {}) },
  };
}

/* Las fotos de un salón casi siempre son verticales: en computadora, la portada de Balanza ocupa media pantalla en vez de quedar bajo las tarjetas, su foto suelta deja de ser una franja
   y la banda de Navaja es más alta. */
const CSS_CARAS = `main img{object-position:50% 18%}
@media(min-width:981px){
  body.l-balanza .bz-hero:not(.sin-foto) .bz-hero-foto{left:54%}
  body.l-balanza .bz-hero .bz-hero-foto::after{background:linear-gradient(90deg,var(--bz-tinta) 0%,transparent 22%)}
  body.l-balanza .bz-hero:not(.sin-foto) .bz-in>*{max-width:min(50%,620px)}
  body.l-balanza .bz-hero:not(.sin-foto) .bz-hero-tjs{gap:16px}
  body.l-navaja .nq-banda{height:clamp(520px,64vw,960px)}
}
body.l-balanza .bz-rejilla.c1 figure{flex:0 1 460px;margin:0 auto}
body.l-balanza .bz-rejilla.c1 img{height:auto;aspect-ratio:4/5}`;
/** En las fotos de un salón manda la cara: donde el diseño recorta una foto vertical, se queda con la parte de arriba (28-dic-2026, George Márquez Salón: dos páginas cortaban a una clienta a la altura de los ojos). */
export const conCaras = (html, brief) => (brief?.negocio?.subtipo === 'belleza' ? html.replace('</head>', `<style data-caras>${CSS_CARAS}</style></head>`) : html);
