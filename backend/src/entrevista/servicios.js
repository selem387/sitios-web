// Ejecuta lo que la IA entendió (entrevista/interprete.js), un servicio por acción, en el orden en que el cliente lo pidió.
// Aquí no se vuelve a interpretar: cada servicio recibe sus datos y dice qué se hizo o qué se está haciendo. Que quedó bien
// lo dice después quien lo revisa en la página (panel/cambios_vivo.js).
import * as db from './db.js';
import { interpretar, disenosDe } from './interprete.js';
import { avisarEquipo } from './avisos.js';
import { NOMBRE_PARTE } from './reseleccion.js';

const FUERA = 'Eso no lo puedo hacer desde aquí; yo te ayudo con tu página: textos, fotos, colores, letra, secciones y ponerla en tu dirección.';

// Google las busca con sus mayúsculas exactas: "Dm Sans" no existe.
const EXACTAS = Object.fromEntries(['DM Sans', 'DM Serif Display', 'DM Serif Text', 'DM Mono', 'PT Sans', 'PT Serif', 'IBM Plex Sans', 'IBM Plex Serif', 'IBM Plex Mono', 'EB Garamond', 'IM Fell English', 'Source Sans 3', 'JetBrains Mono', 'Plus Jakarta Sans'].map((x) => [x.toLowerCase(), x]));
/** Nombre exacto de la letra que pidió, si es una de las que sabemos usar ("montserrat" → "Montserrat"); null si no. */
export async function letraConocida(nombre = '') {
  const { CATALOGO, COMUNES, PROHIBIDAS } = await import('../generador/fuentes.js');
  const n = String(nombre).toLowerCase().replace(/\s+/g, ' ').trim();
  if (!n || PROHIBIDAS.has(n)) return null;
  const cat = new Set(Object.values(CATALOGO).flat().flatMap((p) => [p.titulos, p.cuerpo]));
  const de = [...cat].find((f) => f.toLowerCase() === n);
  if (EXACTAS[n]) return EXACTAS[n];
  return de || (COMUNES.has(n) && !['arial', 'helvetica', 'times new roman', 'georgia'].includes(n) ? n.replace(/(^|\s)\p{Ll}/gu, (x) => x.toUpperCase()) : null);
}

/** Sus diseños con sus ligas, para que escoja otro. */
function textoDisenos(brief, sv, activa) {
  const prop = disenosDe(brief);
  const opc = (prop.opciones || []).filter((o) => o.url);
  if (!opc.length) return null;
  const guardadas = Object.keys(sv?.contenido?.disenos || {});
  const lista = opc.map((o) => { const l = o.etiqueta || o.letra; return `*${l}. ${o.nombre}*${prop.nuevos ? '' : l === activa ? ' (la que estás trabajando)' : guardadas.includes(l) ? ' (ya la modificaste)' : ''}\n${o.url}`; }).join('\n\n');
  return `Estos son tus diseños 👇\n\n${lista}\n\nDime la letra del que quieres. Si ninguno te convence, dime *ninguna* y qué te gustaría distinto.`;
}

/**
 * Atiende un mensaje de un cliente que ya tiene página.
 * @returns {null | {textos:string[], media:object[], brief:object, seguirConAri:boolean, delegar?:string}}
 *   null: no aplica o la IA no contestó; se atiende como antes.
 *   delegar: 'disenos_nuevos' (lo prepara el flujo de rediseño, que ya sabe preguntar qué no le gustó).
 */
