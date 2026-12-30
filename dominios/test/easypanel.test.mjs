// Lo que se le manda a Easypanel para volver a pedir un certificado, con sus reglas de campos (updateDomain, 30-dic-2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const ACEPTA = ['certificateResolver', 'host', 'https', 'id', 'middlewares', 'path', 'wildcard', 'destinationType', 'serviceDestination'];
const DESTINO = ['composeService', 'path', 'port', 'projectName', 'protocol', 'serviceName'];
test('apaga y prende HTTPS sin cambiar lo demás de la ruta; si prender falla de paso, insiste; si no hay ruta, la crea', async (t) => {
  const fila = { certificateResolver: '', destinationType: 'service', host: 'uno.mx', https: true, id: 'a1', middlewares: ['m'], path: '/', wildcard: false, extra: 'x', serviceDestination: { path: '/', port: 4000, projectName: 'sitios-web', protocol: 'http', serviceName: 'api', otro: 1 } };
  const vistos = []; let fallas = 1;
  const srv = http.createServer((q, s) => { let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => {
    s.setHeader('content-type', 'application/json');
    if (q.method === 'GET') return s.end(JSON.stringify({ json: [fila] }));
    const x = JSON.parse(b).json; vistos.push([q.url.split('/').pop(), x]);
    if (x.https && fallas-- > 0) { s.statusCode = 500; return s.end('{}'); }
    fila.https = x.https; return s.end(JSON.stringify({ json: null }));
  }); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); t.after(() => srv.close());
  Object.assign(process.env, { EASYPANEL_URL: `http://127.0.0.1:${srv.address().port}`, EASYPANEL_TOKEN: 't' });
  const P = await import('../src/proveedores.js');
  await P.easypanelPedirCertificado('uno.mx');
  assert.deepEqual(vistos.map(([p, x]) => [p, x.https]), [['domains.updateDomain', false], ['domains.updateDomain', true], ['domains.updateDomain', true]]);
  for (const [, x] of vistos) {
    assert.deepEqual(Object.keys(x).filter((k) => !ACEPTA.includes(k)), []); assert.deepEqual(Object.keys(x.serviceDestination).filter((k) => !DESTINO.includes(k)), []);
    assert.equal(x.id, 'a1'); assert.equal(x.serviceDestination.port, 4000); assert.deepEqual(x.middlewares, ['m']); assert.equal(x.certificateResolver, 'letsencrypt');
  }
  vistos.length = 0; await P.easypanelPedirCertificado('nuevo.mx'); assert.equal(vistos[0][0], 'domains.createDomain'); assert.equal(vistos[0][1].https, true);
  vistos.length = 0; await P.easypanelDominios(['uno.mx', 'otro.mx']); assert.deepEqual(vistos.map(([p, x]) => [p, x.host, x.https]), [['domains.createDomain', 'otro.mx', false]]);
});
