// 30-dic-2026, Sebastián: Tacuara Arte Urbano. Se hace una sola vez, sin mandarle nada al cliente:
//  - el menú toma la letra moderna de la opción B que eligió (pidió cambiar la del navbar y nunca se aplicó ahí);
//  - "Espacios" enseña sus 18 fotos con el texto "ZONA …" que trae escrito cada una como título, descripción y nombre
//    (estaban invisibles en computadora, una repetida y una faltaba, y los títulos eran inventados);
//  - su sitio se abre en tacuara.space.
import * as db from '../entrevista/db.js';
import { limpiarHtml } from './estructura.js';
import { invalidar } from './sitios.js';

export const SLUG = 'tacuara-arte-urbano', DOMINIO = 'tacuara.space';
const BASE = 'https://sitios-web-api.x6jqxs.easypanel.host/chat/archivos/';
const L = (x) => console.log(`[tacuara] ${x}`);

// Leído foto por foto (30-dic-2026), en el orden en que las mandó. La de "Constituyentes esq. Alumnos" solo dice MURO D:
// lleva la zona de la ficha que tiene la misma dirección y el mismo muro.
export const ESPACIOS = [
  ['U7-lgyqDIg0zsSm-.png', 'ZONA JUÁREZ MURO D'],
  ['4Wu09Ia3CA5ZrfbW.png', 'ZONA JUÁREZ MURO A-B'],
  ['PwwtrjvD5G-vOztG.png', 'ZONA JUÁREZ MURO D'],
  ['JR-SwX5Amnc-0XkO.png', 'ZONA JUÁREZ MURO B'],
  ['s2xKAKcrFFgKHvV4.png', 'ZONA JUÁREZ MURO A'],
  ['vLIUxqDUK5thY5Gk.png', 'ZONA JUÁREZ MURO A'],
  ['fhsOn-OgB-2f-HwZ.png', 'ZONA ROMA MURO B'],
  ['9YTd4ME5Y7WVCqUu.png', 'ZONA ROMA MURO A'],
  ['rhOLUptt3iXbDhlP.png', 'ZONA ROMA MURO B'],
  ['Sa2bOwrwf7lzXZWb.png', 'ZONA 1 CONDESA MURO E'],
  ['jwZ7bqOleumsPFbg.png', 'ZONA ROMA MURO A'],
  ['FiqiRLJENAzTFozE.png', 'ZONA 1 CONDESA MURO D'],
  ['Uy31zw7mvwIBrjzW.png', 'ZONA 1 CONDESA MURO D'],
  ['rM7QO5pgzIc8ux05.png', 'ZONA 1 CONDESA MUROS B y C'],
  ['sceoK-bjS-TJIIDw.png', 'ZONA CONDESA MURO B'],
  ['mgWa08e-O0cBwcOt.png', 'ZONA 1 CONDESA MURO C'],
  ['g4-Lhq8XPYfkojwN.png', 'ZONA CONDESA MURO A'],
  ['USbte23FOKuWjWSK.png', 'ZONA CONDESA MURO A'],
];
const REPETIDA = '0-OcwGx-Yp-01Ec3.png'; // la misma del MURO C, estaba dos veces

export const CSS = `
/* Tacuara 30-dic-2026: letra del menú y fotos de Espacios */
.sv-ligas a,.sv-abre,.sv-cierra,.sv-menu nav a{font-family:'Familjen Grotesk',system-ui,sans-serif}
#extra-espacios .tc-espacios{padding-inline:var(--pad);display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr));gap:clamp(24px,2.6vw,40px);margin-top:clamp(32px,4vw,64px)}
#extra-espacios .tc-espacios figure{margin:0;position:static;opacity:1}
#extra-espacios .tc-espacios img{display:block;width:100%;height:auto;border-radius:8px}
#extra-espacios .tc-espacios figcaption{margin-top:12px;font-family:'Familjen Grotesk',system-ui,sans-serif;font-weight:500;font-size:18px;line-height:1.3;color:var(--ink);text-align:left}`;

const archivo = (u) => String(u || '').split('?')[0].split('/').pop();

/** Contenido nuevo a partir del que tiene hoy: solo cambia el menú, Espacios y los nombres de esas fotos. */
export function conArreglo(contenido) {
  const c = structuredClone(contenido || {});
  const d = c.diseno ||= {};
  const extra = (d.estructura?.extras || []).find((x) => /espacios/i.test(x.id));
  if (!extra) throw new Error('la página no tiene la sección Espacios');
  extra.html = limpiarHtml(`<h2 class="sv-t2 sv-centro sv-partir">Espacios</h2><div class="tc-espacios">${ESPACIOS.map(([f, t]) => `<figure><img class="rep-ok" src="${BASE}${f}" alt="${t}" loading="lazy" decoding="async" width="1600" height="900"><figcaption>${t}</figcaption></figure>`).join('')}</div>`);
  if (d.estructura.reemplazos) delete d.estructura.reemplazos[extra.id];
  if (!String(d.css || '').includes('.tc-espacios')) d.css = `${d.css || ''}${CSS}`;
  const suyas = new Set([...ESPACIOS.map(([f]) => f), REPETIDA]);
  c.pies = { ...(c.pies || {}), items: (c.pies?.items || []).filter((x) => !suyas.has(archivo(x.imagen))) };
  c.fotos_info = { ...(c.fotos_info || {}), items: [
    ...(c.fotos_info?.items || []).filter((x) => !suyas.has(archivo(x.url))),
    ...ESPACIOS.map(([f, t]) => ({ url: `${BASE}${f}`, nombre: t, oculta: false })),
    { url: `${BASE}${REPETIDA}`, nombre: 'ZONA 1 CONDESA MURO C', oculta: false },
  ] };
  return c;
}

