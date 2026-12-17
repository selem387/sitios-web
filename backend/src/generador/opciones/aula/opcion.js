// Opción CH "Aula" (generador/opciones/aula/aula.js), hecha solo a partir de hsph.harvard.edu.
import { PAR_CH, URL_FUENTES_CH, franjaAula, portadaAula, cursosAula, alumnosAula, columnasAula, filaAula, cierreAula, contactoAula, ligaMapa, retocarAula, JS_AULA, CSS_AULA } from './aula.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { conContraste, sobre } from '../../kit/color.js';
import { colorVivo } from '../../kit/datos_restaurante.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** Blanco y crema del modelo; el color de la marca hace del carmesí (oscurecido si hace falta para el texto blanco). */
export function paletaAula({ base }) {
  const marca = conContraste(colorVivo(base) ? base : '#A51C30', '#FFFFFF', 4.6);
  return { bg: '#FFFFFF', fg: '#1E1E1E', primary: marca, onPrimary: sobre(marca), muted: '#F4EFE6', banda: conContraste(marca, '#FFFFFF', 7), border: '#DDD6CB' };
}

/** Fotos sin usar (ni la de portada), en el orden del contexto. */
const libres = (c) => [...c.fotosT, ...c.extraSl, ...(c.mat.otras || [])]
  .filter((x) => x?.url && x.url !== c.heroFoto?.url && !c.usadas.has(x.url) && c.fueraDeGaleria(x) && /^(foto|imagen)/.test(x.tipo || 'foto'))
  .filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);

export const opcion = {
  nombre: 'aula', letra: 'CH', indice: 77, titulo: 'Aula',
  // Plantilla hecha a partir de un sitio modelo externo (17-dic-2026; Sebastián: "haz las que falten en base a tu
  // investigación... y de una vez apruébalas").
  modelo: 'https://hsph.harvard.edu/',
  // La foto de la portada y al menos dos para la fila de fotos.
  requisitos: { fotosTotal: 3 },
  ordenPropio: true,
  propia: true, sinWordPress: true,
  prueba: { arquetipo: 'educacion', giro_texto: 'Escuela de idiomas' },
  paleta: paletaAula,
  par: () => PAR_CH,
  urlFuentes: URL_FUENTES_CH,
  conFotoPrincipal: true,
  plantilla: {
    antesBarra: (c) => franjaAula({ horario: typeof c.brief.contacto?.horarios === 'string' ? c.brief.contacto.horarios : '', wa: c.wa, tel: c.d.tel }),
    portada: (c) => {
      const dir = direccionTexto(c.brief);
      const rapidas = [
        c.grupos.length ? { href: '#servicios', texto: `Ver ${c.T.servicios.toLowerCase()}` } : null,
        (c.brief.oferta?.proceso_pasos || []).some(Boolean) ? { href: '#proceso', texto: 'Cómo inscribirte' } : null,
        dir ? { href: ligaMapa(c.d.nombre, dir), texto: 'Cómo llegar', externa: true } : { href: '#contacto', texto: c.T.contacto },
      ];
      const kicker = [giroCorto(c.neg.giro_texto, 40), c.neg.ciudad].filter(Boolean).join(' · ');
      return portadaAula({ kicker, titular: c.t.titular, subtitulo: c.t.subtitulo, foto: c.heroFoto, img: c.img, rapidas });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const ct = c.brief.contacto || {};
      const dir = direccionTexto(c.brief);
      const cta = c.t.cta || 'Inscríbete';
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const ps = Math.min(6, c.grupos.length >= 2 ? c.grupos.length : c.grupos[0].opciones.length);
        // Una foto por pestaña solo si a la fila de fotos le quedan al menos tres.
        const disp = libres(c);
        const fotos = disp.length - ps >= 3 ? disp.slice(0, ps) : [];
        const propio = cursosAula({ titulo: c.T.servicios, intro: c.t.servicios_intro || '', grupos: c.grupos, fotos, img: c.img, wa: c.wa, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const resenas = comoSeccion('resenas', () => alumnosAula({ titulo: c.T.resenas, testimonios: testimoniosValidos(c.brief, c.mat), capturas: c.mat.resenas, img: c.img }));
      const sobreS = comoSeccion('sobre', () => {
        const retrato = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) && !c.usadas.has(c.mat.fundador.url) ? c.mat.fundador : null;
        return columnasAula({ titulo: c.T.sobre, historia: String(c.t.sobre || c.conf.historia_corta || '').trim(), distingue: String(c.brief.oferta?.diferenciador || '').trim(), cifras: (c.conf.cifras || []).map((x) => (typeof x === 'string' ? x : [x.valor, x.texto || x.etiqueta].filter(Boolean).join(' '))).filter(Boolean), retrato, img: c.img, nombre: c.d.nombre });
      });
      const trabajo = comoSeccion('trabajo', () => filaAula({ titulo: c.T.trabajo, fotos: libres(c), img: c.img }));
      const proceso = comoSeccion('proceso', () => cierreAula({ titulo: c.t.proceso_titulo || 'Cómo inscribirte', pasos: c.brief.oferta?.proceso_pasos || [], wa: c.wa, cta, botones: [c.grupos.length ? { href: '#servicios', texto: `Ver ${c.T.servicios.toLowerCase()}` } : null, dir ? { href: ligaMapa(c.d.nombre, dir), texto: 'Cómo llegar', externa: true } : { href: '#contacto', texto: c.T.contacto }] }));
      const contacto = comoSeccion('contacto', () => contactoAula({ titulo: c.T.contacto, nombre: c.d.nombre, dir, horario: typeof ct.horarios === 'string' ? ct.horarios : '', tel: c.d.tel, wa: c.wa, email: ct.email, redes: redes(ct) }));
      // Orden del modelo: pestañas, tarjetas de personas, columnas, fila de fotos; cierre de color, preguntas y mapa.
      return [servicios, resenas, sobreS, secEquipo, trabajo, secVideo, proceso, secFaq, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_AULA,
    js: () => JS_AULA,
    final: (html, c) => retocarAula(html, { wa: c.wa, cta: c.t.cta || 'Inscríbete' }),
  },
};
