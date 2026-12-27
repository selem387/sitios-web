// Evaluación de las correcciones de la operadora (13-dic-2026, decisión de Sebastián: "la idea no es que las use
// directamente como reglas, sino que evalúe si vale la pena que éstas se conviertan en reglas").
//
// Dos pasos, los dos con IA y sin tocar el generador:
//  1. Clasificar cada pedido nuevo de prospeccion.pedidos_operadora: ¿es un detalle de ese negocio (su teléfono, su
//     foto, su texto) o algo que también saldría mal en otros sitios (diseño general o falla del generador)?
//  2. Agrupar los pedidos generales que se parecen y, cuando el mismo problema se repite en negocios distintos,
//     dejarlo como regla candidata en prospeccion.reglas_candidatas con estado 'propuesta'.
// Una candidata solo cambia de estado cuando Sebastián decide (aprobada / rechazada). Lo que él manda con el botón "Al
// generador" no pasa por aquí: reglas_generador.js lo escribe, lo prueba y lo activa, y lo guarda en esta misma tabla con
// clave pedido-N (esas filas esta evaluación no las toca).
// Nada de esto manda mensajes a la operadora ni a prospectos.
import * as pdb from './db.js';
import { pedirJSON, MODELO_ARI, MODELO_MEMORIA } from '../entrevista/claude.js';
import { config } from '../config.js';
import { migrarPedidos } from './pedidos.js';

// pedirJSON contesta {data, usage}. Se leía directo y nunca se clasificó nada hasta el 27-dic-2026.
const datos = (r) => r?.data ?? r ?? {};
/** Filas que salieron del botón "Al generador" (reglas_generador.js). */
const DEL_BOTON = /^(pedido|ensayo\d*)-\d+$/;
const corto = (s, n) => (s == null ? '' : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

// Lo que el generador y la revisión ya cumplen: una candidata que diga lo mismo no se propone.
export const REGLAS_VIGENTES = [
  'Los datos que faltan (horario, dirección, mapa, reseñas, menú, redes) no son falla; se muestran ejemplos ilustrativos marcados.',
  'Los iconos de redes van en un solo renglón.',
  'Ningún texto por debajo de 14 px en cuerpo ni de 12 px en pies y etiquetas.',
  'La barra de navegación solo lleva el logo y el menú, sin fotos.',
  'El logo no se ve cortado, diminuto ni repetido en la misma pantalla.',
  'Máximo dos familias de letra.',
  'Sin fotos deformadas, rotas, repetidas o con franjas; sin desbordes ni textos encimados; contraste suficiente.',
  'En la primera pantalla se ve el nombre del negocio y a qué se dedica.',
  'Celular primero: nada arrinconado, sin huecos al lado, botones sin encimarse.',
  'Las plantillas nuevas varían la estructura (orden de secciones, tipo de portada), no solo colores y fotos.',
];

// Cuántos negocios distintos tienen que pedir lo mismo para que se proponga como regla.
export const MINIMO_NEGOCIOS = Math.max(2, Number(process.env.REGLAS_MINIMO_NEGOCIOS || 2));

let listo = false;
export async function migrarReglas({ q = pdb.q } = {}) {
  if (listo) return;
  await migrarPedidos({ q });
  await q(`CREATE TABLE IF NOT EXISTS prospeccion.reglas_candidatas (
    id serial PRIMARY KEY,
    creado timestamptz NOT NULL DEFAULT now(),
    actualizado timestamptz NOT NULL DEFAULT now(),
    clave text UNIQUE NOT NULL,
    regla text NOT NULL,
    alcance text NOT NULL DEFAULT 'generador',
    por_que text,
    pedidos int[] NOT NULL DEFAULT '{}',
    negocios int NOT NULL DEFAULT 0,
    giros text[] NOT NULL DEFAULT '{}',
    letras text[] NOT NULL DEFAULT '{}',
    estado text NOT NULL DEFAULT 'observando',
    decidido timestamptz,
    nota text)`);
  listo = true;
}

// ---------- Paso 1: clasificar ----------

const ESQUEMA_CLASIFICAR = {
  type: 'object',
  properties: {
    pedidos: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          categoria: { type: 'string', enum: ['detalle_negocio', 'diseno_general', 'falla_generador', 'no_es_cambio'] },
          problema: { type: 'string', description: 'El problema de fondo en una frase general, sin nombre del negocio ni datos suyos. Ej.: "El botón de WhatsApp tapa el texto del pie en celular".' },
        },
        required: ['id', 'categoria', 'problema'],
      },
    },
  },
  required: ['pedidos'],
};

