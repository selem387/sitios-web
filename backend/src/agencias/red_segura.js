// Abrir la página que pegó una persona, sin que sirva para asomarse a la red de adentro (29-dic-2026): la dirección se revisa al conectar, no
// antes, para que un nombre que cambia de dirección a medio camino tampoco pase. Solo http y https, por sus puertos de siempre y con tope de tamaño.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import zlib from 'node:zlib';

const V4 = [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]];
const adentro = new net.BlockList();
for (const [r, n] of V4) adentro.addSubnet(r, n, 'ipv4');
const afuera6 = new net.BlockList();
afuera6.addSubnet('2000::', 3, 'ipv6');
const malas6 = new net.BlockList();
for (const [r, n] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16]]) malas6.addSubnet(r, n, 'ipv6');
/** ¿Es una dirección de internet, y no de una red privada, de esta máquina o de la nube? */
export function esPublica(ip) {
  const v = net.isIP(ip);
  if (v === 4) return !adentro.check(ip, 'ipv4');
  return v === 6 && afuera6.check(ip, 'ipv6') && !malas6.check(ip, 'ipv6');
}
const amable = (m) => Object.assign(new Error(m), { amable: true });

function resolver(host, opts, cb) {
  dns.lookup(host, { ...opts, all: true }, (e, l) => {
    if (e) return cb(e);
    if (!l.length || l.some((x) => !esPublica(x.address))) return cb(amable('Esa dirección no es una página de internet.'));
    return opts.all ? cb(null, l) : cb(null, l[0].address, l[0].family);
  });
}

function una(u, { max, tope, lookup }) {
  return new Promise((ok, no) => {
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.get(u, { lookup, agent: false, headers: { 'user-agent': 'Mozilla/5.0 (compatible; TimeWinsBot/1.0; +https://timewins.ai)', accept: 'text/html,application/xhtml+xml,image/*;q=0.8,*/*;q=0.5', 'accept-language': 'es-MX,es;q=0.9', 'accept-encoding': 'gzip, br' } }, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.destroy(); return ok({ a: r.headers.location }); }
      const z = { gzip: zlib.createGunzip, br: zlib.createBrotliDecompress }[String(r.headers['content-encoding'] || '').toLowerCase()], sale = z ? r.pipe(z()) : r, partes = [];
      let n = 0;
      const fin = (corta) => ok({ status: r.statusCode, tipo: String(r.headers['content-type'] || '').split(';')[0].toLowerCase(), cuerpo: Buffer.concat(partes), corta });
      sale.on('data', (d) => { n += d.length; partes.push(d); if (n > max) { fin(true); req.destroy(); } });
      sale.on('end', () => fin(false)); sale.on('error', no); r.on('error', no);
    });
    const reloj = setTimeout(() => req.destroy(new Error('tardó demasiado')), tope);
    req.on('error', no); req.on('close', () => clearTimeout(reloj));
  });
}

/** Abre una dirección de internet. Cada salto se revisa igual que el primero. → { url, status, tipo, cuerpo: Buffer, corta } */
export async function abrir(direccion, { max = 2_000_000, tope = 12000, saltos = 5, lookup = resolver, pedir = una } = {}) {
  let u = new URL(direccion);
  for (let i = 0; i <= saltos; i++) {
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || (u.port && !['80', '443'].includes(u.port))) throw amable('Esa dirección no es una página de internet.');
    const ip = u.hostname.replace(/^\[|\]$/g, '');
    if (net.isIP(ip) && !esPublica(ip)) throw amable('Esa dirección no es una página de internet.');
    const r = await pedir(u, { max, tope, lookup });
    if (!r.a) return { url: u.href, ...r };
    u = new URL(r.a, u);
  }
  throw amable('Esa página manda de un lado a otro y no se pudo abrir.');
}

/** abrir() con la forma de fetch, para las piezas que ya usaban fetch. */
export async function comoFetch(direccion, { max = 2_000_000 } = {}) {
  const r = await abrir(direccion, { max });
  return new Response([204, 304].includes(r.status) ? null : r.cuerpo, { status: r.status, headers: { 'content-type': r.tipo } });
}
