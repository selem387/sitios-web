// Datos de Márago Coffee tal como los tenía guardados el generador el 23-dic-2026 (registro "[mes] 43khae material"), y tres guiones de
// tendencia escritos solo con ellos. Sirven de muestra y para comprobar que las reglas de siempre los dejan pasar.
export const marago = () => ({
  folio: '43khae', nombre: 'Márago Coffee - Paseo de Montejo', giro: 'Cafetería', giro_clave: 'cafeteria', vegano: false, bio: 'Cafetería de especialidad, ubicada en Mérida Yucatán.',
  diferenciador: 'El personal muy atento y los frappes considerados los más deliciosos de Mérida', historia: '', calificacion: 4.5, total_resenas: 1976,
  productos: ['Café de especialidad', 'Pasteles', 'Pay', 'Desayunos'].map((nombre) => ({ nombre, detalle: '' })),
  resenas: [{ nombre: 'Leyslie', texto: 'Muy recomendado, el personal muy atento. Solicite un método y el barista explicó muy bien de que se trataba y los orígenes del café de especialidad que ofrecia. El pay delicioso, de mis favoritos del lugar.' },
    { nombre: 'Karla', texto: 'Alba fue una excelente anfitriona, reinota! Amo como nos atendió y sus recomendaciones super delis. Los frappes mas deliciosos de Merida, el pastel de Zanahoria mas rico también.' }],
  preguntas: [{ pregunta: '¿Ofrecen servicio para llevar?', respuesta: 'Sí, ofrecen servicio para llevar.' }, { pregunta: '¿Se puede comer ahí?', respuesta: 'Sí, se puede comer ahí.' }, { pregunta: '¿Tienen terraza?', respuesta: 'Sí, tienen terraza.' }],
  horarios: 'lunes: 8:00–22:00; martes: 8:00–22:00', direccion: { calle: 'Paseo de Montejo 481', colonia: 'Centro', ciudad: 'Mérida' }, whatsapp: '9991234567', redes: {}, logo: null, publicaciones: [],
  fotos: [['140', 'interior con mesas y terraza', 'Interior moderno de un café con mesas, sillas, lámpara colgante y vista a la calle con terraza exterior.'], ['142', '', 'barra de café, menú en pantalla, luces colgantes'],
    ['143', 'omelette con tostada de chocolate', 'plato, tostada, chocolate, queso rallado'], ['144', 'tostada francesa con frutas', 'Tostada francesa con azúcar glass, fresas, arándanos y salsa roja alrededor del plato.'],
    ['145', 'café con arte latte', 'Café con diseño de hoja en la espuma, servido en taza blanca sobre mesa oscura.'], ['146', 'batido con crema y galleta', 'dos batidos en vasos altos, con crema batida y galleta encima'],
    ['715', 'café de filtro con jarra', 'persona vertiendo agua sobre café molido en un filtro de vidrio sobre jarra de cristal'], ['716', 'café para llevar en auto', "mano sosteniendo taza de papel con logo 'MÁRAGO COFFEE' dentro de un auto"]]
    .map(([id, nombre, que]) => ({ id, url: `https://x.mx/${id}.jpg`, nombre, que })),
});
const e = (foto, pantalla, voz) => ({ foto, pantalla, voz });
export const GUIONES = {
  tres_cosas: { angulo: 'lista', tema: 'tres cosas de Márago', fuente: { cita: 'el barista explicó muy bien de que se trataba' },
    escenas: [e('142', '*3 cosas* que no sabías de Márago', 'Tres cosas que tal vez no sabías de Márago.'), e('715', '1. Te *explican* tu método', 'Uno. Leyslie pidió un método y el barista le explicó muy bien de qué se trataba.'),
      e('140', '2. Hay *terraza*', 'Dos. Tenemos terraza, y estamos en Paseo de Montejo.'), e('716', '3. Tu café *se va contigo*', 'Y tres. También es para llevar, por si traes prisa.')],
    cta: { titulo: '¿Cuál no sabías?', accion: 'Cuéntanos', voz: 'Cuéntanos cuál no sabías.' },
    texto: 'Pasas por Paseo de Montejo, nos ves y sigues de largo. Va lo que te estás perdiendo.\n\n1. Leyslie pidió un método y el barista le explicó muy bien de qué se trataba. Lo cuenta en su reseña.\n2. Hay terraza.\n3. Si traes prisa, tu café también es para llevar.\n\n¿Cuál no sabías? #MaragoCoffee #PaseoDeMontejo #CafeEnMerida' },
  punto_de_vista: { angulo: 'antojo', tema: 'la pausa que se alarga', fuente: { cita: 'Cafetería de especialidad, ubicada en Mérida' },
    escenas: [e('140', 'Cuando ya *no puedes* más', 'Llevas horas diciendo que ahorita descansas.'), e('145', '"Nada más *un café*"', 'Te prometes que va a ser un café y ya.'), e('144', 'Sí, *claro*', 'Y acabas con una tostada francesa con fresas enfrente.')],
    cta: { titulo: 'Tu pausa está en Montejo', accion: 'Ven por tu café', voz: 'Tu pausa te espera en Márago.' },
    texto: 'El plan era un café y de regreso a trabajar.\n\nLuego viste la tostada francesa, con sus fresas y su azúcar glass, y el plan cambió.\n\nNo te juzgamos: a nosotros nos pasa igual. #MaragoCoffee #CafeEnMerida' },
  dime_sin_decirme: { angulo: 'etiqueta', tema: 'quien ama el café', fuente: { cita: 'los orígenes del café de especialidad' },
    escenas: [e('145', 'Dime que *amas el café*…', 'Dime que amas el café sin decirme que amas el café.'), e('715', '…*sin decirme* que lo amas', 'Yo empiezo: preguntas de qué origen es antes de sentarte.'), e('716', 'Y pides *otro* para el camino', 'Y te llevas otro para el camino.')],
    cta: { titulo: 'Ya sabes quién es', accion: 'Etiquétalo', voz: 'Etiquétalo. Ya sabes quién es.' },
    texto: 'Dime que amas el café sin decirme que amas el café.\n\nEmpezamos nosotros: preguntas de qué origen es antes de preguntar dónde te sientas.\n\nTe toca. Y etiqueta a quien ya se terminó el suyo y está viendo el tuyo. #MaragoCoffee #CafeDeEspecialidad' },
};
