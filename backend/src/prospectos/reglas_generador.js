// El botón "Al generador" se aplica de verdad (27-dic-2026, Sebastián por voz: "Sí, por favor, adelante, te autorizo").
// Un pedido marcado así pasa por estos pasos, uno a la vez y de fondo:
//   1. Escribir   la IA saca la regla general que hay detrás del pedido y cómo aplicarla (reglas_activas.js: cambio de
//                 palabras, estilos de una plantilla, indicación para la IA que escribe, y qué comprobar en la revisión).
//   2. Probar     en sitios de muestra: una copia de la página donde salió el problema (como estaba antes del arreglo) y
//                 páginas de prueba de otras plantillas (prueba_plantillas.js), en celular y computadora. Nunca se toca
//                 la página de un negocio. Cada parte de la regla tiene que arreglar el problema y no dañar lo demás;
//                 la que no, se cae. Si no queda ninguna, se intenta hasta tres veces con lo que falló, y si no, no entra.
//   3. Activar    vale para las páginas que se generen desde ese momento. Las ya hechas no cambian.
//   4. Comprobar  se arma una página nueva de muestra con la regla puesta, que queda a la vista.
//   5. Avisar     un mensaje corto en su Telegram interno, con botón para quitarla o volver a probar.
// Si contradice una regla activa no entra sola: se le pregunta cuál se queda. Una regla fija del generador (código) no se
// cambia por aquí. "Solo este sitio" no hace nada de esto; si cambia de opinión, la regla que salió de ese pedido se quita.
// Se guarda todo en prospeccion.reglas_candidatas (la misma tabla de la evaluación diaria). Un reinicio no pierde nada.
// Interruptor: REGLAS_GENERADOR=0 la apaga. Tope de IA por regla: REGLAS_TOPE_USD (0.60).
import fs from 'node:fs/promises';
import path from 'node:path';
import * as pdb from './db.js';
import { config } from '../config.js';
import { migrarReglas, REGLAS_VIGENTES } from './reglas_candidatas.js';
import { palabrasDe } from './pedidos.js';
import { veces } from './texto_literal.js';
import { conReglas, cssDeRegla, fijarReglas, reglasActivas, reglasDe, protegidosDe, instrucciones } from '../generador/reglas_activas.js';
import { medir, nuevoGasto, usd } from '../mes/gasto.js';

const plano = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const L = (t) => console.log(`[reglas generador] ${t}`);
const corto = (s, n) => (s == null ? '' : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const TOPE = () => Number(process.env.REGLAS_TOPE_USD || 0.6);
export const activo = () => process.env.REGLAS_GENERADOR !== '0' && pdb.activo();
const LETRAS_MUESTRA = ['AG', 'AI', 'AJ', 'AK', 'CD', 'CE', 'Z', 'O'];

let listo = false;
export async function migrar({ q = pdb.q } = {}) {
  if (listo) return;
  await migrarReglas({ q });
  await q(`ALTER TABLE prospeccion.reglas_candidatas ADD COLUMN IF NOT EXISTS efecto jsonb, ADD COLUMN IF NOT EXISTS prueba jsonb, ADD COLUMN IF NOT EXISTS explicacion text,
    ADD COLUMN IF NOT EXISTS usd numeric NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS intentos int NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS contra int, ADD COLUMN IF NOT EXISTS activada timestamptz`);
  listo = true;
}

/** Pone en memoria las reglas activas (al arrancar y cada vez que cambia una). */
export async function cargar({ q = pdb.q } = {}) {
  await migrar({ q });
  const filas = (await q(`SELECT id, regla, efecto FROM prospeccion.reglas_candidatas WHERE estado='aplicada' AND efecto IS NOT NULL ORDER BY id`)).rows || [];
  fijarReglas(filas);
  return filas.length;
}

/* ------------------------------ Fila ------------------------------ */

/** Mete a la fila la instrucción `grupo` (el pedido que Sebastián marcó). → {id, estado, nueva} | null */
export async function encolarPedido(grupo, { q = pdb.q, empezar = true, ensayo = false } = {}) {
  await migrar({ q });
  const ps = (await q(`SELECT id, pedido, folio, giro, letra FROM prospeccion.pedidos_operadora WHERE coalesce(grupo, id) = (SELECT coalesce(grupo, id) FROM prospeccion.pedidos_operadora WHERE id=$1) ORDER BY id`, [Number(grupo)])).rows || [];
  if (!ps.length) return null;
  const uno = (k) => [...new Set(ps.map((p) => p[k]).filter(Boolean))], clave = `${ensayo ? `ensayo${ensayo === true ? '' : ensayo}` : 'pedido'}-${ps[0].id}`;
  const r = await q(`INSERT INTO prospeccion.reglas_candidatas (clave, regla, alcance, por_que, pedidos, negocios, giros, letras, estado)
    VALUES ($1,$2,'ambos',$3,$4,$5,$6,$7,'en_fila')
    ON CONFLICT (clave) DO ${ensayo ? 'NOTHING' : "UPDATE SET estado='en_fila', intentos=0, pedidos=$4, actualizado=now() WHERE reglas_candidatas.estado NOT IN ('en_fila','probando','aplicada','pregunta')"} RETURNING id, estado`,
  [clave, corto(ps[0].pedido, 400), ensayo ? 'ensayo: se prueba sin activarse ni avisar' : 'Sebastián la mandó al generador', ps.map((p) => p.id), uno('folio').length || 1, uno('giro'), uno('letra')]);
  const f = r.rows?.[0] || (await q(`SELECT id, estado FROM prospeccion.reglas_candidatas WHERE clave=$1`, [clave])).rows?.[0];
  if (r.rows?.length && empezar) trabajar().catch((e) => console.error('[reglas generador]', e.message));
  return f ? { ...f, nueva: Boolean(r.rows?.length) } : null;
}

/** Cambió a "Solo este sitio": se quita lo que haya salido de ese pedido. → la regla que estaba activa | null */
export async function retirarPedido(grupo, { q = pdb.q } = {}) {
  await migrar({ q });
  const r = (await q(`SELECT id, estado FROM prospeccion.reglas_candidatas WHERE clave = 'pedido-' || (SELECT coalesce(grupo, id) FROM prospeccion.pedidos_operadora WHERE id=$1) AND estado IN ('en_fila','probando','aplicada','pregunta')`, [Number(grupo)])).rows?.[0];
  if (!r) return null;
  await poner(r.id, 'quitada', { q });
  return r.estado === 'aplicada' ? r : null;
}

async function poner(id, estado, { q = pdb.q, ...campos } = {}) {
  const k = Object.keys(campos), v = k.map((x) => (campos[x] && typeof campos[x] === 'object' && !(campos[x] instanceof Date) ? JSON.stringify(campos[x]) : campos[x]));
  await q(`UPDATE prospeccion.reglas_candidatas SET estado=$2, actualizado=now()${estado === 'aplicada' ? ', activada=now()' : ''}${k.map((x, i) => `, ${x}=$${i + 3}`).join('')} WHERE id=$1`, [id, estado, ...v]);
  await cargar({ q });
}
const leer = async (id, q) => (await q(`SELECT * FROM prospeccion.reglas_candidatas WHERE id=$1`, [Number(id)])).rows?.[0] || null;

/* ------------------------------ 1. Escribir ------------------------------ */

const ESQUEMA = {
  type: 'object',
  properties: {
    clase: { type: 'string', enum: ['regla', 'solo_de_ese_negocio', 'necesita_programacion'], description: 'regla: hay un problema general y se arregla con al menos una de las cuatro formas. solo_de_ese_negocio: el cambio solo tiene sentido ahí (su teléfono, un platillo suyo mal leído). necesita_programacion: es general, pero pide algo que ninguna de las cuatro formas puede hacer (una sección nueva, otro orden, una función).' },
    regla: { type: 'string', description: 'La regla general, en una frase sencilla en español, sin nombres ni datos del negocio. Máximo 200 caracteres.' },
    explicacion: { type: 'string', description: 'Para Sebastián, que no programa: qué va a cambiar en las páginas nuevas, en una o dos frases cortas, con un ejemplo. Sin palabras técnicas. Si no es regla, por qué.' },
    igual_a: { type: 'integer', description: 'Número de la regla activa que ya hace lo mismo; 0 si ninguna.' },
    contradice: { type: 'integer', description: 'Número de la regla activa que pide LO CONTRARIO (no se pueden cumplir las dos); 0 si ninguna.' },
    contradice_fija: { type: 'string', description: 'Copia aquí la regla fija que pide lo contrario; vacío si ninguna.' },
    textos: { type: 'array', items: { type: 'object', properties: { de: { type: 'string' }, a: { type: 'string' } }, required: ['de', 'a'] }, description: 'Forma 1. Solo vocabulario o faltas de ortografía que estarían mal en CUALQUIER página ("bacon" por "tocino"). Nunca el nombre de un platillo, una frase o un dato de ese negocio. Vacío si no aplica.' },
    instruccion: { type: 'string', description: 'Forma 2. Orden clara para la IA que pone nombres o escribe, con un ejemplo correcto y uno incorrecto. Vacío si el problema no viene de lo que escribe la IA.' },
    donde: { type: 'array', items: { type: 'string', enum: ['nombres', 'textos'] }, description: 'A qué IA va la instrucción. nombres: la que ve cada foto y le pone nombre al platillo o producto (esos nombres salen en las tarjetas y en el menú). textos: la que escribe titulares, subtítulos, botones, preguntas y descripciones.' },
    estilos: { type: 'string', description: 'Forma 3. Si es un problema de cómo se ve o se acomoda, describe qué debe cambiar el CSS de la plantilla donde pasó. Si la usas, llena también la forma 4: así se nota en las demás plantillas. Vacío si no aplica.' },
    revision: { type: 'string', description: 'Forma 4. Qué debe comprobar quien mira la página terminada en capturas, en una frase que se conteste con sí o no a simple vista. Esa persona solo ve la página terminada: no puede compararla con otra, con lo que decía antes ni con los datos del negocio. Vacío si así no se puede saber, o si el problema es de palabras y no de cómo se ve.' },
  },
  required: ['clase', 'regla', 'explicacion', 'igual_a', 'contradice', 'contradice_fija', 'textos', 'instruccion', 'donde', 'estilos', 'revision'],
};

const SISTEMA = `Mejoras un generador automático de páginas web para negocios pequeños de México. La operadora corrigió una página y el dueño del generador, Sebastián, decidió que ese problema se arregle en TODAS las páginas nuevas. Tu trabajo es encontrar el problema general que hay detrás de la corrección y decir cómo evitarlo.
- Piensa por qué salió así. Ejemplo: si pidió cambiar "Waffles cuadrados con crema y azúcar glass" por "Waffles", el problema general no es la palabra waffles: es que el nombre del platillo es la descripción de la foto. La regla: los nombres de platillos son cortos, como en un menú.
- La regla debe servir a cualquier negocio y no llevar datos del negocio donde salió.
- Hay cuatro formas de aplicarla. Usa solo las que de verdad arreglan el problema; no llenes las demás.
- Si pidió cambiar una palabra por otra y esa palabra estaría mal en cualquier página, usa siempre la forma 1 para esa palabra: es exacta y la más segura. Agrega la forma 2 solo si el problema también sale con otras palabras.
- Nunca propongas inventar datos, quitar fotos o esconder contenido.
- Si la regla ya existe entre las activas, dilo en igual_a. Que un tema se parezca no es contradicción: solo si cumplir una obliga a romper la otra.`;

const lineaPedido = (p) => `#${p.id} [${p.giro || 'giro desconocido'} · plantilla ${p.letra || '?'} · ${p.resultado}] pidió: "${corto(p.pedido, 700)}"${p.resumen ? ` → se hizo: ${corto(p.resumen, 300)}` : ''}`;
const cambiosTexto = (ps) => ps.flatMap((p) => (Array.isArray(p.ediciones) ? p.ediciones : [])).slice(0, 4).map((e) => `- antes: ${corto(e.buscar, 300)}\n  después: ${corto(e.reemplazar, 300)}`).join('\n');

/** Modelo que razona para escribir y juzgar; si no contesta, el de siempre. */
async function pensar(pedir, o) {
  try { return await pedir({ ...o, chat: process.env.REGLAS_MODELO || 'qwen4-max', max_tokens: 12000, timeoutMs: 170000 }); } catch (e) { L(`${process.env.REGLAS_MODELO || 'qwen4-max'}: ${corto(e.message, 120)}; sigue el de siempre`); return pedir({ ...o, max_tokens: 4000 }); }
}

/** La regla se ve en una página pública: el nombre de un negocio nunca se queda en ella. */
export const sinNombres = (t, ps) => [...new Set(ps.map((p) => String(p.negocio || '').trim()).filter((x) => x.length > 3))].reduce((s, n) => s.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), 'el negocio'), String(t || ''));

