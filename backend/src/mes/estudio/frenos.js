// Los frenos del analizador (27-dic-2026). Sebastián pidió que se mejore solo, sin su aprobación; por eso lo que lo limita vive aparte y la mejora
// automática no lo puede cambiar: ni este archivo, ni sus pruebas (test/analizador_frenos*.mjs), ni .github/frenos-analizador.sh.
// Lo que sí le toca decidir a él: gastar más, contratar algo, abrir el analizador a clientes y escribirle a alguien.

/** Búsquedas al mes entre todos los estudios. ESTUDIO_TOPE_MES solo puede bajarlo. */
export const TOPE_MES = 434;
export const topeMes = () => { const v = process.env.ESTUDIO_TOPE_MES, n = Number(v); return v && Number.isFinite(n) && n >= 0 ? Math.min(n, TOPE_MES) : TOPE_MES; };
/** Lo más que puede gastar un solo estudio, diga lo que diga quien lo pide. */
export const MAXIMO_ESTUDIO = { mes: 18, semana: 9 };
/** Lo único que se le puede pedir a ScrapeCreators, con lo que cuesta cada una. Nada que busque correos, edades, seguidores ni listas de personas. */
export const RUTAS = new Map([['/v1/facebook/adLibrary/search/ads', 1], ['/v2/instagram/user/posts', 1], ['/v2/instagram/reels/search', 1], ['/v2/instagram/post/comments', 1], ['/v1/instagram/search/profiles', 1], ['/v1/instagram/search/popular', 1], ['/v1/instagram/search/hashtag', 1], ['/v2/instagram/media/transcript', 1],
  ['/v1/tiktok/search/keyword', 1], ['/v1/tiktok/search/hashtag', 1], ['/v1/tiktok/search/suggestions', 1], ['/v1/tiktok/video/transcript', 1], ['/v1/tiktok/video/comments', 1], ['/v1/facebook/adLibrary/ad/transcript', 1], ['/v1/youtube/search', 1], ['/v1/youtube/search/typeahead', 1]]);
/** Estas opciones cuestan diez o quince veces más. */
const CARAS = ['include_replies', 'allow_long_transcription'];
export function permitida(ruta, params = {}) {
  if (!RUTAS.has(ruta)) return `${ruta} no está en la lista de lo permitido (frenos.js)`;
  const cara = CARAS.find((k) => params[k] != null && String(params[k]) !== 'false');
  return cara ? `${cara} cuesta de más y no se usa` : null;
}
/** ¿Cabe este estudio en lo que queda del mes? → motivo | null */
export function noCabe(tipo, cuesta, gastadas) {
  if (cuesta > MAXIMO_ESTUDIO[tipo]) return `un estudio de tipo ${tipo} no puede usar más de ${MAXIMO_ESTUDIO[tipo]} consultas y este pide ${cuesta}`;
  const quedan = topeMes() - gastadas;
  return quedan < cuesta ? `quedan ${Math.max(0, quedan)} consultas del tope de ${topeMes()} de este mes y este estudio puede usar ${cuesta}` : null;
}
/** Si lo que se calcula con reglas nuevas acierta bastante menos que antes con los mismos datos, no se usa. */
export const TOLERA = 0.15;
export const empeora = (antes, hoy) => Boolean(antes?.acierto && antes.nuevas >= 20 && (!hoy?.acierto || hoy.acierto < antes.acierto - TOLERA)) || Boolean(antes?.secciones && (hoy?.secciones || 0) < antes.secciones);
