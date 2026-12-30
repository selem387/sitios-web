// Las publicaciones de un salón de belleza (28-dic-2026, Sebastián: "Sí, salones"). Las instrucciones nacieron con restaurantes: sus ejemplos y
// varias reglas hablan de comida, y la IA copia el tono de los ejemplos. Aquí está lo que cambia para un salón; todo lo demás es igual. Lo de
// comida no se toca: sin m.belleza cada módulo usa su texto de siempre, letra por letra.
// Cada cambio es [lo que dice, lo que dice para un salón]. Si alguien corrige una instrucción y deja de encontrarse, lo dice test/mes_belleza.test.mjs.
import { esBelleza } from '../generador/giros/belleza.js';

/** ¿Este negocio es un salón? Manda lo que se sabe de él, no su nombre. */
export const esSalon = ({ giro = '', tipo = '', giro_texto = '' } = {}) => giro === 'belleza' || esBelleza(tipo) || (!tipo && esBelleza(giro_texto));

export const paraSalon = (texto, cambios) => cambios.reduce((t, [de, a]) => t.split(de).join(a), texto);
/** Lo que ya no se encuentra en la instrucción. */
export const sinEncontrar = (texto, cambios) => cambios.filter(([de]) => !texto.includes(de)).map(([de]) => de.slice(0, 80));

/** Ángulos de guion.js que hablaban de comida. */
export const ANGULOS_SALON = {
  producto: 'un servicio concreto y por qué dan ganas de hacérselo', comparacion: 'elige entre dos servicios o estilos (¿cuál eliges?)',
  para_quien: 'para quién es (mamá e hija, amigas, quien tiene un evento), solo si los datos lo dicen', servicio: 'cómo agendar o cómo se atiende (solo si está en los datos)', precio: 'un servicio con su precio, confirmado por el negocio',
  fecha_local: 'la "Fecha local" de los datos y cómo prepararse para ella con lo que ofrece este negocio. Es la única que SÍ puede nombrar esa fiesta y sus días, escritos igual que en los datos. No digas "hoy", "mañana" ni "este viernes", ni que el negocio participa en el evento; la cita sale de la línea "Fecha local"',
};

const CUIDADO = `- Belleza, sin promesas: habla del servicio y de cómo se siente ir. No prometas resultados ("cabello sano", "te verás más joven", "crece más rápido", cuánto dura) ni hables de problemas de piel, uñas, cabello o salud. Nunca critiques el cuerpo, la edad ni el aspecto de nadie.
- Si en una foto sale una persona, no digas que es clienta, ni su nombre, ni cómo quedó, salvo que los datos lo digan.`;

/** guion.js, SISTEMA */
export const GUION = [
  ['No inventes ingredientes, formas de preparar, tamaños, precios, promociones, eventos, premios, años, entregas a domicilio ni horarios.', 'No inventes servicios, técnicas, marcas ni productos que usan, precios, promociones, eventos, premios, años, servicio a domicilio ni horarios.'],
  ['ni rapidez, ni "recién hecho", ni "hecho a mano", ni empaque, ni reservaciones.', 'ni rapidez, ni cuánto dura, ni que no maltrata, ni que se atiende sin cita.'],
  ['- No le pongas al producto lo que no se sabe: "tres quesos" si los datos dicen "quesos", "del horno", "ahumado", "siempre".', '- No le pongas al servicio lo que no se sabe: "balayage" si los datos dicen "color", "sin amoniaco", "orgánico", "siempre".'],
  ['Si nombras un producto, usa una foto donde se vea ese producto; si no hay, usa fotos del lugar y habla del producto sin decir "como este".', 'Si nombras un servicio o un estilo, usa una foto donde se vea ese trabajo; si no hay, usa fotos del lugar y habla del servicio sin decir "como este".'],
  ['otro ángulo, otro producto o tema y otro gancho', 'otro ángulo, otro servicio o tema y otro gancho'],
  ['no nombres un platillo o producto que no se vea', 'no nombres un servicio o trabajo que no se vea'],
  ['"Escríbenos", "Ven a probarla", "Pide la tuya"…', '"Escríbenos", "Agenda tu cita", "Ven a vernos"…'],
  ['frases concretas sobre la comida o el lugar', 'frases concretas sobre sus servicios o el lugar'],
  ['"cada mordida"', '"porque te lo mereces", "tu mejor versión"'],
  ['Nada de listas de ingredientes en cada escena.', 'Nada de listas de servicios en cada escena.'],
  ['ni "reserva": se rechazan.', 'ni "reserva": se rechazan (di "agenda tu cita").'],
  ['si alguien vio un gato, no digas que reciben gatos.', `si alguien fue con su hija, no digas que atienden niñas.\n${CUIDADO}`],
];
/** Los tres ejemplos del final, enteros. Pasan las mismas revisiones que una publicación de verdad (test). */
export const EJEMPLOS = `1. pregunta, ¿largo o corto? | "¿*Largo*…" / Siempre has traído el cabello largo. · "…o *corto*?" / Y llevas meses viendo fotos de cabello corto. · "Trae tus *fotos*" / Trae todas las fotos y lo platicamos. | texto: Hay dos tipos de personas: las que se cortan el cabello sin pensarlo y las que llevan meses guardando fotos. Si eres de las segundas, tráelas todas. Las vemos juntas y decides con calma. ¿Tú de cuáles eres?
2. cómo agendar | "¿Sin *plan*?" / ¿No sabes qué hacerte y por eso no escribes? · "Escríbenos *igual*" / Mándanos un mensaje aunque no sepas qué quieres. · "Lo *vemos* aquí" / Lo demás lo vemos cuando llegues. | texto: No necesitas llegar con la respuesta. Escríbenos, cuéntanos qué te gusta y qué no, y agendamos tu cita. Llegar con dudas también se vale. Para eso está la silla.
3. etiqueta | "\\"Solo las *puntas*\\"" / Hay alguien que siempre dice: solo las puntas. · "Sale *otra*" / Y sale con un cambio completo. · "*Etiquétala*" / Etiquétala, que ya le toca. | texto: "Hoy solo las puntas, de verdad." No existe tal cosa. Etiqueta a la amiga que llega por las puntas y se va estrenando cabello.`.replaceAll('\\"', '"');

