// "Contésteme el hola" (24-dic-2026, Sebastián: "le escribimos hola al número de WhatsApp que tenemos del negocio y en la llamada le
// pedimos, contésteme el hola y le enviamos las publicaciones gratuitas"). Con la llamada en curso:
//   1. La operadora manda "Hola" a mano desde el WhatsApp Business de Intiviso (YCloud nos avisa con un eco). El sistema no manda ese hola.
//   2. El negocio contesta y le llega la liga de su calendario con sus 30 publicaciones. Una sola vez.
// Quién es se sabe por el número: el de su ficha, aunque nunca se le haya escrito (whatsapp.js solo reconoce a los que ya tienen envío).
// - No sale nada sin las tres aprobaciones: sus páginas y sus 30 publicaciones (operadora) y la de Sebastián (revision_dueno.js). Si falta
//   alguna, se le avisa a la operadora desde que manda el hola, para que lo sepa antes de colgar.
// - Si contesta un mensaje automático, no cuenta como respuesta: se sigue esperando a una persona. Si dice que no o que es número
//   equivocado, no se le manda nada.
// - Después de mandarlas, Ari no entra: lo que escriba el negocio le llega a la operadora, que es quien habló con él.
// Interruptores (automaticos.js), los dos nacen APAGADOS: 'hola_publicaciones' para los negocios y 'hola_prueba' solo para el
// celular de Sebastián, con el negocio de prueba que prepara mes/prueba_hola.js (25-dic-2026). Apagados, whatsapp.js trabaja igual que antes.
import * as pdb from './db.js';
import { interruptores } from './automaticos.js';
import { SQL_MES, urlDe } from '../mes/venta.js';
import { MARCAS, marcaDe } from './marca.js';
import { SEBASTIAN } from './reporte_diario.js';

export const PUBLICACIONES = 30, MINIMO_PAGINAS = 4;
/** Un hola que nadie contestó en estos días ya no espera nada. */
export const DIAS_ESPERA = 7;
/** De quién es el negocio de esta prueba (asignado_a). Los de prueba de los operadores son otros y aquí no entran. */
export const CUENTA_PRUEBA = 'prueba.hola';

