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
  nuevos: { brief: brief({ propuestas_nuevas: { estado: 'mostradas', opciones: [{ letra: 'H', nombre: 'Muro' }, { letra: 'K', nombre: 'Cartel' }] } }), historial: [cli('ninguna me gusta'), ari('¡Listo! 😊 Te preparé 2 opciones nuevas: *H. Muro* y *K. Cartel*. Ábrelas y dime la letra de la que quieres.')] },
  rechazo: { brief: brief({ rediseno_pendiente: { desde: new Date().toISOString(), preguntas: 1, comentarios: [] } }), historial: [cli('ninguno me convence, hazme otros'), ari('¿Qué no te gustó de los que te mandé? Los colores, la letra, el acomodo…')] },
  final: { brief: brief({ propuestas: { opciones: DISENOS, elegido: 'I', preguntando_final: true } }), historial: [ari('Antes de publicarla: tienes la *A* y la *I* con cambios. ¿Con cuál te quedas? Respóndeme con la letra.')] },
  compra: { brief: brief({}, { dominio_flujo: { modo: 'compra', estado: 'opciones' } }), historial: [ari('Estas direcciones están libres: 1) muraltacuara.com 2) tacuara.art 3) tacuara.online. ¿Cuál quieres?')] },
  acuerdos: { brief: brief({}, { dominio_flujo: { modo: 'compra', dominio: 'tacuara.art', estado: 'acuerdos' } }), historial: [ari('Para registrarla hay que aceptar estas condiciones… Si estás de acuerdo, escríbeme *acepto* y la registro.')] },
  dominio: { brief: brief({}, { dominio_flujo: { modo: 'propio', dominio: 'tacuara.space', estado: 'esperando_cambios' } }), historial: [cli('quiero mi página en tacuara.space'), ari('Entra a donde compraste tacuara.space y cambia el registro A a 72.62.163.198. Avísame cuando lo hayas hecho.')] },
};

const EN_TRAMITE = 'direccion|direccion=tacuara.space'; // la que ya está en trámite, dicha o no
const T = '|direccion=tacuara.art', L = 'mostrar_letras', M = `${L}:menu`;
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
  ['editor_pregunta', 'montar el sitio en tacuara.space', 'direccion=tacuara.space'], ['dominio', 'ya cambié el registro', EN_TRAMITE], ['dominio', 'ya le hice como me dijiste, qué sigue?', EN_TRAMITE], ['dominio', 'no encuentro dónde se cambia eso', EN_TRAMITE],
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
  ['nuevos', 'la K', 'elegir_diseno=K'], ['nuevos', 'me gustó el del cartel', 'elegir_diseno=K'], ['nuevos', 'tampoco, están muy oscuros', 'disenos_nuevos'], ['rechazo', 'los colores muy oscuros y la letra muy delgada', 'disenos_nuevos'], ['rechazo', 'se ven muy serios, quiero algo más alegre', 'disenos_nuevos'],
  ['final', 'la I', 'elegir_diseno=I'], ['final', 'con la primera', 'elegir_diseno=A'],
  // Compra de una dirección y pagos.
  ['compra', 'la 2', `direccion${T}`], ['compra', 'quiero tacuara.art', 'direccion=tacuara.art'], ['compra', 'no me gustan, busca con la palabra murales', 'direccion'], ['compra', 'mientras cambia la letra del menú', M], ['acuerdos', 'acepto', 'direccion|direccion=tacuara.art'], ['acuerdos', 'mejor no, déjalo para después', 'direccion|direccion=tacuara.art'],
  ['libre', 'ya pagué', 'pago'], ['libre', 'pásame la liga para pagar', 'pago'],
  // Entrevista, preguntas y lo que no se hace aquí.
  ['entrevista', 'de lunes a sábado de 9 a 6, en toda la ciudad', 'seguir_entrevista'], ['entrevista', '9 a 6', 'seguir_entrevista'], ['entrevista', 'antes de eso, la letra del menú no me gusta', M], ['entrevista', 'atiendo de 9 a 6 y quita la sección de historia', 'seguir_entrevista + editar_pagina|editar_pagina + seguir_entrevista'],
  ['libre', 'pásame la liga', 'ver_pagina'], ['libre', 'gracias!', 'contestar'], ['libre', '¿la página se ve bien en celular?', 'contestar'], ['libre', 'hazme una campaña en facebook', 'fuera_de_alcance'],
  // De verdad ambiguo: una pregunta.
  ['libre', 'hazlo más grande', '?'], ['libre', 'cámbiale eso', '?'], ['libre', 'no me gusta', '?'], ['libre', 'mueve la foto', '?|editar_pagina'],
];

