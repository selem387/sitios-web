// Opción BS "Balanza" (generador/opciones/balanza/balanza.js), hecha solo a partir de equinoxed.co.uk.
import { PAR_BS, URL_FUENTES_BS, portadaBalanza, sobreBalanza, creceBalanza, procesoBalanza, serviciosBalanza, cifrasBalanza, trabajoBalanza, bandaBalanza, resenasBalanza, zonasBalanza, contactoBalanza, marcaBalanza, retocarBalanza, primeraOracion, JS_BALANZA, CSS_BALANZA } from './balanza.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene croma suficiente para teñir la tinta del modelo? Si no (gris o negro), el verde tinta del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const v = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(...v), min = Math.min(...v), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return max - min > 0.2 && sat >= 0.15 && l >= 0.06 && l <= 0.85;
}

/** La tinta de la marca (barra, tarjetas oscuras, banda de cifras y pie); si la marca es gris, el verde tinta del modelo. */
export const tinta = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#2C5058');

const REPARTO = new WeakMap();

/** Se reparte una sola vez. La portada lleva la principal; la foto ancha, una libre (la más apaisada) si a la galería le
 *  quedan cuatro; el proceso, una por paso (la de quien atiende primero) si a la galería le quedan cuatro, o una sola;
 *  la tarjeta de cifras y la banda caqui, una cada una si a la galería le quedan cuatro. Lo demás, a la galería. */
