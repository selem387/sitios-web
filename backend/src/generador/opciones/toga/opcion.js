// Opción BT "Toga" (generador/opciones/toga/toga.js), hecha solo a partir de herzog.law.
import { PAR_BT, URL_FUENTES_BT, portadaToga, visualToga, serviciosToga, procesoToga, sobreToga, trabajoToga, resenasToga, contactoToga, retocarToga, JS_TOGA, CSS_TOGA } from './toga.js';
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

/** ¿El color tiene croma suficiente para ser el color vivo de la página? Si no (gris o negro), el salmón del modelo. */
export function vivo(base) {
  const x = hsl(base);
  return !!x && x.c > 0.2 && x.s >= 0.15 && x.l >= 0.06 && x.l <= 0.85;
}

/** La tinta del texto: la marca (la plantilla la oscurece hasta que se lea sobre el fondo); si es gris, un salmón oscuro. */
export const tinta = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#B23A28');

/** El color vivo del modelo (el salmón): la marca aclarada en HSL con su mismo tono, para el nombre enorme, los títulos
 *  grandes y el fondo de quien atiende. */
export function claro(base) {
  const x = hsl(tinta(base));
  return hex({ h: x.h, s: Math.min(0.9, Math.max(0.72, x.s)), l: 0.63 });
}

const REPARTO = new WeakMap();

/** Se reparte una sola vez. La portada lleva la principal (la franja bajo la tarjeta); quien atiende, su foto y las del
 *  equipo; una franja a mitad de página, una libre (la más apaisada) si a la galería le quedan tres. Lo demás, a la
 *  galería. */
function reparto(c, { f0 }) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const eq = c.mat.equipo.filter((x) => x?.url && c.fueraDeGaleria(x) && !c.ub.trabajo.has(x.url) && x.url !== hero?.url && x.url !== f0?.url);
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && x.url !== f0?.url && !eq.some((y) => y.url === x.url) && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const o = { portada: hero, equipo: eq.slice(0, 5), franja: null };
  const libres = fotos.filter((x) => !conNombre(x)).sort((a, b) => (b.ancho / b.alto || 0) - (a.ancho / a.alto || 0));
  if (libres.length && fotos.length - 1 >= 3) o.franja = libres[0];
  const resto = fotos.filter((x) => x !== o.franja);
  o.galeria = [...resto.filter(conNombre), ...resto.filter((x) => !conNombre(x))];
  if (!hero) o.portada = o.galeria.shift() || null;
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'toga', letra: 'BT', indice: 63, titulo: 'Toga',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://herzog.law/',
  // La foto de la franja de portada y al menos dos para la galería.
  requisitos: { fotosTotal: 3 },
  // Como el modelo: gris azulado pálido con tarjetas blancas; la marca da la tinta del texto (oscurecida para leerse), el
  // color vivo (aclarada, en el lugar del salmón) y el vino de la píldora y la última fila (mezclada con negro).
  paleta: ({ base }) => ({ bg: '#D8E3E6', fg: '#2A1A18', primary: tinta(base), muted: '#D8E3E6', banda: claro(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BT,
  urlFuentes: URL_FUENTES_BT,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const rp = reparto(c, { f0 });
      return portadaToga({ titular: c.t.titular, subtitulo: c.t.subtitulo, nombre: c.d.nombre, ciudad: c.neg.ciudad || '', foto: rp.portada, img: c.img, enPortada: c.enPortada, wa: c.wa, cta: c.t.cta });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const rp = () => reparto(c, { f0 });
      const ct = c.brief.contacto || {};
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const tituloProceso = c.t.proceso || c.T.proceso || 'Cómo trabajamos';
      const conProceso = pasos.length >= 3;
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosToga({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios, proceso: conProceso ? { titulo: tituloProceso, pasos } : null });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      // Con servicios propios, el proceso va como la última fila (vino) de la lista; si no, en su propia tarjeta.
      const proceso = comoSeccion('proceso', () => (conProceso && !c.grupos.length ? procesoToga({ titulo: tituloProceso, pasos }) : ''));
      const texto = String(c.t.sobre || c.conf.historia_corta || '').replace(/\r/g, '').trim();
      const sobre = comoSeccion('sobre', () => sobreToga({ titulo: c.T.sobre, texto, fund: c.fund, fotoFund: f0, equipo: rp().equipo, img: c.img, wa: c.wa }));
      const franja = () => visualToga({ foto: rp().franja, img: c.img });
      const trabajo = comoSeccion('trabajo', () => trabajoToga({ titulo: c.T.trabajo, fotos: rp().galeria, img: c.img, waFoto: c.waFoto }));
      const resenas = comoSeccion('resenas', () => resenasToga({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const contacto = comoSeccion('contacto', () => contactoToga({ titulo: c.T.contacto, nombre: c.d.nombre, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', tel: c.d.tel, wa: c.wa, email: ct.email, cta: c.t.cta, zona: (c.brief.zona?.cobertura || []).join(' · ') }));
      // Orden del modelo: servicios (con el proceso como fila vino), quién atiende sobre el color vivo, la franja de foto
      // y el pie pálido; galería, opiniones y preguntas, en tarjetas, entre la franja y el pie.
      return [servicios, proceso, sobre, secEquipo, franja, trabajo, resenas, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_TOGA,
    js: () => JS_TOGA,
    final: (html, c) => retocarToga(html, { navs: c.navs || [], wa: c.wa, cta: c.t.cta, logoHTML: c.logoBarra }),
  },
};
