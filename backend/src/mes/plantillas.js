// Formatos de video para las publicaciones del mes (22-dic-2026, Sebastián: "que respondan a diferentes formatos de plantillas de
// video.timewins.ai"). Cada formato es una plantilla que hoy funciona ahí: 16 estilos de fotos del guion técnico (video_spec),
// el video animado con fotos en sus variantes, y los montajes Recap y Vidrio roto. Los clips hechos con IA están apagados:
// aquí las fotos solo se mueven con la cámara.
const E = (clave, nombre, efecto, letra, pista, tono, ritmo, min = 2) => ({ clave, nombre, tipo: 'video_spec', efecto, letra, pista, tono, ritmo, min });
const M = (clave, nombre, letra, formato, entrada, ritmo, energia, tono) => ({ clave, nombre, tipo: 'motion', letra, formato, entrada, ritmo, energia, tono, min: 1 });

export const FORMATOS = [
  E('revelacion', 'Revelación', 'revelacion', 'anton', 'vol-11', 'entusiasta', 'normal'),
  M('motion_rustica', 'Foto con sello, letra de letrero', 'rustica', '9:16', 'palabra', 'medio', 'alta', 'entusiasta'),
  E('album', 'Álbum de fotos', 'album', 'par_firma', 'vol-9', 'calida', 'normal', 3),
  E('cine', 'Cinematográfico', 'cine', 'bebas', 'vol-10', 'elegante', 'pausado'),
  E('dinamico', 'Dinámico tipo Reels', 'dinamico', 'montserrat', 'vol-12', 'emocionante', 'agil', 3),
  // Retirados el 23-dic los dos montajes: las fotos salen sin una sola palabra y el cierre, casi medio video, deja un hueco donde va el título.
  { clave: 'recap', nombre: 'Recap de fotos', tipo: 'plantilla', min: 6, max: 12, retirado: true },
  M('motion_elegante', 'Foto y panel, letra elegante', 'elegante', '9:16', 'linea', 'lento', 'baja', 'elegante'),
  E('mosaico', 'Mosaico', 'mosaico', 'poppins', 'vol-9', 'divertida', 'agil', 4),
  E('enfoque', 'Del desenfoque al enfoque', 'enfoque', 'dmserif', 'vol-10', 'calida', 'normal'),
  E('carrusel', 'Carrusel', 'carrusel', 'righteous', 'vol-12', 'entusiasta', 'normal', 3),
  M('motion_moderna', 'Foto y cinta, letra moderna', 'moderna', '4:5', 'golpe', 'rapido', 'alta', 'emocionante'),
  E('marco', 'Marco con sus colores', 'marco', 'par_impacto', 'vol-11', 'entusiasta', 'normal'),
  E('profundidad', 'Efecto 3D', 'profundidad', 'par_editorial', 'vol-1', 'calida', 'normal'),
  { clave: 'vidrio', nombre: 'Vidrio roto', tipo: 'plantilla', min: 6, max: 12, retirado: true },
  E('mesa', 'Mesa de recuerdos', 'mesa', 'lobster', 'vol-9', 'calida', 'normal', 3),
  E('dividida', 'Pantalla dividida', 'dividida', 'bangers', 'vol-12', 'divertida', 'normal', 4),
  E('recuerdo', 'Recuerdo de película', 'recuerdo', 'lobster', 'vol-9', 'calida', 'pausado'),
  E('tira', 'Tira de película', 'tira', 'bebas', 'vol-1', 'divertida', 'normal', 3),
  E('bn_color', 'Del blanco y negro al color', 'bn_color', 'par_premium', 'vol-10', 'elegante', 'normal'),
  E('elegante', 'Suave y elegante', 'elegante', 'dmserif', 'vol-10', 'elegante', 'pausado'),
  M('motion_rustica_45', 'Foto con sello, formato cuadro', 'rustica', '4:5', 'golpe', 'medio', 'media', 'divertida'),
  // Retirado el 23-dic: pinta todo de morado y la comida se ve de un color que no es.
  { ...E('y2k', 'Brillo', 'y2k', 'righteous', 'vol-12', 'divertida', 'agil'), retirado: true },
  M('motion_elegante_45', 'Foto y panel, formato cuadro', 'elegante', '4:5', 'palabra', 'medio', 'media', 'calida'),
  M('motion_moderna_v', 'Foto y cinta, formato vertical', 'moderna', '9:16', 'linea', 'medio', 'media', 'calida'),
];
export const porClave = new Map(FORMATOS.map((f) => [f.clave, f]));
const VOCES = ['es-US-Chirp3-HD-Aoede', 'es-US-Chirp3-HD-Despina', 'es-US-Chirp3-HD-Sulafat', 'es-US-Chirp3-HD-Charon', 'es-US-Chirp3-HD-Puck'];
const suma = (s) => [...String(s)].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7);
/** La misma voz todo el mes: es la voz del negocio. */
export const vozDe = (folio) => VOCES[suma(folio) % VOCES.length];

/** Un formato por publicación, sin repetir hasta usarlos todos y respetando cuántas fotos pide cada uno. Con `pesos` (aprender.js) sale más el que mejor funciona. */
export function repartir(posts, { fotos = 99, desde = 0, pesos = null } = {}) {
  const uso = new Map(), out = [];
  for (const p of posts) {
    const n = Math.min(fotos, p.escenas.length);
    const sirve = (f) => !f.retirado && (f.tipo === 'plantilla' ? fotos >= f.min : n >= Math.min(f.min, 4)) && !(p.sin || []).includes(f.clave);
    const orden = FORMATOS.map((f, i) => ({ f, i: (i - desde + FORMATOS.length * 9) % FORMATOS.length })).filter((x) => sirve(x.f));
    const van = (f) => ((uso.get(f.clave) || 0) + 1) / (pesos?.formato?.[f.clave] ?? 1);
    orden.sort((a, b) => van(a.f) - van(b.f) || a.i - b.i);
    const f = (orden.find((x) => x.f.clave !== out.at(-1)) || orden[0]).f;
    uso.set(f.clave, (uso.get(f.clave) || 0) + 1); out.push(f.clave);
  }
  return out;
}

