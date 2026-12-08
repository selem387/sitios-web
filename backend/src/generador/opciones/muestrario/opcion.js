// Opción AT "Muestrario" (generador/opciones/muestrario/muestrario.js), hecha solo a partir de therenocentreop.au.
import { PAR_AT, URL_FUENTES_AT, MAX_TARJETAS, portadaMuestrario, mosaicoMuestrario, serviciosMuestrario, procesoMuestrario, resenasMuestrario, contactoMuestrario, cierreMuestrario, marcaMuestrario, retocarMuestrario, CSS_MUESTRARIO } from './muestrario.js';
import { comoSeccion } from '../../giros/index.js';
import { conContraste } from '../../kit/color.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del dorado? Si no (gris o negro), el dorado del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.25 && l >= 0.15 && l <= 0.8;
}

const REPARTO = new WeakMap();

export const opcion = {
  nombre: 'muestrario', letra: 'AT', indice: 39, titulo: 'Muestrario',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://therenocentreop.au/',
  // La foto alta de la portada, la chica encima y el mosaico de trabajos.
  requisitos: { fotosTotal: 5 },
  // Como el modelo: casi negro y crema, con el color de la marca donde el modelo usa su dorado (etiquetas, cursivas,
  // botón), aclarado para leerse sobre el negro. Si la marca es gris o negra, el dorado del modelo.
  paleta: ({ base }) => ({ bg: '#F6F3ED', fg: '#16171A', primary: '#16171A', muted: '#ECE6DD', banda: vivo(base) ? conContraste(base, '#16171A', 5, '#FFFFFF') : '#B48A4F' }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AT,
  urlFuentes: URL_FUENTES_AT,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const r = REPARTO.get(c) || (() => {
        // Se reparte aquí (la portada va primero): la foto chica, la del proceso, la del contacto, las de las tarjetas y el mosaico.
        const hero = c.heroFoto?.url;
        const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
        const libres = [...fotos.filter((x) => !conNombre(x)), ...fotos.filter(conNombre)];
        const usadas = new Set();
        const tomar = () => { const x = libres.find((y) => !usadas.has(y)); if (x) usadas.add(x); return x || null; };
        const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
        const o = { chica: null, pr: null, ct: null, sv: [], mos: [] };
        if (fotos.length >= 4) o.chica = tomar();
        if (pasos.length >= 3 && fotos.length >= 5) o.pr = tomar();
        if (fotos.length >= 6) o.ct = tomar();
        const ng = Math.min(c.grupos.length, MAX_TARJETAS);
        if (ng >= 2 && fotos.length - usadas.size - ng >= 3) for (let k = 0; k < ng; k++) o.sv.push(tomar());
        o.mos = [...fotos.filter((x) => !usadas.has(x) && conNombre(x)), ...fotos.filter((x) => !usadas.has(x) && !conNombre(x))];
        REPARTO.set(c, o);
        return o;
      })();
      const cifras = (c.conf?.cifras || []).map((x) => String(x).trim()).filter(Boolean);
      const etiqueta = [giroCorto(c.neg.giro_texto, 60), c.neg.ciudad].filter(Boolean).join(', ');
      return portadaMuestrario({ etiqueta, titular: c.t.titular, subtitulo: c.t.subtitulo, cta: c.t.cta, wa: c.wa, foto: c.heroFoto, chica: r.chica, img: c.img, enPortada: c.enPortada, cifras, segundo: r.mos.length ? ['#trabajo', `Ver ${c.T.trabajo.toLowerCase()}`] : ['#contacto', 'Visítanos'], etiquetaFoto: 'Trabajo terminado' });
    },
    secciones: (c, s) => {
      const { secServicios, secSobre, secEquipo, secFaq, secVideo } = s;
      const r = () => REPARTO.get(c) || { chica: null, pr: null, ct: null, sv: [], mos: [] };
      const ciudad = c.neg.ciudad || '';
      const trabajo = comoSeccion('trabajo', () => mosaicoMuestrario({ etiqueta: giroCorto(c.neg.giro_texto, 60) || c.T.trabajo, titulo: c.T.trabajo, texto: c.t.subtitulo, fotos: r().mos, img: c.img, waFoto: c.waFoto }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosMuestrario({ etiqueta: c.T.servicios, titulo: ciudad ? `${c.T.servicios} en ${ciudad}` : c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos.slice(0, 12), fotos: r().sv, img: c.img, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoMuestrario({ etiqueta: 'Cómo trabajamos', titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos, foto: r().pr, img: c.img }));
      const resenas = comoSeccion('resenas', () => resenasMuestrario({ titulo: c.T.resenas, testimonios: testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() })), capturas: c.mat.resenas, img: c.img }));
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        return contactoMuestrario({ etiqueta: 'Visítanos', titulo: ciudad ? `${c.T.contacto} en ${ciudad}` : c.T.contacto, wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief) || (c.brief.zona?.cobertura || []).join(' · '), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, redes: redes(ct), foto: r().ct, img: c.img, nombre: c.d.nombre });
      });
      const cierre = comoSeccion('cierre', () => cierreMuestrario({ etiqueta: 'Agenda tu visita', titulo: 'Hagamos realidad el espacio que imaginas', texto: c.t.subtitulo, wa: c.wa, cta: c.t.cta }));
      return [trabajo, proceso, servicios, secSobre, secEquipo, resenas, secFaq, secVideo, contacto, cierre];
    },
    claseHtml: 'fx-none',
    css: CSS_MUESTRARIO,
    final: (html, c) => retocarMuestrario(html, { marca: marcaMuestrario({ logoHTML: c.logoBarra, nombre: c.d.nombre }), navs: c.navs || [], wa: c.wa, tel: c.d.tel, cta: c.t.cta, linea: [typeof c.brief.contacto?.horarios === 'string' ? c.brief.contacto.horarios : '', direccionTexto(c.brief)].filter(Boolean).join(' · ') }),
  },
};
