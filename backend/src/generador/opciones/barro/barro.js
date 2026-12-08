// Opción BP "Barro" (8-dic-2026). Única referencia: haciendamexicantiles.com (instalación de piso de barro y talavera).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px y a 390 px):
// 1. Fondo rosa crema (#F9F1EC), letra café topo (#4C4037) y texto corrido gris cálido (#957F72) en una sans ligera.
//    Titulares en Playfair Display de peso normal, con palabras en cursiva; etiquetas diminutas en mayúsculas muy
//    espaciadas; botones rectangulares azul marino (#002E5D) y verde petróleo (#123132) con letra espaciada.
// 2. Barra: el logotipo a la izquierda y dos rayas (la de abajo más corta) que abren el menú.
// 3. Portada en dos columnas: la ciudad en mayúsculas espaciadas, un titular enorme (94 px) partido en renglones cortos
//    con un renglón en caramelo (#C78B53) precedido de una raya y otro en azul marino seguido de otra raya; dos botones.
//    A la derecha una foto alta, otra más chica asomada a su derecha y una tercera recortada en círculo abajo a la
//    izquierda, encimada.
// 4. "ABOUT US" chiquito al inicio del renglón y un párrafo enorme (48 px) con sangría que lo deja junto a la etiqueta,
//    con una palabra en cursiva.
// 5. "SERVICES" / "We do it best." (cursiva) con el botón a la derecha; tres columnas con 01, 02, 03 diminutos, el
//    servicio con remates y el texto ligero.
// 6. "WHO WE ARE": el logotipo grande a la izquierda; titular con cursivas y dos columnas de texto (la segunda en cursiva
//    con la lista de especialidades en negritas); botón al centro.
// 7. Cierre sobre un resplandor rosado: zigzag de línea fina arriba y abajo, "Ready to get / Started?" (la segunda en
//    caramelo), teléfono, correo y dirección; a la derecha un formulario de líneas finas con botón caramelo.
// Letra: Playfair Display (igual), Manrope para el texto.
//
// Técnica: CSS nativo; un script corto cierra el menú y arma el mensaje de WhatsApp con los datos del formulario.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BP = { titulos: 'Playfair Display', cuerpo: 'Manrope', ui: 'Manrope', estilo: 'elegante' };
export const URL_FUENTES_BP = 'https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600&family=Playfair+Display:ital,wght@0,400;0,500;1,400&display=swap';

// Palabras que nunca cierran un renglón del titular (se van con la palabra que sigue).
const CONECTORES = new Set('a al con de del el en la las lo los para por sin su sus tu tus tus un una y o e u que mi mis nuestro nuestra'.split(' '));

/** Parte el titular en renglones cortos (de hasta max letras) sin dejar un conector al final de un renglón. */
export function renglones(texto, max = 12) {
  const ps = String(texto || '').trim().split(/\s+/).filter((p) => p && !/^[—–-]+$/.test(p)); // las rayas sueltas las pone la portada
  const out = [];
  let cur = [];
  for (const p of ps) {
    const largo = [...cur, p].join(' ').length;
    const ultimo = cur[cur.length - 1];
    if (!cur.length || largo <= max) cur.push(p);
    // Si el renglón acabaría en conector, el conector baja al renglón siguiente con la palabra que lo sigue.
    else if (CONECTORES.has(String(ultimo).toLowerCase()) && cur.length > 1) { cur.pop(); out.push(cur.join(' ')); cur = [ultimo, p]; }
    else { out.push(cur.join(' ')); cur = [p]; }
  }
  if (cur.length) out.push(cur.join(' '));
  return out;
}

/** Teléfono legible: los últimos 10 dígitos como (442) 123-4567. */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `(${x.slice(0, 3)}) ${x.slice(3, 6)}-${x.slice(6)}`;
}

