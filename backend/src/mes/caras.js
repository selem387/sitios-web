// Que los letreros no tapen caras (30-dic-2026). En la revisión de las 30 de un salón, ocho tenían el título, el nombre o el logo encima de los ojos
// o la boca de la persona de la foto. Quien hace el video (video.timewins.ai) aparta el título cuando la foto llena la pantalla, pero no en los
// estilos de polaroid, marco, rollo, mosaico o dividida, ni en los animados, que además ponen el logo arriba de la foto.
// Aquí se mira una sola vez dónde queda la cara en cada foto, se calcula dónde caería el letrero con cada estilo y:
//   - se escoge un estilo que no la tape (plantillas.js, repartir);
//   - si no hay lugar, esa escena sale sin letrero: la voz y los subtítulos la cuentan (plantillas.js, armarPieza).
// El revisor (revisor.js, criterio "cara") mira el video terminado: si aun así tapa una, se hace con otro estilo.
import { pedirJSON } from '../entrevista/claude.js';
import { listaDe } from './guion.js';

const ALTO = 1920, ANCHO = 1080, AIRE = 25;
const num = (x) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : null);
/** { arriba, abajo } en fracciones de la foto, o null si no hay una cara que cuidar. */
export function franja(x) {
  if (!x || x.hay === false || x.hay === 'false') return null;
  let a = num(x.arriba), b = num(x.abajo);
  if (a === null || b === null) return null;
  // El modelo a veces contesta de 0 a 1 o de 0 a 1000 aunque se le pida de 0 a 100.
  const tope = Math.max(a, b), k = tope <= 1 ? 1 : tope <= 100 ? 100 : 1000;
  [a, b] = [a / k, b / k].map((v) => Math.min(1, Math.max(0, v))).sort((m, n) => m - n);
  return b - a < 0.04 ? null : { arriba: Math.round(a * 1000) / 1000, abajo: Math.round(b * 1000) / 1000, ...(x.varias === true || x.varias === 'true' ? { varias: true } : {}) };
}
export const medirFoto = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`foto ${r.status}`); const m = await (await import('sharp')).default(Buffer.from(await r.arrayBuffer())).metadata(); return (m.orientation || 1) >= 5 ? { ancho: m.height, alto: m.width } : { ancho: m.width, alto: m.height }; };

/** Dónde queda lo principal de la foto: { izq, der, arriba, abajo } en fracciones, o null si no se supo o es toda la foto. */
export function lugarDe(x) {
  const l = [x?.izq, x?.der, x?.alto_de, x?.alto_a].map(num);
  if (l.some((v) => v === null)) return null;
  const tope = Math.max(...l), k = tope <= 1 ? 1 : tope <= 100 ? 100 : 1000, [a, b, c, d] = l.map((v) => Math.round(Math.min(1, Math.max(0, v / k)) * 1000) / 1000), [izq, der] = [a, b].sort((m, n) => m - n), [arriba, abajo] = [c, d].sort((m, n) => m - n);
  return der - izq < 0.08 || abajo - arriba < 0.08 ? null : { izq, der, arriba, abajo };
}
/** La foto como la enseña esa escena, si se le hizo un encuadre propio (vista.js): lo que se sabe de la cara y de lo principal cambia de lugar con él. */
export function conEncuadre(f, e) {
  const q = e?.encuadre;
  if (!q?.url || !f) return f;
  const h = q.abajo - q.arriba, y = (v) => Math.min(1, Math.max(0, (v - q.arriba) / h));
  return { ...f, url: q.url, ancho: 1080, alto: 1920, corte: { izq: q.izq, der: q.der, arriba: q.arriba, abajo: q.abajo }, ...(f.cara ? { cara: { ...f.cara, arriba: y(f.cara.arriba), abajo: y(f.cara.abajo) } } : {}), encuadrada: true };
}