let listo = null;
export function migrarHola() {
  listo ||= (async () => {
    await (await import('./negocios.js')).migrarNegocios();
    await (await import('./revision_dueno.js')).migrarRevisionDueno();
    await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.holas (
      negocio_id    int PRIMARY KEY,
      cel           text NOT NULL,                      -- 10 dígitos
      estado        text NOT NULL,                      -- espera | enviando | enviado | error | no_quiere | a_mano
      hola_en       timestamptz NOT NULL DEFAULT now(),
      automatico_en timestamptz,                        -- ya se avisó que contestó un mensaje automático
      respondio_en  timestamptz,
      enviado_en    timestamptz,
      externo       text);
      CREATE INDEX IF NOT EXISTS holas_cel ON prospeccion.holas (cel)`);
  })().catch((e) => { listo = null; throw e; });
  return listo;
}

/* ---------------- Leer los mensajes ---------------- */

const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const SALUDO = /\b(?:hol+a+s?|buen(?:os|as)?(?: (?:dias?|tardes?|noches?))?)\b/g;
const RELLENO = /\b(?:que tal|como (?:estan?|le va|les va)|muy|(?:le|les|te) (?:saludan?|hablan?|escriben?)|saludos|soy|somos|equipo|yesica|yessica|jessica|jesica|blanca|sebastian|intiviso|timewins|del?|el|la|los|las|a)\b/g;
/** ¿Es solo un saludo? "Hola", "Hola, buenas tardes", "Hola, soy Yesica de Intiviso". Con cualquier otra cosa ("Hola, ya quedó su lona") no lo es. */
export function esHola(texto, negocio = '') {
  const crudo = String(texto || '');
  if (crudo.length > 120 || /https?:|www\./i.test(crudo)) return false;
  let t = plano(crudo);
  const n = plano(negocio);
  if (n.length > 2) t = ` ${t} `.split(` ${n} `).join(' ').trim();
  if (!t.match(SALUDO)) return false;
  return !t.replace(SALUDO, ' ').replace(RELLENO, ' ').trim();
}

/** Lo que contesta solo el WhatsApp del negocio. Quien está en la llamada contesta corto; esto no abre sus publicaciones. */
export function esAutomatico(texto) {
  const crudo = String(texto || ''), t = plano(crudo);
  return crudo.length > 160 || /https?:|www\.|wa\.me/i.test(crudo)
    || /\bgracias por (?:comunicar|contactar|escribir|tu mensaje|su mensaje|tu preferencia|su preferencia|llamar|ponerte|visitar)|\bbienvenid[oa]s?\b|\ben breve\b|\ba la brevedad\b|\ben un momento (?:te|le|les|lo|los) \w+|\b(?:mensaje|respuesta) automatic[oa]\b|\basistente virtual\b|\bnuestro (?:menu|horario|catalogo)\b|\bhorario de (?:atencion|servicio)\b|\bfuera de (?:horario|servicio)\b|\bno estamos disponibles\b/.test(t);
}

/** Contestó, pero para decir que no o que no es el negocio. */
export const noQuiere = (texto) => /\bno (?:(?:me|nos|le|les) )?interesa|\bno gracias(?! a\b)|\bequivocad[oa]s?\b|\bse equivoco\b|\bno (?:me|nos) (?:escrib|mand|molest|env)|\bdeje?n? de (?:escrib|mand|molest)|\bno (?:quiero|queremos)\b|\bspam\b/.test(plano(texto));

/* ---------------- Qué se le manda ---------------- */

/** El mensaje. Va en cuanto contesta: ya habló con la operadora, así que no vende ni pone precios. */
export const textoHola = (n, m) => `¡Gracias por contestar! Estas son las ${m.listas} publicaciones gratuitas que hicimos para *${n.nombre}*, con su propio contenido:\n${urlDe(m.calendario)}\n\nDíganos qué les parecen. Si quieren cambiar algo, lo ajustamos.\n\nEquipo de Intiviso`;

/** Por qué no se le pueden mandar, dicho a la operadora. Vacío: nada. f = fila de candidatos(). */
export async function falta(f) {
  const m = f.mes_pub, x = [];
  if (f.baja) return ['pidió no recibir mensajes'];
  if (m?.estado !== 'listo' || !m.calendario || Number(m.listas) < PUBLICACIONES) return [m ? `sus publicaciones van en ${Number(m.listas) || 0} de ${PUBLICACIONES}` : 'todavía no tiene publicaciones'];
  if (f.prueba) return x; // el de prueba no espera revisión (mes/revision.js)
  if (marcaDe(f) !== MARCAS.intiviso) x.push('es un negocio de TimeWins y este WhatsApp es el de Intiviso');
  const { visibles, aprobadasPorEquipo } = await import('./rutas.js');
  if (!aprobadasPorEquipo(f) || visibles(f).length < MINIMO_PAGINAS) x.push('falta que apruebes sus páginas en Negocios');
  if (!m.revisado_en) x.push(`falta que apruebes sus ${PUBLICACIONES} publicaciones en su calendario`);
  if (f.dueno !== 'aprobado') x.push('falta la aprobación de Sebastián');
  return x;
}
const lista = (x) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} y ${x.at(-1)}` : x[0]);

const FILA = `SELECT n.*, ${SQL_MES}, (SELECT r.estado FROM prospeccion.revision_dueno r WHERE r.negocio_id=n.id) AS dueno,
    (SELECT row_to_json(h) FROM prospeccion.holas h WHERE h.negocio_id=n.id) AS hola,
    EXISTS (SELECT 1 FROM prospeccion.wa_mensajes w WHERE w.negocio_id=n.id AND w.de='prospecto') AS hablo
  FROM prospeccion.negocios n`;
const diezSql = (col) => `right(regexp_replace(coalesce(${col},''), '\\D', '', 'g'), 10)`;
/** Los negocios que tienen ese número, en su ficha o porque ya se les escribió ahí. */
export async function candidatos(cel10) {
  if (!/^\d{10}$/.test(cel10)) return [];
  return (await pdb.q(`${FILA} WHERE ${diezSql('n.celular')}=$1 OR ${diezSql('n.telefono')}=$1
    OR EXISTS (SELECT 1 FROM prospeccion.envios v WHERE v.negocio_id=n.id AND v.canal='whatsapp' AND ${diezSql('v.destino')}=$1) ORDER BY n.id`, [cel10])).rows;
}
const porId = async (id) => (await pdb.q(`${FILA} WHERE n.id=$1`, [id])).rows[0] || null;
/** ¿Se atiende a este negocio en este número? cel = 10 dígitos de con quién es el mensaje, que es también a donde se contesta. */
export const prendido = (v, f, cel) => Boolean(f.prueba ? v.hola_prueba && f.asignado_a === CUENTA_PRUEBA && cel === SEBASTIAN : v.hola_publicaciones);
const alguno = (v) => v.hola_publicaciones || v.hola_prueba;

const guardar = async (id, de, texto, externo) => (await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id`, [id, de, texto, externo])).rows.length > 0;

/* ---------------- El hola de la operadora ---------------- */

/** s = leerSaliente(). → lo que contesta el webhook, o null si no es de aquí (sigue lo de siempre). */
export async function alSaludar(s, { avisar, segundoPlano }) {
  const v = await interruptores();
  if (!alguno(v)) return null;
  await migrarHola();
  // La operadora ya le mandó su calendario a mano: que no le llegue dos veces.
  if (/\/calendario\/[\w-]{22}/.test(s.texto)) { await pdb.q(`UPDATE prospeccion.holas SET estado='a_mano' WHERE cel=$1 AND estado='espera'`, [s.a]); return null; }
  if (!/\b(?:hol+a|buen)/i.test(s.texto)) return null;
  const filas = (await candidatos(s.a)).filter((f) => prendido(v, f, s.a) && esHola(s.texto, f.nombre));
  if (!filas.length) return null;
  const faltan = new Map();
  for (const f of filas) faltan.set(f, await falta(f));
  // Dos sucursales con el mismo número: solo si una sola las tiene aprobadas se sabe de cuál se habla.
  const listos = filas.filter((f) => !faltan.get(f).length);
  if (listos.length > 1) {
    segundoPlano(() => avisar(listos[0], [`⚠️ Ese WhatsApp es de ${listos.length} negocios: ${listos.map((f) => f.nombre).join(', ')}. No sé de cuál son las publicaciones, así que no se mandan solas. Mándale tú la liga desde Negocios.`]));
    return { atiende: true, operador: true };
  }
  const f = listos[0] || filas.find((x) => x.mes_pub) || filas[0];
  // Clientes, a quien ya se le mandaron así y quien ya platicaba con nosotros: ahí un "hola" es un saludo más.
  if (['pagado', 'baja'].includes(f.pago_estado) || (f.hola?.estado === 'enviado' && !f.prueba) || (!f.hola && f.hablo && !f.prueba)) return null;
  if (!(await guardar(f.id, 'operadora', s.texto, s.ids[0] || null))) return { atiende: true, operador: true, repetido: true };
  await pdb.q(`INSERT INTO prospeccion.holas AS h (negocio_id, cel, estado) VALUES ($1,$2,'espera')
    ON CONFLICT (negocio_id) DO UPDATE SET cel=EXCLUDED.cel, estado='espera', hola_en=now(), automatico_en=NULL, respondio_en=NULL WHERE h.estado <> 'enviando' OR h.hola_en < now() - interval '10 minutes'`, [f.id, s.a]);
  console.log(`[hola] ${f.folio} ${f.nombre}: la operadora lo saludó${faltan.get(f).length ? `; ${lista(faltan.get(f))}` : ''}`);
  if (faltan.get(f).length) segundoPlano(() => avisar(f, [`⚠️ *${f.nombre}*: aunque conteste tu hola, no se le pueden mandar sus publicaciones. Motivo: ${lista(faltan.get(f))}.`]));
  return { atiende: true, operador: true, hola: true };
}

/* ---------------- Lo que contesta el negocio ---------------- */

/** m = leerEntrante(). → lo que contesta el webhook, o null si nadie esperaba respuesta de ese número. mandar(destino, texto) → { id } */
export async function alContestar(m, { avisar, mandar, segundoPlano }) {
  const v = await interruptores();
  if (!alguno(v)) return null;
  await migrarHola();
  const h = (await pdb.q(`SELECT * FROM prospeccion.holas WHERE cel=$1 AND estado IN ('espera','enviando') AND hola_en > now() - $2::int * interval '1 day' ORDER BY hola_en DESC LIMIT 1`, [m.de, DIAS_ESPERA])).rows[0];
  const n = h && await porId(h.negocio_id);
  if (!n || !prendido(v, n, m.de)) return null;
  if (!(await guardar(n.id, 'prospecto', m.texto, m.id))) return { atiende: true, repetido: true };
  await pdb.actualizar(n.id, { ultimo_entrante: new Date() });
  segundoPlano(() => responder(n, h, m, { avisar, mandar }));
  return { atiende: true, hola: true };
}

async function responder(n, h, m, { avisar, mandar }) {
  const dijo = `💬 *${n.nombre}*: ${m.texto}`;
  if (h.estado === 'enviando') return avisar(n, [dijo]);
  const cerrar = (estado) => pdb.q(`UPDATE prospeccion.holas SET estado=$2, respondio_en=now() WHERE negocio_id=$1 AND estado='espera' RETURNING negocio_id`, [n.id, estado]);
  const mia = { wa_humano: true, wa_humano_motivo: 'hola' }; // la conversación es de la operadora: Ari no entra
  if ((await import('./carrusel.js')).pideBaja(m.texto)) {
    await cerrar('no_quiere'); await pdb.actualizar(n.id, { baja: true, ...mia });
    return avisar(n, [`🚫 *${n.nombre}* pidió la baja. No se le mandó nada; no le escribas otra vez.`]);
  }
  if (noQuiere(m.texto)) {
    await cerrar('no_quiere'); await pdb.actualizar(n.id, mia);
    return avisar(n, [dijo, 'No se le mandaron sus publicaciones. Si fue un malentendido, mándale otro hola.']);
  }
  if (esAutomatico(m.texto)) {
    const primera = (await pdb.q(`UPDATE prospeccion.holas SET automatico_en=now() WHERE negocio_id=$1 AND automatico_en IS NULL RETURNING negocio_id`, [n.id])).rows.length;
    return primera ? avisar(n, [dijo, 'Parece su respuesta automática, así que todavía no se le mandaron sus publicaciones. Pídele en la llamada que conteste el hola.']) : null;
  }
  const f = await falta(n);
  if (f.length) return avisar(n, [dijo, `⚠️ No se le mandaron sus publicaciones. Motivo: ${lista(f)}.`]);
  // Se aparta antes de mandar: si contesta dos mensajes seguidos, sale uno solo.
  if (!(await cerrar('enviando')).rows.length) return avisar(n, [dijo]);
  await pdb.actualizar(n.id, mia);
  const texto = textoHola(n, n.mes_pub), destino = `52${m.de}`;
  let r;
  try { r = await mandar(destino, texto); } catch (e) {
    console.error('[hola] envío', n.folio, e.message);
    // Un rechazo (4xx) es seguro que no salió: su siguiente mensaje lo intenta otra vez. Sin respuesta no se sabe: no se repite solo.
    const rechazo = /^YCloud \S+ 4\d\d/.test(e.message);
    await pdb.q(`UPDATE prospeccion.holas SET estado=$2 WHERE negocio_id=$1`, [n.id, rechazo ? 'espera' : 'error']);
    return avisar(n, [dijo, rechazo ? '⚠️ WhatsApp no aceptó el mensaje con sus publicaciones. Mándaselo tú desde WhatsApp Business:' : '⚠️ No se sabe si le llegaron sus publicaciones. Revisa la conversación en WhatsApp Business y, si no están, mándaselas tú:', texto]);
  }
  console.log(`[hola] ${n.folio} ${n.nombre}: contestó y se le mandaron sus publicaciones`);
  // Ya salió: si algo de esto falla queda en el registro, pero no se manda otra vez.
  await anotar(n, destino, texto, r).catch((e) => console.error('[hola] anotar', n.folio, e.message));
  await pdb.q(`UPDATE prospeccion.holas SET estado='enviado', enviado_en=now(), externo=$2 WHERE negocio_id=$1`, [n.id, r?.id || null]);
  return avisar(n, [`✅ *${n.nombre}* contestó tu hola y ya le llegaron sus ${n.mes_pub.listas} publicaciones.`, `Dijo: ${m.texto}`, 'Desde aquí le contestas tú por WhatsApp Business. Lo que escriba te llega también aquí.']);
}

/** Queda como los demás negocios a los que ya se les escribió: en Negocios pasa a Interesados y ya no se le manda un primer mensaje. */
async function anotar(n, destino, texto, r) {
  await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,'plantilla',$2,$3) ON CONFLICT DO NOTHING`, [n.id, texto, r?.id || null]);
  await pdb.q(`INSERT INTO prospeccion.envios AS v (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,'enviado',$3)
    ON CONFLICT (negocio_id, canal, paso) DO UPDATE SET estado=CASE WHEN v.estado='manual' THEN 'manual' ELSE 'enviado' END, destino=EXCLUDED.destino,
      detalle=CASE WHEN v.estado IN ('manual','enviado') THEN v.detalle || '{"hola":true}'::jsonb ELSE v.detalle || EXCLUDED.detalle END`,
  [n.id, destino, JSON.stringify({ hola: true, texto, ycloud_id: r?.id || null, enviado: new Date().toISOString() })]);
  await pdb.q(`UPDATE prospeccion.meses SET enviado_en=coalesce(enviado_en, now()), enviado_por=coalesce(enviado_por, 'hola') WHERE id=$1`, [n.mes_pub.id]);
  await pdb.actualizar(n.id, { wa_texto: texto, revision_estado: 'whatsapp_enviado', estado: 'contactado', ...(n.operadora ? {} : { operadora: (await import('./operadora.js')).CORREO_OPERADORA() }) });
  if (!n.prueba) import('./ghl_embudo.js').then((g) => g.sincronizarUno(n.id)).catch(() => {});
}
