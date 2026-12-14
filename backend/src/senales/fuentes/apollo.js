// Apollo (opcional, GASTA CRÉDITOS: 1 por búsqueda con resultados). Trae empresas, no vacantes sueltas, pero ya filtra
// por tamaño. Solo se usa si está APOLLO_API_KEY y se pide de forma explícita.
import { vacante, pedir } from './comun.js';

export const lista = () => Boolean(process.env.APOLLO_API_KEY);

export async function buscar({ puestos, dias = 1, tamanos = ['1,10', '11,50', '51,200'], llamar = pedir } = {}) {
  if (!lista()) throw new Error('Falta APOLLO_API_KEY');
  const hoy = new Date(), desde = new Date(Date.now() - dias * 86400000);
  const d = (x) => x.toISOString().slice(0, 10);
  const j = await llamar('https://api.apollo.io/api/v1/mixed_companies/search', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Api-Key': process.env.APOLLO_API_KEY },
    body: JSON.stringify({ q_organization_job_titles: puestos, organization_job_locations: ['Mexico'], organization_num_employees_ranges: tamanos,
      organization_job_posted_at_range: { min: d(desde), max: d(hoy) }, per_page: 100, page: 1 }) });
  return [...(j.organizations || []), ...(j.accounts || [])].map((o) => ({ ...vacante({ fuente: 'apollo', empresa: o.name,
    puesto: puestos.join(' / '), ubicacion: [o.city, o.state].filter(Boolean).join(', '), liga: o.website_url || o.linkedin_url }),
    empleados: o.estimated_num_employees ?? null, dominio: o.primary_domain || o.domain || null }));
}
