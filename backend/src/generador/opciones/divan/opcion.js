// Opción BN "Diván" (generador/opciones/divan/divan.js), hecha solo a partir de nicholassamstag.com.
import { PAR_BN, URL_FUENTES_BN, portadaDivan, sobreDivan, serviciosDivan, resenasDivan, trabajoDivan, procesoDivan, llamadoDivan, contactoDivan, marcaDivan, retocarDivan, JS_DIVAN, CSS_DIVAN } from './divan.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para la tarjeta de opinión? Si no (gris o negro), el vino del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.15 && l >= 0.1 && l <= 0.85;
}

/** El color de la tarjeta de opinión: la marca (llega con contraste para letra blanca) o el rojo vino del modelo. */
export const vino = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#8A0D0D');

const REPARTO = new WeakMap();

/** Se reparte una sola vez. Como en el modelo, la portada lleva a quien atiende si hay su foto (y la principal pasa a la
 *  panorámica); si no, la principal va en la portada y la panorámica toma una libre si a la galería le quedan dos. */
function reparto(c, f0) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = fotos.filter((x) => !conNombre(x));
  const o = { portada: f0 || hero, pano: f0 ? hero : null };
  if (!o.pano && libres.length && fotos.length - 1 >= 2) o.pano = libres[0];
  o.galeria = [...fotos.filter((x) => x !== o.pano && conNombre(x)), ...fotos.filter((x) => x !== o.pano && !conNombre(x))];
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'divan', letra: 'BN', indice: 57, titulo: 'Diván',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.nicholassamstag.com/',
  // La foto de la portada, la panorámica y al menos una más.
  requisitos: { fotosTotal: 3 },
  // Como el modelo: blanco, negro y gris piedra; el color de la marca solo en la tarjeta de opinión (el rojo vino del
  // modelo). Si la marca es gris o negra, el vino del modelo.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#0A0A0A', primary: vino(base), muted: '#EDEDE8', banda: vino(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BN,
  urlFuentes: URL_FUENTES_BN,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const rp = reparto(c, f0);
      const etiqueta = [giroCorto(c.neg.giro_texto, 34), c.neg.ciudad ? `en ${c.neg.ciudad}` : ''].filter(Boolean).join(' ');
      const pildora = rp.galeria.length ? { href: '#trabajo', texto: c.T.trabajo } : c.neg.ciudad ? { href: '#contacto', texto: c.neg.ciudad } : null;
      return portadaDivan({ etiqueta, titular: c.t.titular, subtitulo: c.t.subtitulo, foto: rp.portada, img: c.img, enPortada: c.enPortada, wa: c.wa, cta: c.t.cta, pildora });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const rp = () => reparto(c, f0);
      const ct = c.brief.contacto || {};
      const sobre = comoSeccion('sobre', () => {
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
        return sobreDivan({ titulo: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta || '', foto: rp().pano, img: c.img, firma });
      });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosDivan({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const resenas = comoSeccion('resenas', () => resenasDivan({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img, ciudad: c.neg.subtipo === 'belleza' ? '' : c.neg.ciudad || '' })); // de dónde es una clienta de un salón no lo dice nadie
      const trabajo = comoSeccion('trabajo', () => trabajoDivan({ titulo: c.T.trabajo, fotos: rp().galeria, img: c.img, waFoto: c.waFoto }));
      const llamado = () => llamadoDivan({ texto: c.neg.subtipo === 'belleza' ? 'Agenda tu cita por WhatsApp' : c.T.contacto, wa: c.wa, cta: c.t.cta, otro: ct.email ? { href: `mailto:${ct.email}`, texto: 'Envía un correo' } : null });
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoDivan({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const contacto = comoSeccion('contacto', () => {
        const navs = [['inicio', 'Inicio'], ['sobre', c.T.sobre], ['servicios', c.T.servicios], ['trabajo', c.T.trabajo]].filter(([id]) => id === 'inicio' || (id === 'servicios' ? c.grupos.length : id === 'trabajo' ? rp().galeria.length : (c.t.sobre || c.conf.historia_corta)));
        return contactoDivan({ titulo: c.T.contacto, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', tel: c.d.tel, wa: c.wa, email: ct.email, navs, cta: c.t.cta, nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 60) });
      });
      // Orden del modelo: la frase y la panorámica, servicios en tarjetas, la opinión grande, las fotos con etiqueta, la
      // invitación negra, preguntas, el proceso (donde el modelo pone sus artículos), equipo, video y el pie negro.
      return [sobre, servicios, resenas, trabajo, llamado, secFaq, proceso, secEquipo, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_DIVAN,
    js: () => JS_DIVAN,
    final: (html, c) => {
      const marca = marcaDivan({ logoHTML: c.logoBarra, nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 40) });
      return retocarDivan(html, { marca, navs: c.navs || [], wa: c.wa, cta: c.t.cta });
    },
  },
};
