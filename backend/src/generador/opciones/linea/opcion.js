// Opción X "Línea" (generador/opciones/linea/linea.js), hecha solo a partir de 855-how-to-quit.org.
import { PAR_X, URL_FUENTES_X, portadaLinea, tablaServicios, tablaPreguntas, retocarLinea, CSS_LINEA } from './linea.js';
import { comoSeccion } from '../../giros/index.js';
import { conContraste } from '../../kit/color.js';

export const opcion = {
  nombre: 'linea', letra: 'X', indice: 23, titulo: 'Línea',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://855-how-to-quit.org/',
  // Se ve completa con la foto del círculo de la portada y tres servicios para la tabla.
  requisitos: { fotoBuena: 1, servicios: 3 },
  // Como el modelo: papel gris con grano y letra negra; el color de la marca va en la primera "pastilla" y en detalles.
  paleta: ({ base }) => ({ bg: '#DCDCD7', fg: '#111111', primary: conContraste(base, '#DCDCD7', 3), muted: '#DCDCD7' }),
  propia: true, sinWordPress: true,
  par: () => PAR_X,
  urlFuentes: URL_FUENTES_X,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaLinea({ titular: c.t.titular, subtitulo: c.t.subtitulo, foto: c.heroFoto, img: c.img, tel: c.d.tel }),
    secciones: (c, s) => {
      const { secTrabajo, secServicios, secSobre, secEquipo, secResenas, secProceso, secFaq, secVideo, secContacto } = s;
      // Tabla de servicios como la de la referencia; si el cliente mandó catálogos o documentos, va la del kit (los lleva).
      const servicios = comoSeccion('servicios', () => (c.mat.catalogos.length || c.mat.documentos.length || !c.grupos.length
        ? secServicios()
        : tablaServicios({ titulo: c.T.servicios, grupos: c.grupos, mostrarPrecios: c.mostrarPrecios, wa: c.wa, cotizar: c.t.servicios_cotizar })));
      const preguntas = comoSeccion('faq', () => tablaPreguntas({ titulo: c.T.faq, faq: c.brief.faq }));
      return [servicios, secSobre, secTrabajo, secEquipo, secResenas, secProceso, preguntas, secVideo, secContacto];
    },
    claseHtml: 'fx-none',
    css: CSS_LINEA,
    final: (html) => retocarLinea(html),
  },
};
