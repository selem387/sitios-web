// Opción CC "Hogaza" (8-dic-2026). Única referencia: goodhonest.nz (panadería mayorista artesanal en Christchurch,
// Nueva Zelanda).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. La barra va encima de la foto de portada (oscura, a todo lo ancho, ~650 px): el logo en grotesca en dos renglones
//    con "Wholesale Bakery" en máquina debajo, el menú en letra monoespaciada blanca y un botón claro en caja.
// 2. Banda azul (#234093): a la izquierda el titular enorme en serif blanca ("Baked the good, honest way."); a la
//    derecha dos párrafos en monoespaciada y un botón de contorno.
// 3. Una franja de foto a todo lo ancho. Luego, sobre gris azulado (#DAE4E9), las categorías en rejilla de tres con una
//    etiqueta en caja color arena abajo a la izquierda.
// 4. Cada categoría: título en serif azul, texto en monoespaciada y los productos en rejilla de tres con su pie
//    ("Orange and Almond Baby Cake | 115g"); una de ellas en mosaico (cuatro chicas y una grande). Etiqueta arena
//    ("Gluten Free") en las que la llevan.
// 5. Banda azul centrada ("Bark is Back!") con texto y botón claro; otra franja de foto.
// 6. Pie azul: el logo y tres columnas en monoespaciada (ubicación, menú, redes).
// Letras: Crimson Pro (serif), DM Mono (texto) y Hanken Grotesk (logo).
// La marca hace el papel del azul (bandas, títulos y texto sobre el gris); el gris se tiñe con ella.
//
// Técnica: CSS nativo; un script corto cierra el menú en celular.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_CC = { titulos: 'Crimson Pro', cuerpo: 'DM Mono', ui: 'DM Mono', estilo: 'elegante' };
export const URL_FUENTES_CC = 'https://fonts.googleapis.com/css2?family=Crimson+Pro:wght@400;500&family=DM+Mono:wght@400;500&family=Hanken+Grotesk:wght@400&display=swap';

/** El nombre en dos renglones parejos (como "Good / Honest"). */
export function dosRenglones(nombre) {
  const ps = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  if (ps.length < 2) return [ps.join(' '), ''];
  let mejor = 1, dif = Infinity;
  for (let k = 1; k < ps.length; k++) { const d = Math.abs(ps.slice(0, k).join(' ').length - ps.slice(k).join(' ').length); if (d < dif) { dif = d; mejor = k; } }
  return [ps.slice(0, mejor).join(' '), ps.slice(mejor).join(' ')];
}

/** Pie de producto como el del modelo: "Nombre | 115 g | $38". */
export const pieProducto = (p, precios) => [p.nombre, p.detalle, precios ? p.precio : ''].map((x) => String(x || '').trim()).filter(Boolean).join(' | ');

/** El logo de texto: el nombre en dos renglones y el giro en máquina debajo. */
export const logoTexto = (nombre, giro) => { const [a, b] = dosRenglones(nombre); return `<span class="hg-marca"><span>${esc(a)}</span>${b ? `<span>${esc(b)}</span>` : ''}</span>${giro ? `<span class="hg-marca-giro">${esc(giro)}</span>` : ''}`; };

const franja = (f, img) => (f ? `<figure class="hg-franja">${img(f)}</figure>` : '');

/** Portada: la foto oscura (la barra va encima), la banda con el titular (h1) y el texto, y la primera franja. */
export function portadaHogaza({ titular, textos, foto, franja1, img, enPortada, boton }) {
  if (foto?.url) enPortada.add(foto.url);
  const ps = textos.filter(Boolean).map((t) => `<p>${esc(t)}</p>`).join('');
  return `<section class="hg-hero" id="inicio"><div class="hg-hero-foto${foto ? '' : ' sin-foto'}">${foto ? `<figure>${img(foto, { eager: true })}</figure>` : ''}</div><div class="hg-banda"><div class="hg-in hg-banda-g"><h1>${esc(titular)}</h1><div class="hg-banda-txt">${ps}${boton ? `<a class="hg-btn contorno" href="${esc(boton.href)}">${esc(boton.texto)}</a>` : ''}</div></div></div>${franja(franja1, img)}</section>`;
}

