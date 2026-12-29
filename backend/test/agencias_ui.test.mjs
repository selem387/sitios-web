// Las pantallas de plataforma.timewins.ai en Chrome de verdad, en celular y en computadora: que nada se salga, que cada campo tenga su nombre, que un
// doble toque no mande dos veces y que la página se actualice sola cuando termina. Se salta si no hay Chrome.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { abrirYEsperar } from './ayuda/cdp.mjs';
import * as V from '../src/agencias/pagina.js';

const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find((p) => p && fs.existsSync(p));
const LARGO = 'ClinicaDentalInternacionalDeEspecialidadesOdontologicasDelNorteDeMexico', a = { clave: 'intiviso', nombre: 'Agencia con un nombre bastante largo para la barra', wa: '6145559999', maximo_dia: 5, sitio: 'https://a.mx', personas: ['persona.con.un.correo.muy.largo@agencia-de-prueba-larguisima.mx'], clientes: 2 }, x = { general: true, varias: true };
const c = { clave: 'aaaaaaaaaaaa', estado: 'revisar', entrada: LARGO, texto: LARGO, avisos: ['No pudimos leer sus redes. Usamos lo demás.'], fotos: [{ clave: 'f', url: 'data:,' }], opciones: [{ nombre: LARGO, direccion: 'Avenida de las Américas 1500, 31000 Chihuahua, Chih., México', tipo: 'Dentista', maps_url: 'https://maps.google.com/?cid=1' }], paso: 'calendario', falta: null, motivo: 'Solo encontramos 2 fotos que sirven.',
  datos: { nombre: LARGO, giro: 'Dentista', ciudad: 'Chihuahua', telefono: '6145550001', whatsapp: '6145550003', web: `https://${LARGO.toLowerCase()}.mx/inicio`, redes: { tiktok: 'https://www.tiktok.com/@sol' }, de: { web: 'internet' } } };
const pags = [1, 2, 3].map((numero) => ({ numero, url: 'https://timewins.site/p/x/1?eq=1', cambiar: 'https://timewins.site/p/x/1/editar?eq=1' })), pubs = Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, imagen: 'data:,', video: i % 2 ? 'https://v.test/a.mp4' : null, texto: `${LARGO} texto`, haciendo: i === 3 })), m = { texto: `Hola\nhttps://timewins.site/p/abc123/abcdefg${LARGO}`, wa: 'https://wa.me/52' }, vivo = { url: '/estado', v: 'uno', cada: 300 };
/** Con los cambios desplegados, que es cuando más cosas hay en la pantalla. */
const abre = (h) => h.replace(/<details>/g, '<details open>');
const PANTALLAS = { sin: () => V.sinAcceso(a.personas[0]), agencias: () => V.elegirAgencia([a], x), lista: () => V.lista(a, [{ ...c, nombre: LARGO, ciudad: 'Chihuahua' }, { ...c, estado: 'enviado', nombre: 'Otro' }], x), vacia: () => V.lista(a, [], x), nuevo: () => V.nuevo(a, x, { falta: 'perfil', entrada: LARGO }), cual: () => V.cual(a, { ...c, estado: 'elegir' }, x), revisar: () => V.revisar(a, c, x, { mal: { whatsapp: 'Escribe los 10 dígitos del celular.' } }),
  haciendo: () => V.haciendo(a, { ...c, estado: 'preparando' }, x, vivo, { avance: { hechas: 3, total: 30 }, paginas: pags }), detenido: () => V.detenido(a, { ...c, estado: 'detenido', falta: 'fotos' }, x, { paginas: pags }), tope: () => V.detenido(a, { ...c, estado: 'detenido', falta: 'tope' }, x, { paginas: pags }), listo: () => abre(V.listo(a, { ...c, estado: 'listo' }, x, { paginas: pags, publicaciones: pubs, aviso: 'Listo', otro: { nombre: LARGO, folio: 'abc123' } })), mandar: () => V.mandar(a, { ...c, estado: 'aprobado' }, x, { m, hizo: [], paginas: pags, publicaciones: pubs }), enviado: () => V.mandar(a, { ...c, estado: 'enviado' }, x, { m, hizo: ['Abrió su liga una vez.', `Pidió un cambio: «${LARGO}»`], nuevas: { id: 1, dias: [1, 2, 3] }, paginas: pags, publicaciones: pubs }), accesos: () => V.agencias([a, { ...a, clave: 'prueba', personas: [] }], x) };
