// Pantalla de "Negocios" en el navegador. Los datos vienen de negocios.js; aquí solo se pintan, se filtran y se piden las acciones.
{
const $ = (i) => document.getElementById(i), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CFG = JSON.parse($('cfg').textContent);
let items = CFG.items;
const mem = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} }, del(k) { try { sessionStorage.removeItem(k); } catch {} } };
const E = {
  preparacion: { n: 'En preparación', b: 'Ver avance', que: 'El sistema está armando sus propuestas. Solo entras si algo se atoró.', vac: 'Nada en preparación', sig: 'Los negocios nuevos aparecen aquí en cuanto el sistema empieza a armar sus propuestas.' },
  revisar: { n: 'Por revisar', b: 'Editar sitios', que: 'Mira sus sitios, quita los que no sirvan y aprueba el resto.', vac: 'No hay nada por revisar', sig: 'Lo que apruebes pasa a Por enviar.' },
  listos: { n: 'Por enviar', b: 'Enviar Propuestas', que: 'Ya están aprobados. Antes de enviar ves el mensaje y a quién le llega.', vac: 'No hay nada por enviar', sig: 'Aprueba alguno en Por revisar y aparecerá aquí con su mensaje escrito.' },
  enviados: { n: 'Enviados', b: 'Dar seguimiento', que: 'Ya se les escribió y no han contestado. Si contestan, pasan solos a Interesados. A las 48 horas sin respuesta, los que tienes asignados pasan a Por llamar.', vac: 'Nadie pendiente de contestar', sig: 'Envía alguno de Por enviar.' },
  llamar: { n: 'Por llamar', b: 'Llamar', que: 'Se les escribió hace 48 horas o más y no han contestado. Si contestan al WhatsApp de Intiviso o eligen en su liga, salen solos de aquí. Si contestan por otro lado, toca "Ya me contestó".', vac: 'No hay nadie por llamar', sig: 'Aquí llegan solos los que no contesten 48 horas después del primer mensaje.' },
  interesados: { n: 'Interesados', b: 'Dar seguimiento', que: 'Contestaron, eligieron una propuesta o ya tienen su liga de pago. Cuando se suscriben, pasan solos a Clientes.', vac: 'Todavía no hay interesados', sig: 'En cuanto un negocio conteste, aparecerá aquí.' },
  clientes: { n: 'Clientes', b: 'Ver cliente', que: 'Tienen su página en línea y su suscripción de publicaciones.', vac: 'Todavía no hay clientes', sig: 'Un interesado pasa aquí cuando activa su suscripción.' },
  bajas: { n: 'Bajas', b: '', que: 'Pidieron no recibir mensajes. No se les vuelve a escribir.', vac: 'No hay bajas', sig: '' },
};
const ET = Object.keys(E).slice(0, 7), SOL = ET.slice(1), HS = { revisar: 'por-revisar', listos: 'por-enviar', llamar: 'por-llamar', preparacion: 'en-preparacion' };
const GI = CFG.giros, punto = (t) => (/[.?!]$/.test(t) ? t : t + '.'); // "10:15 a.m." ya trae el suyo
let S = { tab: 'revisar', q: '', giro: '', op: '' }, abierto = null, reloj = 0, des = null, otro = null;
try { const g = JSON.parse(mem.get('neg_estado') || 'null'); if (g && E[g.tab]) S = { ...S, ...g }; } catch {}
const guarda = () => mem.set('neg_estado', JSON.stringify(S));

