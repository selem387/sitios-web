// Opción AC "Monograma" (generador/opciones/monograma/monograma.js), hecha solo a partir de matteogorini.com.
import { PAR_AC, URL_FUENTES_AC, portadaMonograma, retocarMonograma, CSS_MONOGRAMA } from './monograma.js';
import { giroCorto } from '../../kit/utiles.js';

export const opcion = {
  nombre: 'monograma', letra: 'AC', indice: 28, titulo: 'Monograma',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://matteogorini.com/',
  // Pocas fotos: la principal en el bloque blanco; las demás van a la galería.
  requisitos: { fotosTotal: 1 },
  // Como el modelo: verde pastel, blanco y gris carbón; el color de la marca no entra (el verde es la firma de la plantilla).
  paleta: () => ({ bg: '#FFFFFF', fg: '#3D3A36', primary: '#3D3A36', muted: '#C4ECB1' }),
  // Sigue el orden del modelo: trayectoria, servicios, (galería y opiniones), contacto.
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AC,
  urlFuentes: URL_FUENTES_AC,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaMonograma({ nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 40), titular: c.t.titular, subtitulo: c.t.subtitulo, foto: c.heroFoto, img: c.img, enPortada: c.enPortada }),
    secciones: (c, s) => [s.secSobre, s.secServicios, s.secTrabajo, s.secResenas, s.secEquipo, s.secProceso, s.secFaq, s.secVideo, s.secContacto],
    claseHtml: 'fx-none',
    css: CSS_MONOGRAMA,
    final: (html, c) => retocarMonograma(html, { navs: c.navs || [] }),
  },
};
