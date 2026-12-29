// REGLA DURA (14-nov-2026, cambiada por Sebastián el 14-dic-2026): en TODAS las opciones de diseño, arriba va una barra
// negra con texto blanco que avisa que es una muestra borrador hecha solo con los datos básicos de la empresa y que se puede
// mejorar sin costo. Antes tenía tres botones ("Me gusta con cambios" · "Me gusta como está" · "No me gusta"); ahora tiene
// UN SOLO botón, "Pedir cambios", que abre una ventana de chat donde el negocio escribe los cambios específicos de esa
// propuesta. Si la persona intenta salir de la página sin haber pedido nada, se abre una ventana con el mismo texto y el
// mismo botón.
//
// Se inyecta al SERVIR la opción (no se guarda en el HTML), así aplica a todas las plantillas, actuales y futuras:
//   chat/index.js (/p/<token>/<letra>), generador/dominios.js (dominio del cliente /a…/p), prospectos/rutas.js (/p/<folio>/<n>).
// No se muestra dentro de iframes (vistas previas del selector) ni en navegadores automatizados (revisión visual).
//
// conBarraBorrador(html, { acciones: { cambios }, modo: 'ir' | 'chat', volver?: { url, texto } })
//   modo 'ir'  : el botón lleva a acciones.cambios (prospectos: el editor con pantalla dividida, prospectos/editor.js).
//   modo 'chat': abre una ventana de chat en la misma página y hace POST a acciones.cambios con {"texto": "..."};
//                muestra el mensaje que regresa ({ mensaje }) (clientes de la entrevista: lo atiende Ari).

export const TEXTO_BORRADOR = 'Esta es una muestra borrador: solo tomamos los datos básicos de tu empresa. Podemos mejorarla sin costo.';
export const TEXTO_BOTON = 'Pedir cambios';
export const SALUDO_CHAT = '¿Qué le cambiarías a esta propuesta? Escríbelo aquí: textos, colores, fotos, secciones, lo que quieras. Lo hacemos sin costo.';
// Se conservan para el texto que se le pasa a Ari (textoReaccion) y para los clics viejos.
export const REACCIONES = {
  cambios: 'Me gusta con cambios',
  tal: 'Me gusta como está',
  no: 'No me gusta',
};

