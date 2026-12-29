// Rehacer sin A–F (14-dic-2026, Sebastián: "rehaz todas las propuestas de todos los negocios que tengan plantillas de la A
// a la F para que queden sin plantillas de la A la F"). Un negocio a la vez, de fondo: primero la tanda que Sebastián está
// revisando, luego el resto. Restaurantes: AG, AI, AJ y AK; los demás giros: las que su generador escoge hoy (ya sin A–G).
// Cada uno conserva su liga; si quedan menos de 4 se completan (hasta 3 vueltas). Se respalda la lista anterior en
// prospeccion.config y los archivos viejos siguen en disco. No toca a quien ya pagó o ya eligió una opción. No le escribe a
// nadie: ni a la operadora ni al negocio. Cada negocio se marca al terminar, así un despliegue a media vuelta lo retoma.
import * as pdb from './db.js';

export const A_F = /^[A-F]$/;
// La tanda en el orden en que Sebastián la revisa; SUSHI BaRa GRILL (ya aprobada por él) al final de la tanda.
export const TANDA_ORIGINAL = ['w9dja9', '76e6s9', 'yw5ubh', 'rka7xa', '74gn7a', 'xt4aaj', 'g49mj2', 't5cwj3', 'gncqqq', 'zewrfc'];
const CLAVE = 'sin_af_14dic';
const MINIMO = 4;
// Lo que el generador usa para completar fuera de la lista del giro (giros/index.js → COMPLETAR), sin las suspendidas.
const COMPLETAR = ['K', 'N', 'J', 'M', 'H', 'I', 'R', 'L'];

/** Letras de un negocio, en orden (las que no traen letra la toman de su liga). */
export function letrasDe(n, letraDe) {
  return (n.opciones || []).map((o, k) => o.letra || (letraDe ? letraDe(n, k + 1) : null) || '');
}

/** Orden de trabajo: la tanda original, luego la tanda actual, luego el resto (los de más reseñas primero). */
export function ordenar(lista, actual = []) {
  const lugar = (n) => {
    const a = TANDA_ORIGINAL.indexOf(n.folio); if (a >= 0) return a;
    const b = actual.indexOf(n.folio); if (b >= 0) return 100 + b;
    return 1000;
  };
  return [...lista].sort((x, y) => lugar(x) - lugar(y) || (y.resenas || 0) - (x.resenas || 0) || x.id - y.id);
}

/** Siguientes letras que se pueden probar para completar un negocio que no es restaurante. */
export function siguientesLetras(brief, tiene, mapaNuevo, suspendidas) {
  const fuera = new Set([...suspendidas(), 'A', 'B', 'C', 'D', 'E', 'F', 'S']);
  const lista = mapaNuevo(brief)?.lista || [];
  return [...lista, ...COMPLETAR].filter((l, k, a) => a.indexOf(l) === k && !fuera.has(l) && !tiene.includes(l));
}

