// Pruebas de conversación de Ari 2: pláticas completas con un modelo de guion y servicios sustitutos.
// Comprueban lo que decide el CÓDIGO (validaciones, estado, trabajos en segundo plano), no la redacción del modelo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { procesarMensaje2, vigilarRedes, reanudar, trabajoMuerto } from '../src/ari2/agente.js';
import { filtrarDatos, faltaParaOpciones, trabajoOpciones } from '../src/ari2/herramientas.js';
import { conversar, leerRespuesta } from '../src/ari2/modelo.js';

const usa = (herramienta, entrada = {}) => ({ herramienta, entrada });
const json = (o) => ({ content: [{ type: 'text', text: JSON.stringify(o) }], usage: { input_tokens: 10, output_tokens: 5 } });
const pide = (...acciones) => json({ acciones, mensaje: '' });
const dice = (mensaje, botones = []) => json({ acciones: [], mensaje, botones });
const merge = (a, b) => { const o = { ...(a || {}) }; for (const [k, v] of Object.entries(b || {})) o[k] = v && typeof v === 'object' && !Array.isArray(v) ? merge(o[k], v) : v; return o; };

function mundo(guion = []) {
  const m = { entrevistas: new Map(), mensajes: [], assets: [], eventos: [], avisos: [], equipo: [], pedidos: [], vistos: [], resultados: [], extraccion: null, fallaOpciones: 0, editable: false };
  const db = {
    activa: async (u) => [...m.entrevistas.values()].find((e) => e.usuario_id === u && ['en_curso', 'pausada'].includes(e.estado)) || null,
    obtener: async (id) => { const e = m.entrevistas.get(id); return e ? structuredClone(e) : null; },
    crear: async (x) => { const e = { ...x, estado: 'en_curso', brief: {}, nombre: null }; m.entrevistas.set(x.id, e); return structuredClone(e); },
    guardar: async (id, c) => Object.assign(m.entrevistas.get(id), structuredClone(c)),
    evento: async (id, tipo, datos) => { m.eventos.push({ id, tipo, datos }); },
    insertarMensaje: async (id, x) => { m.mensajes.push({ entrevista_id: id, ...x }); return m.mensajes.length; },
    ultimosMensajes: async (id, n) => m.mensajes.filter((x) => x.entrevista_id === id).slice(-n),
    insertarAsset: async (id, a) => { m.assets.push({ entrevista_id: id, ...a }); return a; },
    assetsDe: async (id) => m.assets.filter((a) => a.entrevista_id === id),
    arquetipos: async () => [],
  };
  const deps = {
    db,
    llamar: async ({ messages }) => {
      // Lo que el modelo recibe: el primer mensaje trae el ESTADO; los siguientes, los resultados de sus herramientas.
      m.vistos.push(messages[0].content);
      const ult = String(messages.at(-1).content);
      if (ult.startsWith('RESULTADOS:')) for (const x of JSON.parse(ult.slice(11, ult.lastIndexOf(']') + 1))) m.resultados.push(x.resultado || { error: x.error });
      const paso = guion.shift();
      if (!paso) throw new Error('guion agotado');
      if (paso instanceof Error) throw paso;
      return paso;
    },
    mergeProfundo: merge,
    inferirArquetipo: () => ({ arquetipo: 'restaurante', subtipo: null }),
    fotosUtiles: (a) => a.filter((x) => x.usar !== false && String(x.tipo).startsWith('foto')),
    describirImagen: async () => ({ descripcion: 'platillo', tipo: 'foto_producto', calidad: 'buena' }),
    transcribirAudio: async () => ({ texto: 'hola' }),
    esperar: async () => {},
    pendientes: async () => [...m.entrevistas.keys()],
    fijarMarca: async (id, k, v) => { const e = m.entrevistas.get(id); e.brief = { ...e.brief, marca: { ...(e.brief.marca || {}), [k]: v } }; },
    avisar: async (id, textos, o) => { m.avisos.push({ id, textos, evento: o?.evento }); },
    avisarEquipo: async (asunto, texto, id) => { m.equipo.push({ asunto, id }); },
    atenderExtraccion: async (e, texto) => {
      if (texto) { m.extraccion = { ligas: texto, vueltas: 0 }; const brief = { ...e.brief, redes_extraccion: { id: 'x1', estado: 'en_curso', aplicada: false } }; m.entrevistas.get(e.id).brief = brief; return { brief }; }
      if (!m.extraccion) return {};
      if (++m.extraccion.vueltas < 2) return { brief: e.brief };
      await db.insertarAsset(e.id, { clave: 'r1', tipo: 'foto_local', usar: true });
      const brief = { ...e.brief, contacto: { ...(e.brief.contacto || {}), whatsapp: '529991112233' }, redes_extraccion: { id: 'x1', estado: 'lista', aplicada: true, resumen: 'logo y 1 foto' } };
      m.entrevistas.get(e.id).brief = brief;
      return { brief, nota: 'Encontré logo y fotos' };
    },
    iniciarPropuestas: async (e, brief) => {
      if (m.fallaOpciones-- > 0) throw new Error('render caído');
      const opciones = ['A', 'B'].map((l) => ({ letra: l, nombre: `Diseño ${l}`, url: `https://x.test/p/tok/${l}`, paleta: { bg: l === 'A' ? '#ffffff' : '#0b3d2e', primary: '#ff5500' } }));
      return { brief: { ...brief, marca: { ...brief.marca, propuestas: { estado: 'mostradas', token: 'tok', opciones } } }, responder: { textos: ['Aquí están tus opciones', ...opciones.map((o) => o.url)] } };
    },
    atenderPropuestas: async (e, brief, { texto }) => {
      const L = texto.match(/opción (\w)/)[1];
      m.editable = true;
      return { brief: { ...brief, marca: { ...brief.marca, propuestas: { ...brief.marca.propuestas, estado: 'elegida', elegido: L } } }, responder: { textos: [`Vamos con la ${L}`] } };
    },
    paginaEditable: async () => m.editable,
    cambiarOpcion: async (e, letra) => { if (m.sinCambio) return null; const brief = { ...e.brief, marca: { ...e.brief.marca, propuestas: { ...e.brief.marca.propuestas, elegido: letra } } }; m.entrevistas.get(e.id).brief = brief; return brief; },
    registrarPedido: async (id, p) => { m.pedidos.push(p); return { nuevo: true }; },
    urlPagina: async () => 'https://x.test/s/negocio',
    accesoPanel: async () => (m.sinPanel ? null : { pagina: 'https://x.test/s/negocio', panel: 'https://x.test/s/negocio/admin/llave/SECRETA' }),
  };
  return { m, deps };
}
const enviar = (deps, texto, extra = {}) => procesarMensaje2({ usuario_id: 'web-prueba-0001', texto, canal: 'web', ...extra }, deps);
const estadoVisto = (m) => JSON.parse(m.vistos.at(-1).match(/ESTADO[^\n]*\n(.*)/)[1]);

