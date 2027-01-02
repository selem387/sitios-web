// Lo que pasa después de saber qué negocio es (anuncio.js, 27-dic-2026): se le hacen sus páginas y sus publicaciones con las piezas de siempre, se
// revisan, y le llegan: la primera en cuanto está (anuncio_platica.js), luego las 30 y al final su página. Aquí no se genera nada nuevo; se decide
// qué sigue y, sobre todo, qué NO sale:
//   paginas    → operadora.regenerar (6 propuestas), cuando se acabó la espera de sus fotos (anuncio_material.js)
//   redes      → redes_enriquecer; si trajeron fotos, o él mandó más mientras tanto, las páginas se hacen otra vez con ellas. Sin Apify sigue
//                solo con lo de Google y lo que él mandó. Aquí mismo se encargan sus publicaciones, primero una (mes/generar.js, adelanto): ya no
//                esperan a que se revisen las páginas
//   revision   → revision_auto: capturas de cada propuesta, arreglar las que fallan, regenerar una vez. Si pasan menos de 4 se le avisa a Sebastián;
//                sus publicaciones siguen. Sin ninguna buena, al final lo ve una persona
//   calendario → mes/: 30 publicaciones, cada video mirado y oído. La que nombra algo que la foto no muestra o dice otra cosa se escribe otra
//                vez (hasta REPASOS). Si alguna se apartó porque no hubo forma (p.estado 'apartada'), sale con las que quedaron y se le dice el número real;
//                con menos de MINIMO_PUBLICACIONES, o si queda una mala entre las que se ven, lo ve una persona
// - Sebastián, 27-dic-2026: que salga sin validar, pero que nadie se quede sin comprar por la calidad. Los que pasan le llegan primero a él, con
//   "Mandárselo"; cuando vea que casi ninguno falla, enciende 'anuncio_solo' y salen sin esperarlo. Los que no pasan nunca salen solos.
// - Un café a la vez, con el tope de 1.75 dólares por calendario (anuncio_gasto.js). Se atienden todos los que lleguen, sin máximo por día (31-dic-2026): al
//   pasar de avisar_desde (anuncio_ajustes) Sebastián se entera, con lo que se lleva gastado.
// - A quien deja de contestar a media plática se le recuerda una sola vez, antes de sus 24 horas (recordar).
// - Todo queda en prospeccion.anuncios: un despliegue a media hechura sigue donde iba.
import * as pdb from './db.js';
import { medirTodo } from '../medidor.js';
import { trabada } from '../mes/voz.js';
import { cuenta, MIN_FOTOS } from '../mes/fotos_dueno.js';
import { encendido, interruptores } from './automaticos.js';
import { DOMINIOS } from './correos.js';
import { ajustes, alLlegar, aPersona, decirle, enOrden, leToca, migrarAnuncio, poner, RECORDATORIO, uno } from './anuncio.js';
import { abiertaDe, conBotones, conversando, darVisto, idDe, PRIMERAS, retomarRedes, seguro, TEXTOS, vueltaMuestra } from './anuncio_platica.js';
import { pasarFotos, suyasEn } from './anuncio_material.js';
import { dolares, seguirCon, topeDe } from './anuncio_gasto.js';

export const PUBLICACIONES = 30, MINIMO_PUBLICACIONES = 24, MINIMO_PAGINAS = 4, REPASOS = 2, FALLOS = 3;
/** Dólares que cuestan las 30 publicaciones de un negocio, con sus videos: Tinoc Café, 0.96 (27-dic-2026). La primera sola lleva además mirar sus fotos y escoger las
 * ideas del mes, que se pagan una vez: tres costaban 0.25 (31-dic-2026, ahora es una). Solo los mira el ensayo; a los demás los cuida su tope. */
const FALTA_PARA_LAS_30 = 0.9, FALTA_PARA_LAS_PRIMERAS = 0.2;
const leAlcanza = (a) => !a.ensayo || topeDe(a) >= (a.platica?.solo_primeras ? FALTA_PARA_LAS_PRIMERAS : FALTA_PARA_LAS_30);
const HORA = 3600e3, MERIDA_MS = 6 * HORA; // Mérida: UTC-6 todo el año

/* ---------------- Avisos a Sebastián ---------------- */

const conMas = (cel) => String(cel).replace(/^(\d{3})(\d{3})(\d{4})$/, '+52 $1 $2 $3');
const chatsSuyos = async () => { const R = await import('./reporte_diario.js'); return (await R.chatsDe(R.SEBASTIAN)).map(Number).sort((a, b) => a - b); };
/** A su Telegram (@revision_websites_bot). El ensayo solo lo deja en el registro. */
export async function avisarle(a, texto, botones = null) {
  if (a.ensayo) return console.log(`[ensayo anuncio] a Sebastián le llegaría: ${texto.replace(/\n+/g, ' / ')}${botones ? ` [${botones.flat().map((b) => b.text).join('] [')}]` : ''}`);
  try {
    const T = await import('./telegram_revision.js'), [chat] = T.revisionActivo() ? await chatsSuyos() : [];
    if (!chat) return console.log(`[anuncio] (sin Telegram) ${texto.replace(/\n+/g, ' / ').replace(/\+?\d[\d ()-]{7,}\d/g, '(número)').slice(0, 400)}`);
    return await T.tgRevision('sendMessage', { chat_id: chat, text: texto.slice(0, 3900), disable_web_page_preview: true, ...(botones ? { reply_markup: { inline_keyboard: botones } } : {}) });
  } catch (e) { console.error('[anuncio] aviso', a.id, e.message); return null; }
}
const nombreDe = (a, n) => n?.nombre || a.opciones?.[0]?.nombre || a.dicho || 'un negocio que todavía no dice su nombre';
const deNegocio = async (a) => (a.negocio_id ? pdb.porId(a.negocio_id) : null);
export const textoPersona = async (a, motivo) => [`Del anuncio, necesita a una persona: ${nombreDe(a, await deNegocio(a))}`, `Motivo: ${motivo.trim()}${/\n/.test(motivo) ? '' : '.'}`, `Su WhatsApp es ${conMas(a.cel)}. Escríbele desde ${a.desde ? `el WhatsApp al que escribió, el ${conMas(String(a.desde).slice(-10))}` : 'el WhatsApp de TimeWins al que escribió'}. El sistema ya no le contesta.`].join('\n\n');
export const textoEscribio = async (a, texto) => `Del anuncio, ${nombreDe(a, await deNegocio(a))} (${conMas(a.cel)}) escribió:\n${String(texto).slice(0, 1500)}`;

/* ---------------- Alta del negocio ---------------- */

/** La zona de un café de ensayo (2-ene-2027): nadie escribió, así que no va en la lista de Negocios con los de verdad. Se abre con sus ligas. */
const ENSAYO = 'ensayo';

