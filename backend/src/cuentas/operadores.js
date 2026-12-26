// Pantalla Operadores de websites (websites.timewins.ai/operadores), solo para el operador general.
// La lista de operadores es una sola para todos los productos (vive en cuentas); aquí se decide qué páginas de
// websites le tocan a cada operador (tabla operador_paginas). Las que un operador crea ya son suyas (cuentas_paginas).
import * as db from '../entrevista/db.js';
import { HttpError } from '../util.js';
import { botonSalir } from './salir.js';
import { cuentasPrivadas } from './equipo_privado.js';
import { cuentaDe, pideCuenta, loginUrl, interno, migrarCuentas } from './index.js';

async function general(c) {
  const cuenta = await cuentaDe(c);
  if (!cuenta) throw new HttpError(401, 'Tu sesión venció. Vuelve a entrar.');
  if (cuenta.operador !== 'general') throw new HttpError(403, 'Solo el operador general administra los operadores.');
  return cuenta;
}

/**
 * Operadoras que Sebastián pidió dar de alta (cuentas: tabla operadores; operadora normal, nunca general). Solo agrega
 * a quien falte; no le manda nada a nadie: ella entra sola en cuentas.timewins.ai con ese correo (código o Google).
 * 22-dic-2026, por voz: "Sí, crear la cuenta con ese Gmail." → Blanca. 26-dic-2026: Giancarlo, con el correo que dio Sebastián
 * (equipo_privado.js, fuera del repositorio).
 */
export const ALTAS_OPERADORAS = ['blanca.banderasrogel95@gmail.com'];
export async function asegurarOperadoras({ lista = null, llamar = interno } = {}) {
  lista ||= [...ALTAS_OPERADORAS, ...Object.values(await cuentasPrivadas())];
  const hay = new Set((await llamar('/interno/operadores', { method: 'GET' })).map((o) => String(o.email || '').toLowerCase()));
  const agregadas = [];
  for (const email of lista.map((e) => e.trim().toLowerCase())) {
    if (hay.has(email)) continue;
    await llamar('/interno/operadores', { body: { email } });
    agregadas.push(email);
  }
  const despues = await llamar('/interno/operadores', { method: 'GET' });
  return { agregadas, operadoras: despues.map((o) => ({ email: o.email, general: Boolean(o.general), entro: Boolean(o.ultimo_acceso) })) };
}

