// Cuadrículas sin huecos (14-dic-2026, Sebastián: "la sección de lo más pedido tiene un espacio enorme en blanco, eso no
// puede pasar nunca"). Al abrir una propuesta, cada cuadrícula de tarjetas (platillos, servicios, propiedades, trabajos,
// promociones) cuya última fila queda incompleta se rellena con tarjetas de ejemplo: la misma tarjeta con la foto en
// espejo y desenfocada con "Aquí va una foto de tu …" encima, "Nombre de tu …" y "Aquí va la descripción de uno de tus
// productos más pedidos" (según la sección y el giro), sin precio. Se vuelve a calcular al cambiar el ancho (celular y
// computadora tienen distinto número de columnas). Se pone al servir la propuesta, así cubre también las ya hechas sin
// tocar sus archivos (ni las ediciones de la operadora). Los sitios en vivo no la llevan.
import { palabraDeGiro } from '../imagenes_repetidas.js';

const ID = 'tw-cuadriculas';

const CSS = `[data-relleno-tarjeta] .tw-rt-foto{display:block;position:relative;overflow:hidden;line-height:0;width:100%;height:100%;min-height:inherit}
[data-relleno-tarjeta] .tw-rt-foto>img{filter:blur(14px) saturate(.85)!important;transform:scale(-1.15,1.15)!important;object-fit:cover!important}
[data-relleno-tarjeta] .tw-rt-foto.tw-rt-sin{background:linear-gradient(135deg,color-mix(in srgb,var(--tw-rt-c) 30%,#fff),color-mix(in srgb,var(--tw-rt-c) 55%,#fff))}
[data-relleno-tarjeta] .tw-rt-txt{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max-content;max-width:86%;box-sizing:border-box;padding:9px 14px;border-radius:10px;background:color-mix(in srgb,var(--tw-rt-c) 86%,transparent);color:#fff;font-weight:600;font-size:14px;line-height:1.3;text-align:center;letter-spacing:normal;text-transform:none;white-space:normal;font-style:normal}
[data-relleno-tarjeta] .tw-rt-desc{font-size:15px!important;line-height:1.4!important;opacity:.85;margin-top:4px}`;

