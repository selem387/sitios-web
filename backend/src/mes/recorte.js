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
 * Una foto, lista para llenar el video. guardar(ruta) → dirección. → { ancho, alto } y, si se recortó, { url, entera: la de antes } */
export async function paraVideo(f, { guardar, bajar = bajarFoto, hasta = HASTA } = {}) {
  const sharp = (await import('sharp')).default, { data, info } = await sharp(await bajar(f.url)).rotate().toBuffer({ resolveWithObject: true }), de = info.width / info.height;
  if (de <= VIDEO + 0.01) return { ancho: info.width, alto: info.height };
  // De una panorámica o una muy chica quedaría un pedazo borroso: esas van enteras.
  if (de > ALTA && (de > 1.8 || info.height < 800)) return { ancho: info.width, alto: info.height };
  const [ancho, alto] = de > hasta || (de > ALTA && info.height < 1000) ? ANCHA : [1080, 1920];
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'foto-'));
  try {
    const ruta = path.join(dir, 'v.jpg');
    // Se conserva todo lo alto; a los lados se queda lo que más llama la atención.
    await fs.writeFile(ruta, await sharp(data).flatten({ background: '#ffffff' }).resize(ancho, alto, { fit: 'cover', position: sharp.strategy?.attention }).jpeg({ quality: 90 }).toBuffer());
    return { url: await guardar(ruta), entera: { url: f.url, ancho: info.width, alto: info.height }, ancho, alto };
  } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

/** Como paraVideo, con todas las de un negocio, de cuatro en cuatro. La que no abre se queda como estaba. */
export async function recortarTodas(fotos, { guardar, recortar = paraVideo, log = () => {}, ...mas } = {}) {
  const out = [];
  for (let i = 0; i < fotos.length; i += 4) out.push(...await Promise.all(fotos.slice(i, i + 4).map(async (x) => ({ ...x, ...await recortar(x, { guardar, ...mas }).catch((e) => { log(`foto ${x.id}: ${e.message}`); return {}; }) }))));
  return out;
}