const DONDE = `

Además, di en qué parte de la foto queda lo principal: el platillo, el producto, el trabajo o la persona por la que se tomó, entero, con su plato o su vaso. Si es una foto de un lugar, lo que más llama la atención.
- izq y der: dónde empieza y dónde termina a lo ancho, de 0 (orilla izquierda) a 100 (orilla derecha).
- alto_de y alto_a: dónde empieza y dónde termina a lo alto, de 0 (arriba) a 100 (abajo).`;
const VECES = 3;
/** Anota en cada foto dónde está la cara (foto.cara: { arriba, abajo } o null) y cuánto mide. Con `sujeto` (negocios del anuncio, 31-dic-2026), además dónde queda lo principal (foto.sujeto), para no cortarlo ni taparlo. Solo las que no lo tienen. Cambia fotos. → cuántas se miraron */
export async function verCaras(fotos, { pedir = pedirJSON, medir = medirFoto, log = () => {}, sujeto = false } = {}) {
  // Se mira la completa: hay estilos que la ponen así, y como el recorte conserva todo lo alto la franja vale para las dos.
  const faltan = fotos.filter((f) => (f.cara === undefined || (sujeto && f.sujeto === undefined)) && f.url && (f.cara_veces || 0) < VECES);
  for (let i = 0; i < faltan.length; i += 6) {
    const lote = faltan.slice(i, i + 6);
    const r = await pedir({ system: `Miras fotos para saber dónde se les puede poner un letrero sin taparle la cara a nadie.
De cada foto di si se ve la cara de una persona y dónde queda, de arriba abajo:
- hay: true si se ve la cara de alguien, de frente o de lado, con ojos, nariz o boca. false si no hay personas, si la persona está de espaldas o si solo se ve el cabello, las manos o gente muy al fondo.
- arriba: a qué altura empieza la cara, en la frente, de 0 (orilla de arriba de la foto) a 100 (orilla de abajo).
- abajo: a qué altura termina, en la barbilla, de 0 a 100.
Si hay varias caras, abarca de la más alta a la más baja. Una persona en un cartel o en un espejo también cuenta, y también quien está detrás, trabajando, con gorra, con lentes o mirando su celular.
- varias: true si se ve la cara de más de una persona.${sujeto ? DONDE : ''}`,
      contenido: [...lote.flatMap((f) => [{ type: 'text', text: `Foto ${f.id}:` }, { type: 'image', source: { type: 'url', url: f.entera?.url || f.url } }]), { type: 'text', text: `Di dónde queda la cara en estas ${lote.length} fotos.` }],
      schema: { type: 'object', required: ['fotos'], properties: { fotos: { type: 'array', items: { type: 'object', required: ['id', 'hay', 'arriba', 'abajo'], properties: { id: { type: 'string' }, hay: { type: 'boolean' }, arriba: { type: 'number' }, abajo: { type: 'number' }, varias: { type: 'boolean' }, ...(sujeto ? { izq: { type: 'number' }, der: { type: 'number' }, alto_de: { type: 'number' }, alto_a: { type: 'number' } } : {}) } } } } }, max_tokens: 900, timeoutMs: 120000 });
    // Como en las demás preguntas, la lista puede llegar como texto o dentro de otro objeto. Hasta el 30-dic se descartaba así: nadie supo dónde estaba ninguna cara y se volvía a preguntar en cada vuelta.
    // Cuando es una sola foto a veces contesta solo su objeto, sin la lista.
    const l = r?.data && !Array.isArray(r.data) && 'hay' in Object(r.data) ? [r.data] : listaDe(r?.data, 'fotos'), por = new Map(l.map((x) => [String(x?.id).replace(/\D/g, ''), x]));
    // Las numera de 1 a 6 en vez de con su clave: si contestó por todas, van en el orden en que se le dieron.
    if (l.length === lote.length && !lote.some((f) => por.has(String(f.id)))) lote.forEach((f, k) => por.set(String(f.id), l[k]));
    if (!lote.some((f) => por.has(String(f.id)))) log(`caras: no se entendió ${JSON.stringify(r?.data ?? null).slice(0, 300)}`);
    await Promise.all(lote.map(async (f) => {
      const x = por.get(String(f.id));
      if (!x) { f.cara_veces = (f.cara_veces || 0) + 1; return; } // no contestó sobre esta: se le pregunta otra vez, sin pasar de tres; si no, lo ve el revisor
      f.cara = franja(x);
      if (sujeto) f.sujeto = lugarDe(x);
      if (f.cara && !(f.ancho && f.alto)) Object.assign(f, await medir(f.url).catch((e) => { log(`foto ${f.id}: ${e.message}`); return {}; }));
      log(`foto ${f.id}: ${f.cara ? `cara de ${Math.round(f.cara.arriba * 100)}% a ${Math.round(f.cara.abajo * 100)}%, ${f.ancho || '?'}x${f.alto || '?'}` : 'sin cara que cuidar'}`);
    }));
  }
  return faltan.length;
}

