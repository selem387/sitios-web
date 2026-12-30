// Confirmar qué promociones y precios siguen vigentes (23-dic-2026). Las reglas y la búsqueda están en ofertas.js; aquí se guardan las
// respuestas, está la página donde se contestan y se conectan con el mes. Dos entradas a la misma página:
// - /negocios/<folio>/promociones: el equipo, con su cuenta.
// - /calendario/promociones/<token>: el dueño, con su liga. Solo con el interruptor 'ofertas_dueno'. El equipo abre WhatsApp con el texto
//   escrito, como en el resto de Negocios: el servidor no le manda nada a nadie.
// Todo está detrás del interruptor 'ofertas' (automaticos.js), APAGADO hasta que Sebastián diga.
import crypto from 'node:crypto';
import * as pdb from '../prospectos/db.js';
import { config } from '../config.js';
import { encendido } from '../prospectos/automaticos.js';
import { alcanza, candidatas, claveDe, limpiarMaterial, porEscribir, revisarTexto, TEXTO_MAX, vigente } from './ofertas.js';
import { esFecha, fechaLocal } from './fechas.js';
import { conFecha, cuando, guion, pregunta } from './guion_llamada.js';
export { pregunta };

const prendido = (k) => encendido(k).catch(() => false);
let listo = null;
export function migrarOfertas() {
  listo ||= pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.ofertas (
      id            serial PRIMARY KEY,
      negocio_id    int NOT NULL,
      clave         text NOT NULL,             -- de qué anuncio sale (ofertas.js, claveDe); 'm-…' si la escribió alguien
      tipo          text NOT NULL,             -- promocion | precio
      texto         text NOT NULL,             -- como la confirmaron: es lo único que se puede decir
      original      text,
      fuente        text,
      estado        text NOT NULL,             -- vigente | no
      hasta         text,                      -- AAAA-MM-DD: último día que vale
      respondio     text NOT NULL,             -- equipo | dueño
      por           text,
      respondida_en timestamptz NOT NULL DEFAULT now(),
      UNIQUE (negocio_id, clave));
    ALTER TABLE prospeccion.ofertas ADD COLUMN IF NOT EXISTS nota text; -- qué les dijeron al preguntar; nunca sale en una publicación
    CREATE TABLE IF NOT EXISTS prospeccion.ofertas_ligas (negocio_id int PRIMARY KEY, token text UNIQUE NOT NULL, creado timestamptz NOT NULL DEFAULT now())`).catch((e) => { listo = null; throw e; });
  return listo;
}
export async function respuestas(negocioId) {
  await migrarOfertas();
  return (await pdb.q('SELECT * FROM prospeccion.ofertas WHERE negocio_id=$1 ORDER BY id', [negocioId])).rows;
}

/** El negocio de prueba es una copia: lo que anuncia es lo del original. */
const material = async (n) => { const de = n.prueba ? await pdb.porFolio((await import('./prueba.js')).ORIGEN) || n : n; return (await import('./material.js')).materialDe(de); };
/** Todo lo del negocio, junto: → { faltan, otraFecha, vigentes, vencidas, no } */
export async function situacion(n, { m = null, ahora = new Date() } = {}) {
  const todas = conFecha(n.prueba ? (await import('./prueba.js')).ORIGEN : n.folio, candidatas(m || await material(n))), salio = new Map(todas.map((x) => [x.clave, { fecha: x.fecha, antes: x.antes }]));
  const r = (await respuestas(n.id)).map((x) => ({ ...x, ...salio.get(x.clave), descrita: x.texto === SIN_LEER })), ya = new Set(r.map((x) => x.clave)), c = todas.filter((x) => !ya.has(x.clave));
  return { faltan: c.filter((x) => !x.pasada), otraFecha: c.filter((x) => x.pasada), vigentes: r.filter((x) => vigente(x, ahora)), vencidas: r.filter((x) => x.estado === 'vigente' && !vigente(x, ahora)), no: r.filter((x) => x.estado === 'no') };
}
/** Cuántas esperan respuesta, para avisarlo donde el equipo revisa las publicaciones. null con el interruptor apagado. */
export async function porConfirmar(n) {
  if (!(await prendido('ofertas'))) return null;
  const s = await situacion(n);
  return { faltan: s.faltan.length + s.vencidas.length, vigentes: s.vigentes.length, url: `/negocios/${n.folio}/promociones` };
}

/**
 * Prepara el material de un mes. Con el interruptor apagado no toca nada y todo sigue como antes. Encendido, quita de los datos toda
 * oferta sin confirmar y regresa las confirmadas que alcanzan para el mes. Cambia m. → [ofertas] | null
 */
export async function ponerOfertas(m, n, { inicio = null, ahora = new Date(), prendida = null } = {}) {
  if (!(prendida ?? await prendido('ofertas'))) return null;
  limpiarMaterial(m);
  return (await respuestas(n.id)).filter((x) => vigente(x, ahora) && alcanza(x, { inicio, ahora }));
}
/** Una publicación de esa oferta, o null si no salió ninguna que pase la revisión. Solo ve esa: así no mezcla el precio de otra. */
export async function escribirOferta(m, o, { escribir, previas = [], log = () => {}, nota = '', texto = '', idea = null }) {
  const una = async (con) => (await escribir({ ...m, ofertas: [o], idea: con }, { cuantas: 1, previas, log, texto, angulos: [o.tipo], encargo: `De ${o.tipo === 'precio' ? 'este precio' : 'esta promoción'}: ${o.texto}`, nota })).publicaciones[0];
  // idea: una del estudio que vive de un descuento (estudio/index.js, ideaParaOferta). Si con ella no sale, se escribe como siempre.
  const g = (idea && await una(idea)) || await una(null);
  return g ? { ...g, oferta: { id: o.id, texto: o.texto } } : null;
}
/** Las del mes que hablan de una oferta confirmada, antes que las demás. alGuardar recibe cada una. */
export async function escribirOfertas(m, ofertas, { ya = [], escribir, log = () => {}, alGuardar = async () => {}, ideaPara = async () => null }) {
  const out = [];
  for (const o of porEscribir(ofertas, ya)) {
    const g = await escribirOferta(m, o, { escribir, previas: [...ya, ...out], log, idea: await ideaPara(o) });
    if (g) { out.push(g); await alGuardar(g); } else log(`no salió la publicación de "${o.texto}"`);
  }
  return out;
}

/** ¿Lo que dice esa publicación sigue confirmado, con esas mismas palabras? Las que no hablan de ofertas siempre. */
export async function sigueVigente(n, p, { ahora = new Date() } = {}) {
  if (!p?.oferta) return true;
  await migrarOfertas();
  const x = (await pdb.q('SELECT * FROM prospeccion.ofertas WHERE id=$1 AND negocio_id=$2', [p.oferta.id, n.id])).rows[0];
  return vigente(x, ahora) && x.texto === p.oferta.texto;
}
export async function una(n, id) { await migrarOfertas(); return (await pdb.q('SELECT * FROM prospeccion.ofertas WHERE id=$1 AND negocio_id=$2', [id, n.id])).rows[0] || null; }

/* ---------------- Contestar ---------------- */
/** Lo que se guarda de un anuncio en imagen que ya no está y nadie escribió. */
const SIN_LEER = '(anuncio en imagen)';
const falla = (m) => ({ ok: false, motivo: m });
/** d: { clave | id, estado: 'vigente'|'no', texto, hasta, nota }. clave 'nueva' = la escribe quien contesta. → { ok, oferta } | { ok: false, motivo } */
export async function contestar(n, d, { de = 'equipo', por = null, ahora = new Date(), m = null } = {}) {
  if (!['vigente', 'no'].includes(d.estado)) return falla('Elige si sigue vigente o no.');
  const antes = d.id ? await una(n, Number(d.id) || 0) : null, nueva = !antes && d.clave === 'nueva';
  const c = !antes && !nueva ? candidatas(m || await material(n)).find((x) => x.clave === d.clave) : null;
  if (!antes && !nueva && !c) return falla('Esa promoción ya no está. Actualiza la página.');
  let { texto, tipo } = antes || c || {};
  // De un anuncio en imagen solo hay una descripción de la foto: vale lo que escriba quien contesta.
  if (c?.descrita) texto = d.estado === 'no' ? String(d.texto || '').replace(/\s+/g, ' ').trim().slice(0, TEXTO_MAX) || SIN_LEER : '';
  const hasta = String(d.hasta || '').trim() || null;
  if (d.estado === 'vigente') {
    const r = revisarTexto(d.texto ?? texto);
    if (r.mal) return falla(r.mal);
    if (hasta && !esFecha(hasta)) return falla('La fecha en que termina no es válida.');
    if (hasta && hasta < fechaLocal(ahora)) return falla('Esa fecha ya pasó. Si la promoción terminó, toca "Ya no".');
    ({ texto, tipo } = r);
    // Lo que anunció como promoción lo sigue siendo aunque al corregir el texto se quite la palabra.
    if ((antes || c)?.tipo === 'promocion') tipo = 'promocion';
  } else if (nueva) return falla('Escribe la promoción.');
  await migrarOfertas();
  const v = [n.id, antes?.clave || c?.clave || `m-${claveDe(texto)}`, tipo, texto, antes?.original || c?.original || null, antes?.fuente || c?.fuente || (de === 'dueño' ? 'la escribió el dueño' : 'la escribió el equipo'), d.estado, d.estado === 'vigente' ? hasta : null, de, por, ahora, de === 'dueño' ? null : String(d.nota || '').replace(/\s+/g, ' ').trim().slice(0, 300) || null];
  const x = (await pdb.q(`INSERT INTO prospeccion.ofertas (negocio_id, clave, tipo, texto, original, fuente, estado, hasta, respondio, por, respondida_en, nota) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
    ON CONFLICT (negocio_id, clave) DO UPDATE SET tipo=EXCLUDED.tipo, texto=EXCLUDED.texto, estado=EXCLUDED.estado, hasta=EXCLUDED.hasta, respondio=EXCLUDED.respondio, por=EXCLUDED.por, respondida_en=EXCLUDED.respondida_en, nota=EXCLUDED.nota RETURNING *`, v)).rows[0];
  console.log(`[ofertas] ${n.folio} ${x.estado} por ${de}: ${x.texto}`);
  // Si una de sus publicaciones ya decía otra cosa, se escribe de nuevo: con lo nuevo si sigue, sin oferta si terminó.
  const G = await import('./generar.js');
  const cambio = !vigente(x, ahora) || (antes && antes.texto !== x.texto) ? await G.corregirOferta(n, x, { sigue: vigente(x, ahora) }) : 0;
  return { ok: true, oferta: x, corregidas: cambio };
}

/* ---------------- Preguntar por teléfono (Sebastián, 23-dic-2026: "que confirmen las promociones llamando al teléfono real del local") ---------------- */
const diez = (t) => String(t || '').replace(/\D/g, '').replace(/^521?(?=\d{10}$)/, '');
const bonito = (d) => d.replace(/^(55|56|33|81)(\d{4})(\d{4})$/, '$1 $2 $3').replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');
const suNumero = (n) => [diez(n.telefono), diez(n.celular)].find((x) => x.length === 10) || '';
const D10 = (c) => `right(regexp_replace(coalesce(${c},''), '\\D', '', 'g'), 10)`;
/** Qué negocios tienen cada número, en una sola consulta. → Map(número → [{ id, nombre, asignado_a, anuncio_en }]) */
export async function mismosTelefonos(negocios, { q = pdb.q } = {}) {
  const nums = [...new Set(negocios.map(suNumero).filter(Boolean))], por = new Map(nums.map((d) => [d, []]));
  if (!nums.length) return por;
  for (const x of (await q(`SELECT n.id, n.nombre, to_jsonb(n)->>'asignado_a' AS asignado_a, to_jsonb(n)->>'anuncio_en' AS anuncio_en, ${D10('n.telefono')} AS t, ${D10('n.celular')} AS c FROM prospeccion.negocios n
    WHERE NOT coalesce(n.prueba, false) AND (${D10('n.telefono')} = ANY($1) OR ${D10('n.celular')} = ANY($1)) ORDER BY n.id`, [nums])).rows) for (const d of new Set([x.t, x.c])) por.get(d)?.push(x);
  return por;
}
/**
 * El teléfono del local para llamar. Solo se da por suyo el de su ficha de Google; uno hallado en sus redes, o que también es de otro
 * negocio, se enseña con su duda. El nombre del otro solo se le dice a quien puede verlo: cuenta, la de quien mira. mismos: lo de mismosTelefonos()
 * cuando son varios negocios. → { numero, llamar, duda, mapa, prueba }
 */
export async function telefonoDe(n, { q = pdb.q, cuenta = null, mismos = null } = {}) {
  const mapa = /^https:\/\/([\w-]+\.)*(google\.[a-z.]+|goo\.gl)\//.test(n.maps_url || '') ? n.maps_url : null;
  if (n.prueba) return { numero: null, llamar: null, duda: 'Es el negocio de prueba: no llames a nadie.', mapa: null, prueba: true };
  const d = suNumero(n);
  if (!d) return { numero: null, llamar: null, duda: `No tenemos su teléfono. ${mapa ? 'Búscalo en su ficha de Google Maps' : 'Búscalo en Google Maps'} antes de llamar.`, mapa };
  const { ajeno } = await import('../prospectos/asignacion.js');
  const otros = ((mismos || await mismosTelefonos([n], { q })).get(d) || []).filter((x) => x.id !== n.id && x.nombre !== n.nombre), dichos = [...new Set(otros.filter((x) => !ajeno(x, cuenta)).map((x) => x.nombre))].slice(0, 2);
  const duda = otros.length ? `Este número también aparece en ${dichos.join(' y ') || 'otro negocio'}. Al contestar, comprueba que hablas con ${n.nombre}.` : d === diez(n.telefono) ? '' : `Este número no viene de su ficha de Google. Al contestar, comprueba que hablas con ${n.nombre}.`;
  return { numero: bonito(d), llamar: `+52${d}`, duda, mapa };
}
/** El guion para quien llama. cuenta: la de quien abrió la página. */
async function guionDe(n, s, cuenta) {
  if (n.prueba) return null;
  const { MARCAS, marcaDe } = await import('../prospectos/marca.js'), suya = marcaDe(n);
  const ver = suya === MARCAS.intiviso ? await (await import('../prospectos/escribe_ver.js')).paraLlamar(n.id).catch((e) => { console.error('[ver] guion', n.folio, e.message); return null; }) : null;
  // ¿Ya le salió el primer mensaje? Entonces no hay que aprobar ni enviar nada antes de llamar (Por llamar, 30-dic-2026).
  const por = (await pdb.q(`SELECT canal FROM prospeccion.envios WHERE negocio_id=$1 AND paso=0 AND estado IN ('manual','enviado') AND canal IN ('whatsapp','correo','instagram','messenger','otro')`, [n.id])).rows.map((x) => x.canal), escrito = por.includes('whatsapp') || (por.length ? 'sin_wa' : false);
  const nombre = cuenta?.email ? await (await import('../prospectos/remitente.js')).nombreDe(cuenta.email).catch(() => null) : null;
  return guion({ escrito, faltan: s.faltan, quien: String(nombre || cuenta?.nombre || '').trim().split(/\s+/)[0], marca: (suya !== MARCAS.intiviso ? suya : marcaDe(cuenta?.email || n)).nombre, ver, suNumero: bonito(diez(n.celular || n.telefono)), hoy: fechaLocal(new Date()) });
}

/* ---------------- La liga del dueño ---------------- */
export async function tokenDe(n) {
  await migrarOfertas();
  return (await pdb.q(`INSERT INTO prospeccion.ofertas_ligas (negocio_id, token) VALUES ($1,$2) ON CONFLICT (negocio_id) DO UPDATE SET negocio_id=EXCLUDED.negocio_id RETURNING token`, [n.id, crypto.randomBytes(16).toString('base64url')])).rows[0].token;
}
async function delToken(t) {
  if (!/^[A-Za-z0-9_-]{22}$/.test(t || '')) return null;
  await migrarOfertas();
  const id = (await pdb.q('SELECT negocio_id FROM prospeccion.ofertas_ligas WHERE token=$1', [t])).rows[0]?.negocio_id;
  const n = id && await pdb.porId(id);
  return n && !n.baja ? n : null;
}
export const urlDueno = (token) => `${config.urlClientes}/calendario/promociones/${token}`;
export const textoDueno = (n, token) => `Hola, equipo de ${n.nombre}. Para sus publicaciones queremos usar las promociones y los precios que ya anuncian. ¿Nos confirman cuáles siguen vigentes? Lo que no confirmen no se publica:\n${urlDueno(token)}`;

/* ---------------- La página ---------------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fecha = (f) => `${Number(f.slice(8))} de ${MESES[Number(f.slice(5, 7)) - 1]}`;
export const CSS = `.of{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:14px}.of>li{border:1px solid var(--linea,#dfe1dc);border-radius:12px;padding:16px;background:var(--panel,#fff)}
.of form{max-width:none!important;margin:0!important;display:grid;gap:10px}.of label{font-weight:600;display:grid;gap:6px}.of label small{font-weight:400}.of textarea{font:inherit;width:100%;min-height:76px;border:1px solid var(--linea,#b9bdb5);border-radius:10px;padding:10px 12px;background:#fff;color:inherit;resize:vertical}
.of input[type=date]{width:100%;max-width:240px;height:44px;border:1px solid var(--linea,#b9bdb5);border-radius:10px;padding:0 12px;font:inherit;background:#fff}.of .bots{display:flex;flex-wrap:wrap;gap:10px}.of .bots button{width:auto!important;min-height:44px}
.of small{display:block;font-size:14px;color:var(--suave,#5b5e59)}.of blockquote{margin:8px 0 0;padding:10px 14px;border-left:3px solid var(--linea,#dfe1dc);font-size:15px;overflow-wrap:anywhere}.of summary{cursor:pointer;min-height:32px;font-weight:600}.of .dice{font-size:17px;font-weight:600;overflow-wrap:anywhere;margin:0 0 4px}
.tel{border:1px solid var(--linea,#dfe1dc);border-radius:12px;padding:16px;margin:16px 0 0;background:var(--panel,#fff)}.tel h2{margin:0 0 6px}.tel p{margin:8px 0 0}.tel ol{margin:8px 0 0;padding-left:22px}.tel .num{display:inline-flex;align-items:center;min-height:44px;font-size:24px;font-weight:700}.guion li{margin:12px 0 0}.guion blockquote{margin:6px 0 0;padding:10px 14px;border-left:3px solid #385e94;background:rgba(56,94,148,.08);border-radius:0 10px 10px 0;overflow-wrap:anywhere}.guion small{display:block;margin-top:6px;font-size:14px;color:var(--suave,#5b5e59)}.of .pide{margin:10px 0;padding:10px 14px;border-radius:10px;background:rgba(56,94,148,.08)}
.ofaviso{padding:12px 14px;border-radius:10px;background:#fff3c9;color:#2b2100;font-weight:600;margin:14px 0 0!important}.ofbien{background:#e2f1e6;color:#123d21}.ofmas{margin-top:22px}.ofmas>summary{cursor:pointer;font-weight:600;min-height:44px;display:list-item;padding:10px 0}
@media(max-width:520px){.of .bots button{flex:1 1 100%}}`;

/** s = situacion(); usadas: { idOferta: [días] }. dueno: habla con el dueño y no con el equipo. */
export function cuerpo(n, s, { dueno = false, accion, error = '', aviso = '', escrito = null, usadas = {}, puede = false, wa = '', tel = null, llamada = null, hoy = fechaLocal(new Date()) } = {}) {
  const tu = (a, b) => (dueno ? a : b);
  const forma = (x, { boton = 'Sigue vigente', id = '' } = {}) => {
    const propuesto = x.descrita ? '' : x.texto, mio = escrito && (id ? String(escrito.id) === String(id) : escrito.clave === x.clave) ? escrito : null;
    return `<form method="post" action="${esc(accion)}">${id ? `<input type="hidden" name="id" value="${esc(id)}">` : `<input type="hidden" name="clave" value="${esc(x.clave)}">`}
<label>Así se va a decir<textarea name="texto" rows="${Math.max(3, Math.ceil(String(mio?.texto ?? propuesto).length / 27) + 1)}" maxlength="${TEXTO_MAX}" required>${esc(mio?.texto ?? propuesto)}</textarea></label>
<label>Termina el <small>Déjalo vacío si no tiene fecha de fin.</small><input type="date" name="hasta" value="${esc(mio?.hasta ?? x.hasta ?? '')}"></label>
${dueno ? '' : `<label>Qué te dijeron <small>Opcional. Solo lo ve el equipo.</small><textarea name="nota" rows="2" maxlength="300" style="min-height:0">${esc(mio?.nota ?? x.nota ?? '')}</textarea></label>
`}<div class="bots"><button class="b1" name="estado" value="vigente">${boton}</button><button class="b2" name="estado" value="no" formnovalidate>Ya no</button></div></form>`;
  };
  const visto = (x) => `<small>${tu('Lo anunciaste en', 'Lo anunció en')} ${esc(tu(String(x.fuente || '').replace(/^su /, 'tu ').replace(/ sus? /, ' tus '), x.fuente))}.${cuando(x, hoy, { dueno }) ? ` <b>${esc(cuando(x, hoy, { dueno }))}</b>` : ''}${x.descrita ? ' Escribe abajo lo que anuncia la imagen antes de confirmarla.' : x.pasada ? ` Menciona "${esc(x.pasada)}".` : /^Falta decir/.test(revisarTexto(x.texto).mal || '') ? ' Agrega de qué producto habla antes de confirmarla.' : ''}</small>`;
  const tarjeta = (x) => `<li id="o-${esc(x.clave)}">${visto(x)}${x.original && x.original !== x.texto && x.fuente !== 'un anuncio en imagen' ? `<details${revisarTexto(x.texto).mal ? ' open' : ''}><summary>Ver el anuncio completo</summary><blockquote>${esc(x.original)}</blockquote></details>` : ''}${x.liga || x.imagen ? `<p style="margin:6px 0"><a href="${esc(x.liga || x.imagen)}" target="_blank" rel="noopener noreferrer">${x.liga ? 'Abrir la publicación' : 'Ver la imagen'}</a></p>` : ''}${tel?.llamar && !x.pasada ? `<p class="pide">${x.descrita && !x.decir ? '' : '<b>Pregunta:</b> '}${esc(pregunta(x))}</p>` : ''}${forma(x)}</li>`;
  const sirve = (x) => { const d = usadas[x.id] || []; return d.length ? `Sale en ${d.length === 1 ? 'la publicación' : 'las publicaciones'} ${d.join(' y ')}.` : puede ? 'Todavía no tiene publicación.' : 'Va en las siguientes publicaciones que se escriban.'; };
  const quien = (x) => `${x.respondio !== 'dueño' && x.por ? ` (${esc(x.por)})` : ''}${x.respondida_en ? ` el ${fecha(fechaLocal(new Date(x.respondida_en)))}` : ''}`;
  const buena = (x) => `<li><p class="dice">${esc(x.texto)}</p><small>${x.fecha || x.antes ? `${esc(cuando(x, hoy, { dueno }))} ` : ''}${x.hasta ? `Termina el ${fecha(x.hasta)}. ` : ''}La confirmó ${x.respondio === 'dueño' ? tu('tu negocio', 'el dueño') : 'el equipo'}${dueno ? '' : quien(x)}.${dueno ? '' : ` ${sirve(x)}`}</small>${!dueno && x.nota ? `<small>Les dijeron: ${esc(x.nota)}</small>` : ''}
${!dueno && puede && !(usadas[x.id] || []).length ? `<form method="post" action="${esc(accion)}" style="margin-top:10px!important"><input type="hidden" name="id" value="${x.id}"><div class="bots"><button class="b1" name="estado" value="hacer">Hacer su publicación</button></div><small>Reemplaza una de sus 30, la que más se parezca a otras.</small></form>` : ''}
<details style="margin-top:8px"><summary>Cambiarla o quitarla</summary>${forma(x, { boton: 'Guardar', id: x.id })}</details></li>`;
  const lista = (l, f) => `<ul class="of">${l.map(f).join('')}</ul>`;
  return `<h1>${tu('¿Cuáles de tus promociones siguen vigentes?', `Promociones y precios de ${esc(n.nombre)}`)}</h1>
<p>${tu('Encontramos esto en lo que ya anuncias. Confirma lo que sigue igual, corrígelo o dinos que ya no. Solo publicamos lo que confirmes.', 'Pregunta al negocio cuáles siguen vigentes. Lo que nadie confirme no sale en sus publicaciones.')}</p>
${error ? `<p class="ofaviso" role="alert">${esc(error)}</p>` : ''}${aviso ? `<p class="ofaviso ofbien" role="status">${esc(aviso)}</p>` : ''}
${!dueno && tel ? `<section class="tel"><h2>Pregunta por teléfono</h2>${tel.llamar ? `<p><a class="num" href="tel:${esc(tel.llamar)}">${esc(tel.numero)}</a></p>` : ''}${tel.duda ? `<p class="ofaviso">${esc(tel.duda)}</p>` : ''}${tel.mapa ? `<p><a href="${esc(tel.mapa)}" target="_blank" rel="noopener noreferrer">Ver su ficha de Google Maps</a></p>` : ''}
${llamada ? `${llamada.alto ? `<p class="ofaviso">${esc(llamada.alto)}</p>` : ''}<h2 style="margin-top:18px">Qué decir</h2><ol class="guion">${llamada.pasos.map((p) => `<li><b>${esc(p.que)}:</b>${p.dice.map((d) => `<blockquote>${esc(d)}</blockquote>`).join('')}${p.nota ? `<small>${esc(p.nota)}</small>` : ''}</li>`).join('')}</ol><p>${esc(llamada.cierre)}</p><p>Si no contestan o no te saben decir, deja la promoción sin marcar y no sale.</p>` : ''}</section>` : ''}
${wa && s.faltan.length ? `<form method="post" action="${esc(accion)}" target="_blank" style="max-width:none"><button class="b2" style="min-height:44px" name="estado" value="dueno">Preguntarle al dueño por WhatsApp</button><small>Se abre WhatsApp con el mensaje escrito y la liga para que él conteste. Mándalo desde ahí.</small></form>` : ''}
${s.faltan.length ? `<h2>Por confirmar (${s.faltan.length})</h2>${lista(s.faltan, tarjeta)}` : `<p><b>${s.vigentes.length ? 'No queda ninguna por confirmar.' : tu('No encontramos promociones ni precios en lo que anuncias.', 'No encontré promociones ni precios en lo que anuncia.')}</b></p>`}
${s.vencidas.length ? `<h2>Se confirmaron hace tiempo o ya terminaron</h2>${lista(s.vencidas, (x) => `<li>${forma(x, { id: x.id })}</li>`)}` : ''}
${s.vigentes.length ? `<h2>Vigentes (${s.vigentes.length})</h2>${lista(s.vigentes, buena)}` : ''}
<details class="ofmas"${escrito?.clave === 'nueva' || (tel && !tel.prueba) ? ' open' : ''}><summary>${tel && !tel.prueba ? 'Agregar otra que te digan por teléfono' : 'Agregar otra'}</summary>${lista([{ clave: 'nueva', texto: '' }], (x) => `<li>${forma(x, { boton: 'Agregar' }).replace(/<button class="b2"[^>]*>Ya no<\/button>/, '').replace('Así se va a decir', 'Qué incluye, cuánto cuesta y qué días')}</li>`)}</details>
${s.otraFecha.length ? `<details class="ofmas"><summary>Parecen de otra fecha (${s.otraFecha.length})</summary><p>No salen. Si alguna sigue, confírmala.</p>${lista(s.otraFecha, tarjeta)}</details>` : ''}
${s.no.length ? `<details class="ofmas"><summary>Ya no están (${s.no.length})</summary>${lista(s.no, (x) => `<li>${forma(x, { id: x.id, boton: 'Sí sigue vigente' })}</li>`)}</details>` : ''}`;
}
export const PAGINA_DUENO = (n, dentro) => `<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Tus promociones · ${esc(n.nombre)}</title>
<style>*{box-sizing:border-box}body{margin:0;background:#f7f8f5;color:#1c1d1b;font:17px/1.5 system-ui,sans-serif}main{max-width:680px;margin:0 auto;padding:26px 16px 60px}h1{font-size:clamp(26px,7vw,36px);line-height:1.15;margin:6px 0 12px}h2{font-size:21px;margin:28px 0 0}p{margin:0 0 10px}a{color:#1f5d49}button{font:inherit;font-weight:700;border-radius:10px;padding:10px 20px;cursor:pointer;border:2px solid #1f5d49;background:#fff;color:#1f5d49}.b1{background:#1f5d49;color:#fff}:focus-visible{outline:3px solid #1f5d49;outline-offset:2px}${CSS}</style></head><body><main><p><b>${esc(n.nombre)}</b></p>${dentro}</main></body></html>`;

/* ---------------- Rutas ---------------- */
const SIN = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'same-origin' };
const mismo = async (c) => (await import('../cuentas/salir.js')).mismoSitio(c);
const DICHO = { vigente: 'Listo, quedó confirmada.', no: 'Listo, no va a salir en ninguna publicación.', hacer: 'Se está haciendo su publicación. Tarda unos minutos; mientras tanto se ve la de antes.' };

/** La del equipo. Va antes de las rutas generales de Negocios. */
export function registrarOfertas(app, operador, deps = {}) {
  const propio = deps.mismoSitio || mismo;
  const entrar = async (c) => {
    const { res, cuenta } = await operador(c);
    if (res) return { res };
    if (!(await prendido('ofertas'))) return { res: c.text('No encontrado', 404) };
    const n = await pdb.porFolio(c.req.param('folio'));
    if (!n) return { res: c.text('No encontrado', 404) };
    const { ajeno, cartel } = await import('../prospectos/asignacion.js');
    return ajeno(n, cuenta) ? { res: cartel(c, n) } : { n, cuenta };
  };
  const pinta = async (c, n, cuenta, x = {}, estado = 200) => {
    const { paginaSuelta } = await import('../prospectos/negocios_pagina.js'), G = await import('./generar.js'), A = await import('../prospectos/arranque.js');
    const s = await situacion(n), mes = await G.mesParaOfertas(n), wa = await prendido('ofertas_dueno') && A.celular(n);
    return c.html(paginaSuelta('Promociones y precios', `<style>${CSS}</style>${cuerpo(n, s, { ...x, accion: `/negocios/${n.folio}/promociones`, usadas: mes.usadas, puede: mes.puede, wa, tel: await telefonoDe(n, { cuenta }), llamada: await guionDe(n, s, cuenta) })}`), estado, SIN);
  };
  app.get('/negocios/:folio/promociones', async (c) => { const { res, n, cuenta } = await entrar(c); return res || pinta(c, n, cuenta, { aviso: DICHO[c.req.query('q')] || '' }); });
  app.post('/negocios/:folio/promociones', async (c) => {
    const { res, n, cuenta } = await entrar(c);
    if (res) return res;
    if (!(await propio(c))) return c.text('Solicitud no válida.', 403);
    const d = await c.req.parseBody(), por = cuenta.email || cuenta.telefono || null;
    try {
      if (d.estado === 'dueno') {
        const A = await import('../prospectos/arranque.js'), cel = await prendido('ofertas_dueno') && A.celular(n);
        return cel ? c.redirect(A.waMe(cel, textoDueno(n, await tokenDe(n))), 303) : pinta(c, n, cuenta, { error: 'Este negocio no tiene celular o la pregunta al dueño está apagada.' }, 409);
      }
      const r = d.estado === 'hacer' ? await (await import('./generar.js')).hacerDeOferta(n, Number(d.id)) : await contestar(n, d, { de: 'equipo', por });
      return r.ok ? c.redirect(`/negocios/${n.folio}/promociones?q=${d.estado}`, 303) : pinta(c, n, cuenta, { error: r.motivo, escrito: d }, 400);
    } catch (e) { console.error('[ofertas]', n.folio, e.message); return pinta(c, n, cuenta, { error: 'No se pudo guardar. Intenta otra vez.', escrito: d }, 500); }
  });
}
/** La del dueño. Va antes de /calendario/:token. */
export function registrarOfertasDueno(app, { mismoSitio = null } = {}) {
  const entrar = async (c) => (pdb.activo() && await prendido('ofertas') && await prendido('ofertas_dueno') ? delToken(c.req.param('token')) : null);
  const pinta = async (c, n, x = {}, estado = 200) => c.html(PAGINA_DUENO(n, cuerpo(n, await situacion(n), { ...x, dueno: true, accion: `/calendario/promociones/${c.req.param('token')}` })), estado, SIN);
  app.get('/calendario/promociones/:token', async (c) => { const n = await entrar(c); return n ? pinta(c, n, { aviso: DICHO[c.req.query('q')] || '' }) : c.text('No encontrado', 404, SIN); });
  app.post('/calendario/promociones/:token', async (c) => {
    const n = await entrar(c);
    if (!n) return c.text('No encontrado', 404, SIN);
    if (!(await (mismoSitio || mismo)(c))) return c.text('Solicitud no válida.', 403, SIN);
    const d = await c.req.parseBody();
    const r = await contestar(n, d, { de: 'dueño' }).catch((e) => { console.error('[ofertas] dueño', n.folio, e.message); return falla('No se pudo guardar. Intenta otra vez.'); });
    return r.ok ? c.redirect(`/calendario/promociones/${c.req.param('token')}?q=${d.estado}`, 303) : pinta(c, n, { error: r.motivo, escrito: d }, 400);
  });
}
