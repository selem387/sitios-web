// Opción AB "Obra" (generador/opciones/obra/obra.js), hecha solo a partir de www.tegra.nyc.
import { PAR_AB, URL_FUENTES_AB, portadaObra, serviciosObra, proyectosObra, retocarObra, JS_OBRA, CSS_OBRA } from './obra.js';
import { comoSeccion } from '../../giros/index.js';
import { conContraste } from '../../kit/color.js';
import { giroCorto } from '../../kit/utiles.js';

export const opcion = {
  nombre: 'obra', letra: 'AB', indice: 27, titulo: 'Obra',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.tegra.nyc/',
  // La foto grande de la portada, una por servicio y la tira de proyectos.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: blanco, tinta casi negra y el color de la marca como único color fuerte (con letra blanca encima).
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#1F1F1F', primary: conContraste(base, '#FFFFFF', 4.5), muted: '#F4F4F4' }),
  // Sigue el orden del modelo: bloque de color, servicios, proyectos, contacto.
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AB,
  urlFuentes: URL_FUENTES_AB,
  conFotoPrincipal: true,
  cssRevision: '.ob-sv{height:auto!important}.ob-sv-fijo{position:relative!important;height:auto!important;padding-block:80px}.ob-sv-foto{opacity:1!important}',
  plantilla: {
    portada: (c) => portadaObra({
      titular: c.t.titular, subtitulo: c.t.subtitulo, cta: c.t.cta, wa: c.wa, foto: c.heroFoto, img: c.img, enPortada: c.enPortada,
      intro: c.conf?.historia_corta || '',
    }),
    secciones: (c, s) => {
      const { listaTrabajo, secServicios, secSobre, secEquipo, secResenas, secProceso, secFaq, secVideo, secContacto } = s;
      // Las fotos se reparten una sola vez: una por servicio (hasta 7) y el resto a la tira de proyectos.
      let reparto = null;
      const nombres = c.grupos.map((g) => g.nombre).filter(Boolean);
      const repartir = () => {
        if (reparto) return reparto;
        const hero = c.heroFoto?.url;
        const fotos = listaTrabajo().filter((x) => x?.url && x.url !== hero).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        // Las fotos con nombre (proyectos) se quedan para la tira; a los servicios les tocan las demás primero.
        const sinNombre = fotos.filter((x) => !(x.tipo === 'foto_producto' && x.nombre));
        const n = nombres.length >= 2 ? Math.min(nombres.length, 7, Math.max(0, fotos.length - 3)) : 0;
        const paraSv = [...sinNombre, ...fotos.filter((x) => !sinNombre.includes(x))].slice(0, n);
        reparto = { sv: paraSv, tira: fotos.filter((x) => !paraSv.includes(x)) };
        return reparto;
      };
      const servicios = comoSeccion('servicios', () => {
        const { sv } = repartir();
        const fijo = sv.length >= 2 ? serviciosObra({ titulo: c.T.servicios, nombres: nombres.slice(0, sv.length), fotos: sv, img: c.img }) : '';
        const conDetalle = c.grupos.some((g) => g.opciones.some((o) => o.precio || o.detalle)) || c.mat.catalogos.length || c.mat.documentos.length;
        if (!fijo) return secServicios();
        return conDetalle ? fijo + secServicios() : fijo.replace('id="lista"', 'id="servicios"');
      });
      const proyectos = comoSeccion('trabajo', () => proyectosObra({ titulo: c.T.trabajo, fotos: repartir().tira, img: c.img, waFoto: c.waFoto }));
      return [secSobre, servicios, proyectos, secResenas, secEquipo, secProceso, secFaq, secVideo, secContacto];
    },
    claseHtml: 'fx-none',
    css: CSS_OBRA,
    js: () => JS_OBRA,
    final: (html, c) => retocarObra(html, { nombre: c.d.nombre, lema: [giroCorto(c.neg.giro_texto, 40), c.neg.ciudad].filter(Boolean).join(' · '), navs: c.navs || [] }),
  },
};
