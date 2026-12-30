// Revisa un nombre entrando directo a nuestro servidor (sin DNS): certificado válido para ese nombre y página que abre.
import https from 'node:https';

const SIN_CERT = /CERT|SELF_SIGNED|certificate|ALTNAME|unrecognized name/i;

function pedir(host, ruta, { ip, puerto = 443, ca, timeout = 20000 }) {
  return new Promise((ok, mal) => {
    let cert = null;
    const r = https.request({ host: ip, port: puerto, servername: host, path: ruta, method: 'GET', agent: false, ca, headers: { host, 'user-agent': 'revision-certificado', accept: 'text/html' }, rejectUnauthorized: true, timeout }, (res) => {
      const p = []; let n = 0;
      res.on('data', (d) => { n += d.length; if (n < 8e6) p.push(d); });
      res.on('end', () => ok({ codigo: res.statusCode, a: res.headers.location || '', texto: Buffer.concat(p).toString('utf8'), cert }));
      res.on('error', mal);
    });
    r.on('socket', (s) => s.once('secureConnect', () => { try { cert = s.getPeerCertificate(); } catch { /* sin datos */ } }));
    r.on('timeout', () => r.destroy(new Error('no contestó a tiempo')));
    r.on('error', mal);
    r.end();
  });
}

/** @returns {{estado:'listo'|'sin_certificado'|'sin_conexion'|'pagina_falla', error?, vence?, codigo?}} */
export async function revisarHost(host, { ip, puerto, ca, timeout, patron = /<\/html>/i } = {}) {
  let r;
  try { r = await pedir(host, '/', { ip, puerto, ca, timeout }); }
  catch (e) {
    const causa = [e.code, e.message].filter(Boolean).join(' ').slice(0, 200);
    return { estado: SIN_CERT.test(causa) ? 'sin_certificado' : 'sin_conexion', error: causa };
  }
  const vence = r.cert?.valid_to ? new Date(r.cert.valid_to) : null;
  if (r.codigo === 200 && patron.test(r.texto)) return { estado: 'listo', vence, codigo: 200 };
  // www manda al dominio sin www; con certificado propio eso es lo correcto.
  if (host.startsWith('www.') && [301, 302, 307, 308].includes(r.codigo) && r.a.startsWith(`https://${host.slice(4)}`)) return { estado: 'listo', vence, codigo: r.codigo };
  // Las direcciones propias (chat, panel) mandan a iniciar sesión: con su certificado, abren bien.
  if (!host.startsWith('www.') && [301, 302, 303, 307, 308].includes(r.codigo) && /^(https:\/\/|\/)/.test(r.a)) return { estado: 'listo', vence, codigo: r.codigo };
  return { estado: 'pagina_falla', error: `la página contestó ${r.codigo}`, vence, codigo: r.codigo };
}