const lum = (h) => { const [r, g, b] = h.slice(1).match(/../g).map((x) => { const s = parseInt(x, 16) / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
/** Colores del negocio (de su logo o su página) en los papeles del video: fondo oscuro, acento que se vea y segundo color. */
export function coloresVideo(colores) {
  const c = (colores || []).filter((x) => /^#[0-9a-f]{6}$/i.test(x || '')).map((x) => x.toLowerCase());
  const fondo = c.filter((x) => lum(x) < 0.09).sort((a, b) => lum(b) - lum(a))[0] || '#17130f';
  const vivos = c.filter((x) => x !== fondo && contraste(x, fondo) >= 3);
  const acento = vivos[0] || '#f0a53a';
  return { fondo, acento, segundo: vivos.find((x) => x !== acento && contraste(x, acento) > 1.4) || '#fff4e0', texto: '#ffffff' };
}

/** El signo pegado a la palabra resaltada va dentro del resaltado; si no, el video lo separa ("entras ?"). */
export const pegarSignos = (t) => String(t || '').replace(/\*([^*]+)\*([^\s*]+)/g, '*$1$2*').replace(/(^|\s)([^\s*]+)\*([^*]+)\*/g, '$1*$2$3*');
const sinMarcas = (t) => String(t || '').replace(/\*/g, '');
/** Guion + formato → lo que se le pide al publicador ({ tipo, cuerpo }). `m`: material; fotos: Map id → {url, que}. */
export function armarPieza(p, clave, m, { colores, voz } = {}) {
  const f = porClave.get(clave), c = coloresVideo(colores), fotos = new Map(m.fotos.map((x) => [x.id, x]));
  const url = (id) => fotos.get(id)?.url;
  const contacto = p.dato || m.contacto || '';
  if (f.tipo === 'motion') return { tipo: 'motion', cuerpo: {
    formato: f.formato, voz: { voz_id: voz, tono: f.tono }, estilo: { letra: f.letra, entrada: f.entrada, ritmo: f.ritmo, musica: { energia: f.energia } },
    marca: { nombre: m.nombre, sitio: contacto, colores: [c.fondo, c.acento, c.texto, c.segundo], ...(m.logo ? { logo_url: m.logo } : {}) },
    escenas: [...p.escenas.map((e, i) => ({ tipo: i === 0 ? 'gancho' : 'texto', texto: pegarSignos(e.pantalla), locucion: e.voz, foto: url(e.foto) })),
      { tipo: 'cta', titular: p.cta.titulo, texto: p.cta.accion, locucion: p.cta.voz }],
  } };
  if (f.tipo === 'plantilla') {
    const propias = p.escenas.map((e) => e.foto), ids = [...new Set([...propias, ...m.fotos.map((x) => x.id)])].slice(0, f.max);
    return { tipo: 'plantilla', cuerpo: { plantilla: f.clave, logo: m.logo || undefined, fotos: ids.map((id) => ({ url: url(id), nota: fotos.get(id).que?.slice(0, 120) })).filter((x) => x.url),
      brief: { nombre: m.nombre, giro: m.giro, texto_usuario: `${p.escenas.map((e) => e.voz).join(' ')} (Usa estas frases tal cual, sin agregar datos, precios, promociones ni horarios.)`,
        cta: p.cta.accion, contacto, voz_id: voz, colores: [c.acento, '#ffffff', c.fondo] } } };
  }
  // Los estilos con varias fotos a la vez (mosaico y dividida) juntan las fotos en cada escena. En los demás cada frase
  // se queda con su foto: antes se le sumaba la de la primera escena y "Tocino ahumado" terminaba sobre la foto de las sillas.
  const deFoto = p.escenas.map((e, i) => {
    const extra = f.min >= 4 ? p.escenas.map((x) => x.foto).filter((x) => x !== e.foto) : [];
    const ids = [e.foto, ...(f.min >= 4 ? extra.slice(0, 3) : [])].map(url).filter(Boolean);
    return { id: `s${i + 1}`, rol: i === 0 ? 'gancho' : i === p.escenas.length - 1 ? 'prueba' : 'beneficio', duracion: 3, locucion: e.voz, texto_pantalla: sinMarcas(e.pantalla),
      visual: { tipo: 'foto', media_url: ids[0], ...(ids.length > 1 ? { fotos: ids } : {}) } };
  });
  return { tipo: 'video_spec', cuerpo: {
    version: '1.0', objetivo: 'visitas', negocio: { nombre: m.nombre, giro: m.giro.slice(0, 80), ciudad: m.ciudad || '', contacto },
    marca: { estilo: 'cercano', primario: c.acento, secundario: c.segundo, fondo: c.fondo, texto: c.texto, fuente_textos: f.letra, ...(m.logo ? { logo_url: m.logo } : {}) },
    voz: { modo: 'ia', voz_id: voz, tono: f.tono }, musica: { pista: f.pista }, ritmo_visual: f.ritmo, efecto_fotos: f.efecto, subtitulos: { activo: true, estilo: 'palabra' },
    escenas: [...deFoto, { id: 'fin', rol: 'cta', duracion: 3, locucion: p.cta.voz, visual: { tipo: 'motion', plantilla: 'cta', datos: { titulo: p.cta.titulo, accion: p.cta.accion, dato: contacto } } }],
    cta: { texto: p.cta.accion, dato: contacto },
  } };
}
