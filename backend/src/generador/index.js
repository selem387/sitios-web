// Generador de sitios WordPress: brief → diseño → textos → publicación en Multisite → auditoría → 1 corrección.
//   POST /entrevista/v1/sesiones/:id/generar   {forzar_wordpress?, slug?}        → 202 {sitio_id}
//   POST /entrevista/v1/generar                {brief, usuario_id?, slug?}        → 202 {sitio_id, sesion_id} (pilotos sin entrevista)
//   GET  /entrevista/v1/sitios/:id                                                 → estado + reporte
// Mismo X-API-Key que la entrevista.
import crypto from 'node:crypto';
import { revisarYCorregir } from './revision_visual.js';
import { config } from '../config.js';
import { HttpError } from '../util.js';
import { esLetra } from './opciones/letras.js';
import * as db from '../entrevista/db.js';
import { resolverSubtipo, datosDiseno } from '../entrevista/subtipo.js';
import { generarVariaciones, generarThemeJsonHints, contraste } from '../entrevista/tema.js';
import { mergeProfundo } from '../entrevista/agente.js';
import { redactar } from './contenido.js';
import { paginaInicio, paginaTexto, piePagina, cabecera, waUrl } from './bloques.js';
import { procesarMateriales } from './materiales.js';
import { asignarDominio } from './dominios.js';
import { apuntarDominio, registros as registrosDns } from './dns_godaddy.js';
import { crearPropuestasHTML, textosPropuestas } from './propuestas_html.js';
import { resolverMapa } from './giros/index.js';
import * as wp from './wp.js';
import { sitioDePropuesta } from './sitio_propuesta.js';
import { NOMBRES_GENERAL } from './propuestas_general.js';
import { crearSitioVivo, disenoElegido } from '../panel/sitios.js';
import { avisar } from '../entrevista/avisos.js';
import { horarioEstructurado, horarioTexto, sinVacios, tipoPorSubtipo } from './datos_ia.js';
import { direccionTexto } from './datos_brief.js';

const q = db.q;
const igual = (a, b) => { const x = Buffer.from(String(a || '')); const y = Buffer.from(String(b || '')); return y.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y); };

export const slugify = (s) => String(s || 'sitio').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'sitio';
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/* ------------------------------------------------------------------ */
/* Estilos globales del sitio                                          */
/* ------------------------------------------------------------------ */

export function estilosGlobales(vars, estilo) {
  const tipo = vars.archivos[Object.keys(vars.archivos).find((k) => k.includes('/typography/'))];
  const hints = generarThemeJsonHints(estilo?.theme_json_hints || {});
  const p = vars.paleta;
  // Texto del botón: blanco si contrasta ≥ 4.5 sobre primary; si no, el color de texto principal.
  const textoBoton = contraste('#FFFFFF', p.primary) >= 4.5 ? '#FFFFFF' : p.main;
  const settings = mergeProfundo(hints.settings, {
    color: { palette: Object.entries(p).map(([slug, color]) => ({ slug, color, name: slug })) },
    typography: { fontFamilies: tipo.settings.typography.fontFamilies.map(({ googleFontsUrl, ...f }) => f) },
  });
  const styles = mergeProfundo(mergeProfundo(tipo.styles, hints.styles), {
    color: { background: 'var(--wp--preset--color--base)', text: 'var(--wp--preset--color--main)' },
    elements: {
      button: { color: { background: 'var(--wp--preset--color--primary)', text: textoBoton } },
      link: { color: { text: 'var(--wp--preset--color--primary)' } },
    },
  });
  return { settings, styles };
}

/* ------------------------------------------------------------------ */
/* SEO / GEO                                                           */
/* ------------------------------------------------------------------ */

const ETIQUETA_SERVICIOS = { inmobiliaria: 'Propiedades', clinica: 'Tratamientos', restaurante: 'Menú', tienda: 'Productos', educacion: 'Cursos', turismo: 'Experiencias' };
const TIPO_LD = { inmobiliaria: 'RealEstateAgent', clinica: 'MedicalClinic', restaurante: 'Restaurant', servicios: 'ProfessionalService', tienda: 'Store', oficios: 'HomeAndConstructionBusiness', educacion: 'EducationalOrganization', turismo: 'LodgingBusiness' };

export function jsonLd(brief, cont, url, arquetipo) {
  const c = brief.contacto || {}; const d = c.direccion && typeof c.direccion === 'object' ? c.direccion : {};
  const r = brief.modulos?.restaurante || {};
  const horario = horarioEstructurado(c.horarios);
  const negocio = {
    '@type': tipoPorSubtipo(brief) || TIPO_LD[arquetipo] || 'LocalBusiness', '@id': `${url}#negocio`, name: brief.negocio?.nombre, url,
    description: cont.descripcion_meta,
    ...(c.telefono || c.whatsapp ? { telephone: c.telefono || c.whatsapp } : {}),
    ...(c.email ? { email: c.email } : {}),
    ...(d.ciudad ? { address: { '@type': 'PostalAddress', streetAddress: [d.calle, d.colonia].filter(Boolean).join(', ') || undefined, addressLocality: d.ciudad, addressRegion: d.estado, postalCode: d.cp, addressCountry: 'MX' } } : {}),
    ...(horario ? { openingHoursSpecification: horario } : {}),
    ...(c.google_maps_url || brief.prospeccion?.maps_url ? { hasMap: c.google_maps_url || brief.prospeccion.maps_url } : {}),
    ...(brief.zona?.cobertura?.length ? { areaServed: brief.zona.cobertura } : {}),
    ...(Object.values(c.redes || {}).filter(Boolean).length ? { sameAs: Object.values(c.redes).filter((u) => /^https?:/.test(u)) } : {}),
    ...(arquetipo === 'restaurante' && r.reservaciones === true ? { acceptsReservations: true } : {}),
    ...(cont.servicios?.items?.length ? { makesOffer: cont.servicios.items.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.titulo, description: s.texto } })) } : {}),
  };
  const grafo = [negocio, { '@type': 'WebSite', '@id': `${url}#web`, url, name: brief.negocio?.nombre, inLanguage: 'es-MX', publisher: { '@id': `${url}#negocio` } }];
  if (cont.faq?.length) grafo.push({ '@type': 'FAQPage', mainEntity: cont.faq.map((f) => ({ '@type': 'Question', name: f.pregunta, acceptedAnswer: { '@type': 'Answer', text: f.respuesta } })) });
  return { '@context': 'https://schema.org', '@graph': sinVacios(grafo) };
}

