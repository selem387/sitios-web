// Fallas de la voz que se notan al oír el video (27-dic-2026, Tinoc Café: "Esa frase dura poco" salió "Esa frafradura poco").
const PALABRAS = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-zñ]{3,}/g) || [];
/** La palabra en la que se trabó, o null: una que no está en el guion y repite un pedazo seguido ("frafradura", "co-co-con"). */
export function trabada(p, oido) {
  const guion = new Set(PALABRAS([...(p.escenas || []).map((e) => `${e.voz} ${e.pantalla}`), p.cta?.voz, p.cta?.titulo, p.texto].join(' ')));
  const cortada = String(oido || '').match(/(?<![\p{L}])(\p{L}{1,4})(?:[-…]+ ?\1){1,}\p{L}*/iu)?.[0];
  return PALABRAS(oido).find((x) => x.length >= 6 && !guion.has(x) && /^([a-zñ]{2,4})\1[a-zñ]/.test(x)) || cortada || null;
}
