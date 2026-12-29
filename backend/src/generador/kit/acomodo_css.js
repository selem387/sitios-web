// Detalles de diseño de las propuestas nuevas de restaurante (29-dic-2026). Salieron de la revisión, por otro agente, de la
// propuesta de prueba del acomodo de fotos (Coyote Maya): correo cortado, índice encima de los platillos, círculos con los
// lados planos, horario ilegible sobre una foto clara. Solo entran con textos.acomodo: lo ya hecho se vuelve a armar igual.
const circulo = (fig, borde = '') => `${fig}{position:relative;aspect-ratio:1;border-radius:50%;overflow:hidden;${borde}}${fig}>img{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;object-fit:cover}`;

// Los íconos de redes que aún no tienen liga miden lo mismo que los demás: todos en una línea y a la misma distancia.
const iconos = (fila, lado, color = 'inherit') => `${fila}{align-items:center!important}${fila}>.red-pend{display:inline-grid;place-items:center;width:${lado}px;height:${lado}px;margin:0;background:none;color:${color}}`;

const CSS = {
  // CE: el correo cabe en su columna; los círculos y los óvalos enteros, con su marco encima de la foto; en celular las ramas no tocan el texto.
  'l-rincon': `.rc-datos{grid-template-columns:repeat(auto-fit,minmax(min(100%,350px),1fr))!important}.rc-datos a{overflow-wrap:anywhere}
${circulo('.rc-gal figure')}
.rc-ovalo,.rc-ovalo2{padding:0!important;border:0!important;box-shadow:none!important;overflow:hidden}
.rc-ovalo>img,.rc-ovalo2>img{inset:0!important;width:100%!important;height:100%!important;border-radius:0!important}
.rc-ovalo::after,.rc-ovalo2::after{content:"";position:absolute;inset:0;border-radius:50%;pointer-events:none;border:4px solid #111;box-shadow:inset 0 0 0 6px var(--crema),inset 0 0 0 8px #111}
.rc-ovalo2::after{border-color:var(--guinda);box-shadow:inset 0 0 0 5px var(--beige),inset 0 0 0 7px var(--guinda)}
@media (max-width:760px){.rc-rama{display:none}}`,
  // CG: en computadora el índice fijo tiene su propia franja; en celular la placa no tapa las fotos y la fila de platillos no se pega a la orilla.
  'l-once': `.on-tel{overflow-wrap:anywhere}
@media (min-width:761px){.on-fila,.on-galeria,.on-visita{padding-right:200px}.on-tira .f2{right:200px;width:22%}.on-tira .f3{right:230px;width:24%}.on-tira.n2 .f2{right:200px}}
@media (max-width:760px){.on-placa{margin-top:14px}.on-fila{scroll-padding-left:16px;scrollbar-width:none}.on-fila::-webkit-scrollbar{display:none}}`,
  'l-pizarra': circulo('.pz-flota', 'border:6px solid var(--gis);box-shadow:0 26px 40px -18px rgba(0,0,0,.55);'),
  // CF: el nombre se lee aunque la foto traiga letras detrás.
  'l-taberna': '.tb-barra{padding-bottom:56px;background:linear-gradient(rgba(0,0,0,.82),rgba(0,0,0,.6) 55%,transparent)}',
  // AI: el horario va sobre una franja oscura; el correo, en un renglón.
  'l-bistro': `.bi-abierto{top:0;width:100%;max-width:none!important;padding:18px 12px 34px;background:linear-gradient(rgba(0,0,0,.72),rgba(0,0,0,.45) 55%,transparent)}
.bi-cont{container-type:inline-size}.bi-cont>a[href^="mailto:"]{text-transform:none!important;font-size:min(clamp(18px,2.2vw,26px),calc(100cqw/var(--letras,24)))!important}${iconos('.bi-cont .rs', 34)}`,
  // AK: los íconos del pie.
  'l-antojo': iconos('.an-pie .an-rs', 28, '#FFFFFF'),
  // AJ: la tarjeta de contacto va junto al mapa, no encima, y el correo cabe.
  'l-cantina': `.ca-contacto{align-items:stretch}.ca-tarjeta{container-type:inline-size;margin:0!important;padding:clamp(28px,3vw,42px) clamp(20px,2.6vw,36px)}.ca-tarjeta a{overflow-wrap:anywhere}.ca-tarjeta a[href^="mailto:"]{font-size:min(1em,calc((100cqw - 36px)/var(--letras,24)))!important}.ca-tarjeta .ca-dato>span{min-width:0}.ca-mapa{height:auto!important;min-height:320px}
.ca-pie .ca-rs{display:flex!important;justify-content:center}${iconos('.ca-pie .ca-rs', 22, 'var(--oro)')}
@media (max-width:860px){.ca-mf{aspect-ratio:4/5!important}}
@media (min-width:861px){.ca-contacto{grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);padding-right:clamp(16px,4vw,60px)}}`,
};

/** Las plantillas de restaurante con acomodo de fotos. */
export const DE_RESTAURANTE = /<body class="l-(rincon|once|pizarra|taberna|bistro|cantina|antojo|estrellas)\b/;

/** Si el correo no cabe en un renglón (la letra no baja de 20 px), se parte antes de la arroba y no a media palabra. */
const correoPorArroba = (html) => html.replace(/(<a [^>]*href="mailto:[^>]*>)([^<@]+)@([^<]+)<\/a>/g, '$1$2<wbr>@$3</a>');

/** Pone los detalles de su plantilla; una página de otra plantilla queda igual. */
export function conDetallesAcomodo(html) {
  const m = String(html).match(/<body class="(l-[a-z]+)/);
  if (!m || !DE_RESTAURANTE.test(html)) return html;
  html = correoPorArroba(html);
  if (!CSS[m[1]] || !html.includes('</head>')) return html;
  // Ancho del correo en su letra (em por letra, con aire), para que quepa en un renglón.
  const correo = (html.match(/href="mailto:([^"?]+)"/) || [])[1] || '';
  const em = { 'l-bistro': 0.6, 'l-cantina': 0.66 }[m[1]];
  const letras = em && correo ? `:root{--letras:${(correo.length * em).toFixed(1)}}` : '';
  return html.replace('</head>', () => `<style id="acomodo-detalles">${CSS[m[1]]}${letras}</style></head>`);
}