export async function escribir(ps, { pedir, activas = reglasActivas(), parecidos = [], fallo = '' }) {
  const r = await pensar(pedir, { system: SISTEMA, schema: ESQUEMA, contenido: `REGLAS ACTIVAS QUE SALIERON DE PEDIDOS:\n${activas.map((a) => `${a.id}. ${a.regla}`).join('\n') || '(ninguna)'}\n\nREGLAS FIJAS DEL GENERADOR:\n${REGLAS_VIGENTES.map((x) => `· ${x}`).join('\n')}\n\nLO QUE PIDIÓ LA OPERADORA:\n${ps.map(lineaPedido).join('\n')}\n${cambiosTexto(ps) ? `\nCÓMO QUEDÓ EN ESA PÁGINA:\n${cambiosTexto(ps)}\n` : ''}${parecidos.length ? `\nOTROS PEDIDOS QUE SE LE PARECEN, EN OTROS NEGOCIOS (para entender el problema general):\n${parecidos.map(lineaPedido).join('\n')}\n` : ''}${fallo ? `\nTU VERSIÓN ANTERIOR NO PASÓ LA PRUEBA. Corrígela:\n${fallo}\n` : ''}` });
  const d = r?.data || {};
  const limpios = (Array.isArray(d.textos) ? d.textos : []).map((t) => ({ de: corto(t?.de, 40), a: corto(t?.a, 40) })).filter((t) => t.de && t.a && t.de !== t.a)
    .filter((t, i, xs) => xs.findIndex((x) => x.de.toLowerCase() === t.de.toLowerCase()) === i); // las mayúsculas se respetan solas
  return { clase: d.clase, regla: corto(sinNombres(d.regla, ps), 300), explicacion: corto(sinNombres(d.explicacion, ps), 500), igual_a: Number(d.igual_a) || 0, contradice: Number(d.contradice) || 0, contradice_fija: corto(d.contradice_fija, 300),
    textos: limpios, instruccion: corto(d.instruccion, 700), donde: [...new Set((d.donde || []).filter((x) => ['nombres', 'textos'].includes(x)))], estilos: corto(d.estilos, 600), revision: corto(d.revision, 300) };
}

const ESQUEMA_CSS = { type: 'object', properties: { css: { type: 'string', description: 'Solo CSS. Vacío si no se puede con CSS.' } }, required: ['css'] };
async function escribirCss(que, letra, html, { pedir, fallo = '' }) {
  const estructura = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<svg[\s\S]*?<\/svg>/gi, '<svg/>').replace(/\s(src|srcset|sizes|alt|href)="[^"]*"/g, '').replace(/>[^<]{60,}</g, (m) => `>${m.slice(1, 58)}…<`).slice(0, 16000);
  const estilos = (html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) || []).join('\n').replace(/<\/?style[^>]*>/gi, '').slice(-14000);
  const r = await pensar(pedir, { system: 'Eres desarrolladora front-end. Escribes el CSS que se agrega al final de una plantilla de página web para cumplir UNA regla en todas sus páginas. Usa las clases que existen en la plantilla (cada selector con al menos una clase o id), con !important donde haga falta ganar. Que funcione con cualquier foto o texto, en celular y computadora. No escondas contenido, no uses url() ni @import, no cambies nada que la regla no pida. Sliders de clase "sl": un script pone la clase "entera" a las fotos verticales y las muestra completas sobre un canvas.sl-fondo.',
    schema: ESQUEMA_CSS, contenido: `REGLA: ${que}${fallo ? `\n\nTU CSS ANTERIOR NO PASÓ LA PRUEBA: ${fallo}` : ''}\n\nESTRUCTURA DE LA PLANTILLA ${letra}:\n${estructura}\n\nCSS ACTUAL (final):\n${estilos}` });
  return cssDeRegla(r?.data?.css);
}

/* ------------------------------ 2. Probar ------------------------------ */

