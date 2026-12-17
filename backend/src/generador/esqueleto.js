// Estructura propia de cada plantilla nueva (Sebastián, 13-dic-2026): "todas siguen un patrón bastante claro. Cambian
// mucho las proporciones, dimensiones, los colores, los tipos de letras, las fotos. Pero en general todo tiene la misma
// estructura." Desde hoy, una plantilla nueva debe variar también el esqueleto: tipo de portada, orden de las secciones y
// forma de acomodar el contenido. No se rehacen las que ya existían.
//
// Cómo se mide: la página de prueba se captura completa en computadora (por tramos) y una IA la describe con un
// vocabulario fijo (tipo de portada, navegación y la forma de cada bloque de arriba abajo). Ese esqueleto se guarda por
// plantilla y se compara con código contra el de todas las demás. Si una plantilla nueva se parece demasiado a otra
// (parecido >= UMBRAL), no queda lista para aprobar: "repite la estructura de …".
import { config } from '../config.js';

export const UMBRAL = 0.8;
// Versión de la medición. Sube cuando cambia cómo la IA describe una página, para que una plantilla nueva que falló se
// vuelva a medir con la descripción nueva (prueba_plantillas.js la guarda junto con la huella de la plantilla).
// 2 (17-dic-2026): definiciones de cada palabra del vocabulario. Sin ellas, la IA llamaba "foto_completa_texto_encima"
// y "barra_arriba_logo_y_menu" a portadas de solo texto sobre color con un botón "Menú" (Rincón CE, Acervo CI).
export const VERSION_ESQUELETO = 2;

// Plantillas que ya existían el 13-dic-2026: su esqueleto se mide y sirve de referencia, pero no se les exige ser distintas.
export const EXISTENTES = new Set(('portada editorial mosaico logo dostonos carta collage indice historia narrativa movimiento plataforma guia avance '
  + 'catalogo ficha vitrina manual referencia senal claridad isla estancia linea tablero portadas refugio obra monograma mitades iman destilado '
  + 'estrellas bistro cantina antojo arco acabado cauce muestrario cantera oficio bloque trayecto tejado vergel litoral asesor fachada residencial '
  + 'trato sereno andar petalo columpio silueta vaquera divan huella barro navaja brote balanza toga rizo plano losa paraje muro posada encino '
  + 'esmalte hogaza').split(' '));
export const esNueva = (nombre) => !EXISTENTES.has(nombre);

export const PORTADAS = ['foto_completa_texto_encima', 'dividida_foto_y_texto', 'texto_grande_sin_foto', 'slider_o_carrusel', 'collage_de_fotos', 'video_de_fondo', 'logo_al_centro', 'foto_enmarcada_bajo_titular', 'tarjeta_flotante_sobre_foto', 'otra'];
export const NAVEGACIONES = ['barra_arriba_logo_y_menu', 'barra_arriba_menu_al_centro', 'menu_oculto_tambien_en_computadora', 'menu_lateral_fijo', 'indice_fijo_en_la_pagina', 'sin_menu', 'otra'];
export const BLOQUES = ['tarjetas_en_rejilla', 'lista_con_precios', 'zigzag_foto_y_texto', 'carrusel', 'galeria_mosaico', 'galeria_en_fila', 'foto_a_todo_ancho', 'banda_de_color_con_texto', 'cifras_grandes', 'testimonios_en_tarjetas', 'testimonio_destacado', 'pasos_numerados', 'linea_de_tiempo', 'acordeon_preguntas', 'tabla', 'columnas_de_texto', 'texto_largo_centrado', 'llamado_a_la_accion', 'mapa_y_contacto', 'formulario', 'pestanas', 'pie'];

// Qué significa cada palabra. La portada y la navegación se juzgan en el Tramo 1 (la primera pantalla, sin bajar).
export const DEFINICIONES = `Cómo usar el vocabulario:
PORTADA (solo lo que se ve en el Tramo 1, debajo de la barra):
- foto_completa_texto_encima: una foto ocupa el fondo de la primera pantalla y el titular va directo sobre ella.
- tarjeta_flotante_sobre_foto: hay foto de fondo y el titular va dentro de una caja o tarjeta de color encima de la foto.
- dividida_foto_y_texto: texto de un lado y foto del otro, lado a lado.
- texto_grande_sin_foto: el fondo de la primera pantalla es un color liso, un degradado o adornos dibujados, sin foto detrás del titular. Una foto que empieza más abajo no cambia esto.
- foto_enmarcada_bajo_titular: titular arriba y una foto con marco o forma (óvalo, arco, recuadro) debajo o al lado, sin cubrir el fondo.
- collage_de_fotos: varias fotos acomodadas juntas en la primera pantalla.
- slider_o_carrusel: fotos que cambian, con flechas o puntos.
- logo_al_centro: el logo grande al centro es lo principal.
NAVEGACIÓN (en el Tramo 1):
- barra_arriba_logo_y_menu: en la barra se leen los nombres de las secciones (enlaces visibles) junto al logo.
- barra_arriba_menu_al_centro: los enlaces visibles van al centro de la barra.
- menu_oculto_tambien_en_computadora: en computadora NO se leen los enlaces de las secciones; solo hay un botón "Menú" o ☰ que los abre.
- menu_lateral_fijo: los enlaces van en una columna fija a un lado.
- indice_fijo_en_la_pagina: un índice de secciones fijo dentro de la página.
BLOQUES:
- pestanas: botones o pestañas que cambian el contenido que se muestra en el mismo lugar.
- lista_con_precios: renglones de productos o servicios con su precio, como una carta o menú.
- tarjetas_en_rejilla: tarjetas del mismo tamaño en filas y columnas; galeria_mosaico: fotos de tamaños distintos acomodadas como mosaico.
- columnas_de_texto: dos o más columnas de texto lado a lado; texto_largo_centrado: un solo bloque de texto al centro.
- testimonio_destacado: una sola opinión en grande; testimonios_en_tarjetas: varias opiniones en tarjetas.`;

