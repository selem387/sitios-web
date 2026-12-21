// Imagen del menú para imprimir o compartir (19-dic-2026, pedido de Sebastián, caso La Trankera).
// Desde el panel, el dueño de un restaurante arma una imagen de su menú con el look de su página (colores, letras y
// logo) y TODOS sus platillos, en una página carta o en dos según cuántos tenga. Sale en PNG (una imagen por página,
// 1700×2200 px = carta a 200 dpi, se lee bien impresa y con zoom en el celular) y en un PDF carta para imprimir.
//
// Cómo se saca el look: el HTML de la imagen lleva la página del sitio en un iframe escondido (sin scripts ni fotos) y
// lee de ahí, con getComputedStyle, el fondo, el color del texto, el de los títulos, el de los botones y las letras de
// títulos, categorías y platillos. Así respeta los cambios que el dueño pidió después (p. ej. "letra azul").
// Cómo decide 1 o 2 páginas: primero intenta que todo quepa en una sola con letra de al menos 15 px (≈11 pt impreso);
// si no cabe, reparte las secciones en 2 (o más, solo con menús enormes) con letra de al menos 13 px.
// El render lo hace el servicio render (Chromium): /v1/imagen con el HTML.
import QRCode from 'qrcode';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { config } from '../../config.js';
import { precioMenu, sinGritar, esSeccionPromo } from './menu_formal.js';

export const ANCHO = 850; // px CSS de una hoja carta (8.5 in a 100 px/in); el render la saca a 2x
export const ALTO = 1100;
export const MIN_UNA = 15; // letra mínima del platillo para dejarlo en una sola página
export const MIN_VARIAS = 13; // letra mínima con 2 o más páginas
export const SECCION_DESTACADOS = 'Lo más pedido';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const limpio = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** "50" → "$50"; "50 / 90" → "$50 / $90"; lo que ya trae signo o texto se deja como está. */
export function precioTexto(p) {
  const t = limpio(p);
  if (!t) return '';
  if (/\$|mxn|usd|pesos/i.test(t)) return t;
  if (/^\d[\d,.]*(\s*[-/y]\s*\d[\d,.]*)*$/i.test(t)) return t.replace(/\d[\d,.]*/g, (n) => `$${n}`);
  return t;
}

/**
 * Secciones del menú del panel (v2 o viejo) listas para imprimir: [{titulo, items:[{nombre, precio, descripcion, foto}]}].
 * Van todas las de la carta; de "Lo más pedido" solo los platillos con precio que no están en la carta.
 * Desde el 20-dic-2026 (buenas prácticas de menú): precios sin "$" ni centavos, sin mayúsculas gritonas, las promociones
 * del panel primero (promociones) y luego las secciones de promoción o combo; cada platillo lleva su foto si tiene
 * (sin repetir la misma foto).
 */
