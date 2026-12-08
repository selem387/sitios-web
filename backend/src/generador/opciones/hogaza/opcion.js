// Opción CC "Hogaza" (generador/opciones/hogaza/hogaza.js), hecha solo a partir de goodhonest.nz.
import { PAR_CC, URL_FUENTES_CC, logoTexto, portadaHogaza, serviciosHogaza, sobreHogaza, trabajoHogaza, resenasHogaza, procesoHogaza, contactoHogaza, retocarHogaza, JS_HOGAZA, CSS_HOGAZA } from './hogaza.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene croma suficiente para el papel del azul? Si no (gris o negro), el azul del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const v = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(...v), min = Math.min(...v), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return max - min > 0.2 && sat >= 0.15 && l >= 0.06 && l <= 0.85;
}

const lum = (hex) => {
  const v = [0, 2, 4].map((k) => parseInt(hex.slice(1 + k, 3 + k), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const contraBlanco = (hex) => 1.05 / (lum(hex) + 0.05);
function aHsl(hex) {
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(hex.slice(1 + k, 3 + k), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function deHsl(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** El color de la marca (o el azul del modelo). */
export const marca = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#234093');

/** El color de las bandas: la marca oscurecida (mismo tono) hasta que el texto blanco se lea encima (4.5:1). */
export function bloque(base) {
  const hex = marca(base);
  if (contraBlanco(hex) >= 4.6) return hex;
  const [h, s, l0] = aHsl(hex);
  for (let l = l0; l > 0.05; l -= 0.01) { const x = deHsl(h, s, l); if (contraBlanco(x) >= 4.6) return x; }
  return '#1F2A44';
}

/** Teléfono legible: +52 222 318 4410 (o +52 33 1234 5678 en Guadalajara, CDMX y Monterrey). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return /^(33|55|81)/.test(x) ? `+52 ${x.slice(0, 2)} ${x.slice(2, 6)} ${x.slice(6)}` : `+52 ${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

const REPARTO = new WeakMap();
const igual = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

/** Se reparte una sola vez. Cada producto, la foto con su nombre; la portada, la principal; luego (cada una solo si a
 *  la galería le quedan tres) la primera franja, la foto de cada categoría y la segunda franja. Lo demás, a la galería. */
function reparto(c, { conSobre }) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const tomadas = new Set();
  const libres = () => fotos.filter((x) => !tomadas.has(x));
  const grupos = c.grupos.map((g) => {
    const productos = g.opciones.map((o) => ({ nombre: o.nombre || g.nombre, precio: o.precio, detalle: o.detalle, destacado: o.destacado }));
    for (const p of productos) {
      const f = libres().find((x) => conNombre(x) && (igual(x.nombre, p.nombre) || (productos.length === 1 && igual(x.nombre, g.nombre))));
      if (f) { tomadas.add(f); p.foto = f; }
    }
    return { nombre: g.nombre, productos, portada: null };
  });
  const toma = () => { if (libres().length < 4) return null; const l = libres().filter((x) => !conNombre(x))[0] || null; if (l) tomadas.add(l); return l; };
  const o = { portada: hero, grupos };
  o.franja1 = toma();
  if (grupos.length > 1) for (const g of grupos) g.portada = toma();
  o.franja2 = conSobre ? toma() : null;
  o.galeria = [...libres().filter(conNombre), ...libres().filter((x) => !conNombre(x))];
  if (!hero) o.portada = o.galeria.shift() || null;
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'hogaza', letra: 'CC', indice: 72, titulo: 'Hogaza',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://goodhonest.nz/',
  // La foto de la portada y al menos dos para la galería.
  requisitos: { fotosTotal: 3 },
  // Como el modelo: gris azulado con el texto del color de la marca (el azul) y bandas de la marca con texto blanco.
  paleta: ({ base }) => ({ bg: '#DCE4E9', fg: '#1F2A44', primary: marca(base), muted: '#C4A484', banda: bloque(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_CC,
  urlFuentes: URL_FUENTES_CC,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const sobre = String(c.t.sobre || c.conf.historia_corta || '').trim();
      const rp = reparto(c, { conSobre: !!sobre });
      return portadaHogaza({ titular: c.t.titular, textos: [c.t.subtitulo, c.t.info].map((x) => (typeof x === 'string' ? x : '')), foto: rp.portada, franja1: rp.franja1, img: c.img, enPortada: c.enPortada, boton: c.grupos.length ? { href: '#servicios', texto: `Ver ${c.T.servicios.toLowerCase()}` } : null });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const ct = c.brief.contacto || {};
      const texto = String(c.t.sobre || c.conf.historia_corta || '').replace(/\r/g, '').trim();
      const rp = () => reparto(c, { conSobre: !!texto });
      const cta = c.t.cta || 'Escríbenos';
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosHogaza({ titulo: c.T.servicios, intro: c.t.servicios_intro || '', grupos: rp().grupos, img: c.img, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const sobre = comoSeccion('sobre', () => sobreHogaza({ titulo: c.T.sobre, texto, wa: c.wa, cta, franja2: rp().franja2, img: c.img }));
      const trabajo = comoSeccion('trabajo', () => trabajoHogaza({ titulo: c.T.trabajo, texto: String(c.brief.oferta?.diferenciador || '').trim(), fotos: rp().galeria, img: c.img, waFoto: c.waFoto }));
      const resenas = comoSeccion('resenas', () => resenasHogaza({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoHogaza({ titulo: c.t.proceso || c.T.proceso || 'Cómo pedir', pasos }));
      const logo = c.mat.logo ? c.logoBarra : logoTexto(c.d.nombre, giroCorto(c.neg.giro_texto, 30));
      const contacto = comoSeccion('contacto', () => contactoHogaza({ titulo: c.T.contacto, logo, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', tel: c.d.tel, telTxt: telefono(c.d.tel), wa: c.wa, email: ct.email, redes: redes(ct), cta }));
      // Orden del modelo: el catálogo (categorías y productos), la banda centrada con la franja (historia), la galería;
      // opiniones, pasos, preguntas, equipo y video antes del pie azul.
      return [servicios, sobre, trabajo, resenas, proceso, secFaq, secEquipo, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_HOGAZA,
    js: () => JS_HOGAZA,
    final: (html, c) => retocarHogaza(html, { navs: c.navs || [], logo: c.mat.logo ? c.logoBarra : logoTexto(c.d.nombre, giroCorto(c.neg.giro_texto, 30)), wa: c.wa, cta: c.t.cta || 'Escríbenos' }),
  },
};
