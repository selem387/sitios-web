// Opción AP "Acabado" (8-dic-2026). Única referencia: riotreno.com (pintura y acabados decorativos, Orange County).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Barra: logo en naranja (nombre delgado en mayúsculas y el giro debajo), menú corto, botón de teléfono con borde y
//    botón naranja "Start My Project". Sobre la portada va transparente con letra blanca; al bajar, blanca con línea.
// 2. Portada: foto a pantalla completa oscurecida; al centro, una línea diminuta en mayúsculas, el titular grande en
//    Geist con la última palabra en cursiva, un texto corto, el botón naranja con flecha ↗ y cinco estrellas; abajo, una
//    franja translúcida con las credenciales.
// 3. Servicios: etiqueta, titular de dos renglones y tarjetas blancas con borde (foto cuadrada a la izquierda, nombre,
//    explicación y flecha naranja), más una tarjeta oscura con foto de fondo que invita a pedir la visita.
// 4. Carrusel de fotos de trabajos con esquinas redondeadas y flechas abajo a la derecha.
// 5. Sección crema: foto grande a la izquierda; etiqueta, titular, historia y tres tarjetas blancas con los pasos.
// 6. Reseñas en tarjetas crema con estrellas; zona de servicio en pastillas.
// 7. Cierre: foto a todo lo ancho con un recuadro de vidrio esmerilado, titular, texto y botón; luego preguntas en dos
//    columnas y un pie azul marino con los datos y un botón naranja.
// Letra: Geist (la del modelo) en todo.
//
// Técnica: CSS nativo y un script corto (barra que cambia al bajar, menú del celular). Sin librerías. El carrusel usa
// las flechas comunes de la plantilla (#trabajo .g-car).
import { esc } from '../../kit/utiles.js';

export const PAR_AP = { titulos: 'Geist', cuerpo: 'Geist', ui: 'Geist', estilo: 'moderno' };
export const URL_FUENTES_AP = 'https://fonts.googleapis.com/css2?family=Geist:ital,wght@0,300;0,400;0,500;0,600;0,700;1,600;1,700&display=swap';
export const MAX_TARJETAS = 6;

const FLECHA = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
const TEL = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>';
export const ESTRELLAS = '<span class="ac-estrellas" aria-label="Cinco estrellas">&#9733;&#9733;&#9733;&#9733;&#9733;</span>';

/** Teléfono legible: los últimos 10 dígitos en grupos de 3, 3 y 4 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Titular con la última palabra en cursiva, como el modelo ("…feel finished."). */
export function conCursiva(texto) {
  const s = String(texto || '').trim();
  const m = s.match(/^(.*\s)(\S+)$/);
  return m ? `${esc(m[1])}<em>${esc(m[2])}</em>` : esc(s);
}

/** Portada: foto a pantalla completa, titular centrado, botón, estrellas y franja de credenciales. */
export function portadaAcabado({ etiqueta, titular, subtitulo, cta, wa, foto, img, enPortada, estrellas, franja }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="ac-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="ac-hero-foto">${img(foto, { eager: true })}</figure>` : ''}<div class="ac-hero-txt">${etiqueta ? `<p class="ac-hero-etq">${esc(etiqueta)}</p>` : ''}<h1>${conCursiva(titular)}</h1>${subtitulo ? `<p class="ac-hero-sub">${esc(subtitulo)}</p>` : ''}<div class="ac-hero-acc"><a class="ac-boton"${wa}>${esc(cta)} ${FLECHA}</a>${estrellas ? `<p class="ac-hero-est">${ESTRELLAS}<span>${esc(estrellas)}</span></p>` : ''}</div></div>${franja ? `<p class="ac-franja">${esc(franja)}</p>` : ''}</section>`;
}