/** Mide desde adentro de la página, sin tocarla. */
const MIDE = `(() => { if (document.readyState !== 'complete') return false; const e = document.documentElement, fuera = [...document.querySelectorAll('main *, header *')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).slice(0, 3).map((x) => x.tagName + '.' + x.className);
  const nombre = (x) => x.labels?.length || x.getAttribute('aria-label'), sin = [...document.querySelectorAll('input:not([type=hidden]),textarea')].filter((x) => !nombre(x)).map((x) => x.name), ids = [...document.querySelectorAll('[id]')].map((x) => x.id), chicos = [...document.querySelectorAll('button,.b1,.b2,summary,input:not([type=hidden])')].filter((x) => x.offsetHeight && x.offsetHeight < 24).map((x) => x.textContent || x.name);
  return JSON.stringify({ cabe: e.scrollWidth <= innerWidth, fuera, sin, repetidos: ids.filter((x, i) => ids.indexOf(x) !== i), chicos, h1: document.querySelectorAll('h1').length, estilo: getComputedStyle(document.body).backgroundColor }); })()`;

async function servidor(html, mas = {}) {
  const pedidos = [], s = http.createServer((q, r) => { pedidos.push(`${q.method} ${q.url}`); if (mas[q.url]) return mas[q.url](q, r); const f = { '/estilo.css': 'text/css', '/app.js': 'text/javascript' }[q.url]; if (f) { r.setHeader('content-type', f); return r.end(fs.readFileSync(new URL(`../src/agencias${q.url}`, import.meta.url))); } r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(html()); });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${s.address().port}/`, pedidos, cerrar: () => { s.closeAllConnections(); s.close(); } };
}
test('En Chrome: ninguna pantalla se sale ni deja un campo sin nombre', { skip: !CHROME && 'sin Chrome' }, async () => {
  const bien = { cabe: true, fuera: [], sin: [], repetidos: [], chicos: [], h1: 1, estilo: 'rgb(250, 250, 250)' }, mal = {}, cola = Object.entries(PANTALLAS).flatMap(([k, f]) => [360, 1200].map((ancho) => [k, f, ancho]));
  const una = async () => {
    for (let x; (x = cola.shift());) {
      const [k, f, ancho] = x, s = await servidor(() => f().replace(/ data-estado="[^"]*"/, ''));
      try { const r = JSON.parse(await abrirYEsperar(CHROME, s.url, MIDE, { ancho })); if (JSON.stringify(r) !== JSON.stringify(bien)) mal[`${k} a ${ancho}`] = r; } finally { s.cerrar(); }
    }
  };
  await Promise.all([una(), una(), una()]);
  assert.deepEqual(mal, {});
});
test('En Chrome: un doble toque manda una sola vez, y al terminar se actualiza sola', { skip: !CHROME && 'sin Chrome' }, async () => {
  const lento = await servidor(() => V.nuevo(a, x, { entrada: 'Café' }).replace('</body>', '<script>addEventListener("load",()=>{const b=document.querySelector("main form button");b.click();b.click();setTimeout(()=>{b.click();document.body.dataset.fin=b.textContent},150)})</script></body>'), { '/a/intiviso/nuevo': (q, r) => setTimeout(() => { r.statusCode = 204; r.end(); }, 600) });
  try { assert.equal(await abrirYEsperar(CHROME, lento.url, "document.body.dataset.fin || false", { ancho: 360 }), 'Buscando'); await new Promise((ok) => setTimeout(ok, 700)); assert.equal(lento.pedidos.filter((p) => p === 'POST /a/intiviso/nuevo').length, 1); } finally { lento.cerrar(); }
  let v = 0; const vivo_ = await servidor(() => (v < 2 ? V.esperando(a, { ...c, estado: 'buscando' }, x, vivo) : V.cual(a, { ...c, estado: 'elegir' }, x)), { '/estado': (q, r) => { v++; r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ v: v < 2 ? 'uno' : 'dos' })); } });
  try { assert.equal(await abrirYEsperar(CHROME, vivo_.url, "/¿Es este\\?/.test(document.body.textContent) && document.querySelector('h1').textContent", { ancho: 360 }), '¿Es este?'); } finally { vivo_.cerrar(); }
});
