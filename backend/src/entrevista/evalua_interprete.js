// Qué tan bien entiende la IA lo que piden los clientes, con el modelo de verdad (30-dic-2026, tarea de Tacuara).
// Son conversaciones armadas aquí: no toca a ningún cliente ni guarda nada; solo cuenta aciertos y escribe las fallas en el log.
// Un caso: [contexto, mensaje, esperado]. Esperado: "servicio[:parte][=dato]" unidos con " + " si son varios; "|" separa
// respuestas igual de buenas; "?" es que pregunte. Se corre desde src/index.js una sola vez cuando cambian VERSION o los casos.
import { armarContexto, hechosDePagina, interpretarContexto, validarPlan } from './interprete.js';

const HTML = `<header><nav><a href="#inicio">Inicio</a><a href="#murales">Murales</a><a href="#espacios">Espacios</a><a href="#historia">Historia</a><a href="#contacto">Contacto</a></nav></header>
<section id="inicio"><h1>Muros que cuentan historias</h1></section><section id="murales"><h2>Murales</h2></section><section id="espacios"><h2>Espacios publicitarios</h2></section><section id="historia"><h2>Nuestra historia</h2></section><section id="contacto"><h2>Hablemos</h2></section>`;
const PAGINA = hechosDePagina(HTML, { fuentes: { titulos: 'Familjen Grotesk', cuerpo: 'Newsreader' } });
const DISENOS = [['A', 'Editorial'], ['F', 'Catálogo'], ['I', 'Historia']].map(([letra, nombre]) => ({ etiqueta: letra, letra, nombre }));
const brief = (marca = {}, tecnico = {}) => ({ negocio: { nombre: 'Tacuara Arte Urbano', giro_texto: 'murales y publicidad pintada' }, marca: { propuestas: { opciones: DISENOS, elegido: 'I' }, ...marca }, tecnico });
const LETRAS = [['A', 'Zalando Sans', 'Zalando Sans'], ['B', 'Familjen Grotesk', 'Familjen Grotesk'], ['C', 'Lora', 'Lora']].map(([letra, titulos, cuerpo]) => ({ letra, titulos, cuerpo }));
const COLORES = [['A', 'Verde bosque'], ['B', 'Terracota'], ['C', 'Azul marino']].map(([letra, nombre]) => ({ letra, nombre }));
const ari = (texto) => ({ rol: 'agente', texto }), cli = (texto) => ({ rol: 'cliente', texto });
const LIGA = 'Aquí está tu página 👇\nhttps://websites.timewins.ai/s/tacuara-arte-urbano/';
const CAMBIO = 'ÚLTIMO CAMBIO A SU PÁGINA (hace 3 min): letra Familjen Grotesk SOLO de el menú. Se le dijo que ya quedó.';

/** Momentos distintos de una conversación. */
export const CONTEXTOS = {
  libre: { brief: brief(), historial: [cli('la I'), ari(`¡Buena elección! ${LIGA}`)] },
  entrevista: { brief: brief(), historial: [ari(`Ya quedó tu página 👇 ${LIGA}`), ari('Seguimos: ¿en qué horario atiendes y en qué zonas trabajas?')], preguntaEntrevista: '¿En qué horario atiendes y en qué zonas trabajas?' },
  letras_menu: { brief: brief({ reseleccion: { paso: 'fuente', parte: 'menu', fuentes: { opciones: LETRAS, disenador: 'D', recomendada: 'B' } } }), historial: [cli('cambiale el tipo de letra que se usa en el navbar en todo el sitio por algo mas moderno y'), ari('Estas letras van bien para el menú 👇 ¿Con cuál te quedas? A, B, C, o D si prefieres que decida yo.')] },
  colores: { brief: brief({ reseleccion: { paso: 'paleta', paletas: { opciones: COLORES, disenador: 'D', recomendada: 'A' } } }), historial: [cli('quiero otros colores'), ari('Mira estas combinaciones 👇 ¿Cuál te gusta? A, B, C, o D si prefieres que decida yo.')] },
  tras_cambio: { brief: brief(), ultimo: CAMBIO, historial: [cli('la B'), ari(`Ya quedó ✅ La letra Familjen Grotesk ya está en el menú. ${LIGA}`)] },
  editor_pregunta: { brief: brief(), ultimo: 'ÚLTIMO CAMBIO A SU PÁGINA (hace 2 min): pidió «pon otra foto en la portada». PREGUNTA ABIERTA DEL EDITOR: «¿Cuál foto pongo en la portada: la del muro azul o la del jaguar?»', historial: [cli('pon otra foto en la portada'), ari('¿Cuál foto pongo en la portada: la del muro azul o la del jaguar?')] },
  dominio: { brief: brief({}, { dominio_flujo: { dominio: 'tacuara.space', estado: 'esperando_dns' } }), historial: [cli('quiero mi página en tacuara.space'), ari('Entra a donde compraste tacuara.space y cambia el registro A a 72.62.163.198. Avísame cuando lo hayas hecho.')] },
};

