// Opción AP "Acabado" (generador/opciones/acabado/acabado.js), hecha solo a partir de riotreno.com.
import { PAR_AP, URL_FUENTES_AP, MAX_TARJETAS, portadaAcabado, serviciosAcabado, carruselAcabado, cierreAcabado, zonaAcabado, contactoAcabado, marcaAcabado, retocarAcabado, JS_ACABADO, CSS_ACABADO } from './acabado.js';
import { comoSeccion } from '../../giros/index.js';
import { giroCorto, redes } from '../../kit/utiles.js';
import { direccionTexto, testimoniosValidos } from '../../datos_brief.js';

/** ¿El color tiene saturación y luz suficientes para los botones? Si no (gris o negro), se usa el naranja del modelo. */
export function vivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.3 && l >= 0.15 && l <= 0.75;
}

// Reparto de fotos por página (se calcula una vez; lo usan varias secciones).
const REPARTO = new WeakMap();

export const opcion = {
  nombre: 'acabado', letra: 'AP', indice: 37, titulo: 'Acabado',
  // Plantilla hecha a partir de un sitio modelo externo: las reglas duras no le aplican (decisión de Sebastián, 24-nov-2026).
  modelo: 'https://riotreno.com/',
  // La foto de portada a pantalla completa, el carrusel de trabajos y la foto del cierre.
  requisitos: { fotosTotal: 4 },
  // Como el modelo: blanco, tinta café oscura, crema en tarjetas y el color de la marca donde el modelo usa su naranja
  // (botones, flechas, logo). Si la marca es gris o negra, el naranja del modelo.
  paleta: ({ base }) => ({ bg: '#FFFFFF', fg: '#35312B', primary: '#35312B', muted: '#F8F5F0', banda: vivo(base) ? base : '#C24E28' }),
  ordenPropio: true,
  propia: true, sinWordPress: true,
  par: () => PAR_AP,
  urlFuentes: URL_FUENTES_AP,
  conFotoPrincipal: true,
  cssRevision: 'body.l-acabado .ac-barra{position:relative!important;margin-bottom:0!important}',
  plantilla: {
    portada: (c) => {
      const giro = giroCorto(c.neg.giro_texto, 40);
      const etiqueta = [giro, c.neg.ciudad].filter(Boolean).join(' — ');
      const estrellas = testimoniosValidos(c.brief, c.mat).length ? 'Lo recomiendan sus clientes' : '';
      const franja = (c.conf?.cifras || []).map((x) => String(x).trim()).filter(Boolean).slice(0, 4).join(' · ');
      return portadaAcabado({ etiqueta, titular: c.t.titular, subtitulo: c.t.subtitulo, cta: c.t.cta, wa: c.wa, foto: c.heroFoto, img: c.img, enPortada: c.enPortada, estrellas, franja });
    },
    secciones: (c, s) => {
      const { listaTrabajo, secServicios, secSobre, secEquipo, secResenas, secProceso, secFaq, secVideo } = s;
      const repartir = () => {
        if (REPARTO.has(c)) return REPARTO.get(c);
        const hero = c.heroFoto?.url;
        const fotos = listaTrabajo().filter((x) => x?.url && x.url !== hero).filter((x, k, a) => a.findIndex((y) => y.url === x.url) === k);
        const conNombre = (x) => x.tipo === 'foto_producto' && x.nombre;
        const libres = [...fotos.filter((x) => !conNombre(x)), ...fotos.filter(conNombre)];
        const r = { cierre: null, invita: null, tarjetas: [], car: [] };
        const tomar = (n) => { const out = []; for (const x of libres) if (out.length < n && !Object.values(r).flat().includes(x)) out.push(x); return out; };
        if (fotos.length >= 2) r.cierre = tomar(1)[0];
        if (fotos.length >= 5) r.invita = tomar(1)[0];
        const ng = Math.min(c.grupos.length, MAX_TARJETAS);
        if (ng && fotos.length - Object.values(r).flat().filter(Boolean).length - ng >= 3) r.tarjetas = tomar(ng);
        const usadas = new Set(Object.values(r).flat().filter(Boolean));
        r.car = [...fotos.filter((x) => !usadas.has(x) && conNombre(x)), ...fotos.filter((x) => !usadas.has(x) && !conNombre(x))];
        REPARTO.set(c, r);
        return r;
      };
      const invita = () => ({ titulo: '¿Listo para empezar?', texto: 'Escríbenos y te mandamos una cotización por escrito antes de empezar.', boton: c.t.cta, wa: c.wa });
      const servicios = comoSeccion('servicios', () => {
        if (!c.grupos.length) return secServicios();
        const r = repartir();
        const propio = serviciosAcabado({ etiqueta: 'Lo que hacemos', titulo: c.neg.ciudad ? `${c.T.servicios} en ${c.neg.ciudad}` : c.T.servicios, intro: c.t.servicios_intro || '', grupos: c.grupos.slice(0, 12), fotos: r.tarjetas, img: c.img, waFoto: c.waFoto, precios: c.mostrarPrecios, invita: { ...invita(), foto: r.invita } });
        return c.mat.catalogos.length || c.mat.documentos.length ? propio + secServicios().replace('id="servicios"', 'id="catalogo"') : propio;
      });
      const carrusel = comoSeccion('trabajo', () => carruselAcabado({ titulo: c.T.trabajo, fotos: repartir().car, img: c.img, waFoto: c.waFoto }));
      const cob = (c.brief.zona?.cobertura || []).map((x) => String(x).trim()).filter(Boolean);
      const zona = comoSeccion('zona', () => zonaAcabado({ titulo: c.neg.ciudad ? `Trabajamos en ${c.neg.ciudad} y alrededores` : 'Dónde trabajamos', texto: '', lugares: cob }));
      const cierre = comoSeccion('cierre', () => cierreAcabado({ etiqueta: [c.T.contacto, c.neg.ciudad].filter(Boolean).join(' en '), titulo: 'Hablemos de tu proyecto', texto: c.t.subtitulo, boton: c.t.cta, wa: c.wa, foto: repartir().cierre, img: c.img, linea: cob.length ? `Atendemos ${cob.join(' · ')}` : '' }));
      const contacto = comoSeccion('contacto', () => {
        const ct = c.brief.contacto || {};
        const marca = marcaAcabado({ logoHTML: c.logoBarra, nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 28) });
        return contactoAcabado({ titulo: c.T.contacto, logo: marca, wa: c.wa, boton: c.t.cta, tel: c.d.tel, dir: direccionTexto(c.brief), horario: typeof ct.horarios === 'string' ? ct.horarios : '', email: ct.email, redes: redes(ct), servicios: c.grupos.map((g) => g.nombre), invita: invita() });
      });
      return [servicios, carrusel, secSobre, secProceso, secEquipo, secResenas, zona, cierre, secFaq, secVideo, contacto];
    },
    claseHtml: 'fx-none',
    css: CSS_ACABADO,
    js: () => JS_ACABADO,
    final: (html, c) => retocarAcabado(html, { marca: marcaAcabado({ logoHTML: c.logoBarra, nombre: c.d.nombre, giro: giroCorto(c.neg.giro_texto, 28) }), navs: c.navs || [], wa: c.wa, tel: c.d.tel, boton: c.t.cta, nombre: c.d.nombre }),
  },
};
