// Las reglas que salieron de la revisión de las 30 de George Márquez Salón (29-dic-2026): otro agente las vio una por una y pasaron 7. Sebastián,
// 30-dic-2026, por voz: "con las reglas que ves que fallaron, agrégaselas al generador para que ya no vuelva a cometer los mismos errores".
// Aquí está lo que se puede comprobar sin preguntarle a nadie. Se aplica a cada publicación NUEVA al escribirla (guion.js, escribir y comprobar);
// lo ya hecho y lo escrito a mano no pasa por aquí. Lo que necesita criterio lo ve el revisor (revisor.js) y lo de las caras, caras.js.
//   1. La voz se entiende sola: quien solo oye sabe de quién y de qué se habla.
//   2. No se repite la idea de otra del mes, ni la misma cita, ni la misma invitación.
//   3. No se deduce lo que nadie dijo: qué le importó al cliente, qué pasó en la misma visita, quién cierra más tarde.
//   5. (30-dic, al revisar los 19 textos siguientes) No hace cuentas con los horarios, no pasa de dos "etiqueta a tu amiga" al mes y no escribe "escríbennos".
//   6. (30-dic, tres publicaciones de SOCO vistas por otro agente) No dice el nombre del negocio en cada frase.
//   7. (2-ene-2027, las 27 de Gertrudis Caffè) No cuenta lo que se da por hecho más de una vez, ni pone a la misma persona en más de dos.
//   4. No se hace una pregunta que el negocio no contesta: mandar a escribir para saberlo no es contestar.
import { ANGULOS_OFERTA } from './ofertas.js';

const plano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const norm = (s) => plano(s).replace(/[^a-z0-9ñ]+/g, ' ').trim();
const vocesDe = (p) => (p.escenas || []).map((e) => String(e.voz || ''));

