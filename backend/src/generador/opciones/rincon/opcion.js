// Opción CE "Rincón" (generador/opciones/rincon/rincon.js), hecha solo a partir de tabkitchenbakery.com.
// Para restaurantes, cafeterías y panaderías: entra por el camino de restaurantes (restaurante: true) con el menú del
// cliente. Si se pide para otro giro, arma la carta con sus productos o servicios.
import { paginaRincon, PAR_CE, URL_FUENTES_CE } from './rincon.js';
import { conContraste, sobre } from '../../kit/color.js';
import { colorVivo } from '../../kit/datos_restaurante.js';

/** Colores: beige y crema del modelo; el color de la marca hace de verde hoja y, oscurecido, de guinda de la corona. */
export function paletaRincon({ base }) {
  const hoja = conContraste(colorVivo(base) ? base : '#55744A', '#F7EAD3', 4.5);
  const guinda = conContraste(colorVivo(base) ? base : '#5B2A22', '#F7EAD3', 7);
  return { bg: '#F7EAD3', fg: '#22301F', primary: hoja, onPrimary: sobre(hoja), muted: '#EFDDBF', banda: guinda, border: '#22301F' };
}

export const opcion = {
  nombre: 'rincon', letra: 'CE', indice: 74, titulo: 'Rincón',
  // Plantilla hecha a partir de un sitio modelo externo (17-dic-2026; Sebastián: "haz las que falten en base a tu
  // investigación... y de una vez apruébalas").
  modelo: 'https://tabkitchenbakery.com/',
  restaurante: true,
  requisitos: { fotosTotal: 3 },
  ordenPropio: true,
  propia: true, sinWordPress: true,
  prueba: { arquetipo: 'restaurante', subtipo: 'cafeteria', giro_texto: 'Cafetería' },
  paleta: paletaRincon,
  par: () => PAR_CE,
  urlFuentes: URL_FUENTES_CE,
  pagina: (d, kit) => paginaRincon({ ...d, logoBarra: d.mat?.logo ? kit.logoHTML(d.mat.logo, '#EFDDBF', '#22301F', { alt: d.nombre }) : '', logoOscuro: d.mat?.logo ? kit.logoHTML(d.mat.logo, '#5B2A22', '#FFFFFF', { alt: d.nombre }) : '', testimonios: kit.testimoniosValidos(d.brief, d.mat), redes: kit.redes(d.brief.contacto || {}), direccion: kit.direccionTexto(d.brief) }),
  paginaRestaurante: (d) => paginaRincon(d),
};
