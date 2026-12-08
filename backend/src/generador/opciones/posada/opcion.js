// Opción BZ "Posada" (generador/opciones/posada/posada.js), hecha solo a partir de mosshotel.com.au.
import { PAR_BZ, URL_FUENTES_BZ, portadaPosada, sobrePosada, serviciosPosada, trabajoPosada, resenasPosada, procesoPosada, alrededorPosada, contactoPosada, retocarPosada, JS_POSADA, CSS_POSADA } from './posada.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

const hsl = (hex) => {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return { h: 0, s: 0, l, c: 0 };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return { h, s, l, c: d };
};
const hex = ({ h, s, l }) => {
  const f = (n) => { const k = (n + h / 30) % 12; const a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
};

/** ¿El color tiene croma suficiente para el papel del verde musgo? Si no (gris o negro), el verde del modelo. */
export function vivo(base) {
  const x = hsl(base);
  return !!x && x.c > 0.2 && x.s >= 0.15 && x.l >= 0.06 && x.l <= 0.85;
}

/** El verde musgo del modelo hecho con la marca (botones y banda); la plantilla lo oscurece para leerse sobre blanco. */
export const musgo = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#3E5748');

/** El verde claro de las etiquetas: la marca aclarada en HSL con su mismo tono y poca saturación. */
export function etiquetas(base) {
  const x = hsl(musgo(base));
  return hex({ h: x.h, s: Math.min(0.32, Math.max(0.18, x.s)), l: 0.6 });
}

const REPARTO = new WeakMap();

/** Se reparte una sola vez. La portada lleva la principal; cada habitación, la foto con su nombre (o una libre) si
 *  alcanzan para todas y al mosaico le quedan cuatro; la presentación, dos libres (la de quien atiende primero) y la banda
 *  verde una, si al mosaico le quedan cuatro. Lo demás, al mosaico. */
function reparto(c, { conAlrededor }) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && x.url !== f0?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const llano = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const tomadas = new Set();
  const libres = () => fotos.filter((x) => !tomadas.has(x));
  const toma = () => { if (libres().length < 5) return null; const l = libres().filter((x) => !conNombre(x))[0] || null; if (l) tomadas.add(l); return l; };
  const o = { portada: hero, cuartos: [], sobre: null, sobre2: f0, verde: null };
  const gs = c.grupos.slice(0, 9);
  if (gs.length && libres().length >= gs.length + 4) {
    for (const g of gs) {
      const n = llano(g.nombre);
      const f = libres().find((x) => conNombre(x) && (llano(x.nombre).includes(n) || n.includes(llano(x.nombre)))) || libres().find((x) => !conNombre(x)) || libres()[0];
      tomadas.add(f); o.cuartos.push(f);
    }
  }
  o.sobre = toma();
  if (!o.sobre2) o.sobre2 = toma();
  if (conAlrededor) o.verde = toma();
  o.galeria = [...libres().filter(conNombre), ...libres().filter((x) => !conNombre(x))];
  if (!hero) o.portada = o.galeria.shift() || null;
  REPARTO.set(c, o);
  return o;
}

