// Filtro de cliente ideal para señales de vacantes: junta por empresa y descarta las que no sirven.
// Sin Apollo no hay tamaño de empresa, así que se aproxima: reglas (reclutadoras, "confidencial", muchas vacantes a la vez)
// y, si se pide, Claude estima el tamaño con el nombre, el puesto y el texto de la vacante.
import { pedirJSON } from '../entrevista/claude.js';

export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')
  .replace(/\b(s ?a|s ?a ?p ?i|de c ?v|s ?de r ?l|s ?c|sa de cv|sapi de cv)\b/g, ' ').replace(/\s+/g, ' ').trim();

const SIN_NOMBRE = /^(|confidencial|empresa confidencial|importante empresa.*|reconocida empresa.*|empresa lider.*|empresa del sector.*|anonim[oa].*|n\/?a)$/;
const RECLUTADORAS = /\b(manpower|adecco|randstad|kelly|hays|michael page|page group|pagegroup|grupo vg|staffing|reclutamiento|headhunt\w*|talent\w*|outsourc\w*|recursos humanos|capital humano|bolsa de trabajo|empleos?|computrabajo|occ|indeed|jobs?|hiring|consultores? en rh|rh consult\w*|people)\b/;

/** Agrupa vacantes por empresa. → [{ clave, empresa, vacantes: [...], fuentes: [...] }] */
export function agrupar(vacantes) {
  const m = new Map();
  for (const v of vacantes) {
    const clave = norm(v.empresa);
    if (!m.has(clave)) m.set(clave, { clave, empresa: v.empresa, vacantes: [], fuentes: new Set(), empleados: v.empleados ?? null, dominio: v.dominio ?? null });
    const g = m.get(clave);
    if (!g.vacantes.some((x) => norm(x.puesto) === norm(v.puesto))) g.vacantes.push(v);
    g.fuentes.add(v.fuente);
  }
  return [...m.values()].map((g) => ({ ...g, fuentes: [...g.fuentes] }));
}

/** Reglas sin costo. → { quedan, descartes: { motivo: n } } */
export function reglas(grupos, { maxVacantes = 6, minEmpleados = 5, maxEmpleados = 200 } = {}) {
  const descartes = {};
  const fuera = (m) => { descartes[m] = (descartes[m] || 0) + 1; return false; };
  const quedan = grupos.filter((g) => {
    if (SIN_NOMBRE.test(g.clave)) return fuera('sin_nombre');
    if (RECLUTADORAS.test(g.clave)) return fuera('reclutadora');
    if (g.vacantes.length > maxVacantes) return fuera('muchas_vacantes');
    if (g.empleados != null && (g.empleados < minEmpleados || g.empleados > maxEmpleados)) return fuera('tamano');
    return true;
  });
  return { quedan, descartes };
}

const ESQUEMA = { type: 'object', properties: { empresas: { type: 'array', items: { type: 'object', properties: {
  i: { type: 'integer' }, tamano: { type: 'string', enum: ['micro', 'pequena', 'mediana', 'grande', 'desconocido'] },
  reclutadora: { type: 'boolean' }, motivo: { type: 'string' } }, required: ['i', 'tamano', 'reclutadora'] } } }, required: ['empresas'] };

/** Claude estima el tamaño (en tandas de 25). Quita las grandes y las reclutadoras; las dudosas se quedan. */
export async function tamanoConClaude(grupos, { pedir = pedirJSON, tanda = 25 } = {}) {
  const quedan = [], descartes = {};
  for (let k = 0; k < grupos.length; k += tanda) {
    const lote = grupos.slice(k, k + tanda);
    const lista = lote.map((g, i) => `${i}. ${g.empresa} | ${g.vacantes.map((v) => v.puesto).join('; ')} | ${g.vacantes[0]?.ubicacion || ''} | ${(g.vacantes[0]?.descripcion || '').slice(0, 220)}`).join('\n');
    let r = null;
    try {
      r = (await pedir({ system: 'Clasificas empresas de México por tamaño a partir de su nombre y sus vacantes. micro = menos de 10 empleados, pequena = 10 a 50, mediana = 51 a 250, grande = más de 250 o parte de un grupo grande o marca nacional. Marca reclutadora si la vacante la publica una agencia de reclutamiento para un tercero. Si no sabes, "desconocido".',
        contenido: `Empresas:\n${lista}`, schema: ESQUEMA, max_tokens: 2500 })).data;
    } catch (err) { console.error('[senales] tamaño con Claude', err.message); }
    const porI = new Map((r?.empresas || []).map((e) => [e.i, e]));
    lote.forEach((g, i) => {
      const e = porI.get(i);
      if (e?.reclutadora) { descartes.reclutadora_ia = (descartes.reclutadora_ia || 0) + 1; return; }
      if (e?.tamano === 'grande') { descartes.grande_ia = (descartes.grande_ia || 0) + 1; return; }
      quedan.push({ ...g, tamano: e?.tamano || 'desconocido' });
    });
  }
  return { quedan, descartes };
}
