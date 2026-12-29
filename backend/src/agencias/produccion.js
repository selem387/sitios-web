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
export const MIN_FOTOS = 3, MIN_PAGINAS = 4, FALLOS = 3, REPASOS = 2, PUBLICACIONES = 30;
/** Lo que puede costar un cliente antes de sus publicaciones (páginas, fotos y revisión), en dólares. */
export const TOPE_PAGINAS = 1.5;
/** Lo que se le suma al tope de sus publicaciones para los cambios que pidan después. */
export const TOPE_CAMBIOS = 1;
/** Lo que pueden gastar entre todas las agencias en un mes, en dólares, y lo que se aparta para empezar uno. */
export const TOPE_MES = () => Number(process.env.AGENCIAS_TOPE_USD || 50), POR_CLIENTE = 2;
/** Lo que llevan gastado este mes: búsquedas, fotos y páginas (gastos), más sus publicaciones, que llevan su cuenta en meses. */
export async function gastado() {
  const l = await pdb.q(`SELECT m.gasto FROM prospeccion.meses m JOIN prospeccion.agencia_clientes c ON c.negocio_id=m.negocio_id WHERE m.pedido_en >= date_trunc('month', now())`).catch((e) => { if (e.code === '42P01') return { rows: [] }; throw e; });
  return (await pdb.gastoMes({ agencias: true })) + l.rows.reduce((t, x) => t + dolares(x.gasto), 0);
}
export const cabeOtro = async (cuanto = 0) => (await gastado()) + cuanto <= TOPE_MES();
/** Lo que se le autorizó de más a ese cliente (solo la cuenta general, desde su pantalla). */
const extra = (c) => Number(c.revision?.extra) || 0;
const topeMes = (c, m) => TOPE_CALENDARIO + (m.listo_en ? TOPE_CAMBIOS : 0) + extra(c);
const VIDEO = 0.06; // lo que cuesta, más o menos, rehacer una publicación
const uno = async (s, p = []) => (await pdb.q(s, p)).rows[0] || null;
const poner = (c, x, o = {}) => D.cambiar(c.agencia_id, c.id, x, o);
const sigue = (c, paso, x = {}) => poner(c, { paso, fallos: 0, ...x }, { desde: 'preparando' });
/** Se detiene y le dice a la agencia qué hacer. que: 'fotos' | 'paginas' | 'publicaciones' | 'error' */
export const detener = (c, falta, motivo) => { console.log(`[agencias] ${c.clave} detenido en ${c.paso}: ${motivo}`); return poner(c, { estado: 'detenido', falta, motivo: String(motivo).slice(0, 500) }, { desde: 'preparando' }); };
const conAviso = (c, t) => [...new Set([...(c.avisos || []), t])];

