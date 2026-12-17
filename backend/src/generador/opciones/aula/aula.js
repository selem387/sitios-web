// Opción CH "Aula" (17-dic-2026). Única referencia: hsph.harvard.edu (escuela; medida el 17-dic-2026 a 1440 y 390 px).
//
// Estructura de la referencia:
// 1. Franja delgada de color crema arriba de todo con datos rápidos; barra blanca con logo, pocas ligas y un cuadro
//    de color a la derecha (en la referencia, el menú; aquí, el botón de inscripción).
// 2. Portada: foto grande a todo el ancho y, encima de su borde inferior, una tarjeta blanca con el titular, el texto
//    y ligas rápidas con flecha (tarjeta flotante sobre la foto).
// 3. Pestañas (Discover / Learn / Engage): aquí, una pestaña por grupo de cursos (o por curso si hay un solo grupo).
// 4. Tarjetas de personas de la comunidad: aquí, las opiniones de alumnos en tarjetas con sus iniciales.
// 5. Título con tres columnas de texto (h3 + párrafo): historia, lo que distingue y cifras.
// 6. Fila de fotos que se recorre de lado.
// 7. Cierre de color con tres botones; preguntas; mapa y datos.
// Letra: Libre Caslon Text (títulos) e IBM Plex Sans (texto). Sin librerías: las pestañas son radios con CSS.
import { esc, pasoHTML } from '../../kit/utiles.js';
import { mapaHTML, mapaLiga, iniciales, horasR } from '../../kit/datos_restaurante.js';
import { enlacesRedes } from '../../iconos_redes.js';

export const PAR_CH = { titulos: 'Libre Caslon Text', cuerpo: 'IBM Plex Sans', ui: 'IBM Plex Sans', estilo: 'elegante' };
export const URL_FUENTES_CH = 'https://fonts.googleapis.com/css2?family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&family=IBM+Plex+Sans:wght@400;500;600&display=swap';

const FLECHA = '<svg class="au-fl" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Franja de arriba: horario (primer renglón) y WhatsApp. */
export function franjaAula({ horario, wa, tel }) {
  const h = horasR(horario)[0] || '';
  if (!h && !tel) return '';
  return `<div class="au-util"><div class="wrap au-util-in">${h ? `<span>${esc(h)}</span>` : '<span></span>'}${tel ? `<a${wa}>WhatsApp ${esc(tel)}</a>` : ''}</div></div>`;
}

/** Portada: foto a todo el ancho con la tarjeta blanca encima de su borde de abajo. */
export function portadaAula({ kicker, titular, subtitulo, foto, img, rapidas = [] }) {
  const ligas = rapidas.filter((x) => x?.href && x.texto).map((x) => `<li><a href="${esc(x.href)}"${x.externa ? ' target="_blank" rel="noopener"' : ''}>${esc(x.texto)}${FLECHA}</a></li>`).join('');
  return `<section class="au-hero${foto ? '' : ' sin-foto'}" id="inicio">${foto ? `<div class="au-hero-foto">${img(foto, { eager: true, sizes: ' sizes="100vw"' })}</div>` : ''}<div class="wrap au-hero-in"><div class="au-tarjeta">${kicker ? `<p class="au-kicker">${esc(kicker)}</p>` : ''}<h1>${esc(titular)}</h1>${subtitulo ? `<p class="au-sub">${esc(subtitulo)}</p>` : ''}${ligas ? `<ul class="au-rapidas">${ligas}</ul>` : ''}</div></div></section>`;
}

/** Pestañas: una por grupo (2 o más grupos) o una por curso (un solo grupo). Máximo 6; sin JavaScript (radios). */
export function pestanasDe(grupos) {
  if (grupos.length >= 2) return grupos.slice(0, 6).map((g) => ({ nombre: g.nombre, cursos: g.opciones.map((o) => ({ ...o, nombre: o.nombre || g.nombre })) }));
  const g = grupos[0];
  if (!g) return [];
  return g.opciones.slice(0, 6).map((o) => ({ nombre: o.nombre || g.nombre, cursos: [{ ...o, nombre: o.nombre || g.nombre }] }));
}

