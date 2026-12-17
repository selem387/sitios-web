// Oferta a los negocios prospectados (17-dic-2026, Sebastián por voz: "Lo que va de regalo es la página y el mes de
// publicación es lo que se cobra", a 10 pesos por publicación).
// - La página (con su dominio) va de regalo y sigue en línea mientras la suscripción de publicaciones esté pagada.
// - Se cobra la suscripción mensual desde el primer mes (sin mes gratis): 10 pesos por publicación en cada red.
// - Redes: solo las que el publicador conecta hoy, Facebook e Instagram (17-dic, Sebastián dijo que sí a no prometer
//   TikTok). Base 2 redes; si solo quiere una, 1.
// Aquí solo viven los números, para que Ari, el arranque, el seguimiento y GHL digan lo mismo.

export const PRECIO_PUBLICACION = 10;
export const REDES_BASE = 2;
export const REDES_MAX = 2; // Facebook e Instagram
const SEMANAS_POR_MES = 52 / 12;

/** Publicaciones al mes por red según las veces por semana (redondeado). */
export const publicacionesAlMes = (vecesPorSemana) => Math.round(vecesPorSemana * SEMANAS_POR_MES);

function plan(clave, nombre, veces, redes = REDES_BASE) {
  const porRed = publicacionesAlMes(veces);
  const mensual = porRed * redes * PRECIO_PUBLICACION;
  return { clave, nombre, veces, publicaciones_por_red: porRed, redes, mensual, texto: `${nombre.toLowerCase()}: $${mensual.toLocaleString('es-MX')} al mes (${porRed} publicaciones en cada una de ${redes} redes, a $${PRECIO_PUBLICACION} cada una)` };
}

/** Las tres frecuencias. diario: 30 × 2 × 10 = $600 · tres: 13 × 2 × 10 = $260 · dos: 9 × 2 × 10 = $180. */
export function frecuencias(redes = REDES_BASE) {
  return {
    diario: plan('diario', 'Todos los días', 7, redes),
    tres: plan('tres', '3 veces por semana', 3, redes),
    dos: plan('dos', '2 veces por semana', 2, redes),
  };
}
export const FRECUENCIAS = frecuencias();
// Claves de antes del 17-dic (solo para mostrar el nombre de clientes viejos; ya no se ofrecen).
const VIEJAS = { cuatro: '4 veces por semana' };
export const nombreFrecuencia = (f) => FRECUENCIAS[f]?.nombre || VIEJAS[f] || f || null;
/** Redes válidas: 1 o 2 (Facebook e Instagram); más de 2 se queda en 2; si no se sabe, REDES_BASE. */
export const redesValidas = (r) => { const n = Number(r); if (r == null || r === '' || !Number.isInteger(n) || n < 1) return REDES_BASE; return Math.min(n, REDES_MAX); };
/** Lo que paga al mes con esa frecuencia (o el diario si no ha elegido) y sus redes: para GHL y avisos. */
export const mensualDe = (f, redes = REDES_BASE) => { const F = frecuencias(redesValidas(redes)); return (F[f] || F.diario).mensual; };

const peso = (n) => `$${Number(n).toLocaleString('es-MX')}`;
/** Una línea con las tres opciones, como la dice Ari. */
export const textoPlanes = () => Object.values(FRECUENCIAS).map((p) => `${p.nombre.toLowerCase()} ${peso(p.mensual)}`).join(', ');

// Candado: días de gracia entre el aviso de que se acabó la suscripción y la pausa de la página.
export const DIAS_GRACIA = 3;
export const OFERTA = 'pagina_gratis';