/** Por qué un negocio que ya teníamos no puede seguir solo, o null. */
export async function yaLoTeniamos(n) {
  if (n.pago_estado === 'pagado' || n.pago_estado === 'baja') return 'ya es cliente';
  if (n.baja) return 'antes había pedido que no le escribiéramos, y ahora escribió por el anuncio';
  if (await uno(`SELECT 1 FROM prospeccion.envios WHERE negocio_id=$1 AND paso=0 AND canal <> 'revision' AND estado NOT IN ('error','sin_whatsapp') LIMIT 1`, [n.id])) return 'ya se le habían mandado sus propuestas';
  if (n.asignado_a) return `ya lo tiene asignado ${n.asignado_a.replace(/^cuenta:.*/, 'otro operador')}`;
  const t = await (await import('../mes/regenerar.js')).estadoTanda().catch(() => null);
  if ([...(t?.folios || []), ...(t?.cola || [])].includes(n.folio) && (await uno('SELECT 1 FROM prospeccion.meses WHERE negocio_id=$1 AND listo_en IS NULL', [n.id]))) return 'sus publicaciones están en la fila que está en pausa';
  return null;
}
/** Lo da de alta, o toma el que ya estaba con esa ficha de Google. Desde aquí nadie lo ve como un negocio al que hay que llamar. → fila del anuncio */
export async function darDeAlta(a, lugar) {
  await migrarAnuncio();
  const leer = () => uno('SELECT * FROM prospeccion.negocios WHERE place_id=$1', [lugar.place_id]);
  let n = await leer();
  if (n) {
    const no = await yaLoTeniamos(n);
    // Dos celulares del mismo negocio (31-dic-2026): si los dos siguieran, el segundo se quedaría con su número y lo que el primero escriba ya no lo contestaría nadie.
    const otro = no ? null : await uno(`SELECT 1 FROM prospeccion.anuncios WHERE negocio_id=$1 AND id<>$2 AND ensayo=$3 AND cel<>$4 AND estado IN ('preparando','revisar','aprobado','enviando')`, [n.id, a.id, a.ensayo, a.cel]);
    if (otro) { await aPersona(a, `sus publicaciones ya se le están haciendo desde otro celular a ${n.nombre}. Confirma con quién seguir`); return uno('SELECT * FROM prospeccion.anuncios WHERE id=$1', [a.id]); }
    if (no) { a = await poner(a.id, { negocio_id: n.id }); await aPersona(a, no); return uno('SELECT * FROM prospeccion.anuncios WHERE id=$1', [a.id]); }
    seguirCon(n.id);
    await pdb.q(`UPDATE prospeccion.negocios SET anuncio_en=coalesce(anuncio_en, now()), celular=coalesce($2, celular), zona=CASE WHEN zona='ensayo' AND NOT $3 THEN 'anuncio' ELSE zona END WHERE id=$1`, [n.id, a.ensayo ? null : a.cel, Boolean(a.ensayo)]); // el café de un ensayo que un día escribe de verdad ya va con los demás
    console.log(`[anuncio] ${a.id} ya estaba en la base: ${n.folio} ${n.nombre}`);
  } else {
    const { folioNuevo } = await import('./negocios_chat.js');
    for (let k = 0; k < 5 && !n; k++) {
      await pdb.q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, tipo, direccion, telefono, celular, maps_url, rating, resenas, estado, anuncio_en)
        VALUES ($1,$2,$3,$12,$4,$5,$6,$7,$8,$9,$10,$11,'nuevo',now()) ON CONFLICT DO NOTHING`, [lugar.place_id, folioNuevo(), a.giro || 'cafeteria', lugar.nombre, lugar.tipo, lugar.direccion, lugar.telefono, a.ensayo ? null : a.cel, lugar.maps_url, lugar.rating, lugar.resenas || 0, a.ensayo ? ENSAYO : 'anuncio']);
      n = await leer();
    }
    if (!n) throw new Error('no se pudo dar de alta');
    console.log(`[anuncio] ${a.id} alta: ${n.folio} ${n.nombre}`);
  }
  const wa = String(a.desde || '').replace(/\D/g, '');
  if (!a.ensayo && wa.length > 9) await pdb.q('UPDATE prospeccion.negocios SET anuncio_wa=$2 WHERE id=$1', [n.id, wa]);
  return poner(a.id, { negocio_id: n.id });
}

/* ---------------- Los pasos ---------------- */

// En orden: la búsqueda de sus redes, un mensaje suyo y un paso pueden terminar a la vez, y cada uno anota lo suyo.
const sumando = new Map();
export const sumar = (id, g) => { const va = (sumando.get(id) || Promise.resolve()).catch(() => {}).then(() => anotarGasto(id, g)); sumando.set(id, va); return va.finally(() => { if (sumando.get(id) === va) sumando.delete(id); }); };
const anotarGasto = async (id, g) => { const f = await uno('SELECT gasto FROM prospeccion.anuncios WHERE id=$1', [id]), t = structuredClone(f?.gasto || {}); t.ia ||= {}; t.otros = (t.otros || 0) + (g.otros || 0);
  for (const [m, x] of Object.entries(g.ia || {})) { const y = t.ia[m] ||= { veces: 0, entra: 0, sale: 0 }; y.veces += x.veces; y.entra += x.entra; y.sale += x.sale; }
  await poner(id, { gasto: t }); };
/** Pasa al siguiente y anota cuánto tardó este. */
const sigue = (a, paso, mas = {}) => { const ahora = Date.now(), desde = a.tiempos?.desde || +new Date(a.empezo_en || a.creado); return poner(a.id, { paso, fallos: 0, tiempos: { ...a.tiempos, [a.paso]: Math.round((ahora - desde) / 1000), desde: ahora }, ...mas }, { desde: 'preparando' }); };

const PASOS = {
  async paginas(a, n, D) {
    if (!n.token || !(n.opciones || []).length) n = await D.regenerar(n.id);
    if (!n?.token) throw new Error('no salieron sus páginas');
    return sigue(a, 'redes');
  },
  async redes(a, n, D) {
    if (!['listo', 'sin_redes', 'no_coincide', 'sin_datos'].includes(n.redes_estado)) { const r = await D.redes(n); console.log(`[anuncio] ${n.folio} sus redes: ${r.estado}`); n = await pdb.porId(n.id); }
    const nuevas = await pasarFotos(n);
    if (nuevas) console.log(`[anuncio] ${n.folio} mandó ${nuevas} fotos mientras se hacían sus páginas: se hacen otra vez con ellas`);
    if (nuevas || D.pideRegenerar(n)) await D.regenerar(n.id);
    // Su primera publicación se empieza ya, mientras se revisan sus páginas: está esperando en WhatsApp.
    if (leAlcanza({ ...a, gasto: (await uno('SELECT gasto FROM prospeccion.anuncios WHERE id=$1', [a.id])).gasto })) { const f = await pdb.porId(n.id); await pasarFotos(f); await D.encargar(f, { adelanto: PRIMERAS }); }
    return sigue(a, 'revision');
  },
  async revision(a, n, D) {
    const { inicial, final, metodo } = await D.revisar(n, { regenerar: !(a.ensayo && (a.platica?.solo_primeras || dolares(a.gasto || {}) > 0.5)) }); // un ensayo no gasta en hacerlas otra vez
    const paginas = { al_inicio: inicial.buenas, buenas: final.buenas, total: final.total, metodo, motivos: (final.motivos || []).slice(0, 6) };
    console.log(`[anuncio] ${n.folio} revisión de sus páginas: pasan ${final.buenas} de ${final.total} (${metodo})${paginas.motivos.length ? ` · ${paginas.motivos.map((m) => String(m).slice(0, 260)).join(' | ')}` : ''}`);
    if (final.veredicto !== 'aprobada' || final.buenas < MINIMO_PAGINAS) {
      await avisarle(a, `Del anuncio, ${n.nombre}: pasaron ${final.buenas} de sus ${final.total} páginas. Sus publicaciones siguen${final.buenas ? ' y solo verá las que pasaron' : '; si ninguna pasa, al terminar te toca a ti'}. ${paginas.motivos.slice(0, 2).join('; ')}`.slice(0, 700));
    }
    const f = await pdb.porId(n.id), { ocultas } = await import('./rutas.js');
    await pdb.actualizar(n.id, { ocultas: [...new Set([...ocultas(f), ...(final.ocultar || [])])].sort((x, y) => x - y) });
    return sigue(a, 'calendario', { revision: { ...a.revision, paginas } });
  },
  async calendario(a, n, D) {
    const m = await uno('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [n.id]);
    // Un ensayo no empieza las publicaciones si no le van a alcanzar: quedarían a medias y ya pagadas. Aquí ya está sumado lo que costó su revisión.
    if (!m && !leAlcanza(a)) return aPersona(a, `sus páginas pasaron (${a.revision?.paginas?.buenas} de ${a.revision?.paginas?.total}), pero al ensayo le quedan ${topeDe(a).toFixed(2)} USD y las 30 publicaciones cuestan cerca de ${a.platica?.solo_primeras ? FALTA_PARA_LAS_PRIMERAS : FALTA_PARA_LAS_30}`);
    if (!m) { await pasarFotos(n); await D.encargar(n, { adelanto: PRIMERAS }); return a; }
    if (m.por_revisar && !m.listo_en) { await D.encargar(n); return a; }
    // Lo atiende una persona, o ya no se le enseñan sueltas: nadie más las soltaría y se quedaría en una (31-dic-2026).
    if (m.adelanto?.listo_en && !m.adelanto.suelto_en && !a.platica?.solo_primeras && (a.platica?.humano || a.platica?.muestra?.fin)) { await (await import('../mes/generar.js')).soltar(m.id); return a; }
    if (m.detenido) return a; // tres seguidas fallaron por lo mismo: ya se le avisó a Sebastián (avisarProblemas) y espera a que alguien la reanude
    // Pidió un cambio justo al terminar: primero se pone en las que quedaron sin él.
    if (m.estado === 'listo' && m.cambios?.length && await (await import('../mes/generar.js')).alCorriente(m.id)) return a;
    if (m.estado !== 'listo') {
      const g = dolares(m.gasto), tope = topeDe(a);
      // Ya las tenía completas y lo que pidió no alcanzó en todas: se queda con las de antes en las que faltaron, y sigue.
      const { conservar, haciendose } = await import('../mes/generar.js');
      if (g > tope && haciendose().includes(m.id)) return a; // termina los que tiene a medias y en la siguiente vuelta se ve
      if (g > tope && m.listo_en && await conservar(m)) { await pdb.q(`UPDATE prospeccion.meses SET publicaciones=(SELECT jsonb_agg(p - 'aviso') FROM jsonb_array_elements(publicaciones) p) WHERE id=$1`, [m.id]); await avisarle(a, `Del anuncio, ${n.nombre}: lo que pidió no alcanzó a entrar en todas con su presupuesto. Las que faltaron se quedaron como estaban.`); return a; }
      if (g > tope) return aPersona(a, `sus publicaciones pasaron del tope: llevan ${g.toFixed(2)} dólares de ${+tope.toFixed(2)}`);
      if (m.estado === 'error' && (Number(m.intentos) >= 6 || /^solo (?:tiene|salieron)/.test(m.error || ''))) return aPersona(a, `sus publicaciones no se pudieron terminar: ${m.error || 'hay que revisarlas'}`);
      return a; // las hace mes/index.js, un negocio a la vez
    }
    const r = revisarPublicaciones(m.publicaciones);
    console.log(`[anuncio] ${n.folio} revisión de sus publicaciones: pasan ${r.buenas} de ${PUBLICACIONES}${r.malas.length ? ` · ${r.malas.map((p) => `${p.n}: ${p.porque}`).join(' | ').slice(0, 600)}` : ''}${r.dudas ? ` · ${r.dudas} sin mirar u oír` : ''}`);
    const apartadas = r.apartadas || [], publicaciones = { buenas: r.buenas, dudas: r.dudas, repasos: a.repasos, motivos: [...r.malas, ...apartadas].map((p) => p.porque).slice(0, 6), ...(apartadas.length ? { apartadas: apartadas.map((p) => p.n) } : {}) };
    if (r.buenas < PUBLICACIONES) {
      // Las que no pasaron se escriben otra vez. Una apartada también, una sola vez y si alcanza: se le prometieron 30.
      const otraVez = a.repasos ? [] : apartadas.slice(0, Math.max(0, Math.floor((topeDe(a) - dolares(m.gasto) - r.malas.length * REPASAR) / REPASAR))), van = [...r.malas, ...otraVez];
      if (van.length && a.repasos < REPASOS) { await repasar(m, van); return poner(a.id, { repasos: a.repasos + 1 }, { desde: 'preparando' }); }
      // Con una mala entre las que se ven, o con pocas, lo ve una persona. Si solo faltan las apartadas sale con las que hay, y con su número real.
      if (r.malas.length || r.buenas < MINIMO_PUBLICACIONES) { await poner(a.id, { revision: { ...a.revision, publicaciones } }); return aPersona(a, `${r.buenas} de sus ${PUBLICACIONES} publicaciones pasaron la revisión. ${publicaciones.motivos.slice(0, 2).join('; ')}`.slice(0, 600)); }
      await avisarle(a, `Del anuncio, ${n.nombre}: quedaron ${r.buenas} de sus ${PUBLICACIONES} publicaciones. ${apartadas.length ? `Faltan ${apartadas.map((p) => `la ${p.n} (${p.porque})`).join(', ')}` : m.error || 'No salieron todas'}. Se le mandan esas, se le dice el número real y que las que faltan las ve una persona del equipo.`.slice(0, 900));
    }
    if (!a.revision?.paginas?.buenas) return aPersona(a, `sus ${r.buenas} publicaciones están listas, pero ninguna de sus páginas pasó la revisión. ${(a.revision?.paginas?.motivos || []).slice(0, 2).join('; ')}`.slice(0, 600));
    return terminado(await sigue(a, 'listo', { revision: { ...a.revision, publicaciones } }), D);
  },
};

/** Lo que cuesta escribir y hacer otra vez una. */
const REPASAR = 0.05;
/** Por qué se apartó una publicación o se detuvo su mes (mes/generar.js), para Sebastián. */
export const CAUSAS = { foto: 'la foto no muestra lo que dice', letras: 'las letras no se leen bien', voz: 'la voz no dice bien su texto', cara: 'las letras tapan una cara', gancho: 'el principio no llama la atención', cierre: 'el cierre no pide nada claro', objetivo: 'no cumple lo que buscaba', guion: 'no salió un buen guion', otro: 'no pasó la revisión' };
const porCausa = (x) => `${CAUSAS[x?.causa] || CAUSAS.otro}${x?.detalle ? `: ${String(x.detalle).replace(/\s+/g, ' ').trim().slice(0, 200)}` : ''}`;
/** Lo que dijo el revisor de cada video (mes/generar.js). La forma ("letras cortadas") no cuenta: casi siempre son los subtítulos. Una apartada va por su lado: no
 * es buena ni se le enseña a nadie. → { buenas, malas, dudas, apartadas? } */
export function revisarPublicaciones(pubs = []) {
  // "la voz …": agotó sus intentos y se quedó con un video cuya voz no dice su texto, dice mal la hora o se traba.
  const falla = (p) => (p.estado !== 'lista' || !p.video ? p.motivo || 'no salió su video' : /^fíjate: /.test(p.aviso || '') ? p.aviso.slice(8) : /\bla voz (?:dice|se traba)/.test(p.aviso || '') ? p.aviso : trabada(p, p.oido) ? `la voz se traba en "${trabada(p, p.oido)}"` : null);
  // La que ya tiene otra en su lugar (repuesta) no falta.
  const fuera = pubs.filter((p) => p.estado === 'apartada').length, apartadas = pubs.filter((p) => p.estado === 'apartada' && !p.repuesta).map((p) => ({ n: p.n, porque: porCausa(p.apartada) }));
  const malas = pubs.filter((p) => p.estado !== 'apartada').map((p) => ({ n: p.n, porque: falla(p) })).filter((x) => x.porque).map((x) => ({ ...x, porque: String(x.porque).slice(0, 200) }));
  const dudas = pubs.filter((p) => p.estado === 'lista' && (/^no se pudo mirar/.test(p.aviso || '') || !p.oido)).length;
  return { buenas: Math.min(PUBLICACIONES, pubs.length - malas.length - fuera), malas, dudas, ...(apartadas.length ? { apartadas } : {}) };
}
/** Las que no pasaron se escriben otra vez, con otro tema y otro video. Las demás no se tocan. */
export async function repasar(m, malas, mas = {}) {
  const van = new Map(malas.map((x) => [x.n, x.porque]));
  for (const p of m.publicaciones) {
    if (!van.has(p.n)) continue;
    // La de antes sí había pasado y solo no salió la que lleva su cambio: se guarda, para que no la pierda si esta tampoco sale o se acaba el presupuesto (31-dic-2026).
    const buena = /quedó el de antes/.test(p.aviso || '') && p.video ? { ...structuredClone(p), aviso: null } : null;
    for (const k of ['video', 'imagen', 'oido', 'aviso', 'anterior', 'portada', 'pantallas', 'motivo', 'ultimo', 'espera', 'revisor', 'apartada', 'fijo', 'retoca', 'retocada', 'corrige', 'en_revision', 'va', 'no_bajo', 'tomas', 'letra', 'caja', 'vista', 'vista_no', 'hecha_en']) delete p[k];
    Object.assign(p, { estado: 'reescribir', intentos: 0, sin: [], version: (p.version || 0) + 1, nota: `La anterior no pasó la revisión: ${van.get(p.n)}. Escribe otra, de otro tema, que solo nombre lo que se ve en sus fotos.`, ...(buena ? { anterior: buena } : {}), ...mas });
  }
  await pdb.q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='videos', intentos=0, error=NULL WHERE id=$1 AND estado='listo'`, [m.id, JSON.stringify(m.publicaciones)]);
}