const L = 'mostrar_letras', M = `${L}:menu`;
export const CASOS = [
  // La letra del menú, dicha de muchas maneras.
  ...['cambiale el tipo de letra que se usa en el navbar en todo el sitio por algo mas moderno y', 'quiero otra letra en el menú', 'la barra de arriba tiene una letra muy anticuada, cámbiala', 'no me gusta la tipografía de los botones de arriba', 'donde dice inicio murales espacios ponle una letra más actual', 'las opciones de hasta arriba se ven viejitas, otra letra porfa', 'el nav con otra fuente, algo limpio', 'cambia la fuente de la navegacion', 'esas palabritas de arriba con las que te mueves en la página, ponles otra letra'].map((t) => ['libre', t, M]),
  // Letra de otras partes.
  ['libre', 'los títulos con otra letra más elegante', `${L}:titulos`], ['libre', 'las letras grandes no me gustan, ponles otra tipografía', `${L}:titulos`],
  ['libre', 'el texto normal cuesta leerlo, otra letra para los párrafos', `${L}:textos`], ['libre', 'cambia toda la tipografía de la página', `${L}:toda`],
  ['libre', 'quiero ver otras letras para mi página', `${L}:toda`], ['libre', 'ponle montserrat a los títulos', 'poner_letra:titulos=montserrat'],
  ['libre', 'usa poppins en toda la pagina', 'poner_letra:toda=poppins'], ['libre', 'el menú en Bebas Neue', 'poner_letra:menu=bebas neue'],
  // Contestar una lista, con otras palabras.
  ['letras_menu', 'la B', 'elegir_de_lista=B'], ['letras_menu', 'b', 'elegir_de_lista=B'], ['letras_menu', 'me gusta la segunda', 'elegir_de_lista=B'], ['letras_menu', 'la que recomiendas', 'elegir_de_lista=B'],
  ['letras_menu', 'la de Lora', 'elegir_de_lista=C'], ['letras_menu', 'mmm ninguna me late, enséñame más', 'elegir_de_lista=mas'], ['letras_menu', 'escoge tú', 'elegir_de_lista=disenador'], ['colores', 'terracota', 'elegir_de_lista=B'], ['colores', 'el azulito', 'elegir_de_lista=C'],
  // Con una lista abierta, habla de otra cosa.
  ['letras_menu', 'montar el sitio en tacuara.space', 'direccion=tacuara.space'], ['letras_menu', 'oye y el teléfono está mal, es 55 1234 5678', 'editar_pagina'], ['colores', 'mejor cámbiame la letra de los títulos', `${L}:titulos`],
  ['letras_menu', 'la A pero también quiero que el teléfono salga en el menú', 'elegir_de_lista=A + editar_pagina'],
  // Quejas de lo último que se hizo.
  ...['no cambio sigue igual', 'sigue igual', 'no veo ningún cambio', 'yo lo veo como estaba', 'eso no se hizo', 'mentira, está idéntico', 'ya entré y nada', 'en mi celular no se ve el cambio que hiciste'].map((t) => ['tras_cambio', t, 'revisar_ultimo_cambio']),
  ['tras_cambio', 'ahora sí quedó, gracias', 'contestar'], ['tras_cambio', 'no me gustó, déjalo como estaba', 'editar_pagina'], ['tras_cambio', 'mejor otra letra ahí', M], ['tras_cambio', 'hazlo también en los títulos', 'poner_letra:titulos=familjen grotesk'],
  // Su dirección.
  ...[['montar el sitio en tacuara.space', '=tacuara.space'], ['publica mi página en www.tacuara.space', '=tacuara.space'], ['ya tengo dominio, es tacuara.space, cómo lo conecto', '=tacuara.space'], ['quiero que la página salga con mi propio nombre de internet y no con esa liga larga', ''], ['necesito comprar un .com', ''], ['ponla en mi dominio', '']].map(([t, d]) => ['libre', t, `direccion${d}`]),
  ['editor_pregunta', 'montar el sitio en tacuara.space', 'direccion=tacuara.space'], ['dominio', 'ya cambié el registro', 'direccion'], ['dominio', 'ya le hice como me dijiste, qué sigue?', 'direccion'], ['dominio', 'no encuentro dónde se cambia eso', 'direccion'],
  // La pregunta del editor.
  ['editor_pregunta', 'la del jaguar', 'completar_pedido'], ['editor_pregunta', 'la segunda que dices', 'completar_pedido'], ['editor_pregunta', 'olvídalo, mejor cambia el título por Murales que hablan', 'editar_pagina'],
  // Cambios de contenido de todos los días.
  ...['cambia el título de la portada por Murales vivos', 'quita la sección de historia', 'pon los botones en rojo', 'el logo más grande', 'mi whatsapp es 999 123 4567, corrígelo', 'el fondo del menú en negro', 'sube la sección de contacto', 'en espacios faltan los precios, agrega desde 5 mil pesos', 'pon mis redes abajo del todo: instagram.com/tacuara', 'agrega un mapa', 'el banner con la foto del jaguar', 'regresa la página a como estaba ayer', 'pon el nombre del negocio en el menú', 'cámbiale el color de las letras del menú a blanco', 'la letra del menú más grande'].map((t) => ['libre', t, 'editar_pagina']),
  ['libre', 'quiero otros colores', 'mostrar_colores'], ['libre', 'los colores no me convencen, qué otros hay', 'mostrar_colores'],
  // Dos cosas en un mensaje.
  ['libre', 'cambia la letra del navbar por algo moderno y monta la página en tacuara.space', `${M} + direccion=tacuara.space`], ['libre', 'ponle poppins a los títulos y quita la sección de historia', 'poner_letra:titulos=poppins + editar_pagina'], ['libre', 'otra letra en el menú y el teléfono es 9991234567', `${M} + editar_pagina`],
  ['tras_cambio', 'sigue igual, y de paso pon mi correo hola@tacuara.space en contacto', 'revisar_ultimo_cambio + editar_pagina'],
  // Diseños.
  ['libre', 'mejor la F', 'elegir_diseno=F'], ['libre', 'enséñame otra vez los diseños', 'ver_disenos'], ['libre', 'ningún diseño me gusta, hazme otros', 'disenos_nuevos'], ['libre', 'me quedo con la A, esa publícala', 'elegir_diseno=A'],
  // Entrevista, preguntas y lo que no se hace aquí.
  ['entrevista', 'de lunes a sábado de 9 a 6, en toda la ciudad', 'seguir_entrevista'], ['entrevista', '9 a 6', 'seguir_entrevista'], ['entrevista', 'antes de eso, la letra del menú no me gusta', M], ['entrevista', 'atiendo de 9 a 6 y quita la sección de historia', 'seguir_entrevista + editar_pagina|editar_pagina + seguir_entrevista'],
  ['libre', 'pásame la liga', 'ver_pagina'], ['libre', 'gracias!', 'contestar'], ['libre', '¿la página se ve bien en celular?', 'contestar'], ['libre', 'hazme una campaña en facebook', 'fuera_de_alcance'],
  // De verdad ambiguo: una pregunta.
  ['libre', 'hazlo más grande', '?'], ['libre', 'cámbiale eso', '?'], ['libre', 'no me gusta', '?'], ['libre', 'mueve la foto', '?|editar_pagina'],
];

