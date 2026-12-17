// Opción CG "Once" (generador/opciones/once/once.js), hecha solo a partir de 11elevenbar.com.
// Para restaurantes, bares y cafeterías de noche: entra por el camino de restaurantes (restaurante: true) con el menú del
// cliente. Si se pide para otro giro, arma la carta con sus productos o servicios.
import { paginaOnce, PAR_CG, URL_FUENTES_CG } from './once.js';
import { conContraste, sobre } from '../../kit/color.js';
import { colorVivo } from '../../kit/datos_restaurante.js';

/** Colores: casi negro, hueso y el color de la marca aclarado para leerse sobre negro (si no es vivo, el dorado del modelo). */
export function paletaOnce({ base }) {
  const oro = conContraste(colorVivo(base) ? base : '#C9A36A', '#120D0B', 6, '#FFFFFF');
  return { bg: '#120D0B', fg: '#E9DCC9', primary: oro, onPrimary: sobre(oro), muted: '#1E1612', banda: '#1E1612', border: oro };
}

export const opcion = {
  nombre: 'once', letra: 'CG', indice: 76, titulo: 'Once',
  // Plantilla hecha a partir de un sitio modelo externo (17-dic-2026; Sebastián: "haz las que falten en base a tu
  // investigación... y de una vez apruébalas").
  modelo: 'https://11elevenbar.com/',
  restaurante: true,
  requisitos: { fotosTotal: 3 },
  ordenPropio: true,
  propia: true, sinWordPress: true,
  prueba: { arquetipo: 'restaurante', subtipo: 'bar', giro_texto: 'Restaurante' },
  paleta: paletaOnce,
  par: () => PAR_CG,
  urlFuentes: URL_FUENTES_CG,
  pagina: (d, kit) => paginaOnce({ ...d, logoBarra: d.mat?.logo ? kit.logoHTML(d.mat.logo, '#120D0B', '#E9DCC9', { alt: d.nombre }) : '', logoOscuro: d.mat?.logo ? kit.logoHTML(d.mat.logo, '#120D0B', '#FFFFFF', { alt: d.nombre }) : '', testimonios: kit.testimoniosValidos(d.brief, d.mat), redes: kit.redes(d.brief.contacto || {}), direccion: kit.direccionTexto(d.brief) }),
  paginaRestaurante: (d) => paginaOnce(d),
};