/** De reserva: los escribió otro agente aparte de los de arriba, para medir si entiende en general y no solo lo que se ajustó. */
export const RESERVA = [
  // Letra del menú, con palabras poco comunes
  ['libre', 'oigan la letra de los enlaces de hasta mero arriba esta bien fea me la cambian', 'mostrar_letras:menu'],
  ['libre', 'el cabezal ese donde pica uno para irse a Murales o a Contacto, quisiera que tuviera otro estilo de letra', 'mostrar_letras:menu'],
  ['libre', 'che la tipografia del menu no habra otra?? esa no me cierra', 'mostrar_letras:menu'],
  ['libre', 'mira este lo que pasa es que mi esposa dice que las secciones que salen en la franja de arriba parecen de periodico viejo, que si le puedes buscar otra letra a eso nomas', 'mostrar_letras:menu'],
  ['libre', 'nomas al menusito ponle otro tipo de letra lo demas dejalo asi', 'mostrar_letras:menu'],
  ['libre', 'tipografia distinta en la barra de navegasion xfa', 'mostrar_letras:menu'],
  ['libre', 'el indice de arriba se lee como maquina de escribir, hay otras letras que le queden?', 'mostrar_letras:menu'],
  ['tras_cambio', 'no me termino de convencer esa para el menu, que otras tienes', 'mostrar_letras:menu'],
  // Letra de otras partes o con nombre
  ['libre', 'los encabezados de cada seccion estan muy toscos, quiero una tipografia mas delicada', 'mostrar_letras:titulos'],
  ['libre', 'los parrafos estan en una letra como de libro, busquemos otra mas facil de leer', 'mostrar_letras:textos'],
  ['libre', 'quiero que los botones usen otra tipografia, la que traen no va', 'mostrar_letras:botones'],
  ['libre', 'toda la letra del sitio me parece aburrida enseñame que mas hay', 'mostrar_letras:toda'],
  ['libre', 'me recomendaron la Raleway, ponla en todo', 'poner_letra:toda=raleway'],
  ['libre', 'quiero Playfair Display en los encabezados', 'poner_letra:titulos=playfair display'],
  ['tras_cambio', 'ahora pasame los textos corridos a Open Sans porfa', 'poner_letra:textos=open sans'],
  // Contesta la lista abierta
  ['letras_menu', 'la tercera se me hace la mas elegante', 'elegir_de_lista=C'],
  ['letras_menu', 'zalando', 'elegir_de_lista=A'],
  ['letras_menu', 'la de en medio', 'elegir_de_lista=B'],
  ['letras_menu', 'pues la que tu creas que quede mejor, yo de eso no se', 'elegir_de_lista=disenador|elegir_de_lista=B'],
  ['letras_menu', 'a ver otras 3', 'elegir_de_lista=mas'],
  ['colores', 'lo dejo en tus manos', 'elegir_de_lista=disenador'],
  ['colores', 'no tendras otras combinaciones? esas estan muy apagadas', 'elegir_de_lista=mas'],
  ['colores', 'el cafecito rojizo', 'elegir_de_lista=B'],
  // Hay lista abierta pero habla de otra cosa
  ['letras_menu', 'esperame eso luego lo veo, primero quita la seccion de espacios publicitarios', 'editar_pagina'],
  ['letras_menu', 'antes de eso, cuanto se tarda en salir en google?', 'contestar'],
  ['letras_menu', 'oye la direccion del negocio cambio, ahora es calle 60 numero 412 centro', 'editar_pagina'],
  ['colores', 'y esto ya se puede ver en mi dominio? lo tengo en muralestacuara.com.mx', 'direccion=muralestacuara.com.mx'],
  ['colores', 'ahorita no, mejor la letra del menu de arriba que esta horrible', 'mostrar_letras:menu'],
  // Quejas del último cambio
  ['tras_cambio', 'pues yo no le noto diferencia eh', 'revisar_ultimo_cambio'],
  ['tras_cambio', 'le di actualizar como 5 veces y la letra del menu es la misma de siempre', 'revisar_ultimo_cambio'],
  ['tras_cambio', 'seguro que lo guardaste? porque aca sale la de antes', 'revisar_ultimo_cambio'],
  ['tras_cambio', 'me estas diciendo que ya quedo pero no quedo', 'revisar_ultimo_cambio'],
  ['tras_cambio', 'quedo a medias, en la parte de murales si cambio pero en las otras no', 'revisar_ultimo_cambio'],
  ['tras_cambio', 'no me hicieron caso', 'revisar_ultimo_cambio'],
  ['tras_cambio', 'otra vez lo mismo, no agarro el cambio', 'revisar_ultimo_cambio'],
  ['tras_cambio', 'se lo enseñe a mi socio y dice que el menu no tiene nada nuevo', 'revisar_ultimo_cambio'],
  // Comentarios buenos o neutros tras un cambio
  ['tras_cambio', 'ahh mira ahora si, quedo chido', 'contestar'],
  ['tras_cambio', 'ok va', 'contestar'],
  ['tras_cambio', 'a mi hija le encanto como se ve el menu', 'contestar'],
  // Dominio
  ['libre', 'ya compre murosmerida.mx como le hago para que salga ahi mi pagina', 'direccion=murosmerida.mx'],
  ['libre', 'quiero que cuando la gente escriba www.artetacuara.com les aparezca esto', 'direccion=artetacuara.com'],
  ['libre', 'no me gusta que salga websites timewins en el link, quiero uno con mi nombre', 'direccion'],
  ['libre', 'subelo al dominio ke ya tengo es tacuaramurales punto com', 'direccion|direccion=tacuaramurales.com'],
  ['tras_cambio', 'bueno ahora pasalo a tacuara.space', 'direccion=tacuara.space'],
  ['dominio', 'listo ya le movi en godaddy a lo que me dijiste', 'direccion|direccion=tacuara.space'],
  ['dominio', 'todavia no abre la pagina con mi nombre, que falta', 'direccion|direccion=tacuara.space'],
  ['entrevista', 'antes de seguir, tengo grupotacuara.com.mx pagado y quiero usarlo para esto', 'direccion=grupotacuara.com.mx'],
  // La pregunta abierta del editor
  ['editor_pregunta', 'la del felino', 'completar_pedido'],
  ['editor_pregunta', 'la primera que dijiste', 'completar_pedido'],
  ['editor_pregunta', 'ninguna de esas, mejor la del mural de la ballena', 'completar_pedido|editar_pagina'],
  ['editor_pregunta', 'eso dejalo asi, mejor ayudame con el menu, que se vea con otro tipo de letra', 'mostrar_letras:menu'],
  // Cambios normales que mencionan letras, colores o menú pero no piden otra tipografía
  ['libre', 'el titulo grande de la portada hazlo mas chico, en el celular se come toda la pantalla', 'editar_pagina'],
  ['libre', 'las letras del menu no se leen, ponlas en blanco', 'editar_pagina'],
  ['libre', 'en el menu en vez de Espacios que diga Publicidad', 'editar_pagina'],
  ['libre', 'pon en negritas el telefono', 'editar_pagina'],
  ['libre', 'agregale la letra s donde dice Nuestra historia, son varias historias', 'editar_pagina'],
  ['tras_cambio', 'agranda tantito la letra del menu', 'editar_pagina'],
  ['libre', 'quita historia de las opciones de arriba', 'editar_pagina'],
  // Dos pedidos en un mensaje
  ['libre', 'busca otra letra para los titulos y tambien cambia el numero de whatsapp por el 999 123 4567', 'mostrar_letras:titulos + editar_pagina'],
  ['letras_menu', 'la primera, y ya de paso ponme la pagina en murosmerida.mx', 'elegir_de_lista=A + direccion=murosmerida.mx'],
  ['tras_cambio', 'ese menu trae todavia la letra vieja y ademas quiero el fondo de la portada mas oscuro', 'revisar_ultimo_cambio + editar_pagina'],
  ['libre', 'Lato para los textos y Anton para los titulos', 'poner_letra:textos=lato + poner_letra:titulos=anton'],
  // Contesta la entrevista
  ['entrevista', 'de lunes a sabado de 9 a 6, y voy a toda la peninsula', 'seguir_entrevista'],
  ['entrevista', 'pues mira casi siempre es por cita en las tardes y mas que nada en merida y progreso', 'seguir_entrevista'],
  // Preguntas y fuera de alcance
  ['libre', 'y esto se ve bien tambien en tablet?', 'contestar'],
  ['libre', 'me puedes hacer una campaña en facebook', 'fuera_de_alcance'],
  ['libre', 'necesito un robot que conteste las llamadas del taller', 'fuera_de_alcance'],
  // De verdad ambiguos
  ['libre', 'no me gusta eso de ahi, cambialo', '?'],
  ['libre', 'ponlo mas arriba', '?'],
  ['tras_cambio', 'lo mismo pero en el otro', '?'],
];

