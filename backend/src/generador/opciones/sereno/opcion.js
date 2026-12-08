// Opción BH "Sereno" (generador/opciones/sereno/sereno.js), hecha solo a partir de sydneyfamilydental.ca.
import { PAR_BH, URL_FUENTES_BH, portadaSereno, cintaSereno, sobreSereno, procesoSereno, bandaSereno, serviciosSereno, resenasSereno, trabajoSereno, equipoSereno, contactoSereno, marcaSereno, retocarSereno, JS_SERENO, CSS_SERENO } from './sereno.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del azul pizarra? Si no (gris o negro), el del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.15 && l >= 0.1 && l <= 0.8;
}

/** Mezcla dos colores #RRGGBB: k es cuánto del primero queda. */
export function mezcla(a, b, k) {
  const h = (x) => String(x).replace('#', '');
  const [x, y] = [h(a), h(b)];
  return `#${[0, 2, 4].map((i) => Math.round(parseInt(x.slice(i, i + 2), 16) * k + parseInt(y.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

const PIZARRA = '#4F7C99';
/** El azul pizarra: el color de la marca (ya llega con contraste para letra blanca); si no es vivo, el del modelo. */
export const azul = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : PIZARRA);
/** El azul claro del pie y de los círculos: el azul con blanco (como el #9AB0BA del modelo). */
export const claro = (base) => mezcla(azul(base), '#FFFFFF', 0.68);
/** El azul oscuro de la franja final y de las letras sobre el azul claro (como el #546B7A del modelo). */
export const oscuro = (base) => mezcla(azul(base), '#1C2329', 0.72);

const REPARTO = new WeakMap();

/** Se reparte una sola vez: la foto de la banda de cita, la de pacientes, la del cierre y la de quién te atiende (si no
 *  hay foto de la doctora o el doctor), cada una solo si a "nuestro espacio" le quedan al menos tres fotos. */
function reparto(c, hay) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = fotos.filter((x) => !conNombre(x)).sort((a, b) => (b.ancho / b.alto || 0) - (a.ancho / a.alto || 0));
  const o = { banda: null, resenas: null, visita: null, sobre: null };
  for (const clave of ['banda', 'resenas', 'visita', 'sobre']) {
    if (!hay[clave]) continue;
    const usadas = Object.values(o).filter(Boolean);
    const libre = libres.find((x) => !usadas.includes(x));
    if (libre && fotos.length - usadas.length - 1 >= 3) o[clave] = libre;
  }
  const fuera = new Set(Object.values(o).filter(Boolean));
  o.espacio = [...fotos.filter(conNombre), ...fotos.filter((x) => !conNombre(x) && !fuera.has(x))];
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'sereno', letra: 'BH', indice: 51, titulo: 'Sereno',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://sydneyfamilydental.ca/',
  // La foto de la portada, la de la banda de cita y al menos tres del consultorio.
  requisitos: { fotosTotal: 5 },
  // Como el modelo: casi blanco con el color de la marca donde el modelo usa su azul pizarra (botones, frases con
  // remates), ese color con blanco en el pie y los círculos, y oscurecido en la franja final; el durazno se queda fijo.
  paleta: ({ base }) => ({ bg: '#FAFAFA', fg: '#333333', primary: azul(base), muted: claro(base), banda: oscuro(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BH,
  urlFuentes: URL_FUENTES_BH,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const giro = giroCorto(c.neg.giro_texto, 40);
      const dir = direccionTexto(c.brief);
      const texto = giro ? `${giro}${dir ? ` en ${dir}` : c.neg.ciudad ? ` en ${c.neg.ciudad}` : ''}.` : '';
      return portadaSereno({ titular: c.t.titular, subtitulo: c.t.subtitulo, texto, foto: c.heroFoto, img: c.img, enPortada: c.enPortada, wa: c.wa, cta: c.t.cta });
    },
    secciones: (c, s) => {
      const { secServicios, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const textoSobre = c.t.sobre || c.conf.historia_corta || '';
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const rp = () => reparto(c, { banda: true, resenas: tes.length > 0, visita: true, sobre: !!textoSobre && !f0 });
      const cifras = (c.conf.cifras || []).map(String).filter(Boolean);
      const cinta = () => cintaSereno({ texto: cifras.slice(0, 3).join(' · '), wa: c.wa });
      const sobre = comoSeccion('sobre', () => {
        const fund = f0 && !c.usadas.has(f0.url) ? f0 : rp().sobre;
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol}` : ''}` : '';
        const selloTexto = `${c.d.nombre} • ${c.neg.ciudad || giroCorto(c.neg.giro_texto, 20)} • `.slice(0, 46);
        return sobreSereno({ titulo: c.T.sobre, texto: textoSobre, foto: fund, img: c.img, firma, selloTexto });
      });
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoSereno({ titulo: c.t.proceso || c.T.proceso || 'Tu primera cita', pasos }));
      const banda = () => bandaSereno({ foto: rp().banda, img: c.img, wa: c.wa, cta: c.t.cta, tel: c.d.tel, manuscrita: 'Agenda tu', palabra: 'cita' });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosSereno({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const resenas = comoSeccion('resenas', () => resenasSereno({ titulo: c.T.resenas, manuscrita: 'En sus propias palabras…', testimonios: tes, capturas: c.mat.resenas, foto: rp().resenas, img: c.img }));
      const trabajo = comoSeccion('trabajo', () => trabajoSereno({ titulo: c.T.trabajo, fotos: rp().espacio, img: c.img, waFoto: c.waFoto }));
      const equipo = comoSeccion('equipo', () => {
        const eq = c.mat.equipo.filter((x) => !c.usadas.has(x.url) && c.fueraDeGaleria(x) && !c.ub.trabajo.has(x.url));
        return equipoSereno({ titulo: c.T.equipo || 'Equipo', fotos: eq, img: c.img });
      });
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        const marca = marcaSereno({ logoHTML: c.logoBarra, nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 24), ciudad: c.neg.ciudad });
        const aviso = (c.brief.zona?.cobertura || []).length ? `Atendemos en ${(c.brief.zona.cobertura).slice(0, 3).join(', ')}` : '';
        return contactoSereno({ manuscrita: '¡Ven a visitarnos!', foto: rp().visita, img: c.img, wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre, aviso, redes: redes(ct), marca });
      });
      // Orden del modelo: cinta, quién te atiende con la cita manuscrita, columnas (el proceso), banda de cita,
      // servicios, pacientes con la foto de planta, el espacio, y luego equipo, preguntas, video y el cierre.
      return [cinta, sobre, proceso, banda, servicios, resenas, trabajo, equipo, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_SERENO,
    js: () => JS_SERENO,
    final: (html, c) => {
      const marca = marcaSereno({ logoHTML: c.logoBarra, nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 24), ciudad: c.neg.ciudad });
      return retocarSereno(html, { marca, navs: c.navs || [], wa: c.wa, cta: c.t.cta });
    },
  },
};
