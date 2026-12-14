// Quitar de las propuestas de un negocio las fotos que lo hacen ver mal (14-dic-2026, Sebastián sobre Café Montejo: "sí"
// a quitar la comida en contenedores de plástico y las ilustraciones con personas). No se borra nada: el asset queda con
// usar=false (la lista de ids queda en prospeccion.config para regresarlas) y luego se rehacen sus opciones en la misma liga.
// No le escribe a nadie.
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';

export const CONTENEDOR = /contenedor|recipiente|envase|charola|desechable|pl[aá]stic|alumin|tupper|domo|papel film|film transparente/i;
export const ILUSTRACION = /ilustraci|dibujo|caricatur|animad|cartoon|generad[ao] (?:por|con) (?:ia|inteligencia)|arte digital|digital art|render/i;
const MINIMO_FOTOS = 4;

const texto = (a) => [a.analisis?.descripcion, a.descripcion_ia, a.nota].filter(Boolean).join(' · ');

/** → {quitar:[{id, clave, motivo, texto}], quedan, conservadas} — nunca deja menos de MINIMO_FOTOS (si no, solo ilustraciones). */
export function clasificar(assets = []) {
  const fotos = assets.filter((a) => a.usar !== false && a.tipo !== 'logo' && a.analisis?.tipo !== 'logo');
  const ilus = [], cont = [];
  for (const a of fotos) {
    const t = texto(a);
    if (ILUSTRACION.test(t)) ilus.push({ id: a.id, clave: a.clave, motivo: 'ilustración', texto: t.slice(0, 140) });
    else if (CONTENEDOR.test(t)) cont.push({ id: a.id, clave: a.clave, motivo: 'contenedor', texto: t.slice(0, 140) });
  }
  let quitar = [...ilus, ...cont];
  let conservadas = [];
  if (fotos.length - quitar.length < MINIMO_FOTOS) { conservadas = cont; quitar = ilus; }
  return { quitar, quedan: fotos.length - quitar.length, conservadas };
}

// forzar: rehace aunque no haya nada nuevo que quitar (p. ej. tras un cambio del generador). letras: solo esas opciones.
export async function excluirFotosUnaVez({ clave, folio, rehacer = true, claves = [], forzar = false, letras = null }) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  const L = (t) => console.log(`[fotos-excluir] ${folio} ${t}`);
  try {
    const n = await pdb.porFolio(folio);
    if (!n?.entrevista_id) { L('sin entrevista'); return; }
    const assets = await edb.assetsDe(n.entrevista_id);
    for (const a of assets) L(`asset ${a.id} ${a.clave} tipo=${a.tipo} usar=${a.usar} ia=${a.analisis?.tipo || '-'} personas=${a.analisis?.personas ? 1 : 0} · ${texto(a).slice(0, 160)}`);
    const r = clasificar(assets);
    // Claves señaladas a mano (p. ej. una imagen hecha con IA cuya descripción no lo dice).
    for (const a of assets) if (claves.includes(a.clave) && a.usar !== false && !r.quitar.some((x) => x.id === a.id)) { r.quitar.push({ id: a.id, clave: a.clave, motivo: 'señalada', texto: texto(a).slice(0, 140) }); r.quedan--; }
    if (r.conservadas.length) L(`no se quitan ${r.conservadas.length} de contenedores: quedarían menos de ${MINIMO_FOTOS} fotos`);
    if (r.quitar.length) {
      await edb.q(`UPDATE assets SET usar = false WHERE entrevista_id = $1 AND id = ANY($2::int[])`, [n.entrevista_id, r.quitar.map((x) => x.id)]);
      await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor`, [`${clave}_ids`, JSON.stringify(r.quitar.map((x) => x.id))]);
    }
    L(`quitadas ${r.quitar.length} (${r.quitar.map((x) => `${x.clave}=${x.motivo}`).join(', ') || 'ninguna'}); quedan ${r.quedan} fotos`);
    if (rehacer && (r.quitar.length || forzar)) {
      const { rehacerLetra } = await import('./rehacer_aprobadas.js');
      const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
      const fs = await import('node:fs/promises');
      const path = await import('node:path');
      for (const o of (n.opciones || []).filter((x) => !letras || letras.includes(x.letra))) {
        const fresco = await pdb.porId(n.id);
        // Si la operadora o el editor ya le hicieron cambios a esta versión, rehacerla los borraría: se deja y se avisa.
        const st = await fs.stat(path.join(DIR_PROPUESTAS, fresco.token, `${o.letra}.html`)).catch(() => null);
        const ed = st ? (await pdb.q(`SELECT count(*)::int AS c FROM prospeccion.pedidos_operadora WHERE folio = $1 AND letra = $2 AND creado > $3`, [folio, o.letra, st.mtime]).catch(() => ({ rows: [{ c: 0 }] }))).rows[0].c : 0;
        if (ed) { L(`${o.letra}: tiene ${ed} cambios pedidos después de generarse; no se rehace para no perderlos`); continue; }
        const x = await rehacerLetra(fresco, o.letra, { mantenerSiSinFallasTecnicas: true }).catch((err) => ({ ok: false, motivos: [err.message] }));
        L(`${o.letra}: ${x.ok ? `pasa (vuelta ${x.vuelta})` : x.mantenida ? `se quedó la nueva (sin fallas técnicas; la IA pide: ${x.motivos.join('; ')})` : `se dejó la anterior (${x.motivos.join('; ')})`}`);
      }
      const RA = await import('./revision_auto.js');
      await RA.revisarProspecto(await pdb.porId(n.id), { reusar: false }).catch((err) => console.error('[fotos-excluir] revisar', err.message));
    }
  } catch (err) { console.error('[fotos-excluir]', folio, err.message); }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
}
