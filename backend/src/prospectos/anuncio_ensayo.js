// Ensayo del embudo del anuncio en el servidor de verdad (27-dic-2026): Google, la IA, las capturas y los videos son los reales; lo único que
// no es real es quién escribe. Nada sale por WhatsApp ni por Telegram: lo que saldría queda en el registro, con [ensayo anuncio].
// Corre una vez por `paso`. Los celulares empiezan con ceros: no existen. El café que se prepara es uno de verdad, al que no se le avisa nada; su
// negocio queda marcado como del anuncio, así que nadie del equipo lo ve ni lo llama.
import * as pdb from './db.js';
import { alLlegar, migrarAnuncio } from './anuncio.js';

export const PLAN = { paso: 'ensayo-1', platicas: [
  { cel: '0000000001', que: 'no aparece en Google Maps', dice: ['¡Hola! Lo quiero para mi café', '¿Cuánto cuesta?', 'Se llama Café Zuhuy Quetzalmitl', 'Cafetería Zuhuy Quetzalmitl, en la García Ginerés'] },
  { cel: '0000000002', que: 'hay varios con ese nombre', dice: ['Hola, lo quiero', 'Manifiesto', '0', 'Mi café se llama Manifiesto'] },
  { cel: '0000000003', que: 'de punta a punta', dice: ['¡Hola! Lo quiero para mi café', 'Tinoc café', '¿Ya mero está?'] },
] };

export async function ensayar({ plan = PLAN, deps = {}, log = console.log } = {}) {
  if (!plan) return null;
  await migrarAnuncio();
  const mio = await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,now()::text) ON CONFLICT DO NOTHING RETURNING clave', [`anuncio_${plan.paso}`]);
  if (!mio.rows.length) return null;
  const out = [];
  for (const [i, p] of plan.platicas.entries()) {
    log(`[ensayo anuncio] ${plan.paso}, plática ${i + 1}: ${p.que}`);
    const dijo = [];
    for (const [k, texto] of p.dice.entries()) {
      log(`[ensayo anuncio] ${i + 1} el café: ${texto}`);
      const t0 = Date.now(), trabajos = [];
      await alLlegar({ de: p.cel, texto, id: `${plan.paso}-${i}-${k}`, nombre: null }, { ...deps, ensayo: true, segundoPlano: (f) => trabajos.push(f().catch((e) => log(`[ensayo anuncio] ${i + 1} FALLA: ${e.message}`))),
        mandar: async (_, t) => { dijo.push(t); log(`[ensayo anuncio] ${i + 1} el sistema (${((Date.now() - t0) / 1000).toFixed(1)} s): ${t.replace(/\n+/g, ' / ')}`); return { id: null }; } });
      await Promise.all(trabajos);
    }
    const f = (await pdb.q('SELECT * FROM prospeccion.anuncios WHERE cel=$1 AND ensayo ORDER BY id DESC LIMIT 1', [p.cel])).rows[0];
    log(`[ensayo anuncio] ${i + 1} queda en: ${f?.estado}${f?.motivo ? ` (${f.motivo})` : ''}`);
    out.push({ ...p, dijo, estado: f?.estado });
  }
  return out;
}
