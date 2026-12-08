/**
 * Piezas de un logo (8-dic-2026, caso La Trankera): separa en componentes 2D la tinta de una imagen de logo y encuentra
 * la caja del logo principal, sin fotos ni renglones de texto chico alrededor. Funciones sin dependencias: el servicio
 * render las inyecta en la página (render/src/logo_piezas.js es copia de backend/src/generador/logo_piezas.js).
 * piezas2d(data RGBA, W, H) → { comps, s, w, h }; cajaPrincipal(...) → { x0, y0, x1, y1 (px), piezas, fuera, comps }.
 * Una pieza es foto si está llena (> 55% de su caja) y tiene muchos colores (> 60). Se unen al logo las piezas no-foto a
 * menos de 8% de distancia y de al menos 30% de su alto (un ícono junto a su nombre sí; renglones de texto chico no).
 */
export function piezas2d(data, W, H, { lado = 240 } = {}) {
  const s = Math.min(1, lado / Math.max(W, H)), w = Math.max(1, Math.ceil(W * s)), h = Math.max(1, Math.ceil(H * s));
  const fondo = [data[0], data[1], data[2], data[3]];
  const tinta = (k) => data[k + 3] > 40 && (fondo[3] < 40 || Math.abs(data[k] - fondo[0]) + Math.abs(data[k + 1] - fondo[1]) + Math.abs(data[k + 2] - fondo[2]) > 60);
  const masa = new Float64Array(w * h);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tinta((y * W + x) * 4)) masa[Math.min(h - 1, Math.floor(y * s)) * w + Math.min(w - 1, Math.floor(x * s))]++;
  const on = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) on[i] = masa[i] > 0 ? 1 : 0;
  const dil = new Uint8Array(w * h); // dilatación de 1 celda: une letras de una palabra
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on[y * w + x]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < h && xx >= 0 && xx < w) dil[yy * w + xx] = 1; }
  const lab = new Int32Array(w * h).fill(-1), comps = [];
  for (let i = 0; i < w * h; i++) {
    if (!dil[i] || lab[i] >= 0) continue;
    const c = { x0: w, y0: h, x1: -1, y1: -1, masa: 0 }, pila = [i]; lab[i] = comps.length;
    while (pila.length) {
      const j = pila.pop(), x = j % w, y = (j / w) | 0;
      c.masa += masa[j]; if (on[j]) { c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y); }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || yy >= h || xx < 0 || xx >= w) continue; const k = yy * w + xx; if (dil[k] && lab[k] < 0) { lab[k] = comps.length; pila.push(k); } }
    }
    comps.push(c);
  }
  for (const c of comps) { c.lleno = c.masa / Math.max(1, ((c.x1 - c.x0 + 1) / s) * ((c.y1 - c.y0 + 1) / s)); c.colores = new Set(); }
  // Colores distintos (4 bits por canal) de cada pieza: una foto tiene cientos; un logo, pocos.
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const k = (y * W + x) * 4; if (!tinta(k)) continue; const l = lab[Math.min(h - 1, Math.floor(y * s)) * w + Math.min(w - 1, Math.floor(x * s))]; if (l >= 0 && comps[l]) comps[l].colores.add(((data[k] >> 4) << 8) | ((data[k + 1] >> 4) << 4) | (data[k + 2] >> 4)); }
  for (const c of comps) { c.ncolores = c.colores.size; delete c.colores; }
  return { comps, s, w, h };
}
export function cajaPrincipal({ comps, s, w, h }) {
  const total = comps.reduce((a, c) => a + c.masa, 0);
  const foto = (c) => c.lleno > 0.55 && c.ncolores > 60 && (c.x1 - c.x0) > w * 0.06 && (c.y1 - c.y0) > h * 0.06;
  const grandes = comps.filter((c) => c.masa > total * 0.03);
  const cand = grandes.filter((c) => !foto(c));
  const main = (cand.length ? cand : grandes).sort((a, b) => b.masa - a.masa)[0];
  if (!main) return null;
  const caja = { ...main }; const usados = new Set([main]);
  for (let cambio = true; cambio;) {
    cambio = false;
    for (const c of comps) {
      if (usados.has(c) || foto(c)) continue;
      const gx = Math.max(0, c.x0 - caja.x1, caja.x0 - c.x1), gy = Math.max(0, c.y0 - caja.y1, caja.y0 - c.y1);
      const g = Math.max(3, Math.round(0.08 * Math.max(w, h))); if (gx <= g && gy <= g && (c.y1 - c.y0 + 1) >= (main.y1 - main.y0 + 1) * 0.3) { caja.x0 = Math.min(caja.x0, c.x0); caja.y0 = Math.min(caja.y0, c.y0); caja.x1 = Math.max(caja.x1, c.x1); caja.y1 = Math.max(caja.y1, c.y1); usados.add(c); cambio = true; }
    }
  }
  const fotos = comps.filter((c) => !usados.has(c) && c.masa > total * 0.03).length;
  return { x0: caja.x0 / s, y0: caja.y0 / s, x1: (caja.x1 + 1) / s, y1: (caja.y1 + 1) / s, piezas: usados.size, fuera: fotos, comps: comps.length };
}
