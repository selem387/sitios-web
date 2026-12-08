// Opción BO "Huella" (generador/opciones/huella/huella.js), hecha solo a partir de gelredierenartsen.nl.
import { PAR_BO, URL_FUENTES_BO, portadaHuella, sobreHuella, serviciosHuella, trabajoHuella, resenasHuella, procesoHuella, contactoHuella, pieHuella, marcaHuella, flotanteHuella, retocarHuella, partirSobre, llano, JS_HUELLA, CSS_HUELLA } from './huella.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para el papel del verde olivo? Si no (gris o negro), el del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const v = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(...v), min = Math.min(...v), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return max - min > 0.2 && sat >= 0.15 && l >= 0.1 && l <= 0.8;
}

/** El color de los bloques (el verde olivo del modelo): la marca, que ya llega con contraste para letra clara. */
export const verde = (base) => (vivo(base) ? `#${String(base).replace('#', '').toUpperCase()}` : '#486628');

const REPARTO = new WeakMap();

/** Se reparte una sola vez. Las tarjetas de la portada llevan foto solo si alcanzan para todas y al mosaico le quedan
 *  tres; cada una toma la foto con su nombre si la hay. La foto principal va junto a la cita si no quedó en una tarjeta;
 *  las historias toman foto solo si al mosaico le quedan cuatro. Lo demás, al mosaico (las fotos con nombre primero). */
function reparto(c, { grupos, nTes, hayCita, haySobre, hayFundador }) {
  if (REPARTO.has(c)) return REPARTO.get(c);
  const hero = c.heroFoto?.url ? c.heroFoto : null;
  const fotos = [...c.fotosT, ...c.extraSl].filter((x) => x?.url && x.url !== hero?.url && /^(foto|imagen)/.test(x.tipo || 'foto')).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
  const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
  const todas = hero ? [hero, ...fotos] : fotos;
  const o = { tarjetas: [], sobre: null, contacto: null, historias: [] };
  const tomadas = new Set();
  const cats = grupos.length >= 2 ? grupos.slice(0, 3) : [];
  if (cats.length && todas.length >= cats.length + 3) {
    for (const g of cats) {
      const n = llano(g.nombre);
      const f = fotos.find((x) => conNombre(x) && !tomadas.has(x) && (llano(x.nombre).includes(n) || n.includes(llano(x.nombre))))
        || (hero && !tomadas.has(hero) ? hero : null)
        || todas.find((x) => !tomadas.has(x) && !conNombre(x))
        || todas.find((x) => !tomadas.has(x));
      tomadas.add(f);
      o.tarjetas.push({ nombre: g.nombre, foto: f });
    }
  } else o.tarjetas = cats.map((g) => ({ nombre: g.nombre, foto: null }));
  const libres = () => todas.filter((x) => !tomadas.has(x));
  // La principal, si no quedó en una tarjeta: junto a la cita; si no sale "sobre", en el bloque de contacto (si no hay
  // foto de quien atiende); si tampoco, al mosaico.
  if (hero && !tomadas.has(hero) && haySobre) { o.sobre = hero; tomadas.add(hero); }
  else if (hero && !tomadas.has(hero) && !hayFundador) { o.contacto = hero; tomadas.add(hero); }
  else if (haySobre && hayCita && libres().length >= 4) { o.sobre = libres().find((x) => !conNombre(x)) || null; if (o.sobre) tomadas.add(o.sobre); }
  for (let k = 0; k < nTes; k++) {
    const f = libres().length >= 5 ? libres().find((x) => !conNombre(x)) : null;
    if (!f) break;
    o.historias.push(f); tomadas.add(f);
  }
  o.galeria = [...libres().filter(conNombre), ...libres().filter((x) => !conNombre(x))];
  REPARTO.set(c, o);
  return o;
}

