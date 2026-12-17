// Más propuestas sin rehacer las que ya hay (14-dic-2026, Sebastián: "genera más propuestas para los tres negocios que
// se quedaron con pocas"). A diferencia de regenerar(), aquí no se toca nada de lo que el negocio ya tiene: ni las
// ediciones de la operadora, ni las que ocultó, ni sus calificaciones. Se generan diseños de letras que el negocio no
// tiene, se revisan, y solo las que pasan la revisión se agregan al final de su lista (mismo token y misma liga).
// No le escribe a nadie: ni a la operadora ni al negocio. La aprobación automática y el carrusel siguen como estén.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';

export const MAX_OPCIONES = 12; // la ruta /p/<folio>/<n> sirve de la 1 a la 12

/** Copia los archivos de un diseño nuevo al token del negocio (cambiando el token en el contenido). No sobreescribe,
 * salvo sobreescribir:true para una letra que el negocio no tiene en su lista (archivo suelto de un intento anterior). */
export async function copiarDiseno(dir, tokenNuevo, tokenViejo, letra, { sobreescribir = false } = {}) {
  const origen = path.join(dir, tokenNuevo);
  const destino = path.join(dir, tokenViejo);
  const copiados = [];
  for (const f of await fs.readdir(origen).catch(() => [])) {
    if (!(f === `${letra}.html` || f.startsWith(`${letra}.`) || f.startsWith(`${letra}-`))) continue;
    const d = path.join(destino, f);
    if (!sobreescribir && await fs.access(d).then(() => true).catch(() => false)) continue;
    const buf = await fs.readFile(path.join(origen, f));
    const texto = /\.(html|css|js|json|txt|svg)$/i.test(f) ? buf.toString('utf8').split(tokenNuevo).join(tokenViejo) : null;
    await fs.writeFile(d, texto ?? buf);
    copiados.push(f);
  }
  return copiados;
}

