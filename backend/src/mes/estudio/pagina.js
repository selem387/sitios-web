// /negocios/estudio (26-dic-2026): Sebastián consiguió 1,200 búsquedas gratis en ScrapeCreators y quiere probar un giro. Aquí pega la clave
// de esa cuenta y se hace el estudio de un solo giro, con los interruptores apagados: no cambia ninguna publicación ni renueva nada solo.
// La clave se comprueba, se guarda en la base y no se vuelve a mostrar ni se imprime. Solo la abre el operador general.
import { cliente, hayClave, cargarClave, guardarClave } from './consultas.js';
import { CUESTA, estudiar, girosActivos, migrar, resumen } from './index.js';
import { giroPorClave } from './giros.js';
import { conMarca } from './especial.js';

export const DE_PRUEBA = 'cafeteria';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const amable = (m) => Object.assign(new Error(m), { amable: true });
const L = (t) => console.log(`[estudio] ${t}`);
const miles = (n) => Number(n).toLocaleString('es-MX');

let ultimo = null;
/** Anota el crédito cuando cambia. */
export async function mirarSaldo({ hacer = cliente } = {}) {
  if (!await cargarClave()) return null;
  const s = await hacer({}).verSaldo();
  if (s !== ultimo) L(`crédito ${s}${ultimo == null ? '' : ` (antes ${ultimo})`}`);
  return (ultimo = s);
}

/** Comprueba la clave viendo el crédito, que no gasta, y la guarda. → crédito */
export async function ponerClave(texto, { hacer = cliente } = {}) {
  const clave = String(texto || '').trim();
  if (!/^[\w.-]{12,200}$/.test(clave)) throw amable('Eso no parece una clave. Cópiala con el botón de copiar de ScrapeCreators y pégala completa.');
  let s;
  try { s = await hacer({ clave }).verSaldo(); } catch (e) { throw amable(/ 40[13]$/.test(e.message) ? 'ScrapeCreators no reconoce esa clave. Cópiala otra vez y pégala completa.' : 'ScrapeCreators no contestó. Intenta otra vez en un momento.'); }
  await migrar(); await guardarClave(clave);
  L(`clave guardada; crédito ${s}`);
  return (ultimo = s);
}

const prueba = { giro: null, corriendo: false, error: null };
const de = (h) => { const m = h.metricas || {}; return [h.red === 'meta_ads' ? `anuncio, ${m.dias_activo} días activo` : h.tipo, h.autor, h.url].filter(Boolean).join(' · '); };
/** Un giro completo: competencia y anuncios, y lo viral de la semana. Si ya está hecho no gasta nada. → { antes, despues } */
export async function probar(clave, { deps = {} } = {}) {
  if (prueba.corriendo) return null;
  if (!giroPorClave(clave)) throw amable('Elige un giro de la lista.');
  Object.assign(prueba, { giro: clave, corriendo: true, error: null });
  const saldo = () => (deps.cliente || cliente)({}).verSaldo().catch(() => null);
  try {
    const antes = await saldo(), hechos = [];
    for (const tipo of ['mes', 'semana']) hechos.push(await estudiar(clave, tipo, { deps }));
    const despues = await saldo();
    for (const f of hechos.filter(Boolean)) {
      L(`prueba ${clave} ${f.tipo}: ${f.estado}, ${f.consultas} consultas, ${f.hallazgos.length} hallazgos, ${f.formulas.length} fórmulas${f.avisos.length ? `; avisos: ${f.avisos.join(' | ')}` : ''}${f.cuando ? `; cuándo: ${JSON.stringify(f.cuando)}` : ''}`);
      for (const h of f.hallazgos.slice(0, 12)) L(`prueba ${clave} ${h.id} ${de(h)} · ${JSON.stringify(h.metricas || {})} · ${String(h.dice || h.texto || '').replace(/\s+/g, ' ').slice(0, 160)}`);
      for (const x of f.formulas) L(`prueba ${clave} fórmula ${x.id}: ${x.nombre} · ${x.gancho} · de ${x.evidencias.join(', ')} · ${x.por_que}`);
    }
    L(`prueba ${clave} terminada: crédito ${antes} -> ${despues}`);
    ultimo = despues ?? ultimo;
    return { antes, despues };
  } catch (e) { prueba.error = e.message; L(`prueba ${clave} falló: ${e.message}`); throw e; } finally { prueba.corriendo = false; }
}

