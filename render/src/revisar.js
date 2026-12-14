import { piezas2d, cajaPrincipal } from './logo_piezas.js';
// Comprobaciones OBJETIVAS de una página (sin IA): fotos deformadas o rotas, fotos repetidas en una sección,
// desborde horizontal, textos/botones encimados y botones fuera de la pantalla. Corre en el navegador.
export async function revisarPagina(page) {
  // Fuerza la carga de imágenes diferidas y recorre la página para que todo se pinte.
  await page.addScriptTag({ content: `window.__piezas2d = ${piezas2d.toString()}; window.__cajaPrincipal = ${cajaPrincipal.toString()};` }).catch(() => {});
  await page.evaluate(async () => {
    document.querySelectorAll('img[loading=lazy]').forEach((i) => { i.loading = 'eager'; });
    for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
    window.scrollTo(0, 0); await new Promise((r) => setTimeout(r, 700)); // deja terminar transiciones al volver arriba (p. ej. logo de la barra)
    await Promise.all(Array.from(document.images).map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 4000); }))));
    // Copia del logo de la barra pedida con CORS: las fotos vienen de otro dominio y sin esto no se pueden medir sus píxeles.
    const lg = document.querySelector('header img, nav img, .barra img, img.logo, [class*="logo"] img');
    if (lg?.currentSrc || lg?.src) {
      const c = new Image(); c.crossOrigin = 'anonymous';
      await new Promise((r) => { c.onload = () => { window.__logoCors = c; r(); }; c.onerror = r; setTimeout(r, 4000); c.src = lg.currentSrc || lg.src; });
    }
  });
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => {
    const prob = [];
    const W = window.innerWidth;
    // checkVisibility: el contenido de un <details> cerrado (acordeón del menú) tiene caja pero no se ve (8-dic-2026, Bistró).
    const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && !el.closest('details:not([open]) > :not(summary)') && (!el.checkVisibility || el.checkVisibility({ visibilityProperty: true })); };
    const nombre = (src) => (src || '').split('?')[0].split('/').pop().replace(/[-_]\d{2,4}w(?=\.)/, '');
    const imgs = Array.from(document.images).filter((i) => !i.closest('.etq,.wa,header,.barra') && visible(i));
    for (const i of imgs) {
      if (i.complete && !i.naturalWidth) { prob.push(`foto rota: ${nombre(i.currentSrc || i.src)}`); continue; }
      const fit = getComputedStyle(i).objectFit;
      if (fit === 'cover' || fit === 'contain' || fit === 'scale-down' || !i.naturalWidth) continue;
      const r = i.getBoundingClientRect();
      const nat = i.naturalWidth / i.naturalHeight, ren = r.width / r.height;
      if (Math.abs(ren - nat) / nat > 0.04) prob.push(`foto deformada (${Math.round(ren * 100) / 100} vs ${Math.round(nat * 100) / 100}): ${nombre(i.currentSrc || i.src)}`);
    }
    // Repetidas dentro de una misma sección (ignora fondos difuminados que duplican la foto a propósito).
    for (const sec of document.querySelectorAll('section, .hero, header.hero')) {
      const vistos = new Map();
      for (const i of sec.querySelectorAll('img')) {
        if (!visible(i) || /blur/.test(getComputedStyle(i).filter) || i.getAttribute('aria-hidden') === 'true' || i.closest('[aria-hidden="true"]')) continue;
        const n = nombre(i.currentSrc || i.src);
        if (!n) continue;
        vistos.set(n, (vistos.get(n) || 0) + 1);
      }
      for (const [n, k] of vistos) if (k > 1) prob.push(`foto repetida ${k} veces en #${sec.id || sec.className.split(' ')[0]}: ${n}`);
    }
    if (document.documentElement.scrollWidth > W + 2) prob.push(`desborde horizontal: la página mide ${document.documentElement.scrollWidth}px en una pantalla de ${W}px`);
    // Botones fuera de la pantalla y textos encimados (en lo visible de cada sección).
    // 14-dic-2026 (Sebastián, AJ en celular: "el número de teléfono está cortado"): cualquier liga o botón con texto, también
    // los de la barra fija (no cuentan en el ancho de la página, así que el "desborde horizontal" no los veía) y aunque su
    // clase no sea .btn. Lo que va dentro de algo que se desliza de lado (carrusel, pestañas) se corta a propósito.
    const btns = Array.from(document.querySelectorAll('a, button, .btn, [role=button]')).filter((b) => visible(b) && !b.closest('.etq,.wa') && (b.textContent || '').trim().length > 1);
    const desliza = (el) => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const c = getComputedStyle(a); if (/auto|scroll|hidden|clip/.test(c.overflowX) && a.scrollWidth > a.clientWidth + 4) return true; } return false; };
    // Solo los que quedan partidos por el borde: los que están enteros fuera (diapositivas siguientes de un carrusel) no cuentan.
    for (const b of btns) { const r = b.getBoundingClientRect(); if (((r.left < -1 && r.right > 0) || (r.right > W + 1 && r.left < W)) && !desliza(b)) prob.push(`${b.matches('a[href^="tel:"],a[href*="wa.me"]') && /\d{3}/.test(b.textContent) ? 'teléfono' : 'botón'} cortado por el borde de la pantalla: "${(b.textContent || '').trim().slice(0, 40)}"`); }
    // Portada en celular (14-dic-2026, Sebastián, AJ): la foto principal ocupa solo una parte del ancho, pegada a un lado, y
    // deja junto a ella un espacio enorme sin nada; o queda una franja vacía alta en la primera pantalla.
    if (W < 700) {
      const H = window.innerHeight;
      const fondoPag = getComputedStyle(document.body).backgroundColor;
      const llenos = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let t = walker.nextNode(); t; t = walker.nextNode()) {
        if (!t.textContent.trim() || !t.parentElement || !visible(t.parentElement) || t.parentElement.closest('.etq,.wa')) continue;
        const rg = document.createRange(); rg.selectNodeContents(t);
        for (const q of rg.getClientRects()) if (q.bottom > 0 && q.top < H) llenos.push(q);
      }
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('.etq,.wa')) continue;
        const q = el.getBoundingClientRect();
        if (q.bottom <= 0 || q.top >= H || q.width < 8 || q.height < 8) continue;
        if (el.matches('img,picture,video,svg,canvas,iframe,input,select,textarea,button,[data-relleno-foto]')) { if (visible(el)) llenos.push(q); continue; }
        const c = getComputedStyle(el);
        if (c.visibility === 'hidden' || +c.opacity < 0.05) continue;
        const bgImg = c.backgroundImage !== 'none' && !/^linear-gradient|^radial-gradient/.test(c.backgroundImage) ? true : false;
        const bgCol = c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundColor !== 'transparent' && c.backgroundColor !== fondoPag && q.width < W * 0.95;
        if (bgImg || bgCol) llenos.push(q);
      }
      const lleno = (x, y) => llenos.some((q) => x >= q.left - 6 && x <= q.right + 6 && y >= q.top - 6 && y <= q.bottom + 6);
      const paso = 12;
      const foto = Array.from(document.images).filter((i) => visible(i) && !i.closest('header,.barra,.etq,.wa,[class*="logo"]')).map((i) => [i, i.getBoundingClientRect()])
        .find(([, r]) => r.top < H * 0.5 && r.bottom > 0 && Math.min(r.bottom, H) - Math.max(r.top, 0) >= H * 0.3);
      if (foto) {
        const r = foto[1];
        const der = W - Math.max(r.right, 0), izq = Math.max(r.left, 0);
        const ancho = Math.min(r.right, W) - Math.max(r.left, 0);
        const [x0, x1] = der >= izq ? [Math.max(r.right, 0), W] : [0, Math.max(r.left, 0)];
        if (ancho < W * 0.85 && x1 - x0 >= W * 0.2) {
          let n = 0, ok = 0;
          for (let y = Math.max(r.top, 0) + paso / 2; y < Math.min(r.bottom, H); y += paso) for (let x = x0 + paso / 2; x < x1; x += paso) { n++; if (lleno(x, y)) ok++; }
          if (n && ok / n < 0.15) prob.push(`portada en celular: la foto principal ocupa solo el ${Math.round((100 * ancho) / W)}% del ancho, pegada a la ${der >= izq ? 'izquierda' : 'derecha'}, y deja vacío el ${Math.round((100 * (x1 - x0)) / W)}% de al lado`);
        }
      }
      let racha = 0, peor = 0;
      for (let y = paso / 2; y < H; y += paso) {
        let algo = false;
        for (let x = paso / 2; x < W && !algo; x += paso) if (lleno(x, y)) algo = true;
        racha = algo ? 0 : racha + paso; peor = Math.max(peor, racha);
      }
      if (peor >= H * 0.22) prob.push(`primera pantalla en celular con una franja vacía de ${Math.round(peor)}px (${Math.round((100 * peor) / H)}% de la pantalla)`);
    }
    // El texto decorativo (aria-hidden, p. ej. la firma a mano que la opción R pone encima de su nombre) se encima a propósito.
    // Texto escondido dentro de un contenedor cerrado (acordeón de menú con alto 0 y overflow oculto) no se ve: no cuenta.
    const escondido = (el) => { const r = el.getBoundingClientRect(); for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const c = getComputedStyle(a); if (/hidden|clip/.test(c.overflowY + c.overflow)) { const q = a.getBoundingClientRect(); if (r.top >= q.bottom - 1 || r.bottom <= q.top + 1) return true; } } return false; };
    const txt = Array.from(document.querySelectorAll('h1,h2,h3,p,.btn,.kicker,.sub')).filter((e) => visible(e) && !e.closest('.etq,.wa,footer,[aria-hidden="true"]') && !escondido(e));
    for (let a = 0; a < txt.length; a++) {
      for (let b = a + 1; b < txt.length; b++) {
        const x = txt[a], y = txt[b];
        if (x.contains(y) || y.contains(x)) continue;
        const r1 = x.getBoundingClientRect(), r2 = y.getBoundingClientRect();
        const iw = Math.min(r1.right, r2.right) - Math.max(r1.left, r2.left), ih = Math.min(r1.bottom, r2.bottom) - Math.max(r1.top, r2.top);
        if (iw > 6 && ih > 6 && iw * ih > 0.15 * Math.min(r1.width * r1.height, r2.width * r2.height)) prob.push(`texto encimado: "${(x.textContent || '').trim().slice(0, 30)}" con "${(y.textContent || '').trim().slice(0, 30)}"`);
      }
    }
    // Letrero de una foto de ejemplo ("Aquí va una foto de tu …") tapado por otro texto (14-dic-2026, Montejo AG: la tarjeta
    // de ejemplo de la galería ponía "Aquí va la descripción…" encima del letrero). Los letreros van con aria-hidden, así que
    // el chequeo de arriba no los ve.
    letreros: for (const l of document.querySelectorAll('.foto-pendiente-txt,.tw-rt-txt')) {
      if (!visible(l)) continue;
      const zona = l.closest('[data-relleno-tarjeta],figure,article,li') || l.parentElement?.parentElement;
      if (!zona) continue;
      const r1 = l.getBoundingClientRect();
      for (const e of zona.querySelectorAll('*')) {
        if (l.contains(e) || e.contains(l) || !visible(e) || !Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)) continue;
        const r2 = e.getBoundingClientRect();
        const iw = Math.min(r1.right, r2.right) - Math.max(r1.left, r2.left), ih = Math.min(r1.bottom, r2.bottom) - Math.max(r1.top, r2.top);
        if (iw > 6 && ih > 6 && iw * ih > 0.15 * Math.min(r1.width * r1.height, r2.width * r2.height)) { prob.push(`texto encimado sobre la foto de ejemplo: "${(e.textContent || '').trim().slice(0, 30)}"`); break letreros; }
      }
    }
    // ---- 7-dic-2026, caso La Tranquera (propuesta A vista en celular) ----
    // a) Botones encimados: dos botones que se pisan, aunque sea por unos píxeles (el chequeo de "texto encimado"
    //    pide un traslape grande y solo mira .btn; aquí cuenta cualquier enlace o botón con forma de botón).
    const esBoton = (e) => {
      if (!visible(e) || e.closest('.etq,.wa,footer,[aria-hidden="true"]')) return false;
      const t = (e.textContent || '').trim(); if (t.length < 2 || t.length > 40) return false;
      const r = e.getBoundingClientRect(); if (r.height < 28 || r.height > 110 || r.width < 60) return false;
      const c = getComputedStyle(e);
      const conFondo = c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundColor !== 'transparent';
      const conBorde = parseFloat(c.borderTopWidth) >= 1 && c.borderTopStyle !== 'none';
      return /\bbtn\b|boton|button|cta/i.test(String(e.className)) || e.tagName === 'BUTTON' || ((conFondo || conBorde) && parseFloat(c.borderTopLeftRadius) >= 4);
    };
    const botones = Array.from(document.querySelectorAll('a, button, [role="button"]')).filter(esBoton).filter((b) => { const r = b.getBoundingClientRect(); return r.right > 0 && r.left < W; });
    encimados: for (let a = 0; a < botones.length; a++) {
      for (let b = a + 1; b < botones.length; b++) {
        const x = botones[a], y = botones[b];
        if (x.contains(y) || y.contains(x)) continue;
        const r1 = x.getBoundingClientRect(), r2 = y.getBoundingClientRect();
        const iw = Math.min(r1.right, r2.right) - Math.max(r1.left, r2.left), ih = Math.min(r1.bottom, r2.bottom) - Math.max(r1.top, r2.top);
        if (iw > 2 && ih > 2) { prob.push(`botones encimados: "${x.textContent.trim().slice(0, 25)}" con "${y.textContent.trim().slice(0, 25)}"`); break encimados; }
        // Pegados o en escalera (7-dic-2026, La Tranquera en celular): dos botones hermanos uno debajo del otro sin
        // separación (menos de 8 px) o con el de abajo corrido hacia un lado (más de 6 px) se ven encimados.
        if (x.parentElement === y.parentElement && iw > 2) {
          const [ar, ab] = r1.top <= r2.top ? [r1, r2] : [r2, r1];
          const hueco = ab.top - ar.bottom, corrido = Math.abs(ab.left - ar.left), centrados = Math.abs((ab.left + ab.right) - (ar.left + ar.right)) < 8;
          if (hueco > -3 && hueco < 40 && (hueco < 8 || (corrido > 6 && !centrados))) { prob.push(`botones encimados o en escalera: "${x.textContent.trim().slice(0, 25)}" con "${y.textContent.trim().slice(0, 25)}" (separación ${Math.round(hueco)}px, corrido ${Math.round(corrido)}px)`); break encimados; }
        }
      }
    }
    // b) En celular, el texto de una sección debe usar el ancho de la pantalla (regla dura del 10 y 13-nov-2026):
    //    si todos sus textos terminan antes del 75% del ancho, la sección quedó en media columna.
    if (W <= 500) {
      for (const sec of document.querySelectorAll('main > section, main > .hero, header.hero, .hero, main section')) {
        if (!visible(sec) || sec.getBoundingClientRect().width < W * 0.8) continue; // 0.8: la sección va dentro de la columna con márgenes
        const bloques = Array.from(sec.querySelectorAll('h1,h2,h3,p')).filter((e) => visible(e) && (e.textContent || '').trim().length > 8 && !e.closest('.etq,.wa,footer,nav,.sl,[aria-hidden="true"]'))
          .map((e) => e.getBoundingClientRect()).filter((r) => r.left >= -1 && r.right <= W + 1 && r.width > 40);
        if (bloques.length < 2) continue;
        // Rejilla de tarjetas (dos columnas de texto): ahí cada texto es angosto a propósito.
        if (bloques.some((r) => r.left > W * 0.4)) continue;
        const der = Math.max(...bloques.map((r) => r.right));
        if (der < W * 0.75) { prob.push(`en celular el texto de la sección #${sec.id || String(sec.className).split(' ')[0] || 'portada'} usa solo el ${Math.round(100 * der / W)}% del ancho de la pantalla`); break; }
      }
    }
    // c) La barra de navegación solo lleva el logo: más de una imagen ahí es una foto que no debe estar.
    const barra = Array.from(document.querySelectorAll('header, nav, .barra, [class*="navbar"], [class*="topbar"]')).find((e) => visible(e) && e.getBoundingClientRect().top < 160 && e.getBoundingClientRect().height < 220); // < 160: debajo de un aviso arriba (p. ej. la franja de muestra borrador)
    if (barra) {
      const enBarra = [...new Set(Array.from(barra.querySelectorAll('img')).filter((i) => visible(i) && i.getBoundingClientRect().width > 24).map((i) => nombre(i.currentSrc || i.src)))];
      if (enBarra.length > 1) prob.push(`la barra de navegación tiene ${enBarra.length} imágenes (solo debe llevar el logo): ${enBarra.slice(0, 3).join(', ')}`);
    }
    // d) Títulos cortados y desproporcionados (8-dic-2026, caso La Tranquera, opción Bistró: "MENÚ" y "CONTACTO" a 200px
    //    con la parte de arriba de las letras cortada por overflow oculto).
    const h1p = Array.from(document.querySelectorAll('h1')).find(visible);
    // La portada puede tener el nombre en letra enorme y el h1 chico como frase (P ficha, W estancia, 13-dic-2026):
    // la medida es la letra más grande de la sección del h1.
    const secH1 = h1p && (h1p.closest('section, header, .hero') || h1p.parentElement);
    const fsH1 = h1p ? Math.max(parseFloat(getComputedStyle(h1p).fontSize), ...Array.from(secH1.querySelectorAll('p,span,div,strong,em,b')).filter((e) => visible(e) && (e.textContent || '').trim().length > 2 && Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))) : 0;
    for (const h of Array.from(document.querySelectorAll('h1,h2,h3')).filter((e) => visible(e) && !e.closest('.etq,.wa,[aria-hidden="true"]'))) {
      const cs = getComputedStyle(h), t = h.textContent.trim().replace(/\s+/g, ' ').slice(0, 30), fs = parseFloat(cs.fontSize);
      if (/hidden|clip/.test(cs.overflowY + cs.overflow) && (h.scrollHeight > h.clientHeight + 4 || h.scrollWidth > h.clientWidth + 4)) prob.push(`texto cortado: el título "${t}" no cabe en su caja y se le cortan las letras`);
      if (h.tagName !== 'H1' && fsH1 && fs > fsH1 * 2.5 && fs > 72) prob.push(`título desproporcionado: "${t}" mide ${Math.round(fs)}px, ${Math.round(fs / fsH1 * 10) / 10} veces el titular de la portada (${Math.round(fsH1)}px)`);
    }
    // e) Logo de la barra: varias piezas sueltas (logo + foto + renglones, recortado de una imagen más grande) o tan chico
    //    que no se distingue (8-dic-2026, caso La Tranquera).
    // El logo de la barra o, si no hay en la barra (opción "logo al centro"), el primero marcado como logo en la página.
    const lg = (barra && Array.from(barra.querySelectorAll('img')).find((i) => visible(i) && i.naturalWidth))
      || Array.from(document.querySelectorAll('img.logo, [class*="logo"] img, img[class*="logo"]')).find((i) => visible(i) && i.naturalWidth);
    const dondeLogo = lg && barra?.contains(lg) ? 'el logo de la barra' : 'el logo';
    if (lg) {
      const lr = lg.getBoundingClientRect();
      try {
        // Componentes 2D del logo (logo_piezas.js, inyectado): piezas fuera del logo principal = foto o texto pegados.
        const fuente = window.__logoCors && window.__logoCors.src === (lg.currentSrc || lg.src) ? window.__logoCors : lg;
        const W0 = fuente.naturalWidth, H0 = fuente.naturalHeight, k = Math.min(1, 480 / Math.max(W0, H0)), w = Math.max(2, Math.round(W0 * k)), h = Math.max(2, Math.round(H0 * k));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(fuente, 0, 0, w, h);
        const caja = window.__piezas2d && window.__cajaPrincipal(window.__piezas2d(ctx.getImageData(0, 0, w, h).data, w, h));
        if (caja) {
          if (caja.fuera) prob.push(`${dondeLogo} trae ${caja.fuera + 1} piezas sueltas (el logo y ${caja.fuera} más: foto o texto alrededor)`);
          const anchoDib = lr.width * (caja.x1 - caja.x0) / w, altoDib = lr.height * (caja.y1 - caja.y0) / h;
          // Diminuto: muy bajo, o angosto y bajo a la vez. Un logo cuadrado o redondo de ~40x40 se ve bien en la barra
          // (13-dic-2026: la regla "ancho < 60" marcaba casi todos los logos redondos y hacía fallar la generación).
          if (altoDib < 22 || (anchoDib < 60 && altoDib < 34)) prob.push(`${dondeLogo} se ve diminuto: su dibujo mide unos ${Math.round(anchoDib)}x${Math.round(altoDib)}px`);
        }
      } catch { if (lr.height < 22) prob.push(`el logo de la barra se ve diminuto: ${Math.round(lr.width)}x${Math.round(lr.height)}px`); }
    }
    // f) Iconos de redes en un solo renglón (13-dic-2026, pedido de Sebastián): que se partan en dos solo se nota con la
    //    página dibujada. Se agrupan por su contenedor y se miden sus cajas: si no comparten renglón, es falla.
    {
      const RED = /facebook|instagram|tiktok|youtube|linkedin|twitter|x\.com|threads|pinterest/i;
      const esIcono = (e) => e.matches('.red,.btn-red') || (e.tagName === 'A' && RED.test(e.getAttribute('href') || '') && e.querySelector('svg,img') && (e.textContent || '').trim().length < 3);
      const grupos = new Map();
      for (const e of Array.from(document.querySelectorAll('.red,.btn-red,a[href]')).filter((x) => esIcono(x) && visible(x) && !x.closest('.wa'))) {
        const caja = e.parentElement?.tagName === 'LI' ? e.parentElement.parentElement : e.parentElement;
        if (!grupos.has(caja)) grupos.set(caja, []);
        grupos.get(caja).push(e.getBoundingClientRect());
      }
      for (const rs of grupos.values()) {
        if (rs.length < 2) continue;
        const renglones = [];
        for (const r of rs.sort((a, b) => a.top - b.top)) if (!renglones.some((t) => Math.abs(t - r.top) < r.height / 2)) renglones.push(r.top);
        if (renglones.length > 1) prob.push(`iconos de redes en dos renglones: ${rs.length} iconos repartidos en ${renglones.length} renglones (deben ir en uno solo)`);
      }
    }
    // g) Letra legible (13-dic-2026, pedido de Sebastián): tamaño calculado en la página dibujada. Piso de 14 px en texto
    //    de lectura y 12 px en todo lo demás (mismos pisos que backend/src/generador/legibilidad.js).
    {
      const Q = 'p,li,dd,dt,td,th,blockquote,label,input,select,textarea,address';
      const chicos = [];
      for (const e of Array.from(document.body.querySelectorAll('*'))) {
        if (e.closest('svg,[aria-hidden="true"],script,style,noscript') || !visible(e)) continue;
        const t = Array.from(e.childNodes).filter((c) => c.nodeType === 3).map((c) => c.nodeValue).join('').trim().replace(/\s+/g, ' ');
        if (!t) continue;
        const piso = e.matches(Q) || e.closest(Q) ? 14 : 12, fs = parseFloat(getComputedStyle(e).fontSize) || 0;
        if (fs && fs < piso - 0.2) chicos.push(`"${t.slice(0, 30)}" ${Math.round(fs * 10) / 10}px`);
      }
      if (chicos.length) prob.push(`letra ilegible: ${chicos.length} textos bajo el tamaño legible (12 px, o 14 px en texto de lectura), p. ej. ${chicos.slice(0, 3).join(', ')}`);
    }
    // ---- Proporción y alineación (10-nov-2026, caso El Rincón del Mayab) ----
    const px = (e) => parseFloat(getComputedStyle(e).fontSize) || 0;
    const parrafos = Array.from(document.querySelectorAll('main p')).filter((e) => visible(e) && (e.textContent || '').trim().length > 40 && !e.closest('.sl,.etq,.wa,footer,.kicker'));
    const tams = parrafos.map(px).sort((a, b) => a - b);
    // Cuerpo = tamaño del texto base de la página (body). La mediana de párrafos engañaba: subtítulos y textos del
    // slider son más grandes a propósito y hacían ver "chicas" descripciones de tamaño normal.
    const cuerpo = px(document.body) || (tams.length ? tams[Math.floor(tams.length / 2)] : 16);
    // 1) Texto de lectura (descripciones, datos) desproporcionadamente chico frente al cuerpo.
    const lectura = Array.from(document.querySelectorAll('main p, main li, main span, main dd')).filter((e) => visible(e) && !e.children.length && (e.textContent || '').trim().length > 25 && !e.closest('.sl,.etq,.wa,footer,.kicker,.btn,nav,.info'));
    const visible2 = visible;
    // Piso de 20 px (10-nov-2026) para todo texto del sitio; excepciones: contador del slider y etiqueta "Propuesta X".
    const todos = Array.from(document.querySelectorAll('body *')).filter((e) => visible(e) && !e.children.length && (e.textContent || '').trim().length > 1 && !e.closest('.sl-pos,.etq,.sl-b,.tr-info,svg,script,style'));
    const chicos = todos.filter((e) => px(e) < 19.5).concat(lectura.filter((e) => px(e) < cuerpo * 0.86));
    if (chicos.length) prob.push(`texto desproporcionadamente chico: ${Math.round(px(chicos[0]))}px (mínimo 20px; cuerpo ${Math.round(cuerpo)}px) ("${chicos[0].textContent.trim().slice(0, 40)}")`);
    if (W >= 1200) {
      // 2) Titular de portada chico para el ancho de la página.
      const h1 = Array.from(document.querySelectorAll('h1')).find(visible);
      if (h1 && px(h1) < 56) prob.push(`titular de portada chico para computadora: ${Math.round(px(h1))}px (mínimo 56px)`);
      // 3) Bloques fuera de la columna del sitio: la columna es el borde izquierdo más común de los h2 de sección.
      const lefts = Array.from(document.querySelectorAll('main h2')).filter(visible).map((e) => Math.round(e.getBoundingClientRect().left));
      const moda = lefts.sort((a, b) => lefts.filter((x) => x === b).length - lefts.filter((x) => x === a).length)[0];
      // Sin columna medible (títulos a todo el ancho o fuera de la pantalla en diseños de scroll horizontal) no se compara.
      if (moda != null && moda >= 4 && moda < W - 40) {
        const bloques = Array.from(document.querySelectorAll('main h1, .hero .sub, .galeria, .just, .tira, .paqs, .quotes, .datos')).filter((e) => visible(e) && !e.closest('.sl,footer'));
        for (const e of bloques) {
          const r = e.getBoundingClientRect(), s = getComputedStyle(e);
          const centrado = Math.abs((r.left + r.right) / 2 - W / 2) < 8 && (s.textAlign === 'center' || e.closest('[style*="center"],.h-logo'));
          if (centrado || r.left < 4) continue; // centrado a propósito o a todo el ancho
          // Portada a dos columnas (p. ej. la F): el subtítulo va a la derecha del titular a propósito (13-dic-2026).
          const h1Hero = e.matches('.sub') && e.closest('.hero')?.querySelector('h1');
          if (h1Hero && visible(h1Hero) && r.left >= h1Hero.getBoundingClientRect().right - 4) continue;
          if (Math.abs(r.left - moda) > 12) { prob.push(`bloque desalineado con la columna del sitio: ${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} empieza en ${Math.round(r.left)}px y la columna en ${moda}px`); break; }
        }
      }
      // 4) Fila de fotos que deja más de un tercio del ancho vacío.
      for (const g of document.querySelectorAll('.just, .tira')) {
        if (!visible(g)) continue;
        const gr = g.getBoundingClientRect(), ims = Array.from(g.querySelectorAll('img')).filter(visible);
        if (!ims.length) continue;
        const der = Math.max(...ims.map((i) => i.getBoundingClientRect().right));
        if (gr.right - der > gr.width / 3) { prob.push('fila de fotos con más de un tercio del ancho vacío'); break; }
      }
    }
    // 4c) Título o párrafo pegado al borde de la pantalla, sin margen (14-dic-2026, Café Montejo AG: "Más de nosotros" con
    // el título y las fotos tocando el borde izquierdo en computadora y en celular). En ambos anchos.
    for (const e of document.querySelectorAll('main h2, main h3, main p')) {
      if (!visible(e) || e.closest('.sl,nav,header,footer,[data-relleno-foto],.foto-pendiente,figure') || desliza(e) || !(e.textContent || '').trim()) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 40 || r.right <= 0 || r.left >= W) continue;
      // Se mide la tinta del texto (no la caja), así un párrafo centrado a todo el ancho no cuenta.
      const rg = document.createRange(); rg.selectNodeContents(e);
      const rs = Array.from(rg.getClientRects()).filter((x) => x.width > 0 && x.height > 0);
      if (!rs.length) continue;
      const izq = Math.min(...rs.map((x) => x.left)), der = Math.max(...rs.map((x) => x.right));
      if (izq < 6 || der > W - 6) { prob.push(`texto pegado al borde de la pantalla, sin margen: "${(e.textContent || '').trim().slice(0, 30)}"`); break; }
    }
    // 4b) Fotos en columnas de periódico (column-count/column-width) que terminan muy disparejas (14-dic-2026, Café Montejo
    // AK, "Más de nosotros": 3 fotos en 2 columnas y un hueco en blanco bajo la más corta). Cuenta como cuadrícula incompleta.
    for (const g of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(g);
      if ((cs.columnCount === 'auto' && cs.columnWidth === 'auto') || g.closest('header,nav,footer,[aria-hidden="true"],#tw-borrador') || !visible(g)) continue;
      const kids = Array.from(g.children).filter((k) => visible(k) && k.querySelector('img,video,picture'));
      if (kids.length < 2) continue;
      const gr = g.getBoundingClientRect();
      const cols = new Map();
      for (const k of kids) { const r = k.getBoundingClientRect(); const x = Math.round(r.left); cols.set(x, Math.max(cols.get(x) || 0, r.bottom)); }
      if (cols.size < 2) continue;
      const fondos = [...cols.values()];
      const hueco = Math.max(...fondos) - Math.min(...fondos);
      if (hueco > 160 && hueco > gr.height * 0.25) {
        const sec = g.closest('section,[id]');
        prob.push(`cuadrícula incompleta: ${sec?.id ? `#${sec.id}` : (sec?.querySelector('h2')?.textContent || 'una sección').trim().slice(0, 30)} tiene columnas de fotos disparejas que dejan un hueco de ${Math.round(hueco)}px`);
        break;
      }
    }
    // 4a) Cuadrícula de tarjetas con la última fila incompleta (14-dic-2026, Sebastián: "Lo más pedido" con un hueco
    // enorme en blanco "no puede pasar nunca"). Las tarjetas de ejemplo que pone la propuesta al abrirse sí cuentan.
    for (const g of document.querySelectorAll('body *')) {
      if (g.children.length < 1 || g.closest('header,nav,footer,[aria-hidden="true"],#tw-borrador,.sl,.sl-cta-bar') || !visible(g)) continue;
      const cs = getComputedStyle(g);
      const grid = /grid/.test(cs.display), flex = /flex/.test(cs.display) && cs.flexWrap === 'wrap' && cs.flexDirection.startsWith('row');
      if (!grid && !flex) continue;
      if (/auto|scroll/.test(cs.overflowX) || g.scrollWidth > g.clientWidth + 4) continue;
      const kids = Array.from(g.children).filter((k) => !/^(SCRIPT|STYLE|TEMPLATE)$/.test(k.tagName) && visible(k) && getComputedStyle(k).position !== 'absolute');
      if (!kids.length || kids.length > 24) continue;
      // Collage con cada foto colocada a mano (grid-column/row explícitos, piezas absolutas o 8+ columnas): no es una
      // cuadrícula de tarjetas y no tiene "última fila" (14-dic-2026, AJ Montejo: el relleno rompía "Lo más pedido").
      if (grid && (kids.some((k) => { const c = getComputedStyle(k); return c.gridColumnStart !== 'auto' || c.gridRowStart !== 'auto'; }) || Array.from(g.children).some((k) => getComputedStyle(k).position === 'absolute') || cs.gridTemplateColumns.split(/\s+(?![^(]*\))/).filter(Boolean).length >= 8)) continue;
      const rs = kids.map((k) => k.getBoundingClientRect());
      const w = Math.max(...rs.map((r) => r.width));
      if (w < 90 || Math.min(...rs.map((r) => r.height)) < 80 || Math.min(...rs.map((r) => r.width)) < w * 0.75) continue;
      // Galería de solo fotos (sin texto) también cuenta, si todas llevan foto.
      const sinTxt = kids.filter((k) => (k.innerText || '').replace(/Aquí va una foto de tu [^.\n]*/gi, '').trim().length < 2).length;
      const conFoto = kids.filter((k) => k.matches('img,picture,video,[data-relleno-foto]') || k.querySelector('img,picture,video,[data-relleno-foto]') || /url\(/.test(getComputedStyle(k).backgroundImage)).length;
      if (sinTxt ? (sinTxt < kids.length || conFoto < kids.length) : conFoto * 2 < kids.length) continue;
      const gap = parseFloat(cs.columnGap) || 0;
      const ancho = g.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      const cols = grid ? cs.gridTemplateColumns.split(/\s+(?![^(]*\))/).filter(Boolean).length : Math.floor((ancho + gap + 1) / (w + gap));
      if (cols < 2 || !(kids.length % cols)) continue;
      const ultima = Math.max(...rs.map((r) => r.top));
      const fila = rs.filter((r) => Math.abs(r.top - ultima) < 4);
      const hueco = ancho - (Math.max(...fila.map((r) => r.right)) - Math.min(...rs.map((r) => r.left)));
      if (hueco < (w + gap) * 0.9) continue;
      const sec = g.closest('section,[id]');
      prob.push(`cuadrícula incompleta: ${sec?.id ? `#${sec.id}` : (sec?.querySelector('h2')?.textContent || 'una sección').trim().slice(0, 30)} tiene ${kids.length} tarjetas en ${cols} columnas y deja un hueco de ${Math.round((100 * hueco) / ancho)}% del ancho`);
      break;
    }
    // 4b) Texto o botón pegado al borde inferior de una sección con fondo propio (sin margen).
    for (const sec of document.querySelectorAll('main section, main .hero')) {
      if (!visible(sec)) continue;
      const cs = getComputedStyle(sec), sr = sec.getBoundingClientRect();
      const conFondo = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent' && cs.backgroundColor !== getComputedStyle(document.body).backgroundColor;
      if (!conFondo) continue;
      const pegado = Array.from(sec.querySelectorAll('h1,h2,p,.btn')).filter((e) => visible(e) && !e.closest('.sl')).find((e) => sr.bottom - e.getBoundingClientRect().bottom < 16);
      // Regla dura (10-nov-2026): slider, foto o marco tampoco pegados al borde inferior de una sección con fondo propio.
      const fotoPegada = Array.from(sec.querySelectorAll('.sl, figure, .marco, .galeria')).filter(visible).find((e) => { const r = e.getBoundingClientRect(); return r.bottom <= sr.bottom + 1 && sr.bottom - r.bottom < 16; });
      if (fotoPegada) { prob.push(`foto o slider pegado al borde inferior de su sección (${String(fotoPegada.className).split(' ')[0] || fotoPegada.tagName.toLowerCase()})`); break; }
      if (pegado) { prob.push(`texto pegado al borde inferior de su sección: "${(pegado.textContent || '').trim().slice(0, 30)}"`); break; }
    }
    // 4c) Menú y botones con fuente sans de pantalla (regla dura 10-nov-2026).
    const SERIF_O_DISPLAY = /serif|bodoni|petrona|spectral|newsreader|gloock|marcellus|italiana|young serif|instrument serif|gluten|grandstander|chango|bagel|syne|unbounded|mono/i;
    const ui = Array.from(document.querySelectorAll('nav a, .barra a, .btn, button')).filter((e) => visible(e) && (e.textContent || '').trim().length > 2 && !e.closest('.etq,.sl-b'));
    const malUI = ui.find((e) => { const f = getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim(); return SERIF_O_DISPLAY.test(f) && !/sans/i.test(f); });
    if (malUI) prob.push(`menú o botón con fuente no apta para interfaz web: ${getComputedStyle(malUI).fontFamily.split(',')[0]} ("${malUI.textContent.trim().slice(0, 25)}")`);
    // 5) Sección con título y una sola imagen (p. ej. "Galería" con el logo).
    for (const sec of document.querySelectorAll('main section')) {
      const h = sec.querySelector('h2'); if (!h || !visible(h)) continue;
      const ims = Array.from(sec.querySelectorAll('img')).filter(visible);
      const texto = (sec.textContent || '').replace(h.textContent, '').trim();
      if (ims.length === 1 && texto.length < 20 && !sec.querySelector('form,video,iframe')) prob.push(`sección "${h.textContent.trim().slice(0, 30)}" con una sola imagen y nada más`);
    }
    // 6) El logo no se repite en la primera pantalla.
    const vh = window.innerHeight;
    const logosArriba = Array.from(document.querySelectorAll('img')).filter((i) => /\blogo/.test(i.className) && visible(i) && !(document.body.classList.contains('l-logo') && i.closest('.barra:not(.ver-logo)')) && +getComputedStyle(i).opacity > 0.2 && !i.closest('[style*="opacity: 0"]') && i.getBoundingClientRect().top < vh && getComputedStyle(i.closest('.barra,header') || i).opacity > 0.2);
    if (logosArriba.length > 1) prob.push(`el logo aparece ${logosArriba.length} veces en la primera pantalla`);
    // 7) Fotos con franjas negras/lisas (letterbox) arriba y abajo o a los lados.
    const lisa = (ctx, x, y, w, h) => { const d = ctx.getImageData(x, y, w, h).data; let s = 0, s2 = 0, n = 0; for (let k = 0; k < d.length; k += 4) { if (d[k + 3] < 200) continue; const v = (d[k] + d[k + 1] + d[k + 2]) / 3; s += v; s2 += v * v; n++; } if (n < d.length / 8) return false; const m = s / n; return m < 35 && Math.sqrt(Math.max(0, s2 / n - m * m)) < 4; }; // los píxeles transparentes (PNG sin fondo) no son franja negra (12-dic-2026) // franja negra (letterbox); un fondo blanco de estudio no cuenta
    for (const i of imgs) {
      if (!i.naturalWidth || /\blogo/.test(i.className) || i.closest('header,.barra,footer')) continue;
      try {
        const w = 120, h = Math.max(2, Math.round(120 * i.naturalHeight / i.naturalWidth)), c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(i, 0, 0, w, h);
        const b = Math.max(2, Math.round(h * 0.03)), bw = Math.max(2, Math.round(w * 0.03));
        if ((lisa(ctx, 0, 0, w, b) && lisa(ctx, 0, h - b, w, b)) || (lisa(ctx, 0, 0, bw, h) && lisa(ctx, w - bw, 0, bw, h))) prob.push(`foto con franjas negras en los bordes: ${nombre(i.currentSrc || i.src)}`);
      } catch { /* imagen de otro dominio: no se puede medir */ }
    }
    const logo = document.querySelector('header img, .barra img');
    const fuente = (sel) => {
      const e = document.querySelector(sel); if (!e) return null;
      const s = getComputedStyle(e); const f = s.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      return { f, ok: Array.from(document.fonts).some((x) => x.family.replace(/["']/g, '') === f && x.status === 'loaded') || !Array.from(document.fonts).some((x) => x.family.replace(/["']/g, '') === f) };
    };
    const fs = [fuente('h1'), fuente('p')].filter(Boolean);
    for (const c of fs) if (!c.ok) prob.push(`la letra ${c.f} no cargó`);
    const familias = [fs[0]?.f || null, fs[1]?.f || null];
    return { problemas: [...new Set(prob)].slice(0, 20), logo: logo ? (logo.complete && logo.naturalWidth > 0) : null, fuentes: { titulos: familias[0], cuerpo: familias[1] } };
  });
}

// Contraste REAL del texto de la primera pantalla contra lo que tiene detrás (foto o color), medido en píxeles:
// se oculta el texto, se captura su zona y se compara su color con el 85% más desfavorable del fondo (WCAG: 4.5, títulos 3).
export async function revisarContraste(page) {
  const items = await page.evaluate(() => {
    const H = window.innerHeight, W = window.innerWidth;
    const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 8 && r.height > 8 && r.top < H && r.bottom > 0 && r.left < W && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; };
    const els = Array.from(document.querySelectorAll('h1,h2,.sub,.kicker,.hero p,section p,.btn')).filter((e) => vis(e) && !e.closest('.etq,.wa,header,.barra,footer') && (e.textContent || '').trim().length > 2).slice(0, 14);
    return els.map((e, k) => {
      e.setAttribute('data-rv', k);
      const s = getComputedStyle(e); const r = e.getBoundingClientRect();
      // El color puede venir como rgb() o como color(srgb 0–1) / oklch (color-mix, colores relativos): se normaliza
      // pintándolo en un canvas (antes color(srgb 0.97 …) se leía como casi negro y daba contraste falso de 1.1:1).
      const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d');
      cx.fillStyle = '#000'; cx.fillStyle = s.color; cx.fillRect(0, 0, 1, 1); const px1 = cx.getImageData(0, 0, 1, 1).data;
      const alfa0 = (s.color.match(/\/\s*([\d.]+)(%?)\s*\)$/) || s.color.match(/rgba\([^)]*,\s*([\d.]+)\)/) || [])[1];
      const m = [px1[0], px1[1], px1[2], alfa0 != null ? Number(alfa0) : 1];
      const tam = parseFloat(s.fontSize), peso = parseInt(s.fontWeight, 10) || 400;
      return { k, texto: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40), color: m.slice(0, 3), alfa: m[3] ?? 1, grande: tam >= 24 || (tam >= 18.6 && peso >= 700), clip: { x: Math.max(0, r.left), y: Math.max(0, r.top), width: Math.min(r.width, W - Math.max(0, r.left)), height: Math.min(r.height, H - Math.max(0, r.top)) } };
    });
  });
  if (!items.length) return [];
  // También el relleno y la sombra del texto: los titulares partidos en letras (opción I) se pintan con -webkit-text-fill-color
  // y antes seguían en la captura, así que se medía el texto contra sí mismo (contraste 1.1:1 falso).
  const estilo = await page.addStyleTag({ content: '[data-rv],[data-rv] *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;-webkit-text-stroke:0!important}' });
  await page.waitForTimeout(150);
  const out = [];
  for (const it of items) {
    if (it.clip.width < 8 || it.clip.height < 8) continue;
    const b64 = (await page.screenshot({ clip: it.clip, type: 'png' })).toString('base64');
    const r = await page.evaluate(async ({ b64, it }) => {
      const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const L = (r, g2, b) => 0.2126 * lin(r) + 0.7152 * lin(g2) + 0.0722 * lin(b);
      const lums = []; for (let i = 0; i < d.length; i += 16) lums.push(L(d[i], d[i + 1], d[i + 2]));
      lums.sort((a, b) => a - b);
      const lt = L(...it.color);
      const q = it.grande ? 0.8 : 0.85;
      const peor = lt > 0.4 ? lums[Math.floor(lums.length * q)] : lums[Math.floor(lums.length * (1 - q))];
      const ratio = (Math.max(lt, peor) + 0.05) / (Math.min(lt, peor) + 0.05);
      return Math.round(ratio * 10) / 10;
    }, { b64, it });
    const minimo = it.grande ? 3 : 4.5;
    if (r < minimo) out.push(`texto con poco contraste (${r}:1, mínimo ${minimo}:1): "${it.texto}"`);
  }
  await estilo.evaluate((n) => n.remove()).catch(() => {});
  return out;
}
