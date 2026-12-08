// Opción AT "Muestrario" (8-dic-2026). Única referencia: therenocentreop.au (remodelación de baños con sala de exhibición, Perth).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Casi negro (#16171A), crema (#F6F3ED) y un dorado (#B48A4F) en etiquetas, cursivas y el botón principal.
// 2. Franja de arriba con la dirección y el teléfono; barra oscura con logo, menú en mayúsculas, botón de teléfono con
//    borde y botón dorado.
// 3. Portada oscura: etiqueta dorada espaciada, titular en serif delgada de dos renglones (el segundo en cursiva
//    dorada), texto, dos botones rectos (crema y con borde), una línea y tres cifras con número en serif; a la derecha
//    una foto alta con una foto chica enmarcada encima y una etiqueta blanca.
// 4. Crema: etiqueta, titular y texto a la derecha; mosaico de fotos con su nombre en serif blanca y número.
// 5. Pasos numerados en cursiva dorada junto a una foto; tarjetas altas de foto con título en serif y una línea en
//    mayúsculas; reseñas sobre verde petróleo con calificación grande; visita con tabla de datos y foto con etiqueta.
// Letra: Fraunces (la del modelo) e Instrument Sans (la del modelo).
//
// Técnica: CSS nativo. Sin librerías ni scripts propios.
import { esc } from '../../kit/utiles.js';

export const PAR_AT = { titulos: 'Fraunces', cuerpo: 'Instrument Sans', ui: 'Instrument Sans', estilo: 'elegante' };
export const URL_FUENTES_AT = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;1,9..144,300&family=Instrument+Sans:wght@400;500;600&display=swap';
export const MAX_MOSAICO = 8;
export const MAX_TARJETAS = 6;

/** Teléfono legible: los últimos 10 dígitos en grupos de 3, 3 y 4 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Parte el titular en dos: por el primer punto si lo hay; si no, por la mitad. El segundo va en cursiva dorada. */
export function partirTitular(texto) {
  const s = String(texto || '').trim();
  const p = s.match(/^(.+?[.:;,])\s+(.+)$/);
  if (p) return [p[1], p[2]];
  const ps = s.split(/\s+/);
  if (ps.length < 3) return [s, ''];
  const a = [];
  let k = 0;
  while (k < ps.length - 1 && (a.join(' ').length + ps[k].length) < s.length * 0.5) a.push(ps[k++]);
  return [a.join(' '), ps.slice(k).join(' ')];
}

/** Cifra en número grande y texto chico ("+180 obras" → "+180" y "obras"); sin número, todo como texto. */
export function cifra(x) {
  const s = String(x || '').trim();
  const m = s.match(/^([+]?[\d.,]+[%+]?|desde\s+\d{4})\s+(.+)$/i);
  return m ? [m[1], m[2]] : ['', s];
}

const ESTRELLAS = '<span class="mu-est" aria-label="Cinco estrellas">&#9733;&#9733;&#9733;&#9733;&#9733;</span>';

/** Portada oscura: titular de dos renglones, botones, cifras y foto alta con una chica enmarcada encima. */
export function portadaMuestrario({ etiqueta, titular, subtitulo, cta, wa, foto, chica, img, enPortada, cifras, segundo, etiquetaFoto }) {
  if (foto?.url) enPortada.add(foto.url);
  if (chica?.url) enPortada.add(chica.url);
  const [a, b] = partirTitular(titular);
  const cfs = cifras.slice(0, 3).map((x) => { const [n, t] = cifra(x); return `<li>${n ? `<b>${esc(n)}</b>` : ''}<span>${esc(t)}</span></li>`; }).join('');
  return `<section class="mu-hero${foto?.url ? '' : ' sin-foto'}" id="inicio"><div class="mu-hero-txt">${etiqueta ? `<p class="mu-etq">${esc(etiqueta)}</p>` : ''}<h1>${esc(a)}${b ? ` <em>${esc(b)}</em>` : ''}</h1>${subtitulo ? `<p class="mu-hero-sub">${esc(subtitulo)}</p>` : ''}<p class="mu-botones"><a class="mu-boton crema"${wa}>${esc(cta)}</a>${segundo ? `<a class="mu-boton borde" href="${segundo[0]}">${esc(segundo[1])}</a>` : ''}</p>${cfs ? `<ul class="mu-cifras">${cfs}</ul>` : ''}</div>${foto?.url ? `<div class="mu-hero-fotos"><figure class="mu-grande">${img(foto, { eager: true })}${etiquetaFoto ? `<span class="mu-tag">${esc(etiquetaFoto)}</span>` : ''}</figure>${chica?.url ? `<figure class="mu-chica">${img(chica, { eager: true })}</figure>` : ''}</div>` : ''}</section>`;
}

