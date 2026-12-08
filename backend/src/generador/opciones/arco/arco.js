// Opción AO "Arco" (8-dic-2026). Única referencia: iresrenovation.fr (renovación de interiores, París).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Fondo blanco, tinta azul marino (#132941), un arena (#B79F83) en etiquetas, trazos y el bloque de contacto, y un
//    azul claro (#C0E3F1) en las pastillas.
// 2. Barra flotante: logo a la izquierda, menú en una pastilla azul claro con el primer punto en blanco, botón azul
//    marino "Contáctenos →" a la derecha (en celular, un círculo azul claro con el menú).
// 3. Portada: etiqueta diminuta "✷ DESDE 2018", un titular enorme en serif de alto contraste de tres renglones, un
//    texto corto en mayúsculas a su lado, trazos finos color arena (arco, rectángulo, triángulo) y abajo una foto ancha
//    con la parte de arriba en arco, montada bajo el último renglón del titular; un círculo azul claro con una flecha.
// 4. Presentación: etiqueta y un párrafo enorme en serif cuyas palabras se van encendiendo al bajar; pastilla azul clara.
// 5. Servicios: lista con un ícono de línea en un cuadrito, el nombre en serif y su explicación; a la derecha, fotos
//    altas con un sello redondo azul marino.
// 6. Proyectos: fotos en dos columnas desfasadas, unas con la parte de arriba en arco, sobre una palabra gigante azul
//    pálido; botón azul marino "Ver todos los proyectos".
// 7. Caja azul pálida con tres ventajas con ícono, montada sobre una banda azul marino (especialidades, mapa).
// 8. Contacto: bloque arena con la palabra "Contact —" gigante en blanco que corre, una línea y cuatro columnas de datos.
// Letra: Gloock (sustituye a Bdgitalonamoxa) para titulares y Sora (la del modelo) para textos.
//
// Técnica: CSS nativo y un script corto (menú del celular, palabras que se encienden). Sin librerías. Con "reducir
// movimiento" el párrafo queda encendido y la palabra del contacto no corre.
import { esc } from '../../kit/utiles.js';

export const PAR_AO = { titulos: 'Gloock', cuerpo: 'Sora', ui: 'Sora', estilo: 'elegante' };
export const URL_FUENTES_AO = 'https://fonts.googleapis.com/css2?family=Gloock&family=Sora:wght@300;400;500;600&display=swap';
export const MAX_FOTOS_SV = 3;

// Íconos de línea (24 × 24) para los servicios y las ventajas; se repiten en orden.
const ICONOS = [
  '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h6"/><circle cx="16" cy="16" r="3"/><path d="m18.2 18.2 2.8 2.8"/>',
  '<rect x="3" y="3" width="18" height="18"/><path d="M3 9h8v12M11 14h10M15 3v6"/>',
  '<rect x="4" y="3" width="14" height="5" rx="1"/><path d="M18 5.5h2v5h-8v3"/><rect x="10.5" y="13.5" width="3" height="7"/>',
  '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 15h7M9 19h4"/>',
  '<path d="M3 21h18M4 9h16M4 9l8-6 8 6M6 9v12M10 9v12M14 9v12M18 9v12"/>',
  '<rect x="3" y="3" width="18" height="18"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3M14 9l2 2"/>',
  '<path d="M3 20h18M5 20V9l7-5 7 5v11"/><path d="M10 20v-6h4v6"/>',
];
export const icono = (k) => `<span class="ar-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">${ICONOS[k % ICONOS.length]}</svg></span>`;

/** Tamaño del titular según su largo: corto y enorme como el modelo; largo, más chico para que no ocupe media página. */
export function tamTitular(texto) {
  const n = Math.max(8, String(texto || '').length);
  const pc = Math.max(4.2, Math.min(10, 190 / n)).toFixed(2);
  const cel = Math.round(Math.max(34, Math.min(60, 1100 / n)));
  return { pc, cel };
}