const CSS = `
#tw-borrador,#tw-borrador *,#tw-chat,#tw-chat *{box-sizing:border-box!important;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif!important;letter-spacing:normal!important;text-transform:none!important}
#tw-borrador{position:relative!important;z-index:2147483000!important;background:linear-gradient(135deg,#4A74B2 0%,#385E94 55%,#2C4A78 100%)!important;box-shadow:0 2px 10px rgba(20,40,80,.25)!important;color:#fff!important;padding:6px 12px!important;margin:0!important;display:flex!important;flex-wrap:wrap!important;align-items:center!important;justify-content:center!important;gap:6px 12px!important;text-align:center!important;width:100%!important}
#tw-borrador p{margin:0!important;color:#fff!important;font-size:13px!important;line-height:1.3!important;font-weight:500!important;max-width:560px}
#tw-borrador button,#tw-borrador a.tw-volver,#tw-chat button{appearance:none!important;cursor:pointer!important;min-height:32px!important;padding:5px 14px!important;border-radius:999px!important;font-size:13px!important;font-weight:700!important;line-height:1.2!important;border:1px solid #fff!important;background:#fff!important;color:#385E94!important;text-decoration:none!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;transition:transform .15s,box-shadow .2s,opacity .2s,filter .2s!important;box-shadow:0 2px 6px rgba(10,25,55,.25),inset 0 -1px 0 rgba(56,94,148,.15)!important;white-space:nowrap!important;-webkit-tap-highlight-color:transparent!important}
#tw-borrador button:hover,#tw-chat button:hover:not([disabled]){transform:translateY(-1px)!important;box-shadow:0 8px 18px rgba(10,25,55,.35)!important;filter:brightness(1.05)!important}
#tw-borrador button:active,#tw-chat button:active:not([disabled]){transform:scale(.96)!important;box-shadow:0 1px 3px rgba(10,25,55,.3)!important}
@media (prefers-reduced-motion:reduce){#tw-borrador button,#tw-chat button{transition:none!important;transform:none!important}}
#tw-borrador button:focus-visible,#tw-borrador a.tw-volver:focus-visible,#tw-chat button:focus-visible,#tw-chat textarea:focus-visible{outline:3px solid #2F80ED!important;outline-offset:2px!important}
#tw-borrador a.tw-volver{background:transparent!important;color:#fff!important;border-color:transparent!important;text-decoration:underline!important;padding:4px 4px!important}
#tw-chat{position:fixed!important;inset:0!important;z-index:2147483600!important;background:rgba(0,0,0,.55)!important;display:flex!important;align-items:flex-end!important;justify-content:center!important;padding:0!important;opacity:0;transition:opacity .25s!important}
#tw-chat.tw-ver{opacity:1}
#tw-chat .tw-caja{background:#fff!important;color:#111!important;border-radius:18px 18px 0 0!important;width:100%!important;max-width:440px!important;max-height:86vh!important;display:flex!important;flex-direction:column!important;box-shadow:0 20px 60px rgba(0,0,0,.45)!important;overflow:hidden!important}
#tw-chat .tw-cab{background:linear-gradient(135deg,#4A74B2 0%,#385E94 55%,#2C4A78 100%)!important;color:#fff!important;padding:12px 14px!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important}
#tw-chat .tw-cab b{font-size:15px!important;font-weight:700!important;color:#fff!important}
#tw-chat .tw-cab span{display:block!important;font-size:12px!important;color:#ddd!important;font-weight:400!important}
#tw-chat .tw-x{background:transparent!important;color:#fff!important;border:0!important;box-shadow:none!important;font-size:22px!important;width:36px!important;min-height:36px!important;padding:0!important}
#tw-chat .tw-msgs{flex:1!important;overflow-y:auto!important;padding:14px!important;display:flex!important;flex-direction:column!important;gap:10px!important;background:linear-gradient(180deg,#E4EEFA 0%,#D3E3F6 100%)!important;min-height:170px!important}
#tw-chat .tw-m{max-width:85%!important;padding:9px 12px!important;border-radius:14px!important;font-size:14px!important;line-height:1.4!important;white-space:pre-wrap!important;word-wrap:break-word!important;margin:0!important}
#tw-chat .tw-m.ellos{background:#fff!important;color:#1E2A3B!important;align-self:flex-start!important;border-bottom-left-radius:4px!important;border:1px solid #D7E2F1!important;border-left:3px solid #4A74B2!important;box-shadow:0 2px 8px rgba(44,74,120,.08)!important}
#tw-chat .tw-m.yo{background:linear-gradient(135deg,#C9DBF2 0%,#B5CDEC 100%)!important;box-shadow:0 2px 6px rgba(44,74,120,.15)!important;border:1px solid #A9C3E6!important;color:#1E3557!important;align-self:flex-end!important;border-bottom-right-radius:4px!important}
#tw-chat .tw-ir{align-self:flex-start!important;background:#1F7A4D!important;border-color:#1F7A4D!important;color:#fff!important}
#tw-chat form{display:flex!important;gap:8px!important;padding:10px!important;border-top:1px solid #C3D6EF!important;background:#EEF4FC!important;margin:0!important;align-items:flex-end!important}
#tw-chat textarea{flex:1!important;resize:none!important;min-height:44px!important;max-height:120px!important;padding:10px 12px!important;border:1px solid #C5D4E9!important;border-radius:14px!important;font-size:16px!important;line-height:1.35!important;color:#1E2A3B!important;background:#fff!important}
#tw-chat form button{background:linear-gradient(135deg,#7092C6 0%,#5579AF 100%)!important;color:#fff!important;border-color:transparent!important;min-height:44px!important;box-shadow:0 4px 12px rgba(44,74,120,.35),inset 0 1px 0 rgba(255,255,255,.25)!important}
#tw-chat form button[disabled]{opacity:.45!important;cursor:default!important}
@media (min-width:641px){#tw-chat{align-items:center!important;padding:16px!important}#tw-chat .tw-caja{border-radius:18px!important}}
@media (max-width:640px){#tw-borrador{padding:5px 8px!important;gap:4px 8px!important}#tw-borrador p{font-size:12px!important}#tw-borrador button{font-size:12px!important;padding:4px 12px!important;min-height:30px!important}#tw-borrador a.tw-volver{font-size:12px!important;min-height:24px!important}}
@media (prefers-reduced-motion:reduce){#tw-borrador button,#tw-chat{transition:none!important}}
/* 19-dic-2026 (Mare Que Burger): la etiqueta "Propuesta X" fija abajo a la izquierda tapaba el botón de WhatsApp; en la muestra la letra ya va en el pie. */
body>.etq{display:none!important}`;

