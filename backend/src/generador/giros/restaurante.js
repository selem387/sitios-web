// Mapa del giro "Restaurantes y cafeterías" (etapa 3, aprobado por Sebastián el 18 y 19-nov-2026; doc del proyecto
// claude/etapa3-restaurantes.md). Sus secciones no son las del kit general: son las de la plantilla de restaurante
// (generador/restaurante/plantilla.js). orden: todas las opciones lo siguen. lista: A–F de restaurante (letras propias,
// opciones/restaurante/) y la P (Ficha en movimiento) de respaldo; las opciones nuevas de restaurante entran aquí después
// de las dos aprobaciones de Sebastián. Este archivo es compartido: solo lo cambia el chat designado.
export const SECCIONES_RESTAURANTE = Object.freeze(['destacados', 'menu', 'categorias', 'resenas', 'contacto']);
// Plantillas AA–AI (AH no existe) aprobadas por Sebastián el 8-dic-2026.
export const giro = {
  id: 'restaurante',
  porOmision: 'base',
  variantes: {
    base: {
      subtipos: [],
      orden: ['destacados', 'menu', 'categorias', 'resenas', 'contacto'],
      nombres: {},
      // 12-dic-2026: AJ y AK aprobadas por Sebastián; las nuevas salen antes que las A–F (ver restaurante/plantilla.js).
      // 17-dic-2026: CD Pizarra, CE Rincón, CF Taberna y CG Once, hechas a partir de sitios modelo y aprobadas por
      // Sebastián ("haz las que falten... y de una vez apruébalas"); salen después de AG/AI/AJ/AK.
      lista: ['AG', 'AI', 'AJ', 'AK', 'CD', 'CE', 'CF', 'CG', 'A', 'B', 'C', 'D', 'E', 'F', 'P'],
      // 17-dic-2026 (Sebastián: "apruébalas todas", menos A–F y Spectral): plantillas generales que también sirven a
      // restaurantes y cafeterías. Entran después de las de restaurante, por el puente de propuestas_html.js
      // (generalesParaRestaurante), con el menú como lista de platillos, hasta llegar a 6 por negocio.
      generales: ['AF', 'CC', 'I', 'Z', 'Q', 'AE', 'O', 'V', 'CB', 'U', 'Y', 'AD', 'BU', 'BR', 'BQ', 'BP', 'H', 'K'],
    },
  },
};
