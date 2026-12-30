// La letra que el cliente vuelve a elegir se ve en CUALQUIER diseño (30-dic-2026). Casi todos toman la letra de su
// tipografía, pero hay diseños que la traen escrita en su hoja (bistró, cantina, pizarra, taberna, once…): ahí el cliente
// elegía otra, Ari decía "Listo" y la página seguía igual. Aquí se cambia en la página ya armada.
import { urlFuentes } from './fuentes.js';

/** Reglas {selector, cuerpo} de las hojas de la página (basta para leer con qué letra se pinta cada cosa). */
const reglas = (html) => [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].flatMap((m) => [...m[1].replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((r) => ({ sel: r[1].trim(), cuerpo: r[2] })));

/** Lee con qué familia pinta cada regla, resolviendo las variables (--ft, --fc…). {regla, familia, lista} */
function lector(rs) {
  const vars = {};
  for (const r of rs) for (const v of r.cuerpo.matchAll(/(--[\w-]+)\s*:\s*([^;]*["'][^"']+["'][^;]*)/g)) vars[v[1]] = v[2];
  return (cuerpo) => {
    const d = [...cuerpo.matchAll(/(?:^|;)\s*font(?:-family)?\s*:\s*([^;]+)/g)].at(-1)?.[1];
    if (!d) return null;
    const v = d.match(/var\((--[\w-]+)/), lista = v ? vars[v[1]] : d;
    const q = String(lista || '').match(/["']([^"']+)["']/);
    return q ? { familia: q[1].trim(), lista } : null;
  };
}
const termina = (sel, etiquetas) => new RegExp(`(^|[\\s>+~])(${etiquetas})(?![\\w-])[^\\s>+~]*$`).test(sel);

/** Reglas que pintan con otra letra → las mismas, con la elegida. Los acentos de firma (manuscrita, máquina de escribir) se quedan, salvo en títulos y párrafos. */
function reglasAjenas(html, par) {
  const rs = reglas(html), familia = lector(rs), out = new Map();
  // Clases que el diseño le pone a sus títulos: esa regla también es de título.
  const deTitulo = new Set([...html.matchAll(/<h[1-3]\b[^>]*\sclass="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)));
  const esTitulo = (sel) => termina(sel, 'h[1-3]') || (sel.split(/[\s>+~]+/).at(-1).match(/\.[\w-]+/g) || []).some((c) => deTitulo.has(c.slice(1)));
  const leidas = rs.filter((r) => !r.sel.startsWith('@')).map((r) => ({ f: familia(r.cuerpo), sels: r.sel.split(',').map((x) => x.trim()).filter(Boolean) })).filter((r) => r.f);
  const letrasDeTitulo = new Set(leidas.filter((r) => r.sels.some(esTitulo)).map((r) => r.f.familia));
  for (const { f, sels } of leidas) {
    for (const sel of sels) {
      if (/\.etq\b/.test(sel)) continue; // etiqueta de vista previa
      const titulo = esTitulo(sel), texto = !titulo && termina(sel, 'p|li|blockquote|figcaption|body');
      if (!titulo && !texto && /cursive|monospace/.test(f.lista)) continue;
      const va = titulo || (!texto && letrasDeTitulo.has(f.familia)) ? par.titulos : par.cuerpo;
      // Una regla que ya usa una de las dos a propósito se queda (una frase con la letra de los títulos), salvo títulos y párrafos.
      if (f.familia === va || (!titulo && !texto && [par.titulos, par.cuerpo].includes(f.familia))) continue;
      out.set(sel, va);
    }
  }
  return [...out].map(([sel, f]) => `${sel}{font-family:'${f}'${f === par.titulos ? ',serif' : ',sans-serif'}!important}`).join('');
}

/** ¿La página ya baja esa letra? ("Geist" no es "Geist Mono") */
const baja = (html, f) => new RegExp(`family=${encodeURIComponent(f).replace(/%20/g, '\\+')}(?=[:&"'|]|$)`).test(html);

/** La página con la letra elegida puesta de verdad en sus títulos y textos, sea cual sea el diseño (el pie conserva sus encabezados chicos). */
export function conLetraElegida(html, par) {
  if (!par?.titulos || !par?.cuerpo) return html;
  const yaBaja = [par.titulos, par.cuerpo].every((f) => baja(html, f));
  const hoja = `${yaBaja ? '' : `<link rel="stylesheet" href="${urlFuentes([par]).replace(/&/g, '&amp;')}">`}<style id="letra-elegida">h1:not(footer *),h2:not(footer *){font-family:'${par.titulos}',serif!important}body{font-family:'${par.cuerpo}',sans-serif!important}${reglasAjenas(html, par)}</style>`;
  return html.replace('</head>', () => `${hoja}</head>`);
}

// Dónde está cada parte en cualquier diseño: el menú de arriba y su versión de celular, y los botones o ligas con forma de botón.
const DONDE = {
  menu: ['header nav a', 'header nav button', 'nav[aria-label="Secciones"] a', 'nav[aria-label="Menú"] a', 'nav[aria-label="Principal"] a', 'nav[aria-label="Índice"] a', '.barra nav a', '[id*="menu"] nav a', '[class*="menu-movil"] a'],
  titulos: ['h1', 'h2', 'h3', ':is(h1,h2,h3) *'],
  textos: ['p', 'li', 'blockquote', 'figcaption', 'dd', 'dt', 'td', ':is(p,li,blockquote,figcaption,dd,dt,td) :is(span,strong,em,b,i,small)'],
  botones: ['button', '[class*="btn"]', '[class*="boton"]', '[class*="cta"]:is(a,button)'],
};
// Lo que está adentro de otra parte no es de esta: una liga del menú dentro de una lista no es un párrafo.
const FUERA_DE = { titulos: '', textos: ':not(nav *):not(h1 *):not(h2 *):not(h3 *):not(:is(button,[class*="btn"],[class*="boton"]) *)' };
/** La letra elegida para una sola parte de la página: {menu, botones, titulos, textos}. Lo demás no se toca. */
export function conLetraPartes(html, partes = {}) {
  const puestas = Object.entries(partes).filter(([k, f]) => DONDE[k] && f);
  if (!puestas.length) return html;
  const faltan = puestas.map(([, f]) => f).filter((f) => !baja(html, f));
  const css = puestas.map(([k, f]) => `:is(${DONDE[k].join(',')}):not(footer *)${FUERA_DE[k] || ''}:not(#x#x){font-family:'${f}',sans-serif!important}`).join('');
  return html.replace('</head>', () => `${faltan.length ? `<link rel="stylesheet" href="${urlFuentes(faltan.map((f) => ({ titulos: f, cuerpo: f }))).replace(/&/g, '&amp;')}">` : ''}<style id="letra-partes">${css}</style></head>`);
}
