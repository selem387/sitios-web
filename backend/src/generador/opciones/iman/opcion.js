// Opción AE "Imán" (generador/opciones/iman/iman.js), hecha solo a partir de www.magnetlover.com.
import { PAR_AE, URL_FUENTES_AE, MAX_IMANES, portadaIman, cintaIman, vitrinaIman, retocarIman, CSS_IMAN } from './iman.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto } from '../../kit/utiles.js';

// Fotos que ya salieron como imanes en la portada, por página (para no repetirlas en la vitrina).
const EN_PORTADA = new WeakMap();

export const opcion = {
  nombre: 'iman', letra: 'AE', indice: 30, titulo: 'Imán',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.magnetlover.com/',
  // Vive de los productos: los imanes de la portada y la vitrina.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: casi negro morado, letra crema y las cuatro franjas de color (el color de la marca no entra).
  paleta: () => ({ bg: '#120D14', fg: '#F8E6D1', primary: '#F8E6D1', muted: '#1E1822' }),
  temaOscuro: true,
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AE,
  urlFuentes: URL_FUENTES_AE,
  plantilla: {
    portada: (c) => {
      // Imanes: primero los productos con nombre, luego las demás fotos de trabajo; nunca la foto principal.
      const hero = c.heroFoto?.url;
      const todas = c.fotosT.filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto'));
      const fotos = [...todas.filter((x) => x.tipo === 'foto_producto' && x.nombre), ...todas.filter((x) => !(x.tipo === 'foto_producto' && x.nombre))]
        .filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k).slice(0, Math.min(MAX_IMANES, Math.max(0, todas.length - 2)));
      EN_PORTADA.set(c, new Set(fotos.map((x) => x.url)));
      return portadaIman({ nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 40), titular: c.t.titular, fotos, img: c.img, enPortada: c.enPortada });
    },
    secciones: (c, s) => {
      const { listaTrabajo, secServicios, secSobre, secEquipo, secResenas, secProceso, secFaq, secVideo, secContacto } = s;
      const vitrina = comoSeccion('trabajo', () => {
        const ya = EN_PORTADA.get(c) || new Set();
        const fotos = listaTrabajo().filter((x) => x?.url && !ya.has(x.url)).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        // La foto principal entra aquí (en esta opción no hay foto grande en la portada).
        if (c.heroFoto?.url && !fotos.some((x) => x.url === c.heroFoto.url) && !ya.has(c.heroFoto.url)) fotos.unshift(c.heroFoto);
        return vitrinaIman({ titulo: c.T.trabajo, fotos, img: c.img, waFoto: c.waFoto });
      });
      const palabras = c.grupos.map((g) => g.nombre).filter(Boolean);
      const cinta = comoSeccion('cinta', () => cintaIman(palabras.length >= 2 ? palabras : [c.d.nombre, giroCorto(c.neg.giro_texto, 30), c.neg.ciudad]));
      return [secSobre, vitrina, cinta, secServicios, secResenas, secEquipo, secProceso, secFaq, secVideo, secContacto];
    },
    claseHtml: 'fx-none',
    css: CSS_IMAN,
    final: (html, c) => retocarIman(html, { wa: c.wa }),
  },
};
