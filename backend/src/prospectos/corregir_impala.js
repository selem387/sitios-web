// 22-dic-2026 (Sebastián: "si" a corregir las propuestas 1, 3 y 4 de Cafetería Impala). Se arman de nuevo con sus propias
// fotos, cada una en el lugar que le toca, sin el recorte del letrero como logo y con los nombres cortos que ya se habían
// pedido por el editor. Primero salen en una página de ensayo (/p/<ENSAYO>/<letra>); las de LISTAS, ya vistas en
// computadora y celular, reemplazan a las de su misma liga. La versión anterior se guarda al lado. No le escribe a nadie.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';

export const FOLIO = 'nprsx9';
export const ENSAYO = 'ensayoImpala22dic';
/** Al cambiar textos, fotos o plantillas se sube, para que el ensayo se vuelva a armar. */
export const VUELTA = 1;
/** Las que ya se vieron bien en el ensayo y pasan a la liga del negocio. */
export const LISTAS = [];

/** Lugar de cada plantilla en la lista de restaurantes: el generador empieza a repartir las fotos desde ahí. */
export const LUGAR = Object.freeze({ AG: 0, AJ: 2, AK: 3 });

// Cada foto por lo que describe su texto, y su nombre en la carta (los del editor, 15 al 17 de dic, tal cual).
export const FOTOS = [
  ['fachada', /fachada/i, ''],
  ['huevos', /huevo estrellado|huevo y frijoles/i, 'Huevos con frijoles'],
  ['sopa', /sopa rojiza/i, 'Sopas'],
  ['espiral', /espiral/i, 'Sándwiches'],
  ['malteada', /milkshake/i, 'Milkshake de chocolate con Oreo'],
  ['pollo', /pollo frito/i, 'Sándwich de pollo frito'],
  ['club', /m[uú]ltiples capas|multicapa/i, 'Sándwich con tocino y huevo'],
  ['mole', /mole oscuro/i, 'Enchiladas de Mole'],
  ['rojas', /enchiladas.*salsa roja/i, 'Enchiladas rojas'],
  ['chilaquiles', /chilaquiles/i, 'Chilaquiles'],
  ['amarilla', /bebida amarilla/i, ''],
  ['cafe', /bebiendo caf[eé]/i, ''],
  ['dosWaffles', /dos platos de waffles/i, ''],
  ['waffleChocolate', /waffle cortado/i, 'Waffles con chocolate'],
  ['waffles', /waffles cuadrados/i, 'Waffles'],
  ['fria', /bebida fr[ií]a en jarra/i, ''],
  ['pan', /croissant/i, 'Pan dulce'],
  ['naranjada', /naranja/i, 'Naranjada'],
  ['mango', /mango/i, 'Bebida de mango'],
];
const NOMBRE = Object.fromEntries(FOTOS.map(([k, , n]) => [k, n]));

export const CARTA = [
  ['Desayunos', ['chilaquiles', 'huevos', 'mole', 'rojas']],
  ['Sopas y sándwiches', ['sopa', 'espiral', 'pollo', 'club']],
  ['Pan dulce y bebidas', ['waffles', 'pan', 'naranjada', 'malteada']],
];

// reales: en el orden en que la plantilla las va colocando; carta: las que van con su nombre.
export const REPARTO = {
  AG: { reales: ['fachada', 'cafe', 'equipo', 'amarilla', 'mango', 'waffleChocolate', 'dosWaffles', 'fria'], carta: CARTA.flatMap(([, x]) => x) },
  AJ: { reales: ['mole', 'fachada', 'rojas', 'club', 'equipo', 'cafe', 'amarilla', 'chilaquiles', 'espiral', 'waffles', 'malteada', 'huevos', 'pollo', 'pan', 'sopa', 'waffleChocolate', 'fria', 'dosWaffles', 'naranjada', 'mango'], carta: [] },
  AK: { reales: ['dosWaffles', 'fachada', 'cafe', 'equipo', 'amarilla', 'rojas', 'sopa', 'espiral', 'waffleChocolate', 'fria', 'naranjada'], carta: ['pollo', 'malteada', 'chilaquiles', 'mole', 'waffles', 'club', 'huevos', 'pan'] },
};

