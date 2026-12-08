// Opción BI "Andar" (generador/opciones/andar/andar.js), hecha solo a partir de walkertonphysio.ca.
import { PAR_BI, URL_FUENTES_BI, portadaAndar, procesoAndar, sobreAndar, bandaAndar, resenasAndar, serviciosAndar, trabajoAndar, equipoAndar, contactoAndar, marcaAndar, retocarAndar, JS_ANDAR, CSS_ANDAR } from './andar.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del verde salvia? Si no (gris o negro), el del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.08 && l >= 0.1 && l <= 0.8;
}

/** Mezcla dos colores #RRGGBB: k es cuánto del primero queda. */
export function mezcla(a, b, k) {
  const h = (x) => String(x).replace('#', '');
  const [x, y] = [h(a), h(b)];
  return `#${[0, 2, 4].map((i) => Math.round(parseInt(x.slice(i, i + 2), 16) * k + parseInt(y.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** El salvia: el color de la marca apagado hacia el gris verdoso del modelo (#818777), para que cualquier marca tome ese
 *  tono sereno; si no es vivo, el salvia del modelo. Llega con contraste para letra blanca y no lo pierde al apagarse. */
export const salvia = (base) => (vivo(base) ? mezcla(`#${String(base).replace('#', '')}`, '#6A7064', 0.55) : '#6E7465');
/** El salvia oscuro de la barra y el cierre (como el #5F665C del modelo). */
export const oscuro = (base) => mezcla(salvia(base), '#1E211C', 0.5);
/** El salvia claro de los botones sobre lo oscuro (como el #818777 del modelo). */
export const claro = (base) => mezcla(salvia(base), '#FFFFFF', 0.8);

const REPARTO = new WeakMap();

/** Se reparte una sola vez: dos fotos para los servicios, la de la banda oscura y dos para quiénes somos, cada una solo
 *  si a "nuestro espacio" le quedan al menos tres; el resto a la fila de fotos. */
function reparto(c, hay) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = fotos.filter((x) => !conNombre(x));
  const o = { sv1: null, banda: null, sobre: null, sv2: null, sobre2: null };
  for (const clave of Object.keys(o)) {
    if (!hay[clave.replace(/\d$/, '')]) continue;
    const usadas = Object.values(o).filter(Boolean);
    const libre = libres.find((x) => !usadas.includes(x));
    if (libre && fotos.length - usadas.length - 1 >= 3) o[clave] = libre;
  }
  const fuera = new Set(Object.values(o).filter(Boolean));
  o.fila = [...fotos.filter(conNombre), ...fotos.filter((x) => !conNombre(x) && !fuera.has(x))];
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'andar', letra: 'BI', indice: 52, titulo: 'Andar',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://walkertonphysio.ca/',
  // La foto de la portada, dos para los servicios, la de la banda y al menos tres del espacio.
  requisitos: { fotosTotal: 6 },
  // Como el modelo: crema con el color de la marca donde el modelo usa su verde salvia (botones y la sección de
  // servicios), oscurecido en la barra y el cierre y aclarado en los botones sobre lo oscuro. Si es gris o negro, el salvia.
  paleta: ({ base }) => ({ bg: '#F4F2EE', fg: '#414042', primary: salvia(base), muted: claro(base), banda: oscuro(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BI,
  urlFuentes: URL_FUENTES_BI,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaAndar({ titular: c.t.titular, subtitulo: c.t.subtitulo, foto: c.heroFoto, img: c.img, enPortada: c.enPortada, wa: c.wa, cta: c.t.cta }),
    secciones: (c, s) => {
      const { secServicios, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const textoSobre = c.t.sobre || c.conf.historia_corta || '';
      const rp = () => reparto(c, { sv: c.grupos.length > 0, banda: true, sobre: !!textoSobre });
      const cifras = (c.conf.cifras || []).map(String).filter(Boolean);
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoAndar({ titulo: c.t.proceso || c.T.proceso || 'Tu primera cita', pasos }));
      const sobre = comoSeccion('sobre', () => {
        const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) && !c.usadas.has(c.mat.fundador.url) ? c.mat.fundador : null;
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol}` : ''}` : '';
        return sobreAndar({ titulo: c.T.sobre, texto: textoSobre, foto: rp().sobre, foto2: f0 || rp().sobre2, img: c.img, wa: c.wa, cta: c.t.cta, cifras, firma });
      });
      const banda = () => bandaAndar({ foto: rp().banda, img: c.img, ante: c.neg.ciudad ? `En ${c.neg.ciudad}` : '', titulo: 'Agenda tu valoración', texto: 'La primera cita es para conocerte, revisar cómo te mueves y armar contigo un plan a tu medida.', wa: c.wa, cta: c.t.cta });
      const resenas = comoSeccion('resenas', () => resenasAndar({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosAndar({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', ante: 'Recupera tu equilibrio y muévete mejor', grupos: c.grupos, fotos: [rp().sv1, rp().sv2], img: c.img, wa: c.wa, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const trabajo = comoSeccion('trabajo', () => trabajoAndar({ titulo: c.T.trabajo, fotos: rp().fila, img: c.img, waFoto: c.waFoto }));
      const equipo = comoSeccion('equipo', () => {
        const eq = c.mat.equipo.filter((x) => !c.usadas.has(x.url) && c.fueraDeGaleria(x) && !c.ub.trabajo.has(x.url));
        return equipoAndar({ titulo: c.T.equipo || 'Equipo', fotos: eq, img: c.img });
      });
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        const zona = (c.brief.zona?.cobertura || []).filter(Boolean);
        const giro = giroCorto(c.neg.giro_texto, 40);
        const frase = giro && zona.length ? `${giro} para ${zona.join(', ')} y alrededores.` : '';
        return contactoAndar({ titulo: c.T.contacto, nombre: c.d.nombre, frase, wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, redes: redes(ct) });
      });
      // Orden del modelo: cápsulas (el proceso), las dos columnas (quiénes somos), la banda oscura, las opiniones en
      // durazno, la sección del color de la marca (servicios) y la fila de fotos; luego equipo, preguntas, video y cierre.
      return [proceso, sobre, banda, resenas, servicios, trabajo, equipo, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_ANDAR,
    js: () => JS_ANDAR,
    final: (html, c) => {
      const marca = marcaAndar({ logoHTML: c.logoBarra, nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 30) });
      return retocarAndar(html, { marca, navs: c.navs || [], wa: c.wa, cta: c.t.cta });
    },
  },
};
