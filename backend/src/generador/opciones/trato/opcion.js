// Opción BG "Trato" (generador/opciones/trato/trato.js), hecha solo a partir de gristrealty.com.
import { PAR_BG, URL_FUENTES_BG, portadaTrato, cifrasTrato, sobreTrato, procesoTrato, serviciosTrato, trabajoTrato, resenasTrato, equipoTrato, contactoTrato, marcaTrato, retocarTrato, JS_TRATO, CSS_TRATO } from './trato.js';
import { comoSeccion } from '../../giros/index.js';
import { redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

const rgb = (hex) => { const h = String(hex).replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); };
const lum = (hex) => { const [r, g, b] = rgb(hex).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/** Tono, saturación y luz de un color #RRGGBB. */
export function hsl(hex) {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

/** Color #RRGGBB a partir de tono, saturación y luz. */
export function deHsl(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** ¿El color tiene saturación y luz suficientes para el papel del amarillo? Si no (gris o negro), el amarillo del modelo. */
export function vivo(hex) {
  if (!/^#?[0-9a-f]{6}$/i.test(String(hex || ''))) return false;
  const [, s, l] = hsl(hex);
  return s >= 0.2 && l >= 0.1 && l <= 0.85;
}

/** El acento: la marca llega oscurecida (contraste ~4.6 con blanco); se aclara conservando su tono y su saturación
 *  hasta que la letra negra encima tenga contraste de 12 o más, como el amarillo #FFC700 del modelo. */
export function acento(base) {
  if (!vivo(base)) return '#FFC700';
  const [h, s, l0] = hsl(`#${String(base).replace('#', '')}`);
  let l = l0, x = deHsl(h, s, l);
  while ((lum(x) + 0.05) / 0.05 < 12 && l < 0.92) { l += 0.02; x = deHsl(h, s, l); }
  return x;
}

const REPARTO = new WeakMap();

/** Se reparte una sola vez: la foto de quiénes somos (si sobran), fotos de casa para las tarjetas de opiniones (solo
 *  las que sobran después de dejar al menos tres propiedades) y el resto a propiedades, con las que traen nombre primero. */
function reparto(c, nOpiniones) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = fotos.filter((x) => !conNombre(x));
  const hayTexto = !!(c.t.sobre || c.conf.historia_corta);
  const sobre = hayTexto && fotos.length >= 4 && libres.length ? libres[0] : null;
  const resto = libres.filter((x) => x !== sobre);
  const sobran = Math.max(0, fotos.length - (sobre ? 1 : 0) - 3);
  const opiniones = resto.slice(resto.length - Math.min(nOpiniones, sobran, resto.length));
  const fuera = new Set([sobre, ...opiniones]);
  const o = { sobre, opiniones, props: [...fotos.filter(conNombre), ...fotos.filter((x) => !conNombre(x) && !fuera.has(x))] };
  REPARTO.set(c, o);
  return o;
}

/** El número de WhatsApp del enlace del negocio (para los formularios que abren WhatsApp con lo escrito). */
const numeroWa = (url) => (String(url || '').match(/^https:\/\/wa\.me\/(\d{8,15})/) || [])[1] || '';

export const opcion = {
  nombre: 'trato', letra: 'BG', indice: 50, titulo: 'Trato',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://gristrealty.com/',
  // La foto de la portada y al menos tres propiedades.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: blanco y negro con un solo color de la marca, aclarado hasta el brillo del amarillo del modelo
  // (botón de contacto y la sección de opiniones, siempre con letra negra). Si la marca es gris o negra, el amarillo.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#000000', primary: '#000000', muted: '#F3F3F1', banda: acento(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BG,
  urlFuentes: URL_FUENTES_BG,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaTrato({ titular: c.t.titular, subtitulo: '', foto: c.heroFoto, img: c.img, enPortada: c.enPortada, numero: numeroWa(c.d.wa), wa: c.wa, cta: c.t.cta }),
    secciones: (c, s) => {
      const { secServicios, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const rp = () => reparto(c, tes.length);
      const cifras = (c.conf.cifras || []).map(String).filter(Boolean);
      const sobre = comoSeccion('sobre', () => {
        const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) && !c.usadas.has(c.mat.fundador.url) ? c.mat.fundador : null;
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
        const texto = [c.t.subtitulo, c.t.sobre || c.conf.historia_corta || ''].filter(Boolean).join('\n\n');
        const html = sobreTrato({ titulo: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta ? texto : '', foto: f0 || rp().sobre, img: c.img, firma });
        return cifrasTrato({ cifras }) + html;
      });
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoTrato({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', texto: c.t.proceso_intro || '', pasos }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosTrato({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const trabajo = comoSeccion('trabajo', () => trabajoTrato({ titulo: c.T.trabajo, fotos: rp().props, img: c.img, waFoto: c.waFoto }));
      const resenas = comoSeccion('resenas', () => resenasTrato({ titulo: c.T.resenas, testimonios: tes, fotos: rp().opiniones, capturas: c.mat.resenas, img: c.img }));
      const equipo = comoSeccion('equipo', () => {
        const eq = c.mat.equipo.filter((x) => !c.usadas.has(x.url) && c.fueraDeGaleria(x) && !c.ub.trabajo.has(x.url));
        return equipoTrato({ titulo: c.T.equipo || 'Equipo', fotos: eq, img: c.img });
      });
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        return contactoTrato({ titulo: c.T.contacto, texto: 'Cada operación empieza con una plática y un plan claro. Cuéntanos qué buscas y te respondemos por WhatsApp.', numero: numeroWa(c.d.wa), wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre });
      });
      // Orden del modelo: cifras, quiénes somos y el método, servicios, opiniones y cierre; las propiedades (que el
      // modelo tiene en su buscador) van antes de las opiniones, y el equipo, las preguntas y el video antes del cierre.
      return [sobre, proceso, servicios, trabajo, resenas, equipo, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_TRATO,
    js: () => JS_TRATO,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      const marca = marcaTrato({ logoHTML: c.logoBarra, nombre: c.d.nombre });
      const frase = c.neg.ciudad ? `Confianza. Experiencia. ${c.neg.ciudad}.` : 'Confianza. Experiencia. Trato directo.';
      return retocarTrato(html, { marca, frase, navs: c.navs || [], wa: c.wa, tel: c.d.tel, email: ct.email, redes: redes(ct) });
    },
  },
};