test('camino completo: 3 datos → redes → opciones solas → elegir → cambio', async () => {
  const { m, deps } = mundo([
    dice('¡Hola! Soy tu asistente para crear tu página web. ¿Cómo se llama tu negocio y a qué se dedica?'),
    pide(usa('guardar_datos', { datos: { negocio: { nombre: 'Tacos El Güero', giro_texto: 'taquería' } } }), usa('leer_redes', { instagram: '@tacosguero' })),
    pide(usa('generar_opciones')),
    dice('Con esto ya te puedo enseñar opciones. Si ya tienes colores o un estilo en mente, dímelo y los uso.'),
    pide(usa('elegir_opcion', { letra: 'b' })),
    dice('¡Va la B! ¿Le cambiamos algo?', ['Sí, cámbiale', 'Así está bien', 'x', 'y', 'de más']),
    pide(usa('pedir_cambio', { pedido: 'que el título diga "Los mejores tacos de Mérida"' })),
    dice('Ya lo estoy cambiando; en un par de minutos te llega la liga.'),
  ]);
  const r1 = await enviar(deps, 'Hola');
  assert.equal(r1.motor, 'ari2');
  assert.equal(r1.total_pasos, 0, 'sin "Paso X de 12"');
  assert.deepEqual(estadoVisto(m).falta_para_opciones, ['nombre del negocio', 'a qué se dedica', 'sus redes (Facebook o Instagram) o fotos']);

  const r2 = await enviar(deps, 'Tacos El Güero, es una taquería. Mi insta es @tacosguero');
  assert.match(m.extraccion.ligas, /instagram\.com\/tacosguero/, 'el @usuario se vuelve liga');
  assert.equal(m.resultados.at(-1).estado, 'esperando_redes', 'no genera sin material: espera a que se lean las redes');
  assert.equal(m.avisos.length, 0);
  // En segundo plano: terminan de leerse las redes y las opciones salen solas, sin que el cliente escriba.
  await Promise.all(r2.trabajos);
  const e = [...m.entrevistas.values()][0];
  await vigilarRedes(e.id, deps); // segunda pasada del vigilante (el sustituto termina a la segunda consulta)
  await new Promise((ok) => setTimeout(ok, 5));
  assert.equal(e.brief.marca.propuestas.estado, 'mostradas');
  assert.equal(e.brief.marca.estilo, 'calido', 'estilo deducido del giro');
  assert.equal(e.brief.objetivo.principal, 'me_contacten_whatsapp');
  assert.equal(m.avisos.at(-1).evento, 'opciones_enviadas');
  assert.ok(m.avisos.at(-1).textos.includes('https://x.test/p/tok/B'), 'las ligas llegan completas');

  const r3 = await enviar(deps, 'me late la b');
  assert.equal(estadoVisto(m).opciones.estado, 'mostradas');
  assert.equal(e.brief.marca.propuestas.elegido, 'B');
  assert.equal(r3.respuestas.length, 3, 'al elegir se entrega el acceso con mensajes fijos');
  assert.match(r3.respuestas[0], /Quedó la opción B · Diseño B.*vista previa[\s\S]*https:\/\/x\.test\/s\/negocio/);
  assert.match(r3.respuestas[1], /admin\/llave\/SECRETA[\s\S]*no la compartas/);
  assert.match(r3.respuestas[2], /dirección propia de tu página la vemos después/);
  assert.deepEqual(r3.botones, []);
  assert.ok(m.eventos.some((x) => x.tipo === 'acceso_entregado'));
  assert.equal(m.mensajes.filter((x) => x.rol === 'agente').slice(-3)[1].contenido, r3.respuestas[1], 'los mensajes de entrega quedan en el historial');
  assert.deepEqual(Object.keys(estadoVisto(m).opciones.lista[0]), ['letra', 'nombre', 'liga'], 'sin colores: no coinciden con lo que se ve');
  assert.deepEqual(r3.acciones, [{ n: 'elegir_opcion', ok: true }]);
  assert.equal(m.resultados.find((x) => x.opcion === 'B').pagina, 'https://x.test/s/negocio');

  await enviar(deps, 'cámbiale el título a "Los mejores tacos de Mérida"');
  assert.equal(m.pedidos.length, 1);
  assert.match(m.pedidos[0].texto, /Los mejores tacos de Mérida/);
  assert.equal(estadoVisto(m).pagina, 'https://x.test/s/negocio');
});

