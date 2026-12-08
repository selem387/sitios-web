// Opción BV "Plano" (generador/opciones/plano/plano.js), hecha solo a partir de gavinmaddock.com.
import { PAR_BV, URL_FUENTES_BV, portadaPlano, presentacionPlano, trabajoPlano, serviciosPlano, sobrePlano, resenasPlano, procesoPlano, llamadoPlano, contactoPlano, marcaPlano, retocarPlano, primeraOracion, JS_PLANO, CSS_PLANO } from './plano.js';
import { comoSeccion } from '../../giros/index.js';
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

/** ¿El color tiene croma suficiente para el detalle de color? Si no (gris o negro), el arena del modelo. */
export function vivo(base) {
  const x = hsl(base);
  return !!x && x.c > 0.2 && x.s >= 0.15 && x.l >= 0.06 && x.l <= 0.85;
}

/** El detalle de color sobre el carbón: la marca aclarada en HSL con su mismo tono (se lee sobre el fondo oscuro). */
export function claro(base) {
  if (!vivo(base)) return '#D9C7A7';
  const x = hsl(base);
  return hex({ h: x.h, s: Math.min(0.6, Math.max(0.35, x.s)), l: 0.72 });
}

const REPARTO = new WeakMap();

/** Se reparte una sola vez. La portada lleva la principal; quiénes somos, la de quien atiende o una libre si a la fila de
 *  proyectos le quedan cuatro; el pie, una libre (la más apaisada) si le quedan cuatro. Lo demás, a los proyectos. */
function reparto(c) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && x.url !== f0?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const tomadas = new Set();
  const libres = () => fotos.filter((x) => !tomadas.has(x));
  const libre = (ancha) => { const l = libres().filter((x) => !conNombre(x)); return (ancha ? l.sort((a, b) => (b.ancho / b.alto || 0) - (a.ancho / a.alto || 0)) : l.sort((a, b) => (a.ancho / a.alto || 0) - (b.ancho / b.alto || 0)))[0] || null; };
  const o = { portada: hero, sobre: f0, pie: null };
  if (!o.sobre && libres().length >= 5) { o.sobre = libre(false); if (o.sobre) tomadas.add(o.sobre); }
  if (libres().length >= 5) { o.pie = libre(true); if (o.pie) tomadas.add(o.pie); }
  o.galeria = [...libres().filter(conNombre), ...libres().filter((x) => !conNombre(x))];
  if (!hero) o.portada = o.galeria.shift() || null;
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'plano', letra: 'BV', indice: 65, titulo: 'Plano',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.gavinmaddock.com/',
  // La foto de la portada y al menos tres para la fila de proyectos.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: gris carbón con letra blanca y gris; la marca, aclarada con su mismo tono, solo en los detalles
  // (palabras resaltadas, líneas y números).
  paleta: ({ base }) => ({ bg: '#2B2B2B', fg: '#FFFFFF', primary: claro(base), muted: '#232323', banda: claro(base) }),
  temaOscuro: true,
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BV,
  urlFuentes: URL_FUENTES_BV,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaPlano({ nombre: c.d.nombre, foto: reparto(c).portada, img: c.img, enPortada: c.enPortada }),
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const rp = () => reparto(c);
      const ct = c.brief.contacto || {};
      const texto = String(c.t.sobre || c.conf.historia_corta || '').replace(/\r/g, '').trim();
      // El h1 va en la presentación (la portada es solo la foto, como en el modelo).
      const presentacion = () => presentacionPlano({ titular: c.t.titular, subtitulo: c.t.subtitulo, wa: c.wa, cta: c.t.cta, otro: rp().galeria.length ? { href: '#trabajo', texto: c.T.trabajo } : null });
      const trabajo = comoSeccion('trabajo', () => trabajoPlano({ titulo: c.T.trabajo, fotos: rp().galeria, img: c.img, waFoto: c.waFoto, lugar: c.neg.ciudad || '' }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosPlano({ titulo: c.T.servicios, grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const sobre = comoSeccion('sobre', () => sobrePlano({ titulo: c.T.sobre, texto, foto: rp().sobre, img: c.img, firma: c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? ` · ${c.fund.rol}` : ''}` : '' }));
      const resenas = comoSeccion('resenas', () => resenasPlano({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoPlano({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const llamado = () => {
        const dif = primeraOracion(c.brief.oferta?.diferenciador || '');
        const hc = String(c.conf.historia_corta || '').trim();
        return llamadoPlano({ frase: dif || (hc.length <= 140 ? hc : '') || c.T.contacto, wa: c.wa, cta: c.t.cta });
      };
      const contacto = comoSeccion('contacto', () => contactoPlano({ titulo: c.T.contacto, nombre: c.d.nombre, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', tel: c.d.tel, wa: c.wa, email: ct.email, foto: rp().pie, img: c.img }));
      // Orden del modelo: la presentación centrada, la fila de proyectos, la invitación y el pie con el logotipo enorme;
      // servicios, quiénes somos, opiniones, proceso y preguntas entre la fila y la invitación.
      return [presentacion, trabajo, servicios, sobre, secEquipo, proceso, resenas, secFaq, secVideo, llamado, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_PLANO,
    js: () => JS_PLANO,
    final: (html, c) => retocarPlano(html, { marca: marcaPlano({ logoHTML: c.logoBarra, nombre: c.d.nombre }), navs: c.navs || [], wa: c.wa, cta: c.t.cta }),
  },
};
