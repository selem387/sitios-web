// Publicación automática en redes (14-dic-2026, pedido de Sebastián para el sitio de Ángeles Alatorre):
// en un sitio vinculado al publicador de IAprop con el interruptor encendido, cada propiedad que el dueño da de alta en
// su panel se manda sola a publicar (Facebook, Instagram y Marketplace) en cuanto tiene fotos y lleva unos minutos sin
// cambios (así no sale a medio llenar). El alta del dueño es la aprobación, igual que su clic en "Publicar en redes".
//  - Interruptor por sitio: sitios_vivos.publicador.auto_publicar = {activo, desde}. Solo cuentan las propiedades
//    creadas después de `desde` (las viejas no se publican de golpe al encenderlo).
//  - Solo propiedades dadas de alta en el panel (origen 'panel'): las que llegan del bot de IAprop ya las publica el bot.
//  - Se publica una sola vez. Si falla, reintenta a los 15 min, máximo 3 intentos.
import * as db from '../entrevista/db.js';
import * as S from './sitios.js';
import * as P from './propiedades.js';
import * as IA from './iaprop.js';

const q = db.q;
export const MIN_QUIETA = 5; // minutos sin cambios antes de publicar
export const MAX_INTENTOS = 3;
export const ESPERA_REINTENTO_MIN = 15;

let migrado = false;
export async function migrarAuto() {
  if (migrado) return;
  await IA.migrarIaprop();
  await q(`ALTER TABLE propiedades ADD COLUMN IF NOT EXISTS origen text`);
  migrado = true;
}

/** Interruptor del sitio. */
export const autoDe = (sv) => (sv?.publicador?.auto_publicar?.activo ? sv.publicador.auto_publicar : null);

export async function ponerAuto(sv, activo) {
  const valor = activo ? { activo: true, desde: autoDe(sv)?.desde || new Date().toISOString() } : { activo: false };
  await q(`UPDATE sitios_vivos SET publicador = publicador || $2::jsonb WHERE id=$1`, [sv.id, JSON.stringify({ auto_publicar: valor })]);
  return valor;
}

/** ¿Toca publicar esta propiedad ya? (pura, para pruebas). */
export function tocaPublicar(p, auto, ahora = Date.now()) {
  if (!auto?.activo || !auto.desde) return false;
  if (p.origen !== 'panel') return false;
  if (new Date(p.creado).getTime() < new Date(auto.desde).getTime()) return false;
  if (!(p.imagenes || []).length) return false;
  if (!P.VISIBLES.includes(p.datos?.estado)) return false;
  const pubs = p.publicaciones || [];
  if (pubs.some((x) => !x.error)) return false; // ya se publicó (a mano o sola)
  const fallos = pubs.filter((x) => x.error && x.auto);
  if (fallos.length >= MAX_INTENTOS) return false;
  const ultimoFallo = fallos.length ? new Date(fallos[fallos.length - 1].fecha).getTime() : 0;
  if (ultimoFallo && ahora - ultimoFallo < ESPERA_REINTENTO_MIN * 60000) return false;
  // Unos minutos sin cambios (el registro de un fallo también mueve `actualizado`; por eso cuenta la espera de arriba).
  const quieta = ahora - new Date(p.actualizado).getTime() >= MIN_QUIETA * 60000;
  return quieta || Boolean(ultimoFallo);
}

let corriendo = false;
/** Un barrido: publica lo que toque en todos los sitios con el interruptor encendido. */
export async function barrer({ ahora = Date.now() } = {}) {
  if (corriendo) return [];
  corriendo = true;
  const hechos = [];
  try {
    await S.migrarPanel(); await migrarAuto();
    const sitios = (await q(`SELECT id FROM sitios_vivos WHERE (publicador->'auto_publicar'->>'activo')::boolean IS TRUE AND estado='activo'`)).rows;
    for (const { id } of sitios) {
      const sv = await S.porId(id);
      const auto = autoDe(sv);
      if (!auto || !IA.vinculo(sv)) continue;
      const props = (await q(`SELECT * FROM propiedades WHERE sitio_id=$1 AND origen='panel' AND creado >= $2`, [sv.id, auto.desde])).rows;
      for (const p of props) {
        if (!tocaPublicar(p, auto, ahora)) continue;
        const fecha = new Date().toISOString();
        try {
          const r = await IA.publicarViaIaprop(sv, p);
          await P.registrarPublicacion(sv.id, p.id, { fecha, ids: [], via: 'iaprop', auto: true, redes: r.redes });
          await db.evento(sv.entrevista_id, 'propiedad_publicada', { propiedad_id: p.id, via: 'iaprop', auto: true }).catch(() => {});
          console.log('[auto publicar] sitio', sv.id, 'propiedad', p.id, 'en', (r.redes || []).join(', '));
          hechos.push({ sitio_id: sv.id, propiedad_id: p.id, ok: true, redes: r.redes });
        } catch (e) {
          console.error('[auto publicar] sitio', sv.id, 'propiedad', p.id, e.message);
          await P.registrarPublicacion(sv.id, p.id, { fecha, via: 'iaprop', auto: true, error: String(e.message || 'error').slice(0, 300) });
          hechos.push({ sitio_id: sv.id, propiedad_id: p.id, ok: false, error: e.message });
        }
      }
    }
  } catch (e) { console.error('[auto publicar]', e.message); }
  finally { corriendo = false; }
  return hechos;
}

export function iniciarAutoPublicar() {
  const t = setInterval(() => { barrer().catch(() => {}); }, 2 * 60000);
  t.unref?.();
  setTimeout(() => barrer().catch(() => {}), 60000).unref?.();
}
