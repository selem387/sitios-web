// Las fotos del celular miden 3 por 4 y las de Instagram 4 por 5: ninguna llena un video vertical. video.timewins.ai recorta las de 0.75 o menos y a las
// demás les pone un fondo borroso arriba y abajo; una de 1600x2133 da 0.7501 y salía con franjas (Manifesto Casa Tostadora, 30-dic-2026: "parece error de
// exportación"). Aquí se recortan antes de describirlas, buscando dónde está lo importante, para que lo que se dice de la foto sea lo que se ve.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const VIDEO = 9 / 16;
/** Las que ya son más altas que anchas: se recortan aunque sean chicas. */
export const ALTA = 0.85;
/** Hasta aquí se recorta para llenar la pantalla. Una de 4 por 3 pierde los lados, pero a pantalla completa el platillo se ve mucho mejor que en un cuadro sobre fondo borroso (Kiiwik, 30-dic-2026). */
export const HASTA = 1.4;
/** Las más anchas se recortan a 4 por 5: enteras ocupan menos de la mitad de la pantalla. */
const ANCHA = [1080, 1350];
const bajarFoto = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`foto ${r.status}`); return Buffer.from(await r.arrayBuffer()); };

/** hasta: en un salón, ALTA; un antes y después lado a lado perdería una mitad.
 * Una foto, lista para llenar el video. guardar(ruta) → dirección. → { ancho, alto } y, si se recortó, { url, entera: la de antes } . conCorte: además, qué parte de lo ancho se quedó, { corte: { izq, der } } */
export async function paraVideo(f, { guardar, bajar = bajarFoto, hasta = HASTA, conCorte = false } = {}) {
  const sharp = (await import('sharp')).default, { data, info } = await sharp(await bajar(f.url)).rotate().toBuffer({ resolveWithObject: true }), de = info.width / info.height;
  if (de <= VIDEO + 0.01) return { ancho: info.width, alto: info.height };
  // De una panorámica o una muy chica quedaría un pedazo borroso: esas van enteras.
  if (de > ALTA && (de > 1.8 || info.height < 800)) return { ancho: info.width, alto: info.height };
  const [ancho, alto] = de > hasta || (de > ALTA && info.height < 1000) ? ANCHA : [1080, 1920];
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'foto-'));
  try {
    const ruta = path.join(dir, 'v.jpg');
    // Se conserva todo lo alto; a los lados se queda lo que más llama la atención.
    const sale = await sharp(data).flatten({ background: '#ffffff' }).resize(ancho, alto, { fit: 'cover', position: sharp.strategy?.attention }).jpeg({ quality: 90 }).toBuffer({ resolveWithObject: true });
    await fs.writeFile(ruta, sale.data);
    const parte = ancho / (de * alto), izq = Math.min(1 - parte, Math.abs(sale.info.cropOffsetLeft || 0) / (de * alto));
    return { url: await guardar(ruta), entera: { url: f.url, ancho: info.width, alto: info.height }, ancho, alto, ...(conCorte && parte < 1 ? { corte: { izq: r3(izq), der: r3(izq + parte) } } : {}) };
  } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
const r3 = (x) => Math.round(x * 1000) / 1000;

/* ---------------- Recortes que respetan lo principal (vista.js, 31-dic-2026) ---------------- */
/** Cuánto de lo principal puede quedar fuera sin que se note: el borde de un plato. */
export const SE_PERMITE = 0.1;
/**
 * Qué parte de la foto entera va en pantalla completa para que lo principal (sujeto, en fracciones) salga completo y al centro. cerca: qué tanto de lo alto se queda (1 = todo); con
 * menos, lo de arriba baja en la pantalla y deja lugar al letrero. → { izq, der, arriba, abajo } o null si no cabe
 */
