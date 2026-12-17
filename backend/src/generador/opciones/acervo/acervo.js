// Opción CI "Acervo" (17-dic-2026). Única referencia: www.nordiskamuseet.se/en (museo; medida el 17-dic-2026 a 1440 px).
//
// Estructura de la referencia:
// 1. Barra con el logo AL CENTRO: a la izquierda un botón ("Tickets") y "Abierto hoy 10–17"; a la derecha un botón de
//    menú que abre las ligas también en computadora (menú oculto).
// 2. Portada de color profundo (guinda) con un titular enorme en dos renglones y sin foto.
// 3. Cinta de color que corre de lado con la palabra de bienvenida ("welcome –").
// 4. Dos tarjetas de datos grandes: horario y precios.
// 5. Mosaico desigual de exposiciones (una grande y varias chicas), cada una con su foto y su nombre encima.
// 6. Una foto a todo el ancho con texto encima ("Próximamente").
// 7. Tres tarjetas de "Tu visita"; cierre de color con los datos y el mapa.
// Letra: Fraunces (titular y títulos) y Work Sans (texto). Sin librerías: el menú es un <details> y la cinta es CSS.
import { esc, pasoHTML } from '../../kit/utiles.js';
import { mapaHTML, horasR, iniciales } from '../../kit/datos_restaurante.js';
import { enlacesRedes } from '../../iconos_redes.js';

export const PAR_CI = { titulos: 'Fraunces', cuerpo: 'Work Sans', ui: 'Work Sans', estilo: 'moderno' };
export const URL_FUENTES_CI = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600&family=Work+Sans:wght@400;500;600&display=swap';

/** Barra: botón y horario de hoy a la izquierda, logo al centro, menú a la derecha (también en computadora). */
export function barraAcervo({ logo, navs = [], wa, cta, hoy }) {
  const ligas = [['inicio', 'Inicio'], ...navs].map(([id, n]) => `<a href="#${esc(id)}">${esc(n)}</a>`).join('');
  return `<header class="barra ac-barra"><div class="ac-barra-in"><div class="ac-izq"><a class="ac-boton"${wa}>${esc(cta)}</a>${hoy ? `<span class="ac-hoy">${esc(hoy)}</span>` : ''}</div><a class="ac-logo" href="#inicio">${logo}</a><details class="ac-menu"><summary><span>Menú</span><i aria-hidden="true"></i></summary><nav class="ac-nav">${ligas}</nav></details></div></header>`;
}

/** Nombre del negocio como logo de texto (si no hay logo). */
export const logoTextoAcervo = (nombre) => `<span class="ac-marca">${esc(nombre)}</span>`;

/** Titular en dos renglones: corta en la palabra más cercana a la mitad. */
export function dosRenglones(t) {
  const p = String(t || '').trim().split(/\s+/);
  if (p.length < 3) return [p.join(' ')];
  const total = p.join(' ').length;
  let mejor = 1, dif = Infinity;
  for (let k = 1; k < p.length; k++) { const d = Math.abs(p.slice(0, k).join(' ').length - total / 2); if (d < dif) { dif = d; mejor = k; } }
  return [p.slice(0, mejor).join(' '), p.slice(mejor).join(' ')];
}

/** Portada de color sin foto con titular enorme y, debajo, la cinta de bienvenida que corre de lado. */
export function portadaAcervo({ kicker, titular, subtitulo, cinta }) {
  const r = dosRenglones(titular).map((x) => `<span>${esc(x)}</span>`).join('');
  const palabra = esc(cinta || 'Bienvenidos');
  const tramo = Array.from({ length: 8 }, () => `<span>${palabra} <b>—</b></span>`).join('');
  return `<section class="ac-hero" id="inicio"><div class="ac-hero-in">${kicker ? `<p class="ac-kicker">${esc(kicker)}</p>` : ''}<h1>${r}</h1>${subtitulo ? `<p class="ac-sub">${esc(subtitulo)}</p>` : ''}</div></section><div class="ac-cinta" aria-hidden="true"><div class="ac-cinta-in">${tramo}${tramo}</div></div>`;
}

