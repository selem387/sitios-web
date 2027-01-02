// Calificar las ideas antes de escribirlas (23-dic-2026, Sebastián, mejora 6: "Por supuesto que sí"). Antes se escribían las primeras 30
// que pasaran las revisiones, repartidas por ángulo: ninguna idea se comparaba con otra. Ahora la IA propone 60 de una línea, el
// código les pone puntos con lo que se sabe del negocio (no la IA: así se puede explicar y corregir) y solo se escriben las 30 mejores.
// Cuánto pesa cada criterio y cuántas van de cada tipo está en ideas_ajustes.js, por giro.
import { giroProbable } from '../generador/fotos_por_seccion.js';
import { pedirJSON } from '../entrevista/claude.js';
import { IDEAS, paraSalon } from './belleza.js';
import { angulosDe, cambiosEnTexto, DE_AVISO, escribir, listaDe, redactando, revisar, sinGuion, textoMaterial, textosDe } from './guion.js';
import { pesoAngulo } from './aprender.js';
import { BASICAS, deNegocio, deQueServicio, deSuDato, mismaCita, POR_CITA, POR_ETIQUETA, SERVICIOS, soloManda } from './reglas.js';
import { AJUSTES, FINOS, TIPOS } from './ideas_ajustes.js';
import { fotoPara, lasMejores, paraDetalle, repartirFotos, unaSola } from './ruta.js';

export const PROPONER = 60, MINIMO = 10;
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
const VACIAS = new Set('para como este esta esto estos estas pero porque cuando donde quien algo cada todo toda todos todas nada solo tambien entre desde hasta sobre sin con una uno unos unas los las del que por tus sus nuestro nuestra nuestros nuestras aqui alli asi mas muy hay son tiene tienen tenemos puede puedes quieres vamos venir casa'.split(' '));
/** Las palabras que dicen algo, sin acentos ni plurales. */
export const raices = (t) => new Set(norm(t).split(' ').filter((w) => (w.length > 3 || /^(pay|pan|te|gin|ron|res)$/.test(w)) && !VACIAS.has(w)).map((w) => w.replace(/(?<=[a-zñ]{3})(es|s)$/, '')));
const comunes = (a, b) => [...a].filter((w) => b.has(w)).length;
const parecidas = (a, b) => (a.size && b.size ? comunes(a, b) / Math.min(a.size, b.size) : 0);

/* ---------------- Ajustes del giro ---------------- */
export const tipoDe = (angulo) => Object.keys(TIPOS).find((t) => TIPOS[t].angulos.includes(angulo)) || 'producto';
const DEL_ESTUDIO = 0.2;
/** → { giro, puntos, cuotas, por_resena, angulos } ya con lo heredado. */
export function ajustesDe(m, ajustes = AJUSTES, pesos = null) {
  const t = norm(`${m.giro} ${m.giro_clave || ''}`), fino = FINOS.find(([, re]) => re.test(t))?.[0];
  const giro = [fino, giroProbable({ giro_texto: m.giro, giro: m.giro_clave, nombre: m.nombre })].find((g) => g && ajustes[g]) || 'general';
  const capas = [];
  for (let g = giro; g && !capas.includes(ajustes[g]); g = ajustes[g]?.hereda || (g === 'general' ? null : 'general')) if (ajustes[g]) capas.unshift(ajustes[g]);
  const junta = (k) => Object.assign({}, ...capas.map((c) => c[k])), angulos = junta('angulos');
  // Lo que se ve funcionar en su giro (m.formulas, del estudio de la mejora 5) pesa más que lo que se supuso aquí.
  for (const a of new Set((m.formulas || []).flatMap((f) => f.angulos || []))) if (angulos[a]) angulos[a] = Math.min(1, angulos[a] + DEL_ESTUDIO);
  const cuotas = junta('cuotas');
  // Y lo que mejor le ha funcionado a él y a su giro (aprender.js, mejora 10): suben o bajan sus ángulos y cuántas van de cada tipo.
  if (pesos) {
    for (const a of Object.keys(angulos)) angulos[a] = Math.min(1, angulos[a] * pesoAngulo(pesos, a));
    for (const t of Object.keys(cuotas)) { const l = TIPOS[t].angulos.map((a) => pesoAngulo(pesos, a)); cuotas[t] *= l.reduce((x, y) => x + y, 0) / l.length; }
  }
  return { giro, puntos: junta('puntos'), cuotas, angulos, por_resena: capas.reduce((v, c) => c.por_resena ?? v, 2) };
}
/** Las cuotas son de cada 30: para otra cantidad se reparten en proporción y suman exacto. */
export function cuotasPara(cuotas, cuantas) {
  const suma = Object.values(cuotas).reduce((a, b) => a + b, 0) || 1;
  const x = Object.entries(cuotas).map(([k, v]) => ({ k, v: Math.floor((v * cuantas) / suma), r: ((v * cuantas) / suma) % 1 }));
  let faltan = cuantas - x.reduce((t, y) => t + y.v, 0);
  for (const y of [...x].sort((a, b) => b.r - a.r)) if (faltan-- > 0) y.v += 1;
  return Object.fromEntries(x.map((y) => [y.k, y.v]));
}