export function ventana({ ancho, alto }, sujeto, { cerca = 1 } = {}) {
  const w = (alto * cerca * VIDEO) / ancho;
  if (!sujeto || !(w > 0)) return null;
  const van = Math.min(1, w), s = sujeto.der - sujeto.izq;
  if (s * (1 - SE_PERMITE) > van || w > 1.001 || sujeto.abajo > cerca + 0.03) return null;
  const izq = Math.min(1 - van, Math.max(0, (sujeto.izq + sujeto.der) / 2 - van / 2));
  return { izq: r3(izq), der: r3(izq + van), arriba: 0, abajo: r3(cerca) };
}
/** Qué fracción de lo principal queda fuera a lo ancho con ese recorte. */
export const fuera = (sujeto, corte) => (!sujeto || !corte ? 0 : Math.max(0, corte.izq - sujeto.izq, 0) / (sujeto.der - sujeto.izq) + Math.max(0, sujeto.der - corte.der) / (sujeto.der - sujeto.izq));
/** Hace ese recorte de la foto entera. → { url, izq, der, arriba, abajo } */
export async function recortarEn(f, v, { guardar, bajar = bajarFoto } = {}) {
  const de = f.entera || f, sharp = (await import('sharp')).default, { data, info } = await sharp(await bajar(de.url)).rotate().toBuffer({ resolveWithObject: true }), dir = await fs.mkdtemp(path.join(os.tmpdir(), 'foto-'));
  try {
    const ruta = path.join(dir, 'v.jpg'), left = Math.round(v.izq * info.width), top = Math.round(v.arriba * info.height);
    await fs.writeFile(ruta, await sharp(data).flatten({ background: '#ffffff' }).extract({ left, top, width: Math.min(info.width - left, Math.round((v.der - v.izq) * info.width)), height: Math.min(info.height - top, Math.round((v.abajo - v.arriba) * info.height)) }).resize(1080, 1920, { fit: 'cover' }).jpeg({ quality: 90 }).toBuffer());
    return { url: await guardar(ruta), ...v };
  } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
/**
 * El recorte automático busca lo que más llama la atención y a veces parte el plato. Con lo principal ya ubicado (caras.js, foto.sujeto), se vuelve a recortar alrededor de
 * él la que lo cortaba; si no cabe a pantalla completa, se deja marcada (`corta`) para que no abra ni cuente como buena. Cambia fotos. → cuántas cambiaron
 */
export async function respetarSujeto(fotos, { recortar = recortarEn, guardar, log = () => {}, anchas = true } = {}) {
  let k = 0;
  for (const f of fotos.filter((x) => x.entera && x.corte && x.sujeto && x.corta === undefined)) {
    // Las horizontales (3 por 2, de cámara) se habían dejado a 4 por 5 sin saber dónde estaba el platillo. Si cabe, llenan la pantalla: con 40 así, el mes salía de puro texto con una sola foto (31-dic-2026).
    const ancha = f.ancho / f.alto >= 0.6;
    if (!ancha && fuera(f.sujeto, f.corte) <= SE_PERMITE) { f.corta = false; continue; }
    const v = !ancha || (anchas && f.entera.alto >= 900) ? ventana(f.entera, f.sujeto) : null;
    if (ancha && !v) { f.corta = fuera(f.sujeto, f.corte) > SE_PERMITE; continue; }
    const g = v && await recortar(f, v, { guardar }).catch((e) => { log(`foto ${f.id}: ${e.message}`); return null; });
    f.corta = !g && (!ancha || fuera(f.sujeto, f.corte) > SE_PERMITE); k++;
    if (g) { Object.assign(f, { url: g.url, corte: { izq: g.izq, der: g.der }, ...(ancha ? { ancho: 1080, alto: 1920 } : {}) }); log(`foto ${f.id}: se recortó otra vez alrededor de lo principal`); } else log(`foto ${f.id}: lo principal no cabe a pantalla completa`);
  }
  return k;
}

/** Como paraVideo, con todas las de un negocio, de cuatro en cuatro. La que no abre se queda como estaba. */
export async function recortarTodas(fotos, { guardar, recortar = paraVideo, log = () => {}, ...mas } = {}) {
  const out = [];
  for (let i = 0; i < fotos.length; i += 4) out.push(...await Promise.all(fotos.slice(i, i + 4).map(async (x) => ({ ...x, ...await recortar(x, { guardar, ...mas }).catch((e) => { log(`foto ${x.id}: ${e.message}`); return {}; }) }))));
  return out;
}