export async function atenderConServicios(e, { texto = '', claves = [], cerrada = false } = {}, deps = {}) {
  let brief = e.brief || {};
  const p = brief.marca?.propuestas || {};
  if (!String(texto).trim() && !claves.length) return null;
  const S = await import('../panel/sitios.js');
  let sv = await S.porEntrevista(e.id).catch(() => null);
  if (!sv && (cerrada || p.estado !== 'elegida')) return null; // página en WordPress o todavía sin elegir: como antes
  const Prop = await import('./propuestas.js');
  if (!sv) sv = await Prop.asegurarSitioVivo(e, brief);
  if (!sv) return null;
  const activa = S.letraActiva(sv, brief);
  const preguntaEntrevista = cerrada ? '' : (await Prop.ultimaPregunta(e.id, { aunqueReciente: true }).catch(() => '')) || '';
  const plan = await (deps.interpretar || interpretar)(e, brief, { texto, fotos: claves.length, sv, activa, preguntaEntrevista });
  if (!plan) return null;
  // La captura con la que se queja, o fotos que no se sabe para qué son, no se publican solas en su página.
  const soloReferencia = async () => { if (claves.length) await db.actualizarAssets(e.id, claves.map((clave) => ({ clave, tipo: 'referencia', usar: false }))).catch((err) => console.error('[servicios] captura', err.message)); S.invalidar(sv.id); };
  if (plan.pregunta && claves.length) { const { clasificarImagenesPedido } = await import('./propuestas_cambios.js'); await clasificarImagenesPedido(e, claves, { texto, urlPagina: '' }).catch(() => {}); S.invalidar(sv.id); }
  if (plan.pregunta) return { textos: [plan.pregunta], media: [], brief, seguirConAri: false };

  const textos = [], media = [];
  const ctx = { logo: false };
  let seguir = false, esperaRespuesta = false, delegar = null, hizoCambio = false, notaAri = null, logoHecho = false;
  const { cambioDeMarca, ponerMarca, letraDeHoyDe } = await import('./marca_chat.js');
  const liga = () => S.urlPublica(sv, { previa: !sv.url_publica && !sv.dominio });
  const marca = async (decision) => {
    const r = await cambioDeMarca(e, texto, { decision });
    brief = e.brief || brief;
    if (!r) return false;
    textos.push(...r.textos); media.push(...(r.media || []));
    return true;
  };
  const alEditor = async (pedido, { sigue = false, conFotos = true } = {}) => {
    // El archivo del logo no lo puede tocar el editor: "quítale el blanco" se arregla en la imagen (3-dic-2026, caso Tacuara).
    const { pedidoDelLogo, logoSinHuecos } = await import('../generador/materiales.js');
    const delLogo = pedidoDelLogo(pedido);
    if (delLogo.pide && !logoHecho && (await logoSinHuecos(e.id).catch(() => 0)) > 0) {
      logoHecho = true; ctx.logoAparte = true;
      textos.push('Le quité el blanco a tu logo ✅ Recarga tu página para verlo.');
      if (delLogo.solo && !claves.length) { hizoCambio = true; return; }
      pedido = `${pedido}\n(Lo del blanco del logo ya se hizo aparte: no lo toques ni preguntes por él. Haz todo lo demás que pide.)`;
    }
    const t = await Prop.encolarCambio(e, brief, { texto: pedido, claves: conFotos ? claves : [], sigue, ctx });
    if (t && !textos.includes(t)) textos.push(t);
    hizoCambio = true;
  };

  // Una lista a la vez: si pide la letra del menú y la de los títulos, la segunda se le enseña cuando escoja la primera.
  const abrir = async (que) => {
    if (esperaRespuesta === 'lista') {
      const r = brief.marca?.reseleccion;
      if (!r) return true;
      brief = { ...brief, marca: { ...brief.marca, reseleccion: { ...r, siguen: [...(r.siguen || []), que] } } };
      await db.guardar(e.id, { brief }); e.brief = brief;
      textos.push(`En cuanto escojas esa, te enseño ${que.tipo === 'paleta' ? 'los colores' : `las letras para ${NOMBRE_PARTE[que.parte] || 'toda la página'}`}.`);
      return true;
    }
    if (!await marca({ abrir: que })) return false;
    esperaRespuesta = 'lista';
    return true;
  };
  const hacer = {
    elegir_de_lista: async (a) => { const siguen = brief.marca?.reseleccion?.siguen || []; if (await marca({ respuesta: a.opcion === 'mas' ? { tipo: 'mas' } : a.opcion === 'disenador' ? { tipo: 'disenador' } : { tipo: 'letra', letra: a.opcion } })) {
      hizoCambio = true;
      if (a.opcion === 'mas') esperaRespuesta = 'lista'; else for (const s of siguen) await abrir(s);
    } },
    mostrar_letras: async (a) => { if (!await abrir({ tipo: 'letra', parte: a.parte, gusto: a.gusto || null })) await alEditor(a.pedido || texto); },
    mostrar_colores: async () => { if (!await abrir({ tipo: 'paleta' })) await alEditor(texto); },
    poner_letra: async (a) => {
      const familia = await letraConocida(a.letra_nombre), actual = await letraDeHoyDe(sv, brief);
      // Letras que no están en el catálogo, o para toda la página con una sola letra: las pone el editor, que sabe combinarlas.
      if (!familia || !NOMBRE_PARTE[a.parte] || !actual) return alEditor(a.pedido || texto);
      textos.push(await ponerMarca(e, { tipo: 'letra', momento: 'version', valor: { parte: a.parte, familia, actual } }));
      hizoCambio = true;
    },
    editar_pagina: (a) => alEditor(a.pedido),
    completar_pedido: (a) => alEditor(a.pedido, { sigue: true }),
    revisar_ultimo_cambio: async () => {
      const { atenderQueja } = await import('./cambios.js');
      const t = await atenderQueja(e.id, texto);
      if (claves.length) {
        // La captura de cómo lo ve es para quien lo revisa, no una foto para su página.
        await soloReferencia();
        const urls = (await db.assetsDe(e.id).catch(() => [])).filter((x) => claves.includes(x.clave)).map((x) => x.url);
        await avisarEquipo('El cliente mandó cómo ve su página', `${brief.negocio?.nombre || e.id}\n${texto}\n${urls.join('\n')}`, e.id).catch(() => {});
      }
      if (t) { textos.push(t); hizoCambio = true; } else textos.push('Reviso y todavía no tengo ningún cambio tuyo en tu página. ¿Qué parte ves mal y cómo la quieres?');
      esperaRespuesta = true;
    },
    direccion: async (a) => {
      const D = await import('./dominio.js');
      const f = brief.tecnico?.dominio_flujo;
      // Está comprando una: ese trámite tiene sus propios pasos (escoger, condiciones, pago) y los lleva quien sabe de eso.
      if (f && f.modo !== 'propio' && D.dominioEnCurso(brief)) {
        const r = await D.atenderDominio(e, brief, texto);
        brief = e.brief = (await db.obtener(e.id)).brief;
        notaAri = r.notaAri || null;
        if (r.textos?.length) { textos.push(...r.textos); if (!r.seguirConAri) esperaRespuesta = true; else if (!cerrada) seguir = true; return; }
      } else if (a.comprar) {
        const r = await D.atenderCompraDominio(e, brief, { cerrada, idea: a.dominio });
        brief = e.brief = (await db.obtener(e.id)).brief;
        textos.push(...r.textos); hizoCambio = true; if (cerrada) esperaRespuesta = true;
        return;
      }
      // "Ya cambié el registro" de la que ya está en trámite: se revisa, no se le repiten los pasos.
      if (a.dominio && a.dominio === f?.dominio && !texto.toLowerCase().includes(a.dominio)) a.dominio = '';
      await db.evento(e.id, 'pidio_publicar', { dominio: a.dominio || null }).catch(() => {});
      const r = await D.atenderPedidoDominio(e, brief, { dominio: a.dominio, texto });
      brief = e.brief = r.brief || brief;
      textos.push(...r.textos); esperaRespuesta = true;
    },
    pago: async () => {
      const D = await import('./dominio.js');
      const { atenderPostCierre } = await import('./pago_pagina.js');
      const f = brief.tecnico?.dominio_flujo;
      const t = ['pago_pendiente', 'pago_vencido'].includes(f?.estado) ? (await D.atenderDominio(e, brief, /\b(liga|link|enlace)\b|c[oó]mo (pago|le pago|hago el pago)|d[oó]nde pago/i.test(texto) && !/\bya\b/i.test(texto) ? 'liga' : 'ya pagué')).textos : await atenderPostCierre(e, texto).catch(() => null);
      brief = e.brief = (await db.obtener(e.id)).brief;
      hizoCambio = true;
      if (t?.length) { textos.push(...t); return; }
      await avisarEquipo('Un cliente pregunta por un pago', `${brief.negocio?.nombre || e.id}\n${texto}`, e.id).catch(() => {});
      textos.push('No veo ningún pago pendiente de tu página. Le pasé tu mensaje al equipo para que lo revise y te conteste por aquí.');
    },
    elegir_diseno: async (a) => {
      const nuevos = !!disenosDe(brief).nuevos;
      if (!nuevos && (a.final || p.preguntando_final)) {
        const sv2 = await S.fijarFinal(sv, brief, a.opcion);
        const otras = S.versionesDe(sv2, brief).filter((l) => l !== a.opcion);
        brief = { ...brief, marca: { ...brief.marca, propuestas: { ...p, elegido: a.opcion, preguntando_final: false } } };
        await db.guardar(e.id, { brief }); e.brief = brief; sv = sv2;
        await db.evento(e.id, 'version_final', { letra: a.opcion, otras }).catch(() => {});
        textos.push(`¡Listo! Tu página queda con la *${a.opcion}* ✅ 👇\n${liga()}${otras.length ? `\n\nGuardo tus otras versiones (${otras.map((l) => `*${l}*`).join(', ')}) 30 días por si quieres regresar a alguna.` : ''}`);
        seguir = !cerrada; return;
      }
      if (!nuevos && a.opcion === activa) { textos.push(`¡Sí! Ya estamos con la *${activa}* ✅ Aquí está tu página 👇\n${liga()}`); hizoCambio = true; return; }
      textos.push(await Prop.encolarCambio(e, brief, { texto, diseno: a.opcion, ctx })); hizoCambio = true;
    },
    ver_disenos: async () => { const t = textoDisenos(brief, sv, activa); textos.push(t || `Aquí está tu página 👇\n${liga()}`); esperaRespuesta = !!t; },
    disenos_nuevos: async () => { delegar = 'disenos_nuevos'; },
    ver_pagina: async () => { textos.push(`Claro, aquí está tu página 👇\n${liga()}`); hizoCambio = true; },
    seguir_entrevista: async () => { if (cerrada) await alEditor(texto); else seguir = true; },
    contestar: async (a) => { textos.push(a.respuesta); hizoCambio = true; },
    fuera_de_alcance: async (a) => { textos.push(a.respuesta || FUERA); hizoCambio = true; },
  };
  // Fotos sin que haya dicho para qué: son para su página; el editor pregunta dónde van si no se entiende.
  if (claves.length && !plan.acciones.some((a) => ['editar_pagina', 'completar_pedido', 'revisar_ultimo_cambio'].includes(a.servicio))) plan.acciones.push({ servicio: 'editar_pagina', pedido: texto });
  for (const a of plan.acciones) {
    try { await hacer[a.servicio](a); } catch (err) {
      // Lo que falle no tira lo demás que pidió, y se dice.
      console.error('[servicios]', a.servicio, err);
      await db.evento(e.id, 'servicio_error', { servicio: a.servicio, error: String(err?.message || err).slice(0, 300) }).catch(() => {});
      // Lo que no alcanzó a guardar nada se atiende como antes; lo demás no se vuelve a leer con otras reglas.
      if (plan.acciones.length === 1 && ['contestar', 'fuera_de_alcance', 'ver_pagina', 'ver_disenos', 'seguir_entrevista'].includes(a.servicio)) return null;
      await avisarEquipo('Algo que pidió un cliente no se pudo hacer', `${brief.negocio?.nombre || e.id}\nPidió: ${a.pedido || texto}\n${a.servicio}: ${String(err?.message || err).slice(0, 300)}`, e.id).catch(() => {});
      textos.push(`No pude con esta parte: «${String(a.pedido || a.dominio || texto).slice(0, 120)}». Ya se la pasé al equipo para que la vea.`);
    }
  }
  if (delegar) return { textos, media, brief, seguirConAri: false, delegar };
  if (!textos.length && !seguir) return null;
  // Se retoma la pregunta de la entrevista solo si no quedó otra cosa esperando respuesta.
  if (!cerrada && !seguir && !esperaRespuesta && hizoCambio) { const q = await Prop.ultimaPregunta(e.id).catch(() => null); if (q) textos.push(`Mientras, seguimos 👇\n\n${q}`); }
  // Ari recibe el mensaje completo para tomar la respuesta de la entrevista: que no vuelva a atender ni a prometer lo ya hecho.
  if (seguir && textos.length) notaAri = [notaAri, `YA SE ATENDIÓ de este mensaje (no lo repitas ni digas que lo harás): ${textos.join(' / ').replace(/\s+/g, ' ').slice(0, 600)}. Tú solo toma lo que contesta de la entrevista y sigue.`].filter(Boolean).join('\n');
  return { textos: textos.filter(Boolean), media, brief, seguirConAri: seguir, notaAri };
}
