// Opción BW "Losa" (generador/opciones/losa/losa.js), hecha solo a partir de oharchitecture.com.au.
import { PAR_BW, URL_FUENTES_BW, portadaLosa, sobreLosa, trabajoLosa, serviciosLosa, procesoLosa, resenasLosa, llamadoLosa, contactoLosa, retocarLosa, JS_LOSA, CSS_LOSA } from './losa.js';
import { comoSeccion } from '../../giros/index.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene croma suficiente para las píldoras? Si no (gris o negro), el negro del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const v = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(...v), min = Math.min(...v), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return max - min > 0.2 && sat >= 0.15 && l >= 0.06 && l <= 0.85;
}

/** El color de las píldoras y los números: la marca (la plantilla la oscurece para leerse sobre blanco) o el negro. */
export const marca = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#080807');

/** Primera oración (sin cortar en "Arq.", "Ing." y otras abreviaturas); vacío si pasa de 220 caracteres. */
function primeraOracion(texto) {
  const t = String(texto || '').trim();
  const re = /[.!?](?=\s+[¿¡"“(]?[A-ZÁÉÍÓÚÑ])|[.!?]$/g;
  let m;
  while ((m = re.exec(t))) {
    if (/(^|\s)(Dr|Dra|Lic|Ing|Arq|Sr|Sra|Mtro|Mtra|C|No|Av|Col)$/i.test(t.slice(0, m.index))) continue;
    const o = t.slice(0, m.index + 1);
    return o.length <= 220 ? o : '';
  }
  return t.length <= 220 ? t : '';
}

const REPARTO = new WeakMap();

/** Se reparte una sola vez. La portada lleva la principal; el estudio y el proceso, una libre cada uno; las opiniones,
 *  dos; el pie, la de quien atiende o una libre. Cada una solo si a las obras les quedan cuatro. Lo demás, a las obras. */
function reparto(c, { conProceso, conResenas }) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && x.url !== f0?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const tomadas = new Set();
  const libres = () => fotos.filter((x) => !tomadas.has(x));
  const toma = () => { if (libres().length < 5) return null; const l = libres().filter((x) => !conNombre(x)).pop() || null; if (l) tomadas.add(l); return l; };
  const o = { portada: hero, sobre: toma(), proceso: conProceso ? toma() : null, resenas: [], pie: f0 };
  if (conResenas) for (let k = 0; k < 2; k++) { const l = toma(); if (l) o.resenas.push(l); }
  if (!o.pie) o.pie = toma();
  o.galeria = [...libres().filter(conNombre), ...libres().filter((x) => !conNombre(x))];
  if (!hero) o.portada = o.galeria.shift() || null;
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'losa', letra: 'BW', indice: 66, titulo: 'Losa',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://www.oharchitecture.com.au/',
  // La foto de la portada y al menos tres obras.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: blanco y negro; la marca en lugar del negro de las píldoras y en los números entre paréntesis.
  paleta: ({ base }) => ({ bg: '#FCFCFC', fg: '#080807', primary: marca(base), muted: '#F2F2EF', banda: marca(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BW,
  urlFuentes: URL_FUENTES_BW,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const rp = reparto(c, { conProceso: pasos.length >= 3, conResenas: testimoniosValidos(c.brief, c.mat).length > 0 || c.mat.resenas.length > 0 });
      const destacado = rp.galeria.find((x) => x.tipo === 'foto_producto' && x.nombre)?.nombre || c.d.nombre;
      return portadaLosa({ titular: c.t.titular, foto: rp.portada, img: c.img, enPortada: c.enPortada, destacado, lugar: c.neg.ciudad || '', verTexto: rp.galeria.length ? c.T.trabajo : '' });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const rp = () => reparto(c, { conProceso: pasos.length >= 3, conResenas: tes.length > 0 || c.mat.resenas.length > 0 });
      const ct = c.brief.contacto || {};
      const texto = String(c.t.sobre || c.conf.historia_corta || '').replace(/\r/g, '').trim();
      const hc = String(c.conf.historia_corta || '').trim().replace(/[.!]$/, '');
      const sobre = comoSeccion('sobre', () => sobreLosa({ titulo: hc && hc.length <= 40 ? hc : c.T.sobre, etiqueta: c.T.sobre, texto, foto: rp().sobre, img: c.img, wa: c.wa, cta: c.t.cta }));
      const trabajo = comoSeccion('trabajo', () => trabajoLosa({ titulo: c.T.trabajo, fotos: rp().galeria, img: c.img, waFoto: c.waFoto, lugar: c.neg.ciudad || '', wa: c.wa, cta: c.t.cta }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosLosa({ titulo: c.T.servicios, grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const proceso = comoSeccion('proceso', () => procesoLosa({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', frase: primeraOracion(c.brief.oferta?.diferenciador || '') || primeraOracion(c.t.subtitulo || ''), pasos, foto: rp().proceso, img: c.img, wa: c.wa, cta: c.t.cta }));
      const resenas = comoSeccion('resenas', () => resenasLosa({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, fotos: rp().resenas, img: c.img }));
      const llamado = () => llamadoLosa({ pregunta: c.t.subtitulo && c.t.subtitulo.length <= 90 ? c.t.subtitulo : c.d.nombre, titulo: c.T.contacto, wa: c.wa, cta: c.t.cta });
      const contacto = comoSeccion('contacto', () => contactoLosa({ titulo: c.T.contacto, nombre: c.d.nombre, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', tel: c.d.tel, wa: c.wa, email: ct.email, foto: rp().pie, img: c.img, zona: (c.brief.zona?.cobertura || []).join(' · ') }));
      // Orden del modelo: el estudio, las obras destacadas, el proceso, la opinión, la invitación y el pie; servicios,
      // preguntas, equipo y video donde el modelo no tiene sección.
      return [sobre, trabajo, servicios, proceso, resenas, secFaq, secEquipo, secVideo, llamado, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_LOSA,
    js: () => JS_LOSA,
    final: (html, c) => retocarLosa(html, { nombre: c.d.nombre, logoHTML: c.logoBarra, navs: c.navs || [], wa: c.wa, cta: c.t.cta }),
  },
};
