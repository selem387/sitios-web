// Los botones "Guardar video" y "Copiar texto" del calendario (31-dic-2026). Corre en el navegador: pagina.js la pone tal cual en su guion, así que
// no puede usar nada de fuera de ella. Aquí aparte para poder probarla (test/calendario_descargar.test.mjs).
//
// - iPhone: lo descargado va a Archivos y no a Fotos. Para que quede en Fotos hay que abrir el menú de compartir, que trae "Guardar video".
// - Android: al revés. Lo descargado sale en la galería, y su menú de compartir no trae cómo guardarlo. Ahí se descarga, y compartir va aparte.
// - Sin menú de compartir (computadora, el navegador de dentro de algunas apps): descarga normal, que es una liga de verdad y sirve aunque todo falle.
export function accionesDelDia(z, { nav = navigator, doc = document, trae = fetch, tactil = matchMedia('(pointer:coarse)').matches } = {}) {
  const [baja, copia, dice, otra] = ['.baja', '.copia', '.dice', '.otra'].map((s) => z.querySelector(s));
  const iphone = /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
  let p = null, url = '', comparte = null, listo = null, corte = null; // listo: el archivo de este día ya en memoria, uno solo
  const di = (t) => { dice.textContent = t; };
  const cosa = () => (p.video ? 'video' : 'imagen');
  const sirve = (f) => { try { return Boolean(nav.share && nav.canShare && nav.canShare({ files: [f] })); } catch { return false; } };
  const letrero = (ya = false) => {
    const lo = p.video ? 'lo' : 'la', guarda = `Guardar ${cosa()}`;
    baja.textContent = ya && comparte === baja ? `Ya está, toca para guardar${lo}` : guarda;
    otra.textContent = comparte === baja ? 'Descargar el archivo' : ya ? `Ya está, toca para compartir${lo}` : 'Compartir';
    for (const b of [baja, otra]) b.removeAttribute('aria-busy');
  };
  const olvida = () => { if (corte) corte.abort(); corte = listo = null; };
  const falla = () => { letrero(); di(comparte === baja ? 'No se pudo. Toca "Descargar el archivo".' : `No se pudo compartir. Toca "Guardar ${cosa()}".`); };
  const compartir = async () => {
    if (corte) return;
    const estaba = Boolean(listo);
    if (!estaba) {
      const c = corte = new AbortController(), reloj = setTimeout(() => c.abort(), 120000);
      comparte.textContent = `Preparando ${p.video ? 'el video' : 'la imagen'}`; comparte.setAttribute('aria-busy', 'true');
      di(comparte === baja ? `Tarda unos segundos. En el menú que se abre, elige "Guardar ${cosa()}".` : 'Tarda unos segundos.');
      try {
        const r = await trae(url, { signal: c.signal });
        if (!r.ok) throw new Error(r.status);
        const b = await r.blob(), n = /filename="([^"]+)"/.exec(r.headers.get('content-disposition') || '');
        if (corte !== c) return; // ya está en otro día, o cerró
        listo = new File([b], n ? n[1] : `publicacion-dia-${p.dia}.${p.video ? 'mp4' : 'jpg'}`, { type: b.type });
      } catch { if (corte === c) { corte = null; falla(); } return; } finally { clearTimeout(reloj); }
      corte = null;
    }
    const f = listo;
    if (!sirve(f)) return falla();
    try {
      // Sin nada que esperar antes de esta línea cuando el archivo ya estaba: el iPhone solo abre el menú pegado al toque.
      await nav.share({ files: [f] });
      if (f === listo) { letrero(); di('Listo.'); }
    } catch (e) {
      if (f !== listo) return;
      if (e.name === 'AbortError') { letrero(); di(''); } // cerró el menú
      else if (e.name === 'NotAllowedError' && !estaba) { letrero(true); di('Ya está. Toca otra vez el botón.'); } // el toque caducó mientras se bajaba
      else falla();
    }
  };
  // Con la ventana del día abierta, lo de afuera no recibe el foco: el campo va dentro de ella.
  const aMano = (t) => {
    const x = doc.createElement('textarea');
    x.value = t; x.readOnly = true; x.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    z.append(x); x.focus({ preventScroll: true }); x.select(); x.setSelectionRange(0, t.length);
    let ok = false;
    try { ok = doc.execCommand('copy'); } catch { /* sin copiar */ }
    x.remove(); copia.focus({ preventScroll: true });
    return ok;
  };
  copia.onclick = async () => {
    const t = p.texto; let ok = true;
    try { await nav.clipboard.writeText(t); } catch { ok = aMano(t); }
    const m = ok ? 'Texto copiado' : 'No se pudo copiar. Deja el dedo sobre el texto para seleccionarlo.';
    di(m);
    if (ok) setTimeout(() => { if (dice.textContent === m) di(''); }, 4000);
  };
  for (const b of [baja, otra]) b.onclick = (e) => {
    if (b === comparte) { e.preventDefault(); return compartir(); }
    di(`Se está descargando.${iphone ? ' La encuentras en la app Archivos.' : ''}${tactil ? ` Si no empieza, abre esta página en ${iphone ? 'Safari' : 'Chrome'}.` : ''}`);
  };
  return {
    olvida,
    /** Al abrir un día. x: la publicación; u: de dónde se baja. */
    pinta(x, u) {
      olvida(); p = x; url = u; di('');
      const puede = sirve(new File(['x'], x.video ? 'a.mp4' : 'a.jpg', { type: x.video ? 'video/mp4' : 'image/jpeg' }));
      comparte = !puede ? null : iphone ? baja : tactil ? otra : null;
      baja.href = otra.href = u; baja.hidden = Boolean(x.adelanto); otra.hidden = Boolean(x.adelanto) || !comparte; // sin su video todavía no hay qué guardar
      letrero();
    },
  };
}
