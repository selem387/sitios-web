// Opción CF "Taberna" (generador/opciones/taberna/taberna.js), hecha solo a partir de devonshiresoho.co.uk.
// Para restaurantes, bares y cantinas: entra por el camino de restaurantes (restaurante: true) con el menú del cliente.
// Si se pide para otro giro, arma la carta con sus productos o servicios.
import { paginaTaberna, PAR_CF, URL_FUENTES_CF } from './taberna.js';
import { conContraste, sobre } from '../../kit/color.js';
import { colorVivo } from '../../kit/datos_restaurante.js';

/** Colores: verde botella en marco, portada y pie; crema de fondo; el color de la marca (o el rojo del modelo) en el botón. */
export function paletaTaberna({ base }) {
  const rojo = conContraste(colorVivo(base) ? base : '#B4121B', '#FFFFFF', 4.5);
  return { bg: '#FBF3D3', fg: '#1C221D', primary: rojo, onPrimary: sobre(rojo), muted: '#F3E7BD', banda: '#2F4A35', border: '#2F4A35' };
}

export const opcion = {
  nombre: 'taberna', letra: 'CF', indice: 75, titulo: 'Taberna',
  // Plantilla hecha a partir de un sitio modelo externo (17-dic-2026; Sebastián: "haz las que falten en base a tu
  // investigación... y de una vez apruébalas").
  modelo: 'https://www.devonshiresoho.co.uk/',
  restaurante: true,
  requisitos: { fotosTotal: 3 },
  ordenPropio: true,
  propia: true, sinWordPress: true,
  prueba: { arquetipo: 'restaurante', subtipo: 'cantina', giro_texto: 'Restaurante' },
  paleta: paletaTaberna,
  par: () => PAR_CF,
  urlFuentes: URL_FUENTES_CF,
  pagina: (d, kit) => paginaTaberna({ ...d, logoBarra: d.mat?.logo ? kit.logoHTML(d.mat.logo, d.pal.bg, d.pal.fg, { alt: d.nombre }) : '', logoOscuro: d.mat?.logo ? kit.logoHTML(d.mat.logo, '#2F4A35', '#FFFFFF', { alt: d.nombre }) : '', testimonios: kit.testimoniosValidos(d.brief, d.mat), redes: kit.redes(d.brief.contacto || {}), direccion: kit.direccionTexto(d.brief) }),
  paginaRestaurante: (d) => paginaTaberna(d),
};
