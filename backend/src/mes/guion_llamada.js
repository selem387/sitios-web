// Lo que ve quien llama al negocio (25-dic-2026, Sebastián: "darle la información de las promociones a la operadora que esté llamando,
// sea Jessica o quien sea, para que pregunte directamente si la promoción X o Y está vigente", y "sacar la fecha de la publicación").
// - El guion es el que él aprobó el 24-dic, con las promociones de ese negocio puestas en la primera pregunta y el nombre de quien llama.
// - La fecha: hasta el 25-dic el extractor recibía la de Facebook y la perdía (extractor/src/fuentes.js), así que lo leído antes no la
//   tiene. VISTAS son las que se vieron ese día en la página pública de cada negocio. Si solo se sabe que es anterior a otra, se dice así.
//   Nada de esto cambia los datos del negocio: solo se enseña.
import { deFecha, OFERTA, PRECIO, revisarTexto } from './ofertas.js';
import { planDe } from '../calendario/precio_del_dia.js';
import { PRECIO_PUBLICACION } from '../prospectos/oferta.js';

const DIA = 86400000;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** "20 de octubre" si es de este año; con el año si no. f = AAAA-MM-DD. */
export const diaDe = (f, hoy) => `${Number(f.slice(8, 10))} de ${MESES[Number(f.slice(5, 7)) - 1]}${f.slice(0, 4) === String(hoy).slice(0, 4) ? '' : ` de ${f.slice(0, 4)}`}`;
const dias = (f, hoy) => Math.round((Date.parse(`${hoy}T12:00:00Z`) - Date.parse(`${f}T12:00:00Z`)) / DIA);
/** Más o menos hace cuánto: "hace 3 semanas". null si la fecha no sirve o todavía no llega. */
export function haceCuanto(f, hoy) {
  const d = /^\d{4}-\d\d-\d\d$/.test(f || '') ? dias(f, hoy) : NaN;
  if (!(d >= 0)) return null;
  if (d < 2) return d ? 'ayer' : 'hoy';
  if (d < 14) return `hace ${d} días`;
  if (d < 60) return `hace ${Math.round(d / 7)} semanas`;
  if (d < 700) return `hace ${Math.round(d / 30.44)} meses`;
  return `hace más de ${Math.max(1, Math.floor(d / 365.25))} ${d < 731 ? 'año' : 'años'}`;
}

