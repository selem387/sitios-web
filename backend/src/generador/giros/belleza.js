// Qué es un salón de belleza (28-dic-2026, Sebastián: "Sí, salones"). Lo usan el mapa de su página, sus publicaciones y el embudo del anuncio.
// "Salón" solo no basta: también hay salones de eventos, de fiestas y de clases.
const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/_/g, ' ');
const PALABRAS = /\bsal(?:on|a) de (?:belleza|unas|manicur[ae]|pedicur[ae]|peluqueria|estetica)\b|\bbelleza\b|\bpeluquer\w*|\bestilistas?\b|\bbarber\w*|\besteticas?\b|\bcosmetolog\w*|\b(?:manicur|pedicur|maquill)\w*|\bunas (?:acrilicas|de gel)\b|\bnails?\b|\bbeauty\b|\b(?:hair|nail) (?:salon|studio|care)\b|\bhairdresser\b|\bcejas\b|\bpestanas\b|\bdepilacion\b/;
/** De otro giro aunque use esas palabras: estética de mascotas, dental o médica, y escuelas de belleza. */
const OTRO = /\b(?:canina|mascotas?|veterinari\w*|perr\w*|dental|medicin?a?|medic[oa]s?|cirugia|facial avanzada|clinicas?|consultorio|hospital|escuela|academia|distribuidora|proveedor\w*)\b/;
export const esBelleza = (...textos) => { const t = plano(textos.filter(Boolean).join(' · ')); return PALABRAS.test(t) && !OTRO.test(t); };
/** Con forma de expresión, para los mapas por giro. */
export const ES_BELLEZA = { test: (t) => esBelleza(t) };
