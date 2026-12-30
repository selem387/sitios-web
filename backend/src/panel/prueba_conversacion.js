// La conversación que falló en Tacuara, de punta a punta en producción: IA de verdad, página armada y navegador de verdad
// (30-dic-2026). Usa un negocio inventado, no le escribe a nadie (metadata.prueba) y al final borra lo que creó. Se corre una
// vez al arrancar y deja en el registro lo que contestó y lo que se midió en la página.
import crypto from 'node:crypto';
import * as db from '../entrevista/db.js';

const L = (x) => console.log(`[prueba chat] ${x}`);
const dormir = (ms) => new Promise((ok) => { setTimeout(ok, ms).unref?.(); });
const corto = (t) => String(t || '').replace(/\s+/g, ' ').slice(0, 420);

export const BRIEF = {
  negocio: { nombre: 'Taller Colibrí Prueba', arquetipo: 'servicios', giro_texto: 'murales y arte urbano', descripcion: 'Pintamos murales para negocios y casas.' },
  oferta: { items: [{ nombre: 'Mural para tu negocio', descripcion_corta: 'Lo diseñamos y lo pintamos en tu fachada.' }, { nombre: 'Mural para tu casa', descripcion_corta: 'Una pared con tu historia.' }, { nombre: 'Taller de mural', descripcion_corta: 'Aprende en un fin de semana.' }] },
  contacto: { ciudad: 'Mérida' },
  marca: { estilo: 'minimalista', paleta_elegida: { nombre: 'verde', colores: { marca: '#1E3820', acento: '#AA3300', fondo: '#FAF7F1', texto: '#1E3820' } },
    propuestas: { elegido: 'I', estado: 'elegida', opciones: [{ etiqueta: 'I', letra: 'I', nombre: 'Historia', url: '', paleta: { bg: '#FAF7F1', fg: '#1E3820', primary: '#1E3820', secondary: '#334455', muted: '#EEEEEE', accent: '#AA3300' }, fuentes: { heading: 'Familjen Grotesk', body: 'Newsreader' }, tipografia: { titulos: 'Familjen Grotesk', cuerpo: 'Newsreader' } }] } },
};

/** @returns {{bien:number, total:number, pasos:Array}} */
export async function correrPrueba({ espera = 240000, cada = 3000 } = {}) {
  const S = await import('./sitios.js'), V = await import('./cambios_vivo.js'), C = await import('../entrevista/cambios.js');
  const { procesarMensaje, enSerie } = await import('../entrevista/agente.js');
  await C.cronCambios();
  const id = crypto.randomUUID(), usuario_id = `prueba-chat-${id.slice(0, 8)}`, pasos = [];
  const anota = (nombre, ok, detalle = '') => { pasos.push({ nombre, ok: !!ok }); L(`${ok ? 'BIEN' : 'FALLA'} ${nombre}${detalle ? ` · ${detalle}` : ''}`); };
  try {
    await db.crear({ id, usuario_id, canal: 'web', metadata: { prueba: true } });
    await db.guardar(id, { estado: 'completada', brief: BRIEF });
    const sv = await S.crearSitioVivo(await db.obtener(id), {});
    const sitio = async () => (await S.porId(sv.id));
    const letras = async () => (await V.letrasQueSeVen(await sitio())) || {};
    const maxAviso = async () => (await db.q('SELECT COALESCE(max(id),0)::int n FROM avisos')).rows[0].n;
    const di = async (texto) => {
      const n = await maxAviso(), r = await enSerie(usuario_id, () => procesarMensaje({ usuario_id, canal: 'web', texto }));
      const dijo = (r.respuestas || []).join('\n');
      L(`cliente: ${texto}`); L(`contesta: ${corto(dijo)}${r.media?.length ? ` [${r.media.length} imagen]` : ''}`);
      const hasta = Date.now() + espera;
      while (Date.now() < hasta && (await db.q(`SELECT 1 FROM cambios_sitio WHERE entrevista_id=$1 AND estado IN ('pendiente','aplicando')`, [id])).rowCount) { await C.cronCambios(); await dormir(cada); }
      const despues = (await db.q('SELECT texto FROM avisos WHERE entrevista_id=$1 AND id>$2 ORDER BY id', [id, n])).rows.map((x) => x.texto).join('\n');
      if (despues) L(`avisa: ${corto(despues)}`);
      return { dijo, despues, todo: `${dijo}\n${despues}` };
    };
    const lista = async () => (await db.obtener(id)).brief.marca.reseleccion;

    const hoy = await letras(); L(`letra de hoy ${JSON.stringify(hoy)}`);
    await di('cambiale el tipo de letra que se usa en el navbar en todo el sitio por algo mas moderno y');
    const l = await lista(), ops = (l?.fuentes?.opciones || []).map((o) => o.titulos);
    anota('la lista es para el menú y no trae la que ya tiene', l?.parte === 'menu' && ops.length > 1 && !ops.includes(hoy.menu), ops.join(', '));
    const b = l?.fuentes?.opciones?.find((o) => o.letra === 'B')?.titulos, r2 = await di('la B'), ahora = await letras();
    anota('la B quedó en el menú y solo ahí', !!b && ahora.menu === b && ahora.cuerpo === hoy.cuerpo && ahora.titulos === hoy.titulos, JSON.stringify(ahora));
    anota('dice "Ya quedó" hasta haberla visto', !/Ya quedó|^Listo/.test(r2.dijo) && /Ya quedó ✅/.test(r2.despues));
    const r3 = await di('no cambio sigue igual');
    anota('la queja vuelve a mirar ese cambio', /Volví a abrir tu página/.test(r3.despues) && !/explicas|No pude/.test(r3.todo));
    const r4 = await di('montar el sitio en colibri-murales-prueba.space');
    anota('el dominio va a su trámite', /colibri-murales-prueba\.space/.test(r4.dijo) && !r4.despues && !/No pude/.test(r4.todo));
    await di('los titulos en Montserrat y agrega en contacto que atiendo de lunes a sabado de 9 a 6');
    const html = await S.renderSitio(await sitio(), { previa: true }), fin = await letras();
    anota('dos pedidos en un mensaje: los dos quedaron', fin.titulos === 'Montserrat' && fin.menu === b && /9(:00)?\s*(a\.?\s?m\.?)?\s*(a|–|-)\s*(6|18)/i.test(html.replace(/<[^>]+>/g, ' ')), JSON.stringify(fin));
    const r6 = await di('hazlo más grande');
    anota('si de verdad no se sabe, pregunta', /\?/.test(r6.dijo) && !r6.despues);
  } catch (err) { anota('sin errores', false, corto(err.stack)); } finally {
    // Solo lo que creó esta prueba.
    for (const [t, c] of [['cambios_sitio', 'entrevista_id'], ['avisos', 'entrevista_id'], ['sitios_vivos', 'entrevista_id'], ['entrevistas', 'id']]) await db.q(`DELETE FROM ${t} WHERE ${c}=$1`, [id]).catch((err) => L(`no se borró ${t}: ${err.message}`));
  }
  const bien = pasos.filter((p) => p.ok).length;
  L(`${bien} de ${pasos.length} bien`);
  return { bien, total: pasos.length, pasos };
}
