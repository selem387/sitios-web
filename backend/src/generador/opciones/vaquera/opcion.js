// Opción BM "Vaquera" (generador/opciones/vaquera/vaquera.js), hecha solo a partir de victorytherapytx.com.
import { PAR_BM, URL_FUENTES_BM, portadaVaquera, cintaVaquera, sobreVaquera, serviciosVaquera, quienVaquera, procesoVaquera, resenasVaquera, trabajoVaquera, llamadoVaquera, contactoVaquera, marcaVaquera, retocarVaquera, sello, JS_VAQUERA, CSS_VAQUERA } from './vaquera.js';
import { comoSeccion } from '../../giros/index.js';
import { redes, giroCorto, fraseDe } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del naranja? Si no (gris o negro), el naranja del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.15 && l >= 0.1 && l <= 0.85;
}

/** El naranja de títulos y bandas: la marca (llega con contraste) o el naranja quemado del modelo, ya oscurecido para que
 *  la letra crema se lea encima. */
export const naranja = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#B4410F');

const REPARTO = new WeakMap();

/** Se reparte una sola vez: la segunda foto de la portada y las de servicios (una, o dos con más de tres servicios),
 *  cada una solo si a la galería le quedan al menos tres; el resto a la galería, con las que traen nombre primero. */
function reparto(c, nsv) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = fotos.filter((x) => !conNombre(x));
  const usadas = new Set();
  const tomar = () => { const x = libres.find((y) => !usadas.has(y)); if (x && fotos.length - usadas.size - 1 >= 3) { usadas.add(x); return x; } return null; };
  const o = { hero2: hero ? tomar() : null, sv: [] };
  if (nsv) { const a = tomar(); if (a) o.sv.push(a); if (nsv > 3) { const b = tomar(); if (b) o.sv.push(b); } }
  o.galeria = [...fotos.filter((x) => !usadas.has(x) && conNombre(x)), ...fotos.filter((x) => !usadas.has(x) && !conNombre(x))];
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'vaquera', letra: 'BM', indice: 56, titulo: 'Vaquera',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://victorytherapytx.com/',
  // Las dos fotos de la portada y al menos una más.
  requisitos: { fotosTotal: 3 },
  // Como el modelo: crema con textura de papel, el color de la marca donde el modelo usa su naranja quemado (titulares,
  // banda y cinta) y el olivo, la mostaza y el óxido fijos. Si la marca es gris o negra, el naranja del modelo.
  paleta: ({ base }) => ({ bg: '#EEE1BA', fg: '#3D2003', primary: naranja(base), muted: '#EEE1BA', banda: '#B09A2C' }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BM,
  urlFuentes: URL_FUENTES_BM,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaVaquera({ titular: c.t.titular, subtitulo: c.t.subtitulo, foto: c.heroFoto, foto2: reparto(c, c.grupos.length).hero2, img: c.img, enPortada: c.enPortada, wa: c.wa, cta: c.t.cta, nombre: c.d.nombre }),
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const rp = () => reparto(c, c.grupos.length);
      const ct = c.brief.contacto || {};
      const giro = giroCorto(c.neg.giro_texto, 40);
      const cifras = (c.conf.cifras || []).map(String).filter(Boolean);
      const frases = [[giro, c.neg.ciudad ? `en ${c.neg.ciudad}` : ''].filter(Boolean).join(' '), ...cifras.slice(0, 2)].filter(Boolean);
      const cinta1 = () => cintaVaquera({ frases, tono: 'mostaza' });
      const sobre = comoSeccion('sobre', () => sobreVaquera({ nombre: c.d.nombre, manuscrita: giro, titulo: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta || '', boton: c.grupos.length ? { ancla: 'servicios', texto: c.T.servicios } : null }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosVaquera({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, fotos: rp().sv, img: c.img, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const quien = comoSeccion('equipo', () => {
        const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) && !c.usadas.has(c.mat.fundador.url) ? c.mat.fundador : null;
        const nombre = c.fund?.nombre || '';
        const texto = c.fund?.bio || c.fund?.historia || c.conf.historia_corta || '';
        const html = quienVaquera({ ante: 'Conoce a', nombre, rol: c.fund?.rol || '', texto, foto: f0, img: c.img, boton: { wa: c.wa, texto: c.t.cta }, sello: sello(c.d.nombre, 'vq-s2') });
        return html + secEquipo();
      });
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoVaquera({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const resenas = comoSeccion('resenas', () => resenasVaquera({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const faq = comoSeccion('faq', () => { const f = secFaq(); return f ? cintaVaquera({ frases: ['¿Tienes preguntas?', 'Tenemos respuestas'], tono: 'naranja' }) + f : ''; });
      const trabajo = comoSeccion('trabajo', () => trabajoVaquera({ titulo: c.T.trabajo, fotos: rp().galeria, img: c.img, waFoto: c.waFoto }));
      const contacto = comoSeccion('contacto', () => {
        const llamado = llamadoVaquera({ titulo: c.t.cta, manuscrita: c.neg.ciudad ? `Te esperamos en ${c.neg.ciudad}` : 'Te esperamos', wa: c.wa, cta: c.t.cta, sello: sello(c.d.nombre, 'vq-s3') });
        const cinta = cintaVaquera({ frases: [fraseDe(c.t.titular).replace(/[.!]+$/, '')].filter(Boolean), tono: 'oxido' });
        const navs = [['inicio', 'Inicio'], ['sobre', c.T.sobre], ['servicios', c.T.servicios], ['trabajo', c.T.trabajo]].filter(([id]) => id === 'inicio' || (id === 'servicios' ? c.grupos.length : id === 'trabajo' ? rp().galeria.length : (c.t.sobre || c.conf.historia_corta)));
        return llamado + cinta + contactoVaquera({ titulo: c.T.contacto, texto: c.conf.historia_corta || '', email: ct.email, tel: c.d.tel, wa: c.wa, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', navs, cta: c.t.cta, redes: redes(ct), sello: sello(c.d.nombre, 'vq-s4') });
      });
      // Orden del modelo: cinta, banda de la marca, servicios con íconos, quien atiende, proceso y opiniones; la cinta de
      // preguntas con el acordeón, la galería mostaza, video, el llamado final, la cinta óxido y el pie olivo.
      return [cinta1, sobre, servicios, quien, proceso, resenas, faq, trabajo, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_VAQUERA,
    js: () => JS_VAQUERA,
    final: (html, c) => {
      const marca = marcaVaquera({ logoHTML: c.logoBarra, nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 30) });
      return retocarVaquera(html, { marca, navs: c.navs || [], wa: c.wa, cta: c.t.cta });
    },
  },
};
