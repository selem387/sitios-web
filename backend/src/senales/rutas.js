// Rutas de señales. Estado público (sin nombres); lo demás pide la llave del servicio (X-API-Key) o la clave interna (X-Clave).
import crypto from 'node:crypto';
import { config } from '../config.js';
import * as pdb from '../prospectos/db.js';

const igual = (x, y) => { const a = Buffer.from(String(x || '')), b = Buffer.from(String(y || '')); return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b); };
const autorizado = (c) => igual(c.req.header('x-api-key'), config.entrevistaApiKey) || igual(c.req.header('x-clave'), process.env.PROSPECCION_WEBHOOK_CLAVE);

export function registerSenalesRoutes(app) {
  if (!pdb.activo()) { console.log('[senales] sin PROSPECCION_DATABASE_URL: módulo apagado'); return; }
  const S = () => import('./scout.js');
  app.get('/senales/v1/estado', async (c) => c.json(await (await S()).estado()));
  app.post('/senales/v1/scout/pasada', async (c) => {
    if (!autorizado(c)) return c.json({ error: 'no' }, 401);
    const b = await c.req.json().catch(() => ({}));
    const fuentes = Array.isArray(b.fuentes) ? b.fuentes.filter((f) => ['adzuna', 'jooble', 'apollo'].includes(f)) : undefined;
    return c.json(await (await S()).pasada({ seco: b.seco !== false, fuentes, dias: Math.min(Number(b.dias) || 1, 30), usarClaude: b.claude !== false }));
  });
  app.post('/senales/v1/scout/interruptor', async (c) => {
    if (!autorizado(c)) return c.json({ error: 'no' }, 401);
    const b = await c.req.json().catch(() => ({}));
    return c.json({ encendido: await (await S()).cambiar(Boolean(b.encendido)) });
  });
  if (process.env.NODE_ENV !== 'test') {
    S().then((m) => { m.programar(); setTimeout(() => m.pruebasUnaVez().catch((e) => console.error('[scout] pruebas', e.message)), 70000).unref?.(); })
      .catch((e) => console.error('[senales]', e.message));
  }
}
