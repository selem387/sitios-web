// Opción BA "Tejado" (generador/opciones/tejado/tejado.js), hecha solo a partir de www.carterroofing.com.au.
import { PAR_BA, URL_FUENTES_BA, portadaTejado, trabajoTejado, sobreTejado, serviciosTejado, procesoTejado, llamadoTejado, resenasTejado, contactoTejado, marcaTejado, retocarTejado, JS_TEJADO, CSS_TEJADO } from './tejado.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes, fraseDe } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del rojo del modelo? Si no (gris o negro), el rojo del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.25 && l >= 0.12 && l <= 0.8;
}

/** El rojo: el color de la marca (ya llega con contraste para letra blanca); si no es vivo, el rojo del modelo. */
export const rojo = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#E3122A');

const REPARTO = new WeakMap();

export const opcion = {
  nombre: 'tejado', letra: 'BA', indice: 44, titulo: 'Tejado',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.carterroofing.com.au/',
  // La foto de la portada, la del bloque carbón, la de las reseñas y las de trabajos.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: fondo blanco, carbón en el bloque de "quiénes somos" y el color de la marca donde el modelo usa su
  // rojo (bandas, botones, pie). Si la marca es gris o negra, el rojo del modelo.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#212224', primary: rojo(base), muted: '#E6E6E6', banda: rojo(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BA,
  urlFuentes: URL_FUENTES_BA,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const conf = c.brief.confianza || {};
      const cifras = (conf.cifras || []).map(String).filter(Boolean);
      const frase = conf.historia_corta ? String(conf.historia_corta).trim() : cifras.length >= 2 ? `${cifras.slice(0, 4).join('. ')}.` : '';
      return portadaTejado({ titular: c.t.titular, subtitulo: c.t.subtitulo, foto: c.heroFoto, img: c.img, enPortada: c.enPortada, wa: c.wa, cta: c.t.cta, tel: c.d.tel, frase });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const sinFund = !c.mat.fundador && !c.mat.equipo.some((x) => x.tipo === 'foto_fundador');
      const r = () => {
        if (REPARTO.has(c)) return REPARTO.get(c);
        // Se reparte una sola vez: la foto del bloque carbón (si no hay del fundador), la de las reseñas y el resto a trabajos.
        const hero = c.heroFoto?.url;
        const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
        const libres = [...fotos.filter((x) => !conNombre(x)), ...fotos.filter(conNombre)];
        const usadas = new Set();
        const tomar = () => { const x = libres.find((y) => !usadas.has(y)); if (x) usadas.add(x); return x || null; };
        const quedan = () => fotos.length - usadas.size;
        const o = { sobre: null, res: null, mos: [] };
        if (sinFund && quedan() >= 3) o.sobre = tomar();
        if (tes.length && quedan() >= 3) o.res = tomar();
        o.mos = [...fotos.filter((x) => !usadas.has(x) && conNombre(x)), ...fotos.filter((x) => !usadas.has(x) && !conNombre(x))];
        // En dos columnas: número par de fotos (la sobrante pasa a las reseñas o al bloque carbón si les falta).
        if (o.mos.length > 2 && o.mos.length % 2) {
          if (!o.res && tes.length) o.res = o.mos.pop();
          else if (!o.sobre && sinFund) o.sobre = o.mos.pop();
        }
        REPARTO.set(c, o);
        return o;
      };
      const trabajo = comoSeccion('trabajo', () => trabajoTejado({ titulo: c.T.trabajo, fotos: r().mos, img: c.img, waFoto: c.waFoto }));
      const sobre = comoSeccion('sobre', () => {
        const otra = c.mat.equipo.find((x) => x.tipo === 'foto_fundador' && !c.usadas.has(x.url) && c.fueraDeGaleria(x));
        const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
        const fund = f0 && c.usadas.has(f0.url) ? (otra || null) : (f0 || otra || null);
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
        return sobreTejado({ titulo: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta || '', firma, foto: fund || r().sobre, img: c.img, wa: c.wa, cta: c.t.cta });
      });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosTejado({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoTejado({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const juntos = comoSeccion('llamado', () => llamadoTejado({ wa: c.wa, cta: c.t.cta, tel: c.d.tel }));
      const resenas = comoSeccion('resenas', () => resenasTejado({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, foto: r().res, img: c.img }));
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        return contactoTejado({ titulo: c.T.contacto, texto: fraseDe(c.t.subtitulo), wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), zona: (c.brief.zona?.cobertura || []).join(' · '), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre });
      });
      return [trabajo, sobre, secEquipo, servicios, proceso, juntos, secFaq, resenas, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_TEJADO,
    js: () => JS_TEJADO,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      const marca = marcaTejado({ logoHTML: c.logoBarra, nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 30) });
      return retocarTejado(html, { marca, navs: c.navs || [], wa: c.wa, cta: c.t.cta, tel: c.d.tel, email: ct.email, dir: direccionTexto(c.brief), redes: redes(ct), servicios: c.grupos.map((g) => g.nombre), nombre: c.d.nombre });
    },
  },
};
