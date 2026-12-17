// Mapa del giro "Oficios" (etapa 2, aprobado por Sebastián el 16-nov-2026; doc del proyecto claude/etapa2-mapa-por-giro-propuesta.md).
// orden: secciones del kit después de la portada (el giro manda en el orden). nombres: títulos de esas secciones.
// 17-dic-2026: Sebastián "apruébalas todas" (menos A–F y Spectral): todas las que pasan la prueba de plantillas quedan
// aprobadas y van al final de la lista de su giro (C y G no pasan la prueba y siguen fuera).
// lista: opciones en orden de preferencia; al cliente le tocan las primeras 6 (las demás quedan de respaldo).
// Este archivo es compartido: solo lo cambia el chat designado (el de la reorganización), nunca el chat de una opción.
// Plantillas AA–AI (AH no existe) aprobadas por Sebastián el 8-dic-2026.
// Plantillas que pasaron la prueba automática, aprobadas por Sebastián el 13-dic-2026 y puestas al final de su lista.
export const giro = {
  id: 'oficios',
  porOmision: 'base',
  variantes: {
    base: {
      subtipos: [],
      orden: ['servicios', 'trabajo', 'resenas', 'sobre', 'equipo', 'proceso', 'faq', 'contacto'],
      nombres: { servicios: 'Servicios', trabajo: 'Trabajos realizados', resenas: 'Clientes', sobre: 'Quién soy', equipo: 'Equipo', proceso: 'Cómo pedir tu servicio', faq: 'Preguntas frecuentes', contacto: 'Pide tu servicio' },
      lista: ['AB', 'C', 'A', 'E', 'D', 'G', 'F', 'K', 'AO', 'AP', 'AQ', 'AT', 'AV', 'AW', 'AX', 'AZ', 'BA', 'BB'],
    },
  },
};
