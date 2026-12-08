// Opción BK "Columpio" (8-dic-2026). Única referencia: beampediatricdentalstudio.com (dentista infantil en Chattanooga).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Fondo gris muy claro (#F5F5F5), texto negro, botones negros en píldora con letra en mayúsculas y, sobre fotos,
//    píldoras gris claro con letra negra. Casi sin color: el color lo ponen las fotos.
// 2. Barra gris: logotipo a la izquierda, ligas, un círculo negro con Instagram y la píldora negra "Request appointment".
// 3. Portada: foto a todo lo ancho con las esquinas de abajo muy redondeadas; el titular (Capriola, blanco, ~68 px) corre
//    sobre una ola de lado a lado; abajo al centro, una píldora gris "About us".
// 4. Dos fotos: una rectangular redondeada con una píldora negra encimada en su esquina ("Learn about our services") y
//    otra en círculo (la doctora) con dos párrafos chicos debajo.
// 5. Foto a todo lo ancho oscurecida con un manifiesto enorme centrado en blanco y una píldora gris ("Take a tour").
// 6. "OUR DIFFERENCE": título en mayúsculas centrado y seis tarjetas en tres columnas: foto en círculo, título y texto
//    centrados.
// 7. Banda gris: a la izquierda un video con la píldora negra encimada abajo; a la derecha una foto con texto blanco
//    en negritas encima.
// 8. Foto a todo lo ancho con la píldora gris de la cita al centro.
// 9. Cierre en tres columnas: nombre, dirección, teléfono, correo, horario y círculo de Instagram; al centro, a la
//    derecha, una frase chica, una raya y dos ligas grandes subrayadas; a la derecha, una foto en círculo.
// Letra: Capriola y Work Sans (las dos están en Google Fonts).
//
// Técnica: CSS nativo; la ola es un SVG con textPath que un script corto hace correr (quieta con prefers-reduced-motion);
// otro cierra el menú del celular.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BK = { titulos: 'Capriola', cuerpo: 'Work Sans', ui: 'Work Sans', estilo: 'amigable' };
export const URL_FUENTES_BK = 'https://fonts.googleapis.com/css2?family=Capriola&family=Work+Sans:wght@400;500;600&display=swap';

/** Teléfono legible: los últimos 10 dígitos como (999) 218-7430 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `(${x.slice(0, 3)}) ${x.slice(3, 6)}-${x.slice(6)}`;
}

/** Texto que corre en la ola: el titular repetido con un punto medio (seis veces, para que nunca se vea el final). */
export function textoOla(titular) {
  const t = String(titular || '').replace(/\s+/g, ' ').trim();
  return t ? Array(6).fill(`${t}  ·  `).join('') : '';
}

const IG = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor"/></svg>';
const OLA = 'M-500 150C-300 60-100 60 100 130S500 215 720 140 1140 55 1340 120 1740 210 1960 140 2380 60 2580 125';

/** Portada: foto a todo lo ancho con esquinas redondeadas abajo, el titular corriendo en una ola y la píldora gris. */
export function portadaColumpio({ titular, foto, img, enPortada, boton }) {
  if (foto?.url) enPortada.add(foto.url);
  const ola = textoOla(titular);
  return `<section class="cp-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="cp-hero-foto">${img(foto, { eager: true })}</figure>` : ''}<h1 class="cp-h1"><span class="cp-sr">${esc(titular)}</span><svg class="cp-ola" viewBox="0 0 1440 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><path id="cp-ola" d="${OLA}"/></defs><text><textPath href="#cp-ola" startOffset="0">${esc(ola)}</textPath></text></svg></h1>${boton ? `<a class="cp-pild gris cp-hero-b" href="#${boton.ancla}">${esc(boton.texto)}</a>` : ''}</section>`;
}

/** Dos fotos: la rectangular con la píldora negra encimada y la redonda con los párrafos debajo. */
export function sobreColumpio({ titulo, texto, rect, circulo, img, firma, boton }) {
  if (!texto) return '';
  const izq = rect ? `<div class="cp-rect"><figure>${img(rect)}</figure>${boton ? `<a class="cp-pild negra" href="#${boton.ancla}">${esc(boton.texto)}</a>` : ''}</div>` : '';
  const der = `<div class="cp-sobre-der">${circulo ? `<figure class="cp-circ">${img(circulo)}</figure>` : ''}<h2 class="cp-chico">${esc(titulo)}${firma ? ` · ${esc(firma)}` : ''}</h2>${parrafosHTML(texto, 'cp-p')}${!rect && boton ? `<p><a class="cp-pild negra" href="#${boton.ancla}">${esc(boton.texto)}</a></p>` : ''}</div>`;
  return `<section class="cp-sobre${rect ? '' : ' sin-rect'}${circulo ? '' : ' sin-circ'}" id="sobre"><div class="cp-in">${izq}${der}</div></section>`;
}

