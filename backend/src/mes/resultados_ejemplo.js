// DATOS DE EJEMPLO, inventados, para probar el aprendizaje sin publicar nada ni preguntarle a Meta (23-dic-2026, mejora 10).
// Ningún negocio ni ningún número de aquí es real. Para verlo en la consola: node src/mes/resultados_ejemplo.js
import { pathToFileURL } from 'node:url';
import { ajustarGiro, ajustarNegocio, cuotas, familiaDe, juntar, puntuar, rasgosDe, resumen } from './aprender.js';

/** Azar que siempre sale igual con la misma semilla. */
export function azar(semilla) { let a = semilla >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const normal = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

/**
 * Los números que "daría" la red para una publicación. tamano: cuánta gente la ve normalmente; gusta: { platillo: 1.6 } hace que a
 * su gente le guste 60% más ese tema. Con sinPermiso no hay alcance, como hoy.
 */
export function metricasEjemplo(r, { angulo, red, tamano = 400, gusta = {}, sinPermiso = false }) {
  const f = (gusta[familiaDe(angulo)] || 1) * Math.exp(0.45 * normal(r)), base = tamano * (red === 'instagram' ? 1 : 0.6) * f, cuenta = (x) => Math.max(0, Math.round(x * Math.exp(0.3 * normal(r))));
  return { me_gusta: cuenta(base * 0.05), comentarios: cuenta(base * 0.006), envios: cuenta(base * 0.008), alcance: sinPermiso ? null : cuenta(base) };
}

const ANGULOS = ['producto', 'antojo', 'comparacion', 'pregunta', 'resena', 'confianza', 'ambiente', 'ubicacion', 'horario', 'para_quien', 'ocasion', 'diferenciador', 'historia', 'pregunta_frecuente', 'guia', 'lista', 'etiqueta', 'detalle', 'servicio', 'reto'];
const FORMATOS = ['revelacion', 'album', 'cine', 'dinamico', 'marco', 'tira'];
/** Un negocio inventado que publica una vez al día en sus dos redes. → filas como las de prospeccion.resultados */
export function publicacionesEjemplo({ negocio = 'ejemplo1', dias = 30, desde = '2027-01-04T17:00:00Z', semilla = 1, ...x } = {}) {
  const r = azar(semilla), out = [];
  for (let d = 0; d < dias; d++) {
    const angulo = ANGULOS[Math.floor(r() * ANGULOS.length)], publicada_en = new Date(+new Date(desde) + d * 86400e3), rasgos = rasgosDe({ angulo, formato: FORMATOS[Math.floor(r() * FORMATOS.length)] }, publicada_en);
    for (const red of ['facebook', 'instagram']) out.push({ pieza: `${negocio}:${d + 1}`, red, publicada_en, rasgos, metricas: metricasEjemplo(r, { angulo, red, ...x }), ejemplo: true });
  }
  return out;
}

/** Corre el ajuste semana por semana, como lo haría de verdad: solo ve lo que ya tiene 7 días. */
export function simular(negocios, { semanas = 12, desde = '2027-01-04T17:00:00Z' } = {}) {
  const pesos = negocios.map(() => ({})), historia = [];
  let giro = {};
  for (let s = 1; s <= semanas; s++) {
    const corte = +new Date(desde) + s * 7 * 86400e3 - 7 * 86400e3, grupos = negocios.map((l) => puntuar(l.filter((f) => +f.publicada_en <= corte && +f.publicada_en > corte - 113 * 86400e3)));
    grupos.forEach((g, i) => { pesos[i] = ajustarNegocio(g, pesos[i]); });
    giro = ajustarGiro(grupos, giro);
    historia.push({ semana: s, medidas: grupos.map((g) => g.length), pesos: pesos.map((x) => structuredClone(x)), giro: structuredClone(giro) });
  }
  return historia;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log('EJEMPLO CON DATOS INVENTADOS. Ningún negocio ni número es real.\n');
  const casos = [['Cafetería de ejemplo A', { gusta: { platillo: 1.8, dudas: 0.6 }, tamano: 300 }], ['Cafetería de ejemplo B', { gusta: { platillo: 1.6 }, tamano: 4000 }], ['Cafetería de ejemplo C', { gusta: { platillo: 1.7, resenas: 1.5 }, tamano: 900 }], ['Cafetería de ejemplo D', { tamano: 600 }]];
  const h = simular(casos.map(([n, x], i) => publicacionesEjemplo({ negocio: n, dias: 90, semilla: i + 11, ...x })));
  for (const s of [2, 4, 8, 12]) {
    const x = h[s - 1];
    console.log(`Semana ${s}`);
    casos.forEach(([n], i) => console.log(`  ${n} (${x.medidas[i]} medidas): ${resumen(x.pesos[i])}`));
    console.log(`  Su giro: ${resumen(x.giro)}\n`);
  }
  const fin = h.at(-1);
  for (const [n, p] of [['Cafetería de ejemplo A', juntar(fin.pesos[0], fin.giro)], ['Una cafetería nueva, sin nada publicado', juntar(null, fin.giro)]]) {
    const c = cuotas(p, ANGULOS, 30), t = {};
    for (const [a, k] of c) t[familiaDe(a)] = (t[familiaDe(a)] || 0) + k;
    console.log(`${n}, sus 30 siguientes por tema: ${Object.entries(t).map(([f, k]) => `${f} ${k}`).join(', ')}`);
  }
  const t = {}; for (const [a, k] of cuotas(null, ANGULOS, 30)) t[familiaDe(a)] = (t[familiaDe(a)] || 0) + k;
  console.log(`Sin aprender nada: ${Object.entries(t).map(([f, k]) => `${f} ${k}`).join(', ')}`);
}
