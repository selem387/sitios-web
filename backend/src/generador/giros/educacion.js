// Mapa del giro "Educación" (etapa 2, aprobado por Sebastián el 16-nov-2026; doc del proyecto claude/etapa2-mapa-por-giro-propuesta.md).
// orden: secciones del kit después de la portada (el giro manda en el orden). nombres: títulos de esas secciones.
// Plantillas Webby U–Z aprobadas por Sebastián el 7-dic-2026 y puestas al frente de su giro.
// 17-dic-2026: Sebastián "apruébalas todas" (menos A–F y Spectral): todas las que pasan la prueba de plantillas quedan
// aprobadas y van al final de la lista de su giro (C y G no pasan la prueba y siguen fuera).
// 17-dic-2026: Aula (CH) y Acervo (CI) pasan la prueba de plantillas y entran después de Y y U; A–F quedan al final.
// lista: opciones en orden de preferencia; al cliente le tocan las primeras 6 (las demás quedan de respaldo).
// Este archivo es compartido: solo lo cambia el chat designado (el de la reorganización), nunca el chat de una opción.
export const giro = {
  id: 'educacion',
  porOmision: 'base',
  variantes: {
    base: {
      subtipos: [],
      orden: ['servicios', 'sobre', 'equipo', 'trabajo', 'proceso', 'resenas', 'video', 'faq', 'contacto'],
      nombres: { servicios: 'Cursos', sobre: 'Quién enseña', equipo: 'Maestros', trabajo: 'Así son las clases', proceso: 'Cómo inscribirte', resenas: 'Alumnos', faq: 'Preguntas frecuentes', contacto: 'Inscríbete' },
      lista: ['Y', 'U', 'CH', 'CI', 'L', 'R', 'J', 'H', 'B', 'A', 'E', 'D'],
    },
  },
};