const plano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** Lo que decidió, escrito como los esperados. */
export const resumir = (p) => (!p ? '(nada)' : p.acciones.length ? p.acciones.map((a) => {
  const dato = { elegir_de_lista: a.opcion, elegir_diseno: a.opcion, poner_letra: a.letra_nombre, direccion: a.dominio }[a.servicio];
  return `${a.servicio}${['mostrar_letras', 'poner_letra'].includes(a.servicio) ? `:${a.parte}` : ''}${dato ? `=${plano(dato)}` : ''}`;
}).join(' + ') : '?');
export const acierta = (plan, esperado) => { const r = resumir(plan); return esperado.split('|').some((x) => x === '?' ? r === '?' : r === x.split(' + ').map((y) => { const [s, d] = y.split('='); return d ? `${s}=${plano(d)}` : s; }).join(' + ')); };

export const contextoDe = (nombre, texto) => { const c = CONTEXTOS[nombre]; return armarContexto({ ...c, texto, pagina: PAGINA, activa: 'I' }); };
export async function evaluar({ casos = CASOS, chat = undefined, pedir = interpretarContexto, alMismoTiempo = 6 } = {}) {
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
export async function evaluarYContar({ modelos = [undefined] } = {}) {
  for (const chat of modelos) for (const [grupo, casos] of [['propios', CASOS], ['de reserva', RESERVA]]) {
    const r = await evaluar({ casos, chat }), bien = r.filter((x) => x.ok).length, ms = r.map((x) => x.ms).sort((a, b) => a - b);
    console.log(`[interprete eval] ${chat === undefined ? 'como en el chat' : chat || 'el de Ari'}, ${grupo}: ${bien} de ${r.length} bien · mediana ${ms[ms.length >> 1]} ms · p95 ${ms[Math.floor(ms.length * 0.95)]} ms`);
    for (const x of r.filter((y) => !y.ok)) console.log(`[interprete eval] ${chat === undefined ? 'chat' : chat || 'ari'} FALLA (${x.ctx}) «${x.texto}» esperaba ${x.esperado} · dio ${x.dio} · entendió: ${x.entendido.slice(0, 140)}`);
  }
  console.log('[interprete eval] fin');
}
