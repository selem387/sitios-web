// Opción BX "Paraje" (generador/opciones/paraje/paraje.js), hecha solo a partir de faulknerarchitects.com.
import { PAR_BX, URL_FUENTES_BX, portadaParaje, trabajoParaje, serviciosParaje, sobreParaje, resenasParaje, procesoParaje, contactoParaje, retocarParaje, JS_PARAJE, CSS_PARAJE } from './paraje.js';
import { comoSeccion } from '../../giros/index.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene croma suficiente para teñir la tinta? Si no (gris o negro), el gris cálido del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const v = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(...v), min = Math.min(...v), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return max - min > 0.2 && sat >= 0.15 && l >= 0.06 && l <= 0.85;
}

/** La marca, que tiñe el gris cálido de toda la letra (la plantilla la oscurece para leerse sobre blanco). */
export const tinte = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#7A726A');

const REPARTO = new WeakMap();

/** Se reparte una sola vez. La portada lleva la principal; quiénes somos, la de quien atiende o una libre vertical; el
 *  contacto, una libre apaisada; cada una solo si a los proyectos les quedan cuatro. Lo demás, a los proyectos. */
function reparto(c) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && x.url !== f0?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const tomadas = new Set();
  const libres = () => fotos.filter((x) => !tomadas.has(x));
  const toma = (ancha) => { if (libres().length < 5) return null; const l = libres().filter((x) => !conNombre(x)).sort((a, b) => ((a.ancho / a.alto || 0) - (b.ancho / b.alto || 0)) * (ancha ? -1 : 1))[0] || null; if (l) tomadas.add(l); return l; };
  const o = { portada: hero, sobre: f0 || toma(false), contacto: toma(true) };
  o.galeria = [...libres().filter(conNombre), ...libres().filter((x) => !conNombre(x))];
  if (!hero) o.portada = o.galeria.shift() || null;
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'paraje', letra: 'BX', indice: 67, titulo: 'Paraje',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.faulknerarchitects.com/',
  // La foto de la portada y al menos tres proyectos.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: blanco con una sola tinta gris cálido, teñida con la marca.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#2B2724', primary: tinte(base), muted: '#F4F1ED', banda: tinte(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BX,
  urlFuentes: URL_FUENTES_BX,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaParaje({ nombre: c.d.nombre, foto: reparto(c).portada, img: c.img, enPortada: c.enPortada }),
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const rp = () => reparto(c);
      const ct = c.brief.contacto || {};
      const texto = String(c.t.sobre || c.conf.historia_corta || '').replace(/\r/g, '').trim();
      // La frase centrada (el h1) abre la sección de proyectos, como en el modelo.
      const trabajo = comoSeccion('trabajo', () => trabajoParaje({ titular: c.t.titular, titulo: c.T.trabajo, fotos: rp().galeria, img: c.img, waFoto: c.waFoto, wa: c.wa, cta: c.t.cta }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosParaje({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const sobre = comoSeccion('sobre', () => sobreParaje({ titulo: c.T.sobre, texto, foto: rp().sobre, img: c.img, firma: c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? ` · ${c.fund.rol}` : ''}` : '' }));
      const resenas = comoSeccion('resenas', () => resenasParaje({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoParaje({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const contacto = comoSeccion('contacto', () => contactoParaje({ titulo: c.T.contacto, nombre: c.d.nombre, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', tel: c.d.tel, wa: c.wa, email: ct.email, cta: c.t.cta, foto: rp().contacto, img: c.img }));
      // Orden del modelo: la frase con los proyectos y el pie; lo demás, en el mismo lenguaje, entre ambos.
      return [trabajo, servicios, sobre, secEquipo, proceso, resenas, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_PARAJE,
    js: () => JS_PARAJE,
    final: (html, c) => retocarParaje(html, { nombre: c.d.nombre, logoHTML: c.logoBarra, navs: c.navs || [], wa: c.wa, cta: c.t.cta }),
  },
};
