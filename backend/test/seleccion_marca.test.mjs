// Paleta y letra al inicio de la entrevista (24-nov-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { opcionesPaleta, opcionesFuente, leerRespuesta, conTipografia, htmlPaletas, htmlFuentes } from '../src/generador/seleccion_marca.js';
import { atenderSeleccion, seleccionAplica } from '../src/entrevista/seleccion.js';

const brief = { negocio: { nombre: 'Intiviso Lab', giro_texto: 'agencia de marketing', arquetipo: 'servicios' }, marca: {} };
const deps = { imagen: async () => 'https://render/files/x.png', coloresLogo: async () => ['#E4572E', '#29335C'] };

test('paletas: con logo la A son sus colores, 4 del giro, la siguiente letra es el diseñador; "más" no repite', () => {
  const p = opcionesPaleta({ brief, coloresLogo: ['#E4572E'] });
  assert.equal(p.opciones[0].origen, 'logo');
  assert.equal(p.opciones.length, 5);
  assert.equal(p.disenador, 'F');
  assert.equal(p.recomendada, 'B');
  const p2 = opcionesPaleta({ brief, ronda: 1, mostradas: p.opciones.map((o) => o.id) });
  assert.equal(p2.opciones.length, 4);
  assert.ok(p2.opciones.every((o) => !p.opciones.some((x) => x.id === o.id)));
  assert.match(htmlPaletas({ ...p, negocio: 'Intiviso Lab' }), /Que lo decida el diseñador/);
});

test('letras: 4 parejas con recomendación y diseñador', () => {
  const f = opcionesFuente({ brief, paleta: { colores: { marca: '#1F4E79', acento: '#2E8B57', fondo: '#F5F7F8', texto: '#13263A' } } });
  assert.equal(f.opciones.length, 4);
  assert.equal(f.disenador, 'E');
  assert.match(htmlFuentes({ ...f, negocio: 'Intiviso Lab' }), /fonts\.googleapis\.com/);
});

test('respuestas: letra, más, diseñador, recomendada', () => {
  const o = { letras: ['A', 'B', 'C', 'D', 'E'], disenador: 'F' };
  assert.deepEqual(leerRespuesta('la b', o), { tipo: 'letra', letra: 'B' });
  assert.deepEqual(leerRespuesta('Me gusta la C', o), { tipo: 'letra', letra: 'C' });
  assert.deepEqual(leerRespuesta('F', o), { tipo: 'disenador' });
  assert.deepEqual(leerRespuesta('ver más opciones', o), { tipo: 'mas' });
  assert.deepEqual(leerRespuesta('que decida el diseñador', o), { tipo: 'disenador' });
  assert.deepEqual(leerRespuesta('la que recomiendes', o), { tipo: 'recomendada' });
  assert.deepEqual(leerRespuesta('a mí me gusta el azul', o), { tipo: 'otro' });
});

