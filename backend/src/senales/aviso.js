// Aviso por el Telegram interno de Sebastián (TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID, el mismo bot de websites).
export const listo = () => Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);

export async function avisar(texto) {
  if (!listo()) throw new Error('Faltan TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID');
  const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: String(texto).slice(0, 4000), link_preview_options: { is_disabled: true } }), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(`Telegram: ${j.description || r.status}`);
  return true;
}