/** Servicios: tarjetas con foto cuadrada, nombre, explicación y flecha; al final la tarjeta oscura que invita. */
export function serviciosAcabado({ etiqueta, titulo, intro, grupos, fotos, img, waFoto, precios, invita }) {
  if (!grupos.length) return '';
  const tarjetas = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre, una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const f = fotos[k];
    return `<a class="ac-tarjeta${f ? '' : ' sin-foto'}"${waFoto({ nombre: g.nombre })}>${f ? `<span class="ac-tj-foto">${img(f)}</span>` : ''}<span class="ac-tj-txt"><b>${esc(g.nombre)}</b>${det ? `<span>${esc(det)}</span>` : ''}${precio ? `<em>${esc(precio)}</em>` : ''}</span><i class="ac-tj-fl">${FLECHA}</i></a>`;
  }).join('');
  const inv = invita ? `<a class="ac-invita"${invita.wa}>${invita.foto ? img(invita.foto) : ''}<span class="ac-invita-txt"><b>${esc(invita.titulo)}</b><span>${esc(invita.texto)}</span><strong>${esc(invita.boton)}</strong></span><i class="ac-tj-fl">${FLECHA}</i></a>` : '';
  return `<section class="ac-sv" id="servicios"><div class="ac-in"><p class="ac-etq">${esc(etiqueta)}</p><h2>${esc(titulo)}</h2>${intro ? `<p class="ac-intro">${esc(intro)}</p>` : ''}<div class="ac-sv-rej${grupos.length < 3 ? ' pocas' : ''}"><div class="ac-sv-tjs">${tarjetas}</div>${inv}</div></div></section>`;
}

/** Carrusel de trabajos: fotos con esquinas redondeadas, nombre del proyecto debajo y flechas abajo a la derecha. */
export function carruselAcabado({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x) => {
    const n = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    return `<figure>${img(x)}${n ? `<figcaption><a${waFoto(x)}>${esc(n)}</a></figcaption>` : ''}</figure>`;
  }).join('');
  return `<section class="ac-car" id="trabajo"><h2 class="ac-oculto">${esc(titulo)}</h2><div class="galeria g-car" tabindex="0" aria-label="${esc(titulo)}">${figs}</div><div class="ac-in"><div class="tr-nav"><button type="button" class="tr-b tr-ant" aria-label="Fotos anteriores">&#8249;</button><button type="button" class="tr-b tr-sig" aria-label="Más fotos">&#8250;</button></div></div></section>`;
}

/** Cierre: foto a todo lo ancho con el recuadro de vidrio esmerilado. */
export function cierreAcabado({ etiqueta, titulo, texto, boton, wa, foto, img, linea }) {
  return `<section class="ac-cierre${foto ? '' : ' sin-foto'}">${foto ? img(foto) : ''}<div class="ac-vidrio"><p class="ac-etq">${esc(etiqueta)}</p><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}<a class="ac-boton"${wa}>${esc(boton)} ${FLECHA}</a></div>${linea ? `<p class="ac-cierre-linea">${esc(linea)}</p>` : ''}</section>`;
}

/** Zona de servicio en pastillas. */
export function zonaAcabado({ titulo, texto, lugares }) {
  if (lugares.length < 2) return '';
  return `<section class="ac-zona"><div class="ac-in"><h2>${esc(titulo)}</h2>${texto ? `<p class="ac-intro">${esc(texto)}</p>` : ''}<ul>${lugares.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></section>`;
}