/* ---------------- Dónde cae cada cosa (medidas de video.timewins.ai: render/pipeline.mjs, efectos.mjs, ass.mjs, fotos.mjs) ---------------- */
const cubre = (f, w, h, corte = 0.5) => { const e = Math.max(w / f.ancho, h / f.alto); return { y: -(f.alto * e - h) * corte, h: f.alto * e }; };
const cabe = (f, w, h) => { const e = Math.min(w / f.ancho, h / f.alto); return { y: 0, h: f.alto * e }; };
const dentro = (c, caja, y0 = 0, y1 = ALTO) => { const a = caja.y + c.arriba * caja.h, b = caja.y + c.abajo * caja.h; return b <= y0 || a >= y1 ? null : [Math.max(y0, a), Math.min(y1, b)]; };
const MESA = [1080, 980, 1170, 1220, 950, 1110, 1060, 990];
/** La franja de la pantalla donde queda la cara de la foto principal de la escena i, o null. */
function enPantalla(clave, f, i) {
  const c = f.cara, mueve = (caja, y) => ({ ...caja, y: caja.y + y });
  switch (clave) {
    case 'album': { const b = cabe(f, 860, 1180); return dentro(c, mueve(b, (ALTO - (b.h + 170)) / 2 - 60 + 22)); }
    case 'mesa': { const b = cabe(f, 640, 780); return dentro(c, mueve(b, MESA[i % MESA.length] - (b.h + 140) / 2 + 18)); }
    case 'marco': { const b = cabe(f, 900, 1540); return dentro(c, mueve(b, (ALTO - b.h) / 2)); }
    case 'profundidad': { const b = cabe(f, 860, 1460); return dentro(c, mueve(b, (ALTO - b.h) / 2)); }
    case 'tira': { const b = cubre(f, 840, 1680), x = dentro(c, mueve(b, 200), 200, 1880); return x && [x[0] - 160, x[1]]; } // el rollo sube 160 mientras pasa
    // La primera llena la pantalla. Después, arriba quedan la primera y, desde la tercera, también la segunda; la que entra va abajo.
    case 'mosaico': { const alto = i === 0 ? 1892 : 939; return dentro(c, mueve(cubre(f, i < 2 ? 1052 : 519, alto, 0.22), 14), 14, 14 + alto); }
    case 'dividida': return dentro(c, cubre(f, ANCHO, 953), 0, 953);
    default: { // la foto llena la pantalla; la que no es vertical va entera sobre un fondo borroso
      const b = f.ancho / f.alto <= 0.75 ? cubre(f, ANCHO, ALTO) : (() => { const x = cabe(f, 1020, ALTO); return { ...x, y: (ALTO - x.h) / 2 }; })();
      return dentro(c, b);
    }
  }
}
const FIJAS = new Set(['marco', 'profundidad', 'tira', 'album', 'mesa', 'mosaico', 'dividida']);
/** En una caja más ancha que la pantalla va la foto completa: la recortada para el video (recorte.js) quedaría cortada dos veces. Los animados verticales llenan la pantalla solo en la primera escena. */
export const comoSale = (f, clave, i = 0) => (f?.entera?.url && ((FIJAS.has(clave) && clave !== 'tira' && !(clave === 'mosaico' && i === 0)) || (/^motion/.test(clave) && (i > 0 || /_45$|^motion_moderna$/.test(clave))) || /^(recap|vidrio)$/.test(clave)) ? { ...f, ...f.entera } : f);
const toca = (x, a, b) => Boolean(x) && x[0] - AIRE < b && x[1] + AIRE > a;
const letrero = (e) => { const n = String(e.pantalla || '').replace(/\*/g, '').length, alto = Math.max(1, Math.ceil(n / 16)) * 105 + 20; return n ? alto : 0; };
/** ¿El letrero de la escena i caería sobre la cara de alguien, con este estilo? fotos: porId(…) */
export function tapa(clave, p, i, fotos) {
  const e = p.escenas[i], de = (k) => { const f = comoSale(conEncuadre(fotos?.get(String(p.escenas[k]?.foto)), p.escenas[k]), clave, i); return f?.cara ? { ...f, ancho: f.ancho || 900, alto: f.alto || 1200 } : null; }, alto = letrero(e), n = String(e.pantalla || '').replace(/\*/g, '').length;
  // Texto animado (ruta.js): solo una escena lleva foto, a pantalla completa, con el título abajo y el logo o el nombre arriba.
  if (/^graf_/.test(clave)) {
    if (!p.detalle || i !== Math.min(/_2$/.test(clave) ? 1 : 0, p.escenas.length - 1) || /_(ritmo|paso|idea)$/.test(clave)) return false;
    const f = de(i), x = f && dentro(f.cara, cubre(f, ANCHO, ALTO)), grande = Math.min(168, (920 * 4 * 0.86) / (Math.max(1, n) * 0.62)), titulo = Math.ceil((n * grande * 0.62) / 920) * grande * 1.28;
    return toca(x, 170, 302) || toca(x, ALTO - 440 - titulo, ALTO - 440);
  }
  if (/^motion/.test(clave)) {
    const f = de(i);
    if (!f) return false;
    const H = /_45$|^motion_moderna$/.test(clave) ? 1350 : ALTO, v = H === ALTO, k = v ? 1 : 0.84, caja = i === 0 ? H : Math.round(H * (v ? 0.6 : 0.56)), x = dentro(f.cara, cubre(f, ANCHO, caja), 0, caja), logo = v ? 170 : 39;
    // El logo o el nombre va arriba de la foto en todas las escenas; el título, sobre la foto solo en la primera.
    const grande = Math.min(168 * k, (920 * 4 * 0.86) / (Math.max(1, n) * 0.62)), titulo = Math.ceil((n * grande * 0.62) / 920) * grande * 1.28, pie = H - (v ? 440 : 76);
    return toca(x, logo, logo + 132 * k) || (i === 0 && toca(x, pie - titulo, pie));
  }
  if (!alto) return false;
  if (clave === 'mosaico') return (i < 2 ? [0] : [0, 1]).some((k) => { const f = de(k); return Boolean(f) && toca(enPantalla(clave, f, i), 300, 300 + alto); });
  const f = de(i), x = f && enPantalla(clave, f, i);
  // Con dos caras, quien arma el video solo cuida la principal y sube el título encima de ella: justo donde está la otra persona (el peluquero detrás de la clienta).
  if (f?.cara.varias && !FIJAS.has(clave)) return true;
  // En estos el título no se mueve de su lugar. La cara se mide desde las cejas, más o menos: la frente también cuenta (el del álbum quedaba sobre ella).
  if (FIJAS.has(clave)) return Boolean(x) && toca([x[0] - (x[1] - x[0]) * 0.35, x[1]], 300, 300 + alto);
  if (!toca(x, 300, 300 + alto)) return false;
  // En estos el título se aparta solo si cabe encima de la cara o entre la cara y los subtítulos: la misma cuenta que hace quien arma el video.
  const h = x[1] - x[0], arriba = x[0] - h * 0.35 - 50, abajo = x[1] + h * 0.15 + 50;
  return !(arriba - 20 - alto >= 190 || abajo + 30 + alto <= 1300);
}
/** Cuántos letreros se pierden (o qué tanto se tapa) con cada estilo: la primera pantalla pesa más porque es la que detiene. 0 = ninguno. */
export function estorba(clave, p, fotos) {
  if (!fotos?.size) return 0;
  return (p.escenas || []).reduce((t, _, i) => t + (tapa(clave, p, i, fotos) ? (/^(motion|graf_)/.test(clave) ? 10 : i === 0 ? 3 : 1) : 0), 0);
}
/** ¿Sale la cara de alguien en esta publicación? */
export const hayCara = (p, fotos) => Boolean(fotos?.size) && (p.escenas || []).some((e) => fotos.has(String(e.foto)));
export const porId = (fotos) => new Map((fotos || []).filter((f) => f.cara).map((f) => [String(f.id), f]));
