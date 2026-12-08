// Opción AX "Bloque" (generador/opciones/bloque/bloque.js), hecha solo a partir de infinitybuilt.com.au.
import { PAR_AX, URL_FUENTES_AX, logotipo, portadaBloque, proyectosBloque, serviciosBloque, resenasBloque, sobreBloque, procesoBloque, citaBloque, contactoBloque, retocarBloque, JS_BLOQUE, CSS_BLOQUE } from './bloque.js';
import { comoSeccion } from '../../giros/index.js';
import { tono } from '../../kit/color.js';
import { giroCorto, redes, fraseDe } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para teñir el fondo pastel? Si no (gris o negro), el verde pastel del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.2 && l >= 0.1 && l <= 0.85;
}

/** El fondo: el tono de la marca llevado a la luz y la saturación del verde pastel del modelo (#E7F1DB). */
export const pastel = (base) => (vivo(base) ? tono(base, 0.9, 0.3, 0.5) : '#E7F1DB');

const REPARTO = new WeakMap();

export const opcion = {
  nombre: 'bloque', letra: 'AX', indice: 42, titulo: 'Bloque',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://infinitybuilt.com.au/',
  // La foto de la portada, la grande de servicios, el carrusel de proyectos y las de las bandas.
  requisitos: { fotosTotal: 5 },
  // Como el modelo: fondo pastel (con el tono de la marca), tinta casi negra, bandas casi negras y una gris verdosa.
  // Si la marca es gris o negra, el verde pastel del modelo.
  paleta: ({ base }) => ({ bg: pastel(base), fg: '#272727', primary: '#272727', muted: '#898F8C', banda: pastel(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AX,
  urlFuentes: URL_FUENTES_AX,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const lead = c.conf?.historia_corta || '';
      const etiqueta = [giroCorto(c.neg.giro_texto, 40), c.neg.ciudad].filter(Boolean).join(' en ');
      return portadaBloque({ nombre: c.d.nombre, titular: c.t.titular, etiqueta, lead, texto: c.t.subtitulo, foto: c.heroFoto, img: c.img, enPortada: c.enPortada, wa: c.wa, cta: c.t.cta });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      // Con dos o más opiniones, la primera va en grande sobre una foto (como la cita del director del modelo).
      const grande = tes.length >= 2 ? tes[0] : null;
      const r = () => {
        if (REPARTO.has(c)) return REPARTO.get(c);
        // Se reparte una sola vez: la foto grande de servicios, la de quiénes somos (si no hay del fundador), la del
        // proceso, la de la cita y el resto al carrusel (que conserva al menos tres).
        const hero = c.heroFoto?.url;
        const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
        const libres = [...fotos.filter((x) => !conNombre(x)), ...fotos.filter(conNombre)];
        const usadas = new Set();
        const tomar = () => { const x = libres.find((y) => !usadas.has(y)); if (x) usadas.add(x); return x || null; };
        const quedan = () => fotos.length - usadas.size;
        const o = { sv: null, sobre: null, pc: null, cita: null, car: [] };
        if (c.grupos.length && quedan() >= 2) o.sv = tomar();
        if (quedan() >= 4) o.sobre = tomar();
        if (pasos.length >= 3 && quedan() >= 5) o.pc = tomar();
        if (grande && quedan() >= 5) o.cita = tomar();
        o.car = [...fotos.filter((x) => !usadas.has(x) && conNombre(x)), ...fotos.filter((x) => !usadas.has(x) && !conNombre(x))];
        REPARTO.set(c, o);
        return o;
      };
      const giro = giroCorto(c.neg.giro_texto, 40);
      const ciudad = c.neg.ciudad || '';
      const trabajo = comoSeccion('trabajo', () => proyectosBloque({ etiqueta: [giro, ciudad].filter(Boolean).join(' · ') || 'Proyectos', titulo: c.T.trabajo, fotos: r().car, img: c.img, waFoto: c.waFoto, tipo: giro || 'Proyecto' }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosBloque({ etiqueta: c.t.servicios_intro || c.grupos.map((g) => g.nombre).join(', '), titulo: c.T.servicios, grupos: c.grupos, foto: r().sv, img: c.img, waFoto: c.waFoto, precios: c.mostrarPrecios, enlace: r().car.length ? [`Ver ${c.T.trabajo.toLowerCase()}`, ' href="#trabajo"'] : null });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const resenas = comoSeccion('resenas', () => resenasBloque({ etiqueta: 'Lo que dicen nuestros clientes', titulo: c.T.resenas, testimonios: grande ? tes.slice(1) : tes, capturas: c.mat.resenas, img: c.img, wa: c.wa, cta: c.t.cta }));
      const sobre = comoSeccion('sobre', () => {
        const otra = c.mat.equipo.find((x) => x.tipo === 'foto_fundador' && !c.usadas.has(x.url) && c.fueraDeGaleria(x));
        const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
        const fund = f0 && c.usadas.has(f0.url) ? (otra || null) : (f0 || otra || null);
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
        return sobreBloque({ etiqueta: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta || '', firma, foto: fund || r().sobre, img: c.img, cifras: (c.conf.cifras || []).map(String).filter(Boolean) });
      });
      const proceso = comoSeccion('proceso', () => procesoBloque({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos, foto: r().pc, img: c.img }));
      const cita = comoSeccion('cita', () => (grande ? citaBloque({ texto: grande.texto, nombre: grande.nombre, foto: r().cita, img: c.img }) : ''));
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        return contactoBloque({ titulo: c.T.contacto, texto: fraseDe(c.t.subtitulo), wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), zona: (c.brief.zona?.cobertura || []).join(' · '), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre });
      });
      return [trabajo, servicios, resenas, sobre, secEquipo, proceso, cita, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_BLOQUE,
    js: () => JS_BLOQUE,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      const logo = logotipo({ logoHTML: c.logoBarra, nombre: c.d.nombre });
      return retocarBloque(html, { logo, logoPie: logo, navs: c.navs || [], wa: c.wa, cta: c.t.cta, tel: c.d.tel, email: ct.email, dir: direccionTexto(c.brief), redes: redes(ct) });
    },
  },
};