const plano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** Lo que decidió, escrito como los esperados. */
export const resumir = (p) => (!p ? '(nada)' : p.acciones.length ? p.acciones.map((a) => {
  const dato = { elegir_de_lista: a.opcion, elegir_diseno: a.opcion, poner_letra: a.letra_nombre, direccion: a.dominio }[a.servicio];
  return `${a.servicio}${['mostrar_letras', 'poner_letra'].includes(a.servicio) ? `:${a.parte}` : ''}${dato ? `=${plano(dato)}` : ''}`;
}).join(' + ') : '?');
export const acierta = (plan, esperado) => { const r = resumir(plan); return esperado.split('|').some((x) => x === '?' ? r === '?' : r === x.split(' + ').map((y) => { const [s, d] = y.split('='); return d ? `${s}=${plano(d)}` : s; }).join(' + ')); };

export const contextoDe = (nombre, texto) => { const c = CONTEXTOS[nombre]; return armarContexto({ ...c, texto, pagina: PAGINA, activa: 'I' }); };
export async function evaluar({ casos = CASOS, chat = null, pedir = interpretarContexto, alMismoTiempo = 6 } = {}) {
  const cola = casos.map((c, i) => ({ c, i })), sale = [];
  await Promise.all(Array.from({ length: alMismoTiempo }, async () => {
    for (let x = cola.shift(); x; x = cola.shift()) {
      const [ctx, texto, esperado] = x.c, { brief: b, ultimo = '', historial } = CONTEXTOS[ctx], t0 = Date.now();
      let plan = null, error = '', crudo = null;
      try { crudo = await pedir(contextoDe(ctx, texto), { chat }); plan = validarPlan(crudo, { brief: b, texto, historial, hayPreguntaEditor: /PREGUNTA ABIERTA/.test(ultimo) }); } catch (err) { error = String(err.message || err).slice(0, 120); }
      sale[x.i] = { ctx, texto, esperado, dio: error ? `ERROR ${error}` : resumir(plan), ok: !error && acierta(plan, esperado), entendido: crudo?.entendido || '', ms: Date.now() - t0 };
    }
  }));
  return sale;
}

/** Corre los casos con cada modelo y deja en el log los conteos y las fallas. */
export async function evaluarYContar({ modelos = [null] } = {}) {
  for (const chat of modelos) {
    const r = await evaluar({ chat }), bien = r.filter((x) => x.ok).length, ms = r.map((x) => x.ms).sort((a, b) => a - b);
    console.log(`[interprete eval] ${chat || 'el de Ari'}: ${bien} de ${r.length} bien · mediana ${ms[ms.length >> 1]} ms · p95 ${ms[Math.floor(ms.length * 0.95)]} ms`);
    for (const x of r.filter((y) => !y.ok)) console.log(`[interprete eval] ${chat || 'ari'} FALLA (${x.ctx}) «${x.texto}» esperaba ${x.esperado} · dio ${x.dio} · entendió: ${x.entendido.slice(0, 140)}`);
  }
  console.log('[interprete eval] fin');
}