export function cursosAula({ titulo, intro, grupos, fotos = [], img, wa, precios }) {
  const ps = pestanasDe(grupos);
  if (!ps.length) return '';
  const curso = (o, solo) => `<li class="au-curso${solo ? ' solo' : ''}"><div class="au-curso-cab"><${solo ? 'h3' : 'h4'}>${esc(o.nombre)}</${solo ? 'h3' : 'h4'}>${precios && o.precio ? `<em>${esc(o.precio)}</em>` : ''}</div>${o.detalle ? `<p>${esc(o.detalle)}</p>` : ''}</li>`;
  const panel = (p, k) => {
    const solo = p.cursos.length === 1 && p.cursos[0].nombre === p.nombre;
    const f = fotos[k];
    return `<div class="au-panel au-p${k + 1}${f ? ' con-foto' : ''}" role="tabpanel" aria-labelledby="au-l${k + 1}"><div class="au-panel-txt">${solo ? '' : `<h3>${esc(p.nombre)}</h3>`}<ul class="au-cursos">${p.cursos.map((o) => curso(o, solo)).join('')}</ul><a class="au-mas"${wa}>Pedir informes${FLECHA}</a></div>${f ? `<figure class="au-panel-foto">${img(f)}</figure>` : ''}</div>`;
  };
  const radios = ps.map((_, k) => `<input class="au-r" type="radio" name="au-tab" id="au-t${k + 1}"${k === 0 ? ' checked' : ''}>`).join('');
  const etiquetas = ps.length > 1 ? `<div class="au-tabs" role="tablist">${ps.map((p, k) => `<label for="au-t${k + 1}" id="au-l${k + 1}" role="tab">${esc(p.nombre)}</label>`).join('')}</div>` : '';
  return `<section class="au-sec au-cursos-sec" id="servicios"><div class="wrap"><h2>${esc(titulo)}</h2>${intro ? `<p class="au-intro">${esc(intro)}</p>` : ''}<div class="au-pestanas n${ps.length}">${radios}${etiquetas}<div class="au-paneles">${ps.map(panel).join('')}</div></div></div></section>`;
}

/** CSS que muestra el panel de la pestaña elegida (uno por pestaña posible). */
const CSS_TABS = Array.from({ length: 6 }, (_, k) => `#au-t${k + 1}:checked~.au-paneles .au-p${k + 1}{display:grid}#au-t${k + 1}:checked~.au-tabs label[for="au-t${k + 1}"]{background:var(--au-papel);color:var(--au-tinta);border-color:var(--au-linea);border-bottom-color:var(--au-papel)}#au-t${k + 1}:focus-visible~.au-tabs label[for="au-t${k + 1}"]{outline:3px solid var(--p);outline-offset:2px}`).join('');

