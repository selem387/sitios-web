// Mapa del giro "Genérico (y negocios sin giro)" (etapa 2, aprobado por Sebastián el 16-nov-2026; doc del proyecto claude/etapa2-mapa-por-giro-propuesta.md).
// orden: secciones del kit después de la portada (el giro manda en el orden). nombres: títulos de esas secciones.
// Plantillas Webby U–Z aprobadas por Sebastián el 7-dic-2026 y puestas al frente de su giro.
// 17-dic-2026: Sebastián "apruébalas todas" (menos A–F y Spectral): todas las que pasan la prueba de plantillas quedan
// aprobadas y van al final de la lista de su giro (C y G no pasan la prueba y siguen fuera).
// lista: opciones en orden de preferencia; al cliente le tocan las primeras 6 (las demás quedan de respaldo).
// Este archivo es compartido: solo lo cambia el chat designado (el de la reorganización), nunca el chat de una opción.
// Plantillas AA–AI (AH no existe) aprobadas por Sebastián el 8-dic-2026.
// Plantillas que pasaron la prueba automática, aprobadas por Sebastián el 13-dic-2026 y puestas al final de su lista.
export const giro = {
  id: 'generico',
  porOmision: 'base',
  variantes: {
    base: {
      subtipos: [],
      orden: ['trabajo', 'servicios', 'sobre', 'equipo', 'resenas', 'proceso', 'video', 'faq', 'contacto'],
      nombres: { trabajo: 'Nuestro trabajo', servicios: 'Servicios', sobre: 'Quiénes somos', equipo: 'Equipo', resenas: 'Clientes', proceso: 'Cómo funciona', faq: 'Preguntas frecuentes', contacto: 'Contacto' },
      lista: ['U', 'Y', 'AD', 'A', 'B', 'C', 'D', 'E', 'F', 'K', 'H', 'BP', 'BQ', 'BR', 'BU', 'T', 'I', 'J', 'L', 'M', 'N', 'R', 'AB', 'BS', 'BT'],
    },
  },
};
