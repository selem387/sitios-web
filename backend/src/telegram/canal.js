// Canal de Telegram para Ari (6-dic-2026): lo que decide el código entre Telegram y Ari, sin red ni base,
// para poder probarlo con sustitutos. La parte que habla con Telegram y con el disco está en index.js.
//   - leerMensaje(message): texto, archivos y ubicación de un mensaje de Telegram.
//   - crearCanal({...}): junta lo que el cliente manda seguido (un álbum llega como varios mensajes), se lo pasa
//     a Ari como un solo turno y reparte su respuesta (texto partido, botones, sin vista previa con varias ligas).
export const usuarioDe = (chatId) => `tg-${chatId}`;
export const chatDe = (usuarioId) => { const m = /^tg-(-?\d{1,20})$/.exec(String(usuarioId || '')); return m ? Number(m[1]) : null; };

export const MAX_ADJ = 18;            // igual que el chat web
export const MAX_MB = 20;             // tope de Telegram para que un bot baje un archivo
const TOPE_TEXTO = 4000;              // Telegram acepta 4096 por mensaje

// Tipo de archivo → extensión con la que se guarda (las mismas que sirve /chat/archivos).
export const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/webm': 'webm', 'application/pdf': 'pdf', 'video/mp4': 'mp4', 'video/quicktime': 'mov' };
const POR_NOMBRE = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', pdf: 'application/pdf', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', oga: 'audio/ogg' };
const tipoDe = (mime) => (mime.startsWith('image/') ? 'imagen' : mime.startsWith('audio/') ? 'audio' : mime.startsWith('video/') ? 'video' : 'documento');

/** Lo que trae un mensaje de Telegram. `omitido` nombra lo que no se puede usar (sticker, archivo de otro tipo…). */
export function leerMensaje(m = {}) {
  const out = { texto: String(m.text || m.caption || '').trim(), archivos: [], ubicacion: null, omitido: null, comando: null };
  const cmd = /^\/([a-z_]+)(?:@\w+)?(?:\s+([\s\S]*))?$/i.exec(out.texto);
  if (cmd) { out.comando = cmd[1].toLowerCase(); out.texto = String(cmd[2] || '').trim(); }
  const pon = (f, mime) => out.archivos.push({ file_id: f.file_id, mime, tipo: tipoDe(mime), peso: f.file_size || 0 });
  if (Array.isArray(m.photo) && m.photo.length) pon(m.photo.reduce((a, b) => ((b.width || 0) * (b.height || 0) >= (a.width || 0) * (a.height || 0) ? b : a)), 'image/jpeg');
  else if (m.voice) pon(m.voice, 'audio/ogg');
  else if (m.audio) pon(m.audio, EXT[m.audio.mime_type] ? m.audio.mime_type : 'audio/mpeg');
  else if (m.video) pon(m.video, m.video.mime_type === 'video/quicktime' ? 'video/quicktime' : 'video/mp4');
  else if (m.video_note) pon(m.video_note, 'video/mp4');
  else if (m.animation) out.omitido = 'gif';
  else if (m.document) {
    let mime = String(m.document.mime_type || '').split(';')[0];
    if (!EXT[mime]) mime = POR_NOMBRE[String(m.document.file_name || '').toLowerCase().split('.').pop()] || '';
    if (EXT[mime]) pon(m.document, mime); else out.omitido = 'archivo';
  } else if (m.location || m.venue) {
    const l = m.location || m.venue.location;
    out.ubicacion = { url: `https://www.google.com/maps?q=${l.latitude},${l.longitude}`, caption: m.venue ? [m.venue.title, m.venue.address].filter(Boolean).join(', ') : '' };
  } else if (m.sticker) out.omitido = 'sticker';
  else if (m.contact) out.texto = [out.texto, `Contacto: ${[m.contact.first_name, m.contact.last_name].filter(Boolean).join(' ')} ${m.contact.phone_number || ''}`.trim()].filter(Boolean).join('\n');
  else if (!out.texto && !out.comando) out.omitido = 'otro';
  return out;
}

/** Parte un texto largo en trozos que Telegram acepta, cortando en saltos de línea o espacios. */
export function partir(texto, tope = TOPE_TEXTO) {
  const partes = [];
  let t = String(texto || '').trim();
  while (t.length > tope) {
    let i = t.lastIndexOf('\n', tope);
    if (i < tope * 0.5) i = t.lastIndexOf(' ', tope);
    if (i < tope * 0.5) i = tope;
    partes.push(t.slice(0, i).trim());
    t = t.slice(i).trim();
  }
  if (t) partes.push(t);
  return partes;
}