test('sin los 3 datos no se generan opciones y el modelo recibe qué falta', async () => {
  const { m, deps } = mundo([pide(usa('generar_opciones')), dice('¿Cómo se llama tu negocio?'), dice('¿Cómo se llama tu negocio?')]);
  await enviar(deps, 'quiero mi página ya');
  assert.equal(m.resultados[0].ok, false);
  assert.deepEqual(m.resultados[0].falta, ['nombre del negocio', 'a qué se dedica', 'sus redes (Facebook o Instagram) o fotos']);
  assert.equal(m.avisos.length, 0);
});

test('con fotos mandadas por el chat se generan de inmediato', async () => {
  const { m, deps } = mundo([pide(usa('guardar_datos', { datos: { negocio: { nombre: 'Estética Luz', giro_texto: 'estética' } } })), pide(usa('generar_opciones')), dice('Ya las preparo.')]);
  const r = await enviar(deps, 'Estética Luz, estética', { media: [{ url: 'https://x.test/f1.jpg', mime: 'image/jpeg' }] });
  assert.equal(m.resultados.at(-1).estado, 'preparando');
  await Promise.all(r.trabajos);
  assert.equal(m.avisos.at(-1).evento, 'opciones_enviadas');
});

test('el modelo no puede escribir lo que lleva el sistema', async () => {
  const f = filtrarDatos({ negocio: { nombre: 'X', arquetipo: 'tienda' }, marca: { propuestas: { estado: 'elegida' }, estilo: 'lujo' }, pago_pagina: { pagado: true }, no_tiene: ['logo'] });
  assert.deepEqual(f.limpio, { negocio: { nombre: 'X' }, marca: { estilo: 'lujo' } });
  assert.deepEqual(f.descartado.sort(), ['marca.propuestas', 'negocio.arquetipo', 'pago_pagina']);
});

test('"no tengo fotos" cuenta como material resuelto; redes leyéndose, no', () => {
  const base = { negocio: { nombre: 'X', giro_texto: 'y' } };
  assert.deepEqual(faltaParaOpciones({ ...base, fotos: { sin_fotos: true } }, []), []);
  assert.deepEqual(faltaParaOpciones({ ...base, redes_extraccion: { estado: 'en_curso', aplicada: false } }, []), ['espera_redes']);
});

test('elegir una letra que no existe no cambia nada y devuelve las disponibles', async () => {
  const { m, deps } = mundo([pide(usa('guardar_datos', { datos: { negocio: { nombre: 'N', giro_texto: 'g' }, fotos: { sin_fotos: true } } })), pide(usa('generar_opciones')), dice('ok'), pide(usa('elegir_opcion', { letra: 'Z' })), dice('Esa no la tengo'), dice('Esa no la tengo')]);
  const r = await enviar(deps, 'N, g, no tengo fotos');
  await Promise.all(r.trabajos);
  await enviar(deps, 'la Z');
  const res = m.resultados.at(-1);
  assert.equal(res.ok, false);
  assert.deepEqual(res.opciones.map((o) => o.letra), ['A', 'B']);
  assert.equal([...m.entrevistas.values()][0].brief.marca.propuestas.estado, 'mostradas');
});

test('pedir un cambio sin haber elegido opción se rechaza con el motivo', async () => {
  const { m, deps } = mundo([pide(usa('pedir_cambio', { pedido: 'más grande el logo' })), dice('¿A cuál opción?'), dice('¿A cuál opción?')]);
  await enviar(deps, 'haz más grande el logo');
  assert.equal(m.resultados[0].ok, false);
  assert.equal(m.pedidos.length, 0);
});

test('si las opciones fallan dos veces: aviso al cliente sin pedirle nada y aviso a Sebastián', async () => {
  const { m, deps } = mundo();
  const e = await deps.db.crear({ id: 'e1', usuario_id: 'web-prueba-0002', metadata: { motor: 'ari2' } });
  m.fallaOpciones = 2;
  const r = await trabajoOpciones(e.id, deps);
  assert.equal(r.ok, false);
  assert.equal(m.avisos[0].evento, 'opciones_retrasadas');
  assert.doesNotMatch(m.avisos[0].textos[0], /escr[ií]beme/i);
  assert.equal(m.equipo.length, 1);
  assert.equal(m.entrevistas.get('e1').brief.marca.opciones_trabajo.estado, 'fallo');
});

