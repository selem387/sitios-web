// Las pantallas del analizador de TimeWins (27-dic-2026). Todo lo que viene de fuera (textos, nombres, ligas) va escapado, y ninguna afirma más de
// lo que se midió: "veces lo normal" es contra su propia cuenta, y los días de un anuncio dicen que lo siguen pagando, no que venda.
import fs from 'node:fs';
import { botonSalir } from '../cuentas/salir.js';
import { donde } from './lugares.js';
import { MAX_COMPETIDORES } from './datos.js';
import { claveDe } from '../mes/estudio/giros.js';

const CSS = fs.readFileSync(new URL('./estilo.css', import.meta.url), 'utf8');
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOGO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l3.8 2.4"/></svg>';
const FUENTE = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">';
const ICONO = `data:image/svg+xml,${encodeURIComponent(LOGO.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replace('currentColor', '#35578D'))}`;
const marco = (titulo, cuerpo, { salir = true, clase = '' } = {}) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="color-scheme" content="light"><title>${esc(titulo)} · Analizador de TimeWins</title><link rel="icon" type="image/svg+xml" href="${ICONO}">${FUENTE}<style>${CSS}</style></head><body${clase ? ` class="${clase}"` : ''}>
<header class="barra"><div class="w"><a class="marca" href="/analizador" aria-label="Analizador de TimeWins, inicio">${LOGO}timewins.ai<span>Analizador</span></a>${salir ? botonSalir({ clase: 'salir', claseBoton: 'b2' }) : ''}</div></header>
${cuerpo}</body></html>`;

/* ---------------- Entrar un negocio ---------------- */
const FALTA = { entrada: 'Escribe el nombre de tu negocio y su ciudad, o pega tu enlace.', enlace: 'No pudimos leer ese enlace. Escribe el nombre de tu negocio y su ciudad.', nombre: 'No encontramos tu negocio con eso. Escribe su nombre como aparece en Google, y su ciudad.', limite: 'Ya hiciste muchas búsquedas hoy. Intenta otra vez mañana.', error: 'No pudimos buscar ahora. Intenta otra vez en un momento.' };
export function paginaEntrada({ falta = '', valor = '', nota = '' } = {}) {
  return marco('Tu negocio', `<main class="w"><div class="paso"><div class="campo"><h1>¿Qué funciona hoy en tu giro?</h1><p class="sub">Dinos cuál es tu negocio. Te enseñamos qué publica tu competencia, qué anuncios llevan más tiempo activos y qué videos se hicieron virales esta semana.</p></div>
<form method="post" action="/analizador/buscar" class="paso"><div class="campo"><label for="q">Nombre de tu negocio y su ciudad, o tu enlace de Google Maps</label><input id="q" name="q" type="text" required maxlength="1200" autocomplete="off" placeholder="Café Luna, Mérida" value="${esc(valor)}"${falta ? ' aria-invalid="true" aria-describedby="falta"' : ''}>${falta ? `<p class="error" id="falta" role="alert">${esc(FALTA[falta] || FALTA.error)}</p>` : ''}<p class="sm">También sirve el enlace de tu Instagram, tu Facebook o tu página web.</p></div><button class="b1 ancho">Buscar mi negocio</button></form>${nota}</div></main>`);
}
export function paginaCual({ id, opciones, entrada, de }) {
  return marco('¿Cuál es el tuyo?', `<main class="w"><div class="paso"><h1>¿Cuál es el tuyo?</h1><ul class="lista">${opciones.map((o, i) => `<li class="lugar"><h3>${esc(o.nombre)}</h3><p class="sm">${esc([o.tipo, donde(o.direccion)].filter(Boolean).join('. '))}</p><form method="post" action="/analizador/elegir"><input type="hidden" name="b" value="${esc(id)}"><input type="hidden" name="i" value="${i}"><button class="b2" aria-label="Es este: ${esc(o.nombre)}">Es este</button></form></li>`).join('')}</ul>