/** Primera oración (sin cortar en "Dr.", "Lic."…). Vacío si no termina antes de 260 letras. */
export function primeraOracion(texto) {
  const t = String(texto || '').trim();
  const re = /[.!?](?=\s+[¿¡"“(]?[A-ZÁÉÍÓÚÑ])|[.!?]$|[.!?](?=\n)/g;
  let m;
  while ((m = re.exec(t))) {
    if (/(^|\s)(Dr|Dra|Lic|Ing|Arq|Sr|Sra|Srta|Mtro|Mtra|Prof|C|No|Av|Col)$/i.test(t.slice(0, m.index))) continue;
    const o = t.slice(0, m.index + 1);
    return o.length <= 260 && !o.includes('\n\n') ? o : '';
  }
  return t.length <= 260 && !t.includes('\n') ? t : '';
}

/** Parte "sobre": la frase enorme (primer párrafo si es corto, si no su primera oración) y el resto. */
export function partirSobre(texto) {
  const t = String(texto || '').replace(/\r/g, '').trim();
  if (!t) return { frase: '', resto: '' };
  const [p1, ...r] = t.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  if (p1.length <= 260) return { frase: p1, resto: r.join('\n\n') };
  const o = primeraOracion(p1);
  if (!o) return { frase: '', resto: t };
  return { frase: o, resto: [p1.slice(o.length).trim(), ...r].filter(Boolean).join('\n\n') };
}

/** El texto escapado con la primera aparición de alguna de las palabras en cursiva (como "Saltillo" en el modelo). */
export function cursiva(texto, palabras = []) {
  const t = esc(texto);
  const ps = [...new Set(palabras.map((x) => String(x || '').trim()).filter((x) => x.length >= 4))].sort((a, b) => b.length - a.length);
  for (const p of ps) {
    const re = new RegExp(`(^|[^\\p{L}])(${esc(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![\\p{L}])`, 'iu');
    if (re.test(t)) return t.replace(re, '$1<em>$2</em>');
  }
  return t;
}

/** Título con la primera palabra en cursiva ("We do it best."). */
const primeraCursiva = (t) => { const [a, ...r] = String(t || '').split(' '); return `<em>${esc(a)}</em>${r.length ? ` ${esc(r.join(' '))}` : ''}`; };

const ZIGZAG = '<svg class="bp-zz" viewBox="0 0 294 32" aria-hidden="true"><path d="M0 31 36.75 1 73.5 31 110.25 1 147 31 183.75 1 220.5 31 257.25 1 294 31" fill="none" stroke="currentColor" stroke-width="1"/></svg>';

/** Portada: ciudad, titular en renglones (uno en caramelo con raya antes, otro en el color de la marca con raya
 *  después), dos botones; a la derecha la foto alta, la que asoma y la del círculo. */
export function portadaBarro({ etiqueta, titular, wa, cta, segundo, fotos, img, enPortada }) {
  const largo = titular.length > 46, muy = titular.length > 70;
  const ls = renglones(titular, muy ? 19 : largo ? 15 : 12);
  const n = ls.length;
  const [i1, i2] = n >= 4 ? [n - 3, n - 2] : n === 3 ? [1, 2] : n === 2 ? [1, -1] : [-1, -1];
  const h1 = ls.map((l, k) => (k === i1 ? `<span class="bp-l ac1"><span class="bp-raya" aria-hidden="true"></span>${esc(l)}</span>` : k === i2 ? `<span class="bp-l ac2">${esc(l)}<span class="bp-raya" aria-hidden="true"></span></span>` : `<span class="bp-l">${esc(l)}</span>`)).join(' ');
  const [f1, f2, f3] = fotos;
  for (const f of fotos) if (f?.url) enPortada.add(f.url);
  const col = f1 ? `<div class="bp-collage${f2 ? '' : ' sin-asoma'}"><figure class="bp-alta">${img(f1, { eager: true })}</figure>${f2 ? `<figure class="bp-asoma">${img(f2, { eager: true })}</figure>` : ''}${f3 ? `<figure class="bp-circulo">${img(f3, { eager: true })}</figure>` : ''}</div>` : '';
  return `<section class="bp-hero${f1 ? '' : ' sin-foto'}" id="inicio"><div class="bp-in"><div class="bp-hero-txt">${etiqueta ? `<p class="bp-kick">${esc(etiqueta)}</p>` : ''}<h1 class="${muy ? 'muy largo' : largo ? 'largo' : ''}">${h1}</h1><p class="bp-bots"><a class="bp-boton"${wa}>${esc(cta)}</a>${segundo ? `<a class="bp-boton dos" href="${esc(segundo.href)}">${esc(segundo.texto)}</a>` : ''}</p></div>${col}</div></section>`;
}

/** La frase enorme con la etiqueta al inicio del renglón. */
export function dichoBarro({ etiqueta, frase, palabras }) {
  if (!frase) return '';
  return `<section class="bp-dicho" id="dicho"><div class="bp-in"><p class="bp-grande"><span class="bp-kick">${esc(etiqueta)}</span>${cursiva(frase, palabras)}</p></div></section>`;
}

/** Servicios: etiqueta, titular con cursiva y botón a la derecha; columnas con número diminuto, servicio y texto. */
export function serviciosBarro({ etiqueta, titulo, texto, grupos, waFoto, precios, wa, cta }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    return `<li><span class="bp-num">${String(k + 1).padStart(2, '0')}</span><h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}<p class="bp-mas">${precio ? `<b>${esc(precio)}</b>` : ''}<a${waFoto({ nombre: g.nombre })}>Cotizar</a></p></li>`;
  }).join('');
  return `<section class="bp-sv" id="servicios"><div class="bp-in"><div class="bp-cab"><div><p class="bp-kick">${esc(etiqueta)}</p><h2>${primeraCursiva(titulo)}</h2></div><a class="bp-boton"${wa}>${esc(cta)}</a></div>${texto ? `<p class="bp-intro">${esc(texto)}</p>` : ''}<ul class="bp-cols n${Math.min(grupos.length, 3)}">${lis}</ul></div></section>`;
}