test('una falla del modelo no deja al cliente sin respuesta ni con botones', async () => {
  const { m, deps } = mundo([new Error('529 overloaded')]);
  const r = await enviar(deps, 'hola');
  assert.match(r.respuestas[0], /problema técnico/);
  assert.deepEqual(r.botones, []);
  assert.ok(m.eventos.some((x) => x.tipo === 'ari2_error'));
});

test('ciclo: el error de una acción le llega al modelo y hay tope de vueltas', async () => {
  const vistos = [];
  const guion = [pide(usa('truena')), dice('No se pudo')];
  const r = await conversar({ system: 's', tools: [{ name: 'truena', description: 'd', input_schema: {} }], messages: [{ role: 'user', content: 'x' }], ejecutar: async () => { throw new Error('sin servicio'); }, llamar: async ({ messages }) => { vistos.push(messages.at(-1)); return guion.shift(); } });
  assert.equal(r.texto, 'No se pudo');
  assert.match(vistos[1].content, /"veredicto":"NO SE HIZO","error":"sin servicio"/);
  const sinFin = await conversar({ system: 's', tools: [], messages: [{ role: 'user', content: 'x' }], ejecutar: async () => ({}), llamar: async () => pide(usa('a')), maxVueltas: 3 });
  assert.equal(sinFin.tope, true);
  assert.ok(sinFin.texto.length > 0);
});

test('texto libre del modelo nunca llega al cliente: se pide JSON otra vez y, si insiste, se reporta falla', async () => {
  const libre = { content: [{ type: 'text', text: '¡Listo! Ya guardé todo y tus opciones van en camino.' }] };
  const { m, deps } = mundo([libre, dice('¿Cómo se llama tu negocio?')]);
  const r = await enviar(deps, 'hola');
  assert.equal(r.respuestas[0], '¿Cómo se llama tu negocio?');
  const dos = mundo([libre, libre]);
  const r2 = await enviar(dos.deps, 'hola');
  assert.match(r2.respuestas[0], /problema técnico/);
  assert.doesNotMatch(r2.respuestas[0], /van en camino/);
});

test('la respuesta se lee aunque venga con ``` o texto alrededor; mensaje con acciones se ignora hasta tener resultados', () => {
  const r = leerRespuesta('Claro:\n```json\n{"acciones":[{"herramienta":"guardar_datos","entrada":{"datos":{}}}],"mensaje":"Ya lo guardé"}\n```');
  assert.equal(r.acciones[0].herramienta, 'guardar_datos');
  assert.equal(leerRespuesta('hola'), null);
  assert.equal(leerRespuesta('{"acciones":[],"mensaje":""}'), null);
});

test('la palabra de arranque del chat ("pagina") no se guarda como mensaje del cliente', async () => {
  const { m, deps } = mundo([dice('¡Hola! Soy tu asistente para crear tu página web. ¿Cómo se llama tu negocio?')]);
  const r = await enviar(deps, 'pagina');
  assert.equal(m.mensajes.filter((x) => x.rol === 'cliente').length, 0);
  assert.match(m.vistos[0], /Es su primer mensaje/);
  assert.equal(r.respuestas.length, 1);
});

const conOpciones = async (guionExtra) => {
  const w = mundo([pide(usa('guardar_datos', { datos: { negocio: { nombre: 'N', giro_texto: 'g' }, fotos: { sin_fotos: true } } })), pide(usa('generar_opciones')), dice('ok'), ...guionExtra]);
  const r = await enviar(w.deps, 'N, g, no tengo fotos');
  await Promise.all(r.trabajos);
  return w;
};

test('cambiar de opción después de elegir pasa la página al otro diseño', async () => {
  const { m, deps } = await conOpciones([pide(usa('elegir_opcion', { letra: 'A' })), dice('Va la A'), pide(usa('elegir_opcion', { letra: 'B' })), dice('Listo, ahora va la B')]);
  await enviar(deps, 'la A');
  await enviar(deps, 'no, mejor la B');
  const res = m.resultados.at(-1);
  assert.equal(res.ok, true);
  assert.equal(res.antes, 'A');
  assert.equal([...m.entrevistas.values()][0].brief.marca.propuestas.elegido, 'B');
});

test('si una acción falla, el mensaje del modelo pasa revisión y no sale la versión que decía que sí se hizo', async () => {
  const { m, deps } = await conOpciones([pide(usa('elegir_opcion', { letra: 'A' })), dice('Va la A'), pide(usa('elegir_opcion', { letra: 'B' })), dice('¡Ya está lista la opción B!'), dice('No pude cambiarla a la B; sigues con la A. ¿Lo intento otra vez?')]);
  await enviar(deps, 'la A');
  m.sinCambio = true;
  const r = await enviar(deps, 'mejor la B');
  assert.match(r.respuestas[0], /No pude cambiarla/);
  assert.match(m.vistos.length && String(r.acciones[0].motivo), /Sigue con la A/);
  assert.equal([...m.entrevistas.values()][0].brief.marca.propuestas.elegido, 'A');
});

