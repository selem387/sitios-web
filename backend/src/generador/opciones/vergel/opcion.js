// Opción BB "Vergel" (generador/opciones/vergel/vergel.js), hecha solo a partir de www.ableslandscapes.com.
import { PAR_BB, URL_FUENTES_BB, portadaVergel, mosaicosVergel, sobreVergel, sellosVergel, serviciosVergel, trabajoVergel, procesoVergel, resenasVergel, contactoVergel, marcaVergel, retocarVergel, JS_VERGEL, CSS_VERGEL } from './vergel.js';
import { comoSeccion } from '../../giros/index.js';
import { redes, fraseDe } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del verde olivo? Si no (gris o negro), un olivo como el del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.15 && l >= 0.12 && l <= 0.8;
}

/** El olivo: el color de la marca (ya llega con contraste para letra blanca); si no es vivo, el olivo del modelo un poco más
 *  oscuro para que el texto blanco se lea (#9DA16F tiene poco contraste). */
export const olivo = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#7A7F4A');

const REPARTO = new WeakMap();

/** Se reparte una sola vez: fotos extra de la portada, los dos mosaicos y el resto a trabajos (en filas completas si se puede). */
function reparto(c) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = [...fotos.filter((x) => !conNombre(x)), ...fotos.filter(conNombre)];
  const usadas = new Set();
  const tomar = () => { const x = libres.find((y) => !usadas.has(y)); if (x) usadas.add(x); return x || null; };
  const o = { diapos: [], mosaicos: [], mos: [] };
  if (fotos.length >= 7) o.diapos.push(tomar(), tomar());
  else if (fotos.length >= 5) o.diapos.push(tomar());
  if (c.grupos.length && fotos.length - usadas.size >= 3) o.mosaicos.push(tomar(), tomar());
  o.mos = [...fotos.filter((x) => !usadas.has(x) && conNombre(x)), ...fotos.filter((x) => !usadas.has(x) && !conNombre(x))];
  // Filas completas de tres: lo que sobra pasa a la portada (hasta tres fotos además de la principal).
  while (o.mos.length > 4 && o.mos.length % 3 && o.diapos.length < 3 && hero) {
    const k = o.mos.findLastIndex((x) => !conNombre(x));
    if (k < 0) break;
    o.diapos.push(o.mos.splice(k, 1)[0]);
  }
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'vergel', letra: 'BB', indice: 45, titulo: 'Vergel',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.ableslandscapes.com/',
  // La foto de la portada, las dos de los mosaicos y al menos una de trabajos.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: blanco, arena en reseñas y pie, y el color de la marca donde el modelo usa su verde olivo (bandas,
  // sellos, botones). Si la marca es gris o negra, un olivo como el del modelo.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#3A3B33', primary: olivo(base), muted: '#F0EFE9', banda: olivo(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BB,
  urlFuentes: URL_FUENTES_BB,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const o = reparto(c);
      const fotos = [c.heroFoto, ...o.diapos].filter((x) => x?.url);
      const tiles = o.mosaicos.length === 2 ? [{ foto: o.mosaicos[0], ancla: 'servicios', texto: c.T.servicios }, { foto: o.mosaicos[1], ancla: 'trabajo', texto: c.T.trabajo }] : [];
      const mosaicos = mosaicosVergel({ tiles, img: c.img });
      return portadaVergel({ nombre: c.d.nombre, titular: c.t.titular, fotos, img: c.img, enPortada: c.enPortada, mosaicos });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const sobre = comoSeccion('sobre', () => {
        const otra = c.mat.equipo.find((x) => x.tipo === 'foto_fundador' && !c.usadas.has(x.url) && c.fueraDeGaleria(x));
        const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
        const fund = f0 && c.usadas.has(f0.url) ? (otra || null) : (f0 || otra || null);
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
        const cifras = (c.conf.cifras || []).map(String).filter(Boolean);
        return sobreVergel({ titulo: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta || '', firma, foto: fund, img: c.img, wa: c.wa, cta: c.t.cta }) + sellosVergel({ cifras });
      });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosVergel({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const trabajo = comoSeccion('trabajo', () => trabajoVergel({ titulo: c.T.trabajo, fotos: reparto(c).mos, img: c.img, waFoto: c.waFoto }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoVergel({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const resenas = comoSeccion('resenas', () => resenasVergel({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        return contactoVergel({ titulo: c.T.contacto, texto: fraseDe(c.t.subtitulo), wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), zona: (c.brief.zona?.cobertura || []).join(' · '), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre });
      });
      return [sobre, secEquipo, servicios, trabajo, proceso, resenas, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_VERGEL,
    js: () => JS_VERGEL,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      const marca = marcaVergel({ logoHTML: c.logoBarra, nombre: c.d.nombre });
      return retocarVergel(html, { marca, navs: c.navs || [], wa: c.wa, tel: c.d.tel, dir: direccionTexto(c.brief), redes: redes(ct), nombre: c.d.nombre, logoHTML: c.logoBarra });
    },
  },
};