const sinNumeros = (p) => String(p).replace(/[\d.,]+/g, '#').replace(/"[^"]*"/g, '""');
/** Problemas medidos que aparecen con la regla y antes no estaban. */
export const nuevosProblemas = (antes, despues) => { const ya = new Set((antes || []).map(sinNumeros)); return (despues || []).filter((p) => !ya.has(sinNumeros(p))); };

/** ¿Es vocabulario general? Ni palabras vacías, ni frases largas, ni parte del nombre de un negocio donde salió. */
export const textoGeneral = ({ de }, nombres = []) => de.length >= 4 && de.split(/\s+/).length <= 3 && palabrasDe(de).size > 0 && !nombres.some((n) => veces(`<p>${n}</p>`, de));

// Quien mira no sabe cuál es el antes: en el ensayo en vivo, enseñándole las dos juntas, decía que se arregló algo que nunca se vio mal.
const ESQUEMA_VER = { type: 'object', properties: { donde: { type: 'string', description: 'Lo que se ve de lo que habla la regla: en qué captura, qué parte y cómo está. Si algo no cumple, señálalo exactamente.' }, estado: { type: 'string', enum: ['cumple', 'no_cumple', 'no_se_ve'], description: 'no_cumple: puedes señalar en qué captura y qué parte rompe la regla. cumple: se ve la parte de la que habla la regla y está bien. no_se_ve: ninguna captura enseña esa parte.' } }, required: ['donde', 'estado'] };
const ESQUEMA_PEOR = { type: 'object', properties: { detalle: { type: 'string', description: 'La diferencia que más se nota, en una frase.' }, peor: { type: 'string', enum: ['A', 'B', 'ninguna'], description: 'La que tiene algo claramente roto que la otra no: cortado, encimado, vacío, desacomodado o ilegible. Si solo son distintas, ninguna.' } }, required: ['detalle', 'peor'] };
const ESQUEMA_FOTO = { type: 'object', properties: { antes_falso: { type: 'boolean', description: '¿El nombre A dice algo que NO se ve en la foto o la contradice?' }, despues_falso: { type: 'boolean', description: '¿El nombre B dice algo que NO se ve en la foto o la contradice?' }, por_que: { type: 'string' } }, required: ['antes_falso', 'despues_falso'] };
const ESQUEMA_PARES = { type: 'object', properties: { filas: { type: 'array', items: { type: 'object', properties: { n: { type: 'integer' }, cumple: { type: 'boolean', description: '¿DESPUÉS cumple la regla?' }, dana: { type: 'boolean', description: 'true solo si DESPUÉS es PEOR que ANTES: dice algo falso, inventa un dato o ya no se entiende qué es. Que sea más corto no es daño, y un error que ANTES ya tenía tampoco.' }, motivo: { type: 'string' } }, required: ['n', 'cumple', 'dana'] } } }, required: ['filas'] };

async function herramientas() {
  const [V, PP, H, M, edb, claude, reg] = await Promise.all([import('../generador/revision_visual.js'), import('../generador/prueba_plantillas.js'), import('../generador/propuestas_html.js'), import('../generador/materiales.js'), import('../entrevista/db.js'), import('../entrevista/claude.js'), import('../generador/opciones/registro.js')]);
  return { captura: V.captura, objetivas: V.objetivas, revisarOpciones: V.revisarOpciones, armarPrueba: (letra, pedir, x = {}) => PP.armarPrueba(reg.porLetra(letra), { pedirJSON: pedir, dbx: edb, ...x }), leerFoto: M.leerFoto, textosPropuestas: H.textosPropuestas, PP, promptFoto: M.promptFoto,
    edb, assetsDe: edb.assetsDe, pedirJSON: claude.pedirJSON, porLetra: reg.porLetra, DIR: H.DIR_PROPUESTAS, base: config.publicUrl };
}

/** Sitios de muestra: copia de hasta 2 páginas donde salió el problema (como estaban antes de corregirlas) y páginas de prueba. */
async function muestras(ps, { q, h, pedir }) {
  const out = [], vistas = new Set();
  for (const p of [...ps].sort((a, b) => (b.resultado === 'aplicado') - (a.resultado === 'aplicado'))) {
    if (out.length >= 2 || !p.folio || !p.letra || vistas.has(p.letra) || !h.porLetra(p.letra)) continue;
    const n = (await q(`SELECT nombre, token FROM prospeccion.negocios WHERE folio=$1`, [p.folio])).rows?.[0];
    if (!n?.token) continue;
    const f = path.join(h.DIR, n.token, `${p.letra}.html`);
    const html = await fs.readFile(`${f}.orig`, 'utf8').catch(() => fs.readFile(f, 'utf8')).catch(() => null);
    if (html) { vistas.add(p.letra); out.push({ tipo: 'original', letra: p.letra, nombre: n.nombre, html, proteger: [n.nombre] }); }
  }
  const letras = [...new Set([...ps.map((p) => p.letra), ...LETRAS_MUESTRA])].filter((l) => l && h.porLetra(l));
  for (const letra of letras) {
    if (out.filter((m) => m.tipo === 'muestra').length >= 4) break;
    try { const a = await h.armarPrueba(letra, pedir); out.push({ tipo: 'muestra', letra, nombre: a.datos.nombre, html: a.html, proteger: protegidosDe({ negocio: { nombre: a.datos.nombre }, confianza: { testimonios: a.datos.testimonios } }) }); } catch (e) { L(`muestra ${letra}: ${corto(e.message, 160)}`); }
  }
  return out;
}

async function publicar(h, token, letra, html) {
  await fs.mkdir(path.join(h.DIR, token), { recursive: true });
  const archivo = path.join(h.DIR, token, `${letra}.html`);
  await fs.writeFile(archivo, html);
  return { letra, nombre: `muestra ${letra}`, archivo, url: `${h.base}/p/${token}/${letra}` };
}

/** Compara una muestra sin y con la regla: lo medido y, si `mirar`, una IA con las capturas de las dos. */
async function comparar(id, k, m, reglas, { h, pedir, regla, mirar }) {
  const despues = conReglas(m.html, m.letra, reglas, { proteger: m.proteger });
  const [a, b] = await Promise.all([publicar(h, `regla${id}m${k}antes`, m.letra, m.html), publicar(h, `regla${id}m${k}despues`, m.letra, despues)]);
  const oa = await h.objetivas(a.url);
  let ob = await h.objetivas(b.url);
  // Una foto que tarda en cargar puede verse como falla: lo nuevo se mide dos veces antes de creerlo.
  if (oa && ob && nuevosProblemas(oa.problemas, ob.problemas).length) ob = await h.objetivas(b.url);
  if (!oa || !ob) return { k, letra: m.letra, tipo: m.tipo, error: 'no se pudo medir la página' };
  const res = { k, letra: m.letra, tipo: m.tipo, nuevos: nuevosProblemas(oa.problemas, ob.problemas) };
  if (!mirar) return res;
  // En un carrusel solo se ve la primera foto: la segunda y la tercera se retratan aparte.
  const fotos = /class="[^"]*\bsl"[^>]*data-sl/.test(m.html) ? [2, 3] : [], suelta = (n) => `.sl[data-sl] .sl-d{opacity:0!important;visibility:hidden!important}.sl[data-sl] .sl-d:nth-child(${n}){opacity:1!important;visibility:visible!important;z-index:5!important;clip-path:none!important;transform:none!important}`;
  const tomar = async (u) => {
    const out = [];
    for (const [v, ancho, tramos] of [['celular', 390, 4], ['computadora', 1366, 3]]) {
      out.push(...[].concat(await h.captura(u, { ancho, tramos }) || []).map((x) => [v, x]));
      for (const n of fotos) { const x = await h.captura(u, { ancho, selector: '.sl[data-sl]', css: suelta(n) }); if (x) out.push([`${v}, el carrusel en su foto ${n}`, x]); }
    }
    return out;
  };
  const [ca, cb] = [await tomar(a.url), await tomar(b.url)];
  res.capturas = { antes: ca.map((x) => x[1]), despues: cb.map((x) => x[1]) };
  if (!ca.length || !cb.length) return { ...res, error: 'no se pudieron tomar las capturas' };
  const NOTA = 'La página lleva fotos y textos de prueba: no juzgues su contenido. Las capturas van de arriba hacia abajo; lo cortado por el borde de arriba o de abajo es solo el límite de la captura.';
  const imagenes = (cs, t = '') => cs.flatMap(([v, u]) => [{ type: 'text', text: `${t}${v}` }, { type: 'image', source: { type: 'url', url: u } }]);
  const estilos = reglas.some((r) => r.css?.length);
  const ver = async (cs) => { const r = await pedir({ system: 'Revisas si una página web cumple una regla de diseño. Describe primero lo que se ve y luego decide. No supongas que está mal ni que está bien.', contenido: [{ type: 'text', text: `REGLA: ${regla}\n${NOTA}` }, ...imagenes(cs)], schema: ESQUEMA_VER, model: config.anthropicModel, max_tokens: 700, timeoutMs: 180000 }); return { estado: r.data?.estado, donde: corto(r.data?.donde, 260) }; };
  // Al azar cuál va primero, para que no gane siempre la misma.
  const volteada = Math.random() < 0.5, [pa, pb] = volteada ? [cb, ca] : [ca, cb];
  const [va, vb, p] = await Promise.all([estilos ? ver(ca) : null, estilos ? ver(cb) : null, pedir({ system: 'Eres directora de arte. Comparas dos versiones de la misma página. Di solo lo que se ve en las capturas.', contenido: [{ type: 'text', text: NOTA }, ...imagenes(pa, 'Versión A · '), ...imagenes(pb, 'Versión B · ')], schema: ESQUEMA_PEOR, model: config.anthropicModel, max_tokens: 700, timeoutMs: 180000 })]);
  const dana = p.data?.peor === (volteada ? 'A' : 'B');
  const arregla = !estilos ? null : vb.estado === 'no_cumple' ? 'no' : va.estado === 'no_cumple' && vb.estado === 'cumple' ? 'si' : va.estado === 'cumple' ? 'ya_cumplia' : 'no_se_ve';
  return { ...res, ...(estilos ? { arregla, visto: { antes: va, despues: vb } } : {}), dana, detalle: dana ? corto(p.data?.detalle, 300) : estilos ? (arregla === 'no' ? vb.donde : va.donde) : corto(p.data?.detalle, 300) };
}

