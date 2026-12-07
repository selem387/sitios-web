// Opción AD "Mitades" (generador/opciones/mitades/mitades.js), hecha solo a partir de desclimbing.com.
import { PAR_AD, URL_FUENTES_AD, portadaMitades, bandaFrase, bandaPrecios, mitad, sobrantes, bandaDireccion, CSS_MITADES } from './mitades.js';
import { comoSeccion } from '../../giros/index.js';
import { conContraste } from '../../kit/color.js';
import { direccionTexto } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para una banda de color? */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.35 && l >= 0.2 && l <= 0.8;
}

export const opcion = {
  nombre: 'mitades', letra: 'AD', indice: 29, titulo: 'Mitades',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://desclimbing.com/en/',
  // Cada bloque de texto va junto a una foto: necesita varias.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: blanco y un solo color fuerte en las bandas (el de la marca, con letra blanca encima).
  // Si el color que le toca es casi gris o casi negro, usa el naranja del modelo: las bandas necesitan un color vivo.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#1A1A1A', primary: conContraste(vivo(base) ? base : '#FF5B2A', '#FFFFFF', 3), muted: '#F2F2F2' }),
  // Sigue el orden del modelo: frase, mitades alternadas, tarifas, dirección y cierre partido.
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AD,
  urlFuentes: URL_FUENTES_AD,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaMitades({ nombre: c.d.nombre, logo: c.mat.logo ? c.logoBarra : '', titular: c.t.titular, foto: c.heroFoto, img: c.img, enPortada: c.enPortada }) + bandaFrase(c.t.subtitulo),
    secciones: (c, s) => {
      const { listaTrabajo, secServicios, secSobre, secEquipo, secResenas, secProceso, secFaq, secVideo, secContacto } = s;
      // Las fotos se reparten en orden: una para cada bloque de texto que sí sale; las que sobran van en mitades de foto.
      const hero = c.heroFoto?.url;
      let fotos = null;
      const tomar = () => {
        if (!fotos) fotos = listaTrabajo().filter((x) => x?.url && x.url !== hero).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        return fotos.shift() || null;
      };
      let k = 0;
      const lado = () => (k++ % 2 ? 'izq' : 'der');
      const precios = c.grupos.flatMap((g) => g.opciones.map((o) => ({ nombre: o.nombre || g.nombre, precio: o.precio }))).filter((p) => p.precio && p.nombre).slice(0, 6);
      const conBanda = c.mostrarPrecios && precios.length >= 2;
      const bloque = (id, fn, extra = '') => comoSeccion(id, () => {
        const html = fn();
        if (!html) return '';
        const h = extra ? html.replace(/^<section class="/, `<section class="${extra} `) : html;
        return mitad({ html: h, foto: tomar(), img: c.img, lado: lado() });
      });
      const tarifas = comoSeccion('tarifas', () => bandaPrecios({ horario: typeof c.brief.contacto?.horarios === 'string' ? c.brief.contacto.horarios : '', precios: conBanda ? precios : [], antetitulo: c.T.servicios }));
      const resto = comoSeccion('trabajo', () => sobrantes({ fotos: fotos || [], img: c.img, titulo: c.T.trabajo }));
      const dir = comoSeccion('direccion', () => bandaDireccion(direccionTexto(c.brief)));
      return [
        bloque('sobre', secSobre), bloque('servicios', secServicios, conBanda ? 'md-sin-precio' : ''), tarifas,
        bloque('equipo', secEquipo), bloque('proceso', secProceso), bloque('resenas', secResenas), bloque('faq', secFaq), bloque('video', secVideo),
        resto, dir, secContacto,
      ];
    },
    claseHtml: 'fx-none',
    css: CSS_MITADES,
  },
};