const ESQUEMA = {
  type: 'object',
  properties: {
    portada: { type: 'string', enum: PORTADAS },
    navegacion: { type: 'string', enum: NAVEGACIONES },
    bloques: { type: 'array', items: { type: 'string', enum: BLOQUES }, description: 'La forma de cada bloque de la página, de arriba abajo, sin contar la portada (uno por bloque).' },
    resumen: { type: 'string', description: 'Una frase con el esqueleto.' },
  },
  required: ['portada', 'navegacion', 'bloques'],
};

/** Capturas de la página completa en computadora, por tramos. */
export async function tramos(url, n = 6) {
  if (!config.renderUrl || !url) return [];
  const r = await fetch(`${config.renderUrl}/v1/captura`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': config.renderApiKey },
    body: JSON.stringify({ url, ancho: 1366, tramos: n, css: '.etq,.wa{display:none!important}*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important}' }),
    signal: AbortSignal.timeout(150000),
  }).catch(() => null);
  return r?.ok ? (await r.json()).urls || [] : [];
}

/** Esqueleto de una página (IA con vocabulario fijo). → {portada, navegacion, bloques[], resumen} | null */
export async function esqueletoDe(url, { pedirJSON, capturar = tramos } = {}) {
  const caps = await capturar(url);
  if (!caps.length) return null;
  const contenido = [{ type: 'text', text: `Estas capturas son una página web en computadora, de arriba abajo (pueden encimarse un poco entre tramos). Describe SOLO su estructura, no los colores, las letras ni las fotos: el tipo de portada, la navegación y la forma de cada bloque en orden. Usa exactamente el vocabulario del esquema.\n\n${DEFINICIONES}` }];
  caps.forEach((u, k) => contenido.push({ type: 'text', text: k === 0 ? 'Tramo 1 (la primera pantalla al abrir la página, sin bajar: de aquí salen la portada y la navegación)' : `Tramo ${k + 1}` }, { type: 'image', source: { type: 'url', url: u } }));
  try {
    const r = await pedirJSON({ system: 'Eres arquitecta de información. Describes el esqueleto de páginas web con un vocabulario fijo, con precisión y sin inventar.', contenido, schema: ESQUEMA, model: config.anthropicModel, max_tokens: 800, timeoutMs: 180000 });
    const d = r.data || {};
    return { portada: PORTADAS.includes(d.portada) ? d.portada : 'otra', navegacion: NAVEGACIONES.includes(d.navegacion) ? d.navegacion : 'otra', bloques: (d.bloques || []).filter((b) => BLOQUES.includes(b) && b !== 'pie'), resumen: String(d.resumen || '').slice(0, 300) };
  } catch (err) {
    console.warn('[esqueleto]', err.message);
    return null;
  }
}

/** Parecido de dos secuencias (subsecuencia común más larga, de 0 a 1). */
export function parecidoSecuencia(a = [], b = []) {
  if (!a.length && !b.length) return 1;
  const m = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = a[i - 1] === b[j - 1] ? m[i - 1][j - 1] + 1 : Math.max(m[i - 1][j], m[i][j - 1]);
  return (2 * m[a.length][b.length]) / (a.length + b.length);
}

/** Parecido de dos esqueletos (0 a 1): portada 35 %, navegación 15 %, bloques en orden 50 %. */
export function parecido(a, b) {
  if (!a || !b) return 0;
  return Math.round(100 * (0.35 * (a.portada === b.portada ? 1 : 0) + 0.15 * (a.navegacion === b.navegacion ? 1 : 0) + 0.5 * parecidoSecuencia(a.bloques, b.bloques))) / 100;
}

/** La plantilla más parecida entre las demás: {nombre, parecido} | null. otras: [{nombre, esqueleto}] */
export function masParecida(esq, otras = []) {
  let mejor = null;
  for (const o of otras) {
    if (!o?.esqueleto) continue;
    const p = parecido(esq, o.esqueleto);
    if (!mejor || p > mejor.parecido) mejor = { nombre: o.nombre, parecido: p };
  }
  return mejor;
}