test('una acción repetida no se vuelve a ejecutar y el cliente sí recibe respuesta', async () => {
  let veces = 0;
  const g = pide(usa('guardar_datos', { datos: { negocio: { nombre: 'X' } } }));
  const guion = [g, g, g, dice('¿Qué vendes?')];
  const r = await conversar({ system: 's', tools: [], messages: [{ role: 'user', content: 'x' }], ejecutar: async () => { veces++; return { ok: true }; }, llamar: async () => guion.shift() });
  assert.equal(veces, 1);
  assert.equal(r.texto, '¿Qué vendes?');
});

test('el mensaje nuevo del cliente va aparte de la plática, y fotos que no sirven no cuentan como material', async () => {
  const { m, deps } = mundo([dice('¿Cómo se llama?'), dice('Sí llegaron'), dice('Sí, me llegaron 3 fotos')]);
  await enviar(deps, 'hola');
  await enviar(deps, '¿sí te llegaron mis fotos?');
  const v = m.vistos.at(-2);
  assert.match(m.vistos.at(-1), /EL CLIENTE ESCRIBIÓ: ¿sí te llegaron mis fotos\?/, 'una pregunta del cliente pasa por el revisor');
  assert.match(v, /MENSAJE NUEVO DEL CLIENTE \(esto es lo que contestas\):\n¿sí te llegaron mis fotos\?/);
  assert.doesNotMatch(v.split('MENSAJE NUEVO')[0], /sí te llegaron/);
  const base = { negocio: { nombre: 'X', giro_texto: 'y' } }, malas = [{ tipo: 'captura', usar: false }];
  const util = (a) => a.filter((x) => x.usar !== false && String(x.tipo).startsWith('foto'));
  assert.match(faltaParaOpciones(base, malas, util)[0], /no sirven/);
  assert.deepEqual(faltaParaOpciones({ ...base, fotos: { sin_mas: true } }, malas, util), []);
});

test('una acción que falló se puede reintentar en el mismo turno ya corregido lo que faltaba', async () => {
  const { m, deps } = mundo([
    pide(usa('guardar_datos', { datos: { negocio: { nombre: 'N', giro_texto: 'g' } } }), usa('generar_opciones')),
    pide(usa('guardar_datos', { datos: { fotos: { sin_fotos: true } } }), usa('generar_opciones')),
    dice('Ya las preparo.'),
  ]);
  const r = await enviar(deps, 'N, g, y no tengo fotos');
  assert.deepEqual(r.acciones.map((a) => [a.n, a.ok]), [['guardar_datos', true], ['generar_opciones', false], ['guardar_datos', true], ['generar_opciones', true]]);
  assert.equal(r.revisado, false, 'lo que falló se logró después: no hay nada que corregir');
  await Promise.all(r.trabajos);
  assert.equal(m.avisos.at(-1).evento, 'opciones_enviadas');
});

test('el revisor corrige un borrador que afirma algo que no se logró, y quita los botones', async () => {
  const { m, deps } = mundo([
    pide(usa('guardar_datos', { datos: { negocio: { nombre: 'N', giro_texto: 'g' } } }), usa('generar_opciones')),
    dice('¡Listo! Ya empecé a preparar tus opciones.', ['Ok']),
    json({ mensaje: 'Para preparar tus opciones me faltan fotos de tu negocio o tus redes. ¿Tienes alguna?' }),
  ]);
  const r = await enviar(deps, 'N, g');
  assert.match(r.respuestas[0], /me faltan fotos/);
  assert.equal(r.revisado, true);
  assert.deepEqual(r.botones, []);
  assert.match(m.vistos.at(-1), /NO SE LOGRÓ: generar_opciones/);
});

test('al arrancar las opciones el cliente recibe el aviso fijo acordado, no la redacción del modelo', async () => {
  const { deps } = mundo([pide(usa('guardar_datos', { datos: { negocio: { nombre: 'N', giro_texto: 'g' }, fotos: { sin_fotos: true } } }), usa('generar_opciones')), dice('¡Listo! ¿Tienes WhatsApp?', ['Sí'])]);
  const r = await enviar(deps, 'N, g, no tengo fotos');
  assert.match(r.respuestas[0], /Si ya tienes colores o un estilo en mente, dímelo y los uso\./);
  assert.match(r.respuestas[0], /imágenes de ejemplo/);
  assert.match(r.respuestas[0], /no tienes que escribir nada/);
  assert.deepEqual(r.botones, []);
});

