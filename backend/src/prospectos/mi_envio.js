// websites.timewins.ai/mi-envio (16-dic-2026): cada operadora registra aquí su correo de envío (dominio propio, validado
// con un código) y su número de WhatsApp. Sebastián (operador general) ve además el estado de todas y los registros DNS
// que le faltan a cada dominio para poder enviar. Mismo candado que /arranque.
import * as R from './remitente.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const llave = (cuenta) => String(cuenta?.email || cuenta?.telefono || '').toLowerCase();

export function paginaMiEnvio({ quien, rem, dominio, wa, aviso, todas = null }) {
  const est = !rem.validado ? '<b style="color:#b45309">Sin validar</b>'
    : dominio?.listo ? '<b style="color:#047857">Validado y listo para enviar</b>'
      : `<b style="color:#b45309">Validado; falta autenticar el dominio para enviar</b>${dominio?.estado ? ` (${esc(dominio.estado)})` : ''}`;
  const waTxt = !wa?.numero ? '<b style="color:#b45309">Sin número</b>'
    : wa.listo ? `+${esc(wa.numero)} <b style="color:#047857">listo para enviar</b>`
      : `+${esc(wa.numero)} <b style="color:#b45309">${wa.motivo === 'no_dado_de_alta' ? 'falta darlo de alta en WhatsApp Business (Meta)' : 'sin confirmar'}</b>`;
  const tabla = todas ? `<h2>Todas las operadoras</h2><table><tr><th>Cuenta</th><th>Correo de envío</th><th>Dominio</th><th>WhatsApp</th><th></th></tr>${todas.map((x) => `<tr><td>${esc(x.cuenta)}</td><td>${esc(x.correo || 'sin validar')}</td><td>${esc(x.dominio || '')}</td><td>${esc(x.whatsapp ? `+${x.whatsapp}` : '')}</td><td>${x.correo ? `<form method="post" action="/mi-envio/prueba" style="margin:0"><input type="hidden" name="cuenta" value="${esc(x.cuenta)}"><button title="Llega a ${esc(process.env.PROSPECCION_CORREO_PRUEBA || 'selem387@gmail.com')}">Mandarme una prueba</button></form>` : ''}</td></tr>`).join('')}</table>` : '';
  const dns = todas && dominio?.registros?.length && !dominio.listo ? `<h2>Registros DNS que faltan en ${esc(R.dominioDe(rem.correo))}</h2><table><tr><th>Tipo</th><th>Nombre</th><th>Valor</th><th>Prioridad</th></tr>${dominio.registros.map((r) => `<tr><td>${esc(r.tipo)}</td><td>${esc(r.nombre)}</td><td style="word-break:break-all">${esc(r.valor)}</td><td>${esc(r.prioridad ?? '')}</td></tr>`).join('')}</table>` : '';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Mi correo y WhatsApp de envío</title><style>body{font-family:system-ui,sans-serif;max-width:640px;margin:0 auto;padding:20px;color:#1d1d1f}
form{margin:10px 0 22px;display:flex;gap:8px;flex-wrap:wrap}input{flex:1;min-width:200px;padding:10px;font-size:16px;border:1px solid #ccc;border-radius:8px}
button{padding:10px 16px;font-size:16px;border:0;border-radius:8px;background:#1a56db;color:#fff}.aviso{background:#eef2ff;padding:12px;border-radius:8px}
table{border-collapse:collapse;width:100%;font-size:14px}td,th{border-bottom:1px solid #eee;padding:6px;text-align:left}</style></head><body>
<h1>Mi correo y WhatsApp de envío</h1><p>${esc(quien)}</p>
${aviso ? `<p class="aviso">${esc(aviso)}</p>` : ''}
<h2>Correo de envío</h2>
<p>Desde este correo salen tus correos a los negocios, y sus respuestas te llegan ahí. Tiene que ser de un dominio propio (no Gmail, Hotmail, Outlook ni Yahoo).</p>
<p>${rem.correo ? esc(rem.correo) + ': ' : ''}${est}</p>
${rem.validado && dominio?.listo ? `<form method="post" action="/mi-envio/prueba"><input type="hidden" name="cuenta" value="${esc(quien)}"><button>Mandar una prueba a ${esc(process.env.PROSPECCION_CORREO_PRUEBA || 'selem387@gmail.com')}</button></form>` : ''}
<form method="post" action="/mi-envio/correo"><input name="correo" type="email" required placeholder="nombre@tuempresa.com" value="${esc(rem.pendiente || '')}"><button>Mandarme el código</button></form>
${rem.pendiente ? `<p>Te mandé un código a ${esc(rem.pendiente)}.</p><form method="post" action="/mi-envio/codigo"><input name="codigo" inputmode="numeric" pattern="[0-9 ]{6,7}" required placeholder="Código de 6 dígitos"><button>Validar</button></form>` : ''}
<h2>Nombre con el que firmas</h2>
<form method="post" action="/mi-envio/nombre"><input name="nombre" required value="${esc(rem.nombre || '')}" placeholder="Tu nombre"><button>Guardar</button></form>
<h2>WhatsApp de envío</h2><p>${waTxt}</p>
<form method="post" action="/mi-envio/whatsapp"><input name="numero" inputmode="tel" required placeholder="10 dígitos" value="${esc(wa?.numero ? wa.numero.slice(-10) : '')}"><button>Guardar</button></form>
${dns}${tabla}</body></html>`;
}

/** deps: almacen, dominio(d), whatsapp(cuenta), alValidar(cuenta), enviar, mx (pruebas). */
export function registrarMiEnvio(app, operador, deps = {}) {
  const almacen = () => deps.almacen || R.almacenPg();
  const volver = (c, aviso) => c.redirect(`/mi-envio?aviso=${encodeURIComponent(aviso)}`, 303);
  app.get('/mi-envio', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    const k = llave(cuenta);
    const rem = await R.remitenteDe(k, { almacen: almacen() });
    const dominio = rem.validado ? await (deps.dominio || R.estadoDominio)(R.dominioDe(rem.correo)).catch((err) => ({ listo: false, estado: `error: ${err.message.slice(0, 80)}` })) : null;
    const wa = await (deps.whatsapp || ((x) => R.whatsappListo(x, { almacen: almacen() })))(k).catch(() => null);
    let todas = null;
    if (cuenta.operador === 'general') {
      todas = (await almacen().todos()).map((x) => ({ cuenta: x.cuenta, correo: x.correo_validado ? x.correo : null, dominio: x.correo_validado ? R.dominioDe(x.correo) : null, whatsapp: x.whatsapp }));
    }
    return c.html(paginaMiEnvio({ quien: k, rem, dominio, wa, aviso: String(c.req.query('aviso') || '').slice(0, 300), todas }), 200, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
  });
  app.post('/mi-envio/correo', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    const b = await c.req.parseBody();
    const r = await R.pedirCodigo(llave(cuenta), b.correo, { almacen: almacen(), enviar: deps.enviar, mx: deps.mx });
    return volver(c, r.ok ? `Te mandé un código de 6 dígitos a ${r.correo}. Vence en 10 minutos; si no lo ves, revisa en spam.` : r.motivo);
  });
  app.post('/mi-envio/codigo', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    const b = await c.req.parseBody();
    const k = llave(cuenta);
    const r = await R.confirmarCodigo(k, b.codigo, { almacen: almacen() });
    if (!r.ok) return volver(c, r.motivo);
    const d = await (deps.alValidar || R.alValidar)(k).catch(() => null);
    return volver(c, `Listo, ${r.correo} quedó validado como tu correo de envío.${d?.enviados ? ` Salieron ${d.enviados} correos que esperaban.` : ''}`);
  });
  // Correo de prueba DESDE el correo de envío de una operadora, siempre al buzón de prueba de Sebastián. El general
  // prueba el de cualquiera; cada operadora solo el suyo (22-dic-2026: para probar sin cambiar de cuenta).
  app.post('/mi-envio/prueba', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    const pedida = String((await c.req.parseBody()).cuenta || '').toLowerCase();
    if (cuenta.operador !== 'general' && pedida !== llave(cuenta)) return volver(c, 'Solo puedes mandar la prueba de tu propio correo de envío.');
    // Siempre al buzón de prueba de Sebastián, nunca a una operadora ni a un negocio.
    const yo = String(process.env.PROSPECCION_CORREO_PRUEBA || 'selem387@gmail.com').toLowerCase();
    const de = pedida;
    try {
      const r = await R.enviarComoOperadora(de, { para: yo, asunto: 'Prueba de envío de Intiviso',
        html: `<p>Prueba del correo de envío de ${esc(de)}.</p><p>Si te llegó, los correos a los negocios salen desde este remitente.</p>` }, { almacen: almacen(), enviar: deps.enviarCorreo, dominio: deps.dominio });
      console.log(`[remitente] prueba desde ${r.desde} a ${yo} por ${r.via} (${r.id || 'sin id'})`);
      return volver(c, `Te mandé la prueba a ${yo} desde ${r.desde} por ${r.via === 'ghl' ? 'GoHighLevel (Intiviso)' : r.via}.`);
    } catch (err) {
      if (err.pendiente) return volver(c, `No salió: ${R.textoPendiente(err.pendiente, { datos: err.datos })}`);
      console.error('[remitente] prueba', err.message);
      return volver(c, `No salió: ${err.message.slice(0, 200)}`);
    }
  });
  app.post('/mi-envio/nombre', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    const r = await R.guardarNombre(llave(cuenta), (await c.req.parseBody()).nombre, { almacen: almacen() });
    return volver(c, r.ok ? `Firmas como ${r.nombre}.` : r.motivo);
  });
  app.post('/mi-envio/whatsapp', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    const r = await R.guardarWhatsapp(llave(cuenta), (await c.req.parseBody()).numero, { almacen: almacen() });
    return volver(c, r.ok ? `Guardé tu WhatsApp +${r.whatsapp}.` : r.motivo);
  });
}