const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9$]+/g, ' ').trim();
/** Vistas en el Facebook de cada uno el 25-dic-2026. dice: un pedazo de la publicación. decir: cómo preguntarla, si su texto no se entiende solo. fecha: la suya. antes: no estaba entre las de esa fecha en adelante. */
export const VISTAS = {
  '43khae': [{ dice: 'El plan incluye café + pan', antes: '2026-11-14', decir: 'el café con pan por $80, los martes, miércoles y jueves' }, { dice: 'Croissandwich + Americano o Latte Frío', antes: '2026-11-14', decir: 'el croissandwich con americano o latte frío por $115, de lunes a viernes de 12 a 5' }],
  dz35xs: [{ dice: 'Prepárate para una explosión de sabor', fecha: '2026-10-20', decir: 'la hamburguesa Yummy con papas y aderezo por $149' }],
  '9x8juq': [{ dice: '¿Un 2x1 y cervezas a $25?', antes: '2026-12-05', decir: 'las entradas, los boneless y las pastas al 2x1, y las cervezas a $25' }],
  qvz8uv: [{ dice: 'SUPERBOWL Este domingo', fecha: '2025-02-07' }, { dice: 'Los Burritos están hoy a ¡2×$299!', fecha: '2025-01-16' }, { dice: 'Festeja a tus hij@s en su día', fecha: '2022-04-30' },
    { dice: 'Los Burritos están ¡2×$220!', antes: '2022-03-07', decir: 'los burritos a dos por $220 y las cervezas a dos por $40' }, ...["¡HOY DOMINGO! Las Burger's están ¡2×$150!", "Hoy nuestras Burger's de sirloin están al", "Cervezas ¡2×$40! Y Burger's ¡2×$150! SOLO HOY SÁBADO"].map((dice) => ({ dice, antes: '2022-03-07' }))],
  qy3wbs: [{ dice: 'nuestra promoción de 2 capuchinos con un tiramisú', antes: '2024-07-09' }],
};
/** Lo que dicen los anuncios en imagen, vistos el 25-dic-2026: de ellos solo se guardó una descripción de la foto. texto: como se propone publicarla; sin él, se escribe al confirmar. */
export const LEIDAS = {
  dz35xs: [{ imagen: 'bb3d08c2-bd86-4333-a1bb-48f7b477da7c/f2.jpg', decir: 'los smoothies de mango y de tamarindo' }, { imagen: 'bb3d08c2-bd86-4333-a1bb-48f7b477da7c/f6.jpg', decir: 'los jueves de papas gratis en la compra de 24 alitas', texto: 'Los jueves, en la compra de 24 alitas, gratis una orden de papas a la francesa.' }],
  qvz8uv: [{ imagen: '8e3cfc4e-1796-4da0-a4e5-d670f66f4e60/f6.jpg', decir: 'las hamburguesas de atún a dos por $150', texto: 'Hamburguesas de atún 2×$150.' }, { imagen: '8e3cfc4e-1796-4da0-a4e5-d670f66f4e60/f14.jpg', decir: 'las hamburguesas al 2x1, de 6 de la tarde a 1 de la mañana', texto: 'Hamburguesas al 2x1, de 6 PM a 1 AM. Aplican restricciones.' }],
};
/** A las que no tienen fecha les pone la que se vio, y a las de imagen lo que dice. No cambia las que recibe. */
export const conFecha = (folio, lista) => lista.map((x) => {
  const i = x.descrita && LEIDAS[folio]?.find((y) => x.imagen?.endsWith(`/${y.imagen}`));
  if (i) return { ...x, decir: i.decir, ...(i.texto ? { texto: i.texto, descrita: false } : {}) };
  if (x.fecha || !VISTAS[folio]) return x;
  const o = plano(x.original), v = VISTAS[folio].find((y) => o.includes(plano(y.dice)));
  return v ? { ...x, ...(v.fecha ? { fecha: v.fecha } : { antes: v.antes }), ...(v.decir ? { decir: v.decir } : {}) } : x;
});
/** "La publicó hace 2 meses (20 de octubre)." Vacío si no viene de una publicación. */
export function cuando(x, hoy, { dueno = false } = {}) {
  const sujeto = dueno ? 'La publicaste' : 'La publicó';
  const h = haceCuanto(x.fecha, hoy), a = haceCuanto(x.antes, hoy);
  if (h) return `${sujeto} ${h} (${diaDe(x.fecha, hoy)}).`;
  if (a) return `${sujeto} antes del ${diaDe(x.antes, hoy)}: ${/^hace/.test(a) ? a.replace(/hace (?!más)/, 'hace más de ') : 'hace más de un día'}.`;
  if (!/Facebook|Instagram|red social|anuncio en imagen/.test(x.fuente || '')) return '';
  return x.liga ? 'Abre la publicación para ver de cuándo es.' : 'No tenemos de cuándo es.';
}
/** ¿Tiene más de un año? A esas no se les abre la llamada: casi seguro ya no están. */
export const vieja = (x, hoy) => dias(x.fecha || x.antes || hoy, hoy) > 365;

/** La promoción con sus palabras, para decirla en voz alta: hasta donde dice su precio u oferta. '' si no se entiende sola. */
export function dicha(x) {
  if (x.descrita) return '';
  if (/^(Falta|Quita)/.test(revisarTexto(x.texto).mal || '')) return '';
  const p = x.texto.split(/(?<=[.!?…])(?<!\b(?:Suc|Av|Col|No|a\. ?m|p\. ?m)\.)\s+(?=[A-ZÁÉÍÓÚÑ¿\d])/).filter((y) => !/[¿?]/.test(y)), k = p.findIndex((y) => PRECIO.test(y) || OFERTA.test(y));
  const corta = (t = '') => t.replace(/[.\s]+$/, ''), sirve = (t) => t && t.length <= 130;
  return [corta(p.slice(0, k + 1).join(' ')), corta(p[0])].find(sirve) || '';
}
/** "¿Todavía tienen el café con pan por $80?" '' si no hay cómo decirla. */
const tienen = (x) => (x.decir ? `¿todavía tienen ${x.decir}?` : dicha(x) ? `¿todavía tienen esto?: ${dicha(x)}.` : '');
const Mayus = (t) => t.replace(/^(¿?)(.)/, (_, a, b) => a + b.toUpperCase());
export const pregunta = (x) => (tienen(x) ? `${Mayus(tienen(x))} ¿Qué días y a qué hora? ${x.descrita ? '¿Cuánto cuesta?' : '¿Sigue al mismo precio?'}` : x.descrita ? 'Mira la imagen y pregunta si todavía tienen eso, qué incluye, qué días y cuánto cuesta.' : 'Vi en su Facebook esta promoción, ¿todavía la tienen? ¿Qué incluye, qué días y cuánto cuesta?');