/** Quiénes somos: el logotipo grande (o una foto) a la izquierda; etiqueta, titular con cursiva y dos columnas. */
export function sobreBarro({ etiqueta, titulo, palabras, resto, especialidades, logo, foto, img, wa, boton }) {
  const col2 = especialidades.length ? `<p class="bp-it">Nuestra especialidad: ${especialidades.map((e) => `<b>${esc(e)}</b>`).join(' • ')}.</p>` : '';
  if (!resto && !col2 && !titulo) return '';
  const izq = logo ? `<div class="bp-logo-g">${logo}</div>` : foto ? `<figure class="bp-arco">${img(foto)}</figure>` : '';
  return `<section class="bp-sobre" id="sobre"><div class="bp-in"><div class="bp-sobre-g${izq ? '' : ' sin-izq'}">${izq}<div><p class="bp-kick">${esc(etiqueta)}</p><h2>${cursiva(titulo, palabras)}</h2><div class="bp-dos">${resto ? `<div>${parrafosHTML(resto, 'bp-p')}</div>` : ''}${col2 ? `<div>${col2}</div>` : ''}</div></div></div><p class="bp-centro"><a class="bp-boton"${wa}>${esc(boton)}</a></p></div></section>`;
}

/** Galería: etiqueta, titular y fotos en columnas; una de cada cuatro con el arco arriba; las que tienen nombre, con pie. */
export function trabajoBarro({ etiqueta, titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const fig = (x) => `<figure><a${waFoto(x)}>${img(x)}</a>${x.tipo === 'foto_producto' && x.nombre ? `<figcaption>${esc(x.nombre)}</figcaption>` : ''}</figure>`;
  const n = fotos.length;
  return `<section class="bp-trabajo" id="trabajo"><div class="bp-in"><p class="bp-kick">${esc(etiqueta)}</p><h2>${primeraCursiva(titulo)}</h2><div class="bp-galeria c${n >= 3 ? 3 : n}">${fotos.map(fig).join('')}</div></div></section>`;
}

/** Opiniones: zigzag, titular y citas en cursiva con el nombre en mayúsculas espaciadas. */
export function resenasBarro({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="bp-op"><p>“${esc(x.texto)}”</p>${x.nombre ? `<cite>${esc(x.nombre)}</cite>` : ''}</blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="bp-op bp-cap">${img(x)}</figure>`).join('');
  const n = testimonios.length + capturas.length;
  return `<section class="bp-res" id="resenas"><div class="bp-in">${ZIGZAG}<h2>${primeraCursiva(titulo)}</h2><div class="bp-ops n${Math.min(n, 3)}">${tjs}${caps}</div></div></section>`;
}

/** Proceso: como los servicios, columnas con número diminuto. */
export function procesoBarro({ etiqueta, titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="bp-num">${String(k + 1).padStart(2, '0')}</span><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="bp-proceso" id="proceso"><div class="bp-in"><p class="bp-kick">${esc(etiqueta)}</p><h2>${primeraCursiva(titulo)}</h2><ol class="bp-cols n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Cierre sobre el resplandor: zigzag, titular en dos renglones (el último en caramelo), datos y el formulario que
 *  arma el mensaje de WhatsApp (sin JavaScript manda solo el mensaje). */
export function contactoBarro({ etiqueta, titulo, tel, telWa, email, dir, horario, nombre, servicios, wa }) {
  const ps = String(titulo || '').trim().split(/\s+/);
  const h2 = ps.length > 1 ? `${esc(ps.slice(0, -1).join(' '))} <span>${esc(ps[ps.length - 1])}</span>` : `<span>${esc(titulo)}</span>`;
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  const datos = [tel ? `<p><span>Teléfono:</span> <a${wa}>${esc(telefono(tel))}</a></p>` : '', email ? `<p><span>Correo:</span> <a href="mailto:${esc(email)}">${esc(email)}</a></p>` : '', dir ? `<p><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a></p>` : '', horario ? `<p>${esc(horario).replace(/;\s*/g, '<br>')}</p>` : ''].join('');
  const form = telWa ? `<form class="bp-form" action="https://wa.me/${esc(telWa)}" method="get" target="_blank" data-tel="${esc(telWa)}"><div class="bp-campos"><label><span>Nombre</span><input type="text" data-c="nombre" placeholder="Tu nombre" autocomplete="name"></label><label><span>Teléfono</span><input type="tel" data-c="tel" placeholder="Tu teléfono" autocomplete="tel"></label>${servicios.length ? `<label class="ancho"><span>Servicio</span><select data-c="servicio"><option value="">Elige uno…</option>${servicios.map((s) => `<option>${esc(s)}</option>`).join('')}</select></label>` : ''}<label class="ancho"><span>Mensaje</span><textarea name="text" data-c="mensaje" rows="3" placeholder="Cuéntanos de tu proyecto"></textarea></label></div><button type="submit" class="bp-enviar">Enviar por WhatsApp</button></form>` : '';
  return `<section class="bp-contacto" id="contacto"><div class="bp-in"><div class="bp-ct-g${form ? '' : ' sin-form'}"><div class="bp-ct-txt">${ZIGZAG}${etiqueta ? `<p class="bp-kick bp-ct-kick">${esc(etiqueta)}</p>` : ''}<h2>${h2}</h2><div class="bp-datos">${datos}</div>${ZIGZAG}</div>${form}</div></div></section>`;
}

/** Logotipo: el del cliente, o el nombre con remates y el giro en mayúsculas espaciadas dentro de un marco fino. */
export function marcaBarro({ logoHTML, nombre, giro }) {
  if (/<img/.test(logoHTML || '')) return `<span class="bp-marca con-logo">${logoHTML}</span>`;
  return `<span class="bp-marca"><b>${esc(nombre)}</b>${giro ? `<small>${esc(giro)}</small>` : ''}</span>`;
}

/** Barra: logotipo y las dos rayas que abren el menú. */
export function barraBarro({ marca, navs }) {
  const links = [['inicio', 'Inicio'], ...navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra bp-barra"><div class="bp-in"><a class="bp-logo" href="#inicio">${marca}</a><details class="bp-menu"><summary aria-label="Menú"><span></span><span></span></summary><nav class="bp-panel">${links}</nav></details></div></header>`;
}

export const JS_BARRO = `<script>(()=>{const m=document.querySelector('.bp-menu');if(m){m.querySelectorAll('.bp-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false})}
const f=document.querySelector('.bp-form');if(f)f.addEventListener('submit',e=>{e.preventDefault();const v=k=>(f.querySelector('[data-c="'+k+'"]')||{}).value||'';const p=['Hola'+(v('nombre')?', soy '+v('nombre').trim():'')+'.'];if(v('servicio'))p.push('Me interesa: '+v('servicio')+'.');if(v('mensaje'))p.push(v('mensaje').trim());if(v('tel'))p.push('Mi teléfono: '+v('tel').trim());open('https://wa.me/'+f.dataset.tel+'?text='+encodeURIComponent(p.join(' ')),'_blank','noopener')})})();</script>`;

export function retocarBarro(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraBarro(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="bp-pie"><div class="bp-in"><span class="bp-pie-marca">${o.marca}</span><p>${dentro}</p></div></footer>`);
}

export const CSS_BARRO = `
body.l-barro{--bp-fondo:#F9F1EC;--bp-cafe:#4C4037;--bp-gris:#957F72;--bp-caramelo:var(--banda);--bp-marca:var(--p);--bp-dos:var(--mut);--bp-linea:#D9CBC2;background:var(--bp-fondo);color:var(--bp-cafe);font-family:'Manrope',system-ui,sans-serif;font-size:16px;font-weight:300;line-height:1.7}
body.l-barro h1,body.l-barro h2,body.l-barro h3{font-family:'Playfair Display',Georgia,serif;font-weight:400;letter-spacing:0;text-transform:none;color:var(--bp-cafe)}
body.l-barro h1 em,body.l-barro h2 em,body.l-barro p em{font-style:italic}
body.l-barro img,body.l-barro figure{border-radius:0}
.bp-in{max-width:1440px;margin:0 auto;padding:0 clamp(16px,5.6vw,80px)}
.bp-kick{font:400 11px/1.4 'Manrope',sans-serif;letter-spacing:.32em;text-transform:uppercase;color:var(--bp-cafe);margin:0 0 18px}
.bp-boton{display:inline-flex;align-items:center;justify-content:center;text-align:center;min-height:48px;padding:12px 24px;background:var(--bp-marca);color:#FFFFFF!important;font:500 11px/1.3 'Manrope',sans-serif;letter-spacing:.3em;text-transform:uppercase;text-decoration:none!important;border-radius:0;transition:background-color .25s}
.bp-boton:hover{background:color-mix(in srgb,var(--bp-marca) 82%,#000000)}
.bp-boton.dos{background:var(--bp-dos)}
.bp-boton.dos:hover{background:color-mix(in srgb,var(--bp-dos) 80%,#000000)}
.bp-centro{text-align:center;margin:clamp(40px,4vw,60px) 0 0}
/* barra */
body.l-barro .bp-barra{position:relative;z-index:50;background:transparent;backdrop-filter:none;border:0;box-shadow:none}
.bp-barra .bp-in{display:flex;align-items:center;justify-content:space-between;gap:20px;min-height:clamp(96px,12vw,180px)}
.bp-logo{display:block;min-width:0;text-decoration:none;color:var(--bp-cafe)}
.bp-marca{display:inline-flex;flex-direction:column;align-items:center;max-width:100%;border:1.5px solid var(--bp-cafe);border-radius:60px 60px 4px 4px;padding:12px 20px 8px}
.bp-marca b{font:400 clamp(20px,1.8vw,26px)/1.15 'Playfair Display',Georgia,serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.bp-marca small{font:500 8.5px/1.3 'Manrope',sans-serif;letter-spacing:.28em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;margin-top:4px}
.bp-marca.con-logo{border:0;padding:0;border-radius:0}
.bp-marca .logo{height:clamp(56px,6.6vw,96px);width:auto;max-width:220px}
body.l-barro .bp-menu{position:static;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.bp-menu summary{list-style:none;cursor:pointer;display:flex;flex-direction:column;align-items:flex-end;justify-content:center;gap:9px;width:52px;height:44px}
.bp-menu summary::-webkit-details-marker{display:none}
body.l-barro .bp-menu summary::after{display:none}
.bp-menu summary span{display:block;height:1.5px;background:var(--bp-cafe);transition:transform .3s,width .3s}
.bp-menu summary span:first-child{width:42px}
.bp-menu summary span:last-child{width:30px}
.bp-menu[open] summary span:first-child{transform:translateY(5px) rotate(45deg);width:34px}
.bp-menu[open] summary span:last-child{transform:translateY(-5.5px) rotate(-45deg);width:34px}
body.l-barro .bp-barra .bp-panel{position:absolute;left:clamp(16px,5.6vw,80px);right:clamp(16px,5.6vw,80px);top:calc(100% - 10px);background:var(--bp-fondo);border-top:1px solid var(--bp-linea);border-bottom:1px solid var(--bp-linea);padding:clamp(20px,3vw,40px) 0;display:flex;flex-wrap:wrap;gap:6px clamp(24px,3.4vw,48px);z-index:3}
.bp-panel a{font:400 clamp(26px,2.6vw,38px)/1.3 'Playfair Display',Georgia,serif;color:var(--bp-cafe);text-decoration:none}
.bp-panel a:hover{font-style:italic;color:var(--bp-caramelo)}
/* portada */
.bp-hero{padding:clamp(20px,4vw,60px) 0 clamp(80px,10vw,150px)}
.bp-hero .bp-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:clamp(30px,4vw,60px);align-items:center}
.bp-hero.sin-foto .bp-in{grid-template-columns:minmax(0,1fr)}
.bp-hero-txt{padding-left:4px}
body.l-barro .bp-hero h1{font-size:clamp(44px,6.5vw,94px);line-height:1.03;margin:0 0 clamp(30px,3vw,46px)}
body.l-barro .bp-hero h1.largo{font-size:clamp(40px,5vw,72px);line-height:1.06}
body.l-barro .bp-hero h1.muy{font-size:clamp(36px,4vw,58px)}
.bp-l{display:block}
.bp-l.ac1{color:var(--bp-caramelo)}
.bp-l.ac2{color:var(--bp-marca)}
.bp-raya{display:inline-block;width:.78em;height:2px;background:var(--bp-cafe);vertical-align:.3em;margin:0 .2em}
.bp-l.ac1 .bp-raya{margin-left:0}
.bp-bots{display:flex;flex-wrap:wrap;gap:12px clamp(16px,2.8vw,40px);margin:0}
.bp-collage{position:relative;padding:0 clamp(40px,8vw,110px) clamp(40px,5vw,80px) clamp(30px,5vw,70px)}
.bp-collage.sin-asoma{padding-right:0}
body.l-barro .bp-collage figure{margin:0;overflow:hidden}
.bp-alta img{display:block;width:100%;aspect-ratio:.75;object-fit:cover}
body.l-barro .bp-asoma{position:absolute;right:0;top:9%;width:clamp(60px,7.8vw,110px);height:36%}
.bp-asoma img{width:100%;height:100%;object-fit:cover}
body.l-barro .bp-circulo{position:absolute;left:0;bottom:0;width:clamp(120px,12vw,176px);aspect-ratio:1;border-radius:50%;border:6px solid var(--bp-fondo)}
.bp-circulo img{width:100%;height:100%;object-fit:cover}
/* frase */
.bp-dicho{padding:clamp(40px,6vw,100px) 0 clamp(90px,10vw,160px)}
.bp-grande{position:relative;font:400 clamp(28px,3.35vw,48px)/1.22 'Playfair Display',Georgia,serif;text-indent:clamp(110px,18.6vw,268px);margin:0}
.bp-grande .bp-kick{position:absolute;left:4px;top:.85em;text-indent:0;margin:0}
/* servicios y proceso */
.bp-sv,.bp-proceso,.bp-trabajo{padding:0 0 clamp(90px,10vw,160px)}
.bp-cab{display:flex;align-items:flex-end;justify-content:space-between;gap:20px 40px;flex-wrap:wrap;margin:0 0 clamp(40px,4vw,60px)}
.bp-cab .bp-kick{padding-left:clamp(0px,7vw,108px)}
body.l-barro .bp-sv h2,body.l-barro .bp-proceso h2,body.l-barro .bp-trabajo h2,body.l-barro .bp-res h2,body.l-barro #faq h2{font-size:clamp(34px,3.35vw,48px);line-height:1.15;margin:0}
.bp-proceso h2,.bp-trabajo h2{margin-bottom:clamp(40px,4vw,60px)!important}
.bp-intro{max-width:46em;color:var(--bp-gris);margin:-20px 0 40px}
.bp-cols{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px clamp(30px,6vw,96px)}
.bp-cols.n4{grid-template-columns:repeat(4,minmax(0,1fr));gap:40px clamp(24px,3vw,48px)}
.bp-cols li{padding-left:15px}
.bp-num{display:block;font:400 11px/1 'Manrope',sans-serif;letter-spacing:.3em;margin:0 0 22px}
body.l-barro .bp-cols h3{font-size:24px;line-height:1.3;margin:0 0 14px}
.bp-cols p{font:300 17px/1.6 'Manrope',sans-serif;color:var(--bp-cafe);margin:0 0 12px}
.bp-mas{display:flex;gap:18px;align-items:baseline;flex-wrap:wrap}
.bp-mas b{font-weight:600}
.bp-mas a{font:500 11px/1.4 'Manrope',sans-serif;letter-spacing:.3em;text-transform:uppercase;color:var(--bp-marca);text-decoration:none;border-bottom:1px solid currentColor;padding-bottom:2px}
/* quiénes somos */
.bp-sobre{padding:0 0 clamp(90px,10vw,160px)}
.bp-sobre-g{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);gap:clamp(30px,5vw,80px);align-items:center}
.bp-sobre-g.sin-izq{grid-template-columns:minmax(0,1fr);max-width:900px;margin:0 auto}
.bp-logo-g{display:grid;place-items:center;padding:20px}
.bp-logo-g .logo,.bp-logo-g img{width:100%;max-width:400px;height:auto;max-height:none}
body.l-barro .bp-arco{margin:0;border-radius:999px 999px 0 0;overflow:hidden;max-width:460px;justify-self:center;width:100%}
.bp-arco img{width:100%;aspect-ratio:.8;object-fit:cover;border-radius:999px 999px 0 0}
body.l-barro .bp-sobre h2{font-size:clamp(34px,3.35vw,48px);line-height:1.22;margin:0 0 clamp(26px,3vw,40px)}
.bp-dos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px 40px}
.bp-dos:has(>div:only-child){grid-template-columns:minmax(0,1fr)}
.bp-p,.bp-it{font:300 17px/1.6 'Manrope',sans-serif;color:var(--bp-gris);margin:0 0 14px}
.bp-it{font-style:italic}
.bp-it b{font-weight:700;color:var(--bp-gris)}
/* galería */
.bp-galeria{columns:3;column-gap:clamp(14px,2vw,28px)}
.bp-galeria.c2{columns:2}.bp-galeria.c1{columns:1;max-width:900px}
body.l-barro .bp-galeria figure{break-inside:avoid;margin:0 0 clamp(14px,2vw,28px)}
.bp-galeria a{display:block;overflow:hidden}
.bp-galeria img{display:block;width:100%;height:auto;transition:transform .8s}
.bp-galeria figure:nth-child(4n+1) a,.bp-galeria figure:nth-child(4n+1) img{border-radius:999px 999px 0 0}
.bp-galeria a:hover img{transform:scale(1.03)}
.bp-galeria figcaption{font:italic 400 18px/1.3 'Playfair Display',Georgia,serif;margin-top:10px}
/* opiniones */
.bp-res{padding:0 0 clamp(90px,10vw,160px);text-align:center}
.bp-zz{display:block;width:min(294px,70%);height:auto;color:var(--bp-cafe);margin:0 auto 34px}
.bp-res h2{margin-bottom:clamp(40px,4vw,60px)!important}
.bp-ops{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px clamp(30px,4vw,60px);text-align:left}
.bp-ops.n1{grid-template-columns:minmax(0,1fr);max-width:820px;margin:0 auto;text-align:center}
.bp-ops.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
body.l-barro .bp-op{margin:0;padding:0 0 0 22px;border:0;border-left:1px solid var(--bp-linea);border-radius:0;background:none;box-shadow:none}
body.l-barro .bp-ops.n1 .bp-op{border:0;padding:0}
.bp-op p{font:italic 400 clamp(21px,1.7vw,25px)/1.45 'Playfair Display',Georgia,serif;color:var(--bp-cafe);margin:0}
body.l-barro .bp-op cite{display:block;margin-top:18px;font:500 11px/1.4 'Manrope',sans-serif;font-style:normal;letter-spacing:.3em;text-transform:uppercase;color:var(--bp-gris)}
.bp-cap img{max-width:100%;height:auto}
/* preguntas */
body.l-barro #faq{padding:0 0 clamp(90px,10vw,160px)}
body.l-barro #faq .wrap{max-width:1100px;padding:0 clamp(16px,5.6vw,80px)}
body.l-barro #faq h2{margin:0 0 clamp(30px,3vw,46px)}
body.l-barro #faq details{border:0;border-top:1px solid var(--bp-linea);padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
body.l-barro #faq details:last-of-type{border-bottom:1px solid var(--bp-linea)}
body.l-barro #faq summary{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:24px 0;font:400 clamp(20px,1.7vw,24px)/1.35 'Playfair Display',Georgia,serif;color:var(--bp-cafe);cursor:pointer;list-style:none}
body.l-barro #faq summary::-webkit-details-marker{display:none}
body.l-barro #faq summary::after{content:"+";flex:0 0 auto;font:300 28px/1 'Manrope',sans-serif;transition:transform .3s}
body.l-barro #faq details[open] summary::after{transform:rotate(45deg)}
body.l-barro #faq details p{font:300 17px/1.65 'Manrope',sans-serif;color:var(--bp-gris);margin:-6px 0 0;padding:0 0 26px;max-width:50em}
/* cierre */
.bp-contacto{position:relative;padding:clamp(90px,10vw,150px) 0;background:radial-gradient(circle at 26% 50%,color-mix(in srgb,var(--bp-caramelo) 22%,var(--bp-fondo)) 0,color-mix(in srgb,var(--bp-caramelo) 10%,var(--bp-fondo)) 28%,var(--bp-fondo) 62%);background-color:#F3EBE7}
.bp-ct-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(40px,6vw,100px);align-items:center;max-width:1040px;margin:0 auto}
.bp-ct-g.sin-form{grid-template-columns:minmax(0,1fr);max-width:560px}
.bp-ct-txt .bp-zz{margin:0;width:min(294px,100%)}
body.l-barro .bp-contacto h2{font-size:clamp(44px,4.6vw,66px);line-height:1.2;font-weight:500;color:#111111;margin:0 0 26px}
.bp-ct-kick{margin:34px 0 14px}
body.l-barro .bp-contacto h2 span{display:block;color:color-mix(in srgb,var(--bp-caramelo) 82%,#5A3A26)}
.bp-datos{margin:0 0 30px}
.bp-datos p{font:300 clamp(18px,1.6vw,24px)/1.5 'Manrope',sans-serif;color:var(--bp-cafe);margin:0 0 10px;overflow-wrap:anywhere}
.bp-datos span{color:var(--bp-gris)}
.bp-datos a{color:inherit;text-decoration:none}
.bp-datos a:hover{text-decoration:underline}
.bp-campos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:34px 24px}
.bp-campos label{display:flex;flex-direction:column;gap:10px;min-width:0}
.bp-campos label.ancho{grid-column:1/-1}
.bp-campos label>span{font:500 13px/1.2 'Manrope',sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#111111}
.bp-campos input,.bp-campos select,.bp-campos textarea{width:100%;border:0;border-bottom:1px solid #A9978C;background:transparent;padding:8px 2px 12px;font:300 17px/1.4 'Manrope',sans-serif;color:var(--bp-cafe);border-radius:0;outline:none}
.bp-campos input:focus,.bp-campos select:focus,.bp-campos textarea:focus{border-bottom-color:var(--bp-cafe)}
.bp-campos textarea{resize:vertical;min-height:70px}
.bp-enviar{display:block;width:100%;margin-top:50px;min-height:60px;border:0;background:color-mix(in srgb,var(--bp-caramelo) 78%,#5A3A26);color:#FFFFFF;font:700 14px/1 'Manrope',sans-serif;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;transition:background-color .25s}
.bp-enviar:hover{background:color-mix(in srgb,var(--bp-caramelo) 62%,#3A2618)}
/* pie */
body.l-barro .bp-pie{margin:0;border:0;background:var(--bp-fondo);color:var(--bp-gris);padding:clamp(50px,5vw,70px) 0 90px;text-align:center}
.bp-pie .bp-in{display:flex;flex-direction:column;align-items:center;gap:22px}
.bp-pie p{margin:0;font:400 12px/1.6 'Manrope',sans-serif;letter-spacing:.12em;text-transform:uppercase}
body.l-barro .bp-pie a:not(.pie-logo){background:none;border:0;padding:0;margin:0;min-height:0;color:inherit;text-decoration:underline}
body.l-barro .wa{background:var(--bp-marca);border-radius:0}
@media (prefers-reduced-motion:reduce){.bp-boton,.bp-galeria img,.bp-menu summary span,.bp-enviar,body.l-barro #faq summary::after{transition:none}}
@media (max-width:1000px){
  .bp-cols.n4{grid-template-columns:repeat(2,minmax(0,1fr))}
  .bp-ops,.bp-ops.n2{grid-template-columns:minmax(0,1fr);max-width:720px;margin:0 auto}
}
@media (max-width:860px){
  .bp-hero .bp-in{grid-template-columns:minmax(0,1fr)}
  .bp-collage{padding:0 clamp(40px,12vw,90px) clamp(50px,10vw,70px) clamp(24px,6vw,50px)}
  .bp-cols,.bp-cols.n4{grid-template-columns:minmax(0,1fr)}
  .bp-sobre-g,.bp-ct-g{grid-template-columns:minmax(0,1fr)}
  .bp-logo-g .logo,.bp-logo-g img{max-width:260px}
  .bp-arco{max-width:340px}
  .bp-galeria{columns:2}
}
@media (max-width:560px){
  .bp-marca{padding:9px 14px 6px}
  .bp-marca b{font-size:18px}
  .bp-marca small{font-size:7.5px}
  body.l-barro .bp-hero h1{font-size:clamp(38px,11vw,46px)}
  body.l-barro .bp-hero h1.largo{font-size:clamp(34px,9.6vw,40px)}
  body.l-barro .bp-hero h1.muy{font-size:clamp(30px,8.4vw,34px)}
  .bp-grande{text-indent:0;font-size:28px}
  .bp-grande .bp-kick{position:static;display:block;margin:0 0 14px}
  .bp-cab .bp-kick{padding-left:0}
  .bp-cols li{padding-left:0}
  .bp-dos{grid-template-columns:minmax(0,1fr)}
  .bp-campos{grid-template-columns:minmax(0,1fr)}
  .bp-galeria{column-gap:10px}
  body.l-barro .bp-galeria figure{margin-bottom:10px}
  .bp-galeria figcaption{font-size:15px}
}
`;
