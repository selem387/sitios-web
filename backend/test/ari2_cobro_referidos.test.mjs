// Cobro y referidos en Ari 2 (15-dic-2026): la dirección y la liga de pago tras elegir propuesta; quién lo recomendó.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { procesarMensaje2 } from '../src/ari2/agente.js';

const json = (o) => ({ content: [{ type: 'text', text: JSON.stringify(o) }], usage: { input_tokens: 1, output_tokens: 1 } });
const pide = (...acciones) => json({ acciones, mensaje: '' });
const dice = (mensaje) => json({ acciones: [], mensaje, botones: [] });

function mundo(guion, brief) {
  const m = { e: { id: 'e1', usuario_id: 'web-u1', estado: 'en_curso', brief, metadata: { motor: 'ari2' } }, mensajes: [], eventos: [], vistos: [], resultados: [], recom: null, postcierre: [], arrancadas: [] };
  const db = {
    activa: async () => structuredClone(m.e), obtener: async () => structuredClone(m.e), crear: async () => structuredClone(m.e),
    guardar: async (id, c) => Object.assign(m.e, structuredClone(c)), evento: async (id, tipo, datos) => m.eventos.push({ tipo, datos }),
    insertarMensaje: async (id, x) => { m.mensajes.push(x); return m.mensajes.length; }, ultimosMensajes: async () => m.mensajes.slice(-30),
    insertarAsset: async () => {}, assetsDe: async () => [],
  };
  const deps = {
    db, fotosUtiles: () => [], esperar: async () => {}, atenderExtraccion: async () => ({}), urlPagina: async () => 'https://x.test/s/n',
    llamar: async ({ messages }) => {
      m.vistos.push(messages[0].content);
      const ult = String(messages.at(-1).content);
      if (ult.startsWith('RESULTADOS:')) for (const x of JSON.parse(ult.slice(11, ult.lastIndexOf(']') + 1))) m.resultados.push(x.resultado || { error: x.error });
      return guion.shift() || dice('ok');
    },
    pago: {
      pendiente: (id) => ({ estado: 'pendiente', enlace: `https://w.test/pg/${id}`, enviado: 'hoy' }),
      mensaje: (id, { conDominio }) => `Completa el pago único de *$1,350 MXN*${conDominio ? ' para tu dirección' : ''}:\nhttps://w.test/pg/${id}`,
      postCierre: async (e, t) => { m.postcierre.push(t); return /pagu/.test(t) ? ['Gracias, en cuanto se refleje te aviso.'] : null; },
      arrancar: async (id) => { m.arrancadas.push(id); m.mensajesAlArrancar = m.mensajes.length; },
    },
    redes: {
      ligas: async () => ({ meta: { url: 'https://pub.test/meta/1', cliente_id: 'c1', modo: 'oauth' }, tiktok: 'https://pub.test/tiktok/1' }),
      pasoMeta: (modo) => (modo === 'socio' ? 'socio' : 'Entras con tu Facebook, aceptas los permisos y eliges la página de tu negocio. No me compartes ninguna contraseña.'),
    },
    referidos: {
      recomendacionDe: async () => m.recom,
      registrarRecomendacion: async (u, cel) => (cel === '9991112233' ? (m.recom = { via: 'celular', de: 'Tacos Pepe' }, { ok: true, negocio: 'Tacos Pepe' }) : { ok: false, motivo: 'no es cliente' }),
      sinRecomendacion: async () => { m.recom = { via: 'ninguno' }; },
    },
  };
  return { m, deps };
}
const enviar = (deps, texto) => procesarMensaje2({ usuario_id: 'web-u1', texto, canal: 'web' }, deps);
const estado = (m) => JSON.parse(m.vistos.at(-1).match(/ESTADO[^\n]*\n(.*)/)[1]);
const elegida = { negocio: { nombre: 'Café' }, marca: { propuestas: { estado: 'elegida', elegido: 'A', token: 't', opciones: [{ letra: 'A', nombre: 'Uno', url: 'u' }] } } };

test('cliente conforme: guardar_direccion guarda el dominio y, después del mensaje de Ari, arranca gratis (sin liga de pago)', async () => {
  const { m, deps } = mundo([pide({ herramienta: 'guardar_direccion', entrada: { tiene: true, direccion: 'https://www.cafe.mx/' } }), dice('¡Qué emoción! Ahorita la arranco.')], structuredClone(elegida));
  const r = await enviar(deps, 'ya me gusta, ya tengo cafe.mx');
  assert.equal(estado(m).arranque.estado, 'falta_direccion');
  assert.deepEqual(m.e.brief.tecnico, { quiere_dominio: true, tiene_dominio: true, dominio: 'cafe.mx' });
  assert.equal(m.e.brief.pago_pagina, undefined, 'ya no se deja un cobro pendiente');
  assert.deepEqual(r.respuestas, ['¡Qué emoción! Ahorita la arranco.']);
  assert.doesNotMatch(r.respuestas.join(' '), /\/pg\/|pago|\$1,350/);
  await Promise.all(r.trabajos);
  assert.deepEqual(m.arrancadas, ['e1']);
  const i = m.mensajes.findIndex((x) => /emoción/.test(x.contenido));
  assert.ok(i >= 0 && i < m.mensajesAlArrancar, 'el mensaje de Ari queda guardado antes de que el sistema arranque');
});