/** Contacto: pie azul marino con logo, datos en columnas y la caja con el botón naranja. */
export function contactoAcabado({ titulo, logo, wa, boton, tel, dir, horario, email, redes, servicios, invita }) {
  const col = (t, items) => (items.length ? `<div class="ac-pie-col"><p class="ac-pie-t">${esc(t)}</p>${items.join('')}</div>` : '');
  const sv = servicios.slice(0, 6).map((x) => `<a href="#servicios">${esc(x)}</a>`);
  const datos = [tel ? `<a${wa}>${esc(telefono(tel))}</a>` : '', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : '', dir ? `<span>${esc(dir)}</span>` : '', horario ? `<span>${esc(horario)}</span>` : ''].filter(Boolean);
  const rs = redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`);
  return `<section class="ac-contacto" id="contacto"><div class="ac-in"><div class="ac-pie-marca">${logo}<h2 class="ac-oculto">${esc(titulo)}</h2></div>${col('Servicios', sv)}${col('Contacto', datos)}${col('Redes', rs)}<div class="ac-pie-inv"><p class="ac-pie-pq">${esc(invita.titulo)}</p><p>${esc(invita.texto)}</p><a class="ac-boton"${wa}>${esc(boton)}</a></div></div></section>`;
}

/** Logo de la barra y del pie: el del cliente o el nombre en mayúsculas delgadas con el giro debajo. */
export function marcaAcabado({ logoHTML, nombre, giro }) {
  if (/<img/.test(logoHTML)) return `<span class="ac-marca con-logo">${logoHTML}</span>`;
  return `<span class="ac-marca"><b>${esc(nombre)}</b>${giro ? `<small>${esc(giro)}</small>` : ''}</span>`;
}

/** Barra: logo, menú, botón de teléfono con borde, botón naranja y el menú del celular. */
export function barraAcabado({ marca, navs, wa, tel, boton }) {
  const links = navs.filter(([id]) => id !== 'contacto').map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const d = String(tel || '').replace(/\D/g, '');
  return `<header class="barra ac-barra"><div class="in"><a class="ac-logo" href="#inicio">${marca}</a><nav class="ac-nav" id="ac-nav">${links}<a href="#contacto">Contacto</a></nav><div class="ac-acc">${d ? `<a class="ac-tel" href="tel:+${d.length === 10 ? `52${d}` : d}">${TEL}<span>${esc(telefono(tel))}</span></a>` : ''}<a class="ac-boton ac-boton-barra"${wa}>${esc(boton)}</a><button type="button" class="ac-menu" aria-label="Menú" aria-controls="ac-nav" aria-expanded="false"><span></span><span></span><span></span></button></div></div></header>`;
}

/** Ajustes finales: barra propia, íconos de los pasos y pie de una línea. */
export function retocarAcabado(html, { marca, navs, wa, tel, boton, nombre }) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraAcabado({ marca, navs, wa, tel, boton }))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="ac-pie"><span>${dentro}</span></footer>`);
}

export const JS_ACABADO = `<script>(()=>{const h=document.querySelector('.ac-barra'),hero=document.querySelector('.ac-hero:not(.sin-foto)');if(h&&hero){const v=()=>h.classList.toggle('en-portada',scrollY<hero.offsetHeight-90);addEventListener('scroll',v,{passive:true});v()}
const b=document.querySelector('.ac-menu'),n=document.getElementById('ac-nav');if(b&&n){b.addEventListener('click',()=>{const a=n.classList.toggle('abierto');b.setAttribute('aria-expanded',a);h&&h.classList.toggle('menu-abierto',a)});n.addEventListener('click',e=>{if(e.target.closest('a')){n.classList.remove('abierto');b.setAttribute('aria-expanded','false');h&&h.classList.remove('menu-abierto')}})}})();</script>`;

