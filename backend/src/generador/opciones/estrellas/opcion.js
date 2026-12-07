// Opción AG "Estrellas" (generador/opciones/estrellas/estrellas.js), hecha solo a partir de madie.es.
// Para restaurantes, cafeterías y panaderías: entra por el camino de restaurantes (restaurante: true) con el menú del
// cliente. Si se pide para otro giro, arma la carta con sus productos o servicios.
import { paginaEstrellas, PAR_AG, URL_FUENTES_AG } from './estrellas.js';
import { mezclar } from '../../../entrevista/tema.js';
import { tono, conContraste } from '../../kit/color.js';

/** Colores: papel crema, tinta del color de la marca muy oscuro (vino en el modelo) y pastillas claras del mismo tono. */
export function paletaEstrellas({ base }) {
  const fg = conContraste(tono(base, 0.24, 0.55, 0.9), '#F6EFE6', 9);
  const bg = mezclar(tono(base, 0.95, 0.35, 0.9), '#FFFFFF', 0.55);
  const muted = mezclar(tono(base, 0.78, 0.75, 0.95), '#FFFFFF', 0.25);
  return { bg, fg, primary: fg, muted, onMuted: conContraste(fg, muted, 7), crema: mezclar(bg, '#FFFFFF', 0.2) };
}

export const opcion = {
  nombre: 'estrellas', letra: 'AG', indice: 32, titulo: 'Estrellas',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://madie.es/',
  // Restaurantes, cafeterías y panaderías: se arma en restaurante/plantilla.js con el menú del cliente.
  restaurante: true,
  requisitos: { fotosTotal: 3 },
  ordenPropio: true,
  propia: true, sinWordPress: true,
  paleta: paletaEstrellas,
  par: () => PAR_AG,
  urlFuentes: URL_FUENTES_AG,
  // Plantilla general (si se pide para otro giro) y restaurantes usan la misma página.
  pagina: (d, kit) => paginaEstrellas({ ...d, logoBarra: d.mat?.logo ? kit.logoHTML(d.mat.logo, d.pal.bg, d.pal.fg, { alt: d.nombre }) : '', testimonios: kit.testimoniosValidos(d.brief, d.mat), redes: kit.redes(d.brief.contacto || {}), direccion: kit.direccionTexto(d.brief) }),
  paginaRestaurante: (d) => paginaEstrellas(d),
};