test('ninguna le convence: opciones nuevas con su comentario, en segundo plano y con aviso', async () => {
  const { m, deps } = await conOpciones([pide(usa('opciones_nuevas', { comentario: 'x' })), dice('¿Qué te gustaría distinto?'), dice('¿Qué te gustaría distinto?'), pide(usa('opciones_nuevas', { comentario: 'más alegre y con rojo' })), dice('Va, te preparo otras.')]);
  deps.atenderPropuestas = async (e, brief, { texto, forzar }) => {
    assert.equal(brief.marca.propuestas.estado, 'rechazadas'); assert.equal(forzar, true);
    const opciones = [{ letra: 'C', nombre: 'Diseño C', url: 'https://x.test/p/tok2/C' }];
    return { brief: { ...brief, marca: { ...brief.marca, colores: ['rojo'], propuestas: { estado: 'mostradas', token: 'tok2', opciones, ronda: 1 } } }, responder: { textos: [`Con "${texto}" te preparé una nueva`, opciones[0].url] } };
  };
  const r1 = await enviar(deps, 'ninguna me gusta');
  assert.equal(r1.acciones[0].ok, false, 'sin saber qué quiere distinto no se generan');
  const r2 = await enviar(deps, 'algo más alegre y con rojo');
  assert.equal(r2.acciones[0].estado, 'preparando');
  await Promise.all(r2.trabajos);
  const e = [...m.entrevistas.values()][0];
  assert.deepEqual(e.brief.marca.propuestas.opciones.map((o) => o.letra), ['C']);
  assert.deepEqual(e.brief.marca.colores, ['rojo']);
  assert.equal(m.avisos.at(-1).evento, 'opciones_enviadas');
  assert.match(m.avisos.at(-1).textos[0], /más alegre y con rojo/);
});

test('botones: máximo 4, o 6 si son letras de opción', async () => {
  const { deps } = mundo([dice('¿Cuál?', ['Sí, cámbiale', 'Así está bien', 'x', 'y', 'de más']), dice('¿Cuál?', ['K', 'N', 'M', 'R', 'L', 'O', 'P'])]);
  assert.deepEqual((await enviar(deps, 'hola')).botones, ['Sí, cámbiale', 'Así está bien', 'x', 'y']);
  assert.deepEqual((await enviar(deps, 'a ver')).botones, ['K', 'N', 'M', 'R', 'L', 'O']);
});

test('pedir otra vez el acceso lo reenvía; sin diseño elegido no hay panel que mandar', async () => {
  const { m, deps } = await conOpciones([pide(usa('mandar_acceso')), dice('Primero elige tu diseño'), dice('Primero elige tu diseño'), pide(usa('elegir_opcion', { letra: 'A' })), dice('x'), pide(usa('mandar_acceso')), dice('Claro, aquí van otra vez.'), dice('Claro, aquí van otra vez.')]);
  const r0 = await enviar(deps, 'pásame mi panel');
  assert.equal(r0.acciones[0].ok, false);
  assert.equal(r0.respuestas.length, 1);
  await enviar(deps, 'la A');
  const r = await enviar(deps, 'perdí la liga de mi panel');
  assert.equal(r.respuestas.length, 3, 'la respuesta del modelo va primero y las ligas después');
  assert.equal(r.respuestas[0], 'Claro, aquí van otra vez.');
  assert.match(r.respuestas[1], /otra vez la vista previa/);
  assert.match(r.respuestas[2], /admin\/llave\/SECRETA/);
});

test('reenvío: si el modelo ya copió la llave del panel, no se manda dos veces', async () => {
  const { deps } = await conOpciones([pide(usa('elegir_opcion', { letra: 'A' })), dice('x'), pide(usa('mandar_acceso')), dice('Claro: https://x.test/s/negocio/admin/llave/COPIADA')]);
  await enviar(deps, 'la A');
  const r = await enviar(deps, 'perdí mi panel');
  assert.equal(r.respuestas.length, 2);
  assert.ok(r.respuestas.every((t) => !/COPIADA/.test(t)));
});

test('leer redes basta para que lleguen las opciones, aunque el modelo no pida prepararlas (caso La Tranquera)', async () => {
  const { m, deps } = mundo([pide(usa('guardar_datos', { datos: { negocio: { nombre: 'La Tranquera', giro_texto: 'restaurante argentino' } } })), dice('¿Tienes redes?'), pide(usa('leer_redes', { instagram: 'https://www.instagram.com/latrankeraa?x=1' })), dice('Ya estoy leyendo tu Instagram. En unos minutos te mando tus opciones.')]);
  await enviar(deps, 'Restaurant argentino La Tranquera');
  const r = await enviar(deps, 'https://www.instagram.com/latrankeraa?x=1');
  assert.deepEqual(r.acciones.map((a) => a.n), ['leer_redes']);
  await Promise.all(r.trabajos);
  await new Promise((ok) => setTimeout(ok, 5));
  assert.equal(m.avisos.at(-1)?.evento, 'opciones_enviadas');
  assert.equal([...m.entrevistas.values()][0].brief.marca.propuestas.estado, 'mostradas');
});