const sin = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const pasa = (b) => (!S.q || sin(b.n).includes(sin(S.q.trim()))) && (!S.giro || b.g === S.giro) && (!S.op || b.o === S.op);
const de = (e) => items.filter((b) => b.e === e && pasa(b)); // ya vienen ordenados: lo más atrasado primero
const MANDA = { publicaciones: 'Enviar publicaciones', planes: 'Enviar planes', fotos: 'Pedir fotos' };
const boton = (b) => (b.e === 'llamar' && !b.tel.l ? 'Ver negocio' : b.e === 'listos' && b.nuevo ? 'Generar propuestas' : b.e === 'listos' && b.pedido ? 'Ver mensaje' : b.mes?.puede && !['listos', 'llamar'].includes(b.e) ? MANDA[b.mes.puede] : b.fase === 'nada' ? 'Generar más' : b.fase === 'chat' ? (b.chat ? 'Seguir en el chat' : '') : b.fila ? 'Ver mensaje' : E[b.e].b);
const editorDe = (b, i) => '/editor/' + b.f + '/' + (i || b.p1 || 1);
const info = (b) => '/negocios/' + b.f + '/info';
const mini = (b, i) => `<span class="mini">${i ? `<img alt="" loading="lazy" data-mini="/negocios/mini/${b.f}/${i}" src="/negocios/mini/${b.f}/${i}">` : ''}</span>`;
const accion = (b) => {
  const t = boton(b), al = `aria-label="${esc(t)}: ${esc(b.n)}"`;
  if (!t) return '';
  // Del chat: el primer toque le da su folio y abre el editor (POST, porque lo da de alta).
  if (b.e === 'revisar' && b.chat !== undefined) return `<form method="post" action="/negocios/${b.f}/editar"><button class="b2" type="submit" ${al}>${t}</button></form>`;
  if (b.fase === 'chat') return b.chat ? `<a class="b2" href="${b.chat}" aria-label="Seguir en el chat: ${esc(b.n)}">Seguir en el chat</a>` : '';
  if (b.e === 'revisar') return `<a class="b2" href="${editorDe(b)}" ${al}>${t}</a>`;
  return `<button class="${b.e === 'listos' ? 'b1' : 'b2'}" type="button" data-${b.e === 'listos' && b.nuevo ? 'pide' : 'abre'}="${b.f}" ${al}>${t}</button>`;
};
const quienEs = (b) => esc([GI[b.g], b.o].filter(Boolean).join(' · '));
// Por revisar (23-dic-2026, Sebastián): los sitios con su botón al lado y, en otra columna, las publicaciones con el suyo.
const pubs = (b) => (b.pub ? `${b.pub} ${b.pub === 1 ? 'publicación' : 'publicaciones'}` : 'Sin publicaciones todavía');
const editaPub = (b) => { const t = 'Editar publicaciones', al = `aria-label="${t}: ${esc(b.n)}"`; return b.pub ? `<a class="b2" href="/negocios/${b.f}/publicaciones" ${al}>${t}</a>` : `<button class="b2" type="button" disabled ${al}>${t}</button>`; };
const libera = (b, c) => (b.lib ? `<button class="${c}" type="button" data-libera="${b.f}" aria-label="Liberar negocio: ${esc(b.n)}">Liberar negocio</button>` : '');
const filaRevisar = (b) => `<li>${mini(b, b.p1)}<div><h3>${esc(b.n)}</h3><small>${quienEs(b)}</small>${libera(b, 'enlace')}</div><div class="par2"><span>${esc(b.s)}</span>${accion(b)}</div><div class="par2"><span>${pubs(b)}${CFG.promos ? `<a class="promos" href="/negocios/${b.f}/promociones" aria-label="Promociones y precios: ${esc(b.n)}">Promociones y precios</a>` : ''}</span>${editaPub(b)}</div></li>`;
const fila = (b) => b.e === 'revisar' ? filaRevisar(b) : `<li>${mini(b, b.p1)}<div><h3>${esc(b.n)}</h3><small>${quienEs(b)}</small></div><div class="estado">${b.e === 'llamar' ? `<b class="num">${esc(b.tel.n || 'Sin teléfono')}</b>Se le escribió ${esc(punto(b.cuando))} ` : ''}${esc(b.s)}${b.mes ? `<span class="demes">${esc(b.mes.titulo)}. ${esc(b.mes.estado)}</span>` : ''}${b.tarde ? `<span class="tarde">${esc(b.tarde)}</span>` : ''}</div><div class="acc">${b.e === 'listos' ? `<a class="b2" href="${info(b)}" aria-label="Info del negocio: ${esc(b.n)}">Info del negocio</a>` : ''}${accion(b)}${libera(b, 'b2')}</div></li>`;

