// Letra legible (13-dic-2026, pedido de Sebastián): ningún texto de la página baja del tamaño legible.
// Piso: 14 px en texto de lectura (párrafos, listas, tablas, formularios) y 12 px en todo lo demás (pies de foto,
// etiquetas, aviso legal, pie de página), en celular y computadora. Las plantillas usan px, rem, em y clamp(), así que
// el piso se aplica sobre el tamaño ya calculado por el navegador: un script corto sube lo que quede por debajo.
// La revisión técnica (render/src/revisar.js, "letra ilegible") mide la página dibujada con los mismos pisos.
export const PISO_LECTURA = 14;
export const PISO_MINIMO = 12;
const LECTURA = 'p,li,dd,dt,td,th,blockquote,label,input,select,textarea,address';

const JS = `<script id="letra-legible">(function(){var L=${PISO_LECTURA},M=${PISO_MINIMO},Q='${LECTURA}';
function pisa(){var t=document.body?document.body.querySelectorAll('*'):[];for(var i=0;i<t.length;i++){var e=t[i];
if(/^(SCRIPT|STYLE|SVG|PATH|NOSCRIPT|TEMPLATE)$/i.test(e.tagName)||e.closest('svg,[aria-hidden="true"]'))continue;
var tx=false;for(var c=e.firstChild;c;c=c.nextSibling)if(c.nodeType===3&&c.nodeValue.trim()){tx=true;break}if(!tx&&!/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName))continue;
var p=e.matches(Q)||e.closest(Q)?L:M,f=parseFloat(getComputedStyle(e).fontSize)||0;if(f&&f<p-0.2)e.style.setProperty('font-size',p+'px','important')}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',pisa);else pisa();
addEventListener('load',pisa);var r;addEventListener('resize',function(){clearTimeout(r);r=setTimeout(pisa,150)});})();</script>`;

/** Agrega el piso de letra legible al HTML final (una sola vez). */
export function conLetraLegible(html) {
  if (!html || html.includes('id="letra-legible"') || !/<html\b/i.test(html)) return html;
  // Las plantillas no siempre cierran </body> (HTML válido): entonces va al final, como fotos_movimiento.js.
  const i = html.lastIndexOf('</body>');
  return i < 0 ? html + JS : html.slice(0, i) + JS + html.slice(i);
}
