// Opción U "Claridad" (generador/opciones/claridad/claridad.js), hecha solo a partir de www.complexlaw.co.uk.
import { PAR_U, URL_FUENTES_U, portadaClaridad, retocarClaridad, CSS_CLARIDAD } from './claridad.js';
import { giroCorto } from '../../kit/utiles.js';
import { tono, conContraste } from '../../kit/color.js';

export const opcion = {
  nombre: 'claridad', letra: 'U', indice: 20, titulo: 'Claridad',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.complexlaw.co.uk/',
  // Se ve completa con una foto buena (la de la portada); lo demás lo completan las secciones que tenga el cliente.
  requisitos: { fotoBuena: 1 },
  // Como el modelo: fondo crudo, títulos en un tono profundo del color de la marca y cursivas del color de la marca.
  paleta: ({ base }) => ({ bg: '#FDF9F6', fg: conContraste(tono(base, 0.2, 0.3, 0.9), '#FDF9F6', 9), primary: conContraste(base, '#FDF9F6', 4.5), muted: '#FFFFFF' }),
  propia: true, sinWordPress: true,
  par: () => PAR_U,
  urlFuentes: URL_FUENTES_U,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaClaridad({
      titular: c.t.titular, subtitulo: c.t.subtitulo, cta: c.t.cta, wa: c.wa, foto: c.heroFoto, img: c.img,
      segundo: c.grupos.length ? { href: '#servicios', texto: c.T.servicios } : null,
    }),
    secciones: (c, s) => {
      const { secTrabajo, secServicios, secSobre, secEquipo, secResenas, secProceso, secFaq, secVideo, secContacto } = s;
      return [secServicios, secSobre, secEquipo, secTrabajo, secProceso, secResenas, secFaq, secVideo, secContacto];
    },
    claseHtml: 'fx-hover',
    css: CSS_CLARIDAD,
    final: (html, c) => retocarClaridad(html, { wa: c.wa, cta: c.t.cta, etiquetas: { sobre: c.d.nombre, trabajo: giroCorto(c.neg.giro_texto, 32), resenas: 'Opiniones' } }),
  },
};