/** Diseños nuevos para un negocio, agregados a su lista. → {antes, agregadas:[letras], rechazadas:[{letra, motivos}]} */
export async function agregarPropuestas(n, deps = {}) {
  const { DIR_PROPUESTAS } = deps.dir ? { DIR_PROPUESTAS: deps.dir } : await import('../generador/propuestas_html.js');
  const RA = deps.ra || await import('./revision_auto.js');
  const mostrar = deps.mostrar || (await import('../entrevista/propuestas.js')).mostrar;
  const procesar = deps.procesarMateriales || (await import('../generador/materiales.js')).procesarMateriales;
  if (!n?.token || !n.entrevista_id) throw new Error('el negocio no tiene propuestas');
  const e = deps.entrevista || await edb.obtener(n.entrevista_id);
  if (!e?.brief) throw new Error('no se encontró su entrevista');
  const usadas = (n.opciones || []).map((o) => o.letra);
  const lugar = MAX_OPCIONES - usadas.length;
  if (lugar <= 0) return { antes: usadas.length, agregadas: [], rechazadas: [], motivo: 'ya tiene 12' };
  const mat = await procesar(e.id, e.brief, { aceptarLoQueHay: true });
  // Para un prospecto basta 1 diseño sin defectos medibles (al chat de un cliente se le mandan mínimo 2); cada uno se revisa abajo.
  const m = await mostrar(e, e.brief, mat, { excluir: usadas, minimoLimpias: 1 });
  const tokenNuevo = m.propuestas.token;
  const nuevas = (m.propuestas.opciones || []).filter((o) => !usadas.includes(o.letra));
  console.log(`[mas propuestas] ${n.folio}: el generador entregó ${(m.propuestas.opciones || []).map((o) => o.letra).join(',') || 'ninguna'} (ya tenía ${usadas.join(',')})`);
  const candidatas = [];
  for (const o of nuevas) {
    const copiados = await copiarDiseno(DIR_PROPUESTAS, tokenNuevo, n.token, o.letra, { sobreescribir: true });
    if (copiados.includes(`${o.letra}.html`)) candidatas.push({ letra: o.letra, nombre: o.nombre, url: String(o.url).split(tokenNuevo).join(n.token), completa: o });
  }
  // Revisión de cada nueva antes de agregarla: solo se agregan las que pasan (la operadora no ve las que fallan).
  const prueba = { ...n, opciones: [...(n.opciones || []), ...candidatas.map(({ letra, nombre, url }) => ({ letra, nombre, url }))] };
  const agregadas = [];
  const rechazadas = [];
  const fotos = deps.fotos !== undefined ? deps.fotos : await (await import('./logo_propuestas.js')).fotosDelNegocio(n).catch(() => []);
  const corregir = deps.corregir || (await import('../generador/revision_visual.js')).corregirUna;
  const revisar = (numero, c) => RA.revisarOpcion(prueba, { numero, letra: c.letra, url: c.url }, { fotos }).catch((err) => ({ ok: false, motivos: [`no se pudo revisar: ${err.message}`] }));
  for (const [k, c] of candidatas.entries()) {
    if (agregadas.length >= lugar) break;
    const numero = usadas.length + k + 1;
    let r = await revisar(numero, c);
    // Si falla por algo que se puede corregir, se intenta una vez (como en la revisión automática); si no queda, se deshace.
    const corregibles = (r.motivos || []).filter((x) => !/no se pudo revisar|no se encontró el archivo|fotos del negocio|se repite \d+ veces|foto repetida/.test(x));
    if (!r.ok && corregibles.length) {
      const archivo = path.join(DIR_PROPUESTAS, n.token, `${c.letra}.html`);
      const caps = (r.capturas || []).slice(0, 1).map((u) => ({ url: u, vista: 'celular' })).concat((r.capturas || []).slice(-1).map((u) => ({ url: u, vista: 'computadora' })));
      const arreglo = await corregir({ letra: c.letra, nombre: `Propuesta ${numero}`, url: c.url, archivo }, corregibles, caps).catch(() => false);
      if (arreglo) {
        const otra = await revisar(numero, c);
        if (otra.ok) r = otra; else await fs.writeFile(arreglo.archivo, arreglo.original, 'utf8').catch(() => {});
      }
    }
    if (r.ok) agregadas.push(c); else rechazadas.push({ letra: c.letra, motivos: (r.motivos || []).slice(0, 3) });
  }
  if (agregadas.length) {
    const fresco = await pdb.porId(n.id);
    if (fresco.token !== n.token) throw new Error('el token del negocio cambió mientras se generaban');
    const opciones = [...(fresco.opciones || []), ...agregadas.map(({ letra, nombre, url }) => ({ letra, nombre, url }))];
    await pdb.actualizar(n.id, { opciones });
    // La entrevista también las conoce, para que la asistente de revisión las pueda editar como las demás.
    const e2 = await edb.obtener(n.entrevista_id);
    const p = e2?.brief?.marca?.propuestas;
    if (p && p.token === n.token) {
      const ya = new Set((p.opciones || []).map((o) => o.letra));
      const mas = agregadas.filter((c) => !ya.has(c.letra)).map((c) => ({ ...c.completa, url: c.url }));
      const final = { ...e2.brief, marca: { ...e2.brief.marca, propuestas: { ...p, opciones: [...(p.opciones || []), ...mas], usados: [...(p.usados || []), tokenNuevo] } } };
      await edb.guardar(e2.id, { brief: final });
    }
  }
  return { antes: usadas.length, agregadas: agregadas.map((c) => c.letra), rechazadas };
}

/** Las buenas que se ven (no ocultas) según la última revisión completa. */
export function buenasVisibles(n, rev) {
  const oc = new Set((Array.isArray(n.ocultas) ? n.ocultas : []).map(Number));
  return (Array.isArray(rev?.opciones) ? rev.opciones : []).filter((o) => o.ok && !oc.has(Number(o.numero)));
}