async function juzgarPares(regla, filas, { pedir, que }) {
  const r = await pensar(pedir, { system: 'Revisas si una regla nueva para una IA que escribe páginas web hace lo que debe. Eres estricta y concreta.', schema: ESQUEMA_PARES,
    contenido: `REGLA: ${regla}\n\n${que}\n\n${filas.map((f, i) => `${i + 1}. ${f.contexto ? `Lo que es: ${f.contexto}\n   ` : ''}ANTES: ${f.antes}\n   DESPUÉS: ${f.despues}`).join('\n')}` });
  const por = new Map((r?.data?.filas || []).map((x) => [Number(x.n), x]));
  return filas.map((f, i) => ({ ...f, cumple: por.get(i + 1)?.cumple === true, dana: por.get(i + 1)?.dana === true, motivo: corto(por.get(i + 1)?.motivo, 260) }));
}
/** Pasa si tres de cada cuatro cumplen (siempre hay una foto que no es de un platillo) y nada, o uno de ocho, sale dañado. */
export const paresPasan = (fs2) => fs2.length > 0 && fs2.filter((f) => f.cumple).length / fs2.length >= 0.75 && fs2.filter((f) => f.dana).length <= Math.floor(fs2.length / 8);

/** Nombres de platillos: las mismas fotos, leídas por la misma IA, sin y con la regla. Solo lee; no guarda nada. */
async function probarNombres(ps, instruccion, { q, h, pedir, regla }) {
  const folios = [...new Set(ps.map((p) => p.folio).filter(Boolean))];
  const ns = (await q(`(SELECT nombre, entrevista_id, 6 AS n FROM prospeccion.negocios WHERE folio = ANY($1) AND entrevista_id IS NOT NULL LIMIT 1) UNION ALL (SELECT nombre, entrevista_id, 3 AS n FROM prospeccion.negocios WHERE NOT (folio = ANY($1)) AND entrevista_id IS NOT NULL AND token IS NOT NULL AND NOT coalesce(baja,false) ORDER BY id DESC LIMIT 3)`, [folios])).rows || [];
  const extra = instrucciones('nombres') + instrucciones('nombres', [{ id: 0, efecto: { instruccion, donde: ['nombres'] } }]);
  const filas = [], porLeer = [];
  for (const n of ns) {
    const fotos = (await h.assetsDe(n.entrevista_id)).filter((a) => a.usar !== false && /^foto_(producto|trabajo)$/.test(a.analisis?.tipo || '') && a.analisis?.nombre && /^https?:/.test(a.url)).slice(0, n.n);
    porLeer.push(...fotos.map((a) => ({ n, a })));
  }
  // De 3 en 3, para que una prueba tarde un par de minutos y no diez.
  for (let i = 0; i < porLeer.length; i += 3) {
    filas.push(...(await Promise.all(porLeer.slice(i, i + 3).map(async ({ n, a }) => {
      const r = await pedir({ system: 'Lees fotos para la página web de un negocio.', contenido: [{ type: 'image', source: { type: 'url', url: a.url } }, { type: 'text', text: h.promptFoto(n.nombre, extra) }], schema: { type: 'object', properties: { nombre: { type: 'string' }, descripcion: { type: 'string' } }, required: ['nombre'] }, model: config.anthropicModel, max_tokens: 700, timeoutMs: 120000 }).catch(() => null);
      if (!r?.data?.nombre) return null;
      const f = { contexto: corto(a.analisis.descripcion, 200), antes: a.analisis.nombre, despues: corto(r.data.nombre, 80) };
      // Si el nombre es falso lo dice quien ve la foto; una descripción guardada no trae todo lo que se ve.
      const ver = plano(f.antes) === plano(f.despues) ? { data: { despues_falso: false } } : await pedir({ system: 'Ves la foto de un platillo o producto y dices si cada nombre es fiel a lo que se ve. Un nombre más corto o más general no es falso. Un nombre de menú que corresponde a lo que se ve tampoco. Es falso si dice un ingrediente, sabor o platillo que la foto no muestra.', contenido: [{ type: 'image', source: { type: 'url', url: a.url } }, { type: 'text', text: `Nombre A: ${f.antes}\nNombre B: ${f.despues}` }], schema: ESQUEMA_FOTO, model: config.anthropicModel, max_tokens: 400, timeoutMs: 120000 }).catch(() => null);
      return ver && { ...f, falso: ver.data?.despues_falso === true && ver.data?.antes_falso !== true, visto: corto(ver.data?.por_que, 200) };
    }))).filter(Boolean));
  }
  if (filas.length < 4) return [];
  return (await juzgarPares(regla, filas, { pedir, que: 'Son los nombres que la IA le puso a fotos de platillos o productos. En cada lectura la IA lo escribe desde cero: que salga con otras palabras no es incumplir la regla. Otra persona ya comprobó con la foto si el nombre es fiel: tú juzga si DESPUÉS cumple la regla, y marca daño solo si ya no se entiende qué producto es o no nombra un producto.' }))
    .map(({ falso, visto, ...f }) => ({ ...f, dana: f.dana || falso, motivo: falso ? visto || f.motivo : f.motivo }));
}

/** Titulares, subtítulos y botones de dos negocios de muestra, sin y con la regla. */
async function probarTextos(instruccion, { h, pedir, regla, g }) {
  const gasto = (j) => { const x = g.ia[j._gateway?.modelo || j.model || '?'] ||= { veces: 0, entra: 0, sale: 0 }; x.veces++; x.entra += j.usage?.input_tokens || 0; x.sale += j.usage?.output_tokens || 0; };
  const filas = [];
  for (const letra of ['AG', 'O']) {
    const perfil = await h.PP.perfilDe(h.porLetra(letra)), d = await h.PP.datosDe(perfil, { db: h.edb, pedirJSON: pedir });
    const { brief } = h.PP.briefDePrueba(perfil, d), mat = h.PP.matDePrueba(perfil, d, {});
    const [a, b] = await Promise.all([h.textosPropuestas(brief, mat, { reglas: instrucciones('textos'), gasto }), h.textosPropuestas(brief, mat, { reglas: instrucciones('textos') + instrucciones('textos', [{ id: 0, efecto: { instruccion, donde: ['textos'] } }]), gasto })]);
    const linea = (v) => v && [v.titular, v.subtitulo, v.cta].filter(Boolean).join(' / ');
    for (let i = 0; i < 4; i++) if (linea(a.variantes?.[i]) && linea(b.variantes?.[i])) filas.push({ contexto: corto(`portada de ${d.nombre}, ${perfil.giro_texto || perfil.arquetipo}. Lo que se sabe del negocio: ${[d.lema, d.diferenciador, d.historia_corta, (d.cifras || []).join(', '), `horario ${d.horario}`, `en ${d.calle || ''}, ${d.colonia || ''}, Mérida`, (d.servicios || []).map((x) => `${x.nombre} ${x.precio || ''}`).join(', '), (d.menu || []).flatMap((x) => (x.items || []).map((y) => y.nombre)).join(', ')].filter(Boolean).join('. ')}`, 1800), antes: linea(a.variantes[i]), despues: linea(b.variantes[i]) });
  }
  return filas.length >= 4 ? juzgarPares(regla, filas, { pedir, que: 'Son textos de portada (titular / subtítulo / botón). La IA los escribe desde cero cada vez, así que hablan de otras cosas: eso no es incumplir la regla ni daño. Juzga la regla, y marca daño solo si DESPUÉS dice un dato que no está en lo que se sabe del negocio y ANTES no tenía ese problema.' }) : [];
}

