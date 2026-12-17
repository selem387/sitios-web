// Scout de vacantes (diseño del 11-dic-2026 con Sebastián; 14-dic: piezas separadas y fuente gratis).
// Busca empresas en México que publicaron vacantes de manager, marketing o ventas, las filtra, crea el contacto en la
// subcuenta timewins.ai de GHL y le avisa a Sebastián por Telegram con un mensaje sugerido. NO le escribe a nadie más.
// Corre a las 11:00 de México solo con el interruptor scout_vacantes encendido (nace apagado).
import cron from 'node-cron';
import * as adzuna from './fuentes/adzuna.js';
import * as jooble from './fuentes/jooble.js';
import * as apollo from './fuentes/apollo.js';
import { agrupar, reglas, tamanoConClaude } from './filtro.js';
import * as mem from './memoria.js';
import * as ghl from './ghl.js';
import { avisar, listo as avisoListo } from './aviso.js';

export const TIPO = 'vacante';
export const PUESTOS = ['community manager', 'gerente de marketing', 'gerente de ventas', 'ejecutivo de ventas', 'asesor comercial',
  'diseñador gráfico', 'especialista en redes sociales', 'coordinador de marketing'];
const FUENTES = { adzuna, jooble, apollo };
const INTERRUPTOR = 'auto_scout_vacantes';

export const encendido = async () => (await mem.leerAjuste(INTERRUPTOR, 'no')) === 'si';
export const cambiar = async (si) => { await mem.ponerAjuste(INTERRUPTOR, si ? 'si' : 'no'); return encendido(); };
/** Fuentes que se usan solas: las gratis que tengan llave. Apollo solo si se pide. */
export const fuentesListas = () => ['adzuna', 'jooble'].filter((f) => FUENTES[f].lista());

const VENTAS = /venta|comercial|ejecutivo/i;
export function mensajeSugerido(g) {
  const puesto = g.vacantes[0]?.puesto || 'personal';
  return VENTAS.test(puesto)
    ? `Hola, vi que en ${g.empresa} están buscando ${puesto}. Vender más empieza por que más gente los vea: nuestros agentes publican por ustedes todos los días desde esta semana, por menos de lo que cuesta un sueldo. ¿Les muestro cómo se vería?`
    : `Hola, vi que en ${g.empresa} están buscando ${puesto}. Mientras lo encuentran, nuestros agentes publican por ustedes desde esta semana, por menos de lo que cuesta un sueldo. ¿Les muestro cómo se vería?`;
}

export function textoAviso(g) {
  const v = g.vacantes[0] || {};
  return [`🎯 Señal: ${g.empresa}`, `Busca: ${g.vacantes.map((x) => x.puesto).join(' · ')}`, v.ubicacion ? `Dónde: ${v.ubicacion}` : null,
    g.tamano ? `Tamaño estimado: ${g.tamano}` : null, g.empleados ? `Empleados: ${g.empleados}` : null, v.liga ? `Vacante: ${v.liga}` : null,
    '', 'Mensaje sugerido:', mensajeSugerido(g)].filter((x) => x !== null).join('\n');
}

/**
 * Una pasada. seco = busca y filtra, sin GHL, sin Telegram y sin guardar. → resumen (sin datos si publico).
 * fuentes: por omisión las gratis listas. usarClaude: estimar tamaño con Claude.
 */
export async function pasada({ seco = false, fuentes = fuentesListas(), dias = 1, usarClaude = true, tope = 25, puestos = PUESTOS } = {}) {
  const r = { cuando: new Date().toISOString(), seco, fuentes, vacantes: 0, empresas: 0, descartes: {}, nuevas: 0, en_ghl: 0, avisadas: 0, errores: [], muestra: [] };
  if (!fuentes.length) { r.errores.push('sin fuente lista (faltan llaves de Adzuna o Jooble)'); return r; }
  const vacantes = [];
  for (const f of fuentes) {
    try { vacantes.push(...(await FUENTES[f].buscar({ puestos, dias }))); }
    catch (err) { r.errores.push(`${f}: ${String(err.message).slice(0, 160)}`); }
  }
  r.vacantes = vacantes.length;
  let grupos = agrupar(vacantes.filter((v) => v.empresa));
  r.empresas = grupos.length;
  const a = reglas(grupos); grupos = a.quedan; Object.assign(r.descartes, a.descartes);
  if (!seco) {
    const vistas = await mem.yaVistas(TIPO, grupos.map((g) => g.clave));
    r.descartes.ya_avisadas = grupos.filter((g) => vistas.has(g.clave)).length;
    grupos = grupos.filter((g) => !vistas.has(g.clave));
  }
  if (usarClaude && grupos.length) { const b = await tamanoConClaude(grupos.slice(0, tope * 3)); grupos = b.quedan; Object.assign(r.descartes, b.descartes); }
  grupos = grupos.slice(0, tope);
  r.nuevas = grupos.length;
  r.muestra = grupos.slice(0, 10).map((g) => ({ empresa: g.empresa, puestos: g.vacantes.map((v) => v.puesto), tamano: g.tamano || null, ubicacion: g.vacantes[0]?.ubicacion || '' }));
  if (seco) return r;
  for (const g of grupos) {
    let contacto = null;
    try {
      if (ghl.lista()) {
        contacto = await ghl.crearEmpresa({ empresa: g.empresa, fuente: 'Scout de vacantes', tags: ['senal-vacante', 'scout', ...g.vacantes.slice(0, 3).map((v) => `busca-${v.puesto.toLowerCase().replace(/\s+/g, '-')}`)],
          nota: `Señal: busca ${g.vacantes.map((v) => v.puesto).join(', ')}\n${g.vacantes.map((v) => v.liga).filter(Boolean).slice(0, 3).join('\n')}\n\nMensaje sugerido:\n${mensajeSugerido(g)}` });
        r.en_ghl++;
      }
    } catch (err) { r.errores.push(`ghl: ${String(err.message).slice(0, 160)}`); }
    let avisado = false;
    try { if (avisoListo()) { await avisar(textoAviso(g)); avisado = true; r.avisadas++; } } catch (err) { r.errores.push(`telegram: ${String(err.message).slice(0, 160)}`); }
    await mem.guardar(TIPO, { clave: g.clave, empresa: g.empresa, datos: { vacantes: g.vacantes, tamano: g.tamano || null, fuentes: g.fuentes }, ghl_contacto: contacto, avisado });
  }
  if (avisoListo() && !grupos.length) await avisar(`Scout de vacantes: hoy no hubo empresas nuevas (${r.vacantes} vacantes revisadas).`).catch(() => {});
  return r;
}

