// Ensayo de las publicaciones de promociones con la IA de producción (Sebastián, 23-dic-2026: "¿las pruebo con la IA real?" "Sí"). Usa anuncios reales
// COMO SI estuvieran confirmados, solo aquí en memoria: no guarda respuestas, no toca calendarios y no manda nada. Deja los textos en el registro.
import * as pdb from '../prospectos/db.js';
import { materialDe } from './material.js';
import { catalogar, escribir, fotoClara, textoMaterial } from './guion.js';
import { candidatas, limpiarMaterial, PRECIO } from './ofertas.js';
import { escribirOferta } from './ofertas_confirmar.js';
import { medir, nuevoGasto, textoGasto } from './gasto.js';

/** Qué se ensaya; cambiar la clave lo corre otra vez. texto: como lo dejaría la operadora cuando el anuncio no dice qué producto es. */
export const ENSAYO = { clave: 'ofertas_1', casos: [{ folio: '43khae', trae: /\$80/ }, { folio: '43khae', trae: /\$115/ }, { folio: 'dz35xs', trae: /\$149/, texto: 'Hamburguesa Yummy con papas y un aderezo especial por $149.' }, { folio: 'qvz8uv', trae: /220/ }], normales: 3 };

export async function ensayar({ ensayo = ENSAYO, log = (t) => console.log(`[ensayo ofertas] ${t}`), deps = {} } = {}) {
  const q = deps.q || pdb.q;
  if (!deps.q && !pdb.activo()) return null;
  // Dos arranques a la vez no lo corren dos veces.
  if (!(await q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING clave', [`mes_${ensayo.clave}`, new Date().toISOString()])).rows.length) return null;
  const g = nuevoGasto(), pedir = medir(g), esc = (m, o) => (deps.escribir || escribir)(m, { ...o, pedir }), out = { salieron: 0, de: 0, sinPrecio: null };
  const linea = (p) => `${p.angulo} | ${p.escenas.map((x) => `[${x.foto}] ${x.pantalla} / ${x.voz}`).join(' · ')} | ${p.cta.titulo} / ${p.cta.voz} | ${p.texto.replace(/\n+/g, ' ⏎ ')}`;
  const listo = new Map();
  for (const { folio, trae, texto } of ensayo.casos) {
    if (!listo.has(folio)) {
      const n = await (deps.porFolio || pdb.porFolio)(folio), m = n && await (deps.materialDe || materialDe)(n);
      if (m) {
        const vistas = (await q('SELECT fotos FROM prospeccion.meses WHERE negocio_id=$1 AND jsonb_array_length(fotos) > 0 ORDER BY mes DESC LIMIT 1', [n.id])).rows[0]?.fotos;
        m.fotos = vistas ? vistas.map(fotoClara) : await (deps.catalogar || catalogar)(m, { pedir }); const c = candidatas(m); limpiarMaterial(m); listo.set(folio, { m, c });
      }
    }
    const x = listo.get(folio), o = x?.c.find((y) => trae.test(y.texto));
    if (!o) { log(`${folio} no encontré la de ${trae}`); continue; }
    out.de++;
    const p = await escribirOferta(x.m, { id: 0, tipo: o.tipo, texto: texto || o.texto }, { escribir: esc, log: (t) => log(`${folio} ${t}`) }).catch((e) => { log(`${folio} falló: ${e.message}`); return null; });
    if (p) out.salieron++;
    log(`${folio} "${texto || o.texto}" → ${p ? linea(p) : 'no salió'}`);
  }
  // Las demás publicaciones del mismo negocio no pueden traer precios ni saber que la promoción existe.
  const uno = listo.values().next().value;
  if (uno && ensayo.normales) {
    const r = await esc(uno.m, { cuantas: ensayo.normales, previas: [], log: (t) => log(`normal ${t}`) });
    out.sinPrecio = !PRECIO.test(textoMaterial(uno.m)) && r.publicaciones.every((p) => !PRECIO.test(linea(p)));
    for (const p of r.publicaciones) log(`normal → ${linea(p)}`);
  }
  log(`fin: ${out.salieron} de ${out.de} promociones; las normales ${out.sinPrecio ? 'sin precios' : 'REVISAR'}; ${textoGasto(g)}`);
  return out;
}
