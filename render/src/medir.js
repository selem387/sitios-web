// Verificación de un cambio de diseño (19-dic-2026, caso La Trankera: Ari dijo "Ya quedó" 4 veces y el logo seguía igual).
// En UNA carga de la página: captura de la primera pantalla, captura de cada sección indicada, medidas de cada selector
// y las reglas CSS nuevas que no le aplican a ningún elemento (selector equivocado → el cambio no se ve).

/**
 * Corre DENTRO de la página (page.evaluate). Sin cierres ni imports: se serializa tal cual.
 * @param {{selectores?: string[], reglas?: string, reglasAntes?: string}} a
 * @returns {{cajas: Object<string, {existe:boolean, n:number, ancho?:number, alto?:number, visible?:boolean}>, huerfanas: Array<{selector:string, pista:string|null}>, letras: {titulos: Array<{letra:string, cargada:boolean, n:number, ejemplo:string}>, textos: Array, menu: Array, botones: Array}}}
 */
export function analizarEnPagina(a) {
  const PSEUDO = /::?(before|after|hover|focus-within|focus-visible|focus|active|visited|link|placeholder|marker|selection|first-line|first-letter|target|checked|disabled|enabled|backdrop|-webkit-[\w-]+|-moz-[\w-]+)(\([^)]*\))?/gi;
  // Separa "a, b:is(c, d)" en ["a", "b:is(c, d)"] respetando paréntesis y corchetes.
  const partir = (s) => {
    const out = []; let n = 0, cur = '';
    for (const ch of String(s)) {
      if (ch === '(' || ch === '[') n++;
      if (ch === ')' || ch === ']') n--;
      if (ch === ',' && n === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  };
  const existe = (sel) => {
    const limpio = sel.replace(PSEUDO, '').trim() || '*';
    try { return document.querySelector(limpio) !== null; } catch { return null; } // null = no se pudo evaluar
  };
  const ruta = (el) => {
    const p = [];
    for (let e = el; e && e.nodeType === 1 && e !== document.body && p.length < 5; e = e.parentElement) {
      p.unshift(e.tagName.toLowerCase() + (e.id ? `#${e.id}` : '') + (e.classList.length ? `.${[...e.classList].slice(0, 2).join('.')}` : ''));
    }
    return p.join(' > ');
  };
  // Pista: el último tramo del selector ("…​.bi-marca img") sí existe, ¿dónde está de verdad?
  const pista = (sel) => {
    const tramos = sel.replace(PSEUDO, '').trim().split(/\s*[\s>+~]\s*/).filter(Boolean);
    for (let k = Math.max(0, tramos.length - 2); k < tramos.length; k++) {
      const corto = tramos.slice(k).join(' ');
      try { const el = document.querySelector(corto); if (el) return `"${corto}" sí existe, pero está en: ${ruta(el)}`; } catch { /* selector raro */ }
    }
    return null;
  };
  const hoja = (css) => {
    const h = new CSSStyleSheet();
    try { h.replaceSync(String(css || '')); } catch { /* CSS inválido: sin reglas */ }
    return h;
  };
  const selectoresDe = (reglas, acc = []) => {
    for (const r of reglas) {
      if (r.selectorText !== undefined && r.style) acc.push(r.selectorText);
      else if (r.cssRules) selectoresDe(r.cssRules, acc); // @media, @supports, @layer
    }
    return acc;
  };
  const antes = new Set(selectoresDe(hoja(a.reglasAntes).cssRules).map((s) => s.replace(/\s+/g, ' ').trim()));
  const huerfanas = [];
  for (const s of selectoresDe(hoja(a.reglas).cssRules)) {
    const norm = s.replace(/\s+/g, ' ').trim();
    if (antes.has(norm) || huerfanas.some((h) => h.selector === norm)) continue; // solo las reglas nuevas, una vez cada una
    const partes = partir(s);
    const res = partes.map(existe);
    if (res.some((x) => x === true) || res.every((x) => x === null)) continue;
    huerfanas.push({ selector: norm, pista: pista(partes[0]) });
  }
  const cajas = {};
  for (const sel of a.selectores || []) {
    let lista = [];
    try { lista = [...document.querySelectorAll(sel)]; } catch { /* selector inválido */ }
    if (!lista.length) { cajas[sel] = { existe: false, n: 0 }; continue; }
    const r = lista[0].getBoundingClientRect();
    const cs = getComputedStyle(lista[0]);
    cajas[sel] = { existe: true, n: lista.length, ancho: Math.round(r.width), alto: Math.round(r.height), visible: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 };
  }
  // Letra con la que de verdad se pintan los títulos y los textos, y si terminó de cargar (30-dic-2026, caso Tacuara:
  // Ari dijo "ya tiene la letra…" sin que nadie lo revisara en la página).
  const limpia = (f) => String(f || '').split(',')[0].replace(/["']/g, '').trim();
  const cargadas = new Set([...(document.fonts || [])].filter((f) => f.status === 'loaded').map((f) => limpia(f.family).toLowerCase()));
  const conLetra = (sel, minimo) => {
    const m = new Map();
    for (const el of document.querySelectorAll(sel)) {
      if (el.closest('footer')) continue; // el pie lleva sus encabezados chicos en la letra de los textos
      const propio = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
      const t = propio.length >= minimo && !/^(H|P$)/.test(el.tagName) ? propio : /^(H|P$)/.test(el.tagName) ? (el.innerText || '').replace(/\s+/g, ' ').trim() : '';
      const r = el.getBoundingClientRect();
      if (t.length < minimo || !r.width || !r.height) continue;
      const cs = getComputedStyle(el);
      const px = parseFloat(cs.fontSize);
      if (/^H/.test(el.tagName) ? px < 18 : px > 28) continue; // etiquetas chicas y frases gigantes: van en la otra letra a propósito
      const letra = limpia(cs.fontFamily);
      const x = m.get(letra) || { letra, cargada: cargadas.has(letra.toLowerCase()), n: 0, ejemplo: t.slice(0, 60) };
      x.n++; m.set(letra, x);
    }
    return [...m.values()].sort((a, b) => b.n - a.n);
  };
  // El menú y los botones: el texto que se ve dentro, venga directo o en una etiqueta de adentro. En celular el menú suele
  // estar guardado detrás de un botón: si no se ve ninguno, se lee con qué letra se va a pintar al abrirlo.
  const deParte = (sel) => {
    const m = new Map(), todos = [...document.querySelectorAll(sel)].filter((el) => !el.closest('footer') && !el.querySelector('img') && (el.textContent || '').trim());
    const vistos = todos.filter((el) => { const r = el.getBoundingClientRect(); return r.width && r.height; });
    for (const el of vistos.length ? vistos : todos) {
      const letra = limpia(getComputedStyle(el).fontFamily), x = m.get(letra) || { letra, cargada: cargadas.has(letra.toLowerCase()) || !vistos.length, n: 0, ejemplo: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 40) };
      x.n++; m.set(letra, x);
    }
    return [...m.values()].sort((a, b) => b.n - a.n);
  };
  const letras = { titulos: conLetra('h1, h2', 1), textos: conLetra('p, li, blockquote, figcaption', 12),
    menu: deParte('header nav a, nav[aria-label="Secciones"] a, nav[aria-label="Menú"] a, nav[aria-label="Principal"] a, nav[aria-label="Índice"] a, .barra nav a, [id*="menu"] nav a'), botones: deParte('button:not(header *), [class*="btn"], [class*="boton"]') };
  return { cajas, huerfanas, letras };
}