/** llms.txt: resumen del negocio en texto simple para asistentes de IA. Las secciones sin datos no salen. */
export function llmsTxt(brief, cont, url) {
  const c = brief.contacto || {};
  const seccion = (titulo, lineas) => { const l = lineas.filter(Boolean); return l.length ? ['', `## ${titulo}`, ...l] : []; };
  const dir = direccionTexto(brief);
  const hor = horarioTexto(c.horarios);
  const mapa = c.google_maps_url || brief.prospeccion?.maps_url;
  const resumen = cont.llms_resumen || cont.descripcion_meta;
  return [
    `# ${brief.negocio?.nombre || ''}`,
    ...(resumen ? ['', `> ${resumen}`] : []),
    ...seccion('Servicios', (cont.servicios?.items || []).filter((s) => s?.titulo).map((s) => `- ${s.titulo}${s.texto ? `: ${s.texto}` : ''}`)),
    ...seccion('Ubicación y horario', [dir && `- Dirección: ${dir}`, mapa && `- Mapa: ${mapa}`, hor && `- Horario: ${hor}`, brief.zona?.cobertura?.length ? `- Zona que atiende: ${brief.zona.cobertura.join(', ')}` : '']),
    ...seccion('Contacto', [c.whatsapp && waUrl(c.whatsapp) ? `- WhatsApp: ${waUrl(c.whatsapp)}` : '', c.telefono ? `- Teléfono: ${c.telefono}` : '', c.email ? `- Correo: ${c.email}` : '']),
    ...seccion('Páginas', [`- [Inicio](${url})`, `- [Aviso de privacidad](${url}aviso-de-privacidad)`]),
    ...seccion('Preguntas frecuentes', (cont.faq || []).map((f) => `- ${f.pregunta} ${f.respuesta}`)),
  ].join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

function avisoPrivacidad(brief) {
  const n = brief.negocio?.nombre || 'El responsable';
  const email = brief.contacto?.email;
  return [
    `${n} es responsable del tratamiento de los datos personales que nos compartes por este sitio, WhatsApp, teléfono o correo.`,
    'Usamos tus datos (nombre, teléfono, correo y el mensaje que nos envías) solo para responder tu solicitud, darte seguimiento y, si nos contratas, prestarte el servicio. No los vendemos ni los compartimos con terceros salvo obligación legal.',
    `Puedes ejercer tus derechos de acceso, rectificación, cancelación u oposición (ARCO) o revocar tu consentimiento escribiéndonos${email ? ` a ${email}` : ' por WhatsApp'}.`,
    'Este aviso puede cambiar; la versión vigente siempre estará en esta página.',
  ];
}

/* ------------------------------------------------------------------ */
/* Orquestador                                                         */
/* ------------------------------------------------------------------ */

async function fotosDelSitio(entrevistaId, brief) {
  const assets = (await db.assetsDe(entrevistaId)).filter((a) => a.usar && a.calidad !== 'mala' && /^foto_|logo/.test(a.tipo));
  const vertical = brief.fotos?.vertical_hero_asset_id;
  const hero = assets.find((a) => String(a.id) === String(vertical) || a.clave === vertical)
    || assets.find((a) => ['foto_local', 'foto_producto', 'foto_equipo', 'foto_fundador'].includes(a.tipo) && a.calidad === 'buena')
    || assets.find((a) => a.tipo !== 'logo');
  const sobre = assets.find((a) => a !== hero && ['foto_fundador', 'foto_equipo', 'foto_local'].includes(a.tipo));
  return { hero, sobre };
}

async function auditar(url) {
  const a = await auditarRender(url);
  // Regla propia del generador: una landing con muy poco texto no compite (SEO/GEO ni conversión).
  const palabras = a?.propio?.checks?.palabras;
  if (typeof palabras === 'number' && palabras < 250) { a.p0 = [...(a.p0 || []), `Contenido pobre: ${palabras} palabras (mínimo 250)`]; a.publicable = false; }
  return a;
}

async function auditarRender(url) {
  if (!config.renderUrl) return { error: 'RENDER_URL no configurada' };
  const r = await fetch(`${config.renderUrl}/v1/auditar`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': config.renderApiKey },
    body: JSON.stringify({ url }), signal: AbortSignal.timeout(300000),
  });
  return r.ok ? r.json() : { error: `render ${r.status}` };
}

/** Correcciones a partir de la auditoría: qué cambia en la segunda vuelta. */
export function planCorreccion(aud) {
  const textos = []; const ajustes = {};
  for (const p of aud?.p0 || []) {
    if (/rendimiento/i.test(p) && (aud.lighthouse?.metricas?.lcp_ms || 0) > 3000) ajustes.heroSinFoto = true;
    if (/H1/.test(p)) textos.push('Debe existir exactamente un H1 (el del hero).');
    if (/Contenido pobre/.test(p)) textos.push('La página quedó con muy poco texto: entrega 4-6 servicios con 2 frases cada uno, sección "sobre" de 2-3 párrafos y 5-6 preguntas frecuentes.');
  }
  const slop = (aud?.impeccable?.hallazgos || []).filter((h) => h.categoria === 'slop');
  if (slop.length) textos.push(`Impeccable marcó clichés: ${[...new Set(slop.map((h) => h.nombre || h.regla))].slice(0, 6).join(', ')}. Reescribe evitando esas fórmulas.`);
  if ((aud?.impeccable?.hallazgos || []).some((h) => /contrast/i.test(h.regla || ''))) ajustes.subirContraste = true;
  return { textos, ajustes, hay: textos.length > 0 || Object.keys(ajustes).length > 0 };
}

