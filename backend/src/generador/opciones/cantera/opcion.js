// Opción AV "Cantera" (generador/opciones/cantera/cantera.js), hecha solo a partir de www.barrbuild.co.uk.
import { PAR_AV, URL_FUENTES_AV, portadaCantera, serviciosCantera, procesoCantera, trabajoCantera, resenasCantera, contactoCantera, marcaCantera, retocarCantera, JS_CANTERA, CSS_CANTERA } from './cantera.js';
import { comoSeccion } from '../../giros/index.js';
import { tono } from '../../kit/color.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para teñir la banda durazno? Si no (gris o negro), el durazno del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.25 && l >= 0.12 && l <= 0.8;
}

/** La banda: el tono de la marca llevado a la luz y la saturación del durazno del modelo (#E3CDBD), para letra negra encima. */
export const durazno = (base) => (vivo(base) ? tono(base, 0.83, 0.2, 0.3) : '#E3CDBD');

const REPARTO = new WeakMap();

export const opcion = {
  nombre: 'cantera', letra: 'AV', indice: 40, titulo: 'Cantera',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.barrbuild.co.uk/',
  // La foto de la portada, la alta de servicios y las de trabajos.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: papel crema, beige, tinta negra y pie gris carbón; el color de la marca solo tiñe la banda durazno
  // de las reseñas (muy claro, con letra negra). Si la marca es gris o negra, el durazno del modelo.
  paleta: ({ base }) => ({ bg: '#F6F3EF', fg: '#111111', primary: '#303030', muted: '#EDE5DF', banda: durazno(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AV,
  urlFuentes: URL_FUENTES_AV,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const cobertura = (c.brief.zona?.cobertura || []).filter(Boolean);
      const etiqueta = cobertura.length ? cobertura.slice(0, 3).join(', ') : [c.neg.ciudad, giroCorto(c.neg.giro_texto, 50)].filter(Boolean).join(' · ');
      return portadaCantera({ nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 40), etiqueta, titular: c.t.titular, subtitulo: c.t.subtitulo, foto: c.heroFoto, img: c.img, enPortada: c.enPortada });
    },
    secciones: (c, s) => {
      const { secServicios, secSobre, secEquipo, secFaq, secVideo } = s;
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const r = () => {
        if (REPARTO.has(c)) return REPARTO.get(c);
        // Se reparte una sola vez: la foto alta de servicios, la de "quiénes somos" (si no hay del fundador), las dos del
        // mensaje, la de las reseñas y el resto a trabajos (que conserva al menos tres).
        const hero = c.heroFoto?.url;
        const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
        const libres = [...fotos.filter((x) => !conNombre(x)), ...fotos.filter(conNombre)];
        const usadas = new Set();
        const tomar = () => { const x = libres.find((y) => !usadas.has(y)); if (x) usadas.add(x); return x || null; };
        const quedan = () => fotos.length - usadas.size;
        const o = { sv: null, sobre: null, msg: [], res: null, mos: [] };
        if (c.grupos.length && quedan() >= 2) o.sv = tomar();
        const sinFund = !c.mat.fundador && !c.mat.equipo.some((x) => x.tipo === 'foto_fundador');
        if (sinFund && quedan() >= 5) o.sobre = tomar();
        if (pasos.length >= 3) { if (quedan() >= 6) o.msg = [tomar(), tomar()]; else if (quedan() >= 5) o.msg = [tomar()]; }
        if (tes.length && quedan() >= 5) o.res = tomar();
        o.mos = [...fotos.filter((x) => !usadas.has(x) && conNombre(x)), ...fotos.filter((x) => !usadas.has(x) && !conNombre(x))];
        REPARTO.set(c, o);
        return o;
      };
      const ciudad = c.neg.ciudad || '';
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosCantera({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos.slice(0, 14), foto: r().sv, img: c.img, waFoto: c.waFoto, wa: c.wa, cta: c.t.cta, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const sobre = comoSeccion('sobre', () => {
        const h = secSobre();
        const f = r().sobre;
        if (!h || !f || !/s-in sin-foto/.test(h)) return h;
        return h.replace('s-in sin-foto">', () => `s-in"><figure class="retrato">${c.img(f)}</figure>`);
      });
      const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
      const proceso = comoSeccion('proceso', () => procesoCantera({ etiqueta: ciudad ? `Cómo trabajamos en ${ciudad}` : 'Cómo trabajamos', titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos, firma, fotos: r().msg, img: c.img }));
      const trabajo = comoSeccion('trabajo', () => trabajoCantera({ etiqueta: giroCorto(c.neg.giro_texto, 60) || 'Proyectos', titulo: c.T.trabajo, texto: '', fotos: r().mos, img: c.img, waFoto: c.waFoto }));
      const resenas = comoSeccion('resenas', () => resenasCantera({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, foto: r().res, img: c.img, wa: c.wa, cta: c.t.cta }));
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        return contactoCantera({ titulo: c.T.contacto, texto: '', wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), zona: (c.brief.zona?.cobertura || []).join(' · '), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre });
      });
      return [servicios, sobre, secEquipo, proceso, trabajo, resenas, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_CANTERA,
    js: () => JS_CANTERA,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      return retocarCantera(html, { marca: marcaCantera({ logoHTML: c.logoBarra, nombre: c.d.nombre }), nombre: c.d.nombre, navs: c.navs || [], wa: c.wa, tel: c.d.tel, cta: c.t.cta, email: ct.email, redes: redes(ct), dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '' });
    },
  },
};