export async function paginaOperadores(c) {
  const cuenta = await cuentaDe(c).catch(() => null);
  const host = String(c.req.header('x-forwarded-host') || c.req.header('host') || '').split(':')[0];
  if (!cuenta && pideCuenta(c)) return c.redirect(loginUrl(`https://${host}/operadores`), 302);
  if (cuenta?.operador !== 'general') return c.text('Solo el operador general puede ver esta pantalla.', 403);
  return c.html(PAGINA, 200, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
}

export function registerOperadoresRoutes(app, wrap) {
  app.get('/operadores', (c) => paginaOperadores(c));

  app.get('/chat/v1/operadores', wrap(async (c) => {
    await general(c); await migrarCuentas();
    const operadores = await interno('/interno/operadores', { method: 'GET' });
    const asig = (await db.q(`SELECT email, usuario_id FROM operador_paginas`)).rows;
    for (const o of operadores) o.paginas = asig.filter((a) => a.email === o.email).map((a) => a.usuario_id);
    const paginas = (await db.q(`SELECT DISTINCT ON (usuario_id) usuario_id, brief->'negocio'->>'nombre' AS nombre, canal, actualizado
      FROM entrevistas WHERE estado <> 'cancelada' ORDER BY usuario_id, creado DESC`)).rows
      .sort((a, b) => new Date(b.actualizado) - new Date(a.actualizado)).slice(0, 300)
      .map((p) => ({ id: p.usuario_id, nombre: p.nombre || 'Sin nombre todavía', canal: p.canal || 'web' }));
    return { operadores, paginas };
  }));
  app.post('/chat/v1/operadores', wrap(async (c) => { await general(c); return interno('/interno/operadores', { body: await c.req.json().catch(() => ({})) }); }));
  app.delete('/chat/v1/operadores/:email', wrap(async (c) => { await general(c); return interno(`/interno/operadores/${encodeURIComponent(c.req.param('email'))}`, { method: 'DELETE' }); }));
  app.put('/chat/v1/operadores/:email/paginas/:usuario_id', wrap(async (c) => {
    await general(c); await migrarCuentas();
    const u = c.req.param('usuario_id');
    if (!/^(web-[a-z0-9-]{8,60}|tg-\d{1,20})$/.test(u)) throw new HttpError(400, 'página inválida');
    await db.q(`INSERT INTO operador_paginas (email, usuario_id) VALUES (lower($1),$2) ON CONFLICT DO NOTHING`, [c.req.param('email'), u]);
    return { ok: true };
  }));
  app.delete('/chat/v1/operadores/:email/paginas/:usuario_id', wrap(async (c) => {
    await general(c); await migrarCuentas();
    await db.q(`DELETE FROM operador_paginas WHERE email = lower($1) AND usuario_id = $2`, [c.req.param('email'), c.req.param('usuario_id')]);
    return { ok: true };
  }));
  app.post('/chat/v1/operadores/cerrar-sesiones', wrap(async (c) => { await general(c); return interno('/interno/cerrar-sesiones', { body: await c.req.json().catch(() => ({})) }); }));
}

const PAGINA = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Operadores · websites</title>
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--fondo:#F4F1EA;--panel:#FFFFFF;--tinta:#1B1F1D;--suave:#5F6762;--linea:#E3DED3;--acento:#1F5E4B}
*{box-sizing:border-box}body{margin:0;background:var(--fondo);color:var(--tinta);font-family:Figtree,system-ui,sans-serif;padding:20px}
main{max-width:900px;margin:0 auto}h1{font-size:24px}h2{font-size:17px;margin:0 0 6px}a{color:var(--acento)}
.c{background:var(--panel);border:1px solid var(--linea);border-radius:14px;padding:18px;margin:14px 0}
.s{color:var(--suave);font-size:14px}input:not([type=checkbox]){padding:10px 12px;border-radius:10px;border:1px solid var(--linea);background:#fff;color:var(--tinta);font:inherit;min-width:260px}
button{padding:10px 14px;border:0;border-radius:10px;background:var(--acento);color:#fff;font:600 14px Figtree,sans-serif;cursor:pointer}
button.x{background:transparent;border:1px solid var(--linea);color:var(--tinta)}
.pg{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:6px;margin-top:12px;max-height:420px;overflow:auto}
.pg label{display:flex;gap:10px;align-items:center;font-size:14px;padding:8px 10px;border:1px solid var(--linea);border-radius:8px;cursor:pointer}
.pg input{width:18px;height:18px;flex:none;margin:0;accent-color:var(--acento);cursor:pointer}
.arriba{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:0 0 8px}.salir{margin:0}.salir button{background:transparent;border:1px solid var(--linea);color:var(--tinta)}.salir button:hover,.salir button:focus-visible{border-color:#9B2C2C;color:#9B2C2C}
.f{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#m{min-height:20px;font-size:14px}.mal{color:#9B2C2C}.ok{color:var(--acento)}
</style></head><body><main>
<div class="arriba"><a href="/negocios">← Volver a la lista</a>${botonSalir({ clase: 'salir' })}</div><h1>Operadores</h1>
<p class="s">La lista de operadores es la misma del publicador. Aquí eliges qué páginas de websites maneja cada uno; las que crean ya son suyas. El general ve todas. Los cambios valen al momento.</p>
<div class="c"><h2>Nombrar operador</h2><form class="f" id="fa"><input id="ne" type="email" placeholder="correo@ejemplo.com" required><button>Agregar</button></form></div>
<div id="lista"></div>
<div class="c"><h2>Cerrar sesiones de una persona</h2><p class="s">Cierra su sesión en todos sus dispositivos (por ejemplo, si perdió su celular).</p>
<form class="f" id="fs"><input id="qs" placeholder="correo o celular" required><button class="x">Cerrar sus sesiones</button></form></div>
<div id="m"></div></main>
<script>
const $=id=>document.getElementById(id),m=$('m');const msg=(t,c='')=>{m.className=c;m.textContent=t||''};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(u,o={}){const r=await fetch(u,{...o,headers:o.body?{'content-type':'application/json'}:{}});const j=await r.json().catch(()=>({}));if(r.status===401){location.reload();return}if(!r.ok)throw new Error(j.message||j.error||'Error');return j}
async function cargar(){const d=await api('/chat/v1/operadores');$('lista').innerHTML=d.operadores.map(o=>'<div class="c"><div class="f" style="justify-content:space-between"><div><h2>'+esc(o.email)+(o.general?' · general':'')+'</h2><div class="s">'+(o.nombre?esc(o.nombre)+' · ':'')+(o.ultimo_acceso?'último acceso '+new Date(o.ultimo_acceso).toLocaleString('es-MX'):'aún no entra')+'</div></div>'
 +(o.general?'':'<button class="x" data-quitar="'+esc(o.email)+'">Quitar operador</button>')+'</div>'
 +(o.general?'<p class="s">Ve todas las páginas.</p>':'<div class="pg">'+d.paginas.map(p=>'<label><input type="checkbox" data-op="'+esc(o.email)+'" data-pg="'+esc(p.id)+'"'+(o.paginas.includes(p.id)?' checked':'')+'>'+esc(p.nombre)+(p.canal==='telegram'?' <span class="s">· Telegram</span>':'')+'</label>').join('')+'</div>')+'</div>').join('')}
$('lista').onchange=async e=>{const c=e.target;if(!c.dataset.pg)return;try{await api('/chat/v1/operadores/'+encodeURIComponent(c.dataset.op)+'/paginas/'+encodeURIComponent(c.dataset.pg),{method:c.checked?'PUT':'DELETE'});msg('Guardado','ok')}catch(x){c.checked=!c.checked;msg(x.message,'mal')}};
$('lista').onclick=async e=>{const em=e.target.dataset.quitar;if(!em||!confirm('¿Quitar a '+em+' como operador? Deja de serlo también en el publicador.'))return;try{await api('/chat/v1/operadores/'+encodeURIComponent(em),{method:'DELETE'});cargar()}catch(x){msg(x.message,'mal')}};
$('fa').onsubmit=async e=>{e.preventDefault();try{await api('/chat/v1/operadores',{method:'POST',body:JSON.stringify({email:$('ne').value})});$('ne').value='';cargar();msg('Operador agregado','ok')}catch(x){msg(x.message,'mal')}};
$('fs').onsubmit=async e=>{e.preventDefault();try{const j=await api('/chat/v1/operadores/cerrar-sesiones',{method:'POST',body:JSON.stringify({quien:$('qs').value})});msg('Sesiones cerradas: '+j.cerradas,'ok')}catch(x){msg(x.message,'mal')}};
cargar().catch(x=>msg(x.message,'mal'));
</script></body></html>`;
