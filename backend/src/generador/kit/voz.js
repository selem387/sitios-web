// Textos de un negocio listos para su página (22-dic-2026).

/** "Sí, ofrecen servicio a domicilio." → "Sí, ofrecemos servicio a domicilio.": en su página habla el negocio. */
export function enNuestraVoz(texto) {
  const V = { ofrecen: 'ofrecemos', tienen: 'tenemos', cuentan: 'contamos', aceptan: 'aceptamos', hacen: 'hacemos', sirven: 'servimos', manejan: 'manejamos', abren: 'abrimos' };
  return String(texto || '').replace(/^((?:s[ií]|no|también),?\s+)?(ofrecen|tienen|cuentan|aceptan|hacen|sirven|manejan|abren)\b/i, (m, a = '', v) => { const w = V[v.toLowerCase()]; return a + (a ? w : w[0].toUpperCase() + w.slice(1)); });
}

/** Sin emojis enteros: con su tono de piel y uniones (al quitar solo el emoji quedaba un cuadro suelto, "fallan 🏻"). */
export const sinEmojis = (t) => String(t || '').replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}]/gu, '').replace(/ +([.,!?])/g, '$1').replace(/ {2,}/g, ' ').trim();