/** guion.js, catalogar */
export const FOTO = [['("hamburguesa con doble queso", "terraza con mesas"). Solo lo que estás seguro de ver; no adivines ingredientes que no se distinguen.', '("uñas rojas con diseño", "silla frente al espejo"). Solo lo que estás seguro de ver; no adivines la técnica ni el producto ("cabello con luces", no "balayage"). De una persona no digas su edad, su cuerpo ni su aspecto.'],
  ['es captura, menú o volante,', 'es captura, lista de precios o volante,'], ['decoración o comida de Navidad', 'decoración de Navidad']];
export const DUDAS = [['Una bola blanca puede ser huevo, burrata o queso; una salsa oscura puede ser mole, barbacoa o soya; una carne puede ser res, puerco o pollo; una hoja verde puede ser albahaca, espinaca o arúgula.', 'Un cabello claro puede ser su color, un tinte o luces; unas uñas largas pueden ser naturales, de gel o acrílicas; una mascarilla puede ser hidratante o de color.'],
  ['("una bola blanca de queso o huevo" no sirve: quítalo, y tampoco escribas "algo blanco"). No agregues ingredientes nuevos.', '("uñas de gel o acrílicas" no sirve: di "uñas largas"). No agregues técnicas ni productos nuevos.']];
/** guion.js, inventos: qué cuenta como dato del negocio */
export const REVISOR = [
  ['sobre el negocio, su comida, su lugar o su servicio.', 'sobre el negocio, sus servicios o su lugar.'],
  ['si dice algo del negocio, su comida, su lugar, su servicio o sus clientes;', 'si dice algo del negocio, sus servicios, su lugar o sus clientes;'],
  ['si una foto se describe como "pizza con jamón y albahaca", decir que hay pizza con jamón y albahaca es correcto.', 'si una foto se describe como "uñas rojas con diseño", decir que hacen uñas rojas con diseño es correcto.'],
  ['un ingrediente, cantidad, tamaño, forma de preparar, rapidez, empaque, horario o reservación que no está en los datos;', 'una técnica, marca, producto, rapidez, duración, resultado para la piel, las uñas o el cabello, horario o forma de agendar que no está en los datos;'],
  ['("se antoja", "qué rico")', '("qué bonito", "me encantó")'],
  ['"hay dos tipos de personas: los que le ponen salsa hasta al último bocado", "a veces llegas con hambre de picar algo y ya",', '"hay dos tipos de personas: las que se lo cortan sin pensarlo y las que guardan fotos por meses", "a veces solo quieres un rato para ti",'],
];
/** ideas.js, SISTEMA */
export const IDEAS = [
  ['un producto, un plan, una duda, lo que dijo un cliente. "Ven a conocernos" no es una idea; "la tostada francesa que es desayuno y parece postre" sí.', 'un servicio, un plan, una duda, lo que dijo una clienta. "Ven a conocernos" no es una idea; "la que llega por las puntas y sale con otro corte" sí.'],
  ['otro producto, otra situación u otra persona.', 'otro servicio, otra situación u otra persona.'],
  ['No inventes ingredientes, precios, promociones, servicios ni horarios.', 'No inventes servicios, técnicas, marcas, precios, promociones ni horarios. No prometas resultados ni hables de problemas de piel, uñas, cabello o salud, ni del cuerpo, la edad o el aspecto de nadie.'],
  ['("el que siempre dice que no tiene hambre")', '("la que siempre dice que solo las puntas")'],
];
/** pantallas.js, SISTEMA y FRASES */
export const PANTALLA = [['el platillo, bebida o producto que se vende y que nombran sus palabras en pantalla ("Rapokki con queso" nombra "rapokki"; "Panes y refrescos" nombra "panes, refrescos"; "¿Botanas coreanas?" nombra "botanas"). Vacío en todo lo demás: ingredientes ("nopal", "miltomate"), lugares ("librería", "patio"), acciones ("¿Comer o leer?", "Ella pidió probar"), animales, personas, horarios, números, bromas y palabras generales ("postre", "comida", "menú", "antojo", "plato", "tazón").',
  'el servicio o trabajo que nombran sus palabras en pantalla ("Uñas con diseño" nombra "uñas"; "Trenzas y peinados" nombra "trenzas, peinados"; "¿Listones o flores?" nombra "listones, flores"). Vacío en todo lo demás: lugares ("la silla", "el espejo"), acciones ("¿Corto o largo?", "Ella quería un cambio"), personas, horarios, números, bromas y palabras generales ("cambio", "estilo", "look", "cita", "servicio", "salón").']];
