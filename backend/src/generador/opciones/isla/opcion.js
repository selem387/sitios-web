// Opción V "Isla" (generador/opciones/isla/isla.js), hecha solo a partir de www.heardislandpebbles.com.
import { PAR_V, URL_FUENTES_V, portadaIsla, vitrinaIsla, avisoIsla, retocarIsla, CSS_ISLA } from './isla.js';
import { comoSeccion } from '../../giros/index.js';
import { conContraste } from '../../kit/color.js';

export const opcion = {
  nombre: 'isla', letra: 'V', indice: 21, titulo: 'Isla',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.heardislandpebbles.com/',
  // Se ve completa con la foto de portada y al menos dos productos con foto para la vitrina.
  requisitos: { fotoBuena: 1, fotosTrabajo: 2 },
  // Como el modelo: crema, banda azul cielo, botones del color de la marca (ladrillo en la referencia) y pie olivo.
  paleta: ({ base }) => ({ bg: '#F9F4E5', fg: '#111111', primary: conContraste(base, '#F9F4E5', 4.5), muted: '#EFE8D6' }),
  propia: true, sinWordPress: true,
  par: () => PAR_V,
  urlFuentes: URL_FUENTES_V,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaIsla({ titular: c.t.titular, subtitulo: c.t.subtitulo, cta: c.t.cta, wa: c.wa, foto: c.heroFoto, img: c.img }),
    secciones: (c, s) => {
      const { listaTrabajo, secServicios, secSobre, secEquipo, secResenas, secProceso, secFaq, secVideo, secContacto } = s;
      // "Trabajo" es la vitrina con manchas: las mismas fotos que el kit pondría en "Nuestro trabajo".
      const vitrina = comoSeccion('trabajo', () => vitrinaIsla({ titulo: c.T.trabajo, fotos: listaTrabajo(), img: c.img, waFoto: c.waFoto }));
      return [vitrina, secSobre, secServicios, secResenas, secEquipo, secProceso, secFaq, secVideo, secContacto];
    },
    claseHtml: 'fx-hover',
    css: CSS_ISLA,
    antesBarra: (c) => avisoIsla({ promo: c.brief.oferta?.promocion_actual, info: c.t.info }),
    final: (html, c) => retocarIsla(html, { wa: c.wa, cta: c.t.cta, navs: c.navs || [] }),
  },
};
