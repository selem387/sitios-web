// Miniaturas de la página "Negocios" (22-dic-2026): la captura de cada propuesta, en chico y guardada en disco. Se hace una
// vez por versión del archivo; si la propuesta cambia, se vuelve a hacer sola. De una en una, para no cargar el servicio render.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

const DIR = () => path.join(config.dataDir, 'minis_negocios');
export const ANCHO = 304, ALTO = 209;
const fila = new Map(); // archivo → promesa en curso
const fallos = new Map(); // archivo → cuándo falló
let turno = Promise.resolve();

async function hacer(captura, archivo, deps) {
  const url = await captura();
  if (!url) throw new Error('sin captura');
  const r = await (deps.fetch || fetch)(url, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`captura ${r.status}`);
  const sharp = deps.sharp || (await import('sharp')).default;
  const buf = await sharp(Buffer.from(await r.arrayBuffer())).resize(ANCHO, ALTO, { fit: 'cover', position: 'top' }).flatten({ background: '#fff' }).jpeg({ quality: 78 }).toBuffer();
  await fs.mkdir(path.dirname(archivo), { recursive: true });
  await fs.writeFile(archivo, buf);
  return buf;
}

/** La guardada, o null si todavía no está (la deja encargada). */
async function guardada(nombre, captura, deps) {
  const archivo = path.join(deps.dir || DIR(), nombre);
  const ya = await fs.readFile(archivo).catch(() => null);
  if (ya) return ya;
  if (!fila.has(archivo) && Date.now() - (fallos.get(archivo) || 0) > 10 * 60e3) {
    const p = turno.then(() => hacer(captura, archivo, deps)).catch((e) => { fallos.set(archivo, Date.now()); console.error('[negocios mini]', nombre, e.message); return null; }).finally(() => fila.delete(archivo));
    turno = p; fila.set(archivo, p);
  }
  return deps.esperar ? fila.get(archivo) || null : null;
}

/** Miniatura de la propuesta i de un negocio con folio. */
export async function mini(n, i, deps = {}) {
  const v = await (deps.version || (await import('./editor.js')).versionDe)(n, i);
  if (!v) return null;
  const { letraDe } = await import('./rutas.js');
  return guardada(`${n.folio}-${letraDe(n, i)}-${v}.jpg`, async () => (deps.miniatura || (await import('./carrusel.js')).miniatura)(n, i), deps);
}

/** Miniatura de un negocio del chat: su página en línea o su primera propuesta. */
export async function miniChat(id, deps = {}) {
  if (!/^[0-9a-f-]{36}$/.test(String(id || ''))) return null;
  const edb = deps.edb || await import('../entrevista/db.js');
  const e = await edb.obtener(id);
  if (!e) return null;
  const p = e.brief?.marca?.propuestas, o = (p?.opciones || []).find((x) => x?.url);
  const sv = (await edb.q(`SELECT id, dominio, slug FROM sitios_vivos WHERE entrevista_id=$1 AND estado='activo'`, [id])).rows[0];
  const url = sv ? (deps.urlSitio || (await import('../panel/cambios_vivo.js')).urlSitio)(sv) : o?.url;
  if (!/^https:\/\//.test(url || '')) return null;
  const clave = (await import('node:crypto')).createHash('sha256').update(url).digest('hex').slice(0, 12);
  return guardada(`chat-${id}-${clave}.jpg`, async () => (deps.captura || (await import('../generador/revision_visual.js')).captura)(url, { ancho: 1280 }), deps);
}
