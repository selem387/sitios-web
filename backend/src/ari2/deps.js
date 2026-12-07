// Dependencias reales de Ari 2: la base, el generador de opciones, el extractor de redes y el editor de la página
// que ya existen. Se cargan al usarse para que las pruebas de conversación corran con sustitutos, sin servicios.
import { llamarAnthropic } from './modelo.js';

let listas = null;
export async function depsReales() {
  if (listas) return listas;
  const [db, agente, seleccion, extraccion, propuestas, cambios, vivo, avisos, claude, requisitos] = await Promise.all([
    import('../entrevista/db.js'), import('../entrevista/agente.js'), import('../entrevista/seleccion.js'), import('../entrevista/redes_extraccion.js'),
    import('../entrevista/propuestas.js'), import('../entrevista/cambios.js'), import('../panel/cambios_vivo.js'), import('../entrevista/avisos.js'),
    import('../entrevista/claude.js'), import('../entrevista/requisitos.js'),
  ]);
  listas = {
    db,
    llamar: llamarAnthropic,
    mergeProfundo: agente.mergeProfundo,
    inferirArquetipo: seleccion.inferirArquetipo,
    atenderExtraccion: extraccion.atenderExtraccion,
    iniciarPropuestas: propuestas.iniciarPropuestas,
    atenderPropuestas: propuestas.atenderPropuestas,
    paginaEditable: cambios.paginaEditable,
    registrarPedido: cambios.registrarPedido,
    urlPagina: async (id) => { const sv = await cambios.sitioVivoDe(id); return sv ? vivo.urlSitio(sv) : null; },
    avisar: avisos.avisar,
    avisarEquipo: avisos.avisarEquipo,
    describirImagen: claude.describirImagen,
    transcribirAudio: claude.transcribirAudio,
    fotosUtiles: requisitos.fotosUtiles,
    esperar: (ms) => new Promise((r) => setTimeout(r, ms)),
    // Liga de la página y liga mágica del panel del dueño (la misma que entrega la Ari de guion). → { pagina, panel } o null
    accesoPanel: async (id) => {
      const S = await import('../panel/sitios.js');
      const sv = await S.porEntrevista(id).catch(() => null);
      return sv?.llave ? { pagina: vivo.urlSitio(sv), panel: S.enlacePanel(sv) } : null;
    },
    // Cambia la página ya armada a otra de sus opciones (misma función que usa "me quedo con la N"). → brief nuevo o null
    cambiarOpcion: async (e, letra) => {
      const S = await import('../panel/sitios.js');
      const sv = await S.porEntrevista(e.id).catch(() => null);
      if (!sv) return null;
      await S.fijarFinal(sv, e.brief, letra);
      const brief = { ...e.brief, marca: { ...e.brief.marca, propuestas: { ...e.brief.marca.propuestas, elegido: letra } } };
      await db.guardar(e.id, { brief });
      return brief;
    },
    // Escribe solo una clave de brief.marca, sin pisar lo que el cliente haya guardado mientras corría un trabajo largo.
    fijarMarca: (id, clave, valor) => db.q(
      `UPDATE entrevistas SET brief = jsonb_set(jsonb_set(brief, '{marca}', COALESCE(brief->'marca', '{}'::jsonb), true), ARRAY['marca', $2::text], $3::jsonb, true), actualizado = now() WHERE id = $1`,
      [id, clave, JSON.stringify(valor)]),
  };
  return listas;
}
