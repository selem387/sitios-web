// Opción AK "Antojo" (generador/opciones/antojo/antojo.js), hecha solo a partir de falafelinc.org.
// Para restaurantes, cafeterías y comida rápida: entra por el camino de restaurantes (restaurante: true) con el menú del
// cliente. Si se pide para otro giro, arma la carta con sus productos o servicios.
import { paginaAntojo, PAR_AK, URL_FUENTES_AK } from './antojo.js';
import { conContraste } from '../../kit/color.js';

/** ¿El color tiene saturación y luz suficientes para el rojo del modelo? Si no, se usa ese rojo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.35 && l >= 0.2 && l <= 0.8;
}

/** Colores: blanco, hueso, negro y el color de la marca donde el modelo usa el rojo (botones, estrellas, rayas). */
export function paletaAntojo({ base }) {
  const rojo = conContraste(vivo(base) ? base : '#D71920', '#FFFFFF', 4.5);
  return { bg: '#FFFFFF', fg: '#111111', primary: rojo, muted: '#F6F6F0', banda: rojo, border: '#E4E2DA' };
}

export const opcion = {
  nombre: 'antojo', letra: 'AK', indice: 35, titulo: 'Antojo',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://falafelinc.org/',
  // Restaurantes, cafeterías y comida rápida: se arma en restaurante/plantilla.js con el menú del cliente.
  restaurante: true,
  requisitos: { fotosTotal: 3 },
  ordenPropio: true,
  propia: true, sinWordPress: true,
  paleta: paletaAntojo,
  par: () => PAR_AK,
  urlFuentes: URL_FUENTES_AK,
  pagina: (d, kit) => paginaAntojo({ ...d, logoBarra: d.mat?.logo ? kit.logoHTML(d.mat.logo, d.pal.bg, d.pal.fg, { alt: d.nombre }) : '', logoOscuro: d.mat?.logo ? kit.logoHTML(d.mat.logo, '#231F20', '#FFFFFF', { alt: d.nombre }) : '', testimonios: kit.testimoniosValidos(d.brief, d.mat), redes: kit.redes(d.brief.contacto || {}), direccion: kit.direccionTexto(d.brief) }),
  paginaRestaurante: (d) => paginaAntojo(d),
};
