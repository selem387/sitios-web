// Página del calendario de publicaciones. Pensada primero para celular: la liga llega por WhatsApp.
// Cuándo salen los planes solos (una sola vez): al cerrar la tercera publicación, al tocar Atrás o, en computadora, cuando
// el mouse sale por arriba. Además siempre están al final de la página y en el botón fijo de abajo.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const peso = (n) => `$${Number(n).toLocaleString('es-MX')}`;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

/** Color del negocio, oscurecido lo necesario para que el texto blanco encima se lea (contraste 4.5 o más). */
export function colorLegible(hex) {
  let c = (/^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#1f3d36').slice(1).match(/../g).map((x) => parseInt(x, 16));
  const lum = (v) => v.map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }).reduce((t, x, i) => t + x * [0.2126, 0.7152, 0.0722][i], 0);
  while (1.05 / (lum(c) + 0.05) < 4.5) c = c.map((x) => Math.floor(x * 0.93));
  return `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

function tarjetas(planes, { msi = false } = {}) {
  return `<div class="planes">${planes.map((p) => `<article class="plan${p.clave === 'anio' ? ' mejor' : ''}">
<h3>${esc(p.nombre)}${p.clave === 'anio' ? '<span class="sello">La más conveniente</span>' : ''}</h3>
<p class="precio"><b>${peso(p.al_mes)}</b> al mes</p>
<p class="cobro">${p.meses === 1 ? 'Pagas cada mes' : `Un solo pago de ${peso(p.total)}. Ahorras ${peso(p.ahorro)}`}</p>${msi && p.clave === 'anio' ? '\n<p class="cobro">O hasta 3 meses sin intereses con tarjeta de crédito</p>' : ''}
<p class="cada">${peso(p.por_publicacion)} por publicación</p>
<button type="button" class="elegir" data-plan="${p.clave}">Elegir ${esc(p.nombre.toLowerCase())}</button></article>`).join('')}</div>
<ul class="incluye"><li>Una publicación diaria en Facebook e Instagram</li><li>Videos, imágenes y textos hechos para tu negocio</li><li>Tú apruebas cada una antes de que salga</li><li>Tu primer mes va de regalo; el plan empieza después</li></ul>
<p class="aviso" role="status" hidden></p>`;
}

const FUENTES = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Figtree:wght@400;600;700&display=swap" rel="stylesheet">';

export function paginaCalendario(cal, planes, opciones = {}) {
  const [a, m] = cal.mes.split('-').map(Number);
  const mes = MESES[m - 1];
  const total = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const hueco = (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7; // la semana empieza en lunes
  const pubs = cal.publicaciones;
  const porDia = new Map(pubs.map((p, i) => [p.dia, i]));
  const videos = pubs.filter((p) => p.video).length;
  const semana = (d) => DIAS[(hueco + d - 1) % 7];
  const celdas = Array.from({ length: total }, (_, k) => {
    const d = k + 1, i = porDia.get(d), ini = d === 1 && hueco ? ` style="grid-column-start:${hueco + 1}"` : '';
    if (i === undefined) return `<div class="dia vacio"${ini}><span class="num">${d}</span><span class="foto"></span></div>`;
    const p = pubs[i];
    return `<button type="button" class="dia" data-i="${i}"${ini} aria-label="${semana(d)} ${d}, ver ${p.video ? 'video' : 'imagen'}"><span class="num">${d}</span><span class="foto"><img src="${esc(p.imagen)}" alt="" loading="${d < 22 ? 'eager' : 'lazy'}" decoding="async">${p.video ? '<svg class="tri" viewBox="0 0 10 12" aria-hidden="true"><path d="M0 0l10 6-10 6z"/></svg>' : ''}</span></button>`;
  }).join('');
  const datos = { token: cal.token, ejemplo: cal.token === 'ejemplo', pubs: pubs.map((p) => ({ ...p, fecha: `${semana(p.dia)} ${p.dia} de ${mes}` })) };
  const cuenta = videos === pubs.length ? 'todas con video' : videos ? `${videos} con video` : '';
  return `<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Publicaciones de ${esc(cal.negocio)} para ${mes}</title><meta name="description" content="Mira día por día las ${pubs.length} publicaciones de ${esc(cal.negocio)} para ${mes}."><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="${colorLegible(cal.color)}">