const TRAZOS = `<svg class="ar-trazos" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke="currentColor"><path vector-effect="non-scaling-stroke" d="M-2 386 C140 370 250 440 312 552"/><path vector-effect="non-scaling-stroke" d="M167 580V462h430v118"/><path vector-effect="non-scaling-stroke" d="M1218 590V304l230 170"/><path vector-effect="non-scaling-stroke" d="M1000 498l150-38 26 100"/></svg>`;

/** Portada: etiqueta, titular enorme, texto en mayúsculas, trazos finos y la foto con la parte de arriba en arco. */
export function portadaArco({ etiqueta, titular, subtitulo, foto, img, enPortada }) {
  if (foto?.url) enPortada.add(foto.url);
  const { pc, cel } = tamTitular(titular);
  return `<section class="ar-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${TRAZOS}<div class="ar-hero-in">${etiqueta ? `<p class="ar-etq">${esc(etiqueta)}</p>` : ''}<div class="ar-hero-tit"><h1 style="--pc:${pc}vw;--cel:${cel}px">${esc(titular)}</h1>${subtitulo ? `<p class="ar-hero-sub">${esc(subtitulo)}</p>` : ''}</div><a class="ar-flecha" href="#sobre" aria-label="Bajar"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg></a></div>${foto?.url ? `<figure class="ar-hero-foto">${img(foto, { eager: true })}</figure>` : ''}</section>`;
}

/** Servicios: ícono, nombre en serif y explicación; a la derecha fotos altas con el sello redondo. */
export function serviciosArco({ titulo, grupos, fotos, img, inicial, precios }) {
  if (!grupos.length) return '';
  const items = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? (una.nombre ? `${una.nombre}. ${una.detalle || ''}` : una.detalle) : '';
    const precio = una && precios && una.precio ? `<em class="ar-precio">${esc(una.precio)}</em>` : '';
    const ops = !una ? `<ul class="ar-ops">${g.opciones.map((o) => `<li><span>${esc(o.nombre || '')}${o.detalle ? `<small>${esc(o.detalle)}</small>` : ''}</span>${precios && o.precio ? `<em>${esc(o.precio)}</em>` : ''}</li>`).join('')}</ul>` : '';
    return `<article class="ar-sv-it">${icono(k)}<h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(String(det).trim())}</p>` : ''}${precio}${ops}</article>`;
  }).join('');
  const figs = fotos.slice(0, MAX_FOTOS_SV).map((x, k) => `<figure class="ar-sv-foto f${k}">${k === 0 ? `<span class="ar-sello" aria-hidden="true">${esc(inicial)}</span>` : ''}${img(x)}</figure>`).join('');
  return `<section class="ar-sv${figs ? '' : ' sin-fotos'}" id="servicios"><div class="ar-sv-txt"><h2 class="ar-etq">${esc(titulo)}</h2><div class="ar-sv-lista">${items}</div></div>${figs ? `<div class="ar-sv-fotos">${figs}</div>` : ''}</section>`;
}

/** Proyectos: dos columnas desfasadas, unas fotos con arco, palabra gigante pálida detrás y botón al final. */
export function proyectosArco({ titulo, fotos, img, waFoto, wa, boton }) {
  if (!fotos.length) return '';
  const fig = (x, k) => {
    const n = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    return `<figure class="ar-pr${k % 3 === 0 ? ' arco' : ''}">${img(x)}${n ? `<figcaption><a${waFoto(x)}>${esc(n)}</a></figcaption>` : ''}</figure>`;
  };
  const a = fotos.filter((x, k) => k % 2 === 0), b = fotos.filter((x, k) => k % 2 === 1);
  const palabra = String(titulo || '').split(/\s+/)[0] || '';
  return `<section class="ar-proyectos" id="trabajo"><p class="ar-palabra" aria-hidden="true">${esc(palabra)}</p><h2 class="ar-etq">${esc(titulo)}</h2><div class="ar-pr-cols${b.length ? '' : ' una'}"><div class="ar-col">${a.map((x, k) => fig(x, k * 2)).join('')}</div>${b.length ? `<div class="ar-col ar-col-b">${b.map((x, k) => fig(x, k * 2 + 1)).join('')}</div>` : ''}</div><p class="ar-centro"><a class="ar-boton"${wa}>${esc(boton)} <span aria-hidden="true">&#8594;</span></a></p></section>`;
}

