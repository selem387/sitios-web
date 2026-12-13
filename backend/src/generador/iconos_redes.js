// Logos de redes sociales (SVG en línea, 24×24) que heredan los colores del sitio:
// círculo con el color primario (--p) y logo con el color de texto sobre primario (--on).
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PATHS = {
  X: 'M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.4l-5.8-7.58-6.63 7.58H.48l8.6-9.83L0 1.15h7.59l5.24 6.93 6.07-6.93zm-1.29 19.5h2.04L6.48 3.24H4.3l13.31 17.41z',
  Instagram: 'M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.72 3.72 0 0 1-1.38-.9 3.72 3.72 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16M12 0C8.74 0 8.33.01 7.05.07 5.78.13 4.9.33 4.14.63c-.79.3-1.46.72-2.13 1.38A5.88 5.88 0 0 0 .63 4.14C.33 4.9.13 5.78.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.06 1.27.26 2.15.56 2.91.3.79.72 1.46 1.38 2.13a5.88 5.88 0 0 0 2.13 1.38c.76.3 1.64.5 2.91.56C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c1.27-.06 2.15-.26 2.91-.56a5.88 5.88 0 0 0 2.13-1.38 5.88 5.88 0 0 0 1.38-2.13c.3-.76.5-1.64.56-2.91.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.06-1.27-.26-2.15-.56-2.91a5.88 5.88 0 0 0-1.38-2.13A5.88 5.88 0 0 0 19.86.63C19.1.33 18.22.13 16.95.07 15.67.01 15.26 0 12 0zm0 5.84a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.4-11.85a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88z',
  Facebook: 'M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07',
  TikTok: 'M12.53.02C13.84 0 15.14.01 16.44 0c.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
  YouTube: 'M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81zM9.55 15.57V8.43L15.82 12l-6.27 3.57z',
  LinkedIn: 'M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z',
};

export const iconoRed = (nombre) => (PATHS[nombre] ? `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="${PATHS[nombre]}"/></svg>` : esc(nombre));

/** [[nombre, url], …] → enlaces con logo (texto oculto solo para lectores de pantalla). */
// Siempre se muestran las 5 redes (10-nov-2026, pedido de Sebastián), aunque el negocio todavía no tenga alguna:
// las que no tienen liga salen con su logo sin enlace; cuando el dueño o el equipo agreguen la liga, quedan activas.
export const REDES_SIEMPRE = ['Facebook', 'Instagram', 'TikTok', 'YouTube', 'LinkedIn'];
export const enlacesRedes = (lista = [], rel = 'noopener') => {
  const urls = new Map((lista || []).map(([n, u]) => [String(n).toLowerCase(), u]));
  const extra = (lista || []).filter(([n]) => !REDES_SIEMPRE.some((r) => r.toLowerCase() === String(n).toLowerCase()));
  return [...REDES_SIEMPRE.map((n) => [n, urls.get(n.toLowerCase())]), ...extra].map(([n, u]) => (u
    ? `<a class="red" href="${esc(u)}" target="_blank" rel="${rel}" aria-label="${esc(n)}" title="${esc(n)}">${iconoRed(n)}</a>`
    : `<span class="red red-pend" role="img" aria-label="${esc(n)}" title="${esc(n)}">${iconoRed(n)}</span>`)).join('');
};

// Mismo estilo en todos los generadores. Usa las variables de color del sitio con respaldo.
export const CSS_REDES = `.rs{display:flex;gap:12px;flex-wrap:wrap;align-items:center}.rs .red-pend{display:inline-grid;place-items:center;width:44px;height:44px;margin:0;border-radius:50%;background:var(--p,currentColor);color:var(--on,#fff)}.rs a.red{display:inline-grid;place-items:center;width:44px;height:44px;margin:0;border-radius:50%;background:var(--p,currentColor);color:var(--on,#fff);text-decoration:none;transition:transform .2s ease,background-color .2s ease,color .2s ease}.rs a.red:hover,.rs a.red:focus-visible{transform:translateY(-2px);background:var(--acc,var(--p));color:var(--on-acc,var(--on,#fff))}.rs a.red svg{display:block}`;

// Iconos de redes siempre en un solo renglón (13-dic-2026, pedido de Sebastián): nunca se parten en dos por falta de
// espacio; en pantallas angostas se achican (hasta 30 px) y se cierra el espacio entre ellos. Se aplica al HTML final de
// todas las plantillas (propuestas y sitio en vivo) a cualquier contenedor cuyos hijos sean iconos de redes.
const FILA_REDES = ':is(.rs,.redes,[class$="-rs"],[class*="-rs "]):has(.red,.btn-red,svg),:where(*):has(> .red),:where(*):has(> li > .btn-red)';
export const CSS_REDES_LINEA = `<style id="redes-linea">
${FILA_REDES}{flex-wrap:nowrap!important;white-space:nowrap!important;max-width:100%}
@media (max-width:760px){
 ${FILA_REDES}{gap:clamp(6px,2.2vw,12px)!important}
 :where(${FILA_REDES}) :is(.red,.btn-red){width:clamp(30px,9.5vw,44px)!important;height:clamp(30px,9.5vw,44px)!important;min-width:0!important;flex:0 0 auto!important;margin:0!important}
 :where(${FILA_REDES}) :is(.red,.btn-red) svg{width:clamp(14px,4.5vw,20px)!important;height:auto!important}
}
</style>`;
export function conRedesEnLinea(html) {
  if (!html || html.includes('id="redes-linea"') || !/class="(red|btn-red)\b|class="redes"/.test(html)) return html;
  return html.replace('</head>', () => `${CSS_REDES_LINEA}</head>`);
}