const SISTEMA_CLASIFICAR = `Eres quien mejora un generador automático de páginas web para negocios pequeños de México.
La operadora revisa cada propuesta antes de mandarla y pide cambios. Clasifica cada pedido:
- detalle_negocio: algo propio de ESE negocio (su teléfono, su dirección, el nombre de un platillo, cambiar una foto por otra suya, un texto que solo aplica a él, un color que pidió el dueño). No sirve como regla.
- diseno_general: un problema de diseño que muy probablemente sale igual en otros sitios (tamaños, acomodo en celular, jerarquía, botones, fotos mal recortadas por la plantilla, textos genéricos que suenan falsos).
- falla_generador: algo roto o mal hecho por el generador que no depende del negocio (datos inventados, secciones vacías, ligas rotas, textos en inglés, repetidos).
- no_es_cambio: saludos, preguntas, avisos o mensajes que no piden cambiar la página.
Regla de Sebastián: que falte un dato del negocio (horario, dirección, mapa, reseñas, menú, redes) nunca es falla del generador; pedir que se agregue un dato que el negocio sí dio es detalle_negocio, salvo que el generador lo haya tirado.
En "problema" escribe el fondo del pedido en términos generales, sin datos del negocio.`;

export function lineaPedido(p) {
  return `#${p.id} [giro: ${corto(p.giro, 40) || '?'} · plantilla ${p.letra || '?'}${p.plantilla ? ` "${corto(p.plantilla, 40)}"` : ''} · ${p.resultado}] ${corto(p.pedido, 500)}${p.resumen ? ` → se hizo: ${corto(p.resumen, 200)}` : ''}`;
}

export async function clasificarNuevos({ q = pdb.q, pedir = pedirJSON, tanda = 25, maximo = 200 } = {}) {
  await migrarReglas({ q });
  const filas = (await q(`SELECT id, giro, letra, plantilla, resultado, pedido, resumen FROM prospeccion.pedidos_operadora
    WHERE estado = 'nuevo' AND canal <> 'prueba' ORDER BY id LIMIT $1`, [maximo])).rows;
  let hechos = 0;
  for (let i = 0; i < filas.length; i += tanda) {
    const parte = filas.slice(i, i + tanda);
    const r = await pedir({ system: SISTEMA_CLASIFICAR, contenido: `Pedidos de la operadora:\n${parte.map(lineaPedido).join('\n')}`, schema: ESQUEMA_CLASIFICAR, model: MODELO_MEMORIA, max_tokens: 4000 });
    const validos = new Set(parte.map((p) => p.id));
    for (const c of Array.isArray(datos(r).pedidos) ? datos(r).pedidos : []) {
      const id = Number(c.id);
      if (!validos.has(id) || !ESQUEMA_CLASIFICAR.properties.pedidos.items.properties.categoria.enum.includes(c.categoria)) continue;
      validos.delete(id);
      await q(`UPDATE prospeccion.pedidos_operadora SET categoria = $2, clasificacion = $3, estado = 'clasificado' WHERE id = $1`, [id, c.categoria, corto(c.problema, 300)]);
      hechos++;
    }
  }
  return hechos;
}

// ---------- Paso 2: agrupar en reglas candidatas ----------