test('tras un reinicio se retoman las redes leídas sin opciones y las opciones que quedaron a medias', async () => {
  const { m, deps } = mundo();
  const base = { negocio: { nombre: 'N', giro_texto: 'g' } };
  const a = await deps.db.crear({ id: 'a', usuario_id: 'tg-1', metadata: { motor: 'ari2' } });
  await deps.db.guardar('a', { brief: { ...base, redes_extraccion: { estado: 'lista', aplicada: true } } });
  await deps.db.insertarAsset('a', { clave: 'r1', tipo: 'foto_local', usar: true });
  await deps.db.crear({ id: 'b', usuario_id: 'tg-2', metadata: { motor: 'ari2' } });
  await deps.db.guardar('b', { brief: { ...base, fotos: { sin_fotos: true }, marca: { opciones_trabajo: { estado: 'en_proceso', desde: new Date(Date.now() - 30 * 60000).toISOString() } } } });
  await deps.db.crear({ id: 'c', usuario_id: 'tg-3', metadata: { motor: 'ari2' } });
  await deps.db.guardar('c', { brief: { ...base, redes_extraccion: { estado: 'error', aplicada: true } } });
  await deps.db.crear({ id: 'd', usuario_id: 'web-4', metadata: {} });
  await deps.db.guardar('d', { brief: { ...base, redes_extraccion: { estado: 'lista', aplicada: true } } });
  const h = await reanudar(deps);
  await new Promise((ok) => setTimeout(ok, 10));
  assert.deepEqual(h, [['a', 'lanzadas'], ['b', 'relanzadas'], ['c', 'sin_material']]);
  assert.deepEqual(m.avisos.map((x) => [x.id, x.evento]).sort(), [['a', 'opciones_enviadas'], ['b', 'opciones_enviadas'], ['c', 'redes_sin_fotos']]);
  assert.match(m.avisos.find((x) => x.id === 'c').textos[0], /No pude leer tus redes[\s\S]*imágenes de ejemplo/);
  assert.deepEqual(await reanudar(deps), [], 'la segunda pasada no repite nada');
});

test('tras un reinicio se retoman las opciones nuevas que quedaron a medias, con el comentario del cliente', async () => {
  const { m, deps } = mundo();
  const hace = (min) => new Date(Date.now() - min * 60000).toISOString();
  const marca = (t) => ({ negocio: { nombre: 'N', giro_texto: 'g' }, marca: { propuestas: { estado: 'mostradas', opciones: [{ letra: 'B', url: 'u' }] }, opciones_trabajo: t } });
  await deps.db.crear({ id: 'n1', usuario_id: 'tg-1', metadata: { motor: 'ari2' } });
  await deps.db.guardar('n1', { brief: marca({ estado: 'en_proceso', nuevas: true, desde: hace(90), comentario: 'parrillada de fondo' }) });
  await deps.db.crear({ id: 'n2', usuario_id: 'tg-2', metadata: { motor: 'ari2' } });
  await deps.db.guardar('n2', { brief: marca({ estado: 'en_proceso', nuevas: true, desde: hace(90) }) });
  await deps.db.crear({ id: 'n3', usuario_id: 'tg-3', metadata: { motor: 'ari2' } });
  await deps.db.guardar('n3', { brief: marca({ estado: 'en_proceso', nuevas: true, desde: hace(2), comentario: 'x' }) });
  deps.ultimoComentarioNuevas = async (id) => (id === 'n2' ? 'más rojo' : null);
  const pedidos = [];
  deps.atenderPropuestas = async (e, brief, { texto }) => { pedidos.push([e.id, texto]); return { brief: { ...brief, marca: { ...brief.marca, propuestas: { estado: 'mostradas', opciones: [{ letra: 'C', url: 'u2' }] } } }, responder: { textos: ['nuevas'] } }; };
  const h = await reanudar(deps);
  await new Promise((ok) => setTimeout(ok, 10));
  assert.deepEqual(h, [['n1', 'nuevas_relanzadas'], ['n2', 'nuevas_relanzadas']], 'la que lleva 2 minutos sigue en su trabajo');
  assert.deepEqual(pedidos.sort(), [['n1', 'parrillada de fondo'], ['n2', 'más rojo']]);
  assert.deepEqual(m.avisos.map((x) => [x.id, x.evento]).sort(), [['n1', 'opciones_enviadas'], ['n2', 'opciones_enviadas']]);
  assert.deepEqual(await reanudar(deps), [], 'ya terminadas, no se repiten');
});

test('latido: un trabajo que dejó de latir se da por muerto en minutos; uno que late, no', () => {
  const ahora = Date.now(), iso = (min) => new Date(ahora - min * 60000).toISOString();
  const b = (desde, latido) => ({ marca: { opciones_trabajo: { estado: 'en_proceso', desde: iso(desde) }, ...(latido !== undefined ? { opciones_latido: iso(latido) } : {}) } });
  const V = 12 * 60000;
  assert.equal(trabajoMuerto(b(5, 2), V, ahora), true, 'empezó hace 5 min y dejó de latir hace 2: murió (reinicio)');
  assert.equal(trabajoMuerto(b(5, 0.3), V, ahora), false, 'latió hace 20 s: sigue vivo');
  assert.equal(trabajoMuerto(b(5, 30), V, ahora), false, 'latido de un trabajo anterior: se usa el criterio viejo');
  assert.equal(trabajoMuerto(b(20, 30), V, ahora), true);
  assert.equal(trabajoMuerto(b(5), V, ahora), false, 'sin latido y reciente');
  assert.equal(trabajoMuerto({ marca: { opciones_trabajo: { estado: 'listo', desde: iso(60) } } }, V, ahora), false);
});

