// Opción BU "Rizo" (generador/opciones/rizo/rizo.js), hecha solo a partir de salonpaisley.com.
import { PAR_BU, URL_FUENTES_BU, portadaRizo, sobreRizo, cuadrosRizo, cartaRizo, trabajoRizo, resenasRizo, procesoRizo, contactoRizo, retocarRizo, JS_RIZO, CSS_RIZO } from './rizo.js';
import { comoSeccion } from '../../giros/index.js';
import { redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

const hsl = (hex) => {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return { h: 0, s: 0, l, c: 0 };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return { h, s, l, c: d };
};
const hex = ({ h, s, l }) => {
  const f = (n) => { const k = (n + h / 30) % 12; const a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
};

/** ¿El color tiene croma suficiente para hacer el papel del dorado? Si no (gris o negro), el dorado del modelo. */
export function vivo(base) {
  const x = hsl(base);
  return !!x && x.c > 0.2 && x.s >= 0.15 && x.l >= 0.06 && x.l <= 0.85;
}

/** La tinta (letra de los precios, menú y botones): la marca; si es gris, un bronce. La plantilla la oscurece si hace falta. */
export const tinta = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#8A6A2E');

/** El "dorado" del modelo hecho con la marca: su mismo tono en HSL, saturación media y luz media (títulos, sello y pie). */
export function oro(base) {
  if (!vivo(base)) return '#B4914D';
  const x = hsl(base);
  return hex({ h: x.h, s: Math.min(0.42, Math.max(0.3, x.s)), l: 0.46 });
}

const REPARTO = new WeakMap();

/** Se reparte una sola vez. La portada lleva la principal; cada cuadro de servicio, la foto con su nombre (o una libre)
 *  y el de la cita otra, si alcanzan para todos y a la galería le quedan tres. Lo demás, a la galería. */
function reparto(c) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
  const fotos = [...c.fotosT, ...c.extraSl, ...(f0 ? [f0] : [])].filter((x) => x?.url && x.url !== hero?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const llano = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const tomadas = new Set();
  const libres = () => fotos.filter((x) => !tomadas.has(x));
  const o = { portada: hero, cuadros: [], cita: null };
  const gs = c.grupos.slice(0, 8);
  if (gs.length && libres().length >= gs.length + 1 + 3) {
    for (const g of gs) {
      const n = llano(g.nombre);
      const f = libres().find((x) => conNombre(x) && (llano(x.nombre).includes(n) || n.includes(llano(x.nombre)))) || libres().find((x) => !conNombre(x)) || libres()[0];
      tomadas.add(f); o.cuadros.push(f);
    }
    o.cita = libres().find((x) => !conNombre(x)) || libres()[0];
    tomadas.add(o.cita);
  }
  o.galeria = [...libres().filter(conNombre), ...libres().filter((x) => !conNombre(x))];
  if (!hero) o.portada = o.galeria.shift() || null;
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'rizo', letra: 'BU', indice: 64, titulo: 'Rizo',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://salonpaisley.com/',
  // La foto de la portada y al menos dos para la galería.
  requisitos: { fotosTotal: 3 },
  // Como el modelo: blanco hueso con un solo color; la marca hace el papel del dorado (títulos, sello, cuadros y pie) con
  // su mismo tono a media luz, y la tinta de la marca en precios, menú y botones.
  paleta: ({ base }) => ({ bg: '#FAF8F4', fg: '#1B1B1B', primary: tinta(base), muted: '#FFFFFF', banda: oro(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BU,
  urlFuentes: URL_FUENTES_BU,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaRizo({ nombre: c.d.nombre, foto: reparto(c).portada, img: c.img, enPortada: c.enPortada }),
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const rp = () => reparto(c);
      const ct = c.brief.contacto || {};
      const texto = String(c.t.sobre || c.conf.historia_corta || '').replace(/\r/g, '').trim();
      const hc = String(c.conf.historia_corta || '').trim();
      // El h1 (el titular) va en la presentación, como el del modelo: la portada solo lleva el logotipo.
      const sobre = comoSeccion('sobre', () => sobreRizo({ nombre: c.d.nombre, titular: c.t.titular, subtitulo: c.t.subtitulo, titulo: hc && hc.length <= 80 && !texto.startsWith(hc) ? hc : c.T.sobre, texto }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = `<section class="rz-sv" id="servicios">${cuadrosRizo({ grupos: c.grupos, fotos: rp().cuadros, ctaFoto: rp().cita, img: c.img, waFoto: c.waFoto, wa: c.wa, cta: c.t.cta })}${cartaRizo({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, precios: c.mostrarPrecios })}</section>`;
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const trabajo = comoSeccion('trabajo', () => trabajoRizo({ titulo: c.T.trabajo, fotos: rp().galeria, img: c.img, waFoto: c.waFoto }));
      const resenas = comoSeccion('resenas', () => resenasRizo({ nombre: c.d.nombre, titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoRizo({ titulo: c.t.proceso || c.T.proceso || 'Cómo reservar', pasos }));
      const contacto = comoSeccion('contacto', () => contactoRizo({ titulo: c.T.contacto, nombre: c.d.nombre, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', tel: c.d.tel, wa: c.wa, email: ct.email, cta: c.t.cta, redes: redes(ct) }));
      // Orden del modelo: el sello con los textos, los cuadros (servicios, con la carta debajo) y el pie dorado; galería,
      // opiniones, proceso, preguntas, equipo y video, en el mismo lenguaje, entre los cuadros y el pie.
      return [sobre, servicios, trabajo, resenas, proceso, secFaq, secEquipo, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_RIZO,
    js: () => JS_RIZO,
    final: (html, c) => retocarRizo(html, { nombre: c.d.nombre, logoHTML: c.logoBarra, navs: c.navs || [], wa: c.wa, cta: c.t.cta }),
  },
};