export const CSS_ACABADO = `
html:has(body.l-acabado){background:#FFFFFF}
body.l-acabado{--ac-naranja:var(--banda);--ac-tinta:#35312B;--ac-gris:#6B655C;--ac-crema:#F8F5F0;--ac-borde:#E7E2DA;--ac-marino:#173653;background:#FFFFFF;color:var(--ac-tinta);font-family:var(--fc);font-size:15px}
body.l-acabado h1,body.l-acabado h2,body.l-acabado h3{font-family:var(--ft);font-weight:600;letter-spacing:-.025em;line-height:1.08;color:var(--ac-tinta)}
body.l-acabado h2{font-size:clamp(30px,3.4vw,48px);margin:0 0 14px;max-width:18em}
.ac-in{max-width:1300px;margin:0 auto;padding:0 clamp(16px,5vw,72px)}
.ac-oculto{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.ac-etq{font:500 12px/1.3 var(--fc);letter-spacing:.08em;text-transform:uppercase;color:var(--ac-tinta);margin:0 0 14px}
.ac-intro{color:var(--ac-gris);font-size:15px;line-height:1.6;max-width:56ch;margin:0}
.ac-boton{display:inline-flex;align-items:center;gap:12px;min-height:46px;padding:0 20px;border-radius:3px;background:var(--ac-naranja);color:#FFFFFF!important;font:600 14px/1 var(--fc);text-decoration:none!important;transition:filter .2s}
.ac-boton:hover{filter:brightness(.92)}
.ac-estrellas{color:#F5B731;letter-spacing:2px;font-size:15px}
/* barra */
body.l-acabado .ac-barra{position:sticky;top:0;z-index:40;background:#FFFFFF;border-bottom:1px solid var(--ac-borde);backdrop-filter:none;transition:background .3s,border-color .3s;margin-bottom:-64px}
body.l-acabado .ac-barra:has(+main .ac-hero.sin-foto){margin-bottom:0}
body.l-acabado .ac-barra .in{display:flex;align-items:center;gap:clamp(16px,3vw,48px);height:64px;padding:0 clamp(16px,3vw,44px);max-width:none}
.ac-logo{text-decoration:none;flex:0 0 auto}
.ac-marca{display:flex;flex-direction:column;align-items:center;line-height:1}
.ac-marca b{font:400 clamp(24px,2.5vw,34px)/.9 var(--fc);letter-spacing:-.03em;text-transform:uppercase;color:var(--ac-naranja)}
.ac-marca small{font:400 11px/1.2 var(--fc);letter-spacing:.06em;text-transform:uppercase;color:var(--ac-marino);margin-top:3px;max-width:18ch;text-align:center}
.ac-marca .logo{height:44px}
.ac-nav{display:flex;gap:clamp(18px,3vw,44px);flex:1}
.ac-nav a{font:500 13px/1 var(--fc);color:var(--ac-tinta);text-decoration:none;white-space:nowrap}
.ac-nav a:hover{color:var(--ac-naranja)}
.ac-acc{display:flex;align-items:center;gap:14px;margin-left:auto}
.ac-tel{display:inline-flex;align-items:center;gap:8px;min-height:52px;padding:0 20px;border:1px solid var(--ac-borde);border-radius:3px;font:600 13px/1 var(--fc);color:var(--ac-tinta);text-decoration:none;white-space:nowrap}
.ac-boton-barra{min-height:52px}
.ac-menu{display:none;width:40px;height:40px;border:0;background:none;cursor:pointer;flex-direction:column;justify-content:center;gap:5px;padding:0 8px}
.ac-menu span{display:block;height:2px;background:currentColor;border-radius:2px}
body.l-acabado .ac-barra.en-portada:not(.menu-abierto){background:linear-gradient(rgba(25,18,12,.55),rgba(25,18,12,0));border-color:rgba(255,255,255,.18);color:#FFFFFF}
body.l-acabado .ac-barra.en-portada:not(.menu-abierto) .ac-nav a,body.l-acabado .ac-barra.en-portada:not(.menu-abierto) .ac-tel{color:#FFFFFF;border-color:rgba(255,255,255,.4)}
body.l-acabado .ac-barra.en-portada:not(.menu-abierto) .ac-marca small{color:#FFFFFF}
/* portada */
.ac-hero{position:relative;min-height:max(600px,100svh);display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;color:#FFFFFF;background:#2A231C;overflow:hidden}
.ac-hero-foto{position:absolute;inset:0;margin:0}
.ac-hero-foto img{width:100%;height:100%;object-fit:cover}
.ac-hero-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(20,14,8,.38),rgba(20,14,8,.5))}
.ac-hero-txt{position:relative;z-index:1;padding:110px clamp(16px,5vw,60px) 120px;max-width:1100px}
.ac-hero-etq{font:400 12px/1.5 var(--fc);letter-spacing:.06em;text-transform:uppercase;margin:0 0 14px;color:#FFFFFF}
body.l-acabado .ac-hero h1{color:#FFFFFF;font-size:clamp(36px,4.1vw,60px);font-weight:600;letter-spacing:-.03em;margin:0 auto 20px;max-width:20em;text-shadow:0 2px 24px rgba(0,0,0,.25)}
.ac-hero h1 em{font-style:italic;font-weight:700}
.ac-hero-sub{font:400 clamp(15px,1.25vw,18px)/1.6 var(--fc);color:rgba(255,255,255,.9);max-width:38em;margin:0 auto 28px}
.ac-hero-acc{display:flex;align-items:center;justify-content:center;gap:20px;flex-wrap:wrap}
.ac-hero-est{display:flex;flex-direction:column;align-items:flex-start;gap:2px;margin:0;font:400 13px/1.3 var(--fc);color:#FFFFFF}
.ac-franja{position:absolute;left:0;right:0;bottom:0;z-index:1;margin:0;padding:14px 16px;background:rgba(40,34,28,.55);backdrop-filter:blur(6px);border-top:1px solid rgba(255,255,255,.18);font:400 clamp(13px,1.1vw,15px)/1.4 var(--fc);color:#FFFFFF}
/* servicios */
.ac-sv{padding:clamp(70px,9vw,120px) 0 clamp(40px,5vw,70px)}
.ac-sv h2{max-width:14em}
.ac-sv-rej{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:14px;margin-top:clamp(28px,3vw,40px);align-items:stretch}
.ac-sv-rej.pocas{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.ac-sv-tjs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-content:start}
.ac-sv-rej.pocas .ac-sv-tjs{grid-template-columns:1fr}
.ac-tarjeta{position:relative;display:flex;min-height:108px;background:#FFFFFF;border:1px solid var(--ac-borde);border-radius:4px;overflow:hidden;text-decoration:none;color:var(--ac-tinta);transition:box-shadow .2s,transform .2s}
.ac-tarjeta:hover{box-shadow:0 10px 30px rgba(53,49,43,.1);transform:translateY(-2px)}
.ac-tj-foto{flex:0 0 clamp(110px,10.5vw,150px)}
.ac-tj-foto img{width:100%;height:100%;object-fit:cover}
.ac-tj-txt{display:flex;flex-direction:column;gap:6px;padding:20px 44px 20px 16px}
.ac-tarjeta.sin-foto .ac-tj-txt{padding-left:22px}
.ac-tj-txt b{font:500 15px/1.3 var(--fc)}
.ac-tj-txt span{font:400 14px/1.5 var(--fc);color:var(--ac-gris)}
.ac-tj-txt em{font:600 14px/1.3 var(--fc);font-style:normal;color:var(--ac-naranja)}
.ac-tj-fl{position:absolute;right:14px;top:14px;color:var(--ac-naranja);font-style:normal}
.ac-invita{position:relative;display:block;min-height:280px;border-radius:4px;overflow:hidden;background:#2A231C;color:#FFFFFF;text-decoration:none}
.ac-invita img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.42}
.ac-invita-txt{position:relative;display:flex;flex-direction:column;gap:14px;padding:36px 22px}
.ac-invita-txt b{font:600 clamp(22px,1.8vw,26px)/1.15 var(--ft);letter-spacing:-.02em}
.ac-invita-txt span{font:400 15px/1.55 var(--fc);color:rgba(255,255,255,.88)}
.ac-invita-txt strong{font:700 15px/1 var(--fc)}
.ac-invita .ac-tj-fl{color:var(--ac-naranja);filter:brightness(1.3)}
/* carrusel */
.ac-car{padding:clamp(30px,5vw,70px) 0 clamp(50px,6vw,90px)}
body.l-acabado .ac-car .galeria.g-car{gap:16px;padding:0 clamp(16px,2.2vw,32px) 6px;scroll-padding-inline:clamp(16px,2.2vw,32px);scrollbar-width:none}
body.l-acabado .ac-car .galeria.g-car::-webkit-scrollbar{display:none}
body.l-acabado .ac-car .galeria.g-car figure{flex:0 0 clamp(270px,31.2vw,450px);border-radius:8px;overflow:visible}
body.l-acabado .ac-car .galeria.g-car img{width:100%;height:clamp(300px,31vw,450px);object-fit:cover;border-radius:8px}
.ac-car figcaption{margin-top:10px;font:500 13px/1.4 var(--fc)}
.ac-car figcaption a{color:var(--ac-tinta);text-decoration:none}
.ac-car .tr-nav{justify-content:flex-end;margin:22px 0 0}
body.l-acabado .tr-b{width:40px;height:40px;border-radius:3px;border:1px solid var(--ac-borde);background:#FFFFFF;color:var(--ac-tinta);font-size:22px}
body.l-acabado .tr-b:hover{background:var(--ac-crema);color:var(--ac-tinta)}
/* sobre y pasos en crema */
body.l-acabado .sobre,body.l-acabado #proceso{background:var(--ac-crema);margin:0}
body.l-acabado .sobre{padding:clamp(70px,9vw,120px) 0 clamp(30px,3vw,40px)}
body.l-acabado .sobre .wrap,body.l-acabado #proceso .wrap{max-width:1300px;padding:0 clamp(16px,5vw,72px)}
body.l-acabado .sobre .s-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(20px,3vw,40px);align-items:start}
body.l-acabado .sobre .s-in.sin-foto{grid-template-columns:minmax(0,1fr);max-width:760px}
body.l-acabado .sobre .retrato{margin:0;border-radius:4px;overflow:hidden}
body.l-acabado .sobre .retrato img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:4px}
body.l-acabado .sobre .firma{font:500 12px/1.4 var(--fc);letter-spacing:.08em;text-transform:uppercase;color:var(--ac-gris);margin-bottom:10px}
body.l-acabado .sobre .historia{font-size:15px;line-height:1.65;color:var(--ac-gris);max-width:62ch}
body.l-acabado .cifras{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:20px 0 0;padding:0}
body.l-acabado .cifras li{background:#FFFFFF;border:1px solid var(--ac-borde);border-radius:4px;padding:10px 14px;font:500 13px/1.2 var(--fc);color:var(--ac-tinta)}
body.l-acabado #proceso{padding:0 0 clamp(70px,9vw,120px)}
body.l-acabado #proceso h2{font-size:clamp(22px,2vw,28px);margin-bottom:18px}
body.l-acabado .sec-intro{color:var(--ac-gris);max-width:60ch}
body.l-acabado .pasos{list-style:none;counter-reset:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:0;padding:0}
body.l-acabado .pasos li{background:#FFFFFF;border:1px solid var(--ac-borde);border-radius:4px;padding:16px;font:400 14px/1.55 var(--fc);color:var(--ac-gris)}
body.l-acabado .pasos li::before{display:none}
body.l-acabado .pasos .paso-t{display:block;font:500 15px/1.3 var(--fc);color:var(--ac-tinta);margin-bottom:6px}
/* reseñas */
body.l-acabado .resenas{padding:clamp(70px,9vw,120px) 0 clamp(30px,4vw,50px);background:#FFFFFF}
body.l-acabado .resenas .wrap{max-width:1300px;padding:0 clamp(16px,5vw,72px)}
body.l-acabado .resenas h2{text-align:center;margin:0 auto 34px;max-width:16em}
body.l-acabado .quotes{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
body.l-acabado blockquote{background:var(--ac-crema);border:1px solid #EFEAE2;border-radius:6px;padding:20px;box-shadow:none;margin:0}
body.l-acabado blockquote::before{content:"\\2605\\2605\\2605\\2605\\2605";display:block;color:#F5B731;font-size:17px;letter-spacing:3px;margin-bottom:12px}
body.l-acabado blockquote p{font:400 14px/1.6 var(--fc);color:var(--ac-gris)}
body.l-acabado blockquote cite{display:block;margin-top:14px;font:500 14px/1.3 var(--fc);font-style:normal;color:var(--ac-tinta)}
/* zona */
.ac-zona{padding:clamp(50px,7vw,100px) 0;text-align:center}
body.l-acabado .ac-zona h2{margin:0 auto 10px}
.ac-zona .ac-intro{margin:0 auto 26px}
.ac-zona ul{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;list-style:none;padding:0;margin:0 auto;max-width:860px}
.ac-zona li{border:1px solid var(--ac-borde);border-radius:999px;padding:7px 14px;font:400 13px/1.2 var(--fc)}
/* cierre con vidrio esmerilado */
.ac-cierre{position:relative;margin:clamp(30px,4vw,60px) clamp(8px,1vw,14px);min-height:clamp(440px,42vw,580px);display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:4px;overflow:hidden;background:#3A3129;padding:60px 16px 80px}
.ac-cierre>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.ac-vidrio{position:relative;z-index:1;width:min(100%,690px);padding:clamp(28px,3.4vw,44px) clamp(20px,4vw,60px);text-align:center;background:rgba(255,255,255,.62);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.5);border-radius:6px}
body.l-acabado .ac-vidrio h2{font-size:clamp(30px,3.3vw,46px);margin:0 auto 14px}
.ac-cierre.sin-foto{background:var(--ac-crema);min-height:0;padding:clamp(60px,7vw,100px) 16px clamp(80px,8vw,110px)}
.ac-cierre.sin-foto .ac-vidrio{background:#FFFFFF;border-color:var(--ac-borde)}
.ac-cierre.sin-foto .ac-cierre-linea{color:var(--ac-gris);text-shadow:none}
.ac-vidrio p:not(.ac-etq){color:var(--ac-gris);font-size:14px;line-height:1.6;margin:0 auto 18px;max-width:46ch}
.ac-vidrio .ac-etq{font-size:11px}
.ac-cierre-linea{position:absolute;bottom:14px;left:16px;right:16px;z-index:1;text-align:center;margin:0;font:600 clamp(13px,1.1vw,15px)/1.4 var(--fc);color:#FFFFFF;text-shadow:0 1px 10px rgba(0,0,0,.4)}
/* preguntas en dos columnas */
body.l-acabado #faq{padding:clamp(60px,8vw,110px) 0}
body.l-acabado #faq .wrap{max-width:1300px;padding:0 clamp(16px,5vw,72px)}
body.l-acabado .faq-l{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 clamp(30px,5vw,80px);align-items:start}
body.l-acabado .faq-l h2{grid-column:1;grid-row:1 / span 20;margin:0}
body.l-acabado .faq-l details{grid-column:2}
body.l-acabado details{border:0;border-bottom:1px solid var(--ac-borde);padding:18px 0;background:none;border-radius:0}
body.l-acabado summary{font:500 14px/1.4 var(--fc);color:var(--ac-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:16px}
body.l-acabado summary::-webkit-details-marker{display:none}
body.l-acabado summary::after{content:"+";color:var(--ac-gris);font-weight:300;font-size:18px;line-height:1}
body.l-acabado details[open] summary::after{content:"\\2212"}
body.l-acabado details p{font-size:14px;line-height:1.65;color:var(--ac-gris);margin-top:10px}
/* contacto: pie azul marino */
.ac-contacto{background:var(--ac-marino);color:#FFFFFF;padding:clamp(50px,6vw,80px) 0 clamp(40px,5vw,60px)}
.ac-contacto .ac-in{display:grid;grid-template-columns:minmax(0,1.1fr) repeat(3,minmax(0,.8fr)) minmax(0,1.5fr);gap:30px}
.ac-pie-marca .ac-marca{align-items:flex-start}
.ac-pie-marca .ac-marca b{font-size:clamp(32px,3vw,44px);filter:brightness(1.25)}
.ac-pie-marca .ac-marca small{color:#FFFFFF;text-align:left}
.ac-pie-col{display:flex;flex-direction:column;gap:10px;font:400 13px/1.45 var(--fc)}
.ac-pie-t{font:400 13px/1.3 var(--fc);color:rgba(255,255,255,.6);margin:0 0 6px}
.ac-pie-col a,.ac-pie-col span{color:#FFFFFF;text-decoration:none;overflow-wrap:anywhere}
.ac-pie-inv p{font:400 13px/1.55 var(--fc);color:rgba(255,255,255,.65);margin:0 0 16px}
.ac-pie-inv .ac-pie-pq{font:500 15px/1.3 var(--fc);color:#FFFFFF;margin-bottom:8px}
.ac-pie-inv .ac-boton{width:100%;justify-content:center;min-height:40px}
body.l-acabado .ac-pie{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;margin:0;border:0;border-top:1px solid rgba(255,255,255,.18);background:var(--ac-marino);color:rgba(255,255,255,.7);padding:22px clamp(16px,5vw,72px) 26px;font:400 12px/1.5 var(--fc);text-align:left}
body.l-acabado .wa{background:var(--ac-naranja)}
@media (prefers-reduced-motion:reduce){.ac-tarjeta,.ac-boton,body.l-acabado .ac-barra{transition:none}.ac-tarjeta:hover{transform:none}}
@media (max-width:1100px){
  .ac-nav{gap:16px}
  .ac-tel span{display:none}.ac-tel{padding:0 14px}
  .ac-contacto .ac-in{grid-template-columns:repeat(3,minmax(0,1fr))}
  .ac-pie-marca{grid-column:1 / -1}.ac-pie-inv{grid-column:1 / -1;max-width:420px}
}
@media (max-width:860px){
  body.l-acabado .ac-barra{margin-bottom:-56px}
  body.l-acabado .ac-barra .in{height:56px;gap:10px}
  .ac-marca b{font-size:22px}.ac-marca small{font-size:9px}
  .ac-nav{display:none;position:absolute;top:56px;left:0;right:0;flex-direction:column;gap:0;background:#FFFFFF;border-bottom:1px solid var(--ac-borde);padding:6px 16px 14px}
  .ac-nav.abierto{display:flex}
  .ac-nav a{padding:14px 0;font-size:15px;border-bottom:1px solid var(--ac-borde)}
  .ac-acc{gap:8px}
  .ac-tel{min-height:36px;padding:0 10px}
  .ac-boton-barra{min-height:36px;padding:0 12px;font-size:12px}
  .ac-menu{display:flex}
  .ac-hero{min-height:620px}
  .ac-hero-txt{padding:90px 18px 130px}
  .ac-hero-acc{flex-direction:column;gap:16px}
  .ac-hero-est{align-items:center}
  .ac-sv-rej,.ac-sv-rej.pocas,.ac-sv-tjs{grid-template-columns:1fr}
  .ac-tj-foto{flex-basis:96px}
  body.l-acabado .sobre .s-in{grid-template-columns:1fr}
  body.l-acabado .ac-car .galeria.g-car figure{flex-basis:76vw}
  body.l-acabado .ac-car .galeria.g-car img{height:auto;aspect-ratio:4/5}
  .ac-car .tr-nav{justify-content:center}
  body.l-acabado .faq-l{grid-template-columns:1fr}
  body.l-acabado .faq-l h2,body.l-acabado .faq-l details{grid-column:1;grid-row:auto}
  body.l-acabado .faq-l h2{margin-bottom:16px}
  .ac-contacto .ac-in{grid-template-columns:1fr 1fr}
  .ac-pie-marca,.ac-pie-inv{grid-column:1 / -1}
  .ac-cierre{min-height:520px}
}
`;
