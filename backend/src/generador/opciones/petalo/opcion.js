// Opción BJ "Pétalo" (generador/opciones/petalo/petalo.js), hecha solo a partir de frauenarztpraxis-reisinger.de.
import { PAR_BJ, URL_FUENTES_BJ, portadaPetalo, cintaPetalo, sobrePetalo, serviciosPetalo, trabajoPetalo, procesoPetalo, resenasPetalo, equipoPetalo, contactoPetalo, marcaPetalo, retocarPetalo, JS_PETALO, CSS_PETALO, cifra } from './petalo.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del rosa? Si no (gris o negro), el rosa del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.15 && l >= 0.1 && l <= 0.85;
}

/** Mezcla dos colores #RRGGBB: k es cuánto del primero queda. */
export function mezcla(a, b, k) {
  const h = (x) => String(x).replace('#', '');
  const [x, y] = [h(a), h(b)];
  return `#${[0, 2, 4].map((i) => Math.round(parseInt(x.slice(i, i + 2), 16) * k + parseInt(y.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

const lum = (hex) => { const h = String(hex).replace('#', ''); const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrasteBlanco = (hex) => 1.05 / (lum(hex) + 0.05);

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

/** El rosa: la marca (llega oscurecida, con contraste ~4.6 con blanco) aclarada conservando su tono, con la saturación
 *  del rosa del modelo como mínimo, hasta un contraste cercano a 2.8 con blanco (el tono suave del #DB9A9E del modelo).
 *  Si la marca es gris o negra, un rosa como el del modelo. */
export function rosa(base) {
  if (!vivo(base)) return '#D48F94';
  const [h, s0, l0] = hsl(base);
  const s = Math.max(s0, 0.5);
  let l = l0, x = deHsl(h, s, l);
  while (contrasteBlanco(x) > 2.8 && l < 0.9) { l += 0.01; x = deHsl(h, s, l); }
  return x;
}
/** El rubor del fondo: el rosa con mucho blanco (como el #FEF7F7 del modelo). */
export const rubor = (base) => mezcla(rosa(base), '#FFFFFF', 0.07);

const REPARTO = new WeakMap();

/** Se reparte una sola vez: la segunda foto de la portada y la de quién te atiende (si no hay foto de la doctora o el
 *  doctor), cada una solo si al espacio le quedan al menos tres; el resto al espacio, con las que traen nombre primero. */
function reparto(c, hay) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = fotos.filter((x) => !conNombre(x));
  const o = { hero2: null, sobre: null };
  for (const clave of Object.keys(o)) {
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
  nombre: 'petalo', letra: 'BJ', indice: 53, titulo: 'Pétalo',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://frauenarztpraxis-reisinger.de/',
  // La foto de la portada, la segunda foto de la portada y al menos tres del espacio.
  requisitos: { fotosTotal: 5 },
  // Como el modelo: fondo rubor y la marca aclarada hasta el tono del rosa del modelo en titulares, cinta y tarjetas; el
  // verde olivo de los botones se queda fijo. Si la marca es gris o negra, el rosa del modelo.
  paleta: ({ base }) => ({ bg: rubor(base), fg: '#494334', primary: '#7D8A57', muted: rubor(base), banda: rosa(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BJ,
  urlFuentes: URL_FUENTES_BJ,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const texto = c.t.sobre || c.conf.historia_corta || '';
      const ante = c.neg.ciudad ? `En ${c.neg.ciudad}` : giroCorto(c.neg.giro_texto, 30);
      const rp = reparto(c, { hero2: true, sobre: !!texto && !f0 });
      return portadaPetalo({ ante, titular: c.t.titular, subtitulo: c.t.subtitulo, foto: c.heroFoto, foto2: rp.hero2, img: c.img, enPortada: c.enPortada, wa: c.wa, cta: c.t.cta });
    },
    secciones: (c, s) => {
      const { secServicios, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const textoSobre = c.t.sobre || c.conf.historia_corta || '';
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const rp = () => reparto(c, { hero2: true, sobre: !!textoSobre && !f0 });
      const cifras = (c.conf.cifras || []).map(String).filter(Boolean);
      const ct = c.brief.contacto || {};
      // La cinta: el giro con la ciudad y el horario; si hay cifras sin número, también corren.
      const avisos = [[giroCorto(c.neg.giro_texto, 30), c.neg.ciudad ? `en ${c.neg.ciudad}` : ''], ...(typeof ct.horarios === 'string' ? [['Horario', ct.horarios]] : []), ...cifras.filter((x) => !cifra(x)).slice(0, 2).map((x) => [x, ''])].filter(([g]) => g);
      const cinta = () => cintaPetalo({ avisos });
      const sobre = comoSeccion('sobre', () => {
        const fund = f0 && !c.usadas.has(f0.url) ? f0 : rp().sobre;
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol}` : ''}` : '';
        return sobrePetalo({ titulo: c.T.sobre, texto: textoSobre, foto: fund, img: c.img, firma });
      });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosPetalo({ titulo: c.T.servicios, texto: c.t.servicios_intro || 'Te acompañamos en cada etapa de tu vida, con información clara y el tiempo que necesitas en cada consulta.', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const trabajo = comoSeccion('trabajo', () => trabajoPetalo({ titulo: c.T.trabajo, texto: 'Cada espacio está pensado para que te sientas tranquila: luz natural, colores suaves y un trato cercano desde que llegas.', fotos: rp().espacio, img: c.img, waFoto: c.waFoto }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoPetalo({ titulo: c.t.proceso || c.T.proceso || 'Tu primera cita', pasos, cifras }));
      const resenas = comoSeccion('resenas', () => resenasPetalo({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const equipo = comoSeccion('equipo', () => {
        const eq = c.mat.equipo.filter((x) => !c.usadas.has(x.url) && c.fueraDeGaleria(x) && !c.ub.trabajo.has(x.url));
        return equipoPetalo({ titulo: c.T.equipo || 'Equipo', fotos: eq, img: c.img });
      });
      const contacto = comoSeccion('contacto', () => contactoPetalo({ titulo: c.T.contacto, wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre }));
      // Orden del modelo: cinta, quién te atiende con su cita, servicios en lista, el espacio, el proceso con las cifras,
      // opiniones y equipo; luego preguntas, video y el cierre con horario y mapa.
      return [cinta, sobre, servicios, trabajo, proceso, resenas, equipo, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_PETALO,
    js: () => JS_PETALO,
    final: (html, c) => {
      const marca = marcaPetalo({ logoHTML: c.logoBarra, nombre: c.d.nombre });
      return retocarPetalo(html, { marca, navs: c.navs || [], wa: c.wa, cta: c.t.cta });
    },
  },
};
