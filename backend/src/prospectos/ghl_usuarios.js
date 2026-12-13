// Acceso del equipo de Intiviso a la subcuenta de GHL de prospección (13-dic-2026, Sebastián aprobó estos dos correos)
// para que vean el pipeline "Venta de páginas web". Rol de subcuenta "user", solo contactos y oportunidades: sin
// conversaciones, llamadas, workflows, pagos ni ajustes, así no pueden escribirle a nadie desde GHL.
// La contraseña inicial es aleatoria y no se guarda ni se registra: entran con "¿Olvidaste tu contraseña?".
// Idempotente: si el correo ya es usuario de la subcuenta, no hace nada.
import crypto from 'node:crypto';

const GHL = 'https://services.leadconnectorhq.com';
const PIT = () => process.env.GHL_PIT_PROSPECTOS || '';
const LOC = () => process.env.GHL_LOCATION_ID_PROSPECTOS || '';

export const INVITADOS = [
  { email: 'yesica@intiviso.com', firstName: 'Yesica', lastName: 'Intiviso' },
  { email: 'seby@intiviso.com', firstName: 'Seby', lastName: 'Intiviso' },
];

const SOLO_VER = {
  contactsEnabled: true, opportunitiesEnabled: true, tagsEnabled: true, leadValueEnabled: true,
  campaignsEnabled: false, campaignsReadOnly: false, workflowsEnabled: false, workflowsReadOnly: false, triggersEnabled: false,
  funnelsEnabled: false, websitesEnabled: false, dashboardStatsEnabled: false, bulkRequestsEnabled: false, appointmentsEnabled: false,
  reviewsEnabled: false, onlineListingsEnabled: false, phoneCallEnabled: false, conversationsEnabled: false, assignedDataOnly: false,
  adwordsReportingEnabled: false, membershipEnabled: false, facebookAdsReportingEnabled: false, attributionsReportingEnabled: false,
  settingsEnabled: false, marketingEnabled: false, agentReportingEnabled: false, botService: false, socialPlanner: false,
  bloggingEnabled: false, invoiceEnabled: false, affiliateManagerEnabled: false, contentAiEnabled: false, refundsEnabled: false,
  recordPaymentEnabled: false, cancelSubscriptionEnabled: false, paymentsEnabled: false, communitiesEnabled: false, exportPaymentsEnabled: false,
};
export const SCOPES = ['contacts.write', 'opportunities.write', 'opportunities/leadValue.readonly', 'locations/tags.readonly'];

async function api(method, ruta, body, version = '2021-07-28') {
  const r = await fetch(`${GHL}${ruta}`, { method, headers: { Authorization: `Bearer ${PIT()}`, Version: version, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`GHL ${method} ${ruta.split('?')[0]} ${r.status}: ${JSON.stringify(j).slice(0, 200)}`);
  return j;
}

export function contrasena() {
  const base = crypto.randomBytes(18).toString('base64url');
  return `${base}Aa1!`;
}

const tapar = (e) => e.replace(/^(.).*(@.*)$/, '$1***$2');
export let resultado = null;

export async function invitar({ llamar = api } = {}) {
  if (!PIT() || !LOC()) { resultado = { error: 'falta token o subcuenta' }; return resultado; }
  const out = { cuando: new Date().toISOString(), usuarios: [] };
  try {
    const loc = await llamar('GET', `/locations/${LOC()}`);
    const companyId = loc.location?.companyId || loc.companyId;
    if (!companyId) throw new Error('GHL no devolvió companyId de la subcuenta');
    let lista_error = null;
    const existentes = await llamar('GET', `/users/?locationId=${LOC()}`).then((j) => (j.users || []).map((u) => String(u.email || '').toLowerCase()))
      .catch((err) => { lista_error = err.message.slice(0, 160); return []; });
    if (lista_error) out.lista_error = lista_error;
    for (const u of INVITADOS) {
      if (existentes.includes(u.email)) { out.usuarios.push({ correo: tapar(u.email), estado: 'ya_esta_en_la_subcuenta' }); continue; }
      try {
        await llamar('POST', '/users/', { companyId, ...u, password: contrasena(), type: 'account', role: 'user', locationIds: [LOC()],
          permissions: SOLO_VER, scopes: SCOPES, scopesAssignedToOnly: [], platformLanguage: 'es' }, 'v3');
        out.usuarios.push({ correo: tapar(u.email), estado: 'creado' });
      } catch (err) {
        out.usuarios.push({ correo: tapar(u.email), estado: 'error', error: err.message.slice(0, 200) });
      }
    }
  } catch (err) { out.error = err.message.slice(0, 200); }
  resultado = out;
  return out;
}