/**
 * Prueba la regla parte por parte y luego completa. → {pasa, efecto, prueba, motivos}
 * `efecto` trae solo las partes que pasaron.
 */
export async function probar(id, w, ps, { q, h, pedir, g }) {
  const ms = await muestras(ps, { q, h, pedir }), originales = ms.filter((m) => m.tipo === 'original'), motivos = [], efecto = {}, prueba = { muestras: ms.map((m) => ({ tipo: m.tipo, letra: m.letra })) };
  const caro = () => usd(g).ia > TOPE();
  try {
    // Forma 1: palabras. El cambio es exacto, así que se comprueba con código.
    if (w.textos.length) {
      const buenos = w.textos.filter((t) => {
        if (!textoGeneral(t, ps.map((p) => p.negocio).filter(Boolean))) { motivos.push(`"${t.de}" no es una palabra general, es de ese negocio`); return false; }
        const en = originales.filter((m) => veces(m.html, t.de));
        if (!en.length) { motivos.push(`"${t.de}" no sale en la página donde pasó`); return false; }
        const quedan = en.filter((m) => veces(conReglas(m.html, m.letra, [{ id, textos: [t] }], { proteger: m.proteger }), t.de) && !veces(t.a, t.de));
        if (quedan.length === en.length) { motivos.push(`"${t.de}" sigue saliendo`); return false; }
        return true;
      });
      if (buenos.length) { efecto.textos = buenos; prueba.textos = buenos.map((t) => ({ ...t, en: ms.reduce((s, m) => s + veces(m.html, t.de), 0) })); }
    }
    // Forma 3: estilos, plantilla por plantilla.
    if (w.estilos) {
      const css = [];
      prueba.css = [];
      for (const letra of [...new Set(ps.map((p) => p.letra).filter(Boolean))].slice(0, 3)) {
        const mias = ms.filter((m) => m.letra === letra);
        if (!mias.length || caro()) continue;
        let fallo = '';
        for (let v = 0; v < 2; v++) {
          const c = await escribirCss(`${w.regla} ${w.estilos}`, letra, mias[0].html, { pedir, fallo });
          if (!c) { fallo = 'no trajo CSS válido'; continue; }
          const rs = [];
          for (const m of mias) rs.push(await comparar(id, ms.indexOf(m), m, [{ id, css: [{ letra, css: c }] }], { h, pedir, regla: w.regla, mirar: true }));
          const mal = rs.flatMap((r) => [r.error, ...(r.nuevos || []), r.dana ? `se ve peor: ${r.detalle}` : null, r.arregla === 'no' ? `sigue sin cumplirse (${r.detalle})` : null]).filter(Boolean), bien = rs.some((r) => r.arregla === 'si');
          prueba.css.push({ letra, vuelta: v + 1, pasa: !mal.length && bien, resultados: rs });
          if (!mal.length && bien) { css.push({ letra, css: c }); fallo = ''; break; }
          fallo = corto(mal.slice(0, 3).join('; '), 500) || `en las capturas no se ve el problema, así que no se puede comprobar el arreglo (${corto(rs[0]?.detalle, 200)})`;
        }
        if (fallo) motivos.push(`plantilla ${letra}: ${fallo}`);
      }
      if (css.length) efecto.css = css;
    }
    // Forma 2: lo que escribe la IA.
    if (w.instruccion && w.donde.length) {
      const donde = [];
      if (w.donde.includes('nombres')) { prueba.nombres = await probarNombres(ps, w.instruccion, { q, h, pedir, regla: w.regla }); if (paresPasan(prueba.nombres)) donde.push('nombres'); else motivos.push(prueba.nombres.length ? `en los nombres de platillos: ${resumenPares(prueba.nombres)}` : 'no hubo fotos suficientes para probar los nombres'); }
      if (w.donde.includes('textos') && !caro()) { prueba.escritos = await probarTextos(w.instruccion, { h, pedir, regla: w.regla, g }); if (paresPasan(prueba.escritos)) donde.push('textos'); else motivos.push(prueba.escritos.length ? `en los textos: ${resumenPares(prueba.escritos)}` : 'no se pudieron escribir los textos de muestra'); }
      if (donde.length) Object.assign(efecto, { instruccion: w.instruccion, donde });
    }
    // Forma 4, solo para lo que se ve: la corrección automática cambia estilos, no palabras, así que pedirle que revise textos
    // solo gastaría vueltas. La revisión tiene que notar el problema donde pasó y no reprobar las páginas que están bien.
    if (w.revision && !w.textos.length && !w.instruccion && !/\bantes\b|original/i.test(w.revision) && originales.length && !caro()) {
      const revs = [{ id, texto: w.revision }], quien = async (k, m, html) => (await h.revisarOpciones([await publicar(h, `regla${id}r${k}`, m.letra, html)], { revs }))[0];
      const mala = await quien('mala', originales[0], originales[0].html), otras = [];
      if (mala?.reglas_incumplidas?.length) for (const [k, m] of ms.filter((x) => x.tipo === 'muestra').slice(0, 3).entries()) otras.push(await quien(k, m, conReglas(m.html, m.letra, [{ id, ...efecto }], { proteger: m.proteger })));
      const falsas = otras.filter((x) => x?.reglas_incumplidas?.length).length;
      prueba.revision = { nota_el_problema: Boolean(mala?.reglas_incumplidas?.length), reprueba_buenas: falsas, de: otras.length };
      if (prueba.revision.nota_el_problema && otras.length && !falsas) efecto.revision = w.revision;
    }
    // Todo junto, en todas las muestras: nada medido puede empeorar, y se mira donde la página cambió.
    if (efecto.textos || efecto.css) {
      prueba.completa = [];
      for (const [k, m] of ms.entries()) {
        const regla = [{ id, textos: efecto.textos, css: efecto.css }], tocada = Boolean((efecto.css || []).some((c) => c.letra === m.letra) || (efecto.textos || []).some((t) => veces(m.html, t.de)));
        // Donde la regla no toca nada, la página sale letra por letra igual: no hay nada que mirar.
        prueba.completa.push(tocada ? await comparar(id, k, m, regla, { h, pedir, regla: w.regla, mirar: !caro() }) : { k, letra: m.letra, tipo: m.tipo, igual: true });
      }
      const mal = prueba.completa.flatMap((r) => [r.error, ...(r.nuevos || []), r.dana ? `se ve peor: ${r.detalle}` : null].filter(Boolean).map((x) => `muestra ${r.letra}: ${x}`));
      if (mal.length) { motivos.push(...mal.slice(0, 4)); delete efecto.textos; delete efecto.css; }
    }
    if (caro()) motivos.push(`pasó del tope de ${TOPE()} dólares de IA por regla`);
  } finally {
    for (const d of await fs.readdir(h.DIR).catch(() => [])) if (new RegExp(`^regla${id}[mr]`).test(d)) await fs.rm(path.join(h.DIR, d), { recursive: true, force: true }).catch(() => {});
  }
  return { pasa: Boolean(efecto.textos || efecto.css || efecto.instruccion || efecto.revision), efecto, prueba, motivos };
}
const resumenPares = (fs2) => { const no = fs2.filter((f) => !f.cumple), mal = fs2.filter((f) => f.dana); return [`cumplen ${fs2.length - no.length} de ${fs2.length}`, mal.length ? `${mal.length} salieron mal` : null, ...[...new Set([...mal, ...no])].slice(0, 5).map((f) => `"${f.antes}" quedó "${f.despues}"${f.motivo ? ` (${f.motivo})` : ''}`)].filter(Boolean).join('; '); };

