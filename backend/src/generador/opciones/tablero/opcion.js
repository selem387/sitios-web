// Opción Y "Tablero" (generador/opciones/tablero/tablero.js), hecha solo a partir de www.lsadgraduates.ie.
import { PAR_Y, URL_FUENTES_Y, portadaTablero, retocarTablero, CSS_TABLERO } from './tablero.js';
import { giroCorto } from '../../kit/utiles.js';

export const opcion = {
  nombre: 'tablero', letra: 'Y', indice: 24, titulo: 'Tablero',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.lsadgraduates.ie/',
  // El muro de la portada necesita varias fotos.
  requisitos: { fotosTotal: 5 },
  // Como el modelo: crema, tableros negros y de colores planos (lila, verde, limón); el color de la marca, en detalles.
  paleta: ({ base }) => ({ bg: '#FAFCE8', fg: '#000000', primary: base, muted: '#E2E3DA' }),
  propia: true, sinWordPress: true,
  par: () => PAR_Y,
  urlFuentes: URL_FUENTES_Y,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaTablero({
      titular: c.t.titular, subtitulo: c.t.subtitulo, cta: c.t.cta, wa: c.wa, img: c.img, enPortada: c.enPortada,
      etiqueta: [c.d.nombre, c.neg.ciudad].filter(Boolean).join(' · ') || giroCorto(c.neg.giro_texto),
      fotos: [c.heroFoto, ...c.poolSl].filter((x) => x?.url).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k),
    }),
    secciones: (c, s) => {
      const { secTrabajo, secServicios, secSobre, secEquipo, secResenas, secProceso, secFaq, secVideo, secContacto } = s;
      return [secSobre, secServicios, secResenas, secTrabajo, secEquipo, secProceso, secFaq, secVideo, secContacto];
    },
    claseHtml: 'fx-none',
    css: CSS_TABLERO,
    final: (html, c) => retocarTablero(html, { nombre: c.d.nombre }),
  },
};
