// Opción AB "Obra" (7-dic-2026). Única referencia: www.tegra.nyc (One Page Love, servicios).
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px):
// 1. Fondo blanco, tinta casi negra (#1F1F1F) y un solo color fuerte, rojo naranja (#E43E1E), en logo, botones y bloques.
// 2. Portada: logo grande arriba a la izquierda y menú diminuto en mayúsculas a la derecha; abajo, a la izquierda, un
//    titular de tres renglones (grueso, apretado) con un texto chico y un botón cuadrado rojo en mayúsculas; a la derecha,
//    una foto grande en blanco y negro con dos esquinas cortadas. Debajo, una franja roja.
// 3. Bloque rojo con el titular en blanco y un párrafo grande justificado que se va "encendiendo" al bajar.
// 4. Servicios fijos en pantalla: título a la izquierda, la lista de servicios en letra delgada gris con el actual en
//    rojo, y a la derecha la foto que le corresponde; al bajar avanza al siguiente.
// 5. Banda negra con los proyectos en una tira horizontal de fotos con su dirección debajo.
// 6. Contacto sobre negro con botón rojo de WhatsApp; pie blanco con datos en mayúsculas diminutas y el nombre gigante
//    en rojo de lado a lado.
// Letra: Geist (titulares) e IBM Plex Sans (textos), las dos de la referencia.
//
// Técnica: CSS nativo (position: sticky; animation-timeline: view() para encender el párrafo, que sin soporte queda
// encendido) y un script corto que marca el servicio activo según el avance. Sin librerías. Con "reducir movimiento"
// no hay animación y la lista muestra todos los servicios con sus fotos.
import { esc } from '../../kit/utiles.js';

export const PAR_AB = { titulos: 'Geist', cuerpo: 'IBM Plex Sans', ui: 'IBM Plex Sans', estilo: 'moderno' };
export const URL_FUENTES_AB = 'https://fonts.googleapis.com/css2?family=Geist:wght@500;600;800&family=IBM+Plex+Sans:wght@300;400;600&display=swap';
export const MAX_SERVICIOS = 7;

/** Tamaño del nombre gigante del pie para que llene el ancho. */
export const tamNombre = (nombre) => Math.max(7, Math.min(24, Math.round(150 / Math.max(4, String(nombre || '').length))));

const pie = (x) => (x?.tipo === 'foto_producto' && x.nombre ? x.nombre : '');

/** Portada: titular y botón a la izquierda, foto grande en blanco y negro con esquinas cortadas, franja roja abajo. */
export function portadaObra({ titular, subtitulo, intro, cta, wa, foto, img, enPortada }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="ob-hero" id="inicio"><div class="ob-hero-txt"><h1>${esc(titular)}</h1>${intro ? `<p class="ob-intro"><b>${esc(intro)}</b></p>` : ''}${subtitulo ? `<p class="ob-sub">${esc(subtitulo)}</p>` : ''}<a class="ob-boton"${wa}>${esc(cta)}</a></div>${foto?.url ? `<figure class="ob-hero-foto">${img(foto, { cls: 'rep-ok', eager: true })}</figure>` : ''}<div class="ob-franja" aria-hidden="true"></div></section>`;
}

/** Servicios fijos en pantalla: título, lista con el activo en rojo y su foto a la derecha. */
export function serviciosObra({ titulo, nombres, fotos, img }) {
  const n = Math.min(nombres.length, MAX_SERVICIOS);
  if (n < 2) return '';
  const lista = nombres.slice(0, n).map((x, k) => `<li class="${k ? '' : 'on'}" data-k="${k}">${esc(x)}</li>`).join('');
  const figs = fotos.slice(0, n).map((x, k) => `<figure class="ob-sv-foto${k ? '' : ' on'}" data-k="${k}">${img(x)}</figure>`).join('');
  return `<section class="ob-sv" id="lista" style="--n:${n}"><div class="ob-sv-fijo"><h2>${esc(titulo)}</h2><ol class="ob-sv-lista">${lista}</ol><div class="ob-sv-fotos">${figs}</div></div></section>`;
}

/** Banda negra con la tira horizontal de proyectos y su pie (nombre del proyecto, si lo tiene). */
export function proyectosObra({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const items = fotos.map((x) => `<figure class="ob-pr">${img(x)}${pie(x) ? `<figcaption><a${waFoto(x)}>${esc(pie(x))}</a></figcaption>` : ''}</figure>`).join('');
  return `<section class="ob-proyectos" id="trabajo"><div class="ob-pr-cab"><h2>${esc(titulo)}</h2></div><div class="ob-tira" tabindex="0">${items}</div></section>`;
}

export const JS_OBRA = `<script>(()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;document.querySelectorAll('.ob-sv').forEach(s=>{const lis=[...s.querySelectorAll('.ob-sv-lista li')],fs=[...s.querySelectorAll('.ob-sv-foto')];let a=0;const ver=()=>{const r=s.getBoundingClientRect(),t=Math.max(1,r.height-innerHeight),p=Math.min(.999,Math.max(0,-r.top/t)),k=Math.floor(p*lis.length);if(k===a)return;a=k;lis.forEach((l,i)=>l.classList.toggle('on',i===k));fs.forEach((f,i)=>f.classList.toggle('on',i===Math.min(k,fs.length-1)));};addEventListener('scroll',ver,{passive:true});ver();});})();</script>`;

/** Ajustes finales: datos en tres columnas y el nombre gigante en rojo en el pie. */
export function retocarObra(html, { nombre, lema, navs }) {
  const n = String(nombre || '');
  return html.replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer><div class="ob-pie-cols"><p><b>${esc(n)}</b><br>${esc(lema || '')}</p><p class="ob-pie-nav">${navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</p><p>${dentro}</p></div><p class="ob-gigante" style="--t:${tamNombre(n)}vw" aria-hidden="true">${esc(n)}</p></footer>`);
}

