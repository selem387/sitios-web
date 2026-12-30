// Los pasos para poner un dominio en un sitio. Las piezas de afuera llegan por parámetro para poder probarlos.
const dormirDe = (ms) => new Promise((r) => setTimeout(r, ms));

/** Estados finales: 'listo' (certificado del dominio y de www, y abre) · 'espera_certificado' (lo sigue la vigilancia) · 'error'. */
export async function ejecutarTrabajo({ dominio, sesion_id, logo_url, modo, dnsCliente }, { DNS, P, certificados, guardar, dormir = dormirDe, vueltasDns = 90, vueltasCert = 40 }) {
  const pasos = [];
  const paso = async (nombre, datos = {}) => { pasos.push({ paso: nombre, t: new Date().toISOString(), ...datos }); await guardar({ estado: 'en_curso', pasos }); };
  try {
    const raiz = DNS.partes(dominio).nombre === '@';
    const hosts = raiz ? [dominio, `www.${dominio}`] : [dominio];
    // 1) Proveedor DNS y acceso a la zona. dns='cliente': el dueño ya cambió sus registros; aquí no se tocan.
    if (dnsCliente) await paso('validado', { proveedor: 'cliente', ips: await DNS.dnsPublico(dominio) });
    else { const z = await DNS.registros(dominio); await paso('validado', { proveedor: z.proveedor, zona: z.zona, registros: z.registros.length }); }
    // 2) Qué sitio enseña el dominio.
    const m = await P.mapearDominio(dominio, sesion_id, logo_url, modo);
    const modoReal = m.modo || modo;
    await paso('mapeo', { modo: modoReal });
    // 3) Rutas SIN certificado todavía: pedirlo antes de que el DNS apunte aquí lo hace fallar.
    await paso('easypanel', await P.easypanelDominios(hosts));
    // 4) DNS.
    if (dnsCliente) await paso('dns', { omitido: 'lo configuró el cliente' });
    else await paso('dns', await DNS.apuntar(dominio));
    // 5) Propagación del dominio y de su www (el www de un cliente puede faltar: no detiene al dominio).
    let visto = false;
    for (let i = 0; i < vueltasDns; i++) {
      visto = (await DNS.apuntaAqui(dominio)) && (dnsCliente || !raiz || await DNS.apuntaAqui(`www.${dominio}`));
      if (visto) break;
      await dormir(20000);
    }
    await paso('propagacion', { listo: visto });
    // 6) Certificado del dominio y de www, y que la página abra con él. Solo entonces está listo.
    let r = null;
    for (let i = 0; i < vueltasCert; i++) {
      r = await certificados.asegurar(dominio, { estricto: true });
      if (r.listo || r.falta_www) break;
      await dormir(15000);
    }
    const resultado = { url: `https://${dominio}/`, modo: modoReal, hosts: r.hosts, ...(r.falta_www ? { falta_www: true } : {}) };
    await paso(r.listo ? 'listo' : 'espera_certificado', { hosts: r.hosts.map((h) => `${h.host}: ${h.estado}`) });
    await guardar({ estado: r.listo ? 'listo' : 'espera_certificado', pasos, resultado });
    return { estado: r.listo ? 'listo' : 'espera_certificado', pasos, resultado };
  } catch (e) {
    await guardar({ estado: 'error', pasos, error: String(e.message).slice(0, 1000) });
    console.error('dominio', dominio, e);
    return { estado: 'error', pasos, error: e.message };
  }
}