function minis(raiz) {
  for (const im of raiz.querySelectorAll('img[data-mini]')) {
    im.onload = () => im.classList.add('ya');
    if (im.complete && im.naturalWidth) im.classList.add('ya');
    // Si todavía no está hecha, se vuelve a pedir un rato después (el servidor la deja encargada).
    im.onerror = () => { const k = (Number(im.dataset.k) || 0) + 1; im.dataset.k = k; if (k <= 12) setTimeout(() => { if (im.isConnected) im.src = im.dataset.mini + '?v=' + k; }, 15000); };
  }
}
function pinta() {
  const sol = (e, c = '') => `<button type="button" ${c} data-tab="${e}" aria-current="${S.tab === e}">${E[e].n}${E[e].n.startsWith('Por ') ? '&nbsp;' : ' '}(${de(e).length})</button>`;
  $('tabs').innerHTML = SOL.map((e) => sol(e)).join(''); $('aparte').innerHTML = ['preparacion', 'bajas'].map((e) => sol(e, 'class="enlace"')).join('');
  $('queT').hidden = SOL.includes(S.tab); $('queT').textContent = E[S.tab].n;
  $('que').textContent = E[S.tab].que;
  const l = de(S.tab);
  let h;
  if (!l.length) {
    const otras = [...ET, 'bajas'].filter((e) => e !== S.tab && de(e).length), f = S.q || S.giro || S.op, ira = (e) => `<button class="b1" type="button" data-tab="${e}">Ir a ${E[e].n}</button>`;
    h = f ? `<div class="vacio"><h2>Ninguno en ${E[S.tab].n} con esa búsqueda</h2>${otras.length ? `<p>Sí hay en otra etapa:</p>${otras.map((e) => `<button class="b2" type="button" data-tab="${e}">${E[e].n} (${de(e).length})</button>`).join('')}` : '<p>Tampoco en las otras etapas.</p>'}<button class="enlace" type="button" data-limpia>Quitar búsqueda y filtros</button></div>`
      : `<div class="vacio"><h2>${E[S.tab].vac}</h2><p>${E[S.tab].sig}</p>${S.tab === 'listos' && de('revisar').length ? ira('revisar') : ['revisar', 'enviados'].includes(S.tab) && de('listos').length ? ira('listos') : ''}</div>`;
  } else h = `<ul class="lista${S.tab === 'listos' ? ' dos' : S.tab === 'revisar' ? ' rev' : ''}">${l.map(fila).join('')}</ul>`;
  $('list').innerHTML = h; minis($('list'));
  const s = l[0] && boton(l[0]) ? l[0] : null; $('sig').hidden = !s;
  if (s) { $('sigB').textContent = boton(s) + ': ' + s.n; $('sigB').dataset.sig = s.f; }
  guarda();
}
function ir(e) {
  S.tab = e; pinta(); try { history.replaceState(null, '', '#' + (HS[e] || e)); } catch {}
  const t = $('tabs').querySelector('[aria-current=true]'); if (t) { const w = $('tabs'); w.scrollLeft += t.getBoundingClientRect().left - w.getBoundingClientRect().left - 16; }
}

/* ---------------- Ficha ---------------- */
const para = (b) => `<div><h3>A quién le llega</h3><dl class="quien"><dt>Negocio</dt><dd>${esc(b.n)}</dd><dt>WhatsApp</dt><dd>${esc(b.cel || 'No tiene')}</dd><dt>Sale desde</dt><dd>${esc(CFG.sale)}</dd></dl></div>`;
const carta = (t, m) => `<div><h3>${t}</h3><div class="msg">${esc(m)}</div></div>`;
const props = (b) => `<div><h3>Propuestas que verá</h3><div class="props">${b.props.map(([i, nom]) => `<div class="prop"><a class="abre" href="${editorDe(b, i)}" aria-label="Abrir la propuesta ${i} en el editor">${mini(b, i)}</a><b>Propuesta ${i}${nom ? ' · ' + esc(nom) : ''}</b><div class="fila"><a class="enlace" href="${editorDe(b, i)}">Editar</a></div></div>`).join('')}</div></div>`;
// Abre WhatsApp en otra pestaña con el texto escrito: el servidor lo anota y no manda nada.
const waForm = (b, a, t, dentro = '', cl = 'b1') => `<form method="post" action="/negocios/${b.f}/${a}" target="_blank" data-wa="${a}">${dentro}<button class="${cl}" type="submit"${b.cel ? '' : ' disabled'}>${t}</button></form>`;
const AVISO = '<p>Se abre WhatsApp con el mensaje escrito. Mándalo desde ahí.</p>';
// No tiene WhatsApp (23-dic-2026): el mensaje para copiar, por dónde escribirle y, al final, por dónde se lo mandó.
const OTRO = (cl = 'enlace') => `<button class="${cl}" type="button" data-otro>No tiene WhatsApp, mandarlo por otro lado</button>`;
const POR = [['instagram', 'Instagram'], ['messenger', 'Messenger'], ['correo', 'Correo'], ['otro', 'Otro medio']];
const copia = (t = 'Copiar mensaje', cl = 'b1') => `<button class="${cl}" type="button" data-copia>${t}</button>`;
const fichaOtro = (b) => [`<div class="nota"><b>1. Copia el mensaje y mándaselo por donde lo encuentres.</b>${otro.por.length ? `<div class="par">${otro.por.map(([, t, l]) => `<a class="b2" href="${esc(l)}" target="_blank" rel="noopener">${esc(t)}</a>`).join('')}</div>` : '<span>No tenemos sus redes ni su correo. Búscalo en Facebook o Instagram, o llámale y pregunta por dónde se lo mandas.</span>'}${otro.correo ? `<span>Correo: ${esc(otro.correo)}</span>` : ''}${otro.tel ? `<span>Teléfono: ${esc(otro.tel)}</span>` : ''}</div>`
  + carta('Lo que va a leer', otro.texto) + `<div class="nota"><b>2. ¿Por dónde se lo mandaste?</b><span>Con esto pasa a Enviados.</span><div class="par">${POR.map(([k, t]) => `<button class="b2" type="button" data-hace="por-${k}">${t}</button>`).join('')}</div></div>`,
  copia() + '<button class="enlace" type="button" data-regresa>Regresar</button>'];
