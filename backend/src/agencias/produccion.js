// De los datos que revisó la agencia a sus páginas y sus 30 publicaciones (29-dic-2026). Usa las piezas de siempre: el generador de propuestas, el
// revisor de páginas y el mes de publicaciones. Corre de fondo, un cliente a la vez; si el servidor se reinicia, sigue donde iba. De aquí no sale
// ningún mensaje para nadie: lo manda la agencia desde su WhatsApp.
//   material → redes → paginas → revision → calendario → listo
import crypto from 'node:crypto';
import * as pdb from '../prospectos/db.js';
import { medirTodo } from '../medidor.js';
import { dolares, TOPE_CALENDARIO } from '../prospectos/anuncio_gasto.js';
import * as D from './datos.js';
import * as F from './ficha.js';
import { armar, entender, giroGuardado } from './brief.js';
import { esBelleza } from '../generador/giros/belleza.js';

export const PASOS = ['material', 'redes', 'paginas', 'revision', 'calendario'];
export const MIN_FOTOS = 3, MIN_PAGINAS = 3, FALLOS = 3, REPASOS = 2, PUBLICACIONES = 30;
/** Lo que puede costar un cliente antes de sus publicaciones (páginas, fotos y revisión), en dólares. */
export const TOPE_PAGINAS = 1.5;
const uno = async (s, p = []) => (await pdb.q(s, p)).rows[0] || null;
const poner = (c, x, o = {}) => D.cambiar(c.agencia_id, c.id, x, o);
const sigue = (c, paso, x = {}) => poner(c, { paso, fallos: 0, ...x }, { desde: 'preparando' });
/** Se detiene y le dice a la agencia qué hacer. que: 'fotos' | 'paginas' | 'publicaciones' | 'error' */
export const detener = (c, falta, motivo) => { console.log(`[agencias] ${c.clave} detenido en ${c.paso}: ${motivo}`); return poner(c, { estado: 'detenido', falta, motivo: String(motivo).slice(0, 500) }, { desde: 'preparando' }); };
const conAviso = (c, t) => [...new Set([...(c.avisos || []), t])];

/** Las piezas de afuera (se sustituyen en las pruebas). */
export async function piezas(mas = {}) {
  const C = await import('../prospectos/construir.js'), M = await import('../generador/materiales.js');
  return { edb: await import('../entrevista/db.js'), fotoGoogle: C.fotoGoogle, fotoWeb, pedir: (await import('../entrevista/claude.js')).pedirJSON, soloBuenas: (await import('../prospectos/resenas_malas.js')).soloBuenas,
    redes: async (n) => (await import('../prospectos/redes_enriquecer.js')).enriquecerYa(n), analizar: M.analizarAsset, materiales: M.procesarMateriales, mostrar: async (...x) => (await import('../entrevista/propuestas.js')).mostrar(...x),
    reglas: async () => (await import('../generador/reglas_activas.js')).instrucciones('textos'), revisar: async (n, o) => (await import('../prospectos/revision_auto.js')).revisarYArreglar(n, o),
    encargar: async (n) => (await import('../mes/generar.js')).encargarPrimero(n), ...mas };
}
/** Una foto de su página, si es de verdad una foto y no pesa de más. */
async function fotoWeb(url) {
  const { abrir } = await import('./red_segura.js'), { escribirFoto, revisarFoto } = await import('../mes/fotos_dueno.js');
  const r = await abrir(url, { max: 12_000_000, tope: 20000 });
  if (r.status >= 400 || r.corta || !/^image\/(jpeg|png|webp)$/.test(r.tipo)) throw new Error(`no es una foto (${r.status} ${r.tipo})`);
  return { url: await escribirFoto(await revisarFoto(r.cuerpo)), mime: 'image/jpeg' };
}

