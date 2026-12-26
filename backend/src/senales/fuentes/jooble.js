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

// Para entender una pasada vacía: qué contesta Jooble por host y ubicación (sin la llave en el resultado).
export async function diagnostico({ puesto = 'community manager', crudo = fetch } = {}) {
  if (!lista()) return [];
  const pruebas = [
    ['jooble.org', 'México'], ['jooble.org', 'Ciudad de México'], ['jooble.org', 'Monterrey'], ['jooble.org', ''],
    ['mx.jooble.org', 'México'], ['mx.jooble.org', 'México', true],
  ];
  const out = [];
  for (const [host, location, comoNavegador] of pruebas) {
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (comoNavegador) headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
    try {
      const r = await crudo(`https://${host}/api/${process.env.JOOBLE_API_KEY}`, { method: 'POST', headers, body: JSON.stringify({ keywords: puesto, location, ResultOnPage: 5 }), signal: AbortSignal.timeout(30000) });
      const texto = await r.text();
      let j = null; try { j = JSON.parse(texto); } catch {}
      const jobs = j?.jobs || [];
      out.push({ host, location, navegador: Boolean(comoNavegador), status: r.status, tipo: r.headers.get('content-type'), servidor: r.headers.get('server'), cf: Boolean(r.headers.get('cf-ray')),
        total: j?.totalCount ?? null, ejemplo: jobs[0] ? { empresa: jobs[0].company, lugar: jobs[0].location } : null,
        cuerpo: j ? null : texto.replace(/\s+/g, ' ').slice(0, 160).split(process.env.JOOBLE_API_KEY).join('[llave]') });
    } catch (e) { out.push({ host, location, error: String(e.message).slice(0, 120) }); }
  }
  return out;
}

export const _reiniciar = () => { hostBueno = null; };