async function rehacerUno(n, { letraDe, edb, RA, RAp, mapaNuevo, suspendidas }) {
  const antes = letrasDe(n, letraDe);
  const e = await edb.obtener(n.entrevista_id);
  if (!e?.brief) return { folio: n.folio, nombre: n.nombre, antes, error: 'no se encontró su entrevista' };
  const restaurante = e.brief.negocio?.arquetipo === 'restaurante';
  // Si ninguna pasa la revisión, la lista no cambia: se intenta otra vez (las fotos y los ejemplos cambian en cada vuelta).
  let r = null;
  // En la tercera se quedan las que no tienen fallas técnicas aunque la IA objete.
  for (let vuelta = 1; vuelta <= 3 && !r?.agregadas.length; vuelta++) {
    r = await RAp.rehacerConAprobadas(n, { letras: restaurante ? RAp.SEIS_RESTAURANTE : null, entrevista: e, claveRespaldo: 'opciones_antes_sin_af', mantenerSinFallasTecnicas: vuelta === 3 });
  }
  let fresco = await pdb.porId(n.id);
  let ahora = letrasDe(fresco, letraDe);
  let completadas = [], siguenFaltando = [];
  if (r.agregadas.length && ahora.length < MINIMO) {
    const extra = restaurante ? RAp.APROBADAS_RESTAURANTE : [...ahora, ...siguientesLetras(e.brief, ahora, mapaNuevo, suspendidas).slice(0, MINIMO - ahora.length + 2)];
    const c = await RAp.completarAprobadas(fresco, { letras: extra, entrevista: e, hasta: restaurante ? MINIMO : null }).catch((err) => ({ agregadas: [], siguenFaltando: [{ letra: '?', motivos: [err.message] }] }));
    completadas = c.agregadas; siguenFaltando = c.siguenFaltando;
    fresco = await pdb.porId(n.id);
    ahora = letrasDe(fresco, letraDe);
  }
  let buenas = null;
  if (r.agregadas.length) {
    const rev = await RA.revisarProspecto(fresco, { reusar: false }).catch((err) => { console.error('[sin A-F] revisar', n.folio, err.message); return null; });
    buenas = rev ? rev.buenas : null;
  }
  return {
    folio: n.folio, nombre: n.nombre, giro: restaurante ? 'restaurante' : (e.brief.negocio?.arquetipo || 'generico'), antes, ahora,
    quedanAF: ahora.filter((l) => A_F.test(l)), buenas, conObjecionesIA: r.agregadas.filter((a) => a.mantenida).map((a) => a.letra), rechazadas: r.rechazadas.map((x) => `${x.letra} (${x.motivos.join('; ')})`),
    completadas: completadas.map((a) => a.letra), siguenFaltando: siguenFaltando.map((x) => x.letra),
  };
}