function script(cfg) {
  const datos = JSON.stringify(cfg).replace(/</g, '\\u003c');
  return `<script>(function(){
var C=${datos};
try{if(window.self!==window.top)return}catch(e){return}
if(navigator.webdriver||/[?&]vista=1(&|$)/.test(location.search))return;
var CLAVE='tw_cambios_'+location.pathname;
function ya(){try{return sessionStorage.getItem(CLAVE)}catch(e){return null}}
function marcar(){try{sessionStorage.setItem(CLAVE,'1')}catch(e){}}
function el(t,a,h){var n=document.createElement(t);for(var k in a)n.setAttribute(k,a[k]);if(h!=null)n.textContent=h;return n}
var est=el('style',{},C.css);document.head.appendChild(est);
var barra=el('div',{id:'tw-borrador',role:'region','aria-label':'Muestra borrador'});
barra.appendChild(el('p',{},C.texto));
var b=el('button',{type:'button','aria-haspopup':'dialog'},C.boton);b.addEventListener('click',function(){if(C.modo==='ir'){location.href=C.url;return}abrir(false)});barra.appendChild(b);
if(C.elegir){var fe=el('form',{method:'post',action:C.elegir.url});fe.style.cssText='margin:0;display:inline-flex';fe.addEventListener('submit',marcar);var be=el('button',{type:'submit'},C.elegir.texto);fe.appendChild(be);barra.insertBefore(fe,b);
 // Al terminar de verla, el mismo botón: nadie sube hasta arriba para elegirla.
 var fin=el('div',{id:'tw-fin'}),f2=fe.cloneNode(true);f2.addEventListener('submit',marcar);fin.style.cssText='position:relative;z-index:2147482000;background:#385E94;color:#fff;padding:26px 16px;text-align:center;font-family:system-ui,sans-serif;font-size:18px';fin.appendChild(el('p',{},'\u00bfTe gusta esta p\u00e1gina?')).style.cssText='margin:0 0 12px;color:#fff;font-size:18px;font-weight:700';var b2=f2.querySelector('button');b2.style.cssText='min-height:50px;padding:10px 26px;border-radius:999px;border:0;background:#fff;color:#385E94;font:700 18px system-ui,sans-serif;cursor:pointer';fin.appendChild(f2);document.body.appendChild(fin)}
if(C.volver){barra.appendChild(el('a',{href:C.volver.url,'class':'tw-volver'},C.volver.texto))}
document.body.insertBefore(barra,document.body.firstChild);
// Encabezados fijos arriba (position:fixed;top:0) se recorren para no tapar la barra mientras se ve.
var fijos=[];function medirFijos(){for(var j=0;j<fijos.length;j++)fijos[j].style.removeProperty('top');fijos=[];var all=document.body.querySelectorAll('header,nav,[class*="nav"],[class*="header"],[class*="barra"],[class*="top"]');for(var i=0;i<all.length;i++){var n=all[i];if(barra.contains(n))continue;var cs=getComputedStyle(n);if(cs.position==='fixed'&&parseFloat(cs.top||'0')<=1)fijos.push(n)}}
function recorrer(){var h=Math.max(0,barra.offsetHeight-window.scrollY);for(var i=0;i<fijos.length;i++)fijos[i].style.setProperty('top',h+'px','important')}
medirFijos();recorrer();addEventListener('scroll',recorrer,{passive:true});addEventListener('resize',function(){medirFijos();recorrer()});addEventListener('load',function(){medirFijos();recorrer()});
// Ventana de chat: el negocio escribe los cambios específicos de esta propuesta.
var msgs=null,abierta=false,salida=false;
function burbuja(t,quien){var m=el('p',{'class':'tw-m '+quien},t);msgs.appendChild(m);msgs.scrollTop=msgs.scrollHeight;return m}
function abrir(porSalida){if(abierta)return false;if(porSalida&&(salida||ya()))return false;if(porSalida)salida=true;abierta=true;
 var s=el('div',{id:'tw-chat',role:'dialog','aria-modal':'true','aria-label':C.boton});var caja=el('div',{'class':'tw-caja'});
 var cab=el('div',{'class':'tw-cab'});var t=el('div',{});t.appendChild(el('b',{},C.boton));t.appendChild(el('span',{},C.sub));cab.appendChild(t);
 var x=el('button',{type:'button','class':'tw-x','aria-label':'Cerrar'},'\u00d7');x.addEventListener('click',cerrar);cab.appendChild(x);caja.appendChild(cab);
 msgs=el('div',{'class':'tw-msgs','aria-live':'polite'});caja.appendChild(msgs);
 if(porSalida||C.modo==='ir')burbuja(C.texto,'ellos');if(C.modo!=='ir')burbuja(C.saludo,'ellos');
 if(C.modo==='ir'){var ir=el('a',{href:C.url,'class':'tw-ir'},C.boton);ir.style.cssText='appearance:none;display:inline-flex;align-items:center;min-height:40px;padding:8px 16px;border-radius:999px;font-size:14px;font-weight:700;text-decoration:none;background:#385E94;color:#fff;align-self:flex-start';msgs.appendChild(ir);s.addEventListener('click',function(e){if(e.target===s)cerrar()});caja.addEventListener('click',function(e){e.stopPropagation()});s.appendChild(caja);document.body.appendChild(s);requestAnimationFrame(function(){s.classList.add('tw-ver')});setTimeout(function(){ir.focus()},50);return true}
 var f=el('form',{});var ta=el('textarea',{rows:'2',maxlength:'1500',placeholder:'Escribe aquí los cambios…','aria-label':'Cambios que quieres'});var env=el('button',{type:'submit',disabled:''},'Enviar');
 ta.addEventListener('input',function(){if(ta.value.trim())env.removeAttribute('disabled');else env.setAttribute('disabled','');ta.style.height='auto';ta.style.height=Math.min(120,ta.scrollHeight)+'px'});
 ta.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey&&window.innerWidth>640){e.preventDefault();if(ta.value.trim())enviar()}});
 f.appendChild(ta);f.appendChild(env);caja.appendChild(f);
 function enviar(){var txt=ta.value.trim();if(!txt)return;burbuja(txt,'yo');ta.value='';env.setAttribute('disabled','');var esp=burbuja('Enviando…','ellos');
  fetch(C.url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({texto:txt})}).then(function(r){return r.json()}).then(function(d){marcar();
   esp.textContent=(d&&d.mensaje)||'¡Listo! Ya recibimos tus cambios.';
   if(d&&d.ir){var a=el('a',{href:d.ir,'class':'tw-ir',target:'_top'},d.boton||'Seguir por WhatsApp');a.style.cssText='appearance:none;display:inline-flex;align-items:center;min-height:40px;padding:8px 16px;border-radius:999px;font-size:14px;font-weight:700;text-decoration:none;background:#1F7A4D;color:#fff;align-self:flex-start';msgs.appendChild(a);msgs.scrollTop=msgs.scrollHeight}
  }).catch(function(){esp.textContent='No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.';ta.value=txt;env.removeAttribute('disabled')})}
 f.addEventListener('submit',function(e){e.preventDefault();enviar()});
 s.addEventListener('click',function(e){if(e.target===s)cerrar()});caja.addEventListener('click',function(e){e.stopPropagation()});
 s.appendChild(caja);document.body.appendChild(s);requestAnimationFrame(function(){s.classList.add('tw-ver')});setTimeout(function(){ta.focus()},50);return true}
function cerrar(){var s=document.getElementById('tw-chat');if(s)s.remove();abierta=false;b.focus()}
addEventListener('keydown',function(e){if(e.key==='Escape')cerrar()});
// Al intentar salir sin haber pedido cambios, se abre una vez el mismo chat.
document.addEventListener('mouseout',function(e){if(!e.relatedTarget&&e.clientY<=0)abrir(true)});
// La entrada con tw:0 es la de llegada: solo volver a ella es querer salir. Tocar una liga del menú (#carta) también avisa
// con popstate; antes abría el chat encima de la sección y la siguiente liga sacaba de la página (29-dic-2026).
try{history.replaceState({tw:0},'',location.href);history.pushState({tw:1},'',location.href)}catch(e){}
addEventListener('popstate',function(e){if(!e.state||e.state.tw!==0)return;if(abrir(true)){try{history.pushState({tw:1},'',location.href)}catch(e){}}else{history.back()}});
var oculto=false;document.addEventListener('visibilitychange',function(){if(document.hidden)oculto=true;else if(oculto)abrir(true)});
})();</script>`;
}