const ESQUEMA_AGRUPAR = {
  type: 'object',
  properties: {
    grupos: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          clave: { type: 'string', description: 'Identificador corto y estable del problema, en minúsculas con guiones (ej. "whatsapp-tapa-pie-celular"). Si es el mismo problema que una candidata existente, usa SU clave.' },
          regla: { type: 'string', description: 'La regla en una frase, como instrucción para el generador o la revisión.' },
          alcance: { type: 'string', enum: ['generador', 'revision', 'ambos'] },
          por_que: { type: 'string', description: 'Por qué vale la pena (o no) volverla regla, en una o dos frases.' },
          ids: { type: 'array', items: { type: 'integer' }, description: 'Pedidos que muestran este problema.' },
        },
        required: ['clave', 'regla', 'alcance', 'por_que', 'ids'],
      },
    },
  },
  required: ['grupos'],
};

const SISTEMA_AGRUPAR = `Agrupa pedidos de la operadora que muestran el MISMO problema de fondo y redacta la regla que lo evitaría en todas las páginas.
- Un grupo es un problema concreto, no un tema amplio ("fotos" no; "la foto de portada corta cabezas en celular" sí).
- No propongas reglas que ya existen:\n${REGLAS_VIGENTES.map((r) => `  · ${r}`).join('\n')}
  Si un pedido repite una regla vigente, agrúpalo igual con clave "ya-cubierta-<tema>": eso indica que la regla vigente no se está cumpliendo.
- Si un pedido es el mismo problema que una candidata existente, usa la clave de esa candidata.
- Cada pedido va a lo más en un grupo. Un pedido suelto puede ser un grupo de uno.`;

export function negociosDe(ids, porId) {
  return new Set(ids.map((i) => porId.get(i)).filter(Boolean).map((p) => p.negocio_id ?? p.folio ?? `p${p.id}`)).size;
}