// Si la última tarjeta ya es una foto de ejemplo del generador (.foto-pendiente, 14-dic-2026, Montejo AG: galería de
// "Mira lo que preparamos"), se copia tal cual, con el mismo tamaño y letrero: antes se envolvía otra vez y su letrero
// "Aquí va una foto de tu …" se volvía la descripción, encimada sobre el letrero nuevo.
// Una galería usa la palabra del giro (16-dic-2026, Santa Albahaca AK: la galería de un restaurante decía "trabajo
// terminado"); "trabajo terminado" solo si la sección habla de trabajos o el giro es de oficios.
// El script trabaja en el navegador. CFG.giro: palabra del giro (platillo, propiedad, proyecto, trabajo terminado) o "".
const JS = `(function(){if(window.__twRT)return;window.__twRT=1;var CFG=window.__twRTcfg||{};
var PRECIO=/(\\$\\s?\\d|\\d+\\s?(mxn|pesos)\\b)/i;
function vis(el){var r=el.getBoundingClientRect();var cs=getComputedStyle(el);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'}
function tieneFoto(el){if(el.matches('img,picture,video,[data-relleno-foto]')||el.querySelector('img,picture,video,[data-relleno-foto]'))return true;var all=[el].concat([].slice.call(el.querySelectorAll('*')));
 for(var i=0;i<all.length&&i<40;i++){var b=getComputedStyle(all[i]).backgroundImage;if(b&&b!=='none'&&/url\\(/.test(b))return true}return false}
function texto(el){return (el.innerText||'').replace(/\\s+/g,' ').trim()}
function contexto(g){var s=g.closest('section,[id]')||g.parentElement;var h=s&&s.querySelector('h1,h2,h3');return ((s&&s.id)||'')+' '+((s&&s.className&&s.className.baseVal===undefined?s.className:'')||'')+' '+(h?texto(h):'')}
function palabras(g){var c=contexto(g).toLowerCase();
 if(/promo/.test(c))return{foto:'promoción',tit:'Nombre de tu promoción',desc:'Aquí va la descripción de una de tus promociones'};
 if(/servic/.test(c))return{foto:CFG.giro&&CFG.giro!=='platillo'?CFG.giro:'servicio',tit:'Nombre de tu servicio',desc:'Aquí va la descripción de uno de tus servicios'};
 if(/propiedad|inmueble|casa|depa/.test(c)||CFG.giro==='propiedad')return{foto:'propiedad',tit:'Nombre de tu propiedad',desc:'Aquí va la descripción de una de tus propiedades'};
 if((/proyecto|portafolio|obra/.test(c)&&CFG.giro!=='platillo')||CFG.giro==='proyecto')return{foto:'proyecto',tit:'Nombre de tu proyecto',desc:'Aquí va la descripción de uno de tus proyectos'};
 if((/trabajo/.test(c)&&CFG.giro!=='platillo')||(/galer/.test(c)&&!CFG.giro)||CFG.giro==='trabajo terminado')return{foto:'trabajo terminado',tit:'Nombre de tu trabajo',desc:'Aquí va la descripción de uno de tus trabajos'};
 var p=CFG.giro||'producto';return{foto:p,tit:'Nombre de tu '+p,desc:'Aquí va la descripción de uno de tus productos más pedidos'}}
function excluido(g){return !!g.closest('header,nav,footer,[aria-hidden="true"],#tw-borrador,.sl,.sl-cta-bar,[data-relleno-tarjeta]')}
function cuadricula(g){var cs=getComputedStyle(g);var grid=/grid/.test(cs.display);var flex=/flex/.test(cs.display)&&cs.flexWrap==='wrap'&&cs.flexDirection.indexOf('row')===0;
 if(!grid&&!flex)return null;if(/auto|scroll/.test(cs.overflowX)||g.scrollWidth>g.clientWidth+4)return null;if(excluido(g))return null;
 var kids=[].slice.call(g.children).filter(function(k){return !k.hasAttribute('data-relleno-tarjeta')&&!/^(SCRIPT|STYLE|TEMPLATE)$/.test(k.tagName)&&vis(k)&&getComputedStyle(k).position!=='absolute'});
 if(!kids.length||kids.length>24)return null;
 if(grid&&(kids.some(function(k){var c=getComputedStyle(k);return c.gridColumnStart!=='auto'||c.gridRowStart!=='auto'})||[].some.call(g.children,function(k){return getComputedStyle(k).position==='absolute'})||cs.gridTemplateColumns.split(/\\s+(?![^(]*\\))/).filter(Boolean).length>=8))return null;
 var anchos=kids.map(function(k){return k.getBoundingClientRect().width}),altos=kids.map(function(k){return k.getBoundingClientRect().height});
 var w=Math.max.apply(null,anchos);if(w<90||Math.min.apply(null,altos)<80)return null;
 if(Math.min.apply(null,anchos)<w*.75)return null;
 var conFoto=0,sinTxt=0;for(var i=0;i<kids.length;i++){if(texto(kids[i]).replace(/Aquí va una foto de tu [^.\\n]*/gi,'').trim().length<2)sinTxt++;if(tieneFoto(kids[i]))conFoto++}if(sinTxt?(sinTxt<kids.length||conFoto<kids.length):conFoto*2<kids.length)return null;
 var gap=parseFloat(grid?cs.columnGap:cs.columnGap)||0;if(isNaN(gap))gap=0;
 var W=g.clientWidth-(parseFloat(cs.paddingLeft)||0)-(parseFloat(cs.paddingRight)||0);
 var cols=grid?cs.gridTemplateColumns.split(/\\s+(?![^(]*\\))/).filter(Boolean).length:Math.floor((W+gap+1)/(w+gap));
 if(cols<2)return null;var resto=kids.length%cols;if(!resto)return null;
 return{kids:kids,faltan:Math.min(cols-resto,5),cols:cols,galeria:sinTxt===kids.length}}
function fotoRelleno(img,pal){var sp=document.createElement('span');sp.className='tw-rt-foto';sp.setAttribute('data-relleno-foto','');sp.setAttribute('role','img');sp.setAttribute('aria-label','Aquí va una foto de tu '+pal);
 var src=img.currentSrc||img.getAttribute('src');var im=document.createElement('img');im.alt='';im.loading='lazy';if(src)im.src=src;else sp.className+=' tw-rt-sin';
 im.className=img.className;im.setAttribute('style',(img.getAttribute('style')||'')+';width:100%;height:100%;display:block');im.onerror=function(){sp.className+=' tw-rt-sin';im.style.visibility='hidden'};
 var t=document.createElement('span');t.className='tw-rt-txt';t.textContent='Aquí va una foto de tu '+pal;sp.appendChild(im);sp.appendChild(t);return sp}
function hojas(el){var out=[];(function rec(n){for(var c=n.firstElementChild;c;c=c.nextElementSibling){if(c.classList&&(c.classList.contains('tw-rt-foto')||c.classList.contains('foto-pendiente')||c.hasAttribute('data-relleno-foto')))continue;var propio=[].some.call(c.childNodes,function(x){return x.nodeType===3&&x.textContent.trim()});if(propio)out.push(c);else rec(c)}})(el);return out}
function clonar(base,p,galeria){var c=base.cloneNode(true);c.setAttribute('data-relleno-tarjeta','');c.removeAttribute('id');
 [].slice.call(c.querySelectorAll('[id]')).forEach(function(x){x.removeAttribute('id')});
 [].slice.call(c.querySelectorAll('a[href]')).forEach(function(a){a.removeAttribute('href');a.removeAttribute('target')});
 var imgs=[].slice.call(c.querySelectorAll('img'));
 var fp=imgs.length&&imgs[0].parentElement&&imgs[0].parentElement.closest('[data-relleno-foto]');if(fp&&!c.contains(fp))fp=null;
 if(fp){imgs.slice(1).forEach(function(x){if(!fp.contains(x))(x.closest('picture')||x).remove()})}
 else if(imgs.length){var pic=imgs[0].closest('picture')||imgs[0];pic.parentNode.replaceChild(fotoRelleno(imgs[0],p.foto),pic);imgs.slice(1).forEach(function(x){if(c.contains(x))(x.closest('picture')||x).remove()})}
 else{var bgs=[c].concat([].slice.call(c.querySelectorAll('*'))).filter(function(x){return /url\\(/.test(x.style.backgroundImage||'')});
  if(bgs.length){var b=bgs[0];b.style.backgroundImage='none';b.style.position=b.style.position||'relative';var f=fotoRelleno(document.createElement('img'),p.foto);f.className+=' tw-rt-sin';f.style.position='absolute';f.style.inset='0';b.insertBefore(f,b.firstChild)}}
 var hs=hojas(c);var tit=null,desc=null;
 hs.forEach(function(h){var t=texto(h);if(h.closest('a,button')&&!/^H[1-6]$/.test(h.tagName))return;
  if(PRECIO.test(t)&&t.length<40){h.remove();return}
  if(!tit&&(/^H[1-6]$/.test(h.tagName)||/^(STRONG|B)$/.test(h.tagName)||/nom|tit|name/i.test(h.className||''))){tit=h;h.textContent=p.tit;return}
  if(!desc){desc=h;h.textContent=p.desc;h.classList.add('tw-rt-desc');return}
  h.remove()});
 if(!desc&&!galeria){var d=document.createElement('p');d.className='tw-rt-desc';d.textContent=p.desc;(tit&&tit.parentNode?tit.parentNode:c).insertBefore(d,tit?tit.nextSibling:null)}
 return c}
function color(){var c=CFG.color||'#1f2937';document.documentElement.style.setProperty('--tw-rt-c',c)}
function run(){[].slice.call(document.querySelectorAll('[data-relleno-tarjeta]')).forEach(function(x){x.remove()});
 var todos=document.querySelectorAll('body *');for(var i=0;i<todos.length;i++){var g=todos[i];if(g.children.length<1)continue;var r=cuadricula(g);if(!r)continue;
  var p=palabras(g);var base=r.kids[r.kids.length-1];for(var k=0;k<r.faltan;k++)g.appendChild(clonar(base,p,r.galeria))}}
var t0;function luego(){clearTimeout(t0);t0=setTimeout(run,250)}
function go(){color();run();setTimeout(run,1500);var w=innerWidth;addEventListener('resize',function(){if(innerWidth!==w){w=innerWidth;luego()}})}
if(document.readyState==='complete')go();else addEventListener('load',go);})();`;

