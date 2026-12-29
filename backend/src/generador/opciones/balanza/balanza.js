// Opción BS "Balanza" (8-dic-2026). Única referencia: equinoxed.co.uk (despacho contable en Norwich, Inglaterra).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px y a 390 px):
// 1. Crema (#FAF3EA) con tinta casi negra verdosa (#141E20) y un caqui gris (#A39E85) en tarjetas y botones; una sola
//    familia (Open Sans) que mezcla en el mismo titular un tramo delgado (300) y otro grueso (700): "Norwich Accountants &
//    **Fractional Finance Directors**". Botones en píldora con flecha (crema, tinta o caqui).
// 2. Barra tinta: el nombre en mayúsculas muy espaciadas, menú al centro y la píldora de contorno "Contact Us →".
// 3. Portada: foto oscurecida a todo lo ancho, titular delgado + grueso, texto delgado y dos tarjetas de vidrio verde
//    gris con el servicio, una línea en negritas, el texto y una píldora crema.
// 4. Titular centrado en dos renglones y una tarjeta tinta con "About **Equinoxed**", la línea en cursiva y el texto en
//    dos columnas. Titular centrado con dos píldoras y una foto ancha con esquinas redondeadas.
// 5. "Why we're different": la foto fija a la izquierda mientras a la derecha pasan los bloques con su etiqueta
//    "> WHY WE'RE DIFFERENT <".
// 6. Servicios: titular delgado + grueso, dos tarjetas tinta grandes y cuatro caqui con etiqueta "> CATEGORÍA <" y su
//    píldora. Banda tinta con cifras grandes en tarjetas (verde gris y caqui) y una foto.
// 7. "Working with you": texto a la izquierda y un mazo de fotos ladeadas a la derecha; banda de foto + panel caqui;
//    opiniones en tarjetas blancas con estrellas; lista numerada grande ("01 Creative"); preguntas en cajas redondeadas
//    (la abierta en caqui); pie tinta con el nombre enorme en letras espaciadas a todo lo ancho, la frase y columnas.
// Letra: Open Sans (la misma del modelo, en Google Fonts).
//
// Técnica: CSS nativo; un script corto cierra el menú, cambia la foto fija del proceso según el paso que se lee, baraja
// el mazo de fotos y mueve las opiniones con su flecha. Todo se ve completo sin el script.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BS = { titulos: 'Open Sans', cuerpo: 'Open Sans', ui: 'Open Sans', estilo: 'minimalista' };
export const URL_FUENTES_BS = 'https://fonts.googleapis.com/css2?family=Open+Sans:ital,wght@0,300;0,400;0,600;0,700;1,300;1,700&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 222 431 8820 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

const CONECTOR = /^(a|al|con|de|del|el|en|la|las|lo|los|para|por|sin|su|sus|tu|tus|un|una|y|o|e|que|&|tu|mi|nuestro|nuestra)$/i;

/** Parte un titular como el modelo: el primer tramo delgado y el resto grueso ("Contadores en Puebla y **asesores
 *  de tu negocio**"). El tramo delgado lleva cerca de dos quintos de las palabras y nunca termina en un conector. */
export function partir(t) {
  const ps = String(t || '').trim().split(/\s+/).filter(Boolean);
  if (ps.length < 2) return [ps.join(' '), ''];
  let k = Math.max(1, Math.round(ps.length * 0.42));
  while (k > 1 && CONECTOR.test(ps[k - 1])) k--;
  if (CONECTOR.test(ps[k - 1])) k = Math.min(ps.length - 1, k + 1);
  return [ps.slice(0, k).join(' '), ps.slice(k).join(' ')];
}

/** El titular partido en HTML: el tramo delgado y el grueso en <b>. */
export function dos(t) {
  const [a, b] = partir(t);
  return b ? `${esc(a)} <b>${esc(b)}</b>` : `<b>${esc(a)}</b>`;
}

/** Primera oración del texto, tal como viene (sin cortar en "Dr.", "Lic.", "C.P." y otras abreviaturas). Vacío si no
 *  termina en punto antes de 200 caracteres. */
