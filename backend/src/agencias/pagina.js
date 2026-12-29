// Las pantallas de plataforma.timewins.ai. Todo lo que viene de una persona o de internet pasa por esc().
import { botonSalir } from '../cuentas/salir.js';
import { NOMBRE, REDES } from './entrada.js';
import { MAX_FOTOS } from './datos.js';
import { PASOS, PUBLICACIONES } from './produccion.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
const bonito = (d) => { const t = String(d || ''); return t.length !== 10 ? t : /^(55|56|33|81)/.test(t) ? `${t.slice(0, 2)} ${t.slice(2, 6)} ${t.slice(6)}` : `${t.slice(0, 3)} ${t.slice(3, 6)} ${t.slice(6)}`; };
const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const https = (u) => { try { return /^https?:$/.test(new URL(u).protocol) ? u : ''; } catch { return ''; } };

/** x: { agencia, varias, general } decide qué enlaces lleva arriba. */
export function marco(titulo, cuerpo, x = {}) {
  const a = x.agencia;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(titulo)} · TimeWins</title><link rel="stylesheet" href="/estilo.css"><script src="/app.js" defer></script></head><body>
<header class="barra"><div class="w"><a class="marca" href="${a ? `/a/${a.clave}` : '/'}">timewins.ai${a ? `<span>${esc(a.nombre)}</span>` : ''}</a>${x.varias && a ? '<a href="/?todas=1">Cambiar de agencia</a>' : ''}${x.general ? '<a href="/agencias">Agencias y accesos</a>' : ''}${x.sin ? '' : botonSalir({ clase: 'salir', claseBoton: 'enlace' }).replace(/<script>.*<\/script>/, '')}</div></header>
<main class="w"${x.vivo ? ` data-estado="${esc(x.vivo.url)}" data-version="${esc(x.vivo.v)}" data-cada="${x.vivo.cada || 6000}"` : ''}>${cuerpo}</main></body></html>`;
}
export const sinAcceso = (correo) => marco('Sin acceso', `<h1>Tu cuenta todavía no tiene una agencia</h1><p class="sub">Entraste con ${correo ? `<b>${esc(correo)}</b>` : 'un número de celular, y el acceso de las agencias es por correo'}. Pídele a quien te invitó que dé de alta ese correo, o cierra sesión y entra con otro.</p>`);
export const noEsta = (x = {}) => marco('No encontrado', '<h1>Esta página no existe</h1><p class="sub">Puede que el cliente se haya archivado o que la dirección esté incompleta.</p><p><a class="b1" href="/">Ir al inicio</a></p>', x);
export const fallo = (x = {}) => marco('Algo falló', '<h1>No pudimos abrir esta página</h1><p class="sub">Inténtalo otra vez en un momento. Lo que ya habías guardado no se perdió.</p><p><a class="b1" href="/">Ir al inicio</a></p>', x);
export const elegirAgencia = (l, x) => marco('Agencias', `<h1>¿Con qué agencia vas a trabajar?</h1><div class="lista">${l.map((a) => `<a class="cli" href="/a/${a.clave}"><b>${esc(a.nombre)}</b></a>`).join('')}</div>`, x);

/* ---------------- Clientes ---------------- */
/** Cómo va, en pocas palabras. toca: le toca a la agencia hacer algo. */
export function comoVa(c) {
  switch (c.estado) {
    case 'buscando': return { t: 'Buscando el negocio' };
    case 'elegir': return { t: 'Dinos cuál es', toca: true };
    case 'completando': return { t: 'Reuniendo su información' };
    case 'revisar': return { t: 'Revisa sus datos para empezar', toca: true };
    case 'preparando': return { t: c.paso === 'calendario' ? 'Haciendo sus publicaciones' : 'Haciendo sus páginas' };
    case 'detenido': return { t: c.falta === 'fotos' ? 'Faltan fotos' : 'Se detuvo, ábrelo para ver por qué', toca: true };
    case 'listo': return { t: 'Listo para que lo revises', toca: true };
    case 'aprobado': return { t: 'Listo para mandárselo', toca: true };
    default: return c.pago_estado === 'pagado' ? { t: 'Ya contrató' } : c.opcion_elegida ? { t: 'Ya eligió su página' } : { t: c.abrio ? 'Ya abrió su liga' : 'Enviado, todavía no lo abre' };
  }
}
const nombreDe = (c) => c.nombre || c.texto || c.entrada.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60);
export const lista = (a, l, x) => marco('Clientes', `<div class="fila"><h1 style="margin-right:auto">Clientes</h1><a class="b1" href="/a/${a.clave}/nuevo">Crear un nuevo cliente</a></div>
${l.length ? `<div class="lista">${l.map((c) => { const e = comoVa(c); return `<a class="cli" href="/a/${a.clave}/c/${c.clave}"><b>${esc(nombreDe(c))}</b>${c.ciudad ? `<span class="sm">${esc(c.ciudad)}</span>` : ''}<span class="e${e.toca ? ' toca' : ''}">${esc(e.t)}</span></a>`; }).join('')}</div>` : '<p class="nada">Todavía no hay clientes. Crea el primero con su enlace de Google, su página, cualquiera de sus redes o solo su nombre.</p>'}`, { ...x, agencia: a });

const FALTA = { entrada: 'No entendimos eso. Pega un enlace completo o escribe el nombre del negocio.', limite: 'Hoy ya se crearon muchos clientes. Vuelve a intentarlo mañana.', perfil: 'Ese enlace es de una publicación o de una búsqueda. Pega el de su perfil.' };
export const nuevo = (a, x, { falta = '', entrada = '', ciudad = '' } = {}) => marco('Nuevo cliente', `<a class="volver" href="/a/${a.clave}">Volver a clientes</a><h1>Crear un nuevo cliente</h1>
<p class="sub">Con uno solo basta: su enlace de Google, su página web, su Instagram, Facebook, TikTok, X o YouTube, o el nombre del negocio. Lo demás lo buscamos en internet.</p>
<form class="t" method="post" action="/a/${a.clave}/nuevo">${falta ? `<p class="error" role="alert" id="mal">${esc(FALTA[falta] || FALTA.entrada)}</p>` : ''}
<div class="campo"><label for="q">Enlace o nombre del negocio</label><input type="text" id="q" name="entrada" value="${esc(entrada)}" required maxlength="1200" autocomplete="off" autocapitalize="none"${falta ? ' aria-describedby="mal" aria-invalid="true"' : ''} autofocus></div>
<div class="campo"><label for="ci">Ciudad</label><p class="sm" id="ci2">Si solo pones el nombre o una red, ayuda a encontrar el negocio correcto.</p><input type="text" id="ci" name="ciudad" value="${esc(ciudad)}" maxlength="80" aria-describedby="ci2" autocomplete="off"></div>
<div><button class="b1" type="submit" data-espera="Buscando">Buscar el negocio</button></div></form>`, { ...x, agencia: a });

const cabeza = (a, c, titulo) => `<a class="volver" href="/a/${a.clave}">Volver a clientes</a><h1>${esc(titulo)}</h1>`;
const accion = (a, c, que) => `/a/${a.clave}/c/${c.clave}/${que}`;
const archivar = (a, c) => `<details><summary>Archivar este cliente</summary><p class="sub">Deja de salir en tu lista y no se le hace nada más.</p><form method="post" action="${accion(a, c, 'archivar')}" data-pregunta="¿Archivar este cliente?"><button class="b2" type="submit">Archivar</button></form></details>`;

export const esperando = (a, c, x, vivo) => marco('Buscando', `${cabeza(a, c, c.estado === 'buscando' ? 'Buscando el negocio' : `Reuniendo la información de ${c.datos.nombre || 'tu cliente'}`)}<p class="sub" role="status">${c.estado === 'buscando' ? 'Esta página se actualiza sola en cuanto lo encontremos.' : 'Estamos leyendo su ficha de Google, su página y sus redes. Esta página se actualiza sola.'}</p>`, { ...x, agencia: a, vivo });

export const cual = (a, c, x) => marco('¿Cuál es?', `${cabeza(a, c, c.opciones.length === 1 ? '¿Es este?' : '¿Cuál es tu cliente?')}<p class="sub">Esto encontramos en Google con <b>${esc(c.texto || c.entrada)}</b>.</p>
<div class="lista">${c.opciones.map((o, i) => `<div class="lugar"><div><b>${esc(o.nombre)}</b><p class="sm">${esc([o.tipo, o.direccion].filter(Boolean).join(' · '))}</p>${https(o.maps_url) ? `<a class="sm" href="${esc(o.maps_url)}" target="_blank" rel="noopener noreferrer">Verlo en Google Maps</a>` : ''}</div><form method="post" action="${accion(a, c, 'elegir')}"><input type="hidden" name="i" value="${i}"><button class="b2" type="submit" aria-label="Es ${esc(o.nombre)}, ${esc(o.direccion)}" data-espera="Un momento">Es este</button></form></div>`).join('')}</div>
<form method="post" action="${accion(a, c, 'elegir')}"><input type="hidden" name="i" value="ninguno"><button class="enlace" type="submit">Ninguno es mi cliente</button></form>${archivar(a, c)}`, { ...x, agencia: a });

const campo = (id, etiqueta, valor, { tipo = 'text', nota = '', max = 200, requerido = false, malo = '', modo = '' } = {}) => `<div class="campo"><label for="${id}">${etiqueta}</label>${nota ? `<p class="sm" id="${id}-n">${nota}</p>` : ''}${malo ? `<p class="error" role="alert" id="${id}-m">${esc(malo)}</p>` : ''}<input type="${tipo}" id="${id}" name="${id}" value="${esc(valor)}" maxlength="${max}"${requerido ? ' required' : ''}${modo ? ` inputmode="${modo}"` : ''} autocomplete="off"${malo ? ' aria-invalid="true"' : ''}${nota || malo ? ` aria-describedby="${[nota && `${id}-n`, malo && `${id}-m`].filter(Boolean).join(' ')}"` : ''}></div>`;
const DE = { google: 'Lo tomamos de su ficha de Google.', web: 'Lo tomamos de su página.', internet: 'Lo encontramos en internet. Ábrelo y confirma que sea suyo.' };
const fotosDe = (a, c) => `<section class="t"><h2>Fotos</h2><p class="sub">Usamos las de su ficha de Google, su página y sus redes. Si tienes mejores, súbelas aquí: van primero. Con 12 o más las publicaciones no repiten fotos.</p>
${c.fotos.length ? `<ul class="fotos">${c.fotos.map((f, i) => `<li><img src="${esc(f.url)}" alt="Foto ${i + 1} que subiste" loading="lazy">${c.estado === 'revisar' ? `<form method="post" action="${accion(a, c, 'quitar-foto')}"><input type="hidden" name="foto" value="${esc(f.clave)}"><button class="enlace" type="submit" aria-label="Quitar la foto ${i + 1}">Quitar</button></form>` : ''}</li>`).join('')}</ul>` : ''}
${c.fotos.length < MAX_FOTOS ? `<form method="post" action="${accion(a, c, 'fotos')}" enctype="multipart/form-data" class="campo"><label for="fotos">Subir fotos</label><p class="sm">JPG o PNG, hasta ${MAX_FOTOS} en total.</p><input type="file" id="fotos" name="fotos" accept="image/*" multiple required><div><button class="b2" type="submit" data-espera="Subiendo">Subir</button></div></form>` : ''}</section>`;

/** Los datos que encontró, para corregirlos antes de gastar en generar. mal: { campo: texto } */
export function revisar(a, c, x, { mal = {}, valores = null, aviso = '', sinWa = false } = {}) {
  const d = c.datos, v = valores || { nombre: d.nombre, giro: d.giro, ciudad: d.ciudad, direccion: d.direccion, whatsapp: bonito(d.whatsapp), web: d.web, notas: d.notas, ...Object.fromEntries(REDES.map((r) => [r, d.redes?.[r]])) }, de = (k) => (valores ? '' : DE[d.de?.[k]] || '');
  const tel = d.telefono && d.telefono !== d.whatsapp ? `En internet aparece el ${bonito(d.telefono)}. Confirma si es su WhatsApp.` : 'A este número le mandarás la liga.';
  return marco(d.nombre || 'Datos del cliente', `${cabeza(a, c, d.nombre || 'Datos de tu cliente')}${aviso ? `<p class="aviso" role="status">${esc(aviso)}</p>` : ''}
