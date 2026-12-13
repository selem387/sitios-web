// Opción CA "Encino" (generador/opciones/encino/encino.js), hecha solo a partir de maisonlesgrandschenes.com.
import { PAR_CA, URL_FUENTES_CA, portadaEncino, bosqueEncino, sobreEncino, serviciosEncino, trabajoEncino, resenasEncino, procesoEncino, contactoEncino, retocarEncino, JS_ENCINO, CSS_ENCINO } from './encino.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene croma suficiente para el papel del café? Si no (gris o negro), el café del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const v = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(...v), min = Math.min(...v), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return max - min > 0.2 && sat >= 0.15 && l >= 0.06 && l <= 0.85;
}

/** El café del modelo (círculo para reservar y ligas): la marca; la plantilla la oscurece para leerse sobre la crema. */
export const cafe = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#704E32');

/** El texto del círculo (cabe en 80 px ladeado): el llamado del cliente si es corto; si no, "Escríbenos". */
const corto = (cta) => (String(cta || '').length <= 16 ? String(cta) : 'Escríbenos');

const REPARTO = new WeakMap();

/** Se reparte una sola vez. La portada lleva la principal; la casa, dos (la de quien atiende primero); las habitaciones
 *  y las opiniones, una cada una; cada foto solo si a la galería le quedan tres. Lo demás, a la galería. */
function reparto(c, { conResenas }) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && x.url !== f0?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const tomadas = new Set();
  const libres = () => fotos.filter((x) => !tomadas.has(x));
  const toma = () => { if (libres().length < 4) return null; const l = libres().filter((x) => !conNombre(x))[0] || null; if (l) tomadas.add(l); return l; };
  const o = { portada: hero, sobre: [], cuartos: null, resenas: null };
  if (f0) o.sobre.push(f0);
  while (o.sobre.length < 2) { const l = toma(); if (!l) break; o.sobre.push(l); }
  o.cuartos = toma();
  if (conResenas) o.resenas = toma();
  o.galeria = [...libres().filter(conNombre), ...libres().filter((x) => !conNombre(x))];
  if (!hero) o.portada = o.galeria.shift() || null;
  REPARTO.set(c, o);
  return o;
}

/** Primera oración (sin cortar en "Lic.", "Sr." y otras abreviaturas); vacío si pasa de 160 caracteres. */
function primeraOracion(texto) {
  const t = String(texto || '').trim();
  const re = /[.!?](?=\s+[¿¡"“(]?[A-ZÁÉÍÓÚÑ])|[.!?]$/g;
  let m;
  while ((m = re.exec(t))) {
    if (/(^|\s)(Dr|Dra|Lic|Ing|Arq|Sr|Sra|C|No|Av|Col)$/i.test(t.slice(0, m.index))) continue;
    const o = t.slice(0, m.index + 1);
    return o.length <= 160 ? o : '';
  }
  return t.length <= 160 ? t : '';
}

export const opcion = {
  nombre: 'encino', letra: 'CA', indice: 70, titulo: 'Encino',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.maisonlesgrandschenes.com/',
  // La foto de la portada y al menos dos para la galería.
  requisitos: { fotosTotal: 3 },
  // Como el modelo: crema con tinta carbón; la marca hace el papel del café (círculo para reservar y ligas) y tiñe el
  // arena y el topo de los bloques.
  paleta: ({ base }) => ({ bg: '#F0ECE6', fg: '#343636', primary: cafe(base), muted: '#E8DFD3', banda: cafe(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_CA,
  urlFuentes: URL_FUENTES_CA,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const rp = reparto(c, { conResenas: testimoniosValidos(c.brief, c.mat).length > 0 || c.mat.resenas.length > 0 });
      const frase = [giroCorto(c.neg.giro_texto, 40), c.neg.ciudad ? `en ${c.neg.ciudad}` : ''].filter(Boolean).join(' ');
      return portadaEncino({ nombre: c.d.nombre, frase, titular: c.t.titular, foto: rp.portada, img: c.img, enPortada: c.enPortada });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const rp = () => reparto(c, { conResenas: tes.length > 0 || c.mat.resenas.length > 0 });
      const ct = c.brief.contacto || {};
      const lugar = c.neg.ciudad || '';
      const texto = String(c.t.sobre || c.conf.historia_corta || '').replace(/\r/g, '').trim();
      const hc = String(c.conf.historia_corta || '').trim();
      const dif = String(c.brief.oferta?.diferenciador || '').trim();
      const bosque = () => bosqueEncino({ etiqueta: lugar || c.d.nombre, texto: dif, pie: 'Hoja de encino' });
      const sobre = comoSeccion('sobre', () => {
        const usaHc = hc && hc.length <= 90 && !texto.startsWith(hc);
        const p1 = usaHc ? '' : primeraOracion(texto);
        return sobreEncino({ etiqueta: c.T.sobre, frase: usaHc ? hc : p1, texto: usaHc ? texto : texto.slice(p1.length).trim(), fotos: rp().sobre, img: c.img, liga: c.grupos.length ? { href: '#servicios', texto: `Conoce ${c.T.servicios.toLowerCase()}` } : null });
      });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosEncino({ etiqueta: c.T.servicios, frase: c.t.servicios_intro || '', grupos: c.grupos, foto: rp().cuartos, img: c.img, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const trabajo = comoSeccion('trabajo', () => trabajoEncino({ etiqueta: c.T.trabajo, texto: (c.brief.zona?.cobertura || []).join(' · '), fotos: rp().galeria, img: c.img, waFoto: c.waFoto, pie: 'Ramas del bosque' }));
      const resenas = comoSeccion('resenas', () => resenasEncino({ etiqueta: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, foto: rp().resenas, img: c.img }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoEncino({ titulo: c.t.proceso || c.T.proceso || 'Cómo reservar', pasos }));
      const contacto = comoSeccion('contacto', () => contactoEncino({ titulo: c.T.contacto, etiqueta: giroCorto(c.neg.giro_texto, 40), nombre: c.d.nombre, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', tel: c.d.tel, wa: c.wa, email: ct.email, redes: redes(ct), cta: corto(c.t.cta) }));
      // Orden del modelo: el bosque (con el dibujo), la casa, las habitaciones, el descubrimiento (galería), el bienestar
      // (opiniones) y el pie; proceso, preguntas, equipo y video antes del pie.
      return [bosque, sobre, servicios, trabajo, resenas, proceso, secFaq, secEquipo, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_ENCINO,
    js: () => JS_ENCINO,
    final: (html, c) => retocarEncino(html, { navs: c.navs || [], wa: c.wa, reservar: corto(c.t.cta), ciudad: c.neg.ciudad || '', logo: c.mat.logo?.url ? c.logoBarra : '' }),
  },
};