/** Lo mismo en corto, para el aviso. */
const cortoPares = (fs2, que) => { const m = fs2.find((f) => f.dana) || fs2.find((f) => !f.cumple), n = fs2.filter((f) => f.dana || !f.cumple).length; return `probé ${fs2.length} ${que} y ${n === 1 ? 'uno salió' : `${n} salieron`} mal${m && m.despues.length < 80 ? `, por ejemplo "${m.antes}" quedó "${m.despues}"` : ''}`; };
/** Por qué no entró, en palabras de todos los días (los motivos completos quedan guardados y le sirven a la IA para corregirse). */
export function porQueNo(t) {
  const p = t.prueba || {};
  return [p.nombres?.length && !paresPasan(p.nombres) ? cortoPares(p.nombres, 'nombres de platillos') : null, p.escritos?.length && !paresPasan(p.escritos) ? cortoPares(p.escritos, 'textos de portada') : null].filter(Boolean).join('; ') || corto((t.motivos || []).slice(0, 2).join('; '), 300) || 'ninguna parte arregló el problema';
}

/* ------------------------------ 3. Decidir ------------------------------ */

const ESQUEMA_DECIR = { type: 'object', properties: { regla: { type: 'string', description: 'La regla en una frase, máximo 200 caracteres.' }, explicacion: { type: 'string', description: 'Para el dueño, que no programa: qué cambia en las páginas nuevas, en una o dos frases cortas.' } }, required: ['regla', 'explicacion'] };
/** Si parte de la regla no pasó la prueba, lo que se le dice a Sebastián es solo lo que de verdad quedó. */
export async function describir(w, efecto, ps, pedir) {
  const que = Object.keys(efecto).filter((k) => k !== 'donde' && k !== 'revision');
  if (que.length === 1 && que[0] === 'textos') {
    const c = efecto.textos.map((x) => `"${x.a}" en lugar de "${x.de}"`).join(', ');
    return { regla: `Se escribe ${c}.`, explicacion: `En las páginas nuevas se escribe ${c}. El nombre del negocio y las reseñas no se tocan.` };
  }
  const pedidas = [w.textos.length && 'textos', w.estilos && 'css', w.instruccion && 'instruccion'].filter(Boolean);
  if (pedidas.every((k) => que.includes(k)) && (!w.instruccion || efecto.donde.length === w.donde.length)) return {};
  const r = await pedir({ system: 'Resumes una regla de un generador de páginas web sin exagerar: di solo lo que hacen las partes que quedaron. Nada de nombres de negocios ni palabras técnicas.', schema: ESQUEMA_DECIR, model: config.anthropicModel, max_tokens: 500,
    contenido: `La regla se planeó así: ${w.regla}\n${w.explicacion}\n\nPartes que quedaron:\n${JSON.stringify(efecto)}\n(textos: cambia esas palabras; css: estilos de esa plantilla; instruccion: indicación a la IA que pone nombres a las fotos o escribe textos; revision: la revisión automática lo comprueba en cada página nueva y lo manda corregir)` }).catch(() => null);
  return r?.data?.regla && r.data.explicacion ? { regla: corto(sinNombres(r.data.regla, ps), 300), explicacion: corto(sinNombres(r.data.explicacion, ps), 500) } : {};
}

async function pedidosDe(f, q) { return (await q(`SELECT * FROM prospeccion.pedidos_operadora WHERE id = ANY($1) ORDER BY id`, [f.pedidos])).rows || []; }
async function parecidosA(ps, q) {
  const base = palabrasDe(ps[0].pedido), otros = (await q(`SELECT DISTINCT ON (coalesce(grupo, id)) id, folio, negocio, giro, letra, resultado, pedido, resumen FROM prospeccion.pedidos_operadora WHERE canal <> 'prueba' AND NOT (id = ANY($1)) AND folio IS DISTINCT FROM $2 ORDER BY coalesce(grupo, id), id LIMIT 200`, [ps.map((p) => p.id), ps[0].folio])).rows || [];
  // Los que comparten palabras primero; el resto sirve de contexto de qué se corrige seguido.
  return otros.map((o) => ({ o, n: [...palabrasDe(o.pedido)].filter((x) => base.has(x)).length })).sort((a, b) => b.n - a.n).slice(0, 8).map((x) => x.o);
}

/** Procesa una regla de la fila de principio a fin. */
/**
 * Con la regla ya activa: arma una página como las que se generan desde cero, con el negocio y las fotos de muestra, y
 * comprueba que la regla venga puesta. Si es de nombres, la IA vuelve a leer esas fotos con sus instrucciones de hoy. La
 * página queda en /p/reglanueva<ID>/<letra> para verla.
 */
export async function comprobarNueva(r, { q = pdb.q, h, pedir }) {
  const nombres = (r.efecto?.donde || []).includes('nombres'), leidas = [];
  const leer = nombres ? async (url, negocio) => { const v = await h.leerFoto(url, negocio); if (v?.nombre) leidas.push({ url, nombre: corto(v.nombre, 80) }); return v; } : null;
  for (const letra of [...new Set([...(r.efecto?.css || []).map((c) => c.letra), ...(r.letras || []), 'AG'])].filter((l) => h.porLetra(l)).slice(0, 3)) {
    const a = await h.armarPrueba(letra, pedir, { nueva: true, leer });
    if (nombres && !leidas.length) continue; // esa plantilla no lleva fotos de productos
    if (!reglasDe(a.html).includes(r.id)) throw new Error(`la página nueva ${letra} salió sin la regla`);
    const { url } = await publicar(h, `reglanueva${r.id}`, letra, a.html), nueva = { letra, url, fotos: leidas.map((f) => ({ ...f, sale: veces(a.html, f.nombre) > 0 })) }, prueba = { ...r.prueba, nueva };
    await q(`UPDATE prospeccion.reglas_candidatas SET prueba=$2 WHERE id=$1`, [r.id, JSON.stringify(prueba)]);
    L(`#${r.id} página nueva con la regla: ${JSON.stringify(nueva)}`);
    return prueba;
  }
  throw new Error('ninguna plantilla sirvió para comprobarla');
}
export async function procesar(f, deps = {}) {
  const q = deps.q || pdb.q, h = deps.h || await herramientas(), g = nuevoGasto(), pedir = medir(g, deps.pedir || h.pedirJSON), ensayo = f.clave.startsWith('ensayo'), avisar = ensayo ? async () => {} : deps.avisar || avisarRegla;
  const cerrar = async (estado, campos = {}) => {
    const ahora = await leer(f.id, q);
    if (ahora?.estado !== 'probando') { L(`#${f.id} ya no está en prueba (${ahora?.estado}): no se toca`); return ahora; }
    await poner(f.id, ensayo && estado !== 'no_paso' ? 'ensayo_paso' : estado, { q, ...campos, usd: Number(f.usd || 0) + usd(g).ia });
    const r = await leer(f.id, q);
    L(`#${f.id} ${r.estado}: ${r.regla} · ${corto(r.nota || r.explicacion, 400)} · ${Number(r.usd).toFixed(4)} USD (${Object.entries(g.ia).map(([m, x]) => `${m} ${x.veces} veces, ${x.entra} entran, ${x.sale} salen`).join('; ')}) · efecto ${JSON.stringify(r.efecto || null).slice(0, 1500)} · prueba ${JSON.stringify(r.prueba || null).slice(0, 6000)}`);
    if (estado === 'aplicada' && !ensayo) r.prueba = await comprobarNueva(r, { q, h, pedir }).catch((e) => { console.error('[reglas generador] página nueva', r.id, e.message); return r.prueba; });
    // La regla ya quedó como quedó: que Telegram falle no la regresa a la fila.
    for (let k = 0; k < 3; k++) try { await avisar(r, { q }); break; } catch (e) { console.error(`[reglas generador] aviso de la #${r.id}`, e.message); await new Promise((x) => setTimeout(x, deps.espera ?? 20000)); }
    return r;
  };
  const ps = await pedidosDe(f, q);
  if (!ps.length) return cerrar('no_paso', { nota: 'ya no existe el pedido' });
  const parecidos = await parecidosA(ps, q);
  let w, t, fallo = '';
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    w = await escribir(ps, { pedir, parecidos, fallo });
    const base = { regla: w.regla || f.regla, explicacion: w.explicacion };
    if (w.igual_a && reglasActivas().some((a) => a.id === w.igual_a)) return cerrar('no_paso', { ...base, nota: `ya lo cumple la regla ${w.igual_a}, así que no hizo falta otra` });
    if (w.contradice_fija) return cerrar('no_paso', { ...base, nota: `choca con una regla fija del generador: "${w.contradice_fija}"` });
    if (w.clase !== 'regla') return cerrar('no_paso', { ...base, nota: `${w.clase === 'solo_de_ese_negocio' ? 'ese cambio solo le sirve a ese negocio' : 'es general, pero hay que programarlo a mano en el generador'}. ${w.explicacion}` });
    t = await probar(f.id, w, ps, { q, h, pedir, g });
    if (t.pasa || usd(g).ia > TOPE()) break;
    fallo = `Regla: ${w.regla}\nQué falló: ${t.motivos.join(' | ') || 'ninguna parte arregló el problema'}`;
    L(`#${f.id} vuelta ${vuelta + 1} no pasó: ${corto(fallo, 900)}`);
  }
  if (t.pasa) Object.assign(w, await describir(w, t.efecto, ps, pedir));
  const campos = { regla: w.regla, explicacion: w.explicacion, efecto: t.efecto, prueba: { ...t.prueba, motivos: t.motivos } };
  if (!t.pasa) return cerrar('no_paso', { ...campos, nota: porQueNo(t) });
  if (w.contradice && reglasActivas().some((a) => a.id === w.contradice)) return cerrar('pregunta', { ...campos, contra: w.contradice, nota: null });
  return cerrar('aplicada', { ...campos, contra: null, nota: null });
}

