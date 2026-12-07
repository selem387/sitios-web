// Opción AI "Bistró" (generador/opciones/bistro/bistro.js), hecha solo a partir de www.lepetitbleucafe.com.
// Para restaurantes, cafeterías y panaderías: entra por el camino de restaurantes (restaurante: true) con el menú del
// cliente. Si se pide para otro giro, arma la carta con sus productos o servicios.
import { paginaBistro, PAR_AI, URL_FUENTES_AI } from './bistro.js';
import { mezclar } from '../../../entrevista/tema.js';
import { tono, conContraste } from '../../kit/color.js';

/** Colores: un solo tono de la marca (turquesa en el modelo) sobre papel crema. */
export function paletaBistro({ base }) {
  const bg = '#FBF8F1';
  const fg = conContraste(tono(base, 0.38, 0.45, 0.9), bg, 4.8);
  return { bg, fg, primary: fg, muted: mezclar(fg, bg, 0.9), border: mezclar(fg, bg, 0.62) };
}

export const opcion = {
  nombre: 'bistro', letra: 'AI', indice: 33, titulo: 'Bistró',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.lepetitbleucafe.com/',
  // Restaurantes, cafeterías y panaderías: se arma en restaurante/plantilla.js con el menú del cliente.
  restaurante: true,
  requisitos: { fotosTotal: 3 },
  ordenPropio: true,
  propia: true, sinWordPress: true,
  paleta: paletaBistro,
  par: () => PAR_AI,
  urlFuentes: URL_FUENTES_AI,
  pagina: (d, kit) => paginaBistro({ ...d, logoBarra: d.mat?.logo ? kit.logoHTML(d.mat.logo, d.pal.bg, d.pal.fg, { alt: d.nombre }) : '', testimonios: kit.testimoniosValidos(d.brief, d.mat), redes: kit.redes(d.brief.contacto || {}), direccion: kit.direccionTexto(d.brief) }),
  paginaRestaurante: (d) => paginaBistro(d),
};
