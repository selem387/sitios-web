// 14-dic-2026 (Sebastián): las A–F de restaurante ya no salen en propuestas nuevas; salen las aprobadas aunque falte material.
import { test } from 'node:test';
import assert from 'node:assert/strict';
delete process.env.RESTAURANTE_AF;
process.env.RENDER_URL = ''; process.env.PUBLIC_URL = 'https://ejemplo.test';
const { renderPropuestas } = await import('../src/generador/propuestas_html.js');

const foto = (n, extra = {}) => ({ url: `https://x.test/${n}.jpg`, ancho: 1200, alto: 900, alt: `Foto ${n}`, tipo: 'foto_producto', clave: `a${n}`, ...extra });
const brief = { negocio: { nombre: 'Café Prueba', arquetipo: 'restaurante', ciudad: 'Mérida' }, contacto: { whatsapp: '5219990000000' }, marca: { estilo: 'calido' } };
const mat = (conFotos = true) => ({ logo: null, logos_extra: [], colores: ['#7A3E2B'], hero: conFotos ? foto(1, { tipo: 'foto_local' }) : null, fundador: null,
  fotos: conFotos ? [foto(2, { nombre: 'Latte' }), foto(3, { nombre: 'Frappé' }), foto(4, { nombre: 'Pay' })] : [], trabajos: [], equipo: [], local: conFotos ? [foto(5, { tipo: 'foto_local' }), foto(6, { tipo: 'foto_local' })] : [],
  resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [],
  menu_texto: [{ seccion: 'Bebidas', items: [{ nombre: 'Latte', precio: '$55' }, { nombre: 'Frappé', precio: '$70' }] }] });
const textos = { variantes: Array.from({ length: 6 }, () => ({ titular: 'Café de especialidad', subtitulo: 'En el centro', cta: 'Pide por WhatsApp' })), info: [] };

test('restaurante: en propuestas nuevas no sale ninguna A–F, solo las aprobadas', async () => {
  const r = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo' });
  const letras = r.paginas.map((p) => p.letra);
  assert.ok(letras.length >= 1);
  assert.deepEqual(letras.filter((l) => /^[A-F]$/.test(l)), [], letras.join());
});

test('restaurante: una A–F se sigue armando si se pide por su letra (sitios que ya la tienen)', async () => {
  const r = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo', solo: 'B' });
  assert.deepEqual(r.paginas.map((p) => p.letra), ['B']);
});