// "Desde 1958" está en su letrero y en la fachada de su foto; las reseñas y estrellas, en su ficha de Google.
export const TEXTOS = {
  AG: { titular: 'Desayunos y café en el Centro', subtitulo: 'Chilaquiles, enchiladas, sándwiches y waffles en la C. 56-A de Mérida.', cta: 'Envíanos un mensaje' },
  AJ: { titular: 'Café y antojos desde 1958', subtitulo: 'Desayunos, sándwiches y malteadas bajo el letrero de neón de la C. 56-A, en el Centro de Mérida.', cta: 'Escríbenos por WhatsApp' },
  AK: { titular: 'El antojo vive en el Centro de Mérida', subtitulo: 'Chilaquiles, sándwiches, waffles y malteadas en la C. 56-A 497.', cta: 'Envíanos un mensaje' },
};
export const HISTORIA = 'Aquí se viene por unos chilaquiles, por un sándwich con papas o por unos waffles con café, adentro o en la terraza.\n\nEstamos en la calle 56-A del Centro de Mérida desde 1958. Nos reconoces por el letrero de neón y el auto rojo sobre la marquesina.';
const COMUNES = { info: ['En el Centro de Mérida', '6,283 reseñas en Google', '4.3 estrellas'], destacados: 'Para compartir', categorias: 'Nuestra carta', visita: 'Ven a visitarnos', sobre: HISTORIA, diapositivas: [] };

/** Sus fotos por clave; la foto completa, nunca el recorte sin fondo (al vaso le faltaba la orilla). Las que no reconoce van en `otras`. */
export function fotosPorClave(mat = {}) {
  const vistas = new Set();
  const todas = [mat.hero, ...(mat.local || []), ...(mat.trabajos || []), ...(mat.equipo || []), mat.fundador, ...(mat.fotos || []), ...(mat.otras || [])]
    .filter((x) => x?.url && !x.recorte && !x.captura && !vistas.has(x.url) && vistas.add(x.url));
  const por = {}, otras = [];
  for (const f of todas) {
    const texto = `${f.alt || ''} ${f.nombre || ''}`;
    const k = FOTOS.find(([c, re]) => !por[c] && re.test(texto))?.[0];
    if (k) por[k] = f; else otras.push(f);
  }
  if (!por.equipo) { const i = otras.findIndex((f) => /foto_(equipo|fundador|local)/.test(f.tipo || '') || /personas|hombres|grupo/i.test(f.alt || '')); if (i >= 0) [por.equipo] = otras.splice(i, 1); }
  return { por, otras };
}

const rotar = (a, n) => { const k = a.length - (n % (a.length || 1)); return a.slice(k).concat(a.slice(0, k)); };

/** Material y ficha del negocio acomodados para una plantilla. → { brief, mat, faltan } */
export function paraLetra(letra, brief, mat) {
  const { por } = fotosPorClave(mat);
  const R = REPARTO[letra], i = LUGAR[letra];
  const limpia = (f, x) => ({ url: f.url, ancho: f.ancho, alto: f.alto, alt: f.alt || '', clave: f.clave, ...x });
  const reales = R.reales.filter((k) => por[k]).map((k) => limpia(por[k], { tipo: 'foto_local', nombre: '' }));
  const carta = R.carta.filter((k) => por[k]).map((k) => limpia(por[k], { tipo: 'foto_producto', nombre: NOMBRE[k], alt: NOMBRE[k] }));
  // El generador empieza en la foto número i: se acomodan al revés para que queden en orden.
  const [hero, ...resto] = rotar(reales, i);
  const puestas = new Set([...reales, ...carta].map((x) => x.url));
  const items = CARTA.flatMap(([grupo, ks]) => ks.map((k) => ({ nombre: NOMBRE[k], grupo })));
  return {
    brief: { ...brief, oferta: { ...(brief.oferta || {}), items }, confianza: { ...(brief.confianza || {}), historia_corta: '' }, fotos: { ...(brief.fotos || {}), ubicacion: {} } },
    mat: { ...mat, logo: null, logos_extra: [], hero, local: [], trabajos: resto, equipo: [], fundador: null, otras: [], fotos: carta, usables: (mat.usables || []).filter((u) => (u.urls || []).some((x) => puestas.has(x))) },
    faltan: [...R.reales, ...R.carta].filter((k) => !por[k]),
  };
}

export const textosDe = (letra) => ({ ...COMUNES, variantes: Array.from({ length: 24 }, () => ({ ...TEXTOS[letra] })) });