/** Mosaico de trabajos en crema: fotos con su nombre en serif blanca y número. */
export function mosaicoMuestrario({ etiqueta, titulo, texto, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const n = Math.min(fotos.length, MAX_MOSAICO);
  const figs = fotos.slice(0, n).map((x, k) => {
    const nom = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    return `<figure class="m${k}">${img(x)}<span class="mu-num">${String(k + 1).padStart(2, '0')}</span>${nom ? `<figcaption><a${waFoto(x)}>${esc(nom)}</a></figcaption>` : ''}</figure>`;
  }).join('');
  const resto = fotos.slice(n).map((x) => `<figure>${img(x)}</figure>`).join('');
  return `<section class="mu-mosaico" id="trabajo"><div class="mu-in"><div class="mu-cab"><div><p class="mu-etq">${esc(etiqueta)}</p><h2>${esc(titulo)}</h2></div>${texto ? `<p class="mu-cab-txt">${esc(texto)}</p>` : ''}</div><div class="mu-mos n${n}">${figs}</div>${resto ? `<div class="mu-resto">${resto}</div>` : ''}</div></section>`;
}

/** Servicios: tarjetas altas de foto con el nombre en serif y su explicación; sin foto, tarjeta oscura. */
export function serviciosMuestrario({ etiqueta, titulo, texto, grupos, fotos, img, waFoto, precios }) {
  if (!grupos.length) return '';
  const tjs = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre, una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const f = fotos[k];
    return `<a class="mu-tj${f ? '' : ' sin-foto'}"${waFoto({ nombre: g.nombre })}>${f ? img(f) : ''}<span class="mu-tj-txt"><b>${esc(g.nombre)}</b>${det ? `<small>${esc(det)}</small>` : ''}${precio ? `<em>${esc(precio)}</em>` : ''}</span></a>`;
  }).join('');
  return `<section class="mu-sv" id="servicios"><div class="mu-in"><div class="mu-cab"><div><p class="mu-etq">${esc(etiqueta)}</p><h2>${esc(titulo)}</h2></div>${texto ? `<p class="mu-cab-txt">${esc(texto)}</p>` : ''}</div><div class="mu-tjs${fotos.length ? '' : ' sin-fotos'}">${tjs}</div></div></section>`;
}

/** Pasos numerados en cursiva dorada junto a una foto. */
export function procesoMuestrario({ etiqueta, titulo, pasos, foto, img }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    return `<li><i>${k + 1}</i><div><h3>${esc(a.trim())}</h3>${r.join(' ').trim() ? `<p>${esc(r.join(' ').trim())}</p>` : ''}</div></li>`;
  }).join('');
  return `<section class="mu-proceso${foto ? '' : ' sin-foto'}" id="proceso"><div class="mu-in">${foto ? `<figure class="mu-pr-foto">${img(foto)}</figure>` : ''}<div><p class="mu-etq">${esc(etiqueta)}</p><h2>${esc(titulo)}</h2><ol>${lis}</ol></div></div></section>`;
}