async function abreOtro(t) {
  t.disabled = true;
  try { const f = abierto, d = await (await fetch('/negocios/' + f + '/otro-medio', { method: 'POST' })).json(); if (abierto !== f) return; if (d.ok) { otro = { ...d, f }; ficha(); $('d').querySelector('.dc').scrollTop = 0; } else toast(d.motivo); }
  catch { toast('No se pudo. Revisa tu conexión e intenta otra vez.'); }
  t.disabled = false;
}
function ficha() {
  const b = items.find((x) => x.f === abierto); if (!b) return $('d').close();
  let c = '', p = '';
  if (otro && otro.f !== b.f) otro = null;
  const pr = (a, t) => `<button class="b1" type="button" data-hace="${a}">${t}</button>`;
  if (b.e === 'preparacion') {
    if (b.fase === 'nada') { c = `<div class="nota"><b>${esc(b.s)}.</b>El negocio sigue aquí: lo que sigue es generar más.</div>`; p = pr('generar', 'Generar más propuestas'); }
    else { c = `<div class="nota"><b>${esc(b.s)}.</b>Cuando termine, pasa solo a Por revisar. No tienes que hacer nada.</div>`; p = '<button class="b2" type="button" data-cierra>Cerrar</button>'; }
  }
  if (b.e === 'listos') {
    const k = b.com;
    c = (k?.estado === 'por_comentar' ? `<div class="nota"><b>Primero, comenta en su ${k.red}.</b>Así el mensaje no les llega en frío.${k.liga ? `<a href="${esc(k.liga)}" target="_blank" rel="noopener">Abrir la publicación</a>` : ''}${k.texto ? `<span>Comentario sugerido: <q>${esc(k.texto)}</q></span>` : ''}<span>Con "Ya comenté", su WhatsApp sale solo mañana entre 10 y 12.</span><div class="par"><button class="b2" type="button" data-hace="ya-comente">Ya comenté</button></div></div>` : '')
      + (k?.estado === 'comentado' || b.fila ? `<div class="nota"><b>${esc(b.s)}.</b>No hace falta mandarlo a mano.</div>` : '')
      + para(b) + carta('Lo que va a leer', b.texto) + props(b);
    if (b.pedido) {
      const ya = b.pedido === 'avisado';
      c = `<div class="nota"><b>${ya ? 'Su mensaje te llegó por Telegram.' : 'Mañana a las 9 te llega por Telegram.'}</b>${ya ? 'Mándalo desde ahí o desde aquí.' : 'Es este mensaje, con una sola liga: sus páginas y sus publicaciones del mes.'}</div>` + para(b) + carta('Lo que va a leer', b.texto) + props(b);
      p = `<a class="b2" href="${info(b)}">Info del negocio</a>` + (ya || b.prueba ? waForm(b, 'enviar', 'Mandar por WhatsApp') + AVISO + OTRO() : '') + (ya ? '<button class="b2" type="button" data-hace="ya-lo-mande">Ya lo mandé</button>' : '') + (ya ? '' : '<button class="enlace" type="button" data-hace="no-pedir">No mandarlo mañana</button>');
    } else p = `<a class="b2" href="${info(b)}">Info del negocio</a>` + (k?.estado === 'comentado' || b.fila ? '' : b.cel ? waForm(b, 'enviar', 'Enviar Propuestas') + AVISO + OTRO() : '<p>No tiene un celular al que escribirle.</p>' + OTRO('b1')) + '<button class="enlace" type="button" data-hace="quitar-aprobacion">Regresar a Por revisar</button>';
  }
  if (b.carr) p = `<button class="b1" type="button" data-portadas="${b.f}">Mandar WhatsApp con sus ${b.carr.n} portadas</button>` + p.replaceAll('class="b1"', 'class="b2"');
  if (b.e === 'enviados' && b.sinWa) { c = `<div class="nota"><b>${esc(b.s)}.</b>Para darle seguimiento, copia este mensaje y mándaselo por ahí mismo.${b.redes.length ? `<div class="par">${b.redes.map(([t, l]) => `<a class="b2" href="${esc(l)}" target="_blank" rel="noopener">Abrir su ${t}</a>`).join('')}</div>` : ''}</div>` + carta('Seguimiento', b.texto); p = copia() + '<button class="b2" type="button" data-hace="contesto">Ya me contestó</button>' + (b.otroMano ? '<button class="enlace" type="button" data-hace="deshacer">No lo mandé, regresarlo a Por enviar</button>' : ''); }
  else if (b.e === 'enviados') { c = `<div class="nota"><b>${esc(b.s)}</b>${b.d ? `Se le escribió hace ${b.d} día${b.d > 1 ? 's' : ''}.` : 'Se le escribió hoy.'}</div>` + para(b) + carta('Seguimiento que va a leer', b.texto); p = waForm(b, 'seguir', 'Enviar seguimiento') + AVISO + (b.mano ? OTRO('b2') : '') + '<button class="b2" type="button" data-hace="contesto">Ya me contestó por otro lado</button>' + (b.mano ? '<button class="enlace" type="button" data-hace="deshacer">No lo mandé, regresarlo a Por enviar</button>' : ''); }
  // Le toca llamada: el teléfono arriba y, debajo, lo de Enviados (el seguimiento y "No tiene WhatsApp").
  if (b.e === 'llamar') {
    const t = b.tel;
    c = `<div class="nota"><b>Lleva 48 horas o más sin contestar.</b>Se le escribió ${esc(punto(b.cuando))}</div><div><h3>A dónde llamar</h3><dl class="quien"><dt>Negocio</dt><dd>${esc(b.n)}</dd><dt>Teléfono</dt><dd>${esc(t.n || 'No lo tenemos')}</dd></dl>${t.duda ? `<p class="duda">${esc(t.duda)}</p>` : ''}${t.mapa ? `<a class="enlace" href="${esc(t.mapa)}" target="_blank" rel="noopener">Ver su ficha de Google Maps</a>` : ''}</div>`
      + (b.vio ? `<div><h3>Qué hizo con el mensaje</h3><dl class="quien vio">${b.vio.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>` : '')
      + `<div class="nota"><b>También puedes escribirle.</b><div class="msg">${esc(b.texto)}</div><div class="par">${b.sinWa ? copia('Copiar mensaje', 'b2') + b.redes.map(([r, l]) => `<a class="b2" href="${esc(l)}" target="_blank" rel="noopener">Abrir su ${r}</a>`).join('') : waForm(b, 'seguir', 'Enviar seguimiento', '', 'b2') + (b.mano ? OTRO('b2') : '')}</div>${b.sinWa || !b.cel ? '' : `<span>Le llega al WhatsApp ${esc(b.cel)}. Sale desde: ${esc(CFG.sale)}.</span>`}</div>`;
    p = (t.l ? `<a class="b1" href="tel:${esc(t.l)}">Llamar al ${esc(t.n)}</a>` : '') + (CFG.promos ? `<a class="b2" href="/negocios/${b.f}/promociones">Qué decir en la llamada</a>` : '') + '<button class="b2" type="button" data-hace="contesto">Ya me contestó</button>';
  }
  if (b.e === 'interesados') { c = `<div class="nota"><b>${esc(b.s)}</b></div><div><h3>Su último mensaje</h3><div class="msg el">${esc(b.m || 'Contestó por otro medio.')}</div></div><div><h3>Tu respuesta</h3><textarea id="resp" name="texto" form="fr" required maxlength="3000" aria-label="Tu respuesta" placeholder="Escribe tu respuesta"></textarea></div>` + para(b); p = waForm(b, 'responder', 'Enviar respuesta').replace('<form ', '<form id="fr" ') + AVISO; }
  if (b.e === 'clientes') {
    c = (b.mal ? `<div class="nota"><b>${esc(b.mal)}.</b>Si no se cubre, su página se pone en pausa.</div>` : '') + `<div>${mini(b, b.p1)}</div><dl class="quien"><dt>Dominio</dt><dd>${esc(b.dom || 'Sin dominio todavía')}</dd>${b.plan ? `<dt>Plan</dt><dd>${esc(b.plan)}</dd>` : ''}<dt>Estado</dt><dd>${esc(b.s)}</dd></dl>` + (b.mal && b.texto ? carta('Aviso que va a leer', b.texto) : '');
    p = (b.mal && b.texto ? waForm(b, 'cobro', 'Enviar aviso de cobro') + AVISO : '') + (b.dom || b.pag ? `<a class="${b.mal ? 'b2' : 'b1'}" href="${esc(b.pag || 'https://' + b.dom)}" target="_blank" rel="noopener">Abrir su página</a>${b.chat ? `<a class="b2" href="${b.chat}">Abrir su chat</a>` : ''}` : b.p1 ? `<a class="b2" href="${editorDe(b)}">Abrir en el editor</a>` : '');
  }
  // Sus publicaciones del mes: cómo van y, si toca, el mensaje que sigue. Va arriba porque es lo que hay que hacer.
  if (b.mes && !(b.pedido && b.e === 'listos' && !b.mes.liga)) {
    const q = b.mes.puede, resto = q ? c.replace(para(b), '') : c;
    const suyas = `<div class="nota"><b>${esc(b.mes.titulo)}.</b>${esc(b.mes.estado)}.${b.mes.liga ? `<div class="par"><a class="b2" href="${esc(b.mes.liga)}" target="_blank" rel="noopener">${b.mes.revisar ? 'Revisar sus publicaciones' : 'Ver su calendario'}</a></div>` : ''}</div>`
      + (q ? para(b) + carta(q === 'fotos' ? 'Mensaje para pedirle fotos' : q === 'planes' ? 'Mensaje con los planes' : 'Mensaje con sus publicaciones', b.mes.texto) : '');
    // En Por llamar lo primero es la llamada: esto va después y sus botones en segundo lugar.
    const llama = b.e === 'llamar', mande = `<button class="b2" type="button" data-hace="mande-${q}">Ya se lo mandé</button>`;
    c = llama ? resto + suyas : suyas + resto;
    if (q && llama) p += b.sinWa ? copia('Copiar sus publicaciones', 'b2') + mande : waForm(b, q, MANDA[q], '', 'b2') + AVISO;
    else if (q && b.sinWa) p = copia() + mande + p.replace(copia(), '');
    else if (q) p = waForm(b, q, MANDA[q]) + AVISO + p.replace(AVISO, '').replaceAll('class="b1"', 'class="b2"');
  }
  if (b.e === 'llamar' && (b.mano || b.otroMano)) p += '<button class="enlace" type="button" data-hace="deshacer">No lo mandé, regresarlo a Por enviar</button>';
  if (otro) [c, p] = fichaOtro(b);
  $('d').innerHTML = `<div class="dt"><div><span class="et">${E[b.e].n}</span><h2 id="dn">${esc(b.n)}</h2><span class="sm">${quienEs(b)}</span>${b.tarde ? `<span class="tarde">${esc(b.tarde)}</span>` : ''}</div><button class="x" type="button" data-cierra aria-label="Cerrar">✕</button></div><div class="dc">${c}</div><div class="dp">${p}</div>`;
  minis($('d'));
  if (!$('d').open) $('d').showModal();
}
function abre(f) { const b = items.find((x) => x.f === f); if (!b) return; if (b.fase === 'chat') { location.href = b.chat; return; } if (b.e === 'revisar') { const fo = $('list').querySelector(`form[action="/negocios/${b.f}/editar"]`); if (fo) fo.requestSubmit(); else location.href = editorDe(b); return; } abierto = f; otro = null; ficha(); }