const limpiaClave = (s) => corto(s, 80).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export async function agruparEnReglas({ q = pdb.q, pedir = pedirJSON, minimo = MINIMO_NEGOCIOS } = {}) {
  await migrarReglas({ q });
  const pedidos = (await q(`SELECT id, negocio_id, folio, giro, letra, clasificacion, categoria, pedido FROM prospeccion.pedidos_operadora
    WHERE estado = 'clasificado' AND categoria IN ('diseno_general', 'falla_generador') ORDER BY id DESC LIMIT 300`)).rows;
  if (!pedidos.length) return { candidatas: 0, propuestas: 0 };
  const todas = (await q(`SELECT id, clave, regla, estado, pedidos FROM prospeccion.reglas_candidatas ORDER BY id`)).rows;
  const existentes = todas.filter((e) => !DEL_BOTON.test(e.clave)), activas = todas.filter((e) => DEL_BOTON.test(e.clave) && e.estado === 'aplicada');
  const contenido = `Candidatas existentes:\n${existentes.map((e) => `- ${e.clave} (${e.estado}): ${corto(e.regla, 200)}`).join('\n') || '(ninguna)'}${activas.length ? `\n\nReglas que ya están activas en el generador (no las propongas otra vez):\n${activas.map((e) => `- ${corto(e.regla, 200)}`).join('\n')}` : ''}\n\nPedidos:\n${pedidos.map((p) => `#${p.id} [giro: ${corto(p.giro, 40) || '?'} · plantilla ${p.letra || '?'}] ${corto(p.clasificacion, 200)} — pidió: ${corto(p.pedido, 200)}`).join('\n')}`;
  const r = await pedir({ system: SISTEMA_AGRUPAR, contenido, schema: ESQUEMA_AGRUPAR, model: MODELO_ARI, max_tokens: 6000 });
  const porId = new Map(pedidos.map((p) => [p.id, p]));
  const porClave = new Map(existentes.map((e) => [e.clave, e]));
  const usados = new Set();
  let candidatas = 0, propuestas = 0;
  for (const g of Array.isArray(datos(r).grupos) ? datos(r).grupos : []) {
    const clave = limpiaClave(g.clave);
    const ids = [...new Set((g.ids || []).map(Number))].filter((i) => porId.has(i) && !usados.has(i));
    if (!clave || DEL_BOTON.test(clave) || !ids.length || !corto(g.regla, 10)) continue;
    ids.forEach((i) => usados.add(i));
    const previa = porClave.get(clave);
    const todos = [...new Set([...(previa?.pedidos || []), ...ids])];
    // Negocios, giros y plantillas se cuentan sobre todos los pedidos del grupo (también los de corridas anteriores).
    const t = (await q(`SELECT count(DISTINCT coalesce(negocio_id::text, folio, 'p' || id))::int AS negocios,
      array_remove(array_agg(DISTINCT giro), NULL) AS giros, array_remove(array_agg(DISTINCT letra), NULL) AS letras
      FROM prospeccion.pedidos_operadora WHERE id = ANY($1)`, [todos])).rows[0] || {};
    const negocios = Number(t.negocios) || negociosDe(todos, porId);
    const giros = (t.giros || []).slice(0, 20);
    const letras = (t.letras || []).slice(0, 30);
    // Solo pasa a 'propuesta' cuando se repite en negocios distintos; las decisiones de Sebastián no se tocan.
    const estado = previa && ['aprobada', 'rechazada', 'aplicada'].includes(previa.estado) ? previa.estado : negocios >= minimo ? 'propuesta' : 'observando';
    const alcance = ['generador', 'revision', 'ambos'].includes(g.alcance) ? g.alcance : 'generador';
    const res = await q(`INSERT INTO prospeccion.reglas_candidatas (clave, regla, alcance, por_que, pedidos, negocios, giros, letras, estado)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      ON CONFLICT (clave) DO UPDATE SET pedidos = $5, negocios = $6, giros = $7, letras = $8, estado = $9, actualizado = now(),
        regla = CASE WHEN reglas_candidatas.estado IN ('aprobada','rechazada','aplicada') THEN reglas_candidatas.regla ELSE $2 END,
        alcance = CASE WHEN reglas_candidatas.estado IN ('aprobada','rechazada','aplicada') THEN reglas_candidatas.alcance ELSE $3 END,
        por_que = CASE WHEN reglas_candidatas.estado IN ('aprobada','rechazada','aplicada') THEN reglas_candidatas.por_que ELSE $4 END
      RETURNING id`, [clave, corto(g.regla, 400), alcance, corto(g.por_que, 600), todos, negocios, giros, letras, estado]);
    const id = res.rows?.[0]?.id;
    if (id) await q(`UPDATE prospeccion.pedidos_operadora SET estado = 'agrupado', regla = $2 WHERE id = ANY($1)`, [ids, String(id)]);
    candidatas++;
    if (estado === 'propuesta') propuestas++;
  }
  // Los que no entraron a ningún grupo no se vuelven a mandar mañana.
  const sueltos = pedidos.map((p) => p.id).filter((i) => !usados.has(i));
  if (sueltos.length) await q(`UPDATE prospeccion.pedidos_operadora SET estado = 'sin_grupo' WHERE id = ANY($1)`, [sueltos]);
  return { candidatas, propuestas };
}

// ---------- Corrida completa, lista y decisión ----------

let corriendo = null;
export function evaluar(deps = {}) {
  if (corriendo) return corriendo;
  corriendo = (async () => {
    if ((deps.q || pdb.q) === pdb.q && !pdb.activo()) return { ok: false, motivo: 'sin base' };
    if (!deps.pedir && !config.anthropicApiKey) return { ok: false, motivo: 'sin ANTHROPIC_API_KEY' };
    const clasificados = await clasificarNuevos(deps);
    const grupos = await agruparEnReglas(deps);
    return { ok: true, clasificados, ...grupos };
  })().finally(() => { corriendo = null; });
  return corriendo;
}

