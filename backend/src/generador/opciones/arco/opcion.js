// Opción AO "Arco" (generador/opciones/arco/arco.js), hecha solo a partir de iresrenovation.fr.
import { PAR_AO, URL_FUENTES_AO, MAX_FOTOS_SV, portadaArco, serviciosArco, proyectosArco, contactoArco, retocarArco, JS_ARCO, CSS_ARCO } from './arco.js';
import { comoSeccion } from '../../giros/index.js';
import { conContraste } from '../../kit/color.js';
import { mezclar, contraste } from '../../../entrevista/tema.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del arena? Si no (gris o negro), se usa el arena del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.2 && l >= 0.15 && l <= 0.8;
}

/** El color de la marca aclarado hasta el tono del arena del modelo (contraste cercano a 2.7 con blanco). */
export function arena(base) {
  let x = conContraste(base, '#FFFFFF', 2.4);
  for (let i = 0; i < 12 && contraste(mezclar(x, '#FFFFFF', 0.08), '#FFFFFF') >= 2.7; i++) x = mezclar(x, '#FFFFFF', 0.08);
  return x;
}

export const opcion = {
  nombre: 'arco', letra: 'AO', indice: 36, titulo: 'Arco',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://iresrenovation.fr/',
  // La foto ancha de la portada, fotos junto a los servicios y las de proyectos.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: blanco, tinta azul marino y el color de la marca donde el modelo usa su arena (etiquetas, trazos y
  // el bloque de contacto con letra blanca). Si la marca es gris o negra, el arena del modelo.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#132941', primary: '#132941', muted: '#EEF8FC', banda: vivo(base) ? arena(base) : '#B79F83' }),
  // Sigue el orden del modelo: presentación, servicios, proyectos, banda azul (ventajas, clientes, preguntas), contacto.
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AO,
  urlFuentes: URL_FUENTES_AO,
  conFotoPrincipal: true,
  cssRevision: '.ar-gigante-in{animation:none!important}.l-arco .sobre .historia .ar-w{opacity:1!important}',
  plantilla: {
    portada: (c) => {
      const desde = (c.conf?.cifras || []).map(String).find((x) => /^desde\b/i.test(x.trim()));
      const etiqueta = desde || [giroCorto(c.neg.giro_texto, 36), c.neg.ciudad].filter(Boolean).join(' · ');
      return portadaArco({ etiqueta, titular: c.t.titular, subtitulo: c.t.subtitulo, foto: c.heroFoto, img: c.img, enPortada: c.enPortada });
    },
    secciones: (c, s) => {
      const { listaTrabajo, secServicios, secSobre, secEquipo, secResenas, secProceso, secFaq, secVideo } = s;
      // Las fotos se reparten una sola vez: hasta 3 junto a los servicios (sin nombre primero) y el resto a proyectos.
      let reparto = null;
      const repartir = () => {
        if (reparto) return reparto;
        const hero = c.heroFoto?.url;
        const fotos = listaTrabajo().filter((x) => x?.url && x.url !== hero).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        const sinNombre = fotos.filter((x) => !(x.tipo === 'foto_producto' && x.nombre));
        const n = c.grupos.length ? Math.min(MAX_FOTOS_SV, Math.ceil(c.grupos.length / 2), Math.max(0, fotos.length - 2)) : 0;
        const sv = [...sinNombre, ...fotos.filter((x) => !sinNombre.includes(x))].slice(0, n);
        reparto = { sv, pr: fotos.filter((x) => !sv.includes(x)) };
        return reparto;
      };
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosArco({ titulo: c.T.servicios, grupos: c.grupos, fotos: repartir().sv, img: c.img, inicial: String(c.d.nombre || '').trim().charAt(0).toUpperCase(), precios: c.mostrarPrecios });
        // Catálogos o documentos del cliente: van con la sección del kit, debajo.
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const proyectos = comoSeccion('trabajo', () => proyectosArco({ titulo: c.T.trabajo, fotos: repartir().pr, img: c.img, waFoto: c.waFoto, wa: c.wa, boton: c.t.cta }));
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        return contactoArco({ titulo: c.T.contacto, wa: c.wa, boton: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief) || (c.brief.zona?.cobertura || []).join(' · '), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, redes: redes(ct) });
      });
      return [secSobre, secEquipo, servicios, proyectos, secProceso, secResenas, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_ARCO,
    js: () => JS_ARCO,
    final: (html, c) => retocarArco(html, { nombre: c.d.nombre, lugar: [c.neg.ciudad, c.brief.contacto?.direccion?.estado].filter(Boolean).join(', '), wa: c.wa, cta: c.t.cta, navs: c.navs || [], contacto: c.T.contacto }),
  },
};
