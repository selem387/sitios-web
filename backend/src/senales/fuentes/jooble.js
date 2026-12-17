// Jooble (API oficial, gratis hasta 100 consultas al día): https://jooble.org/api/about
// La llave va en JOOBLE_API_KEY. El host documentado es jooble.org; si no responde, se prueba mx.jooble.org.
import { vacante, pedir } from './comun.js';

export const lista = () => Boolean(process.env.JOOBLE_API_KEY);

export function normalizar(r) {
  return vacante({ fuente: 'jooble', empresa: r.company, puesto: r.title, ubicacion: r.location, fecha: r.updated, liga: r.link, descripcion: r.snippet });
}

let hostBueno = null;
export const hosts = () => (process.env.JOOBLE_HOST ? [process.env.JOOBLE_HOST] : hostBueno ? [hostBueno] : ['jooble.org', 'mx.jooble.org']);

async function consultar(puesto, ubicacion, llamar) {
  let ultimo;
  for (const host of hosts()) {
    try {
      const j = await llamar(`https://${host}/api/${process.env.JOOBLE_API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keywords: puesto, location: ubicacion, ResultOnPage: 50 }) });
      hostBueno = host;
      return j;
    } catch (e) { ultimo = e; }
  }
  throw ultimo;
}

export async function buscar({ puestos, dias = 1, ubicacion = 'México', llamar = pedir } = {}) {
  if (!lista()) throw new Error('Falta JOOBLE_API_KEY');
  const desde = Date.now() - (dias + 0.5) * 86400000;
  const out = [];
  for (const puesto of puestos) {
    const j = await consultar(puesto, ubicacion, llamar);
    for (const r of j.jobs || []) { const v = normalizar(r); const t = Date.parse(v.fecha); if (!v.fecha || Number.isNaN(t) || t >= desde) out.push(v); }
  }
  return out;
}

// Para entender una pasada vacía: cuántas vacantes reporta Jooble por host y ubicación (sin la llave en el resultado).
export async function diagnostico({ puesto = 'community manager', llamar = pedir } = {}) {
  if (!lista()) return [];
  const out = [];
  for (const host of ['jooble.org', 'mx.jooble.org']) for (const location of ['México', 'Mexico', '']) {
    try {
      const j = await llamar(`https://${host}/api/${process.env.JOOBLE_API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keywords: puesto, location, ResultOnPage: 5 }) });
      const jobs = j.jobs || [];
      out.push({ host, location, total: j.totalCount ?? null, trae: jobs.length, ejemplo: jobs[0] ? { empresa: jobs[0].company, puesto: jobs[0].title, lugar: jobs[0].location, fecha: jobs[0].updated } : null });
    } catch (e) { out.push({ host, location, error: String(e.message).slice(0, 120) }); }
  }
  return out;
}

export const _reiniciar = () => { hostBueno = null; };
