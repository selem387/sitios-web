// Opción AF "Destilado" (generador/opciones/destilado/destilado.js), hecha solo a partir de www.iandmecoffee.com.
import { PAR_AF, URL_FUENTES_AF, portadaDestilado, manifiesto, pisoDestilado, CSS_DESTILADO } from './destilado.js';
import { comoSeccion } from '../../giros/index.js';
import { conContraste } from '../../kit/color.js';

/** ¿El color tiene saturación y luz suficientes para la sección de productos? Si no, se usa el verde agua del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.35 && l >= 0.2 && l <= 0.8;
}

export const opcion = {
  nombre: 'destilado', letra: 'AF', indice: 31, titulo: 'Destilado',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.iandmecoffee.com/',
  // La foto principal rellena el titular; una foto para el manifiesto y los productos sobre el piso de color.
  requisitos: { fotosTotal: 3 },
  // Como el modelo: casi negro y el color de la marca en la sección de productos (banda, con letra blanca encima).
  paleta: ({ base }) => ({ bg: '#161616', fg: '#F2F2F2', primary: '#F2F2F2', muted: '#222222', banda: vivo(base) ? base : conContraste('#3FB8A0', '#FFFFFF', 3) }),
  temaOscuro: true,
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AF,
  urlFuentes: URL_FUENTES_AF,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaDestilado({ titular: c.t.titular, foto: c.heroFoto, img: c.img, enPortada: c.enPortada }),
    secciones: (c, s) => {
      const { listaTrabajo, secServicios, secSobre, secEquipo, secResenas, secProceso, secFaq, secVideo, secContacto } = s;
      let reparto = null;
      const repartir = () => {
        if (reparto) return reparto;
        const hero = c.heroFoto?.url;
        const fotos = listaTrabajo().filter((x) => x?.url && x.url !== hero).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
        // El manifiesto lleva una foto sin nombre (ambiente); los productos con nombre van primero en el piso.
        const mani = fotos.find((x) => !conNombre(x)) || (fotos.length > 2 ? fotos[fotos.length - 1] : null);
        const piso = [...fotos.filter((x) => x !== mani && conNombre(x)), ...fotos.filter((x) => x !== mani && !conNombre(x))];
        reparto = { mani, piso };
        return reparto;
      };
      const cortas = (c.conf?.cifras || []).map((x) => String(x).trim()).filter((x) => x && x.length <= 14);
      const mani = comoSeccion('manifiesto', () => manifiesto({ frase: c.t.subtitulo, foto: repartir().mani, img: c.img, sellos: cortas.slice(0, 2) }));
      const piso = comoSeccion('trabajo', () => pisoDestilado({ titulo: c.T.trabajo, frase: c.t.cta, fotos: repartir().piso, img: c.img, waFoto: c.waFoto }));
      return [mani, piso, secSobre, secServicios, secResenas, secEquipo, secProceso, secFaq, secVideo, secContacto];
    },
    claseHtml: 'fx-none',
    css: CSS_DESTILADO,
  },
};