// Títulos sin palabras partidas (16-dic-2026, Mare Que Burger AG: "HAMBURGUES / AS"). Los títulos grandes tenían
// overflow-wrap:anywhere para no salirse de la pantalla y partían una palabra larga a la mitad. Al abrir la propuesta,
// cada h1/h2/h3 se prueba sin partir palabras; si una palabra no cabe en el renglón, se baja la letra (hasta 55%) hasta
// que quepa. Si ni así cabe, se deja como estaba. Se recalcula al cambiar el ancho.
export const JS_TITULOS = `(function(){if(window.__twTit)return;window.__twTit=1;
function cabe(el){return el.scrollWidth<=el.clientWidth+1}
function ajusta(el){if(el.dataset.twFs!==undefined){el.style.fontSize=el.dataset.twFs;el.style.overflowWrap=el.dataset.twOw;el.style.wordBreak=el.dataset.twWb}
 else{el.dataset.twFs=el.style.fontSize||'';el.dataset.twOw=el.style.overflowWrap||'';el.dataset.twWb=el.style.wordBreak||''}
 var cs=getComputedStyle(el);if(cs.display==='none'||!el.clientWidth)return;if(!/anywhere|break-word/.test(cs.overflowWrap+' '+cs.wordBreak))return;
 el.style.overflowWrap='normal';el.style.wordBreak='normal';if(cabe(el))return;
 var fs=parseFloat(cs.fontSize),f=1;while(!cabe(el)&&f>0.56){f-=0.04;el.style.fontSize=(fs*f)+'px'}
 if(!cabe(el)){el.style.fontSize=el.dataset.twFs;el.style.overflowWrap=el.dataset.twOw;el.style.wordBreak=el.dataset.twWb}}
function run(){[].forEach.call(document.querySelectorAll('h1,h2,h3'),function(el){try{ajusta(el)}catch(e){}})}
function go(){run();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(run);setTimeout(run,1200);var w=innerWidth,t;addEventListener('resize',function(){if(innerWidth!==w){w=innerWidth;clearTimeout(t);t=setTimeout(run,150)}})}
if(document.readyState==='complete')go();else addEventListener('load',go);})();`;