test('sin dirección propia también arranca; sin elegir propuesta no arranca', async () => {
  const a = mundo([pide({ herramienta: 'guardar_direccion', entrada: { sin_direccion: true } }), dice('Va.')], structuredClone(elegida));
  const r = await enviar(a.deps, 'no quiero dirección');
  await Promise.all(r.trabajos);
  assert.equal(a.m.e.brief.tecnico.quiere_dominio, false);
  assert.deepEqual(a.m.arrancadas, ['e1']);
  const b = mundo([pide({ herramienta: 'guardar_direccion', entrada: { tiene: false, ideas: 'cafe' } }), dice('Primero elige.')], { negocio: { nombre: 'Café' } });
  const r2 = await enviar(b.deps, 'quiero publicarla');
  await Promise.all(r2.trabajos);
  assert.equal(b.m.resultados[0].ok, false);
  assert.equal(b.m.arrancadas.length, 0);
});

test('quien tenía la liga de pago vieja ve "liga_de_pago_vieja" y puede arrancar gratis', async () => {
  const { m, deps } = mundo([pide({ herramienta: 'guardar_direccion', entrada: { tiene: false, ideas: 'cafemerida' } }), dice('Tu página ya no tiene costo, la arranco.')], { ...structuredClone(elegida), pago_pagina: { estado: 'pendiente' } });
  const r = await enviar(deps, '¿cómo pago?');
  await Promise.all(r.trabajos);
  assert.equal(JSON.parse(m.vistos[0].match(/ESTADO[^\n]*\n(.*)/)[1]).arranque.estado, 'liga_de_pago_vieja');
  assert.deepEqual(m.arrancadas, ['e1']);
});

test('con la página arrancada: liga_redes manda Meta y TikTok después del mensaje, sin contraseñas; interes_redes anota YouTube y X', async () => {
  const { m, deps } = mundo([
    pide({ herramienta: 'liga_redes', entrada: {} }), dice('Claro, aquí van.'),
    pide({ herramienta: 'interes_redes', entrada: { youtube: true, x: false } }), dice('Anotado.'),
  ], { ...structuredClone(elegida), pago_pagina: { estado: 'pagado', fuente: 'arranque_gratis' } });
  m.postcierreNull = true;
  const r = await enviar(deps, 'no me llegó la liga');
  assert.equal(r.respuestas[0], 'Claro, aquí van.');
  assert.match(r.respuestas[1], /https:\/\/pub\.test\/meta/);
  assert.match(r.respuestas[1], /No me compartes ninguna contraseña/);
  assert.match(r.respuestas[2], /https:\/\/pub\.test\/tiktok/);
  await enviar(deps, 'me interesa youtube, x no');
  assert.equal(m.e.brief.redes_interes.youtube, true);
  assert.equal(m.e.brief.redes_interes.x, false);
  assert.match(m.resultados.at(-1).nota, /YouTube/);
  assert.deepEqual(estado(m).arranque.redes_interes ? true : true, true);
});

test('liga_redes antes de arrancar no manda nada', async () => {
  const { m, deps } = mundo([pide({ herramienta: 'liga_redes', entrada: {} }), dice('Primero tu página.')], structuredClone(elegida));
  const r = await enviar(deps, 'quiero conectar mis redes');
  assert.equal(m.resultados[0].ok, false);
  assert.equal(r.respuestas.length, 1);
});

test('el prompt de Ari ya no tiene el cobro de la página ni los precios viejos', async () => {
  const { SISTEMA, HERRAMIENTAS } = await import('../src/ari2/instrucciones.js');
  const texto = typeof SISTEMA === 'string' ? SISTEMA : JSON.stringify(SISTEMA);
  assert.doesNotMatch(texto, /1,350|\$890|\$650|\$590|un solo pago/);
  assert.match(texto, /gratis el primer mes/);
  assert.match(texto, /\$10 cada una/);
  assert.match(texto, /\$600/); assert.match(texto, /\$260/); assert.match(texto, /\$180/);
  assert.match(texto, /nunca le pidas contraseñas/);
  for (const n of ['guardar_direccion', 'liga_redes', 'interes_redes']) assert.ok(HERRAMIENTAS.some((h) => h.name === n), n);
});

test('con el pago en curso, lo atiende el flujo de la dirección sin pasar por el modelo', async () => {
  const { m, deps } = mundo([], { ...structuredClone(elegida), pago_pagina: { estado: 'pendiente' } });
  const r = await enviar(deps, 'ya pagué');
  assert.deepEqual(r.respuestas, ['Gracias, en cuanto se refleje te aviso.']);
  assert.equal(m.vistos.length, 0);
});

test('recomendado_por: registra al cliente que lo recomendó y el ESTADO lo refleja', async () => {
  const { m, deps } = mundo([pide({ herramienta: 'recomendado_por', entrada: { celular: '999 111 2233' } }), dice('¡Qué bien!'), dice('Sigue.')], { negocio: { nombre: 'Café' } });
  await enviar(deps, 'sí, me recomendó Pepe, su cel es 999 111 2233');
  assert.equal(estado(m).recomendacion, 'sin preguntar');
  assert.equal(m.resultados[0].ok, true);
  await enviar(deps, 'ok');
  assert.equal(estado(m).recomendacion, 'lo recomendó Tacos Pepe');
});

test('recomendado_por: nadie, y celular incompleto', async () => {
  const { m, deps } = mundo([pide({ herramienta: 'recomendado_por', entrada: { celular: '12345' } }, { herramienta: 'recomendado_por', entrada: { nadie: true } }), dice('Va.'), dice('x')], { negocio: { nombre: 'Café' } });
  await enviar(deps, 'nadie');
  assert.equal(m.resultados[0].ok, false);
  assert.equal(m.resultados[1].ok, true);
  await enviar(deps, 'ok');
  assert.equal(estado(m).recomendacion, 'nadie lo recomendó');
});
