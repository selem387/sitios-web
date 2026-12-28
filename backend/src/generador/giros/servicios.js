// Mapa del giro "Servicios profesionales" (etapa 2, aprobado por Sebastián el 16-nov-2026; doc del proyecto claude/etapa2-mapa-por-giro-propuesta.md).
// orden: secciones del kit después de la portada (el giro manda en el orden). nombres: títulos de esas secciones.
// Plantillas Webby U–Z aprobadas por Sebastián el 7-dic-2026 y puestas al frente de su giro.
// 17-dic-2026: Sebastián "apruébalas todas" (menos A–F y Spectral): todas las que pasan la prueba de plantillas quedan
// aprobadas y van al final de la lista de su giro (C y G no pasan la prueba y siguen fuera).
// lista: opciones en orden de preferencia; al cliente le tocan las primeras 6 (las demás quedan de respaldo).
// Este archivo es compartido: solo lo cambia el chat designado (el de la reorganización), nunca el chat de una opción.
// Plantillas AA–AI (AH no existe) aprobadas por Sebastián el 8-dic-2026.
// Plantillas que pasaron la prueba automática, aprobadas por Sebastián el 13-dic-2026 y puestas al final de su lista.
import { ES_BELLEZA } from './belleza.js';
export const giro = {
  id: 'servicios',
  porOmision: 'profesionales',
  variantes: {
    profesionales: {
      subtipos: ['legal', 'contador_consultor'],
      orden: ['servicios', 'sobre', 'equipo', 'proceso', 'resenas', 'trabajo', 'video', 'faq', 'contacto'],
      nombres: { servicios: 'Cómo te ayudamos', sobre: 'Quién te atiende', equipo: 'Equipo', proceso: 'Cómo trabajamos', resenas: 'Clientes', trabajo: 'Nuestro espacio', faq: 'Preguntas frecuentes', contacto: 'Agenda una consulta' },
      lista: ['U', 'Y', 'R', 'F', 'B', 'L', 'H', 'J', 'E', 'A', 'D', 'K', 'N', 'T', 'BS', 'BT', 'BV', 'BW', 'BX', 'BY', 'AB', 'I', 'M', 'AD', 'BP', 'BQ', 'BR', 'BU'],
    },
    // Agencias y estudios creativos (24-nov-2026, caso Intiviso Lab: a una agencia de marketing le tocaba la lista sobria
    // de abogados y contadores). Primero las opciones con movimiento y narrativa, las de referencias premiadas.
    creativos: {
      subtipos: ['agencia_marketing'],
      // Sin subtipo asignado todavía (se resuelve al cierre de la entrevista), se reconoce por el giro que dijo el cliente.
      detectar: /marketing|mercadotecnia|publicidad|agencia|branding|contenidos?|creativ|dise[nñ]o gr[aá]fico|audiovisual|producci[oó]n de (video|contenido)|podcast|redes sociales|social media/i,
      orden: ['servicios', 'trabajo', 'proceso', 'sobre', 'equipo', 'resenas', 'video', 'faq', 'contacto'],
      nombres: { servicios: 'Lo que hacemos', trabajo: 'Proyectos', proceso: 'Cómo trabajamos', sobre: 'Quiénes somos', equipo: 'Equipo', resenas: 'Clientes', faq: 'Preguntas frecuentes', contacto: 'Cotiza tu proyecto' },
      lista: ['K', 'N', 'J', 'M', 'Y', 'R', 'I', 'H', 'L', 'G', 'C', 'B', 'A', 'E', 'T', 'BS', 'BT', 'BV', 'BW', 'BX', 'BY', 'AB', 'AD', 'BP', 'BQ', 'BR', 'BU'],
    },
    // Salones de belleza, uñas y barberías (28-dic-2026, Sebastián: "Sí, salones"). Rizo salió del sitio de un salón y Navaja del de una barbería.
    // manda: se reconoce por su giro aunque traiga otro subtipo (el de omisión de servicios es contador).
    // Fuera las de consultorio (BH, BI, BJ): traen escritas "tu primera cita" con el médico y "en cada consulta". Tampoco BL (abre con una ciudad y un puente en lugar del salón), L ("Paquetes y precios") ni BP ("Lo hacemos mejor", "Cotizar"). BW casi al final: su portada dice "Proyecto destacado".
    belleza: {
      subtipos: ['belleza'], manda: true,
      detectar: ES_BELLEZA,
      orden: ['servicios', 'trabajo', 'sobre', 'equipo', 'resenas', 'proceso', 'video', 'faq', 'contacto'],
      nombres: { servicios: 'Servicios', trabajo: 'Nuestro trabajo', sobre: 'El salón', equipo: 'Quién te atiende', resenas: 'Lo que dicen de nosotros', proceso: 'Cómo agendar', faq: 'Preguntas frecuentes', contacto: 'Visítanos' }, // "Agenda tu cita" ya lo dice el botón: salía dos veces en el menú
      lista: ['BU', 'BN', 'Y', 'BQ', 'AD', 'BS', 'BY', 'U', 'K', 'N', 'J', 'M', 'H', 'BR', 'BW', 'AC'],
    },
    visual: {
      subtipos: ['fotografia'],
      orden: ['trabajo', 'servicios', 'sobre', 'equipo', 'resenas', 'proceso', 'video', 'faq', 'contacto'],
      nombres: { trabajo: 'Portafolio', servicios: 'Paquetes', sobre: 'Sobre mí', equipo: 'Equipo', resenas: 'Clientes', proceso: 'Cómo trabajamos', faq: 'Preguntas frecuentes', contacto: 'Hablemos' },
      lista: ['C', 'G', 'M', 'A', 'I', 'H', 'K', 'B', 'E', 'D', 'T', 'BS', 'BT', 'BV', 'BW', 'BX', 'BY', 'AB', 'N', 'J', 'L', 'AD', 'BP', 'BQ', 'BR', 'BU'],
    },
    proyectos: {
      subtipos: ['arquitectura_construccion'],
      orden: ['trabajo', 'servicios', 'sobre', 'equipo', 'resenas', 'proceso', 'video', 'faq', 'contacto'],
      nombres: { trabajo: 'Proyectos', servicios: 'Paquetes', sobre: 'Sobre mí', equipo: 'Equipo', resenas: 'Clientes', proceso: 'Cómo trabajamos', faq: 'Preguntas frecuentes', contacto: 'Hablemos' },
      lista: ['AB', 'C', 'G', 'M', 'A', 'I', 'H', 'K', 'B', 'E', 'D', 'BV', 'BW', 'BX', 'BY', 'T', 'BS', 'BT', 'N', 'J', 'L', 'AD', 'BP', 'BQ', 'BR', 'BU'],
    },
  },
};
