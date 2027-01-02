// De qué anuncio vino cada quien (2-ene-2027, Sebastián: "debes obtener el identificador del anuncio para poder medir cómo está funcionando cada anuncio").
// WhatsApp lo dice una sola vez, en el primer mensaje después de tocar el anuncio (`referral`, que YCloud pasa tal cual y n8n reenvía entero). prospeccion.anuncios
// guarda el del mensaje con el que empezó la plática; aquí queda cada toque, también los que antes se perdían: el de quien ya estaba en la base, el de un anuncio sin
// dar de alta, el de quien toca otro anuncio a media plática, y los que lleguen con el embudo apagado. Solo se anota: no contesta ni enciende nada.
import * as pdb from './db.js';

let listo = null;
export function migrarClics() {
  listo ||= (async () => {
    await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.anuncios_clics (
      id       serial PRIMARY KEY,
      cel      text NOT NULL,
      mensaje  text UNIQUE,                       -- el id del mensaje: n8n puede mandar el mismo dos veces
      anuncio  text,                              -- el número del anuncio en Meta
      tipo     text,                              -- ad | post
      titulo   text,
      clic     text,                              -- ctwa_clid: con él, Meta reconoce su anuncio (anuncio_meta.js). No va a los registros
      de_alta  boolean NOT NULL DEFAULT false,    -- estaba en anuncio_ajustes.anuncios cuando escribió
      creado   timestamptz NOT NULL DEFAULT now())`);
    await pdb.q('CREATE INDEX IF NOT EXISTS anuncios_clics_cel ON prospeccion.anuncios_clics (cel)');
  })().catch((e) => { listo = null; throw e; });
  return listo;
}

/** m = leerEntrante(). Si falla, la plática sigue igual. → ¿quedó anotado? */
export async function anotarClic(m) {
  if (!m?.anuncio || !m.de || !(m.anuncio.id || m.anuncio.clic)) return false;
  // Dos servidores que la crean a la vez: uno falla, y a la segunda ya existe.
  await migrarClics().catch(() => migrarClics());
  const { ajustes } = await import('./anuncio.js'), x = m.anuncio, alta = Boolean(x.tipo !== 'post' && (await ajustes()).anuncios[x.id]);
  const r = await pdb.q(`INSERT INTO prospeccion.anuncios_clics (cel, mensaje, anuncio, tipo, titulo, clic, de_alta) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (mensaje) DO NOTHING RETURNING id`, [m.de, m.id || null, x.id, x.tipo, x.titulo, x.clic, alta]);
  if (r.rows.length && !alta) console.log(`[anuncio] alguien escribió desde el anuncio ${x.id || '(sin número)'}, que no está dado de alta: queda anotado`);
  return r.rows.length > 0;
}

/** Los toques de esos celulares. → Map cel → [{ anuncio, tipo, titulo, clic, creado }], del primero al último */
export async function clicsDe(cels, { q = pdb.q } = {}) {
  const m = new Map();
  if (cels.length) for (const x of (await q('SELECT cel, anuncio, tipo, titulo, clic, creado FROM prospeccion.anuncios_clics WHERE cel = ANY($1) ORDER BY creado, id', [cels])).rows) { if (!m.has(x.cel)) m.set(x.cel, []); m.get(x.cel).push(x); }
  return m;
}

/** Quién tocó un anuncio y no entró al embudo, por anuncio: ya estaba en la base, el anuncio no está dado de alta o el embudo estaba apagado. → [{ anuncio, titulo, personas, sin_alta }] */
export async function fueraDelEmbudo({ desde = null, hasta = null, q = pdb.q } = {}) {
  await migrarClics();
  return (await q(`SELECT coalesce(c.anuncio, 'sin') AS anuncio, max(c.titulo) AS titulo, count(DISTINCT c.cel)::int AS personas, count(DISTINCT c.cel) FILTER (WHERE NOT c.de_alta)::int AS sin_alta FROM prospeccion.anuncios_clics c
    WHERE NOT EXISTS (SELECT 1 FROM prospeccion.anuncios a WHERE a.cel = c.cel AND NOT a.ensayo) AND ($1::text IS NULL OR (c.creado AT TIME ZONE 'America/Merida')::date >= $1::date) AND ($2::text IS NULL OR (c.creado AT TIME ZONE 'America/Merida')::date <= $2::date)
    GROUP BY 1 ORDER BY 3 DESC, 1`, [desde, hasta])).rows;
}
