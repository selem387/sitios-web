// Opción BL "Silueta" (generador/opciones/silueta/silueta.js), hecha solo a partir de bloomdentalgroup.com.
import { PAR_BL, URL_FUENTES_BL, portadaSilueta, introSilueta, resenasSilueta, bandaSilueta, serviciosSilueta, procesoSilueta, trabajoSilueta, contactoSilueta, marcaSilueta, retocarSilueta, JS_SILUETA, CSS_SILUETA } from './silueta.js';
import { comoSeccion } from '../../giros/index.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el azul del modelo? Si no (gris o negro), el azul del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.15 && l >= 0.1 && l <= 0.85;
}

/** Tono y saturación de un color #RRGGBB. */
function hsl(hex) {
  const h = String(hex).replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = d / (1 - Math.abs(2 * l - 1));
  const t = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [t * 60, s, l];
}

/** Color #RRGGBB a partir de tono, saturación y luz. */
function deHsl(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** El azul de botones, íconos y títulos: la marca (llega oscurecida con contraste para letra blanca) o el del modelo. */
export const azul = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#1B66C4');
/** El cielo de la ilustración: el tono de la marca casi blanco (como el #DDEEFB del modelo). */
export function cielo(base) {
  if (!vivo(base)) return '#DDEEFB';
  const [h, s] = hsl(base);
  return deHsl(h, Math.min(Math.max(s, 0.55), 0.8), 0.92);
}

const REPARTO = new WeakMap();

/** Se reparte una sola vez: la primera foto a todo lo ancho es la principal; la segunda, quien atiende (o una libre);
 *  la tercera solo si a la galería le quedan al menos tres. El resto, a la galería, con las que traen nombre primero. */
function reparto(c, f0) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = fotos.filter((x) => !conNombre(x));
  const o = { b1: c.heroFoto?.url ? c.heroFoto : null, b2: f0 || null, b3: null };
  const usadas = new Set();
  if (!o.b2 && libres.length >= 4) { o.b2 = libres[0]; usadas.add(libres[0]); }
  if (fotos.length - usadas.size >= 4) { const x = libres.find((y) => !usadas.has(y)); if (x) { o.b3 = x; usadas.add(x); } }
  o.galeria = [...fotos.filter((x) => !usadas.has(x) && conNombre(x)), ...fotos.filter((x) => !usadas.has(x) && !conNombre(x))];
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'silueta', letra: 'BL', indice: 55, titulo: 'Silueta',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://bloomdentalgroup.com/',
  // La portada es una ilustración: la foto principal va en la primera franja a todo lo ancho; con dos más ya se ve.
  requisitos: { fotosTotal: 3 },
  // Como el modelo: blanco, gris en el texto y el azul (aquí, el color de la marca) en botones, íconos y títulos; el
  // cielo de la ilustración toma el tono de la marca casi blanco. Si la marca es gris o negra, el azul del modelo.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#333333', primary: azul(base), muted: '#F6F6F6', banda: cielo(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BL,
  urlFuentes: URL_FUENTES_BL,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaSilueta({ titular: c.t.titular, marcaCaja: marcaSilueta({ logoHTML: c.logoBarra, nombre: c.d.nombre, caja: true }), wa: c.wa, cta: c.t.cta }),
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const rp = () => reparto(c, f0 && !c.usadas.has(f0.url) ? f0 : null);
      const ct = c.brief.contacto || {};
      const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
      const intro = comoSeccion('sobre', () => introSilueta({ titulo: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta || c.t.subtitulo || '', lista: c.grupos.slice(0, 6).map((g) => g.nombre) }));
      const resenas = comoSeccion('resenas', () => resenasSilueta({ titulo: c.T.resenas, testimonios: tes.slice(0, 6), capturas: c.mat.resenas, img: c.img }));
      const banda1 = () => bandaSilueta({ foto: rp().b1, img: c.img });
      const banda2 = () => bandaSilueta({ foto: rp().b2, img: c.img, pie: rp().b2 === f0 ? firma : '' });
      const banda3 = () => bandaSilueta({ foto: rp().b3, img: c.img });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosSilueta({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoSilueta({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const trabajo = comoSeccion('trabajo', () => trabajoSilueta({ titulo: c.T.trabajo, fotos: rp().galeria, img: c.img, waFoto: c.waFoto }));
      const contacto = comoSeccion('contacto', () => contactoSilueta({ titulo: c.T.contacto, horario: typeof ct.horarios === 'string' ? ct.horarios : '', dir: direccionTexto(c.brief), email: ct.email, tel: c.d.tel, wa: c.wa, zona: (c.brief.zona?.cobertura || []).length ? `Atendemos ${(c.brief.zona.cobertura).join(', ')}.` : '', cta: c.t.cta, nombre: c.d.nombre }));
      // Orden del modelo: texto con especialidades, opiniones, franja de foto, ventajas, otra franja; luego proceso,
      // galería, equipo, preguntas y video, la última franja y el pie oscuro de tres columnas.
      return [intro, resenas, banda1, servicios, banda2, proceso, trabajo, secEquipo, secFaq, secVideo, banda3, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_SILUETA,
    js: () => JS_SILUETA,
    final: (html, c) => {
      const marca = marcaSilueta({ logoHTML: c.logoBarra, nombre: c.d.nombre });
      return retocarSilueta(html, { marca, navs: c.navs || [], wa: c.wa, cta: c.t.cta });
    },
  },
};
