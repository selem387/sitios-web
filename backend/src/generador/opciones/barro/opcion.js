// Opción BP "Barro" (generador/opciones/barro/barro.js), hecha solo a partir de haciendamexicantiles.com.
import { PAR_BP, URL_FUENTES_BP, portadaBarro, dichoBarro, serviciosBarro, sobreBarro, trabajoBarro, resenasBarro, procesoBarro, contactoBarro, marcaBarro, retocarBarro, partirSobre, JS_BARRO, CSS_BARRO } from './barro.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del azul marino? Si no (gris o negro), el del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const v = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(...v), min = Math.min(...v), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return max - min > 0.2 && sat >= 0.15 && l >= 0.08 && l <= 0.8;
}

/** Mezcla dos colores #RRGGBB: k es cuánto del primero queda. */
export function mezcla(a, b, k) {
  const h = (x) => String(x).replace('#', '');
  const [x, y] = [h(a), h(b)];
  return `#${[0, 2, 4].map((i) => Math.round(parseInt(x.slice(i, i + 2), 16) * k + parseInt(y.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** El azul marino del modelo (botón principal y renglón del titular): la marca, o el del modelo si es gris o negra. */
export const marino = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#002E5D');
/** El segundo botón (el verde petróleo del modelo): la marca muy oscurecida. */
export const oscuro = (base) => mezcla(marino(base), '#0C1A1A', 0.5);

const REPARTO = new WeakMap();

/** Se reparte una sola vez: la portada lleva la principal y, si a la galería le quedan tres, la que asoma y la del círculo;
 *  "quiénes somos" lleva el logotipo, o la foto de quien atiende, o una libre si a la galería le quedan tres. */
function reparto(c, { conLogo, f0 }) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && x.url !== f0?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = fotos.filter((x) => !conNombre(x));
  const o = { portada: hero ? [hero] : [], sobre: null };
  const fuera = new Set();
  if (hero && libres.length >= 5) { o.portada.push(libres[0], libres[1]); fuera.add(libres[0]); fuera.add(libres[1]); }
  if (!conLogo) {
    if (f0) o.sobre = f0;
    else { const l = libres.find((x) => !fuera.has(x)); if (l && fotos.length - fuera.size - 1 >= 3) { o.sobre = l; fuera.add(l); } }
  }
  o.galeria = [...fotos.filter((x) => conNombre(x) && !fuera.has(x)), ...fotos.filter((x) => !conNombre(x) && !fuera.has(x))];
  if (f0 && o.sobre !== f0) o.galeria.push(f0);
  if (!hero) o.portada = o.galeria.length ? [o.galeria.shift()] : [];
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'barro', letra: 'BP', indice: 59, titulo: 'Barro',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://haciendamexicantiles.com/',
  // Las tres fotos de la portada y al menos tres para la galería.
  requisitos: { fotosTotal: 6 },
  // Como el modelo: rosa crema con letra café topo; la marca donde el modelo usa su azul marino (botón y un renglón del
  // titular), la marca oscurecida en el segundo botón (su verde petróleo) y el caramelo del modelo fijo.
  paleta: ({ base }) => ({ bg: '#F9F1EC', fg: '#4C4037', primary: marino(base), muted: oscuro(base), banda: '#C78B53' }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BP,
  urlFuentes: URL_FUENTES_BP,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const rp = reparto(c, { conLogo: /<img/.test(c.logoBarra || ''), f0 });
      const dir = c.brief.contacto?.direccion;
      const estado = typeof dir === 'object' ? String(dir.ciudad || '').split(',').slice(1).join(',').trim() : '';
      const etiqueta = c.neg.ciudad ? `${c.neg.ciudad}${estado ? `, ${estado}` : ''}` : giroCorto(c.neg.giro_texto, 30);
      const tieneSobre = !!(c.t.sobre || c.conf.historia_corta);
      return portadaBarro({ etiqueta, titular: c.t.titular, wa: c.wa, cta: c.t.cta, segundo: tieneSobre ? { href: '#sobre', texto: 'Conócenos' } : null, fotos: rp.portada, img: c.img, enPortada: c.enPortada });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const conLogo = /<img/.test(c.logoBarra || '');
      const rp = () => reparto(c, { conLogo, f0 });
      const ct = c.brief.contacto || {};
      const nombres = c.grupos.map((g) => g.nombre);
      const palabras = [...nombres, c.neg.ciudad || ''];
      const { frase, resto } = partirSobre(c.t.sobre || c.conf.historia_corta || '');
      const dicho = () => dichoBarro({ etiqueta: c.T.sobre, frase, palabras });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosBarro({ etiqueta: c.T.servicios, titulo: 'Lo hacemos mejor.', texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios, wa: c.wa, cta: c.t.cta });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const sobre = comoSeccion('sobre', () => {
        const hc = String(c.conf.historia_corta || '').trim();
        const titulo = hc && hc.length <= 90 && hc !== frase ? hc : c.d.nombre;
        if (!frase && !resto && !hc) return '';
        return sobreBarro({ etiqueta: 'Nuestra historia', titulo, palabras, resto, especialidades: nombres.slice(0, 4).map((x) => x.toLowerCase()), logo: conLogo ? c.logoBarra : '', foto: rp().sobre, img: c.img, wa: c.wa, boton: c.t.cta });
      });
      const trabajo = comoSeccion('trabajo', () => trabajoBarro({ etiqueta: c.T.trabajo, titulo: c.neg.ciudad ? `Trabajos en ${c.neg.ciudad}` : c.T.trabajo, fotos: rp().galeria, img: c.img, waFoto: c.waFoto }));
      const resenas = comoSeccion('resenas', () => resenasBarro({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoBarro({ etiqueta: c.T.proceso || 'Cómo trabajamos', titulo: c.t.proceso || 'Paso a paso.', pasos }));
      const contacto = comoSeccion('contacto', () => contactoBarro({ etiqueta: c.T.contacto, titulo: '¿Listo para empezar?', tel: c.d.tel, telWa: String(ct.whatsapp || '').replace(/\D/g, ''), email: ct.email, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', nombre: c.d.nombre, servicios: nombres, wa: c.wa }));
      // Orden del modelo: la frase con su etiqueta, servicios en columnas, quiénes somos con el logotipo y el cierre con
      // el formulario; donde el modelo no tiene sección, las fotos, el proceso, las opiniones y las preguntas.
      return [dicho, servicios, sobre, trabajo, proceso, resenas, secEquipo, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_BARRO,
    js: () => JS_BARRO,
    final: (html, c) => {
      const marca = marcaBarro({ logoHTML: c.logoBarra, nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 34) });
      return retocarBarro(html, { marca, navs: c.navs || [] });
    },
  },
};