/* ---------------- Terminó: ¿sale? ---------------- */

const boton = (text, que, id) => ({ text, callback_data: `anu:${que}:${id}` });
export async function costoDe(a) {
  const m = a.negocio_id && await uno('SELECT gasto FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [a.negocio_id]);
  const paginas = dolares((await uno('SELECT gasto FROM prospeccion.anuncios WHERE id=$1', [a.id]))?.gasto), publicaciones = dolares(m?.gasto);
  return { paginas, publicaciones, total: paginas + publicaciones };
}
async function terminado(a, D) {
  if (!a) return null;
  const n = await pdb.porId(a.negocio_id), c = await costoDe(a), minutos = Math.round((Date.now() - new Date(a.empezo_en || a.creado)) / 60000), dudas = a.revision?.publicaciones?.dudas || 0;
  console.log(`[anuncio] ${n.folio} ${n.nombre} terminado en ${minutos} min, ${c.total.toFixed(2)} USD (páginas y revisión ${c.paginas.toFixed(2)}, publicaciones ${c.publicaciones.toFixed(2)})`);
  const suyas = await suyasEn(n, await uno(`SELECT fotos, publicaciones FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1`, [n.id])).catch((e) => { console.error('[anuncio] sus fotos', n.folio, e.message); return null; });
  if (suyas) console.log(`[anuncio] ${n.folio} mandó ${suyas.mando} fotos: sirvieron ${suyas.sirven} y salen en ${suyas.salen} de sus publicaciones`);
  a = await poner(a.id, { estado: 'revisar' }, { desde: 'preparando' });
  if (!a) return null;
  // Solo sin él lo que se pudo revisar entero.
  if (!a.ensayo && !dudas && !a.platica?.humano && await D.encendido('anuncio_solo')) return aprobar(a.id, 'solo');
  const { urlDe } = await import('../mes/venta.js'), m = await uno('SELECT calendario FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [n.id]);
  const van = await uno(`SELECT count(*) FILTER (WHERE decidio='sebastian')::int AS si, count(*) FILTER (WHERE motivo='dijiste que no se le mandara')::int AS no FROM prospeccion.anuncios WHERE NOT ensayo`);
  await avisarle(a, [`Listo para mandar, del anuncio: ${n.nombre}`, `Pasaron la revisión ${a.revision.paginas.buenas} de sus ${a.revision.paginas.total} páginas y ${a.revision.publicaciones.buenas < PUBLICACIONES ? `${a.revision.publicaciones.buenas} de las ${PUBLICACIONES}` : `las ${PUBLICACIONES}`} publicaciones.${dudas ? ` Ojo: ${dudas} videos no se pudieron revisar bien; míralos.` : ''}`,
    `Sus páginas:\nhttps://${DOMINIOS()[0]}/p/${n.folio}?eq=1`, `Sus publicaciones:\n${urlDe(m.calendario)}?eq=1`, ...(suyas ? [`Mandó ${suyas.mando} ${suyas.mando === 1 ? 'foto' : 'fotos'}: sirvieron ${suyas.sirven} y salen en ${suyas.salen} de sus publicaciones.`] : []), `Tardó ${minutos} minutos y costó ${c.total.toFixed(2)} dólares.`,
    `Con "Mandárselo" le llega su liga por WhatsApp.${van.si + van.no ? ` Llevas ${van.si + van.no} revisados: ${van.si} mandados y ${van.no} no.` : ''}`].join('\n\n'), [[boton('Mandárselo', 'm', a.id), boton('No mandarlo', 'n', a.id)]]);
  return a.ensayo ? aprobar(a.id, 'ensayo') : a; // el ensayo sigue como si él hubiera dicho que sí, hasta un paso antes de mandar
}

/** Se le puede enseñar: queda como si el equipo hubiera aprobado sus páginas y sus publicaciones, y con el recorrido de una sola liga: primero sus
 * publicaciones y después su página, justo antes del dominio y los planes (30-dic-2026, Sebastián). */
export async function aprobar(id, por) {
  const a = await poner(id, { estado: 'aprobado', decidio: por }, { desde: 'revisar' });
  if (!a) return null;
  const n = await pdb.porId(a.negocio_id), quien = por === 'solo' ? 'revisión automática (anuncio)' : por, R = await import('./recorrido.js');
  await pdb.actualizar(n.id, { propuestas_aprobadas_en: new Date(), propuestas_aprobadas_por: quien });
  await pdb.q(`UPDATE prospeccion.meses SET revisado_en=coalesce(revisado_en, now()), revisado_por=coalesce(revisado_por, $2) WHERE id=(SELECT id FROM prospeccion.meses WHERE negocio_id=$1 AND estado='listo' ORDER BY mes DESC LIMIT 1)`, [n.id, quien]);
  if (!R.enRecorrido(n)) await R.anotar(n, { pedido_en: new Date().toISOString(), pedido_por: 'anuncio', primero: 'publicaciones', eligio_en: null, pubs_en: null, dominio_en: null, dominio_despues: null });
  if (process.env.NODE_ENV !== 'test') R.opcionesDominio(n).catch((e) => console.error('[anuncio] dominios', n.folio, e.message));
  return a;
}

/**
 * Su mensaje con las 30. La liga abre sus publicaciones, y de ahí sigue a su página, su dominio y su plan (recorrido.js); el botón le manda su página. Con pocas fotos (menos de MIN_FOTOS, el
 * mismo corte que "Agregar fotos" en su calendario) le dice con cuántas se hizo. Sebastián, 27-dic-2026, por voz: "cuando le dices como que
 * te armamos estas páginas, y las fotos son insuficientes, decirle que armamos estas páginas con solamente las X cantidad de fotos que
 * tienes (…) si nos das más fotos y de mejor calidad, podemos armarte algo mucho mejor". Aprobó este texto ese día.
 * hay: cuántas quedaron. Si alguna se apartó, se le dice el número real (31-dic-2026).
 * fotos: lo que da cuenta() de mes/fotos_dueno.js, o null si no se sabe; entonces no se le dice ningún número.
 */
export const textoListo = (liga, fotos = null, hay = PUBLICACIONES) => `${hay < PUBLICACIONES ? `Ya están ${hay} de tus ${PUBLICACIONES} publicaciones. ${PUBLICACIONES - hay === 1 ? 'La que falta la' : 'Las que faltan las'} ve una persona del equipo. Aquí ves las que ya están` : `Ya están tus ${PUBLICACIONES} publicaciones. Aquí las ves todas`}:\n${liga}\n\n${fotos?.usadas && fotos.hay < MIN_FOTOS ? `Las hicimos con solo ${fotos.usadas} ${fotos.usadas === 1 ? 'foto tuya' : 'fotos tuyas'}. Si nos mandas más y de mejor calidad, podemos armarte algo mucho mejor.\n\n` : ''}Cuando las veas, toca el botón y te enseño tu página web.`;
export const BOTON_PAGINA = 'Ver mi página web';
/** ¿Se manda ahora? De 8 a 21 h de Mérida, salvo que esperar a la mañana pase de las 24 horas en que WhatsApp deja escribirle. → 'ya' | 'espera' | 'tarde' */
export function momento(a, ahora = new Date()) {
  const fin = +new Date(a.ultimo_entrante || a.creado) + 24 * HORA - 20 * 60000, h = new Date(+ahora - MERIDA_MS).getUTCHours();
  if (+ahora >= fin) return 'tarde';
  if (h >= 8 && h < 21) return 'ya';
  const l = new Date(+ahora - MERIDA_MS); if (h >= 21) l.setUTCDate(l.getUTCDate() + 1); l.setUTCHours(8, 0, 0, 0);
  return +l + MERIDA_MS < fin ? 'espera' : 'ya';
}
/** El mensaje de este café, con lo que tiene ahora y su liga propia. → { texto, codigo } */
export async function mensajeListo(n, canal) {
  const L = await import('./ligas.js');
  const m = await uno(`SELECT fotos, publicaciones FROM prospeccion.meses WHERE negocio_id=$1 AND estado='listo' ORDER BY mes DESC LIMIT 1`, [n.id]), fotos = cuenta(m), hay = (m?.publicaciones || []).filter((p) => p.estado === 'lista' || p.anterior).length;
  return L.conLigaUnica(n, { texto: textoListo(`https://${DOMINIOS()[0]}/p/${n.folio}`, fotos, hay || PUBLICACIONES) }, { canal });
}
export async function mandarla(a, D, ahora = new Date()) {
  const cuando = a.ensayo ? 'ya' : momento(a, ahora);
  if (cuando === 'espera') return a;
  const n = await pdb.porId(a.negocio_id), { texto, codigo } = await mensajeListo(n, a.ensayo ? 'prueba' : 'whatsapp');
  if (cuando === 'tarde') return aPersona(a, `ya está listo, pero pasaron 24 horas desde que escribió y WhatsApp no deja que el sistema le escriba. Mándale esto tú:\n\n${texto}\n\n`);
  // Se aparta antes: dos vueltas no mandan dos. Lo que se le estuviera preguntando de las primeras ya no espera respuesta.
  if (!(await poner(a.id, { estado: 'enviando', platica: { ...a.platica, muestra: { ...a.platica?.muestra, fin: true } } }, { desde: 'aprobado' }))) return null;
  if (a.ensayo) { console.log(`[ensayo anuncio] al negocio le llegaría: ${texto.replace(/\n+/g, ' / ')}`); return poner(a.id, { estado: 'ensayado', enviado_en: new Date() }); }
  let r;
  try { r = await decirle(a, conBotones(texto, [{ id: idDe(a, 'pagina'), title: BOTON_PAGINA }]), D.mandar); } catch (e) {
    console.error('[anuncio] envío', a.id, e.message);
    return aPersona(a, /^YCloud \S+ 4\d\d/.test(e.message) ? `WhatsApp no aceptó el mensaje con su liga. Mándaselo tú:\n\n${texto}\n\n` : `no se sabe si le llegó su liga. Revisa la conversación y, si no está, mándale esto:\n\n${texto}\n\n`);
  }
  await yaSalio(a, n, { texto, codigo, externo: r?.id || null });
  return avisarle(a, `Ya le llegó su liga a ${n.nombre}. Lo que conteste lo atiende Ari, y te llega aquí.`);
}
/** Queda como los demás a los que ya se les escribió: lo que conteste lo atiende el embudo de siempre (whatsapp.js). */
export async function yaSalio(a, n, { texto, codigo = null, externo = null, aMano = false }) {
  await poner(a.id, { estado: 'enviado', enviado_en: new Date() });
  await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,'plantilla',$2,$3) ON CONFLICT DO NOTHING`, [n.id, texto, externo]);
  await pdb.q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,$3,$4) ON CONFLICT (negocio_id, canal, paso) DO UPDATE SET destino=EXCLUDED.destino, estado=EXCLUDED.estado, detalle=EXCLUDED.detalle`,
    [n.id, `52${a.cel}`, aMano ? 'manual' : 'enviado', JSON.stringify({ anuncio: true, ...(a.desde ? { desde: a.desde } : {}), texto, codigo, ycloud_id: externo, enviado: new Date().toISOString() })]);
  await pdb.q(`UPDATE prospeccion.meses SET enviado_en=coalesce(enviado_en, now()), enviado_por=coalesce(enviado_por, 'anuncio') WHERE negocio_id=$1 AND estado='listo'`, [n.id]);
  await pdb.actualizar(n.id, { wa_texto: texto, revision_estado: 'whatsapp_enviado', estado: 'contactado', ultimo_entrante: a.ultimo_entrante });
  console.log(`[anuncio] ${n.folio} ${n.nombre}: le llegó su liga${aMano ? ' (a mano)' : ''}`);
}

