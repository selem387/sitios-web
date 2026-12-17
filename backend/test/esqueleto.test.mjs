import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parecido, parecidoSecuencia, masParecida, esNueva, EXISTENTES, UMBRAL, esqueletoDe, DEFINICIONES, PORTADAS, NAVEGACIONES, VERSION_ESQUELETO } from '../src/generador/esqueleto.js';
import { OPCIONES } from '../src/generador/opciones/registro.js';

const base = { portada: 'foto_completa_texto_encima', navegacion: 'barra_arriba_logo_y_menu', bloques: ['tarjetas_en_rejilla', 'zigzag_foto_y_texto', 'testimonios_en_tarjetas', 'mapa_y_contacto', 'pie'] };

test('las 73 plantillas de antes del 13-dic cuentan como existentes; una nueva no', () => {
  assert.equal(EXISTENTES.size, 73);
  const nombres = new Set(OPCIONES.map((o) => o.nombre));
  for (const n of EXISTENTES) assert.ok(nombres.has(n), `${n} está en EXISTENTES y no es una opción`);
  // Las 73 de antes tienen índice 0–72; las hechas después (desde la 73, CD Pizarra) son nuevas y se les mide el esqueleto.
  for (const o of OPCIONES) assert.equal(EXISTENTES.has(o.nombre), o.indice < 73, `${o.nombre} (${o.letra}, índice ${o.indice})`);
  assert.equal(esNueva('una-plantilla-nueva'), true);
});

test('mismo esqueleto con otros colores repite la estructura', () => {
  assert.equal(parecido(base, { ...base }), 1);
  assert.ok(parecido(base, { ...base, bloques: [...base.bloques.slice(0, 4), 'formulario', 'pie'] }) >= UMBRAL);
});

test('otra portada y otro orden de secciones ya no repite', () => {
  const otra = { portada: 'texto_grande_sin_foto', navegacion: 'menu_lateral_fijo', bloques: ['linea_de_tiempo', 'galeria_mosaico', 'pasos_numerados', 'acordeon_preguntas', 'pie'] };
  assert.ok(parecido(base, otra) < UMBRAL);
  assert.ok(parecido(base, { ...base, portada: 'collage_de_fotos', bloques: [...base.bloques].reverse() }) < UMBRAL);
});

test('parecidoSecuencia y masParecida', () => {
  assert.equal(parecidoSecuencia([], []), 1);
  assert.equal(parecidoSecuencia(['a', 'b'], ['c']), 0);
  const m = masParecida(base, [{ nombre: 'x', esqueleto: { ...base, portada: 'otra' } }, { nombre: 'y', esqueleto: base }, { nombre: 'z', esqueleto: null }]);
  assert.deepEqual(m, { nombre: 'y', parecido: 1 });
  assert.equal(masParecida(base, []), null);
});

test('sin capturas no hay esqueleto', async () => {
  assert.equal(await esqueletoDe('http://x', { capturar: async () => [], pedirJSON: async () => base }), null);
});

test('la IA recibe la definición de cada palabra y sabe que el Tramo 1 es la primera pantalla', async () => {
  let pedido = null;
  const esq = await esqueletoDe('http://x', {
    capturar: async () => ['https://c/1.png', 'https://c/2.png'],
    pedirJSON: async (p) => { pedido = p; return { data: { portada: 'texto_grande_sin_foto', navegacion: 'menu_oculto_tambien_en_computadora', bloques: ['pestanas', 'pie'] } }; },
  });
  assert.deepEqual(esq.bloques, ['pestanas']);
  assert.equal(esq.portada, 'texto_grande_sin_foto');
  const texto = pedido.contenido.filter((x) => x.type === 'text').map((x) => x.text).join('\n');
  assert.match(texto, /Tramo 1 \(la primera pantalla/);
  assert.match(texto, /Tramo 2$/m);
  for (const p of PORTADAS.filter((x) => x !== 'otra' && x !== 'video_de_fondo')) assert.ok(DEFINICIONES.includes(`- ${p}:`), `falta definir la portada ${p}`);
  for (const n of NAVEGACIONES.filter((x) => !['otra', 'sin_menu'].includes(x))) assert.ok(DEFINICIONES.includes(`- ${n}:`), `falta definir la navegación ${n}`);
  assert.match(DEFINICIONES, /sin foto detrás del titular/);
  assert.match(DEFINICIONES, /solo hay un botón "Menú"/);
});

test('el esqueleto se guarda con la versión de la medición; una que repitió con la medición vieja se vuelve a probar', async () => {
  const { huellaEsqueleto, huella } = await import('../src/generador/prueba_plantillas.js');
  assert.equal(VERSION_ESQUELETO, 2);
  assert.equal(huellaEsqueleto('rincon'), `${huella('rincon')}:e${VERSION_ESQUELETO}`);
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../src/generador/prueba_plantillas.js', import.meta.url), 'utf8');
  assert.match(src, /estado = 'repite_estructura' AND esqueleto_huella IS DISTINCT FROM huella \|\| \$2/);
});
