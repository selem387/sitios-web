// ¿Una versión analiza mejor que la anterior? (27-dic-2026). Dos medidas que no dependen de que alguien opine:
// - acierto: con las publicaciones más viejas se aprende qué funciona y se predice cuáles de las más nuevas iban a destacar. Si las que se predicen
//   arriba de verdad les fue mejor que a las demás, el análisis sirve; 1 es adivinar.
// - casos: textos ya revisados a mano (test/analizador_oro.json) y qué tenía que contestar el analizador en cada uno.
import { mediana, diaDe, franjaDe, medidasDe, anunciosDe, candidatosDe } from './reglas.js';
import { RASGOS, porRasgo, arranqueDe, temasDe } from './medidas.js';
import { dudasDe } from './dudas.js';
import { giroPorClave } from './giros.js';

const dos = (n) => Math.round(n * 100) / 100;
/** Entrena con el 70% más viejo de cada cuenta y prueba con lo demás. → { acierto, nuevas, viejas } | null si no alcanza */
export function aciertoDe(medidas, { giro, estado = '', minimo = 12 } = {}) {
  const por = new Map(), viejas = [], nuevas = [];
  for (const p of medidas) por.set(p.autor, [...(por.get(p.autor) || []), p]);
  for (const l of por.values()) { const o = [...l].sort((a, b) => a.fecha - b.fecha), k = Math.ceil(o.length * 0.7); viejas.push(...o.slice(0, k)); nuevas.push(...o.slice(k)); }
  if (nuevas.length < minimo) return null;
  const leer = { ...RASGOS, dia: (p) => [diaDe(p.fecha, estado)], hora: (p) => [franjaDe(p.fecha, estado)] }, pesos = Object.fromEntries(Object.entries(leer).map(([k, f]) => [k, new Map(porRasgo(viejas, f, giro).map((x) => [x.que, x.ajustado]))]));
  const nota = (p) => Object.entries(leer).reduce((t, [k, f]) => { const v = f(p, giro).map((x) => pesos[k].get(x)).filter(Boolean); return t + (v.length ? Math.log(Math.max(...v)) : 0); }, 0);
  const o = nuevas.map((p) => ({ v: p.veces, n: nota(p) })).sort((a, b) => b.n - a.n), k = Math.ceil(o.length / 3), abajo = mediana(o.slice(k).map((x) => x.v));
  // Si todas sacan la misma nota no se predijo nada.
  if (o[0].n === o.at(-1).n || abajo <= 0) return { acierto: 1, nuevas: nuevas.length, viejas: viejas.length };
  return { acierto: dos(mediana(o.slice(0, k).map((x) => x.v)) / abajo), nuevas: nuevas.length, viejas: viejas.length };
}
const lleno = (v) => (Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? Object.values(v).some(lleno) : Boolean(v));
/** La medida de un estudio guardado: con lo mismo que se leyó, cuánto se saca y qué tan bien predice. */
export function calidadDe(f, { giro, estado = '', ahora = new Date(f.listo_en || Date.now()) } = {}) {
  const a = f.analisis || {}, partes = f.tipo === 'mes' ? ['funciona', 'ritmo', 'anuncios', 'dudas', 'sugerencias'] : ['senales', 'dudas'];
  const base = { secciones: partes.filter((k) => lleno(k === 'dudas' ? a.dudas?.dudas : a[k])).length, con_liga: f.hallazgos.length ? dos(f.hallazgos.filter((h) => /^https:/.test(h.url)).length / f.hallazgos.length) : null, consultas: f.consultas };
  if (f.tipo !== 'mes' || !f.crudo?.pubs) return base;
  const m = f.crudo.pubs.flatMap((l) => medidasDe(l.map((p) => ({ ...p, fecha: new Date(p.fecha) })), { ahora }));
  return { ...base, ...(aciertoDe(m, { giro, estado }) || {}) };
}

const HOY = new Date('2026-12-27T18:00:00Z'), hace = (d) => Math.floor((HOY - d * 86400e3) / 1000);
/** Contesta los casos revisados. → { total, bien, por: { anuncios: [bien, total], … }, fallas: [] } */
export function casos(oro) {
  const por = {}, fallas = [], ver = (tipo, c, va) => { const x = (por[tipo] ||= [0, 0]); x[1]++; if (va) x[0]++; else fallas.push(`${tipo}: ${c.texto}`); }, igual = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
  for (const c of oro.anuncios || []) ver('anuncios', c, (anunciosDe([{ ad_archive_id: '1', page_name: c.pagina || 'Página', start_date: hace(60), is_active: true, collation_count: 1, snapshot: { body: { text: c.texto } } }], { giro: giroPorClave(c.giro), ciudad: c.ciudad, estado: c.estado, ahora: HOY }).length === 1) === c.va);
  for (const c of oro.videos || []) ver('videos', c, (candidatosDe({ tiktoks: [{ aweme_info: { aweme_id: '1', create_time: hace(2), desc: c.texto, author: { unique_id: 'u' }, statistics: { digg_count: 900 } } }] }, { giro: giroPorClave(c.giro), ahora: HOY }).length === 1) === c.va);
  for (const c of oro.dudas || []) ver('dudas', c, igual(dudasDe(c.texto, giroPorClave(c.giro)), c.dudas));
  for (const c of oro.arranques || []) ver('arranques', c, arranqueDe(c.texto) === c.es);
  for (const c of oro.temas || []) ver('temas', c, igual(temasDe(c.texto, giroPorClave(c.giro)), c.temas));
  const t = Object.values(por).reduce((s, x) => [s[0] + x[0], s[1] + x[1]], [0, 0]);
  return { bien: t[0], total: t[1], por, fallas };
}
