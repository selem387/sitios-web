// Volver a elegir la letra o los colores por el chat: abrir la lista, leer lo que escogió y mandarlo a su página.
import * as db from './db.js';
import { seleccionEnCurso, mandarFuentes } from './seleccion.js';

/** Con qué letra va hoy cada parte de su página: {titulos, cuerpo, menu, botones}. */
export async function letraDeHoyDe(sv, brief = {}) {
  const { letraActiva } = await import('../panel/sitios.js');
  const dz = sv?.contenido?.diseno || {}, act = letraActiva(sv, brief);
  const par = dz.fuentes?.titulos ? dz.fuentes : (brief.marca?.propuestas?.opciones || []).find((o) => (o.etiqueta || o.letra) === act)?.tipografia;
  if (!par?.titulos) return null;
  const lp = dz.letras_partes || {}, cuerpo = lp.textos || par.cuerpo;
  return { titulos: lp.titulos || par.titulos, cuerpo, menu: lp.menu || par.cuerpo, botones: lp.botones || par.cuerpo };
}

/** Manda la letra o los colores a la fila de cambios de su página y dice qué se está haciendo (el "ya quedó" sale al verlo). */
export async function ponerMarca(e, el) {
  const { registrarMarca } = await import('./cambios.js');
  const { queEligio } = await import('../panel/cambios_vivo.js');
  const rm = await registrarMarca(e.id, el);
  return `Va 👍 ${rm.enCurso ? 'Termino el cambio anterior y pongo' : 'Estoy poniendo'} ${queEligio(el)}. En cuanto lo vea en tu página, en computadora y en celular, te aviso aquí.`;
}

/**
 * Pedido general de colores o letra (24-nov-2026): se le vuelven a mostrar las imágenes de paletas o letras y lo que elija
 * se aplica a sus propuestas (antes de elegir) o a la versión que trabaja (después). null si no aplica.
 */
// decision: lo que la IA entendió del mensaje (entrevista/interprete.js): {abrir:{tipo, parte, gusto}} o {respuesta:{tipo, letra}}.
// Sin decisión (todavía no hay página, o la IA no contestó) se lee como antes.
export async function cambioDeMarca(e, texto = '', { conMedia = false, decision = null } = {}) {
  const R = await import('./reseleccion.js');
  const b0 = e.brief || {};
  const activa = decision ? !!decision.respuesta : R.reseleccionActiva(b0);
  // Mientras dura la elección inicial de colores y letra, la lleva seleccion.js (también "cambiar los colores").
  if (!activa && seleccionEnCurso(b0)) return null;
  const tipo = decision?.abrir ? decision.abrir.tipo : !activa && !conMedia ? R.pideGeneral(texto) : null;
  if (!activa && !tipo) return null;
  if (!activa && !b0.marca?.propuestas?.opciones?.length && !b0.marca?.paleta_elegida) return null; // al inicio lo lleva seleccion.js
  const S = await import('../panel/sitios.js');
  const sv = await S.porEntrevista(e.id).catch(() => null);
  const guardar = async (b) => { await db.guardar(e.id, { brief: b }); e.brief = b; };
  if (!activa) {
    const assets = await db.assetsDe(e.id).catch(() => []);
    const parte = tipo === 'letra' && sv ? decision?.abrir?.parte || 'toda' : 'toda';
    let letraDeHoy = sv ? await letraDeHoyDe(sv, b0) : null;
    // Cada diseño reparte sus letras a su modo: la que hoy se ve en esa parte se mide en la página, para no ofrecérsela otra vez.
    if (sv && parte !== 'toda') { const { letrasQueSeVen } = await import('../panel/cambios_vivo.js'); letraDeHoy = { ...(letraDeHoy || {}), ...(await letrasQueSeVen(sv).catch(() => null) || {}) }; }
    let menu = '';
    if (parte === 'menu') { const { hechosDePagina } = await import('./interprete.js'); menu = hechosDePagina(await S.renderSitio(sv, { previa: true }).catch(() => '')).match(/^MENÚ DE ARRIBA: ([^(].*)$/m)?.[1] || ''; }
    const r = await R.iniciarReseleccion({ brief: b0, assets, tipo, letraActual: letraDeHoy, parte, gusto: decision?.abrir?.gusto || null, muestra: menu, momento: R.momentoDe(b0, { sitioVivo: !!sv }) });
    await guardar(r.brief);
    await db.evento(e.id, 'reseleccion_marca', { tipo, parte, momento: r.brief.marca.reseleccion.momento }).catch(() => {});
    return { textos: r.textos, media: r.media };
  }
  const r = await R.atenderReseleccion({ brief: b0, texto, respuesta: decision?.respuesta || null });
  await guardar(r.brief);
  if (r.cancelado) return null;
  if (!r.eleccion) return { textos: r.textos, media: r.media || [] };
  const el = r.eleccion;
  await db.evento(e.id, 'reseleccion_marca', { elegida: el }).catch(() => {});
  if (el.momento === 'version' && sv) {
    // A la fila de cambios de su página: se pone exacta (sin que la IA la interprete), se revisa en computadora y celular y
    // hasta entonces se le dice que quedó (30-dic-2026, caso Tacuara: "Listo ✅ ya tiene la letra…" sin haberla visto).
    return { textos: [await ponerMarca(e, el)] };
  }
  // Antes de elegir (o antes de las propuestas): queda como la paleta o letra de todas sus propuestas.
  let nb = { ...e.brief, marca: { ...e.brief.marca, [el.tipo === 'paleta' ? 'paleta_elegida' : 'tipografia_elegida']: el.valor } };
  if (nb.marca.propuestas?.opciones?.length) {
    const { rehacerConMarca } = await import('./propuestas_cambios.js');
    const rr = await rehacerConMarca(e, nb, nb.marca.propuestas, R.resumenEleccion(el));
    await guardar(rr.brief);
    return { textos: rr.textos };
  }
  // 3-dic-2026 (caso Tacuara): antes solo confirmaba y se quedaba callado. Ahora sigue: si faltaba la letra se la muestra;
  // si no, Ari continúa con lo siguiente pendiente de la entrevista.
  const listo = `Listo ✅ ${R.resumenEleccion(el).replace(/^Ya tienen/, 'Tus opciones van a tener')}`;
  if (seleccionEnCurso(nb) && nb.marca.seleccion?.paso === 'fuente') {
    const sel = { ...nb.marca.seleccion };
    const m = await mandarFuentes(nb, sel);
    nb = { ...nb, marca: { ...nb.marca, seleccion: sel } };
    await guardar(nb);
    return { textos: [listo, ...m.textos], media: m.media };
  }
  await guardar(nb);
  return { textos: [listo], seguir: !seleccionEnCurso(nb) };
}
