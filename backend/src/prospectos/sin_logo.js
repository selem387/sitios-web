// Quitar el logo de las propuestas de un negocio y una foto que no es suya (23-dic-2026, Sebastián sobre Crush, 74gn7a:
// "Sí" a poner "Crush" escrito en letras en lugar del logo, que era un recorte borroso de la foto de su letrero, y a
// quitar de las galerías la foto del local "Canul Jr. Alta Costura"). No se borra nada: el asset del logo queda con la
// nota "no usar como logo" (materiales.js lo salta) y sin el recorte; la foto queda con usar=false. Luego se rehacen
// sus opciones en la misma liga. No le escribe a nadie. Una sola vez por clave.
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';
import { NO_LOGO } from '../generador/materiales.js';

const esLogo = (a) => a.tipo === 'logo' || a.analisis?.tipo === 'logo';
const texto = (a) => [a.analisis?.descripcion, a.descripcion_ia, a.nota].filter(Boolean).join(' · ');

/** → { logos: [fotos con un logo dentro], archivos: [archivos que son logo], fotos: [ids de fotos cuyo texto cumple `fotoFuera`] } */
export function elegir(assets = [], fotoFuera = null) {
  // El logo que puso la operadora nunca se toca.
  const vivos = assets.filter((a) => a.usar !== false && a.origen !== 'operadora');
  return {
    // Logo dentro de una foto: la foto se queda, sin el recorte. Archivo que ES un logo: se deja de usar.
    logos: vivos.filter((a) => a.analisis?.logo && !esLogo(a)).map((a) => a.id),
    archivos: vivos.filter(esLogo).map((a) => a.id),
    fotos: fotoFuera ? vivos.filter((a) => !esLogo(a) && fotoFuera.test(texto(a))).map((a) => a.id) : [],
  };
}

export async function sinLogoUnaVez({ clave, folio, fotoFuera = null, rehacerClave, soloVisibles = false, conMaterialRevisado = false }) {
  if (!pdb.activo()) return;
  const hecho = (await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length > 0;
  const L = (t) => console.log(`[sin-logo] ${folio} ${t}`);
  const n = await pdb.porFolio(folio);
  if (!n?.entrevista_id) { L('sin entrevista'); return; }
  // Si un despliegue cortó el trabajo, los cambios ya están: solo siguen las letras que faltan (cada una tiene su clave).
  if (!hecho) await quitar(n, { clave, fotoFuera, L });
  const { visibles } = soloVisibles ? await import('./rutas.js') : {};
  const letras = [...new Set((soloVisibles ? visibles(n) : (n.opciones || [])).map((o) => o.letra).filter(Boolean))];
  // Con material revisado (corregir_17.js): deja fuera las fotos que no son del negocio, como en la corrección anterior.
  // Sin esto, rehacer trae de vuelta fotos y logos que ya se habían quitado (23-dic-2026, Burger's 66).
  if (conMaterialRevisado) {
    const { corregir17UnaVez } = await import('./corregir_17.js');
    const vis = (await import('./rutas.js')).visibles(n).filter((o) => letras.includes(o.letra));
    await corregir17UnaVez({ clave: rehacerClave, lista: vis.map((o) => ({ folio, numero: o.i, letra: o.letra })) });
    return;
  }
  const m = await import('./rehacer_aprobadas.js');
  for (const letra of letras) await m.rehacerMontejoAJUnaVez({ clave: `${rehacerClave}_${letra.toLowerCase()}`, folio, letra, mantener: true });
}

async function quitar(n, { clave, fotoFuera, L }) {
  const assets = await edb.assetsDe(n.entrevista_id);
  for (const a of assets) L(`asset ${a.id} ${a.clave} tipo=${a.tipo} usar=${a.usar} logo=${a.analisis?.logo ? 1 : 0} · ${texto(a).slice(0, 120)}`);
  L(`logo_url en el brief: ${n.brief?.logo_url || '-'}`);
  const e = elegir(assets, fotoFuera);
  if (e.logos.length) {
    await edb.q(`UPDATE assets SET nota = CONCAT_WS(' · ', NULLIF(nota, ''), $2::text), analisis = analisis - 'logo' - 'logo_caja' WHERE entrevista_id = $1 AND id = ANY($3::int[])`, [n.entrevista_id, NO_LOGO, e.logos]);
  }
  const fuera = [...e.archivos, ...e.fotos];
  if (fuera.length) await edb.q(`UPDATE assets SET usar = false WHERE entrevista_id = $1 AND id = ANY($2::int[])`, [n.entrevista_id, fuera]);
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor`, [clave, JSON.stringify(e)]);
  L(`sin logo: fotos ${e.logos.join(',') || '-'}, archivos ${e.archivos.join(',') || '-'}; fotos fuera: ${e.fotos.join(',') || 'ninguna'}`);
}

/**
 * Nombre corto de su marca en la página (23-dic-2026, Crush: "Crush" en letras; con el nombre registrado completo el sello
 * partía "Restauran-te" y "Mérida" salía dos veces). Se guarda en el brief como negocio.nombre_marca; el nombre
 * registrado del negocio no cambia. Luego se rehacen sus opciones en la misma liga.
 */
export async function nombreMarcaUnaVez({ clave, folio, marca, rehacerClave }) {
  if (!pdb.activo()) return;
  const L = (t) => console.log(`[nombre-marca] ${folio} ${t}`);
  const n = await pdb.porFolio(folio);
  if (!n?.entrevista_id) { L('sin entrevista'); return; }
  if (!(await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) {
    const e = await edb.obtener(n.entrevista_id);
    await edb.guardar(n.entrevista_id, { brief: { ...e.brief, negocio: { ...(e.brief?.negocio || {}), nombre_marca: marca } } });
    await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, JSON.stringify({ marca, registrado: e.brief?.negocio?.nombre })]);
    L(`en la página: "${marca}" (registrado: "${e.brief?.negocio?.nombre}")`);
  }
  const letras = [...new Set((n.opciones || []).map((o) => o.letra).filter(Boolean))];
  const m = await import('./rehacer_aprobadas.js');
  for (const letra of letras) await m.rehacerMontejoAJUnaVez({ clave: `${rehacerClave}_${letra.toLowerCase()}`, folio, letra, mantener: true });
  L('terminado');
}
