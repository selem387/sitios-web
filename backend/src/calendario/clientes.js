// Calendarios de clientes que no vienen de Prospectos (31-dic-2026, Sebastián por voz: "¿Las paso a ese calendario para mandárselo al
// dueño, y así ver cuáles abre y cuáles aprueba?" "Sí, claro."). El primero es La Trankera.
// - Sus publicaciones están hechas a mano, en clientes/<negocio>/<mes>.json, con su imagen <día>.jpg y su miniatura <día>.webp.
// - Al arrancar se guardan con la referencia cliente:<negocio>:<mes>. La liga no cambia y lo que el dueño ya decidió se conserva, salvo
//   en la publicación que cambió después: esa la tiene que volver a ver.
// - El dueño aprueba, pide cambios, corrige el texto o dice que no salga. No ve planes ni precios. Lo que aprueba sale a su hora por
//   publicar_clientes.js, solo si su carpeta trae "publica"; sin eso, aprobar solo queda anotado.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as db from '../entrevista/db.js';
import { config } from '../config.js';
import { guardar, olvidar, porReferencia } from './index.js';

export const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'clientes');
const TIPOS = { jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png' };

export const esCliente = (cal) => /^cliente:/.test(cal?.referencia || '');

/** Lo que hay en la carpeta, listo para guardar(). */
export async function deCarpeta(negocio, mes, { dir = DIR } = {}) {
  const d = JSON.parse(await fs.readFile(path.join(dir, negocio, `${mes}.json`), 'utf8')), url = (f) => `${config.urlClientes.replace(/^http:/, 'https:')}/calendario/clientes/${negocio}/${f}`;
  const n = (x) => String(x).padStart(2, '0');
  // La huella en la dirección: si la imagen cambia, el celular no enseña la vieja y se nota que la publicación es otra.
  const foto = async (f) => `${url(f)}?v=${crypto.createHash('sha256').update(await fs.readFile(path.join(dir, negocio, f))).digest('hex').slice(0, 10)}`;
  return { ...d, mes, referencia: `cliente:${negocio}:${mes}`, logo: url('logo.png'), publicaciones: await Promise.all(d.publicaciones.map(async (p) => ({ ...p, imagen: await foto(`${n(p.dia)}.jpg`), mini: await foto(`${n(p.dia)}.webp`), redes: ['facebook', 'instagram'] }))) };
}

const huella = (u) => new URL(u).searchParams.get('v');
/** Guarda los de la carpeta. → [{ referencia, url, cambiaron }] */
export async function sembrar({ dir = DIR, q = db.q } = {}) {
  const out = [];
  for (const negocio of (await fs.readdir(dir, { withFileTypes: true })).filter((x) => x.isDirectory()).map((x) => x.name)) {
    for (const f of (await fs.readdir(path.join(dir, negocio))).filter((x) => /^20\d\d-\d\d\.json$/.test(x))) {
      const d = await deCarpeta(negocio, f.slice(0, 7), { dir });
      const antes = await porReferencia(d.referencia).catch((e) => { if (e.code === '42P01') return null; throw e; });
      // Cambió si es otro texto u otra imagen (su huella, no su dirección: el dominio puede cambiar sin que cambie la publicación). Lo decidido
      // se olvida antes de guardar: si algo falla en medio, al siguiente arranque se vuelve a intentar. Si solo cambió la foto, se queda el texto que él corrigió.
      const cambiaron = [];
      for (const p of antes ? d.publicaciones : []) {
        const a = antes.publicaciones.find((x) => x.dia === p.dia), suya = antes.decisiones?.[p.dia], otroTexto = a?.texto !== p.texto.trim();
        if (!a || suya?.publicada_en || !(otroTexto || huella(a.imagen) !== huella(p.imagen))) continue;
        await olvidar(antes.token, p.dia, { texto: otroTexto ? null : suya?.texto || null, siNoHaSalido: true, q });
        cambiaron.push(p.dia);
      }
      const { url } = await guardar(d, { q });
      out.push({ referencia: d.referencia, url, cambiaron });
    }
  }
  return out;
}

/** Las imágenes, públicas: también las lee Instagram cuando se publiquen. */
export async function servirCliente(c) {
  const { negocio, nombre } = c.req.param(), m = /^[a-z0-9-]{2,40}$/.test(negocio) && /^(?:\d\d|logo)\.(jpg|webp|png)$/.exec(nombre);
  const buf = m && await fs.readFile(path.join(DIR, negocio, nombre)).catch(() => null);
  return buf ? c.body(buf, 200, { 'content-type': TIPOS[m[1]], 'cache-control': 'public, max-age=3600' }) : c.text('no', 404);
}

const cuando = (f) => new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Merida', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(f));
/** Para el equipo: qué abrió el dueño y qué decidió. */
export function resumen(cal) {
  const dias = cal.publicaciones.map((p) => p.dia), de = (e) => dias.filter((d) => cal.decisiones?.[d]?.estado === e), vistas = [...(cal.dias_vistos || [])].filter((d) => dias.includes(d)).sort((a, b) => a - b);
  return { total: dias.length, abierto: cal.abierto ? cuando(cal.abierto) : null, vistas, aprobadas: de('aprobada'), no: de('no'),
    cambios: de('cambio').map((dia) => ({ dia, nota: cal.decisiones[dia].nota })), textos: dias.filter((d) => cal.decisiones?.[d]?.texto), faltan: dias.filter((d) => !cal.decisiones?.[d]?.estado) };
}