const ligas = (t) => (String(t).match(/https?:\/\/\S+/g) || []).length;
/** Mensajes de Ari → llamadas sendMessage. Los botones van en el último; sin botones se quita el teclado anterior.
 * `botones: null` (avisos que llegan solos) no toca el teclado: no debe borrarle los botones de una pregunta pendiente. */
export function armarEnvios(chatId, textos, botones = []) {
  const trozos = (Array.isArray(textos) ? textos : [textos]).map((x) => (typeof x === 'string' ? x : x?.texto)).filter(Boolean).flatMap((t) => partir(t));
  const b = (Array.isArray(botones) ? botones : []).map((x) => String(x).trim()).filter(Boolean).slice(0, 4);
  return trozos.map((text, i) => ({
    chat_id: chatId, text,
    // Con varias ligas (las opciones de diseño) Telegram mostraría la vista previa solo de la primera: mejor ninguna.
    ...(ligas(text) > 1 ? { link_preview_options: { is_disabled: true } } : {}),
    ...(i === trozos.length - 1 && botones !== null
      ? { reply_markup: b.length ? { keyboard: b.map((x) => [{ text: x }]), resize_keyboard: true, one_time_keyboard: true } : { remove_keyboard: true } }
      : {}),
  }));
}

const FALLA = 'Tuve un problema técnico y no alcancé a procesar tu mensaje. ¿Me lo mandas otra vez, por favor? 🙏';
const NO_SIRVE = {
  sticker: 'Por aquí solo puedo recibir texto, notas de voz, fotos, videos y PDF 🙂',
  gif: 'Por aquí solo puedo recibir texto, notas de voz, fotos, videos y PDF 🙂',
  archivo: 'Ese tipo de archivo no lo puedo abrir. Mándame fotos (JPG o PNG), video (MP4 o MOV), notas de voz o PDF, por favor.',
  otro: 'Por aquí solo puedo recibir texto, notas de voz, fotos, videos y PDF 🙂',
};

/**
 * @param enviar     (metodo, cuerpo) → llamada a la API de Telegram
 * @param guardar    (archivo) → {url, mime, tipo}  baja el archivo de Telegram y lo deja en /chat/archivos
 * @param procesar   ({usuario_id, texto, media, canal, reiniciar, metadata}) → respuesta de Ari ({respuestas, botones})
 * @param enSerie    (clave, fn) → cola por usuario
 */
