// Opción CD "Pizarra" (generador/opciones/pizarra/pizarra.js), hecha solo a partir de pumpandrye.com.
// Para restaurantes, cafeterías y fondas: entra por el camino de restaurantes (restaurante: true) con el menú del cliente.
// Si se pide para otro giro, arma la carta con sus productos o servicios.
import { paginaPizarra, PAR_CD, URL_FUENTES_CD } from './pizarra.js';
import { conContraste, sobre } from '../../kit/color.js';
import { colorVivo } from '../../kit/datos_restaurante.js';

/** Colores: pizarrón, papel de estraza y el color de la marca en los botones (si no es vivo, el naranja del modelo). */
export function paletaPizarra({ base }) {
  const color = conContraste(colorVivo(base) ? base : '#D9542B', '#FFFFFF', 4.5);
  return { bg: '#D3B58A', fg: '#211B14', primary: color, onPrimary: sobre(color), muted: '#D3B58A', banda: '#1F211F', border: '#211B14' };
}

export const opcion = {
  nombre: 'pizarra', letra: 'CD', indice: 73, titulo: 'Pizarra',
  // Plantilla hecha a partir de un sitio modelo externo (17-dic-2026; Sebastián: "haz las que falten en base a tu
  // investigación... y de una vez apruébalas").
  modelo: 'https://pumpandrye.com/',
  restaurante: true,
  requisitos: { fotosTotal: 3 },
  ordenPropio: true,
  propia: true, sinWordPress: true,
  prueba: { arquetipo: 'restaurante', subtipo: 'fonda', giro_texto: 'Restaurante' },
  paleta: paletaPizarra,
  par: () => PAR_CD,
  urlFuentes: URL_FUENTES_CD,
  pagina: (d, kit) => paginaPizarra({ ...d, logoBarra: d.mat?.logo ? kit.logoHTML(d.mat.logo, d.pal.bg, d.pal.fg, { alt: d.nombre }) : '', logoOscuro: d.mat?.logo ? kit.logoHTML(d.mat.logo, '#1F211F', '#FFFFFF', { alt: d.nombre }) : '', testimonios: kit.testimoniosValidos(d.brief, d.mat), redes: kit.redes(d.brief.contacto || {}), direccion: kit.direccionTexto(d.brief) }),
  paginaRestaurante: (d) => paginaPizarra(d),
};
