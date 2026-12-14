// Adzuna (API oficial y gratis, cubre México): https://developer.adzuna.com
// Una consulta por puesto, con frase exacta, de los últimos `dias`.
import { vacante, pedir } from './comun.js';

export const lista = () => Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY);

export function normalizar(r) {
  return vacante({ fuente: 'adzuna', empresa: r.company?.display_name, puesto: r.title, ubicacion: r.location?.display_name,
    fecha: r.created, liga: r.redirect_url, descripcion: r.description });
}

export async function buscar({ puestos, dias = 1, pais = 'mx', porPuesto = 50, llamar = pedir } = {}) {
  if (!lista()) throw new Error('Faltan ADZUNA_APP_ID y ADZUNA_APP_KEY');
  const out = [];
  for (const puesto of puestos) {
    const u = new URL(`https://api.adzuna.com/v1/api/jobs/${pais}/search/1`);
    u.search = new URLSearchParams({ app_id: process.env.ADZUNA_APP_ID, app_key: process.env.ADZUNA_APP_KEY, what_phrase: puesto,
      max_days_old: String(dias), results_per_page: String(porPuesto), 'content-type': 'application/json' }).toString();
    const j = await llamar(u.toString());
    for (const r of j.results || []) out.push(normalizar(r));
  }
  return out;
}