export function seccionesMenu(menu, { promociones = [] } = {}) {
  const out = [];
  const clave = (t) => limpio(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const enCarta = new Set();
  for (const s of menu?.secciones || []) if (!s.solo_destacados) for (const i of s.items || []) enCarta.add(clave(i.nombre));
  const vistas = new Set();
  const foto = (f) => { const u = f && typeof f === 'object' ? f.img || f.url : null; if (!u || !/^https?:\/\//.test(u) || vistas.has(u)) return null; vistas.add(u); return u; };
  const promos = (promociones || []).map((p) => ({ nombre: sinGritar(p.titulo), precio: precioMenu(p.precio), descripcion: sinGritar(p.descripcion), foto: foto(p.foto) })).filter((p) => p.nombre);
  const todas = menu?.secciones || [];
  const promoSec = (s) => !s.solo_destacados && esSeccionPromo(s.seccion);
  for (const s of [...todas.filter(promoSec), ...todas.filter((x) => !promoSec(x))]) {
    let items = (s.items || []).map((i) => ({ nombre: sinGritar(i.nombre), precio: precioMenu(i.precio), descripcion: sinGritar(i.descripcion), foto: foto(i.foto) })).filter((i) => i.nombre);
    // "Solo en Lo más pedido" (19-dic-2026, La Trankera real): ahí quedan muchas fotos sueltas con nombre de foto y sin precio
    // ("Tortas", "Coca-Cola con lima y hielo"). En el menú impreso solo van las que tienen precio, sin repetir y sin las que
    // ya están en la carta.
    if (s.solo_destacados) {
      const vistos = new Set();
      items = items.filter((i) => { const k = `${clave(i.nombre)}|${i.precio}`; if (!i.precio || enCarta.has(clave(i.nombre)) || vistos.has(k)) return false; vistos.add(k); return true; });
    }
    if (!items.length) continue;
    out.push({ titulo: s.solo_destacados ? SECCION_DESTACADOS : sinGritar(s.seccion) || 'Menú', items });
  }
  // La de solo destacados al final (si existe); las promociones del panel, primero.
  return [...(promos.length ? [{ titulo: 'Promociones', items: promos }] : []), ...out.filter((s) => s.titulo !== SECCION_DESTACADOS), ...out.filter((s) => s.titulo === SECCION_DESTACADOS)];
}

/** Peso aproximado (renglones) de un platillo, para repartir entre páginas. */
export const pesoItem = (i) => 1 + (i.descripcion ? 0.75 * Math.ceil(i.descripcion.length / 48) : 0);
export const PESO_TITULO = 2;

/**
 * Reparte las secciones en k páginas con peso parecido, en orden. Una sección se parte entre dos páginas solo si de
 * cada lado quedan al menos 2 platillos; la parte que sigue lleva "(continúa)".
 * La misma función corre en el navegador (se manda como texto en el HTML).
 */
export function repartir(secciones, k) {
  const peso = (i) => 1 + (i.descripcion ? 0.75 * Math.ceil(i.descripcion.length / 48) : 0);
  const suma = (items) => items.reduce((b, i) => b + peso(i), 0);
  const total = secciones.reduce((a, s) => a + 2 + suma(s.items), 0);
  const meta = (total / k) * 1.04;
  const paginas = [[]];
  let acum = 0;
  for (const s of secciones) {
    let items = s.items.slice(), cont = false;
    while (items.length) {
      const pg = paginas[paginas.length - 1];
      const resto = 2 + suma(items);
      const ultima = paginas.length >= k;
      if (ultima || acum + resto <= meta || (!pg.length && resto <= meta)) {
        pg.push({ titulo: s.titulo, cont, items });
        acum += resto; items = [];
        if (!ultima && acum >= meta * 0.94) { paginas.push([]); acum = 0; }
        break;
      }
      // No cabe completa: entran n platillos en lo que queda de esta página.
      let n = 0, w = acum + 2;
      while (n < items.length && w + peso(items[n]) <= meta) { w += peso(items[n]); n++; }
      if (n >= 2 && items.length - n >= 2) {
        pg.push({ titulo: s.titulo, cont, items: items.slice(0, n) });
        items = items.slice(n); cont = true;
      } else if (!pg.length) {
        pg.push({ titulo: s.titulo, cont, items }); acum += resto; items = [];
      }
      paginas.push([]); acum = 0;
    }
  }
  return paginas.filter((p) => p.length);
}

/** La página del sitio sin scripts, iframes, videos ni fotos (solo para leer sus estilos), con su dirección base. */
export function sitioParaEstilos(html, baseUrl) {
  let h = String(html || '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<(iframe|video|audio|object|embed)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<link\b[^>]*rel=["']?(preload|prefetch|modulepreload)[^>]*>/gi, '')
    .replace(/<img\b([^>]*?)\ssrcset=("[^"]*"|'[^']*')/gi, '<img$1')
    .replace(/<img\b([^>]*?)\ssrc=/gi, '<img$1 data-src=')
    .replace(/<source\b[^>]*>/gi, '');
  if (baseUrl) h = /<head[^>]*>/i.test(h) ? h.replace(/<head([^>]*)>/i, `<head$1><base href="${esc(baseUrl)}">`) : `<base href="${esc(baseUrl)}">${h}`;
  return h;
}

/** Ligas a Google Fonts y reglas @font-face de la página, para que la imagen use las mismas letras. */
export function letrasDelSitio(html) {
  const h = String(html || '');
  const links = [...h.matchAll(/<link\b[^>]*href=["']([^"']*fonts\.(?:googleapis|bunny)\.[^"']*)["'][^>]*>/gi)].map((m) => m[1].replace(/&amp;/g, '&'));
  const caras = [];
  for (const m of h.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) for (const f of m[1].matchAll(/@font-face\s*\{[^}]*\}/gi)) caras.push(f[0]);
  for (const m of h.matchAll(/@import\s+url\(["']?([^"')]*fonts\.googleapis[^"')]*)["']?\)/gi)) links.push(m[1]);
  return { links: [...new Set(links)].slice(0, 6), caras: [...new Set(caras)].slice(0, 40).join('\n') };
}

const CSS = `*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${ANCHO}px;background:#fff}
body{-webkit-print-color-adjust:exact;print-color-adjust:exact;text-rendering:geometricPrecision}
#sitio{position:absolute;left:-30000px;top:0;width:1366px;height:900px;border:0;visibility:hidden}
.pag{width:${ANCHO}px;height:${ALTO}px;overflow:hidden;position:relative;background:var(--bg);color:var(--tx);font-family:var(--fc);display:flex;flex-direction:column;padding:46px 54px 34px}
.marco{position:absolute;inset:18px;border:1.5px solid var(--rule);border-radius:var(--rad,10px);pointer-events:none}
.cab{flex:none;text-align:center;position:relative}
.cab img{display:block;margin:0 auto;max-height:var(--logo,104px);max-width:330px;object-fit:contain}
.cab .nombre{font-family:var(--ft);color:var(--ti);font-size:40px;line-height:1.05;font-weight:var(--wt,600)}
.cab h1{font-family:var(--ft);color:var(--ti);font-size:var(--h1,62px);line-height:1;font-weight:var(--wt,600);letter-spacing:var(--lst,.02em);text-transform:var(--ttt,none);margin-top:10px}
.cab .sigue{font-family:var(--fs);color:var(--ti);font-size:22px;letter-spacing:.06em;margin-top:6px}
.cab .raya{width:110px;height:3px;background:var(--ac);margin:12px auto 0;border-radius:2px}
.cuerpo{flex:1;min-height:0;margin-top:22px;column-count:2;column-gap:46px;column-rule:1px solid var(--rule);column-fill:balance}
.cuerpo.una{column-count:1}
.sec{margin-bottom:calc(var(--f)*1.15)}
.sec.corta{break-inside:avoid}
.sec h2{font-family:var(--fs);color:var(--ti);font-size:calc(var(--f)*1.08);line-height:1.2;font-weight:var(--ws,700);letter-spacing:var(--lss,.06em);text-transform:var(--tts,uppercase);border-bottom:2px solid var(--ac);padding-bottom:5px;margin-bottom:calc(var(--f)*.55);break-after:avoid;break-inside:avoid}
.sec h2 small{font-size:.7em;letter-spacing:.02em;text-transform:none;opacity:.75;font-weight:400}
.it{break-inside:avoid;margin-bottom:calc(var(--f)*.5)}
.it.cf{display:flex;gap:calc(var(--f)*.55);align-items:flex-start}
.it .ft{flex:none;width:calc(var(--f)*3.2);height:calc(var(--f)*3.2);object-fit:cover;border-radius:6px}
.it .tx{min-width:0;flex:1}
.fila{font-size:var(--f);line-height:1.22;font-weight:var(--wi,600);color:var(--tx);font-family:var(--fi)}
.fila .n{overflow-wrap:anywhere}
.p{white-space:nowrap;font-weight:700;color:var(--pr);margin-left:.45em}
.d{font-size:calc(var(--f)*.8);line-height:1.3;margin-top:2px;font-weight:400;color:var(--tx);font-family:var(--fc)}
.d .t{opacity:.82}
.d .p{font-size:calc(var(--f)*1.0)}
.pie{flex:none;display:flex;align-items:center;justify-content:space-between;gap:16px;border-top:1px solid var(--rule);padding-top:12px;margin-top:12px;font-size:16px;font-family:var(--fc);color:var(--tx)}
.pie .dom{font-weight:700;font-size:18px;color:var(--ti)}
.pie .num{opacity:.75;font-size:14px;margin-top:2px}
.pie .qr{display:flex;align-items:center;gap:10px;font-size:14px;text-align:right;line-height:1.25}
.pie .qr img{width:84px;height:84px;background:#fff;padding:4px;border-radius:6px}`;

// Corre en el navegador del render: lee los estilos del sitio, pinta las páginas y ajusta la letra.
const JS = `
function rgb(s){const m=String(s||'').match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const p=m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);return{r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}}
function hex(c){return'#'+[c.r,c.g,c.b].map(x=>Math.round(x).toString(16).padStart(2,'0')).join('')}
function lum(c){const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)}
function contraste(a,b){const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
const NEGRO={r:17,g:17,b:17,a:1},BLANCO={r:255,g:255,b:255,a:1};
function legible(c,fondo,min){if(c&&c.a>.5&&contraste(c,fondo)>=min)return c;return contraste(NEGRO,fondo)>=contraste(BLANCO,fondo)?NEGRO:BLANCO}
function estilos(){
  const f=document.getElementById('sitio');let d=null,w=null;try{d=f.contentDocument;w=f.contentWindow}catch(e){}
  const out={};if(!d||!d.body||!d.querySelector('main,header,section'))return out;
  const cs=el=>el?w.getComputedStyle(el):null;
  const q=s=>{for(const x of s.split('|')){const el=d.querySelector(x);if(el)return el}return null};
  let fondo=null;for(const el of [q('main'),d.body,d.documentElement]){const c=el&&rgb(cs(el).backgroundColor);if(c&&c.a>.5){fondo=c;break}}
  fondo=fondo||BLANCO;
  const tit=q('#carta h2|#menu h2|main h2|h2|h1'),cat=q('#carta summary|#menu summary|#carta h3|#menu h3|.menu h3|#carta .cat|#menu .cat')||tit,
    item=q('#carta li p|#menu li p|#carta li|#menu li|.menu li')||d.body,precio=q('#carta li em|#menu li em|#carta .precio|#menu .precio|[class*=precio]')||item,
    btn=q('a.btn|.btn|a[class*=btn]|button');
  const ct=cs(tit),cc=cs(cat),ci=cs(item),cp=cs(precio),cb=cs(d.body);
  const tx=legible(rgb(ci.color)||rgb(cb.color),fondo,4.5),ti=legible(rgb(ct&&ct.color),fondo,3),pr=legible(rgb(cp.color),fondo,4.5);
  let ac=btn&&rgb(cs(btn).backgroundColor);if(!ac||ac.a<.5||contraste(ac,fondo)<1.6)ac=ti;
  out.bg=hex(fondo);out.tx=hex(tx);out.ti=hex(ti);out.pr=hex(pr);out.ac=hex(ac);
  out.rule='rgba('+[tx.r,tx.g,tx.b].join(',')+',.28)';out.rule2='rgba('+[tx.r,tx.g,tx.b].join(',')+',.45)';
  out.ft=ct?ct.fontFamily:'';out.fs=cc?cc.fontFamily:out.ft;out.fi=ci.fontFamily;out.fc=cb.fontFamily;
  out.wt=ct?ct.fontWeight:'';out.ws=cc?cc.fontWeight:'';out.wi=Math.max(500,Number(ci.fontWeight)||500);
  out.ttt=ct?ct.textTransform:'';out.tts=cc?cc.textTransform:'';
  const ls=(c,px)=>{const v=parseFloat(c&&c.letterSpacing);return isFinite(v)&&px?Math.max(-.02,Math.min(.25,v/px)).toFixed(3)+'em':''};
  out.lst=ls(ct,parseFloat(ct&&ct.fontSize));out.lss=ls(cc,parseFloat(cc&&cc.fontSize));
  const logo=q('header img|nav img|[class*=marca] img|[class*=logo] img|img[class*=logo]');
  if(logo&&logo.getAttribute('data-src'))try{out.logo=new URL(logo.getAttribute('data-src'),d.baseURI).href}catch(e){}
  return out;
}
const REPARTIR=__REPARTIR__;
function e(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function pagina(secs,i,n,D){
  const cab=i===0?(D.logo?'<img src="'+e(D.logo)+'" alt="">':'<div class="nombre">'+e(D.nombre)+'</div>')+'<h1>Menú</h1><div class="raya"></div>'
    :'<div class="sigue">'+e(D.nombre)+' · Menú</div><div class="raya"></div>';
  const cuerpo=secs.map(s=>'<section class="sec'+(s.items.length<=12?' corta':'')+'"><h2>'+e(s.titulo)+(s.cont?' <small>(continúa)</small>':'')+'</h2>'+s.items.map(it=>{const ft=it.foto&&(D.fotos===2||(D.fotos===1&&it.pf));const pr=it.precio?'<span class="p">'+e(it.precio)+'</span>':'';const tx='<div class="fila"><span class="n">'+e(it.nombre)+'</span>'+(it.descripcion?'':pr)+'</div>'+(it.descripcion?'<div class="d"><span class="t">'+e(it.descripcion)+'</span>'+pr+'</div>':'');return '<div class="it'+(ft?' cf':'')+'">'+(ft?'<img class="ft" src="'+e(it.foto)+'" alt="">':'')+(ft?'<div class="tx">'+tx+'</div>':tx)+'</div>'}).join('')+'</section>').join('');
  const pie='<div class="pie"><div><div class="dom">'+e(D.dominio||'')+'</div>'+(n>1?'<div class="num">Página '+(i+1)+' de '+n+'</div>':'')+'</div>'+(D.qr?'<div class="qr"><span>Escanea para ver<br>el menú en tu celular</span><img src="'+D.qr+'" alt=""></div>':'')+'</div>';
  return '<div class="pag"><div class="marco"></div><div class="cab">'+cab+'</div><div class="cuerpo">'+cuerpo+'</div>'+pie+'</div>';
}
function cabe(){return[...document.querySelectorAll('.cuerpo')].every(c=>c.scrollHeight<=c.clientHeight+1&&c.scrollWidth<=c.clientWidth+1)}
function ajustar(min){for(let f=24;f>=min;f-=.5){document.documentElement.style.setProperty('--f',f+'px');if(cabe())return f}return null}
async function armar(){
  const D=window.DATOS,E=estilos();if(!D.logo&&E.logo)D.logo=E.logo;
  const r=document.documentElement.style;
  const V={bg:'#ffffff',tx:'#1a1a1a',ti:'#1a1a1a',pr:'#1a1a1a',ac:'#1a1a1a',rule:'rgba(0,0,0,.25)',rule2:'rgba(0,0,0,.4)',ft:'Georgia,serif',fs:'',fi:'',fc:'Helvetica,Arial,sans-serif'};
  for(const k of Object.keys(E))if(E[k]!==''&&E[k]!=null&&k!=='logo')V[k]=E[k];
  V.fs=V.fs||V.ft;V.fi=V.fi||V.fc;
  for(const k of Object.keys(V))r.setProperty('--'+k,String(V[k]));
  const fams=[V.ft,V.fs,V.fi,V.fc].join(',').split(',').map(x=>x.trim().replace(/^["']|["']$/g,'')).filter(x=>x&&!/^(serif|sans-serif|monospace|cursive|system-ui)$/i.test(x));
  try{await Promise.race([Promise.all([...new Set(fams)].flatMap(f=>['400','700'].map(w=>document.fonts.load(w+' 20px "'+f+'"','Menú $0123')))),new Promise(z=>setTimeout(z,6000))])}catch(x){}
  const cont=document.getElementById('paginas');
  if(D.logo){await new Promise(z=>{const im=new Image();im.onload=im.onerror=z;im.src=D.logo;setTimeout(z,6000)})}
  const fotos=D.secciones.flatMap(s=>s.items).filter(i=>i.foto).map(i=>i.foto);
  await Promise.race([Promise.all(fotos.map(u=>new Promise(z=>{const im=new Image();im.onload=im.onerror=z;im.src=u}))),new Promise(z=>setTimeout(z,15000))]);
  let n,f=null;
  // Primero con todas las fotos; si así no cabe en 2 hojas, solo las de las promociones (21-dic-2026: antes se iban todas
  // y La Trankera perdió las fotos de sus promociones al ponerle foto a 12 platillos); si tampoco, sin fotos.
  const items=D.secciones.flatMap(s=>s.items).filter(i=>i.foto),conPf=items.some(i=>i.pf),sinPf=items.some(i=>!i.pf);
  const niveles=!items.length?[0]:conPf&&sinPf?[2,1,0]:[2,0];
  for(const nivel of niveles){const conFotos=nivel>0;
    D.fotos=nivel;n=1;cont.innerHTML=pagina(D.secciones.map(s=>({titulo:s.titulo,items:s.items})),0,1,D);
    f=ajustar(${MIN_UNA});
    while(f==null&&n<8){n++;const grupos=REPARTIR(D.secciones,n);n=grupos.length>=n?n:grupos.length;cont.innerHTML=grupos.map((g,i)=>pagina(g,i,grupos.length,D)).join('');f=ajustar(${MIN_VARIAS});if(grupos.length<n)break}
    if(f!=null&&(n<=2||!conFotos))break;
  }
  document.body.dataset.fotos=String(D.fotos);
  if(f==null){document.documentElement.style.setProperty('--f','${MIN_VARIAS}px');document.body.dataset.excedido='1'}
  document.body.dataset.paginas=String(document.querySelectorAll('.pag').length);document.body.dataset.letra=String(f||${MIN_VARIAS});
  document.body.dataset.listo='1';
}
window.addEventListener('load',()=>{armar().catch(x=>{document.body.dataset.error=String(x&&x.message||x);document.body.dataset.listo='1'})});
`;

/**
 * HTML que el render convierte en imagen. secciones: seccionesMenu(); sitioHtml: la página publicada del restaurante;
 * baseUrl: su dirección (para fotos y letras con ruta relativa); dominio: lo que se lee al pie; qr: data URI del QR.
 */
export function htmlMenuImpreso({ secciones, nombre = '', logo = null, sitioHtml = '', baseUrl = '', dominio = '', qr = null }) {
  const { links, caras } = letrasDelSitio(sitioHtml);
  // pf: foto prioritaria (las promociones), la última que se quita si no cabe.
  const secs = (secciones || []).map((s) => (s.titulo === 'Promociones' || esSeccionPromo(s.titulo) ? { ...s, items: s.items.map((i) => ({ ...i, pf: true })) } : s));
  const datos = { secciones: secs, nombre, logo, dominio, qr };
  const js = JS.replace('__REPARTIR__', repartir.toString());
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">${baseUrl ? `<base href="${esc(baseUrl)}">` : ''}
${links.map((l) => `<link rel="stylesheet" href="${esc(l)}">`).join('')}
<style>${caras}</style><style>${CSS}</style></head><body>
<iframe id="sitio" aria-hidden="true" srcdoc="${esc(sitioParaEstilos(sitioHtml, baseUrl))}"></iframe>
<div id="paginas"></div>
<script>window.DATOS=${JSON.stringify(datos).replace(/</g, '\\u003c')};</script>
<script>${js}</script></body></html>`;
}

/** PNG del render → una imagen por hoja (cada hoja mide ALTO px CSS, el render la saca a escala 2). */
export async function partirPaginas(png) {
  const meta = await sharp(png).metadata();
  const escala = meta.width / ANCHO;
  const alto = Math.round(ALTO * escala);
  const n = Math.max(1, Math.round(meta.height / alto));
  const out = [];
  for (let i = 0; i < n; i++) {
    const top = i * alto;
    const h = Math.min(alto, meta.height - top);
    if (h < alto * 0.5) break;
    out.push(await sharp(png).extract({ left: 0, top, width: meta.width, height: h }).png({ compressionLevel: 9 }).toBuffer());
  }
  return out;
}

/** PDF tamaño carta, una imagen por hoja a página completa. */
export async function pdfMenu(paginas, { titulo = 'Menú' } = {}) {
  const pdf = await PDFDocument.create();
  for (const png of paginas) {
    const img = await pdf.embedPng(png);
    const p = pdf.addPage([612, 792]);
    p.drawImage(img, { x: 0, y: 0, width: 612, height: 792 });
  }
  pdf.setTitle(titulo);
  return Buffer.from(await pdf.save());
}

/** Render de un HTML con el servicio render (Chromium). → Buffer PNG */
export async function imagenRender(html) {
  if (!config.renderUrl) throw new Error('El servicio de imágenes no está configurado');
  const r = await fetch(`${config.renderUrl}/v1/imagen`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': config.renderApiKey },
    body: JSON.stringify({ html, ancho: ANCHO, prefijo: 'menu', esperar: 'body[data-listo]' }), signal: AbortSignal.timeout(90000),
  });
  if (!r.ok) throw new Error(`No se pudo armar la imagen del menú (${r.status})`);
  const j = await r.json();
  const img = await fetch(j.url, { signal: AbortSignal.timeout(30000) });
  if (!img.ok) throw new Error('No se pudo descargar la imagen del menú');
  return Buffer.from(await img.arrayBuffer());
}

/**
 * Arma la imagen del menú. → {paginas: [Buffer PNG], pdf: Buffer}
 * d: {menu (contenido del panel), promociones (items del panel), nombre, logo, sitioHtml, baseUrl, urlMenu (a donde lleva el QR del pie)}
 * opts.imagen: función html → PNG (por defecto el servicio render; las pruebas usan un Chromium local).
 */
export async function crearMenuImpreso(d, { imagen = imagenRender } = {}) {
  const secciones = seccionesMenu(d.menu, { promociones: d.promociones || [] });
  if (!secciones.length) throw new Error('Tu menú todavía no tiene platillos. Agrégalos en "Menú, precios y fotos".');
  const qr = d.urlMenu ? await QRCode.toDataURL(d.urlMenu, { errorCorrectionLevel: 'M', margin: 1, width: 300, color: { dark: '#111111', light: '#FFFFFF' } }) : null;
  const dominio = String(d.urlMenu || d.baseUrl || '').replace(/^https?:\/\//, '').replace(/\/menu$/, '').replace(/\/$/, '');
  const html = htmlMenuImpreso({ secciones, nombre: d.nombre || '', logo: d.logo || null, sitioHtml: d.sitioHtml || '', baseUrl: d.baseUrl || '', dominio, qr });
  const paginas = await partirPaginas(await imagen(html));
  return { paginas, pdf: await pdfMenu(paginas, { titulo: `Menú · ${d.nombre || ''}`.trim() }), html };
}