/* ---------------- "Generar propuestas" ---------------- */
function ventana(b, texto) {
  $('v').innerHTML = `<h2 id="vt">Listo, se están generando las propuestas de ${esc(b.n)}</h2><p>${esc(texto)}</p>${b.prueba ? '<p>En la prueba no hay que esperar a mañana: el mensaje ya está en los pasos.</p><a class="b1" href="/negocios/prueba">Seguir con la prueba</a>' : '<button class="b1" type="button" data-entendido>Entendido</button>'}<button class="enlace" type="button" data-arrepiente="${b.f}">Todavía no, cancelar</button>`;
  $('v').showModal();
}
async function pide(f, t) {
  const b = items.find((x) => x.f === f); if (!b) return; t.disabled = true;
  try { const d = await (await fetch('/negocios/' + f + '/pedir', { method: 'POST' })).json(); if (d.ok) ventana(b, d.mensaje); else toast(d.motivo); await refresca(); }
  catch { toast('No se pudo. Revisa tu conexión e intenta otra vez.'); }
  t.disabled = false;
}

/* ---------------- "Liberar negocio" (solo la cuenta general) ---------------- */
function preguntaLiberar(f) {
  const b = items.find((x) => x.f === f); if (!b) return;
  $('v').innerHTML = `<h2 id="vt">¿Liberar ${esc(b.n)}?</h2><p>${b.o ? `Lo tiene ${esc(b.o)}. ` : ''}Si lo liberas, vuelve a aparecer en el listado de todas las operadoras.</p><button class="b1" type="button" data-suelta="${b.f}">Liberar negocio</button><button class="enlace" type="button" data-entendido>Cancelar</button>`;
  $('v').showModal();
}

