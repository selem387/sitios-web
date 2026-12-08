// Opción BK "Columpio" (generador/opciones/columpio/columpio.js), hecha solo a partir de beampediatricdentalstudio.com.
import { PAR_BK, URL_FUENTES_BK, portadaColumpio, sobreColumpio, manifiestoColumpio, serviciosColumpio, procesoColumpio, resenasColumpio, trabajoColumpio, cierreColumpio, contactoColumpio, marcaColumpio, retocarColumpio, JS_COLUMPIO, CSS_COLUMPIO } from './columpio.js';
import { comoSeccion } from '../../giros/index.js';
import { redes, giroCorto } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el pastel? Si no (gris o negro), el gris rosado del mural del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.15 && l >= 0.1 && l <= 0.85;
}

/** Tono, saturación y luz de un color #RRGGBB. */
function hsl(hex) {
  const h = String(hex).replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = d / (1 - Math.abs(2 * l - 1));
  const t = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [t * 60, s, l];
}

/** Color #RRGGBB a partir de tono, saturación y luz. */
function deHsl(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** El pastel de los círculos sin foto: el tono de la marca, muy claro (letra negra encima). Si la marca es gris, el rosa
 *  empolvado del mural del modelo. */
export function pastel(base) {
  if (!vivo(base)) return '#EBD3CF';
  const [h, s] = hsl(base);
  return deHsl(h, Math.min(Math.max(s, 0.45), 0.7), 0.86);
}

/** Las píldoras: el color de la marca (llega oscurecido con contraste para letra blanca); si es gris, negro como el modelo. */
export const boton = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#111111');

const REPARTO = new WeakMap();

/** Se reparte una sola vez, en el orden de importancia del modelo: la foto rectangular de "sobre", la del manifiesto,
 *  los círculos de los servicios (solo si alcanzan para todos), las dos de la banda de opiniones, la del cierre y la
 *  redonda del pie. Lo que sobra va a "nuestro espacio", con las que traen nombre primero. */
function reparto(c, hay) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = [...fotos.filter((x) => !conNombre(x)), ...fotos.filter(conNombre)];
  const usadas = new Set();
  const quedan = () => libres.filter((x) => !usadas.has(x)).length;
  const tomar = () => { const x = libres.find((y) => !usadas.has(y)); if (x) usadas.add(x); return x || null; };
  const o = { rect: null, manif: null, sv: [], resIzq: null, resDer: null, cierre: null, pie: null };
  if (hay.sobre) o.rect = tomar();
  if (hay.manif) o.manif = tomar();
  if (hay.sv && quedan() >= hay.sv + 2) for (let k = 0; k < hay.sv; k++) o.sv.push(tomar());
  if (hay.res) { o.resDer = tomar(); if (quedan() >= 3) o.resIzq = tomar(); }
  if (quedan() >= 2) o.cierre = tomar();
  if (!hay.circPie && quedan() >= 1) o.pie = tomar();
  o.espacio = [...fotos.filter((x) => !usadas.has(x) && conNombre(x)), ...fotos.filter((x) => !usadas.has(x) && !conNombre(x))];
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'columpio', letra: 'BK', indice: 54, titulo: 'Columpio',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://beampediatricdentalstudio.com/',
  // La foto de la portada, la de "sobre", la del manifiesto y al menos una más.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: gris muy claro, texto negro y casi sin color; el color de la marca va en las píldoras (el negro del
  // modelo) y un pastel de la marca en los círculos sin foto. Si la marca es gris o negra, píldoras negras.
  paleta: ({ base }) => ({ bg: '#F5F5F5', fg: '#111111', primary: boton(base), muted: '#F5F5F5', banda: pastel(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BK,
  urlFuentes: URL_FUENTES_BK,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const texto = c.t.sobre || c.conf.historia_corta || '';
      return portadaColumpio({ titular: c.t.titular, foto: c.heroFoto, img: c.img, enPortada: c.enPortada, boton: texto ? { ancla: 'sobre', texto: c.T.sobre } : { ancla: 'contacto', texto: c.T.contacto } });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const textoSobre = c.t.sobre || c.conf.historia_corta || '';
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const ct = c.brief.contacto || {};
      const ig = redes(ct).find(([n]) => n === 'Instagram')?.[1] || '';
      const rp = () => reparto(c, { sobre: !!textoSobre, manif: !!c.t.subtitulo, sv: c.grupos.length <= 6 ? c.grupos.length : 0, res: tes.length > 0, circPie: false });
      const sobre = comoSeccion('sobre', () => {
        const circ = f0 && !c.usadas.has(f0.url) ? f0 : null;
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
        const man = manifiestoColumpio({ texto: c.t.subtitulo, foto: rp().manif, img: c.img, boton: { ancla: rp().espacio.length ? 'trabajo' : 'contacto', texto: rp().espacio.length ? (c.T.trabajo || 'Conoce el espacio') : c.t.cta } });
        return sobreColumpio({ titulo: c.T.sobre, texto: textoSobre, rect: rp().rect, circulo: circ, img: c.img, firma, boton: c.grupos.length ? { ancla: 'servicios', texto: c.T.servicios } : null }) + man;
      });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosColumpio({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, fotos: rp().sv, img: c.img, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoColumpio({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const resenas = comoSeccion('resenas', () => resenasColumpio({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, izq: rp().resIzq, der: rp().resDer, img: c.img, wa: c.wa, cta: c.t.cta }));
      const trabajo = comoSeccion('trabajo', () => trabajoColumpio({ titulo: c.T.trabajo, fotos: rp().espacio, img: c.img, waFoto: c.waFoto }));
      const contacto = comoSeccion('contacto', () => {
        const eq = c.mat.equipo.find((x) => !c.usadas.has(x.url) && c.fueraDeGaleria(x));
        const foto = rp().pie || eq || null;
        const otra = rp().espacio.length ? { href: '#trabajo', texto: c.T.trabajo } : ct.email ? { href: `mailto:${ct.email}`, texto: 'Escríbenos' } : null;
        const cierre = cierreColumpio({ foto: rp().cierre, img: c.img, wa: c.wa, cta: c.t.cta });
        return cierre + contactoColumpio({ titulo: c.T.contacto, nombre: c.d.nombre, dir: direccionTexto(c.brief), tel: c.d.tel, wa: c.wa, email: ct.email, horario: typeof ct.horarios === 'string' ? ct.horarios : '', ig, cta: c.t.cta, otra, foto, img: c.img });
      });
      // Orden del modelo: las dos fotos con el manifiesto, lo que nos hace distintos (servicios), el proceso con las mismas
      // tarjetas, la banda de opiniones, el espacio, equipo, preguntas, video y la foto final con el cierre en tres columnas.
      return [sobre, servicios, proceso, resenas, trabajo, secEquipo, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_COLUMPIO,
    js: () => JS_COLUMPIO,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      const ig = redes(ct).find(([n]) => n === 'Instagram')?.[1] || '';
      const marca = marcaColumpio({ logoHTML: c.logoBarra, nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 34) });
      return retocarColumpio(html, { marca, navs: c.navs || [], wa: c.wa, cta: c.t.cta, ig });
    },
  },
};