test('conTipografia: cuerpo a la de textos, títulos a la de títulos, respeta monoespaciadas', () => {
  const h = '<html><head><style>body{font-family:"Google Sans Flex",system-ui,sans-serif}h1{font-family:"Fraunces",serif}.m{font-family:"JetBrains Mono",monospace}</style></head><body></body></html>';
  const out = conTipografia(h, { titulos: 'Young Serif', cuerpo: 'Instrument Sans' });
  assert.match(out, /body\{font-family:'Instrument Sans'/);
  assert.match(out, /h1\{font-family:'Young Serif'/);
  assert.match(out, /JetBrains Mono/);
  assert.match(out, /id="letra-cliente"/);
});

test('flujo: logo → paletas → letras → listo', async () => {
  assert.equal(seleccionAplica(brief), true);
  let r = await atenderSeleccion({ brief, assets: [], inicio: true }, deps);
  assert.equal(r.brief.marca.seleccion.paso, 'logo');
  r = await atenderSeleccion({ brief: r.brief, assets: [], nuevosAssets: [{ clave: 'a3', tipo: 'foto_otro', url: 'https://x/logo.png' }] }, deps);
  assert.deepEqual(r.assetsPatch, [{ clave: 'a3', tipo: 'logo' }]);
  assert.equal(r.brief.marca.seleccion.paso, 'paleta');
  assert.equal(r.media.length, 1);
  assert.equal(r.brief.marca.seleccion.paletas.opciones[0].origen, 'logo');
  r = await atenderSeleccion({ brief: r.brief, assets: [{ tipo: 'logo' }], texto: 'más' }, deps);
  assert.equal(r.brief.marca.seleccion.paso, 'paleta');
  r = await atenderSeleccion({ brief: r.brief, assets: [{ tipo: 'logo' }], texto: 'la B' }, deps);
  assert.ok(r.brief.marca.paleta_elegida.colores.marca);
  assert.equal(r.brief.marca.seleccion.paso, 'fuente');
  r = await atenderSeleccion({ brief: r.brief, assets: [{ tipo: 'logo' }], texto: 'A' }, deps);
  assert.equal(r.terminado, true);
  assert.ok(r.brief.marca.tipografia_elegida.titulos);
  assert.ok(r.brief.marca.estilo);
  assert.equal(seleccionAplica(r.brief), false);
});

test('flujo: sin logo pasa directo a paletas; quien ya tiene propuestas no entra', async () => {
  const r = await atenderSeleccion({ brief: { ...brief, marca: { tiene_logo: false } }, assets: [], inicio: true }, deps);
  assert.equal(r.brief.marca.seleccion.paso, 'paleta');
  assert.equal(r.brief.marca.seleccion.paletas.opciones[0].origen, 'giro');
  assert.equal(seleccionAplica({ ...brief, marca: { propuestas: { estado: 'enviada' } } }), false);
});

test('"no tengo" a la pregunta de redes no cuenta como "no tengo logo"', async () => {
  const { requisitoDePregunta } = await import('../src/entrevista/requisitos.js');
  assert.equal(requisitoDePregunta('¿Tu negocio tiene página de Facebook o Instagram? Mándame las ligas y de ahí tomo tu logo, tus fotos y tus datos.'), 'redes');
  assert.equal(requisitoDePregunta('¿Tienes logotipo? Mándamelo por aquí.'), 'logo');
});

test('"ya no tengo más fotos" cuenta aunque la pregunta final no diga "fotos"', async () => {
  const { requisitoDePregunta } = await import('../src/entrevista/requisitos.js');
  assert.equal(requisitoDePregunta('Para armar bien tus opciones necesito al menos una foto más: ¿tú en tu espacio de trabajo o un proyecto terminado?'), 'fotos_suficientes');
});

// 3-dic-2026, caso Tacuara: la paleta del logo traía un amarillo y un negro de catálogo, faltaban el azul y el rojo,
// y "usa estrictamente los del logo" recibía "respóndeme con la letra".
import fs from 'node:fs';
import { coloresDe } from '../src/generador/materiales.js';
import { paletaDeLogo } from '../src/generador/seleccion_marca.js';
import { oklch } from '../src/generador/tipo_color.js';
import { pideSoloLogo } from '../src/entrevista/seleccion.js';
import sharp from 'sharp';

const tono = (h) => oklch(h).h;
async function logoTacuara() {
  // Letras verdes grandes sobre transparente y tres hojas chicas: azul, rojo y amarillo.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="310" height="138"><rect x="10" y="60" width="290" height="70" fill="#1D5B21"/>
<ellipse cx="140" cy="20" rx="10" ry="16" fill="#0793CD"/><ellipse cx="120" cy="35" rx="14" ry="8" fill="#D70519"/><ellipse cx="165" cy="35" rx="14" ry="8" fill="#F9BE17"/></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

test('coloresDe: encuentra los colores chicos del logo y no inventa negro por la transparencia', async () => {
  const cs = await coloresDe(await logoTacuara());
  const nombres = cs.map((h) => tono(h));
  assert.ok(cs.length >= 4, cs.join());
  for (const h of [140, 240, 25, 85]) assert.ok(nombres.some((x) => Math.min(Math.abs(x - h), 360 - Math.abs(x - h)) < 30), `falta tono ${h}: ${cs}`);
  assert.ok(cs.every((h) => oklch(h).l > 0.2), `sin negro: ${cs}`);
  assert.equal(Math.round(tono(cs[0]) / 30), Math.round(tono('#1D5B21') / 30)); // el que más ocupa va primero
});

test('paletaDeLogo: solo colores del logo, fondo blanco y texto del logo o del tono de marca', () => {
  const logo = ['#1D5B21', '#0793CD', '#D70519', '#F9BE17'];
  const p = paletaDeLogo(logo, brief);
  assert.equal(p.colores.marca, '#1D5B21');
  assert.equal(p.colores.fondo, '#FFFFFF');
  const usados = [p.colores.marca, p.colores.acento, ...(p.colores.extra || [])];
  assert.deepEqual([...usados].sort(), [...logo].sort());
  assert.ok(logo.includes(p.colores.texto) || Math.abs(tono(p.colores.texto) - tono('#1D5B21')) < 20);
  assert.match(htmlPaletas({ opciones: [{ ...p, letra: 'A' }], disenador: 'B' }), /azul/);
});

test('texto libre: "usa estrictamente los del logo" elige la paleta del logo sin pedir la letra', async () => {
  assert.equal(pideSoloLogo('usa estrictamente los del logo'), true);
  assert.deepEqual(leerRespuesta('la A pero sin el negro', { letras: ['A', 'B'], disenador: 'C' }), { tipo: 'otro' });
  assert.deepEqual(leerRespuesta('no me gusta el negro', { letras: ['A', 'B'], disenador: 'C' }), { tipo: 'otro' });
  const d = { ...deps, coloresLogo: async () => ['#1D5B21', '#0793CD', '#D70519', '#F9BE17'], interpretar: async () => { throw new Error('no debe llamarse'); } };
  let r = await atenderSeleccion({ brief, assets: [], inicio: true }, d);
  r = await atenderSeleccion({ brief: r.brief, assets: [], nuevosAssets: [{ clave: 'a1', tipo: 'foto_otro', url: 'https://x/logo.png' }] }, d);
  r = await atenderSeleccion({ brief: r.brief, assets: [{ tipo: 'logo' }], texto: 'usa estrictamente los del logo' }, d);
  assert.equal(r.brief.marca.seleccion.paso, 'fuente');
  assert.equal(r.brief.marca.paleta_elegida.origen, 'logo');
  assert.match(r.textos[0], /azul/);
});

test('texto libre: un pedido de cambio se ajusta, se muestra y "sí" lo elige; una duda se contesta', async () => {
  const d = { ...deps, interpretar: async ({ texto }) => (/negro/.test(texto)
    ? { accion: 'ajustar', respuesta: 'Le quité el negro y dejé el texto en azul muy oscuro. ¿Así te gusta?', colores: { marca: '#E4572E', acento: '#29335C', fondo: '#FFFFFF', texto: '#29335C' } }
    : { accion: 'responder', respuesta: 'Los colores se aplican a botones, títulos y fondos.' }) };
  let r = await atenderSeleccion({ brief, assets: [], inicio: true }, d);
  r = await atenderSeleccion({ brief: r.brief, assets: [], texto: 'no tengo logo' }, d);
  r = await atenderSeleccion({ brief: r.brief, assets: [], texto: '¿dónde van los colores?' }, d);
  assert.equal(r.brief.marca.seleccion.paso, 'paleta');
  assert.match(r.textos[0], /botones/);
  r = await atenderSeleccion({ brief: r.brief, assets: [], texto: 'la B pero sin el negro' }, d);
  assert.equal(r.brief.marca.seleccion.paletas.ajuste, true);
  assert.equal(r.media.length, 1);
  r = await atenderSeleccion({ brief: r.brief, assets: [], texto: 'sí' }, d);
  assert.equal(r.brief.marca.seleccion.paso, 'fuente');
  assert.equal(r.brief.marca.paleta_elegida.colores.marca, '#E4572E');
});

test('coloresDe: devuelve los hex EXACTOS del logo (sin promedios)', async () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="400"><rect width="900" height="400" fill="#fff"/><rect x="20" y="150" width="860" height="230" fill="#1E5B22"/><circle cx="420" cy="60" r="40" fill="#0A93D1"/><circle cx="340" cy="90" r="30" fill="#E30613"/><circle cx="500" cy="90" r="30" fill="#FFC20E"/></svg>`;
  const cs = await coloresDe(await sharp(Buffer.from(svg)).png().toBuffer());
  assert.deepEqual([...cs].sort(), ['#0A93D1', '#1E5B22', '#E30613', '#FFC20E']);
  const p = paletaDeLogo(cs, brief);
  assert.deepEqual([p.colores.marca, p.colores.acento, ...p.colores.extra].sort(), [...cs].sort());
});

test('logo reenviado, "muéstrame de nuevo" y volver a colores desde la letra (caso Tacuara 3-dic-2026)', async () => {
  const llamadas = [];
  const d = { ...deps, coloresLogo: async (u) => { llamadas.push(u); return u.includes('nuevo') ? ['#1D5B20', '#0894CF', '#D50518', '#F9BF17'] : ['#1D5B20']; },
    interpretar: async () => ({ accion: 'elegir', letra: 'A', respuesta: '' }) };
  let r = await atenderSeleccion({ brief, assets: [], inicio: true }, d);
  r = await atenderSeleccion({ brief: r.brief, assets: [], nuevosAssets: [{ clave: 'a1', tipo: 'foto_otro', url: 'https://x/logo.png' }] }, d);
  r = await atenderSeleccion({ brief: r.brief, assets: [{ tipo: 'logo' }], texto: 'más' }, d);
  assert.equal(r.brief.marca.seleccion.ronda_paleta, 1);
  // Manda otra vez su logo: se recalculan los colores y vuelve la primera imagen con la A de su logo.
  r = await atenderSeleccion({ brief: r.brief, assets: [{ tipo: 'logo' }], nuevosAssets: [{ clave: 'a2', tipo: 'foto_otro', url: 'https://x/logo-nuevo.png' }] }, d);
  assert.equal(r.brief.marca.seleccion.ronda_paleta, 0);
  assert.equal(r.brief.marca.seleccion.paletas.opciones[0].origen, 'logo');
  assert.deepEqual(r.brief.marca.seleccion.logo_colores.length, 4);
  assert.match(r.textos[0], /logo/);
  assert.equal(r.media.length, 1);
  // "muéstrame la primer opción de paletas de nuevo" NO elige: vuelve a mandar la imagen.
  r = await atenderSeleccion({ brief: r.brief, assets: [{ tipo: 'logo' }], texto: 'muestrame la primer opcion de paletas de nuevo' }, d);
  assert.equal(r.brief.marca.seleccion.paso, 'paleta');
  assert.equal(r.media.length, 1);
  // Elige la B, pasa a letras y desde ahí pide los colores otra vez: regresa a paletas sin paleta elegida.
  r = await atenderSeleccion({ brief: r.brief, assets: [{ tipo: 'logo' }], texto: 'B' }, d);
  assert.equal(r.brief.marca.seleccion.paso, 'fuente');
  r = await atenderSeleccion({ brief: r.brief, assets: [{ tipo: 'logo' }], texto: 'quiero cambiar los colores' }, d);
  assert.equal(r.brief.marca.seleccion.paso, 'paleta');
  assert.equal(r.brief.marca.paleta_elegida, undefined);
});

test('leerRespuesta: "cámbialo a C", "ponle la B", "usa la A" eligen', async () => {
  const { leerRespuesta } = await import('../src/generador/seleccion_marca.js');
  const o = { letras: ['A', 'B', 'C', 'D'], disenador: 'E' };
  assert.deepEqual(leerRespuesta('cámbialo a C', o), { tipo: 'letra', letra: 'C' });
  assert.deepEqual(leerRespuesta('ponle la B', o), { tipo: 'letra', letra: 'B' });
  assert.deepEqual(leerRespuesta('usa la A', o), { tipo: 'letra', letra: 'A' });
  assert.deepEqual(leerRespuesta('cambialo a la E', o), { tipo: 'disenador' });
  assert.equal(leerRespuesta('la A pero sin el negro', o).tipo, 'otro');
});