export const FRASE = [['("fideos" y "japchae"); si es un ingrediente del platillo que se ve;', '("manicure" y "uñas pintadas"); si es parte del trabajo que se ve;'], ['"ese no es ese platillo"', '"ese no es ese trabajo"'], ['sin nombrar el platillo o producto que no se ve', 'sin nombrar el servicio o trabajo que no se ve']];
/** generar.js, mirar */
export const VIDEO = [['nombra un platillo o producto concreto y la foto que lo acompaña muestra claramente otro (dice "tacos" y se ve una pizza).', 'nombra un servicio o trabajo concreto y la foto que lo acompaña muestra claramente otro (dice "uñas" y se ve un corte de cabello).'], ['bandos ("equipo croqueta")', 'bandos ("equipo cabello corto")']];
export const VIDEO_2 = [['solo si nombra un platillo o producto concreto', 'solo si nombra un servicio o trabajo concreto']];
/** resenas.js, clasificar */
export const RESENAS = [['Un platillo, un detalle del lugar, una forma de atender. Nada genérico: "buena comida" o "excelente servicio" no sirven; "los hotcakes de plátano" sí.', 'Un servicio, un detalle del lugar, una forma de atender. Nada genérico: "buen trabajo" o "excelente servicio" no sirven; "los cortes en capas" sí.'],
  ['si hay que esperar, si aceptan tarjeta, si es ruidoso, si alcanza para niños,', 'si hay que hacer cita, si hay que esperar, si aceptan tarjeta, si atienden niños,']];

/** tendencias.js: los formatos conocidos que hablaban de pedir o de la mesa. Los demás quedan igual. */
export const FORMATOS = {
  solo_venia: { estructura: ['El gancho', 'Lo que se fue sumando a la cita', 'Lo siguiente que se sumó', 'La confesión final'] },
  tiene_sentido: { gancho: '"Cosas que tienen todo el sentido" y dónde: en un salón de belleza, en una barbería', estructura: ['El gancho', 'Una', 'Otra', 'La que hace reír'] },
  dime_que_pides: { nombre: 'Dime qué te haces y te digo quién eres', gancho: '"Dime qué te haces y te digo quién eres"', estructura: ['El gancho', 'Un servicio suyo y la clase de persona que lo pide, con cariño', 'Otro servicio y su persona', 'Se pregunta cuál eres'] },
  esto_o_aquello: { gancho: 'Dos servicios o estilos suyos frente a frente: "¿Largo o corto?"' },
};

/** Lo que un salón no puede afirmar aunque suene bien: resultados y salud. Solo vale si el negocio lo dice (guion.js, revisar). */
export const PROMESAS_SALON = [/\b(rejuvenec\w*|m[aá]s joven|elimina\w*|borra\w* (las |tus )?(arrugas|manchas|l[ií]neas))\b/i, /\b(cabello|pelo|piel|u[ñn]as) (m[aá]s )?(san[oa]s?|fuertes?|saludables?|perfect[oa]s?)\b/i, /\bcrece\w* (m[aá]s|mejor)|\bca[ií]da del (cabello|pelo)|\bcaspa\b|\bacn[eé]\b|\bhongos?\b/i,
  /\b(sin|no) (da[ñn]\w+|maltrat\w+|lastim\w+)\b|\blibre de\b|\bsin amon[ií]aco\b|\borg[aá]nic[oa]s?\b|\bhipoalerg[eé]nic\w*/i, /\bdura\w* (m[aá]s|semanas|meses|todo|hasta)\b|\bresultados?\b/i, /\bsin (previa )?cita\b/i];