/** Primera oración (sin cortar en "Lic.", "Sr." y otras abreviaturas); vacío si pasa de 140 caracteres. */
function primeraOracion(texto) {
  const t = String(texto || '').trim();
  const re = /[.!?](?=\s+[¿¡"“(]?[A-ZÁÉÍÓÚÑ])|[.!?]$/g;
  let m;
  while ((m = re.exec(t))) {
    if (/(^|\s)(Dr|Dra|Lic|Ing|Arq|Sr|Sra|C|No|Av|Col)$/i.test(t.slice(0, m.index))) continue;
    const o = t.slice(0, m.index + 1);
    return o.length <= 140 ? o : '';
  }
  return t.length <= 140 ? t : '';
}

export const opcion = {
  nombre: 'posada', letra: 'BZ', indice: 69, titulo: 'Posada',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://mosshotel.com.au/',
  // La foto de la portada y al menos tres para el mosaico.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: carbón, menta pálida y blanco; la marca hace el papel del verde musgo (botones y banda) y, aclarada,
  // el de las etiquetas; la menta se tiñe con ella.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#231F20', primary: musgo(base), muted: '#EEF3EA', banda: etiquetas(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BZ,
  urlFuentes: URL_FUENTES_BZ,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const conAlrededor = !!primeraOracion(c.brief.oferta?.diferenciador || '');
      const rp = reparto(c, { conAlrededor });
      const etiqueta = [giroCorto(c.neg.giro_texto, 40), c.neg.ciudad].filter(Boolean).join(' · ');
      const pildoras = [...(c.t.info || []), ...(c.conf.cifras || [])].map(String).filter((x) => x && x.length <= 34);
      return portadaPosada({ etiqueta, titular: c.t.titular, subtitulo: c.t.subtitulo, pildoras, foto: rp.portada, img: c.img, enPortada: c.enPortada, wa: c.wa, cta: c.t.cta, otro: c.grupos.length ? { href: '#servicios', texto: `Ver ${c.T.servicios.toLowerCase()}` } : null });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const dif = String(c.brief.oferta?.diferenciador || '').trim();
      const dif1 = primeraOracion(dif);
      const rp = () => reparto(c, { conAlrededor: !!dif1 });
      const ct = c.brief.contacto || {};
      const dir = direccionTexto(c.brief);
      const mapa = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dir ? `${c.d.nombre}, ${dir}` : c.d.nombre)}`;
      const lugar = c.neg.ciudad || '';
      const texto = String(c.t.sobre || c.conf.historia_corta || '').replace(/\r/g, '').trim();
      const hc = String(c.conf.historia_corta || '').trim();
      const usaHc = hc && hc.length <= 70 && !texto.startsWith(hc);
      const sobre = comoSeccion('sobre', () => sobrePosada({ etiqueta: [giroCorto(c.neg.giro_texto, 40), lugar].filter(Boolean).join(' en '), titulo: usaHc ? hc : c.T.sobre, texto, foto: rp().sobre, foto2: rp().sobre2, img: c.img, nota: `Nota 1.1 · ${lugar || c.d.nombre}`, direccion: dir, titulo2: usaHc ? c.T.sobre : c.d.nombre, faq: (c.brief.faq || []).length ? 'Preguntas frecuentes' : '' }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const n = c.grupos.length;
        const propio = serviciosPosada({ etiqueta: `${n} ${n === 1 ? 'opción' : 'opciones'}${lugar ? ` · ${lugar}` : ''}`, titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, fotos: rp().cuartos, img: c.img, waFoto: c.waFoto, precios: c.mostrarPrecios, lugar: c.d.nombre, wa: c.wa, cta: c.t.cta });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const trabajo = comoSeccion('trabajo', () => trabajoPosada({ etiqueta: c.d.nombre, titulo: c.T.trabajo, texto: '', fotos: rp().galeria, img: c.img, waFoto: c.waFoto }));
      const resenas = comoSeccion('resenas', () => resenasPosada({ etiqueta: 'Lo que dicen', titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img, lugar: '' }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoPosada({ titulo: c.t.proceso || c.T.proceso || 'Cómo reservar', pasos }));
      const alrededor = () => alrededorPosada({ etiqueta: lugar || c.d.nombre, titulo: dif1, texto: [dif.slice(dif1.length).trim(), (c.brief.zona?.cobertura || []).join(' · ')].filter(Boolean).join(' '), foto: rp().verde, img: c.img, mapa: dir ? mapa : '' });
      const contacto = comoSeccion('contacto', () => contactoPosada({ titulo: c.t.subtitulo ? primeraOracion(c.t.subtitulo).replace(/[.!]$/, '') || c.d.nombre : c.d.nombre, pregunta: c.T.contacto, nombre: c.d.nombre, dir, horario: typeof ct.horarios === 'string' ? ct.horarios : '', tel: c.d.tel, wa: c.wa, email: ct.email, cta: c.t.cta, otro: c.grupos.length ? { href: '#servicios', texto: `Ver ${c.T.servicios.toLowerCase()}` } : null, redes: redes(ct), mapa }));
      // Orden del modelo: la presentación en menta, las habitaciones, el mosaico en carbón, las opiniones, la banda verde
      // del entorno, las preguntas y el cierre con el pie; proceso, equipo y video donde el modelo no tiene sección.
      return [sobre, servicios, trabajo, resenas, proceso, alrededor, secFaq, secEquipo, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_POSADA,
    js: () => JS_POSADA,
    final: (html, c) => retocarPosada(html, { nombre: c.d.nombre, logoHTML: c.logoBarra, navs: c.navs || [], tel: c.d.tel, wa: c.wa, cta: c.t.cta }),
  },
};