/** Su lugar en la base de siempre. Lleva la marca de su agencia y la de "apartado" (anuncio_en): no lo ve ningún operador ni entra a ningún envío. */
async function alta(c) {
  if (c.negocio_id) return pdb.porId(c.negocio_id);
  const d = c.datos, lugar = `agencia:${c.clave}`, { folioNuevo } = await import('../prospectos/negocios_chat.js');
  const ig = d.redes?.instagram, fb = d.redes?.facebook, redes = { ...(ig ? { instagram: { usuario: ig.replace(/^.*instagram\.com\/|\/$/g, ''), del_dueno: true } } : {}), ...(fb ? { facebook: { url: fb, del_dueno: true } } : {}) };
  const agencia = { id: c.agencia_id, nombre: c.agencia_nombre, wa: c.agencia_wa || null, sitio: c.agencia_sitio || null, yucatan: /yucat|^yuc\.?$/i.test(d.estado || '') || /\bYuc/.test(d.direccion || '') };
  const giro = esBelleza(d.giro) ? 'belleza' : /caf[eé]|coffee|panader/i.test(d.giro || '') ? 'cafeteria' : /restaur|comida|taquer|pizz|marisc|cocina|bar\b/i.test(d.giro || '') ? 'restaurante' : 'generico';
  for (let k = 0; k < 5; k++) {
    await pdb.q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, tipo, direccion, telefono, celular, web, maps_url, rating, resenas, redes, estado, anuncio_en, agencia) VALUES ($1,$2,$3,'agencia',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'nuevo',now(),$14) ON CONFLICT DO NOTHING`,
      [lugar, folioNuevo(), giro, d.nombre, d.giro || null, d.direccion || null, d.telefono || null, d.whatsapp || null, d.web || null, d.maps_url || null, d.rating || null, d.resenas || 0, JSON.stringify(redes), JSON.stringify(agencia)]);
    const n = await uno('SELECT * FROM prospeccion.negocios WHERE place_id=$1', [lugar]);
    if (n) { await poner(c, { negocio_id: n.id }); console.log(`[agencias] ${c.clave} alta: ${n.folio}`); return n; }
  }
  throw new Error('no se pudo dar de alta');
}
const usuario = (n) => `web-prospecto-${n.folio}`;

const HAZ = {
  async material(c, n, P) {
    const { edb } = P, d = c.datos;
    let e = (n.entrevista_id && await edb.obtener(n.entrevista_id)) || (await edb.q('SELECT * FROM entrevistas WHERE usuario_id=$1 ORDER BY creado DESC LIMIT 1', [usuario(n)])).rows[0];
    e ||= await edb.crear({ id: crypto.randomUUID(), usuario_id: usuario(n), canal: 'web', metadata: { prospecto: { folio: n.folio, negocio_id: n.id }, agencia: c.agencia_id } });
    if (n.entrevista_id !== e.id) await pdb.actualizar(n.id, { entrevista_id: e.id });
    const ya = new Set((await edb.assetsDe(e.id)).map((a) => a.clave)), mete = async (clave, tipo, nota, traer, origen) => {
      if (ya.has(clave)) return;
      const a = await traer().catch((x) => { console.log(`[agencias] ${c.clave} foto ${clave}: ${x.message}`); return null; });
      if (a) { await edb.insertarAsset(e.id, { clave, tipo, url: a.url, mime: a.mime, nota, ...(origen ? { origen } : {}) }); ya.add(clave); }
    };
    // Primero las que subió la agencia: son las que escogió una persona.
    for (const f of c.fotos || []) await mete(`agencia_${f.clave}`, 'foto_otro', 'La subió su agencia', async () => ({ url: f.url, mime: 'image/jpeg' }));
    const g = [...(d.google?.photos || [])].sort((a, b) => b.widthPx * b.heightPx - a.widthPx * a.heightPx).slice(0, 8);
    for (const [i, f] of g.entries()) await mete(`google_${i}`, 'foto_local', 'Foto de su ficha de Google Maps', () => P.fotoGoogle(f.name));
    for (const u of (d.fotos || []).slice(0, 10)) await mete(`web_${crypto.createHash('sha1').update(u).digest('hex').slice(0, 12)}`, 'foto_trabajo', 'Foto de su página web', () => P.fotoWeb(u));
    return sigue(c, 'redes');
  },
  async redes(c, n, P) {
    if (!n.redes?.instagram && !n.redes?.facebook) { await pdb.actualizar(n.id, { redes_estado: 'sin_redes', redes_en: new Date() }); return sigue(c, 'paginas'); }
    if (!['listo', 'no_coincide', 'sin_datos'].includes(n.redes_estado)) {
      const r = await P.redes(n);
      console.log(`[agencias] ${c.clave} sus redes: ${r.estado}`);
      if (r.estado !== 'listo') return sigue(c, 'paginas', { avisos: conAviso(c, r.estado === 'no_coincide' ? 'Las redes que pusiste parecen de otro negocio, así que no usamos sus fotos ni sus publicaciones.' : 'No pudimos leer sus redes. Usamos lo demás.') });
    }
    return sigue(c, 'paginas');
  },
  async paginas(c, n, P) {
    if (n.token && (n.opciones || []).length) return sigue(c, 'revision');
    await hacerPaginas(c, n, P);
    return (await uno('SELECT estado FROM prospeccion.agencia_clientes WHERE id=$1', [c.id])).estado === 'preparando' ? sigue(c, 'revision') : null;
  },
  async revision(c, n, P) {
    const { final, metodo } = await P.revisar(n, { regenerarFn: async () => { await hacerPaginas(c, n, P); return pdb.porId(n.id); } });
    const paginas = { buenas: final.buenas, total: final.total, metodo, motivos: (final.motivos || []).slice(0, 6) };
    console.log(`[agencias] ${c.clave} revisión de sus páginas: pasan ${final.buenas} de ${final.total} (${metodo})`);
    if (final.buenas < MIN_PAGINAS) { await poner(c, { revision: { ...c.revision, paginas } }); return detener(c, 'paginas', `Solo ${final.buenas} de ${final.total} páginas pasaron nuestra revisión.`); }
    const f = await pdb.porId(n.id), { ocultas } = await import('../prospectos/rutas.js');
    await pdb.actualizar(n.id, { ocultas: [...new Set([...ocultas(f), ...(final.ocultar || [])])].sort((x, y) => x - y) });
    return sigue(c, 'calendario', { revision: { ...c.revision, paginas } });
  },
  async calendario(c, n, P) {
    const m = await uno('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [n.id]);
    if (!m) { await P.encargar(n); return c; }
    if (m.estado !== 'listo') {
      if (dolares(m.gasto) > TOPE_CALENDARIO) return detener(c, 'publicaciones', 'Sus publicaciones costaron más de lo previsto y se detuvieron.');
      if (m.estado === 'error' && /^solo (?:tiene|salieron)/.test(m.error || '')) return detener(c, 'fotos', 'Faltan fotos para sus publicaciones.');
      if (m.estado === 'error' && Number(m.intentos) >= 6) return detener(c, 'publicaciones', `No se pudieron terminar: ${m.error || 'hay que revisarlas'}`);
      return c; // las hace mes/index.js
    }
    const { repasar, revisarPublicaciones } = await import('../prospectos/anuncio_produccion.js'), r = revisarPublicaciones(m.publicaciones), publicaciones = { buenas: r.buenas, dudas: r.dudas, motivos: r.malas.map((p) => p.porque).slice(0, 6) };
    console.log(`[agencias] ${c.clave} revisión de sus publicaciones: pasan ${r.buenas} de ${PUBLICACIONES}`);
    if (r.buenas < PUBLICACIONES) {
      if (c.repasos >= REPASOS) { await poner(c, { revision: { ...c.revision, publicaciones } }); return detener(c, 'publicaciones', `${r.buenas} de sus ${PUBLICACIONES} publicaciones pasaron nuestra revisión.`); }
      await repasar(m, r.malas);
      return poner(c, { repasos: c.repasos + 1 }, { desde: 'preparando' });
    }
    return poner(c, { estado: 'listo', falta: null, motivo: null, listo_en: new Date(), revision: { ...c.revision, publicaciones } }, { desde: 'preparando' });
  },
};

/** Sus propuestas de página, con el brief y las fotos de hoy. */
async function hacerPaginas(c, n, P) {
  const { edb } = P, d = c.datos, f = await pdb.porId(n.id), e = await edb.obtener(f.entrevista_id);
  if (dolares(c.gasto) > TOPE_PAGINAS) return detener(c, 'paginas', 'Sus páginas costaron más de lo previsto y se detuvieron.');
  const pend = (await edb.assetsDe(e.id)).filter((a) => !a.analisis);
  for (let i = 0; i < pend.length; i += 4) await Promise.all(pend.slice(i, i + 4).map((a) => P.analizar(a, { negocio: d.nombre }).catch((x) => console.error('[agencias] análisis', a.clave, x.message))));
  // Sin fotos suyas no hay publicaciones: se dice antes de gastar en sus páginas.
  const { fotosUtiles } = await import('../mes/material.js'), todas = await edb.assetsDe(e.id), hay = fotosUtiles(todas).length;
  if (hay < MIN_FOTOS) return detener(c, 'fotos', hay ? `Solo encontramos ${hay} ${hay === 1 ? 'foto que sirve' : 'fotos que sirven'}. Hacen falta al menos ${MIN_FOTOS}, y con 12 queda mucho mejor.` : `No encontramos fotos que sirvan. Hacen falta al menos ${MIN_FOTOS}, y con 12 queda mucho mejor.`);
  const ia = await entender(d, f, { pedir: P.pedir, reglas: await P.reglas() }), { sinEmojis } = await import('../generador/kit/voz.js');
  const testimonios = await P.soloBuenas((ia.testimonios || []).slice(0, 3).map((t) => ({ ...t, texto: sinEmojis(t.texto), fuente: 'Google' })));
  let brief = armar(d, f, ia, { testimonios, logo: todas.some((a) => a.tipo === 'logo' && a.usar !== false) });
  if (brief.negocio.subtipo === 'belleza') brief = (await import('../generador/giros/belleza_textos.js')).cuidarSalon(brief).brief;
  await pdb.actualizar(f.id, { giro: giroGuardado(ia, d), tipo: d.giro || ia.giro_texto || null });
  const mat = await P.materiales(e.id, brief, { aceptarLoQueHay: true }), m = await P.mostrar(e, brief, mat);
  await edb.guardar(e.id, { nombre: d.nombre, bloque_actual: 'B7', brief: { ...brief, marca: { ...brief.marca, propuestas: m.propuestas } }, metadata: { ...(e.metadata || {}), prospecto: { folio: f.folio, negocio_id: f.id } } });
  await edb.evento(e.id, 'prospecto_construido', { folio: f.folio, token: m.propuestas.token, agencia: c.agencia_id });
  await pdb.actualizar(f.id, { estado: 'construido', token: m.propuestas.token, opciones: m.propuestas.opciones.map((o) => ({ letra: o.letra, nombre: o.nombre, url: o.url })), ocultas: null, error: null });
  return true;
}

async function sumar(c, g) {
  const f = await uno('SELECT gasto FROM prospeccion.agencia_clientes WHERE id=$1', [c.id]), t = { ia: {}, otros: 0, ...f?.gasto };
  t.otros += g.otros || 0;
  for (const [m, x] of Object.entries(g.ia || {})) { const y = t.ia[m] ||= { veces: 0, entra: 0, sale: 0 }; y.veces += x.veces; y.entra += x.entra; y.sale += x.sale; }
  await poner(c, { gasto: t });
}
const QUE = { material: 'reunir sus fotos', redes: 'leer sus redes', paginas: 'hacer sus páginas', revision: 'revisar sus páginas', calendario: 'hacer sus publicaciones' };
export async function unPaso(c, P) {
  const g = {};
  try { return await medirTodo(g, async () => HAZ[c.paso](c, await alta(c), P)); } catch (e) {
    console.error(`[agencias] ${c.clave} ${c.paso}`, e.message);
    const f = await poner(c, { fallos: c.fallos + 1 }, { desde: 'preparando' });
    return f && f.fallos >= FALLOS ? detener(f, 'error', `No pudimos ${QUE[c.paso]}.`) : f;
  } finally { if (g.otros || Object.keys(g.ia || {}).length) await sumar(c, g).catch((e) => console.error('[agencias] gasto', c.clave, e.message)); }
}

/* ---------------- Buscar y juntar sus datos ---------------- */
const permisoDe = (c) => async () => (await pdb.gastoMes()) < Number(process.env.PROSPECCION_TOPE_USD || 20) || (console.log(`[agencias] ${c.clave}: se alcanzó el tope del mes`), false);
/** Entiende lo que pegó y busca quién es. Con uno solo y sin duda, sigue; con varios, elige la agencia. */
export async function buscar(c, d = {}) {
  let r;
  try { r = await F.investigar(c.entrada, { ciudad: c.ciudad || '', permiso: permisoDe(c), ...d }); } catch (e) { console.error('[agencias] buscar', c.clave, e.message); r = { tipo: null, opciones: [], datos: { redes: {}, ciudad: c.ciudad || '' }, falta: e.amable ? 'entrada' : 'error' }; }
  const x = { tipo: r.tipo, texto: r.texto || null, opciones: r.opciones, datos: r.datos, falta: r.falta || null };
  if (r.opciones.length) return poner(c, { ...x, estado: 'elegir' }, { desde: 'buscando' });
  // No está en Google, pero se sabe cómo se llama: se sigue con lo que haya y la agencia completa el resto.
  if (r.datos?.nombre) { const f = await poner(c, { ...x, estado: 'completando' }, { desde: 'buscando' }); return f && completar(f, d); }
  return poner(c, { ...x, estado: 'revisar' }, { desde: 'buscando' });
}
export async function completar(c, d = {}) {
  let datos = c.datos;
  try { datos = await F.completar(c.datos, c.lugar, { permiso: permisoDe(c), ...d }); } catch (e) { console.error('[agencias] completar', c.clave, e.message); datos = { ...c.datos, nombre: c.lugar?.nombre || c.datos.nombre, direccion: c.lugar?.direccion || null }; }
  return poner(c, { datos, estado: 'revisar', falta: null }, { desde: 'completando' });
}

/** La agencia tocó Continuar: con las fotos nuevas, si las subió, se retoma desde lo que falló. Lo que ya estaba hecho no se repite. */
export async function continuar(c) {
  const n = c.negocio_id ? await pdb.porId(c.negocio_id) : null;
  if (c.falta === 'paginas' && n) await pdb.actualizar(n.id, { token: null, opciones: null });
  if (n) await pdb.q(`UPDATE prospeccion.meses SET estado='pendiente', intentos=0, error=NULL WHERE negocio_id=$1 AND estado='error' AND listo_en IS NULL`, [n.id]);
  // Empieza por el material: las fotos nuevas entran y las que ya estaban no se vuelven a traer.
  return poner(c, { estado: 'preparando', paso: 'material', falta: null, motivo: null, fallos: 0, repasos: 0 }, { desde: 'detenido' });
}

let corriendo = false;
/** Cada minuto. Los que esperan sus publicaciones se miran todos; lo pesado, de a uno. */
export async function pasada({ deps = {} } = {}) {
  if (corriendo) return { ocupado: true };
  corriendo = true;
  try {
    await D.migrar();
    const l = await D.pendientes(), P = l.length ? await piezas(deps) : null, hechos = [];
    // Se reinició el servidor mientras los buscaba.
    for (const c of l.filter((x) => x.estado === 'buscando')) { await buscar(c, deps.ficha); hechos.push(c.clave); }
    for (const c of l.filter((x) => x.estado === 'completando')) { await completar(c, deps.ficha); hechos.push(c.clave); }
    const van = l.filter((x) => x.estado === 'preparando');
    for (const c of van.filter((x) => x.paso === 'calendario')) { await unPaso(c, P); hechos.push(c.clave); }
    const sig = van.filter((x) => x.paso !== 'calendario').sort((a, b) => a.fallos - b.fallos)[0];
    if (sig) { await unPaso(sig, P); hechos.push(sig.clave); }
    return { hechos };
  } finally { corriendo = false; }
}
export function iniciar() {
  if (!pdb.activo()) return;
  D.migrar().then(() => console.log('[agencias] listas')).catch((e) => console.error('[agencias] inicio', e.message));
  setInterval(() => pasada().catch((e) => console.error('[agencias]', e.message)), 60000).unref?.();
}

/** El freno de sus publicaciones, igual que el de las del anuncio. f: su fila de prospeccion.meses → función o null */
export async function frenoAgencia(f) {
  const c = await uno('SELECT 1 FROM prospeccion.agencia_clientes WHERE negocio_id=$1', [f.negocio_id]).catch((e) => { if (e.code === '42P01') return null; throw e; });
  return c ? (g) => (dolares(g) > TOPE_CALENDARIO ? `pasó de su tope de ${TOPE_CALENDARIO} USD` : null) : null;
}
/** Los que su agencia archivó o se detuvieron: no siguen gastando. → [folios] */
export const frenadosAgencia = async () => (await pdb.q(`SELECT n.folio FROM prospeccion.agencia_clientes c JOIN prospeccion.negocios n ON n.id=c.negocio_id WHERE (c.archivado_en IS NOT NULL OR c.estado='detenido') AND NOT EXISTS (SELECT 1 FROM prospeccion.meses m WHERE m.negocio_id=n.id AND m.listo_en IS NOT NULL)`).catch((e) => { if (['42P01', '42703'].includes(e.code)) return { rows: [] }; throw e; })).rows.map((x) => x.folio);
