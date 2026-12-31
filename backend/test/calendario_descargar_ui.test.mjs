// En Chrome de verdad: abre un día y toca "Guardar video" y "Copiar texto", como un iPhone, como un Android y en computadora. Se salta si no hay Chrome.
process.env.NODE_ENV = 'test';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { abrirYEsperar } from './ayuda/cdp.mjs';
import { paginaCalendario } from '../src/calendario/pagina.js';
import { PLANES } from '../src/calendario/precio_del_dia.js';

const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find((p) => p && fs.existsSync(p));
const PUNTO = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', texto = '¡Hoy hay café!\n\nVen por el tuyo\n#Mérida';
const cal = { token: 'T', negocio: 'Café Sol', mes: '2027-02', color: '#1b2452', logo: null, flotante: false, publicaciones: [{ dia: 1, video: '/v.mp4', imagen: PUNTO, texto, redes: ['facebook', 'instagram'] }, { dia: 2, video: null, imagen: PUNTO, texto: 'Dos', redes: ['facebook'] }] };
/** El celular que se finge: su nombre, si se toca con el dedo y lo que contesta su menú de compartir en cada intento. */
const finge = ({ ua, tactil, comparte }) => `<script>window.van=[];const pon=(k,v)=>Object.defineProperty(navigator,k,{value:v,configurable:true});pon('userAgent',${JSON.stringify(ua)});const mm=matchMedia.bind(window);window.matchMedia=(q)=>/pointer:coarse/.test(q)?{matches:${tactil}}:mm(q);
pon('canShare',${comparte ? '()=>true' : 'undefined'});const r=${JSON.stringify(comparte || [])};pon('share',${comparte ? "async(d)=>{van.push(d.files[0].name+' '+d.files[0].type+' '+d.files[0].size);const e=r.shift();if(e)throw new DOMException('x',e)}" : 'undefined'});pon('clipboard',{writeText:async(t)=>{window.copiado=t}});</script>`;
const PRUEBA = `<script>(async()=>{const d=document.body.dataset,$=(s)=>document.querySelector(s),ver=async(f)=>{for(let i=0;i<100;i++){if(f())return;await new Promise(r=>setTimeout(r,50))}},listo=()=>ver(()=>!$('[aria-busy=true]'));
try{$('[data-i="0"]').click();const b=$('.baja'),c=$('.copia'),o=$('.otra'),t=$('.texto'),alto=(e)=>e.getBoundingClientRect().height;
d.botones=[b,c,o].filter(e=>e.offsetParent).map(e=>e.textContent).join('|');d.toque=[b,c,o].filter(e=>e.offsetParent).every(e=>alto(e)>=46)?'bien':'chico';
d.ancho=t.scrollWidth<=t.clientWidth+1&&[b,c].every(e=>e.scrollWidth<=e.clientWidth+1)&&b.getBoundingClientRect().right<=c.getBoundingClientRect().left?'cabe':'se sale';
d.liga=b.getAttribute('href');c.click();await ver(()=>$('.dice').textContent);d.copio=$('.dice').textContent;d.copiado=window.copiado;
const q=o.offsetParent&&o.textContent==='Compartir'?o:o.offsetParent?b:null;if(q){q.click();await ver(()=>van.length===1);await listo();await new Promise(r=>setTimeout(r,50));d.uno=q.textContent;q.click();await ver(()=>van.length===2);await new Promise(r=>setTimeout(r,50));d.dos=q.textContent;d.dice=$('.dice').textContent}
d.van=van.join('|');$('.sig').click();d.otro=b.textContent+' '+b.getAttribute('href')}catch(e){d.error=e.message}d.fin='1'})()</script>`;

const CASOS = {
  iPhone: [{ ua: 'Mozilla/5.0 (iPhone)', tactil: true, comparte: ['NotAllowedError', null] }, { ancho: 390, botones: 'Guardar video|Copiar texto|Descargar el archivo', uno: 'Ya está, toca para guardarlo', dos: 'Guardar video' }],
  Android: [{ ua: 'Mozilla/5.0 (Linux; Android 15)', tactil: true, comparte: ['NotAllowedError', null] }, { ancho: 360, botones: 'Guardar video|Copiar texto|Compartir', uno: 'Ya está, toca para compartirlo', dos: 'Compartir' }],
  computadora: [{ ua: 'Mozilla/5.0 (Windows NT 10.0)', tactil: false, comparte: null }, { ancho: 1200, botones: 'Guardar video|Copiar texto' }],
};
for (const [nombre, [celular, x]] of Object.entries(CASOS)) test(`en Chrome, como ${nombre}`, { skip: !CHROME && 'sin Chrome' }, async () => {
  const pedidos = [];
  const srv = http.createServer((q, r) => {
    if (q.url === '/') { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(paginaCalendario(cal, PLANES, { guarda: true, equipo: true }).replace('<head>', `<head>${finge(celular)}`).replace('</body>', `${PRUEBA}</body>`)); }
    if (/descargar/.test(q.url)) { pedidos.push(q.url); r.setHeader('content-type', 'video/mp4'); r.setHeader('content-disposition', 'attachment; filename="cafe-sol-dia-1.mp4"'); return r.end('video'); }
    r.statusCode = 404; r.end();
  });
  await new Promise((s) => srv.listen(0, '127.0.0.1', s));
  try {
    const d = JSON.parse(await abrirYEsperar(CHROME, `http://127.0.0.1:${srv.address().port}/`, `document.body?.dataset.fin === '1' && JSON.stringify(document.body.dataset)`, { ancho: x.ancho }));
    assert.equal(d.error, undefined); assert.deepEqual([d.botones, d.toque, d.ancho, d.liga], [x.botones, 'bien', 'cabe', '/calendario/T/descargar/1?eq=1']);
    assert.deepEqual([d.copio, d.copiado], ['Texto copiado', texto]); assert.equal(d.otro, 'Guardar imagen /calendario/T/descargar/2?eq=1');
    if (!celular.comparte) return assert.deepEqual([d.van, pedidos], ['', []]);
    assert.deepEqual([d.uno, d.dos, d.dice], [x.uno, x.dos, 'Listo.']); assert.equal(d.van, Array(2).fill('cafe-sol-dia-1.mp4 video/mp4 5').join('|')); assert.deepEqual(pedidos, ['/calendario/T/descargar/1?eq=1'], 'el segundo toque no lo baja otra vez');
  } finally { srv.closeAllConnections?.(); srv.close(); }
});