/** Precio más bajo de los cursos, como lo escribió el cliente ("$1,200 al mes"). */
export function desde(items = []) {
  const n = (x) => Number((String(x.precio || '').replace(/,/g, '').match(/\d+(?:\.\d+)?/) || [])[0] || 0);
  const con = items.filter((x) => n(x) > 0).sort((a, b) => n(a) - n(b));
  return con[0]?.precio || '';
}

/** Tarjetas grandes de datos: horario, desde cuánto y cifras. */
export function datosAcervo({ horario, precio, cifras = [] }) {
  const t = [];
  const horas = horasR(horario);
  if (horas.length) t.push(`<div class="ac-dato"><h2>Horario</h2><ul>${horas.map((h) => `<li>${esc(h)}</li>`).join('')}</ul></div>`);
  if (precio) t.push(`<div class="ac-dato"><h2>Costos</h2><p class="ac-grande">Desde ${esc(precio)}</p><p>Pregunta por becas y descuentos.</p></div>`);
  if (cifras.length) t.push(`<div class="ac-dato"><h2>En cifras</h2><ul class="ac-cifras">${cifras.slice(0, 3).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`);
  if (!t.length) return '';
  return `<section class="ac-datos n${t.length}" id="horario"><div class="wrap ac-datos-g">${t.join('')}</div></section>`;
}

/** Acomodo del mosaico: la primera grande; luego filas de tres; si sobra una va a lo ancho y si sobran dos, una ancha y una chica. */
export function acomodo(n) {
  if (n <= 0) return [];
  if (n === 1) return ['ancha3'];
  if (n === 2) return ['grande', 'alta'];
  const r = ['grande', 'chica', 'chica'];
  const resto = n - 3, filas = Math.floor(resto / 3), sobra = resto % 3;
  for (let k = 0; k < filas * 3; k++) r.push('chica');
  if (sobra === 1) r.push('ancha3');
  if (sobra === 2) r.push('ancha2', 'chica');
  return r;
}

/** Mosaico desigual de cursos: foto (si hay) con el nombre, el grupo y el precio encima; sin foto, bloque de color. */
export function cursosAcervo({ titulo, intro, cursos, fotos = [], img, waFoto, precios }) {
  if (!cursos.length) return '';
  const ac = acomodo(cursos.length);
  const tile = (o, k) => {
    const f = fotos[k];
    return `<a class="ac-tile ${ac[k]}${f ? ' con-foto' : ' tono' + (k % 3)}"${waFoto({ nombre: o.nombre })}>${f ? img(f) : `<span class="ac-mono" aria-hidden="true">${esc(iniciales(o.nombre))}</span>`}<span class="ac-tile-txt">${o.grupo && o.grupo !== o.nombre ? `<span class="ac-chip">${esc(o.grupo)}</span>` : ''}<b>${esc(o.nombre)}</b>${o.detalle ? `<span>${esc(o.detalle)}</span>` : ''}${precios && o.precio ? `<em>${esc(o.precio)}</em>` : ''}</span></a>`;
  };
  return `<section class="ac-sec" id="servicios"><div class="wrap"><div class="ac-cab"><h2>${esc(titulo)}</h2>${intro ? `<p>${esc(intro)}</p>` : ''}</div><div class="ac-mosaico">${cursos.map(tile).join('')}</div></div></section>`;
}

/** Foto a todo el ancho con texto encima (el "próximamente" del modelo). */
export function destacadoAcervo({ titulo, texto, foto, img, wa, cta }) {
  if (!foto) return '';
  return `<section class="ac-destacado" id="trabajo"><div class="ac-dest-foto">${img(foto, { sizes: ' sizes="100vw"' })}</div><div class="ac-dest-txt"><p class="ac-kicker">Así son las clases</p><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}<a class="ac-boton claro"${wa}>${esc(cta)}</a></div></section>`;
}

/** Quién enseña: texto largo centrado con el retrato redondo arriba. */
export function sobreAcervo({ titulo, texto, retrato, img }) {
  const ps = String(texto || '').split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);
  if (!ps.length && !retrato) return '';
  return `<section class="ac-sec ac-sobre" id="sobre"><div class="wrap ac-sobre-in">${retrato ? `<figure class="ac-retrato">${img(retrato)}</figure>` : ''}<h2>${esc(titulo)}</h2>${ps.map((p) => `<p>${esc(p)}</p>`).join('')}</div></section>`;
}

