// Opción W "Estancia" (generador/opciones/estancia/estancia.js), hecha solo a partir de www.therealhotels.com.
import { PAR_W, URL_FUENTES_W, portadaEstancia, listaEstancia, apiladasEstancia, retocarEstancia, CSS_ESTANCIA } from './estancia.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto } from '../../kit/utiles.js';

export const opcion = {
  nombre: 'estancia', letra: 'W', indice: 22, titulo: 'Estancia',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.therealhotels.com/',
  // Necesita varias fotos: las sueltas de la portada y las que se apilan a pantalla completa.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: casi negro con letra clara; el color de la marca solo en detalles.
  paleta: ({ base }) => ({ bg: '#0B0A0E', fg: '#F3F1F1', primary: base, muted: '#1A191E' }),
  temaOscuro: true,
  propia: true, sinWordPress: true,
  par: () => PAR_W,
  urlFuentes: URL_FUENTES_W,
  conFotoPrincipal: true,
  cssRevision: '.es-capa{position:relative!important}',
  plantilla: {
    portada: (c) => portadaEstancia({
      nombre: c.d.nombre, titular: c.t.titular, subtitulo: c.t.subtitulo, img: c.img, enPortada: c.enPortada,
      fotos: [c.heroFoto, ...c.poolSl].filter((x) => x?.url).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k),
    }),
    secciones: (c, s) => {
      const { listaTrabajo, secServicios, secSobre, secEquipo, secResenas, secProceso, secFaq, secVideo, secContacto } = s;
      // Servicios: la lista enorme con sus nombres; si hay precios o descripciones, debajo van también sus tarjetas.
      const servicios = comoSeccion('servicios', () => {
        const nombres = c.grupos.map((g) => g.nombre).filter(Boolean);
        const conDetalle = c.grupos.some((g) => g.opciones.some((o) => o.precio || o.detalle)) || c.mat.catalogos.length || c.mat.documentos.length;
        const lista = listaEstancia({ antetitulo: c.T.servicios, nombres, wa: c.wa });
        if (!lista) return secServicios();
        return conDetalle ? lista + secServicios() : lista.replace('id="lista"', 'id="servicios"');
      });
      const apiladas = comoSeccion('trabajo', () => apiladasEstancia({ titulo: c.T.trabajo, fotos: listaTrabajo(), img: c.img, waFoto: c.waFoto, ante: [giroCorto(c.neg.giro_texto, 40), c.neg.ciudad].filter(Boolean).join(' · ') }));
      return [secSobre, servicios, apiladas, secEquipo, secResenas, secProceso, secFaq, secVideo, secContacto];
    },
    claseHtml: 'fx-none',
    css: CSS_ESTANCIA,
    final: (html, c) => retocarEstancia(html, { navs: c.navs || [], wa: c.wa, cta: c.t.cta }),
  },
};