// Café La Habana, La Burg y Pizza & Corre, una sola vez (14-dic-2026). Una ronda por negocio si tiene menos de 4 buenas
// visibles (después de una ronda ya casi no quedan letras del giro sin usar). Solo deja constancia en la bitácora; no avisa a nadie.
export async function masPropuestasUnaVez({ clave = 'mas_propuestas_14dic', folios = null, corregir = false, marcarAlFinal = false } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  const marcar = () => pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  // marcarAlFinal: si un despliegue corta la vuelta a medias, se repite en el siguiente arranque (las letras usadas se excluyen).
  if (!marcarAlFinal) await marcar();
  const RA = await import('./revision_auto.js');
  const lista = folios
    ? (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE folio = ANY($1)`, [folios])).rows
    : (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE folio IN ('wykczb', '9x8juq') OR nombre ILIKE '%pizza%corre%'`)).rows;
  console.log(`[mas propuestas] ${lista.map((n) => `${n.folio} ${n.nombre}`).join(' | ') || 'ninguno encontrado'}`);
  for (const n0 of lista) {
    let n = n0;
    for (let ronda = 1; ronda <= 1; ronda++) {
      const rev0 = await RA.revisarProspecto(n, { reusar: true }).catch(() => null);
      const antes = buenasVisibles(n, rev0).length;
      if (antes >= RA.minimoOpciones()) { console.log(`[mas propuestas] ${n.folio} ${n.nombre}: ya tiene ${antes} buenas visibles`); break; }
      let r = await agregarPropuestas(n).catch((err) => { console.error('[mas propuestas]', n.folio, err.message); return null; });
      // Sin diseños nuevos igual se vuelven a revisar y a corregir las que ya tiene.
      if (!r) { if (!corregir) break; r = { agregadas: [], rechazadas: [] }; }
      n = await pdb.porId(n.id);
      const rev = await RA.revisarProspecto(n, { reusar: false }).catch((err) => { console.error('[mas propuestas] revisar', n.folio, err.message); return null; });
      let buenas = buenasVisibles(n, rev);
      // Si sigue corto, se intenta corregir las que fallan (se deshace la corrección que no pase la revisión).
      if (corregir && rev && buenas.length < RA.minimoOpciones()) {
        const c = await RA.corregirProspecto(n, rev).catch((err) => { console.error('[mas propuestas] corregir', n.folio, err.message); return null; });
        if (c) { buenas = buenasVisibles(n, c); console.log(`[mas propuestas] ${n.folio} corregidas: ${c.buenas}/${c.total}`); }
      }
      console.log(`[mas propuestas] ${n.folio} ${n.nombre} ronda ${ronda}: agregadas ${r.agregadas.join(',') || 'ninguna'}${r.rechazadas.length ? ` · no pasaron ${r.rechazadas.map((x) => `${x.letra} (${x.motivos.join('; ')})`).join(' | ')}` : ''} · ${(n.opciones || []).length} en total · buenas visibles ${buenas.length}: ${buenas.map((o) => o.numero).join(',')}`);
      if (buenas.length >= RA.minimoOpciones() || (!r.agregadas.length && !r.rechazadas.length)) break;
    }
  }
  if (marcarAlFinal) await marcar();
  console.log('[mas propuestas] listo');
}

// Segunda vuelta (14-dic-2026): los restaurantes no respetaban las letras ya usadas y La Burg no recibió ninguna nueva.
export function masPropuestasV2UnaVez() { return masPropuestasUnaVez({ clave: 'mas_propuestas_14dic_v2', folios: ['9x8juq', '2ww53h', 'wykczb'], corregir: true }); }

