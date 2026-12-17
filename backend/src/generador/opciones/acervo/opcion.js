// Opción CI "Acervo" (generador/opciones/acervo/acervo.js), hecha solo a partir de www.nordiskamuseet.se/en.
import { PAR_CI, URL_FUENTES_CI, logoTextoAcervo, portadaAcervo, desde, datosAcervo, cursosAcervo, destacadoAcervo, sobreAcervo, pasosAcervo, opinionesAcervo, contactoAcervo, retocarAcervo, JS_ACERVO, CSS_ACERVO } from './acervo.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes, logoHTML } from '../../kit/utiles.js';
import { conContraste, sobre, tono } from '../../kit/color.js';
import { colorVivo, horasR } from '../../kit/datos_restaurante.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** Papel crudo; el color de la marca, profundo, hace de guinda (barra, portada y cierre) y, vivo, del naranja de la cinta. */
export function paletaAcervo({ base }) {
  const vivo = colorVivo(base) ? base : '#E0503A';
  const banda = conContraste(colorVivo(base) ? tono(base, 0.17, 0.35, 0.85) : '#4A0E1C', '#FFFFFF', 9);
  const primary = conContraste(vivo, '#FBF7F2', 4.5);
  return { bg: '#FBF7F2', fg: '#2A1A1C', primary, onPrimary: sobre(primary), accent: vivo, onAccent: sobre(vivo, '#FFFFFF', '#1A0E10'), muted: '#F1E8DE', banda, border: '#E2D8CC' };
}

/** Fotos sin usar (ni la de portada, que aquí va en la foto a todo el ancho), en el orden del contexto. */
const libres = (c) => [...c.fotosT, ...c.extraSl, ...(c.mat.otras || [])]
  .filter((x) => x?.url && x.url !== c.heroFoto?.url && !c.usadas.has(x.url) && c.fueraDeGaleria(x) && /^(foto|imagen)/.test(x.tipo || 'foto'))
  .filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);

const cursosDe = (grupos) => grupos.flatMap((g) => g.opciones.map((o) => ({ ...o, nombre: o.nombre || g.nombre, grupo: grupos.length > 1 ? g.nombre : '' }))).slice(0, 9);

export const opcion = {
  nombre: 'acervo', letra: 'CI', indice: 78, titulo: 'Acervo',
  // Plantilla hecha a partir de un sitio modelo externo (17-dic-2026; Sebastián: "haz las que falten en base a tu
  // investigación... y de una vez apruébalas").
  modelo: 'https://www.nordiskamuseet.se/en/',
  // La foto a todo el ancho y al menos dos para el mosaico.
  requisitos: { fotosTotal: 3 },
  ordenPropio: true,
  propia: true, sinWordPress: true,
  prueba: { arquetipo: 'educacion', giro_texto: 'Escuela de idiomas' },
  paleta: paletaAcervo,
  par: () => PAR_CI,
  urlFuentes: URL_FUENTES_CI,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaAcervo({ kicker: [giroCorto(c.neg.giro_texto, 40), c.neg.ciudad].filter(Boolean).join(' · '), titular: c.t.titular, subtitulo: c.t.subtitulo, cinta: 'Bienvenidos' }),
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const ct = c.brief.contacto || {};
      const horario = typeof ct.horarios === 'string' ? ct.horarios : '';
      const cta = c.t.cta || 'Inscríbete';
      const cifras = (c.conf.cifras || []).map((x) => (typeof x === 'string' ? x : [x.valor, x.texto || x.etiqueta].filter(Boolean).join(' '))).filter(Boolean);
      const datos = () => datosAcervo({ horario, precio: c.mostrarPrecios ? desde(c.brief.oferta?.items?.map((x) => ({ precio: x.precio_o_rango || x.precio })) || []) : '', cifras });
      // Primero la foto a todo el ancho (la principal); el mosaico se queda con las demás.
      const trabajo = comoSeccion('trabajo', () => destacadoAcervo({ titulo: c.t.trabajo_titulo || c.T.trabajo, texto: String(c.brief.oferta?.diferenciador || '').trim(), foto: c.heroFoto || libres(c)[0], img: c.img, wa: c.wa, cta }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const cursos = cursosDe(c.grupos);
        const disp = libres(c).filter((x) => x.url !== c.heroFoto?.url);
        const fotos = disp.slice(0, cursos.length);
        const propio = cursosAcervo({ titulo: c.T.servicios, intro: c.t.servicios_intro || '', cursos, fotos, img: c.img, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const sobreS = comoSeccion('sobre', () => {
        const retrato = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) && !c.usadas.has(c.mat.fundador.url) ? c.mat.fundador : null;
        return sobreAcervo({ titulo: c.T.sobre, texto: String(c.t.sobre || c.conf.historia_corta || '').trim(), retrato, img: c.img });
      });
      const proceso = comoSeccion('proceso', () => pasosAcervo({ titulo: c.t.proceso_titulo || 'Cómo inscribirte', pasos: c.brief.oferta?.proceso_pasos || [] }));
      const resenas = comoSeccion('resenas', () => opinionesAcervo({ titulo: c.T.resenas, testimonios: testimoniosValidos(c.brief, c.mat), capturas: c.mat.resenas, img: c.img }));
      const contacto = comoSeccion('contacto', () => contactoAcervo({ titulo: c.T.contacto, nombre: c.d.nombre, dir: direccionTexto(c.brief), horario, tel: c.d.tel, wa: c.wa, email: ct.email, redes: redes(ct), cta }));
      // Orden del modelo: datos de la visita, mosaico, foto a todo el ancho; luego quién enseña, pasos, opinión grande,
      // preguntas y el cierre de color con el mapa. La foto ancha se arma antes que el mosaico para quedarse con la principal.
      let htmlTrabajo = null;
      const trabajoPrimero = Object.assign(() => (htmlTrabajo ??= trabajo()), { seccion: 'trabajo' });
      const serviciosTras = Object.assign(() => { trabajoPrimero(); return servicios(); }, { seccion: 'servicios' });
      return [datos, serviciosTras, trabajoPrimero, sobreS, secEquipo, proceso, resenas, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_ACERVO,
    js: () => JS_ACERVO,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      const hoy = horasR(typeof ct.horarios === 'string' ? ct.horarios : '')[0] || '';
      const logo = c.mat.logo ? logoHTML(c.mat.logo, c.p.banda || '#4A0E1C', '#FFFFFF', { alt: c.d.nombre }) : logoTextoAcervo(c.d.nombre);
      return retocarAcervo(html, { logo, navs: [['horario', 'Horario'], ['servicios', c.T.servicios], ['trabajo', c.T.trabajo], ['sobre', c.T.sobre], ['proceso', 'Cómo inscribirte'], ['resenas', c.T.resenas], ['faq', c.T.faq], ['contacto', c.T.contacto]], wa: c.wa, cta: c.t.cta || 'Inscríbete', hoy });
    },
  },
};