/** Pasa por todos los negocios con alguna A–F. Se puede llamar en cada arranque: retoma donde se quedó. */
export async function rehacerSinAFTodos({ tope = Infinity } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [`${CLAVE}_listo`])).rows.length) return;
  const { letraDe } = await import('./rutas.js');
  const edb = await import('../entrevista/db.js');
  const RA = await import('./revision_auto.js');
  const RAp = await import('./rehacer_aprobadas.js');
  const { mapaNuevo, suspendidas } = await import('../generador/giros/index.js');
  const todos = (await pdb.q(`SELECT n.* FROM prospeccion.negocios n WHERE NOT n.baja AND n.token IS NOT NULL AND n.entrevista_id IS NOT NULL AND ${pdb.SIN_AGENCIA('n')}
    AND jsonb_array_length(coalesce(n.opciones, '[]'::jsonb)) > 0`)).rows;
  const conAF = todos.filter((n) => letrasDe(n, letraDe).some((l) => A_F.test(l)));
  const hechos = new Set((await pdb.q(`SELECT clave FROM prospeccion.config WHERE clave LIKE $1`, [`${CLAVE}_n_%`])).rows.map((x) => x.clave.slice(`${CLAVE}_n_`.length)));
  const tocados = new Set((await pdb.q(`SELECT DISTINCT negocio_id FROM prospeccion.clics WHERE tipo IN ('elige', 'elige_cambios')`)).rows.map((x) => x.negocio_id));
  const saltar = (n) => (n.pago_estado ? 'ya pagó' : tocados.has(n.id) ? 'ya eligió una opción' : null);
  const actual = await import('./arranque.js').then((m) => m.mejores(30)).then((l) => l.slice(0, 10).map((n) => n.folio)).catch(() => []);
  // Un despliegue corta el trabajo a medias y el negocio vuelve a empezar; solo el que se empezó 8 veces sin terminar (algo
  // en él tumba el servicio) pasa al final de la fila. Con 2 se iba al final por los despliegues de otros cambios.
  const TOPE_INICIOS = 8;
  const empezados = new Map((await pdb.q(`SELECT clave, valor FROM prospeccion.config WHERE clave LIKE $1`, [`${CLAVE}_inicio_%`])).rows.map((x) => [x.clave.slice(`${CLAVE}_inicio_`.length), Number(x.valor) || 0]));
  const fila0 = ordenar(conAF, actual);
  const fila = [...fila0.filter((n) => (empezados.get(n.folio) || 0) < TOPE_INICIOS), ...fila0.filter((n) => (empezados.get(n.folio) || 0) >= TOPE_INICIOS)];
  console.log(`[sin A-F] ${todos.length} negocios con propuestas, ${conAF.length} con alguna A–F, ${hechos.size} ya hechos; orden: ${fila.map((n) => n.folio).join(',')}`);
  let k = 0;
  for (const n0 of fila) {
    if (k >= tope) break;
    if (hechos.has(n0.folio)) continue;
    const motivo = saltar(n0);
    let res;
    if (motivo) res = { folio: n0.folio, nombre: n0.nombre, saltado: motivo, antes: letrasDe(n0, letraDe) };
    else {
      k++;
      await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, '1') ON CONFLICT (clave) DO UPDATE SET valor = (coalesce(nullif(prospeccion.config.valor::text, ''), '0')::int + 1)::text`, [`${CLAVE}_inicio_${n0.folio}`]).catch((err) => console.error('[sin A-F] inicio', err.message));
      const n = await pdb.porId(n0.id);
      if (!letrasDe(n, letraDe).some((l) => A_F.test(l))) res = { folio: n.folio, nombre: n.nombre, sinAF: true };
      else res = await rehacerUno(n, { letraDe, edb, RA, RAp, mapaNuevo, suspendidas }).catch((err) => ({ folio: n.folio, nombre: n.nombre, error: err.message }));
    }
    console.log(`[sin A-F] ${res.folio} ${res.nombre}: ${JSON.stringify(res)}`);
    await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor`, [`${CLAVE}_n_${res.folio}`, JSON.stringify({ ...res, fecha: new Date().toISOString() })]);
  }
  if (k < tope) {
    const filas = (await pdb.q(`SELECT valor FROM prospeccion.config WHERE clave LIKE $1`, [`${CLAVE}_n_%`])).rows.map((x) => { try { return typeof x.valor === 'string' ? JSON.parse(x.valor) : x.valor; } catch { return {}; } });
    const resumen = {
      rehechos: filas.filter((x) => x.ahora).length, sin_af: filas.filter((x) => x.ahora && !x.quedanAF.length).length,
      con_4_o_mas: filas.filter((x) => x.ahora && !x.quedanAF.length && x.ahora.length >= MINIMO).map((x) => x.folio).length,
      siguen_con_af: filas.filter((x) => x.quedanAF?.length).map((x) => x.folio), menos_de_4: filas.filter((x) => x.ahora && x.ahora.length < MINIMO).map((x) => x.folio),
      saltados: filas.filter((x) => x.saltado).map((x) => `${x.folio} (${x.saltado})`), errores: filas.filter((x) => x.error).map((x) => `${x.folio} (${x.error})`),
    };
    console.log(`[sin A-F] listo: ${JSON.stringify(resumen)}`);
    await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [`${CLAVE}_listo`, JSON.stringify({ ...resumen, fecha: new Date().toISOString() })]);
  }
}

/** Para ver el avance sin bitácora: lo que ya se hizo, por negocio. */
export async function avanceSinAF() {
  if (!pdb.activo()) return { activo: false };
  const filas = (await pdb.q(`SELECT clave, valor FROM prospeccion.config WHERE clave LIKE $1 ORDER BY clave`, [`${CLAVE}_%`])).rows;
  return filas.map((x) => ({ clave: x.clave, valor: typeof x.valor === 'string' ? (() => { try { return JSON.parse(x.valor); } catch { return x.valor; } })() : x.valor }));
}