<div class="fila">${de === 'base' ? `<form method="post" action="/analizador/buscar" style="margin:0"><input type="hidden" name="q" value="${esc(entrada)}"><input type="hidden" name="google" value="1"><button class="enlace">Ninguno es el mío</button></form>` : ''}<a href="/analizador?nuevo=1">Buscar de otra forma</a></div></div></main>`);
}
/** intento: lo que mandó y no se pudo guardar completo, para que lo corrija sin escribirlo otra vez. */
export function paginaCompetencia({ n, sugeridos = [], intento = null }) {
  const ya = n.competidores || [], marcada = (u) => (intento ? intento.marcadas.includes(u) : ya.some((c) => c.usuario === u)), otras = ya.filter((c) => !sugeridos.some((s) => s.usuario === c.usuario));
  return marco('Tu competencia', `<main class="w"><form method="post" action="/analizador/${n.id}/competencia" class="paso" id="fc"><div class="campo"><h1>¿Quién es tu competencia?</h1><p class="sub">Elige hasta ${['', 'una', 'dos', 'tres'][MAX_COMPETIDORES]}. Si no sabes, sáltalo.</p></div>
${sugeridos.length ? `<div class="lista" role="group" aria-label="Negocios de tu giro">${sugeridos.map((s) => `<label class="op"><input type="checkbox" name="c" value="${esc(s.usuario)}"${marcada(s.usuario) ? ' checked' : ''}><span><b>${esc(s.nombre || `@${s.usuario}`)}</b><span class="sm">@${esc(s.usuario)}</span></span></label>`).join('')}</div>` : ''}
<div class="campo"><label for="o">${sugeridos.length ? 'Otro negocio, por su Instagram' : 'Su cuenta de Instagram'}</label><input id="o" name="otras" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="200" placeholder="@sucuenta" value="${esc(intento ? intento.otras : otras.map((c) => `@${c.usuario}`).join(', '))}"><p class="sm">Si son varias, sepáralas con comas.</p></div>
${intento?.mala ? `<p class="error" role="alert">"${esc(intento.mala.slice(0, 60))}" no es una cuenta de Instagram. Escríbela con arroba, como @sucuenta.</p>` : ''}<p class="error" id="mas" role="alert"${intento && !intento.mala ? '' : ' hidden'}>Elige ${['', 'una', 'dos', 'tres'][MAX_COMPETIDORES]} a lo más.</p>
<div class="fila"><button class="b1">Ver mi análisis</button>${n.preguntado ? `<a href="/analizador/${n.id}">Volver sin cambiar</a>` : '<button class="enlace" name="saltar" value="1">Saltar</button>'}</div></form></main>
<script>(function(){var f=document.getElementById('fc'),m=document.getElementById('mas');f.addEventListener('change',function(e){if(e.target.type!=='checkbox')return;var x=f.querySelectorAll('[name=c]:checked').length>${MAX_COMPETIDORES};if(x)e.target.checked=false;m.hidden=!x});})()</script>`);
}
/** Un giro que no está en la lista se guarda sin acentos ni mayúsculas ("centro de estetica"): se enseña como lo dice Google. */
export const nombreGiro = (g, n) => (n.tipo && (!g || (claveDe(n.tipo) === g.clave && g.nombre === g.clave.replace(/_/g, ' '))) ? n.tipo : g?.nombre || '');
/** El giro sale de Google; si no es el suyo, lo cambia. giros: [{ clave, nombre }] */
export function paginaGiro({ n, giros }) {
  return marco('Tu giro', `<main class="w"><form method="post" action="/analizador/${n.id}/giro" class="paso"><div class="campo"><h1>¿Cuál es tu giro?</h1><p class="sub">Con esto elegimos con quién compararte.</p></div>