export async function arreglarPagina({ espera = 15000, vueltas = 40 } = {}) {
  const sv = (await db.q(`SELECT id, entrevista_id FROM sitios_vivos WHERE slug=$1`, [SLUG])).rows[0];
  if (!sv) { L('sin sitio'); return null; }
  // Si hay un cambio suyo trabajándose, primero termina ese: guarda la página como la leyó al empezar y taparía esto.
  const ocupado = async () => (await db.q(`SELECT 1 FROM cambios_sitio WHERE entrevista_id=$1 AND estado IN ('pendiente','aplicando') AND creado > now() - interval '2 hours'`, [sv.entrevista_id])).rows.length > 0;
  for (let i = 0; await ocupado(); i++) { if (i >= vueltas) throw new Error('hay un cambio del cliente en curso'); await new Promise((r) => setTimeout(r, espera)); }
  const cli = await db.conexion();
  try {
    await cli.query('BEGIN');
    const { contenido, version } = (await cli.query(`SELECT contenido, version FROM sitios_vivos WHERE id=$1 FOR UPDATE`, [sv.id])).rows[0];
    if (String(contenido?.diseno?.css || '').includes('.tc-espacios')) { await cli.query('ROLLBACK'); L('la página ya estaba arreglada'); return true; }
    L(`css antes ${String(contenido?.diseno?.css || '').replace(/\n/g, ' ').slice(0, 6000)}`);
    L(`ediciones ${JSON.stringify(contenido?.diseno?.ediciones || []).slice(0, 2000)}`);
    const nuevo = conArreglo(contenido);
    await cli.query(`UPDATE sitios_vivos SET contenido=$2::jsonb, version=version+1, actualizado=now() WHERE id=$1`, [sv.id, JSON.stringify(nuevo)]);
    // La descripción con la que se ven en su panel empieza con el mismo texto.
    for (const [f, t] of ESPACIOS) await cli.query(`UPDATE assets SET descripcion_ia=$3 || '. ' || COALESCE(descripcion_ia,'') WHERE entrevista_id=$1 AND url LIKE '%/' || $2 AND COALESCE(descripcion_ia,'') NOT LIKE $3 || '%'`, [sv.entrevista_id, f, t]);
    // Queda como un cambio más: "deshaz" quita este y no uno anterior.
    const respaldo = { vivo: { diseno: contenido?.diseno ?? null, secciones: { pies: contenido?.pies ?? null, fotos_info: contenido?.fotos_info ?? null } } };
    await cli.query(`INSERT INTO cambios_sitio (entrevista_id, sitio_id, estado, pedidos, plan, resultado, respaldo) VALUES ($1,NULL,'aplicado',$2::jsonb,$3::jsonb,'{}'::jsonb,$4::jsonb)`, [sv.entrevista_id,
      JSON.stringify([{ texto: '(equipo) letra moderna en el menú y las 18 fotos de Espacios con el texto "ZONA …" de cada una', t: new Date().toISOString(), media: [] }]),
      JSON.stringify({ accion: 'editar', resumen_cliente: 'El menú usa Familjen Grotesk y Espacios enseña las 18 fotos con el texto ZONA de cada una.' }), JSON.stringify(respaldo)]);
    // La pregunta abierta por el cambio de letra ya no aplica: si queda, se pega a lo siguiente que pida.
    await cli.query(`UPDATE cambios_sitio SET estado='contestada', actualizado=now() WHERE entrevista_id=$1 AND estado='preguntar'`, [sv.entrevista_id]);
    await cli.query('COMMIT');
    invalidar(sv.id);
    L(`página arreglada: versión ${version + 1}`);
    return true;
  } catch (err) { await cli.query('ROLLBACK').catch(() => {}); throw err; } finally { cli.release(); }
}