test('el trabajo de opciones late mientras corre', async () => {
  const { m, deps } = mundo();
  await deps.db.crear({ id: 'l1', usuario_id: 'tg-1', metadata: { motor: 'ari2' } });
  await deps.db.guardar('l1', { brief: { negocio: { nombre: 'N', giro_texto: 'g' }, marca: { propuestas: { estado: 'mostradas', opciones: [{ letra: 'B', url: 'u' }] }, opciones_trabajo: { estado: 'en_proceso', nuevas: true, desde: new Date().toISOString() } } } });
  let latidoDurante = null;
  deps.atenderPropuestas = async (e, brief) => { latidoDurante = m.entrevistas.get('l1').brief.marca.opciones_latido; return { brief: { ...brief, marca: { ...brief.marca, propuestas: { estado: 'mostradas', opciones: [{ letra: 'C', url: 'u2' }] } } }, responder: { textos: ['x'] } }; };
  const { trabajoNuevas } = await import('../src/ari2/herramientas.js');
  await trabajoNuevas('l1', 'más rojo', deps);
  assert.ok(latidoDurante && Date.now() - new Date(latidoDurante).getTime() < 5000);
});

test('/reintentar: relanza las opciones nuevas atoradas sin pasar por el modelo; si siguen vivas o ya llegaron, lo dice', async () => {
  const { m, deps } = mundo();
  const hace = (min) => new Date(Date.now() - min * 60000).toISOString();
  const base = (t, extra = {}) => ({ negocio: { nombre: 'N', giro_texto: 'g' }, marca: { propuestas: { estado: 'mostradas', opciones: [{ letra: 'B', url: 'u' }] }, opciones_trabajo: t, ...extra } });
  const e = await deps.db.crear({ id: 'r1', usuario_id: 'web-prueba-0001', metadata: { motor: 'ari2' } });
  await deps.db.guardar('r1', { brief: base({ estado: 'en_proceso', nuevas: true, desde: hace(10), comentario: 'parrillada de fondo' }, { opciones_latido: hace(8) }) });
  const pedidos = [];
  deps.atenderPropuestas = async (en, brief, { texto }) => { pedidos.push(texto); return { brief: { ...brief, marca: { ...brief.marca, propuestas: { estado: 'mostradas', opciones: [{ letra: 'C', url: 'u2' }] } } }, responder: { textos: ['nuevas'] } }; };
  let r = await enviar(deps, '/reintentar');
  assert.match(r.respuestas[0], /volví a preparar tus opciones nuevas/);
  await new Promise((ok) => setTimeout(ok, 10));
  assert.deepEqual(pedidos, ['parrillada de fondo']);
  assert.equal(m.avisos.at(-1)?.evento, 'opciones_enviadas');
  r = await enviar(deps, 'reintentar');
  assert.match(r.respuestas[0], /No hay nada atorado/);
  await deps.db.guardar('r1', { brief: base({ estado: 'en_proceso', nuevas: true, desde: hace(1), comentario: 'x' }, { opciones_latido: hace(0.2) }) });
  r = await enviar(deps, '/reintentar');
  assert.match(r.respuestas[0], /se están preparando en este momento/);
  assert.equal(pedidos.length, 1, 'no se duplica un trabajo vivo');
});

test('pedir leer otra vez las mismas redes dice lo que salió, no "leyendo"', async () => {
  const { m, deps } = mundo([pide(usa('leer_redes', { instagram: '@x' })), dice('Ya las había leído; ¿me mandas fotos?')]);
  const e = await deps.db.crear({ id: 'z', usuario_id: 'web-prueba-0001', metadata: { motor: 'ari2' } });
  await deps.db.guardar('z', { brief: { negocio: { nombre: 'N', giro_texto: 'g' }, redes_extraccion: { estado: 'lista', aplicada: true, n_fotos: 0, resumen_mostrado: true } } });
  deps.atenderExtraccion = async (en) => ({ brief: en.brief });
  const r = await enviar(deps, 'ya te pasé mi insta');
  assert.equal(r.acciones[0].estado, 'ya_leidas');
  assert.equal(r.redes.fotos, 0);
  assert.equal(r.trabajos.length, 0, 'no se queda vigilando una lectura que ya terminó');
});

test('falla nuestra al leer redes: no se culpa a la cuenta del cliente y se avisa al equipo con el motivo', async () => {
  const { m, deps } = mundo();
  await deps.db.crear({ id: 'f', usuario_id: 'tg-9', metadata: { motor: 'ari2' } });
  await deps.db.guardar('f', { brief: { negocio: { nombre: 'La Tranquera', giro_texto: 'restaurante argentino' }, redes_extraccion: { estado: 'sin_datos', aplicada: true, ligas: { instagram: 'https://www.instagram.com/latrankeraa/' }, error: 'Apify apify~instagram-profile-scraper 401: User was not found or authentication token is not valid' } } });
  await deps.db.crear({ id: 'g', usuario_id: 'tg-10', metadata: { motor: 'ari2' } });
  await deps.db.guardar('g', { brief: { negocio: { nombre: 'X', giro_texto: 'y' }, redes_extraccion: { estado: 'sin_datos', aplicada: true, error: 'no se pudo leer ninguna red' } } });
  await reanudar(deps);
  const f = m.avisos.find((x) => x.id === 'f').textos[0], g = m.avisos.find((x) => x.id === 'g').textos[0];
  assert.match(f, /problema de mi lado/); assert.doesNotMatch(f, /privada/);
  assert.match(g, /privada/);
  assert.deepEqual(m.equipo.map((x) => x.id), ['f']);
});