/** Las piezas de afuera (se sustituyen en las pruebas). */
export async function piezas(mas = {}) {
  const C = await import('../prospectos/construir.js'), M = await import('../generador/materiales.js');
  return { edb: await import('../entrevista/db.js'), fotoGoogle: (f) => C.fotoGoogle(f, { gasto: F.gastoAgencias }), releer: F.releer, fotoWeb, pedir: (await import('../entrevista/claude.js')).pedirJSON, soloBuenas: (await import('../prospectos/resenas_malas.js')).soloBuenas,
    redes: async (n) => (await import('../prospectos/redes_enriquecer.js')).enriquecerYa(n), analizar: M.analizarAsset, materiales: M.procesarMateriales, mostrar: async (...x) => (await import('../entrevista/propuestas.js')).mostrar(...x),
    ficha: {}, reglas: async () => (await import('../generador/reglas_activas.js')).instrucciones('textos'), revisar: async (n, o) => (await import('../prospectos/revision_auto.js')).revisarYArreglar(n, o),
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
    const { edb } = P;
    // Corrigieron cuál es su página: se lee la nueva antes de usarla.
    if (c.datos.web && !c.datos.texto) c = await poner(c, { datos: await P.releer(c.datos, P.ficha) }) || c;
    const d = c.datos;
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
  async paginas(c, n, P, lleva) {
    if (n.token && (n.opciones || []).length && !c.revision?.rehacer) return sigue(c, 'revision');
    await hacerPaginas(c, n, P, lleva);
    return (await uno('SELECT estado FROM prospeccion.agencia_clientes WHERE id=$1', [c.id])).estado === 'preparando' ? sigue(c, 'revision', { revision: { ...c.revision, rehacer: false } }) : null;
  },
  async revision(c, n, P, lleva) {
    const { final, metodo } = await P.revisar(n, { regenerarFn: async () => { await hacerPaginas(c, n, P, lleva); return pdb.porId(n.id); } });
    const paginas = { buenas: final.buenas, total: final.total, metodo, motivos: (final.motivos || []).slice(0, 6) };
    console.log(`[agencias] ${c.clave} revisión de sus páginas: pasan ${final.buenas} de ${final.total} (${metodo})`);
    // Las que no pasaron no las ve nadie: ni la agencia ni su cliente.
    const f = await pdb.porId(n.id), { ocultas } = await import('../prospectos/rutas.js'), malas = (final.opciones || []).filter((o) => !o.ok).map((o) => Number(o.numero));
    await pdb.actualizar(n.id, { ocultas: [...new Set([...ocultas(f), ...(final.ocultar || []), ...malas])].sort((x, y) => x - y) });
    if (final.buenas < MIN_PAGINAS) { await poner(c, { revision: { ...c.revision, paginas } }); return detener(c, 'paginas', `Solo ${final.buenas} de ${final.total} páginas pasaron nuestra revisión.`); }
    return sigue(c, 'calendario', { revision: { ...c.revision, paginas } });
  },
  async calendario(c, n, P) {
    const m = await uno('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [n.id]);
    if (!m) { await P.encargar(n); return c; }
    if (m.estado !== 'listo') {
      if (dolares(m.gasto) > topeMes(c, m)) return detener(c, 'tope', 'Hacer sus publicaciones costó más de lo que tenemos previsto para un cliente.');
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
async function hacerPaginas(c, n, P, lleva) {
  const { edb } = P, d = c.datos, f = await pdb.porId(n.id), e = await edb.obtener(f.entrevista_id);
  if (lleva() > TOPE_PAGINAS + extra(c)) return detener(c, 'tope', 'Hacer sus páginas costó más de lo que tenemos previsto para un cliente.');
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
  // Fotos y búsquedas ya se anotaron al pagarlas; falta lo de la IA.
  const ia = dolares({ ia: g.ia || {}, otros: 0 });
  if (ia > 0) await F.gastoAgencias('ia', c.clave, ia);
}
/** Mide lo que gasta fn y lo guarda cada minuto: si el servidor se apaga a la mitad, lo gastado ya cuenta. */
async function contando(c, fn, latido = null) {
  const g = {}, ya = { ia: {}, otros: 0 };
  const guarda = async () => {
    const d = { ia: {}, otros: (g.otros || 0) - ya.otros };
    for (const [m, x] of Object.entries(g.ia || {})) { const y = ya.ia[m] || { veces: 0, entra: 0, sale: 0 }; if (x.veces > y.veces || x.entra > y.entra || x.sale > y.sale) d.ia[m] = { veces: x.veces - y.veces, entra: x.entra - y.entra, sale: x.sale - y.sale }; ya.ia[m] = { ...x }; }
    ya.otros += d.otros;
    if (d.otros > 0 || Object.keys(d.ia).length) await sumar(c, d).catch((e) => console.error('[agencias] gasto', c.clave, e.message));
  };
  let cola = Promise.resolve();
  const reloj = setInterval(() => { cola = cola.then(guarda); latido?.().catch((e) => console.error('[agencias] latido', c.clave, e.message)); }, 60000);
  reloj.unref?.();
  try { return await medirTodo(g, () => fn(() => dolares(c.gasto || {}) + dolares(g))); } finally { clearInterval(reloj); await cola; await guarda(); }
}
const QUE = { material: 'reunir sus fotos', redes: 'leer sus redes', paginas: 'hacer sus páginas', revision: 'revisar sus páginas', calendario: 'hacer sus publicaciones' };
export async function unPaso(c, P) {
  const quien = crypto.randomUUID(), f = await D.tomar(c.id, quien);
  if (!f) return null; // lo está haciendo otro servidor, o ya se archivó
  if (f.estado !== 'preparando') { await D.soltar(c.id, quien); return f; }
  c = { ...c, ...f };
  try { return await contando(c, async (lleva) => HAZ[c.paso](c, await alta(c), P, lleva), () => D.latir(c.id, quien)); } catch (e) {
    console.error(`[agencias] ${c.clave} ${c.paso}`, e.message);
    const f = await poner(c, { fallos: c.fallos + 1 }, { desde: 'preparando' });
    return f && f.fallos >= FALLOS ? detener(f, 'error', `No pudimos ${QUE[c.paso]}.`) : f;
  } finally { await D.soltar(c.id, quien).catch((e) => console.error('[agencias] soltar', c.clave, e.message)); }
}

/* ---------------- Buscar y juntar sus datos ---------------- */
const permisoDe = (c) => async () => (await cabeOtro()) || (console.log(`[agencias] ${c.clave}: se alcanzó el tope del mes`), false);
/** Entiende lo que pegó y busca quién es. Con uno solo y sin duda, sigue; con varios, elige la agencia. */
export async function buscar(c, d = {}) {
  let r;
  try { r = await contando(c, () => F.investigar(c.entrada, { ciudad: c.ciudad || '', permiso: permisoDe(c), ...d })); } catch (e) { console.error('[agencias] buscar', c.clave, e.message); r = { tipo: null, opciones: [], datos: { redes: {}, ciudad: c.ciudad || '' }, falta: e.amable ? 'entrada' : 'error' }; }
  const x = { tipo: r.tipo, texto: r.texto || null, opciones: r.opciones, datos: r.datos, falta: r.falta || null };
  if (r.opciones.length) return poner(c, { ...x, estado: 'elegir' }, { desde: 'buscando' });
  // No está en Google, pero se sabe cómo se llama: se sigue con lo que haya y la agencia completa el resto.
  if (r.datos?.nombre && r.falta !== 'limite') { const f = await poner(c, { ...x, estado: 'completando' }, { desde: 'buscando' }); return f && completar(f, d); }
  return poner(c, { ...x, estado: 'revisar' }, { desde: 'buscando' });
}
export async function completar(c, d = {}) {
  let datos = c.datos;
  try { datos = await contando(c, () => F.completar(c.datos, c.lugar, { permiso: permisoDe(c), ...d })); } catch (e) { console.error('[agencias] completar', c.clave, e.message); datos = { ...c.datos, nombre: c.lugar?.nombre || c.datos.nombre, direccion: c.lugar?.direccion || null }; }
  return poner(c, { datos, estado: 'revisar', falta: null }, { desde: 'completando' });
}

/** La agencia tocó Continuar: con las fotos nuevas, si las subió, se retoma desde lo que falló. Lo que ya estaba hecho no se repite. */
export async function continuar(c, { mas = 0 } = {}) {
  const n = c.negocio_id ? await pdb.porId(c.negocio_id) : null;
  if (n) await pdb.q(`UPDATE prospeccion.meses SET estado='pendiente', intentos=0, error=NULL WHERE negocio_id=$1 AND estado='error' AND listo_en IS NULL`, [n.id]), await pdb.q(`UPDATE prospeccion.meses SET error=NULL WHERE negocio_id=$1 AND ${FRENADO}`, [n.id]);
  // Empieza por el material: las fotos nuevas entran y las que ya estaban no se vuelven a traer.
  return poner(c, { estado: 'preparando', paso: 'material', falta: null, motivo: null, fallos: 0, repasos: 0, revision: { ...c.revision, rehacer: c.falta === 'paginas' || Boolean(c.revision?.rehacer), extra: extra(c) + mas } }, { desde: 'detenido' });
}

/** Un cambio en una publicación ya hecha. que: 'texto' (se cambia tal cual) o 'video' (se hace otro; mientras, se ve el de antes). → aviso para la agencia */
export async function cambiar(c, { dia, texto = '', video = '' }) {
  const m = await mesUltimo(c), C = await import('../calendario/index.js'), cal = m?.calendario && await C.leer(m.calendario);
  const p = cal && C.conCambios(cal).find((x) => x.dia === dia);
  if (!p) return 'No encontramos esa publicación.';
  if (p.publicada) return 'Esa publicación ya salió en sus redes.';
  const hizo = [];
  if (texto && texto !== p.texto) { await C.decidir(cal.token, { dia, que: 'texto', texto }, { por: 'equipo' }); hizo.push(`Cambiamos el texto de la ${dia}.`); }
  if (video) {
    const enCola = m.publicaciones.filter((x) => ['pendiente', 'reescribir'].includes(x.estado)).length;
    if (dolares(m.gasto) + (enCola + 1) * VIDEO > topeMes(c, m) || !await cabeOtro()) return [...hizo, 'Ya no caben más videos nuevos para este cliente. Si hace falta otro, avísale a TimeWins.'].join(' ');
    const r = await (await import('../mes/generar.js')).rehacer(await C.leer(cal.token), dia, video);
    hizo.push(/ya se está/.test(r.mensaje) ? `El video de la ${dia} ya se está haciendo otra vez.` : `Estamos haciendo otro video para la ${dia}. Mientras, se ve el de antes.`);
  }
  return hizo.join(' ') || 'No escribiste ningún cambio.';
}

/** Los que paró el freno. Si ya caben (se autorizó más), siguen. Si no, los cambios que no cupieron se quedan con el video de antes: nadie espera uno que no va a salir. */
async function destrabar() {
  const l = (await pdb.q(`SELECT m.*, to_jsonb(c) AS cliente FROM prospeccion.meses m JOIN prospeccion.agencia_clientes c ON c.negocio_id=m.negocio_id WHERE c.archivado_en IS NULL AND m.estado='videos' AND m.${FRENADO}`)).rows;
  for (const { cliente, ...m } of l) {
    if (dolares(m.gasto) <= topeMes(cliente, m)) await pdb.q('UPDATE prospeccion.meses SET error=NULL WHERE id=$1', [m.id]);
    else if (m.listo_en) await (await import('../mes/generar.js')).cerrarConLoQueHay(m);
  }
}
const mesUltimo = (c) => uno('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [c.negocio_id]);
/** ¿Ya no le caben más videos a este cliente? */
export const lleno = async (c) => { const m = await mesUltimo(c); return Boolean(m) && dolares(m.gasto) + VIDEO > topeMes(c, m); };
/** La cuenta general le autoriza un dólar más. */
export const autorizar = (c) => poner(c, { revision: { ...c.revision, extra: extra(c) + 1 } });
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
    await destrabar();
    await D.retomar();
    await D.otraVez();
    return { hechos };
  } finally { corriendo = false; }
}
export function iniciar() {
  if (!pdb.activo()) return;
  D.migrar().then(() => console.log('[agencias] listas')).catch((e) => console.error('[agencias] inicio', e.message));
  setInterval(() => pasada().catch((e) => console.error('[agencias]', e.message)), 60000).unref?.();
}

/** Los que paró el freno: hasta que se resuelva, no se vuelven a tomar ni le quitan el turno a otro negocio. */
const FRENADO = `error ~ '^(pasó de su tope|su agencia lo archivó)'`;
/** El freno de sus publicaciones: su tope, y que su agencia no lo haya archivado. f: su fila de prospeccion.meses → función o null */
export async function frenoAgencia(f) {
  const mira = () => uno('SELECT archivado_en, revision FROM prospeccion.agencia_clientes WHERE negocio_id=$1', [f.negocio_id]);
  let c = await mira().catch((e) => { if (e.code === '42P01') return null; throw e; });
  if (!c) return null;
  // Se pregunta sin esperar la respuesta: si la archivaron, se detiene en el siguiente video.
  return (g) => { mira().then((x) => { c = x || c; }).catch(() => {}); const tope = topeMes(c, f); return c.archivado_en ? 'su agencia lo archivó' : dolares(g) > tope ? `pasó de su tope de ${+tope.toFixed(2)} USD` : null; };
}
/** Los que su agencia archivó, o se detuvieron antes de terminar: no siguen gastando. → [folios] */
export const frenadosAgencia = async () => (await pdb.q(`SELECT n.folio FROM prospeccion.agencia_clientes c JOIN prospeccion.negocios n ON n.id=c.negocio_id WHERE c.archivado_en IS NOT NULL OR (c.estado='detenido' AND NOT EXISTS (SELECT 1 FROM prospeccion.meses m WHERE m.negocio_id=n.id AND m.listo_en IS NOT NULL)) OR EXISTS (SELECT 1 FROM prospeccion.meses m WHERE m.negocio_id=n.id AND m.${FRENADO})`).catch((e) => { if (['42P01', '42703'].includes(e.code)) return { rows: [] }; throw e; })).rows.map((x) => x.folio);
