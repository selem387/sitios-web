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
.tc-espacios{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr));gap:clamp(24px,2.6vw,40px);margin-top:clamp(32px,4vw,64px)}
.tc-espacios figure{margin:0;position:static;opacity:1}
.tc-espacios img{display:block;width:100%;height:auto;border-radius:8px}
.tc-espacios figcaption{margin-top:12px;font-family:'Familjen Grotesk',system-ui,sans-serif;font-weight:500;font-size:18px;line-height:1.3;color:var(--ink);text-align:left}`;

const archivo = (u) => String(u || '').split('?')[0].split('/').pop();

/** Contenido nuevo a partir del que tiene hoy: solo cambia el menú, Espacios y los nombres de esas fotos. */
export function conArreglo(contenido) {
  const c = structuredClone(contenido || {});
  const d = c.diseno ||= {};
  const extra = (d.estructura?.extras || []).find((x) => /espacios/i.test(x.id));
  if (!extra) throw new Error('la página no tiene la sección Espacios');
  extra.html = limpiarHtml(`<h2 class="sv-t2 sv-centro sv-partir">Espacios</h2><div class="tc-espacios">${ESPACIOS.map(([f, t]) => `<figure><img class="rep-ok" src="${BASE}${f}" alt="${t}" loading="lazy" decoding="async" width="1600" height="900"><figcaption>${t}</figcaption></figure>`).join('')}</div>`);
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

export async function arreglarPagina() {
  const sv = (await db.q(`SELECT id, version, contenido FROM sitios_vivos WHERE slug=$1`, [SLUG])).rows[0];
  if (!sv) { L('sin sitio'); return null; }
  const antes = JSON.stringify(sv.contenido);
  L(`css antes ${String(sv.contenido?.diseno?.css || '').replace(/\n/g, ' ').slice(0, 6000)}`);
  L(`ediciones ${JSON.stringify(sv.contenido?.diseno?.ediciones || []).slice(0, 2000)}`);
  // Si algo cambió la página mientras tanto (version distinta), no se guarda encima.
  const r = await db.q(`UPDATE sitios_vivos SET contenido=$2::jsonb, version=version+1, actualizado=now() WHERE id=$1 AND version=$3 RETURNING version`, [sv.id, JSON.stringify(conArreglo(sv.contenido)), sv.version]);
  if (!r.rows[0]) throw new Error('la página cambió mientras se arreglaba');
  invalidar(sv.id);
  await db.q(`INSERT INTO eventos (entrevista_id, tipo, datos) SELECT entrevista_id, 'arreglo_tacuara', $2::jsonb FROM sitios_vivos WHERE id=$1`, [sv.id, JSON.stringify({ contenido_antes: JSON.parse(antes) })]);
  L(`página arreglada: versión ${r.rows[0].version}`);
  return true;
}

/** Abre el sitio en tacuara.space (está en nuestra cuenta de GoDaddy y no enseña nada). No le avisa al cliente. */
export async function ponerDominio({ deps = null, espera = 20000, vueltas = 180 } = {}) {
  const C = deps || await import('../dominio/conexion.js');
  const sv = (await db.q(`SELECT id, entrevista_id, dominio FROM sitios_vivos WHERE slug=$1`, [SLUG])).rows[0];
  if (!sv) { L('sin sitio'); return null; }
  const otro = (await db.q(`SELECT id FROM sitios_vivos WHERE dominio=$1 AND id<>$2`, [DOMINIO, sv.id])).rows[0];
  if (otro) { L(`${DOMINIO} ya es de otro sitio (${otro.id}): no se toca`); return null; }
  // La liga del panel no se le manda sola al cliente cuando el dominio responda (entrega.js respeta la pausa).
  await db.q(`UPDATE entrevistas SET brief=jsonb_set(brief,'{administracion}',COALESCE(brief->'administracion','{}'::jsonb)||'{"en_pausa":true}'::jsonb) WHERE id=$1`, [sv.entrevista_id]);
  let t = await C.estadoConexion(DOMINIO);
  if (!['pendiente', 'en_curso', 'listo'].includes(t?.estado)) { await C.conectar({ dominio: DOMINIO, sesionId: sv.entrevista_id }); L('dominio: conexión pedida'); }
  let visto = '';
  for (let i = 0; i < vueltas; i++) {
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

export async function tacuaraUnaVez(o) {
  const { unaVez } = await import('./fotos_platillos.js');
  await unaVez('tacuara_menu_espacios_v1', arreglarPagina).catch((err) => console.error('[tacuara] página', err.message));
  await unaVez('tacuara_dominio_v1', () => ponerDominio(o)).catch((err) => console.error('[tacuara] dominio', err.message));
}