/** Cuántas por renglón: hasta cuatro, todas en uno; si son más, tres o cuatro, las que dejen el último más lleno. */
export const columnas = (n) => (n <= 4 ? Math.max(n, 1) : [3, 4].map((k) => [k, (n % k || k) / k]).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0]);

/** Un producto: su foto con la etiqueta arena si es favorito y el pie en monoespaciada. */
const producto = (p, img, waFoto, precios) => `<figure class="hg-prod"><a${waFoto({ nombre: p.nombre })}>${img(p.foto)}${p.destacado ? '<span class="hg-chip">Favorito</span>' : ''}</a><figcaption>${esc(pieProducto(p, precios))}</figcaption></figure>`;

/** Catálogo: las categorías en rejilla con su etiqueta y, debajo, cada categoría con sus productos (en mosaico la
 *  segunda, como los muffins del modelo, si tiene tres o cinco fotos). Lo que no tiene foto va en renglones. */
export function serviciosHogaza({ titulo, intro, grupos, img, waFoto, precios }) {
  if (!grupos.length) return '';
  const tiles = grupos.length > 1 ? `<div class="hg-tiles c${columnas(grupos.length)}">${grupos.map((g, k) => `<a class="hg-tile${g.portada ? '' : ' sin-foto'}" href="#g-${k + 1}">${g.portada ? img(g.portada) : `<span class="hg-tile-nom">${esc(g.nombre)}</span>`}<span class="hg-chip">${esc(g.nombre)}</span></a>`).join('')}</div>` : '';
  const bloques = grupos.map((g, k) => {
    const conFoto = g.productos.filter((p) => p.foto);
    const sinFoto = g.productos.filter((p) => !p.foto);
    const mosaico = k % 2 === 1 && (conFoto.length === 3 || conFoto.length === 5);
    const figs = conFoto.map((p) => producto(p, img, waFoto, precios)).join('');
    const lis = sinFoto.map((p) => `<li><a${waFoto({ nombre: p.nombre })}>${esc(pieProducto(p, precios))}</a></li>`).join('');
    return `<div class="hg-grupo" id="g-${k + 1}"><h3>${esc(g.nombre)}</h3>${g.texto ? `<p class="hg-mono">${esc(g.texto)}</p>` : ''}${figs ? `<div class="hg-prods${mosaico ? ' mosaico' : ` c${columnas(conFoto.length)}`} n${conFoto.length}">${figs}</div>` : ''}${lis ? `<ul class="hg-lista">${lis}</ul>` : ''}</div>`;
  }).join('');
  return `<section class="hg-cat" id="servicios"><div class="hg-in"><h2>${esc(titulo)}</h2>${intro ? `<p class="hg-mono">${esc(intro)}</p>` : ''}${tiles}${bloques}</div></section>`;
}

/** Historia como la banda centrada ("Bark is Back!"): título serif, texto y botón claro; luego la segunda franja. */
export function sobreHogaza({ titulo, texto, wa, cta, franja2, img }) {
  if (!texto) return '';
  return `<section class="hg-sobre" id="sobre"><div class="hg-banda centro"><div class="hg-in"><h2>${esc(titulo)}</h2>${parrafosHTML(texto, 'hg-mono')}<a class="hg-btn claro"${wa}>${esc(cta)}</a></div></div>${franja(franja2, img)}</section>`;
}