${FUENTES}<style>
:root{--c:${colorLegible(cal.color)};--tinta:#1c1d1b;--gris:#5b5e59;--linea:#dfe1dc;--fondo:#f7f8f5}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}[hidden]{display:none!important}
body{margin:0;background:var(--fondo);color:var(--tinta);font:400 17px/1.5 Figtree,system-ui,sans-serif;padding-bottom:calc(92px + env(safe-area-inset-bottom))}
body.fijo{overflow:hidden}h1,h2,h3,.num,.precio b{font-family:"Bricolage Grotesque",Figtree,sans-serif}
button{font:inherit;color:inherit;border:0;background:none;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
:focus-visible{outline:3px solid var(--c);outline-offset:3px}
.marco{max-width:1000px;margin:0 auto;padding:0 14px}
header{background:var(--c);color:#fff;padding:calc(26px + env(safe-area-inset-top)) 0 30px}
.quien{display:flex;align-items:center;gap:12px;font-weight:600}.quien img{height:44px;max-width:150px;object-fit:contain;background:#fff;border-radius:8px;padding:5px}
h1{font-size:clamp(34px,9.4vw,64px);line-height:1;letter-spacing:-.025em;font-weight:800;margin:16px 0 12px;text-wrap:balance}
header p{margin:0;font-size:18px;max-width:34em}
.semana,.mes{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
.semana{padding:20px 0 8px;color:var(--gris);font-size:15px;font-weight:600;text-align:center}.semana span span{display:none}
.dia{display:block;width:100%;text-align:center;transition:transform .2s}
.foto{position:relative;display:block;aspect-ratio:4/5;border-radius:7px;overflow:hidden;background:#e7e9e4}
.dia img{width:100%;height:100%;object-fit:cover;display:block}
.dia .num{display:block;font-weight:600;font-size:16px;line-height:1.5}
.vacio .foto{background:none;border:1px solid var(--linea)}.vacio .num{color:var(--gris)}
.tri{position:absolute;right:5px;bottom:5px;width:11px;height:13px;fill:#fff;filter:drop-shadow(0 0 2px #000a)}
.visto .foto::after{content:"";position:absolute;inset:0;border:3px solid var(--c);border-radius:7px;box-shadow:inset 0 0 0 2px #fff}
.nota{color:var(--gris);font-size:16px;margin:14px 0 0}
#planes{padding-top:56px;scroll-margin-top:10px}h2{font-size:clamp(30px,7vw,44px);line-height:1.05;letter-spacing:-.02em;font-weight:800;margin:0 0 20px}
.planes{display:grid;gap:14px}.plan{background:#fff;border:1px solid var(--linea);border-radius:14px;padding:20px;display:flex;flex-direction:column}
.plan h3{margin:0;font-size:22px;font-weight:600;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;line-height:1.2}
.sello{font:700 15px/1.2 Figtree,sans-serif;background:#ffe08a;color:#2b2100;border-radius:6px;padding:4px 8px}
.precio{margin:8px 0 0;font-size:18px}.precio b{font-size:42px;font-weight:800;letter-spacing:-.02em;line-height:1.1}
.cobro,.cada{margin:4px 0 0}.cada{font-weight:600}.plan .elegir{margin-top:16px}
.elegir,.cta{min-height:50px;border-radius:10px;padding:10px 18px;font-weight:700;border:2px solid var(--c);color:var(--c);background:#fff;width:100%}
.mejor{background:var(--c);color:#fff;border-color:var(--c)}.mejor .elegir{border-color:#fff}
.incluye{margin:20px 0 0;padding:0;list-style:none;display:grid;gap:8px}.incluye li{padding-left:28px;position:relative}
.incluye li::before{content:"";position:absolute;left:4px;top:6px;width:7px;height:12px;border:solid var(--c);border-width:0 3px 3px 0;transform:rotate(45deg)}
.aviso{margin:18px 0 0;padding:14px 16px;border-radius:10px;background:#fff3c9;color:#2b2100;font-weight:600}
.barra{position:fixed;left:0;right:0;bottom:0;z-index:5;background:#fff;border-top:1px solid var(--linea);padding:12px 14px calc(12px + env(safe-area-inset-bottom))}
.cta{display:block;max-width:560px;margin:0 auto;background:var(--c);color:#fff;font-size:18px;min-height:54px}
dialog{border:0;padding:0;margin:0;color:var(--tinta);background:#fff;max-width:none;max-height:none}dialog::backdrop{background:#0e100ecc}
#ver{width:100%;height:100dvh}#ver[open]{display:grid;grid-template-rows:auto minmax(0,1fr)}
.tope{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:calc(8px + env(safe-area-inset-top)) 8px 8px 16px}
.tope strong{font:600 20px/1.2 "Bricolage Grotesque",sans-serif}.tope strong::first-letter{text-transform:uppercase}
.redondo{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;flex:none}.redondo svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.cuerpo{overflow:auto;overscroll-behavior:contain;padding-bottom:calc(20px + env(safe-area-inset-bottom))}
.medio{position:relative;background:#14150f;display:grid;place-items:center;height:min(64dvh,125vw);touch-action:pan-y}
.medio img,.medio video{width:100%;height:100%;object-fit:contain;display:block}
.medio .redondo{position:absolute;top:50%;margin-top:-23px;background:#fff;box-shadow:0 1px 6px #0005}.ant{left:10px}.sig{right:10px}.redondo:disabled{visibility:hidden}
.texto{padding:18px 16px 0;max-width:62ch}.texto p{margin:0;white-space:pre-line;overflow-wrap:anywhere}.en{color:var(--gris);font-size:16px;margin-bottom:8px!important}
#oferta{width:100%;max-height:94dvh;margin-top:auto;border-radius:18px 18px 0 0;overflow:auto;padding:6px 16px calc(22px + env(safe-area-inset-bottom));background:var(--fondo)}
#oferta .tope{padding:8px 0 4px;align-items:flex-start}#oferta h2{margin:8px 0 12px;font-size:32px}
@media(hover:hover){.dia:not(.vacio):hover{transform:scale(1.04);z-index:1}.elegir:hover,.cta:hover{filter:brightness(.94)}}
@media(min-width:760px){.marco{padding:0 28px}.semana,.mes{gap:12px}.semana{font-size:16px;text-align:left}.semana span span{display:inline}.dia{text-align:left}.foto,.visto .foto::after{border-radius:10px}.dia .num{font-size:19px}.tri{width:18px;height:21px;right:11px;bottom:11px}
.planes{grid-template-columns:repeat(3,1fr)}.elegir{margin-top:auto!important}.cada{margin-bottom:18px}.incluye{grid-template-columns:1fr 1fr}
#ver{width:min(980px,94vw);height:min(720px,92dvh);margin:auto;border-radius:16px;overflow:hidden}.cuerpo{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);padding:0}.medio{height:100%;min-height:0}.texto{padding:20px 26px;overflow:auto}
#oferta{width:min(960px,94vw);margin:auto;border-radius:18px;padding:14px 28px 28px}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style></head><body>
<header><div class="marco"><div class="quien">${cal.logo ? `<img src="${esc(cal.logo)}" alt="${esc(cal.negocio)}">` : `<span>${esc(cal.negocio)}</span>`}</div>
<h1>Tu ${mes} ya está listo</h1><p>${pubs.length} publicaciones${cuenta ? `, ${cuenta}` : ''}. Toca un día para verla.</p></div></header>
<main class="marco"><div class="semana" aria-hidden="true">${DIAS.map((d) => `<span>${d[0].toUpperCase()}<span>${d.slice(1)}</span></span>`).join('')}</div>
<div class="mes">${celdas}</div>${videos ? '<p class="nota">Las que tienen un triángulo son videos.</p>' : ''}
<section id="planes"><h2>Sigue publicando todos los días</h2>${tarjetas(planes, opciones)}</section></main>
<div class="barra"><button type="button" class="cta" id="quiero">Quiero estas publicaciones</button></div>
<dialog id="ver" aria-labelledby="fecha"><div class="tope"><strong id="fecha"></strong><button type="button" class="redondo" data-cerrar aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>
<div class="cuerpo"><div class="medio"><div id="pieza" style="display:contents"></div><button type="button" class="redondo ant" aria-label="Día anterior"><svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg></button><button type="button" class="redondo sig" aria-label="Día siguiente"><svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg></button></div>
<div class="texto"><p class="en"></p><p id="copy"></p></div></div></dialog>
<dialog id="oferta" aria-labelledby="ofertat"><div class="tope"><h2 id="ofertat">Elige tu plan</h2><button type="button" class="redondo" data-cerrar aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>${tarjetas(planes, opciones)}</dialog>
<script>(()=>{
const D=${json(datos)},$=(s,r=document)=>r.querySelector(s),$$=(s)=>[...document.querySelectorAll(s)];
const ver=$('#ver'),oferta=$('#oferta'),vistos=new Set(),NOMBRE={facebook:'Facebook',instagram:'Instagram',tiktok:'TikTok',youtube:'YouTube',x:'X'};
let k=0,ofrecido=false,guardia=false;
const avisa=(ev)=>fetch('/calendario/'+D.token+'/evento',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(ev),keepalive:true}).then(r=>r.ok?r.json():Promise.reject(r.status));
const anota=(ev)=>{avisa(ev).catch(()=>{})};
anota({tipo:'abierto'});
const lista=(r)=>{const n=r.map(x=>NOMBRE[x]||x);return n.length>1?n.slice(0,-1).join(', ')+' y '+n.at(-1):n[0]};
function pinta(i){k=i;const p=D.pubs[i],z=$('#pieza');
  $('#fecha').textContent=p.fecha;$('.en').textContent='Se publica en '+lista(p.redes);$('#copy').textContent=p.texto;z.textContent='';
  const e=document.createElement(p.video?'video':'img');
  if(p.video){Object.assign(e,{poster:p.imagen,muted:true,loop:true,playsInline:true,controls:true,preload:'auto'});e.setAttribute('playsinline','');e.src=p.video}else{e.src=p.imagen;e.alt='Publicación del '+p.fecha}
  z.append(e);if(p.video)e.play().catch(()=>{});
  $('.ant').disabled=i===0;$('.sig').disabled=i===D.pubs.length-1;$('.cuerpo').scrollTop=0;$('.texto').scrollTop=0;
  if(!vistos.has(i)){vistos.add(i);$('[data-i="'+i+'"]').classList.add('visto');anota({tipo:'dia',dia:p.dia})}}
// Atrás: con algo abierto lo cierra; sin nada abierto, la primera vez enseña los planes y la segunda sí sale.
function abre(d){if(d.open)return;d.showModal();document.body.classList.add('fijo');history.pushState({capa:1},'')}
function cierra(d,porAtras){if(!d.open)return;d.close();$('#pieza').textContent='';document.body.classList.remove('fijo');
  if(!porAtras)history.back();
  if(d===ver&&vistos.size>=3)setTimeout(ofrece,350)}
function planes(){ofrecido=true;abre(oferta);oferta.scrollTop=0;anota({tipo:'planes'})}
function ofrece(){if(!ofrecido&&!ver.open&&!oferta.open)planes()}
let ignora=0;
const back=history.back.bind(history);history.back=()=>{ignora++;back()};
addEventListener('popstate',()=>{if(ignora){ignora--;return}
  const d=ver.open?ver:oferta.open?oferta:null;if(d)return cierra(d,true);
  if(guardia){guardia=false;if(!ofrecido)planes();else back()}});
addEventListener('pointerdown',()=>{if(!guardia&&!ofrecido&&!ver.open&&!oferta.open){guardia=true;history.pushState({guardia:1},'')}},{once:true});
$$('.dia[data-i]').forEach(b=>b.onclick=()=>{pinta(+b.dataset.i);abre(ver)});
$$('[data-cerrar]').forEach(b=>b.onclick=()=>cierra(b.closest('dialog')));
[ver,oferta].forEach(d=>{d.addEventListener('cancel',e=>{e.preventDefault();cierra(d)});d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)cierra(d)}})});
const mueve=(n)=>{const i=k+n;if(i>=0&&i<D.pubs.length)pinta(i)};
$('.ant').onclick=()=>mueve(-1);$('.sig').onclick=()=>mueve(1);
ver.addEventListener('keydown',e=>{if(e.target.tagName==='VIDEO')return;if(e.key==='ArrowLeft')mueve(-1);if(e.key==='ArrowRight')mueve(1)});
let x0=null,y0=0;const medio=$('.medio');medio.addEventListener('touchstart',e=>{x0=e.touches.length===1?e.touches[0].clientX:null;y0=e.touches[0].clientY},{passive:true});
medio.addEventListener('touchend',e=>{if(x0===null)return;const t=e.changedTouches[0],dx=t.clientX-x0;if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(t.clientY-y0))mueve(dx<0?1:-1);x0=null});
document.documentElement.addEventListener('mouseleave',e=>{if(e.clientY<=0&&vistos.size&&matchMedia('(hover:hover)').matches)ofrece()});
$('#quiero').onclick=planes;
new IntersectionObserver((v,o)=>{if(v[0].isIntersecting){ofrecido=true;o.disconnect();anota({tipo:'planes'})}},{threshold:.35}).observe($('#planes .planes'));
$$('.elegir').forEach(b=>b.onclick=async()=>{const caja=b.closest('#oferta,#planes'),av=$('.aviso',caja);let t;
  $$('.elegir').forEach(x=>x.disabled=true);
  try{const r=await avisa({tipo:'plan',plan:b.dataset.plan});if(r.pago){location.href=r.pago;return}
    t=D.ejemplo?'Esta es una muestra. En la página de tu negocio, aquí sigue el pago.':'Anotamos tu plan. Contéstanos por WhatsApp y lo dejamos activo.'}
  catch{t='No se pudo guardar tu plan. Revisa tu conexión y vuelve a tocar el botón.'}
  $$('.elegir').forEach(x=>x.disabled=false);av.textContent=t;av.hidden=false;av.scrollIntoView({block:'nearest',behavior:'smooth'})});
})()</script></body></html>`;
}

/** Página corta de aviso (pago recibido, liga que ya no aplica). */
export const paginaAviso = (titulo, texto, extra = '') => `<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">${extra}<title>${esc(titulo)}</title>${FUENTES}</head><body style="font:18px/1.5 Figtree,system-ui,sans-serif;max-width:30em;margin:16vh auto;padding:0 20px;color:#1c1d1b"><h1 style="font:800 34px/1.1 'Bricolage Grotesque',sans-serif">${esc(titulo)}</h1><p>${esc(texto)}</p></body></html>`;

export const paginaNoEsta = () => `<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Calendario no encontrado</title>${FUENTES}</head><body style="font:18px/1.5 Figtree,system-ui,sans-serif;max-width:30em;margin:16vh auto;padding:0 20px;color:#1c1d1b"><h1 style="font:800 34px/1.1 'Bricolage Grotesque',sans-serif">No encontramos este calendario</h1><p>Revisa que la liga esté completa o vuelve a abrirla desde el mensaje de WhatsApp.</p></body></html>`;