/* ---------------- Calificación ---------------- */
/** De qué renglón del material sale la cita y cuánto respalda: su nombre o su giro casi no dicen nada; un producto o una reseña, todo. */
const RESPALDO = [[/^(Nombre|Giro):/, 0.2], [/^(Cómo se describe|Lo que más elogian):/, 0.6], [/^Foto /, 0.7]];
function respaldoDe(cita, m) {
  const c = norm(cita), l = textoMaterial(m).split('\n').filter((x) => norm(x).includes(c));
  return l.length ? Math.max(...l.map((x) => RESPALDO.find(([re]) => re.test(x))?.[1] ?? 1)) : 0;
}
/** Qué reseñas usa: la cita sale de ella, o el texto trae cinco palabras seguidas suyas o el nombre de quien la escribió (si no hay dos que se llamen igual). → [índice en m.resenas] */
export function resenasEn(cita, texto, m) {
  const t = ` ${norm(texto)} `, c = norm(cita), nombres = (m.resenas || []).map((r) => norm(r.nombre).split(' ')[0]), propias = deNegocio(m);
  return (m.resenas || []).map((r, i) => {
    const w = norm(r.texto).split(' '), nombre = nombres[i];
    if (c.split(' ').length >= 4 && w.join(' ').includes(c)) return i;
    // Quien se llama igual que el negocio, su ciudad o un producto sale en todas sin que nadie la cite (2-ene-2027).
    return (nombre.length > 3 && !propias.has(nombre) && nombres.filter((x) => x === nombre).length === 1 && t.includes(` ${nombre} `)) || w.some((_, k) => k + 5 <= w.length && t.includes(` ${w.slice(k, k + 5).join(' ')} `)) ? i : -1;
  }).filter((i) => i >= 0);
}
const DE_LUGAR = /\b(interior|terraza|fachada|barra|mesas?|patio|salon|entrada|exterior|jardin|letrero|local|consultorio|recepcion|mostrador)\b/;
/**
 * De qué trata una idea, sin las palabras que en ese negocio no distinguen nada: "coreano" en un restaurante coreano (los boneles
 * "salían" en la foto de los fideos coreanos) o "café" en una cafetería ("Café para llevar" y "Para llevar" son lo mismo).
 */
export function temaDe(idea, m) {
  const deTodas = raices(`${m.giro} ${m.nombre}`), t = raices(`${idea.tema} ${idea.concreto || ''}`), propias = new Set([...t].filter((w) => !deTodas.has(w)));
  return propias.size ? propias : t;
}
/** Las fotos de una idea, la que mejor va primero y, entre iguales, la menos usada. → [{ id, va: 0..1 }] */
export function fotosDe(idea, m, uso = new Map()) {
  const s = temaDe(idea, m), lugar = tipoDe(idea.angulo) === 'lugar' || ['ubicacion', 'servicio', 'horario'].includes(idea.angulo) || DE_LUGAR.test(norm(`${idea.tema} ${idea.concreto}`));
  return m.fotos.map((f) => {
    const nombre = raices(f.nombre), todo = raices(`${f.nombre} ${f.que}`), a = comunes(s, nombre), b = comunes(s, todo);
    const va = a ? 1 : b ? 0.8 : lugar && DE_LUGAR.test(norm(`${f.nombre} ${f.que}`)) ? 0.8 : 0;
    return { id: String(f.id), va, pedida: (idea.fotos || []).includes(String(f.id)) };
  }).sort((x, y) => y.va - x.va || (uso.get(x.id) || 0) - (uso.get(y.id) || 0) || y.pedida - x.pedida);
}
const NOMBRA_PLAN = /\b(para llevar|domicilio|desayun\w*|comida|cena\w*|terraza|estaciona\w*|vegan\w*|vegetarian\w*|cita|consulta|cumplean\w*|en familia|en pareja|con amigos|entre amigos|en grupo|primera vez)\b/;
/** Qué tan buena es una idea por sí sola, sobre 90; la novedad se suma al elegir. → { base, partes: { datos, giro, concreto, foto } } */
export function calificar(idea, m, aj = ajustesDe(m)) {
  const mat = raices(textoMaterial(m)), tema = raices(`${idea.tema} ${idea.concreto}`), dicho = `${idea.tema} ${idea.concreto} ${idea.idea}`, s = raices(dicho);
  const cosas = raices([...m.productos.map((p) => p.nombre), ...m.fotos.map((f) => f.nombre)].join(' ')), personas = raices(m.resenas.map((r) => r.nombre).join(' '));
  const numero = (dicho.match(/\d+/g) || []).some((n) => norm(textoMaterial(m)).split(' ').includes(n));
  const datos = 0.6 * respaldoDe(idea.cita, m) + 0.4 * (tema.size ? comunes(tema, mat) / tema.size : 0);
  const concreto = Math.min(1, (comunes(raices(`${idea.tema} ${idea.concreto}`), cosas) ? 0.7 : comunes(s, cosas) ? 0.4 : 0) + (numero ? 0.4 : 0) + (comunes(s, personas) ? 0.5 : 0) + (NOMBRA_PLAN.test(norm(dicho)) ? 0.3 : 0));
  // En una pregunta, una etiqueta o una duda no hace falta que la foto muestre el tema; en un platillo sí.
  const mejor = fotosDe(idea, m)[0]?.va || 0, foto = tipoDe(idea.angulo) === 'producto' ? mejor : Math.max(mejor, 0.5);
  const p = aj.puntos, r = (x) => Math.round(x * 10) / 10;
  // Lo que ya le gustó a su propia gente (m.tono.gustan) pesa más que lo que se supone de su giro.
  const partes = { datos: r(p.datos * datos), giro: r(p.giro * (idea.inspirada ? 1 : aj.angulos[idea.angulo] ?? 0.6)), concreto: r(p.concreto * concreto), foto: r(p.foto * foto) };
  return { base: r(Object.values(partes).reduce((a, b) => a + b, 0)), partes };
}

/**
 * Una idea que no pasaría las revisiones ya escrita no se propone: se revisa con las MISMAS reglas (revisar), con un texto de relleno.
 * Así, si cambian las reglas de promociones o de fechas, cambian aquí también. → [motivos]
 */