export const CSS_OBRA = `
html:has(body.l-obra){background:#FFFFFF}
body.l-obra{--ob-rojo:var(--p);--ob-tinta:#1F1F1F;--ob-gris:#BDBDBD;--ob-negro:#1F1F1F;background:#FFFFFF;color:var(--ob-tinta);font-family:var(--fc)}
body.l-obra h1,body.l-obra h2,body.l-obra h3{font-family:var(--ft);font-weight:600;letter-spacing:-.05em;line-height:1;color:var(--ob-tinta)}
body.l-obra h2{font-size:clamp(34px,3.2vw,46px);margin-bottom:28px}
.ob-boton,body.l-obra .btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 28px;border-radius:0!important;background:var(--ob-rojo);color:#FFFFFF!important;font:600 14px/1 var(--fc);letter-spacing:.06em;text-transform:uppercase;text-decoration:none!important;border:0!important;box-shadow:none}
.ob-boton:hover,body.l-obra .btn:hover{filter:brightness(.9)}
/* barra: logo o nombre grande en rojo; menú diminuto en mayúsculas */
body.l-obra .barra{position:relative;background:#FFFFFF;border:0;backdrop-filter:none}
body.l-obra .barra .in{max-width:none;padding:clamp(18px,2vw,30px) clamp(16px,2.2vw,32px) 0;height:auto;align-items:flex-start}
body.l-obra .barra .nombre{font:800 clamp(34px,5.2vw,76px)/.9 var(--ft);letter-spacing:-.02em;text-transform:uppercase;color:var(--ob-rojo);max-width:12ch}
body.l-obra .barra .logo{height:clamp(44px,5vw,70px)}
body.l-obra .barra nav{flex-direction:column;align-items:flex-end;gap:2px;font:600 10px/1.2 var(--fc);letter-spacing:.06em;text-transform:uppercase}
body.l-obra .barra nav a{color:var(--ob-tinta);padding:0;min-height:0}
body.l-obra .barra nav a:first-child{color:var(--ob-rojo)}
/* portada */
.ob-hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.7fr);gap:clamp(20px,3vw,40px);padding:clamp(20px,3vw,40px) clamp(16px,2.2vw,32px) 0;align-items:center;max-width:1440px}
.ob-hero h1{font-size:clamp(34px,3.2vw,46px);margin:0 0 30px;max-width:12ch}
.ob-intro{font-size:13px;line-height:1.4;margin:0 0 4px;max-width:30ch}
.ob-sub{font-size:13px;line-height:1.45;margin:0 0 24px;max-width:30ch}
.ob-hero-foto{margin:0;clip-path:polygon(18px 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%,0 18px)}
.ob-hero-foto img{width:100%;aspect-ratio:16/9;object-fit:cover;filter:grayscale(1) contrast(1.08);border-radius:0!important}
.ob-franja{grid-column:1 / -1;height:clamp(40px,6vw,86px);background:var(--ob-rojo);margin-top:clamp(10px,2vw,24px)}
/* bloque rojo: titular blanco y párrafo grande que se enciende */
body.l-obra .sobre{background:var(--ob-rojo);margin:clamp(50px,8vw,100px) clamp(16px,2.2vw,32px) 0;padding:clamp(50px,7vw,100px) 0}
body.l-obra .sobre .s-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:clamp(20px,4vw,60px);align-items:start}
body.l-obra .sobre .retrato{grid-column:1;grid-row:1 / span 2;max-width:340px;border-radius:0}
body.l-obra .sobre .retrato img{filter:grayscale(1);border-radius:0!important}
body.l-obra .sobre .s-in>div{grid-column:2}
body.l-obra .sobre .s-in.sin-foto{grid-template-columns:1fr}
body.l-obra .sobre .s-in.sin-foto>div{grid-column:1;max-width:900px}
body.l-obra .sobre h2{color:#FFFFFF;max-width:16ch}
body.l-obra .sobre .historia{color:#FFFFFF;font-size:clamp(18px,1.4vw,21px);line-height:1.5;text-align:justify;hyphens:auto;max-width:none}
@supports (animation-timeline:view()){
  @media (prefers-reduced-motion:no-preference){
    body.l-obra .sobre .historia{animation:ob-enciende linear both;animation-timeline:view();animation-range:entry 10% cover 45%}
    @keyframes ob-enciende{from{color:rgba(255,255,255,.4)}to{color:#FFFFFF}}
  }
}
body.l-obra .sobre .firma{color:rgba(255,255,255,.85)}
body.l-obra .cifras li{background:transparent;border:1px solid rgba(255,255,255,.7);border-radius:0;color:#FFFFFF;font-family:var(--ft);font-weight:600}
/* servicios fijos en pantalla */
.ob-sv{position:relative;height:calc(var(--n) * 32vh + 100vh)}
.ob-sv-fijo{position:sticky;top:0;height:100vh;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr) minmax(0,1.8fr);gap:clamp(20px,3vw,48px);align-items:center;padding:0 clamp(16px,5vw,80px)}
.ob-sv-fijo h2{margin:0;max-width:9ch}
.ob-sv-lista{list-style:none;margin:0;padding:0}
.ob-sv-lista li{font:300 clamp(20px,1.9vw,28px)/1.2 var(--ft);letter-spacing:-.02em;color:var(--ob-gris);transition:color .25s}
.ob-sv-lista li.on{color:var(--ob-rojo)}
.ob-sv-fotos{position:relative;aspect-ratio:3/2}
.ob-sv-foto{position:absolute;inset:0;margin:0;opacity:0;transition:opacity .4s}
.ob-sv-foto.on{opacity:1}
.ob-sv-foto img{width:100%;height:100%;object-fit:cover;border-radius:0!important}
@media (prefers-reduced-motion:reduce){
  .ob-sv{height:auto}.ob-sv-fijo{position:relative;height:auto;padding-block:80px}
  .ob-sv-lista li{color:var(--ob-tinta)}.ob-sv-fotos{aspect-ratio:auto;display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
  .ob-sv-foto{position:relative;opacity:1}
}
/* servicios con precios: renglones rectos */
body.l-obra .paq{background:transparent;border:0;border-top:1px solid #D9D9D9;border-radius:0;padding:20px 0;box-shadow:none}
body.l-obra .paq-cab h3,body.l-obra .paq-cab h4{font-size:clamp(22px,2vw,28px)}
body.l-obra .paq-cab em{color:var(--ob-rojo);font-style:normal;font-weight:600}
/* proyectos en banda negra */
.ob-proyectos{background:var(--ob-negro);color:#FFFFFF;padding:clamp(70px,10vw,130px) 0 clamp(50px,7vw,90px)}
.ob-pr-cab{padding:0 clamp(16px,2.2vw,32px)}
.ob-proyectos h2{color:#FFFFFF}
.ob-tira{scroll-padding-inline:clamp(16px,2.2vw,32px);display:flex;gap:clamp(10px,1vw,14px);overflow-x:auto;scroll-snap-type:x proximity;padding:0 clamp(16px,2.2vw,32px) 14px;scrollbar-width:thin;scrollbar-color:#555 transparent}
.ob-pr{flex:0 0 clamp(220px,17vw,260px);margin:0;scroll-snap-align:start}
.ob-pr img{width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:0!important}
.ob-pr figcaption{font-size:12px;line-height:1.35;margin-top:10px}
.ob-pr figcaption a{color:#FFFFFF;text-decoration:none;border:0!important;padding:0!important;background:none!important;min-height:0!important}
/* resto */
body.l-obra .sec{padding:clamp(70px,10vw,120px) 0}
body.l-obra blockquote{background:#F4F4F4;border:0;border-left:4px solid var(--ob-rojo);border-radius:0;box-shadow:none}
body.l-obra blockquote p{font-family:var(--ft);font-weight:500;letter-spacing:-.02em;font-size:clamp(20px,1.8vw,26px);line-height:1.25}
body.l-obra .pasos li::before{background:var(--ob-rojo);color:#FFFFFF;border-radius:0}
body.l-obra .pasos .paso-t{font-family:var(--ft);font-weight:600;letter-spacing:-.03em}
body.l-obra summary{font-family:var(--ft);font-weight:600;letter-spacing:-.02em}
body.l-obra img,body.l-obra figure{border-radius:0!important}
/* contacto sobre negro */
body.l-obra .contacto{background:var(--ob-negro);color:#FFFFFF;margin:0}
body.l-obra .contacto h2{color:#FFFFFF}
body.l-obra .contacto .datos{color:rgba(255,255,255,.8)}
body.l-obra .datos b{color:#FFFFFF;font-size:12px;letter-spacing:.06em;text-transform:uppercase}
body.l-obra .datos a{color:#FFFFFF}
body.l-obra .contacto .rs .red{color:#FFFFFF}
/* pie blanco con el nombre gigante */
body.l-obra footer{margin:0;border:0;background:#FFFFFF;color:var(--ob-tinta);padding:clamp(24px,3vw,40px) clamp(16px,2.2vw,32px) clamp(20px,2vw,30px);font:600 10px/1.5 var(--fc);letter-spacing:.06em;text-transform:uppercase;text-align:left}
.ob-pie-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin-bottom:clamp(14px,2vw,26px)}
.ob-pie-cols p{margin:0}.ob-pie-cols p:last-child{text-align:right}
.ob-pie-nav{display:flex;flex-direction:column}
.ob-pie-nav a{color:var(--ob-tinta);text-decoration:none;border:0!important;padding:0!important;background:none!important;min-height:0!important}
.ob-gigante{font:800 var(--t)/.85 var(--ft);letter-spacing:-.03em;text-transform:uppercase;color:var(--ob-rojo);white-space:nowrap;margin:0;overflow:hidden}
body.l-obra .wa{background:var(--ob-rojo)}
@media (max-width:860px){
  .ob-hero{grid-template-columns:1fr}
  .ob-hero-foto{order:-1}
  .ob-hero h1{max-width:none}.ob-intro,.ob-sub{max-width:none;font-size:15px}
  body.l-obra .barra nav{display:none}
  body.l-obra .sobre .s-in{grid-template-columns:1fr}
  body.l-obra .sobre .retrato,body.l-obra .sobre .s-in>div{grid-column:1;grid-row:auto}
  body.l-obra .sobre .historia{text-align:left}
  .ob-sv{height:calc(var(--n) * 28vh + 100vh)}
  .ob-sv-fijo{grid-template-columns:1fr;align-content:center;gap:18px}
  .ob-sv-fotos{order:3}
  .ob-pie-cols{grid-template-columns:1fr}.ob-pie-cols p:last-child{text-align:left}
}
`;
