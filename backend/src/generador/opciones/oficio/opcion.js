// Opción AW "Oficio" (generador/opciones/oficio/oficio.js), hecha solo a partir de www.laurencemcintosh.co.uk.
import { PAR_AW, URL_FUENTES_AW, MAX_SERVICIOS, anio, portadaOficio, serviciosOficio, trabajoOficio, sobreOficio, procesoOficio, resenasOficio, contactoOficio, retocarOficio, JS_OFICIO, CSS_OFICIO } from './oficio.js';
import { comoSeccion } from '../../giros/index.js';
import { tono } from '../../kit/color.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para dar su tono a la tinta? Si no (gris o negro), el café del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.2 && l >= 0.1 && l <= 0.85;
}

/** La tinta: el tono de la marca llevado a la luz y la saturación del café del modelo (#573E30), legible sobre el gris claro. */
export const tinta = (base) => (vivo(base) ? tono(base, 0.27, 0.22, 0.4) : '#573E30');

const REPARTO = new WeakMap();

export const opcion = {
  nombre: 'oficio', letra: 'AW', indice: 41, titulo: 'Oficio',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.laurencemcintosh.co.uk/',
  // La foto del titular, la de la segunda ficha, las de servicios y trabajos y la de la banda de contacto.
  requisitos: { fotosTotal: 5 },
  // Como el modelo: papel gris muy claro y una sola tinta para todo, que toma el tono de la marca con la luz y la
  // saturación del café de la referencia. Si la marca es gris o negra, el café del modelo.
  paleta: ({ base }) => ({ bg: '#F3F3F3', fg: tinta(base), primary: tinta(base), muted: '#E9E7E4', banda: tinta(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AW,
  urlFuentes: URL_FUENTES_AW,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const r = REPARTO.get(c) || (() => {
        // Se reparte aquí (la portada va primero): la segunda ficha, la banda de contacto, las de servicios y el resto a trabajos.
        const hero = c.heroFoto?.url;
        const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
        const libres = [...fotos.filter((x) => !conNombre(x)), ...fotos.filter(conNombre)];
        const usadas = new Set();
        const tomar = () => { const x = libres.find((y) => !usadas.has(y)); if (x) usadas.add(x); return x || null; };
        const quedan = () => fotos.length - usadas.size;
        const o = { port: null, banda: null, sv: [], mos: [] };
        if (quedan() >= 1) o.port = tomar();
        if (quedan() >= 3) o.banda = tomar();
        const ng = Math.min(c.grupos.length, MAX_SERVICIOS);
        for (let k = 0; k < ng && quedan() > 3; k++) o.sv.push(tomar());
        o.mos = [...fotos.filter((x) => !usadas.has(x) && conNombre(x)), ...fotos.filter((x) => !usadas.has(x) && !conNombre(x))];
        REPARTO.set(c, o);
        return o;
      })();
      const etiqueta = [giroCorto(c.neg.giro_texto, 40), c.neg.ciudad].filter(Boolean).join(' · ');
      return portadaOficio({ nombre: c.d.nombre, logoHTML: c.logoBarra, titular: c.t.titular, etiqueta, subtitulo: c.t.subtitulo, foto: c.heroFoto, foto2: r.port, img: c.img, enPortada: c.enPortada, masSobre: ['Más', ' href="#sobre"'], masTrabajo: r.mos.length ? ['Más', ' href="#trabajo"'] : ['Más', c.wa] });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const r = () => REPARTO.get(c) || { port: null, banda: null, sv: [], mos: [] };
      const giro = giroCorto(c.neg.giro_texto, 40);
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosOficio({ etiqueta: 'Servicio', seccion: giro, titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, fotos: r().sv, img: c.img, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const trabajo = comoSeccion('trabajo', () => trabajoOficio({ etiqueta: giro || 'Proyecto', titulo: c.T.trabajo, fotos: r().mos, img: c.img, waFoto: c.waFoto }));
      const sobre = comoSeccion('sobre', () => {
        // La foto del fundador, como la pone el kit: si ya salió en la portada, otra suya o ninguna.
        const otra = c.mat.equipo.find((x) => x.tipo === 'foto_fundador' && !c.usadas.has(x.url) && c.fueraDeGaleria(x));
        const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
        const foto = f0 && c.usadas.has(f0.url) ? (otra || null) : (f0 || otra || null);
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
        return sobreOficio({ titulo: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta || '', firma, foto, cifras: (c.conf.cifras || []).map(String).filter(Boolean), img: c.img });
      });
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoOficio({ etiqueta: 'Cómo trabajamos', titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const resenas = comoSeccion('resenas', () => resenasOficio({ etiqueta: 'Opinión de cliente', titulo: c.T.resenas, testimonios: testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() })), capturas: c.mat.resenas, img: c.img }));
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        return contactoOficio({ titulo: c.T.contacto, texto: c.t.subtitulo, wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), zona: (c.brief.zona?.cobertura || []).join(' · '), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, foto: r().banda, img: c.img, nombre: c.d.nombre });
      });
      return [servicios, trabajo, sobre, secEquipo, proceso, resenas, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_OFICIO,
    js: () => JS_OFICIO,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      return retocarOficio(html, { nombre: c.d.nombre, navs: c.navs || [], wa: c.wa, cta: c.t.cta, tel: c.d.tel, email: ct.email, redes: redes(ct), servicios: c.grupos.map((g) => g.nombre), anio: anio(c.conf?.cifras || []), ciudad: c.neg.ciudad || '' });
    },
  },
};
