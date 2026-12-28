// Cuánto pesa cada criterio al calificar las ideas y cuántas publicaciones salen de cada tipo, por giro (23-dic-2026, Sebastián: mejora 6).
// Son supuestos iniciales: cuando haya resultados de lo publicado, se corrigen AQUÍ, sin tocar cómo se califica (ideas.js).
// Un giro solo escribe lo que cambia; lo demás lo toma del que hereda y, al final, de "general".
//   puntos:  de 100. datos = respaldo en lo que se sabe del negocio; giro = qué tan bien va ese ángulo en ese giro; concreto = nombra
//            un producto, precio, persona o plan; foto = hay una foto de eso; novedad = no se parece a las que ya van.
//   cuotas:  cuántas de cada 30, por tipo de publicación.
//   angulos: de 0 a 1, qué tan bien va cada ángulo en ese giro.

import { ES_BELLEZA } from '../generador/giros/belleza.js';

/** Los tipos de publicación y qué ángulos (guion.js) caen en cada uno. */
export const TIPOS = {
  producto: { que: 'un producto, platillo o servicio concreto', salon: 'un servicio o trabajo concreto', angulos: ['producto', 'antojo', 'comparacion', 'detalle', 'lista'] },
  oferta: { que: 'una oferta vigente o un plan (a qué venir, con quién, en qué ocasión)', angulos: ['promocion', 'precio', 'evento', 'ocasion', 'para_quien'] },
  resena: { que: 'lo que dijo un cliente', angulos: ['resena', 'confianza'] },
  duda: { que: 'una duda que frena a quien quiere ir', angulos: ['pregunta_frecuente', 'guia', 'servicio', 'horario', 'ubicacion'] },
  compartir: { que: 'algo que dan ganas de mandarle a alguien o de contestar', angulos: ['etiqueta', 'pregunta', 'reto'] },
  lugar: { que: 'el lugar, su gente o su historia', angulos: ['ambiente', 'historia', 'diferenciador'] },
};

export const AJUSTES = {
  general: {
    puntos: { datos: 30, giro: 25, concreto: 20, foto: 15, novedad: 10 },
    cuotas: { producto: 8, oferta: 4, resena: 6, duda: 6, compartir: 4, lugar: 2 },
    por_resena: 2, // ninguna reseña sale en más publicaciones que estas
    angulos: { producto: 0.9, antojo: 0.4, comparacion: 0.7, detalle: 0.6, lista: 0.7, promocion: 1, precio: 1, evento: 0.8, ocasion: 0.7, para_quien: 0.8, resena: 0.9, confianza: 0.7,
      pregunta_frecuente: 0.9, guia: 0.9, servicio: 0.8, horario: 0.5, ubicacion: 0.5, etiqueta: 0.6, pregunta: 0.7, reto: 0.4, ambiente: 0.5, historia: 0.6, diferenciador: 0.8 },
  },
  restaurante: {
    cuotas: { producto: 10, oferta: 5, resena: 5, duda: 3, compartir: 5, lugar: 2 },
    angulos: { producto: 1, antojo: 1, comparacion: 0.9, lista: 0.6, evento: 0.9, ocasion: 0.8, para_quien: 0.7, confianza: 0.5, pregunta_frecuente: 0.8, guia: 0.7, servicio: 0.7, etiqueta: 0.9, pregunta: 0.8, reto: 0.6, ambiente: 0.7, diferenciador: 0.7 },
  },
  cafeteria: { hereda: 'restaurante', angulos: { ocasion: 0.9, ambiente: 0.9, guia: 0.8 } },
  clinica: {
    cuotas: { producto: 6, oferta: 3, resena: 6, duda: 10, compartir: 3, lugar: 2 },
    angulos: { antojo: 0, comparacion: 0.5, pregunta_frecuente: 1, guia: 1, confianza: 0.9, reto: 0.2, etiqueta: 0.4, ambiente: 0.6 },
  },
  // Salones de belleza, uñas y barberías: el trabajo que se ve en la foto y lo que dicen sus clientas; un salón no se "antoja".
  belleza: { cuotas: { producto: 9, oferta: 4, resena: 6, duda: 5, compartir: 4, lugar: 2 }, angulos: { producto: 1, antojo: 0, detalle: 0.8, ocasion: 0.9, etiqueta: 0.8, reto: 0.3 } },
  tienda: { cuotas: { producto: 11, oferta: 5, resena: 4, duda: 4, compartir: 4, lugar: 2 }, angulos: { producto: 1, antojo: 0.6, comparacion: 0.9, detalle: 0.8, ocasion: 0.8 } },
};
/** Giros más finos que los de la página web: el primero que coincida manda. */
export const FINOS = [['cafeteria', /\bcaf(e|es|eteria\w*)\b|\bcoffee\b/], ['belleza', ES_BELLEZA]];