/** Tres tarjetas con los pasos para inscribirse. */
export function pasosAcervo({ titulo, pasos = [] }) {
  const ps = pasos.filter(Boolean).slice(0, 6);
  if (!ps.length) return '';
  return `<section class="ac-sec" id="proceso"><div class="wrap"><div class="ac-cab"><h2>${esc(titulo)}</h2></div><ol class="ac-pasos n${Math.min(3, ps.length)}">${ps.map((x) => `<li>${pasoHTML(x)}</li>`).join('')}</ol></div></section>`;
}

/** Una opinión grande sobre la banda de color y las demás chicas debajo; capturas al final. */
export function opinionesAcervo({ titulo, testimonios = [], capturas = [], img }) {
  if (!testimonios.length && !capturas.length) return '';
  const [a, ...otras] = testimonios;
  const caps = capturas.map((x) => `<figure class="ac-cap">${img(x)}</figure>`).join('');
  return `<section class="ac-opiniones" id="resenas"><div class="wrap"><p class="ac-kicker">${esc(titulo)}</p>${a ? `<blockquote class="ac-gran"><p>“${esc(a.texto)}”</p><cite>${esc(a.nombre || '')}</cite></blockquote>` : ''}${otras.length ? `<ul class="ac-mas">${otras.slice(0, 3).map((x) => `<li>“${esc(x.texto)}” <b>${esc(x.nombre || '')}</b></li>`).join('')}</ul>` : ''}${caps ? `<div class="ac-caps">${caps}</div>` : ''}</div></section>`;
}

