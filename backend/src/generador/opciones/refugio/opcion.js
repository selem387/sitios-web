// Opción AA "Refugio" (generador/opciones/refugio/refugio.js), hecha solo a partir de kereliott.com.
import { PAR_AA, URL_FUENTES_AA, portadaRefugio, sueltasRefugio, carruselRefugio, retocarRefugio, JS_REFUGIO, CSS_REFUGIO } from './refugio.js';
import { comoSeccion } from '../../giros/index.js';

export const opcion = {
  nombre: 'refugio', letra: 'AA', indice: 26, titulo: 'Refugio',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://kereliott.com/',
  // Vive de las fotos: la principal bajo el nombre y varias sueltas.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: papel crema y tinta verde casi negra; el color de la marca no se usa en grandes superficies.
  paleta: () => ({ bg: '#F3F1E6', fg: '#1F2926', primary: '#1F2926', muted: '#E6E3D5' }),
  // Sigue el orden del modelo (historia primero, fotos, servicios, carrusel, cierre), no el del mapa del giro.
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AA,
  urlFuentes: URL_FUENTES_AA,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaRefugio({ nombre: c.d.nombre, titular: c.t.titular, subtitulo: c.t.subtitulo, foto: c.heroFoto, img: c.img, enPortada: c.enPortada }),
    secciones: (c, s) => {
      const { listaTrabajo, secServicios, secSobre, secEquipo, secResenas, secProceso, secFaq, secVideo, secContacto } = s;
      // Las fotos se reparten una sola vez: las que tienen nombre (cuartos, espacios) van al carrusel; las demás, sueltas.
      let reparto = null;
      const repartir = () => {
        if (reparto) return reparto;
        const hero = c.heroFoto?.url;
        const fotos = listaTrabajo().filter((x) => x?.url && x.url !== hero).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        const conNombre = fotos.filter((x) => x.tipo === 'foto_producto' && x.nombre);
        let car = conNombre.length >= 2 ? conNombre : (fotos.length >= 6 ? fotos.slice(-3) : []);
        const sueltas = fotos.filter((x) => !car.includes(x));
        reparto = { car, sueltas };
        return reparto;
      };
      const sueltas = comoSeccion('trabajo', () => sueltasRefugio({ id: 'trabajo', titulo: c.T.trabajo, fotos: repartir().sueltas, img: c.img }));
      const carrusel = comoSeccion('espacios', () => carruselRefugio({ fotos: repartir().car, img: c.img, titulo: c.T.trabajo }));
      return [secSobre, sueltas, secServicios, carrusel, secResenas, secEquipo, secProceso, secFaq, secVideo, secContacto];
    },
    claseHtml: 'fx-none',
    css: CSS_REFUGIO,
    js: () => JS_REFUGIO,
    final: (html, c) => retocarRefugio(html, { navs: c.navs || [], wa: c.wa, cta: c.t.cta }),
  },
};