export function cuerpoEstudio({ clave, r, giros, corriendo = false, error = '', aviso = '' }) {
  const dato = (n) => (Number.isFinite(n) ? miles(n) : null), saldo = dato(r?.saldo);
  const formaClave = `<form method="post" action="/negocios/estudio/clave" class="num"><label for="clave">${clave ? 'Cambiar la clave' : 'Clave de ScrapeCreators'}</label><input id="clave" name="clave" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required><button class="${clave ? 'b2' : 'b1'}">${clave ? 'Cambiarla' : 'Guardar y probar cafeterías'}</button></form>`;
  const estudios = (r?.estudios || []).map((f) => `<section><h2>${esc(giroPorClave(f.giro)?.nombre || f.giro)}: ${f.tipo === 'mes' ? 'competencia y anuncios' : 'lo viral de la semana'}</h2>
<p>${f.estado === 'listo' ? 'Listo' : f.estado === 'vacio' ? 'Sin suficientes resultados' : f.estado === 'error' ? 'Falló' : 'En proceso'}. Usó ${f.consultas} búsquedas.</p>
${f.formulas.length ? `<h3>Lo que funciona</h3><ul>${conMarca(f.formulas, f.hallazgos).map((x) => `<li><b>${esc(x.nombre)}.</b> ${x.especial ? '<b>Solo para fechas especiales.</b> ' : ''}${esc(x.por_que)}</li>`).join('')}</ul>` : ''}
${f.hallazgos.length ? `<details><summary>De dónde salió (${f.hallazgos.length})</summary><ul>${f.hallazgos.map((h) => `<li><a href="${esc(/^https:/.test(h.url) ? h.url : '#')}" target="_blank" rel="noopener noreferrer">${esc(h.autor || 'Ver')}</a> ${esc(String(h.texto || '').slice(0, 140))}</li>`).join('')}</ul></details>` : ''}</section>`).join('');
  return `<h1>Estudio de cada giro</h1>
<p>Mira qué publica y anuncia la competencia y qué se hizo viral. Es una prueba: no cambia ninguna publicación ni se repite solo.</p>
${error ? `<p class="tarde" role="alert">${esc(error)}</p>` : ''}${aviso ? `<p role="status"><b>${esc(aviso)}</b></p>` : ''}
${clave ? `<p>${saldo ? `Quedan <b>${saldo}</b> búsquedas en ScrapeCreators.` : 'No se pudo ver cuántas búsquedas quedan.'}</p>
${corriendo ? '<p role="status"><b>Haciendo el estudio. Tarda unos minutos y esta página se actualiza sola.</b></p>' : `<form method="post" action="/negocios/estudio/probar" class="num"><label for="cual">Giro</label><select id="cual" name="giro" style="height:44px;border:1px solid var(--linea);border-radius:12px;background:var(--panel);padding:0 12px;font-size:16px">${giros.map((g) => `<option value="${esc(g.clave)}"${g.clave === DE_PRUEBA ? ' selected' : ''}>${esc(g.nombre)}</option>`).join('')}</select><button class="b1">Hacer el estudio de este giro</button></form><p>Usa hasta ${CUESTA.mes + CUESTA.semana} búsquedas.</p>`}`
    : `<ol><li>Entra a <a href="https://app.scrapecreators.com" target="_blank" rel="noopener">https://app.scrapecreators.com</a> y toca el botón de copiar junto a la clave, arriba.</li><li>Pégala aquí y guarda.</li></ol>${formaClave}`}
${estudios}${clave ? `<details><summary>Cambiar la clave</summary>${formaClave}</details>` : ''}${corriendo ? '<script>setTimeout(()=>location.replace("/negocios/estudio"),8000)</script>' : ''}`;
}

export function registrarEstudio(app, operador, { mismoSitio = null, estudioDeps = {} } = {}) {
  const sin = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }, hacer = estudioDeps.cliente || cliente;
  const general = async (c) => { const { res, cuenta } = await operador(c); return res || (cuenta.operador === 'general' ? null : c.redirect('/negocios', 302)); };
  const pinta = async (c, x = {}) => {
    await migrar(); await cargarClave();
    const { paginaSuelta } = await import('../../prospectos/negocios_pagina.js'), activos = await girosActivos();
    const giros = [...new Set([DE_PRUEBA, ...activos.map((g) => g.clave)])].map((clave) => ({ clave, nombre: giroPorClave(clave).nombre }));
    return c.html(paginaSuelta('Estudio de cada giro', cuerpoEstudio({ clave: hayClave(), r: await resumen({ deps: estudioDeps }), giros, corriendo: prueba.corriendo, error: prueba.error ? 'El estudio no terminó. Intenta otra vez.' : '', ...x })), x.error ? 400 : 200, sin);
  };
  const lanzar = (giro) => { probar(giro, { deps: estudioDeps }).catch(() => {}); };
  const post = (ruta, accion) => app.post(ruta, async (c) => {
    const res = await general(c);
    if (res) return res;
    if (!(await (mismoSitio || (await import('../../cuentas/salir.js')).mismoSitio)(c))) return c.text('Solicitud no válida.', 403);
    try { await accion(await c.req.parseBody()); } catch (e) { if (!e.amable) console.error('[estudio]', e.message); return pinta(c, { error: e.amable ? e.message : 'No se pudo. Intenta otra vez.' }); }
    return c.redirect('/negocios/estudio', 303);
  });
  app.get('/negocios/estudio', async (c) => (await general(c)) || pinta(c));
  // La primera vez, guardar la clave ya hace la prueba: es lo que pidió. Al cambiarla no.
  post('/negocios/estudio/clave', async (b) => { await migrar(); const primera = !await cargarClave(); await ponerClave(b.clave, { hacer }); if (primera) lanzar(DE_PRUEBA); });
  post('/negocios/estudio/probar', async (b) => { if (!await cargarClave()) throw amable('Primero pega la clave de ScrapeCreators.'); if (!giroPorClave(b.giro)) throw amable('Elige un giro de la lista.'); lanzar(String(b.giro)); });
}
