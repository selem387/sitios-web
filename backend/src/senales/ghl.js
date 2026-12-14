// Alta de empresas en GoHighLevel. Por omisión, la subcuenta timewins.ai de prospección (GHL_PIT_PROSPECTOS y
// GHL_LOCATION_ID_PROSPECTOS). El contacto va SIN teléfono ni correo, para que ningún workflow de GHL le escriba solo.
// GHL exige nombre y apellido cuando no hay correo ni teléfono (422): va el nombre de la empresa y "Empresa" de apellido.
const GHL = 'https://services.leadconnectorhq.com';

export const credenciales = () => ({ pit: process.env.GHL_PIT_PROSPECTOS || '', loc: process.env.GHL_LOCATION_ID_PROSPECTOS || '' });
export const lista = (c = credenciales()) => Boolean(c.pit && c.loc);

async function api(c, method, ruta, body) {
  const r = await fetch(`${GHL}${ruta}`, { method, headers: { Authorization: `Bearer ${c.pit}`, Version: '2021-07-28', 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`GHL ${method} ${ruta.split('?')[0]} ${r.status}: ${JSON.stringify(j).slice(0, 200)}`);
  return j;
}

/** → id del contacto. nota: texto libre (vacante, liga, mensaje sugerido). */
export async function crearEmpresa({ empresa, tags = [], nota = '', fuente = 'Señales' }, c = credenciales()) {
  if (!lista(c)) throw new Error('Faltan GHL_PIT_PROSPECTOS y GHL_LOCATION_ID_PROSPECTOS');
  const j = await api(c, 'POST', '/contacts/', { locationId: c.loc, firstName: empresa, lastName: 'Empresa', name: empresa, companyName: empresa, source: fuente, tags });
  const id = j.contact?.id || j.id;
  if (!id) throw new Error('GHL no devolvió el id del contacto');
  if (nota) await api(c, 'POST', `/contacts/${id}/notes`, { body: nota }).catch((err) => console.error('[senales] nota GHL', err.message));
  return id;
}

export const borrar = (id, c = credenciales()) => api(c, 'DELETE', `/contacts/${id}`);