export const opcion = {
  nombre: 'huella', letra: 'BO', indice: 58, titulo: 'Huella',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://gelredierenartsen.nl/',
  // Las fotos de las tarjetas de la portada (o la principal junto a la cita) y al menos tres para el mosaico.
  requisitos: { fotosTotal: 4, servicios: 2 },
  // Como el modelo: crema con el color de la marca donde el modelo usa su verde olivo (portada, cita, contacto) y el
  // naranja del modelo fijo en titulares, botones y el bloque del mosaico. Si la marca es gris o negra, el verde olivo.
  paleta: ({ base }) => ({ bg: '#FFF8E3', fg: '#161506', primary: verde(base), muted: '#FFF8E3', banda: '#FF6700' }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_BO,
  urlFuentes: URL_FUENTES_BO,
  conFotoPrincipal: true,
  plantilla: {
    portada: (c) => {
      const tes = testimoniosValidos(c.brief, c.mat);
      const { frase, cita } = partirSobre(c.t.sobre || c.conf.historia_corta || '');
      const rp = reparto(c, { grupos: c.grupos, nTes: tes.length, hayCita: !!cita, haySobre: !!(frase || cita), hayFundador: !!(c.mat.fundador && c.fueraDeGaleria(c.mat.fundador)) });
      const dir = direccionTexto(c.brief);
      const segunda = dir || c.brief.contacto?.horarios ? { href: '#contacto', texto: 'Horario y ubicación' } : null;
      const tarjetas = rp.tarjetas.map((x) => ({ ...x, href: '#servicios' }));
      return portadaHuella({ titular: c.t.titular, subtitulo: c.t.subtitulo, wa: c.wa, cta: c.t.cta, segunda, tarjetas, img: c.img, enPortada: c.enPortada });
    },
    secciones: (c, s) => {
      const { secServicios, secEquipo, secFaq, secVideo } = s;
      const tes = testimoniosValidos(c.brief, c.mat).map((x) => ({ ...x, texto: String(x.texto).replace(/\p{Extended_Pictographic}/gu, '').trim() }));
      const { frase, cita } = partirSobre(c.t.sobre || c.conf.historia_corta || '');
      const rp = () => reparto(c, { grupos: c.grupos, nTes: tes.length, hayCita: !!cita, haySobre: !!(frase || cita), hayFundador: !!(c.mat.fundador && c.fueraDeGaleria(c.mat.fundador)) });
      const f0 = c.mat.fundador && c.fueraDeGaleria(c.mat.fundador) ? c.mat.fundador : null;
      const ct = c.brief.contacto || {};
      const sobre = comoSeccion('sobre', () => sobreHuella({ titulo: c.T.sobre, frase, cita, foto: rp().sobre, avatar: null, img: c.img, nombre: c.fund?.nombre || '', rol: c.fund?.rol || '' }));
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const propio = serviciosHuella({ titulo: c.T.servicios, texto: c.t.servicios_intro || '', grupos: c.grupos, waFoto: c.waFoto, precios: c.mostrarPrecios, wa: c.wa, cta: c.t.cta });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const trabajo = comoSeccion('trabajo', () => {
        // Con seis fotos o más el mosaico se funde en naranja con la píldora (a "sobre" si salió, si no a contacto).
        const boton = frase || cita ? { href: '#sobre', texto: 'Conócenos' } : { href: '#contacto', texto: c.T.contacto };
        const texto = `Así ${c.neg.arquetipo === 'clinica' ? 'cuidamos a nuestros pacientes' : 'trabajamos'} todos los días${c.neg.ciudad ? ` en ${c.neg.ciudad}` : ''}.`;
        return trabajoHuella({ titulo: c.T.trabajo, texto, fotos: rp().galeria, img: c.img, waFoto: c.waFoto, boton: rp().galeria.length >= 6 ? boton : null });
      });
      const resenas = comoSeccion('resenas', () => resenasHuella({ titulo: c.T.resenas, texto: '', testimonios: tes, fotos: rp().historias, capturas: c.mat.resenas, img: c.img }));
      const pasos = (c.brief.oferta?.proceso_pasos || []).filter(Boolean);
      const proceso = comoSeccion('proceso', () => procesoHuella({ titulo: c.t.proceso || c.T.proceso || 'Cómo trabajamos', pasos }));
      const contacto = comoSeccion('contacto', () => {
        const foto = f0 && !c.usadas.has(f0.url) ? f0 : rp().contacto;
        const etiqueta = foto && foto === f0 && c.fund?.nombre ? `${c.fund.nombre}${c.fund.rol ? ` – ${c.fund.rol}` : ''}` : '';
        return contactoHuella({ titulo: c.T.contacto, texto: c.t.servicios_cierre || (c.neg.arquetipo === 'clinica' ? 'Un equipo con experiencia y un trato cercano, para que salgas de aquí con tranquilidad.' : 'Escríbenos o visítanos: con gusto te atendemos.'), foto, etiqueta, img: c.img, wa: c.wa, cta: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, nombre: c.d.nombre });
      });
      // Orden del modelo: la frase con la cita, el bloque naranja del equipo (el mosaico), las historias, la base de
      // conocimiento (servicios y, con el mismo estilo, el proceso y las preguntas), y el bloque verde de contacto.
      return [sobre, trabajo, resenas, servicios, proceso, secFaq, secEquipo, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_HUELLA,
    js: () => JS_HUELLA,
    final: (html, c) => {
      const ct = c.brief.contacto || {};
      const giro = giroCorto(c.neg.giro_texto, 26);
      const marca = marcaHuella({ logoHTML: c.logoBarra, nombre: c.d.nombre, giro: giro.length <= 26 ? giro.toLowerCase() : '' });
      const navs = (c.navs || []).filter(([id]) => id !== 'contacto');
      const pie = pieHuella({ servicios: c.grupos.map((g) => g.nombre), navs: [['inicio', 'Inicio'], ...navs, ['contacto', c.T.contacto]], nombre: c.d.nombre, dir: direccionTexto(c.brief), tel: c.d.tel, wa: c.wa, email: ct.email, redes: redes(ct), horario: '' });
      return retocarHuella(html, { marca, navs, contacto: c.T.contacto, pie, flotante: flotanteHuella({ wa: c.wa, cta: c.t.cta, tel: c.d.tel }) });
    },
  },
};