/** Lo que nunca debe quedar en estas tres. → [motivo] */
export function pendientes(html) {
  const h = String(html || '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '');
  const t = h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const srcs = [...h.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&').replace(/[?&]w=\d+/, ''));
  return [
    /data-relleno-foto|Aquí va (una|la) foto/i.test(h) && 'tiene un hueco sin foto',
    /lo que ofrecemos/i.test(t) && 'dice "lo que ofrecemos"',
    /class="[^"]*\blogo\b/.test(h) && 'lleva el recorte del letrero como logo',
    /multicapa|congelada con cereza|taza rayada|relleno visible|lentejas/i.test(t) && 'trae nombres sacados de describir la foto',
    srcs.some((x, i) => srcs.indexOf(x) !== i) && 'repite una foto',
  ].filter(Boolean);
}

async function deps() {
  const g = await import('../generador/propuestas_html.js');
  const m = await import('../generador/materiales.js');
  return { DIR: g.DIR_PROPUESTAS, crear: g.crearPropuestasHTML, procesar: m.procesarMateriales };
}
const hecho = async (k) => (await pdb.q('SELECT 1 FROM prospeccion.config WHERE clave = $1', [k])).rows.length > 0;
const marcar = (k, v) => pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING', [k, v]);
const decir = (t) => console.log(`[impala] ${t}`);

/** Arma las tres en la página de ensayo. No toca la liga del negocio. */
export async function ensayar(n, { d = null, obtener = edb.obtener, letras = Object.keys(REPARTO) } = {}) {
  const D = d || await deps();
  const e = await obtener(n.entrevista_id);
  if (!e?.brief) throw new Error('no se encontró su entrevista');
  const mat = await D.procesar(e.id, e.brief, { aceptarLoQueHay: true });
  const { por, otras } = fotosPorClave(mat);
  decir(`logo ${mat.logo ? `${mat.logo.propio ? 'propio' : 'recorte'} ${mat.logo.url}` : 'no'}; ${Object.keys(por).length} fotos: ${Object.entries(por).map(([k, f]) => `${k} ${f.ancho}x${f.alto}`).join(', ')}; sin lugar: ${otras.map((f) => `${f.clave} ${f.tipo} ${f.ancho}x${f.alto} "${String(f.alt).slice(0, 90)}"`).join(' | ') || 'ninguna'}`);
  const out = {};
  for (const letra of letras) {
    const x = paraLetra(letra, e.brief, mat);
    const r = await D.crear(x.brief, x.mat, textosDe(letra), { token: ENSAYO, solo: [letra] });
    const html = await fs.readFile(path.join(D.DIR, ENSAYO, `${letra}.html`), 'utf8');
    out[letra] = pendientes(html);
    decir(`ensayo ${letra} (${r.opciones.map((o) => o.letra).join()}): ${out[letra].join('; ') || 'sin pendientes'}${x.faltan.length ? `; no encontré ${x.faltan.join(', ')}` : ''}`);
  }
  return out;
}

/** Pasa una del ensayo a la liga del negocio, si nadie pidió cambios en ella desde que se envió. */
export async function publicar(n, letra, { d = null, q = pdb.q, desde = '2026-12-22T17:00:00Z' } = {}) {
  const D = d || await deps();
  if (!(n.opciones || []).some((o) => o.letra === letra)) return { ok: false, motivo: 'ya no tiene esa plantilla' };
  const pedidos = (await q('SELECT 1 FROM prospeccion.pedidos_operadora WHERE folio = $1 AND letra = $2 AND creado > $3 LIMIT 1', [n.folio, letra, desde])).rows;
  if (pedidos.length) return { ok: false, motivo: 'ya le pidieron cambios hoy: no se reemplaza para no perderlos' };
  const nueva = await fs.readFile(path.join(D.DIR, ENSAYO, `${letra}.html`), 'utf8');
  const mal = pendientes(nueva);
  if (mal.length) return { ok: false, motivo: mal.join('; ') };
  const archivo = path.join(D.DIR, n.token, `${letra}.html`);
  await fs.copyFile(archivo, `${archivo}.antes-22dic`, fs.constants.COPYFILE_EXCL).catch((err) => { if (err.code !== 'EEXIST') throw err; });
  await fs.writeFile(`${archivo}.nueva`, nueva.split(ENSAYO).join(n.token));
  await fs.rename(`${archivo}.nueva`, archivo);
  return { ok: true };
}

export async function corregirImpalaUnaVez() {
  if (!pdb.activo()) return;
  const n = await pdb.porFolio(FOLIO);
  if (!n) return decir('no existe');
  const kE = `impala_ensayo_22dic_${VUELTA}`;
  if (!await hecho(kE)) { const r = await ensayar(n); await marcar(kE, JSON.stringify(r)); }
  const buenas = [];
  for (const letra of LISTAS) {
    const k = `impala_publicada_22dic_${VUELTA}_${letra}`;
    const numero = (n.opciones || []).findIndex((o) => o.letra === letra) + 1;
    if (!await hecho(k)) {
      const r = await publicar(n, letra);
      decir(`${letra} (${numero}): ${r.ok ? 'publicada en su liga' : `se queda la anterior: ${r.motivo}`}`);
      if (!r.ok) continue;
      await marcar(k, new Date().toISOString());
    }
    buenas.push({ folio: FOLIO, numero, letra });
  }
  // Su revisión guardada decía que no pasaban: queda como vista a mano, igual que las 17 de hoy.
  if (buenas.length) await (await import('./mostrar_17.js')).mostrar17UnaVez({ clave: `mostrar_impala_22dic_${VUELTA}`, lista: buenas });
}
