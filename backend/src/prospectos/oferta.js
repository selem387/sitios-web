// Oferta a los negocios prospectados (17-dic-2026, Sebastián por voz: "Lo que va de regalo es la página y el mes de
// publicación es lo que se cobra", a 10 pesos por publicación).
// - La página (con su dominio) va de regalo y sigue en línea mientras la suscripción de publicaciones esté pagada.
// - 23-dic-2026 (Sebastián por voz: "si quieres pagar mes con mes, tienes que empezar por pagar el mes que te generé
//   gratuitamente", "te generamos las publicaciones gratuitamente, pero no que las publicamos"): el pago mensual se cobra desde
//   el primer día, 10 pesos por publicación en cada red. El mes de regalo queda solo en 3 meses y 1 año (mes/venta.js).
// - Del 21 al 23-dic el mensual empezaba con un mes gratis (prueba de Stripe de DIAS_GRATIS días). A quien ya lo había elegido
//   se le respeta: negocios.mes_gratis_prometido, que se marca una sola vez (mes/venta.js, migrarVenta).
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

// Una sola red (28-dic-2026, Sebastián: "Podemos hacer que publiquen en una sola por 300 al mes"): segunda opción, para quien diga que
// $600 al mes es mucho. negocios.redes_pago = 1 y red_pago = la que escogió; solo se publica en esa.
export const NOMBRE_RED = { facebook: 'Facebook', instagram: 'Instagram' };
/** La única red que paga ('facebook' | 'instagram'), o null si su plan es de las dos. */
export const redUnica = (n) => (Number(n?.redes_pago) === 1 && Object.hasOwn(NOMBRE_RED, n.red_pago || '') ? n.red_pago : null);

/** $1,350, $337.50: los centavos se escriben completos, y solo cuando los hay. */
export const peso = (n) => { const x = Number(n), d = Number.isInteger(x) ? 0 : 2; return `$${x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d })}`; };
/** Una línea con las tres opciones, como la dice Ari. */
export const textoPlanes = () => Object.values(FRECUENCIAS).map((p) => `${p.nombre.toLowerCase()} ${peso(p.mensual)}`).join(', ');

// Mes gratis del pago mensual: solo para quien lo eligió antes del cambio del 23-dic-2026.
export const DIAS_GRATIS = 30;
/** Fecha del primer cobro si activa en "desde". */
export const primerCobro = (desde = new Date()) => new Date(new Date(desde).getTime() + DIAS_GRATIS * 86400e3);
/** "sábado 20 de enero", hora de Mérida. */
export const textoFecha = (d) => new Date(d).toLocaleDateString('es-MX', { timeZone: 'America/Merida', weekday: 'long', day: 'numeric', month: 'long' });
/** ¿El pago mensual le empieza con un mes gratis? Solo a quien se le prometió antes del cambio y no ha tenido suscripción. */
export const tocaMesGratis = (n = {}) => Boolean(n.mes_gratis_prometido) && n.pago_estado !== 'baja' && !n.suscripcion_id;

// Candado: días de gracia entre el aviso de que se acabó la suscripción y la pausa de la página.
export const DIAS_GRACIA = 3;
export const OFERTA = 'pagina_gratis';