/** Agrega el relleno de cuadrículas a una propuesta (una sola vez). negocio: para la palabra del giro (opcional). */
export function conCuadriculasCompletas(html, { negocio = null, color = null } = {}) {
  const h = String(html || '');
  if (!h || h.includes(`id="${ID}"`)) return h;
  const giro = palabraDeGiro(negocio) || giroDelHtml(h) || '';
  const c = color || colorDelHtml(h);
  const cfg = JSON.stringify({ giro, color: c }).replace(/</g, '\\u003c');
  const bloque = `<style id="${ID}">${CSS}</style><script id="${ID}-js">window.__twRTcfg=${cfg};${JS}</script><script id="tw-titulos">${JS_TITULOS}</script>`;
  return /<\/body>/i.test(h) ? h.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${bloque}</body>`) : h + bloque;
}

// Sin datos del negocio: la palabra sale de lo que ya dice la página (los restaurantes tienen menú y "lo más pedido").
function giroDelHtml(h) {
  if (/Aquí va una foto de tu platillo|id="(menu|carta|destacados)"|Lo más pedido|Nuestro menú/i.test(h)) return 'platillo';
  if (/Aquí va una foto de tu propiedad|propiedades/i.test(h)) return 'propiedad';
  if (/Aquí va una foto de tu proyecto/i.test(h)) return 'proyecto';
  if (/Aquí va una foto de tu trabajo terminado/i.test(h)) return 'trabajo terminado';
  return '';
}
function colorDelHtml(h) {
  const m = h.match(/\.foto-pendiente-txt\{[^}]*background:color-mix\(in srgb,(#[0-9a-f]{3,8}|rgba?\([^)]*\))/i);
  if (m) return m[1];
  const v = h.match(/--(?:principal|primario|primary|marca|brand|acento|accent|c1|tinta|ink)\s*:\s*(#[0-9a-f]{3,8})\b/i);
  return v ? v[1] : '#1f2937';
}
