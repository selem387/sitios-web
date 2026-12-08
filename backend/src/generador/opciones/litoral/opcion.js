// Opción BC "Litoral" (generador/opciones/litoral/litoral.js), hecha solo a partir de hayproperty.co.nz.
import { PAR_BC, URL_FUENTES_BC, logotipoLitoral, portadaLitoral, destacadaLitoral, sobreLitoral, serviciosLitoral, trabajoLitoral, procesoLitoral, resenasLitoral, contactoLitoral, retocarLitoral, JS_LITORAL, CSS_LITORAL } from './litoral.js';
import { comoSeccion } from '../../giros/index.js';
import { redes, fraseDe } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del café arena? Si no (gris o negro), el del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.15 && l >= 0.12 && l <= 0.8;
}

/** El arena: el color de la marca (ya llega con contraste sobre blanco); si no es vivo, el café del modelo un poco más
 *  oscuro para que el texto chico se lea sobre el crema (#AF8259 tiene poco contraste). */
export const arena = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#946A42');

const REPARTO = new WeakMap();

/** Se reparte una sola vez: la destacada (una con nombre y otra), las dos panorámicas y el resto a propiedades. */
function reparto(c) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = fotos.filter((x) => !conNombre(x));
  const usadas = new Set();
  const tomar = () => { const x = libres.find((y) => !usadas.has(y)) || fotos.find((y) => !usadas.has(y)); if (x) usadas.add(x); return x || null; };
  const o = { dest: [], sobre: null, contacto: null, mos: [] };
  // Las panorámicas se llevan las fotos más apaisadas; la destacada, una con nombre y otra de las que quedan.
  const ancha = () => { const x = [...libres].filter((y) => !usadas.has(y)).sort((a, b) => (b.ancho / b.alto || 0) - (a.ancho / a.alto || 0))[0] || null; if (x) usadas.add(x); return x; };
  const primera = fotos.find(conNombre);
  const conDest = primera && fotos.length >= 7 && libres.length >= 3;
  if (fotos.length - (conDest ? 2 : 0) >= 3) o.sobre = ancha();
  if (fotos.length - usadas.size - (conDest ? 2 : 0) >= 4) o.contacto = ancha();
  if (conDest) { usadas.add(primera); o.dest = [primera, tomar()]; }
  o.mos = [...fotos.filter((x) => !usadas.has(x) && conNombre(x)), ...fotos.filter((x) => !usadas.has(x) && !conNombre(x))];
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'litoral', letra: 'BC', indice: 46, titulo: 'Litoral',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://hayproperty.co.nz/',
  // La foto de la portada, la panorámica de "quiénes somos" y al menos dos propiedades.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: crema y gris oscuro, con el color de la marca donde el modelo usa su café arena (logotipo, titulares
  // enormes, ligas) y en el bloque de la propiedad destacada. Si la marca es gris o negra, el café del modelo.
  paleta: ({ base }) => ({ bg: '#FFFDF0', fg: '#393839', primary: arena(base), muted: '#F6DE8A', banda: arena(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BC,
  urlFuentes: URL_FUENTES_BC,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const o = reparto(c);
      const logotipo = logotipoLitoral({ logoHTML: c.logoBarra, nombre: c.d.nombre });
      const dest = destacadaLitoral({ nombre: o.dest[0]?.nombre || '', texto: fraseDe(c.t.subtitulo), fotos: o.dest, img: c.img, waFoto: c.waFoto });
      return portadaLitoral({ logotipo, titular: c.t.titular, subtitulo: c.t.subtitulo, foto: c.heroFoto, img: c.img, enPortada: c.enPortada }) + dest;
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const sobre = comoSeccion('sobre', () => {
        const otra = c.mat.equipo.find((x) => x.tipo === 'foto_fundador' && !c.usadas.has(x.url) && c.fueraDeGaleria(x));
        const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
        const fund = f0 && c.usadas.has(f0.url) ? (otra || null) : (f0 || otra || null);
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
        return sobreLitoral({ titulo: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta || '', firma, foto: reparto(c).sobre || fund, img: c.img, wa: c.wa }) + (fund && reparto(c).sobre ? `<figure class="li-in li-fund">${c.img(fund)}</figure>` : '');
      });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosLitoral({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const trabajo = comoSeccion('trabajo', () => trabajoLitoral({ titulo: c.T.trabajo, fotos: reparto(c).mos, img: c.img, waFoto: c.waFoto, wa: c.wa }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoLitoral({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const resenas = comoSeccion('resenas', () => resenasLitoral({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        return contactoLitoral({ titulo: c.T.contacto, texto: fraseDe(c.t.subtitulo), wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), zona: (c.brief.zona?.cobertura || []).join(' · '), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre, foto: reparto(c).contacto, img: c.img });
      });
      return [sobre, secEquipo, trabajo, servicios, proceso, resenas, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_LITORAL,
    js: () => JS_LITORAL,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      const logotipo = logotipoLitoral({ logoHTML: c.logoBarra, nombre: c.d.nombre });
      return retocarLitoral(html, { logotipo, logoHTML: c.logoBarra, navs: c.navs || [], wa: c.wa, tel: c.d.tel, email: ct.email, dir: direccionTexto(c.brief), redes: redes(ct) });
    },
  },
};
