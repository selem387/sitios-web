// Material real de un negocio para sus publicaciones del mes (22-dic-2026, Sebastián: "variante según ángulos de comunicación,
// según diferentes productos, diferentes promociones o eventos que encuentres en Google Maps o el Instagram o el Facebook").
// Junta lo que ya está guardado (ficha de Google, reseñas, redes y fotos) sin salir a buscar nada. Nada se inventa.
import * as edb from '../entrevista/db.js';

const limpio = (s, max = 600) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const DIA = 86400e3;

/** Fotos que sirven: las que el negocio usa en su página, sin logos, capturas, volantes ni repetidas. */
export function fotosUtiles(assets) {
  const out = [], huellas = new Set();
  for (const a of assets || []) {
    const r = a.analisis || {};
    if (a.usar === false || !/^https:\/\//.test(a.url || '') || /video/i.test(a.mime || '') || a.tipo === 'video') continue;
    if (a.tipo === 'logo' || r.tipo === 'logo' || r.es_captura || (r.tipo && !/^foto/.test(r.tipo))) continue;
    if (['mala', 'baja'].includes(String(r.calidad || a.calidad || '').toLowerCase())) continue;
    const h = String(r.huella || '').split('|')[0];
    if (h && huellas.has(h)) continue;
    if (h) huellas.add(h);
    const c = r.contenido || {};
    out.push({ id: String(a.id), url: c.url || a.url, original: a.url, que: limpio(r.descripcion || a.descripcion_ia || a.nota, 300), nombre: limpio(r.nombre, 80), tipo: r.tipo || a.tipo,
      origen: a.origen || 'google', ancho: c.ancho || null, alto: c.alto || null });
  }
  return out;
}

/** Publicaciones de sus redes, con fecha: de ahí salen promociones y eventos (y se sabe si ya pasaron). */
export function publicacionesDe(n) {
  const out = [], vistos = new Set();
  const poner = (texto, fecha, liga, red) => {
    const t = limpio(texto, 900), k = t.toLowerCase().replace(/[^a-z0-9ñáéíóú]/g, '').slice(0, 70);
    if (t.length < 15 || vistos.has(k)) return;
    vistos.add(k);
    const f = fecha ? new Date(typeof fecha === 'number' && fecha < 1e12 ? fecha * 1000 : fecha) : null;
    out.push({ texto: t, fecha: f && !Number.isNaN(+f) ? f.toISOString().slice(0, 10) : null, liga: liga || null, red });
  };
  for (const red of ['instagram', 'facebook']) {
    const r = n?.redes?.[red];
    if (!r || typeof r !== 'object') continue;
    for (const p of r.ultimas || r.publicaciones || []) poner(p.texto || p.caption || p.text, p.fecha || p.timestamp || p.time, p.liga || p.url, red);
  }
  for (const p of n?.redes_datos?.blog || []) poner(p.texto, p.publicada, p.redes?.[0]?.url, p.redes?.[0]?.red || 'redes');
  for (const p of n?.blog_pendiente || []) poner(p.texto, p.publicada, p.permalink, p.fuente || 'redes');
  if (n?.redes_datos?.estrella?.texto) poner(n.redes_datos.estrella.texto, n.redes_datos.estrella.fecha, n.redes_datos.estrella.liga, n.redes_datos.estrella.fuente || 'redes');
  return out.sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))).slice(0, 40);
}
export const reciente = (p, ahora = new Date(), dias = 45) => Boolean(p.fecha) && ahora - new Date(p.fecha) < dias * DIA;