function reparto(c, { nPasos, nCifras, f0 }) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && x.url !== f0?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const tomadas = new Set();
  const libres = () => fotos.filter((x) => !tomadas.has(x));
  const libre = (ancha) => { const l = libres().filter((x) => !conNombre(x)); return (ancha ? l.sort((a, b) => (b.ancho / b.alto || 0) - (a.ancho / a.alto || 0)) : l)[0] || null; };
  const toma = (x) => { if (x) tomadas.add(x); return x; };
  const o = { portada: hero, ancha: null, proceso: [], cifras: null, banda: null };
  if (libres().length >= 5) o.ancha = toma(libre(true));
  if (nPasos >= 3) {
    if (f0) o.proceso.push(f0);
    while (o.proceso.length < nPasos && libres().length >= 5 && libre()) o.proceso.push(toma(libre()));
    if (!o.proceso.length && libres().length >= 4) o.proceso.push(toma(libre()));
  }
  if (nCifras >= 2 && libres().length >= 5) o.cifras = toma(libre(true));
  if (f0 && !o.proceso.includes(f0)) o.banda = f0;
  else if (libres().length >= 4) o.banda = toma(libre());
  o.galeria = [...libres().filter(conNombre), ...libres().filter((x) => !conNombre(x))];
  if (!hero) o.portada = o.galeria.shift() || null;
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'balanza', letra: 'BS', indice: 62, titulo: 'Balanza',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://equinoxed.co.uk/',
  // La foto de la portada y al menos dos para el mazo de la galería.
  requisitos: { fotosTotal: 3 },
  // Como el modelo: crema con tinta casi negra y caqui gris; la marca tiñe la tinta (barra, tarjetas oscuras, banda de
  // cifras y pie). El caqui del modelo queda fijo.
  paleta: ({ base }) => ({ bg: '#FAF3EA', fg: '#141E20', primary: tinta(base), muted: '#A39E85', banda: tinta(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BS,
  urlFuentes: URL_FUENTES_BS,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const rp = reparto(c, { nPasos: (c.brief.oferta?.proceso_pasos || []).filter(Boolean).length, nCifras: (c.conf.cifras || []).length, f0 });
      const info = (c.t.info || []).filter(Boolean);
      const tarjetas = c.grupos.length >= 2 ? c.grupos.slice(0, 2).map((g, k) => {
        const una = g.opciones.length === 1 ? g.opciones[0] : null;
        const texto = una ? una.detalle || '' : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
        return { nombre: g.nombre, lema: c.neg.subtipo === 'belleza' ? '' : info[k] || '', texto, boton: 'Más información', href: c.waFoto({ nombre: g.nombre }) };
      }) : [];
      return portadaBalanza({ titular: c.t.titular, subtitulo: c.t.subtitulo, foto: rp.portada, img: c.img, enPortada: c.enPortada, tarjetas, wa: c.wa, cta: c.t.cta });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const cifras = (c.conf.cifras || []).map(String).filter(Boolean);
      const rp = () => reparto(c, { nPasos: pasos.length, nCifras: cifras.length, f0 });
      const ct = c.brief.contacto || {};
      const lugar = [giroCorto(c.neg.giro_texto, 40), c.neg.ciudad ? `en ${c.neg.ciudad}` : ''].filter(Boolean).join(' ');
      const texto = String(c.t.sobre || c.conf.historia_corta || '').replace(/\r/g, '').trim();
      const hc = String(c.conf.historia_corta || '').trim();
      const sobre = comoSeccion('sobre', () => {
        const titulo = hc && hc.length <= 70 && !texto.startsWith(hc) ? hc : c.T.sobre;
        const lema = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : lugar;
        return sobreBalanza({ titulo, nombre: c.d.nombre, lema, texto, wa: c.wa, cta: c.t.cta });
      });
      const dif = String(c.brief.oferta?.diferenciador || '').trim();
      const crece = () => {
        const p1 = primeraOracion(dif);
        return creceBalanza({ titulo: p1, texto: p1 ? dif.slice(p1.length).trim() : '', foto: rp().ancha, img: c.img, wa: c.wa, cta: c.t.cta, otro: c.grupos.length ? { href: '#servicios', texto: c.T.servicios } : null });
      };
      const proceso = comoSeccion('proceso', () => procesoBalanza({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos, fotos: rp().proceso, img: c.img, wa: c.wa, cta: c.t.cta }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosBalanza({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const enCifras = () => cifrasBalanza({ cifras, lema: lugar, foto: rp().cifras, img: c.img, wa: c.wa, cta: c.t.cta });
      const trabajo = comoSeccion('trabajo', () => trabajoBalanza({ titulo: c.T.trabajo, lema: lugar, fotos: rp().galeria, img: c.img, waFoto: c.waFoto, wa: c.wa, cta: c.t.cta }));
      const banda = () => bandaBalanza({ titulo: c.neg.subtipo === 'belleza' ? 'Agenda tu cita por WhatsApp' : c.T.contacto, texto: c.t.subtitulo || '', foto: rp().banda, img: c.img, wa: c.wa, cta: c.t.cta, otro: ct.email ? { href: `mailto:${ct.email}`, texto: 'Correo' } : null });
      const resenas = comoSeccion('resenas', () => resenasBalanza({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img, ciudad: c.neg.subtipo === 'belleza' ? '' : c.neg.ciudad || '' })); // de dónde es una clienta de un salón no lo dice nadie
      const zonas = () => zonasBalanza({ zonas: (c.brief.zona?.cobertura || []).map((x) => String(x).trim()).filter(Boolean) });
      const contacto = comoSeccion('contacto', () => {
        const navs = [['inicio', 'Inicio'], ['sobre', c.T.sobre], ['servicios', c.T.servicios], ['trabajo', c.T.trabajo], ['resenas', c.T.resenas]].filter(([id]) => id === 'inicio' || (id === 'servicios' ? c.grupos.length : id === 'trabajo' ? rp().galeria.length : id === 'resenas' ? tes.length || c.mat.resenas.length : texto));
        const descripcion = [lugar ? `${lugar.charAt(0).toUpperCase()}${lugar.slice(1)}.` : '', primeraOracion(c.t.subtitulo || '')].filter(Boolean).join(' ');
        return contactoBalanza({ titulo: `Hablemos. ${c.t.cta}`, nombre: c.d.nombre, descripcion, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', tel: c.d.tel, wa: c.wa, email: ct.email, navs, servicios: c.grupos.map((g) => g.nombre), cta: c.t.cta });
      });
      // Orden del modelo: la presentación en tarjeta tinta, la foto ancha, el "por qué somos distintos" (proceso), los
      // servicios, la banda de cifras, el mazo de fotos, la banda caqui, las opiniones, la lista numerada (zonas), las
      // preguntas y el pie tinta; equipo y video donde el modelo no tiene sección.
      return [sobre, crece, proceso, servicios, enCifras, trabajo, banda, resenas, zonas, secFaq, secEquipo, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_BALANZA,
    js: () => JS_BALANZA,
    final: (html, c) => {
      const marca = marcaBalanza({ logoHTML: c.logoBarra, nombre: c.d.nombre });
      return retocarBalanza(html, { marca, navs: c.navs || [], wa: c.wa, cta: c.t.cta });
    },
  },
};