/* ---------------- 1. La voz se entiende sola ---------------- */
/** Así empieza quien contesta o completa algo que solo está escrito en la pantalla. */
const CONTINUA = /^[¿¡"“\s]*(y(?! si )|o|pero|ni|sí|si,|también|tampoco|además|entonces|eso|esa|ese|esos|esas|ella|él|ellos|ellas|haz esto|así (se|es|va|queda|son)|nos (la|las|los|lo) |me (la|las|los) |los dos|las dos|ambos|ambas)(?![\p{L}])/iu;
const PEDAZO = /^[¿¡"“\s]*(((y|pero) )?(de la (tarde|noche|mañana|madrugada)|del? \p{L}+(\.|,? o del? ))|o (para|de|del|con|en|por)(?![\p{L}]))/iu;
const PERSONA = { ella: /\b(ella|amigas?|clientas?|mama|hijas?|hermanas?|señoras?|mujer(es)?|novia|esposa|abuela|tia|prima|chica|quien|alguien|persona|la que)\b/, el: /\b(el que|amigos?|clientes?|papa|hijos?|hermanos?|señor(es)?|hombres?|novio|esposo|abuelo|tio|primo|chico|quien|alguien)\b/ };
const DIA = /\b(lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|dia|fiesta|boda|graduacion|cumpleaños|cumpleanos|aniversario|evento|cita)\b/;
/** Lo que hace falta haber oído para que "la", "las" y "los" digan algo: algo de ese género y número, dicho antes o ahí mismo. */
const DUENO = { la: /\b(la|una|esa|esta|otra|tu|su|cada|nuestra|alguna|qué|que) (?!que\b|vez\b)[a-zñ]{3,}/, las: /\b(las|unas|esas|estas|otras|tus|sus|dos|tres|cuatro|cinco|seis|todas|muchas) [a-zñ]{3,}/, los: /\b(los|unos|esos|estos|otros|tus|sus|dos|tres|cuatro|cinco|seis|todos|muchos) (?!cuentame|cuentanos)[a-zñ]{3,}/ };
const ENCLITICO = /\b[a-zñ]{3,}(?:nos|me|te|se)(la|las|los)\b|\b(?:nos|me|te) (la|las|los) (?=[a-zñ]{3,})/g;

/** Por qué la voz no se entiende con los ojos cerrados. m: para reconocer los nombres de quienes dejaron reseña. → [motivos] */
export function vozSola(p, m = {}) {
  const voces = [...vocesDe(p), String(p.cta?.voz || '')], ultima = voces.length - 1, mal = [];
  const nombres = (m.resenas || []).map((r) => plano(r.nombre).split(' ')[0]).filter((x) => x.length > 2);
  voces.forEach((v, i) => {
    const antes = plano(voces.slice(0, i).join(' ')), aqui = plano(v), que = (t) => mal.push(`${i === ultima ? 'cierre' : `escena ${i + 1}`}: la voz no se entiende sin ver la pantalla ("${v.split(/\s+/).slice(0, 6).join(' ')}"): ${t}`);
    if (i === 0 && CONTINUA.test(v)) return que('empieza como si contestara o siguiera algo que no se ha oído; di de quién o de qué hablas');
    if (i !== ultima && PEDAZO.test(v)) return que('es un pedazo que solo completa lo escrito; dilo completo');
    const ella = /(?<!\b(por|con|de|en|sin) )\bella\b/.exec(aqui), el = /(?<!\p{L}|\b(?:por|con|de|en|sin) )él(?!\p{L})/iu.exec(v), cita = (t) => nombres.some((n) => new RegExp(`\\b${n}\\b`).test(t));
    if (ella && !PERSONA.ella.test(`${antes} ${aqui.slice(0, ella.index)}`) && !cita(`${antes} ${aqui}`)) return que('nadie ha dicho quién es "ella"');
    if (el && !PERSONA.el.test(`${antes} ${plano(v.slice(0, el.index))}`) && !cita(`${antes} ${aqui}`)) return que('nadie ha dicho quién es "él"');
    if (/^\W*(ese|aquel) dia\b/.test(aqui) && !DIA.test(antes)) return que('nadie ha dicho qué día');
    if (i === 0 && /\b(en|de|entre) (los|las) dos\b/.test(aqui)) return que('nadie ha dicho cuáles dos');
    for (const x of aqui.matchAll(ENCLITICO)) { const g = x[1] || x[2]; if (!DUENO[g].test(`${antes} ${aqui.slice(0, x.index)}`)) return que(`nadie ha dicho qué es "${g}"`); }
  });
  return mal;
}

/* ---------------- 2. Ideas repetidas ---------------- */
const VACIAS = new Set('para como este esta esto estos estas pero porque cuando donde quien algo cada todo toda todos todas nada solo tambien entre desde hasta sobre con uno unos unas del que por tus sus nuestro nuestra aqui alli asi mas muy hay son tiene tienen tenemos puede puedes quieres vamos venir cita citas escribenos mensaje mandanos cuentanos dinos agenda agendamos agendas decimos antes traes'.split(' '));
const raices = (t, fuera = VACIAS) => new Set(norm(t).split(' ').filter((w) => w.length > 3 && !VACIAS.has(w) && !fuera.has(w)).map((w) => w.replace(/(?<=[a-zñ]{3})(es|s)$/, '')));
const ideaDe = (p, fuera) => raices((p.escenas || []).map((e) => `${e.pantalla} ${e.voz}`).join(' '), fuera);
/** De los 150 guiones escritos y aprobados a mano, casi ninguna pareja del mismo mes llega a 0.4; las que el otro agente marcó como repetidas, sí. */
export const PARECIDO = 0.4;
/** Qué parte de lo que dice una ya lo dice la otra, de 0 a 1. Una lista solo nombra tres cosas: contar una de ellas a fondo no es repetirla, así que ahí se mide contra la más larga. */
export function parecido(a, b, fuera) { const x = ideaDe(a, fuera), y = ideaDe(b, fuera), n = (a.angulo === 'lista') === (b.angulo === 'lista') ? Math.min(x.size, y.size) : Math.max(x.size, y.size); return n < 8 ? 0 : [...x].filter((w) => y.has(w)).length / n; }
/** "Todas tenemos una amiga que…" salió cinco veces en un mes; en los escritos a mano hay una. */
export const POR_ETIQUETA = 2;
export const POR_CITA = 2, POR_INVITACION = 4, POR_CIERRE = 2;
/** "Manda tu foto" cierra bien una publicación; cuando la dicen catorce de treinta, es la misma catorce veces. */
const PIDE_FOTO = /\b(manda|envia|trae|sube|comparte)\w*\b(?: \w+){0,4} (foto|fotos|captura|imagen)\b|\bfotos?\b(?: \w+){0,8} (manda|envia)(nos)?(la|las)\b/;
const pideFoto = (p) => PIDE_FOTO.test(norm([...vocesDe(p), p.cta?.titulo, p.cta?.voz].join(' ')));
/** ¿Las dos salen de la misma frase de los datos? El nombre de un producto (menos de cuatro palabras) da para varias. */
export const mismaCita = (a, b) => { const [x, y] = [norm(a), norm(b)]; return Math.min(x.split(' ').length, y.split(' ').length) >= 4 && (x.includes(y) || y.includes(x)); };
/** "Etiqueta al que siempre llega tarde" cita un dato cualquiera: lo que cuenta es la gente, no ese dato. En las demás, la cita es de lo que tratan. */
export const deSuDato = (x) => !['etiqueta', 'reto', 'pregunta', 'comparacion', 'ocasion', 'para_quien'].includes(x.angulo);
/** Por qué ya hay otra igual en el mes. oferta: el texto de la promoción confirmada de la que habla; cada una lleva dos al mes y las dos dicen sus mismos datos, así que esas palabras no cuentan.
 * de: el nombre y el giro del negocio, que la voz dice en casi todas para que se entienda sola. → [motivos] */
export function repetida(p, previas = [], { oferta = '', de = '' } = {}) {
  const suyas = new Set(norm(`${oferta} ${de}`).split(' ').filter(Boolean)), mal = [], igual = previas.map((x) => ({ x, v: parecido(p, x, suyas) })).sort((a, b) => b.v - a.v)[0];
  if (igual?.v >= PARECIDO) mal.push(`repite la idea de otra ("${igual.x.tema}"): cuenta otra cosa`);
  if (deSuDato(p) && previas.filter((x) => deSuDato(x) && mismaCita(p.fuente?.cita, x.fuente?.cita)).length >= POR_CITA) mal.push(`ya hay ${POR_CITA} que salen de "${p.fuente.cita}": parte de otro dato`);
  if (pideFoto(p) && previas.filter(pideFoto).length >= POR_INVITACION) mal.push(`ya hay ${POR_INVITACION} que piden mandar una foto: invita a otra cosa`);
  if (p.angulo === 'etiqueta' && previas.filter((x) => x.angulo === 'etiqueta').length >= POR_ETIQUETA) mal.push(`ya hay ${POR_ETIQUETA} que piden etiquetar a alguien: usa otro ángulo`);
  const cierre = norm(p.cta?.voz);
  if (cierre.split(' ').length >= 4 && previas.filter((x) => norm(x.cta?.voz) === cierre).length >= POR_CIERRE) mal.push('ya hay dos que cierran con esa misma frase');
  return mal;
}

/* ---------------- 3. Lo que nadie dijo ---------------- */
const DEDUCE = [/\ben (la|una) misma (visita|cita|tarde|sesi[oó]n)\b|\bel mismo d[ií]a\b/i, /\bno (era|es|fue|habla\w*|iba) (sobre|de|del|por) (la|el|los|las|su)\b/i, /\bimporta(ron|ba|n)? (igual|lo mismo|m[aá]s)\b/i, /\b(para|a) (ella|[ée]l)\b[^.]{0,30}\b(import\w+|val(e|i[oó])|pes[oó])\b/i,
  /\b(cerramos|abrimos|atendemos) m[aá]s (tarde|temprano) que\b|\bsomos (l[oa]s|el|la) (que|[uú]nic\w+)\b|\bl[oa]s [uú]nic[oa]s que\b|\ba diferencia de otr[oa]s\b|\bcuando (los|las|todos los|todas las) dem[aá]s (ya )?(cierr\w+|cerr\w+)/i,
  /\b(el|ese) mismo (tono|color|rojo|rubio|casta[ñn]o|corte|tinte)\b|\b(tono|color|corte) es el mismo\b/i];
/** Lo que se dedujo de una reseña, de otro negocio o de dos fotos. Vale si los datos lo dicen. datos: el material, en texto. → [motivos] */
export const deduce = (p, todo, datos = '') => DEDUCE.map((re) => re.exec(todo)?.[0]).filter((x) => x && !plano(datos).includes(plano(x))).map((x) => `da por hecho algo que nadie dijo ("${x}"): cita lo que está en los datos y no lo interpretes`);

/** "Dos horas después que entre semana" (era una): el que escribe no hace cuentas con los horarios. → [motivos] */
export const cuentas = (todo, datos = '') => { const x = /\b(una|dos|tres|cuatro|media|\d+) horas? (y media )?(m[aá]s|menos|antes|despu[eé]s) (que|de lo)\b/i.exec(todo)?.[0]; return x && !plano(datos).includes(plano(x)) ? [`hace la cuenta de un horario ("${x}"): di las horas y ya`] : []; };
/** Lo que ningún negocio escribe así. "Escríbennos" y "conócenos el salón" llegaron a la voz. → [motivos] */
const MAL_ESCRITO = [/\p{L}+[aei]nnos\b/iu, /\bcon[oó]cenos (el|la|los|las)\b/i, /\bmucho (opini[oó]n|gente|calma|variedad)\b/i, /\bhora a las (dos|tres)\b/i, /\bamig[ao] que se (peine|corte|haga|arregle) y luego\b/i];
export const malEscrito = (todo) => MAL_ESCRITO.map((re) => re.exec(todo)?.[0]).filter(Boolean).map((x) => `mal escrito o se entiende otra cosa: "${x}"`);

/* ---------------- 6. Su nombre en cada frase ---------------- */
export const POR_NOMBRE = 2;
const DE_CUALQUIERA = /^(el|la|los|las|de|del|y|cafe|cafeteria|coffee|restaurante|restaurant|salon|estetica|barberia|bar|cocina|casa|taqueria|tacos|pizzeria|pizza|panaderia|pasteleria|burger|hamburguesas|studio|beauty|spa|doña|don|san|santa)$/;
/** "En SOCO… En la vitrina de SOCO… El croissant de SOCO…". → [motivos] */
export function suNombre(p, nombre) {
  const w = String(nombre || '').split(/[^\p{L}\p{N}]+/u).find((x) => x.length > 2 && !DE_CUALQUIERA.test(norm(x)));
  if (!w) return [];
  // La primera palabra de una frase lleva mayúscula aunque no sea su nombre ("Tortas calientes" en Tortas El Güero): esa no se cuenta.
  const veces = [...vocesDe(p), String(p.cta?.voz || '')].flatMap((v) => v.split(/[.!?…]+\s+/)).flatMap((v) => v.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(1)).filter((x) => /^[\p{Lu}\d]/u.test(x) && norm(x) === norm(w)).length;
  return veces > POR_NOMBRE ? [`la voz dice "${w}" ${veces} veces: una basta, dos cuando mucho`] : [];
}

/* ---------------- 4. Preguntas sin respuesta ---------------- */
const LUEGO = /\b(te (lo |la )?(explic|cont|dec|platic|dir)[a-z]*(mos|emos)|preguntanos|nos preguntas|mejor preguntar|te contestamos|te respondemos|te sacamos de la duda)\b/g;
/** "Escríbenos y te explicamos en qué consiste" no dice en qué consiste: de ahí no sale una publicación. */
export const soloManda = (cita) => { const c = norm(cita); return /^(si )?(escrib|pregunt|manda|contact|cuent|llama)\w*/.test(c) && /\b(te (lo )?(explic|cont|dec|dir)\w*mos|cuanto (tarda|cuesta|dura)|como se hace|en que consiste)\b/.test(c); };
/** Promete contestar y lo único que hace es mandar a escribir, una y otra vez. → [motivos] */
export function sinRespuesta(p) {
  if (soloManda(p.fuente?.cita)) return ['su fuente solo dice que escriban, no contesta nada: parte de un dato que sí se sepa'];
  // Un servicio del que solo se sabe el nombre: el texto manda a preguntar en qué consiste.
  if (['servicio', 'pregunta_frecuente', 'guia', 'detalle'].includes(p.angulo) && /\bte (explic|cont|dec)\w*mos (en que consiste|como se hace|que es)\b/.test(norm(`${p.texto} ${p.cta?.voz}`))) return ['no dice en qué consiste, manda a preguntarlo: de ese servicio solo se sabe el nombre, parte de otro dato'];
  const veces = [...vocesDe(p), p.cta?.voz].reduce((t, v) => t + (norm(v).match(LUEGO) || []).length, 0);
  return veces >= 2 ? ['no contesta nada: dice varias veces que lo explican por mensaje. Cuenta algo que sí esté en los datos y deja la invitación para el cierre'] : [];
}

/* ---------------- 7. Lo obvio ---------------- */
/**
 * Lo que cualquier negocio de su giro da por hecho (Gertrudis Caffè, 2-ene-2027: tres eran "para llevar", tres "comer ahí" y dos contaban sus reseñas). Sebastián: "nada
 * obvio". Se mira de qué trata, no lo que menciona de paso. `tope`: cuántas al mes de cada cosa; las básicas, además, no pasan de BASICAS entre todas.
 */
export const SERVICIOS = [
  { re: /\b(para llevar|pedir y llevar|llevar?tel[oa]|llevarsel[oa]|vaso con tapa|tapa y popote|de paso|en el auto|en el coche|sin bajarse)\b/, tope: 1, basica: 'que se puede pedir para llevar' },
  { re: /\b(terraza|aire libre|patio|jardin)\b/, tope: 2 },
  { re: /\b(abre|abrimos|abierto|cerramos|horario|de noche|medianoche|deshoras|temprano|madrug\w*)\b/, tope: 2 },
  { re: /\b(domicilio|(hasta|lleva(mos)?|envia(mos)?|entrega(mos)?)( \w+)? (a )?tu casa|hacemos (entregas|envios)|(entregas|envios?) a (tu |toda |todo |la |su |domicilio)|repartidor)\b/, tope: 1, basica: 'que lleva a domicilio' },
  { re: /\b(estaciona\w*)\b/, tope: 1, basica: 'que hay dónde estacionarse' },
  { re: /\b((para |quedarse a |quedarte a )?comer (ahi|aqui|en el (lugar|local))|(consumo|consumir|servicio|sentarse|quedarse) (ahi|aqui|en (el |la )?(lugar|local|sitio|mesa)))\b/, tope: 1, basica: 'que se puede comer ahí' },
  { re: /\b(\d+ (resenas|opiniones|estrellas)|(resenas|estrellas|calificacion) (en|de) google|cuantas resenas)\b/, tope: 1, basica: 'cuántas reseñas tiene' },
  { re: /\b((nuestra|la) direccion( completa)?$|direccion (completa|del|exacta)|como llegar|donde (estamos|queda|quedamos|encontrarnos)|(nuestra|la) ubicacion)\b/, tope: 1, basica: 'dónde está' },
];
export const BASICAS = 3;
/** De cuáles de esas cosas trata un texto. → [número en SERVICIOS] */
export const deQueServicio = (t) => { const x = norm(t); return SERVICIOS.map((s, i) => (s.re.test(x) ? i : -1)).filter((i) => i >= 0); };
const suTema = (p) => `${p.tema || ''} ${p.escenas?.[0]?.pantalla || ''}`;
/** Ya se contó eso este mes. Lo que se sale de lo básico (un horario raro, su terraza) lo cuida ideas.js. → [motivos] */
export function obvia(p, previas = []) {
  const suyas = deQueServicio(suTema(p)).filter((i) => SERVICIOS[i].basica); if (!suyas.length) return [];
  const otras = previas.map((x) => deQueServicio(suTema(x)).filter((i) => SERVICIOS[i].basica)), ya = suyas.find((i) => otras.filter((l) => l.includes(i)).length >= SERVICIOS[i].tope);
  if (ya !== undefined) return [`ya hay otra que trata de ${SERVICIOS[ya].basica}: cuenta algo que no se dé por hecho`];
  return otras.filter((l) => l.length).length >= BASICAS ? [`ya hay ${BASICAS} que solo dicen cosas que se dan por hecho (${SERVICIOS[suyas[0]].basica}): cuenta otra cosa`] : [];
}
/** La reseña de una misma clienta salió en tres, contada con otras palabras. Solo si no hay dos clientes que se llamen igual. → [motivos] */
export const POR_PERSONA = 2;
/** Su nombre, su giro, su ciudad y lo que vende: salen en todas. Un reseñador que se llame así ("Mérida Foodie") no se cuenta. */
export const deNegocio = (m = {}) => new Set(norm([m.nombre, m.giro, m.ciudad, m.direccion?.ciudad, ...(m.productos || []).map((p) => p?.nombre || p)].filter(Boolean).join(' ')).split(' '));
/** Nombres que también son palabras, o que no son de nadie: solo cuentan con mayúscula a media frase. */
const TAMBIEN_PALABRA = new Set('dulce rosa blanca blanco alma esperanza gloria pilar cielo perla flor alba abril luna domingo viernes julio sol luz mar clara paloma estrella linda bella concepcion consuelo socorro milagros mercedes angel leon moreno google user usuario cliente cafe coffee todo comida lover food guia local guide buen buena'.split(' '));
const nombraA = (p, x) => [p.texto, ...(p.escenas || []).flatMap((e) => [e.pantalla, e.voz]), p.cta?.titulo, p.cta?.voz].some((t) => String(t || '').replace(/\*/g, '').split(/[.!?…:\n]+["”»]?\s*/).some((f) => f.split(/[^\p{L}]+/u).filter(Boolean).some((w, i) => norm(w) === x && /^\p{Lu}/u.test(w) && (i > 0 || !TAMBIEN_PALABRA.has(x)))));
export function mismaPersona(p, m = {}, previas = []) {
  const nombres = (m.resenas || []).map((r) => norm(r.nombre).split(' ')[0]).filter((x, i, l) => x.length > 3 && l.filter((y) => y === x).length === 1 && !deNegocio(m).has(x));
  const cual = nombres.find((x) => nombraA(p, x) && previas.filter((y) => nombraA(y, x)).length >= POR_PERSONA);
  return cual ? [`ya hay ${POR_PERSONA} que cuentan lo que dijo ${cual[0].toUpperCase()}${cual.slice(1)}: usa otra reseña u otro dato`] : [];
}

/* ---------------- Todas ---------------- */
/** Los trabajos que un salón no puede poner en un hashtag si no los ofrece (salió #Mechas en uno que no las tiene). */
const TRABAJOS = /^(mechas|balayage|babylights|luces|extensiones|unas|uñas|manicure|pedicure|pestañas|pestanas|cejas|maquillaje|barberia|barba|depilacion|facial|faciales|masajes|spa|botox|alisado|permanente|decoloracion)$/;
const etiquetas = (t) => String(t || '').match(/#[\p{L}\p{N}_]+/gu) || [];
/** m.texto: el material en texto (guion.js, textoMaterial). → [motivos]; vacío = pasa */
export function reglas(p, m, { previas = [], datos = '' } = {}) {
  if (!p?.escenas?.length || !p.cta) return [];
  const todo = [...p.escenas.flatMap((e) => [String(e.pantalla).replace(/\*/g, ''), e.voz]), p.cta.titulo, p.cta.voz, p.texto].join('\n'), sabe = norm(datos);
  const ajenas = m.belleza ? etiquetas(p.texto).map((x) => norm(x)).filter((x) => TRABAJOS.test(x) && !sabe.includes(x)) : [];
  // Una promoción o un precio confirmado, y una fecha local, se explican por mensaje sin que falte nada: su dato es la promoción o la fecha.
  const conDato = p.oferta || ['promocion', 'precio', 'fecha_local'].includes(p.angulo);
  return [...vozSola(p, m), ...repetida(p, previas, { oferta: ANGULOS_OFERTA.includes(p.angulo) ? m.ofertas?.[0]?.texto || '' : '', de: `${m.nombre || ''} ${m.giro || ''}` }), ...deduce(p, todo, datos), ...cuentas(todo, datos), ...malEscrito(todo), ...suNombre(p, m.nombre), ...mismaPersona(p, m, previas), ...(conDato ? [] : [...sinRespuesta(p), ...obvia(p, previas)]), ...ajenas.map((x) => `el hashtag #${x} es de un servicio que no está en los datos`)];
}

/** "#Merida" y "#DisenoDeColor" con sus acentos y su ñ, como los escribe el negocio. Se corrige solo. */
export function conAcentos(texto, datos) {
  const bien = new Map(), sin = new Set();
  for (const w of String(datos || '').match(/\p{L}{3,}/gu) || []) { const l = w.toLowerCase(), k = plano(l); if (l === k) sin.add(k); else if (!bien.has(k)) bien.set(k, l); }
  return String(texto || '').replace(/#[\p{L}\p{N}_]+/gu, (h) => h.replace(/\p{Lu}?\p{Ll}+|\p{Lu}+(?!\p{Ll})/gu, (w) => { const k = plano(w), b = !sin.has(k) && w.toLowerCase() === k ? bien.get(k) : null; return !b ? w : w === w.toUpperCase() && w.length > 1 ? b.toUpperCase() : /^\p{Lu}/u.test(w) ? b[0].toUpperCase() + b.slice(1) : b; }));
}