async function guardarSitio(id, cambios) {
  const cols = Object.keys(cambios);
  const vals = cols.map((k) => (cambios[k] && typeof cambios[k] === 'object' && !(cambios[k] instanceof Date) ? JSON.stringify(cambios[k]) : cambios[k]));
  await q(`UPDATE sitios SET ${cols.map((k, i) => `${k}=$${i + 2}`).join(', ')}, actualizado=now() WHERE id=$1`, [id, ...vals]);
}

export async function generarSitio(sitioId, entrevista, { slug } = {}) {
  const brief = entrevista.brief || {};
  const reporte = { pasos: [], avisos: [] };
  const paso = (p, extra = {}) => { reporte.pasos.push({ paso: p, t: new Date().toISOString(), ...extra }); return guardarSitio(sitioId, { reporte }); };
  try {
    // 1) Subtipo y datos de diseño.
    let arquetipo = brief.negocio?.arquetipo, subtipo = brief.negocio?.subtipo_resuelto || brief.negocio?.subtipo, fuente = brief.negocio?.subtipo_fuente || 'ari';
    if (!arquetipo || !subtipo) { const r = resolverSubtipo(brief, await db.arquetipos()); arquetipo = r.arquetipo; subtipo = r.subtipo; fuente = r.fuente; }
    const prop = brief.marca?.propuestas;
    const elegida = prop?.elegido ? prop.opciones?.find((o) => o.etiqueta === prop.elegido) : null;
    const deColores = prop?.colores_de ? prop.opciones?.find((o) => o.etiqueta === prop.colores_de) : null;
    const estiloSlug = elegida?.estilo || brief.marca?.estilo || null;
    const dd = await datosDiseno({ arquetipo, subtipo, estilo: estiloSlug });
    // Materiales del cliente (análisis guardado): logo, portada, menú, productos y resto de imágenes. Nunca se omiten.
    const mat = await procesarMateriales(entrevista.id, brief, { aceptarLoQueHay: true });
    await paso('materiales', { logo: !!mat.logo, hero: mat.hero?.url || null, fotos: mat.fotos.length, menus: mat.menus.length, otras: mat.otras.length, items_menu: mat.menu_texto.reduce((n, x) => n + (x.items?.length || 0), 0), avisos: mat.avisos });
    await guardarSitio(sitioId, { subtipo_resuelto: `${arquetipo}/${subtipo}`, subtipo_fuente: fuente });
    await paso('diseno', { arquetipo, subtipo, estilo: estiloSlug, propuesta: elegida?.letra || null, tipografia: elegida?.tipografia || dd.tipografia_recomendada });

    // 2) Variaciones de tema (paleta + tipografía) → estilos globales del sitio.
    // Con propuesta elegida: misma tipografía y paleta que vio el cliente (o la paleta de la opción que pidió mezclar).
    const estiloBase = elegida ? { ...(dd.estilo_diseno || {}), tipografia: elegida.tipografia, tipografia_alternativa: null } : (dd.estilo_diseno || {});
    const subBase = elegida ? { ...(dd.subtipo_diseno || {}), tipografia_giro: null } : (dd.subtipo_diseno || {});
    const palRef = (deColores || elegida)?.paleta;
    const coloresMarca = palRef ? [palRef.primary, palRef['primary-accent'] || palRef.accent].filter(Boolean) : mat.colores;
    // Propuesta elegida (servicios, clínica, etc.): el sitio reproduce esa propuesta tal cual. Nada se regenera.
    const fiel = elegida && NOMBRES_GENERAL[elegida.layout] ? await sitioDePropuesta({ brief, mat, prop, elegida, deColores }) : null;
    let vars, estilos;
    if (fiel) {
      vars = { googleFontsUrl: fiel.fuentesUrl };
      estilos = fiel.estilos;
      await paso('tema', { fuente: 'propuesta', propuesta: elegida.letra, layout: elegida.layout, paleta: fiel.esperado.paleta, tipografia: fiel.esperado.fuentes });
    } else {
      vars = generarVariaciones({ estilo: estiloBase, subtipo_diseno: subBase, colores_marca: coloresMarca, slug_sitio: slug, semilla: hash(entrevista.id) });
      reporte.avisos.push(...vars.avisos);
      estilos = estilosGlobales(vars, dd.estilo_diseno);
      await paso('tema', { paleta: vars.paleta, tipografia: vars.tipografia });
    }

    // 3) Textos.
    let red = await redactar(brief, { ...dd, menu_texto: mat.menu_texto });
    await paso('textos', { modelo: red.model, ms: red.duracion_ms, tokens: red.usage, avisos: red.data._avisos });
    reporte.contenido = red.data;

    // 4) Sitio en el Multisite.
    const dominio = `sw-${slug}.${config.wpDominioBase}`;
    const sitio = await wp.crearSitio({ dominio, titulo: brief.negocio?.nombre || slug });
    const url = sitio.url.replace(/^http:/, 'https:');
    // Regenerar el mismo dominio: la fila anterior queda como histórico sin dominio.
    await q(`UPDATE sitios SET dominio=NULL, estado=CASE WHEN estado IN ('listo','requiere_revision') THEN 'reemplazado' ELSE estado END, actualizado=now() WHERE dominio=$1 AND id<>$2`, [dominio, sitioId]);
    await guardarSitio(sitioId, { dominio, blog_id_wp: sitio.blog_id, url_publica: url, estado: 'publicando' });
    await paso('sitio_wp', sitio);

    const fotos = await fotosDelSitio(entrevista.id, brief);
    const contacto = brief.contacto || {};
    const mensajeWa = contacto.mensaje_whatsapp_inicial || red.data.whatsapp_mensaje || `Hola, vi su página y quiero información.`;

    const publicar = async (cont, ajustes = {}) => {
      if (fiel) {
        return wp.aplicar(sitio.blog_id, {
          estilos, fuentes_url: fiel.fuentesUrl, medios: fiel.medios,
          paginas: [
            { slug: 'inicio', titulo: cont.titulo_sitio || brief.negocio?.nombre, contenido: fiel.contenido, inicio: true, descripcion: cont.descripcion_meta, plantilla: 'page-no-title' },
            { slug: 'aviso-de-privacidad', titulo: 'Aviso de privacidad', contenido: paginaTexto('Aviso de privacidad', avisoPrivacidad(brief)), descripcion: `Aviso de privacidad de ${brief.negocio?.nombre || ''}`, plantilla: 'page-no-title' },
          ],
          menu: fiel.menu,
          partes: { header: fiel.header, footer: fiel.footer },
          opciones: {
            logo_clave: fiel.logoClave, descripcion: cont.lema || cont.descripcion_meta, whatsapp: waUrl(contacto.whatsapp) ? String(contacto.whatsapp) : '', whatsapp_mensaje: mensajeWa,
            jsonld: jsonLd(brief, cont, url, arquetipo), llms: llmsTxt(brief, cont, url),
          },
        });
      }
      const medios = [];
      const heroUrl = mat.hero?.url || fotos.hero?.url;
      if (heroUrl && !ajustes.heroSinFoto) medios.push({ clave: 'hero', url: heroUrl, alt: cont.alt_hero || mat.hero?.alt || brief.negocio?.nombre, provisional: !!mat.hero?.provisional });
      const sobreFoto = mat.fotos.find((f) => f.url !== heroUrl && ['foto_local', 'foto_equipo', 'foto_fundador'].includes(f.tipo)) || (fotos.sobre && fotos.sobre.url !== heroUrl ? { url: fotos.sobre.url, alt: fotos.sobre.descripcion_ia } : null);
      if (sobreFoto) medios.push({ clave: 'sobre', url: sobreFoto.url, alt: cont.alt_sobre || sobreFoto.alt || '' });
      if (mat.logo) medios.push({ clave: 'logo', url: mat.logo.url, alt: brief.negocio?.nombre || 'Logo' });
      const usadas = new Set(medios.map((m) => m.url));
      // Productos destacados: recortes con nombre + precio del menú si coincide.
      const precios = new Map(mat.menu_texto.flatMap((sec) => (sec.items || []).map((it) => [String(it.nombre).toLowerCase(), it])));
      const buscarPrecio = (nombre) => { const k = String(nombre || '').toLowerCase(); return precios.get(k) || [...precios.entries()].find(([n]) => n && (n.includes(k) || k.includes(n)))?.[1]; };
      const destacados = mat.fotos.filter((f) => f.tipo === 'foto_producto' && !usadas.has(f.url)).slice(0, 8).map((f, i) => {
        const it = buscarPrecio(f.alt); medios.push({ clave: `prod${i + 1}`, url: f.url, alt: f.alt }); usadas.add(f.url);
        return { clave: `prod${i + 1}`, nombre: f.alt || it?.nombre || 'Producto', precio: it?.precio || '', descripcion: it?.descripcion || '' };
      });
      const menus = mat.menus.filter((m) => !usadas.has(m.url)).map((m, i) => { medios.push({ clave: `menu${i + 1}`, url: m.url, alt: m.alt }); usadas.add(m.url); return { clave: `menu${i + 1}`, alt: m.alt }; });
      const galeriaImgs = [...mat.fotos, ...mat.otras].filter((m) => !usadas.has(m.url)).map((m, i) => { medios.push({ clave: `gal${i + 1}`, url: m.url, alt: m.alt }); usadas.add(m.url); return { clave: `gal${i + 1}`, alt: m.alt }; });
      const ctx = {
        densidad: brief.marca?.densidad || 'media',
        wa: waUrl(contacto.whatsapp, mensajeWa),
        tel: contacto.telefono ? `tel:${String(contacto.telefono).replace(/[^\d+]/g, '')}` : null,
        contacto,
        medios: Object.fromEntries(medios.map((m) => [m.clave, m])),
        destacados, menus, galeria: galeriaImgs, menuTexto: mat.menu_texto,
      };
      const conf = brief.confianza || {};
      const contenido = paginaInicio({
        ...cont,
        confianza: { ...(cont.confianza || {}), cifras: (conf.cifras || []).filter((x) => x?.valor && x?.etiqueta), testimonios: (conf.testimonios || []).filter((t) => t?.texto && t?.autor), certificaciones: conf.certificaciones || [] },
      }, ctx);
      const menu = [
        ...(menus.length || mat.menu_texto.length ? [{ texto: 'Menú', url: '#menu' }] : [{ texto: ETIQUETA_SERVICIOS[arquetipo] || 'Servicios', url: destacados.length ? '#destacados' : '#servicios' }]),
        ...(cont.faq?.length ? [{ texto: 'Preguntas', url: '#preguntas' }] : []),
        { texto: 'Contacto', url: '#contacto' },
      ];
      return wp.aplicar(sitio.blog_id, {
        estilos, fuentes_url: vars.googleFontsUrl, medios,
        paginas: [
          { slug: 'inicio', titulo: cont.titulo_sitio, contenido, inicio: true, descripcion: cont.descripcion_meta, plantilla: 'page-no-title' },
          { slug: 'aviso-de-privacidad', titulo: 'Aviso de privacidad', contenido: paginaTexto('Aviso de privacidad', avisoPrivacidad(brief)), descripcion: `Aviso de privacidad de ${brief.negocio?.nombre || ''}`, plantilla: 'page-no-title' },
        ],
        menu,
        partes: { header: cabecera({ conLogo: !!mat.logo }), footer: piePagina({ nombre: brief.negocio?.nombre || '', lema: cont.lema, wa: ctx.wa, contacto }) },
        opciones: {
          logo_clave: mat.logo ? 'logo' : '', descripcion: cont.lema || cont.descripcion_meta, whatsapp: waUrl(contacto.whatsapp) ? String(contacto.whatsapp) : '', whatsapp_mensaje: mensajeWa,
          jsonld: jsonLd(brief, cont, url, arquetipo), llms: llmsTxt(brief, cont, url),
        },
      });
    };

    const ap = await publicar(red.data);
    await paso('publicado', { log: ap.log, paginas: ap.paginas });

    // Cuenta del dueño en wp-admin (sin contraseña: código al correo o Google). Si falla, se avisa y se puede repetir.
    const correoDueno = brief.administracion?.email || contacto.email;
    if (correoDueno) {
      try {
        const d = await wp.asignarDueno(sitio.blog_id, { email: correoDueno, nombre: brief.cliente?.nombre || '', apiUrl: config.publicUrl, google: Boolean(config.googleClientId && config.googleClientSecret), arquetipo });
        await paso('dueno_wp', { email: d.email, acceso: d.acceso });
      } catch (err) { reporte.avisos.push(`No se pudo dar de alta al dueño en WordPress: ${err.message}`); }
    } else reporte.avisos.push('El brief no tiene correo del dueño; no se creó su acceso a wp-admin.');

    // 5) Dominio de vista previa (Traefik) si aún no responde.
    if (!(await wp.responde(url))) {
      const d = await wp.registrarDominioEasypanel(dominio);
      await paso('dominio', d);
      if (!d.ok) reporte.avisos.push(`Registrar en Easypanel el dominio ${dominio} → ${config.wpEasypanelServicio}:80`);
      // Esperar a que Traefik tome el dominio (o a que alguien lo registre a mano) antes de auditar: hasta 10 min.
      let listo = false;
      for (let i = 0; i < 40 && !listo; i++) { await new Promise((r) => setTimeout(r, 15000)); listo = await wp.responde(url); }
      if (!listo) {
        await guardarSitio(sitioId, { estado: 'esperando_dominio', reporte });
        await db.evento(entrevista.id, 'sitio_esperando_dominio', { sitio_id: sitioId, dominio });
        return { url, publicable: false, esperando_dominio: true };
      }
    }

    // 6) Auditoría + una corrección.
    const revisarImagenes = async (a) => {
      const html = await fetch(url, { signal: AbortSignal.timeout(30000) }).then((r) => r.text()).catch(() => '');
      const imgs = (html.match(/<img\b/g) || []).length;
      const minimo = Math.min(3, mat.total_imagenes || 0);
      a.p0 = a.p0 || [];
      if (minimo && imgs < minimo) a.p0.push(`Solo ${imgs} imágenes en la página; el cliente mandó ${mat.total_imagenes}`);
      if (mat.logo && !/custom-logo/.test(html)) a.p0.push('No se ve el logo del cliente');
      if (!mat.total_imagenes && imgs < 1) a.p0.push('Página sin imágenes');
      // Fidelidad a la propuesta elegida: misma composición, paleta, fuentes, titular y todas sus fotos sin repetir.
      if (fiel) {
        const e = fiel.esperado, h = html.toLowerCase();
        if (!h.includes(`iap l-${e.layout}`)) a.p0.push(`La composición no es la de la propuesta ${e.letra} (${e.layout})`);
        for (const [n, col] of [['fondo', e.paleta.bg], ['texto', e.paleta.fg], ['botón', e.paleta.primary]]) if (col && !h.includes(String(col).toLowerCase())) a.p0.push(`El color de ${n} ${col} de la propuesta no está en el sitio`);
        for (const fam of [e.fuentes.titulos, e.fuentes.cuerpo]) if (fam && !h.includes(String(fam).toLowerCase().replace(/ /g, '+'))) a.p0.push(`Falta la fuente ${fam} de la propuesta`);
        if (e.titular && !html.includes(e.titular.replace(/&/g, '&amp;'))) a.p0.push('El titular no es el de la propuesta');
        const ids = (html.match(/wp-image-(\d+)/g) || []);
        const unicos = new Set(ids);
        if (unicos.size < e.fotos.length) a.p0.push(`Solo ${unicos.size} de las ${e.fotos.length} fotos de la propuesta están en el sitio`);
        if (ids.length > unicos.size) a.p0.push('Hay fotos repetidas en la página');
        if (e.layout === 'portada' && e.heroFoto && !/wp-block-cover[^>]*h-portada|h-portada[^>]*wp-block-cover/.test(html)) a.p0.push('La portada no tiene la foto a pantalla completa de la propuesta');
      }
      if (a.p0.length) a.publicable = false;
      return a;
    };
    let aud = await revisarImagenes(await auditar(url));
    await guardarSitio(sitioId, { lighthouse_json: aud.lighthouse || null });
    await paso('auditoria_1', { p0: aud.p0, puntajes: aud.lighthouse?.puntajes, slop: aud.impeccable?.por_categoria });
    const plan = planCorreccion(aud);
    if (!aud.publicable && plan.hay) {
      if (plan.textos.length) red = await redactar(brief, { ...dd, menu_texto: mat.menu_texto }, { correcciones: plan.textos });
      await publicar(red.data, plan.ajustes);
      aud = await revisarImagenes(await auditar(url));
      await guardarSitio(sitioId, { lighthouse_json: aud.lighthouse || null });
      await paso('auditoria_2', { correcciones: plan, p0: aud.p0, puntajes: aud.lighthouse?.puntajes });
    }
    reporte.auditoria = { p0: aud.p0 || [], publicable: !!aud.publicable, captura: aud.propio?.captura?.url || null, impeccable: aud.impeccable?.hallazgos?.slice(0, 40) || [], propio: aud.propio?.checks || null };
    await guardarSitio(sitioId, { estado: aud.publicable ? 'listo' : 'requiere_revision', reporte, publicado: new Date() });
    await db.evento(entrevista.id, 'sitio_generado', { sitio_id: sitioId, url, publicable: !!aud.publicable });
    return { url, publicable: !!aud.publicable };
  } catch (err) {
    reporte.error = String(err.message || err).slice(0, 1000);
    reporte.error_stack = String(err.stack || '').split('\n').slice(0, 6).join(' | ');
    await guardarSitio(sitioId, { estado: 'error', reporte }).catch(() => {});
    console.error('generarSitio', sitioId, err);
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* Rutas                                                               */
/* ------------------------------------------------------------------ */

export async function encolar(entrevista, { slug, forzarWordpress }) {
  const plat = entrevista.brief?.plataforma?.plataforma || entrevista.brief?.plataforma;
  // Plataforma "app": sitio en vivo desde la base, administrado por el dueño en su panel propio.
  // Con WordPress suspendido (config.wordpressActivo=false) todo cae aquí, aunque se pida forzar_wordpress.
  if (!config.wordpressActivo || (plat === 'app' && !forzarWordpress)) {
    // Un sitio creado al elegir la opción (marcado _previo_cierre) todavía no se le ha entregado: cuenta como nuevo.
    const habia = (await q(`SELECT 1 FROM sitios_vivos WHERE entrevista_id=$1 AND NOT (contenido ? '_previo_cierre')`, [entrevista.id]).catch(() => ({ rows: [] }))).rows.length > 0;
    const sv = await crearSitioVivo(entrevista, { slug }).catch((x) => { throw new HttpError(x.status || 500, x.message); });
    const previa = `${config.publicUrl}/s/${sv.slug}`;
    // Sitio nuevo: Ari le manda la liga por su chat (WhatsApp o web), como prometió al cerrar.
    if (!habia) await q(`UPDATE sitios_vivos SET contenido = contenido - '_previo_cierre' WHERE id=$1`, [sv.id]).catch(() => {});
    if (!habia) await avisar(entrevista.id, [`Tu página ya quedó 🎉: ${previa}`, 'Ábrela desde tu celular y dime qué quieres ajustar; los cambios los aplico aquí mismo.'], { evento: 'sitio_vivo_listo', datos: { sitio_vivo_id: sv.id } }).catch((err) => console.error('aviso sitio vivo', err.message));
    return { sitio_vivo_id: sv.id, slug: sv.slug, estado: 'vivo', previa };
  }
  const s = slugify(slug || entrevista.brief?.negocio?.nombre || entrevista.id.slice(0, 8));
  const r = await q(`INSERT INTO sitios (entrevista_id, estado) VALUES ($1,'generando') RETURNING id`, [entrevista.id]);
  const sitioId = r.rows[0].id;
  generarSitio(sitioId, entrevista, { slug: s }).catch(() => {}); // segundo plano; el estado queda en la tabla sitios
  return { sitio_id: sitioId, slug: s, estado: 'generando' };
}

export function registerGeneradorRoutes(app, wrap) {
  const auth = (c) => { if (!igual(c.req.header('x-api-key'), config.entrevistaApiKey)) throw new HttpError(401, 'X-API-Key inválida'); };

  // Bot de Telegram de Sebastián (plantillas desde páginas de referencia, 18-nov-2026): botones Aprobar / Descartar.
  app.post('/telegram/webhook', async (c) => {
    const { atenderTelegram } = await import('./plantillas_ref.js');
    const r = await atenderTelegram(await c.req.json().catch(() => ({})), c.req.header('x-telegram-bot-api-secret-token') || '').catch((err) => ({ ok: false, motivo: err.message }));
    return c.json({ ok: !!r.ok }, r.motivo === 'secreto' ? 401 : 200);
  });
  import('./plantillas_ref.js').then((m) => { m.configurarWebhook(config.publicUrl); m.refrescarAprobadas(); }).catch(() => {});

  // Generar UNA opción del registro para una sesión que ya tiene propuestas (lo mismo que herramientas/generar_opcion.mjs,
  // pero por API, para probar opciones nuevas sin entrar al contenedor). {letra, aplicar?} → salida de la herramienta.
  app.post('/entrevista/v1/sesiones/:id/opcion', wrap(async (c) => {
    auth(c);
    const b = await c.req.json().catch(() => ({}));
    const letra = String(b.letra || '').toUpperCase();
    if (!esLetra(letra)) throw new HttpError(400, 'letra inválida');
    if (!/^[0-9a-f-]{36}$/i.test(c.req.param('id'))) throw new HttpError(400, 'id inválido');
    const { execFile } = await import('node:child_process');
    const herramienta = new URL('../herramientas/generar_opcion.mjs', import.meta.url).pathname;
    const args = [herramienta, letra, c.req.param('id'), ...(b.aplicar ? ['--aplicar'] : [])];
    const salida = await new Promise((ok) => execFile(process.execPath, args, { timeout: 180000, cwd: process.cwd() }, (err, out, errOut) => ok({ ok: !err, salida: `${out}${errOut}`.slice(-3000) })));
    return c.json(salida, salida.ok ? 200 : 422);
  }));

  // Prueba de la reconstrucción de una página de referencia con los datos de una entrevista (no toca la entrevista).
  const pruebasRef = new Map();
  app.post('/entrevista/v1/referencia/probar', wrap(async (c) => {
    auth(c);
    const b = await c.req.json().catch(() => ({}));
    if (!/^https?:\/\//.test(b.url || '')) throw new HttpError(400, 'falta url');
    const e = b.entrevista_id ? await db.obtener(b.entrevista_id) : b.negocio ? await db.q("SELECT id FROM entrevistas WHERE brief->'negocio'->>'nombre' ILIKE $1 ORDER BY actualizado DESC LIMIT 1", [`%${b.negocio}%`]).then((r) => (r.rows[0] ? db.obtener(r.rows[0].id) : null)) : null;
    const brief = e?.brief || { negocio: { nombre: 'Negocio de prueba', arquetipo: 'generico' }, contacto: {} };
    const id = crypto.randomUUID().slice(0, 8);
    pruebasRef.set(id, { estado: 'trabajando', t0: Date.now() });
    (async () => {
      const { procesarMateriales } = await import('./materiales.js');
      const { reconstruirReferencia } = await import('./reconstruir.js');
      const { resolverMapa } = await import('./giros/index.js');
      const mat = e ? await procesarMateriales(e.id, brief) : { colores: [], trabajos: [], local: [], otras: [] };
      const r = await reconstruirReferencia(b.url, { brief, mat, titulos: resolverMapa(brief, 'nuevo').nombres || {} });
      pruebasRef.set(id, { estado: 'lista', parecido: r.parecido, muestra: r.muestra, referencia: r.capturas, plano: r.plano, ms: Date.now() - pruebasRef.get(id).t0 });
    })().catch((err) => pruebasRef.set(id, { estado: 'fallo', error: err.message, code: err.code || null, muestra: err.muestra || null, plano: err.plano || null }));
    return c.json({ id }, 202);
  }));
  app.get('/entrevista/v1/referencia/probar/:id', wrap(async (c) => { auth(c); return c.json(pruebasRef.get(c.req.param('id')) || { estado: 'no existe' }); }));

  app.post('/entrevista/v1/sesiones/:id/generar', wrap(async (c) => {
    auth(c);
    const b = await c.req.json().catch(() => ({}));
    const e = await db.obtener(c.req.param('id'));
    if (!e) throw new HttpError(404, 'no existe');
    return c.json(await encolar(e, { slug: b.slug, forzarWordpress: !!b.forzar_wordpress }), 202);
  }));

  // Piloto: brief directo, sin entrevista por WhatsApp. Crea una entrevista "completada" para enlazar el sitio.
  app.post('/entrevista/v1/generar', wrap(async (c) => {
    auth(c);
    const b = await c.req.json().catch(() => { throw new HttpError(400, 'JSON inválido'); });
    if (!b.brief?.negocio?.nombre) throw new HttpError(400, 'brief.negocio.nombre es obligatorio');
    const id = crypto.randomUUID();
    await db.crear({ id, usuario_id: b.usuario_id || `piloto-${id.slice(0, 8)}`, canal: 'piloto', metadata: { origen: 'generar_directo' } });
    await db.guardar(id, { brief: b.brief, estado: 'completada', nombre: b.brief.negocio.nombre, arquetipo_slug: b.brief.negocio.arquetipo || null });
    for (const [i, f] of (b.fotos || []).entries()) await db.insertarAsset(id, { clave: f.clave || `foto${i + 1}`, tipo: f.tipo || 'foto_otro', url: f.url, calidad: f.calidad || 'buena', descripcion_ia: f.descripcion || null });
    const e = await db.obtener(id);
    return c.json({ sesion_id: id, ...(await encolar(e, { slug: b.slug, forzarWordpress: true })) }, 202);
  }));

  // Revisión manual: materiales analizados de una sesión.
  app.post('/entrevista/v1/sesiones/:id/materiales', wrap(async (c) => {
    auth(c);
    const e = await db.obtener(c.req.param('id'));
    if (!e) throw new HttpError(404, 'no existe');
    const b = await c.req.json().catch(() => ({}));
    return procesarMateriales(e.id, e.brief || {}, { aceptarLoQueHay: !!b.aceptar });
  }));

  // Propuestas (6 páginas HTML con liga) para una sesión; se guardan en brief.marca.propuestas como "mostradas".
  app.post('/entrevista/v1/sesiones/:id/propuestas', wrap(async (c) => {
    auth(c);
    const e = await db.obtener(c.req.param('id'));
    if (!e) throw new HttpError(404, 'no existe');
    const b = await c.req.json().catch(() => ({}));
    const mat = await procesarMateriales(e.id, e.brief || {}, { aceptarLoQueHay: true });
    if (b.logo_url) mat.logo = { ...(mat.logo || {}), url: b.logo_url };
    // token opcional: regenerar sobre las mismas ligas que ya tiene el cliente (con su mismo mapa); sin token, desde cero.
    const conToken = /^[A-Za-z0-9]{8,40}$/.test(b.token || '');
    const mapa = resolverMapa(e.brief || {}, conToken ? null : 'nuevo');
    const textos = await textosPropuestas(e.brief || {}, mat, { mapa });
    const r = await crearPropuestasHTML(e.brief || {}, mat, textos, conToken ? { token: b.token, mapa } : { mapa });
    const todas = r.opciones.map((o) => ({ etiqueta: o.letra, letra: o.letra, layout: o.layout, nombre: o.nombre, url: o.url, estilo: o.fuentes.estilo, tipografia: { titulos: o.fuentes.titulos, cuerpo: o.fuentes.cuerpo }, paleta: o.paleta }));
    // Agente de revisión y corrección antes de guardarlas como mostradas ({revisar:false} para saltarlo).
    const rev = b.revisar === false ? { pasan: todas, revision: [] } : await revisarYCorregir(todas, { referencia: (e.brief?.marca?.referencias_sitios || [])[0] || null });
    // Regenerar sobre las MISMAS ligas que ya tiene el cliente (10-nov-2026): nunca se quitan letras del brief, porque el
    // cliente ya recibió las 6 ligas y puede elegir cualquiera (si se quitaban, elegir la B tronaba y el bot se ciclaba).
    // La revisión solo corrige las páginas; con token nuevo, se guardan solo las que pasan (como en mostrar()).
    const mismasLigas = !!b.token && b.token === r.token;
    const opciones = mismasLigas || rev.pasan.length < 2 ? todas : rev.pasan;
    const brief = { ...e.brief, marca: { ...e.brief.marca, propuestas: { ...(mismasLigas ? (e.brief?.marca?.propuestas || {}) : {}), estado: 'mostradas', token: r.token, opciones, textos, mapa: r.mapa, relleno: r.relleno || null, usados: [...new Set([...(mismasLigas ? (e.brief?.marca?.propuestas?.usados || []) : []), r.token])] } } };
    await db.guardar(e.id, { brief });
    return { token: r.token, opciones: opciones.map((o) => ({ letra: o.letra, nombre: o.nombre, url: o.url, fuentes: o.tipografia })), revision: (rev.revision || []).map(({ letra, ok, problemas }) => ({ letra, ok, problemas })) };
  }));

  // Rehacer las opciones de un cliente que dijo "ninguna" y se quedó sin respuesta (24-nov-2026, Intiviso Lab): corre la
  // misma ronda de rechazo que el chat, con lo que el cliente ya dijo y sin volver a preguntarle, y le manda las opciones
  // por su chat. Responde de inmediato (202); la generación tarda varios minutos.
  app.post('/entrevista/v1/sesiones/:id/propuestas/rehacer', wrap(async (c) => {
    auth(c);
    const e = await db.obtener(c.req.param('id'));
    if (!e) throw new HttpError(404, 'no existe');
    if (e.brief?.marca?.propuestas?.estado !== 'rechazadas') throw new HttpError(409, `las propuestas están en "${e.brief?.marca?.propuestas?.estado || 'sin propuestas'}", no en "rechazadas"`);
    const { atenderPropuestas } = await import('../entrevista/propuestas.js');
    (async () => {
      try {
        const r = await atenderPropuestas(e, e.brief, { texto: '', forzar: true });
        await db.guardar(e.id, { brief: r.brief });
        await avisar(e.id, r.responder?.textos || [], { evento: 'opciones_rehechas_admin' });
      } catch (err) {
        console.error('rehacer propuestas', err);
        await db.evento(e.id, 'propuestas_error', { error: String(err?.message || err).slice(0, 500), rehacer: true }).catch(() => {});
      }
    })();
    c.status(202);
    return { ok: true, mensaje: 'generando; las opciones le llegan por su chat en unos minutos' };
  }));

  // Conectar el dominio del cliente a su sitio en vivo (opción elegida): {dominio, sesion_id}. Sin elección → 409.
  app.post('/entrevista/v1/dominios', wrap(async (c) => {
    auth(c);
    const b = await c.req.json().catch(() => ({}));
    const dominio = String(b.dominio || '').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dominio)) throw new HttpError(400, 'dominio inválido');
    if (b.modo === 'chat') {
      await asignarDominio({ dominio, modo: 'chat', datos: { nombre: 'Ari · IAprop' } });
      return { ok: true, dominio, modo: 'chat', url: `https://${dominio}/` };
    }
    const e = await db.obtener(b.sesion_id);
    // Ya eligió diseño → el dominio muestra su sitio en vivo con su panel, no el selector de 6 propuestas.
    if (e && disenoElegido(e.brief)) {
      let sv = await crearSitioVivo(e, { dominio });
      if (sv.dominio !== dominio) sv = (await q(`UPDATE sitios_vivos SET dominio=$2, actualizado=now() WHERE id=$1 RETURNING *`, [sv.id, dominio])).rows[0];
      await asignarDominio({ dominio, entrevista_id: e.id, modo: 'vivo', datos: { nombre: e.brief?.negocio?.nombre, sitio_vivo_id: sv.id } });
      // El acceso al panel lo entrega el cron de entregas en cuanto https://<dominio>/admin responda.
      return { ok: true, dominio, modo: 'vivo', url: `https://${dominio}/`, sitio_vivo_id: sv.id };
    }
    // Regla (8-nov-2026): las 6 propuestas nunca se montan en el dominio del cliente; solo la opción elegida.
    throw new HttpError(409, 'el cliente aún no elige diseño: el dominio se monta cuando elija');
  }));

  // DNS en GoDaddy (token en GODADDY_PAT): ver registros y apuntar @/www al servidor.
  app.get('/entrevista/v1/dns/:dominio', wrap(async (c) => { auth(c); return { registros: await registrosDns(c.req.param('dominio')) }; }));
  app.post('/entrevista/v1/dns/:dominio/apuntar', wrap(async (c) => { auth(c); return apuntarDominio(c.req.param('dominio')); }));

  // Registrar la elección del cliente por fuera del chat: {elegido:"A", colores_de?:"C"}.
  app.post('/entrevista/v1/sesiones/:id/propuestas/elegir', wrap(async (c) => {
    auth(c);
    const e = await db.obtener(c.req.param('id'));
    const b = await c.req.json().catch(() => ({}));
    const p = e?.brief?.marca?.propuestas;
    const op = p?.opciones?.find((o) => o.etiqueta === b.elegido);
    if (!op) throw new HttpError(400, 'opción inválida');
    const brief = { ...e.brief, marca: { ...e.brief.marca, estilo: op.estilo, propuestas: { ...p, estado: 'elegida', elegido: b.elegido, colores_de: b.colores_de || null } } };
    await db.guardar(e.id, { brief });
    return { ok: true, estilo: op.estilo };
  }));

  app.get('/entrevista/v1/sitios/:id', wrap(async (c) => {
    auth(c);
    const r = await q(`SELECT * FROM sitios WHERE id=$1`, [Number(c.req.param('id'))]);
    if (!r.rows[0]) throw new HttpError(404, 'no existe');
    return r.rows[0];
  }));

  app.get('/entrevista/v1/generador/salud', wrap(async (c) => {
    auth(c);
    return { wp: await wp.salud().catch((e) => ({ error: e.message })), render: !!config.renderUrl };
  }));
}