export function noSirve(idea, m, { ahora = new Date() } = {}) {
  // Con una sola foto se armaba de una escena y no pasaba ninguna idea: esos negocios se escribían sin escoger (2-ene-2027).
  const fotos = [m.fotos[0], m.fotos[1] || m.fotos[0]].filter(Boolean).map((f) => String(f.id));
  const p = { angulo: idea.angulo, tema: idea.tema, fuente: { cita: idea.cita }, escenas: fotos.map((foto, i) => ({ foto, pantalla: `Idea ${'ab'[i]}`, voz: 'Una idea' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos' },
    texto: `${idea.tema}. ${idea.concreto}. ${idea.idea}\n${'Relleno que solo completa el largo del texto. '.repeat(3)}`.slice(0, 900) };
  // Cómo está redactada la línea no importa: nadie la va a leer.
  return [...revisar(p, m, { ahora }).filter((x) => !/^frase gastada/.test(x)), ...(soloManda(idea.cita) ? ['esa cita solo dice que escriban, no da ningún dato'] : [])];
}

/** Ángulos que con el mismo tema terminan siendo la misma publicación. */
const HERMANOS = [['comparacion', 'pregunta', 'reto'], ['producto', 'antojo', 'detalle'], ['servicio', 'pregunta_frecuente', 'guia', 'horario', 'ubicacion', 'ambiente'], ['ocasion', 'para_quien', 'etiqueta']];
const hermanos = (a, b) => a === b || HERMANOS.some((h) => h.includes(a) && h.includes(b));
/** revisar() no deja dos publicaciones de reseña con la misma frase. */
const mismaFrase = (a, b) => { const [x, y] = [norm(a.cita), norm(b.cita)]; return a.angulo === 'resena' && b.angulo === 'resena' && Boolean(x && y) && (x.includes(y) || y.includes(x)); };
/**
 * El mismo servicio contado con otras palabras: en Márago salieron "Café para llevar", "Café en el auto" y "Pedacito para llevar", tres
 * publicaciones que dicen lo mismo (23-dic-2026). Se mira de qué trata la idea, no lo que menciona de paso. Cuántas van de cada uno: reglas.js, SERVICIOS.
 */
export const serviciosDe = (x) => deQueServicio(`${x.tema} ${x.concreto || ''}`);
const basica = (x) => serviciosDe(x).some((k) => SERVICIOS[k].basica);
const cabeServicio = (x, otras) => serviciosDe(x).every((k) => otras.filter((y) => serviciosDe(y).includes(k)).length < SERVICIOS[k].tope) && !(basica(x) && otras.filter(basica).length >= BASICAS);
/**
 * El mismo asunto con otras palabras: "luz para trabajar", "trabajar con buena luz" y "tu oficina con luz" eran tres (Gertrudis Caffè, 2-ene-2027). Cuenta lo que distingue a la
 * idea y no es un producto ni algo que se ve en sus fotos: de eso sí salen varias.
 */
const POR_ASUNTO = 2, DE_TODAS = raices('dia días mañana tarde noche momento siempre gente persona alguien amigo amiga amigos familia pareja plan visita vez primera mejor favorito gusta quiere pide pedir grupo');
const asuntoDe = (x, m) => { const cosas = raices([...(m.productos || []).map((p) => p.nombre), ...m.fotos.map((f) => `${f.nombre} ${f.que}`), ...(m.resenas || []).map((r) => r.nombre)].join(' ')); return [...temaDe(x, m)].filter((w) => w.length > 3 && !cosas.has(w) && !DE_TODAS.has(w)); };
/**
 * El mismo tema con otro ángulo: en Los Taquitos Árabes salió "antojo de medianoche" dos veces, y dos partían de "sin escatimar en salsa".
 */
const mismoTema = (x, y) => norm(x.tema) === norm(y.tema) || (norm(x.cita).split(' ').length >= 4 && norm(x.cita) === norm(y.cita || y.fuente?.cita) && parecidas(raices(x.tema), raices(y.tema)) >= 0.5);
const REPITE = 12; // puntos que pierde al escoger por cada una que ya va con su mismo tema; el doble si además es del mismo estilo

const comoIdea = (p) => ({ angulo: p.angulo, tema: p.tema, concreto: '', cita: p.fuente?.cita || '', fotos: (p.escenas || []).map((e) => String(e.foto)), texto: textosDe(p).join(' '), ...(p.inspirada ? { inspirada: p.inspirada } : {}) });
/**
 * Escoge las mejores respetando las cuotas; cada una se compara con las que ya van. Lo que un tipo no llena lo toman las mejores de los
 * demás, sin que ninguno pase de una vez y media su cuota mientras haya otra opción. → { elegidas, reservas } con { puntos, tipo }
 */
export function elegir(ideas, m, { cuantas = 30, previas = [], aj = ajustesDe(m) } = {}) {
  const cuota = cuotasPara(aj.cuotas, cuantas + previas.length), van = previas.map(comoIdea), elegidas = [];
  const cuenta = Object.fromEntries(Object.keys(cuota).map((k) => [k, van.filter((x) => tipoDe(x.angulo) === k).length]));
  const porResena = new Map(), uso = new Map(), sumar = (mapa, k) => mapa.set(k, (mapa.get(k) || 0) + 1);
  for (const x of van) { for (const i of resenasEn(x.cita, x.texto, m)) sumar(porResena, i); for (const f of x.fotos) sumar(uso, f); }
  const quedan = ideas.map((x) => ({ ...x, tipo: tipoDe(x.angulo), ...calificar(x, m, aj), s: temaDe(x, m), r: resenasEn(x.cita, `${x.tema} ${x.idea}`, m), de: asuntoDe(x, m) }));
  const listas = van.map((x) => ({ ...x, s: temaDe(x, m), c: norm(x.cita), de: asuntoDe(x, m) }));
  const novedad = (x) => {
    const tema = Math.max(0, ...listas.map((y) => parecidas(x.s, y.s) * (y.angulo === x.angulo ? 1 : 0.7))), cita = listas.some((y) => y.c && y.c === norm(x.cita)) ? 0.3 : 0;
    const mismo = Math.min(0.3, listas.filter((y) => y.angulo === x.angulo).length * 0.06), foto = Math.min(0.3, (uso.get(fotosDe(x, m, uso)[0]?.id) || 0) * 0.08);
    return Math.max(0, 1 - tema * 0.7 - cita - mismo - foto);
  };
  const repetida = (x) => listas.some((y) => mismoTema(x, y) || (y.angulo === x.angulo && parecidas(x.s, y.s) >= 0.75) || mismaFrase(x, y)) || listas.filter((y) => parecidas(x.s, y.s) >= 0.99).length >= 3;
  const repite = (x) => REPITE * listas.reduce((t, y) => t + (parecidas(x.s, y.s) >= 0.75 ? (hermanos(x.angulo, y.angulo) ? 2 : 1) : 0), 0);
  const inspiradas = () => listas.filter((x) => x.inspirada).length;
  const cabe = (x) => (!x.inspirada || inspiradas() < Math.floor((cuantas + previas.length) / 3)) && x.r.every((i) => (porResena.get(i) || 0) < aj.por_resena) && !repetida(x) && (!deSuDato(x) || listas.filter((y) => deSuDato(y) && mismaCita(x.cita, y.c)).length < POR_CITA) && cabeServicio(x, listas) && (x.angulo !== 'etiqueta' || listas.filter((y) => y.angulo === 'etiqueta').length < POR_ETIQUETA);
  const nueva = (x) => !x.obvia && x.de.every((w) => listas.filter((y) => y.de.includes(w)).length < POR_ASUNTO);
  const tomar = (sirve) => {
    let mejor = null;
    for (const x of quedan) if (sirve(x) && cabe(x)) { const t = x.base + aj.puntos.novedad * novedad(x), v = t - repite(x); if (!mejor || v > mejor.v) mejor = { x, t, v }; }
    if (!mejor) return false;
    const { x, t } = mejor;
    quedan.splice(quedan.indexOf(x), 1);
    const fotos = fotosDe(x, m, uso);
    elegidas.push({ ...x, puntos: Math.round(t), partes: { ...x.partes, novedad: Math.round((t - x.base) * 10) / 10 } });
    cuenta[x.tipo] = (cuenta[x.tipo] || 0) + 1; listas.push({ ...x, c: norm(x.cita) }); if (fotos[0]) sumar(uso, fotos[0].id);
    for (const i of x.r) sumar(porResena, i);
    return true;
  };
  // Lo obvio y lo que ya se contó dos veces solo entran si no alcanza con lo demás, sea del tipo que sea.
  for (const pasa of [nueva, () => true]) for (const holgura of [1, 1.5, Infinity]) while (elegidas.length < cuantas && tomar((x) => pasa(x) && (cuenta[x.tipo] < Math.ceil((cuota[x.tipo] || 0) * holgura) || holgura === Infinity)));
  const limpia = ({ s: _s, r: _r, de: _de, base, ...x }) => ({ ...x, puntos: x.puntos ?? Math.round(base) });
  return { elegidas: elegidas.map(limpia), reservas: quedan.filter((x) => !repetida(x)).sort((a, b) => Boolean(a.obvia) - Boolean(b.obvia) || b.base - a.base).map(limpia), cuotas: cuota };
}

/* ---------------- Proponer ---------------- */
const ESQ = (angulos, gustan = []) => ({ type: 'object', required: ['ideas'], properties: { ideas: { type: 'array', items: { type: 'object', required: ['angulo', 'tema', 'idea', 'concreto', 'cita', 'fotos'], properties: {
  angulo: { type: 'string', enum: angulos }, tema: { type: 'string', description: 'De qué trata, en 2 a 6 palabras' }, idea: { type: 'string', description: 'La idea en una línea, de 8 a 25 palabras: qué situación o gancho y a qué lleva' },
  concreto: { type: 'string', description: 'Lo concreto que nombra: el producto, precio, persona, plan o duda, en 1 a 6 palabras' }, cita: { type: 'string', description: 'Pedazo SEGUIDO de los datos que la respalda, de 3 a 12 palabras, copiado letra por letra' },
  fotos: { type: 'array', items: { type: 'string' }, description: 'Números de las fotos donde se ve lo que nombra, de 1 a 3; vacío si ninguna' },
  ...(gustan.length ? { inspirada: { type: 'string', enum: [...gustan.map((g) => g.id), ''], description: 'Clave de la publicación suya de la que toma la idea; vacío si de ninguna' } } : {}) } } } } });
const SISTEMA = `Eres el equipo de contenido de un negocio de México. Propones IDEAS para sus publicaciones del mes en Facebook e Instagram, de una línea cada una. No las escribes completas: después se califican y solo se escriben las mejores.
Una idea buena:
- Nombra algo concreto que está en los datos: un producto, un plan, una duda, lo que dijo un cliente. "Ven a conocernos" no es una idea; "la tostada francesa que es desayuno y parece postre" sí.
- Parte de una situación que la gente reconoce, una duda, una confesión o un consejo, no de la descripción de una foto.
- Se entiende en la primera pantalla, sin sonido.
- No es la lista de lo que se ve en una foto. Di en qué momento viene bien, para quién es o qué discusión provoca.
- No trata de los muebles, el piso, las paredes, los estantes ni la decoración: nadie va por eso. Del lugar interesa lo que la gente va a hacer ahí.
- Sirve cualquier día: nada de fechas, temporadas ni fiestas.
- Una reseña se cita, no se le agrega nada: si el cliente no dijo que se sorprendió, no lo digas.
- La contestan los datos: si la duda solo se resuelve escribiéndole al negocio, no es una idea.
- Es distinta de las demás: otro producto, otra situación u otra persona. No des la misma idea con otras palabras.
- NADA OBVIO. Quien la ve ya sabe qué es este negocio: no le cuentes que vende lo que vende, que se puede pedir y llevar, que se puede quedar ahí, cuántas reseñas tiene, dónde está ni qué hay en la lista. Eso se menciona de paso; la idea es otra. Pregúntate: "¿esto lo podría publicar igual cualquier otro negocio como este?" Si sí, busca lo que solo se ve, se dice o pasa en este.
REGLA DURA: solo puedes usar lo que está en los datos. No inventes ingredientes, precios, promociones, servicios ni horarios. En cita copia tal cual un pedazo seguido de los datos, de 3 a 12 palabras; si no existe, la idea no sirve.
Promociones y eventos: solo si el negocio los publicó hace poco Y su publicación dice que se repiten. Si no hay fecha, no los uses. No pongas precios que no estén confirmados.
Las que son para compartir hacen pensar en una persona ("el que siempre dice que no tiene hambre") y la llevan a algo del negocio.`;
const SISTEMA_SALON = paraSalon(SISTEMA, IDEAS);

/** Lo que dejaron las otras mejoras en el material, si está: las fórmulas de su giro, lo que más elogian y las dudas de sus reseñas, y lo que más gustó en sus redes. */
const pistas = (m) => [m.formulas?.length && `LO QUE FUNCIONA EN SU GIRO (copia la forma, nunca el contenido: lo que diga sale de los datos)\n${m.formulas.map((f) => `- ${f.nombre}: ${f.gancho}${f.angulos?.length ? ` (ángulos: ${f.angulos.join(', ')})` : ''}`).join('\n')}`,
  m.elogios?.length && `LO QUE MÁS ELOGIAN SUS CLIENTES, de más a menos: empieza por ahí\n${m.elogios.map((x) => `- ${x}`).join('\n')}`,
  m.dudas?.some((x) => !soloManda(x.respuesta)) && `DUDAS QUE FRENAN A LA GENTE: una idea para cada una, con la respuesta de al lado; nunca digas que alguien se quejó\n${m.dudas.filter((x) => !soloManda(x.respuesta)).map((x) => `- ${x.duda} Respuesta en los datos: "${x.respuesta}"`).join('\n')}`,
  m.tono?.gustan?.length && `LO QUE MÁS LE GUSTA A SU GENTE (sus publicaciones con más reacciones): una de cada tres ideas parte de una de estas, con otro producto o momento, y lleva su clave en inspirada\n${m.tono.gustan.map((g) => `${g.id}. ${g.texto}`).join('\n')}`].filter(Boolean).map((x) => `${x}\n\n`).join('');

// Los precios y las promociones confirmadas (m.ofertas, mejora 2) ya se escriben aparte y primero: cuentan en su cuota y aquí no se proponen.
const angulosPosibles = (m) => Object.keys(angulosDe(m)).filter((a) => a !== 'precio' && !(a === 'promocion' && m.ofertas) && (m.horarios || a !== 'horario') && (m.resenas.length || a !== 'resena') && (m.publicaciones.some((p) => p.fecha) || !['promocion', 'evento'].includes(a)));
const limpiar = (x) => ({ angulo: x.angulo, tema: sinGuion(x.tema).trim().slice(0, 80), idea: sinGuion(x.idea).trim().slice(0, 260), concreto: sinGuion(x.concreto).trim().slice(0, 80), cita: String(x.cita || '').trim(), fotos: (Array.isArray(x.fotos) ? x.fotos : [x.fotos]).map((f) => String(f ?? '').replace(/\D/g, '')).filter(Boolean), ...(/^G\d$/.test(x.inspirada) ? { inspirada: x.inspirada } : {}) });
const OBVIAS = `Alguien propuso ideas para las publicaciones de un negocio. Tú no las escribiste. Lee cada una como quien va pasando videos en su teléfono y ya sabe qué tipo de negocio es.
- nuevo: lo que se lleva quien la ve y no sabía ya por saber qué tipo de negocio es: una situación en la que se reconoce, una opinión que divide, algo que solo pasa o se dice en este, un consejo que sí cambia lo que va a pedir o a hacer. En pocas palabras; vacío si no hay nada.
- obvia: true si cualquier otro negocio como este podría publicarla igual sin cambiarle más que el nombre, si solo avisa de algo que se da por hecho (que vende lo que vende, que se puede pedir y llevar, que se puede quedar ahí, que viene en un vaso con tapa, cuántas reseñas tiene, dónde está), si lee la lista de lo que vende, o si promete algo que no sabías y lo que da es eso.
- por: si es obvia, por qué, en menos de 12 palabras.
Un producto común no hace obvia a una idea: lo que cuenta es lo que se dice de él. "Tenemos café y también pan" es obvia; "el que solo venía por un café y pidió pan para la mesa" no.`;
/** Marca en cada idea por qué es obvia (x.obvia). La que no contesta se queda como estaba: también la mira el revisor del guion. Cambia ideas. */
export async function marcarObvias(ideas, m, { pedir = pedirJSON, log = () => {} } = {}) {
  if (!ideas.length) return ideas;
  const r = await pedir({ system: OBVIAS, contenido: `NEGOCIO: ${m.nombre} (${m.giro})\n\nIDEAS\n${ideas.map((x, i) => `${i + 1}. ${x.angulo} | ${x.tema} | ${x.idea} | lo concreto: ${x.concreto}`).join('\n')}`, max_tokens: 9000, timeoutMs: 180000,
    schema: { type: 'object', required: ['juicio'], properties: { juicio: { type: 'array', items: { type: 'object', required: ['numero', 'nuevo', 'obvia'], properties: { numero: { type: 'number' }, nuevo: { type: 'string' }, obvia: { type: 'boolean' }, por: { type: 'string' } } } } } } }).catch((e) => { log(`ideas obvias: ${e.message}`); return null; });
  const l = listaDe(r?.data, 'juicio').filter((y) => y && typeof y === 'object');
  for (const y of l) { const x = ideas[Number(y.numero) - 1]; if (x && (y.obvia === true || y.obvia === 'true')) x.obvia = String(y.por || 'cualquier otro negocio como este podría decirlo').replace(/\s+/g, ' ').trim().slice(0, 140); }
  if (l.length < ideas.length) log(`ideas obvias: contestó ${l.length} de ${ideas.length}`);
  return ideas;
}
/** Pide las ideas por tipos, dos pedidos a la vez, y deja fuera las que no pasarían las revisiones. Si quedan pocas, pide una vez más. → [{ n, ...idea }] */
export async function proponer(m, { cuantas = PROPONER, previas = [], pedir = pedirJSON, aj = ajustesDe(m), ahora = new Date(), log = () => {}, extra = '' } = {}) {
  const gustan = m.tono?.gustan || [], posibles = angulosPosibles(m), buenas = [], fallas = [], pide = redactando(pedir, log);
  const tanda = async (cuotas) => {
    const tipos = Object.entries(cuotas).filter(([t, n]) => n > 0 && TIPOS[t].angulos.some((a) => posibles.includes(a)));
    if (!tipos.length) return;
    const angulos = tipos.flatMap(([t]) => TIPOS[t].angulos.filter((a) => posibles.includes(a) && (aj.angulos[a] ?? 0.6) > 0));
    const ya = [...previas.map((p) => `- ${p.angulo} | ${p.tema}`), ...buenas.map((x) => `- ${x.angulo} | ${x.tema}`)];
    const contenido = `DATOS DEL NEGOCIO\n${textoMaterial(m)}${m.horarios ? '' : '\nHorario: sus datos no coinciden, NO menciones días ni horas de apertura.'}\n\n${extra ? `${extra}\n\n` : ''}${pistas(m)}CUÁNTAS IDEAS DE CADA TIPO\n${tipos.map(([t, n]) => `- ${n} de ${(m.belleza && TIPOS[t].salon) || TIPOS[t].que}. Ángulos: ${TIPOS[t].angulos.filter((a) => angulos.includes(a)).map((a) => `${a} (${angulosDe(m)[a]})`).join('; ')}`).join('\n')}\n\n`
      + `${m.resenas.length ? `Reparte las reseñas: ninguna en más de ${aj.por_resena} ideas.\n` : ''}${ya.length ? `YA ESTÁN (no las repitas)\n${ya.join('\n')}\n\n` : ''}${fallas.length ? `ESTAS NO SIRVIERON, no repitas el error\n${fallas.slice(-10).join('\n')}\n\n` : ''}Propón ${tipos.reduce((t, [, n]) => t + n, 0)} ideas.`;
    const o = { system: (m.belleza ? SISTEMA_SALON : SISTEMA) + cambiosEnTexto(m.cambios), contenido, schema: ESQ(angulos, gustan), max_tokens: 9000, timeoutMs: 240000 };
    let l = listaDe((await pide(o)).data, 'ideas');
    if (!l.length) l = listaDe((await pide(o)).data, 'ideas');
    for (const x of l.map(limpiar)) {
      const mal = !posibles.includes(x.angulo) ? [`ángulo que no va: ${x.angulo}`] : buenas.some((y) => y.angulo === x.angulo && norm(y.tema) === norm(x.tema)) ? ['repetida'] : noSirve(x, m, { ahora });
      if (mal.length) fallas.push(`${x.tema}: ${mal.join('; ')}`); else buenas.push(x);
    }
  };
  const c = cuotasPara(aj.cuotas, cuantas);
  // Con tres reseñas no salen diez ideas distintas de reseñas: las que sobran se piden de producto.
  const tope = m.resenas.length * aj.por_resena + (m.calificacion ? 2 : 0);
  if (c.resena > tope) { c.producto = (c.producto || 0) + c.resena - tope; c.resena = tope; }
  // Otra lectura, sin haberlas escrito, separa las que no le dicen nada nuevo a nadie; las que faltan se piden otra vez sabiendo por qué no sirvieron.
  const vistas = new Set(), sinObvias = async () => { const van = buenas.filter((x) => !vistas.has(x)); van.forEach((x) => vistas.add(x)); await marcarObvias(van, m, { pedir: pide, log }); for (const x of van) if (x.obvia) fallas.push(`${x.tema}: es obvia, ${x.obvia}`); };
  const parte = (ts) => Object.fromEntries(Object.entries(c).filter(([t]) => ts.includes(t)));
  const r = await Promise.allSettled([tanda(parte(['producto', 'oferta'])), tanda(parte(['resena', 'duda', 'compartir', 'lugar']))]);
  for (const x of r) if (x.status === 'rejected') log(`ideas: ${x.reason?.message}`);
  await sinObvias();
  const sirven = () => buenas.filter((x) => !x.obvia);
  if (sirven().length < cuantas * 0.75) {
    const hay = (t) => sirven().filter((x) => tipoDe(x.angulo) === t).length;
    await tanda(Object.fromEntries(Object.entries(c).map(([t, n]) => [t, Math.max(0, n - hay(t))]))).catch((e) => log(`ideas: ${e.message}`));
    await sinObvias();
  }
  log(`ideas: ${buenas.length} sirven de ${buenas.length + fallas.length} propuestas (${Object.keys(c).map((t) => `${t} ${buenas.filter((x) => tipoDe(x.angulo) === t).length}`).join(', ')})`);
  if (buenas.some((x) => x.obvia)) log(`ideas: ${buenas.filter((x) => x.obvia).length} son obvias y solo entran si falta con qué llenar el mes`);
  for (const f of fallas) log(`idea que no sirve: ${f}`);
  return buenas.map((x, i) => ({ n: i + 1, ...x }));
}

/* ---------------- Repartirlas a quien escribe ---------------- */
/**
 * La fila de ideas para escribir(). Una idea que no sale se intenta otra vez con lo que falló; si tampoco, entra la mejor de reserva de
 * su tipo que todavía quepa. Si esa tampoco sale, o ya no hay, escribir() sigue como siempre: un mes no se queda corto por esto.
 */
export function fila({ elegidas, reservas }, m, { previas = [], aj = ajustesDe(m) } = {}) {
  const hechas = new Set(previas.map((p) => p.idea?.n).filter(Boolean)), cola = intercalar(elegidas.filter((x) => !hechas.has(x.n))), res = reservas.filter((x) => !hechas.has(x.n)), vuelo = new Map(), intentos = new Map(), motivos = new Map(), uso = new Map(), dadas = previas.map(comoIdea);
  for (const p of previas) for (const id of p.ruta === 'graficos' ? new Set((p.escenas || []).map((e) => String(e.foto))) : (p.escenas || []).map((e) => String(e.foto))) uso.set(id, (uso.get(id) || 0) + 1);
  const cuantasDe = (ps) => { const c = new Map(); for (const p of ps) for (const i of resenasEn(p.fuente?.cita, textosDe(p).join(' '), m)) c.set(i, (c.get(i) || 0) + 1); return c; };
  const cabe = (x, ya) => { const c = cuantasDe(ya); return cabeServicio(x, [...ya, ...cola, ...vuelo.values()]) && !resenasEn(x.cita, `${x.tema} ${x.idea}`, m).some((i) => (c.get(i) || 0) >= aj.por_resena) && ![...ya.map(comoIdea), ...cola, ...vuelo.values()].some((y) => mismaFrase(x, y) || mismoTema(x, y) || (y.angulo === x.angulo && parecidas(temaDe(x, m), temaDe(y, m)) >= 0.75)); };
  // Con buenas fotos (ruta.js) cada idea ya va con sus tres: primero en la que se ve y luego, de las menos usadas, las que mejor la acompañan.
  const repartidas = previas.map((p) => ({ escenas: p.escenas }));
  const suyas = (van) => { const abre = van[0], l = repartirFotos(abre ? m.fotos.filter((f) => String(f.id) !== abre) : m.fotos, 1, { ya: repartidas, porUna: abre ? 2 : 3, primera: Boolean(m.primeras) })[0] || [], tres = [...(abre ? [abre] : []), ...l]; repartidas.push({ escenas: tres.map((foto) => ({ foto })) }); return tres; };
  // Con pocas, la única foto de cada video se escoge antes de escribirla (2-ene-2027): se escribía sin saber cuál era y salía "galleta" sobre una taza, o sin ninguna.
  const suFoto = new Map(), deAntes = previas.filter((p) => p.detalle).map((p) => String(p.escenas?.[0]?.foto));
  const laSuya = (x, van) => { if (!suFoto.has(x.n)) { const id = fotoPara(m.fotos, { van, uso, cerca: [...deAntes, ...suFoto.values()].slice(-3) }); suFoto.set(x.n, id); uso.set(id, (uso.get(id) || 0) + 1); } return suFoto.get(x.n); };
  const conQueFotos = (van, x) => {
    if (m.ruta === 'graficos') { const id = unaSola(m.fotos) ? String(paraDetalle(m.fotos)[0]?.id) : laSuya(x, van), f = m.fotos.find((y) => String(y.id) === id); return `su foto: ${id}${f?.nombre ? ` (${f.nombre})` : ''}, detrás de la escena 1 o de la 2${van.includes(id) ? '' : '; lo que la idea nombra no se ve en ella: en esas dos no lo nombres, empieza por la situación'}`; }
    if (m.ruta === 'fotos') return `sus fotos: ${suyas(van).join(', ')}. Escribe cada escena para la suya, en el orden que mejor cuente la idea${van.length ? '' : '; lo que la idea nombra no se ve en ninguna: no lo pongas en pantalla'}`;
    return van.length ? `fotos donde se ve: ${van.join(', ')}` : 'ninguna foto lo muestra: que lo diga la voz, y usa fotos del lugar o de otras cosas sin nombrarlas en pantalla';
  };
  return {
    /** Las siguientes; [] si las que faltan ya se están escribiendo; null si ya no hay ideas. */
    tomar(faltan, n = 4) {
      const cuantas = Math.max(0, Math.min(n, faltan - vuelo.size)), l = [];
      // Las primeras se ven una tras otra: dos de tres hablaban de las mismas barras de proteína (Café Orgánico, 30-dic-2026). Mientras haya de otra cosa, va esa.
      const otraCosa = (x) => !dadas.some((y) => y.n !== x.n && comunes(temaDe(x, m), temaDe(y, m)));
      // La primera decide si sigue: nada de horarios ni promociones y, con buenas fotos, una que salga en las mejores (31-dic-2026).
      const mejores = m.primeras && m.ruta === 'fotos' ? new Set(lasMejores(m.fotos).slice(0, Math.max(3, Math.ceil(m.fotos.length / 3))).map((f) => String(f.id))) : null, seVe = (x) => !mejores || fotosDe(x, m, uso).some((y) => y.va > 0 && mejores.has(y.id)), noAvisa = (x) => !DE_AVISO.has(x.angulo);
      const cual = () => { for (const sirve of [(x) => noAvisa(x) && otraCosa(x) && seVe(x), (x) => noAvisa(x) && otraCosa(x), noAvisa, otraCosa]) { const i = cola.findIndex(sirve); if (i >= 0) return i; } return 0; };
      while (cola.length && l.length < cuantas) { const i = m.primeras ? cual() : 0; l.push(...cola.splice(i, 1)); if (m.primeras) dadas.push(l.at(-1)); }
      for (const x of l) vuelo.set(x.n, x);
      return l.length ? l : vuelo.size ? [] : null;
    },
    encargo(l) {
      return `IDEAS QUE TE TOCAN\n${l.map((x) => { const f = fotosDe(x, m, uso), van = f.filter((y) => y.va > 0).slice(0, 4).map((y) => y.id); if (m.ruta !== 'graficos') for (const id of van.slice(0, 1)) uso.set(id, (uso.get(id) || 0) + 1);
        return `Idea ${x.n}. ángulo ${x.angulo} | tema: ${x.tema} | ${x.idea} | lo concreto: ${x.concreto} | fuente.cita: ${x.cita} | ${conQueFotos(van, x)}${x.inspirada ? ` | inspirada: ${x.inspirada}` : ''}${x.obvia ? ` | OJO, así como está es obvia (${x.obvia}): cuéntala desde algo que no se dé por hecho` : ''}${motivos.has(x.n) ? ` | YA SE INTENTÓ Y NO PASÓ: ${motivos.get(x.n)}` : ''}`; }).join('\n')}\n\n`
        + `Estas ideas ya se escogieron entre muchas. Escribe UNA publicación por cada una, en el mismo orden, con su número en idea y con ese ángulo, tema y fuente.cita. La primera pantalla se entiende sin sonido y nombra lo concreto o la situación. No cites ni nombres una reseña que la idea no pida.`;
    },
    esquema: (esq) => { const it = esq.properties.publicaciones.items; return { ...esq, properties: { publicaciones: { type: 'array', items: { ...it, required: ['idea', ...it.required], properties: { idea: { type: 'number', description: 'Número de la idea que escribe' }, ...it.properties } } } } }; },
    /** Le pone a una publicación la idea de la que salió: por el número o, si se perdió al corregirla, por su cita o su tema. */
    ligar(p, numero, l) {
      const libre = l.filter((x) => vuelo.has(x.n)), x = libre.find((y) => y.n === Number(numero)) || libre.find((y) => y.angulo === p.angulo && (norm(y.cita) === norm(p.fuente?.cita) || norm(y.tema) === norm(p.tema)));
      return x ? { ...p, ...(m.ruta === 'graficos' && suFoto.has(x.n) ? { detalle: true, escenas: p.escenas.map((e) => ({ ...e, foto: suFoto.get(x.n) })) } : {}), angulo: x.angulo, tema: x.tema, ...(x.inspirada ? { inspirada: x.inspirada } : {}), idea: { n: x.n, tipo: x.tipo, puntos: x.puntos, partes: x.partes } } : p;
    },
    /** Además de las revisiones de siempre: que ninguna reseña salga de más, ni siquiera de pasada. → [motivos] */
    revisar(p, ya) {
      const c = cuantasDe(ya);
      return resenasEn(p.fuente?.cita, textosDe(p).join(' '), m).filter((i) => (c.get(i) || 0) >= aj.por_resena).map((i) => `la reseña de ${m.resenas[i].nombre || 'ese cliente'} ya salió en ${aj.por_resena} publicaciones: no la cites ni la nombres`);
    },
    /** Lo que quedó de una tanda: las que salieron se cierran y las demás vuelven a la fila o ceden su lugar. `ya`: todas las que van. */
    cerrar(l, salieron, rechazos = [], ya = []) {
      const si = new Set(salieron.map((p) => p.idea?.n));
      for (const x of l) {
        vuelo.delete(x.n);
        if (si.has(x.n)) continue;
        intentos.set(x.n, (intentos.get(x.n) || 0) + 1);
        const por = rechazos.filter((t) => t.startsWith(`${x.tema}:`)).map((t) => t.slice(x.tema.length + 1).trim()).join('; ');
        if (intentos.get(x.n) < 2) { if (por) motivos.set(x.n, por.slice(0, 300)); cola.push(x); continue; }
        if (x.reserva) continue;
        const libres = res.filter((y) => cabe(y, ya)), otra = libres.find((y) => y.tipo === x.tipo) || libres[0];
        if (otra) { res.splice(res.indexOf(otra), 1); cola.push({ ...otra, reserva: true }); }
      }
    },
  };
}
/** Un tipo tras otro, para que cada tanda de cuatro salga variada; dentro de su tipo, primero la de más puntos. */
function intercalar(l) {
  const por = Map.groupBy(l, (x) => x.tipo), total = (t) => por.get(t).length;
  return [...por.keys()].flatMap((t) => por.get(t).map((x, i) => ({ x, lugar: (i + 0.5) / total(t) }))).sort((a, b) => a.lugar - b.lugar).map((y) => y.x);
}

/**
 * Lo mismo que escribir(), con las ideas calificadas por delante. `plan`: las que ya se habían calificado (si el servidor se reinició a la
 * mitad no se proponen otra vez). Con pocas publicaciones por escribir, o si no salen ideas suficientes, escribe como siempre. `deMes`: aunque
 * ahora se escriban menos, se escogen las de tantas; así las primeras tres de un mes son de las mejores y las demás ya quedan escogidas.
 */
export async function escribirConIdeas(m, { plan = null, alPlan = null, escribe = escribir, extra = '', deMes = 0, ...o } = {}) {
  const { cuantas: ahorita = 30, previas = [], pedir = pedirJSON, ahora = new Date(), log = () => {}, pesos = null } = o, aj = ajustesDe(m, AJUSTES, pesos), cuantas = Math.max(ahorita, deMes);
  if (!plan?.elegidas?.length && cuantas < MINIMO) return escribe(m, o);
  if (!plan?.elegidas?.length) {
    const ideas = await proponer(m, { cuantas: Math.max(PROPONER, cuantas * 2), previas, pedir, aj, ahora, log, extra }).catch((e) => { log(`ideas: ${e.message}`); return []; });
    if (ideas.length < cuantas / 2) { log(`ideas: solo ${ideas.length} sirven; se escribe como siempre`); return escribe(m, o); }
    plan = { giro: aj.giro, propuestas: ideas.length, ...elegir(ideas, m, { cuantas, previas, aj }) };
    for (const x of plan.elegidas) log(`idea ${x.n} | ${x.puntos} puntos ${JSON.stringify(x.partes)} | ${x.tipo} | ${x.angulo} | ${x.tema} | ${x.idea}`);
    for (const x of plan.reservas) log(`idea ${x.n} fuera | ${x.puntos} puntos | ${x.tipo} | ${x.angulo} | ${x.tema}`);
    log(`ideas: ${plan.elegidas.length} elegidas de ${ideas.length} con los ajustes de ${aj.giro}; ${Object.keys(plan.cuotas).map((t) => `${t} ${plan.elegidas.filter((x) => x.tipo === t).length}/${plan.cuotas[t]}`).join(', ')}`);
    await alPlan?.(plan);
  }
  return escribe(m, { ...o, ideas: fila(plan, m, { previas, aj }) });
}
