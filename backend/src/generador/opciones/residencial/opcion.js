// Opción BF "Residencial" (generador/opciones/residencial/residencial.js), hecha solo a partir de paynecoleresidences.com.
import { PAR_BF, URL_FUENTES_BF, portadaResidencial, introResidencial, trabajoResidencial, sobreResidencial, serviciosResidencial, procesoResidencial, resenasResidencial, equipoResidencial, contactoResidencial, marcaResidencial, retocarResidencial, JS_RESIDENCIAL, CSS_RESIDENCIAL } from './residencial.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para teñir el topo y el café? Si no (gris o negro), los del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.2 && l >= 0.1 && l <= 0.8;
}

/** Mezcla dos colores #RRGGBB: k es cuánto del primero queda. */
export function mezcla(a, b, k) {
  const h = (x) => String(x).replace('#', '');
  const [x, y] = [h(a), h(b)];
  return `#${[0, 2, 4].map((i) => Math.round(parseInt(x.slice(i, i + 2), 16) * k + parseInt(y.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

export const CREMA = '#F0E9DF';
/** El topo de las tarjetas: la marca con mucha crema (como el #D3CBBB del modelo). */
export const topo = (base) => (vivo(base) ? mezcla(base, CREMA, 0.25) : '#D3CBBB');
/** El café oscuro de las bandas: la marca muy oscurecida (como el café del techo de madera del modelo). */
export const cafe = (base) => (vivo(base) ? mezcla(base, '#120C08', 0.3) : '#2B1E16');

const REPARTO = new WeakMap();

/** Se reparte una sola vez: la foto de fondo de los servicios, la de quiénes somos y la del proceso (solo si esas
 *  secciones salen) y el resto, con las que traen nombre primero, al carrusel de lugares. */
function reparto(c) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const libres = fotos.filter((x) => !conNombre(x)).sort((a, b) => (b.ancho / b.alto || 0) - (a.ancho / a.alto || 0));
  const hay = { servicios: c.grupos.length > 0, sobre: !!(c.t.sobre || c.conf.historia_corta), proceso: (c.brief.oferta?.proceso_pasos || []).filter(Boolean).length >= 3 };
  const o = { fondo: null, sobre: null, proceso: null };
  // Cada sección con foto toma una libre solo si al carrusel le quedan al menos dos.
  for (const clave of ['fondo', 'sobre', 'proceso']) {
    const sale = clave === 'fondo' ? hay.servicios : hay[clave];
    const usadas = Object.values(o).filter(Boolean).length;
    if (sale && libres.length > usadas && fotos.length - usadas - 1 >= 2) o[clave] = libres[usadas];
  }
  const fuera = new Set(Object.values(o).filter(Boolean));
  o.carrusel = [...fotos.filter((x) => conNombre(x)), ...fotos.filter((x) => !conNombre(x) && !fuera.has(x))];
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'residencial', letra: 'BF', indice: 49, titulo: 'Residencial',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://paynecoleresidences.com/',
  // La foto de la portada, al menos dos láminas del carrusel y una foto de fondo para los servicios.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: crema con texto negro; la marca tiñe el topo de las tarjetas (mezclada con mucha crema) y el café de
  // las bandas oscuras (muy oscurecida). Si la marca es gris o negra, el topo y el café del modelo.
  paleta: ({ base }) => ({ bg: CREMA, fg: '#000000', primary: cafe(base), muted: topo(base), banda: cafe(base) }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BF,
  urlFuentes: URL_FUENTES_BF,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => portadaResidencial({ titular: c.t.titular, foto: c.heroFoto, img: c.img, enPortada: c.enPortada, wa: c.wa, cta: c.t.cta }),
    secciones: (c, s) => {
      const { secServicios, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const cifras = (c.conf.cifras || []).map(String).filter(Boolean);
      const intro = () => introResidencial({ texto: c.t.subtitulo, cifras });
      const trabajo = comoSeccion('trabajo', () => trabajoResidencial({ titulo: c.T.trabajo, fotos: reparto(c).carrusel, img: c.img, waFoto: c.waFoto }));
      const sobre = comoSeccion('sobre', () => {
        const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) && !c.usadas.has(c.mat.fundador.url) ? c.mat.fundador : null;
        const firma = c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? `, ${c.fund.rol.toLowerCase()}` : ''}` : '';
        return sobreResidencial({ titulo: c.T.sobre, texto: c.t.sobre || c.conf.historia_corta || '', foto: f0 || reparto(c).sobre, img: c.img, wa: c.wa, firma });
      });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosResidencial({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, foto: reparto(c).fondo, img: c.img, waFoto: c.waFoto, precios: c.mostrarPrecios });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoResidencial({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', texto: c.t.proceso_intro || '', pasos, foto: reparto(c).proceso, img: c.img, wa: c.wa }));
      const resenas = comoSeccion('resenas', () => resenasResidencial({ titulo: c.T.resenas, testimonios: tes, capturas: c.mat.resenas, img: c.img }));
      const equipo = comoSeccion('equipo', () => {
        const eq = c.mat.equipo.filter((x) => !c.usadas.has(x.url) && c.fueraDeGaleria(x) && !c.ub.trabajo.has(x.url));
        return equipoResidencial({ titulo: c.T.equipo || 'Equipo', fotos: eq, img: c.img });
      });
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        const zona = (c.brief.zona?.cobertura || []).filter(Boolean);
        const giro = giroCorto(c.neg.giro_texto, 40);
        const lista = zona.length > 1 ? `${zona.slice(0, -1).join(', ')} y ${zona[zona.length - 1]}` : zona[0] || c.neg.ciudad || '';
        const frase = giro && lista ? `${giro} en ${lista}.` : '';
        return contactoResidencial({ titulo: c.T.contacto, frase, wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre });
      });
      // Orden del modelo: presentación, lugares, quiénes somos, servicios sobre foto y proceso; luego lo que el modelo no
      // tiene (opiniones, equipo, preguntas, video) y el cierre como su pie.
      return [intro, trabajo, sobre, servicios, proceso, resenas, equipo, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_RESIDENCIAL,
    js: () => JS_RESIDENCIAL,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      const marca = marcaResidencial({ logoHTML: c.logoBarra, nombre: c.d.nombre });
      return retocarResidencial(html, { marca, navs: c.navs || [], wa: c.wa, cta: c.t.cta, redes: redes(ct) });
    },
  },
};
