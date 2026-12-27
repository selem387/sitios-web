// Recados a alguien del equipo por el bot de revisión, pedidos por Sebastián (27-dic-2026: "¿por qué no se lo mandas por Telegram?... al celular de
// Intiviso"). El texto y el celular no van en el repositorio, que es público: viven en un archivo que Easypanel monta en el servicio,
//   [{ "id": "clave-unica", "cel": "10 dígitos", "texto": "..." }]
// Al arrancar sale cada recado una sola vez, tal cual, al chat que compartió ese número con el bot. Si ese número no está ligado, o está
// ligado a más de un chat, no sale nada. La marca se guarda antes de mandar: un reinicio o dos copias del servicio nunca lo repiten.
import fs from 'node:fs/promises';
import * as pdb from './db.js';

const RUTA = () => process.env.RECADOS_PRIVADOS || '/app/privado/recados.json';
const MAX = 4096; // lo que Telegram acepta por mensaje; más largo no se corta, no sale

async function leer() {
  let j;
  try { j = JSON.parse(await fs.readFile(RUTA(), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.error('[recados] el archivo privado no se pudo leer:', e.name); return []; }
  return (Array.isArray(j) ? j : []).filter((r) => /^[a-z0-9-]{3,60}$/.test(r?.id || '') && /^\d{10}$/.test(r.cel || '') && typeof r.texto === 'string' && r.texto.trim() && r.texto.length <= MAX);
}

export async function mandarRecados({ decir = console.log } = {}) {
  const lista = await leer();
  if (!lista.length || !pdb.activo()) return [];
  const { chatsDe } = await import('./reporte_diario.js'), { tgRevision, migrar } = await import('./telegram_revision.js'), out = [];
  await migrar();
  for (const { id, cel, texto } of lista) {
    const clave = `recado_${id}`, fin = (x) => { out.push({ id, ...x }); decir(`[recados] ${id} → …${cel.slice(-4)}: ${x.estado}${x.detalle ? ` (${x.detalle})` : ''}`); };
    const chats = [...new Set((await chatsDe(cel)).map(String))];
    if (chats.length !== 1) { fin({ estado: 'no salió', detalle: chats.length ? `ese número está en ${chats.length} chats` : 'ese número no está ligado al bot' }); continue; }
    const mia = (await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING clave`, [clave, `intento ${new Date().toISOString()}`])).rows.length;
    if (!mia) { fin({ estado: 'ya se había mandado o intentado', detalle: (await pdb.q('SELECT valor FROM prospeccion.config WHERE clave=$1', [clave])).rows[0]?.valor }); continue; }
    let r;
    try {
      const m = await tgRevision('sendMessage', { chat_id: Number(chats[0]), text: texto, disable_web_page_preview: true });
      r = { estado: 'aceptado por Telegram', detalle: `mensaje ${m.message_id}, ${new Date((m.date || Date.now() / 1000) * 1000).toISOString()}` };
    } catch (e) { r = e.respondio ? { estado: 'Telegram lo rechazó', detalle: e.message.slice(0, 150) } : { estado: 'sin confirmar: Telegram no contestó', detalle: e.name }; }
    await pdb.q('UPDATE prospeccion.config SET valor=$2, actualizado=now() WHERE clave=$1', [clave, `${r.estado} (${r.detalle})`]).catch(() => {});
    fin(r);
  }
  return out;
}
