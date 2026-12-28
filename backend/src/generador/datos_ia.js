// Datos del negocio ordenados para buscadores y asistentes de IA (12-dic-2026, pedido de Sebastián): que Google,
// ChatGPT y compañía entiendan qué es, dónde está, a qué hora abre y qué ofrece sin adivinar.
// Regla de Sebastián: los datos no siempre existen. Lo que falta se omite; nunca un campo vacío ni un dato inventado.
import { direccionTexto } from './datos_brief.js';

const limpio = (s) => String(s ?? '').replace(/[\s   ]+/g, ' ').trim();
const sinAcentos = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const DIAS = { lunes: 'Monday', martes: 'Tuesday', miercoles: 'Wednesday', jueves: 'Thursday', viernes: 'Friday', sabado: 'Saturday', domingo: 'Sunday' };
const ORDEN_DIAS = Object.values(DIAS);

/** Quita campos vacíos ('' , null, [], {}) de un objeto JSON-LD, en cualquier nivel. */
export function sinVacios(v) {
  if (Array.isArray(v)) { const a = v.map(sinVacios).filter((x) => x !== undefined); return a.length ? a : undefined; }
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) { const y = sinVacios(x); if (y !== undefined) o[k] = y; }
    return Object.keys(o).length ? o : undefined;
  }
  if (v === null || v === undefined) return undefined;
  if (typeof v === 'string' && !v.trim()) return undefined;
  return v;
}

