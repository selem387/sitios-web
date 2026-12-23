// Cien reseñas inventadas de una cafetería inventada, y una IA simulada que las clasifica como lo haría la de verdad (con sus errores).
const NOMBRES = ['Ana', 'Beto', 'Carla', 'Diego', 'Elena', 'Fer', 'Gina', 'Hugo', 'Inés', 'Juan'];
const PAN = ['El pan de la casa está buenísimo', 'Vengan por el pan, se nota que lo hacen con cariño', 'Me llevé dos bolsas de pan dulce', 'El pan de elote es otra cosa'], PATIO = ['El patio con árboles es para quedarse', 'Nos sentamos en el patio y se fue la tarde', 'El patio es fresco hasta en mayo'], HOT = ['Los hotcakes de plátano son enormes', 'Pidan los hotcakes de plátano, no hay falla'];
const linea = (l, i, cola) => `${l[i % l.length]} ${cola}, visita ${['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'][i % 9]}${'abcdefghij'[Math.floor(i / 9)]}.`;

/** 1-40 pan, 41-65 patio, 66-75 hotcakes, 76-80 con algo que no se cita, 81-100 dudas y quejas. */
export function cien() {
  const out = [], poner = (texto, estrellas = 5, x = {}) => out.push({ texto, estrellas, fecha: '2026-09-15', nombre: NOMBRES[out.length % 10], ...x });
  for (let i = 0; i < 40; i++) poner(linea(PAN, i, 'y volvería por más'));
  for (let i = 0; i < 25; i++) poner(linea(PATIO, i, 'con un café en la mano'), 4);
  for (let i = 0; i < 10; i++) poner(linea(HOT, i, 'y alcanzan para dos'));
  poner('Rodrigo nos atendió increíble y nos recomendó todo el menú.'); poner('El desayuno cuesta $180 y vale cada peso, de verdad.'); poner('Muy rico el pan pero carísimo para lo que es la porción.', 4); poner('Hace años que vengo y el pan sigue igual de bueno siempre.', 5, { fecha: '2019-02-02' }); poner('Mejor que la cafetería de enfrente por mucho, ni se compara.');
  for (let i = 0; i < 8; i++) poner(`Rico todo, pero estacionarse fue un problema ${i}`, 3);
  for (let i = 0; i < 6; i++) poner(`Fuimos con niños y no sabíamos si había dónde sentarlos ${i}`, 4);
  for (let i = 0; i < 6; i++) poner(`Tardaron muchísimo en traer la cuenta, hubo que esperar ${i}`, 2);
  return out;
}
export const material = () => ({ folio: 'aaaa11', nombre: 'Café Sol', giro: 'cafetería', bio: '', diferenciador: 'El pan hecho en casa', historia: '', calificacion: 4.6, total_resenas: 1230, vegano: false,
  productos: [{ nombre: 'Pan dulce' }, { nombre: 'Hotcakes' }], resenas: [{ texto: 'El pan de la casa se acaba temprano porque todos lo piden', nombre: 'Laura' }, { texto: 'El café con leche me supo a casa de mi abuela', nombre: 'Memo' }, { texto: 'Un lugar tranquilo para leer toda la mañana', nombre: 'Nora' }],
  preguntas: [{ pregunta: '¿Tienen estacionamiento?', respuesta: 'Sí, tenemos estacionamiento propio' }, { pregunta: '¿Tienen sillas para niños?', respuesta: 'Contamos con sillas altas para niños' }], horarios: 'lunes: 8:00–14:00', direccion: { calle: 'Calle 60 455', ciudad: 'Mérida' }, whatsapp: '9991234567', redes: {}, logo: null, publicaciones: [],
  fotos: [1, 2, 3, 4, 5, 6].map((i) => ({ id: String(i), url: `https://x.mx/${i}.jpg`, que: `foto ${i}`, nombre: '' })) });

const rango = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
/** Exagera un tema (dice que 90 reseñas hablan del pan), inventa otro y propone una respuesta que no existe. */
export function ia() {
  const vio = [];
  return { vio, pedir: async (o) => {
    vio.push(o);
    if (/^Lees las reseñas/.test(o.system)) return { data: { elogios: [{ tema: 'los hotcakes de plátano', palabras: ['hotcakes'], resenas: rango(66, 75) }, { tema: 'el pan de la casa', palabras: ['pan'], resenas: rango(1, 90) }, { tema: 'el patio con árboles', palabras: ['patio'], resenas: rango(41, 65) }, { tema: 'la alberca', palabras: ['alberca'], resenas: [1, 2, 3] }],
      dudas: [{ duda: '¿Hay dónde estacionarse?', palabras: ['estacionarse'], resenas: rango(81, 88) }, { duda: '¿Se puede ir con niños?', palabras: ['niños'], resenas: rango(89, 94) }, { duda: '¿Hay que esperar mucho?', palabras: ['esperar'], resenas: rango(95, 100) }, { duda: '¿Aceptan perros?', palabras: ['perros'], resenas: [4, 5] }], no_citar: [76, 78, 80, ...rango(81, 100)] }, usage: { input_tokens: 9000, output_tokens: 900 }, model: 'qwen-plus' };
    if (/resolver en sus publicaciones las dudas/.test(o.system)) return { data: { respuestas: [{ numero: 1, respuesta: 'Sí, tenemos estacionamiento propio' }, { numero: 2, respuesta: 'Contamos con sillas altas para niños' }, { numero: 3, respuesta: 'Servimos en cinco minutos' }] }, usage: { input_tokens: 1500, output_tokens: 80 }, model: 'qwen-plus' };
    throw new Error('la IA simulada no sabe contestar eso');
  } };
}