/* ---------------- Botones de Telegram ---------------- */

export async function atenderBotonAnuncio(cq, { mandar = null } = {}) {
  const chat = Number(cq.message?.chat?.id), m = /^anu:([mnpqr]):(\d+)(?::(\d+))?$/.exec(String(cq.data || ''));
  if (!m || !chat || Number(cq.from?.id) !== chat || !(await chatsSuyos()).includes(chat)) return null;
  await migrarAnuncio();
  const T = await import('./telegram_revision.js'), decir = (text) => T.tgRevision('sendMessage', { chat_id: chat, text }), id = Number(m[2]);
  await T.tgRevision('editMessageReplyMarkup', { chat_id: chat, message_id: Number(cq.message.message_id), reply_markup: { inline_keyboard: [] } }).catch(() => {});
  const f = await uno('SELECT * FROM prospeccion.anuncios WHERE id=$1', [id]), n = f && await deNegocio(f);
  // Lo detenido: ya se arregló lo que lo detuvo, sigue donde iba (mes/generar.js, reanudar).
  if (m[1] === 'r') {
    const mes = f?.negocio_id && await uno('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [f.negocio_id]), { reanudar } = await import('../mes/generar.js');
    if (!mes?.detenido || !reanudar) return decir('Esas publicaciones ya no están detenidas.');
    try { await reanudar(mes.id); } catch (e) { console.error('[anuncio] reanudar', id, e.message); return T.tgRevision('sendMessage', { chat_id: chat, text: `Todavía no se pueden reanudar: ${e.message.slice(0, 200)}.`, reply_markup: { inline_keyboard: [[boton('Que sigan', 'r', id)]] } }); }
    return decir(`Va. Siguen las publicaciones de ${nombreDe(f, n)}. Si vuelven a fallar tres seguidas por lo mismo, se detienen otra vez y te aviso.`);
  }
  // Las primeras publicaciones: si se le pueden enseñar o si espera a que estén las 30.
  if (f && /[pq]/.test(m[1])) {
    if (!ENSENA.includes(f.estado) || f.platica?.muestra?.fin) return decir('Ese ya no está esperando tu respuesta.');
    await enOrden(f.cel, async () => {
      const g = await uno('SELECT * FROM prospeccion.anuncios WHERE id=$1', [id]);
      if (await darVisto(g, m[1] === 'p', Number(m[3]) || Infinity) && (g.ensayo || await leToca(g.cel))) await (await deMuestra(g)).di(TEXTOS.esperar);
    });
    return decir(m[1] === 'p' ? `Va. A ${nombreDe(f, n)} le llegan de una en una por WhatsApp, y te aviso si pide algo que haya que hacer a mano.` : `Va, no se le mandan. A ${nombreDe(f, n)} le llegan las 30 cuando estén.`);
  }
  if (!f || f.estado !== 'revisar') return decir(f?.estado === 'enviado' ? `A ${n.nombre} ya se le mandó.` : 'Ese ya no está esperando tu respuesta.');
  if (m[1] === 'n') { await poner(id, { estado: 'persona', motivo: 'dijiste que no se le mandara' }, { desde: 'revisar' }); return decir(`No se le mandó nada a ${n.nombre}. Lo que escriba te sigue llegando aquí. Su WhatsApp es ${conMas(f.cel)}.`); }
  if (!(await leToca(f.cel))) { return decir('El embudo del anuncio está apagado: no se mandó nada.'); }
  return enOrden(f.cel, async () => {
    const a = await aprobar(id, 'sebastian');
    if (!a) return null;
    if (conversando(a)) return decir(`Va. ${n.nombre} está contestando algo de una publicación; le llegan en cuanto termine.`);
    if (momento(a) === 'espera') return decir(`Va. A ${n.nombre} le llega a las 8 de la mañana de Mérida.`);
    return mandarla(a, await piezas(mandar ? { mandar } : {}));
  });
}

/* ---------------- Sus primeras publicaciones, de una en una (anuncio_platica.js) ---------------- */

/** Mientras está en uno de estos, se le pueden enseñar y puede pedir cambios. */
const ENSENA = ['preparando', 'revisar', 'aprobado'];
const alRegistro = (a) => async (_, x) => { console.log(`[ensayo anuncio] ${a.id} el sistema: ${typeof x === 'string' ? x.replace(/\n+/g, ' / ') : `${x.texto.replace(/\n+/g, ' / ')} [${x.botones.join('] [')}]${x.interactivo.header?.video ? ` (video ${x.interactivo.header.video.link})` : ''}`}`); return { id: null }; };
/** Si escribió hace menos de dos horas está ahí: se le contesta a la hora que sea. */
const cuandoMuestra = (a, ahora) => (a.ensayo || +ahora - new Date(a.ultimo_entrante || 0) < 2 * HORA ? 'ya' : momento(a, ahora));
/** Para lo que él no está esperando ("Ya tienes 6 de 30"): solo de 8 a 21 h de Mérida, o a otra hora si escribió hace menos de dos, y con las 24 horas de WhatsApp abiertas. */
const deDia = (a, ahora) => { const va = +ahora - new Date(a.ultimo_entrante || a.creado), h = new Date(+ahora - MERIDA_MS).getUTCHours(); return Boolean(a.ensayo) || va < 2 * HORA || (h >= 8 && h < 21 && va < 24 * HORA - 20 * 60000); };
/** Lo que necesita anuncio_platica.js para enseñarle publicaciones a este negocio. */
export async function deMuestra(a, { mandar = null, avisar = null, D = null } = {}) {
  D ||= await piezas(mandar ? { mandar } : {});
  const da = a.ensayo && !mandar ? alRegistro(a) : mandar || D.mandar, avisa = async (t) => (avisar || avisarle)(a, `Del anuncio, ${nombreDe(a, await deNegocio(a))} (${conMas(a.cel)}) ${t}`);
  return { di: seguro(a, (x) => decirle(a, x, da), avisa), sale: (x) => decirle(a, x, da), avisa, escribio: async (t) => (avisar || avisarle)(a, await textoEscribio(a, t)), persona: (motivo) => aPersona(a, motivo, { mandar: da, avisar, decir: true }),
    solo: Boolean(a.ensayo || await D.encendido('anuncio_solo')), malasDe: (mes) => revisarPublicaciones((mes?.publicaciones || []).filter((p) => p.estado === 'lista')).malas, tope: topeDe(a), gasto: (mes) => dolares(mes?.gasto), cuando: cuandoMuestra, deDia, quedarse: Boolean(a.platica?.solo_primeras),
    // Pidió un cambio cuando ya estaban las 30: vuelven a hacerse, y otra vez se revisan antes de mandárselas.
    alCambiar: async () => { if (['revisar', 'aprobado'].includes((await uno('SELECT estado FROM prospeccion.anuncios WHERE id=$1', [a.id]))?.estado)) await poner(a.id, { estado: 'preparando', paso: 'calendario' }); },
    pedirVisto: async (_, pubs) => { const s = a.platica?.muestra, pidio = s?.cambios ? (await uno('SELECT cambios FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [a.negocio_id]))?.cambios?.at(-1)?.pide : null;
      return (avisar || avisarle)(a, [`Del anuncio, ${nombreDe(a, await deNegocio(a))}: ${pubs.length === 1 ? 'una publicación lista' : `${pubs.length} publicaciones listas`} para enseñársela${pubs.length === 1 ? '' : 's'} por WhatsApp.${pidio ? ` Pidió: ${pidio}.` : ''}`, ...pubs.map((p) => `${p.tema}\n${p.video}`), 'Si no contestas, espera a que estén las 30.'].join('\n\n'), [[boton(pubs.length === 1 ? 'Mandársela' : 'Mandárselas', 'p', `${a.id}:${s?.pedidas?.length || 0}`), boton('No mandar', 'q', a.id)]]); } };
}
let ensenando = false;
/** Cada 20 segundos, aparte de la vuelta de cada minuto: esa se queda un rato en las páginas y aquí hay alguien esperando. */
export async function pasadaMuestra({ deps = {}, ahora = new Date() } = {}) {
  if (ensenando) return { ocupado: true };
  ensenando = true;
  const hechos = [];
  try {
    await migrarAnuncio(); await (await import('../mes/generar.js')).migrar();
    const D = await piezas(deps), prendido = await D.encendido('anuncio');
    const { pruebas } = await ajustes();
    await avisarProblemas({ prendido, pruebas }).catch((e) => console.error('[anuncio] avisar lo detenido', e.message));
    const l = (await pdb.q(`SELECT a.id, a.cel, a.ensayo FROM prospeccion.anuncios a WHERE (a.ensayo OR $1::boolean OR a.cel = ANY($3)) AND a.estado = ANY($2) AND a.negocio_id IS NOT NULL AND a.platica->'muestra'->>'fin' IS NULL AND a.platica->>'humano' IS NULL ORDER BY a.id`, [prendido, ENSENA, pruebas])).rows;
    for (const x of l) try {
      await enOrden(x.cel, async () => {
        const a = await uno('SELECT * FROM prospeccion.anuncios WHERE id=$1 AND estado = ANY($2)', [x.id, ENSENA]);
        if (!a) return;
        const o = await deMuestra(a, { D, ...(a.ensayo ? {} : { mandar: D.mandar }) });
        if (a.estado === 'preparando' && !a.platica?.muestra && await retomarRedes(a, { di: o.sale, avisa: o.avisa, ...(deps.pedirRedes || {}) })) return;
        const h = await vueltaMuestra(a, o, ahora);
        if (h.length) hechos.push(`${a.id}: ${h.join(', ')}`);
      });
      if (x.ensayo) await contestaElEnsayo(x.id);
    } catch (e) { console.error('[anuncio] sus primeras', x.id, e.message); }
    hechos.push(...await recordar({ D, prendido, pruebas, ahora }).catch((e) => { console.error('[anuncio] recordatorio', e.message); return []; }));
    if (prendido || pruebas.length) await decirMuchos(ahora).catch((e) => console.error('[anuncio] cuántos van hoy', e.message));
    return { hechos };
  } finally { ensenando = false; }
}
/* ---------------- Lo apartado y lo detenido: que no se quede callado ---------------- */

/** Le dice a Sebastián qué publicaciones se apartaron y qué mes se detuvo, con la causa, una sola vez cada cosa. Al negocio no se le dice nada: si pregunta, que seguimos preparándolas. */
export async function avisarProblemas({ prendido = true, pruebas = [], avisar = avisarle } = {}) {
  const l = (await pdb.q(`SELECT a.*, m.publicaciones AS pubs, m.detenido AS alto FROM prospeccion.anuncios a JOIN LATERAL (SELECT x.publicaciones, to_jsonb(x)->'detenido' AS detenido FROM prospeccion.meses x WHERE x.negocio_id=a.negocio_id ORDER BY x.mes DESC LIMIT 1) m ON true
    WHERE (a.ensayo OR $1::boolean OR a.cel = ANY($3)) AND a.estado = ANY($2) AND (jsonb_typeof(m.detenido)='object' OR m.publicaciones @> '[{"estado":"apartada"}]') ORDER BY a.id`, [prendido, ENSENA, pruebas])).rows;
  // Se marca antes de decirlo; si Telegram falla se desmarca, para que no se pierda.
  const mia = async (a, k) => (await pdb.q(`UPDATE prospeccion.anuncios SET avisos = avisos || jsonb_build_object($2::text, now()) WHERE id=$1 AND NOT (avisos ? $2) RETURNING id`, [a.id, k])).rows.length > 0;
  const decir = async (a, ks, ...x) => { if (await avisar(a, ...x) === null) await pdb.q('UPDATE prospeccion.anuncios SET avisos = avisos - $2::text[] WHERE id=$1', [a.id, ks]); };
  for (const a of l) {
    const quien = `Del anuncio, ${nombreDe(a, await deNegocio(a))} (${conMas(a.cel)})`, van = [];
    for (const p of a.pubs.filter((x) => x.estado === 'apartada')) if (await mia(a, `apartada:${p.n}:${p.apartada?.en || p.version || 0}`)) van.push(p);
    if (van.length) await decir(a, van.map((p) => `apartada:${p.n}:${p.apartada?.en || p.version || 0}`), `${quien}: ${van.length === 1 ? 'se apartó una publicación que no salió' : `se apartaron ${van.length} publicaciones que no salieron`} bien después de varios intentos. Las demás siguen.\n\n${van.map((p) => `${p.n}. ${p.tema || 'sin tema'}: ${porCausa(p.apartada)}`).join('\n')}`);
    const d = a.alto, k = `detenido:${d?.en || (d?.dias || []).join('-')}`;
    if (d && await mia(a, k)) await decir(a, [k], `${quien}: se detuvieron sus publicaciones. Tres seguidas${d.dias?.length ? ` (${d.dias.join(', ')})` : ''} fallaron por lo mismo: ${porCausa(d)}.\n\nNo se hace ninguna más hasta que lo revises. Al negocio no se le dijo nada; si pregunta, se le contesta que seguimos preparándolas.`, [[boton('Que sigan', 'r', a.id)]]);
  }
}

/* ---------------- Un solo recordatorio a quien dejó de contestar ---------------- */

/** Entre 20 y 23 horas después de su último mensaje, de 8 a 21 h de Mérida. Si a esas horas es de noche, se adelanta a la última hora de envíos de antes. → { desde, hasta } */
export function cuandoRecordar(ultimo) {
  const u = +new Date(ultimo), de = u + 20 * HORA, a = u + 23 * HORA, dia = (t) => { const d = new Date(t - MERIDA_MS); d.setUTCHours(0, 0, 0, 0); return +d + MERIDA_MS; };
  for (const d of new Set([dia(de), dia(a)])) { const x = Math.max(de, d + 8 * HORA), y = Math.min(a, d + 21 * HORA); if (x < y) return { desde: x, hasta: y }; }
  const cierre = de >= dia(de) + 21 * HORA ? dia(de) + 21 * HORA : dia(de) - 3 * HORA; // las 21 h de ese día, o las del anterior
  return { desde: cierre - HORA, hasta: cierre };
}
/** ¿Lo que falta es SU respuesta? a: su fila, con lo del negocio si ya le llegaron sus 30. */
export const faltaQueConteste = (a) => (['nombre', 'elegir'].includes(a.estado) ? a.ultimo_de === 'nosotros'
  : ['preparando', 'revisar'].includes(a.estado) ? Boolean(abiertaDe(a))
    : a.estado === 'enviado' ? !a.eligio && !a.vio_planes && a.wa_de !== 'prospecto' : false);
/**
 * "¿Seguimos con tus publicaciones?" (31-dic-2026): uno por negocio y nunca dos. No sale a quien dijo que no, ya pagó o lo atiende una persona, ni si lo que falta es nuestro.
 * El que ya recibió sus 30 y no ha elegido su página entra aquí: ningún otro seguimiento lo cubre (seguimiento.js no toma a los del anuncio, y los planes de mes/venta.js son
 * para quien ya abrió su calendario; si ya le salieron, este no).
 */
export async function recordar({ D, prendido = true, pruebas = [], ahora = new Date() }) {
  const l = (await pdb.q(`SELECT a.id, a.cel, greatest(a.ultimo_entrante, a.creado, n.ultimo_entrante) AS ultimo FROM prospeccion.anuncios a LEFT JOIN prospeccion.negocios n ON n.id=a.negocio_id AND a.estado='enviado'
    WHERE NOT a.ensayo AND a.recordado_en IS NULL AND ($1::boolean OR a.cel = ANY($2)) AND a.estado IN ('nombre','elegir','preparando','revisar','enviado') AND greatest(a.ultimo_entrante, a.creado, n.ultimo_entrante) BETWEEN $3::timestamptz - interval '24 hours' AND $3::timestamptz - interval '6 hours' ORDER BY a.id`, [prendido, pruebas, ahora])).rows, hechos = [];
  for (const x of l) {
    const v = cuandoRecordar(x.ultimo); if (+ahora < v.desde || +ahora >= v.hasta) continue;
    await enOrden(x.cel, async () => {
      const a = await uno(`SELECT a.*, greatest(a.ultimo_entrante, a.creado, n.ultimo_entrante) AS ultimo, (SELECT m.de FROM prospeccion.anuncios_mensajes m WHERE m.anuncio_id=a.id ORDER BY m.id DESC LIMIT 1) AS ultimo_de, (SELECT max(m.creado) FROM prospeccion.anuncios_mensajes m WHERE m.anuncio_id=a.id AND m.de='nosotros') AS nuestro,
          EXISTS (SELECT 1 FROM prospeccion.anuncios_mensajes m WHERE m.anuncio_id=a.id AND m.de='equipo') AS con_persona
        FROM prospeccion.anuncios a LEFT JOIN prospeccion.negocios n ON n.id=a.negocio_id AND a.estado='enviado' WHERE a.id=$1 AND a.recordado_en IS NULL`, [x.id]);
      if (!a || a.con_persona || a.platica?.humano || +new Date(a.ultimo) !== +new Date(x.ultimo)) return;
      if (+ahora - new Date(a.nuestro || 0) < 2 * HORA) return; // algo le acaba de llegar (sus 30, la que pidió corregir): todavía no es que haya dejado de contestar
      const n = a.negocio_id ? await pdb.porId(a.negocio_id) : null;
      if (n && (n.baja || n.wa_humano || n.asignado_a || ['pagado', 'baja', 'liga_enviada'].includes(n.pago_estado))) return;
      if (a.estado === 'enviado') {
        const m = await uno('SELECT to_jsonb(m) AS m FROM prospeccion.meses m WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [n.id]), w = (await pdb.q('SELECT de FROM prospeccion.wa_mensajes WHERE negocio_id=$1 ORDER BY id DESC', [n.id])).rows;
        if (w.some((y) => y.de === 'operadora')) return;
        Object.assign(a, { wa_de: w[0]?.de, eligio: Boolean(n.recorrido?.eligio_en || n.recorrido?.sin_redes_en), vio_planes: Boolean(m?.m?.planes_vistos_en || m?.m?.planes_en || m?.m?.plan) });
      }
      if (!faltaQueConteste(a)) return;
      // Se marca antes de mandar: ni un reinicio ni dos vueltas a la vez mandan dos. Si WhatsApp no lo acepta, ya no se intenta. Otra plática del mismo negocio también cuenta.
      const mio = await uno(`UPDATE prospeccion.anuncios SET recordado_en=$2 WHERE id=$1 AND recordado_en IS NULL AND estado=$3 AND coalesce(ultimo_entrante, creado) <= $4
        AND NOT EXISTS (SELECT 1 FROM prospeccion.anuncios o WHERE o.id<>$1 AND NOT o.ensayo AND o.recordado_en IS NOT NULL AND (o.negocio_id=prospeccion.anuncios.negocio_id OR (o.cel=prospeccion.anuncios.cel AND NOT o.cel = ANY($5)))) RETURNING *`, [a.id, ahora, a.estado, new Date(+new Date(x.ultimo) + 1000), pruebas]);
      if (!mio) return;
      try {
        const r = await decirle(mio, RECORDATORIO, D.mandar);
        if (n && a.estado === 'enviado') await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,'ari',$2,$3) ON CONFLICT DO NOTHING`, [n.id, RECORDATORIO, r?.id || null]);
        console.log(`[anuncio] ${a.id} se le recordó`); hechos.push(`${a.id}: recordatorio`);
      } catch (e) { console.error('[anuncio] no salió el recordatorio; no se repite', a.id, e.message); }
    });
  }
  return hechos;
}

/* ---------------- Cuántos llegaron hoy ---------------- */

/** Se atienden todos. Al pasar de avisar_desde (20) en un día de Mérida se le dice a Sebastián, con lo que llevan gastado, y otra vez cada tantos más. */
export async function decirMuchos(ahora = new Date(), { avisar = avisarle } = {}) {
  const { avisar_desde: cada } = await ajustes(), dia = new Date(+ahora - MERIDA_MS).toISOString().slice(0, 10), desde = new Date(Date.parse(`${dia}T00:00:00Z`) + MERIDA_MS);
  const { n } = await uno('SELECT count(DISTINCT cel)::int AS n FROM prospeccion.anuncios WHERE NOT ensayo AND creado >= $1 AND creado <= $2', [desde, ahora]), van = Math.floor((n - 1) / cada);
  if (van < 1) return null;
  const mio = await uno(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now() WHERE prospeccion.config.valor::int < EXCLUDED.valor::int RETURNING clave`, [`anuncio_muchos_${dia}`, String(van)]);
  if (!mio) return null;
  const l = (await pdb.q(`SELECT a.gasto, (SELECT m.gasto FROM prospeccion.meses m WHERE m.negocio_id=a.negocio_id ORDER BY m.mes DESC LIMIT 1) AS mes FROM prospeccion.anuncios a WHERE NOT a.ensayo AND a.creado >= $1 AND a.creado <= $2`, [desde, ahora])).rows, usd = l.reduce((t, x) => t + dolares(x.gasto) + (x.mes ? dolares(x.mes) : 0), 0);
  const dijo = await avisar({}, `Del anuncio: hoy van ${n} negocios que escribieron y llevan gastados ${usd.toFixed(2)} dólares. Se atienden todos, uno tras otro, y cada uno sigue con su tope.`);
  if (dijo === null) { await pdb.q('UPDATE prospeccion.config SET valor=$2 WHERE clave=$1 AND valor=$3', [`anuncio_muchos_${dia}`, String(van - 1), String(van)]); return null; } // Telegram falló: en la siguiente vuelta otra vez
  return n;
}

const ningunaSirve = async (a) => { const m = await uno('SELECT publicaciones, adelanto FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [a.negocio_id]); if (!m?.adelanto?.listo_en) return Boolean(m?.adelanto?.suelto_en); const l = m.publicaciones.filter((p) => p.estado === 'lista'); return !a.platica.muestra?.vistas.length && revisarPublicaciones(l).malas.length === l.length; };
/** En un ensayo, quien contesta es la lista de respuestas que trae (anuncio_ensayo.js). Cuando se acaban, termina ahí si solo eran las primeras. */
async function contestaElEnsayo(id) {
  const a = await uno('SELECT * FROM prospeccion.anuncios WHERE id=$1', [id]), s = a?.platica?.muestra || { vistas: [] };
  if (!a || !ENSENA.includes(a.estado) || (!a.platica?.muestra && !a.platica?.solo_primeras)) return;
  const [dice, ...quedan] = a.platica.respuestas || [];
  if (s.espera && dice) {
    await poner(a.id, { platica: { ...a.platica, respuestas: quedan } });
    console.log(`[ensayo anuncio] ${a.id} el negocio: ${dice}`);
    const van = [];
    await alLlegar({ de: a.cel, texto: dice, id: `ensayo-${a.id}-${quedan.length}`, nombre: null }, { ensayo: true, giro: a.giro, mandar: alRegistro(a), segundoPlano: (f) => van.push(f().catch((e) => console.error('[ensayo anuncio]', a.id, e.message))) });
    await Promise.all(van);
  // Se le acabaron las respuestas, escogió cómo seguir, ninguna de las tres sirvió, o algo se atoró: termina aquí.
  } else if (a.platica.solo_primeras && ((s.espera && !dice) || s.modo || (s.vistas.length && !s.espera && !s.quiere) || Date.now() - new Date(a.empezo_en || a.creado) > 90 * 60000 || await ningunaSirve(a))) {
    const c = await costoDe(a);
    await poner(a.id, { estado: 'ensayado', platica: { ...a.platica, muestra: { ...s, fin: true } } });
    console.log(`[ensayo anuncio] ${a.id} terminó con sus primeras publicaciones: le salieron ${s.vistas.length}; la primera, ${s.primera_en ? `${((new Date(s.primera_en) - new Date(a.empezo_en || a.creado)) / 60000).toFixed(1)} minutos después de empezar` : 'ninguna'}; ${c.total.toFixed(3)} USD (páginas ${c.paginas.toFixed(3)}, publicaciones ${c.publicaciones.toFixed(3)})`);
  }
}

/* ---------------- La vuelta de cada minuto ---------------- */

/** Las piezas de siempre (se sustituyen en las pruebas). */
export async function piezas(mas = {}) {
  const O = () => import('./operadora.js');
  return { encendido, regenerar: async (id) => (await O()).regenerar(id), pideRegenerar: (await O()).pideRegenerar, redes: async (n) => (await import('./redes_enriquecer.js')).enriquecerYa(n),
    revisar: async (n, o) => (await import('./revision_auto.js')).revisarYArreglar(n, o), encargar: async (n, o) => (await import('../mes/generar.js')).encargarPrimero(n, o), mandar: async (...x) => (await import('./whatsapp.js')).mandarTexto(...x), ...mas };
}

async function unPaso(a, D) {
  const g = {};
  try {
    return await medirTodo(g, async () => {
      if (!a.empezo_en) a = await poner(a.id, { empezo_en: new Date() });
      if (!a.negocio_id) { a = await darDeAlta(a, a.opciones[0]); if (a.estado !== 'preparando' || !a.negocio_id) return a; }
      const n = await pdb.porId(a.negocio_id);
      return PASOS[a.paso](a, n, D);
    });
  } catch (e) {
    console.error(`[anuncio] ${a.id} ${a.paso}`, e.message);
    const f = await poner(a.id, { fallos: a.fallos + 1 }, { desde: 'preparando' });
    if (f && (f.fallos >= FALLOS || /tope mensual/.test(e.message))) return aPersona(f, `no se pudo terminar (${{ paginas: 'sus páginas', redes: 'sus redes', revision: 'la revisión de sus páginas', calendario: 'sus publicaciones' }[a.paso] || a.paso}): ${e.message.slice(0, 200)}`);
    return f;
  } finally { if (g.otros || Object.keys(g.ia || {}).length) await sumar(a.id, g).catch((e) => console.error('[anuncio] gasto', a.id, e.message)); }
}

let corriendo = false;
export async function pasada({ deps = {}, ahora = new Date() } = {}) {
  if (corriendo) return { ocupado: true };
  corriendo = true;
  try {
    await migrarAnuncio();
    const D = await piezas(deps), prendido = await D.encendido('anuncio'), { pruebas } = await ajustes(), hechos = [];
    const filas = async (donde, p = []) => (await pdb.q(`SELECT * FROM prospeccion.anuncios WHERE (ensayo OR $1::boolean OR cel = ANY($2)) AND ${donde} ORDER BY id`, [prendido, pruebas, ...p])).rows;
    // Un reinicio en el momento de mandar: no se sabe si salió, y no se repite.
    for (const a of await filas(`estado='enviando' AND actualizado < now() - interval '10 minutes'`)) await aPersona(a, 'el sistema se reinició al mandarle su liga y no se sabe si le llegó. Revisa la conversación');
    // En orden con lo que escriba: su mensaje no se cruza con el envío.
    for (const x of await filas(`estado='aprobado'`)) await enOrden(x.cel, async () => { const a = await uno(`SELECT * FROM prospeccion.anuncios WHERE id=$1 AND estado='aprobado'`, [x.id]); if (a && !conversando(a, ahora)) { await mandarla(a, D, ahora); hechos.push(a.id); } });
    // Los que esperan su calendario se miran todos; páginas y revisión, de a uno: son las que ocupan al generador.
    for (const a of await filas(`estado='preparando' AND paso IN ('calendario','listo')`)) { await (a.paso === 'listo' ? terminado(a, D) : unPaso(a, D)); hechos.push(a.id); }
    // Se atienden todos (31-dic-2026): de a uno y en orden de llegada, sin máximo por día.
    const [sig] = await filas(`estado='preparando' AND paso NOT IN ('calendario','listo') AND (empezo_en IS NOT NULL OR espera_hasta IS NULL OR espera_hasta <= $3)`, [ahora]);
    if (sig) { await unPaso(sig, D); hechos.push(sig.id); }
    return { hechos };
  } finally { corriendo = false; }
}
/** En el registro: apagado o encendido, qué anuncios están dados de alta y cómo van. */
export async function bitacora(decir = console.log) {
  await migrarAnuncio();
  const v = await interruptores({ fresco: true }), a = await ajustes(), l = (await pdb.q('SELECT estado, count(*)::int AS n FROM prospeccion.anuncios WHERE NOT ensayo GROUP BY 1 ORDER BY 1')).rows;
  decir(`[anuncio] ${v.anuncio ? 'ENCENDIDO' : 'apagado'}; mandar sin que lo vea Sebastián: ${v.anuncio_solo ? 'encendido' : 'apagado'}; anuncios dados de alta: ${Object.keys(a.anuncios).join(', ') || 'ninguno'}; aviso al pasar de ${a.avisar_desde} en un día;${a.pruebas.length ? ` ${a.pruebas.length} de prueba;` : ''} ${l.map((x) => `${x.estado} ${x.n}`).join(', ') || 'nadie ha escrito'}`);
}
export function iniciarAnuncio() {
  if (!pdb.activo()) return;
  setTimeout(() => bitacora().then(async () => { const E = await import('./anuncio_ensayo.js'); await E.verNumeros(); await E.probarRedes(); await E.ensayar(); await E.seguirEnsayo(); await E.armarOtraVez(); await E.rehacerPublicaciones(); await E.mostrarTextos(); await E.ponerTextos(); await E.ponerTextos(E.OTRAS_FOTOS); await E.ponerTextos(E.ULTIMAS); await E.otraVezPaginas(); await E.otraVezMensaje(); for (const m of E.MUESTRAS) await E.muestraSalon(m); }).catch((e) => console.error('[anuncio] inicio', e.message)), 110000).unref?.();
  setInterval(() => pasada().catch((e) => console.error('[anuncio]', e.message)), 60000).unref?.();
  setInterval(() => pasadaMuestra().catch((e) => console.error('[anuncio] sus primeras', e.message)), 20000).unref?.();
}