// Tercera vuelta (14-dic-2026), solo Pizza & Corre: otro despliegue cortó la segunda antes de llegar a ella.
// Cuarta vuelta, solo Pizza & Corre: el generador retenía los diseños nuevos (pedía 2 limpios) y la revisión contaba el
// ejemplo a propósito como roto.
export function masPropuestasV4UnaVez() { return masPropuestasUnaVez({ clave: 'mas_propuestas_14dic_v4', folios: ['2ww53h'], corregir: true, marcarAlFinal: true }); }

export function masPropuestasV3UnaVez() { return masPropuestasUnaVez({ clave: 'mas_propuestas_14dic_v3', folios: ['2ww53h'], corregir: true, marcarAlFinal: true }); }

/** Banda de la plantilla Estrellas sin promoción: el título repetía el texto del botón ("Ordena ahora" dos veces). */
export function bandaSinRepetir(html, contorno) {
  return String(html || '').replace(/(<div class="eg-banda-txt"><h2 class="eg-tit">)([\s\S]*?)(<\/h2><a class="eg-pill"[^>]*>)([\s\S]*?)(<\/a>)/g, (m, a, h2, b, boton, c) => {
    const norm = (x) => x.replace(/<[^>]+>/g, ' ').replace(/→/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    return norm(h2) && norm(h2) === norm(boton) ? `${a}${contorno('¿Se te antojó?')}${b}${boton}${c}` : m;
  });
}

export async function bandaEstrellasUnaVez({ clave = 'banda_estrellas_14dic' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const { contorno } = await import('../generador/opciones/estrellas/estrellas.js');
  let k = 0;
  for (const tok of await fs.readdir(DIR_PROPUESTAS).catch(() => [])) {
    for (const f of await fs.readdir(path.join(DIR_PROPUESTAS, tok)).catch(() => [])) {
      if (!f.endsWith('.html')) continue;
      const archivo = path.join(DIR_PROPUESTAS, tok, f);
      const html = await fs.readFile(archivo, 'utf8').catch(() => null);
      if (!html || !html.includes('eg-banda-txt')) continue;
      const nuevo = bandaSinRepetir(html, contorno);
      if (nuevo === html) continue;
      await fs.writeFile(archivo, nuevo, 'utf8');
      k++;
      console.log(`[mas propuestas] banda sin título repetido: ${tok}/${f}`);
    }
  }
  console.log(`[mas propuestas] banda Estrellas: ${k} archivos`);
}

/** Quita del menú los renglones que son fotos del lugar y no platillos (de las propuestas recién agregadas). */
export function sinLugaresEnMenu(html, nombres) {
  let s = String(html || '');
  let k = 0;
  for (const nom of nombres) {
    const esc = nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    s = s.replace(new RegExp(`<(li|article)\\b[^>]*>(?:(?:(?!<\\/\\1>)(?!<img\\b)[\\s\\S])*?>)?\\s*${esc}\\s*<(?:(?!<\\/\\1>)(?!<img\\b)[\\s\\S])*?<\\/\\1>`, 'g'), () => { k++; return ''; });
  }
  return { html: s, quitados: k };
}

export function menuSinLugaresV2UnaVez() { return menuSinLugaresUnaVez({ clave: 'menu_sin_lugares_14dic_v2' }); }

export async function menuSinLugaresUnaVez({ clave = 'menu_sin_lugares_14dic' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const { NO_PLATILLO } = await import('../generador/ilustrativas.js');
  for (const folio of ['9x8juq', '2ww53h', 'wykczb']) {
    const n = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE folio = $1`, [folio])).rows[0];
    if (!n?.token) continue;
    for (const o of n.opciones || []) {
      const archivo = path.join(DIR_PROPUESTAS, n.token, `${o.letra}.html`);
      const html = await fs.readFile(archivo, 'utf8').catch(() => null);
      if (!html) continue;
      // nombres de renglones del menú que parecen del lugar
      const nombres = [...new Set([...html.matchAll(/<(?:li|article)\b[^>]*>(?:(?:(?!<\/(?:li|article)>)(?!<img\b)[\s\S])*?>)?\s*([^<>]{6,70}?)\s*</g)].map((m) => m[1].trim()).filter((t) => NO_PLATILLO.test(t) && !/\$\d/.test(t)))];
      // Del lugar: nombra al negocio o empieza con una palabra de lugar ("Restaurante La Burg al aire libre", "Área exterior…").
      const lugares = nombres.filter((t) => new RegExp(n.nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(t) || /^(restaurante|[áa]rea|local|fachada|interior|exterior|terraza)\b/i.test(t));
      if (!lugares.length) continue;
      const r = sinLugaresEnMenu(html, lugares);
      if (!r.quitados) continue;
      await fs.writeFile(archivo, r.html, 'utf8');
      console.log(`[mas propuestas] menú sin fotos del lugar ${folio}/${o.letra}: ${lugares.join(' | ')} (${r.quitados})`);
    }
  }
}

// Diagnóstico de una vez (14-dic-2026): por qué el generador retiene los diseños nuevos de Pizza & Corre. Solo bitácora.
export async function diagPizzaUnaVez({ clave = 'diag_pizza_14dic', folio = '2ww53h' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const n = (await pdb.q(`SELECT id, entrevista_id FROM prospeccion.negocios WHERE folio = $1`, [folio])).rows[0];
  if (!n?.entrevista_id) { console.log(`[diag pizza] sin entrevista`); return; }
  const ev = (await edb.q(`SELECT tipo, datos, creado FROM eventos WHERE entrevista_id = $1 AND tipo IN ('revision_opciones','opciones_retenidas') ORDER BY id DESC LIMIT 4`, [n.entrevista_id]).catch((e) => ({ rows: [], e }))).rows;
  for (const x of ev.reverse()) {
    const d = typeof x.datos === 'string' ? JSON.parse(x.datos) : x.datos;
    if (x.tipo === 'opciones_retenidas') { console.log(`[diag pizza] retenidas ${JSON.stringify(d).slice(0, 300)}`); continue; }
    for (const r of d.revision || []) console.log(`[diag pizza] intento ${d.intento} ${r.letra} ok=${r.ok} medibles=${r.medibles}: ${JSON.stringify(r.problemas || []).slice(0, 700)}`);
  }
  const ra = (await pdb.q(`SELECT motivos FROM prospeccion.revision_auto WHERE negocio_id = $1 ORDER BY creado DESC LIMIT 1`, [n.id])).rows[0];
  console.log(`[diag pizza] última revisión de sus 7: ${JSON.stringify(ra?.motivos || null).slice(0, 1500)}`);
}

/** Negocios con menos de 6 propuestas generadas o menos de 4 visibles (regla de Sebastián, 17-dic-2026). Solo bitácora. */
export function cortos(negocios, { visiblesDe }) {
  return negocios.map((n) => ({ folio: n.folio, nombre: n.nombre, estado: n.revision_estado || null, total: (n.opciones || []).length, visibles: visiblesDe(n).length, letras: (n.opciones || []).map((o) => o.letra).join(',') }))
    .filter((x) => x.total < 6 || x.visibles < 4);
}
export async function diagMenosDeSeis() {
  if (!pdb.activo()) return [];
  const { visibles } = await import('./rutas.js');
  const filas = (await pdb.q(`SELECT folio, nombre, opciones, ocultas, puntajes, revision_estado FROM prospeccion.negocios WHERE token IS NOT NULL AND baja IS NOT TRUE ORDER BY folio`)).rows;
  const c = cortos(filas, { visiblesDe: visibles });
  console.log(`[menos de 6] ${c.length} de ${filas.length} negocios: ${c.map((x) => `${x.folio} ${x.nombre} [${x.estado}] ${x.total} generadas, ${x.visibles} visibles (${x.letras})`).join(' | ')}`);
  return c;
}