/** "8:00 a.m." → {h, m, mer}. mer: 'am' | 'pm' | null (sin indicar). */
function hora(t) {
  const m = sinAcentos(limpio(t)).match(/^(\d{1,2})(?::(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)?$/);
  if (!m) return null;
  const h = Number(m[1]); const mi = Number(m[2] || 0);
  if (h > 24 || mi > 59) return null;
  return { h, m: mi, mer: m[3] ? (m[3][0] === 'a' ? 'am' : 'pm') : null };
}
const a24 = ({ h, m, mer }) => { let x = h % 12; if (mer === 'pm') x += 12; if (!mer) x = h; return `${String(x === 24 ? 0 : x).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };

/** "6:00–11:00 p.m." → ['18:00', '23:00'] (la primera hora hereda a.m./p.m. de la segunda si no lo dice). */
function rango(t) {
  const partes = limpio(t).split(/\s*[–—-]\s*|\s+a\s+/);
  if (partes.length !== 2) return null;
  const a = hora(partes[0]); const b = hora(partes[1]);
  if (!a || !b) return null;
  if (!a.mer && b.mer) {
    const conMismo = { ...a, mer: b.mer };
    // "11:00–2:00 p.m.": si heredando p.m. abriría después de cerrar, abría en la mañana.
    a.mer = b.mer === 'pm' && a24(conMismo) > a24(b) ? 'am' : b.mer;
  }
  if (a.mer && !b.mer) b.mer = a.mer === 'am' && b.h < a.h ? 'pm' : a.mer;
  return [a24(a), a24(b)];
}

/**
 * Horario de Google ("lunes: 8:00 a.m.–10:00 p.m.; martes: Cerrado; …") → openingHoursSpecification de schema.org.
 * Si alguna línea no se entiende, devuelve null (mejor nada que un horario equivocado).
 */
export function horarioEstructurado(horarios) {
  if (typeof horarios !== 'string' || !horarios.trim()) return null;
  const lineas = horarios.split(/\s*[;·\n]\s*/).map(limpio).filter(Boolean);
  const porRango = new Map();
  let dias = 0;
  for (const l of lineas) {
    const m = l.match(/^([^:]+):\s*(.+)$/);
    const dia = m && DIAS[sinAcentos(m[1]).trim()];
    if (!dia) return null;
    dias++;
    const v = sinAcentos(m[2]);
    if (/cerrado/.test(v)) continue;
    const rangos = /24 horas/.test(v) ? [['00:00', '23:59']] : m[2].split(/\s*,\s*/).map(rango);
    if (rangos.some((r) => !r)) return null;
    for (const [opens, closes] of rangos) {
      const k = `${opens}-${closes}`;
      if (!porRango.has(k)) porRango.set(k, { opens, closes, dias: [] });
      porRango.get(k).dias.push(dia);
    }
  }
  if (!dias || !porRango.size) return null;
  return [...porRango.values()].map((r) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: r.dias.sort((x, y) => ORDEN_DIAS.indexOf(x) - ORDEN_DIAS.indexOf(y)), opens: r.opens, closes: r.closes }));
}

/** Horario en una sola línea legible (texto, lista u objeto del brief). */
export function horarioTexto(h) {
  if (!h) return '';
  if (typeof h === 'string') return limpio(h);
  if (Array.isArray(h)) return h.map((x) => (typeof x === 'string' ? x : [x?.dias, x?.horas || x?.horario].filter(Boolean).join(' '))).filter(Boolean).join('; ');
  if (typeof h === 'object') return Object.entries(h).filter(([, v]) => v).map(([d, v]) => `${d}: ${v}`).join('; ');
  return '';
}

const telVer = (x) => { const d = String(x || '').replace(/\D/g, '').replace(/^52(1)?/, ''); return d.length === 10 ? `${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6)}` : limpio(x); };

/**
 * Preguntas concretas que la gente le hace a Google o a ChatGPT sobre un negocio, respondidas SOLO con datos del brief
 * (horario, dirección, entregas, reservaciones, contacto). No repite las que el brief ya trae.
 */
export function preguntasDeDatos(brief = {}, existentes = []) {
  const c = brief.contacto || {}; const r = brief.modulos?.restaurante || {};
  const ya = sinAcentos(existentes.map((f) => f?.pregunta || '').join(' | '));
  const tiene = (re) => re.test(ya);
  const wa = String(c.whatsapp || '').replace(/\D/g, '');
  const tel = String(c.telefono || '').replace(/\D/g, '');
  const contacto = wa ? `por WhatsApp al ${telVer(wa)}` : tel ? `al teléfono ${telVer(tel)}` : '';
  const ud = brief.marca?.tono_textos === 'usted';
  const v = (tu, usted) => (ud ? usted : tu);
  const out = [];
  const hor = horarioTexto(c.horarios);
  if (hor && !tiene(/horario|hora|abre|abren/)) out.push({ pregunta: '¿Cuál es su horario?', respuesta: `${hor.replace(/[.;]\s*$/, '')}.` });
  const dir = direccionTexto(brief);
  if (dir && !tiene(/donde|ubica|direccion|llegar/)) out.push({ pregunta: '¿Dónde se encuentran?', respuesta: `Estamos en ${dir.replace(/\.\s*$/, '')}.` });
  if (r.entregas_domicilio === true && !tiene(/domicilio|entrega|envio/)) out.push({ pregunta: '¿Hacen entregas a domicilio?', respuesta: `Sí, hacemos entregas a domicilio.${contacto ? ` ${v('Pide', 'Pida')} ${contacto}.` : ''}` });
  if (r.reservaciones === true && !tiene(/reserv/)) out.push({ pregunta: '¿Aceptan reservaciones?', respuesta: `Sí, aceptamos reservaciones.${contacto ? ` ${v('Reserva', 'Reserve')} ${contacto}.` : ''}` });
  if (contacto && !tiene(/contact|whatsapp|telefono|comunic/)) out.push({ pregunta: '¿Cómo los contacto?', respuesta: wa ? `${v('Escríbenos', 'Escríbanos')} por WhatsApp al ${telVer(wa)}.` : `${v('Llámanos', 'Llámenos')} al ${telVer(tel)}.` });
  return out;
}

/** Tipo de schema.org más preciso que el del arquetipo cuando el subtipo lo dice (cafetería, panadería). */
export function tipoPorSubtipo(brief = {}) {
  const n = brief.negocio || {};
  if (n.arquetipo === 'servicios' && n.subtipo === 'belleza') return /\bbarber/.test(sinAcentos(n.giro_texto || '')) ? 'BarberShop' : 'BeautySalon';
  if (n.arquetipo !== 'restaurante') return null;
  const g = sinAcentos(`${n.subtipo || ''} ${n.giro_texto || ''}`);
  if (/panader|pasteler/.test(g) && !/cafe/.test(g)) return 'Bakery';
  if (/cafeteria|cafe/.test(g) || n.subtipo === 'cafeteria_panaderia') return 'CafeOrCoffeeShop';
  return null;
}
