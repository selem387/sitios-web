// 30-dic-2026, Sebastián: en Tacuara Arte Urbano "no tomo un simple cambio de letra y dio un falso positivo" y "no pudo
// montar el sitio en su dominio". Deja en el registro, una sola vez, cómo está esa página: la conversación, los cambios
// pedidos, la letra guardada y dónde está tacuara.space. Solo lee: no manda nada ni toca el DNS.
import * as db from '../entrevista/db.js';

const SLUG = 'tacuara-arte-urbano', DOMINIO = 'tacuara.space';
// Las ligas que abren el panel o cobran no van al registro.
const corto = (x, n = 600) => String(x ?? '').replace(/\n/g, ' / ').replace(/\/(llave|pg|reanudar|entrar)\/[^\s"]+/g, '/$1/…').slice(0, n);
const hora = (t) => (t ? new Date(t).toISOString() : '-');
const filas = async (s, v) => (await db.q(s, v).catch((err) => ({ rows: [{ error_consulta: err.message }] }))).rows;

export async function diagnosticoTacuara({ dominio = {}, L = (x) => console.log(`[tacuara] ${x}`) } = {}) {
  const sv = (await db.q(`SELECT * FROM sitios_vivos WHERE slug=$1`, [SLUG])).rows[0];
  if (!sv) { L('sin sitio'); return null; }
  const e = await db.obtener(sv.entrevista_id);
  const c = sv.contenido || {}, t = e.brief?.tecnico || {}, p = e.brief?.marca?.propuestas || {};
  L(`sitio ${sv.id} v${sv.version} estado ${sv.estado} dominio ${sv.dominio || '-'} url ${sv.url_publica || '-'} acceso_entregado ${hora(sv.acceso_entregado)} actualizado ${hora(sv.actualizado)}`);
  L(`entrevista ${e.id} canal ${e.canal} estado ${e.estado} bloque ${e.bloque_actual} callback ${e.callback_url ? 'sí' : 'no'}`);
  L(`fuentes ${JSON.stringify(c.diseno?.fuentes || null)} diseno_final ${JSON.stringify(c.diseno_final || null)} claves ${Object.keys(c).join(',')}`);
  L(`propuestas ${JSON.stringify({ elegido: p.elegido, estado: p.estado, reseleccion: p.reseleccion || e.brief?.marca?.reseleccion || null }).slice(0, 1500)}`);
  L(`tipografia ${JSON.stringify(e.brief?.marca?.tipografia || null).slice(0, 1500)}`);
  L(`tecnico ${JSON.stringify(t).slice(0, 1200)} pago ${JSON.stringify(e.brief?.pago_pagina || null).slice(0, 300)} administracion ${e.brief?.administracion?.estado || '-'}`);
  for (const x of (await filas(`SELECT rol, tipo, creado, coalesce(transcripcion, contenido) AS t FROM mensajes WHERE entrevista_id=$1 ORDER BY id DESC LIMIT 70`, [e.id])).reverse()) L(`msg ${hora(x.creado)} ${x.rol}/${x.tipo} | ${corto(x.t || x.error_consulta)}`);
  for (const x of (await filas(`SELECT * FROM cambios_sitio WHERE entrevista_id=$1 ORDER BY id DESC LIMIT 14`, [e.id])).reverse()) {
    L(`cambio ${x.id} ${x.estado} creado ${hora(x.creado)} fin ${hora(x.actualizado)} pedidos ${corto(JSON.stringify(x.pedidos), 700)}`);
    L(`cambio ${x.id} plan ${corto(JSON.stringify(x.plan), 1500)}`);
    L(`cambio ${x.id} resultado ${corto(JSON.stringify(x.resultado), 1200)} fuentes_antes ${JSON.stringify(x.respaldo?.vivo?.diseno?.fuentes || null)}`);
  }
  for (const x of (await filas(`SELECT tipo, creado, left(datos::text, 400) AS d FROM eventos WHERE entrevista_id=$1 ORDER BY id DESC LIMIT 60`, [e.id])).reverse()) L(`evento ${hora(x.creado)} ${x.tipo} ${corto(x.d, 400)}`);
  for (const x of (await filas(`SELECT id, creado, entregado, evento, left(texto, 200) AS t FROM avisos WHERE entrevista_id=$1 ORDER BY id DESC LIMIT 12`, [e.id])).reverse()) L(`aviso ${x.id} ${hora(x.creado)} ${x.entregado ? 'entregado' : 'SIN ENTREGAR'} ${x.evento} | ${corto(x.t, 200)}`);
  for (const x of await filas(`SELECT clave, tipo, usar, orden, nota, descripcion_ia, url FROM assets WHERE entrevista_id=$1 AND mime LIKE 'image/%' ORDER BY id`, [e.id])) L(`foto ${x.clave} ${x.tipo} usar=${x.usar} orden=${x.orden ?? '-'} nota "${corto(x.nota, 160)}" ia "${corto(x.descripcion_ia, 260)}" ${String(x.url).split('/').pop()}`);
  for (const [k, v] of Object.entries(c)) if (/foto|galer|extra|bloque|espacio|portaf|proyecto/i.test(k)) L(`contenido.${k} ${corto(JSON.stringify(v), 6000)}`);
  // Dominio: solo preguntas (RDAP, DNS público y la cuenta de GoDaddy).
  const R = dominio.registrador || await import('../dominio/registrador.js');
  const G = dominio.godaddy || await import('../dominio/godaddy.js');
  const D = dominio.dns || await import('../generador/dns_godaddy.js');
  const paso = async (n, f) => { try { L(`dominio ${n} ${JSON.stringify(await f()).slice(0, 1500)}`); } catch (err) { L(`dominio ${n} error ${corto(err.message, 300)}`); } };
  await paso('investigar', () => R.investigar(DOMINIO));
  await paso('apuntado', () => R.revisarApuntado(DOMINIO));
  await paso('en_cuenta', async () => { const d = await G.dominioEnCuenta(DOMINIO); return d ? { en_cuenta: true, estado: d.status, vence: d.expiresAt || d.expires || null } : { en_cuenta: false }; });
  await paso('registros', async () => (await D.registros(DOMINIO)).map((x) => `${x.type} ${x.name} ${x.data}`));
  return true;
}

export async function diagnosticoTacuaraUnaVez(o) {
  const { unaVez } = await import('./fotos_platillos.js');
  return unaVez('diag_tacuara_letra_dominio_v1', () => diagnosticoTacuara(o));
}