<p class="sub">${c.falta === 'nombre' || c.falta === 'error' || !d.nombre ? 'No pudimos encontrarlo solos. Completa lo que sepas y con eso empezamos.' : 'Esto encontramos. Corrige lo que haga falta: con estos datos se hacen su página y sus publicaciones.'}</p>
<form class="t" method="post" action="${accion(a, c, 'datos')}" id="datos"><h2>Datos</h2>${Object.keys(mal).length ? '<p class="error" role="alert">Revisa los campos marcados.</p>' : ''}
<div class="dos">${campo('nombre', 'Nombre del negocio', v.nombre, { requerido: true, max: 120, malo: mal.nombre })}${campo('giro', '¿A qué se dedica?', v.giro, { requerido: true, max: 80, malo: mal.giro })}${campo('ciudad', 'Ciudad', v.ciudad, { requerido: true, max: 80, malo: mal.ciudad })}${campo('direccion', 'Dirección', v.direccion, { max: 240 })}${campo('whatsapp', 'WhatsApp del cliente', v.whatsapp, { tipo: 'tel', modo: 'tel', max: 30, nota: tel, malo: mal.whatsapp })}${campo('web', 'Página web', v.web, { max: 300, nota: de('web'), malo: mal.web })}</div>
<div class="campo"><label for="notas">¿Qué más deberíamos saber?</label><p class="sm" id="notas-n">Qué vende, qué lo distingue, qué quiere anunciar. Solo usamos lo que escribas aquí y lo que encontramos, no inventamos nada.</p><textarea id="notas" name="notas" maxlength="2000" aria-describedby="notas-n">${esc(v.notas)}</textarea></div>
<h2>Redes</h2><div class="dos">${REDES.map((r) => campo(r, NOMBRE[r], v[r], { max: 300, nota: de(r), malo: mal[r] })).join('')}</div>
<div class="fila"><button class="b2" type="submit" name="que" value="guardar" data-espera="Guardando">Guardar</button></div></form>
${fotosDe(a, c)}
<section class="t"><h2>Generar</h2><p class="sub">Hacemos sus propuestas de página web y ${PUBLICACIONES} publicaciones con video. Tarda un buen rato y no tienes que quedarte aquí. Nada le llega a tu cliente hasta que tú se lo mandes.</p>
${sinWa ? '<p class="error">Antes hace falta el WhatsApp de tu agencia: es a donde tu cliente te contesta desde su página.</p>' : '<div><button class="b1" type="submit" form="datos" name="que" value="generar" data-espera="Un momento">Generar página y publicaciones</button></div>'}</section>${archivar(a, c)}`, { ...x, agencia: a });
}

const DICE = { material: 'Reunir sus fotos', redes: 'Leer sus redes', paginas: 'Hacer sus páginas', revision: 'Revisar sus páginas', calendario: `Hacer sus ${PUBLICACIONES} publicaciones` };
const avisos = (c) => (c.avisos || []).map((t) => `<p class="aviso">${esc(t)}</p>`).join('');
const pasos = (c, av) => { const k = PASOS.indexOf(c.paso); return `<ol class="pasos">${PASOS.map((p, i) => `<li class="${i < k ? 'ya' : i === k ? 'aqui' : ''}"${i === k ? ' aria-current="step"' : ''}><span>${DICE[p]}${p === 'calendario' && i === k && av?.total ? `: van ${av.hechas} de ${Math.max(av.total, PUBLICACIONES)}` : ''}</span></li>`).join('')}</ol>`; };
export const haciendo = (a, c, x, vivo, { avance, paginas = [] } = {}) => marco(c.datos.nombre, `${cabeza(a, c, c.datos.nombre)}<p class="sub" role="status">Estamos preparando todo. Puedes cerrar esta página: sigue solo.</p>${avisos(c)}<section class="t">${pasos(c, avance)}</section>${paginas.length ? susPaginas(paginas) : ''}${archivar(a, c)}`, { ...x, agencia: a, vivo });

const susPaginas = (l) => `<section class="t"><h2>Sus páginas</h2><p class="sub">Tu cliente las ve con estos mismos números.</p><div class="pags">${l.map((p) => `<a href="${esc(p.url)}" target="_blank" rel="noopener">Ver la página ${p.numero}</a>`).join('')}</div></section>`;
const susPublicaciones = (l) => (l.length ? `<section class="t"><h2>Sus publicaciones</h2><ul class="pubs">${l.map((p) => `<li>${p.video ? `<video src="${esc(p.video)}" poster="${esc(p.imagen)}" controls preload="none" playsinline aria-label="Video ${p.dia}"></video>` : `<img src="${esc(p.imagen)}" alt="Publicación ${p.dia}" loading="lazy">`}<h3>${p.dia}</h3><p>${esc(p.texto)}</p></li>`).join('')}</ul></section>` : '');

const SIGUE = { fotos: 'Sube fotos y toca Continuar.', paginas: 'Puedes subir mejores fotos o intentarlo otra vez.', publicaciones: 'Puedes subir mejores fotos o intentarlo otra vez.', error: 'Inténtalo otra vez. Si vuelve a pasar, avísanos.' };
export const detenido = (a, c, x, { paginas = [], aviso = '' } = {}) => marco(c.datos.nombre, `${cabeza(a, c, c.datos.nombre)}${aviso ? `<p class="aviso" role="status">${esc(aviso)}</p>` : ''}<section class="t"><h2>${c.falta === 'fotos' ? 'Faltan fotos' : 'Se detuvo'}</h2><p>${esc(c.motivo)}</p><p class="sub">${SIGUE[c.falta] || SIGUE.error}</p><form method="post" action="${accion(a, c, 'continuar')}"><button class="b1" type="submit" data-espera="Un momento">Continuar</button></form></section>${fotosDe(a, c)}${paginas.length ? susPaginas(paginas) : ''}${archivar(a, c)}`, { ...x, agencia: a });

export const listo = (a, c, x, { paginas, publicaciones }) => marco(c.datos.nombre, `${cabeza(a, c, c.datos.nombre)}${avisos(c)}<section class="t"><h2>Revísalo antes de mandarlo</h2><p class="sub">Tu cliente va a ver estas ${cuantos(paginas.length, 'página', 'páginas')} y estas ${cuantos(publicaciones.length, 'publicación', 'publicaciones')}. Cuando te gusten, apruébalas y te damos el mensaje para su WhatsApp.</p><form method="post" action="${accion(a, c, 'aprobar')}"><button class="b1" type="submit" data-espera="Un momento">Aprobar y ver el mensaje</button></form></section>${susPaginas(paginas)}${susPublicaciones(publicaciones)}${archivar(a, c)}`, { ...x, agencia: a });

/** Aprobado o ya enviado. m: { texto, wa }, hizo: [texto] */
export const mandar = (a, c, x, { m, hizo, paginas, publicaciones, malo = '' }) => marco(c.datos.nombre, `${cabeza(a, c, c.datos.nombre)}
${c.estado === 'enviado' ? `<section class="t"><h2>Cómo va tu cliente</h2>${hizo.map((t) => `<p>${esc(t)}</p>`).join('')}</section>` : ''}
<section class="t"><h2>${c.estado === 'enviado' ? 'El mensaje que le mandaste' : 'Mándaselo por WhatsApp'}</h2><p class="msj" id="msj">${esc(m.texto)}</p>
${m.wa ? `<div class="fila"><a class="${c.estado === 'enviado' ? 'b2' : 'b1'}" href="${esc(m.wa)}" target="_blank" rel="noopener noreferrer">Abrir WhatsApp con el mensaje</a><button class="b2" type="button" data-copiar="msj" hidden>Copiar el mensaje</button></div><p class="sm">Sale desde tu WhatsApp, al ${esc(bonito(c.datos.whatsapp))}. Nosotros no le mandamos nada.</p>` : ''}
${c.estado === 'enviado' ? '' : `${m.wa ? `<form method="post" action="${accion(a, c, 'enviado')}"><button class="b2" type="submit">Ya se lo mandé</button></form>` : ''}<details${m.wa ? '' : ' open'}><summary>${m.wa ? 'Cambiar su número' : 'Falta su WhatsApp'}</summary><form class="campo" method="post" action="${accion(a, c, 'numero')}"><label for="wa">WhatsApp del cliente</label>${malo ? `<p class="error" role="alert">${esc(malo)}</p>` : ''}<input type="tel" id="wa" name="whatsapp" inputmode="tel" maxlength="30" required><div><button class="b2" type="submit">Guardar número</button></div></form></details>`}</section>${susPaginas(paginas)}${susPublicaciones(publicaciones)}${archivar(a, c)}`, { ...x, agencia: a });

/* ---------------- Agencias y accesos: solo la cuenta general ---------------- */
const formaAgencia = (a, mal = '') => `${mal ? `<p class="error" role="alert">${esc(mal)}</p>` : ''}<div class="dos">${campo(`n-${a.clave || 'nueva'}`, 'Nombre', a.nombre, { requerido: true, max: 80 }).replace(/name="[^"]*"/, 'name="nombre"')}${campo(`w-${a.clave || 'nueva'}`, 'WhatsApp de la agencia', bonito(a.wa), { tipo: 'tel', modo: 'tel', max: 30, nota: 'A este número les contestan sus clientes.' }).replace(/name="[^"]*"/, 'name="wa"')}${campo(`s-${a.clave || 'nueva'}`, 'Página de la agencia', a.sitio, { max: 200 }).replace(/name="[^"]*"/, 'name="sitio"')}${a.clave ? campo(`m-${a.clave}`, 'Clientes que puede generar por día', a.maximo_dia, { tipo: 'number', requerido: true, max: 3 }).replace(/name="[^"]*"/, 'name="maximo_dia" min="0" max="50"') : ''}</div>`;
export const agencias = (l, x, { mal = {}, aviso = '' } = {}) => marco('Agencias y accesos', `<h1>Agencias y accesos</h1>${aviso ? `<p class="aviso" role="status">${esc(aviso)}</p>` : ''}<p class="sub">Cada persona entra con su correo y ve solo los clientes de su agencia. Al agregar un correo no se le manda nada: avísale tú que ya puede entrar en https://plataforma.timewins.ai</p>
${l.map((a) => `<section class="t"><div class="fila"><h2 style="margin-right:auto">${esc(a.nombre)}</h2><a href="/a/${a.clave}">Ver sus ${cuantos(a.clientes, 'cliente', 'clientes')}</a></div>
<form method="post" action="/agencias/${a.clave}/guardar" class="campo">${formaAgencia(a, mal[a.clave])}<div><button class="b2 chico" type="submit" aria-label="Guardar ${esc(a.nombre)}">Guardar</button></div></form>
<h3>Quién entra</h3>${a.personas.length ? `<ul class="lista">${a.personas.map((p) => `<li class="fila"><span style="margin-right:auto;overflow-wrap:anywhere">${esc(p)}</span><form method="post" action="/agencias/${a.clave}/quitar" data-pregunta="¿Quitarle el acceso a ${esc(p)}?"><input type="hidden" name="correo" value="${esc(p)}"><button class="enlace" type="submit" aria-label="Quitar a ${esc(p)}">Quitar</button></form></li>`).join('')}</ul>` : '<p class="nada">Nadie todavía. Solo tú puedes ver esta agencia.</p>'}
<form method="post" action="/agencias/${a.clave}/persona" class="campo"><label for="p-${a.clave}">Dar acceso a este correo</label><input type="email" id="p-${a.clave}" name="correo" maxlength="160" required autocomplete="off"><div><button class="b2 chico" type="submit" aria-label="Dar acceso en ${esc(a.nombre)}">Dar acceso</button></div></form></section>`).join('')}
<form class="t" method="post" action="/agencias/nueva"><h2>Crear otra agencia</h2>${formaAgencia({}, mal.nueva)}<div><button class="b1" type="submit">Crear agencia</button></div></form>`, x);