/** Resumen sin nombres para la página de estado. */
export const publico = ({ muestra, ...r }) => r;

let corriendo = false;
export async function pasadaProgramada() {
  if (corriendo || !(await encendido())) return null;
  corriendo = true;
  try { const r = await pasada(); await mem.ponerAjuste('scout_ultima', publico(r)); return r; }
  finally { corriendo = false; }
}

export function programar() {
  cron.schedule('0 11 * * *', () => pasadaProgramada().catch((err) => console.error('[scout]', err.message)), { timezone: 'America/Mexico_City' });
}

/**
 * Pruebas de arranque, una sola vez cada una (marcas en prospeccion.config). No gastan créditos de Apollo.
 * - GHL: crea un contacto "PRUEBA Scout (borrar)" en la subcuenta timewins.ai y lo borra al momento.
 * - Fuentes: una pasada en seco con la primera fuente gratis que tenga llave; solo guarda conteos.
 */
export async function pruebasUnaVez() {
  if (!(await mem.leerAjuste('scout_prueba_ghl_2', null)) && ghl.lista()) {
    let res;
    try { const id = await ghl.crearEmpresa({ empresa: 'PRUEBA Scout (borrar)', tags: ['prueba-scout'], fuente: 'Prueba Scout' }); await ghl.borrar(id); res = { ok: true, creado_y_borrado: true }; }
    catch (err) { res = { ok: false, error: String(err.message).slice(0, 200) }; }
    await mem.ponerAjuste('scout_prueba_ghl_2', { ...res, cuando: new Date().toISOString() });
    console.log('[scout] prueba GHL', JSON.stringify(res));
  }
  for (const f of fuentesListas()) {
    const clave = `scout_prueba_${f}`;
    const previa = await mem.leerAjuste(clave, null);
    if (previa && !(previa.errores || []).length && previa.vacantes > 0) continue; // si falló o no trajo nada, se reintenta en el siguiente arranque
    const r = await pasada({ seco: true, fuentes: [f], dias: 7 }).catch((err) => ({ errores: [err.message] }));
    await mem.ponerAjuste(clave, publico(r));
    await mem.ponerAjuste(`${clave}_muestra`, r.muestra || []);
    console.log(`[scout] prueba ${f}`, JSON.stringify(publico(r)));
    for (const m of (r.muestra || []).slice(0, 10)) console.log(`[scout] muestra ${f}`, JSON.stringify(m));
    if (f === 'jooble' && !r.vacantes) console.log('[scout] diagnostico jooble', JSON.stringify(await jooble.diagnostico().catch((e) => String(e.message))));
  }
}

export async function estado() {
  const out = { encendido: await encendido(), fuentes: { adzuna: adzuna.lista(), jooble: jooble.lista(), apollo_opcional: apollo.lista() },
    ghl_timewins: ghl.lista(), telegram: avisoListo(), horario: '11:00 America/Mexico_City' };
  out.memoria = await mem.conteo(TIPO).catch((e) => ({ error: String(e.message).slice(0, 120) }));
  out.ultima = await mem.leerAjuste('scout_ultima', null);
  out.pruebas = { ghl: await mem.leerAjuste('scout_prueba_ghl_2', null), adzuna: await mem.leerAjuste('scout_prueba_adzuna', null), jooble: await mem.leerAjuste('scout_prueba_jooble', null) };
  return out;
}
