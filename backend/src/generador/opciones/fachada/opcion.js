// Opción BE "Fachada" (generador/opciones/fachada/fachada.js), hecha solo a partir de danimagroup.com.
import { PAR_BE, URL_FUENTES_BE, portadaFachada, sobreFachada, trayectoriaFachada, serviciosFachada, trabajoFachada, procesoFachada, resenasFachada, equipoFachada, contactoFachada, marcaFachada, retocarFachada, JS_FACHADA, CSS_FACHADA } from './fachada.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del naranja? Si no (gris o negro), el naranja del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.2 && l >= 0.1 && l <= 0.8;
}

/** El acento: el color de la marca (ya llega con contraste para letra blanca); si no es vivo, el naranja del modelo. */
export const acento = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#D2602A');

/** La tinta y la banda del modelo: azul marino. La banda pálida: su azul muy claro. */
export const MARINO = '#001133';
export const PALIDO = '#E6F2FB';

const REPARTO = new WeakMap();

/** Se reparte una sola vez: dos fotos para la columna de la portada, una para "quiénes somos" si sobran, las que traen
 *  nombre a tarjetas de propiedad y las demás al mosaico. */
function reparto(c) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = fotos.filter((x) => !conNombre(x));
  const nombradas = fotos.filter(conNombre);
  const nLado = fotos.length >= 4 ? 2 : fotos.length >= 3 ? 1 : 0;
  const lado = [...libres, ...[...nombradas].reverse()].slice(0, nLado);
  const quedan = (x) => !lado.includes(x);
  const sobre = fotos.length - nLado >= 5 ? libres.find(quedan) || null : null;
  const o = { lado, sobre, tarjetas: nombradas.filter(quedan), mosaico: libres.filter((x) => quedan(x) && x !== sobre) };
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'fachada', letra: 'BE', indice: 48, titulo: 'Fachada',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://danimagroup.com/',
  // La foto de la portada, las dos de su columna y al menos dos propiedades.
  requisitos: { fotosTotal: 5 },
  // Como el modelo: blanco con tinta azul marino, el color de la marca donde el modelo usa su naranja (botón de la
  // barra y "ver más"), la banda azul pálida y el cierre y el pie azul marino. Si la marca es gris o negra, el naranja.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: MARINO, primary: acento(base), muted: PALIDO, banda: MARINO }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BE,
  urlFuentes: URL_FUENTES_BE,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const giro = giroCorto(c.neg.giro_texto, 40);
      const lema = [giro, c.neg.ciudad ? `en ${c.neg.ciudad}` : ''].filter(Boolean).join(' ');
      return portadaFachada({ lema, titular: c.t.titular, subtitulo: c.t.subtitulo, foto: c.heroFoto, lado: reparto(c).lado, img: c.img, enPortada: c.enPortada, wa: c.wa, cta: c.t.cta });
    },
    secciones: (c, s) => {
      const { secServicios, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const cifras = (c.conf.cifras || []).map(String).filter(Boolean);
      const sobre = comoSeccion('sobre', () => {
        const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) && !c.usadas.has(c.mat.fundador.url) ? c.mat.fundador : null;
        const foto = f0 || reparto(c).sobre;
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
        const ante = c.neg.ciudad ? `Conocemos ${c.neg.ciudad}` : 'Quiénes somos';
        const html = sobreFachada({ ante, titulo: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta || '', foto, img: c.img, firma });
        // Si no hay texto, la foto apartada para esta sección se va al mosaico para no perderla.
        if (!html && reparto(c).sobre && !f0) { reparto(c).mosaico.push(reparto(c).sobre); reparto(c).sobre = null; }
        return html + trayectoriaFachada({ titulo: 'Nuestra experiencia nos define', cifras });
      });
      const equipo = comoSeccion('equipo', () => {
        const eq = c.mat.equipo.filter((x) => !c.usadas.has(x.url) && c.fueraDeGaleria(x) && !c.ub.trabajo.has(x.url));
        return equipoFachada({ titulo: c.T.equipo || 'El equipo', fotos: eq, img: c.img });
      });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosFachada({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const trabajo = comoSeccion('trabajo', () => trabajoFachada({ titulo: c.T.trabajo, tarjetas: reparto(c).tarjetas, mosaico: reparto(c).mosaico, img: c.img, waFoto: c.waFoto, wa: c.wa, ciudad: c.neg.ciudad || '' }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoFachada({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', texto: c.t.proceso_intro || '', pasos }));
      const resenas = comoSeccion('resenas', () => resenasFachada({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img, wa: c.wa }));
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        return contactoFachada({ titulo: c.T.contacto, texto: `¿Quieres comprar, vender o rentar${c.neg.ciudad ? ` en ${c.neg.ciudad}` : ''} con un proceso claro y sin sorpresas? Escríbenos y platiquemos de tu caso.`, wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), zona: (c.brief.zona?.cobertura || []).join(' · '), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre });
      });
      // Orden del modelo: quiénes somos y trayectoria, opiniones, servicios, propiedades (en el modelo van tras las preguntas;
      // aquí antes, porque son lo que más busca quien visita una inmobiliaria), preguntas, proceso, equipo y cierre.
      return [sobre, resenas, servicios, trabajo, secFaq, proceso, equipo, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_FACHADA,
    js: () => JS_FACHADA,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      const marca = marcaFachada({ logoHTML: c.logoBarra, nombre: c.d.nombre });
      return retocarFachada(html, { marca, navs: c.navs || [], wa: c.wa, cta: c.t.cta, tel: c.d.tel, email: ct.email, dir: direccionTexto(c.brief), redes: redes(ct) });
    },
  },
};