/** Abre el sitio en tacuara.space (está en nuestra cuenta de GoDaddy y no enseña nada). No le avisa al cliente. */
export async function ponerDominio({ deps = null, espera = 20000, vueltas = 300 } = {}) {
  const C = deps || await import('../dominio/conexion.js');
  const sv = (await db.q(`SELECT id, entrevista_id, dominio FROM sitios_vivos WHERE slug=$1`, [SLUG])).rows[0];
  if (!sv) { L('sin sitio'); return null; }
  const otro = (await db.q(`SELECT id FROM sitios_vivos WHERE dominio=$1 AND id<>$2`, [DOMINIO, sv.id])).rows[0];
  if (otro) { L(`${DOMINIO} ya es de otro sitio (${otro.id}): no se toca`); return null; }
  // Nada de esto se le avisa solo al cliente (avisos.js y entrega.js respetan esta marca, que vive fuera del brief).
  const callar = () => db.q(`UPDATE entrevistas SET metadata=COALESCE(metadata,'{}'::jsonb)||'{"dominio_sin_avisos":true}'::jsonb WHERE id=$1 AND NOT COALESCE(metadata,'{}'::jsonb) ? 'dominio_sin_avisos'`, [sv.entrevista_id]);
  await callar();
  let t = await C.estadoConexion(DOMINIO);
  if (!['pendiente', 'en_curso'].includes(t?.estado) && !(t?.estado === 'listo' && sv.dominio === DOMINIO)) { await C.conectar({ dominio: DOMINIO, sesionId: sv.entrevista_id }); L('dominio: conexión pedida'); }
  let visto = '';
  for (let i = 0; i < vueltas; i++) {
    await callar(); // un mensaje suyo a medio atender guarda la metadata que leyó antes
    t = await C.estadoConexion(DOMINIO).catch(() => t);
    const pasos = (t?.pasos || []).map((p) => p.paso).join(',');
    if (`${t?.estado}${pasos}` !== visto) { visto = `${t?.estado}${pasos}`; L(`dominio ${t?.estado} · ${pasos}`); }
    if (t?.estado === 'listo') {
      const f = { dominio: DOMINIO, modo: 'propio', estado: 'lista', url: `https://${DOMINIO}/`, desde: new Date().toISOString() };
      await db.q(`UPDATE entrevistas SET brief=jsonb_set(brief,'{tecnico}',COALESCE(brief->'tecnico','{}'::jsonb)||jsonb_build_object('dominio_flujo',$2::jsonb)) WHERE id=$1`, [sv.entrevista_id, JSON.stringify(f)]);
      return true;
    }
    if (t?.estado === 'error' || t?.estado === 'interrumpido') throw new Error(`dominio ${t.estado}: ${String(t.error || '').slice(0, 300)}`);
    await new Promise((r) => setTimeout(r, espera));
  }
  throw new Error('el dominio no terminó de conectarse');
}

/** Las fotos de Espacios son fichas con texto en las orillas: van completas, sin el acercamiento lento que las recorta en computadora. */
const QUIETAS = `\n#extra-espacios .tc-espacios img{animation:none!important;scale:none!important;translate:none!important}`;
export async function fichasCompletas({ slug = SLUG } = {}) {
  const r = await db.q(`UPDATE sitios_vivos SET contenido=jsonb_set(contenido,'{diseno,css}',to_jsonb((contenido#>>'{diseno,css}') || $2::text)), version=version+1, actualizado=now()
    WHERE slug=$1 AND contenido#>>'{diseno,css}' LIKE '%.tc-espacios%' AND contenido#>>'{diseno,css}' NOT LIKE '%.tc-espacios img{animation:none%' RETURNING version`, [slug, QUIETAS]);
  L(`fichas completas: ${r.rows[0] ? `versión ${r.rows[0].version}` : 'nada que cambiar'}`);
}

/** De dónde salió la cuenta de Instagram que enseña la página (solo lee; se ve en el registro). */
export async function origenInstagram() {
  const sv = (await db.q(`SELECT entrevista_id, contenido->'contacto' AS contacto FROM sitios_vivos WHERE slug=$1`, [SLUG])).rows[0];
  if (!sv) return L('instagram: sin sitio');
  const e = await db.obtener(sv.entrevista_id);
  L(`instagram brief ${JSON.stringify(e?.brief?.contacto?.redes || null).slice(0, 500)} · página ${JSON.stringify(sv.contacto?.redes || null).slice(0, 300)}`);
  const ms = (await db.q(`SELECT creado, rol, left(COALESCE(transcripcion, contenido, ''), 300) AS t FROM mensajes WHERE entrevista_id=$1 AND COALESCE(transcripcion, contenido, '') ~* '(instagram|laci|\\minsta\\M)' ORDER BY id LIMIT 12`, [sv.entrevista_id])).rows;
  for (const m of ms) L(`instagram ${new Date(m.creado).toISOString()} ${m.rol}: ${m.t.replace(/\s+/g, ' ')}`);
}

export async function tacuaraUnaVez(o) {
  const { unaVez } = await import('./fotos_platillos.js');
  await unaVez('tacuara_menu_espacios_v1', () => arreglarPagina(o)).catch((err) => console.error('[tacuara] página', err.message));
  await unaVez('tacuara_fichas_v1', () => fichasCompletas(o)).catch((err) => console.error('[tacuara] fichas', err.message));
  await unaVez('tacuara_instagram_v1', origenInstagram).catch((err) => console.error('[tacuara] instagram', err.message));
  await unaVez('tacuara_dominio_v1', () => ponerDominio(o)).catch((err) => console.error('[tacuara] dominio', err.message));
}
