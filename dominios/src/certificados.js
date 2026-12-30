// Regla dura de Sebastián (30-dic-2026): cuando se asigna un dominio a un sitio, su certificado siempre queda bien.
// Qué pasó: la ruta se creaba con HTTPS antes de que el DNS apuntara aquí, el certificado se pedía a destiempo y se perdía;
// y la revisión daba por bueno el sitio porque el servidor todavía recordaba la dirección vieja (la página de
// estacionamiento, con su propio certificado). Por eso:
//   · el certificado se pide solo cuando el DNS público ya responde con nuestra dirección (dos resolvedores, sin otra IP);
//   · se revisa entrando a NUESTRO servidor con el nombre del dominio, sin pasar por el DNS;
//   · si falta, se vuelve a pedir solo, cada vez más espaciado (Let's Encrypt permite 5 fallas por hora por nombre);
//   · un dominio está listo cuando él y su www tienen certificado y la página abre.
const MIN = 60e3;
/** Espera después de cada pedido, en minutos. Dentro de una hora caben 3 pedidos. */
export const ESPERAS = [5, 15, 60, 180, 360, 720, 1440];
export const REVISAR_OK = 6 * 60 * MIN;
const ALERTA_INTENTOS = 3, ALERTA_MS = 2 * 60 * MIN, ALERTA_DNS_MS = 24 * 60 * MIN;

export const ESQUEMA = `CREATE TABLE IF NOT EXISTS dominios_certificados (
  host text PRIMARY KEY, dominio text NOT NULL, estado text NOT NULL DEFAULT 'nuevo', intentos int NOT NULL DEFAULT 0,
  error text, vence timestamptz, pedido timestamptz, proximo timestamptz, mal_desde timestamptz, alertado timestamptz, alertado_por text, dns_fallas int NOT NULL DEFAULT 0, actualizado timestamptz NOT NULL DEFAULT now())`;

/**
 * @param {object} d q(sql, vals), hosts(dominio)→[host], dns(host)→bool, revisar(host)→{estado:'listo'|'sin_certificado'|'sin_conexion'|'pagina_falla', error?, vence?},
 *   pedir(host) crea la ruta si falta y pide el certificado, ahora()
 */