export function primeraOracion(texto) {
  const t = String(texto || '').trim();
  const re = /[.!?](?=\s+[¿¡"“(]?[A-ZÁÉÍÓÚÑ])|[.!?]$|[.!?](?=\n)/g;
  let m;
  while ((m = re.exec(t))) {
    const antes = t.slice(0, m.index);
    if (/(^|\s)(Dr|Dra|Lic|Ing|Arq|Sr|Sra|Srta|Mtro|Mtra|Prof|C|P|C\.P|No|Av|Col)$/i.test(antes)) continue;
    const o = t.slice(0, m.index + 1);
    return o.length <= 200 && !o.includes('\n\n') ? o : '';
  }
  return t.length <= 200 && !t.includes('\n') ? t : '';
}

/** Iniciales para el círculo de la opinión ("Mariana G." → "M"). */
const inicial = (n) => (String(n || '').trim().match(/\p{L}/u) || ['C'])[0].toUpperCase();

export const FLECHA = '<svg class="bz-fl" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const ESTRELLAS = '<span class="bz-est" aria-label="Cinco estrellas">&#9733;&#9733;&#9733;&#9733;&#9733;</span>';
const pildora = (clase, attrs, texto) => `<a class="bz-pil ${clase}"${attrs}>${esc(texto)}${FLECHA}</a>`;

/** Portada: foto oscurecida a todo lo ancho, titular delgado + grueso, texto y dos tarjetas de vidrio. */
export function portadaBalanza({ titular, subtitulo, foto, img, enPortada, tarjetas, wa, cta }) {
  if (foto?.url) enPortada.add(foto.url);
  const tjs = tarjetas.map((x) => `<li><h2>${esc(x.nombre)}</h2>${x.lema ? `<p class="bz-lema-b">${esc(x.lema)}</p>` : ''}${x.texto ? `<p>${esc(x.texto)}</p>` : ''}${pildora('crema', x.href, x.boton)}</li>`).join('');
  return `<section class="bz-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="bz-hero-foto">${img(foto, { eager: true })}</figure>` : ''}<div class="bz-in"><h1>${dos(titular)}</h1>${subtitulo ? `<p class="bz-sub">${esc(subtitulo)}</p>` : ''}${tjs ? `<ul class="bz-hero-tjs n${tarjetas.length}">${tjs}</ul>` : `<p class="bz-pils">${pildora('crema', wa, cta)}</p>`}</div></section>`;
}

/** Presentación: titular centrado en dos tramos y la tarjeta tinta ("Sobre **Nombre**", la línea en cursiva, la
 *  píldora y el texto a la derecha). */
export function sobreBalanza({ titulo, nombre, lema, texto, wa, cta }) {
  if (!texto) return '';
  return `<section class="bz-sobre" id="sobre"><div class="bz-in"><h2 class="bz-cen">${dos(titulo)}</h2><div class="bz-tinta-tj"><div class="bz-sobre-izq"><h3>Sobre <b>${esc(nombre)}</b></h3>${lema ? `<p class="bz-cursiva">${esc(lema)}</p>` : ''}${pildora('crema', wa, cta)}</div><div class="bz-sobre-der">${parrafosHTML(texto, 'bz-p')}</div></div></div></section>`;
}

/** Titular centrado con su texto, dos píldoras y una foto ancha con esquinas redondeadas. */
export function creceBalanza({ titulo, texto, foto, img, wa, cta, otro }) {
  if (!titulo || !foto) return '';
  return `<section class="bz-crece"><div class="bz-in"><h2 class="bz-cen">${dos(titulo)}</h2>${texto ? `<p class="bz-cen-p">${esc(texto)}</p>` : ''}<p class="bz-pils centro">${otro ? pildora('caqui', ` href="${esc(otro.href)}"`, otro.texto) : ''}${pildora('tinta', wa, cta)}</p><figure class="bz-ancha">${img(foto)}</figure></div></section>`;
}

/** Proceso como "Why we're different": las fotos fijas a la izquierda (cambian con el paso) y los pasos a la derecha. */
export function procesoBalanza({ titulo, pasos, fotos, img, wa, cta }) {
  if (pasos.length < 3) return '';
  const bloques = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li class="bz-paso" data-k="${Math.min(k, Math.max(0, fotos.length - 1))}"><p class="bz-eti">&gt; Paso ${String(k + 1).padStart(2, '0')} &lt;</p><h3>${dos(a.trim())}</h3>${resto ? `<p class="bz-p">${esc(resto)}</p>` : ''}${k === pasos.length - 1 ? `<p class="bz-pils">${pildora('tinta', wa, cta)}</p>` : ''}</li>`;
  }).join('');
  const figs = fotos.map((f, k) => `<figure class="${k === 0 ? 'on' : ''}">${img(f)}</figure>`).join('');
  return `<section class="bz-proceso" id="proceso"><div class="bz-in"><div class="bz-pr-g${fotos.length ? '' : ' sin-foto'}">${fotos.length ? `<div class="bz-pr-fotos"><div class="bz-pr-fija">${figs}</div></div>` : ''}<div class="bz-pr-txt"><h2>${dos(titulo)}</h2><ol class="bz-pasos">${bloques}</ol></div></div></div></section>`;
}