/** Manifiesto: foto a todo lo ancho oscurecida (o el color de la marca) con la frase enorme y la píldora gris. */
export function manifiestoColumpio({ texto, foto, img, boton }) {
  if (!texto) return '';
  return `<section class="cp-manif${foto ? '' : ' sin-foto'}">${foto ? `<figure>${img(foto)}</figure>` : ''}<div class="cp-manif-in"><p>${esc(texto)}</p>${boton ? `<a class="cp-pild gris" href="#${boton.ancla}">${esc(boton.texto)}</a>` : ''}</div></section>`;
}

/** Tarjetas centradas en tres columnas: círculo (foto, o el pastel de la marca con la inicial), título y texto. */
function tarjetas(items) {
  return `<ul class="cp-tjs n${Math.min(items.length, 3)}">${items.map((x) => `<li>${x.foto ? `<figure class="cp-bola">${x.foto}</figure>` : `<span class="cp-bola letra" aria-hidden="true">${esc(x.marca)}</span>`}<h3>${esc(x.titulo)}</h3>${x.texto ? `<p>${esc(x.texto)}</p>` : ''}${x.extra || ''}</li>`).join('')}</ul>`;
}

/** Servicios: título en mayúsculas centrado y las tarjetas con foto en círculo. */
export function serviciosColumpio({ titulo, texto, grupos, fotos, img, waFoto, precios }) {
  if (!grupos.length) return '';
  const items = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const extra = `${precio ? `<p class="cp-precio">${esc(precio)}</p>` : ''}<a class="cp-liga"${waFoto({ nombre: g.nombre })}>Preguntar</a>`;
    return { titulo: g.nombre, texto: det, foto: fotos[k] ? img(fotos[k]) : '', marca: String(g.nombre).trim().charAt(0).toUpperCase(), extra };
  });
  return `<section class="cp-blanca cp-sv" id="servicios"><div class="cp-in"><h2 class="cp-titulo">${esc(titulo)}</h2>${texto ? `<p class="cp-intro">${esc(texto)}</p>` : ''}${tarjetas(items)}</div></section>`;
}

/** Proceso: las mismas tarjetas, con el número del paso en el círculo pastel. */
export function procesoColumpio({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const items = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    return { titulo: a.trim(), texto: r.join(' ').trim(), marca: String(k + 1) };
  });
  return `<section class="cp-proceso" id="proceso"><div class="cp-in"><h2 class="cp-titulo">${esc(titulo)}</h2>${tarjetas(items)}</div></section>`;
}