/** Reseñas sobre verde petróleo: titular y calificación a la izquierda, citas en recuadros a la derecha. */
export function resenasMuestrario({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const qs = testimonios.map((x) => `<blockquote><p>&#8220;${esc(x.texto)}&#8221;</p>${x.nombre ? `<cite>${esc(x.nombre)}</cite>` : ''}</blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="cap">${img(x)}</figure>`).join('');
  return `<section class="mu-resenas" id="resenas"><div class="mu-in"><div class="mu-res-izq"><p class="mu-etq">Lo que dicen nuestros clientes</p><h2>${esc(titulo)}</h2><p class="mu-cinco">${ESTRELLAS}</p></div><div class="mu-res-der">${qs}${caps}</div></div></section>`;
}

/** Visita: tabla de datos, botones y foto con la etiqueta de la dirección. */
export function contactoMuestrario({ etiqueta, titulo, wa, cta, tel, dir, horario, email, redes, foto, img, nombre }) {
  const fila = (t, v) => (v ? `<div><dt>${esc(t)}</dt><dd>${v}</dd></div>` : '');
  const filas = [fila('Dirección', dir ? esc(dir) : ''), fila('Horario', horario ? esc(horario) : ''), fila('Teléfono', tel ? `<a${wa}>${esc(telefono(tel))}</a>` : ''), fila('Correo', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''), fila('Redes', redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' · '))].join('');
  const mapa = dir ? `<a class="mu-boton oscuro" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(dir)}" target="_blank" rel="noopener">Cómo llegar</a>` : '';
  return `<section class="mu-contacto${foto ? '' : ' sin-foto'}" id="contacto"><div class="mu-in"><div><p class="mu-etq">${esc(etiqueta)}</p><h2>${esc(titulo)}</h2>${filas ? `<dl>${filas}</dl>` : ''}<p class="mu-botones">${mapa}<a class="mu-boton borde-osc"${wa}>${esc(cta)}</a></p></div>${foto ? `<figure class="mu-ct-foto">${img(foto)}<figcaption><b>${esc(nombre)}</b>${dir ? `<span>${esc(dir)}</span>` : ''}</figcaption></figure>` : ''}</div></section>`;
}

/** Cierre oscuro con la franja diagonal dorada tenue. */
export const cierreMuestrario = ({ etiqueta, titulo, texto, wa, cta }) => `<section class="mu-cierre"><div class="mu-in"><p class="mu-etq">${esc(etiqueta)}</p><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}<a class="mu-boton dorado"${wa}>${esc(cta)}</a></div></section>`;

/** Marca: el logo del cliente o el nombre en mayúsculas en dos renglones. */
export function marcaMuestrario({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML)) return `<span class="mu-marca con-logo">${logoHTML}</span>`;
  return `<span class="mu-marca"><svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M16 3 2 15h4v13h20V15h4zm-5 23v-9h10v9z"/></svg><b>${esc(nombre)}</b></span>`;
}

/** Franja de arriba y barra oscura con menú, teléfono con borde y botón dorado. */
export function barraMuestrario({ marca, navs, wa, tel, cta, linea }) {
  const links = navs.filter(([id]) => id !== 'contacto').map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const d = String(tel || '').replace(/\D/g, '');
  return `${linea || d ? `<div class="mu-arriba"><span>${esc(linea || '')}</span>${d ? `<a${wa}>Llámanos <b>${esc(telefono(tel))}</b></a>` : ''}</div>` : ''}<header class="barra mu-barra"><div class="in"><a class="mu-logo" href="#inicio">${marca}</a><nav class="mu-nav">${links}<a href="#contacto">Contacto</a></nav><div class="mu-acc">${d ? `<a class="mu-tel"${wa}>${esc(telefono(tel))}</a>` : ''}<a class="mu-boton dorado"${wa}>${esc(cta)}</a></div></div></header>`;
}

