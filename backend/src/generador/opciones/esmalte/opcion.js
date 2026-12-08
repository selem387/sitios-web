// Opción CB "Esmalte" (generador/opciones/esmalte/esmalte.js), hecha solo a partir de eraceramics.com.
import { PAR_CB, URL_FUENTES_CB, portadaEsmalte, sobreEsmalte, serviciosEsmalte, trabajoEsmalte, resenasEsmalte, procesoEsmalte, contactoEsmalte, retocarEsmalte, JS_ESMALTE, CSS_ESMALTE } from './esmalte.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene croma suficiente para el papel del naranja? Si no (gris o negro), el naranja del modelo. */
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

/** El color de la marca (o el naranja del modelo). */
export const marca = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#B5620F');

/** El color de los bloques: la marca oscurecida (mismo tono) hasta que el texto blanco se lea encima (4.5:1). */
export function bloque(base) {
  const hex = marca(base);
  if (contraBlanco(hex) >= 4.6) return hex;
  const [h, s, l0] = aHsl(hex);
  for (let l = l0; l > 0.05; l -= 0.01) { const x = deHsl(h, s, l); if (contraBlanco(x) >= 4.6) return x; }
  return '#3A2A1C';
}

const REPARTO = new WeakMap();
const igual = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

/** Se reparte una sola vez. La portada lleva dos fotos (la principal y otra si a la galería le quedan tres); cada
 *  producto del catálogo, la foto que lleva su nombre; la historia, dos (la de quien atiende primero). Lo demás, a la
 *  galería (la primera, ladeada). */
function reparto(c) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && x.url !== f0?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const tomadas = new Set();
  const libres = () => fotos.filter((x) => !tomadas.has(x));
  const o = { portada: [], lista: [], sobre: [] };
  // El catálogo primero: cada grupo con la foto de su nombre (o el de una de sus opciones).
  o.lista = c.grupos.map((g) => {
    const f = libres().find((x) => conNombre(x) && (igual(x.nombre, g.nombre) || g.opciones.some((op) => igual(x.nombre, op.nombre))));
    if (f) tomadas.add(f);
    return f || null;
  });
  const toma = () => { if (libres().length < 4) return null; const l = libres().filter((x) => !conNombre(x))[0] || null; if (l) tomadas.add(l); return l; };
  if (hero) o.portada.push(hero);
  const segunda = toma();
  if (segunda) o.portada.push(segunda);
  if (f0) o.sobre.push(f0);
  while (o.sobre.length < 2) { const l = toma(); if (!l) break; o.sobre.push(l); }
  o.galeria = [...libres().filter((x) => !conNombre(x)).slice(0, 1), ...libres().filter(conNombre), ...libres().filter((x) => !conNombre(x)).slice(1)];
  if (!o.portada.length && o.galeria.length) o.portada.push(o.galeria.shift());
  REPARTO.set(c, o);
  return o;
}

/** Quita el nombre del negocio si el texto empieza con él (ya va en negritas antes). */
const sinNombre = (texto, nombre) => String(texto || '').replace(new RegExp(`^${String(nombre).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s,:—-]*`, 'i'), '').trim();

export const opcion = {
  nombre: 'esmalte', letra: 'CB', indice: 71, titulo: 'Esmalte',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://eraceramics.com/',
  // La foto de la portada y al menos dos para la galería.
  requisitos: { fotosTotal: 3 },
  // Como el modelo: crema con tinta casi negra; la marca hace el papel del naranja (bloques, subrayados) y tiñe los
  // topos y salmones.
  paleta: ({ base }) => ({ bg: '#F9F7F0', fg: '#1E1E1C', primary: marca(base), muted: '#D3C0AE', banda: bloque(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_CB,
  urlFuentes: URL_FUENTES_CB,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaEsmalte({ nombre: c.d.nombre, titular: sinNombre(c.t.titular, c.d.nombre), subtitulo: c.t.subtitulo || '', fotos: reparto(c).portada, img: c.img, enPortada: c.enPortada }),
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const ct = c.brief.contacto || {};
      const texto = String(c.t.sobre || c.conf.historia_corta || '').replace(/\r/g, '').trim();
      const hc = String(c.conf.historia_corta || '').trim();
      const sobre = comoSeccion('sobre', () => sobreEsmalte({ etiqueta: c.T.sobre, texto, fotos: reparto(c).sobre, img: c.img, pie: hc && hc.length <= 60 && !texto.startsWith(hc) ? hc : c.d.nombre }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosEsmalte({ etiqueta: c.T.servicios, intro: c.t.servicios_intro || '', grupos: c.grupos, fotos: reparto(c).lista, img: c.img, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const etiqueta = [giroCorto(c.neg.giro_texto, 40), c.neg.ciudad ? `en ${c.neg.ciudad}` : ''].filter(Boolean).join(' ');
      const trabajo = comoSeccion('trabajo', () => trabajoEsmalte({ etiqueta, titulo: c.T.trabajo, texto: String(c.brief.oferta?.diferenciador || '').trim(), fotos: reparto(c).galeria, img: c.img, waFoto: c.waFoto }));
      const resenas = comoSeccion('resenas', () => resenasEsmalte({ etiqueta: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoEsmalte({ titulo: c.t.proceso || c.T.proceso || 'Cómo pedir', pasos }));
      const ig = String(ct.redes?.instagram || '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?].*$/, '').replace(/^@/, '');
      const contacto = comoSeccion('contacto', () => contactoEsmalte({ titulo: c.T.contacto, nombre: c.d.nombre, cuenta: ig ? `@${ig}` : c.d.nombre, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', tel: c.d.tel, wa: c.wa, email: ct.email, redes: redes(ct), cta: c.t.cta || 'Escríbenos' }));
      // Orden del modelo: la historia con las fotos, la lista (clientes, aquí el catálogo), el bloque del proceso
      // (galería), la cita (opiniones), los pasos y el cierre; preguntas, equipo y video antes del cierre.
      return [sobre, servicios, trabajo, resenas, proceso, secFaq, secEquipo, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_ESMALTE,
    js: () => JS_ESMALTE,
    final: (html, c) => retocarEsmalte(html, { navs: c.navs || [], nombre: c.d.nombre, logo: c.mat.logo ? c.logoBarra : '' }),
  },
};
