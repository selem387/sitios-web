// Opción BY "Muro" (generador/opciones/muro/muro.js), hecha solo a partir de westofwest.com.
import { PAR_BY, URL_FUENTES_BY, portadaMuro, frase, trabajoMuro, serviciosMuro, sobreMuro, resenasMuro, procesoMuro, contactoMuro, retocarMuro, JS_MURO, CSS_MURO } from './muro.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene croma suficiente para la cajita del logotipo? Si no (gris o negro), el negro del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const v = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(...v), min = Math.min(...v), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return max - min > 0.2 && sat >= 0.15 && l >= 0.06 && l <= 0.85;
}

/** La marca (cajita del logotipo, superíndices y subrayados); la plantilla la oscurece para leerse sobre blanco. */
export const marca = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#111111');

const REPARTO = new WeakMap();

/** Se reparte una sola vez. La portada lleva la principal; las fotos grandes con liga, hasta tres libres si a las obras
 *  les quedan cuatro; el estudio, la de quien atiende o una libre vertical si les quedan cuatro. Lo demás, a las obras. */
function reparto(c) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && x.url !== f0?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const tomadas = new Set();
  const libres = () => fotos.filter((x) => !tomadas.has(x));
  const toma = (vertical) => { if (libres().length < 5) return null; const l = libres().filter((x) => !conNombre(x)).sort((a, b) => ((a.ancho / a.alto || 0) - (b.ancho / b.alto || 0)) * (vertical ? 1 : -1))[0] || null; if (l) tomadas.add(l); return l; };
  const o = { portada: hero, sobre: f0 || toma(true), tarjetas: [] };
  for (let k = 0; k < 3; k++) { const l = toma(false); if (l) o.tarjetas.push(l); }
  if (o.tarjetas.length === 1) { tomadas.delete(o.tarjetas[0]); o.tarjetas = []; }
  o.galeria = [...libres().filter(conNombre), ...libres().filter((x) => !conNombre(x))];
  if (!hero) o.portada = o.galeria.shift() || null;
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'muro', letra: 'BY', indice: 68, titulo: 'Muro',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.westofwest.com/',
  // La foto de la portada y al menos tres obras.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: blanco con gris carbón; la marca en la cajita del logotipo, los superíndices y los subrayados.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#333333', primary: marca(base), muted: '#F2F2F0', banda: marca(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BY,
  urlFuentes: URL_FUENTES_BY,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const rp = reparto(c);
      const destacado = rp.galeria.find((x) => x.tipo === 'foto_producto' && x.nombre)?.nombre || c.d.nombre;
      return portadaMuro({ foto: rp.portada, img: c.img, enPortada: c.enPortada, nombre: destacado, lugar: c.neg.ciudad || '', obras: rp.galeria.length ? c.T.trabajo : '' });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const rp = () => reparto(c);
      const ct = c.brief.contacto || {};
      const texto = String(c.t.sobre || c.conf.historia_corta || '').replace(/\r/g, '').trim();
      // La frase (el h1) y las fotos grandes con su liga, como en el modelo.
      const abre = () => {
        const destinos = [rp().galeria.length ? ['#trabajo', `Ver ${c.T.trabajo.toLowerCase()}`] : null, c.grupos.length ? ['#servicios', c.T.servicios] : null, texto ? ['#sobre', c.T.sobre] : null, ['#contacto', c.T.contacto]].filter(Boolean);
        const tarjetas = rp().tarjetas.map((f, k) => ({ foto: f, href: destinos[k][0], texto: destinos[k][1] }));
        return frase({ titular: c.t.titular, subtitulo: c.t.subtitulo, tarjetas, img: c.img });
      };
      const trabajo = comoSeccion('trabajo', () => trabajoMuro({ titulo: c.T.trabajo, fotos: rp().galeria, img: c.img, waFoto: c.waFoto, lugar: c.neg.ciudad || '' }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosMuro({ titulo: c.T.servicios, grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const sobre = comoSeccion('sobre', () => sobreMuro({ titulo: c.T.sobre, texto, foto: rp().sobre, img: c.img, firma: c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '' }));
      const resenas = comoSeccion('resenas', () => resenasMuro({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoMuro({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const contacto = comoSeccion('contacto', () => {
        const hc = String(c.conf.historia_corta || '').trim();
        const lema = hc && hc.length <= 60 ? hc.replace(/[.!]$/, '') : giroCorto(c.neg.giro_texto, 50) || c.d.nombre;
        return contactoMuro({ titulo: c.T.contacto, lema, nombre: c.d.nombre, ciudad: c.neg.ciudad || '', dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', tel: c.d.tel, wa: c.wa, email: ct.email, cta: c.t.cta });
      });
      // Orden del modelo: la frase con las fotos grandes, las obras, el estudio y el pie con la cinta; servicios,
      // opiniones, proceso y preguntas en el mismo lenguaje.
      return [abre, trabajo, servicios, sobre, secEquipo, proceso, resenas, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_MURO,
    js: () => JS_MURO,
    final: (html, c) => {
      const ig = redes(c.brief.contacto || {}).find(([n]) => n === 'Instagram');
      const derecha = ig ? { attrs: ` href="${ig[1]}" target="_blank" rel="noopener"`, texto: 'Instagram' } : { attrs: c.wa, texto: 'WhatsApp' };
      // Cantidades en superíndice del menú, como las del modelo ("Works⁹⁴"): las obras y los servicios que salieron.
      const cuentas = { trabajo: (html.match(/class="mr-tit">[^<]*<sup>(\d+)<\/sup><\/h2><div class="mr-obras/) || [])[1] || '', servicios: c.grupos.length || '' };
      return retocarMuro(html, { nombre: c.d.nombre, logoHTML: c.logoBarra, navs: c.navs || [], cuentas, derecha, wa: c.wa, cta: c.t.cta });
    },
  },
};
