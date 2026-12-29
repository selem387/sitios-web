// Publicaciones programadas de un cliente fijo (29-dic-2026). Sebastián contestó "Si" y "Si programalas" a "¿Las programo en cuanto Claret conecte, revisando cada hora?".
// El programa (días, horas, cuentas y textos aprobados por el cliente) vive en su servicio de aprobación, que solo enseña lo que ya llegó a su hora.
// Aquí cada minuto se lee, y lo que toca se le pide al publicador, solo en las cuentas que el programa nombra por su número. Se detiene desde
// el programa ("activo": false) o si el cliente pide un cambio en su liga. No toca a los demás clientes ni al publicador.
import * as pdb from '../prospectos/db.js';
import { config } from '../config.js';

const SERVICIO = 'https://cherangueran-aprobacion.x6jqxs.easypanel.host';
export const PROGRAMAS = [{ clave: 'cherangueran', empresa: '618f3933-5007-4e99-97b0-2695f17de4a0', url: `${SERVICIO}/programa/cherangueran`, medios: `${SERVICIO}/programa/m/` }];
const REDES = ['facebook', 'instagram', 'youtube'];

async function publicador(ruta, cuerpo) {
  const clave = process.env.PUBLICADOR_SERVICIO_CLAVE || '';
  if (!clave) throw new Error('falta PUBLICADOR_SERVICIO_CLAVE');
  const r = await fetch(`${config.publicadorUrl}${ruta}`, { method: 'POST', headers: { 'x-servicio': clave, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(120000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`publicador ${r.status}: ${String(j.error || '').slice(0, 200)}`);
  return j;
}
async function programaDe(c) {
  const r = await fetch(c.url, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`programa ${r.status}`);
  return r.json();
}
/**
 * Se aparta antes de pedirla: dos copias del servidor a la vez (durante un despliegue) no la piden dos veces. → 'nueva' (hay que pedirla),
 * 'espera' (otra copia la está pidiendo, o falló hace menos de 10 minutos) o el número de la cuenta con la que ya se pidió.
 */
export async function apartar(k) {
  const mia = (await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,'pendiente') ON CONFLICT (clave) DO UPDATE SET actualizado=now()
    WHERE prospeccion.config.valor='pendiente' AND prospeccion.config.actualizado < now() - interval '10 minutes' RETURNING clave`, [k])).rows.length > 0;
  if (mia) return 'nueva';
  const v = (await pdb.q(`SELECT valor FROM prospeccion.config WHERE clave=$1`, [k])).rows[0]?.valor || 'pendiente';
  return v === 'pendiente' ? 'espera' : v;
}
export const cerrar = (k, conexion) => pdb.q(`UPDATE prospeccion.config SET valor=$2, actualizado=now() WHERE clave=$1`, [k, conexion]);

/** ¿Es una publicación bien hecha, de este programa, a su hora y con un archivo suyo? */
export function valida(c, prog, p, ahora) {
  return /^[a-z0-9-]{5,60}$/.test(prog.clave || '') && p.solicitud_id === `${prog.clave}:${String(p.dia).padStart(2, '0')}` && typeof p.texto === 'string' && p.texto.trim().length > 0
    && Date.parse(p.sale) <= +ahora && +ahora < Date.parse(p.hasta) && Date.parse(p.hasta) - Date.parse(p.sale) <= 6 * 3600e3
    && ['video', 'imagen'].includes(p.medio?.tipo) && String(p.medio?.url).startsWith(c.medios) && (p.medio.tipo === 'video' ? /^[0-9a-f]{64}\.mp4$/ : /^[0-9a-f]{64}\.jpg$/).test(p.medio.url.slice(c.medios.length));
}

/** Cómo está cada red del programa: conectada, apagada (entró sin encenderse), por comprobar (es otra cuenta, o el programa aún no dice cuál) o sin conectar. */
export function redesDe(prog, conexiones) {
  return Object.fromEntries(REDES.map((red) => {
    const suyas = conexiones.filter((x) => x.red === red), id = prog.cuentas?.[red] || null, x = id && suyas.find((y) => String(y.externo_id) === String(id));
    return [red, x ? (x.estado === 'activa' ? 'conectada' : `conectada pero ${x.estado}`) : suyas.length ? `por comprobar: ${suyas.map((y) => `${y.usuario || y.nombre} (${y.externo_id}, ${y.estado})`).join(', ')}` : 'sin conectar'];
  }));
}

const memoria = new Map(); // por programa: { cx, cxEn, dicho, dichoEn, finales, noSalen }
export const olvidar = () => memoria.clear();
export async function pasada(c, { ahora = new Date(), pedir = publicador, leer = programaDe, toma = apartar, cierra = cerrar, log = console.log } = {}) {
  const m = memoria.get(c.clave) || memoria.set(c.clave, { cxEn: 0, dichoEn: 0, finales: new Set(), noSalen: new Set() }).get(c.clave);
  const di = (t) => log(`[programa ${c.clave}] ${t}`), t = +ahora;
  const prog = await leer(c), tocan = prog.activo === true ? (prog.publicaciones || []) : [];
  if (tocan.length || t - m.cxEn >= 5 * 60e3) {
    m.cx = (await pedir('/v1/servicio/conexiones/listar', { cliente_id: c.empresa })).conexiones || []; m.cxEn = t;
    const estan = m.cx.filter((x) => ['facebook', 'instagram'].includes(x.red) && prog.cuentas?.[x.red] && String(x.externo_id) === String(prog.cuentas[x.red]));
    if (prog.activo === true && prog.activar === true && estan.some((x) => x.estado === 'inactiva')) {
      await pedir('/v1/servicio/conexiones/activar', { cliente_id: c.empresa, conexion_ids: estan.map((x) => x.id) }); di('cuentas encendidas');
      m.cx = (await pedir('/v1/servicio/conexiones/listar', { cliente_id: c.empresa })).conexiones || [];
    }
    const dicho = JSON.stringify({ redes: redesDe(prog, m.cx), activo: prog.activo });
    if (dicho !== m.dicho || t - m.dichoEn >= 55 * 60e3) { di(`redes ${dicho}`); m.dicho = dicho; m.dichoEn = t; }
  }
  for (const x of prog.no_salen || []) { const k = `${x.dia}:${x.motivo}`; if (!m.noSalen.has(k)) { m.noSalen.add(k); di(`ALERTA día ${x.dia}: no sale, ${x.motivo}`); } }
  const pedidas = [];
  for (const p of tocan) {
    if (!valida(c, prog, p, ahora)) { if (!m.noSalen.has(`${p.dia}:mal`)) { m.noSalen.add(`${p.dia}:mal`); di(`ALERTA día ${p.dia}: no sale, no pasó la revisión`); } continue; }
    for (const red of REDES.filter((r) => (p.redes || []).includes(r))) {
      const id = prog.cuentas?.[red], x = id && m.cx.find((y) => y.red === red && String(y.externo_id) === String(id) && y.estado === 'activa'), k = `programa_${p.solicitud_id}:${red}`;
      if (m.finales.has(k)) continue;
      if (!x) { // se dice al llegar su hora y otra vez, si no se arregló, cuando ya casi se pierde
        const casi = Date.parse(p.hasta) - t <= 10 * 60e3, a = `${k}:${casi}`;
        if (id && !m.noSalen.has(a)) { m.noSalen.add(a); di(`ALERTA día ${p.dia} ${red}: ${casi ? 'SE PIERDE' : 'no ha salido'}, ${redesDe(prog, m.cx)[red]}`); }
        continue;
      }
      const cuerpo = { cliente_id: c.empresa, conexion_ids: [x.id], texto: p.texto, medios: [p.medio], directa: true, origen: 'programa', solicitud_id: p.solicitud_id };
      try {
        const turno = await toma(k), nueva = turno === 'nueva';
        // Ya pedida con esta misma cuenta: el publicador devuelve la misma, con su estado y su enlace, para dejar en el registro cómo terminó.
        // Si la cuenta se volvió a conectar con otro número, no se vuelve a pedir: podría salir dos veces.
        if (!nueva && turno !== x.id) continue;
        const { publicaciones: [r] = [] } = await pedir('/v1/servicio/publicaciones', { ...cuerpo, guardar_medios: nueva });
        if (nueva) { await cierra(k, x.id); pedidas.push(k); di(`día ${p.dia} ${red}: pedida`); }
        if (['publicada', 'error', 'rechazada', 'cancelada'].includes(r?.estado)) { m.finales.add(k); di(`${r.estado === 'publicada' ? '' : 'ALERTA '}día ${p.dia} ${red}: ${r.estado}${r.permalink ? ` ${r.permalink}` : ''}${r.error ? ` ${String(r.error).slice(0, 200)}` : ''}`); }
      } catch (e) { di(`ALERTA día ${p.dia} ${red}: falló, ${e.message}`); }
    }
  }
  return pedidas;
}

let andando = false;
export function iniciar() {
  if (!pdb.activo()) return;
  const vuelta = async () => {
    if (andando) return; andando = true;
    try { for (const c of PROGRAMAS) await pasada(c).catch((e) => console.error(`[programa ${c.clave}]`, e.message)); } finally { andando = false; }
  };
  setTimeout(vuelta, 45000).unref?.(); setInterval(vuelta, 60000).unref?.();
}