/** Teléfono legible: los últimos 10 dígitos en grupos de 3, 3 y 4 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Contacto: bloque arena con la palabra gigante que corre, una línea y los datos en columnas. */
export function contactoArco({ titulo, wa, boton, tel, dir, horario, email, redes }) {
  const palabra = `<span>${esc(titulo)} &#8212; </span>`.repeat(4);
  const col = (etq, html) => (html ? `<div class="ar-dato"><p class="ar-dato-t">${esc(etq)}</p>${html}</div>` : '');
  const datos = [
    col('Escríbenos', `<a class="ar-boton"${wa}>${esc(boton)} <span aria-hidden="true">&#8594;</span></a>`),
    col('Teléfono', tel ? `<a class="ar-tel"${wa}>${esc(telefono(tel))}</a>` : ''),
    col('Dirección', dir ? `<p class="ar-linea">${esc(dir)}</p>` : ''),
    col('Horario', horario ? `<p class="ar-linea">${esc(horario)}</p>` : ''),
    col('Correo', email ? `<a class="ar-linea" href="mailto:${esc(email)}">${esc(email)}</a>` : ''),
    col('Síguenos', redes.length ? redes.map(([n, u]) => `<a class="ar-linea" href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('') : ''),
  ].join('');
  return `<section class="ar-contacto" id="contacto"><div class="ar-ct-caja"><div class="ar-gigante" aria-hidden="true"><div class="ar-gigante-in">${palabra}</div></div><h2 class="ar-oculto">${esc(titulo)}</h2><div class="ar-datos">${datos}</div></div></section>`;
}

/** Barra flotante: logo, menú en pastilla azul clara, botón de contacto y, en celular, el círculo del menú. */
export function barraArco({ logo, navs, wa, contacto }) {
  const links = [['inicio', 'Inicio'], ...navs.filter(([id]) => id !== 'contacto')].map(([id, t], k) => `<a${k ? '' : ' class="on"'} href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra ar-barra"><div class="in"><a class="ar-logo" href="#inicio">${logo}</a><nav class="ar-nav" id="ar-nav">${links}<a class="ar-nav-ct" href="#contacto">${esc(contacto)}</a></nav><a class="ar-ct"${wa}>${esc(contacto)} <span aria-hidden="true">&#8594;</span></a><button type="button" class="ar-menu" aria-label="Menú" aria-controls="ar-nav" aria-expanded="false"><span></span><span></span></button></div></header>`;
}

/** Ajustes finales: barra propia, pastilla bajo la presentación y pie en tres columnas. */
export function retocarArco(html, { nombre, lugar, wa, cta, navs, contacto }) {
  return html
    .replace(/<header class="barra"><div class="wrap in">([\s\S]*?)<nav>[\s\S]*?<\/nav><\/div><\/header>/, (m, logo) => barraArco({ logo, navs, wa, contacto }))
    .replace(/(<section class="sec sobre" id="sobre">[\s\S]*?)(<\/div><\/div><\/section>)/, (m, a, b) => `${a}<a class="ar-pastilla"${wa}>${esc(cta)} <span aria-hidden="true">&#8599;</span></a>${b}`)
    .replace(/(<section class="sec" id="proceso">[\s\S]*?<ol class="pasos">)([\s\S]*?)(<\/ol>)/, (m, a, lis, b) => { let k = 2; return a + lis.replace(/<li>/g, () => `<li>${icono(k++)}`) + b; })
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="ar-pie"><span>${esc(nombre)}</span><span>${dentro}</span><span>${esc(lugar || '')}</span></footer>`);
}

export const JS_ARCO = `<script>(()=>{const b=document.querySelector('.ar-menu'),n=document.getElementById('ar-nav');if(b&&n){b.addEventListener('click',()=>{const a=n.classList.toggle('abierto');b.setAttribute('aria-expanded',a)});n.addEventListener('click',e=>{if(e.target.closest('a')){n.classList.remove('abierto');b.setAttribute('aria-expanded','false')}})}
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const ps=[...document.querySelectorAll('.l-arco .sobre .historia')];if(!ps.length)return;const ws=[];ps.forEach(p=>{const t=p.textContent.split(/(\\s+)/);p.textContent='';t.forEach(x=>{if(/^\\s+$/.test(x)||!x){p.append(x);return}const s=document.createElement('span');s.className='ar-w';s.textContent=x;p.append(s);ws.push(s)})});const sec=ps[0].closest('.historias');const ver=()=>{const r=sec.getBoundingClientRect(),h=innerHeight,p=Math.min(1,Math.max(0,(h*.85-r.top)/(r.height+h*.35))),k=Math.round(p*ws.length);ws.forEach((w,i)=>w.classList.toggle('on',i<k))};addEventListener('scroll',ver,{passive:true});ver()})();</script>`;

export const CSS_ARCO = `
html:has(body.l-arco){background:#FFFFFF}
body.l-arco{--ar-marino:var(--p);--ar-arena:var(--banda);--ar-celeste:#C0E3F1;--ar-palido:#EEF8FC;background:#FFFFFF;color:var(--ar-marino);font-family:var(--fc);font-weight:300;font-size:15px}
body.l-arco h1,body.l-arco h3{font-family:var(--ft);font-weight:400;letter-spacing:-.01em;color:var(--ar-marino);text-wrap:balance}
body.l-arco img,body.l-arco figure{border-radius:0}
.ar-oculto{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
/* etiquetas: diminutas, en mayúsculas, color arena con la estrella */
.ar-etq,body.l-arco .sec h2{font:500 11px/1.3 var(--fc)!important;letter-spacing:.09em!important;text-transform:uppercase;color:var(--ar-arena)!important;margin:0 0 22px!important;text-wrap:nowrap}
.ar-etq::before,body.l-arco .sec h2::before{content:"\\2737";margin-right:6px;font-size:12px}
.ar-boton,.ar-ct{display:inline-flex;align-items:center;gap:10px;min-height:44px;padding:0 22px;border-radius:999px;background:var(--ar-marino);color:#FFFFFF!important;font:400 13px/1 var(--fc);text-decoration:none!important;transition:transform .2s}
.ar-boton:hover,.ar-ct:hover{transform:translateY(-2px)}
.ar-pastilla{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 18px;border-radius:999px;background:var(--ar-celeste);color:var(--ar-marino)!important;font:400 13px/1 var(--fc);text-decoration:none;margin-top:30px}
/* barra flotante */
body.l-arco .ar-barra{position:sticky;top:0;z-index:30;background:transparent;border:0;backdrop-filter:none;height:0;overflow:visible}
.ar-barra .in{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px clamp(16px,2.5vw,36px);height:auto}
.ar-logo{display:inline-flex;align-items:center;background:#FFFFFF;border-radius:999px;padding:4px 14px 4px 6px;text-decoration:none}
.ar-logo .logo{height:40px}
.ar-logo .nombre{font:600 20px/1 var(--fc);letter-spacing:.02em;color:var(--ar-arena);text-transform:uppercase;padding-left:8px}
.ar-nav{display:flex;align-items:center;gap:2px;background:var(--ar-celeste);border:3px solid var(--ar-celeste);border-radius:999px;box-shadow:0 0 0 1px rgba(255,255,255,.6)}
.ar-nav a{font:400 14px/1 var(--fc);color:var(--ar-marino);text-decoration:none;padding:13px 16px;border-radius:999px;white-space:nowrap}
.ar-nav a.on{background:#FFFFFF}
.ar-nav a:hover{background:rgba(255,255,255,.55)}
.ar-nav .ar-nav-ct{display:none}
.ar-ct{font-size:14px;min-height:50px;padding:0 26px;box-shadow:0 0 0 1px rgba(255,255,255,.35)}
.ar-menu{display:none;width:52px;height:52px;border-radius:50%;border:0;background:var(--ar-celeste);cursor:pointer;flex-direction:column;align-items:center;justify-content:center;gap:5px}
.ar-menu span{display:block;width:16px;height:1.6px;background:var(--ar-marino)}
/* portada */
.ar-hero{position:relative;padding:150px clamp(16px,3.5vw,50px) 0;overflow:hidden}
.ar-trazos{position:absolute;inset:0;width:100%;height:100%;color:var(--ar-arena);stroke-width:1.4;opacity:.9;pointer-events:none}
.ar-hero-in{position:relative;z-index:2}
.ar-hero .ar-etq{position:absolute;left:0;top:10px}
.ar-hero-tit{display:flex;align-items:flex-start;gap:clamp(20px,3.5vw,50px);margin-left:24%;max-width:72%}
.ar-hero h1{font-size:clamp(46px,var(--pc),150px);line-height:.88;margin:0;flex:0 1 auto;max-width:9.5em}
.ar-hero-sub{font:400 13px/1.65 var(--fc);text-transform:uppercase;letter-spacing:.01em;max-width:24em;margin-top:calc(var(--pc) * .45);flex:0 0 clamp(200px,19vw,270px)}
.ar-flecha{position:absolute;right:0;bottom:-6px;width:clamp(64px,7.3vw,106px);aspect-ratio:1;border-radius:50%;background:var(--ar-celeste);color:var(--ar-marino);display:grid;place-items:center;text-decoration:none;z-index:3}
body.l-arco .ar-hero-foto{position:relative;z-index:1;margin:clamp(-40px,-2.4vw,-12px) 0 0;border-top-left-radius:50% clamp(50px,7vw,110px);border-top-right-radius:50% clamp(50px,7vw,110px);overflow:hidden}
.ar-hero-foto img{width:100%;height:clamp(320px,46vw,680px);object-fit:cover}
.ar-hero.sin-foto{padding-bottom:90px}
/* presentación: párrafo enorme que se enciende */
body.l-arco .sobre{background:#FFFFFF;padding:clamp(90px,12vw,170px) 0 clamp(60px,8vw,110px)}
body.l-arco .sobre .wrap{max-width:1360px;padding:0 clamp(16px,3.5vw,50px)}
body.l-arco .sobre .s-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,3fr);gap:clamp(24px,4vw,70px);align-items:start}
body.l-arco .sobre .s-in.sin-foto{grid-template-columns:1fr}
body.l-arco .sobre .retrato{margin:52px 0 0;max-width:300px;border-top-left-radius:50% 70px;border-top-right-radius:50% 70px;overflow:hidden}
body.l-arco .sobre .retrato img{width:100%;aspect-ratio:4/5;object-fit:cover}
body.l-arco .sobre .historia{font:400 clamp(26px,2.7vw,42px)/1.22 var(--ft);letter-spacing:-.01em;color:var(--ar-marino);max-width:none;margin:0 0 .6em}
body.l-arco .sobre .historia .ar-w{opacity:.2;transition:opacity .35s}
body.l-arco .sobre .historia .ar-w.on{opacity:1}
body.l-arco .sobre .firma{font:500 12px/1.4 var(--fc);text-transform:uppercase;letter-spacing:.08em;color:var(--ar-arena);margin-bottom:16px}
body.l-arco .sobre .cred{font-size:13px;margin-top:10px}
body.l-arco .cifras{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:22px 0 0;padding:0}
body.l-arco .cifras li{border:1px solid var(--ar-arena);border-radius:999px;padding:8px 16px;font:400 13px/1 var(--fc);background:transparent;color:var(--ar-marino)}
/* servicios */
.ar-sv{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(24px,5vw,80px);padding:clamp(60px,8vw,110px) 0 clamp(60px,8vw,110px) clamp(16px,3.5vw,50px)}
.ar-sv.sin-fotos{grid-template-columns:1fr;padding-right:clamp(16px,3.5vw,50px)}
.ar-sv.sin-fotos .ar-sv-lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:0 60px}
.ar-sv-lista{padding-left:clamp(0px,7.5vw,110px)}
.ar-sv-it{max-width:440px;margin-bottom:clamp(54px,6vw,90px)}
.ar-ico{display:grid;place-items:center;width:40px;height:40px;border:1px solid var(--ar-arena);color:var(--ar-arena);margin-bottom:18px}
.ar-sv-it h3{font-size:clamp(28px,2.4vw,36px);line-height:1.05;margin:0 0 16px}
.ar-sv-it p{font-size:14px;line-height:1.75;margin:0}
.ar-precio{display:inline-block;margin-top:12px;font:500 14px/1 var(--fc);font-style:normal;color:var(--ar-marino);border-bottom:1px solid var(--ar-arena);padding-bottom:4px}
.ar-ops{list-style:none;margin:4px 0 0;padding:0}
.ar-ops li{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-top:1px solid rgba(19,41,65,.12);font-size:14px}
.ar-ops li:first-child{border-top:0}
.ar-ops small{display:block;font-size:13px;opacity:.75;margin-top:3px}
.ar-ops em{font-style:normal;font-weight:500;white-space:nowrap}
.ar-sv-fotos{display:flex;flex-direction:column;gap:clamp(40px,6vw,90px);padding-top:20px}
.ar-sv-foto{position:relative;margin:0 0 0 auto;overflow:visible!important;width:min(100%,clamp(260px,30vw,440px))}
.ar-sv-foto.f1{margin-right:clamp(40px,8vw,120px)}
.ar-sv-foto img{width:100%;aspect-ratio:3/4;object-fit:cover}
.ar-sello{position:absolute;left:-44px;top:-34px;width:88px;height:88px;border-radius:50%;background:var(--ar-marino);color:#FFFFFF;display:grid;place-items:center;font:400 38px/1 var(--ft);box-shadow:inset 0 0 0 6px var(--ar-marino),inset 0 0 0 7px rgba(255,255,255,.6);z-index:2}
/* proyectos */
.ar-proyectos{position:relative;padding:clamp(70px,9vw,130px) clamp(16px,3.5vw,50px) clamp(60px,8vw,110px);overflow:hidden}
.ar-palabra{position:absolute;left:-1vw;top:30%;font:400 clamp(140px,26vw,420px)/.8 var(--ft);color:var(--ar-palido);white-space:nowrap;pointer-events:none;margin:0;z-index:0}
.ar-proyectos .ar-etq{position:relative;z-index:1}
.ar-pr-cols{position:relative;z-index:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(20px,3vw,50px);max-width:1000px;margin:0 auto}
.ar-pr-cols.una{grid-template-columns:minmax(0,1fr);max-width:520px}
.ar-col{display:flex;flex-direction:column;gap:clamp(30px,4vw,60px)}
.ar-col-b{margin-top:clamp(-120px,-8vw,-40px)}
.ar-col:first-child{padding-top:clamp(60px,8vw,120px)}
.ar-pr{margin:0;position:relative}
.ar-pr img{width:100%;aspect-ratio:4/5;object-fit:cover}
.ar-col-b .ar-pr:nth-child(even) img{aspect-ratio:1/1}
body.l-arco .ar-pr.arco{border-top-left-radius:50% clamp(40px,6vw,90px);border-top-right-radius:50% clamp(40px,6vw,90px);overflow:hidden}
.ar-pr figcaption{margin-top:12px;font:400 12px/1.4 var(--fc);text-transform:uppercase;letter-spacing:.06em}
.ar-pr figcaption a{color:var(--ar-marino);text-decoration:none;border-bottom:1px solid var(--ar-arena);padding-bottom:3px}
.ar-centro{text-align:center;margin:clamp(40px,5vw,70px) 0 0;position:relative;z-index:1}
/* banda azul marino: ventajas (caja pálida montada), reseñas y preguntas */
body.l-arco #proceso{background:linear-gradient(#FFFFFF 0 42%,var(--ar-marino) 42%);padding:clamp(30px,4vw,50px) clamp(16px,2vw,28px) clamp(40px,5vw,70px)}
body.l-arco #proceso .wrap{background:var(--ar-palido);max-width:1390px;padding:clamp(40px,5vw,70px) clamp(20px,4vw,60px) clamp(50px,5vw,80px);text-align:center}
body.l-arco #proceso h2{text-align:center}
body.l-arco #proceso h2::before{display:block;margin:0 0 6px}
body.l-arco .sec-intro{font-size:15px;max-width:52ch;margin:0 auto 30px}
body.l-arco .pasos{list-style:none;counter-reset:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:clamp(24px,4vw,60px);margin:30px auto 0;padding:0;max-width:1100px}
body.l-arco .pasos li{display:flex;flex-direction:column;align-items:center;text-align:center;font-size:13px;line-height:1.7;padding:0;background:none;border:0}
body.l-arco .pasos li::before{display:none}
body.l-arco .pasos .ar-ico{margin:0 auto 22px}
body.l-arco .pasos .paso-t{display:block;font:400 clamp(24px,2vw,30px)/1.1 var(--ft);color:var(--ar-marino);margin-bottom:14px;max-width:12em}
body.l-arco .pasos .paso-d{display:block;max-width:30ch}
body.l-arco #resenas,body.l-arco #faq,body.l-arco .ar-azul{background:var(--ar-marino);color:#FFFFFF;margin:0;padding:clamp(60px,8vw,110px) 0}
body.l-arco #resenas .wrap,body.l-arco #faq .wrap{max-width:1360px;padding:0 clamp(16px,3.5vw,50px)}
body.l-arco #proceso+#resenas,body.l-arco #proceso+#faq,body.l-arco #resenas+#faq{padding-top:clamp(20px,3vw,40px)}
body.l-arco .quotes{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:clamp(24px,4vw,60px)}
body.l-arco #resenas{position:relative;overflow:hidden}
body.l-arco #resenas::before{content:"";position:absolute;right:-6vw;top:-14vw;width:34vw;height:34vw;border:1px solid var(--ar-arena);border-radius:50%;opacity:.7;pointer-events:none}
body.l-arco #resenas .wrap{position:relative}
body.l-arco blockquote{background:none;border:0;border-top:1px solid rgba(255,255,255,.25);border-radius:0;padding:26px 0 0;box-shadow:none;color:#FFFFFF}
body.l-arco blockquote p{font:400 clamp(24px,2.2vw,32px)/1.2 var(--ft);color:#FFFFFF}
body.l-arco blockquote cite{display:block;margin-top:18px;font:400 12px/1.4 var(--fc);font-style:normal;text-transform:uppercase;letter-spacing:.08em;color:var(--ar-celeste)}
body.l-arco .resenas .cap img{border-radius:0}
body.l-arco details{border-top:1px solid rgba(255,255,255,.22);padding:20px 0;background:none;border-radius:0}
body.l-arco details:last-child{border-bottom:1px solid rgba(255,255,255,.22)}
body.l-arco summary{font:400 clamp(22px,2vw,28px)/1.2 var(--ft);color:#FFFFFF;cursor:pointer;list-style:none}
body.l-arco summary::-webkit-details-marker{display:none}
body.l-arco summary::after{content:"+";float:right;font-family:var(--fc);color:var(--ar-celeste)}
body.l-arco details[open] summary::after{content:"\\2212"}
body.l-arco details p{color:rgba(255,255,255,.82);font-size:14px;line-height:1.75;margin-top:12px;max-width:70ch}
body.l-arco .g-eq img{border-radius:0}
/* contacto: bloque arena con la palabra gigante */
.ar-contacto{padding:clamp(16px,1.8vw,26px)}
.ar-ct-caja{background:var(--ar-arena);color:#FFFFFF;padding:clamp(30px,4vw,50px) 0 clamp(40px,5vw,70px);overflow:hidden}
.ar-gigante{overflow:hidden;white-space:nowrap}
.ar-gigante-in{display:inline-block;font:400 clamp(110px,15vw,230px)/1.05 var(--ft);letter-spacing:-.02em;color:#FFFFFF;animation:ar-corre 28s linear infinite}
@keyframes ar-corre{to{transform:translateX(-50%)}}
.ar-datos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:30px 40px;margin:clamp(30px,4vw,50px) clamp(20px,4.5vw,60px) 0;padding-top:clamp(30px,4vw,50px);border-top:1px solid rgba(255,255,255,.55)}
.ar-dato-t{font:500 10px/1.3 var(--fc);letter-spacing:.12em;text-transform:uppercase;color:#FFFFFF;margin:0 0 22px}
.ar-tel{display:inline-block;font:300 clamp(22px,1.9vw,28px)/1.2 var(--fc);color:#FFFFFF;text-decoration:none;border-bottom:1px solid rgba(255,255,255,.7);padding-bottom:6px}
.ar-linea{display:inline-block;font:400 12px/1.6 var(--fc);text-transform:uppercase;letter-spacing:.02em;color:#FFFFFF;text-decoration:none;border-bottom:1px solid rgba(255,255,255,.7);padding-bottom:4px;margin:0 14px 8px 0;max-width:30ch}
.ar-ct-caja .ar-boton{font-size:13px}
.ar-pie{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:6px clamp(16px,1.8vw,26px) 22px;margin:0;border:0;background:#FFFFFF;color:var(--ar-marino);font:400 10px/1.5 var(--fc);text-transform:uppercase;letter-spacing:.04em;text-align:left}
.ar-pie a{color:var(--ar-marino);text-decoration:none}
body.l-arco .wa{background:var(--ar-marino)}
@media (prefers-reduced-motion:reduce){.ar-gigante-in{animation:none}.ar-boton,.ar-ct{transition:none}}
@media (max-width:1100px){
  .ar-nav a{padding:12px 11px;font-size:13px}
  .ar-hero-tit{margin-left:14%;max-width:80%}
}
@media (max-width:860px){
  .ar-nav{display:none;position:absolute;top:84px;right:16px;left:16px;flex-direction:column;align-items:stretch;border-radius:26px;padding:8px}
  .ar-nav.abierto{display:flex}
  .ar-nav a{padding:14px 18px;font-size:15px}
  .ar-nav .ar-nav-ct{display:block}
  .ar-ct{display:none}
  .ar-menu{display:flex}
  .ar-logo .logo{height:34px}
  .ar-hero{padding-top:118px}
  .ar-hero .ar-etq{position:static;margin-bottom:24px!important}
  .ar-hero-tit{margin:0;max-width:none;flex-direction:column-reverse;gap:20px}
  .ar-hero h1{font-size:var(--cel);line-height:.92}
  .ar-hero-sub{flex:none;margin:0 0 0 auto;max-width:62%;font-size:11px}
  .ar-flecha{position:relative;display:grid;margin:26px auto 0;right:auto;bottom:auto;width:76px}
  .ar-hero-foto{margin-top:-40px}
  .ar-hero-foto img{height:clamp(300px,90vw,420px)}
  body.l-arco .sobre .s-in{grid-template-columns:1fr}
  body.l-arco .sobre .retrato{margin-top:20px;max-width:220px;order:2}
  .ar-sv{grid-template-columns:1fr;padding-right:clamp(16px,3.5vw,50px);text-align:center}
  .ar-sv .ar-etq{text-align:center}
  .ar-sv-lista{padding-left:0}
  .ar-sv-it{margin:0 auto 60px}
  .ar-ico{margin:0 auto 18px}
  .ar-ops li{text-align:left}
  .ar-sv-fotos{flex-direction:row;overflow-x:auto;gap:14px;padding-top:30px;scroll-snap-type:x mandatory;margin-right:calc(-1 * clamp(16px,3.5vw,50px))}
  .ar-sv-foto,.ar-sv-foto.f1{flex:0 0 72%;margin:0;scroll-snap-align:start}
  .ar-sello{left:12px;top:12px;width:64px;height:64px;font-size:28px}
  .ar-pr-cols{gap:14px}
  .ar-col-b{margin-top:0}
  .ar-col:first-child{padding-top:50px}
  .ar-pr figcaption{font-size:10px}
  .ar-palabra{top:12%;font-size:46vw}
  .ar-datos{grid-template-columns:1fr;gap:34px}
  .ar-gigante-in{font-size:clamp(110px,34vw,170px)}
}
`;
