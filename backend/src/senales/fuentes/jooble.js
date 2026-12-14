// Jooble (API oficial, gratis hasta 100 consultas al día; cada país pide su propia llave): https://jooble.org/api/about
import { vacante, pedir } from './comun.js';

export const lista = () => Boolean(process.env.JOOBLE_API_KEY);

export function normalizar(r) {
  return vacante({ fuente: 'jooble', empresa: r.company, puesto: r.title, ubicacion: r.location, fecha: r.updated, liga: r.link, descripcion: r.snippet });
}

export async function buscar({ puestos, dias = 1, ubicacion = 'México', llamar = pedir } = {}) {
  if (!lista()) throw new Error('Falta JOOBLE_API_KEY');
  const host = process.env.JOOBLE_HOST || 'mx.jooble.org';
  const desde = Date.now() - (dias + 0.5) * 86400000;
  const out = [];
  for (const puesto of puestos) {
    const j = await llamar(`https://${host}/api/${process.env.JOOBLE_API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keywords: puesto, location: ubicacion, ResultOnPage: 50 }) });
    for (const r of j.jobs || []) { const v = normalizar(r); if (!v.fecha || Date.parse(v.fecha) >= desde) out.push(v); }
  }
  return out;
}