/** Banda gris: foto con la píldora negra encimada abajo y, a la derecha, foto con las opiniones en blanco encima. */
export function resenasColumpio({ titulo, testimonios, capturas, izq, der, img, wa, cta }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.slice(0, 3).map((x) => `<blockquote class="cp-op"><p>&ldquo;${esc(x.texto)}&rdquo;</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const resto = testimonios.slice(3).map((x) => `<blockquote class="cp-op"><p>&ldquo;${esc(x.texto)}&rdquo;</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="cp-cap">${img(x)}</figure>`).join('');
  const caja = tjs ? `<div class="cp-res-der${der ? '' : ' sin-foto'}">${der ? `<figure>${img(der)}</figure>` : ''}<div class="cp-res-txt"><h2 class="cp-chico">${esc(titulo)}</h2>${tjs}</div></div>` : `<h2 class="cp-titulo">${esc(titulo)}</h2>`;
  const izqH = izq && tjs ? `<div class="cp-res-izq"><figure>${img(izq)}</figure><a class="cp-pild negra"${wa}>${esc(cta)}</a></div>` : '';
  return `<section class="cp-res${izqH ? '' : ' sin-izq'}" id="resenas"><div class="cp-in"><div class="cp-res-fila">${izqH}${caja}</div>${resto || caps ? `<div class="cp-res-mas">${resto}${caps}</div>` : ''}</div></section>`;
}

/** Nuestro espacio: título centrado y las fotos en un mosaico de esquinas suaves. */
export function trabajoColumpio({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const fig = (x) => `<figure><a${waFoto(x)}>${img(x)}</a>${x.tipo === 'foto_producto' && x.nombre ? `<figcaption>${esc(x.nombre)}</figcaption>` : ''}</figure>`;
  return `<section class="cp-trabajo" id="trabajo"><div class="cp-in"><h2 class="cp-titulo">${esc(titulo)}</h2><div class="cp-galeria n${Math.min(fotos.length, 3)}">${fotos.map(fig).join('')}</div></div></section>`;
}

/** Foto a todo lo ancho con la píldora gris de la cita al centro. */
export function cierreColumpio({ foto, img, wa, cta }) {
  if (!foto) return '';
  return `<div class="cp-cierre"><figure>${img(foto)}</figure><a class="cp-pild gris"${wa}>${esc(cta)}</a></div>`;
}

/** Cierre en tres columnas: datos, frase con raya y ligas grandes subrayadas, y la foto en círculo. */
export function contactoColumpio({ titulo, nombre, dir, tel, wa, email, horario, ig, cta, otra, foto, img }) {
  const datos = [
    dir ? `<p>${esc(dir)}</p>` : '',
    tel ? `<p><b>Teléfono:</b> <a${wa}>${esc(telefono(tel))}</a></p>` : '',
    email ? `<p><b>Correo:</b> <a href="mailto:${esc(email)}">${esc(email)}</a></p>` : '',
    horario ? `<p><b>Horario</b><br>${esc(horario).replace(/;\s*/g, '<br>')}</p>` : '',
  ].join('');
  const igH = ig ? `<a class="cp-ig" href="${esc(ig)}" target="_blank" rel="noopener" aria-label="Instagram">${IG}</a>` : '';
  return `<section class="cp-blanca cp-contacto${foto ? '' : ' sin-foto'}" id="contacto"><div class="cp-in"><div class="cp-ct-datos"><h2>${esc(nombre)}</h2>${datos}${igH}</div><div class="cp-ct-ligas"><p class="cp-ct-frase">${esc(titulo)}</p><span class="cp-raya" aria-hidden="true"></span><a class="cp-grande"${wa}>${esc(cta)}</a>${otra ? `<a class="cp-grande" href="${esc(otra.href)}">${esc(otra.texto)}</a>` : ''}</div>${foto ? `<figure class="cp-circ">${img(foto)}</figure>` : ''}</div></section>`;
}

/** Logotipo: el del cliente o el nombre en Capriola con el giro chico debajo, como el del modelo. */
export function marcaColumpio({ logoHTML, nombre, giro }) {
  if (/<img/.test(logoHTML || '')) return `<span class="cp-marca con-logo">${logoHTML}</span>`;
  return `<span class="cp-marca"><b>${esc(nombre)}</b>${giro ? `<small>${esc(giro)}</small>` : ''}</span>`;
}

/** Barra gris: logotipo, ligas, círculo negro de Instagram y la píldora negra; en el celular, dos rayas que abren el menú. */
export function barraColumpio({ marca, navs, wa, cta, ig }) {
  const links = navs.filter(([id]) => id !== 'contacto').map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra cp-barra"><div class="in"><a class="cp-logo" href="#inicio">${marca}</a><nav class="cp-nav">${links}</nav><div class="cp-acc">${ig ? `<a class="cp-ig" href="${esc(ig)}" target="_blank" rel="noopener" aria-label="Instagram">${IG}</a>` : ''}<a class="cp-pild negra cp-barra-b"${wa}>${esc(cta)}</a></div><details class="cp-menu"><summary aria-label="Menú"><span></span><span></span></summary><nav class="cp-panel">${links}<a href="#contacto">${esc(navs.find(([id]) => id === 'contacto')?.[1] || 'Contacto')}</a><a class="cp-pild negra"${wa}>${esc(cta)}</a></nav></details></div></header>`;
}

export const JS_COLUMPIO = `<script>(()=>{const m=document.querySelector('.cp-menu');if(m){m.querySelectorAll('.cp-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})}
const tp=document.querySelector('.cp-ola textPath'),tx=document.querySelector('.cp-ola text');if(!tp||!tx)return;
if(matchMedia('(prefers-reduced-motion: reduce)').matches){const sv=tx.closest('svg'),pa=document.getElementById('cp-ola'),fijar=()=>{const r=sv.getBoundingClientRect(),k=Math.max(r.width/1440,r.height/240),xl=(1440-r.width/k)/2+12;let L=0;while(L<3000&&pa.getPointAtLength(L).x<xl)L+=4;tp.setAttribute('startOffset',String(L))};fijar();addEventListener('resize',fijar);return}
let u=0,x=0,t0=0,ver=true;const medir=()=>{u=tx.getComputedTextLength()/6};
if('IntersectionObserver'in window)new IntersectionObserver(([e])=>{ver=e.isIntersecting}).observe(tx.closest('svg'));
const paso=t=>{if(!u)medir();const dt=t0?Math.min(64,t-t0):0;t0=t;if(ver&&u){x=(x+dt*.06)%u;tp.setAttribute('startOffset',String(-x))}requestAnimationFrame(paso)};
(document.fonts?document.fonts.ready:Promise.resolve()).then(()=>{medir();requestAnimationFrame(paso)})})();</script>`;

export function retocarColumpio(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraColumpio(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="cp-pie"><div class="cp-in"><p>${dentro}</p></div></footer>`);
}

export const CSS_COLUMPIO = `
html:has(body.l-columpio){background:#F5F5F5}
body.l-columpio{--cp-gris:#F5F5F5;--cp-tinta:#111111;--cp-pastel:var(--banda);--cp-boton:var(--p);background:var(--cp-gris);color:var(--cp-tinta);font-family:'Work Sans',system-ui,sans-serif;font-size:16px}
body.l-columpio h1,body.l-columpio h2,body.l-columpio h3{font-family:'Capriola',system-ui,sans-serif;font-weight:400;letter-spacing:-.02em;text-transform:none;color:var(--cp-tinta)}
body.l-columpio img,body.l-columpio figure{border-radius:0}
.cp-in{max-width:1324px;margin:0 auto;padding:0 clamp(16px,4vw,58px)}
.cp-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.cp-p{font:400 14px/1.6 'Work Sans',sans-serif;letter-spacing:.01em;margin:0 0 14px;max-width:42em}
body.l-columpio .cp-chico{font:600 12px/1.4 'Work Sans',sans-serif;letter-spacing:.08em;text-transform:uppercase;margin:0 0 14px;color:inherit}
body.l-columpio .cp-titulo{font-size:clamp(32px,3.3vw,47px);line-height:1.1;text-transform:uppercase;text-align:center;margin:0 0 clamp(36px,4vw,56px)}
.cp-intro{font:400 15px/1.6 'Work Sans',sans-serif;text-align:center;max-width:40em;margin:calc(-1*clamp(18px,2vw,30px)) auto clamp(36px,4vw,56px)}
/* píldoras */
.cp-pild{display:inline-flex;align-items:center;justify-content:center;text-align:center;min-height:48px;padding:12px clamp(22px,2.6vw,36px);border-radius:999px;font:400 15px/1.25 'Work Sans',sans-serif;letter-spacing:.04em;text-transform:uppercase;text-decoration:none!important;transition:transform .2s,background-color .2s;max-width:100%}
.cp-pild:hover{transform:translateY(-2px)}
.cp-pild.negra{background:var(--cp-boton);color:#FFFFFF!important}
.cp-pild.gris{background:rgba(229,229,229,.92);color:var(--cp-tinta)!important}
.cp-pild.gris:hover{background:#FFFFFF}
.cp-liga{font:500 13px/1.3 'Work Sans',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--cp-tinta)!important;text-decoration:underline!important;text-underline-offset:4px}
/* barra */
body.l-columpio .cp-barra{position:sticky;top:0;z-index:50;background:var(--cp-gris);border:0;box-shadow:none}
body.l-columpio .cp-barra .in{display:grid;grid-template-columns:minmax(0,auto) minmax(0,1fr) auto;align-items:center;gap:clamp(20px,3vw,54px);height:clamp(84px,9.3vw,134px);max-width:none;padding:0 clamp(16px,4vw,58px) 0 clamp(16px,6.9vw,99px)}
.cp-logo{position:relative;z-index:2;display:block;min-width:0;max-width:min(100%,420px);text-decoration:none;color:var(--cp-tinta)}
.cp-marca{display:flex;flex-direction:column;align-items:center;min-width:0;max-width:100%}
.cp-marca b{font:400 clamp(24px,2vw,30px)/1 'Capriola',sans-serif;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.cp-marca small{font:400 12px/1.2 'Work Sans',sans-serif;letter-spacing:.04em;text-transform:uppercase;margin-top:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.cp-marca .logo{height:clamp(46px,5vw,76px);width:auto}
body.l-columpio .cp-nav{display:flex;flex-wrap:nowrap;gap:26px;min-width:0}
.cp-nav a{font:400 17px/1.3 'Capriola',sans-serif;color:var(--cp-tinta);text-decoration:none;white-space:nowrap}
.cp-nav a:hover{text-decoration:underline;text-underline-offset:5px}
.cp-acc{display:flex;align-items:center;gap:14px}
.cp-ig{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:var(--cp-tinta);color:#FFFFFF!important;flex:0 0 auto}
.cp-barra-b{min-height:66px;padding:0 34px}
body.l-columpio .cp-menu{display:none;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.cp-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:9px;width:48px;height:48px;padding:0 6px;cursor:pointer;position:relative;z-index:2}
.cp-menu summary::-webkit-details-marker{display:none}
.cp-menu summary span{display:block;height:2px;background:var(--cp-tinta);transition:transform .25s}
.cp-menu[open] summary span:nth-child(1){transform:translateY(5.5px) rotate(45deg)}
.cp-menu[open] summary span:nth-child(2){transform:translateY(-5.5px) rotate(-45deg)}
body.l-columpio .cp-barra .cp-panel{position:fixed;inset:0 0 auto 0;height:100vh;height:100svh;padding:110px 24px 40px;background:var(--cp-gris);display:flex;flex-direction:column;align-items:center;gap:6px;z-index:1;overflow:auto}
.cp-panel a:not(.cp-pild){font:400 30px/1.3 'Capriola',sans-serif;color:var(--cp-tinta);text-decoration:none;padding:8px 0}
.cp-panel .cp-pild{margin-top:24px}
/* portada */
.cp-hero{position:relative;height:clamp(520px,calc(100svh - 134px),900px);border-radius:0 0 clamp(18px,4vw,60px) clamp(18px,4vw,60px);overflow:hidden;background:var(--cp-boton);margin:0}
body.l-columpio .cp-hero-foto{position:absolute;inset:0;margin:0}
.cp-hero-foto img{width:100%;height:100%;object-fit:cover}
.cp-hero-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.22),rgba(0,0,0,.04) 55%,rgba(0,0,0,.12))}
body.l-columpio .cp-h1{position:absolute;left:0;right:0;top:clamp(70px,9vw,110px);margin:0;font-size:1px;line-height:0}
.cp-ola{display:block;width:100%;height:max(190px,16.7vw);overflow:visible;filter:drop-shadow(0 2px 14px rgba(0,0,0,.18))}
.cp-ola text{font-family:'Capriola',sans-serif;font-size:72px;letter-spacing:-1px;fill:#FFFFFF;dominant-baseline:middle}
.cp-hero-b{white-space:nowrap;position:absolute;left:50%;bottom:clamp(28px,4vw,56px);transform:translateX(-50%);min-height:66px;padding:0 36px}
.cp-hero-b:hover{transform:translate(-50%,-2px)}
.cp-hero.sin-foto{height:clamp(420px,60vh,620px)}
/* dos fotos */
.cp-sobre{padding:clamp(50px,6vw,90px) 0 clamp(50px,5vw,60px)}
.cp-sobre .cp-in{display:grid;grid-template-columns:minmax(0,1.42fr) minmax(0,1fr);gap:clamp(30px,6vw,110px);align-items:start}
.cp-sobre.sin-rect .cp-in{grid-template-columns:minmax(0,1fr);max-width:820px;text-align:center}
.cp-sobre.sin-rect .cp-p{margin-left:auto;margin-right:auto}
.cp-rect{position:relative;padding:45px 0 0}
body.l-columpio .cp-rect figure{margin:0;border-radius:10px;overflow:hidden;width:min(100%,657px)}
.cp-rect img{display:block;width:100%;aspect-ratio:657/423;object-fit:cover}
.cp-rect .cp-pild{position:absolute;top:0;right:0;min-height:68px;max-width:220px;padding:10px 40px}
.cp-sobre-der{display:flex;flex-direction:column;align-items:flex-start}
.cp-sobre.sin-rect .cp-sobre-der{align-items:center}
body.l-columpio .cp-circ{margin:0 0 22px;border-radius:50%;overflow:hidden;width:min(100%,380px);aspect-ratio:1;align-self:center}
.cp-circ img{width:100%;height:100%;object-fit:cover}
/* manifiesto */
.cp-manif{position:relative;min-height:clamp(560px,62vw,900px);display:flex;color:#FFFFFF;background:var(--cp-boton);overflow:hidden}
body.l-columpio .cp-manif figure{position:absolute;inset:0;margin:0}
.cp-manif img{width:100%;height:100%;object-fit:cover}
.cp-manif figure::after{content:"";position:absolute;inset:0;background:rgba(40,36,32,.42)}
.cp-manif-in{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:40px;width:100%;padding:clamp(40px,5vw,80px) clamp(16px,2vw,30px) clamp(50px,6vw,95px);text-align:center}
.cp-manif p{font:400 clamp(30px,3.3vw,47px)/1.12 'Capriola',sans-serif;letter-spacing:-.02em;margin:0;max-width:30em;text-wrap:balance}
.cp-manif.sin-foto{min-height:0}
.cp-manif.sin-foto .cp-manif-in{padding:clamp(70px,8vw,120px) clamp(16px,4vw,58px)}
/* tarjetas */
.cp-blanca{background:#FFFFFF}
.cp-sv,.cp-proceso{padding:clamp(60px,6.5vw,94px) 0 clamp(50px,6vw,90px)}
.cp-tjs{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(50px,7vw,100px) clamp(24px,4vw,60px)}
.cp-tjs.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:860px;margin:0 auto}
.cp-tjs.n1{grid-template-columns:minmax(0,1fr);max-width:420px;margin:0 auto}
.cp-tjs li{display:flex;flex-direction:column;align-items:center;text-align:center;max-width:290px;margin:0 auto;width:100%}
body.l-columpio .cp-bola{width:188px;height:188px;border-radius:50%;overflow:hidden;margin:0 0 14px;flex:0 0 auto}
.cp-bola img{width:100%;height:100%;object-fit:cover}
.cp-bola.letra{display:grid;place-items:center;background:var(--cp-pastel);color:var(--cp-tinta);font:400 72px/1 'Capriola',sans-serif}
body.l-columpio .cp-tjs h3{font-size:clamp(23px,1.85vw,27px);line-height:1.12;margin:0 0 8px}
.cp-tjs p{font:400 15px/1.6 'Work Sans',sans-serif;letter-spacing:.01em;margin:0 0 10px}
.cp-tjs .cp-precio{font-weight:600}
.cp-proceso .cp-bola{width:120px;height:120px}
.cp-proceso .cp-bola.letra{font-size:52px}
/* reseñas en banda gris */
.cp-res{padding:clamp(40px,3.4vw,48px) 0}
.cp-res .cp-in{max-width:none;padding:0 0 0 clamp(16px,15.6vw,225px)}
.cp-res-fila{display:grid;grid-template-columns:minmax(0,490px) minmax(0,1fr);gap:11px;align-items:start}
.cp-res.sin-izq .cp-res-fila{grid-template-columns:minmax(0,1fr)}
.cp-res.sin-izq .cp-in{padding:0 clamp(16px,4vw,58px);max-width:1324px}
.cp-res-izq{position:relative;padding-bottom:20px}
body.l-columpio .cp-res-izq figure{margin:0;overflow:hidden}
.cp-res-izq img{display:block;width:100%;aspect-ratio:490/276;object-fit:cover}
.cp-res-izq .cp-pild{position:absolute;left:calc(-1*clamp(0px,11.6vw,167px));bottom:0;min-height:67px;max-width:267px;padding:10px 40px}
.cp-res-der{position:relative;min-height:clamp(320px,26vw,374px);display:flex;align-items:center;overflow:hidden;color:#FFFFFF;background:var(--cp-boton)}
body.l-columpio .cp-res-der figure{position:absolute;inset:0;margin:0}
.cp-res-der img{width:100%;height:100%;object-fit:cover}
.cp-res-der figure::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.5),rgba(0,0,0,.18))}
.cp-res-txt{position:relative;padding:clamp(28px,3.5vw,50px) clamp(20px,4vw,55px);max-width:460px}
body.l-columpio .cp-op{margin:0 0 20px;border:0;padding:0;background:none;box-shadow:none;border-radius:0}
.cp-op p{font:600 15px/1.6 'Work Sans',sans-serif;margin:0 0 4px}
body.l-columpio .cp-op cite{display:block;font:400 13px/1.3 'Work Sans',sans-serif;font-style:normal;color:inherit;opacity:.92}
.cp-res-mas{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:24px;padding:30px clamp(16px,4vw,58px) 0 0}
.cp-res-mas .cp-op{background:#FFFFFF;padding:24px;border-radius:10px}
.cp-res-mas .cp-op p{font-weight:500}
.cp-cap img{max-width:100%;height:auto;border-radius:10px}
.cp-res.sin-izq .cp-res-der{min-height:0}
/* nuestro espacio */
.cp-trabajo{padding:clamp(60px,6.5vw,94px) 0}
.cp-galeria{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.cp-galeria.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.cp-galeria.n1{grid-template-columns:minmax(0,1fr);max-width:820px;margin:0 auto}
body.l-columpio .cp-galeria figure{position:relative;margin:0;border-radius:10px;overflow:hidden}
.cp-galeria a{display:block}
.cp-galeria img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;transition:transform .5s}
.cp-galeria a:hover img{transform:scale(1.03)}
.cp-galeria figcaption{position:absolute;left:12px;bottom:12px;background:rgba(229,229,229,.94);color:var(--cp-tinta);font:400 13px/1.2 'Work Sans',sans-serif;letter-spacing:.04em;text-transform:uppercase;padding:9px 16px;border-radius:999px}
/* preguntas */
body.l-columpio #faq{padding:clamp(60px,6.5vw,94px) 0;background:#FFFFFF}
body.l-columpio #faq .wrap{max-width:900px;padding:0 clamp(16px,4vw,58px)}
body.l-columpio #faq .faq-l h2{font-size:clamp(32px,3.3vw,47px);line-height:1.1;text-transform:uppercase;text-align:center;margin:0 0 clamp(30px,4vw,50px)}
body.l-columpio #faq details{border:0;border-bottom:1px solid #DDDDDD;padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-columpio #faq details:first-of-type{border-top:1px solid #DDDDDD}
body.l-columpio #faq summary{font:400 clamp(19px,1.6vw,22px)/1.3 'Capriola',sans-serif;color:var(--cp-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:20px 2px}
body.l-columpio #faq summary::-webkit-details-marker{display:none}
body.l-columpio #faq summary::after{content:"+";flex:0 0 auto;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--cp-pastel);font:400 22px/1 'Work Sans',sans-serif;transition:transform .25s}
body.l-columpio #faq details[open] summary::after{transform:rotate(45deg)}
body.l-columpio #faq details p{font:400 15px/1.6 'Work Sans',sans-serif;margin:0 2px 20px;max-width:46em}
/* foto final */
.cp-cierre{position:relative;height:clamp(420px,54vw,776px);overflow:hidden;display:flex;align-items:flex-end;justify-content:center}
body.l-columpio .cp-cierre figure{position:absolute;inset:0;margin:0}
.cp-cierre img{width:100%;height:100%;object-fit:cover}
.cp-cierre .cp-pild{position:relative;margin-bottom:clamp(60px,10vw,155px);min-height:86px;max-width:min(434px,calc(100% - 32px));padding:12px 36px}
/* cierre en tres columnas */
.cp-contacto{padding:clamp(40px,3.4vw,48px) 0 clamp(50px,5vw,70px)}
.cp-contacto .cp-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,.95fr);gap:40px clamp(24px,3vw,40px);align-items:start;max-width:1240px}
.cp-contacto.sin-foto .cp-in{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
body.l-columpio .cp-ct-datos h2{font-size:clamp(26px,2.1vw,30px);line-height:1.15;margin:0 0 20px}
.cp-ct-datos p{font:400 14px/1.55 'Work Sans',sans-serif;margin:0 0 16px;overflow-wrap:anywhere}
.cp-ct-datos b{font-weight:600}
.cp-ct-datos a{color:var(--cp-tinta);text-decoration:underline;text-underline-offset:3px}
.cp-ct-datos .cp-ig{margin-top:30px}
.cp-ct-ligas{display:flex;flex-direction:column;align-items:flex-end;text-align:right}
.cp-ct-frase{font:400 14px/1.5 'Work Sans',sans-serif;margin:8px 0 6px}
.cp-raya{width:12px;height:1.5px;background:var(--cp-tinta);margin:0 0 38px}
.cp-grande{font:400 clamp(32px,2.8vw,40px)/1.05 'Capriola',sans-serif;letter-spacing:-.02em;color:var(--cp-tinta)!important;text-decoration:underline!important;text-decoration-thickness:1.5px!important;text-underline-offset:6px;margin:0 0 34px;max-width:100%;overflow-wrap:anywhere}
.cp-contacto .cp-circ{width:min(100%,375px);margin:0;justify-self:end}
body.l-columpio .cp-pie{margin:0;border:0;background:#FFFFFF;color:var(--cp-tinta);padding:18px 0 90px;border-top:1px solid #EEEEEE;text-align:left}
.cp-pie p{margin:0;font:400 12px/1.5 'Work Sans',sans-serif}
body.l-columpio .cp-pie a:not(.pie-logo){background:none;border:0;padding:0;color:inherit;text-decoration:underline}
body.l-columpio .wa{background:var(--cp-boton)}
@media (prefers-reduced-motion:reduce){.cp-pild,.cp-galeria img,.cp-menu summary span,body.l-columpio #faq summary::after{transition:none}.cp-pild:hover,.cp-hero-b:hover{transform:none}.cp-hero-b:hover{transform:translateX(-50%)}}
@media (max-width:1180px){
  body.l-columpio .cp-barra .in{grid-template-columns:minmax(0,1fr) auto auto;padding:0 clamp(16px,4vw,40px)}
  body.l-columpio .cp-nav{display:none}
  .cp-barra-b{display:none}
  body.l-columpio .cp-menu{display:block}
  .cp-marca{align-items:flex-start}
  .cp-res .cp-in{padding:0 clamp(16px,4vw,58px)}
  .cp-res-izq .cp-pild{left:-8px}
}
@media (max-width:760px){
  .cp-marca b{font-size:19px;letter-spacing:0}
  .cp-marca small{font-size:10px;margin-top:5px}
  .cp-acc .cp-ig{display:none}
  .cp-hero{height:clamp(440px,72svh,560px)}
  .cp-hero-b{min-height:60px}
  .cp-sobre .cp-in{grid-template-columns:minmax(0,1fr)}
  .cp-rect{padding:0 0 34px}
  .cp-rect .cp-pild{top:auto;bottom:0;right:auto;left:50%;transform:translateX(-50%);min-height:56px;width:max-content;max-width:calc(100% - 32px)}
  .cp-rect .cp-pild:hover{transform:translate(-50%,-2px)}
  .cp-sobre-der{align-items:stretch}
  body.l-columpio .cp-circ{width:min(78%,300px)}
  .cp-manif{min-height:clamp(520px,150vw,700px)}
  .cp-tjs,.cp-tjs.n2{grid-template-columns:minmax(0,1fr);gap:56px}
  .cp-res-fila{grid-template-columns:minmax(0,1fr);gap:24px}
  .cp-res-izq{padding-bottom:34px}
  .cp-res-izq .cp-pild{left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 32px);min-height:56px}
  .cp-res-izq .cp-pild:hover{transform:translate(-50%,-2px)}
  .cp-res-mas{padding:24px 0 0}
  .cp-galeria,.cp-galeria.n2{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .cp-galeria.n1{grid-template-columns:minmax(0,1fr)}
  .cp-cierre .cp-pild{min-height:64px}
  .cp-galeria figcaption{left:8px;bottom:8px;right:8px;width:max-content;max-width:calc(100% - 16px);font-size:10px;padding:6px 10px}
  .cp-contacto .cp-in,.cp-contacto.sin-foto .cp-in{grid-template-columns:minmax(0,1fr)}
  .cp-contacto .cp-circ{justify-self:center;width:min(86%,330px)}
}
@media (max-width:760px) and (prefers-reduced-motion:reduce){.cp-rect .cp-pild:hover,.cp-res-izq .cp-pild:hover{transform:translateX(-50%)}}
`;
