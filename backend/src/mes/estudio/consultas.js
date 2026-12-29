// ScrapeCreators, el servicio que lee Instagram, TikTok y la biblioteca de anuncios de Meta (la misma cuenta que usan el analista y el
// publicador). Va directo y no por el analista (23-dic-2026): su búsqueda suelta no pide país ni fecha, y devuelve mezclado lo de semanas
// anteriores. Cada consulta cuesta un crédito y se cuenta aquí; nunca compra nada.
import * as pdb from '../../prospectos/db.js';
import { permitida, topeMes } from './frenos.js';
export class SinCredito extends Error {}
export class SinPresupuesto extends Error {}
const BASE = () => (process.env.SCRAPECREATORS_URL || 'https://api.scrapecreators.com').replace(/\/$/, '');
// La clave viene de la variable del servicio o de la que Sebastián pegó en /negocios/estudio (26-dic-2026). Nunca se imprime ni se devuelve.
const EN_BASE = 'scrapecreators_clave';
let guardada = '';
const laClave = () => (process.env.SCRAPECREATORS_KEY || '').trim() || guardada;
export const hayClave = () => Boolean(laClave());
export async function cargarClave() {
  if (!laClave() && pdb.activo()) guardada = (await pdb.q('SELECT valor FROM prospeccion.config WHERE clave=$1', [EN_BASE])).rows[0]?.valor || '';
  return hayClave();
}
export async function guardarClave(valor) {
  await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now()', [EN_BASE, valor]);
  guardada = valor;
}

/** Lo gastado este mes entre todos los estudios, leído de la base antes de cada búsqueda: el tope se respeta aunque quien pide se equivoque. */
const gastadasDelMes = async () => (pdb.activo() ? Number((await pdb.q(`SELECT consultas FROM prospeccion.estudio_consultas WHERE mes=to_char(now() AT TIME ZONE 'America/Merida','YYYY-MM')`)).rows[0]?.consultas || 0) : 0);

/** → { pedir(ruta, params), usadas(), saldo() }. `quedan`: cuántas consultas se pueden gastar; `anotar(n)` se llama después de cada una. */
export function cliente({ fetchFn = fetch, clave = laClave(), quedan = Infinity, anotar = async () => {}, gastadas = gastadasDelMes } = {}) {
  if (!clave) throw new Error('falta SCRAPECREATORS_KEY');
  let usadas = 0, saldo = null;
  const leer = async (ruta, params) => {
    const u = new URL(`${BASE()}${ruta}`);
    for (const [k, v] of Object.entries(params)) if (v != null && v !== '') u.searchParams.set(k, String(v));
    const r = await fetchFn(u, { headers: { 'x-api-key': clave }, signal: AbortSignal.timeout(90000) });
    return { r, j: await r.json().catch(() => ({})) };
  };
  return {
    usadas: () => usadas, saldo: () => saldo,
    async pedir(ruta, params = {}) {
      const no = permitida(ruta, params);
      if (no) throw new Error(no);
      if (usadas >= quedan) throw new SinPresupuesto('se llegó al tope de consultas del mes');
      if (await gastadas() >= topeMes()) throw new SinPresupuesto(`se llegó al tope de ${topeMes()} consultas del mes`);
      const { r, j } = await leer(ruta, params), msg = String(j.message || j.error || '');
      if (Number.isFinite(Number(j.credits_remaining)) && j.credits_remaining != null) saldo = Number(j.credits_remaining);
      const cobro = j.credits_charged != null ? Number(j.credits_charged) || 0 : r.ok && j.success !== false ? 1 : 0;
      if (cobro) { usadas += cobro; await anotar(cobro); }
      if (r.status === 402 || /out of credits|no credits|insufficient credits/i.test(msg)) throw new SinCredito(msg || 'sin crédito');
      if (!r.ok || j.success === false) throw new Error(`ScrapeCreators ${ruta} ${r.status}: ${msg.slice(0, 160)}`);
      return j;
    },
    /** Cuánto crédito queda, sin gastar ninguno. */
    async verSaldo() {
      const { r, j } = await leer('/v1/credit-balance', {});
      if (!r.ok) throw new Error(`ScrapeCreators saldo ${r.status}`);
      const n = [j.creditCount, j.credits_remaining, j.credits, j.balance].map(Number).find(Number.isFinite);
      return n ?? null;
    },
  };
}