/** Inyecta la barra borrador (un solo botón, "Pedir cambios") y su ventana de chat en el HTML de una opción. */
export function conBarraBorrador(html, { acciones, modo = 'chat', volver = null, elegir = null } = {}) {
  if (!acciones?.cambios || /id="tw-borrador"|tw_cambios_|tw_reaccion_/.test(html)) return html;
  const cfg = { texto: TEXTO_BORRADOR, boton: TEXTO_BOTON, sub: 'Dinos qué le cambiarías, sin costo', saludo: SALUDO_CHAT, url: acciones.cambios, modo: modo === 'ir' ? 'ir' : 'chat', volver, elegir, css: CSS.trim() };
  // Solo ASCII (\uXXXX) para que los acentos se vean bien aunque la página no declare UTF-8.
  const s = script(cfg).replace(/[\u0080-\uffff]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${s}</body>`) : html + s;
}

/** Texto limpio de lo que escribió el negocio en el chat de cambios (máx. 1500 caracteres). */
export const limpiarCambios = (t) => String(t ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, 1500);

/** Texto que se le pasa a Ari como mensaje del cliente al reaccionar a una opción. */
export function textoReaccion(r, nombreOpcion, cambios = '') {
  const o = `la opción ${nombreOpcion}`;
  if (r === 'cambios' && cambios) return `Me gusta ${o}, pero con estos cambios:\n${cambios}`;
  if (r === 'tal') return `Me gusta ${o} como está.`;
  if (r === 'cambios') return `Me gusta ${o}, pero con cambios.`;
  return `No me gusta ${o}.`;
}
