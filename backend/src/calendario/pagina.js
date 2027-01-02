// Página del calendario de publicaciones. Pensada primero para celular: la liga llega por WhatsApp.
// Cuándo salen los planes solos (una sola vez): al cerrar la tercera publicación, al tocar Atrás o, en computadora, cuando
// el mouse sale por arriba. Además siempre están al final de la página y en el botón fijo de abajo.
import { avisoConectar, sumarDias } from '../mes/fechas.js';
import { horaDicha } from '../mes/horarios.js';
import { NOMBRE_RED, mensualDe, peso } from '../prospectos/oferta.js';
import { pasosEnOrden } from '../prospectos/que_primero.js';
import { limiteEnPagina } from './precio_del_dia.js';
import { accionesDelDia } from './guardar.js';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

/** Color del negocio, oscurecido lo necesario para que el texto blanco encima se lea (contraste 4.5 o más). */
export function colorLegible(hex) {
  let c = (/^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#1f3d36').slice(1).match(/../g).map((x) => parseInt(x, 16));
  const lum = (v) => v.map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }).reduce((t, x, i) => t + x * [0.2126, 0.7152, 0.0722][i], 0);
  while (1.05 / (lum(c) + 0.05) < 4.5) c = c.map((x) => Math.floor(x * 0.93));
  return `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

/** El primer mes de un calendario, para decir "Tu enero ya está hecho". Si sus fechas cuentan desde que eligió su página, no es un mes del año. */
const primerMes = (cal) => (cal.flotante ? 'primer mes' : MESES[Number(cal.mes.slice(5, 7)) - 1]);
// Texto de cierre (23-dic-2026, Sebastián por voz: "te generamos las publicaciones gratuitamente, pero no que las publicamos").
const gancho = (cal) => ({ titulo: `Tu ${primerMes(cal)} ya está hecho. Solo falta publicarlo.`,
  bajada: `Hicimos tus ${cal.publicaciones.length} publicaciones sin costo. Elige tu plan y nosotros las publicamos en tu Facebook e Instagram. Tú apruebas cada una antes de que salga.` });

/** Hasta cuándo valen los precios que está viendo, o que ya son los normales. */
const limite = (o) => { if (!o) return ''; const l = limiteEnPagina(o); return `<p class="limite">${l.fuerte ? `<b>${esc(l.fuerte)}</b>` : ''}${esc(l.resto)}</p>`; };
/** Solo en el negocio de prueba: verlo como si ya hubiera pasado la medianoche. */
const otroDia = (cal, o) => (o ? `<form method="post" action="/calendario/${esc(cal.token)}/dia" class="otrodia"><input type="hidden" name="a" value="${o.dia ? 'manana' : 'hoy'}"><button>${o.dia ? 'Ver cómo quedan los precios mañana' : 'Volver a los precios de hoy'}</button></form>` : '');
// Los precios cambian a la medianoche: la página se pide otra vez sola. Se cuenta desde lo que dijo el servidor, no con el reloj del celular.
const ACABA = (o) => `const FIN=${o?.dia ? `Date.now()+${Math.ceil(o.resta) + 1500}` : 0},acabo=()=>FIN>0&&Date.now()>=FIN,otra=(h)=>{const u=new URL(location.href);u.searchParams.set('v',Date.now());u.hash=h||'';location.replace(u)};`;
/** Los planes, el más largo primero. o: precio_del_dia.oferta(). gratisHasta: solo quien eligió mes a mes cuando empezaba gratis (oferta.js), la fecha de su primer cobro. */
function tarjetas(cal, planes, { gratisHasta = '', ancla = '', o = null } = {}) {
  const mes = primerMes(cal);
  const dice = (p) => (p.meses > 1 ? ['en un solo pago', `Con tu ${mes} de regalo`, `Son ${p.con_regalo.meses} meses a ${peso(p.con_regalo.al_mes)} cada uno. ${p.clave === 'anio' && p.con_regalo.ahorro > 0 ? `Ahorras ${peso(p.con_regalo.ahorro)} contra pagar mes a mes.` : ''}`]
    : gratisHasta ? ['al mes', 'Hoy no pagas nada', `Tu primer cobro es el ${gratisHasta}.`] : ['hoy', `Por publicar tu ${mes}`, `Después, ${peso(p.total)} cada mes.`]);
  return `${limite(o)}<div class="planes">${[...planes].sort((a, b) => b.meses - a.meses).map((p) => { const [cuando, que, cuenta] = dice(p); return `<article class="plan${p.conviene ? ' mejor' : ''}">
<h3>${esc(p.nombre)}${p.conviene ? '<span class="sello">El que más conviene</span>' : ''}</h3>
<p class="precio"><b>${peso(p.total)}</b> ${cuando}</p>${o?.dia && p.normal > p.total ? `\n<p class="manana">Mañana cuesta ${peso(p.normal)}</p>` : ''}
<p class="cada">${esc(que)}</p>
<p class="cobro">${esc(cuenta.trim())}</p>
<button type="button" class="elegir" data-plan="${p.clave}" data-total="${p.total}" aria-label="Publicar mi ${mes}, plan ${esc(p.nombre.toLowerCase())}">Publicar mi ${mes}</button></article>`; }).join('')}</div>
<ul class="incluye"><li>Una publicación diaria en Facebook e Instagram</li><li>Videos, imágenes y textos hechos para tu negocio</li><li>1 año y 3 meses no se renuevan solos</li><li>Mes a mes, cancelas cuando quieras</li></ul>
${unaRed({ gratisHasta, ancla })}
<p class="aviso" role="status" hidden></p>`;
}

/** La segunda opción: una sola red. Cerrada y debajo de los tres planes, para que la abra solo quien piense que es mucho (28-dic-2026). */
const unaRed = ({ gratisHasta, ancla }) => { const t = peso(mensualDe('diario', 1)); return `<details class="unared"${ancla ? ` id="${ancla}"` : ''}><summary>¿${peso(mensualDe('diario'))} al mes es mucho por ahora?</summary>
<p><b>Publica en una sola red por ${t} al mes.</b> Son las mismas publicaciones, una diaria, en la red que tú elijas. ${gratisHasta ? `Hoy no pagas nada; tu primer cobro es el ${esc(gratisHasta)}.` : `Pagas ${t} hoy y ${t} cada mes.`} Cancelas cuando quieras.</p>
<p class="cual">¿En cuál quieres publicar?</p><div class="dos">${Object.entries(NOMBRE_RED).map(([red, nombre]) => `<button type="button" class="elegir" data-plan="una_${red}" aria-label="Publicar solo en ${nombre}, ${t} al mes">Solo en ${nombre}</button>`).join('')}</div></details>`; };

// Los pasos de la liga única (prospectos/recorrido.js), arriba de sus publicaciones y de los planes.
const pasosHtml = (aqui, primero = null) => { const pasos = pasosEnOrden(primero), k = pasos.findIndex(([c]) => c === aqui); return `<ol class="rec" aria-label="Pasos">${pasos.map(([, t], i) => (i === k ? `<li class="aqui" aria-current="step">${t}</li>` : `<li${i < k ? ' class="ya"' : ''}>${t}${i < k ? ' ✓' : ''}</li>`)).join('')}</ol>`; };
const CSS_PLANES = `.planes{display:grid;gap:14px}.plan{background:#fff;border:1px solid var(--linea);border-radius:14px;padding:20px;display:flex;flex-direction:column}
.plan h3{margin:0;font-size:22px;font-weight:600;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;line-height:1.2}
.sello{font:700 15px/1.2 Figtree,sans-serif;background:#ffe08a;color:#2b2100;border-radius:6px;padding:4px 8px}
.precio{margin:8px 0 0;font-size:18px}.precio b{font-size:42px;font-weight:800;letter-spacing:-.02em;line-height:1.1}
.limite{margin:0 0 18px;max-width:44em}.manana{margin:2px 0 6px}.cobro,.cada{margin:4px 0 0}.cada{font-weight:600}.plan .elegir{margin-top:16px}
.elegir,.cta{min-height:50px;border-radius:10px;padding:10px 18px;font-weight:700;border:2px solid var(--c);color:var(--c);background:#fff;width:100%}
.mejor{background:var(--c);color:#fff;border-color:var(--c)}.mejor .elegir{border-color:#fff}
.incluye{margin:20px 0 0;padding:0;list-style:none;display:grid;gap:8px}.incluye li{padding-left:28px;position:relative}
.incluye li::before{content:"";position:absolute;left:4px;top:6px;width:7px;height:12px;border:solid var(--c);border-width:0 3px 3px 0;transform:rotate(45deg)}
.unared{margin-top:26px;border-top:1px solid var(--linea);padding-top:8px;max-width:640px}.unared summary{cursor:pointer;padding:12px 0;font-weight:600;text-decoration:underline;text-underline-offset:4px}
.unared p{margin:4px 0 14px}.unared .cual{margin:0 0 10px;font-weight:600}.unared .dos{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding-bottom:8px}.unared .elegir{margin:0!important}
.aviso{margin:18px 0 0;padding:14px 16px;border-radius:10px;background:#fff3c9;color:#2b2100;font-weight:600}
@media(min-width:760px){.planes{grid-template-columns:repeat(3,1fr)}.elegir{margin-top:auto!important}.cobro{margin-bottom:18px}.incluye{grid-template-columns:1fr 1fr}}`;
const FUENTES = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Figtree:wght@400;600;700&display=swap" rel="stylesheet">';

// Las fotos del negocio (mes/fotos_dueno.js): el texto y el botón para agregar más van en la ventana de cada publicación.
const agregaFotos = (f) => `<div class="pidefotos" id="pidef" hidden><p id="pidet">${esc(f.texto)}</p><label class="elegir lleno" for="fotos">Agregar fotos</label><input id="fotos" type="file" accept="image/jpeg,image/png,image/webp" multiple><p class="va" role="status" aria-live="polite" hidden></p><div class="minis"></div></div>`;
// Manda las fotos que escoge, de tres en tres, sin salir de donde está. Se achican en el celular: una de 8 MB se manda en unos cientos de KB.
const SUBE_CSS = '.minis{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:10px;margin-top:14px}.minis:empty{display:none}.minis div{font-size:15px;line-height:1.3;color:#5b5e59}.minis img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;display:block;margin-bottom:4px;opacity:.6}.minis .ya img{opacity:1}.minis .ya span{color:#1d6b3a;font-weight:600}.minis .mal span{color:#9c2a1c;font-weight:600}input[type=file]{position:absolute;opacity:0;width:1px;height:1px}label:has(+input:focus-visible){outline:3px solid var(--c);outline-offset:3px}label.no{opacity:.5;pointer-events:none}';
export const SUBE = `const subeFotos=(z,url,{su='tu',alTerminar=()=>{}}={})=>{const inp=z.querySelector('input[type=file]'),va=z.querySelector('.va'),minis=z.querySelector('.minis'),lab=z.querySelector('label');let bien=0;
const di=(t)=>{va.hidden=false;va.textContent=t};
const chica=async(f)=>{try{const u=URL.createObjectURL(f),i=new Image();i.src=u;await i.decode();const e=Math.min(1,2400/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(i.naturalWidth*e);c.height=Math.round(i.naturalHeight*e);c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.88));return b&&b.size<f.size?b:f}catch{return f}};
const manda=async(f)=>{const d=document.createElement('div'),i=document.createElement('img'),s=document.createElement('span');i.alt='';i.src=URL.createObjectURL(f);s.textContent='Mandando';d.append(i,s);minis.append(d);
try{const b=new FormData();b.append('foto',await chica(f),'foto.jpg');const r=await fetch(url,{method:'POST',headers:{accept:'application/json'},body:b}),j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'No llegó. Vuelve a escogerla.');bien++;d.className='ya';s.textContent='Lista';return true}catch(e){d.className='mal';s.textContent=e instanceof TypeError?'No llegó. Revisa tu conexión y vuelve a escogerla.':e.message;return false}};
inp.onchange=async()=>{const l=[...inp.files];if(!l.length)return;inp.disabled=true;lab.classList.add('no');di('Mandando las fotos. No cierres esta página.');let mal=0;
const cola=[...l],uno=async()=>{for(let f;f=cola.shift();)if(!await manda(f))mal++};await Promise.all([uno(),uno(),uno()]);
inp.value='';inp.disabled=false;lab.classList.remove('no');lab.textContent='Agregar más fotos';
di(bien?'¡Gracias! Recibimos '+(bien===1?'una foto':bien+' fotos')+'. Vamos a rehacer algunas de '+su+'s publicaciones con '+(bien===1?'ella':'ellas')+' y las '+(su==='su'?'verán':'vas a ver')+' en '+su+' calendario.'+(mal?' '+(mal===1?'Una no se pudo; abajo dice por qué.':mal+' no se pudieron; abajo dice por qué.'):''):'No se pudo con '+(l.length===1?'esa foto':'esas fotos')+'. Abajo dice por qué.');alTerminar(bien)}};`;
const masFotos = (f) => (f.estado === 'pedir' ? ''
  : f.estado === 'recibidas' ? '<section class="mas"><h2>Ya tenemos tus fotos</h2><p>Estamos rehaciendo algunas de tus publicaciones con ellas. Mientras, ves las de antes.</p></section>'
    : f.dias.length ? `<section class="mas"><h2>${f.dias.length === 1 ? 'Rehicimos una publicación' : `Rehicimos ${f.dias.length} publicaciones`} con tus fotos</h2><p>${f.dias.length === 1 ? 'Es la que dice' : 'Son las que dicen'} "Nueva" en tu calendario.</p></section>` : '<section class="mas"><h2>Ya tenemos tus fotos</h2><p>Las vamos a usar en tus próximas publicaciones.</p></section>');

/** Donde manda sus fotos. x: { usadas, total, que, pide, estado, recibidas } */
export const paginaFotos = (cal, x) => SUELTA('Mándanos más fotos', `${x.prueba ? '<p class="prueba">Prueba: así lo ve el negocio. <a href="/negocios/prueba">Volver a los pasos de la prueba</a></p>' : ''}<h1>Mándanos más fotos de tu negocio</h1>
<p>${x.estado === 'pedir' && x.usadas ? `Hicimos tus publicaciones con ${x.usadas === 1 ? 'la única foto que encontramos' : `las ${x.usadas} fotos que encontramos`}. ` : ''}Con unas ${x.pide} más rehacemos gratis algunas, para que tengan más variedad.</p>
<ul class="tips"><li>Sirven las de tu celular: ${esc(x.que)}.</li><li>Con buena luz y sin letras encima. Las capturas de pantalla no sirven.</li></ul>
<form id="f" method="post" enctype="multipart/form-data"><label class="b" for="fotos">Escoger fotos</label><input id="fotos" name="foto" type="file" accept="image/jpeg,image/png,image/webp" multiple required><noscript><button class="b">Mandar</button></noscript></form>
<p class="va" role="status" aria-live="polite" hidden></p><div class="minis"></div><p id="fin" hidden><a class="b s" href="/calendario/${esc(cal.token)}">Volver a mis publicaciones</a></p>
<script>${SUBE}
subeFotos(document.querySelector('main')||document.body,location.pathname,{alTerminar:(k)=>{document.getElementById('fin').hidden=!k}})</script>`,
{ color: cal.color, css: `${SUBE_CSS}.tips{list-style:disc;padding-left:22px;margin:0 0 22px}.tips li{border:0;padding:2px 0}.tips li::before{display:none}.va{margin-top:22px;font-weight:600}#fin{margin-top:22px}` });

/** Cómo va lo que sale solo en sus redes (publicar_clientes.js, estado). */
const saleHtml = (s) => `<br><b>Sus redes.</b> ${esc(s.redes)}<br>Lo aprobado sale a las ${esc(s.hora)}, hora de Mérida.${s.salieron.length ? `<br>Ya salieron: ${s.salieron.map((x) => `${x.dia}${Object.entries(x.ligas || {}).filter(([, u]) => /^https:\/\//.test(u || '')).map(([red, u]) => ` <a href="${esc(u)}" rel="noopener noreferrer" target="_blank">${esc(red)}</a>`).join('')}`).join(', ')}.` : ''}${s.saliendo.length ? `<br>Está saliendo: ${s.saliendo.join(', ')}.` : ''}${s.problemas.map((x) => `<br>Problema con la del ${x.dia}: ${esc(x.error)}`).join('')}${s.tarde.length ? `<br>Aprobadas después de su hora, no salieron: ${s.tarde.join(', ')}.` : ''}`;
/** Lo que abrió y decidió el dueño, para el equipo (clientes.js, resumen). */
const resumenHtml = (r) => { const l = (d) => d.join(', '); return `</div></div><div class="equipo falta"><div class="marco"><b>${r.abierto ? `La abrió por primera vez el ${esc(r.abierto)}, hora de Mérida.` : 'El dueño todavía no la abre.'}</b>
<br>Vio ${r.vistas.length} de ${r.total}${r.vistas.length ? `: ${l(r.vistas)}` : ''}.<br>Aprobó ${r.aprobadas.length}${r.aprobadas.length ? `: ${l(r.aprobadas)}` : ''}.${r.no.length ? `<br>No quiere que salgan: ${l(r.no)}.` : ''}${r.textos.length ? `<br>Les cambió el texto: ${l(r.textos)}.` : ''}${r.cambios.map((c) => `<br>Pidió un cambio en la del ${c.dia}: «${esc(c.nota)}»`).join('')}${r.faltan.length ? `<br>Le faltan por decidir ${r.faltan.length}.` : '<br>Ya decidió todas.'}${r.sale ? saleHtml(r.sale) : ''}`; };
// Quedarse con una publicación (guardar.js y descargar.js): solo en los negocios que llegaron por el anuncio.
const GUARDA_CSS = '.guarda{margin-bottom:10px}.guarda .par{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:10px}.guarda .elegir{display:grid;place-items:center;margin-top:0!important;line-height:1.2;text-align:center;text-decoration:none}.guarda [aria-busy=true]{opacity:.65}.guarda .dice{min-height:1.5em;margin-top:8px;font-weight:600}.guarda .otra{display:inline-flex;align-items:center;min-height:46px;color:inherit;font-weight:600;text-underline-offset:4px}';
const GUARDA = '<div class="guarda"><div class="par"><a class="elegir lleno baja" href="#">Guardar</a><button type="button" class="elegir copia">Copiar texto</button></div><p class="dice" role="status" aria-live="polite"></p><a class="otra" href="#" hidden>Compartir</a></div>';

const MARCA = (p) => `<i class="marca ${p.publicada ? 'aprobada' : esc(p.decision)}">${p.publicada ? p.va || 'Publicada' : { aprobada: 'Aprobada', no: 'No sale', cambio: 'Cambio' }[p.decision] || ''}</i>`;
/**
 * Tres formas de la misma página: la del negocio antes de contratar (ver y elegir plan); la del cliente (aprobar sus
 * publicaciones); y la del equipo, que se ve como la primera pero no cuenta visitas ni elige plan. Con sesión de operador,
 * además modifica su texto o su video. fotos: con cuántas se hicieron y si mandó más (mes/fotos_dueno.js). haciendo: los días cuyo video se está regenerando. guarda: puede descargar cada una y copiar su texto. rec: va en la liga única, { paso, primero, sigue: { url, boton } }; ahí los planes van en su propio paso.
 */
export function paginaCalendario(cal, planes, { equipo = false, operador = false, cliente = false, adelanto = false, prueba = false, rec = null, revisa = null, espera = false, haciendo = [], ofertas = null, tendencias = {}, fotos = null, oferta = null, soloAprobar = false, resumen = null, guarda = false } = {}) {
  // Las fechas: un mes completo (los de antes) o 30 días desde que el negocio aceptó su página. Si todavía no acepta, van por número.
  const [a, m] = cal.mes.split('-').map(Number), sinFecha = cal.flotante && !cal.inicio;
  const mes = cal.flotante ? '' : MESES[m - 1];
  const uno = cal.flotante ? cal.inicio : `${cal.mes}-01`;
  const total = cal.flotante ? 30 : new Date(Date.UTC(a, m, 0)).getUTCDate();
  const hueco = sinFecha ? 0 : (new Date(`${uno}T00:00:00Z`).getUTCDay() + 6) % 7; // la semana empieza en lunes
  const fechaN = (d) => { const f = sumarDias(uno, d - 1); return { d: Number(f.slice(8)), mes: MESES[Number(f.slice(5, 7)) - 1] }; };
  const letrero = (d) => { if (sinFecha) return d; const f = fechaN(d); return cal.flotante && (d === 1 || f.d === 1) ? `${f.d} <small>${f.mes.slice(0, 3)}</small>` : f.d; };
  const larga = (d) => { if (sinFecha) return `día ${d}`; const f = fechaN(d); return `${semana(d)} ${f.d} de ${f.mes}`; };
  // Con agenda, cada una va en su fecha y no en el orden de su número (que es el que se manda al decidir).
  const agenda = cal.flotante && !sinFecha ? cal.agenda || {} : {}, lugar = (p) => (agenda[p.dia]?.f ? Math.round((Date.parse(agenda[p.dia].f) - Date.parse(uno)) / 86400e3) + 1 : p.dia);
  const pubs = [...cal.publicaciones].sort((x, y) => lugar(x) - lugar(y));
  const porDia = new Map(pubs.map((p, i) => [lugar(p), i]));
  const videos = pubs.filter((p) => p.video).length;
  const semana = (d) => DIAS[(hueco + d - 1) % 7];
  const nuevas = new Set(fotos?.estado === 'listas' ? fotos.dias : []);
  const celdas = Array.from({ length: total }, (_, k) => {
    const d = k + 1, i = porDia.get(d), ini = d === 1 && hueco ? ` style="grid-column-start:${hueco + 1}"` : '';
    if (i === undefined) return `<div class="dia vacio"${ini}><span class="num">${letrero(d)}</span><span class="foto"></span></div>`;
    const p = pubs[i];
    return `<button type="button" class="dia" data-i="${i}"${ini} aria-label="${cal.flotante ? larga(d) : `${semana(d)} ${d}`}, ver ${p.video ? 'video' : 'imagen'}"><span class="num">${letrero(d)}</span><span class="foto"><img src="${esc(p.mini || p.imagen)}" alt="" loading="${d < 22 ? 'eager' : 'lazy'}" decoding="async">${p.video ? '<svg class="tri" viewBox="0 0 10 12" aria-hidden="true"><path d="M0 0l10 6-10 6z"/></svg>' : ''}${p.decision || p.publicada ? MARCA(p) : revisa && !revisa.faltan.includes(p.dia) ? '<i class="marca aprobada">Aprobada</i>' : nuevas.has(p.dia) ? '<i class="marca cambio">Nueva</i>' : ''}</span></button>`;
  }).join('');
  const datos = { token: cal.token, ejemplo: cal.token === 'ejemplo', equipo, operador, cliente: cliente && !equipo, ...(soloAprobar ? { soloAprobar: true } : {}), vende: !cliente && !revisa && !rec, revisa: Boolean(revisa), ...(revisa?.rehechas ? { rehechas: revisa.rehechas } : {}), pubs: pubs.map((p) => ({ ...p, fecha: larga(lugar(p)), ...(agenda[p.dia]?.h ? { hora: horaDicha(agenda[p.dia].h), ...(equipo ? { porque: agenda[p.dia].por } : {}) } : {}), ...(haciendo.includes(p.dia) ? { haciendo: true } : {}), ...(tendencias[p.dia] ? { tendencia: tendencias[p.dia] } : {}), ...(nuevas.has(p.dia) ? { nueva: true } : {}), ...(fotos?.estado === 'pedir' && fotos.repiten.includes(p.dia) ? { repite: true } : {}), ...(revisa ? { bien: !revisa.faltan.includes(p.dia), fijate: revisa.notas?.[p.dia] || null } : {}) })) };
  const aviso = cliente ? null : avisoConectar(cal);
  const cuenta = videos === pubs.length ? 'todas con video' : videos ? `${videos} con video` : '';
  return `<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Publicaciones de ${esc(cal.negocio)}${mes ? ` para ${mes}` : ''}</title><meta name="description" content="Mira día por día las ${pubs.length} publicaciones de ${esc(cal.negocio)}${mes ? ` para ${mes}` : ''}."><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="${colorLegible(cal.color)}">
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
.rec{list-style:none;margin:0 0 22px;padding:0;max-width:640px;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;font-size:14px;line-height:1.25}.rec li{border-top:4px solid #ffffff59;padding-top:8px}.rec .ya,.rec .aqui{border-color:#fff}.rec .aqui{font-weight:700}
.semana,.mes{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
.semana{padding:20px 0 8px;color:var(--gris);font-size:15px;font-weight:600;text-align:center}.semana span span{display:none}
.dia{display:block;width:100%;text-align:center;transition:transform .2s}
.foto{position:relative;display:block;aspect-ratio:4/5;border-radius:7px;overflow:hidden;background:#e7e9e4}
.dia img{width:100%;height:100%;object-fit:cover;display:block}
.previa{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}.deequipo .dia{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}.deequipo .dia img{-webkit-user-drag:none;pointer-events:none}
.dia .num{display:block;font-weight:600;font-size:16px;line-height:1.5}
.num small{font:600 12px/1 Figtree,sans-serif}.conecta{font-size:19px;line-height:1.35}
.vacio .foto{background:none;border:1px solid var(--linea)}.vacio .num{color:var(--gris)}
.tri{position:absolute;right:5px;bottom:5px;width:11px;height:13px;fill:#fff;filter:drop-shadow(0 0 2px #000a)}
.visto .foto::after{content:"";position:absolute;inset:0;border:3px solid var(--c);border-radius:7px;box-shadow:inset 0 0 0 2px #fff}
.nota{color:var(--gris);font-size:16px;margin:14px 0 0}
#planes{padding-top:56px;scroll-margin-top:10px}h2{font-size:clamp(30px,7vw,44px);line-height:1.05;letter-spacing:-.02em;font-weight:800;margin:0 0 20px}
${CSS_PLANES}
.barra{position:fixed;left:0;right:0;bottom:0;z-index:5;background:#fff;border-top:1px solid var(--linea);padding:12px 14px calc(12px + env(safe-area-inset-bottom))}
.cta{display:block;max-width:560px;margin:0 auto;background:var(--c);color:#fff;font-size:18px;min-height:54px;text-align:center;text-decoration:none;line-height:30px}
dialog{border:0;padding:0;margin:0;color:var(--tinta);background:#fff;max-width:none;max-height:none}dialog::backdrop{background:#0e100ecc}
#ver{width:100%;height:100dvh}#ver[open]{display:grid;grid-template-rows:auto minmax(0,1fr)}
.tope{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:calc(8px + env(safe-area-inset-top)) 8px 8px 16px}
.tope strong{font:600 20px/1.2 "Bricolage Grotesque",sans-serif}.tope strong::first-letter{text-transform:uppercase}
.redondo{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;flex:none}.redondo svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.cuerpo{overflow:auto;overscroll-behavior:contain;padding-bottom:calc(20px + env(safe-area-inset-bottom))}
.medio{position:relative;background:#14150f;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;overflow:hidden;height:min(60dvh,125vw);margin:4px 14px 0;border-radius:12px;touch-action:pan-y}.medio:has(img){background:#fff}
.medio img,.medio video{width:100%;height:100%;object-fit:contain;display:block}
.dias{gap:4px;padding-left:8px}.dias strong{flex:1;text-align:center;font-size:18px}.dias [data-cerrar]{margin-left:auto}.redondo:disabled{opacity:.25;cursor:default}
.haciendo{margin:0;padding:14px 16px;border-radius:10px;background:#fff3c9;color:#2b2100}.haciendo b{display:block;font-size:18px;margin-bottom:4px}
.texto{padding:18px 16px 0;max-width:62ch}.texto p{margin:0;white-space:pre-line;overflow-wrap:anywhere}.en{color:var(--gris);font-size:16px;margin-bottom:8px!important}
#oferta{width:100%;max-height:94dvh;margin-top:auto;border-radius:18px 18px 0 0;overflow:auto;padding:6px 16px calc(22px + env(safe-area-inset-bottom));background:var(--fondo)}
#oferta .tope{padding:8px 0 4px;align-items:flex-start}#oferta h2{margin:8px 0 12px;font-size:32px}
.marca{position:absolute;left:0;right:0;top:0;font:700 12px/1.3 Figtree,sans-serif;letter-spacing:-.03em;padding:2px 0;text-align:center;background:#fff;color:#1c1d1b;overflow:hidden;white-space:nowrap}.marca.aprobada{background:#1d6b3a;color:#fff}.marca.no{background:#5b5e59;color:#fff}.marca.cambio{background:#ffe08a;color:#2b2100}
.equipo{background:#fff3c9;color:#2b2100;font-size:16px;padding:10px 0}.equipo b{font-weight:700}.equipo a{color:inherit}.otrodia{margin:4px 0 0}.otrodia button{padding:6px 0;text-decoration:underline;text-align:left}
.decide{display:grid;gap:10px;margin-top:20px}.decide .par{display:grid;grid-template-columns:1fr 1fr;gap:10px}.decide .elegir{margin-top:0!important}.decide textarea{font:inherit;width:100%;min-height:150px;border:1px solid #8b8e88;border-radius:10px;padding:12px;background:#fff;color:inherit}.decide label{font-weight:600}
.falta{background:#dfe8ff;color:#14234f}.guion{margin-top:22px;border-top:1px solid var(--linea);padding-top:16px}.guion h3{margin:0 0 8px;font-size:20px}.guion ol{margin:0 0 12px;padding-left:22px}.guion li{margin-bottom:10px}.guion b{display:block}.guion p{color:var(--gris);font-size:16px;margin-top:4px}
.revisa .falta{font-size:14px}.revisa .quien{gap:18px;font:800 clamp(26px,7vw,40px)/1.1 "Bricolage Grotesque",Figtree,sans-serif;letter-spacing:-.02em;overflow-wrap:anywhere}.revisa .quien img{height:clamp(72px,20vw,104px);max-width:45%;flex:none;border-radius:12px;padding:8px}
.revisa .foto:has(.aprobada)::after{content:"";position:absolute;inset:0;border:4px solid #1d8a45;border-radius:inherit}.revisa .marca.aprobada{background:#1d8a45;padding:4px 0 3px}
.revisa h1{font-size:clamp(20px,5vw,25.6px);line-height:1.2;letter-spacing:-.01em;margin:18px 0 4px}
.lleno{background:var(--c);color:#fff}.como{margin:0;font-weight:600}
.pidefotos{background:#fff3c9;color:#2b2100;border-radius:12px;padding:16px;margin-bottom:18px;position:relative}.pidefotos[hidden]{display:none}.pidefotos .elegir{display:grid;place-items:center;margin-top:12px!important;cursor:pointer}.pidefotos .va{margin-top:12px;font-weight:600}${fotos?.estado === 'pedir' ? SUBE_CSS : ''}${guarda ? GUARDA_CSS : ''}
.mas{margin-top:34px;background:#fff;border:1px solid var(--linea);border-radius:14px;padding:20px}.mas h2{font-size:26px;margin:0 0 8px}.mas p{margin:0;max-width:44em}.mas .elegir{display:grid;place-items:center;margin-top:16px;text-decoration:none;max-width:360px}
@media(hover:hover){.dia:not(.vacio):hover{transform:scale(1.04);z-index:1}.elegir:hover,.cta:hover{filter:brightness(.94)}}
@media(max-width:420px){.marca{font-size:10.5px;letter-spacing:-.04em}}@media(min-width:760px){.marca{font-size:14px;letter-spacing:0;padding:4px}.marco{padding:0 28px}.semana,.mes{gap:12px}.semana{font-size:16px;text-align:left}.semana span span{display:inline}.dia{text-align:left}.foto,.visto .foto::after{border-radius:10px}.dia .num{font-size:19px}.tri{width:18px;height:21px;right:11px;bottom:11px}
#ver{width:min(980px,94vw);height:min(720px,92dvh);margin:auto;border-radius:16px;overflow:hidden}.cuerpo{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);padding:0}.dias{padding-left:16px}.dias strong{flex:none;min-width:19em;font-size:20px}.medio{height:auto;min-height:0;margin:4px 0 20px 20px}.texto{padding:4px 26px 20px;overflow:auto}
#oferta{width:min(960px,94vw);margin:auto;border-radius:18px;padding:14px 28px 28px}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style></head><body${equipo ? ` class="deequipo${revisa ? ' revisa' : ''}"` : ''}>
${prueba ? '<div class="equipo deprueba"><div class="marco"><b>Prueba.</b> Así lo ve el negocio. <a href="/negocios/prueba">Volver a los pasos de la prueba</a>' + (datos.vende ? otroDia(cal, oferta) : '') + '</div></div>' : ''}${equipo ? `${revisa ? '' : `<div class="equipo"><div class="marco"><b>Vista del equipo.</b> Así la ve el negocio. Lo que abras aquí no cuenta como su visita.${resumen ? resumenHtml(resumen) : ''}${operador ? ' Al abrir un día puedes modificar su texto o su video.' : ''}</div></div>`}${espera ? `<div class="equipo falta"><div class="marco"><b>El negocio todavía no las ve.</b> ${revisa ? 'Abre cada una y toca "Aprobar", o modifica su texto o su video. Con todas aprobadas, termina con el botón de abajo.' : adelanto ? 'Primero se terminan los videos y luego se revisan.' : 'Para revisarlas, entra con tu cuenta de operadora.'}</div></div>` : ''}${revisa?.rehechas ? `<div class="equipo falta"><div class="marco"><b>El negocio todavía ve las de antes.</b> ${revisa.rehechas === 1 ? 'Esta se rehizo' : `Estas ${revisa.rehechas} se rehicieron`} con las fotos que mandó. Ábrelas y toca "Aprobar", o modifica su texto o su video. Con todas aprobadas, termina con el botón de abajo.</div></div>` : ''}${adelanto ? `<div class="equipo falta"><div class="marco"><b>Adelanto: ${videos ? `${videos} de ${pubs.length} videos hechos` : 'faltan los videos'}.</b> Por ahora ves una foto, el texto y lo que dirá cada video.</div></div>` : ''}${ofertas ? `<div class="equipo"><div class="marco"><b>${ofertas.faltan ? `Tiene ${ofertas.faltan} ${ofertas.faltan === 1 ? 'promoción o precio' : 'promociones o precios'} por confirmar.` : 'Promociones y precios.'}</b> <a href="${esc(ofertas.url)}">${ofertas.faltan ? 'Confirmar cuáles siguen vigentes' : 'Ver o agregar'}</a></div></div>` : ''}` : ''}<header><div class="marco">${rec && !cliente && !revisa ? pasosHtml(rec.primero === 'publicaciones' && rec.paso !== 'pagina' ? rec.paso : 'publicaciones', rec.primero) : ''}<div class="quien">${cal.logo ? `<img src="${esc(cal.logo)}" alt="${revisa ? '' : esc(cal.negocio)}">` : ''}${revisa || !cal.logo ? `<span>${esc(cal.negocio)}</span>` : ''}</div>
<h1>${revisa?.rehechas ? (revisa.rehechas === 1 ? 'Revisa la publicación que se rehizo' : `Revisa las ${revisa.rehechas} que se rehicieron`) : revisa ? `Revisa sus ${pubs.length} publicaciones` : cliente ? `Aprueba tus publicaciones${mes ? ` de ${mes}` : ''}` : rec?.paso === 'publicaciones' && !revisa ? '¡Felicidades! Ya elegiste tu página' : mes ? `Tu ${mes} ya está listo` : 'Tu mes de publicaciones ya está listo'}</h1><p>${cliente ? 'Toca un día, mírala y apruébala. Solo sale en tus redes lo que tú apruebas.' : `${rec?.paso === 'publicaciones' && !revisa ? `Estas son las ${pubs.length} publicaciones que preparamos para ti` : `${pubs.length} publicaciones`}${cuenta ? `, ${cuenta}` : ''}. Toca un día para verla.`}</p></div></header>
<main class="marco">${aviso ? `<p class="aviso conecta">${esc(aviso)}</p>` : ''}${sinFecha ? `<p class="nota">${equipo ? 'Las fechas se acomodan desde el día en que el negocio elija su página.' : 'Va una por día. Las fechas empiezan a contar el día en que elijas tu página.'}</p><div class="semana"></div>` : `<div class="semana" aria-hidden="true">${DIAS.map((d) => `<span>${d[0].toUpperCase()}<span>${d.slice(1)}</span></span>`).join('')}</div>`}
<div class="mes">${celdas}</div>${videos ? '<p class="nota">Las que tienen un triángulo son videos.</p>' : ''}
${fotos ? masFotos(fotos) : ''}${cliente || revisa || rec ? '<p class="aviso" id="avisoc" role="status" hidden></p>' : `<section id="planes"><h2>${esc(gancho(cal).titulo)}</h2><p>${esc(gancho(cal).bajada)}</p>${tarjetas(cal, planes, { o: oferta })}</section>`}</main>
${(cliente || (rec && !revisa)) && equipo ? '' : `<div class="barra">${cliente ? '<button type="button" class="cta" id="todas"></button>' : revisa ? '<button type="button" class="cta" id="revisadas"></button>' : rec ? `<a class="cta" href="${esc(rec.sigue.url)}">${esc(rec.sigue.boton)}</a>` : '<button type="button" class="cta" id="quiero">Quiero estas publicaciones</button>'}</div>`}
<dialog id="ver" aria-labelledby="fecha"><div class="tope dias"><button type="button" class="redondo ant" aria-label="Día anterior"><svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg></button><strong id="fecha" aria-live="polite"></strong><button type="button" class="redondo sig" aria-label="Día siguiente"><svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg></button><button type="button" class="redondo" data-cerrar aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>
<div class="cuerpo"><div class="medio"><div id="pieza" style="display:contents"></div></div>
<div class="texto">${fotos?.estado === 'pedir' ? agregaFotos(fotos) : ''}${guarda ? GUARDA : ''}<p class="en"></p><p id="copy"></p>${adelanto ? '<div id="guion" class="guion" hidden></div>' : ''}${datos.cliente || operador ? '<div class="decide"></div>' : ''}</div></div></dialog>
${rec || revisa || soloAprobar ? '' : `<dialog id="oferta" aria-labelledby="ofertat"><div class="tope"><h2 id="ofertat">${esc(gancho(cal).titulo)}</h2><button type="button" class="redondo" data-cerrar aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div><p>${esc(gancho(cal).bajada)}</p>${tarjetas(cal, planes, { o: oferta })}</dialog>`}
<script>(()=>{
const D=${json(datos)},$=(s,r=document)=>r.querySelector(s),$$=(s)=>[...document.querySelectorAll(s)];
const ver=$('#ver'),oferta=$('#oferta')||{open:false},vistos=new Set(),NOMBRE={facebook:'Facebook',instagram:'Instagram',tiktok:'TikTok',youtube:'YouTube',x:'X'};
const VENDE=D.vende;
${ACABA(datos.vende ? oferta : null)}
let k=0,ofrecido=false,guardia=false;
const avisa=(ev)=>D.equipo?Promise.resolve({ok:true}):fetch('/calendario/'+D.token+'/evento',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(ev),keepalive:true}).then(r=>r.ok?r.json():Promise.reject(r.status));
const anota=(ev)=>{avisa(ev).catch(()=>{})};
anota({tipo:'abierto'});
${fotos?.estado === 'pedir' ? `${SUBE}
subeFotos($('#pidef'),${json(fotos.liga)},{su:'su',alTerminar:(k)=>{if(k)$('#pidet').hidden=true}});` : ''}${guarda ? `
const guarda=(${accionesDelDia})($('.guarda'));ver.addEventListener('close',guarda.olvida);` : ''}
const lista=(r)=>{const n=r.map(x=>NOMBRE[x]||x);return n.length>1?n.slice(0,-1).join(', ')+(/^i/i.test(n.at(-1))?' e ':' y ')+n.at(-1):n[0]};
function pinta(i){k=i;const p=D.pubs[i],z=$('#pieza');
  $('#fecha').textContent='Publicación del '+p.fecha;$('.en').textContent='Se publica en '+lista(p.redes)+(p.hora?', '+p.hora:'')+(p.porque?' ('+p.porque+')':'')+(p.tendencia?'. '+p.tendencia:'');$('#copy').textContent=p.texto;z.textContent='';
  const e=document.createElement(p.video?'video':'img');
  if(p.video){Object.assign(e,{poster:p.imagen,muted:true,loop:true,playsInline:true,controls:true,preload:'auto'});e.setAttribute('playsinline','');e.src=p.video}else{e.src=p.imagen;e.alt='Publicación del '+p.fecha}
  z.append(e);if(p.video)e.play().catch(()=>{});
  const g=$('#guion');if(g){g.textContent='';g.hidden=!p.adelanto;if(p.adelanto){const t=(e,x)=>{const n=document.createElement(e);n.textContent=x;return n},o=document.createElement('ol');g.append(t('h3','Lo que dirá el video'));p.adelanto.escenas.forEach(s=>{const l=document.createElement('li');l.append(t('b',s.pantalla),t('span',s.voz));o.append(l)});g.append(o,t('p','Cierre: '+p.adelanto.cierre),t('p','Formato: '+p.adelanto.formato))}}
  // Lo de sus fotos sale en las que repiten alguna; si ya empezó a mandar, no se le quita.
  const pf=$('#pidef');if(pf)pf.hidden=!p.repite&&!$('.minis',pf).childElementCount;
  ${guarda ? "guarda.pinta(p,'/calendario/'+D.token+'/descargar/'+p.dia+(D.equipo?'?eq=1':''));" : ''}decide(i);
  $('.ant').disabled=i===0;$('.sig').disabled=i===D.pubs.length-1;$('.cuerpo').scrollTop=0;$('.texto').scrollTop=0;
  if(!vistos.has(i)){vistos.add(i);if(VENDE)$('[data-i="'+i+'"]').classList.add('visto');anota({tipo:'dia',dia:p.dia})}}
// Cliente: aprobar, pedir un cambio o que no salga. Equipo con sesión: corregir el texto o rehacerla.
const pide=async(d)=>{if(D.ejemplo)return{};const r=await fetch('/calendario/'+D.token+'/decidir'+(D.equipo?'?eq=1':''),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)}),j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'No se pudo. Intenta otra vez.');return j};
const LETRERO={aprobada:D.soloAprobar?'La aprobaste.':'La aprobaste. Sale en su día.',no:'Dijiste que no salga.',cambio:D.soloAprobar?'Pediste un cambio.':'Pediste un cambio. Te avisamos cuando esté.'};
function boton(t,f,c=''){const b=document.createElement('button');b.type='button';b.className='elegir '+c;b.textContent=t;b.onclick=f;return b}
function decide(i){const z=$('.decide');if(!z)return;const p=D.pubs[i];z.textContent='';
  const dice=(t)=>{const e=document.createElement('p');e.className='como';e.setAttribute('role','status');e.textContent=t;z.prepend(e)};
  if(p.publicada)return dice({Saliendo:'Está saliendo en tus redes.',Revisando:'Estamos revisando si salió.'}[p.va]||'Ya se publicó.');
  if(p.haciendo){const e=document.createElement('p'),b=document.createElement('b');e.className='haciendo';e.setAttribute('role','status');b.textContent='El video se está regenerando.';
    e.append(b,D.ejemplo?'Esta es una muestra: aquí no se rehace nada.':'Tarda varios minutos, o más si hay otros antes. Mientras, ves el de antes. Puedes seguir con las demás: el nuevo aparece aquí en cuanto esté.');z.append(e);return}
  if(p.aviso&&!p.bien)dice(p.aviso);
  const hace=async(d,luego)=>{z.querySelectorAll('button').forEach(b=>b.disabled=true);try{const j=await pide({dia:p.dia,...d});luego(j);decide(i);marcas()}catch(e){decide(i);dice(e.message)}};
  const escribe=(titulo,valor,ok,f)=>{z.textContent='';const l=document.createElement('label'),t=document.createElement('textarea');l.textContent=titulo;t.value=valor;t.id='escrito';l.htmlFor='escrito';
    const par=document.createElement('div');par.className='par';par.append(boton('Cancelar',()=>decide(i)),boton(ok,()=>f(t.value.trim()),'lleno'));z.append(l,t,par);t.focus();par.scrollIntoView({block:'end'})};
  const texto=()=>escribe('Texto de la publicación',p.texto,'Guardar',(v)=>v&&hace({que:'texto',texto:v},()=>{if(!D.cliente&&p.decision==='aprobada'&&v!==p.texto)p.decision=null;p.texto=v;p.bien=false;$('#copy').textContent=v}));
  if(D.cliente){if(p.decision)dice(LETRERO[p.decision]+(p.nota?' «'+p.nota+'»':''));
    const fin=(e)=>()=>{p.decision=e;p.nota=null};
    if(p.decision!=='aprobada')z.append(boton('Aprobar',()=>hace({que:'aprobar'},()=>{fin('aprobada')();const s=D.pubs.findIndex((x,j)=>j>i&&!x.decision&&!x.publicada);if(s>=0)setTimeout(()=>{if(ver.open&&k===i)pinta(s)},700)}),'lleno'));
    const par=document.createElement('div');par.className='par';
    par.append(boton('Cambiar el texto',texto),boton('Pedir otro cambio',()=>escribe('¿Qué le cambiamos?','','Pedir cambio',(v)=>v&&hace({que:'cambio',nota:v},()=>{p.decision='cambio';p.nota=v}))));z.append(par);
    if(p.decision!=='no')z.append(boton('Que no salga',()=>hace({que:'no'},fin('no'))));
  }else{if(D.revisa){if(p.bien)dice('Ya la aprobaste.');else z.append(boton('Aprobar',()=>hace({que:'bien'},()=>{p.bien=true;const s=D.pubs.findIndex((x,j)=>j>i&&!x.bien&&!x.haciendo),q=s>=0?s:D.pubs.findIndex(x=>!x.bien&&!x.haciendo);if(q>=0)setTimeout(()=>{if(ver.open&&k===i)pinta(q)},500)}),'lleno'));if(!p.bien&&p.fijate)dice('Fíjate en esto: '+p.fijate)}
    if(p.decision)dice({aprobada:'El negocio la aprobó.',no:'El negocio no la quiere.',cambio:'El negocio pidió un cambio: '+(p.nota||'')}[p.decision]);
    const par=document.createElement('div');par.className='par';par.append(boton('Modificar texto',texto),boton('Modificar video',()=>escribe('¿Qué le cambiamos al video? El texto se queda igual.','','Modificar video',(v)=>hace({que:'rehacer',nota:v},()=>{p.haciendo=true;p.bien=false;p.aviso=null;setTimeout(()=>{const e=$('.haciendo');if(e)e.scrollIntoView({block:'nearest'})},0);vigila()}))));z.append(par)}}
// Mientras se regenera alguno, la página pregunta sola y enseña el nuevo sin recargar.
let reloj=0;const vigila=()=>{if(reloj||D.ejemplo||!D.operador||!D.pubs.some(p=>p.haciendo))return;reloj=setTimeout(async()=>{reloj=0;try{const r=await fetch('/calendario/'+D.token+'/avance?eq=1');if(r.ok)(await r.json()).publicaciones.forEach(n=>{const i=D.pubs.findIndex(p=>p.dia===n.dia),p=D.pubs[i];if(!p||!p.haciendo||n.haciendo)return;
  const nuevo=p.video!==n.video;Object.assign(p,{video:n.video,imagen:n.imagen,texto:n.texto,decision:n.decision,nota:n.nota,bien:n.bien,fijate:n.fijate,haciendo:false,aviso:nuevo?'Ya está el video nuevo.':n.fijate?null:'No salió el video nuevo y quedó el de antes.'});
  const g=$('[data-i="'+i+'"] img');if(g)g.src=p.imagen;if(ver.open&&k===i)pinta(i)})}catch{}marcas();vigila()},20000)};
function marcas(){D.pubs.forEach((p,i)=>{const f=$('[data-i="'+i+'"] .foto');let m=$('.marca',f);const t=p.haciendo?'Haciendo':p.publicada?p.va||'Publicada':{aprobada:'Aprobada',no:'No sale',cambio:'Cambio'}[p.decision]||(D.revisa&&p.bien?'Aprobada':p.nueva?'Nueva':'');if(!t)return m&&m.remove();if(!m){m=document.createElement('i');f.append(m)}m.className='marca '+(p.haciendo||t==='Nueva'?'cambio':p.publicada||!p.decision?'aprobada':p.decision);m.textContent=t});
  const r=$('#revisadas');if(r){const n=D.pubs.filter(p=>!p.bien).length;r.dataset.n=n;r.textContent=n?(n===D.pubs.length?'Revisar las '+n:n===1?'Revisar la que falta':'Revisar las '+n+' que faltan'):'Terminar y mostrárselas al negocio'}
  const b=$('#todas');if(!b)return;const n=D.pubs.filter(p=>!p.decision&&!p.publicada).length;b.dataset.n=n;b.dataset.seguro='';b.textContent=n?(n===D.pubs.length?'Aprobar las '+n:n===1?'Aprobar la que falta':'Aprobar las '+n+' que faltan'):'Ver qué sigue';if(D.soloAprobar)b.parentElement.hidden=!n;if(D.soloAprobar&&!n){const a=$('#avisoc'),c=D.pubs.filter(p=>p.decision==='cambio').length;a.textContent='¡Gracias! Ya nos dijiste qué hacer con todas.'+(c?' Vamos a trabajar en '+(c===1?'el cambio que pediste.':'los '+c+' cambios que pediste.'):'');a.dataset.fin='1';a.hidden=false}else if($('#avisoc').dataset.fin){$('#avisoc').dataset.fin='';$('#avisoc').hidden=true}}
if($('#todas')){marcas();$('#todas').onclick=async()=>{const b=$('#todas');if(b.dataset.n==='0'){location.href='/calendario/'+D.token+'/listo';return}
  if(!b.dataset.seguro){b.dataset.seguro='1';b.textContent=D.soloAprobar?'Sí, apruebo las '+b.dataset.n:'Sí, que salgan en mis redes';return}
  b.disabled=true;try{await pide({dia:'todas',que:'aprobar'});D.pubs.forEach(p=>{if(!p.decision&&!p.publicada)p.decision='aprobada'});marcas();if(D.soloAprobar)$('#avisoc').scrollIntoView({block:'center',behavior:'smooth'})}catch(e){const a=$('#avisoc');a.textContent=e.message;a.hidden=false;marcas()}b.disabled=false}}
if($('#revisadas')){marcas();$('#revisadas').onclick=async()=>{const b=$('#revisadas');if(b.dataset.n!=='0'){const s=D.pubs.findIndex(p=>!p.bien&&!p.haciendo);pinta(s>=0?s:D.pubs.findIndex(p=>!p.bien));abre(ver);return}
  b.disabled=true;const a=$('#avisoc');try{await pide({que:'revisadas'});a.textContent=D.rehechas?'Listo, quedaron aprobadas. El negocio ya ve las nuevas en su calendario.':'Listo, quedaron aprobadas. El negocio ya las puede ver cuando le mandes su liga.';b.hidden=true}catch(e){a.textContent=e.message;b.disabled=false}a.hidden=false;a.scrollIntoView({block:'center'})}}
if(D.pubs.some(p=>p.haciendo)){marcas();vigila()}
// Atrás: con algo abierto lo cierra; sin nada abierto, la primera vez enseña los planes y la segunda sí sale.
function abre(d){if(d.open)return;d.showModal();document.body.classList.add('fijo');history.pushState({capa:1},'')}
function cierra(d,porAtras){if(!d.open)return;d.close();$('#pieza').textContent='';document.body.classList.remove('fijo');
  if(!porAtras)history.back();
  if(d===ver&&vistos.size>=3)setTimeout(ofrece,350)}
function planes(){if(!VENDE)return;if(acabo())return otra('planes');ofrecido=true;abre(oferta);oferta.scrollTop=0;anota({tipo:'planes'})}
function ofrece(){if(VENDE&&!ofrecido&&!ver.open&&!oferta.open)planes()}
let ignora=0;
const back=history.back.bind(history);history.back=()=>{ignora++;back()};
addEventListener('popstate',()=>{if(ignora){ignora--;return}
  const d=ver.open?ver:oferta.open?oferta:null;if(d)return cierra(d,true);
  if(guardia){guardia=false;if(!ofrecido)planes();else back()}});
addEventListener('pointerdown',()=>{if(VENDE&&!guardia&&!ofrecido&&!ver.open&&!oferta.open){guardia=true;history.pushState({guardia:1},'')}},{once:true});
const abreDia=(b)=>{pinta(+b.dataset.i);abre(ver)};
$$('.dia[data-i]').forEach(b=>b.onclick=()=>abreDia(b));
// El equipo ve moverse la miniatura, sin sonido: con mouse al pasar por encima; en celular mientras deja el dedo, y al levantarlo se abre
// (si lo desliza para bajar por la página, no). El video se carga en ese momento, no los 30 de entrada.
if(D.equipo){const quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;$$('.dia[data-i]').forEach(b=>{let v=null,t=0,dedo=null;
  const para=()=>{clearTimeout(t);if(v){v.pause();v.removeAttribute('src');v.load();v.remove();v=null}};
  const anda=()=>{para();const p=D.pubs[+b.dataset.i];if(quieto||!p.video)return;t=setTimeout(()=>{v=document.createElement('video');v.className='previa';for(const a of ['muted','loop','playsinline'])v.setAttribute(a,'');v.setAttribute('aria-hidden','true');v.muted=true;v.src=p.video;$('.foto img',b).after(v);const r=v.play();if(r)r.catch(()=>{})},120)};
  b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')anda()});b.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')para()});b.addEventListener('click',para);
  b.addEventListener('contextmenu',e=>{if(dedo)e.preventDefault()});
  b.addEventListener('touchstart',e=>{if(e.touches.length>1){dedo=null;return para()}const q=e.touches[0];dedo={x:q.clientX,y:q.clientY};anda()},{passive:true});
  b.addEventListener('touchmove',e=>{const q=e.touches[0];if(dedo&&Math.hypot(q.clientX-dedo.x,q.clientY-dedo.y)>10){dedo=null;para()}},{passive:true});
  b.addEventListener('touchcancel',()=>{dedo=null;para()});
  b.addEventListener('touchend',e=>{para();if(!dedo)return;dedo=null;e.preventDefault();abreDia(b)})})}
$$('[data-cerrar]').forEach(b=>b.onclick=()=>cierra(b.closest('dialog')));
[ver,oferta].filter(d=>d.addEventListener).forEach(d=>{d.addEventListener('cancel',e=>{e.preventDefault();cierra(d)});d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)cierra(d)}})});
const mueve=(n)=>{const i=k+n;if(i>=0&&i<D.pubs.length)pinta(i)};
$('.ant').onclick=()=>mueve(-1);$('.sig').onclick=()=>mueve(1);
ver.addEventListener('keydown',e=>{if(/^(VIDEO|TEXTAREA)$/.test(e.target.tagName))return;if(e.key==='ArrowLeft')mueve(-1);if(e.key==='ArrowRight')mueve(1)});
let x0=null,y0=0;const medio=$('.medio');medio.addEventListener('touchstart',e=>{x0=e.touches.length===1?e.touches[0].clientX:null;y0=e.touches[0].clientY},{passive:true});
medio.addEventListener('touchend',e=>{if(x0===null)return;const t=e.changedTouches[0],dx=t.clientX-x0;if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(t.clientY-y0))mueve(dx<0?1:-1);x0=null});
document.documentElement.addEventListener('mouseleave',e=>{if(e.clientY<=0&&vistos.size&&matchMedia('(hover:hover)').matches)ofrece()});
if(VENDE){$('#quiero').onclick=planes;
new IntersectionObserver((v,o)=>{if(v[0].isIntersecting){if(acabo())return otra('planes');ofrecido=true;o.disconnect();anota({tipo:'planes'})}},{threshold:.35}).observe($('#planes .planes'));
// A la medianoche, si no está viendo una publicación. Quien tenía los planes a la vista se queda en ellos.
const medianoche=()=>{if(!acabo()||ver.open)return;const r=$('#planes').getBoundingClientRect();otra(oferta.open||r.top<innerHeight&&r.bottom>0?'planes':'')};
if(FIN)setTimeout(medianoche,FIN-Date.now());document.addEventListener('visibilitychange',()=>{if(!document.hidden)medianoche()});ver.addEventListener('close',()=>setTimeout(medianoche,60))}
$$('.elegir[data-plan]').forEach(b=>b.onclick=async()=>{const caja=b.closest('#oferta,#planes'),av=$('.aviso',caja);let t;
  if(acabo())return otra('planes');
  $$('.elegir').forEach(x=>x.disabled=true);
  try{const r=await avisa({tipo:'plan',plan:b.dataset.plan,total:+b.dataset.total||undefined});if(r.pago){location.href=r.pago;return}
    t=D.equipo?'Vista del equipo. Al negocio, aquí le sigue el pago.':D.ejemplo?'Esta es una muestra. En la página de tu negocio, aquí sigue el pago.':'Anotamos tu plan. Contéstanos por WhatsApp y lo dejamos activo.'}
  catch{t='No se pudo guardar tu plan. Revisa tu conexión y vuelve a tocar el botón.'}
  $$('.elegir').forEach(x=>x.disabled=false);av.textContent=t;av.hidden=false;av.scrollIntoView({block:'nearest',behavior:'smooth'})});
})()</script></body></html>`;
}

const SUELTA = (titulo, cuerpo, { extra = '', color = null, css = '' } = {}) => `<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(titulo)}</title>${extra}${FUENTES}<style>
:root{--c:${colorLegible(color)}}*{box-sizing:border-box}body{margin:0;background:#f7f8f5;color:#1c1d1b;font:18px/1.5 Figtree,system-ui,sans-serif}main{max-width:36em;margin:0 auto;padding:clamp(40px,9vh,96px) 18px 60px}
h1,h2{font-family:"Bricolage Grotesque",Figtree,sans-serif;letter-spacing:-.02em;text-wrap:balance}h1{font-weight:800;font-size:clamp(32px,8vw,46px);line-height:1.05;margin:0 0 14px}h2{font-size:22px;line-height:1.2;margin:0 0 4px;font-weight:600}p{margin:0 0 12px}
ol{list-style:none;margin:28px 0 0;padding:0;counter-reset:n}li{counter-increment:n;border-top:1px solid #cfd2cb;padding:20px 0 22px 46px;position:relative}li::before{content:counter(n);position:absolute;left:0;top:19px;width:30px;height:30px;border-radius:50%;border:2px solid var(--c);color:var(--c);font-weight:700;display:grid;place-items:center;line-height:1}
li.hecho::before{content:"✓";background:var(--c);color:#fff}.b{display:inline-block;min-height:50px;border-radius:10px;padding:11px 20px;font:700 18px/1.4 Figtree,sans-serif;border:2px solid var(--c);background:var(--c);color:#fff;text-decoration:none;cursor:pointer;margin-top:6px}.b.s{background:#fff;color:var(--c)}
.otrodia{margin:8px 0 0}.otrodia button{font:inherit;color:inherit;background:none;border:0;padding:6px 0;text-decoration:underline;cursor:pointer;text-align:left}.prueba a{color:inherit}.prueba{background:#fff3c9;color:#2b2100;border-radius:10px;padding:12px 16px;font-weight:600;margin-bottom:22px}:focus-visible{outline:3px solid var(--c);outline-offset:3px}@media(max-width:480px){.b{display:block;width:100%;text-align:center}}
${css}</style></head><body><main>${cuerpo}</main></body></html>`;
export const paginaAviso = (titulo, texto, extra = '') => SUELTA(titulo, `<h1>${esc(titulo)}</h1><p>${esc(texto)}</p>`, { extra });

/** Cuando una publicación no se pudo descargar: llegó aquí desde su calendario y tiene que poder regresar. */
export const paginaNoBajo = (cal, { yaNo = false, equipo = false } = {}) => SUELTA('No se pudo descargar', `<h1>${yaNo ? 'Ese archivo ya no está' : 'No se pudo descargar'}</h1><p>${yaNo ? 'Vuelve a tu calendario y ábrela otra vez. Si sigue igual, escríbenos por WhatsApp.' : 'Vuelve a intentarlo en unos minutos.'}</p><p><a class="b" href="/calendario/${esc(cal.token)}${equipo ? '?eq=1' : ''}">Volver a mis publicaciones</a></p>`, { color: cal.color });

/** Pago del negocio de prueba: hace las veces de Stripe. No pide tarjeta ni cobra. */
export const paginaPagoPrueba = (cal, plan, volver = `/calendario/${cal.token}#planes`) => SUELTA('Pago de prueba', `<p class="prueba">Prueba: aquí no se cobra nada ni se pide tarjeta. Un negocio real vería la página de pago de Stripe. <a href="/negocios/prueba">Volver a los pasos de la prueba</a></p><h1>${esc(plan.nombre)}: ${plan.meses === 1 ? 'hoy ' : ''}${peso(plan.total)}</h1>
<p>${plan.meses === 1 ? `Hoy paga ${peso(plan.total)} y después ${peso(plan.total)} cada mes, en la misma fecha. Cancela cuando quiera.` : `Un solo pago de ${peso(plan.total)}. No se renueva solo.`}</p>
<form method="post"><button class="b">Simular pago aprobado</button></form><p style="margin-top:12px"><a class="b s" href="${esc(volver)}">Regresar sin pagar</a></p>`, { color: cal.color });

/** El paso de los planes en la liga única. x: { dominio, gratisHasta, enlaces: [[url, texto]], equipo, prueba } */
export const paginaPlan = (cal, planes, { dominio = '', gratisHasta = '', enlaces = [], equipo = false, prueba = false, primero = null, oferta = null } = {}) => SUELTA('Elige tu plan', `${prueba ? `<div class="prueba">Prueba: aquí no se cobra nada. <a href="/negocios/prueba">Volver a los pasos de la prueba</a>${otroDia(cal, oferta)}</div>` : ''}${pasosHtml('plan', primero)}<p><b>${dominio ? `¡Felicidades! Ya tienes tu página y tu dominio: ${esc(dominio)}` : '¡Felicidades! Ya tienes tu página'}</b></p><h1>${esc(gancho(cal).titulo)}</h1><p>${esc(gancho(cal).bajada)}</p>
<div id="planes">${tarjetas(cal, planes, { gratisHasta, ancla: 'una-red', o: oferta })}</div><p class="enl">${enlaces.map(([u, t]) => `<a href="${esc(u)}">${esc(t)}</a>`).join('')}</p>
<script>(()=>{const E=${equipo ? 'true' : 'false'},u='/calendario/${esc(cal.token)}/evento',av=document.querySelector('.aviso'),bs=[...document.querySelectorAll('.elegir')];
const manda=(o)=>fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o),keepalive:true}).then(r=>r.ok?r.json():Promise.reject(r.status));
${ACABA(oferta)}
if(!E)manda({tipo:'planes'}).catch(()=>{});
const medianoche=()=>{if(acabo())otra()};if(FIN)setTimeout(medianoche,FIN-Date.now());document.addEventListener('visibilitychange',()=>{if(!document.hidden)medianoche()});
const una=document.getElementById('una-red');if(una&&location.hash==='#una-red'){una.open=true;una.scrollIntoView({block:'center'})}
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
bs.forEach(b=>b.onclick=async()=>{let t='Vista del equipo. Al negocio, aquí le sigue el pago.';if(acabo())return otra();bs.forEach(x=>x.disabled=true);
if(!E)try{const r=await manda({tipo:'plan',plan:b.dataset.plan,total:+b.dataset.total||undefined});if(r.pago){location.href=r.pago;return}t='Anotamos tu plan. Contéstanos por WhatsApp y lo dejamos activo.'}catch{t='No se pudo guardar tu plan. Revisa tu conexión y vuelve a tocar el botón.'}
bs.forEach(x=>x.disabled=false);av.textContent=t;av.hidden=false;av.scrollIntoView({block:'nearest',behavior:'smooth'})})})()</script>`, { color: cal.color, extra: `<style>:root{--linea:#dfe1dc}main{max-width:1000px!important}.rec{margin:0 0 26px!important;max-width:640px;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;font-size:14px;line-height:1.25}.rec li{padding:8px 0 0!important;border-top:4px solid #cfd2cb!important}.rec li::before{display:none!important}.rec .ya,.rec .aqui{border-color:var(--c)!important}.rec .aqui{font-weight:700}button{font:inherit;cursor:pointer}#planes{margin-top:24px}.incluye li{border:0!important;padding:0 0 0 28px!important}.incluye li::before{border-radius:0!important;display:block!important}.enl{margin-top:28px;display:flex;flex-wrap:wrap;gap:8px 22px}.enl a{color:#5b5e59;padding:8px 0}[hidden]{display:none!important}</style>`, css: CSS_PLANES });

/** Después de pagar: lo que sigue, con su avance. x = venta.pasos() */
export function paginaListo(cal, x) {
  if (!x.pagado) return SUELTA('Estamos confirmando tu pago', '<h1>Estamos confirmando tu pago</h1><p>Tarda unos segundos. Esta página se actualiza sola.</p>', { extra: '<meta http-equiv="refresh" content="5">', color: cal.color });
  return SUELTA(x.titulo, `${x.prueba ? '<p class="prueba">Prueba: nada de lo que hagas aquí sale en redes ni se cobra. <a href="/negocios/prueba">Volver a los pasos de la prueba</a></p>' : ''}<h1>${esc(x.titulo)}</h1><p>${esc(x.detalle)}</p>${x.aviso ? `<p class="prueba">${esc(x.aviso)}</p>` : ''}
<ol>${x.pasos.map((p) => `<li${p.hecho ? ' class="hecho"' : ''}><h2>${esc(p.titulo)}</h2><p>${esc(p.detalle)}</p>${p.liga ? `<a class="b${p.hecho ? ' s' : ''}" href="${esc(p.liga)}">${esc(p.boton)}</a>` : ''}</li>`).join('')}</ol>
${x.simular ? `<form method="post" action="/calendario/${esc(cal.token)}/simular"><button class="b s">Simular la publicación de hoy</button></form>` : ''}`, { color: cal.color });
}

export const paginaNoEsta = () => `<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Calendario no encontrado</title>${FUENTES}</head><body style="font:18px/1.5 Figtree,system-ui,sans-serif;max-width:30em;margin:16vh auto;padding:0 20px;color:#1c1d1b"><h1 style="font:800 34px/1.1 'Bricolage Grotesque',sans-serif">No encontramos este calendario</h1><p>Revisa que la liga esté completa o vuelve a abrirla desde el mensaje de WhatsApp.</p></body></html>`;
