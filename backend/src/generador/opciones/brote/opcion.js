// Opción BR "Brote" (generador/opciones/brote/brote.js), hecha solo a partir de peoplesyoga.org.
import { PAR_BR, URL_FUENTES_BR, portadaBrote, sobreBrote, bandaBrote, serviciosBrote, trabajoBrote, resenasBrote, procesoBrote, contactoBrote, marcaBrote, pieBrote, retocarBrote, JS_BROTE, CSS_BROTE } from './brote.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del verde olivo? Si no (gris o negro), el del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const v = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(...v), min = Math.min(...v), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return max - min > 0.2 && sat >= 0.15 && l >= 0.08 && l <= 0.8;
}

/** El olivo del modelo (portada, franjas y pie): la marca, que ya llega con contraste para letra clara. */
export const olivo = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#6B7A22');

const llano = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const REPARTO = new WeakMap();

/** Se reparte una sola vez. La portada lleva la principal; la presentación y la banda, una libre cada una si a la
 *  galería le quedan tres; las tarjetas de servicio llevan foto solo si alcanzan para todas (la que tiene su nombre, si
 *  la hay) y a la galería le quedan tres; las opiniones, si le quedan cinco; el contacto, la de quien atiende o una
 *  libre. Lo demás, a la galería. */
function reparto(c, { grupos, nTes, f0 }) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && x.url !== f0?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const tomadas = new Set();
  const libres = () => fotos.filter((x) => !tomadas.has(x));
  const libre = () => libres().filter((x) => !conNombre(x)).sort((a, b) => (b.ancho / b.alto || 0) - (a.ancho / a.alto || 0))[0] || null;
  const o = { portada: hero, sobre: null, banda: null, servicios: [], historias: [], contacto: f0 };
  if (libres().length >= 4) { o.banda = libre(); tomadas.add(o.banda); }
  if (libres().length >= 4) { const l = libres().find((x) => !conNombre(x)); if (l) { o.sobre = l; tomadas.add(l); } }
  const g4 = grupos.slice(0, 8);
  if (g4.length && libres().length >= g4.length + 3) {
    for (const g of g4) {
      const n = llano(g.nombre);
      const f = libres().find((x) => conNombre(x) && (llano(x.nombre).includes(n) || n.includes(llano(x.nombre)))) || libres().find((x) => !conNombre(x)) || libres()[0];
      tomadas.add(f); o.servicios.push(f);
    }
  }
  for (let k = 0; k < nTes; k++) { if (libres().length < 6) break; const l = libres().find((x) => !conNombre(x)); if (!l) break; tomadas.add(l); o.historias.push(l); }
  if (!o.contacto && libres().length >= 4) { const l = libres().find((x) => !conNombre(x)); if (l) { o.contacto = l; tomadas.add(l); } }
  o.galeria = [...libres().filter(conNombre), ...libres().filter((x) => !conNombre(x))];
  if (!hero) o.portada = o.galeria.shift() || null;
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'brote', letra: 'BR', indice: 61, titulo: 'Brote',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.peoplesyoga.org/',
  // La foto de la portada, la de la presentación, la de la banda y al menos tres para la galería.
  requisitos: { fotosTotal: 6 },
  // Como el modelo: crema con letra café; la marca donde el modelo usa su verde olivo (portada, franjas y pie) y los
  // pasteles del modelo (lima, lila, cielo y amarillo) fijos.
  paleta: ({ base }) => ({ bg: '#F7F1EA', fg: '#482812', primary: olivo(base), muted: '#EBF5CA', banda: '#E3A8EC' }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BR,
  urlFuentes: URL_FUENTES_BR,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const rp = reparto(c, { grupos: c.grupos, nTes: testimoniosValidos(c.brief, c.mat).length, f0 });
      const info = (c.t.info || []).filter(Boolean);
      const frases = info.length >= 2 ? info : c.grupos.map((g) => g.nombre);
      return portadaBrote({ titular: c.t.titular, wa: c.wa, cta: c.t.cta, foto: rp.portada, img: c.img, enPortada: c.enPortada, frases });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const rp = () => reparto(c, { grupos: c.grupos, nTes: tes.length, f0 });
      const ct = c.brief.contacto || {};
      const rs = redes(ct);
      const texto = String(c.t.sobre || c.conf.historia_corta || '').replace(/\r/g, '').trim();
      const [p1, ...resto] = texto.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
      const sobre = comoSeccion('sobre', () => sobreBrote({ etiqueta: c.conf.historia_corta && c.conf.historia_corta !== p1 && c.conf.historia_corta.length <= 90 ? c.conf.historia_corta : c.T.sobre, frase: p1 || '', foto: rp().sobre, img: c.img, wa: c.wa, cta: c.t.cta }));
      const banda = () => bandaBrote({ titulo: c.t.servicios_intro && c.t.servicios_intro.length <= 80 ? c.t.servicios_intro : c.d.nombre, texto: resto.join('\n\n'), foto: rp().banda, img: c.img, wa: c.wa, cta: c.t.cta, otro: c.grupos.length ? { href: '#servicios', texto: c.T.servicios } : null });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosBrote({ titulo: c.T.servicios, grupos: c.grupos, fotos: rp().servicios, img: c.img, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const trabajo = comoSeccion('trabajo', () => trabajoBrote({ titulo: c.T.trabajo, fotos: rp().galeria, img: c.img, waFoto: c.waFoto }));
      const resenas = comoSeccion('resenas', () => resenasBrote({ titulo: c.T.resenas, testimonios: tes, fotos: rp().historias, capturas: c.mat.resenas, img: c.img }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoBrote({ titulo: c.t.proceso || c.T.proceso || 'Cómo empezar', pasos }));
      const contacto = comoSeccion('contacto', () => {
        const ig = rs.find(([n]) => n === 'Instagram');
        const cuenta = ig ? `@${String(ig[1]).replace(/\/$/, '').split('/').pop()}` : '';
        const palabra = c.grupos.length >= 2 ? c.grupos.slice(0, 3).map((g) => `${g.nombre}.`).join(' ') : `${c.d.nombre}.`;
        return contactoBrote({ titulo: c.T.contacto, texto: c.t.subtitulo || '', foto: rp().contacto && !c.usadas.has(rp().contacto.url) ? rp().contacto : null, img: c.img, wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre, cuenta, cuentaUrl: ig ? ig[1] : '', palabra });
      });
      // Orden del modelo: la presentación, la banda con la pregunta, las tarjetas (servicios), las opiniones sobre azul
      // y el bloque de cierre (contacto) con sus cintas; donde el modelo no tiene sección, fotos, proceso y preguntas.
      return [sobre, banda, servicios, trabajo, resenas, proceso, secFaq, secEquipo, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_BROTE,
    js: () => JS_BROTE,
    final: (html, c) => {
      const marca = marcaBrote({ logoHTML: c.logoBarra, nombre: c.d.nombre });
      const aviso = [giroCorto(c.neg.giro_texto, 40), c.neg.ciudad].filter(Boolean).join(' · ');
      const pie = pieBrote({ servicios: c.grupos.map((g) => g.nombre), navs: [['inicio', 'Inicio'], ...(c.navs || [])], redes: redes(c.brief.contacto || {}) });
      return retocarBrote(html, { marca, navs: c.navs || [], aviso, pie });
    },
  },
};
