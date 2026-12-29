// Opción BQ "Navaja" (generador/opciones/navaja/navaja.js), hecha solo a partir de thegoodfolks.co.uk.
import { PAR_BQ, URL_FUENTES_BQ, portadaNavaja, sobreNavaja, serviciosNavaja, horarioNavaja, bandaNavaja, trabajoNavaja, resenasNavaja, procesoNavaja, contactoNavaja, marcaNavaja, retocarNavaja, horasDe, JS_NAVAJA, CSS_NAVAJA } from './navaja.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el detalle de color? Si no (gris o negro), el negro del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const v = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(...v), min = Math.min(...v), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return max - min > 0.2 && sat >= 0.15 && l >= 0.08 && l <= 0.8;
}

/** El color de la marca solo como detalle (los botones al pasar el mouse); si es gris o negro, un gris carbón. */
export const detalle = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#3A3A3A');

const REPARTO = new WeakMap();

/** Se reparte una sola vez: la portada lleva la principal; la banda a todo lo ancho, la foto más panorámica que quede
 *  si a la galería le quedan cuatro; lo demás a la galería (las fotos con nombre primero). */
function reparto(c) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = fotos.filter((x) => !conNombre(x)).sort((a, b) => (b.ancho / b.alto || 0) - (a.ancho / a.alto || 0));
  const o = { portada: hero, banda: null };
  if (libres.length && fotos.length - 1 >= 4) o.banda = libres[0];
  o.galeria = [...fotos.filter(conNombre), ...fotos.filter((x) => !conNombre(x) && x !== o.banda)];
  if (!hero) o.portada = o.galeria.shift() || null;
  REPARTO.set(c, o);
  return o;
}

const mapaDe = (nombre, dir) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre)}`;

export const opcion = {
  nombre: 'navaja', letra: 'BQ', indice: 60, titulo: 'Navaja',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://thegoodfolks.co.uk/',
  // La foto de la portada, la de la banda y al menos cuatro para la galería.
  requisitos: { fotosTotal: 6 },
  // Como el modelo: blanco y casi negro con fotos en blanco y negro; el color de la marca solo al pasar el mouse por los
  // botones.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#111111', primary: detalle(base), muted: '#F2F2F2', banda: '#111111' }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BQ,
  urlFuentes: URL_FUENTES_BQ,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const dir = direccionTexto(c.brief);
      const d = c.brief.contacto?.direccion;
      const calle = typeof d === 'object' ? String(d.calle || '').split(',')[0] : String(dir || '').split(',')[0];
      let selloTexto = [calle, c.neg.ciudad].filter(Boolean).join(' • ');
      if (selloTexto.length > 40 || !calle) selloTexto = [c.neg.ciudad, giroCorto(c.neg.giro_texto, 22)].filter(Boolean).join(' • ');
      return portadaNavaja({ titular: c.t.titular, subtitulo: c.t.subtitulo, wa: c.wa, cta: c.t.cta, foto: reparto(c).portada, img: c.img, enPortada: c.enPortada, selloTexto: selloTexto ? `${selloTexto} • ` : '', mapa: mapaDe(c.d.nombre, dir) });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const rp = () => reparto(c);
      const ct = c.brief.contacto || {};
      const rs = redes(ct);
      const sobre = comoSeccion('sobre', () => sobreNavaja({ titulo: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta || '' }));
      const banda = () => bandaNavaja({ foto: rp().banda, img: c.img, wa: c.wa, boton: c.t.cta, frase: `${giroCorto(c.neg.giro_texto, 40) || c.d.nombre}${c.neg.ciudad ? ` en ${c.neg.ciudad}` : ''}` });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosNavaja({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const horario = () => horarioNavaja({ titulo: 'Horario', horas: typeof ct.horarios === 'string' ? horasDe(ct.horarios) : [] });
      const ig = rs.find(([n]) => n === 'Instagram');
      const cuenta = ig ? `@${String(ig[1]).replace(/\/$/, '').split('/').pop()}` : c.neg.ciudad || '';
      const trabajo = comoSeccion('trabajo', () => trabajoNavaja({ titulo: c.T.trabajo, cuenta, cuentaUrl: ig ? ig[1] : '', fotos: rp().galeria, img: c.img, waFoto: c.waFoto }));
      const resenas = comoSeccion('resenas', () => resenasNavaja({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoNavaja({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const contacto = comoSeccion('contacto', () => {
        const dir = direccionTexto(c.brief);
        return contactoNavaja({ titulo: c.T.contacto, dir, mapa: mapaDe(c.d.nombre, dir), redes: rs, tel: c.d.tel, wa: c.wa, email: ct.email, cta: c.t.cta, marca: marcaNavaja({ logoHTML: c.logoBarra, nombre: c.d.nombre }) });
      });
      // Orden del modelo: quiénes somos, la foto a todo lo ancho con la frase que corre, el horario (antes, los
      // servicios con el mismo estilo de tabla), la galería, y donde el modelo no tiene sección, opiniones, proceso,
      // preguntas, equipo y video; el pie negro es el contacto.
      return [sobre, banda, servicios, horario, trabajo, resenas, proceso, secFaq, secEquipo, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_NAVAJA,
    js: () => JS_NAVAJA,
    // En un salón el color es el trabajo: sus fotos no van en blanco y negro.
    final: (html, c) => (c.neg.subtipo === 'belleza' ? (h) => h.replace('</head>', () => '<style>body.l-navaja main img{filter:none}</style></head>') : (h) => h)(retocarNavaja(html, { marca: marcaNavaja({ logoHTML: c.logoBarra, nombre: c.d.nombre }), navs: c.navs || [], wa: c.wa, cta: c.t.cta })),
  },
};