/** Galería: título serif y las fotos en renglones de tres que se llenan. */
export function trabajoHogaza({ titulo, texto, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const cols = columnas(fotos.length);
  const figs = fotos.map((x) => `<figure><a${waFoto(x)}>${img(x)}</a>${x.tipo === 'foto_producto' && x.nombre ? `<figcaption>${esc(x.nombre)}</figcaption>` : ''}</figure>`).join('');
  return `<section class="hg-trabajo" id="trabajo"><div class="hg-in"><h2>${esc(titulo)}</h2>${texto ? `<p class="hg-mono">${esc(texto)}</p>` : ''}<div class="hg-galeria c${cols}">${figs}</div></div></section>`;
}

/** Opiniones: citas en serif azul en columnas, con el nombre en monoespaciada. */
export function resenasHogaza({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const qs = testimonios.map((x) => `<blockquote><p>“${esc(x.texto)}”</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="hg-cap">${img(x)}</figure>`).join('');
  return `<section class="hg-res" id="resenas"><div class="hg-in"><h2>${esc(titulo)}</h2>${qs ? `<div class="hg-citas n${Math.min(testimonios.length, 3)}">${qs}</div>` : ''}${caps ? `<div class="hg-caps">${caps}</div>` : ''}</div></section>`;
}

/** Proceso: número, paso en serif y texto en monoespaciada, en columnas con raya arriba. */
export function procesoHogaza({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="hg-num">${String(k + 1).padStart(2, '0')}</span><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="hg-proceso" id="proceso"><div class="hg-in"><h2>${esc(titulo)}</h2><ol class="hg-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Pie azul (con id de contacto): el logo y tres columnas (dónde, menú, redes); el menú se pone al final. */
export function contactoHogaza({ titulo, logo, dir, horario, tel, telTxt, wa, email, redes, cta }) {
  const q = encodeURIComponent(dir || '');
  const donde = [
    dir ? `<a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a>` : '',
    tel ? `<a${wa}>${esc(telTxt)}</a>` : '',
    email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : '',
    horario ? esc(horario).replace(/;\s*/g, '<br>') : '',
  ].filter(Boolean).map((x) => `<p>${x}</p>`).join('');
  return `<section class="hg-contacto" id="contacto"><div class="hg-in"><div class="hg-pie-g"><div class="hg-pie-logo">${logo}<h2>${esc(titulo)}</h2><a class="hg-btn claro"${wa}>${esc(cta)}</a></div><div><h3>Ubicación</h3>${donde}</div><div><h3>Menú</h3><!--hg-menu--></div>${redes.length ? `<div><h3>Redes</h3>${redes.map(([n, u]) => `<p><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></p>`).join('')}</div>` : ''}</div></div></section>`;
}

/** Barra encima de la portada: logo, menú en monoespaciada, botón claro en caja; en celular, "Menú". */
export function barraHogaza({ navs, logo, wa, cta }) {
  const links = navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra hg-barra"><div class="hg-barra-in"><a class="hg-logo" href="#inicio">${logo}</a><nav class="hg-nav">${links}</nav><a class="hg-btn caja"${wa}>${esc(cta)}</a><details class="hg-menu"><summary>Menú</summary><nav class="hg-panel"><a href="#inicio">Inicio</a>${links}<a class="hg-btn claro"${wa}>${esc(cta)}</a></nav></details></div></header>`;
}

export const JS_HOGAZA = `<script>(()=>{const m=document.querySelector('.hg-menu');if(!m)return;m.querySelectorAll('.hg-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false})})();</script>`;

export function retocarHogaza(html, o) {
  const pos = (id) => { const k = html.indexOf(`id="${id}"`); return k < 0 ? Infinity : k; };
  const navs = [...o.navs].sort((a, b) => pos(a[0]) - pos(b[0]));
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraHogaza({ ...o, navs }))
    .replace('<!--hg-menu-->', () => [['inicio', 'Inicio'], ...navs].map(([id, t]) => `<p><a href="#${id}">${esc(t)}</a></p>`).join(''))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="hg-pie"><div class="hg-in"><p>${dentro}</p></div></footer>`);
}

export const CSS_HOGAZA = `
body.l-hogaza{--hg-azul:var(--banda);--hg-tinta:var(--p);--hg-gris:color-mix(in srgb,var(--banda) 7%,#DCE4E9);--hg-arena:#C4A484;background:var(--hg-gris);color:var(--hg-tinta);font-family:'DM Mono',ui-monospace,monospace;font-size:15px;line-height:1.7}
body.l-hogaza h1,body.l-hogaza h2,body.l-hogaza h3{font-family:'Crimson Pro',Georgia,serif;font-weight:400;letter-spacing:0;text-transform:none;color:inherit;line-height:1.1}
body.l-hogaza img,body.l-hogaza figure{border-radius:0}
.hg-in{max-width:1260px;margin:0 auto;padding:0 clamp(16px,4vw,40px)}
.hg-mono{font:400 15px/1.75 'DM Mono',ui-monospace,monospace;max-width:52em;margin:0 0 22px}
body.l-hogaza .hg-btn{display:inline-block;font:400 14px/1 'DM Mono',ui-monospace,monospace;padding:12px 18px;text-decoration:none;border-radius:0;white-space:nowrap;transition:background .25s,color .25s}
body.l-hogaza .hg-btn.contorno{border:1px solid #FFFFFF;color:#FFFFFF}
.hg-btn.contorno:hover{background:#FFFFFF;color:var(--hg-azul)!important}
body.l-hogaza .hg-btn.claro,body.l-hogaza .hg-btn.caja{background:var(--hg-gris);color:var(--hg-azul);border:0}
.hg-btn.claro:hover,.hg-btn.caja:hover{background:#FFFFFF}
.hg-chip{position:absolute;left:16px;bottom:16px;background:var(--hg-arena);color:#FFFFFF;font:400 13px/1 'DM Mono',monospace;padding:6px 10px}
/* barra */
body.l-hogaza .hg-barra{position:absolute;top:0;left:0;right:0;z-index:50;background:none;border:0;box-shadow:none;backdrop-filter:none}
.hg-barra-in{max-width:1440px;margin:0 auto;display:flex;align-items:center;gap:clamp(20px,3vw,50px);padding:clamp(20px,3vw,44px) clamp(16px,6vw,90px)}
body.l-hogaza .hg-logo{display:flex;flex-direction:column;color:#FFFFFF;text-decoration:none;flex:0 0 auto;max-width:40%}
.hg-marca{display:flex;flex-direction:column;font:400 clamp(28px,3vw,44px)/.95 'Hanken Grotesk',system-ui,sans-serif;letter-spacing:-.01em}
.hg-marca-giro{font:400 13px/1.2 'DM Mono',monospace;margin-top:8px}
.hg-logo img{max-height:80px;width:auto}
body.l-hogaza .hg-nav{display:flex;flex-wrap:wrap;gap:6px 30px;margin-right:auto}
body.l-hogaza .hg-nav a{font:400 15px/1.4 'DM Mono',monospace;color:#FFFFFF;text-decoration:none}
.hg-nav a:hover{color:var(--hg-arena)}
body.l-hogaza .hg-menu{display:none;margin:0 0 0 auto;padding:0;border:0;background:none;box-shadow:none;border-radius:0}
.hg-menu summary{list-style:none;cursor:pointer;font:400 14px/1 'DM Mono',monospace;color:#FFFFFF;border:1px solid #FFFFFF;padding:12px 16px;margin:0!important}
.hg-menu summary::-webkit-details-marker{display:none}
body.l-hogaza .hg-menu summary::after{display:none}
body.l-hogaza .hg-barra .hg-panel{position:absolute;left:0;right:0;top:100%;box-shadow:0 20px 40px rgba(0,0,0,.25);border-top:1px solid rgba(255,255,255,.25);display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:20px clamp(16px,4vw,40px) 28px;background:var(--hg-azul);z-index:3}
body.l-hogaza .hg-panel a{font:400 30px/1.3 'Crimson Pro',Georgia,serif;color:#FFFFFF;text-decoration:none;padding:4px 0}
body.l-hogaza .hg-panel .hg-btn{font:400 14px/1 'DM Mono',monospace;margin-top:14px;padding:12px 18px}
/* portada */
.hg-hero-foto{position:relative;height:clamp(460px,46vw,680px);background:#1B1A1A;overflow:hidden}
.hg-hero-foto.sin-foto{height:clamp(200px,20vw,260px);background:var(--hg-azul)}
body.l-hogaza .hg-hero-foto figure{position:absolute;inset:0;margin:0}
.hg-hero-foto img{width:100%;height:100%;object-fit:cover}
.hg-hero-foto figure::after{content:"";position:absolute;inset:0 0 50%;background:linear-gradient(rgba(10,10,10,.6),transparent)}
.hg-banda{background:var(--hg-azul);color:#FFFFFF;padding:clamp(60px,7vw,100px) 0}
.hg-banda-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,5vw,80px);align-items:start}
body.l-hogaza .hg-banda h1{font-size:clamp(46px,5.5vw,80px);line-height:1.12;margin:0;color:#FFFFFF}
.hg-banda-txt p{font:400 15px/1.75 'DM Mono',monospace;margin:0 0 22px}
.hg-banda-txt .hg-btn{margin-top:10px}
body.l-hogaza .hg-franja{margin:0;height:clamp(220px,24vw,340px);overflow:hidden}
.hg-franja img{width:100%;height:100%;object-fit:cover}
/* catálogo */
.hg-cat{padding:clamp(60px,7vw,100px) 0 0}
body.l-hogaza .hg-cat h2,body.l-hogaza .hg-trabajo h2,body.l-hogaza .hg-res h2,body.l-hogaza .hg-proceso h2{font-size:clamp(38px,3.6vw,52px);margin:0 0 16px;color:var(--hg-tinta)}
.hg-tiles,.hg-prods{--k:3}
.hg-tiles.c1,.hg-prods.c1{--k:1}.hg-tiles.c2,.hg-prods.c2{--k:2}.hg-tiles.c4,.hg-prods.c4{--k:4}
.hg-tiles{display:flex;flex-wrap:wrap;gap:20px;margin:30px 0 clamp(70px,8vw,110px)}
body.l-hogaza .hg-tile{position:relative;flex:1 1 calc((100% - (var(--k) - 1) * 20px) / var(--k));min-width:200px;height:clamp(240px,24vw,340px);overflow:hidden;display:block;background:var(--hg-azul);text-decoration:none}
.hg-tile img{width:100%;height:100%;object-fit:cover;transition:transform .8s}
.hg-tile:hover img{transform:scale(1.04)}
.hg-tile-nom{position:absolute;left:20px;right:20px;top:20px;font:400 clamp(28px,2.6vw,38px)/1.1 'Crimson Pro',Georgia,serif;color:#FFFFFF}
.hg-grupo{padding:0 0 clamp(70px,8vw,110px)}
body.l-hogaza .hg-grupo h3{font-size:clamp(38px,3.6vw,52px);margin:0 0 16px;color:var(--hg-tinta)}
.hg-prods{display:flex;flex-wrap:wrap;gap:30px 20px;margin-top:24px}
body.l-hogaza .hg-prod{flex:1 1 calc((100% - (var(--k) - 1) * 20px) / var(--k));min-width:200px;margin:0}
.hg-prod a{position:relative;display:block;overflow:hidden}
.hg-prod img{width:100%;height:clamp(300px,30vw,420px);object-fit:cover;transition:transform .8s}
.hg-prod a:hover img{transform:scale(1.03)}
.hg-prod .hg-chip{top:16px;bottom:auto}
.hg-prod figcaption{font:400 15px/1.4 'DM Mono',monospace;color:var(--hg-tinta);padding-top:14px}
.hg-prods.mosaico{display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) minmax(0,2.1fr);gap:24px 20px;align-items:start}
.hg-prods.mosaico .hg-prod{min-width:0}
.hg-prods.mosaico .hg-prod:first-child{grid-column:3;grid-row:1 / span 2}
.hg-prods.mosaico .hg-prod img{height:clamp(160px,15vw,220px)}
.hg-prods.mosaico .hg-prod:first-child img{height:clamp(360px,36vw,520px)}
.hg-prods.mosaico.n3{grid-template-columns:minmax(0,1fr) minmax(0,2fr)}
.hg-prods.mosaico.n3 .hg-prod:first-child{grid-column:2}
.hg-prods.mosaico.n5 .hg-prod:first-child img{height:clamp(420px,42vw,600px)}
.hg-lista{list-style:none;margin:24px 0 0;padding:0;border-top:1px solid color-mix(in srgb,var(--hg-tinta) 30%,transparent)}
.hg-lista li{border-bottom:1px solid color-mix(in srgb,var(--hg-tinta) 30%,transparent)}
body.l-hogaza .hg-lista a{display:block;padding:12px 0;color:var(--hg-tinta);text-decoration:none}
.hg-lista a:hover{text-decoration:underline}
/* historia */
.hg-banda.centro{text-align:center}
.hg-banda.centro .hg-in{max-width:860px}
body.l-hogaza .hg-banda.centro h2{font-size:clamp(40px,3.8vw,54px);margin:0 0 24px;color:#FFFFFF}
.hg-banda.centro .hg-mono{margin:0 auto 22px;color:#FFFFFF}
.hg-banda.centro .hg-btn{margin-top:10px}
/* galería */
.hg-trabajo{padding:clamp(70px,8vw,110px) 0}
.hg-galeria{--k:3;display:flex;flex-wrap:wrap;gap:20px;margin-top:24px}
.hg-galeria.c1{--k:1}.hg-galeria.c2{--k:2}.hg-galeria.c4{--k:4}
body.l-hogaza .hg-galeria figure{position:relative;flex:1 1 calc((100% - (var(--k) - 1) * 20px) / var(--k));margin:0;overflow:hidden;height:clamp(240px,26vw,380px)}
.hg-galeria a{display:block;height:100%}
.hg-galeria img{width:100%;height:100%;object-fit:cover;transition:transform .8s}
.hg-galeria a:hover img{transform:scale(1.03)}
.hg-galeria figcaption{position:absolute;left:16px;bottom:16px;background:var(--hg-arena);color:#FFFFFF;font:400 13px/1 'DM Mono',monospace;padding:6px 10px}
/* opiniones */
.hg-res{padding:0 0 clamp(70px,8vw,110px)}
.hg-citas{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px;margin-top:30px}
.hg-citas.n1{grid-template-columns:minmax(0,1fr)}.hg-citas.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
body.l-hogaza .hg-citas blockquote{margin:0;padding:24px 0 0;border:0;border-top:1px solid var(--hg-tinta);background:none;box-shadow:none;border-radius:0}
.hg-citas p{font:400 clamp(22px,1.9vw,27px)/1.3 'Crimson Pro',Georgia,serif;margin:0 0 16px}
body.l-hogaza .hg-citas cite{font:400 13px/1.4 'DM Mono',monospace;font-style:normal}
.hg-caps{display:flex;flex-wrap:wrap;gap:20px;margin-top:30px}
.hg-cap{margin:0}.hg-cap img{max-width:340px;width:100%;height:auto}
/* proceso */
.hg-proceso{padding:0 0 clamp(70px,8vw,110px)}
.hg-pasos{list-style:none;margin:30px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:30px}
.hg-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.hg-pasos li{border-top:1px solid var(--hg-tinta);padding-top:18px}
.hg-num{font:400 13px/1 'DM Mono',monospace}
body.l-hogaza .hg-pasos h3{font-size:clamp(26px,2.2vw,32px);margin:12px 0 8px;color:var(--hg-tinta)}
.hg-pasos p{font:400 14px/1.7 'DM Mono',monospace;margin:0}
/* preguntas */
body.l-hogaza #faq{padding:0 0 clamp(70px,8vw,110px)}
body.l-hogaza #faq .wrap{max-width:1260px;padding:0 clamp(16px,4vw,40px)}
body.l-hogaza #faq h2{font:400 clamp(38px,3.6vw,52px)/1.1 'Crimson Pro',Georgia,serif;margin:0 0 20px;color:var(--hg-tinta)}
body.l-hogaza #faq details{border:0;border-top:1px solid color-mix(in srgb,var(--hg-tinta) 35%,transparent);padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
body.l-hogaza #faq details:last-of-type{border-bottom:1px solid color-mix(in srgb,var(--hg-tinta) 35%,transparent)}
body.l-hogaza #faq summary{display:flex;justify-content:space-between;gap:20px;align-items:baseline;padding:16px 0;font:400 clamp(22px,1.9vw,27px)/1.25 'Crimson Pro',Georgia,serif;color:var(--hg-tinta);cursor:pointer;list-style:none}
body.l-hogaza #faq summary::-webkit-details-marker{display:none}
body.l-hogaza #faq summary::after{content:"+";font:400 18px/1 'DM Mono',monospace;transition:transform .25s}
body.l-hogaza #faq details[open] summary::after{transform:rotate(45deg)}
body.l-hogaza #faq details p{font:400 14px/1.75 'DM Mono',monospace;color:var(--hg-tinta);margin:0;padding:0 0 18px;max-width:52em}
body.l-hogaza .g-eq{margin-bottom:60px}
/* pie */
.hg-contacto{background:var(--hg-azul);color:#FFFFFF;padding:clamp(60px,6vw,90px) 0 30px}
.hg-pie-g{display:grid;grid-template-columns:minmax(0,1.3fr) repeat(3,minmax(0,1fr));gap:30px}
.hg-pie-logo .hg-marca{font-size:clamp(28px,2.6vw,38px)}
.hg-pie-logo img{max-height:80px;width:auto}
body.l-hogaza .hg-contacto h2{font:400 clamp(28px,2.4vw,34px)/1.15 'Crimson Pro',Georgia,serif;margin:26px 0 18px;color:#FFFFFF}
body.l-hogaza .hg-contacto h3{font:500 14px/1.4 'DM Mono',monospace;margin:0 0 14px;color:#FFFFFF}
.hg-contacto p{font:400 13.5px/1.6 'DM Mono',monospace;margin:0 0 8px}
.hg-contacto a{color:#FFFFFF;text-decoration:none}
.hg-contacto a:hover{text-decoration:underline}
body.l-hogaza .hg-contacto .hg-btn.claro{color:var(--hg-azul);text-decoration:none}
body.l-hogaza .hg-pie{margin:0;border:0;background:var(--hg-azul);color:rgba(255,255,255,.75);padding:16px 0 90px;text-align:right;font:400 12px/1.5 'DM Mono',monospace}
body.l-hogaza .hg-pie p{margin:0}
body.l-hogaza .hg-pie a{background:none;border:0;padding:0;min-height:0;margin:0;color:#FFFFFF}
body.l-hogaza .hg-pie p a:not(.pie-logo){color:inherit;text-decoration:underline}
body.l-hogaza .wa{background:var(--hg-azul)}
@media (prefers-reduced-motion:reduce){.hg-btn,.hg-tile img,.hg-prod img,.hg-galeria img,body.l-hogaza #faq summary::after{transition:none}}
@media (max-width:1100px){
  body.l-hogaza .hg-nav,.hg-barra-in>.hg-btn.caja{display:none}
  body.l-hogaza .hg-menu{display:block}
  .hg-pie-g{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:860px){
  .hg-banda-g{grid-template-columns:minmax(0,1fr)}
  .hg-prods.mosaico,.hg-prods.mosaico.n3{grid-template-columns:repeat(2,minmax(0,1fr))}
  .hg-tiles.c3,.hg-tiles.c4,.hg-prods.c3,.hg-prods.c4{--k:2}
  .hg-prods.mosaico .hg-prod:first-child{grid-column:1 / -1;grid-row:auto}
  .hg-prods.mosaico .hg-prod:first-child img,.hg-prods.mosaico.n3{grid-template-columns:minmax(0,1fr) minmax(0,2fr)}
.hg-prods.mosaico.n3 .hg-prod:first-child{grid-column:2}
.hg-prods.mosaico.n5 .hg-prod:first-child img{height:clamp(300px,60vw,460px)}
  .hg-citas,.hg-citas.n2,.hg-pasos,.hg-pasos.n4{grid-template-columns:minmax(0,1fr)}
  .hg-galeria.c3,.hg-galeria.c4{--k:2}
}
@media (max-width:560px){
  .hg-barra-in{padding:18px 16px}
  body.l-hogaza .hg-logo{max-width:calc(100% - 100px)}
  .hg-marca{font-size:28px}
  body.l-hogaza .hg-tile,body.l-hogaza .hg-prod{min-width:100%}
  .hg-prod img{height:auto;aspect-ratio:4/5}
  .hg-pie-g{grid-template-columns:minmax(0,1fr)}
  body.l-hogaza .hg-galeria figure{height:clamp(200px,58vw,320px)}
  body.l-hogaza .hg-pie{text-align:left}
}
`;