let trabajando = null;
/** Va sacando de la fila, una por una. */
export function trabajar(deps = {}) {
  if (trabajando) return trabajando;
  const q = deps.q || pdb.q;
  trabajando = (async () => {
    await migrar({ q });
    for (let k = 0; k < 50; k++) {
      const f = (await q(`UPDATE prospeccion.reglas_candidatas SET estado='probando', intentos=intentos+1, actualizado=now() WHERE id = (SELECT id FROM prospeccion.reglas_candidatas WHERE estado='en_fila' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`)).rows?.[0];
      if (!f) return;
      try { await procesar(f, deps); } catch (e) {
        console.error('[reglas generador]', f.id, e.message);
        if (f.intentos < 3) { await poner(f.id, 'en_fila', { q }); await new Promise((r) => setTimeout(r, deps.espera ?? 60000)); } else {
          await poner(f.id, 'no_paso', { q, nota: `no se pudo probar: ${corto(e.message, 200)}` });
          if (!f.clave.startsWith('ensayo')) await (deps.avisar || avisarRegla)(await leer(f.id, q), { q });
        }
      }
    }
  })().finally(() => { trabajando = null; });
  return trabajando;
}

/* ------------------------------ 4. Avisar y botones ------------------------------ */

const PAGINA = () => `${config.urlClientes}/plantillas/reglas`;
/** Mensaje corto para Sebastián. `activas`: para citar la regla con la que choca. */
export function textoRegla(r, ped, { activas = reglasActivas() } = {}) {
  const n = (r.prueba?.muestras || []).length, costo = `Costó ${Number(r.usd || 0).toFixed(2)} dólares de IA.`, de = ped ? `Salió del pedido #${ped.grupo || ped.id}: "${corto(ped.pedido, 160)}"` : null;
  const partes = r.efecto || {}, pares = [...(r.prueba?.nombres || []), ...(r.prueba?.escritos || [])], solo = partes.revision && !partes.textos && !partes.css && !partes.instruccion;
  const porque = String(r.nota || '').replace(/\.+$/, '');
  if (r.estado === 'aplicada') return [`Regla ${r.id} activa para las páginas nuevas.`, r.explicacion, partes.css ? `El cambio de estilo vale para ${partes.css.length > 1 ? 'las plantillas' : 'la plantilla'} ${partes.css.map((c) => c.letra).join(', ')}${partes.revision ? '; en las demás, la revisión automática lo nota y lo manda corregir' : ''}.` : null, de, `La probé en ${n} sitios de muestra, en celular y computadora: ${solo ? 'la revisión automática ya nota el problema y lo manda corregir' : 'arregla el problema y no daña lo demás'}.${partes.instruccion && pares.length ? ` De ${pares.length} textos de prueba, ${pares.filter((f) => f.cumple && !f.dana).length} quedaron bien.` : ''} Las páginas ya hechas no cambian.`, r.prueba?.nueva?.url ? `Así sale una página nueva de muestra: ${r.prueba.nueva.url}` : null, costo, `Todas las reglas: ${PAGINA()}`].filter(Boolean).join('\n\n');
  if (r.estado === 'pregunta') return [`La regla ${r.id} pasó la prueba, pero choca con la regla ${r.contra}, que ya está activa. ¿Con cuál me quedo?`, `La nueva: ${r.regla}`, `La de antes: ${activas.find((a) => a.id === r.contra)?.regla || `regla ${r.contra}`}`, de, 'Mientras no contestes, sigue la de antes.', costo].filter(Boolean).join('\n\n');
  return [`El pedido #${ped?.grupo || ped?.id || '?'} no entró al generador; las páginas nuevas siguen igual.`, `Por qué: ${porque}.`, ped ? `Pedido: "${corto(ped.pedido, 160)}"` : null, costo].filter(Boolean).join('\n\n');
}
const botones = (r) => (r.estado === 'aplicada' ? [[{ text: 'Quitar esta regla', callback_data: `reg:quitar:${r.id}` }]]
  : r.estado === 'pregunta' ? [[{ text: 'La nueva', callback_data: `reg:nueva:${r.id}` }, { text: 'La de antes', callback_data: `reg:antes:${r.id}` }]]
    : r.estado === 'quitada' ? [[{ text: 'Volver a ponerla', callback_data: `reg:poner:${r.id}` }]] : [[{ text: 'Probar otra vez', callback_data: `reg:probar:${r.id}` }]]);

export async function avisarRegla(r, { q = pdb.q } = {}) {
  const { tgLlamar, avisoActivo } = await import('./pedidos.js');
  if (!avisoActivo()) return false;
  const ped = (await q(`SELECT id, grupo, pedido, aviso_msg FROM prospeccion.pedidos_operadora WHERE id = ANY($1) ORDER BY id LIMIT 1`, [r.pedidos])).rows?.[0] || null;
  const m = await tgLlamar('sendMessage', { text: textoRegla(r, ped).slice(0, 4000), link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: botones(r) }, ...(ped?.aviso_msg ? { reply_parameters: { message_id: Number(ped.aviso_msg), allow_sending_without_reply: true } } : {}) });
  L(`#${r.id} aviso entregado en Telegram, mensaje ${m?.message_id} (${r.estado}, botón "${botones(r)[0][0].text}")`);
  return true;
}

/** Botones "reg:…" → {texto, teclado} (lo que contesta el bot y los botones que quedan) o null si no es de reglas. */
export async function atenderBotonRegla(data, { q = pdb.q, empezar = true } = {}) {
  const m = /^reg:(quitar|poner|nueva|antes|probar):(\d+)$/.exec(String(data || ''));
  if (!m) return null;
  await migrar({ q });
  const r = await leer(m[2], q), id = Number(m[2]);
  if (!r) return { texto: `No encontré la regla ${id}.` };
  const fin = async (texto) => ({ texto, teclado: botones(await leer(id, q)) });
  if (m[1] === 'quitar') { if (r.estado !== 'aplicada') return fin(`La regla ${id} ya no estaba activa.`); await poner(id, 'quitada', { q }); return fin(`Quité la regla ${id}. Las páginas nuevas ya no la llevan; las que ya la tienen se quedan igual.`); }
  if (m[1] === 'poner') { if (r.estado !== 'quitada' || !r.efecto) return fin(`La regla ${id} no se puede volver a poner ahora.`); await poner(id, 'aplicada', { q }); return fin(`La regla ${id} está activa otra vez para las páginas nuevas.`); }
  if (m[1] === 'probar') { if (r.estado !== 'no_paso') return fin(`La regla ${id} no está esperando otra prueba.`); await q(`UPDATE prospeccion.reglas_candidatas SET estado='en_fila', intentos=0, actualizado=now() WHERE id=$1`, [id]); if (empezar) trabajar().catch((e) => console.error('[reglas generador]', e.message)); return { texto: 'Va otra vez a prueba. Te aviso aquí cómo sale.', teclado: [] }; }
  if (r.estado !== 'pregunta') return fin('Eso ya estaba decidido.');
  if (m[1] === 'antes') { await poner(id, 'quitada', { q, nota: `Sebastián prefirió la regla ${r.contra}` }); return { texto: `Se queda la regla ${r.contra}. La nueva no entró.`, teclado: [] }; }
  if (r.contra) await poner(r.contra, 'quitada', { q, nota: `la reemplazó la regla ${id}` });
  await poner(id, 'aplicada', { q });
  return fin(`Entró la regla ${id} en lugar de la ${r.contra}. Vale para las páginas nuevas.`);
}