export function crearCertificados({ q, hosts, dns, revisar, pedir, ahora = () => new Date(), log = console.log }) {
  const turnos = new Map(); // un host a la vez: el trabajo del dominio y la vigilancia pueden coincidir

  async function unHost(host, dominio, { soloCertificado = false, estricto = false } = {}) {
    const t = ahora();
    await q(`INSERT INTO dominios_certificados (host, dominio) VALUES ($1,$2) ON CONFLICT (host) DO UPDATE SET dominio=EXCLUDED.dominio`, [host, dominio]);
    const f = (await q('SELECT * FROM dominios_certificados WHERE host=$1', [host])).rows[0];
    // Ya apunta aquí y apenas se va a pedir: empieza otra cuenta (y otra alerta, si tampoco sale el certificado).
    const empieza = (x) => f.estado === 'sin_dns' && x.estado === 'pedido' && f.intentos === 0;
    const otraAlerta = (x) => x.estado === 'listo' || (x.estado === 'pedido' && f.alertado_por === 'sin_dns');
    const guardar = async (x) => (await q(`UPDATE dominios_certificados SET estado=$2, error=$3, vence=$4, intentos=$5, pedido=$6, proximo=$7, mal_desde=$8, alertado=$9, actualizado=$10, alertado_por=$11, dns_fallas=$12 WHERE host=$1 RETURNING *`,
      [host, x.estado, x.error ? String(x.error).slice(0, 300) : null, x.vence || null, x.intentos ?? f.intentos, x.pedido ?? f.pedido, x.proximo ?? null, x.estado === 'listo' ? null : (!empieza(x) && f.mal_desde) || t, otraAlerta(x) ? null : f.alertado, t, otraAlerta(x) ? null : f.alertado_por, x.dns_fallas ?? 0])).rows[0];
    const r = await revisar(host);
    if (soloCertificado && r.estado === 'pagina_falla') r.estado = 'listo';
    // Un certificado de antes puede seguir en el servidor aunque el dominio apunte a otro lado: así todavía no está listo.
    // Al que ya estaba listo no lo tumba una sola consulta de DNS que falló (dos seguidas sí), salvo al volver a asignarlo.
    if (r.estado === 'listo' && !soloCertificado && !(await dns(host))) {
      if (f.estado === 'listo' && !estricto && f.dns_fallas < 1) return guardar({ estado: 'listo', vence: r.vence, intentos: 0, dns_fallas: f.dns_fallas + 1 });
      return guardar({ estado: 'sin_dns', error: 'tiene certificado, pero el dominio todavía no apunta aquí', vence: r.vence, proximo: f.proximo });
    }
    if (r.estado === 'listo') {
      if (f.estado !== 'listo') log(`[certificado] ${host} listo${f.intentos ? ` después de ${f.intentos} pedidos` : ''}`);
      return guardar({ estado: 'listo', vence: r.vence, intentos: 0 });
    }
    // El nombre todavía no apunta aquí: pedirlo solo gastaría los intentos permitidos.
    if (!(await dns(host))) return guardar({ estado: 'sin_dns', error: r.error, proximo: f.proximo }); // conserva la espera: el DNS a veces va y viene
    if (r.estado !== 'sin_certificado') return guardar({ estado: r.estado, error: r.error, vence: r.vence, proximo: f.proximo });
    if (f.proximo && t < new Date(f.proximo)) return guardar({ estado: 'pedido', error: r.error, proximo: f.proximo });
    const intentos = f.intentos + 1, proximo = new Date(t.getTime() + ESPERAS[Math.min(intentos, ESPERAS.length) - 1] * MIN);
    // Se anota antes de pedirlo: si el servicio se reinicia a medio camino, no se pide dos veces seguidas.
    await guardar({ estado: 'pedido', error: r.error, intentos, pedido: t, proximo });
    try { await pedir(host); log(`[certificado] ${host} pedido (${intentos})`); return (await q('SELECT * FROM dominios_certificados WHERE host=$1', [host])).rows[0]; }
    catch (err) { log(`[certificado] ${host} no se pudo pedir: ${err.message}`); return guardar({ estado: 'pedido', error: err.message, intentos, pedido: t, proximo }); }
  }

  const enTurno = (host, fn) => {
    const p = (turnos.get(host) || Promise.resolve()).catch(() => {}).then(fn);
    turnos.set(host, p);
    p.catch(() => {}).finally(() => { if (turnos.get(host) === p) turnos.delete(host); });
    return p;
  };

  /** Revisa el dominio y su www, y pide lo que falte. {dominio, listo, hosts:[...]} */
  async function asegurar(dominio, op = {}) {
    const filas = [];
    for (const h of hosts(dominio)) filas.push(await enTurno(h, () => unHost(h, dominio, op)));
    return resumen(dominio, filas);
  }
  function resumen(dominio, filas) {
    const listo = filas.length > 0 && filas.every((f) => f.estado === 'listo');
    return { dominio, listo, falta_www: !listo && filas.length > 1 && filas[0].estado === 'listo' && filas[1].estado === 'sin_dns',
      hosts: filas.map((f) => ({ host: f.host, estado: f.estado, intentos: f.intentos, error: f.error, vence: f.vence, proximo: f.proximo })) };
  }

  /** Lo guardado, sin volver a revisar; null si nunca se ha visto. */
  async function guardado(dominio) {
    const hs = hosts(dominio), r = (await q('SELECT * FROM dominios_certificados WHERE host = ANY($1)', [hs])).rows;
    return r.length === hs.length ? resumen(dominio, hs.map((h) => r.find((x) => x.host === h))) : null;
  }

  /** Repasa los dominios que tocan: los que no están listos siempre, los listos cada 6 horas. */
  async function vigilar(dominios, { soloCertificado = () => false, estricto = () => false } = {}) {
    const out = [];
    for (const d of [...new Set(dominios)]) {
      try {
        const g = await guardado(d);
        const viejo = g?.listo && (await q(`SELECT 1 FROM dominios_certificados WHERE host = ANY($1) AND (actualizado < $2 OR vence < $3)`, [hosts(d), new Date(ahora().getTime() - REVISAR_OK), new Date(ahora().getTime() + 864e5)])).rowCount;
        out.push(g?.listo && !viejo && !estricto(d) ? g : await asegurar(d, { soloCertificado: soloCertificado(d), estricto: estricto(d) }));
      } catch (err) { log(`[certificado] ${d}: ${err.message}`); out.push({ dominio: d, listo: false, error: err.message, hosts: [] }); }
    }
    return out;
  }

  /** Los que ya necesitan que una persona los vea. Se repiten hasta que la API dice que ya avisó (alertasVistas). */
  async function alertas() {
    const t = ahora();
    const r = await q(`SELECT host, dominio, estado, intentos, error, mal_desde FROM dominios_certificados WHERE alertado IS NULL AND estado NOT IN ('listo','nuevo')
      AND ((estado<>'sin_dns' AND (intentos >= $1 OR mal_desde < $2)) OR (estado='sin_dns' AND mal_desde < $3)) ORDER BY host`,
    [ALERTA_INTENTOS, new Date(t.getTime() - ALERTA_MS), new Date(t.getTime() - ALERTA_DNS_MS)]);
    return r.rows;
  }
  const alertasVistas = (hs) => q(`UPDATE dominios_certificados SET alertado=$2, alertado_por=estado WHERE host = ANY($1) AND estado<>'listo'`, [hs, ahora()]);
  return { asegurar, vigilar, guardado, alertas, alertasVistas };
}
