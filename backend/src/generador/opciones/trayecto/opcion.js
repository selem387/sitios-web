// Opción AZ "Trayecto" (generador/opciones/trayecto/trayecto.js), hecha solo a partir de www.nynomadsmoving.com.
import { PAR_AZ, URL_FUENTES_AZ, telefono, portadaTrayecto, sobreTrayecto, serviciosTrayecto, llamadoTrayecto, trabajoTrayecto, resenasTrayecto, procesoTrayecto, contactoTrayecto, marcaTrayecto, retocarTrayecto, JS_TRAYECTO, CSS_TRAYECTO } from './trayecto.js';
import { comoSeccion } from '../../giros/index.js';
import { conContraste } from '../../kit/color.js';
import { giroCorto, redes, fraseDe } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del azul marino? Si no (gris o negro), el marino del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.25 && l >= 0.08 && l <= 0.8;
}

/** El marino: el color de la marca oscurecido hasta el contraste del azul del modelo con blanco; si no es vivo, ese azul. */
export const marino = (base) => (vivo(base) ? conContraste(base, '#FFFFFF', 9) : '#08294D');

const REPARTO = new WeakMap();

export const opcion = {
  nombre: 'trayecto', letra: 'AZ', indice: 43, titulo: 'Trayecto',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.nynomadsmoving.com/',
  // La foto de la portada, la de "por qué elegirnos", la de la banda y las de trabajos.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: gris casi blanco, tarjetas blancas y el color de la marca (muy oscuro) donde el modelo usa su azul
  // marino; el amarillo de los trazos a mano es la firma de la plantilla. Si la marca es gris o negra, el marino del modelo.
  paleta: ({ base }) => ({ bg: '#F9FAFB', fg: '#151C24', primary: marino(base), muted: '#DCE4ED', banda: marino(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AZ,
  urlFuentes: URL_FUENTES_AZ,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const tes = testimoniosValidos(c.brief, c.mat);
      const tel = c.d.tel ? `Pide tu cotización sin compromiso o escríbenos al <a${c.wa}>${telefono(c.d.tel)}</a>.` : '';
      return portadaTrayecto({ titular: c.t.titular, subtitulo: c.t.subtitulo, extra: tel, foto: c.heroFoto, img: c.img, enPortada: c.enPortada, wa: c.wa, cta: c.t.cta, nota: 'Calificación de nuestros clientes', conResenas: tes.length > 0 });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const sinFund = !c.mat.fundador && !c.mat.equipo.some((x) => x.tipo === 'foto_fundador');
      const r = () => {
        if (REPARTO.has(c)) return REPARTO.get(c);
        // Se reparte una sola vez: la foto de "por qué elegirnos" (si no hay del fundador), la de la banda y el resto a trabajos.
        const hero = c.heroFoto?.url;
        const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
        const libres = [...fotos.filter((x) => !conNombre(x)), ...fotos.filter(conNombre)];
        const usadas = new Set();
        const tomar = () => { const x = libres.find((y) => !usadas.has(y)); if (x) usadas.add(x); return x || null; };
        const quedan = () => fotos.length - usadas.size;
        const o = { sobre: null, ll: null, mos: [] };
        if (sinFund && quedan() >= 4) o.sobre = tomar();
        if (quedan() >= 4) o.ll = tomar();
        o.mos = [...fotos.filter((x) => !usadas.has(x) && conNombre(x)), ...fotos.filter((x) => !usadas.has(x) && !conNombre(x))];
        REPARTO.set(c, o);
        return o;
      };
      const sobre = comoSeccion('sobre', () => {
        const otra = c.mat.equipo.find((x) => x.tipo === 'foto_fundador' && !c.usadas.has(x.url) && c.fueraDeGaleria(x));
        const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
        const fund = f0 && c.usadas.has(f0.url) ? (otra || null) : (f0 || otra || null);
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
        return sobreTrayecto({ titulo: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta || '', firma, foto: fund || r().sobre, cifras: (c.conf.cifras || []).map(String).filter(Boolean), img: c.img, wa: c.wa, cta: c.t.cta });
      });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosTrayecto({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const llamado = comoSeccion('llamado', () => llamadoTrayecto({ titulo: '¿Listo para dar el siguiente paso?', texto: fraseDe(c.t.subtitulo), foto: r().ll, img: c.img, wa: c.wa, cta: c.t.cta, nota: 'Calificación de nuestros clientes', conResenas: tes.length > 0 }));
      const trabajo = comoSeccion('trabajo', () => trabajoTrayecto({ titulo: c.T.trabajo, fotos: r().mos, img: c.img, waFoto: c.waFoto }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoTrayecto({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const resenas = comoSeccion('resenas', () => resenasTrayecto({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        return contactoTrayecto({ titulo: c.T.contacto, texto: fraseDe(c.t.subtitulo), wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), zona: (c.brief.zona?.cobertura || []).join(' · '), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre });
      });
      return [sobre, secEquipo, servicios, llamado, trabajo, proceso, resenas, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_TRAYECTO,
    js: () => JS_TRAYECTO,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      const marca = marcaTrayecto({ logoHTML: c.logoBarra, nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 30) });
      return retocarTrayecto(html, { marca, navs: c.navs || [], wa: c.wa, cta: c.t.cta, tel: c.d.tel, email: ct.email, dir: direccionTexto(c.brief), redes: redes(ct), servicios: c.grupos.map((g) => g.nombre) });
    },
  },
};
