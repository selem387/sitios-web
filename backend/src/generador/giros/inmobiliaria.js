// Mapa del giro "Inmobiliaria" (etapa 2, aprobado por Sebastián el 16-nov-2026; doc del proyecto claude/etapa2-mapa-por-giro-propuesta.md).
// orden: secciones del kit después de la portada (el giro manda en el orden). nombres: títulos de esas secciones.
// 17-dic-2026: Sebastián "apruébalas todas" (menos A–F y Spectral): todas las que pasan la prueba de plantillas quedan
// aprobadas y van al final de la lista de su giro (C y G no pasan la prueba y siguen fuera).
// lista: opciones en orden de preferencia; al cliente le tocan las primeras 6 (las demás quedan de respaldo).
// Este archivo es compartido: solo lo cambia el chat designado (el de la reorganización), nunca el chat de una opción.
// Plantillas que pasaron la prueba automática, aprobadas por Sebastián el 13-dic-2026 y puestas al final de su lista.
export const giro = {
  id: 'inmobiliaria',
  porOmision: 'base',
  variantes: {
    base: {
      subtipos: [],
      orden: ['trabajo', 'servicios', 'sobre', 'equipo', 'resenas', 'proceso', 'video', 'faq', 'contacto'],
      nombres: { trabajo: 'Propiedades', servicios: 'Cómo te ayudamos', sobre: 'Quiénes somos', equipo: 'Asesores', resenas: 'Clientes', proceso: 'Cómo comprar o rentar con nosotros', faq: 'Preguntas frecuentes', contacto: 'Contáctanos' },
      lista: ['C', 'A', 'G', 'M', 'O', 'K', 'B', 'E', 'D', 'BC', 'BD', 'BE', 'BF', 'BG', 'H', 'J', 'L', 'N'],
    },
  },
};