/** Servicios: titular delgado + grueso, el texto, dos tarjetas tinta grandes y las demás caqui, con etiqueta y píldora. */
export function serviciosBalanza({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const tj = (g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const grande = k < 2;
    return `<li class="${grande ? 'grande' : ''}"><p class="bz-eti">&gt; ${precio ? esc(precio) : `Servicio ${String(k + 1).padStart(2, '0')}`} &lt;</p><h3>${esc(g.nombre)}</h3>${det ? `<p class="bz-det">${esc(det)}</p>` : ''}<p class="bz-tj-pie">${pildora(grande ? 'crema' : 'tinta', waFoto({ nombre: g.nombre }), 'Saber más')}</p></li>`;
  };
  const grandes = grupos.slice(0, 2), chicas = grupos.slice(2);
  return `<section class="bz-sv" id="servicios"><div class="bz-in"><h2>${dos(titulo)}</h2>${texto ? `<p class="bz-intro">${esc(texto)}</p>` : ''}<ul class="bz-tjs-g n${grandes.length}">${grandes.map(tj).join('')}</ul>${chicas.length ? `<ul class="bz-tjs-c n${Math.min(chicas.length, 4)}${chicas.length > 4 && chicas.length % 3 === 0 ? ' t3' : ''}">${chicas.map((g, k) => tj(g, k + 2)).join('')}</ul>` : ''}</div></section>`;
}

/** Cifra en número grande y su texto ("15 años de experiencia" → "15" + "años de experiencia"). */
export function cifra(texto) {
  const m = String(texto || '').trim().match(/^([#+$]?\s?\d[\d.,]*\s?(?:%|[MK]\b|mil\b)?\+?)\s*(.*)$/i);
  return m ? { n: m[1].replace(/\s+/g, ''), t: m[2] } : null;
}

/** Banda tinta con las cifras grandes en tarjetas (verde gris y caqui) y una foto. */
export function cifrasBalanza({ cifras, lema, foto, img, wa, cta }) {
  const cs = cifras.map(cifra).filter(Boolean).slice(0, 3);
  if (cs.length < 2) return '';
  const tjs = cs.map((x, k) => `<li class="${k % 3 === 1 ? 'caqui' : k % 3 === 2 ? 'caqui' : 'verde'}"><b>${esc(x.n)}</b>${x.t ? `<span>${esc(x.t)}</span>` : ''}</li>`).join('');
  return `<section class="bz-cifras"><div class="bz-in"><div class="bz-cf-txt"><h2>Lo que respalda <b>nuestro trabajo</b></h2>${lema ? `<p class="bz-cursiva">${esc(lema)}</p>` : ''}<p class="bz-pils">${pildora('crema', wa, cta)}</p></div><ul class="bz-cf n${cs.length}${foto ? ' con-foto' : ''}">${tjs}${foto ? `<li class="bz-cf-foto"><figure>${img(foto)}</figure></li>` : ''}</ul></div></section>`;
}

/** Galería como "Working with you": el texto a la izquierda y el mazo de fotos ladeadas; las demás en rejilla. */
export function trabajoBalanza({ titulo, lema, fotos, img, waFoto, wa, cta }) {
  if (!fotos.length) return '';
  const mazo = fotos.slice(0, Math.min(4, fotos.length));
  const resto = fotos.slice(mazo.length);
  const cap = (x) => (x.tipo === 'foto_producto' && x.nombre ? `<figcaption>${esc(x.nombre)}</figcaption>` : '');
  const cartas = mazo.map((x, k) => `<figure style="--k:${k}">${img(x)}${cap(x)}<a class="bz-mz-a"${waFoto(x)} aria-label="Preguntar por ${esc(x.nombre || 'esta foto')}"></a></figure>`).join('');
  const n = resto.length;
  const cols = n <= 4 ? n : [4, 3].map((k) => [k, (n % k || k) / k]).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
  const rejilla = n ? `<div class="bz-rejilla c${cols}">${resto.map((x) => `<figure><a${waFoto(x)}>${img(x)}${cap(x)}</a></figure>`).join('')}</div>` : '';
  const botones = mazo.length > 1 ? `<div class="bz-mz-bots"><button type="button" class="bz-redondo" data-dir="-1" aria-label="Foto anterior">${FLECHA}</button><button type="button" class="bz-redondo" data-dir="1" aria-label="Foto siguiente">${FLECHA}</button></div>` : '';
  return `<section class="bz-trabajo" id="trabajo"><div class="bz-in"><div class="bz-tr-g"><div class="bz-tr-txt"><h2>${dos(titulo)}</h2>${lema ? `<p class="bz-cursiva">${esc(lema)}</p>` : ''}<p class="bz-pils">${pildora('tinta', wa, cta)}</p></div><div class="bz-mazo-caja"><div class="bz-mazo n${mazo.length}">${cartas}</div>${botones}</div></div>${rejilla}</div></section>`;
}

/** Banda como "Migrate Accountants": la foto a la izquierda y el panel caqui con el titular, el texto y dos píldoras. */
export function bandaBalanza({ titulo, texto, foto, img, wa, cta, otro }) {
  return `<section class="bz-banda${foto ? '' : ' sin-foto'}">${foto ? `<figure>${img(foto)}</figure>` : ''}<div class="bz-banda-txt"><h2>${dos(titulo)}</h2>${texto ? `<p class="bz-p">${esc(texto)}</p>` : ''}<p class="bz-pils">${pildora('crema', wa, cta)}${otro ? pildora('tinta', ` href="${esc(otro.href)}"`, otro.texto) : ''}</p></div></section>`;
}

/** Opiniones: titular centrado y tarjetas blancas con estrellas; debajo, el círculo con la inicial y el nombre. */
export function resenasBalanza({ titulo, testimonios, capturas, img, ciudad }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<div class="bz-op"><blockquote>${ESTRELLAS}<p>${esc(x.texto)}</p></blockquote><div class="bz-quien"><span class="bz-ini" aria-hidden="true">${esc(inicial(x.nombre))}</span><span><b>${esc(x.nombre || 'Cliente')}</b>${ciudad ? `<small>${esc(ciudad)}</small>` : ''}</span></div></div>`).join('');
  const caps = capturas.map((x) => `<figure class="bz-op bz-cap">${img(x)}</figure>`).join('');
  const n = testimonios.length + capturas.length;
  return `<section class="bz-res" id="resenas"><div class="bz-in"><h2 class="bz-cen">${dos(titulo)}</h2><div class="bz-carrusel"><div class="bz-pista n${Math.min(n, 4)}" tabindex="0">${tjs}${caps}</div>${n > 4 ? `<button type="button" class="bz-redondo bz-sig" aria-label="Siguientes opiniones">${FLECHA}</button>` : ''}</div></div></section>`;
}

/** Lista numerada grande como "We love to work with" (las zonas que atiende). */
export function zonasBalanza({ zonas }) {
  if (zonas.length < 2) return '';
  return `<section class="bz-zonas"><div class="bz-in"><div class="bz-zn-g"><h2>Dónde <b>te atendemos</b></h2><ol>${zonas.slice(0, 8).map((z, k) => `<li><span>${String(k + 1).padStart(2, '0')}</span><b>${esc(z)}</b></li>`).join('')}</ol></div></div></section>`;
}

/** El nombre enorme en letras espaciadas a todo lo ancho (renglones de hasta 12 letras; el tamaño, por el más largo). */
export function nombreEnorme(nombre) {
  const ps = String(nombre || '').toUpperCase().trim().split(/\s+/).filter(Boolean);
  const lineas = [];
  for (const p of ps) {
    const u = lineas[lineas.length - 1];
    if (u && `${u} ${p}`.length <= 12) lineas[lineas.length - 1] = `${u} ${p}`; else lineas.push(p);
  }
  const largo = Math.max(4, ...lineas.map((l) => [...l].length));
  const ls = lineas.map((l) => `<span class="bz-renglon">${[...l].map((ch) => (ch === ' ' ? '<i></i>' : `<span>${esc(ch)}</span>`)).join('')}</span>`).join('');
  return `<p class="bz-enorme" style="--n:${largo}" aria-hidden="true">${ls}</p>`;
}

/** Pie tinta (con id de contacto): el nombre enorme, la frase, dos píldoras y las columnas. */
export function contactoBalanza({ titulo, nombre, descripcion, dir, horario, tel, wa, email, navs, servicios, cta }) {
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  const datos = [tel ? `<li><a${wa}>${esc(telefono(tel))}</a></li>` : '', email ? `<li><a href="mailto:${esc(email)}">${esc(email)}</a></li>` : '', dir ? `<li><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a></li>` : '', horario ? `<li>${esc(horario).replace(/;\s*/g, '<br>')}</li>` : ''].join('');
  const col = (t, xs) => (xs.length ? `<div><h3>${esc(t)}</h3><ul>${xs.join('')}</ul></div>` : '');
  return `<section class="bz-contacto" id="contacto"><div class="bz-in">${nombreEnorme(nombre)}<h2 class="bz-frase">${dos(titulo)}</h2><p class="bz-pils centro">${pildora('crema', wa, cta)}${email ? pildora('caqui', ` href="mailto:${esc(email)}"`, 'Escríbenos un correo') : ''}</p><div class="bz-cols"><div class="bz-col-marca"><h3>${esc(nombre)}</h3>${descripcion ? `<p>${esc(descripcion)}</p>` : ''}</div>${col('Mapa del sitio', navs.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`))}${col('Servicios', servicios.slice(0, 6).map((s) => `<li><a href="#servicios">${esc(s)}</a></li>`))}${datos ? `<div><h3>Contacto</h3><ul>${datos}</ul></div>` : ''}</div></div></section>`;
}

/** Logotipo: el del cliente, o el nombre en mayúsculas muy espaciadas (como el del modelo). */
export function marcaBalanza({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML || '')) return `<span class="bz-marca con-logo">${logoHTML}</span>`;
  return `<span class="bz-marca"><b>${esc(nombre)}</b></span>`;
}

/** Barra tinta: logotipo, menú al centro y la píldora de contorno; en celular, tres rayas con el panel tinta. */
export function barraBalanza({ marca, navs, wa, cta }) {
  const links = navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra bz-barra"><div class="bz-in"><a class="bz-logo" href="#inicio">${marca}</a><nav class="bz-nav"><a href="#inicio">Inicio</a>${links}</nav><a class="bz-pil contorno bz-barra-b"${wa}>${esc(cta)}${FLECHA}</a><details class="bz-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="bz-panel"><a href="#inicio">Inicio</a>${links}<a class="bz-pil crema"${wa}>${esc(cta)}${FLECHA}</a></nav></details></div></header>`;
}

export const JS_BALANZA = `<script>(()=>{const m=document.querySelector('.bz-menu');if(m){m.querySelectorAll('.bz-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false})}
const quieto=matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelectorAll('.bz-pr-g').forEach(g=>{const fs=[...g.querySelectorAll('.bz-pr-fija figure')];if(fs.length<2||!('IntersectionObserver' in window))return;const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting){const k=+e.target.dataset.k;fs.forEach((f,i)=>f.classList.toggle('on',i===k))}})},{rootMargin:'-45% 0px -45% 0px'});g.querySelectorAll('.bz-paso').forEach(p=>io.observe(p))});
document.querySelectorAll('.bz-mazo-caja').forEach(c=>{const fs=[...c.querySelectorAll('.bz-mazo figure')];let o=fs.map((f,k)=>k);const pon=()=>o.forEach((k,i)=>fs[k].style.setProperty('--k',i));c.querySelectorAll('.bz-redondo').forEach(b=>b.addEventListener('click',()=>{if(+b.dataset.dir>0)o.push(o.shift());else o.unshift(o.pop());pon()}))});
document.querySelectorAll('.bz-carrusel').forEach(c=>{const p=c.querySelector('.bz-pista'),b=c.querySelector('.bz-sig');if(!b)return;b.addEventListener('click',()=>{const fin=p.scrollLeft+p.clientWidth>=p.scrollWidth-8;p.scrollTo({left:fin?0:p.scrollLeft+p.clientWidth*.8,behavior:quieto?'auto':'smooth'})})})})();</script>`;

export function retocarBalanza(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraBalanza(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="bz-pie"><div class="bz-in"><p>${dentro}</p></div></footer>`);
}

export const CSS_BALANZA = `
body.l-balanza{--bz-crema:#FAF3EA;--bz-tinta:color-mix(in srgb,var(--p) 45%,#0C1214);--bz-caqui:var(--mut);--bz-vidrio:color-mix(in srgb,var(--bz-tinta) 55%,#3E4A44);--bz-gris:#4A5254;background:var(--bz-crema);color:#141E20;font-family:'Open Sans',system-ui,sans-serif;font-size:16px;line-height:1.55}
body.l-balanza h1,body.l-balanza h2,body.l-balanza h3{font-family:'Open Sans',system-ui,sans-serif;font-weight:300;letter-spacing:-.01em;text-transform:none;color:inherit;line-height:1.2}
body.l-balanza h1 b,body.l-balanza h2 b,body.l-balanza h3 b{font-weight:700}
body.l-balanza img,body.l-balanza figure{border-radius:0}
.bz-in{max-width:1440px;margin:0 auto;padding:0 clamp(16px,2.8vw,40px)}
.bz-p{font:400 14.5px/1.65 'Open Sans',sans-serif;margin:0 0 14px}
.bz-cursiva{font:italic 300 18px/1.4 'Open Sans',sans-serif;margin:0 0 22px}
.bz-eti{font:400 11px/1.3 'Open Sans',sans-serif;letter-spacing:.2em;text-transform:uppercase;margin:0 0 10px;opacity:.75}
.bz-pils{display:flex;flex-wrap:wrap;gap:8px;margin:0}
.bz-pils.centro{justify-content:center}
.bz-pil{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:38px;padding:7px 18px;border-radius:40px;font:600 13.5px/1.2 'Open Sans',sans-serif;text-decoration:none!important;border:1px solid transparent;transition:transform .2s,background-color .2s;text-align:center}
.bz-pil:hover{transform:translateY(-1px)}
.bz-pil .bz-fl{flex:0 0 auto;transition:transform .2s}
.bz-pil:hover .bz-fl{transform:translateX(3px)}
.bz-pil.crema{background:var(--bz-crema);color:#141E20!important;border-color:#CCCCCC}
.bz-pil.tinta{background:var(--bz-tinta);color:#FFFFFF!important}
.bz-pil.caqui{background:var(--bz-caqui);color:#FFFFFF!important}
.bz-pil.contorno{background:transparent;color:#FFFFFF!important;border-color:rgba(255,255,255,.85)}
.bz-pil.contorno:hover{background:rgba(255,255,255,.1)}
/* barra */
body.l-balanza .bz-barra{position:sticky;top:0;z-index:50;background:var(--bz-tinta);backdrop-filter:none;border:0;box-shadow:none;color:#FFFFFF}
.bz-barra .bz-in{display:flex;align-items:center;gap:24px;height:64px}
.bz-logo{display:block;min-width:0;flex:0 1 auto;text-decoration:none;color:#FFFFFF}
.bz-marca{display:block;min-width:0}
.bz-marca b{display:block;font:400 14px/1 'Open Sans',sans-serif;letter-spacing:.32em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:300px}
.bz-marca .logo{height:40px;width:auto;max-width:200px}
body.l-balanza .bz-barra .bz-nav{display:flex;flex:1 1 auto;justify-content:center;gap:clamp(16px,2.2vw,30px);min-width:0}
body.l-balanza .bz-nav a{font:400 13.5px/1 'Open Sans',sans-serif;color:#FFFFFF;text-decoration:none;white-space:nowrap}
body.l-balanza .bz-nav a:hover{text-decoration:underline;text-underline-offset:5px}
.bz-barra-b{flex:0 0 auto;margin-left:auto}
body.l-balanza .bz-menu{display:none;position:static;border:0;padding:0;margin:0 0 0 auto;background:none;box-shadow:none;border-radius:0}
.bz-menu summary{list-style:none;cursor:pointer;display:flex;flex-direction:column;justify-content:center;gap:5px;width:44px;height:44px;padding:0 11px}
.bz-menu summary::-webkit-details-marker{display:none}
body.l-balanza .bz-menu summary::after{display:none}
.bz-menu summary span{display:block;height:1.5px;background:#FFFFFF;transition:transform .25s,opacity .25s}
.bz-menu[open] summary span:nth-child(1){transform:translateY(6.5px) rotate(45deg)}
.bz-menu[open] summary span:nth-child(2){opacity:0}
.bz-menu[open] summary span:nth-child(3){transform:translateY(-6.5px) rotate(-45deg)}
body.l-balanza .bz-barra .bz-panel{position:absolute;left:0;right:0;top:100%;background:var(--bz-tinta);padding:8px 16px 26px;display:flex;flex-direction:column;z-index:3;border-top:1px solid rgba(255,255,255,.12)}
body.l-balanza .bz-panel a:not(.bz-pil){font:300 26px/1.3 'Open Sans',sans-serif;color:#FFFFFF;text-decoration:none;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.1)}
.bz-panel .bz-pil{align-self:flex-start;margin-top:20px}
/* portada */
.bz-hero{position:relative;color:#FFFFFF;background:var(--bz-tinta);overflow:hidden}
body.l-balanza .bz-hero-foto{position:absolute;inset:0;margin:0}
.bz-hero-foto img{width:100%;height:100%;object-fit:cover}
.bz-hero-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,12,13,.82) 0%,rgba(8,12,13,.6) 45%,rgba(8,12,13,.3) 100%)}
.bz-hero .bz-in{position:relative;padding-top:clamp(56px,6vw,86px);padding-bottom:clamp(48px,5vw,70px);min-height:min(820px,calc(100vh - 64px));display:flex;flex-direction:column;justify-content:center}
body.l-balanza .bz-hero h1{font-size:clamp(36px,4.45vw,64px);line-height:1.2;margin:0 0 22px;max-width:11.5em;color:#FFFFFF}
.bz-sub{font:300 clamp(17px,1.4vw,20px)/1.5 'Open Sans',sans-serif;margin:0 0 40px;max-width:36em}
.bz-hero-tjs{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,368px));gap:32px}
.bz-hero-tjs.n1{grid-template-columns:minmax(0,368px)}
.bz-hero-tjs li{background:color-mix(in srgb,var(--bz-vidrio) 88%,transparent);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);border-radius:8px;padding:22px 24px 24px;display:flex;flex-direction:column;align-items:flex-start}
body.l-balanza .bz-hero-tjs h2{font-size:22px;font-weight:600;margin:0 0 14px;color:#FFFFFF}
.bz-hero-tjs .bz-lema-b{font:700 15px/1.4 'Open Sans',sans-serif;margin:0 0 14px}
.bz-hero-tjs p{font:300 14.5px/1.6 'Open Sans',sans-serif;margin:0 0 20px}
.bz-hero-tjs .bz-pil{margin-top:auto}
/* presentación */
.bz-sobre{padding:clamp(70px,7vw,110px) 0 clamp(60px,6vw,90px)}
body.l-balanza .bz-cen{text-align:center;font-size:clamp(30px,3.35vw,48px);line-height:1.3;margin:0 auto 40px;max-width:20em}
body.l-balanza .bz-cen b{display:block}
.bz-tinta-tj{background:var(--bz-tinta);color:#FFFFFF;border-radius:8px;padding:clamp(28px,4vw,62px);display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:clamp(28px,4vw,60px);align-items:center}
body.l-balanza .bz-sobre-izq h3{font-size:clamp(26px,2.45vw,35px);line-height:1.2;margin:0 0 18px;color:#FFFFFF}
.bz-sobre-izq .bz-cursiva{font-size:15px;margin-bottom:24px}
.bz-sobre-der .bz-p{font-weight:300;font-size:15px}
.bz-sobre-der .bz-p:last-child{margin-bottom:0}
/* foto ancha */
.bz-crece{padding:clamp(40px,4vw,70px) 0 clamp(70px,7vw,110px)}
body.l-balanza .bz-crece .bz-cen{margin-bottom:22px}
body.l-balanza .bz-crece .bz-cen b{display:inline}
.bz-cen-p{text-align:center;font:400 15px/1.6 'Open Sans',sans-serif;max-width:38em;margin:0 auto 22px}
body.l-balanza .bz-ancha{margin:clamp(30px,3vw,46px) 0 0;border-radius:10px;overflow:hidden}
.bz-ancha img{width:100%;aspect-ratio:2.4;object-fit:cover}
/* proceso */
.bz-proceso{padding:clamp(40px,4vw,70px) 0 clamp(70px,7vw,110px)}
.bz-pr-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,5vw,80px)}
.bz-pr-g.sin-foto{grid-template-columns:minmax(0,1fr);max-width:820px;margin:0 auto}
.bz-pr-fija{position:sticky;top:calc(64px + 8vh);height:min(76vh,640px);max-width:560px}
body.l-balanza .bz-pr-fija figure{position:absolute;inset:0;margin:0;border-radius:10px;overflow:hidden;opacity:0;transition:opacity .6s}
body.l-balanza .bz-pr-fija figure.on{opacity:1}
.bz-pr-fija img{width:100%;height:100%;object-fit:cover}
body.l-balanza .bz-pr-txt h2{font-size:clamp(30px,3vw,44px);margin:0 0 10px}
.bz-pasos{list-style:none;margin:0;padding:0}
.bz-paso{min-height:min(62vh,560px);display:flex;flex-direction:column;justify-content:center;padding:30px 0}
.bz-pr-g.sin-foto .bz-paso{min-height:0}
body.l-balanza .bz-paso h3{font-size:clamp(28px,2.4vw,36px);line-height:1.25;margin:0 0 20px;max-width:14em}
.bz-paso .bz-p{color:var(--bz-gris);max-width:34em}
.bz-paso .bz-pils{margin-top:12px}
/* servicios */
.bz-sv{padding:clamp(50px,5vw,80px) 0 clamp(70px,7vw,110px)}
body.l-balanza .bz-sv h2{font-size:clamp(30px,2.9vw,42px);margin:0 0 20px;max-width:24em}
.bz-intro{font:400 15px/1.6 'Open Sans',sans-serif;margin:0 0 50px;max-width:52em}
.bz-tjs-g,.bz-tjs-c{list-style:none;margin:0;padding:0;display:grid;gap:16px}
.bz-tjs-g{grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:16px}
.bz-tjs-g.n1{grid-template-columns:minmax(0,1fr)}
.bz-tjs-c{grid-template-columns:repeat(4,minmax(0,1fr))}
.bz-tjs-c.n1{grid-template-columns:minmax(0,1fr)}.bz-tjs-c.n2{grid-template-columns:repeat(2,minmax(0,1fr))}.bz-tjs-c.n3,.bz-tjs-c.t3{grid-template-columns:repeat(3,minmax(0,1fr))}
.bz-tjs-g li,.bz-tjs-c li{border-radius:8px;padding:22px 22px 18px;display:flex;flex-direction:column}
.bz-tjs-g li{background:var(--bz-tinta);color:#FFFFFF;min-height:230px}
.bz-tjs-c li{background:var(--bz-caqui);color:#141E20;min-height:300px}
.bz-tjs-c .bz-eti{color:#FFFFFF;opacity:.9}
body.l-balanza .bz-tjs-g h3{font-size:clamp(22px,1.95vw,28px);font-weight:600;margin:0 0 14px}
body.l-balanza .bz-tjs-c h3{font-size:clamp(20px,1.6vw,24px);font-weight:600;line-height:1.25;margin:0 0 14px;overflow-wrap:anywhere}
.bz-det{font:400 13px/1.6 'Open Sans',sans-serif;margin:0 0 18px;max-width:46em}
.bz-tjs-c .bz-det{color:#2A3133}
.bz-tj-pie{margin:auto 0 0;display:flex;justify-content:flex-end}
.bz-tjs-c .bz-tj-pie{justify-content:center}
/* cifras */
.bz-cifras{background:var(--bz-tinta);color:#FFFFFF;padding:clamp(60px,6vw,100px) 0}
.bz-cifras .bz-in{display:grid;grid-template-columns:minmax(0,1fr);gap:40px}
body.l-balanza .bz-cf-txt h2{font-size:clamp(30px,2.5vw,36px);margin:0 0 16px;max-width:13em;color:#FFFFFF}
body.l-balanza .bz-cf-txt h2 b{font-weight:300}
.bz-cf{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.bz-cf.n3:not(.con-foto),.bz-cf.n2.con-foto{grid-template-columns:repeat(3,minmax(0,1fr))}
.bz-cf li{border-radius:8px;padding:22px 22px 24px;display:flex;flex-direction:column;min-height:170px}
.bz-cf li.verde{background:var(--bz-vidrio)}
.bz-cf li.caqui{background:var(--bz-caqui);color:#141E20}
.bz-cf b{font:700 clamp(40px,3.5vw,52px)/1 'Open Sans',sans-serif;letter-spacing:-.01em;margin:0 0 10px}
.bz-cf span{font:600 15px/1.4 'Open Sans',sans-serif}
body.l-balanza .bz-cf li.bz-cf-foto{padding:0;overflow:hidden}
body.l-balanza .bz-cf-foto figure{margin:0;height:100%}
.bz-cf-foto img{width:100%;height:100%;min-height:170px;object-fit:cover}
.bz-cf.n3.con-foto .bz-cf-foto{grid-column:2/-1}
/* galería */
.bz-trabajo{padding:clamp(70px,7vw,120px) 0}
.bz-tr-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,5vw,80px);align-items:center}
body.l-balanza .bz-tr-txt h2{font-size:clamp(30px,2.5vw,36px);margin:0 0 16px}
.bz-mazo-caja{display:flex;flex-direction:column;align-items:center;gap:24px}
.bz-mazo{position:relative;width:min(100%,480px);aspect-ratio:4/3}
body.l-balanza .bz-mazo figure{position:absolute;inset:0;margin:0;border-radius:4px;overflow:hidden;border:2px solid #FFFFFF;box-shadow:0 2px 0 3px #2B3335,0 10px 24px rgba(0,0,0,.16);transition:transform .5s,opacity .5s;z-index:calc(10 - var(--k));transform:rotate(calc(var(--k) * -2.2deg)) translate(calc(var(--k) * 7px),calc(var(--k) * -5px))}
.bz-mazo figure[style*="--k:3"],.bz-mazo figure[style*="--k: 3"]{opacity:.9}
.bz-mazo img{width:100%;height:100%;object-fit:cover}
.bz-mazo figcaption{position:absolute;left:0;right:0;top:0;padding:14px 18px 40px;background:linear-gradient(rgba(0,0,0,.55),transparent);color:#FFFFFF;font:600 clamp(17px,1.4vw,20px)/1.25 'Open Sans',sans-serif;pointer-events:none}
.bz-mz-a{position:absolute;inset:0}
.bz-mz-bots{display:flex;gap:10px}
.bz-redondo{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;border:0;background:var(--bz-caqui);color:#FFFFFF;cursor:pointer;transition:background-color .2s}
.bz-redondo:hover{background:var(--bz-tinta)}
.bz-redondo[data-dir="-1"] svg{transform:rotate(180deg)}
.bz-rejilla{display:flex;flex-wrap:wrap;gap:14px;margin-top:clamp(50px,5vw,80px)}
.bz-rejilla figure{flex:1 1 calc(25% - 14px);min-width:0}.bz-rejilla.c1 figure{flex-basis:100%}.bz-rejilla.c2 figure{flex-basis:calc(50% - 14px)}.bz-rejilla.c3 figure{flex-basis:calc(33.33% - 14px)}
body.l-balanza .bz-rejilla figure{margin:0;border-radius:8px;overflow:hidden}
.bz-rejilla a{position:relative;display:block}
.bz-rejilla img{width:100%;height:clamp(170px,19vw,280px);object-fit:cover;transition:transform .6s}
.bz-rejilla a:hover img{transform:scale(1.03)}
.bz-rejilla figcaption{position:absolute;left:12px;bottom:12px;background:var(--bz-crema);color:#141E20;border-radius:40px;padding:5px 14px;font:600 13px/1.3 'Open Sans',sans-serif;max-width:calc(100% - 24px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* banda foto + caqui */
.bz-banda{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);background:var(--bz-caqui);color:#141E20}
body.l-balanza .bz-banda figure{margin:0;min-height:clamp(380px,44vw,640px)}
.bz-banda img{width:100%;height:100%;object-fit:cover}
.bz-banda-txt{padding:clamp(36px,4vw,70px) clamp(16px,2.8vw,40px);display:flex;flex-direction:column;justify-content:center;max-width:720px}
.bz-banda.sin-foto{grid-template-columns:minmax(0,1fr)}
.bz-banda.sin-foto .bz-banda-txt{margin:0 auto;text-align:center;align-items:center}
body.l-balanza .bz-banda h2{font-size:clamp(30px,2.5vw,36px);margin:0 0 22px}
.bz-banda .bz-p{font-size:15px;color:#22292B;max-width:40em;margin-bottom:24px}
/* opiniones */
.bz-res{padding:clamp(70px,7vw,120px) 0 clamp(50px,5vw,80px)}
.bz-carrusel{position:relative}
.bz-pista{display:grid;grid-auto-flow:column;grid-auto-columns:calc((100% - 48px) / 4);gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;padding:4px 2px 10px}
.bz-pista::-webkit-scrollbar{display:none}
.bz-pista.n1{grid-auto-columns:minmax(0,520px);justify-content:center}.bz-pista.n2{grid-auto-columns:calc((100% - 16px) / 2)}.bz-pista.n3{grid-auto-columns:calc((100% - 32px) / 3)}
.bz-op{scroll-snap-align:start;display:flex;flex-direction:column;gap:14px;margin:0}
body.l-balanza .bz-op blockquote{flex:1 1 auto;margin:0;background:#FFFFFF;border:0;border-radius:8px;box-shadow:0 1px 3px rgba(20,30,32,.08);padding:20px 22px;color:#141E20}
.bz-est{display:block;color:#F4B400;font-size:17px;letter-spacing:2px;margin:0 0 12px}
body.l-balanza .bz-op blockquote p{font:400 15px/1.6 'Open Sans',sans-serif;margin:0}
.bz-quien{display:flex;align-items:center;gap:10px;padding:0 4px}
.bz-ini{display:grid;place-items:center;flex:0 0 auto;width:36px;height:36px;border-radius:50%;background:var(--bz-tinta);color:#FFFFFF;font:600 15px/1 'Open Sans',sans-serif}
.bz-quien b{display:block;font:600 14px/1.3 'Open Sans',sans-serif}
.bz-quien small{display:block;font:400 12px/1.3 'Open Sans',sans-serif;color:var(--bz-gris)}
.bz-cap img{width:100%;height:auto;border-radius:8px}
.bz-sig{position:absolute;right:-6px;top:40%}
/* zonas */
.bz-zonas{padding:clamp(40px,4vw,70px) 0 clamp(70px,7vw,110px)}
.bz-zn-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,5vw,80px);align-items:start}
body.l-balanza .bz-zonas h2{font-size:clamp(30px,2.5vw,36px);margin:0}
.bz-zonas ol{list-style:none;margin:0;padding:0}
.bz-zonas li{display:flex;align-items:baseline;gap:14px;padding:16px 0;border-bottom:1px solid #141E20}
.bz-zonas li span{font:400 14px/1 'Open Sans',sans-serif;color:#7A7F7C}
.bz-zonas li b{font:700 clamp(22px,2vw,28px)/1.2 'Open Sans',sans-serif}
/* preguntas */
body.l-balanza #faq{padding:clamp(60px,6vw,100px) 0 clamp(70px,7vw,110px)}
body.l-balanza #faq .wrap{max-width:1440px;padding:0 clamp(16px,2.8vw,40px)}
body.l-balanza #faq h2{text-align:center;font-size:clamp(30px,3vw,42px);margin:0 auto 40px;max-width:none}
body.l-balanza #faq details{border:1px solid #CFCBBF;border-radius:8px;background:transparent;padding:0;margin:0 0 12px;box-shadow:none}
body.l-balanza #faq details[open]{background:var(--bz-caqui);border-color:var(--bz-caqui)}
body.l-balanza #faq summary{display:flex;justify-content:space-between;align-items:center;gap:16px;font:700 15px/1.4 'Open Sans',sans-serif;color:#141E20;padding:14px 18px;cursor:pointer;list-style:none}
body.l-balanza #faq details[open] summary{color:#FFFFFF}
body.l-balanza #faq summary::-webkit-details-marker{display:none}
body.l-balanza #faq summary::after{content:"";flex:0 0 auto;width:8px;height:8px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg) translateY(-3px);transition:transform .25s}
body.l-balanza #faq details[open] summary::after{transform:rotate(-135deg) translateY(-2px)}
body.l-balanza #faq details p{font:400 14.5px/1.6 'Open Sans',sans-serif;color:#141E20;margin:0;padding:0 18px 18px}
/* equipo y video */
body.l-balanza .g-eq img{border-radius:8px}
body.l-balanza .video{border-radius:10px}
/* pie */
.bz-contacto{background:var(--bz-tinta);color:#FFFFFF;padding:clamp(60px,6vw,100px) 0 30px;margin-top:clamp(20px,3vw,40px)}
.bz-enorme{margin:0 0 clamp(30px,3vw,50px);display:flex;flex-direction:column;gap:.15em;font:400 min(150px,calc((min(100vw,1440px) - 2 * clamp(16px,2.8vw,40px)) / (var(--n) * 0.82)))/1 'Open Sans',sans-serif;color:#FFFFFF}
.bz-renglon{display:flex;justify-content:space-between;align-items:baseline}
.bz-renglon i{flex:0 0 .35em}
body.l-balanza .bz-frase{text-align:center;font-size:clamp(24px,2.2vw,32px);margin:0 0 24px;color:#FFFFFF}
.bz-cols{display:grid;grid-template-columns:minmax(0,1.6fr) repeat(3,minmax(0,1fr));gap:30px;margin-top:clamp(50px,5vw,80px);padding-bottom:30px}
body.l-balanza .bz-cols h3{font-size:17px;font-weight:600;margin:0 0 14px;color:#FFFFFF}
.bz-cols p{font:300 13.5px/1.6 'Open Sans',sans-serif;margin:0;max-width:30em}
.bz-cols ul{list-style:none;margin:0;padding:0}
.bz-cols li{font:300 13.5px/1.5 'Open Sans',sans-serif;margin:0 0 10px;color:#D5D8D6;overflow-wrap:anywhere}
.bz-cols a{color:#D5D8D6;text-decoration:none}
.bz-cols a:hover{color:#FFFFFF;text-decoration:underline}
body.l-balanza .bz-pie{margin:0;border:0;background:var(--bz-tinta);color:#B9BDBB;padding:0 0 90px;text-align:left}
.bz-pie .bz-in>p{margin:0;padding-top:22px;border-top:1px solid rgba(255,255,255,.25);font:400 12px/1.5 'Open Sans',sans-serif}
body.l-balanza .bz-pie a:not(.pie-logo){background:none;border:0;padding:0;min-height:0;margin:0;color:inherit;text-decoration:underline}
body.l-balanza .wa{background:var(--bz-tinta)}
@media (prefers-reduced-motion:reduce){.bz-pil,.bz-pil .bz-fl,.bz-mazo figure,.bz-rejilla img,.bz-menu summary span,body.l-balanza .bz-pr-fija figure,body.l-balanza #faq summary::after{transition:none}}
@media (max-width:1100px){
  body.l-balanza .bz-barra .bz-nav{display:none}
  body.l-balanza .bz-menu{display:block;margin-left:0}
  .bz-barra-b{margin-left:auto}
  .bz-tjs-c,.bz-tjs-c.t3{grid-template-columns:repeat(2,minmax(0,1fr))}
  .bz-pista,.bz-pista.n3{grid-auto-columns:calc((100% - 16px) / 2)}
  .bz-cols{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:860px){
  .bz-tinta-tj,.bz-pr-g,.bz-tr-g,.bz-zn-g,.bz-banda{grid-template-columns:minmax(0,1fr)}
  .bz-pr-fija{position:relative;top:auto;height:auto;aspect-ratio:4/3;max-width:none}
  .bz-paso{min-height:0}
  .bz-hero-tjs{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}
  .bz-cf,.bz-cf.n3:not(.con-foto),.bz-cf.n2.con-foto{grid-template-columns:repeat(2,minmax(0,1fr))}
  .bz-cf.n3.con-foto .bz-cf-foto{grid-column:auto}
  .bz-cf.n2.con-foto .bz-cf-foto{grid-column:1/-1}
  .bz-rejilla.c4 figure{flex-basis:calc(50% - 14px)}
  body.l-balanza .bz-banda figure{min-height:0;aspect-ratio:4/3}
}
@media (max-width:620px){
  .bz-barra-b{display:none}
  .bz-menu{margin-left:auto!important}
  .bz-hero-tjs,.bz-hero-tjs.n1{grid-template-columns:minmax(0,1fr)}
  /* En celular la foto va arriba y entera: con las tarjetas encima tapaban la cara de quien salía (28-dic-2026, George Márquez Salón). */
  body.l-balanza .bz-hero .bz-hero-foto{position:relative;height:74vw}
  body.l-balanza .bz-hero .bz-hero-foto::after{background:linear-gradient(180deg,rgba(8,12,13,.1) 60%,var(--bz-tinta) 100%)}
  body.l-balanza .bz-hero:not(.sin-foto) .bz-in{min-height:0;padding-top:22px}
  .bz-tjs-g,.bz-tjs-c,.bz-tjs-c.n2,.bz-tjs-c.n3,.bz-tjs-c.t3{grid-template-columns:minmax(0,1fr)}
  .bz-tjs-c li{min-height:0}
  .bz-tj-pie,.bz-tjs-c .bz-tj-pie{justify-content:flex-start}
  .bz-cf,.bz-cf.n3:not(.con-foto),.bz-cf.n2.con-foto{grid-template-columns:minmax(0,1fr)}
  .bz-cf.n3.con-foto .bz-cf-foto{grid-column:auto}
  .bz-rejilla.c3 figure,.bz-rejilla.c4 figure{flex-basis:calc(50% - 14px)}
  .bz-pista,.bz-pista.n2,.bz-pista.n3{grid-auto-columns:86%}
  .bz-sig{position:static;margin:16px auto 0}
  .bz-cols{grid-template-columns:minmax(0,1fr)}
  .bz-ancha img{aspect-ratio:4/3}
}
`;