/** Cierre: mapa y datos sobre el color profundo. */
export function contactoAcervo({ titulo, nombre, dir, horario, tel, wa, email, redes = [], cta }) {
  const mapa = mapaHTML({ nombre, direccion: dir });
  const rs = enlacesRedes(redes);
  const horas = horasR(horario);
  const datos = [
    dir ? `<p><b>Dirección</b>${esc(dir)}</p>` : '',
    horas.length ? `<p><b>Horario</b>${horas.map(esc).join('<br>')}</p>` : '',
    tel ? `<p><b>WhatsApp</b><a${wa}>${esc(tel)}</a></p>` : '',
    email ? `<p><b>Correo</b><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : '',
    rs ? `<p><b>Redes</b><span class="rs">${rs}</span></p>` : '',
  ].join('');
  return `<section class="ac-contacto${mapa ? '' : ' sin-mapa'}" id="contacto"><div class="wrap"><h2>${esc(titulo)}</h2><div class="ac-contacto-g"><div class="ac-cdatos">${datos}<a class="ac-boton claro"${wa}>${esc(cta)}</a></div>${mapa}</div></div></section>`;
}

/** Cambia la barra general por la del modelo. */
export function retocarAcervo(html, o) {
  // Ligas del menú en el orden en que salen las secciones en la página.
  const navs = (o.navs || []).filter(([id]) => html.includes(`id="${id}"`)).sort(([a], [b]) => html.indexOf(`id="${a}"`) - html.indexOf(`id="${b}"`));
  return html.replace(/<header class="barra">[\s\S]*?<\/header>/, barraAcervo({ ...o, navs }));
}

export const JS_ACERVO = `<script>(()=>{const m=document.querySelector('.ac-menu');if(!m)return;m.querySelectorAll('nav a').forEach(a=>a.addEventListener('click',()=>m.open=false));document.addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});})();</script>`;

export const CSS_ACERVO = `
body.l-acervo{--ac-papel:#FBF7F2;--ac-tinta:var(--fg);--ac-gris:color-mix(in srgb,var(--fg) 70%,#FFFFFF);--ac-linea:color-mix(in srgb,var(--fg) 16%,#FFFFFF);background:var(--ac-papel);color:var(--ac-tinta);font-size:16px}
body.l-acervo h1,body.l-acervo h2,body.l-acervo h3{font-family:var(--ft);font-weight:400;letter-spacing:-.02em}
body.l-acervo h2{font-size:clamp(30px,4.6vw,54px);line-height:1.05;margin-bottom:0}
.ac-kicker{font-size:14px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;margin-bottom:18px}
.ac-boton{display:inline-flex;align-items:center;min-height:44px;padding:10px 20px;border-radius:999px;background:var(--p);color:var(--on);font-weight:600;font-size:15px;text-decoration:none;white-space:nowrap}
.ac-boton:hover{background:color-mix(in srgb,var(--p) 85%,#000)}
.ac-boton.claro{background:#FFFFFF;color:var(--banda)}.ac-boton.claro:hover{background:var(--ac-papel)}
/* barra: logo al centro, menú oculto también en computadora */
body.l-acervo .ac-barra{position:sticky;top:0;z-index:40;background:var(--banda);color:#FFFFFF;border:0;backdrop-filter:none}
.ac-barra-in{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:16px;height:78px;padding:0 clamp(14px,3vw,36px)}
.ac-izq{display:flex;align-items:center;gap:18px;min-width:0}
.ac-hoy{font-size:15px;opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ac-logo{justify-self:center;display:flex;align-items:center;text-decoration:none;color:#FFFFFF}
.ac-logo img,.ac-logo .logo{max-height:52px;width:auto}
.ac-marca{font-family:var(--ft);font-size:clamp(20px,2.4vw,28px);letter-spacing:-.01em;text-align:center}
.ac-menu{justify-self:end}
.ac-menu summary{list-style:none;display:flex;align-items:center;gap:12px;cursor:pointer;font-weight:600;font-size:15px;min-height:44px;font-family:var(--fc);color:#FFFFFF}
.ac-menu summary::-webkit-details-marker{display:none}
.ac-menu summary i{position:relative;width:26px;height:2px;background:currentColor;box-shadow:0 -8px 0 currentColor,0 8px 0 currentColor}
.ac-menu[open] summary i{box-shadow:none;transform:rotate(45deg)}.ac-menu[open] summary i::after{content:"";position:absolute;inset:0;background:currentColor;transform:rotate(90deg)}
.ac-nav{position:fixed;top:78px;right:0;bottom:0;width:min(420px,100vw);background:var(--banda);padding:30px clamp(20px,3vw,40px);display:flex;flex-direction:column;gap:4px;box-shadow:-20px 0 40px rgba(0,0,0,.25);overflow:auto}
.ac-nav a{font-family:var(--ft);font-size:30px;color:#FFFFFF;text-decoration:none;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.22)}.ac-nav a:hover{color:color-mix(in srgb,var(--acc) 55%,#FFFFFF)}
@media (max-width:760px){.ac-barra-in{height:66px;grid-template-columns:auto 1fr auto}.ac-hoy{display:none}.ac-izq .ac-boton{padding:8px 14px;font-size:14px}.ac-logo{justify-self:center}.ac-logo img,.ac-logo .logo{max-height:40px;max-width:40vw}.ac-marca{font-size:18px}.ac-menu summary span{display:none}.ac-nav{top:66px}}
/* portada de color sin foto */
.ac-hero{background:var(--banda);color:#FFFFFF;padding:clamp(70px,12vw,170px) clamp(20px,5vw,72px) clamp(56px,8vw,110px)}
.ac-hero-in{max-width:1400px;margin:0 auto}
.ac-hero h1{color:#FFFFFF;font-size:clamp(46px,10vw,150px);line-height:.95}
.ac-hero h1 span{display:block}.ac-hero h1 span+span{padding-left:clamp(0px,8vw,140px);color:color-mix(in srgb,var(--acc) 55%,#FFFFFF)}
.ac-sub{margin-top:clamp(24px,3vw,40px);max-width:46ch;font-size:clamp(17px,1.6vw,21px);line-height:1.5;opacity:.92}
/* cinta */
.ac-cinta{background:var(--acc);color:var(--on-acc);overflow:hidden;padding:16px 0}
.ac-cinta-in{display:flex;width:max-content;animation:ac-corre 38s linear infinite}
.ac-cinta span{font-family:var(--ft);font-size:clamp(26px,3.4vw,44px);white-space:nowrap;padding-right:.5em}.ac-cinta b{font-weight:400}
@keyframes ac-corre{to{transform:translateX(-50%)}}
@media (prefers-reduced-motion:reduce){.ac-cinta-in{animation:none}}
/* datos grandes */
.ac-datos{padding:clamp(48px,7vw,90px) 0 0}
.ac-datos-g{display:grid;gap:18px}
.ac-dato{background:#FFFFFF;border:1px solid var(--ac-linea);border-radius:18px;padding:clamp(24px,3vw,40px)}
.ac-dato h2{font-size:clamp(28px,3vw,40px);margin-bottom:18px}
.ac-dato ul{list-style:none}.ac-dato li{font-size:18px;padding:10px 0;border-top:1px solid var(--ac-linea)}.ac-dato li:first-child{border-top:0}
.ac-grande{font-family:var(--ft);font-size:clamp(30px,3.6vw,46px);line-height:1.1;color:var(--p)}
.ac-dato p+p{margin-top:12px;font-size:16px;color:var(--ac-gris)}
.ac-cifras li{font-family:var(--ft);font-size:26px}
@media (min-width:900px){.ac-datos.n2 .ac-datos-g{grid-template-columns:1fr 1fr}.ac-datos.n3 .ac-datos-g{grid-template-columns:repeat(3,1fr)}}
/* secciones */
.ac-sec{padding:clamp(64px,9vw,120px) 0 0}
.ac-cab{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px 40px;margin-bottom:clamp(26px,3vw,40px)}
.ac-cab p{max-width:46ch;font-size:17px;color:var(--ac-gris)}
/* mosaico desigual */
.ac-mosaico{display:grid;gap:14px;grid-template-columns:1fr}
.ac-tile{position:relative;display:flex;align-items:flex-end;min-height:260px;border-radius:18px;overflow:hidden;text-decoration:none;color:#FFFFFF;background:var(--banda)}
.ac-tile img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .5s ease}
.ac-tile.con-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.72),rgba(0,0,0,.05) 60%)}
.ac-tile:hover img{transform:scale(1.04)}
.ac-tile.tono1{background:var(--p);color:var(--on)}.ac-tile.tono2{background:color-mix(in srgb,var(--banda) 70%,var(--acc))}
.ac-mono{position:absolute;right:22px;top:14px;font-family:var(--ft);font-size:clamp(70px,9vw,130px);line-height:1;opacity:.28}
.ac-tile-txt{position:relative;z-index:1;display:flex;flex-direction:column;gap:6px;padding:clamp(18px,2.4vw,30px)}
.ac-tile-txt b{font-family:var(--ft);font-weight:400;font-size:clamp(22px,2.4vw,32px);line-height:1.1}
.ac-tile.grande .ac-tile-txt b{font-size:clamp(28px,3.6vw,48px)}
.ac-tile-txt span{font-size:15px;opacity:.95;max-width:44ch}.ac-tile-txt em{font-style:normal;font-weight:600;font-size:16px}
.ac-chip{align-self:flex-start;font-size:14px!important;font-weight:600;padding:4px 12px;border-radius:999px;background:var(--acc);color:var(--on-acc)}
@media (min-width:900px){.ac-mosaico{grid-template-columns:repeat(3,1fr);grid-auto-rows:minmax(250px,auto)}.ac-tile.grande{grid-column:span 2;grid-row:span 2;min-height:520px}.ac-tile.alta{grid-row:span 2}.ac-tile.ancha3{grid-column:1/-1;min-height:340px}.ac-tile.ancha2{grid-column:span 2}}
/* foto a todo el ancho */
.ac-destacado{position:relative;margin-top:clamp(64px,9vw,120px);min-height:clamp(420px,70vh,720px);display:flex;align-items:flex-end;color:#FFFFFF}
.ac-dest-foto{position:absolute;inset:0}.ac-dest-foto img{width:100%;height:100%;object-fit:cover}
.ac-dest-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(to right,rgba(0,0,0,.66),rgba(0,0,0,.08) 70%)}
.ac-dest-txt{position:relative;max-width:640px;padding:clamp(28px,5vw,72px)}
.ac-dest-txt h2{color:#FFFFFF}.ac-dest-txt p:not(.ac-kicker){margin:18px 0 24px;font-size:18px;line-height:1.55}
/* quién enseña */
.ac-sobre-in{max-width:820px;text-align:center}
.ac-retrato{width:150px;height:150px;border-radius:50%;overflow:hidden;margin:0 auto 26px}.ac-retrato img{width:100%;height:100%;object-fit:cover}
.ac-sobre p{font-family:var(--ft);font-size:clamp(20px,2.2vw,28px);line-height:1.45;margin-top:24px}
/* pasos en tarjetas */
.ac-pasos{list-style:none;counter-reset:ap;display:grid;gap:16px}
.ac-pasos li{counter-increment:ap;background:#FFFFFF;border:1px solid var(--ac-linea);border-radius:18px;padding:30px 28px;font-size:16px;line-height:1.6}
.ac-pasos li::before{content:"0" counter(ap);display:block;font-family:var(--ft);font-size:44px;color:var(--p);margin-bottom:16px}
.ac-pasos .paso-t{display:block;font-family:var(--ft);font-weight:400;font-size:24px;margin-bottom:8px}.ac-pasos .paso-d{display:block;color:var(--ac-gris)}
@media (min-width:900px){.ac-pasos.n3{grid-template-columns:repeat(3,1fr)}.ac-pasos.n2{grid-template-columns:repeat(2,1fr)}}
/* opinión grande */
.ac-opiniones{margin-top:clamp(64px,9vw,120px);background:var(--acc);color:var(--on-acc);padding:clamp(56px,8vw,110px) 0}
.ac-gran{margin:0;max-width:1000px}.ac-gran p{font-family:var(--ft);font-size:clamp(30px,4.4vw,58px);line-height:1.12}
.ac-gran cite{display:block;margin-top:22px;font-style:normal;font-weight:600;font-size:17px}
.ac-mas{list-style:none;display:grid;gap:14px;margin-top:40px;border-top:1px solid currentColor;padding-top:26px}
.ac-mas li{font-size:17px;line-height:1.55}.ac-mas b{display:block;margin-top:4px;font-size:15px}
@media (min-width:900px){.ac-mas{grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:32px}}
.ac-caps{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));margin-top:30px;align-items:start}.ac-cap{margin:0}.ac-cap img{width:100%;border-radius:12px}
/* preguntas, galería y video */
body.l-acervo #faq,body.l-acervo #galeria,body.l-acervo #video,body.l-acervo #equipo{padding-top:clamp(64px,9vw,120px)}
body.l-acervo #faq .faq-l{max-width:920px}
body.l-acervo details{border-bottom:1px solid var(--ac-linea);padding:22px 0}
body.l-acervo summary{font-family:var(--ft);font-size:22px;display:flex;justify-content:space-between;gap:16px}
body.l-acervo summary::after{content:"+";color:var(--p)}body.l-acervo details[open] summary::after{content:"–"}
body.l-acervo details p{font-size:16px;color:var(--ac-gris)}
body.l-acervo #faq h2,body.l-acervo #galeria h2{margin-bottom:28px}
body.l-acervo .galeria img{border-radius:14px}
/* cierre */
.ac-contacto{margin-top:clamp(64px,9vw,120px);background:var(--banda);color:#FFFFFF;padding:clamp(56px,8vw,100px) 0}
.ac-contacto h2{color:#FFFFFF;margin-bottom:32px}
.ac-contacto-g{display:grid;gap:28px}
.ac-cdatos{display:grid;gap:18px;align-content:start}
.ac-cdatos p{display:flex;flex-direction:column;gap:4px;font-size:16px;line-height:1.55}
.ac-cdatos b{font-family:var(--ft);font-weight:400;font-size:22px}
.ac-cdatos a{color:#FFFFFF;text-underline-offset:4px}.ac-cdatos .ac-boton{justify-self:start;margin-top:6px}
.ac-contacto .mapa{border-radius:18px;overflow:hidden}.ac-contacto .mapa iframe{width:100%;height:100%;min-height:360px;border:0;display:block}
body.l-acervo .rs{flex-wrap:nowrap}body.l-acervo .ac-contacto .rs a.red{background:#FFFFFF;color:var(--banda)}
@media (min-width:900px){.ac-contacto-g{grid-template-columns:1fr 1.4fr}.ac-contacto.sin-mapa .ac-contacto-g{grid-template-columns:1fr}}
body.l-acervo footer{margin-top:0;background:var(--banda);color:rgba(255,255,255,.85);border-top:1px solid rgba(255,255,255,.18)}
`;
