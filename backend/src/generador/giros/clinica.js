// Mapa del giro "Clínica" (etapa 2, aprobado por Sebastián el 16-nov-2026; doc del proyecto claude/etapa2-mapa-por-giro-propuesta.md).
// orden: secciones del kit después de la portada (el giro manda en el orden). nombres: títulos de esas secciones.
// Plantillas Webby U–Z aprobadas por Sebastián el 7-dic-2026 y puestas al frente de su giro.
// 17-dic-2026: Sebastián "apruébalas todas" (menos A–F y Spectral): todas las que pasan la prueba de plantillas quedan
// aprobadas y van al final de la lista de su giro (C y G no pasan la prueba y siguen fuera).
// lista: opciones en orden de preferencia; al cliente le tocan las primeras 6 (las demás quedan de respaldo).
// Este archivo es compartido: solo lo cambia el chat designado (el de la reorganización), nunca el chat de una opción.
// Plantillas AA–AI (AH no existe) aprobadas por Sebastián el 8-dic-2026.
export const giro = {
  id: 'clinica',
  porOmision: 'resultados',
  variantes: {
    resultados: {
      subtipos: ['dental', 'estetica_spa'],
      orden: ['servicios', 'sobre', 'equipo', 'trabajo', 'resenas', 'proceso', 'video', 'faq', 'contacto'],
      nombres: { servicios: 'Tratamientos', sobre: 'Quién te atiende', equipo: 'Equipo', trabajo: 'Resultados', resenas: 'Pacientes', proceso: 'Tu primera cita', faq: 'Preguntas frecuentes', contacto: 'Agenda tu cita' },
      lista: ['X', 'AC', 'A', 'R', 'B', 'L', 'E', 'F', 'D', 'K', 'H', 'BH', 'BI', 'BJ', 'BK', 'BL', 'BM', 'BN', 'BO', 'U', 'Y', 'AD'],
    },
    espacio: {
      subtipos: ['medica', 'veterinaria'],
      orden: ['servicios', 'sobre', 'equipo', 'trabajo', 'resenas', 'proceso', 'video', 'faq', 'contacto'],
      nombres: { servicios: 'Tratamientos', sobre: 'Quién te atiende', equipo: 'Equipo', trabajo: 'Nuestro espacio', resenas: 'Pacientes', proceso: 'Tu primera cita', faq: 'Preguntas frecuentes', contacto: 'Agenda tu cita' },
      lista: ['X', 'AC', 'A', 'R', 'B', 'L', 'E', 'F', 'D', 'K', 'H', 'BH', 'BI', 'BJ', 'BK', 'BL', 'BM', 'BN', 'BO', 'U', 'Y', 'AD'],
    },
  },
};
