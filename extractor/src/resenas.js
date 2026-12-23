// Reseñas de Google de un negocio (23-dic-2026, Sebastián: leer unas 100 por negocio y no solo las 3 de su ficha).
// Google Places entrega 5 como máximo; el actor oficial de reseñas de Apify entrega las que se pidan. De cada reseña se guarda
// lo mínimo: texto, estrellas, fecha y nombre de pila. Ni apellido, ni foto, ni liga al perfil de quien la escribió.
import * as A from './apify.js';

export const MAX_RESENAS = 100, TOPE_LECTURA_USD = 0.15;
/** Días en que una lectura se reutiliza: las reseñas cambian poco y cada lectura se paga. */
export const VIGENCIA_DIAS = 60;
const CAMPOS = 'text,stars,publishedAtDate,name';

/** Los únicos que acepta el actor. Los de prueba ("prueba:x") y los que llegaron por el chat ("chat:x") no están en Google. */
export const placeIdValido = (p) => /^(ChIJ|GhIJ)[\w-]{23}$/.test(String(p || ''));
export const cuantas = (n) => Math.min(Math.max(Math.trunc(Number(n)) || MAX_RESENAS, 1), MAX_RESENAS);

const pila = (s) => { const w = String(s || '').trim().split(/\s+/)[0] || ''; return /^\p{L}[\p{L}'’-]{1,20}$/u.test(w) ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : ''; };
/** Items del actor → [{ texto, estrellas, fecha, nombre }]. Las que solo traen estrellas no dicen nada: se cuentan aparte. */
export function limpiar(items = []) {
  const vistas = new Set(), out = [];
  for (const x of items) {
    const texto = String(x?.text || '').replace(/\s+/g, ' ').trim().slice(0, 1200), k = texto.toLowerCase().slice(0, 120);
    if (texto.length < 3 || vistas.has(k)) continue;
    vistas.add(k);
    const f = x.publishedAtDate ? new Date(x.publishedAtDate) : null, e = Number(x.stars);
    out.push({ texto, estrellas: e >= 1 && e <= 5 ? e : null, fecha: f && !Number.isNaN(+f) ? f.toISOString().slice(0, 10) : null, nombre: pila(x.name) });
  }
  return out;
}

/** Lee las reseñas. → { resenas, leidas } o { error, causa }. Un rechazo de Apify no se cobra. */
export async function leer({ place_id, max }, { correr = A.correr } = {}) {
  const n = cuantas(max);
  const r = await correr(A.ACTORES.resenas, { placeIds: [place_id], maxReviews: n, reviewsSort: 'mostRelevant', reviewsOrigin: 'google', language: 'es-419', personalData: true },
    { timeoutS: 240, topeUsd: TOPE_LECTURA_USD, campos: CAMPOS });
  if (r.error) return { error: r.error, causa: A.causaDe(r.error) };
  return { resenas: limpiar(r.items).slice(0, n), leidas: r.items.length };
}