export function crearCanal({ interceptar = null, enviar, guardar, procesar, enSerie, esperaTextoMs = 500, esperaArchivosMs = 1600, cadaEscribiendoMs = 4500, registrar = () => {} }) {
  const lotes = new Map();   // chat → lo que ha mandado y aún no se le pasa a Ari
  const vistos = new Set();  // update_id ya recibidos (Telegram repite si no le llega el 200)

  const decir = async (chatId, textos, botones) => { for (const cuerpo of armarEnvios(chatId, textos, botones)) await enviar('sendMessage', cuerpo); };

  async function despachar(chatId) {
    const lote = lotes.get(chatId);
    lotes.delete(chatId);
    if (!lote) return;
    const usuario_id = usuarioDe(chatId);
    const escribiendo = () => enviar('sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {});
    escribiendo();
    const reloj = setInterval(escribiendo, cadaEscribiendoMs);
    try {
      const archivos = lote.archivos.slice(0, MAX_ADJ);
      const pesados = archivos.filter((a) => a.peso > MAX_MB * 1024 * 1024);
      const bajables = archivos.filter((a) => !pesados.includes(a));
      // Aviso inmediato de recibido (como en el chat web): con archivos Ari tarda más porque los revisa uno por uno.
      if (bajables.length) await enviar('sendMessage', { chat_id: chatId, text: bajables.length === 1 ? 'Recibí tu archivo, lo estoy revisando…' : `Recibí tus ${bajables.length} archivos, los estoy revisando…` }).catch(() => {});
      const media = [];
      let fallidos = 0;
      const cola = bajables.map((a, i) => [a, i]);
      const obrero = async () => { for (let x = cola.shift(); x; x = cola.shift()) { try { media[x[1]] = await guardar(x[0]); } catch (err) { fallidos++; registrar('archivo', err); } } };
      await Promise.all([obrero(), obrero(), obrero(), obrero()]);
      const listos = media.filter(Boolean).concat(lote.ubicaciones);
      const notas = [];
      if (pesados.length) notas.push(`${pesados.length === 1 ? 'Un archivo pesa' : `${pesados.length} archivos pesan`} más de ${MAX_MB} MB y Telegram no me deja recibirlo${pesados.length === 1 ? '' : 's'} así. ¿Me lo${pesados.length === 1 ? '' : 's'} mandas más ligero${pesados.length === 1 ? '' : 's'}?`);
      if (fallidos) notas.push(`No pude recibir ${fallidos === 1 ? 'uno de tus archivos' : `${fallidos} de tus archivos`}. ¿Me lo${fallidos === 1 ? '' : 's'} mandas otra vez?`);
      if (lote.archivos.length > MAX_ADJ) notas.push(`Recibí los primeros ${MAX_ADJ} archivos. Si quieres mandarme más, envíalos en otro mensaje.`);
      if (lote.omitido && !lote.textos.length && !listos.length && !lote.inicio) notas.push(NO_SIRVE[lote.omitido] || NO_SIRVE.otro);
      const texto = lote.textos.join('\n').trim();
      // Nada útil que pasarle a Ari (solo un sticker, solo archivos que no bajaron): se le dice y ya.
      if (!texto && !listos.length && !lote.inicio) { if (notas.length) await decir(chatId, notas); return; }
      const r = await enSerie(usuario_id, () => procesar({ usuario_id, texto, media: listos, canal: 'telegram', reiniciar: false, metadata: { telegram: lote.de } }));
      await decir(chatId, [...notas, ...(r?.respuestas || [])], r?.botones);
    } catch (err) {
      registrar('turno', err);
      await decir(chatId, [FALLA]).catch(() => {});
    } finally { clearInterval(reloj); }
  }

  /** Un update del webhook. Contesta de inmediato; Ari responde en segundo plano. → promesa del despacho (para pruebas) */
  function recibir(update = {}) {
    if (update.update_id != null) {
      if (vistos.has(update.update_id)) return null;
      vistos.add(update.update_id);
      if (vistos.size > 2000) vistos.delete(vistos.values().next().value);
    }
    const m = update.message;
    if (!m?.chat || m.chat.type !== 'private' || m.from?.is_bot) return null;
    // Entrada al panel con celular (panel/celular.js): "/start panel_…" y el número compartido no son plática con Ari.
    if (interceptar && (m.contact || /^\/start(?:@\w+)?\s+panel_/.test(String(m.text || '')))) {
      return Promise.resolve(interceptar(m)).catch((err) => { registrar('panel', err); return false; }).then((atendido) => (atendido ? null : encolar(m)));
    }
    return encolar(m);
  }

  function encolar(m) {
    const chatId = m.chat.id;
    const x = leerMensaje(m);
    let lote = lotes.get(chatId);
    if (!lote) { lote = { textos: [], archivos: [], ubicaciones: [], omitido: null, inicio: false, de: null, temporizador: null, promesa: null, soltar: null }; lotes.set(chatId, lote); lote.promesa = new Promise((ok) => { lote.soltar = ok; }); }
    lote.de = { chat_id: chatId, usuario: m.from?.username || null, nombre: [m.from?.first_name, m.from?.last_name].filter(Boolean).join(' ') || null };
    if (x.comando === 'start') lote.inicio = true;      // abre o retoma la plática (el texto que traiga /start no es del cliente)
    else if (x.comando === 'reintentar') lote.textos.push('/reintentar'); // relanza opciones atoradas (ari2/agente.js)
    else if (x.texto) lote.textos.push(x.texto);
    lote.archivos.push(...x.archivos);
    if (x.ubicacion) lote.ubicaciones.push({ url: x.ubicacion.url, tipo: 'ubicacion', caption: x.ubicacion.caption });
    if (x.omitido) lote.omitido = x.omitido;
    clearTimeout(lote.temporizador);
    const promesa = lote.promesa;
    const soltar = lote.soltar;
    lote.temporizador = setTimeout(() => { despachar(chatId).finally(soltar); }, lote.archivos.length ? esperaArchivosMs : esperaTextoMs);
    return promesa;
  }

  /** Mensajes que Ari manda sin que el cliente escriba (opciones listas, pago recibido, cambios aplicados…). */
  async function avisar(usuarioId, textos, datos = {}) {
    const chatId = chatDe(usuarioId);
    if (chatId === null) return false;
    await decir(chatId, textos, null);
    for (const m of Array.isArray(datos?.media) ? datos.media : []) {
      if (!/^https:\/\//.test(m?.url || '')) continue;
      const foto = m.tipo === 'imagen';
      await enviar(foto ? 'sendPhoto' : 'sendDocument', { chat_id: chatId, [foto ? 'photo' : 'document']: m.url }).catch((err) => registrar('aviso_media', err));
    }
    return true;
  }

  return { recibir, avisar, decir };
}
