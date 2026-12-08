// Opción BD "Asesor" (generador/opciones/asesor/asesor.js), hecha solo a partir de johncooper.ca.
import { PAR_BD, URL_FUENTES_BD, cifra, portadaAsesor, cifrasAsesor, sobreAsesor, serviciosAsesor, procesoAsesor, trabajoAsesor, resenasAsesor, contactoAsesor, marcaAsesor, retocarAsesor, JS_ASESOR, CSS_ASESOR } from './asesor.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes, fraseDe } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del azul? Si no (gris o negro), el azul del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.2 && l >= 0.1 && l <= 0.8;
}

/** El azul: el color de la marca (ya llega con contraste para letra blanca); si no es vivo, el azul del modelo. */
export const azul = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#1C75BC');

/** El pálido de las secciones: el azul mezclado con mucho blanco (como el #E6EDF5 del modelo). */
export function palido(hex, k = 0.11) {
  const h = azul(hex).slice(1);
  return `#${[0, 2, 4].map((i) => Math.round(255 - (255 - parseInt(h.slice(i, i + 2), 16)) * k).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

const REPARTO = new WeakMap();

/** Se reparte una sola vez: la foto del cierre (la más apaisada) y el resto a propiedades. */
function reparto(c) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const o = { cierre: null, mos: [] };
  const libres = fotos.filter((x) => !conNombre(x)).sort((a, b) => (b.ancho / b.alto || 0) - (a.ancho / a.alto || 0));
  if (fotos.length >= 3 && libres.length) o.cierre = libres[0];
  o.mos = [...fotos.filter((x) => x !== o.cierre && conNombre(x)), ...fotos.filter((x) => x !== o.cierre && !conNombre(x))];
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'asesor', letra: 'BD', indice: 47, titulo: 'Asesor',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://johncooper.ca/',
  // La foto de la portada, la del cierre y al menos dos propiedades.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: blanco y negro con el color de la marca donde el modelo usa su azul (botones, renglones chicos,
  // tarjeta de calificación) y ese mismo color muy pálido en las secciones con arco. Si la marca es gris o negra, el azul.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#000000', primary: azul(base), muted: palido(base), banda: azul(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BD,
  urlFuentes: URL_FUENTES_BD,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const giro = giroCorto(c.neg.giro_texto, 34);
      const ante = [giro, c.neg.ciudad ? `en ${c.neg.ciudad}` : ''].filter(Boolean).join(' ');
      return portadaAsesor({ ante, titular: c.t.titular, subtitulo: c.t.subtitulo, foto: c.heroFoto, img: c.img, enPortada: c.enPortada, wa: c.wa, cta: c.t.cta, tel: c.d.tel });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const cifras = (c.conf.cifras || []).map(String).filter(Boolean);
      const conNumero = cifras.filter((x) => cifra(x));
      const sobre = comoSeccion('sobre', () => {
        const otra = c.mat.equipo.find((x) => x.tipo === 'foto_fundador' && !c.usadas.has(x.url) && c.fueraDeGaleria(x));
        const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
        const fund = f0 && c.usadas.has(f0.url) ? (otra || null) : (f0 || otra || null);
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
        // Las cifras con número van en la fila de cifras; las demás, como lista bajo el texto.
        const otras = conNumero.length >= 2 ? cifras.filter((x) => !cifra(x)) : cifras;
        const fila = conNumero.length >= 2 ? cifrasAsesor({ cifras: conNumero }) : '';
        return fila + sobreAsesor({ titulo: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta || '', firma, foto: fund, img: c.img, otras });
      });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosAsesor({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const trabajo = comoSeccion('trabajo', () => trabajoAsesor({ titulo: c.T.trabajo, fotos: reparto(c).mos, img: c.img, waFoto: c.waFoto }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoAsesor({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const resenas = comoSeccion('resenas', () => resenasAsesor({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img, wa: c.wa }));
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        return contactoAsesor({ titulo: c.T.contacto, texto: fraseDe(c.t.subtitulo), wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), zona: (c.brief.zona?.cobertura || []).join(' · '), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre, foto: reparto(c).cierre, img: c.img });
      });
      return [sobre, secEquipo, servicios, proceso, trabajo, resenas, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_ASESOR,
    js: () => JS_ASESOR,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      const marca = marcaAsesor({ logoHTML: c.logoBarra, nombre: c.d.nombre });
      return retocarAsesor(html, { marca, navs: c.navs || [], wa: c.wa, cta: c.t.cta, tel: c.d.tel, email: ct.email, dir: direccionTexto(c.brief), redes: redes(ct) });
    },
  },
};
