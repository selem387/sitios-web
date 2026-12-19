// Horario agrupado por días (antes en opciones/cantina; 16-dic-2026 pasa al kit para que lo usen Cantina y Bistró).
// Se quita el doble ":" y se juntan los días seguidos con el mismo horario ("Lunes a sábado: 8:00–23:30").
const DIAS_ORDEN = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const sinAcento = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function horasAgrupadas(horas) {
  const filas = horas.map((h) => {
    const m = h.match(/^([^0-9:]+?)\s*:?\s+(\S.*)$/) || h.match(/^([^0-9:]+?)\s*:\s*(\S.*)$/);
    if (!m) return [null, h];
    const d = m[1].trim().replace(/:+$/, '');
    // Sin ":" solo cuenta como día si es un día de la semana ("Abierto 24 horas" se queda entero).
    if (!/:/.test(h.slice(0, m[1].length + 2)) && !DIAS_ORDEN.some((x) => sinAcento(x) === sinAcento(d.toLowerCase()))) return [null, h];
    return [d, m[2].trim()];
  });
  const idx = (d) => (d ? DIAS_ORDEN.findIndex((x) => sinAcento(x) === sinAcento(d.toLowerCase())) : -1);
  const out = [];
  for (const [d, v] of filas) {
    const i = idx(d);
    const ult = out[out.length - 1];
    if (i >= 0 && ult && ult.fin >= 0 && ult.fin === i - 1 && ult.v === v) { ult.fin = i; continue; }
    out.push({ ini: i, fin: i, d, v });
  }
  const may = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  return out.map((g) => {
    if (g.ini < 0) return [g.d ? may(g.d) : null, g.v];
    const a = may(DIAS_ORDEN[g.ini]);
    if (g.fin === g.ini) return [a, may(g.v)];
    return [g.fin === g.ini + 1 ? `${a} y ${DIAS_ORDEN[g.fin]}` : `${a} a ${DIAS_ORDEN[g.fin]}`, may(g.v)];
  });
}


// Renglones del horario ya agrupados (19-dic-2026, Mare Que Burger AG y AK: "lunes: Cerrado" y luego martes a domingo uno
// por uno). Si el texto ya viene agrupado ("Lunes a viernes: 8:00–18:00") se deja como está.
export function lineasHorario(texto) {
  const crudas = String(texto || '').split(/;|\n/).map((x) => x.trim()).filter(Boolean);
  const yaAgrupado = crudas.some((x) => /^[^:0-9]+\s(a|y)\s[^:0-9]+:/i.test(x));
  if (yaAgrupado) return crudas;
  return horasAgrupadas(crudas).map(([d, v]) => (d ? `${d}: ${v}` : v));
}
