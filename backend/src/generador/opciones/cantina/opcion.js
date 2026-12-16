// Opción AJ "Cantina" (generador/opciones/cantina/cantina.js), hecha solo a partir de artsdistrictkitchen.com.
// Para restaurantes, bares y cocinas de barra: entra por el camino de restaurantes (restaurante: true) con el menú del
// cliente. Si se pide para otro giro, arma la carta con sus productos o servicios.
import { paginaCantina, PAR_AJ, URL_FUENTES_AJ } from './cantina.js';
import { tono, conContraste } from '../../kit/color.js';

/** ¿El color tiene saturación y luz suficientes para hacer de dorado? Si no, se usa el dorado del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.35 && l >= 0.2 && l <= 0.8;
}

/** Colores: negro, carbón y el color de la marca aclarado hasta leerse bien sobre negro (dorado en el modelo). */
export function paletaCantina({ base }) {
  const bg = '#0B0A09';
  const color = vivo(base) ? base : '#856B39';
  const primary = conContraste(tono(color, 0.52, 0.3, 0.75), bg, 6, '#FFFFFF');
  const banda = conContraste(tono(color, 0.38, 0.3, 0.75), bg, 3, '#FFFFFF');
  return { bg, fg: '#CFCAC2', primary, muted: '#211F1C', banda, border: '#2E2B27' };
}

export const opcion = {
  nombre: 'cantina', letra: 'AJ', indice: 34, titulo: 'Cantina',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://artsdistrictkitchen.com/',
  // Restaurantes, bares y cocinas de barra: se arma en restaurante/plantilla.js con el menú del cliente.
  restaurante: true,
  requisitos: { fotosTotal: 3 },
  ordenPropio: true,
  propia: true, sinWordPress: true,
  paleta: paletaCantina,
  temaOscuro: true,
  par: () => PAR_AJ,
  urlFuentes: URL_FUENTES_AJ,
  pagina: (d, kit) => paginaCantina({ ...d, logoBarra: d.mat?.logo ? kit.logoHTML(d.mat.logo, d.pal.bg, d.pal.fg, { alt: d.nombre }) : '', logoOscuro: d.mat?.logo ? kit.logoHTML(d.mat.logo, '#151311', '#FFFFFF', { alt: d.nombre }) : '', testimonios: kit.testimoniosValidos(d.brief, d.mat), redes: kit.redes(d.brief.contacto || {}), direccion: kit.direccionTexto(d.brief) }),
  paginaRestaurante: (d) => paginaCantina(d),
};
