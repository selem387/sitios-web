// Cobro y referidos en Ari 2 (15-dic-2026): la dirección y la liga de pago tras elegir propuesta; quién lo recomendó.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { procesarMensaje2 } from '../src/ari2/agente.js';

const json = (o) => ({ content: [{ type: 'text', text: JSON.stringify(o) }], usage: { input_tokens: 1, output_tokens: 1 } });
const pide = (...acciones) => json({ acciones, mensaje: '' });
const dice = (mensaje) => json({ acciones: [], mensaje, botones: [] });

function mundo(guion, brief) {
  const m = { e: { id: 'e1', usuario_id: 'web-u1', estado: 'en_curso', brief, metadata: { motor: 'ari2' } }, mensajes: [], eventos: [], vistos: [], resultados: [], recom: null, postcierre: [] };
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

test('con la propuesta elegida, guardar_direccion guarda el dominio y el sistema manda la liga de pago después del mensaje', async () => {
  const { m, deps } = mundo([pide({ herramienta: 'guardar_direccion', entrada: { tiene: true, direccion: 'https://www.cafe.mx/' } }), dice('Perfecto, aquí va tu liga.')], structuredClone(elegida));
  const r = await enviar(deps, 'ya me gusta, ya tengo cafe.mx');
  assert.equal(estado(m).cobro.estado, 'falta_direccion');
  assert.deepEqual(m.e.brief.tecnico, { quiere_dominio: true, tiene_dominio: true, dominio: 'cafe.mx' });
  assert.equal(m.e.brief.pago_pagina.estado, 'pendiente');
  assert.equal(r.respuestas.length, 2);
  assert.match(r.respuestas[1], /\/pg\/e1/);
  assert.doesNotMatch(r.respuestas[1], /\*/);
});

test('sin dirección propia también cobra; sin elegir propuesta no cobra', async () => {
  const a = mundo([pide({ herramienta: 'guardar_direccion', entrada: { sin_direccion: true } }), dice('Va.')], structuredClone(elegida));
  const r = await enviar(a.deps, 'no quiero dirección');
  assert.equal(a.m.e.brief.tecnico.quiere_dominio, false);
  assert.doesNotMatch(r.respuestas.at(-1), /para tu dirección/);
  const b = mundo([pide({ herramienta: 'guardar_direccion', entrada: { tiene: false, ideas: 'cafe' } }), dice('Primero elige.')], { negocio: { nombre: 'Café' } });
  const r2 = await enviar(b.deps, 'quiero pagar');
  assert.equal(b.m.resultados[0].ok, false);
  assert.equal(r2.respuestas.length, 1);
  assert.equal(b.m.e.brief.pago_pagina, undefined);
});

test('si el modelo copia la liga de pago, su mensaje se descarta y sale solo la del sistema', async () => {
  const { deps } = mundo([pide({ herramienta: 'guardar_direccion', entrada: { tiene: false, ideas: 'cafemerida' } }), dice('Paga aquí https://w.test/pg/e1')], structuredClone(elegida));
  const r = await enviar(deps, 'no tengo, quiero cafemerida');
  assert.equal(r.respuestas.length, 1);
  assert.match(r.respuestas[0], /pago único/);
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