/** Opiniones de alumnos en tarjetas con iniciales; las capturas de reseñas van abajo. */
export function alumnosAula({ titulo, testimonios, capturas = [], img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tarjetas = testimonios.slice(0, 6).map((x) => `<li class="au-alumno"><span class="au-ini" aria-hidden="true">${esc(iniciales(x.nombre))}</span><p>“${esc(x.texto)}”</p><b>${esc(x.nombre || '')}</b></li>`).join('');
  const caps = capturas.map((x) => `<figure class="au-cap">${img(x)}</figure>`).join('');
  return `<section class="au-sec au-alumnos-sec" id="resenas"><div class="wrap"><h2>${esc(titulo)}</h2>${tarjetas ? `<ul class="au-alumnos n${Math.min(3, testimonios.length)}">${tarjetas}</ul>` : ''}${caps ? `<div class="au-caps">${caps}</div>` : ''}</div></section>`;
}

/** Título con tres columnas de texto: historia (con el retrato de quien enseña), lo que distingue y cifras. */
export function columnasAula({ titulo, historia, distingue, cifras = [], retrato, img, nombre }) {
  const cols = [];
  if (historia) cols.push(`<div class="au-col">${retrato ? `<figure class="au-retrato">${img(retrato)}</figure>` : ''}<h3>Nuestra historia</h3><p>${esc(historia)}</p></div>`);
  if (distingue) cols.push(`<div class="au-col"><h3>Lo que nos distingue</h3><p>${esc(distingue)}</p></div>`);
  if (cifras.length) cols.push(`<div class="au-col"><h3>En números</h3><ul class="au-cifras">${cifras.slice(0, 4).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`);
  if (!cols.length && retrato) cols.push(`<div class="au-col"><figure class="au-retrato">${img(retrato)}</figure><h3>${esc(nombre)}</h3></div>`);
  if (!cols.length) return '';
  return `<section class="au-sec au-cols-sec" id="sobre"><div class="wrap"><h2>${esc(titulo)}</h2><div class="au-cols n${cols.length}">${cols.join('')}</div></div></section>`;
}

/** Fila de fotos que se recorre de lado (todas las que quedan). */
export function filaAula({ titulo, fotos, img }) {
  if (!fotos.length) return '';
  return `<section class="au-sec au-fila-sec" id="trabajo"><div class="wrap au-fila-cab"><h2>${esc(titulo)}</h2><div class="au-fila-nav"><button type="button" class="au-b" data-dir="-1" aria-label="Fotos anteriores">‹</button><button type="button" class="au-b" data-dir="1" aria-label="Fotos siguientes">›</button></div></div><div class="au-fila">${fotos.map((x) => `<figure>${img(x)}</figure>`).join('')}</div></section>`;
}

/** Cierre de color: cómo inscribirse (pasos) y tres botones. */
export function cierreAula({ titulo, pasos = [], wa, cta, botones = [] }) {
  const ps = pasos.filter(Boolean).slice(0, 4);
  const bs = [`<a class="au-btn au-btn-1"${wa}>${esc(cta)}</a>`, ...botones.filter((b) => b?.href).map((b) => `<a class="au-btn" href="${esc(b.href)}"${b.externa ? ' target="_blank" rel="noopener"' : ''}>${esc(b.texto)}</a>`)].join('');
  return `<section class="au-cierre" id="proceso"><div class="wrap"><h2>${esc(titulo)}</h2>${ps.length ? `<ol class="au-pasos">${ps.map((x) => `<li>${pasoHTML(x)}</li>`).join('')}</ol>` : ''}<div class="au-botones">${bs}</div></div></section>`;
}

/** Contacto: mapa y datos lado a lado. */
export function contactoAula({ titulo, nombre, dir, horario, tel, wa, email, redes = [] }) {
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
  return `<section class="au-sec au-contacto${mapa ? '' : ' sin-mapa'}" id="contacto"><div class="wrap"><h2>${esc(titulo)}</h2><div class="au-contacto-g">${mapa}<div class="au-datos">${datos}</div></div></div></section>`;
}

export const ligaMapa = (nombre, dir) => mapaLiga({ nombre, direccion: dir });

/** Retoques: cuadro de color a la derecha de la barra. */
export function retocarAula(html, { wa, cta }) {
  return html.replace(/(<header class="barra"><div class="wrap in">[\s\S]*?<\/nav>)/, `$1<a class="au-cuadro"${wa}>${esc(cta)}</a>`);
}

export const JS_AULA = `<script>(()=>{const f=document.querySelector('.au-fila');if(!f)return;document.querySelectorAll('.au-b').forEach(b=>b.addEventListener('click',()=>f.scrollBy({left:(+b.dataset.dir)*f.clientWidth*.8,behavior:'smooth'})));})();</script>`;

export const CSS_AULA = `
body.l-aula{--au-papel:#FFFFFF;--au-crema:#F4EFE6;--au-tinta:var(--fg);--au-gris:color-mix(in srgb,var(--fg) 72%,#FFFFFF);--au-linea:#DDD6CB;background:var(--au-papel);color:var(--au-tinta);font-size:16px}
body.l-aula h1,body.l-aula h2,body.l-aula h3{font-family:var(--ft);font-weight:400;letter-spacing:-.01em;color:var(--au-tinta)}
body.l-aula h2{font-size:clamp(30px,4.4vw,48px);line-height:1.1;margin-bottom:28px}
body.l-aula h3{font-size:22px;line-height:1.25}
.au-fl{width:18px;height:18px;flex:0 0 auto;color:var(--p)}
/* franja de arriba y barra */
.au-util{background:var(--au-crema);font-size:14px;color:var(--au-tinta);border-bottom:1px solid var(--au-linea)}
.au-util-in{display:flex;justify-content:space-between;align-items:center;gap:16px;min-height:38px}
.au-util a{font-weight:600;text-decoration:none}.au-util a:hover{text-decoration:underline}
body.l-aula .barra{background:#FFFFFF;backdrop-filter:none;border-bottom:1px solid var(--au-linea)}
body.l-aula .barra .in{height:76px;gap:28px;max-width:1240px;padding-right:0}
body.l-aula .barra nav{margin-left:auto;gap:28px;font-size:15px;font-weight:500}
body.l-aula .barra nav a:hover{color:var(--p)}
.au-cuadro{align-self:stretch;display:flex;align-items:center;padding:0 26px;background:var(--p);color:var(--on);font-weight:600;font-size:15px;text-decoration:none;white-space:nowrap}
.au-cuadro:hover{background:color-mix(in srgb,var(--p) 85%,#000)}
@media (max-width:760px){body.l-aula .barra .in{height:64px}.au-cuadro{padding:0 16px;font-size:14px}.au-util{font-size:14px}.au-util-in span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
/* portada: foto y tarjeta flotante */
.au-hero{position:relative;background:var(--au-crema)}
.au-hero-foto{height:clamp(320px,62vh,640px);overflow:hidden}.au-hero-foto img{width:100%;height:100%;object-fit:cover}
.au-hero-in{position:relative;max-width:1240px}
.au-tarjeta{position:relative;background:#FFFFFF;max-width:640px;margin-top:-180px;padding:clamp(26px,4vw,48px);box-shadow:0 18px 50px rgba(0,0,0,.14);border-top:6px solid var(--p)}
.au-hero.sin-foto{background:var(--p);padding:72px 0 0}.au-hero.sin-foto .au-tarjeta{margin-top:0}
.au-kicker{font-size:14px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--p);margin-bottom:14px}
.au-tarjeta h1{font-size:clamp(34px,5vw,58px);line-height:1.08}
.au-sub{margin-top:16px;font-size:18px;line-height:1.55;color:var(--au-gris)}
.au-rapidas{list-style:none;margin-top:24px;border-top:1px solid var(--au-linea)}
.au-rapidas a{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:14px 0;border-bottom:1px solid var(--au-linea);font-weight:600;font-size:16px;text-decoration:none}
.au-rapidas a:hover{color:var(--p)}
@media (max-width:760px){.au-hero-foto{height:300px}.au-tarjeta{margin-top:-70px;box-shadow:0 10px 30px rgba(0,0,0,.12)}.au-hero-in{padding:0 14px}}
/* secciones */
.au-sec{padding:clamp(64px,9vw,110px) 0 0}
.au-intro{max-width:62ch;margin:-12px 0 28px;font-size:17px;color:var(--au-gris)}
/* pestañas */
.au-r{position:absolute;opacity:0;pointer-events:none}
.au-tabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:thin;position:relative;z-index:1;margin-bottom:-1px}
.au-tabs label{flex:0 0 auto;padding:14px 22px;font-weight:600;font-size:16px;cursor:pointer;background:var(--au-crema);color:var(--au-gris);border:1px solid transparent;border-bottom:0}
.au-tabs label:hover{color:var(--au-tinta)}
.au-paneles{border:1px solid var(--au-linea);background:var(--au-papel)}
.au-pestanas.n1 .au-paneles{border-top:6px solid var(--p)}
.au-panel{display:none;gap:clamp(24px,4vw,56px);padding:clamp(24px,4vw,48px);align-items:center}
.au-panel h3{font-size:clamp(26px,3vw,34px);margin-bottom:18px}
.au-cursos{list-style:none}
.au-curso{padding:16px 0;border-top:1px solid var(--au-linea)}.au-curso:first-child{border-top:0;padding-top:0}
.au-curso-cab{display:flex;justify-content:space-between;align-items:baseline;gap:16px}
.au-curso h4{font-family:var(--fc);font-size:18px;font-weight:600}
.au-curso.solo h3{font-size:clamp(26px,3vw,34px)}
.au-curso em{font-style:normal;font-weight:600;color:var(--p);white-space:nowrap}
.au-curso p{margin-top:6px;color:var(--au-gris);font-size:16px;line-height:1.6}
.au-mas{display:inline-flex;align-items:center;gap:8px;margin-top:20px;font-weight:600;text-decoration:none;color:var(--au-tinta);border-bottom:2px solid var(--p);padding-bottom:4px}
.au-panel-foto{margin:0;overflow:hidden}.au-panel-foto img{width:100%;aspect-ratio:4/3;object-fit:cover}
@media (min-width:900px){.au-panel.con-foto{grid-template-columns:1fr 1fr}}
${CSS_TABS}
.au-pestanas:not(:has(.au-r:checked)) .au-p1{display:grid}
/* alumnos */
.au-alumnos{list-style:none;display:grid;gap:20px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
.au-alumno{background:var(--au-crema);padding:28px;display:flex;flex-direction:column;gap:16px}
.au-ini{width:64px;height:64px;border-radius:50%;background:var(--p);color:var(--on);display:grid;place-items:center;font-family:var(--ft);font-size:24px}
.au-alumno p{font-family:var(--ft);font-size:20px;line-height:1.4}
.au-alumno b{font-size:15px;color:var(--au-gris);margin-top:auto}
.au-caps{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));margin-top:22px;align-items:start}.au-cap{margin:0}.au-cap img{width:100%;border:1px solid var(--au-linea)}
@media (min-width:900px){.au-alumnos.n3{grid-template-columns:repeat(3,1fr)}.au-alumnos.n2{grid-template-columns:repeat(2,1fr)}}
/* columnas */
.au-cols{display:grid;gap:clamp(28px,4vw,56px);border-top:2px solid var(--au-tinta);padding-top:32px}
.au-col p{font-size:16px;line-height:1.7;color:var(--au-gris);margin-top:12px}
.au-retrato{width:120px;height:120px;border-radius:50%;overflow:hidden;margin:0 0 20px}.au-retrato img{width:100%;height:100%;object-fit:cover}
.au-cifras{list-style:none;margin-top:12px}.au-cifras li{font-family:var(--ft);font-size:24px;padding:10px 0;border-bottom:1px solid var(--au-linea)}
@media (min-width:900px){.au-cols.n3{grid-template-columns:repeat(3,1fr)}.au-cols.n2{grid-template-columns:repeat(2,1fr)}.au-cols.n1{max-width:760px}}
/* fila de fotos */
.au-fila-cab{display:flex;justify-content:space-between;align-items:flex-end;gap:16px}
.au-fila-nav{display:flex;gap:8px;margin-bottom:28px}
.au-b{width:48px;height:48px;border:1px solid var(--au-tinta);background:#FFFFFF;color:var(--au-tinta);font-size:26px;line-height:1;cursor:pointer}.au-b:hover{background:var(--au-tinta);color:#FFFFFF}
.au-fila{display:flex;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;padding:0 max(20px,calc((100vw - 1140px)/2 + 20px)) 12px;scrollbar-width:thin}
.au-fila figure{flex:0 0 auto;margin:0;scroll-snap-align:start}.au-fila img{height:clamp(260px,34vw,420px);width:auto;max-width:none;object-fit:cover}
@media (max-width:760px){.au-fila img{height:260px;max-width:82vw;width:82vw}}
/* cierre de color */
.au-cierre{background:var(--banda);color:#FFFFFF;margin-top:clamp(64px,9vw,110px);padding:clamp(56px,8vw,96px) 0;text-align:center}
.au-cierre h2{color:#FFFFFF}
.au-pasos{list-style:none;counter-reset:pa;display:grid;gap:18px;max-width:980px;margin:0 auto 34px;text-align:left}
.au-pasos li{counter-increment:pa;position:relative;padding-left:56px;font-size:16px;line-height:1.55}
.au-pasos li::before{content:counter(pa);position:absolute;left:0;top:-2px;width:40px;height:40px;border:2px solid #FFFFFF;display:grid;place-items:center;font-weight:600}
.au-pasos .paso-t{display:block;font-weight:600}.au-pasos .paso-d{display:block;opacity:.9}
@media (min-width:900px){.au-pasos{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}}
.au-botones{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
.au-btn{display:inline-flex;align-items:center;min-height:50px;padding:12px 26px;border:2px solid #FFFFFF;color:#FFFFFF;font-weight:600;text-decoration:none}
.au-btn:hover,.au-btn-1{background:#FFFFFF;color:var(--banda)}.au-btn-1:hover{background:transparent;color:#FFFFFF}
/* preguntas */
body.l-aula #faq{padding-top:clamp(64px,9vw,110px)}
body.l-aula #faq .faq-l{max-width:900px}
body.l-aula details{border-bottom:1px solid var(--au-linea);padding:20px 0}
body.l-aula summary{font-family:var(--fc);font-weight:600;font-size:18px;display:flex;justify-content:space-between;gap:16px}
body.l-aula summary::after{content:"+";color:var(--p);font-size:24px;line-height:1}body.l-aula details[open] summary::after{content:"–"}
body.l-aula details p{font-size:16px;color:var(--au-gris)}
/* contacto */
.au-contacto-g{display:grid;gap:28px}
.au-contacto .mapa iframe{width:100%;height:100%;min-height:340px;border:0;display:block}
.au-datos{display:grid;gap:18px;align-content:start}
.au-datos p{display:flex;flex-direction:column;gap:4px;font-size:16px;line-height:1.55}
.au-datos b{font-family:var(--ft);font-weight:400;font-size:20px}
.au-datos a{text-underline-offset:4px}
body.l-aula .rs{flex-wrap:nowrap}
@media (min-width:900px){.au-contacto-g{grid-template-columns:1.4fr 1fr}.au-contacto.sin-mapa .au-contacto-g{grid-template-columns:1fr}}
body.l-aula footer{margin-top:clamp(64px,9vw,110px);background:var(--au-crema);border-top:0;color:var(--au-tinta)}
`;