export async function materialDe(n, deps = {}) {
  const obtener = deps.obtener || edb.obtener, assetsDe = deps.assetsDe || edb.assetsDe;
  const e = n.entrevista_id ? await obtener(n.entrevista_id) : null;
  const b = e?.brief || {}, assets = e ? await assetsDe(e.id) : [];
  const ig = n.redes?.instagram && typeof n.redes.instagram === 'object' ? n.redes.instagram : {}, fb = n.redes?.facebook && typeof n.redes.facebook === 'object' ? n.redes.facebook : {};
  const logo = n.logo_url || assets.find((a) => a.usar !== false && (a.tipo === 'logo' || a.analisis?.tipo === 'logo'))?.url || null;
  return {
    folio: n.folio, nombre: n.nombre, giro: b.negocio?.giro_texto || n.tipo || n.giro || '', giro_clave: n.giro || '',
    productos: (b.oferta?.items || []).map((x) => ({ nombre: limpio(x.nombre, 90), detalle: limpio(x.descripcion_corta || x.descripcion, 200) })).filter((x) => x.nombre),
    diferenciador: limpio(b.oferta?.diferenciador, 300), historia: limpio(b.confianza?.historia_corta, 500),
    resenas: (b.confianza?.testimonios || []).map((t) => ({ texto: limpio(t.texto, 400), nombre: limpio(t.nombre, 40) })).filter((t) => t.texto),
    calificacion: Number(n.rating) || null, total_resenas: Number(n.resenas) || 0,
    preguntas: (b.faq || []).map((f) => ({ pregunta: limpio(f.pregunta, 160), respuesta: limpio(f.respuesta, 300) })),
    horarios: limpio(b.contacto?.horarios, 600), direccion: b.contacto?.direccion || {}, whatsapp: b.contacto?.whatsapp || null,
    bio: limpio([ig.bio, fb.intro].filter(Boolean).join(' · '), 500), colores: b.marca?.colores || b.marca?.paleta || null, logo,
    redes: { instagram: ig.usuario || null, facebook: fb.url || null, estado: n.redes_estado || null },
    publicaciones: publicacionesDe(n), fotos: fotosUtiles(assets), assets: assets.length,
  };
}

/** Deja en el registro qué hay de cada negocio. Solo lee: no cambia nada ni le escribe a nadie. */
export async function inventario(folios) {
  const pdb = await import('../prospectos/db.js');
  if (!pdb.activo()) return;
  for (const f of folios) {
    try {
      const n = await pdb.porFolio(f);
      if (!n) { console.log(`[mes material] ${f} no está`); continue; }
      const m = await materialDe(n), L = (t) => console.log(`[mes material] ${f} ${t}`);
      L(`${m.nombre} | ${m.giro} | assets=${m.assets} fotos=${m.fotos.length} posts=${m.publicaciones.length} logo=${m.logo} redes=${JSON.stringify(m.redes)} ligas=${JSON.stringify(n.redes_datos?.ligas || null)} nombre_redes=${n.redes_datos?.nombre_redes || ''} motivo=${n.redes_datos?.motivo || ''}`);
      L(`datos ${JSON.stringify({ productos: m.productos, diferenciador: m.diferenciador, historia: m.historia, resenas: m.resenas, cal: m.calificacion, total: m.total_resenas, preguntas: m.preguntas, horarios: m.horarios, direccion: m.direccion, bio: m.bio, colores: m.colores })}`);
      for (const x of m.fotos) L(`foto ${x.id} ${x.origen} ${x.tipo} ${x.ancho}x${x.alto} ${x.nombre} | ${x.que.slice(0, 170)} | ${x.url}`);
      for (const p of m.publicaciones) L(`post ${p.red} ${p.fecha} ${p.texto.slice(0, 420)}`);
    } catch (e) { console.log(`[mes material] ${f} error ${e.message}`); }
  }
  // ¿De quién es el chat de Telegram ligado como operadora? Solo nombre y últimos 4 dígitos.
  const r = (await pdb.q(`SELECT nombre, right(celular, 4) termina, creado FROM prospeccion.operadoras_tg`).catch(() => ({ rows: [] }))).rows;
  console.log(`[mes material] telegram operadoras ligadas: ${JSON.stringify(r)}`);
}