export async function listarReglas({ estado = null } = {}, { q = pdb.q } = {}) {
  await migrarReglas({ q });
  const filas = (await q(`SELECT r.*, (SELECT json_agg(json_build_object('id', p.id, 'folio', p.folio, 'negocio', p.negocio, 'giro', p.giro, 'letra', p.letra, 'pedido', left(p.pedido, 300), 'liga', p.liga) ORDER BY p.id)
      FROM prospeccion.pedidos_operadora p WHERE p.id = ANY(r.pedidos)) AS ejemplos
    FROM prospeccion.reglas_candidatas r WHERE ($1::text IS NULL OR r.estado = $1) ORDER BY (r.estado = 'propuesta') DESC, r.negocios DESC, r.id`, [estado || null])).rows;
  const conteo = (await q(`SELECT categoria, count(*)::int AS n FROM prospeccion.pedidos_operadora WHERE canal <> 'prueba' GROUP BY categoria`)).rows;
  return { reglas: filas, pedidos: Object.fromEntries(conteo.map((c) => [c.categoria || 'sin_clasificar', c.n])) };
}

/** Decisión de Sebastián. Solo cambia el estado: aprobar no toca el generador. */
export async function decidirRegla(id, { estado, nota = null }, { q = pdb.q } = {}) {
  if (!['aprobada', 'rechazada', 'propuesta'].includes(estado)) return { ok: false, motivo: 'estado inválido' };
  await migrarReglas({ q });
  const r = await q(`UPDATE prospeccion.reglas_candidatas SET estado = $2, nota = COALESCE($3, nota), decidido = CASE WHEN $2 = 'propuesta' THEN NULL ELSE now() END, actualizado = now() WHERE id = $1 RETURNING id, clave, estado`, [Number(id), estado, nota ? corto(nota, 1000) : null]);
  return r.rows[0] ? { ok: true, ...r.rows[0] } : { ok: false, motivo: 'no existe' };
}

/** Una vez al día (y 4 min después de arrancar): solo trabaja si hay pedidos nuevos. Deja el resumen en el log. */
export function iniciarEvaluacion({ cada = 24 * 3600 * 1000 } = {}) {
  if (process.env.NODE_ENV === 'test' || process.env.REGLAS_EVALUAR === '0') return;
  const correr = async () => {
    try {
      const r = await evaluar();
      if (!r.ok) return;
      const { reglas, pedidos } = await listarReglas();
      console.log(`[reglas] evaluación: ${r.clasificados} pedidos clasificados; pedidos por tipo ${JSON.stringify(pedidos)}; ${reglas.filter((x) => x.estado === 'propuesta').length} propuestas, ${reglas.filter((x) => x.estado === 'observando').length} en observación`);
      for (const x of reglas.filter((y) => y.estado === 'propuesta' || y.estado === 'observando').slice(0, 15)) console.log(`[reglas] ${x.estado} #${x.id} ${x.clave} (${x.negocios} negocios, ${x.pedidos.length} pedidos): ${x.regla}`);
    } catch (err) { console.error('[reglas] evaluación', err.message); }
  };
  setTimeout(correr, 4 * 60 * 1000).unref?.();
  setInterval(correr, cada).unref?.();
}

// Regla candidata pedida por Sebastián (14-dic-2026) al ver que el editor no podía cambiar las fotos del slider.
// Queda 'propuesta' para que él la apruebe o rechace; nunca se vuelve a meter si ya existe.
export const REGLA_SLIDER = {
  clave: 'fotos_slider_llenan_ancho',
  regla: 'Las fotos del slider (carrusel de portada o galería deslizable) llenan todo el ancho y alto del slider sin deformarse: object-fit: cover centrado, recortando la foto en un rectángulo con la misma proporción que el slider.',
  alcance: 'generador',
  por_que: 'Sebastián lo pidió en el editor de una propuesta: las fotos verticales dejaban bandas a los lados del slider.',
};

export async function sembrarReglaSlider({ q = pdb.q } = {}) {
  await migrarReglas({ q });
  const r = await q(`INSERT INTO prospeccion.reglas_candidatas (clave, regla, alcance, por_que, estado)
    VALUES ($1, $2, $3, $4, 'propuesta') ON CONFLICT (clave) DO NOTHING RETURNING id`, [REGLA_SLIDER.clave, REGLA_SLIDER.regla, REGLA_SLIDER.alcance, REGLA_SLIDER.por_que]);
  return r.rows?.[0]?.id || null;
}