/* ---------------- WhatsApp con las portadas ---------------- */
function preguntaPortadas(f) {
  const b = items.find((x) => x.f === f); if (!b?.carr) return;
  $('v').innerHTML = `<h2 id="vt">¿Mandárselo a ${esc(b.n)}?</h2><p>Sale en este momento al ${esc(b.cel)}, desde el número de Intiviso, con las ${b.carr.n} portadas de sus páginas. No se puede deshacer.</p><div class="msg">${esc(b.carr.texto)}</div><button class="b1" type="button" data-manda="${b.f}">Sí, mandarlo</button><button class="enlace" type="button" data-entendido>Todavía no</button>`;
  $('v').showModal();
}

/* ---------------- Avisos y acciones ---------------- */
function toast(t, deshacer = null, seg = 8) { des = deshacer; $('toast').firstElementChild.textContent = t; $('toast').querySelector('button').hidden = !deshacer; $('toast').hidden = false; clearTimeout(reloj); reloj = setTimeout(() => { $('toast').hidden = true; des = null; }, seg * 1000); }
let pidiendo = false;
async function refresca() {
  if (pidiendo) return; pidiendo = true;
  try {
    const r = await fetch('/negocios/datos', { cache: 'no-store', redirect: 'manual' });
    if (r.type === 'opaqueredirect' || r.status === 401 || r.status === 403) { location.reload(); return; }
    if (!r.ok) return;
    const n = (await r.json()).items;
    if (JSON.stringify(n) === JSON.stringify(items)) return;
    items = n; campos();
    // Con la ficha abierta o escribiendo una respuesta no se repinta la ficha: se perdería lo escrito.
    pinta();
  } catch {} finally { pidiendo = false; }
}
async function hace(f, a, { callado = false } = {}) {
  try {
    const r = await fetch('/negocios/' + f + '/' + a, { method: 'POST' }), d = await r.json();
    $('d').close(); await refresca();
    if (!callado || !d.ok) toast(d.ok ? d.mensaje : d.motivo, d.ok && a === 'quitar-aprobacion' ? { f, a: 'aprobar' } : null);
    return d.ok;
  } catch { toast('No se pudo. Revisa tu conexión e intenta otra vez.'); return false; }
}
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('button'); if (!t) return; const x = t.dataset;
  if (x.tab) return ir(x.tab); if (x.pide) return pide(x.pide, t); if (x.abre) return abre(x.abre); if (x.sig) return items.find((b) => b.f === x.sig)?.nuevo ? pide(x.sig, t) : abre(x.sig);
  if ('entendido' in x) return $('v').close(); if (x.arrepiente) { $('v').close(); return hace(x.arrepiente, 'no-pedir'); }
  if (x.portadas) return preguntaPortadas(x.portadas); if (x.manda) { t.disabled = true; t.textContent = 'Mandando. Tarda un minuto.'; return hace(x.manda, 'carrusel').then(() => $('v').close()); }
  if (x.libera) return preguntaLiberar(x.libera); if (x.suelta) { $('v').close(); return hace(x.suelta, 'liberar'); }
  if ('limpia' in x) { S.q = S.giro = S.op = ''; campos(); return pinta(); }
  if ('cierra' in x) return $('d').close();
  if ('otro' in x) return abreOtro(t); if ('regresa' in x) { otro = null; return ficha(); }
  if ('copia' in x) { const b = items.find((y) => y.f === abierto); navigator.clipboard.writeText(otro?.texto || (b.sinWa && b.mes?.puede && !(b.e === 'llamar' && t.closest('.dc')) ? b.mes.texto : b.texto)).then(() => { t.textContent = 'Copiado'; }, () => toast('No se pudo copiar. Selecciónalo y cópialo a mano.')); return; }
  if (x.hace) { t.disabled = true; return hace(abierto, x.hace); }
});
document.addEventListener('submit', (ev) => {
  const a = ev.target.dataset.wa; if (!a) return;
  const b = items.find((y) => y.f === abierto), dicho = { enviar: `Se abrió WhatsApp con el mensaje para ${b.n}. Ya está en Enviados. Si no tiene WhatsApp, ábrelo ahí y mándalo por otro lado.`, seguir: `Se abrió WhatsApp con el seguimiento para ${b.n}.`, responder: `Se abrió WhatsApp con tu respuesta para ${b.n}.`, cobro: `Se abrió WhatsApp con el aviso para ${b.n}.`, publicaciones: `Se abrió WhatsApp con las publicaciones para ${b.n}.`, planes: `Se abrió WhatsApp con los planes para ${b.n}.`, fotos: `Se abrió WhatsApp con el mensaje para pedirle fotos a ${b.n}.` }[a];
  // Se cierra después de que el navegador tomó el formulario.
  setTimeout(() => { $('d').close(); toast(dicho, a === 'enviar' ? { f: b.f, a: 'deshacer' } : null, 12); setTimeout(refresca, 1200); }, 60);
});
$('toast').querySelector('button').onclick = () => { const x = des; $('toast').hidden = true; if (x) hace(x.f, x.a); };
$('d').addEventListener('click', (e) => { if (e.target === $('d')) $('d').close(); });
$('q').oninput = (e) => { S.q = e.target.value; pinta(); }; $('giro').onchange = (e) => { S.giro = e.target.value; pinta(); }; $('op').onchange = (e) => { S.op = e.target.value; pinta(); };
const campos = () => {
  const ops = [...new Set(items.map((b) => b.o).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')), gs = Object.keys(GI).filter((g) => items.some((b) => b.g === g));
  if (S.op && !ops.includes(S.op)) S.op = ''; if (S.giro && !gs.includes(S.giro)) S.giro = '';
  $('giro').innerHTML = '<option value="">Giro</option>' + gs.map((k) => `<option value="${k}">${GI[k]}</option>`).join('');
  $('op').innerHTML = '<option value="">Operadora</option>' + ops.map((o) => `<option>${esc(o)}</option>`).join('');
  $('q').value = S.q; $('giro').value = S.giro; $('op').value = S.op;
};
const delHash = () => { const h = location.hash.slice(1), k = Object.keys(HS).find((x) => HS[x] === h); return k || (Object.hasOwn(E, h) ? h : null); };
const primera = () => ['revisar', 'listos', 'interesados', 'llamar', 'enviados'].find((e) => items.some((b) => b.e === e)) || 'preparacion';
addEventListener('hashchange', () => { const h = delHash(); if (h && h !== S.tab) ir(h); });
// Al volver del editor, de WhatsApp o de otra pestaña, la lista se pone al día sola.
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresca(); });
addEventListener('pageshow', (e) => { if (e.persisted) refresca(); });
setInterval(() => { if (!document.hidden && !$('d').open) refresca(); }, 60000);
const h0 = delHash(); if (h0) S.tab = h0; else if (!mem.get('neg_estado')) S.tab = primera();
campos(); ir(S.tab);
const av = mem.get('neg_aviso'); if (av) { mem.del('neg_aviso'); try { const x = JSON.parse(av), b = x.v && items.find((y) => y.f === x.f); if (b) { ir(b.e); ventana(b, x.t); } else toast(x.t, x.d || null); } catch {} }
}