<div class="campo"><label for="g">Giro</label><select id="g" name="giro">${giros.map((g) => `<option value="${esc(g.clave)}"${g.clave === n.giro ? ' selected' : ''}>${esc(nombreGiro(g, n))}</option>`).join('')}</select></div><div class="fila"><button class="b1">Usar este giro</button><a href="/analizador/${n.id}">Volver sin cambiar</a></div></form></main>`);
}
export const paginaCerrada = () => marco('Muy pronto', '<main class="w"><div class="paso"><h1>El analizador todavía no está abierto</h1><p class="sub">Lo estamos terminando. Muy pronto vas a poder ver aquí qué funciona en tu giro.</p></div></main>');
export const paginaNoEsta = () => marco('No está', '<main class="w"><div class="paso"><h1>No encontramos ese análisis</h1><p class="sub">Puede que el enlace esté incompleto o que sea de otra cuenta.</p><a class="b1 ancho" href="/analizador">Ir al inicio</a></div></main>');

/* ---------------- El análisis ---------------- */
const miles = (x) => Number(x || 0).toLocaleString('es-MX');
const MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
/** "26 de diciembre", en hora de Mérida para los momentos y tal cual para los días ("2026-12-03"). */
export const dia = (f) => { if (!f) return ''; const s = typeof f === 'string' && /^\d{4}-\d\d-\d\d$/.test(f) ? f : new Date(+new Date(f) - 6 * 3600e3).toISOString().slice(0, 10); const y = new Date().getUTCFullYear() - Number(s.slice(0, 4)); return `${Number(s.slice(8))} de ${MESES[Number(s.slice(5, 7)) - 1]}${y > 1 || (y === 1 && s.slice(5) < new Date().toISOString().slice(5, 10)) ? ` de ${s.slice(0, 4)}` : ''}`; };
const FORMATO = { video: 'Video', foto: 'Foto', carrusel: 'Carrusel' }, RED = { instagram: 'Instagram', tiktok: 'TikTok', meta_ads: 'Meta' };
const plural = (k, uno, varios) => (k ? `${miles(k)} ${Number(k) === 1 ? uno : varios}` : null);
const junta = (...x) => x.filter(Boolean).map(esc).join(' · ');
const liga = (h, texto) => `<a href="${esc(h.url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(texto)}</a>`;
/** Los textos ajenos llegan sin saltos y con renglones de puntos: se quitan los que no dicen nada. */
const suTexto = (h, largo = 260) => { const t = String(h.texto || '').replace(/(\s[.·•_-]){2,}\s/g, ' ').replace(/(\s*#[\p{L}\p{N}_]+)+\s*$/u, '').trim(); return t.length > largo ? `${t.slice(0, largo).replace(/\s+\S*$/, '')}…` : t; };
const quien = (h) => (h.red === 'meta_ads' ? h.autor : `@${h.autor}`);
/** "¿Ya sabes…" sin cerrar: se le pone su signo. */
export const cerrarSigno = (f) => (f && f.lastIndexOf('¿') > f.lastIndexOf('?') ? `${f.replace(/[\s.]+$/, '')}?` : f);
/** La forma dice "[nombre de la cafetería]": ahí va el suyo. */
const conNombre = (t, n) => String(t || '').replace(/\[(?:el |tu |su )?nombre (?:de(?:l| la| tu| su)?)\s*(?:negocio|local|lugar|restaurante|cafeter[ií]a|taquer[ií]a|pizzer[ií]a|marca|sal[oó]n|jard[ií]n)\]/gi, n.nombre).replace(/\[(una )?ocasion\]/gi, '[la ocasión]');

const prueba = (h) => { const m = h.metricas || {}; return h.tipo === 'anuncio' ? `${miles(m.dias_activo)} días activo` : plural(m.me_gusta, 'me gusta', 'me gusta'); };
function idea(x, n) {
  const f = cerrarSigno(n.frases?.[x.id]);
  return `<article class="t"><h3>${esc(conNombre(x.nombre, n))}</h3><div data-idea="${esc(x.id)}"${f ? '' : ' hidden'}><p class="frase">${esc(f || '')}</p><button class="b2 copiar" type="button" data-copia style="margin-top:10px">Copiar frase</button></div>
<div><p class="sm">Cómo hacerla</p><ol><li><span>${esc(conNombre(x.gancho, n))}</span></li>${x.pasos.map((p) => `<li><span>${esc(conNombre(p, n))}</span></li>`).join('')}</ol></div>
<div class="pie"><p class="sm">Ya funcionó aquí</p>${x.vistas.slice(0, 3).map((h) => `<p>${liga(h, quien(h))} <span class="sm">${esc(prueba(h) || '')}</span></p>`).join('')}</div></article>`;
}
/** Se dice la medida por la que destacó: interacción o vistas. */
const post = (h) => { const m = h.metricas || {}, v = m.veces_vistas >= 2 && m.veces_vistas > m.veces; return `<div class="post"><p class="dato"><b>${esc(String(v ? m.veces_vistas : m.veces))}</b> <span>${v ? 'veces sus vistas normales' : 'veces lo normal en su cuenta'}</span></p><p class="texto">${esc(suTexto(h))}</p><p class="sm">${junta(FORMATO[m.formato], dia(h.fecha), plural(m.vistas, 'vista', 'vistas'), plural(m.me_gusta, 'me gusta', 'me gusta'), plural(m.comentarios, 'comentario', 'comentarios'))}</p>${liga(h, 'Ver en Instagram')}</div>`; };
const cuenta = (c) => `<article class="t"><div class="cuenta"><h3>@${esc(c.autor)}</h3>${c.elegida ? '<span class="sm">La elegiste tú</span>' : ''}</div>${c.posts.map(post).join('')}</article>`;
const anuncio = (h) => { const m = h.metricas || {}; return `<article class="t"><p class="dato"><b>${miles(m.dias_activo)}</b> <span>días activo</span></p><h3>${esc(h.autor)}</h3><p class="texto">${esc(suTexto(h))}</p><p class="sm">${junta(FORMATO[m.formato], m.versiones > 1 ? `${m.versiones} versiones` : null, m.lleva_a ? `lleva a ${m.lleva_a}` : null, `desde el ${dia(h.fecha)}`)}</p>${liga(h, 'Ver el anuncio')}</article>`; };
const viral = (h) => { const m = h.metricas || {}; return `<article class="t"><p class="dato"><b>${miles(m.me_gusta)}</b> <span>me gusta</span></p><h3>@${esc(h.autor)}</h3><p class="texto">${esc(suTexto(h))}</p><p class="sm">${junta(RED[h.red], dia(h.fecha), plural(m.vistas, 'vista', 'vistas'), plural(m.compartidos, 'vez compartido', 'veces compartido'), plural(m.guardados, 'vez guardado', 'veces guardado'), plural(m.comentarios, 'comentario', 'comentarios'))}</p>${liga(h, `Ver en ${RED[h.red]}`)}</article>`; };
const nada = (t) => `<p class="nada">${esc(t)}</p>`;

/** El texto que se busca en la pantalla mientras se escriben las frases. */
const GUION = (ruta) => `<script>(function(){document.addEventListener('click',function(e){var b=e.target.closest('[data-copia]');if(!b)return;var t=b.parentNode.querySelector('.frase').textContent,ok=function(){b.textContent='Copiada';setTimeout(function(){b.textContent='Copiar frase'},2000)};if(navigator.clipboard)navigator.clipboard.writeText(t).then(ok,function(){});else{var a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();ok()}});
var k=0;function pide(){if(!document.querySelector('[data-idea][hidden]')||k++>45)return;fetch(${JSON.stringify(ruta)}).then(function(r){return r.json()}).then(function(j){document.querySelectorAll('[data-idea][hidden]').forEach(function(d){var f=j.frases&&j.frases[d.dataset.idea];if(f){d.querySelector('.frase').textContent=f;d.hidden=false}});if(j.escribiendo)setTimeout(pide,4000)}).catch(function(){})}setTimeout(pide,3000)})()</script>`;

/* ---------------- Lo que se calcula de todo lo leído ---------------- */
const mayus = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());
const RASGO = { mezcla: 'Mejor mezcla', formato: 'Formato', arranque: 'Cómo abrir', tema: 'Tema', largo: 'Duración', dia: 'Día', hora: 'Hora', llamado: 'Cierre' };
/** Menos de 10% arriba de lo normal no es una diferencia: se dice que no la hay en vez de recomendar algo. */
export const CLARA = 1.1;
function funciona(m) {
  const filas = Object.entries(RASGO).map(([k, t]) => { const l = m.funciona?.[k] || []; return l.length > 1 ? { t, x: l[0], peor: l.at(-1), clara: l[0].ajustado >= CLARA } : null; }).filter(Boolean);
  if (!filas.length) return '';
  const si = filas.filter((f) => f.clara), no = filas.filter((f) => !f.clara);
  return `<div class="t"><dl class="datos">${si.map(({ t, x, peor }) => `<div><dt>${t}</dt><dd><b>${esc(mayus(x.que))}</b> <span class="sm">${x.veces} veces lo normal, en ${x.de} publicaciones de ${x.cuentas} ${x.cuentas === 1 ? 'cuenta' : 'cuentas'}.${peor.ajustado <= 0.9 ? ` Lo que menos: ${esc(peor.que)} (${peor.veces}).` : ''}</span></dd></div>`).join('')}</dl>${no.length ? `<p class="sm">Sin diferencia clara: ${esc(no.map((f) => f.t.toLowerCase()).join(', '))}.</p>` : ''}</div>`;
}
const huecos = (m) => (m.oportunidades.length ? `<div class="t"><h3>Casi nadie lo publica</h3><ul class="puntos">${m.oportunidades.map((o) => `<li><b>${esc(o.tema)}.</b> Sale en ${o.publican} de cada 100 publicaciones${o.veces ? ` y cuando sale le va ${o.veces} veces mejor de lo normal` : ''}${o.buscan.length ? `. En TikTok se busca "${esc(o.buscan[0])}"` : ''}.</li>`).join('')}</ul></div>` : '');
/** Quien dejó de publicar no publica "1.6 por semana": se dice desde cuándo no hay nada. */
export const cadaCuanto = (x, visto) => (visto && x.ultima && new Date(visto) - new Date(x.ultima) > 60 * 86400e3 ? `sin publicar desde el ${dia(x.ultima)}` : x.por_semana >= 1 ? `${x.por_semana} por semana` : 'menos de una por semana');
const ritmo = (m, visto) => (m.ritmo.length ? `<div class="t"><h3>Cuánto publican</h3><ul class="puntos">${m.ritmo.slice(0, 6).map((x) => `<li>@${esc(x.autor)}: ${cadaCuanto(x, visto)}</li>`).join('')}</ul></div>` : '');
function dudas(m) {
  const d = m.dudas.dudas.filter((x) => x.personas >= 2).slice(0, 6), r = m.resenas, partes = [];
  if (d.length) partes.push(`<div class="t"><h3>En los comentarios</h3><ul class="puntos">${d.map((x) => `<li><b>${esc(x.duda)}</b> <span class="sm">${plural(x.personas, 'persona', 'personas')}</span></li>`).join('')}</ul><p class="sm">De ${miles(m.dudas.leidos)} comentarios. No guardamos quién escribió.</p></div>`);
  if (m.buscan.length) partes.push(`<div class="t"><h3>Lo que se busca en TikTok</h3><ul class="puntos">${m.buscan.slice(0, 8).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`);
  if (r && (r.elogios.length || r.dudas.length)) partes.push(`<div class="t"><h3>En las reseñas de Google</h3><ul class="puntos">${r.elogios.slice(0, 4).map((x) => `<li>Elogian: ${esc(x.que)}</li>`).join('')}${r.dudas.slice(0, 4).map((x) => `<li>Preguntan: ${esc(x.que)}</li>`).join('')}</ul><p class="sm">De ${r.negocios} ${r.negocios === 1 ? 'negocio' : 'negocios'} de tu giro.</p></div>`);
  return partes.length ? `<div class="dos">${partes.join('')}</div>` : '';
}
const temporada = (t) => `<article class="t"><h3>${esc(t.que)}</h3>${t.siempre ? '' : `<p>${t.ahora ? `Publícalo hasta el ${dia(t.publicar_hasta)}` : `Empieza el ${dia(t.publicar_desde)}`}</p>`}${t.por_que ? `<p class="sm">${esc(t.por_que)}</p>` : ''}${t.criterio ? `<p class="sm">${esc(t.criterio)}.</p>` : ''}${t.fuentes.length ? `<p class="sm">Fuente: ${t.fuentes.map((f) => `<a href="${esc(f)}" target="_blank" rel="noopener noreferrer nofollow">${esc(new URL(f).hostname.replace(/^www\./, ''))}</a>`).join(', ')}</p>` : ''}</article>`;
const SENAL = { etiqueta: (q) => `#${q}`, audio: (q) => `Audio "${q}"`, tema: (q) => q, arranque: (q) => `Abrir con ${q}`, largo: (q) => `Videos ${q.startsWith('de') ? q : `de ${q}`}` };
function sube(m) {
  if (m.comparado_con == null) return '';
  if (!m.comparado_con) return '<p class="sm">Qué temas van subiendo se sabrá desde la segunda semana: hace falta con qué comparar.</p>';
  if (!m.suben.length) return '<p class="sm">Esta semana ningún tema subió lo suficiente para decirlo.</p>';
  return `<div class="t"><h3>Va subiendo</h3><ul class="puntos">${m.suben.map((x) => `<li><b>${esc(SENAL[x.tipo](x.que))}</b> <span class="sm">en ${x.videos} videos de ${x.cuentas} cuentas; ${x.nueva ? 'antes no salía' : `antes, en ${Math.round(x.antes * 100)} de cada 100 y ahora en ${Math.round(x.parte * 100)}`}</span></li>`).join('')}</ul></div>`;
}
function resumenAnuncios(x) {
  if (!x?.total) return '';
  const l = (t, y) => (y?.length ? `${t} ${y.slice(0, 3).map((z) => `${esc(z.que)} (${z.veces})`).join(', ')}.` : '');
  return `<p class="sm">${[l('Mandan a', x.lleva_a), x.nuevos ? `Desde el estudio anterior: ${plural(x.nuevos.length, 'nuevo', 'nuevos') || 'ninguno nuevo'}, ${plural(x.siguen, 'sigue', 'siguen') || 'ninguno sigue'} y ${plural(x.se_fueron, 'ya no está', 'ya no están') || 'no se fue ninguno'}.` : ''].filter(Boolean).join(' ')}</p>`;
}
function tuyo(m) {
  const p = m.propia, r = m.resultados, partes = [];
  if (p) partes.push(`<div class="dos">${p.mejores.map((h) => `<article class="t">${post(h)}</article>`).join('')}</div>${p.mejores.length ? '' : nada('Ninguna de tus publicaciones recientes destacó sobre las demás.')}${p.ritmo ? `<p class="sm">Publicas ${p.ritmo.por_semana >= 1 ? `${p.ritmo.por_semana} veces por semana` : 'menos de una vez por semana'}.</p>` : ''}`);
  if (r) partes.push(`<div class="t"><h3>Lo que publicamos por ti</h3><p class="sm">${plural(r.medidas, 'publicación medida', 'publicaciones medidas')}.</p>${r.mejores.map((x) => `<p><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer nofollow">Ver en ${x.red === 'facebook' ? 'Facebook' : 'Instagram'}</a> <span class="sm">${junta(plural(x.metricas.alcance, 'persona', 'personas'), plural(x.metricas.me_gusta, 'me gusta', 'me gusta'), plural(x.metricas.envios, 'envío', 'envíos'))}</span></p>`).join('')}</div>`);
  return partes.join('');
}

/** muestra: es el negocio de ejemplo, sin sesión ni botones que cambien algo. nota: solo la ve el operador general. */
export function paginaAnalisis(n, a, { muestra = false, nota = '', varios = false, estudiar = null, ruta = `/analizador/${n.id}/frases` } = {}) {
  const giro = nombreGiro(a.giro, n) || 'Tu giro', enCiudad = n.ciudad ? ` en ${n.ciudad}` : '', secciones = [['ideas', 'Ideas para ti', a.ideas.length], ['competencia', 'Competencia', a.competencia.length], ['anuncios', 'Anuncios', a.anuncios.length], ['virales', 'Virales', a.virales.length]], algo = secciones.some((s) => s[2]), m = a.mas || null;
  const x = m ? { funciona: funciona(m) + (m.oportunidades.length || m.ritmo.length ? `<div class="dos">${huecos(m)}${ritmo(m, a.visto?.mes)}</div>` : ''), dudas: dudas(m), temporadas: m.temporadas.map(temporada).join(''), tuyo: tuyo(m) } : {};
  const TITULOS = { ideas: 'Ideas para ti', funciona: 'Qué funciona', temporadas: 'Qué toca', dudas: 'Dudas', competencia: 'Competencia', anuncios: 'Anuncios', virales: 'Virales', tuyo: 'Lo tuyo' }, orden = Object.entries(TITULOS).filter(([id]) => ['ideas', 'competencia', 'anuncios', 'virales'].includes(id) || x[id]);
  const cab = `<div class="cab"><h1>${esc(n.nombre)}</h1><p class="sub">${esc(giro + enCiudad)}</p>${muestra ? '' : `<div class="fila"><a href="/analizador/${n.id}/competencia">${(n.competidores || []).length ? 'Cambiar competencia' : 'Elegir competencia'}</a><a href="/analizador/${n.id}/giro">Cambiar giro</a><a href="/analizador?nuevo=1">${varios ? 'Agregar otro negocio' : 'Cambiar de negocio'}</a>${varios ? '<a href="/analizador?lista=1">Ver todos</a>' : ''}</div>`}</div>${muestra ? '<p class="aviso">Es un negocio de muestra. Las publicaciones, los anuncios y los videos son reales.</p>' : ''}${nota}`;
  if (!algo) return marco(n.nombre, `<main class="w res">${cab}<div class="nada"><h2 style="color:var(--tinta);margin-bottom:6px">Todavía no estudiamos tu giro${esc(enCiudad)}</h2><p>Guardamos tu negocio. Si lo estudiamos, lo vas a ver aquí.</p></div>${estudiar ? `<form method="post" action="/analizador/${n.id}/estudiar" style="margin-top:16px"><button class="b1">Estudiarlo ahora</button><p class="sm" style="margin-top:8px">${esc(estudiar)}</p></form>` : ''}</main>`, { salir: !muestra, clase: 'res' });
  const vio = (d) => (d ? ` Visto el ${dia(d)}.` : ''), pocas = a.sin_datos.length ? `<p class="sm">Todavía no tenemos publicaciones de ${esc(a.sin_datos.map((u) => `@${u}`).join(', '))}.</p>` : '';
  return marco(n.nombre, `<main class="res"><div class="w">${cab}</div>
<nav class="ir" aria-label="Partes del análisis"><div class="w"><ul>${orden.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}</ul></div></nav><div class="w">
<section id="ideas"><h2>Ideas para tu próxima publicación</h2><p class="sub">Salen de lo que ya les funcionó a otros. Cambia lo que está entre corchetes por lo tuyo.</p>${a.ideas.length ? `<div class="dos">${a.ideas.map((x) => idea(x, n)).join('')}</div>` : nada('Todavía no hay ideas de tu giro.')}</section>
${x.funciona ? `<section id="funciona"><h2>Qué le funciona a tu competencia</h2><p class="sub">Comparamos ${miles(m.base.publicaciones)} publicaciones de ${m.base.cuentas} cuentas, cada una contra lo normal de su cuenta.</p>${x.funciona}</section>` : ''}
${x.temporadas ? `<section id="temporadas"><h2>De qué toca hablar</h2><p class="sub">Lo que conviene publicar ahora para llegar a tiempo.</p><div class="dos">${x.temporadas}</div></section>` : ''}
${x.dudas ? `<section id="dudas"><h2>Qué pregunta la gente</h2><p class="sub">Cada duda sirve para una publicación.</p>${x.dudas}</section>` : ''}
<section id="competencia"><h2>Lo que mejor le funcionó a tu competencia</h2><p class="sub">Comparamos cada publicación con lo que esa misma cuenta suele tener.${esc(vio(a.visto.mes))}</p>${pocas}${a.competencia.length ? `<div class="dos">${a.competencia.map(cuenta).join('')}</div>` : nada(`Todavía no tenemos publicaciones de tu competencia${enCiudad}.`)}</section>
<section id="anuncios"><h2>Los anuncios que llevan más tiempo activos</h2><p class="sub">Cuantos más días, más tiempo lleva alguien pagando por él.${esc(vio(a.visto.mes))}</p>${resumenAnuncios(m?.anuncios)}${a.anuncios.length ? `<div class="dos">${a.anuncios.map(anuncio).join('')}</div>` : nada(`No encontramos anuncios de tu giro${enCiudad} con más de tres semanas activos.`)}</section>
<section id="virales"><h2>Lo más viral de la semana en tu giro</h2><p class="sub">De todo México, en TikTok e Instagram.${esc(vio(a.visto.semana))}</p>${m ? sube(m) : ''}${a.virales.length ? `<div class="dos">${a.virales.map(viral).join('')}</div>` : nada('Esta semana no hubo videos de tu giro con más de 500 me gusta.')}</section>
${x.tuyo ? `<section id="tuyo"><h2>Lo que te funciona a ti</h2><p class="sub">Tus publicaciones contra lo normal de tu propia cuenta.</p>${x.tuyo}</section>` : ''}
</div></main>${GUION(ruta)}`, { salir: !muestra, clase: 'res' });
}
export function paginaLista(filas, nota = '') {
  return marco('Negocios', `<main class="w"><div class="paso"><h1>Tus negocios</h1>${nota}<ul class="lista">${filas.map((n) => `<li class="lugar"><h3>${esc(n.nombre)}</h3><p class="sm">${esc(donde(n.direccion) || n.ciudad)}</p><form style="margin:0"><a class="b2" href="/analizador/${n.id}">Ver análisis</a></form></li>`).join('')}</ul><a class="b1 ancho" href="/analizador?nuevo=1">Agregar un negocio</a></div></main>`);
}
/** Lo que solo ve el operador general. */
export function notaOperador({ abierto, pendientes = [] }) {
  return `<div class="aviso"><p><b>Solo tú ves esto.</b> El analizador está ${abierto ? 'abierto a clientes' : 'cerrado para clientes'}.</p>${pendientes.length ? `<p>Por estudiar: ${esc(pendientes.map((p) => `${p.giro || 'sin giro'} en ${p.ciudad || 'sin ciudad'} (${p.negocios})`).join(', '))}.</p>` : ''}</div>`;
}
