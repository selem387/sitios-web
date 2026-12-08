// Opción AQ "Cauce" (generador/opciones/cauce/cauce.js), hecha solo a partir de www.metoliusriversolutions.com.
import { PAR_AQ, URL_FUENTES_AQ, portadaCauce, serviciosCauce, credencialesCauce, procesoCauce, trabajoCauce, contactoCauce, marcaCauce, retocarCauce, JS_CAUCE, CSS_CAUCE } from './cauce.js';
import { comoSeccion } from '../../giros/index.js';
import { conContraste } from '../../kit/color.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para la banda y los botones? Si no (gris o negro), el azul del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.35 && l >= 0.2 && l <= 0.7;
}

const REPARTO = new WeakMap();

export const opcion = {
  nombre: 'cauce', letra: 'AQ', indice: 38, titulo: 'Cauce',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.metoliusriversolutions.com/',
  // La foto de la portada (recortada con la forma), la del proceso y el carrusel de trabajos.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: verde casi negro, crema, gris claro, mostaza y oliva; el color de la marca donde el modelo usa su
  // azul cobalto (banda de credenciales, botones, líneas finas), con letra blanca encima. Si es gris o negro, el azul.
  paleta: ({ base }) => ({ bg: '#293229', fg: '#F3F1ED', primary: '#F3F1ED', muted: '#323C32', banda: vivo(base) ? conContraste(base, '#FFFFFF', 4.5) : '#0A4CC2' }),
  temaOscuro: true,
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AQ,
  urlFuentes: URL_FUENTES_AQ,
  conFotoPrincipal: true,
  cssRevision: 'body.l-cauce .cc-barra{position:relative!important}',
  plantilla: {
    portada: (c) => {
      const tes = testimoniosValidos(c.brief, c.mat)[0] || null;
      return portadaCauce({ etiqueta: giroCorto(c.neg.giro_texto, 40), titular: c.t.titular, subtitulo: c.t.subtitulo, cta: c.t.cta, wa: c.wa, foto: c.heroFoto, img: c.img, enPortada: c.enPortada, testimonio: tes && String(tes.texto).length <= 220 ? tes : null });
    },
    secciones: (c, s) => {
      const { listaTrabajo, secServicios, secSobre, secEquipo, secResenas, secFaq, secVideo } = s;
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const repartir = () => {
        if (REPARTO.has(c)) return REPARTO.get(c);
        const hero = c.heroFoto?.url;
        const fotos = listaTrabajo().filter((x) => x?.url && x.url !== hero).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
        const pr = pasos.length >= 3 && fotos.length >= 3 ? (fotos.find((x) => !conNombre(x)) || fotos[0]) : null;
        const resto = fotos.filter((x) => x !== pr);
        const r = { pr, car: [...resto.filter(conNombre), ...resto.filter((x) => !conNombre(x))] };
        REPARTO.set(c, r);
        return r;
      };
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosCauce({ titulo: c.T.servicios, intro: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const cifras = (c.conf?.cifras || []).map((x) => String(x).trim()).filter(Boolean).slice(0, 4);
      const cred = comoSeccion('credenciales', () => credencialesCauce({ titulo: 'Por qué confiar en nosotros', texto: '', cifras }));
      const proceso = comoSeccion('proceso', () => procesoCauce({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', etiqueta: giroCorto(c.neg.giro_texto, 40) || 'Cómo trabajamos', pasos, foto: repartir().pr, img: c.img, wa: c.wa, cta: c.t.cta }));
      const trabajo = comoSeccion('trabajo', () => trabajoCauce({ titulo: c.T.trabajo, texto: '', fotos: repartir().car, img: c.img, waFoto: c.waFoto, wa: c.wa, cta: c.t.cta }));
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        return contactoCauce({ titulo: c.T.contacto, texto: c.t.subtitulo, wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief) || (c.brief.zona?.cobertura || []).join(' · '), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, redes: redes(ct) });
      });
      return [servicios, cred, proceso, secSobre, secEquipo, trabajo, secResenas, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_CAUCE,
    js: () => JS_CAUCE,
    final: (html, c) => retocarCauce(html, { marca: marcaCauce({ logoHTML: c.logoBarra, nombre: c.d.nombre }), navs: c.navs || [], wa: c.wa, tel: c.d.tel, cta: c.t.cta, nombre: c.d.nombre }),
  },
};