/** Mientras la liga no sale sola: los dos botones de Negocios abren WhatsApp con el mensaje escrito. */
const A_MANO = 'La liga no les llega sola: mándala tú. Antes de llamar, aprueba sus páginas y termina de revisar sus publicaciones. Cuando contesten el hola, toca "Enviar Propuestas" en Negocios. Después abre el negocio en Enviados y toca "Enviar publicaciones", aunque diga que toca mañana.';
/** Al que ya se le mandó su liga y no contestó en 48 horas (30-dic-2026): lo que se dice es lo mismo; aquí solo cambia qué toca hacer en Negocios. */
const YA_ESCRITO = 'A este negocio ya se le mandó su liga: no hay que aprobar ni enviar nada antes de llamar. Cuando contesten el hola, el negocio pasa a Interesados: ábrelo ahí (o en Por llamar, si sigue ahí) y, si te sale el botón, toca "Enviar publicaciones".';
const SIN_WA = 'Este negocio no tiene WhatsApp y ya se le mandó su liga por otro lado: en lugar del hola, pregúntale por dónde quiere recibir sus publicaciones.';
/**
 * El guion con lo de este negocio. escrito = ya se le mandó el primer mensaje ('sin_wa' si fue por otro lado); faltan = promociones por confirmar; quien = nombre de pila de quien llama; marca = con la que se presenta;
 * ver: null mientras "escribe ver" esté apagado (el guion queda como estaba); encendido, { falta, ya, numero } de escribe_ver.js, y suNumero, el WhatsApp de su ficha. → { alto, pasos: [{ que, dice: [], nota }], cierre }
 */
export function guion({ escrito = false, faltan = [], quien = '', marca = 'Intiviso', ver = null, suNumero = '', hoy }) {
  const ahora = faltan.filter((x) => !x.pasada && !deFecha(x.original) && x.tipo !== 'precio' && !vieja(x, hoy) && tienen(x)), otras = faltan.filter((x) => !ahora.includes(x));
  const [una, ...mas] = ahora, solo = marca === 'Intiviso' ? ver : null;
  const abre = una ? [`Hola, ¿qué tal? Una consulta: ${tienen(una)}`, ...mas.map((x) => tienen(x).replace(/^¿todavía tienen/, '¿Y')), '¿Qué otras promociones tienen esta semana?'] : ['Hola, ¿qué tal? Una consulta: ¿qué promociones tienen esta semana?'];
  return {
    // Apagado se llama igual y la liga se manda a mano (28-dic-2026, Sebastián por voz: "Que ya llamen"). Los de TimeWins siguen a mano: el WhatsApp que contesta solo es el de Intiviso.
    alto: solo?.ya ? 'A este negocio ya le llegaron sus páginas por WhatsApp: no le pidas que escriba "ver".' : solo?.falta ? `Todavía no llames: ${solo.falta}.` : '',
    pasos: [
      { que: 'Al contestar', dice: abre, nota: `Pregunta también qué días, a qué hora y a qué precio, y márcalo abajo.${otras.length ? ` Abajo hay ${otras.length === 1 ? 'otra' : `otras ${otras.length}`} por preguntar si no ${otras.length === 1 ? 'la menciona' : 'las menciona'}.` : ''}` },
      { que: 'Cuando te las digan', dice: [`¡Muchas gracias por la información! Soy ${quien || '(tu nombre)'}, de ${marca}. La vamos a usar en unas publicaciones para sus redes, que les hacemos gratis y sin compromiso. Son para todo un mes, y si les gustan, las pueden usar sin costo.`] },
      { que: 'El precio, de pasada', dice: [`Si después quieren que sigamos, cuestan solo ${planDe('anio').por_publicacion} pesos por publicación en cada red en el plan anual, si lo contratan el mismo día que ven los planes, y hasta ${PRECIO_PUBLICACION} pesos en el plan mensual.`] },
      solo ? { que: 'Sin colgar, pídeles que escriban "ver"', dice: [`¿Me ayuda con algo? Escríbanos la palabra "ver" por WhatsApp al ${solo.numero} y ahorita le llegan sus páginas web. Al elegir una, ven sus publicaciones gratuitas. Si les gustan, podemos publicarlas por ustedes o modificar lo que gusten.`],
        nota: `Tienen que escribir desde el WhatsApp de su ficha${suNumero ? ` (${suNumero})` : ''}: desde otro número no sabemos quién es. Cuando salgan, te avisamos en Telegram. Si pasa un minuto y no les llega, mándales tú su liga desde Negocios.` }
      : { que: 'Sin colgar, mándales un "hola" desde WhatsApp Business y diles', dice: ['Le acabo de escribir un hola a su WhatsApp. Contéstemelo y le enviamos las publicaciones gratuitas. Si les gustan, podemos publicarlas por ustedes o modificar lo que gusten.'], nota: escrito === 'sin_wa' ? SIN_WA : escrito ? YA_ESCRITO : A_MANO },
    ],
    cierre: 'Si no tienen promociones, sigue igual. Si dicen que no les interesa, dales las gracias y no les escribas.',
  };
}
