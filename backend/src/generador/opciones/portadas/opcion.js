// Opción Z "Portadas" (generador/opciones/portadas/portadas.js), hecha solo a partir de writingexamples.com.
import { PAR_Z, URL_FUENTES_Z, portadaPortadas, rejillaPortadas, retocarPortadas, CSS_PORTADAS } from './portadas.js';
import { giroCorto } from '../../kit/utiles.js';

export const opcion = {
  nombre: 'portadas', letra: 'Z', indice: 25, titulo: 'Portadas',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://writingexamples.com/',
  // La rejilla se ve completa con al menos cuatro portadas (fotos o servicios).
  requisitos: { fotosTotal: 3 },
  // Como el modelo: papel crema y tarjetas de colores planos (los de la referencia); el color de la marca no se usa.
  paleta: ({ base }) => ({ bg: '#FFF9ED', fg: '#2E2618', primary: base, muted: '#FFF9ED' }),
  propia: true, sinWordPress: true,
  par: () => PAR_Z,
  urlFuentes: URL_FUENTES_Z,
  plantilla: {
    // La rejilla de portadas va pegada al encabezado, como en la referencia, con la foto principal y todas las de trabajo.
    portada: (c) => {
      const fotos = [c.heroFoto, ...c.fotosT, ...c.extraSl].filter((x) => x?.url && c.fueraDeGaleria(x)).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
      return portadaPortadas({ nombre: c.d.nombre, titular: c.t.titular, subtitulo: c.t.subtitulo, cta: c.t.cta, wa: c.wa })
        + rejillaPortadas({ titulo: c.T.trabajo, fotos, items: [], img: c.img, waFoto: c.waFoto, wa: c.wa, antetitulo: giroCorto(c.neg.giro_texto, 28) });
    },
    secciones: (c, s) => {
      const { secServicios, secSobre, secEquipo, secResenas, secProceso, secFaq, secVideo, secContacto } = s;
      return [secServicios, secSobre, secResenas, secEquipo, secProceso, secFaq, secVideo, secContacto];
    },
    claseHtml: 'fx-none',
    css: CSS_PORTADAS,
    final: (html) => retocarPortadas(html),
  },
};