export function retocarMuestrario(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraMuestrario(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="mu-pie"><span>${dentro}</span></footer>`);
}

export const CSS_MUESTRARIO = `
html:has(body.l-muestrario){background:#16171A}
body.l-muestrario{--mu-negro:#16171A;--mu-crema:#F6F3ED;--mu-beige:#ECE6DD;--mu-dorado:var(--banda);--mu-verde:#1F3B38;--mu-gris:#5D5C58;background:var(--mu-crema);color:#333333;font-family:var(--fc);font-size:15px}
body.l-muestrario h1,body.l-muestrario h2,body.l-muestrario h3{font-family:var(--ft);font-weight:300;letter-spacing:-.02em;line-height:1.08;color:var(--mu-negro)}
body.l-muestrario h2{font-size:clamp(34px,4.2vw,60px);margin:0;max-width:13em}
body.l-muestrario img{border-radius:0}
.mu-in{max-width:1300px;margin:0 auto;padding:0 clamp(16px,7.5vw,108px)}
.mu-etq{font:600 11px/1.3 var(--fc);letter-spacing:.16em;text-transform:uppercase;color:var(--mu-dorado);margin:0 0 18px}
.mu-boton{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:0 26px;border-radius:0;font:500 14px/1 var(--fc);letter-spacing:.08em;text-transform:uppercase;text-decoration:none!important;transition:background .2s,color .2s}
.mu-boton.crema{background:var(--mu-crema);color:var(--mu-negro)!important}
.mu-boton.borde{border:1px solid var(--mu-crema);color:var(--mu-crema)!important}
.mu-boton.borde:hover{background:var(--mu-crema);color:var(--mu-negro)!important}
.mu-boton.dorado{background:var(--mu-dorado);color:var(--mu-negro)!important}
.mu-boton.oscuro{background:var(--mu-negro);color:var(--mu-crema)!important}
.mu-boton.borde-osc{border:1px solid var(--mu-negro);color:var(--mu-negro)!important}
.mu-botones{display:flex;flex-wrap:wrap;gap:12px;margin:0}
.mu-est{color:var(--mu-dorado);letter-spacing:2px}
/* franja y barra */
.mu-arriba{display:flex;justify-content:space-between;gap:16px;background:var(--mu-negro);color:rgba(246,243,237,.85);padding:12px clamp(16px,4.2vw,60px) 0;font:400 13px/1.3 var(--fc)}
.mu-arriba a{color:rgba(246,243,237,.85);text-decoration:none;white-space:nowrap}
.mu-arriba b{color:var(--mu-crema);font-weight:600}
body.l-muestrario .mu-barra{position:sticky;top:0;z-index:40;background:var(--mu-negro);border-bottom:1px solid rgba(246,243,237,.14);backdrop-filter:none}
body.l-muestrario .mu-barra .in{display:flex;align-items:center;gap:clamp(20px,3vw,48px);height:84px;padding:0 clamp(16px,4vw,58px);max-width:none}
.mu-logo{text-decoration:none;color:var(--mu-crema);flex:0 0 auto}
.mu-marca{display:flex;flex-direction:column;align-items:center;gap:2px;color:var(--mu-crema)}
.mu-marca b{font:700 11px/1.05 var(--fc);letter-spacing:.04em;text-transform:uppercase;text-align:center;max-width:12ch}
.mu-marca .logo{height:52px}
.mu-nav{display:flex;gap:clamp(16px,2.2vw,32px);margin-left:clamp(0px,6vw,90px)}
.mu-nav a{font:400 15px/1 var(--fc);letter-spacing:.04em;text-transform:uppercase;color:var(--mu-crema);text-decoration:none;white-space:nowrap}
.mu-nav a:hover{color:var(--mu-dorado)}
.mu-acc{display:flex;gap:12px;margin-left:auto}
.mu-tel{display:inline-flex;align-items:center;min-height:48px;padding:0 16px;border:1px solid rgba(246,243,237,.7);color:var(--mu-crema);font:500 15px/1 var(--fc);text-decoration:none;white-space:nowrap}
.mu-acc .mu-boton{min-height:48px;font-size:15px}
/* portada */
.mu-hero{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:clamp(30px,5vw,80px);align-items:center;background:radial-gradient(ellipse at 75% 20%,#26272A,var(--mu-negro) 60%);color:var(--mu-crema);padding:clamp(60px,6.5vw,100px) clamp(16px,7.5vw,108px) clamp(40px,4vw,60px)}
.mu-hero.sin-foto{grid-template-columns:minmax(0,1fr)}
body.l-muestrario .mu-hero h1{font-size:clamp(46px,6.3vw,92px);line-height:1.02;letter-spacing:-.035em;color:var(--mu-crema);margin:0 0 30px}
.mu-hero h1 em{display:block;font-style:italic;color:var(--mu-dorado)}
.mu-hero-sub{font:400 clamp(16px,1.35vw,19px)/1.6 var(--fc);color:rgba(246,243,237,.8);max-width:31em;margin:0 0 36px}
.mu-cifras{display:flex;flex-wrap:wrap;gap:20px clamp(24px,2.5vw,36px);list-style:none;margin:54px 0 0;padding:26px 0 0;border-top:1px solid rgba(246,243,237,.18);max-width:600px}
.mu-cifras li{display:flex;flex-direction:column;gap:6px;max-width:170px;font-size:14px;line-height:1.35;color:rgba(246,243,237,.75)}
.mu-cifras b{font:300 30px/1 var(--ft);color:var(--mu-crema)}
.mu-hero-fotos{position:relative;padding-left:clamp(40px,9vw,120px)}
.mu-grande{position:relative;margin:0}
.mu-grande img{width:100%;aspect-ratio:443/712;object-fit:cover;max-height:78vh}
.mu-tag{position:absolute;right:18px;bottom:18px;background:var(--mu-crema);color:var(--mu-negro);font:500 13px/1 var(--fc);letter-spacing:.08em;text-transform:uppercase;padding:14px 16px}
.mu-chica{position:absolute;left:0;bottom:10%;width:46%;margin:0;border:10px solid var(--mu-negro);background:var(--mu-negro)}
.mu-chica img{width:100%;aspect-ratio:3/4;object-fit:cover}
/* cabeceras con texto a la derecha */
.mu-cab{display:flex;justify-content:space-between;align-items:flex-end;gap:30px;margin-bottom:clamp(30px,3vw,44px)}
.mu-cab-txt{max-width:26em;font-size:14px;line-height:1.6;color:var(--mu-gris);margin:0}
/* mosaico */
.mu-mosaico{padding:clamp(60px,7vw,100px) 0}
.mu-mos{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-auto-rows:clamp(110px,10vw,150px);gap:8px}
.mu-mos figure{position:relative;margin:0;overflow:hidden;grid-column:span 4;grid-row:span 2}
.mu-mos img{width:100%;height:100%;object-fit:cover;transition:transform .5s}
.mu-mos figure:hover img{transform:scale(1.04)}
.mu-mos figure::after{content:"";position:absolute;inset:50% 0 0;background:linear-gradient(transparent,rgba(0,0,0,.55));pointer-events:none}
.mu-mos .m0{grid-column:span 5;grid-row:span 4}
.mu-mos .m1{grid-column:span 4;grid-row:span 2}.mu-mos .m2{grid-column:span 3;grid-row:span 2}
.mu-mos .m3{grid-column:span 3;grid-row:span 2}.mu-mos .m4{grid-column:span 4;grid-row:span 2}
.mu-mos .m5,.mu-mos .m6,.mu-mos .m7{grid-column:span 4;grid-row:span 2}
.mu-mos.n1 .m0{grid-column:span 12}.mu-mos.n2 figure{grid-column:span 6;grid-row:span 4}
.mu-mos.n3 .m1,.mu-mos.n3 .m2{grid-column:span 7}.mu-mos.n4 .m3{grid-column:span 7}
.mu-mos.n5 .m3{grid-column:span 7}.mu-mos.n5 .m4{grid-column:span 12;grid-row:span 3}.mu-mos.n6 .m5{grid-column:span 12;grid-row:span 3}
.mu-mos.n7 .m5,.mu-mos.n7 .m6{grid-column:span 6}
.mu-num{position:absolute;right:10px;top:8px;z-index:1;font:400 11px/1 var(--fc);color:#FFFFFF;letter-spacing:.06em}
.mu-mos figcaption{position:absolute;left:14px;right:14px;bottom:12px;z-index:1}
.mu-mos figcaption a{font:300 clamp(18px,1.6vw,24px)/1.15 var(--ft);color:#FFFFFF;text-decoration:none}
.mu-resto{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;margin-top:8px}
.mu-resto figure{margin:0}.mu-resto img{width:100%;aspect-ratio:1/1;object-fit:cover}
/* pasos */
.mu-proceso{background:var(--mu-beige);padding:clamp(60px,7vw,100px) 0}
.mu-proceso .mu-in{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1fr);gap:clamp(30px,5vw,80px);align-items:start}
.mu-proceso.sin-foto .mu-in{grid-template-columns:minmax(0,1fr);max-width:900px}
.mu-pr-foto{margin:0}.mu-pr-foto img{width:100%;aspect-ratio:4/4.5;object-fit:cover}
body.l-muestrario .mu-proceso h2{font-size:clamp(32px,3.6vw,52px);margin-bottom:34px}
.mu-proceso ol{list-style:none;margin:0;padding:0;border-top:1px solid rgba(22,23,26,.15)}
.mu-proceso li{display:grid;grid-template-columns:52px 1fr;gap:10px;padding:26px 0;border-bottom:1px solid rgba(22,23,26,.15)}
.mu-proceso li i{font:300 italic 34px/1 var(--ft);color:var(--mu-dorado);filter:brightness(.85)}
.mu-proceso h3{font-size:clamp(19px,1.5vw,22px);font-weight:400;margin:0 0 8px}
.mu-proceso li p{font-size:14px;line-height:1.55;color:var(--mu-gris);margin:0}
/* servicios en tarjetas altas */
.mu-sv{padding:clamp(60px,7vw,100px) 0}
.mu-tjs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:10px}
.mu-tj{position:relative;display:block;min-height:clamp(380px,32vw,470px);overflow:hidden;background:var(--mu-negro);text-decoration:none;color:#FFFFFF}
.mu-tjs.sin-fotos .mu-tj{min-height:240px}
.mu-tj img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .5s}
.mu-tj:hover img{transform:scale(1.04)}
.mu-tj::after{content:"";position:absolute;inset:40% 0 0;background:linear-gradient(transparent,rgba(0,0,0,.72))}
.mu-tj-txt{position:absolute;left:16px;right:16px;bottom:18px;z-index:1;display:flex;flex-direction:column;gap:8px}
.mu-tj-txt b{font:300 clamp(22px,1.9vw,28px)/1.1 var(--ft);letter-spacing:-.01em}
.mu-tj-txt small{font:600 11px/1.45 var(--fc);letter-spacing:.1em;text-transform:uppercase;color:rgba(255,255,255,.88)}
.mu-tj-txt em{font:500 14px/1 var(--fc);font-style:normal;color:var(--mu-dorado)}
/* sobre */
body.l-muestrario .sobre{background:var(--mu-crema);margin:0;padding:clamp(60px,7vw,100px) 0}
body.l-muestrario .sobre .wrap{max-width:1300px;padding:0 clamp(16px,7.5vw,108px)}
body.l-muestrario .sobre .s-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:clamp(30px,5vw,80px);align-items:center}
body.l-muestrario .sobre .s-in.sin-foto{grid-template-columns:minmax(0,1fr);max-width:800px}
body.l-muestrario .sobre .retrato{margin:0}
body.l-muestrario .sobre .retrato img{width:100%;aspect-ratio:4/5;object-fit:cover}
body.l-muestrario .sobre h2{margin-bottom:24px}
body.l-muestrario .sobre .firma{font:600 11px/1.3 var(--fc);letter-spacing:.16em;text-transform:uppercase;color:var(--mu-dorado);filter:brightness(.85);margin-bottom:16px}
body.l-muestrario .sobre .historia{font-size:15px;line-height:1.7;color:var(--mu-gris)}
body.l-muestrario .cifras{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:22px 0 0;padding:0}
body.l-muestrario .cifras li{border:1px solid rgba(22,23,26,.25);padding:10px 14px;font:500 12px/1 var(--fc);letter-spacing:.08em;text-transform:uppercase;background:none;border-radius:0;color:var(--mu-negro)}
/* reseñas sobre verde petróleo */
.mu-resenas{background:var(--mu-verde);color:#EEF0EA;padding:clamp(60px,7vw,100px) 0}
.mu-resenas .mu-in{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.1fr);gap:clamp(30px,5vw,80px);align-items:start}
body.l-muestrario .mu-resenas h2{color:#EEF0EA;font-size:clamp(32px,3.6vw,52px)}
.mu-cinco{margin:34px 0 0;font-size:22px}
.mu-res-der{display:flex;flex-direction:column;gap:12px}
.mu-resenas blockquote{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);border-radius:0;padding:22px 24px;margin:0;box-shadow:none}
.mu-resenas blockquote p{font:300 clamp(16px,1.3vw,18px)/1.5 var(--ft);color:#EEF0EA}
.mu-resenas cite{display:block;margin-top:12px;font:600 11px/1.3 var(--fc);font-style:normal;letter-spacing:.12em;text-transform:uppercase;color:var(--mu-dorado)}
.mu-resenas .cap img{width:100%;height:auto}
/* preguntas */
body.l-muestrario #faq{background:var(--mu-crema);padding:clamp(60px,7vw,100px) 0}
body.l-muestrario #faq .wrap{max-width:1300px;padding:0 clamp(16px,7.5vw,108px)}
body.l-muestrario .faq-l h2{margin-bottom:30px}
body.l-muestrario details{border:0;border-bottom:1px solid rgba(22,23,26,.15);padding:20px 0;background:none;border-radius:0}
body.l-muestrario details:first-of-type{border-top:1px solid rgba(22,23,26,.15)}
body.l-muestrario summary{font:300 clamp(19px,1.6vw,23px)/1.3 var(--ft);color:var(--mu-negro);cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:16px}
body.l-muestrario summary::-webkit-details-marker{display:none}
body.l-muestrario summary::after{content:"+";font-family:var(--fc);color:var(--mu-dorado)}
body.l-muestrario details[open] summary::after{content:"\\2212"}
body.l-muestrario details p{font-size:14px;line-height:1.65;color:var(--mu-gris);margin-top:10px;max-width:70ch}
/* visita */
.mu-contacto{background:var(--mu-crema);padding:clamp(60px,7vw,100px) 0;border-top:1px solid rgba(22,23,26,.08)}
.mu-contacto .mu-in{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:clamp(30px,5vw,80px);align-items:center}
.mu-contacto.sin-foto .mu-in{grid-template-columns:minmax(0,1fr);max-width:900px}
.mu-contacto .mu-etq{filter:brightness(.85)}
.mu-contacto dl{margin:30px 0 34px;border-top:1px solid rgba(22,23,26,.15)}
.mu-contacto dl div{display:grid;grid-template-columns:130px 1fr;gap:16px;padding:18px 0;border-bottom:1px solid rgba(22,23,26,.15)}
.mu-contacto dt{font:600 11px/1.6 var(--fc);letter-spacing:.14em;text-transform:uppercase;color:var(--mu-gris)}
.mu-contacto dd{margin:0;font-size:15px;line-height:1.55;color:var(--mu-negro)}
.mu-contacto dd a{color:var(--mu-negro)}
.mu-ct-foto{position:relative;margin:0}
.mu-ct-foto img{width:100%;aspect-ratio:4/4.4;object-fit:cover}
.mu-ct-foto figcaption{position:absolute;left:12px;bottom:12px;background:var(--mu-crema);padding:14px 16px;max-width:75%}
.mu-ct-foto figcaption b{display:block;font:300 20px/1.15 var(--ft);color:var(--mu-negro)}
.mu-ct-foto figcaption span{display:block;font-size:12px;color:var(--mu-gris);margin-top:4px}
/* cierre */
.mu-cierre{position:relative;overflow:hidden;background:var(--mu-negro);color:var(--mu-crema);padding:clamp(80px,9vw,130px) 0;text-align:center}
.mu-cierre::before{content:"";position:absolute;right:-10%;top:-40%;width:55%;height:180%;background:linear-gradient(120deg,transparent 40%,rgba(180,138,79,.14) 40% 60%,transparent 60%);pointer-events:none}
.mu-cierre .mu-in{position:relative}
body.l-muestrario .mu-cierre h2{color:var(--mu-crema);margin:0 auto 20px}
.mu-cierre p:not(.mu-etq){color:rgba(246,243,237,.75);max-width:40em;margin:0 auto 32px;line-height:1.6}
body.l-muestrario .mu-pie{margin:0;border:0;border-top:1px solid rgba(246,243,237,.12);background:var(--mu-negro);color:rgba(246,243,237,.6);padding:22px clamp(16px,7.5vw,108px);font:400 12px/1.5 var(--fc);text-align:left}
body.l-muestrario .wa{background:var(--mu-negro)}
@media (prefers-reduced-motion:reduce){.mu-mos img,.mu-tj img,.mu-boton{transition:none}.mu-mos figure:hover img,.mu-tj:hover img{transform:none}}
@media (max-width:1100px){.mu-nav{display:none}.mu-arriba>span{display:none}.mu-arriba{justify-content:flex-end}}
@media (max-width:860px){
  .mu-arriba{padding:10px 16px 0}
  body.l-muestrario .mu-barra .in{height:64px}
  .mu-tel{display:none}
  .mu-acc .mu-boton{min-height:42px;padding:0 14px;font-size:12px}
  .mu-hero{grid-template-columns:1fr;padding-top:50px}
  .mu-hero-fotos{padding-left:22%}
  .mu-grande img{max-height:none;aspect-ratio:3/4}
  .mu-chica{width:50%;left:0;bottom:8%;border-width:6px}
  .mu-tag{font-size:11px;padding:10px 12px;right:10px;bottom:10px}
  .mu-cab{flex-direction:column;align-items:flex-start}
  .mu-mos{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:150px}
  .mu-mos figure,.mu-mos .m1,.mu-mos .m2,.mu-mos .m3,.mu-mos .m4,.mu-mos .m5,.mu-mos .m6,.mu-mos .m7{grid-column:span 1;grid-row:span 1}
  .mu-mos .m0,.mu-mos.n2 figure,.mu-mos figure:last-child:nth-child(even){grid-column:span 2;grid-row:span 2}
  .mu-proceso .mu-in,.mu-resenas .mu-in,.mu-contacto .mu-in{grid-template-columns:1fr}
  body.l-muestrario .sobre .s-in{grid-template-columns:1fr}
  .mu-contacto dl div{grid-template-columns:1fr;gap:4px}
}
`;