/* ------------------------------ Página y arranque ------------------------------ */

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ESTADO = { aplicada: ['Activa', '#1B7F4B'], pregunta: ['Espera tu respuesta', '#8A6D00'], en_fila: ['En fila', '#666'], probando: ['Probándose', '#3558A8'], no_paso: ['No entró', '#B3261E'], quitada: ['Quitada', '#666'], ensayo_paso: ['Pasa la prueba, sin activar', '#3558A8'] };
export async function listar({ q = pdb.q, ensayos = false } = {}) { await migrar({ q }); return (await q(`SELECT id, clave, regla, explicacion, estado, efecto, prueba, usd, activada, actualizado FROM prospeccion.reglas_candidatas WHERE estado = ANY($1) AND ($2 OR clave NOT LIKE 'ensayo%') ORDER BY (estado='aplicada') DESC, (estado='pregunta') DESC, id DESC LIMIT 200`, [Object.keys(ESTADO), ensayos])).rows || []; }
/** Página pública sin datos de negocios: solo la regla y las capturas de las páginas de prueba. */
export function pagina(rs) {
  const filas = rs.map((r) => {
    const [t, color] = ESTADO[r.estado], todas = [...(r.prueba?.completa || []), ...(r.prueba?.css || []).flatMap((c) => c.resultados || [])].filter((x) => x.tipo === 'muestra' && x.capturas?.antes?.[0] && x.capturas?.despues?.[0]), caps = todas.filter((x, i) => todas.findIndex((y) => y.letra === x.letra) === i), nombres = r.prueba?.muestras || [];
    return `<article><p class="e" style="color:${color}">Regla ${r.id} · ${String(r.clave).startsWith('ensayo') ? 'Ensayo · ' : ''}${esc(t)}</p><h2>${esc(r.explicacion ? r.regla : 'Todavía se está escribiendo')}</h2>${r.estado === 'no_paso' ? '<p>No pasó la prueba. Las páginas nuevas siguen igual.</p>' : r.explicacion ? `<p>${esc(r.explicacion)}</p>` : ''}<p class="d">${nombres.length ? `Probada en ${nombres.length} sitios de muestra · ` : ''}${Number(r.usd || 0).toFixed(2)} dólares de IA${r.activada ? ` · activa desde el ${new Date(r.activada).toLocaleDateString('es-MX', { timeZone: 'America/Merida', day: 'numeric', month: 'long' })}` : ''}</p>${caps.slice(0, 2).map((c) => `<p class="d">Plantilla ${esc(c.letra)}: <a href="${esc(c.capturas.antes[0])}">antes</a> · <a href="${esc(c.capturas.despues[0])}">después</a></p>`).join('')}${r.prueba?.nueva?.url ? `<p class="d"><a href="${esc(r.prueba.nueva.url)}">Así sale una página nueva de muestra</a>${r.prueba.nueva.fotos?.length ? `. Las fotos quedaron: ${r.prueba.nueva.fotos.map((f) => esc(f.nombre)).join(', ')}` : ''}</p>` : ''}</article>`;
  }).join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Reglas del generador</title><style>body{font:16px/1.5 system-ui,sans-serif;margin:0;padding:20px;color:#1d1d1f;background:#f6f6f4}main{max-width:720px;margin:0 auto}h1{font-size:24px;margin:0 0 4px}article{background:#fff;border-radius:12px;padding:16px 18px;margin-top:14px}h2{font-size:18px;line-height:1.35;margin:4px 0 6px}p{margin:6px 0}.e{font-weight:600;font-size:14px}.d{color:#5c5c5c;font-size:14px}a{color:#3558A8}</style></head><body><main><h1>Reglas del generador</h1><p>Salen de los pedidos que marcas "Al generador". Valen solo para las páginas nuevas.</p>${filas || '<article><p>Todavía no hay ninguna. En cuanto marques un pedido "Al generador", aparece aquí.</p></article>'}</main></body></html>`;
}

export function rutas(app) {
  const no = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
  app.get('/plantillas/reglas', async (c) => (pdb.activo() ? c.html(pagina(await listar({ ensayos: c.req.query('ensayos') === '1' })), 200, no) : c.text('sin base', 503)));
  app.get('/plantillas/reglas.json', async (c) => (pdb.activo() ? c.json({ encendido: activo(), en_memoria: reglasActivas().map((r) => r.id), reglas: (await listar({ ensayos: c.req.query('ensayos') === '1' })).map(({ id, regla, explicacion, estado, usd: u, efecto }) => ({ id, regla: explicacion ? regla : null, estado, usd: Number(u), partes: Object.keys(efecto || {}) })) }, 200, no) : c.json({ encendido: false }, 503)));
}

/** Pedidos ya marcados "Al generador" antes de que el botón hiciera algo: entran a la fila. */
/** Los que aprobó por voz: quedan marcados igual que con el botón. Uno que ya decidió, o que ya tuvo su regla, no se toca. */
export async function marcarPorVoz(ids, { q = pdb.q } = {}) {
  await migrar({ q });
  const hechos = [];
  for (const id of ids) {
    const r = (await q(`SELECT count(*)::int AS n, count(decision)::int AS decididos, min(id) AS primero FROM prospeccion.pedidos_operadora WHERE coalesce(grupo, id) = (SELECT coalesce(grupo, id) FROM prospeccion.pedidos_operadora WHERE id=$1)`, [Number(id)])).rows[0];
    if (!r.n || r.decididos || (await q(`SELECT 1 FROM prospeccion.reglas_candidatas WHERE clave=$1`, [`pedido-${r.primero}`])).rows.length) continue;
    const { decidirPedido } = await import('./pedidos.js');
    if (await decidirPedido(id, 'generador', { q })) hechos.push(Number(id));
  }
  return hechos;
}
export async function encolarMarcados({ q = pdb.q, empezar = false } = {}) {
  await migrar({ q });
  const gs = (await q(`SELECT DISTINCT coalesce(p.grupo, p.id) AS g FROM prospeccion.pedidos_operadora p WHERE p.decision='generador' AND p.canal <> 'prueba' AND NOT EXISTS (SELECT 1 FROM prospeccion.reglas_candidatas r WHERE r.clave = 'pedido-' || coalesce(p.grupo, p.id)) ORDER BY 1`)).rows || [];
  for (const { g } of gs) await encolarPedido(g, { q, empezar });
  return gs.map((x) => x.g);
}

export async function iniciar() {
  if (process.env.NODE_ENV === 'test' || !pdb.activo()) return;
  const n = await cargar();
  L(`${n} reglas activas${activo() ? '' : ' · apagado, no se prueban nuevas'}`);
  if (!activo()) return;
  const desde = new Date();
  // Lo que un reinicio dejó a medias vuelve a la fila (se espera a que termine de cerrar el proceso anterior).
  setTimeout(async () => {
    try {
      await pdb.q(`UPDATE prospeccion.reglas_candidatas SET estado='en_fila' WHERE estado='probando' AND actualizado < $1`, [desde]);
      const v = await marcarPorVoz(POR_VOZ);
      if (v.length) L(`marcados por voz: ${v.map((x) => `#${x}`).join(', ')}`);
      const m = await encolarMarcados();
      L(`marcados antes: ${m.length ? m.map((x) => `#${x}`).join(', ') : 'ninguno'}`);
      await trabajar();
    } catch (e) { console.error('[reglas generador] arranque', e.message); }
  }, 100000).unref?.();
}
// 27-dic-2026, 13:30 en Buenos Aires: "Sí" a "¿Activo la regla de los nombres de platillos?". Es el pedido 47.
export const POR_VOZ = [47];
