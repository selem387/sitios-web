// Ensayo del embudo del anuncio en el servidor de verdad (27-dic-2026): Google, la IA, las capturas y los videos son los reales; lo único que
// no es real es quién escribe. Nada sale por WhatsApp ni por Telegram: lo que saldría queda en el registro, con [ensayo anuncio].
// Corre una vez por `paso`. Los celulares empiezan con ceros: no existen. El café que se prepara es uno de verdad, al que no se le avisa nada; su
// negocio queda marcado como del anuncio, así que nadie del equipo lo ve ni lo llama.
import * as pdb from './db.js';
import { alLlegar, migrarAnuncio } from './anuncio.js';

// 1 (27-dic-2026): Tinoc Café, completo. 2 (28-dic-2026): dos restaurantes; el segundo no apareció en Google y ahí se quedó. 3: un restaurante
// completo, con su Instagram y tres fotos. si: solo lo dice si el sistema acaba de preguntar eso.
// 4 (28-dic-2026, Sebastián: "Ok." a una prueba completa con un salón de verdad, de alrededor de 1.10 dólares): el primero de la lista con fotos de sobra.
// 5 (30-dic-2026, Sebastián: "Sí, ármalo así."): la plática nueva con un café de verdad, solo hasta sus primeras tres publicaciones: cuántos minutos pasan hasta
// la primera, si un cambio suyo entra en las que siguen y qué calidad tienen. No hace las otras 27: su tope es de 75 centavos. Desde el 31-dic-2026 es una, así que sus
// respuestas también cambiaron; ya corrió y no se repite mientras no cambie el paso.
const RED = (que) => [{ texto: 'Sí', si: new RegExp(`¿Es est[ea] tu (?:página de )?${que}`) }, { texto: '1', si: new RegExp(`¿Cuál de est[oa]s es tu (?:página de )?${que}`) }, { texto: 'No tengo', si: new RegExp(`¿(?:Cómo se llama|Nos compartes) tu (?:cuenta|página) de ${que}`) }];
// 12 (2-ene-2027, Sebastián: "Si haz la prueba", de 26 a 44 pesos mexicanos): un café de verdad, completo, con los cambios del 31 de diciembre: sus páginas y sus 30 publicaciones.
// No pasa de 44 pesos mexicanos (2.19 dólares a 20.03, FIX del 1-ene-2027): su tope es de 1.85, con lo de escoger el café ya descontado, y queda lugar para lo que el contador no ve (leer sus
// redes, lo que ya va en camino al llegar al tope). Ve la primera, dice que le gusta y no manda fotos.
export const PLAN = { paso: 'ensayo-12', platicas: [
  { cel: '0000000024', giro: 'cafeteria', que: 'un café completo, con todos los cambios', varios: true, ciudad: 'Mérida', candidatos: ['Gertrudis Café', 'Kadus Bistro', 'Condesa Barra de Café', 'JUSTO Bread Studio', 'Galerón Club de Café', 'Casa Boru', 'Snow Drop Cafetería', 'Akusara Café'],
    dice: ['¡Hola! Lo quiero para mi negocio', { nombre: true }, { texto: 'Sí', si: /¿Ese es tu negocio\?/ }, { texto: '1', si: /Encontré varios/ }, ...RED('Instagram'), ...RED('Facebook')],
    platica: { tope: 1.85, respuestas: ['Sí'] } },
] };
/** Google da hasta 10 fotos por negocio. */
export const FOTOS_ENSAYO = 10, RESENAS_ENSAYO = 20;
/** El primer candidato que está en Google una sola vez, con fotos y reseñas de sobra. → su nombre, o null */
export async function escogerParaEnsayo(candidatos, giro, { buscar = null, ficha = null, libre = null, varios = false, ciudad = null, log = console.log } = {}) {
  const L = await import('./anuncio_lugares.js');
  // Uno que ya está en la base puede tenerlo alguien del equipo: ese no se toca.
  libre ||= buscar ? async () => true : async (id) => !(await pdb.q('SELECT 1 FROM prospeccion.negocios WHERE place_id=$1', [id])).rows.length;
  buscar ||= L.buscarEnGoogle; ficha ||= (await import('./construir.js')).fichaGoogle;
  for (const nombre of candidatos) {
    try {
      const r = L.elegir(nombre, await buscar(nombre, { giro }), { giro });
      if (varios && r.es === 'varios') r.lugar = r.lugares[0]; // se le pregunta cuál y escoge la primera
      else if (r.es !== 'uno') { log(`[ensayo anuncio] candidato ${nombre}: ${r.es}`); continue; }
      if (ciudad && !String(r.lugar.direccion || '').includes(ciudad)) { log(`[ensayo anuncio] candidato ${nombre}: no es de ${ciudad}`); continue; }
      if (!(await libre(r.lugar.place_id))) { log(`[ensayo anuncio] candidato ${nombre}: ya está en la base`); continue; }
      const k = r.lugar.resenas >= RESENAS_ENSAYO ? (await ficha(r.lugar.place_id)).photos?.length || 0 : null;
      log(`[ensayo anuncio] candidato ${nombre}: ${r.lugar.nombre}, ${r.lugar.resenas} reseñas${k === null ? '' : `, ${k} fotos`}`);
      if (k >= FOTOS_ENSAYO) return nombre;
    } catch (e) { log(`[ensayo anuncio] candidato ${nombre}: ${e.message}`); }
  }
  return null;
}

/** "Sus fotos" en el ensayo: las de su ficha de Google que el generador no usa (toma las 7 más grandes). */
async function fotoDeGoogle(cel, i) {
  const lugar = (await pdb.q('SELECT opciones FROM prospeccion.anuncios WHERE cel=$1 AND ensayo ORDER BY id DESC LIMIT 1', [cel])).rows[0]?.opciones?.[0]?.place_id;
  const g = await (await import('./construir.js')).fichaGoogle(lugar), f = (g.photos || []).sort((a, b) => (b.widthPx * b.heightPx) - (a.widthPx * a.heightPx))[i];
  if (!f) throw new Error(`su ficha no tiene foto ${i}`);
  const j = await (await fetch(`https://places.googleapis.com/v1/${f.name}/media?maxWidthPx=1600&skipHttpRedirect=true`, { headers: { 'X-Goog-Api-Key': process.env.GOOGLE_PLACES_KEY || '' }, signal: AbortSignal.timeout(20000) })).json();
  await pdb.gasto('google_places', 'foto (ensayo del anuncio)', 0.007);
  return Buffer.from(await (await fetch(j.photoUri, { signal: AbortSignal.timeout(30000) })).arrayBuffer());
}

export async function ensayar({ plan = PLAN, deps = {}, log = console.log } = {}) {
  if (!plan) return null;
  await migrarAnuncio();
  const mio = await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,now()::text) ON CONFLICT DO NOTHING RETURNING clave', [`anuncio_${plan.paso}`]);
  if (!mio.rows.length) return null;
  const out = [], { medirTodo } = await import('../medidor.js'), { dolares } = await import('./anuncio_gasto.js');
  for (const [i, p] of plan.platicas.entries()) {
    log(`[ensayo anuncio] ${plan.paso}, plática ${i + 1}: ${p.que}`);
    const dijo = [];
    const g = {}, suNombre = p.candidatos ? await medirTodo(g, () => escogerParaEnsayo(p.candidatos, p.giro, { ...deps, varios: p.varios, ciudad: p.ciudad, log })) : null;
    // Buscar los cafés y ver sus fichas también se paga: sale de su tope.
    const platica = p.platica?.tope ? { ...p.platica, tope: Math.round((p.platica.tope - dolares(g)) * 1000) / 1000 } : p.platica;
    if (p.candidatos && !suNombre) { log(`[ensayo anuncio] ${i + 1} ningún candidato sirve: no se prepara nada`); out.push({ ...p, dijo, estado: null }); continue; }
    for (const [k, x] of p.dice.entries()) {
      if (x.si && !x.si.test(dijo.at(-1) || '')) continue;
      const texto = typeof x === 'string' ? x : x.nombre ? `Se llama ${suNombre}` : x.texto || '(mandó una imagen)', imagen = x.foto === undefined ? {} : { imagen: { link: String(x.foto), pie: '' } };
      log(`[ensayo anuncio] ${i + 1} el negocio: ${texto}`);
      const t0 = Date.now(), trabajos = [];
      await alLlegar({ de: p.cel, texto, id: `${plan.paso}-${i}-${k}`, nombre: null, ...imagen }, { bajar: (im) => fotoDeGoogle(p.cel, Number(im.link)), ...deps, ensayo: true, giro: p.giro, platica, segundoPlano: (f) => trabajos.push(f().catch((e) => log(`[ensayo anuncio] ${i + 1} FALLA: ${e.message}`))),
        mandar: async (_, x) => { const t = typeof x === 'string' ? x : `${x.texto} [${x.botones.join('] [')}]`; dijo.push(t); log(`[ensayo anuncio] ${i + 1} el sistema (${((Date.now() - t0) / 1000).toFixed(1)} s): ${t.replace(/\n+/g, ' / ')}`); return { id: null }; } });
      await Promise.all(trabajos);
    }
    const f = (await pdb.q('SELECT * FROM prospeccion.anuncios WHERE cel=$1 AND ensayo ORDER BY id DESC LIMIT 1', [p.cel])).rows[0];
    log(`[ensayo anuncio] ${i + 1} queda en: ${f?.estado}${f?.motivo ? ` (${f.motivo})` : ''}`);
    out.push({ ...p, dijo, estado: f?.estado });
  }
  return out;
}

/** ¿Encuentra bien sus redes? Con negocios de los que ya se sabe su Instagram o su Facebook por su ficha de Google: se busca solo por su nombre y se compara. Una vez por clave. */
export const PROBAR_REDES = { clave: 'anuncio_prueba_redes_2', cuantos: 8 };
export async function probarRedes({ clave, cuantos } = PROBAR_REDES, { ig = null, buscar = null, log = console.log } = {}) {
  if (!(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, now()::text) ON CONFLICT DO NOTHING RETURNING clave`, [clave])).rows.length) return null;
  const P = await import('./anuncio_platica.js'), { urlFacebook, urlInstagram } = await import('./redes_enriquecer.js'), out = [];
  const de = async (red) => (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE web ILIKE $1 AND direccion ILIKE '%Yuc%' AND NOT coalesce((to_jsonb(negocios)->>'prueba')::boolean, false) ORDER BY resenas DESC LIMIT $2`, [`%${red}.com/%`, cuantos])).rows;
  for (const n of await de('instagram')) {
    const suya = urlInstagram(n.web), l = await (ig ? ig(n) : P.enInstagram(n, n.nombre, { alVer: (q, l) => log(`[ensayo redes] "${q}": ${l.slice(0, 8).map((p) => `${p.username} (${String(p.full_name || '').slice(0, 30)})`).join(', ') || 'ninguna'}`) })).catch((e) => { log(`[ensayo redes] Instagram: ${e.message}`); return null; });
    out.push(Boolean(l?.includes(suya))); log(`[ensayo redes] ${n.nombre}: su Instagram es ${suya}; buscando salió ${l ? l.join(' ') || 'nada' : '(no se pudo buscar)'}${l?.includes(suya) ? ` · está, en el lugar ${l.indexOf(suya) + 1}` : ''}`);
  }
  for (const n of (await de('facebook')).slice(0, 3)) {
    const suya = urlFacebook(n.web), c = await (buscar || P.buscarCandidatas)({ ...n, web: null }, ['facebook']).catch((e) => ({ error: e.message }));
    log(`[ensayo redes] ${n.nombre}: su Facebook es ${suya}; buscando salió ${c.facebook?.join(' ') || c.error || 'nada'}`);
  }
  return out;
}

/** Qué números de WhatsApp están dados de alta para mandar: solo los lee y anota sus últimos cuatro dígitos. Una vez por clave. */
export async function verNumeros({ clave = 'anuncio_numeros_1' } = {}, { leer = null, log = console.log } = {}) {
  if (!(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, now()::text) ON CONFLICT DO NOTHING RETURNING clave`, [clave])).rows.length) return null;
  const l = await (await import('./remitente.js')).numerosYcloud(leer ? { leer } : {}).catch((e) => { log(`[ensayo números] ${e.message}`); return null; });
  if (l) log(`[ensayo números] ${l.length} dados de alta: ${l.map((x) => `termina en ${x.numero.slice(-4)}, ${x.nombre || 'sin nombre'}, ${x.estado || 'sin estado'}`).join(' | ')}`);
  return l;
}

/** Un ensayo que se detuvo sigue desde sus páginas, armadas otra vez con el generador corregido: el mismo negocio, sin volver a platicar. Una vez por clave.
 * 1 (28-dic-2026): George Márquez Salón se detuvo solo porque pasó 1 de sus 6 páginas; salían sin sus servicios y con una foto chueca de portada.
 * 2 (28-dic-2026, Sebastián: "Me parece muy bien."): pasaron 3 de 6; el nombre salía cortado al pie, un servicio prometía "sin formol" y la revisión castigaba
 * el mapa. Se arman con los textos que ya tiene, sin gastar en IA.
 * 3 (29-dic-2026): pasaron 4 de 6, y otra revisión encontró textos inventados ("nanopartículas"), el acento del nombre cortado y botones confusos.
 * 4 (29-dic-2026): pasaron las 6 y ya sin inventos; faltaban detalles de diseño (el nombre pegado a la foto, tarjetas sobre la cara, la taza como promoción).
 * 5 (29-dic-2026): la taza seguía saliendo y quedaban frases de relleno.
 * 6 (29-dic-2026): esa foto la mandó el negocio, así que va con su nombre; y el botón del pie de Diván no se veía.
 * 7 (29-dic-2026): otra revisión encontró caras cortadas en dos páginas. */
export const SEGUIR = { clave: 'anuncio_ensayo_seguir_7', cel: '0000000014' };
export async function seguirEnsayo({ clave, cel } = SEGUIR, { rearmar = null, log = console.log } = {}) {
  await migrarAnuncio();
  const a = (await pdb.q(`SELECT id, negocio_id, gasto FROM prospeccion.anuncios WHERE cel=$1 AND ensayo AND estado='persona' AND negocio_id IS NOT NULL ORDER BY id DESC LIMIT 1`, [cel])).rows[0];
  if (!a || !(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, now()::text) ON CONFLICT DO NOTHING RETURNING clave`, [clave])).rows.length) return null;
  const { medirTodo } = await import('../medidor.js'), g = {};
  try { await medirTodo(g, async () => (rearmar || (await import('./construir.js')).rearmar)(a.negocio_id)); } catch (e) {
    await pdb.q('DELETE FROM prospeccion.config WHERE clave=$1', [clave]); // no llegó a gastar en sus páginas: se intenta otra vez al arrancar
    log(`[ensayo anuncio] ${a.id} no se pudo armar otra vez: ${e.message}`); return null;
  } finally { await (await import('./anuncio_produccion.js')).sumar(a.id, g); }
  a.gasto = (await pdb.q('SELECT gasto FROM prospeccion.anuncios WHERE id=$1', [a.id])).rows[0].gasto;
  await pdb.q(`UPDATE prospeccion.anuncios SET estado='preparando', paso='revision', fallos=0, motivo=NULL, tiempos=coalesce(tiempos,'{}'::jsonb) || jsonb_build_object('desde', $2::bigint) WHERE id=$1`, [a.id, Date.now()]);
  log(`[ensayo anuncio] ${a.id} sigue desde sus páginas; lleva ${(await import('./anuncio_gasto.js')).dolares(a.gasto || {}).toFixed(3)} USD`);
  return a.id;
}

/** Las páginas de un ensayo que ya terminó, armadas otra vez con el diseño corregido y sus mismos textos: no gasta en IA, no vuelve a hacer sus publicaciones y conserva ocultas las que no pasaron. Una vez por clave.
 * 1 (29-dic-2026): George Márquez Salón, dos fotos cortaban la cara en computadora. */
export const ARMAR = { clave: 'anuncio_ensayo_armar_1', cel: '0000000014' };
export async function armarOtraVez({ clave, cel } = ARMAR, { rearmar = null, log = console.log } = {}) {
  const a = (await pdb.q(`SELECT negocio_id, estado FROM prospeccion.anuncios WHERE cel=$1 AND ensayo AND negocio_id IS NOT NULL ORDER BY id DESC LIMIT 1`, [cel])).rows[0];
  if (!a || a.estado !== 'ensayado') return null; // primero termina el ensayo
  if (!(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, now()::text) ON CONFLICT DO NOTHING RETURNING clave`, [clave])).rows.length) return null;
  const { ocultas } = await import('./rutas.js'), antes = [...ocultas(await pdb.porId(a.negocio_id))];
  try { await (rearmar || (await import('./construir.js')).rearmar)(a.negocio_id); } catch (e) { await pdb.q('DELETE FROM prospeccion.config WHERE clave=$1', [clave]); log(`[ensayo anuncio] no se pudieron armar otra vez: ${e.message}`); return null; }
  await pdb.actualizar(a.negocio_id, { ocultas: antes });
  log(`[ensayo anuncio] páginas armadas otra vez, sin gastar; siguen ocultas: ${antes.join(', ') || 'ninguna'}`);
  return a.negocio_id;
}

/** Las publicaciones de un ensayo terminado que otra revisión no aprobó, escritas y hechas otra vez con las reglas nuevas del generador (mes/reglas.js, caras.js y
 * revisor.js). Las demás no se tocan y su tope es el del ensayo (anuncio_gasto.js). No le llega nada a nadie: el ensayo sigue terminado. Una vez por clave.
 * 1 (30-dic-2026, Sebastián, por voz: "Pues sí, corrige"): George Márquez Salón. Otro agente vio las 30 y pasaron 7; se rehacen las otras 23, con un dólar más.
 * quedan: cómo empieza la voz de cada una de las que pasaron, para no tocar otra si el orden cambió. */
export const REHACER = { clave: 'anuncio_ensayo_publicaciones_1', cel: '0000000014', van: [2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 15, 16, 20, 21, 22, 24, 25, 26, 27, 28, 29, 30],
  quedan: { 1: 'Tú ves el espejo', 9: 'Aquí también peinamos', 14: 'Tania nos contó', 17: 'Tres cosas de George', 18: 'Te sientas en la silla', 19: 'Cambiar de salón', 23: 'Entre semana cerramos' } };
export async function rehacerPublicaciones({ clave, cel, van, quedan } = REHACER, { log = console.log } = {}) {
  const a = (await pdb.q(`SELECT a.id, a.negocio_id, a.ensayo, a.estado, a.gasto, m.id AS mes_id, m.estado AS mes_estado, m.publicaciones, m.gasto AS mes_gasto FROM prospeccion.anuncios a JOIN prospeccion.meses m ON m.negocio_id=a.negocio_id WHERE a.cel=$1 AND a.ensayo ORDER BY a.id DESC, m.mes DESC LIMIT 1`, [cel])).rows[0];
  if (!a || a.estado !== 'ensayado' || a.mes_estado !== 'listo') return null; // primero termina el ensayo
  const otras = Object.entries(quedan).filter(([n, dice]) => !String(a.publicaciones.find((p) => p.n === Number(n))?.escenas?.[0]?.voz || '').startsWith(dice));
  if (otras.length) { log(`[ensayo anuncio] publicaciones: no se rehacen; las que pasaron ya no son las mismas (${otras.map(([n]) => n).join(', ')})`); return null; }
  if (!(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, now()::text) ON CONFLICT DO NOTHING RETURNING clave`, [clave])).rows.length) return null;
  const { repasar } = await import('./anuncio_produccion.js'), { dolares, topeDe } = await import('./anuncio_gasto.js');
  // Se escriben juntas, sin decirles qué falló en cada una: lo que falló ya es regla para todas.
  await repasar({ id: a.mes_id, publicaciones: a.publicaciones }, van.map((n) => ({ n, porque: '' })), { en_lote: true, nota: 'Las anteriores no pasaron la revisión: la voz daba por leído lo que estaba en pantalla, repetían la misma idea (mandar una foto del tono, preguntar por mensaje qué es un servicio) y deducían cosas que nadie dijo. Escribe otras, cada una de un tema distinto.' });
  log(`[ensayo anuncio] se rehacen ${van.length} publicaciones y se quedan ${Object.keys(quedan).length}; llevan ${dolares(a.mes_gasto).toFixed(3)} USD de ${topeDe(a).toFixed(2)}`);
  return a.mes_id;
}

/** Las 23 del salón que no pasaron, con los textos corregidos a mano y aprobados por otro revisor (ensayo_textos.json). Solo las deja escritas: sus videos esperan a que
 * haya presupuesto (anuncio_gasto.js, TOPE_ENSAYO), así que no gasta nada. Si el mes todavía puede gastar no toca nada, porque otra vuelta podría estar escribiéndolo. Una vez por clave. */
export const A_MANO = { clave: 'anuncio_ensayo_a_mano_1', cel: '0000000014' };
/** Las 14 que otro revisor no aprobó ya con su video (30-dic-2026): el acercamiento les cortaba los ojos, el título caía sobre el peluquero o la foto contradecía lo que decía. Mismos
 * textos, con otras fotos y otro estilo; se hacen dentro de los mismos 60 centavos. Mientras, se queda puesto el video que ya tenían. */
export const OTRAS_FOTOS = { clave: 'anuncio_ensayo_a_mano_2', cel: '0000000014', archivo: 'ensayo_textos_2.json', rehacer: true };
/** Las 3 que faltaban de esas 14: el título del álbum sobre la frente y un acercamiento que cortaba a la clienta del fondo. */
export const ULTIMAS = { ...OTRAS_FOTOS, clave: 'anuncio_ensayo_a_mano_3', archivo: 'ensayo_textos_3.json' };
/** rehacer: el mes ya terminó y estas ya tienen video. */
export async function ponerTextos({ clave, cel, textos = null, archivo = 'ensayo_textos.json', rehacer = false } = A_MANO, { log = console.log } = {}) {
  const f = (await pdb.q(`SELECT m.id, m.publicaciones, m.estado, n.folio FROM prospeccion.anuncios a JOIN prospeccion.meses m ON m.negocio_id=a.negocio_id JOIN prospeccion.negocios n ON n.id=a.negocio_id WHERE a.cel=$1 AND a.ensayo ORDER BY a.id DESC, m.mes DESC LIMIT 1`, [cel])).rows[0];
  if (!f || (rehacer ? f.estado !== 'listo' : f.estado !== 'videos' || !(await (await import('./anuncio_gasto.js')).frenadosAnuncio()).includes(f.folio))) return null;
  textos ||= JSON.parse(await (await import('node:fs/promises')).readFile(new URL(`./${archivo}`, import.meta.url), 'utf8'));
  const hechas = rehacer ? [] : textos.filter((t) => f.publicaciones.find((p) => p.n === t.n)?.estado === 'lista').map((t) => t.n);
  if (hechas.length) { log(`[ensayo textos] no se ponen: ${hechas.join(', ')} ya tienen su video`); return null; }
  if (!(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, now()::text) ON CONFLICT DO NOTHING RETURNING clave`, [clave])).rows.length) return null;
  const van = (await import('../mes/generar.js')).ponerAMano(f.publicaciones, textos);
  await pdb.q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='videos', error=NULL, intentos=0 WHERE id=$1 AND estado=$3`, [f.id, JSON.stringify(f.publicaciones), f.estado]);
  log(`[ensayo textos] puestos a mano: ${van.join(', ')}; se quedan como estaban: ${f.publicaciones.filter((p) => !van.includes(p.n)).map((p) => `${p.n} ${p.estado}`).join(', ')}`);
  return van;
}

/** Los textos ya escritos que todavía no tienen video, y lo que va gastado: así otro agente los revisa antes de pagar los videos. No gasta nada. Una vez por clave. */
export const MOSTRAR = { clave: 'anuncio_ensayo_textos_1', cel: '0000000014' };
export async function mostrarTextos({ clave, cel } = MOSTRAR, { log = console.log } = {}) {
  const f = (await pdb.q(`SELECT m.publicaciones, m.gasto, m.estado, m.error FROM prospeccion.anuncios a JOIN prospeccion.meses m ON m.negocio_id=a.negocio_id WHERE a.cel=$1 AND a.ensayo ORDER BY a.id DESC, m.mes DESC LIMIT 1`, [cel])).rows[0];
  if (!f || f.estado !== 'videos') return null;
  if (!(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, now()::text) ON CONFLICT DO NOTHING RETURNING clave`, [clave])).rows.length) return null;
  const { textoGasto } = await import('../mes/gasto.js'), van = f.publicaciones.filter((p) => p.estado !== 'lista');
  for (const p of van) log(`[ensayo textos] ${p.n} ${p.estado} ${p.formato || ''} | ${p.angulo} | ${p.tema} | fuente: ${p.fuente?.cita} | ${(p.escenas || []).map((x) => `[${x.foto}] ${String(x.pantalla).replace(/\*/g, '')} / ${x.voz}`).join(' · ')} | ${p.cta?.titulo} / ${p.cta?.voz} | ${String(p.texto).replace(/\s+/g, ' ')}`);
  log(`[ensayo textos] ${van.length} sin video; ${f.error || 'sin pausa'}; ${textoGasto(f.gasto)}`);
  return van.length;
}

/** Las páginas del café del ensayo, hechas y revisadas otra vez después de corregir el generador: cuánto tardan, cuánto cuestan y cuántas pasan. Una vez por clave.
 * 1: su logo era una tira de la foto de su barra (materiales.js, elegirLogo). */
export const OTRA_VEZ = { clave: 'anuncio_ensayo_paginas_1', cel: '0000000003' };
export async function otraVezPaginas({ clave, cel } = OTRA_VEZ, { regenerar = null, revisar = null, log = console.log } = {}) {
  const a = (await pdb.q(`SELECT negocio_id, estado FROM prospeccion.anuncios WHERE cel=$1 AND ensayo AND negocio_id IS NOT NULL ORDER BY id DESC LIMIT 1`, [cel])).rows[0];
  if (!a || a.estado !== 'ensayado') return null; // primero termina el ensayo
  if (!(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, now()::text) ON CONFLICT DO NOTHING RETURNING clave`, [clave])).rows.length) return null;
  const { medirTodo } = await import('../medidor.js'), { dolares } = await import('./anuncio_gasto.js'), g = {}, t0 = Date.now();
  regenerar ||= (await import('./operadora.js')).regenerar; revisar ||= (await import('./revision_auto.js')).revisarYArreglar;
  const r = await medirTodo(g, async () => { await regenerar(a.negocio_id); const t1 = Date.now(), x = await revisar(await pdb.porId(a.negocio_id)); return { ...x.final, metodo: x.metodo, paginas: t1 - t0 }; });
  const { ocultas } = await import('./rutas.js'), n = await pdb.porId(a.negocio_id);
  await pdb.actualizar(n.id, { ocultas: [...new Set([...ocultas(n), ...(r.ocultar || [])])].sort((x, y) => x - y) });
  log(`[ensayo anuncio] ${n.folio} páginas otra vez: pasan ${r.buenas} de ${r.total} (${r.metodo}); hacerlas ${(r.paginas / 60000).toFixed(1)} min, revisarlas ${((Date.now() - t0 - r.paginas) / 60000).toFixed(1)} min; ${dolares(g).toFixed(3)} USD${(r.motivos || []).length ? ` · ${r.motivos.slice(0, 5).join(' | ').slice(0, 500)}` : ''}`);
  return r;
}

/** Cómo le quedaría hoy el mensaje de su liga al café del ensayo, con sus datos de verdad. Solo se escribe en el registro. Una vez por clave.
 * 1: el texto que dice con cuántas fotos se hizo (anuncio_produccion.js, textoListo). */
export const MENSAJE = { clave: 'anuncio_ensayo_mensaje_1', cel: '0000000003' };
export async function otraVezMensaje({ clave, cel } = MENSAJE, { log = console.log } = {}) {
  const a = (await pdb.q(`SELECT negocio_id FROM prospeccion.anuncios WHERE cel=$1 AND ensayo AND estado='ensayado' ORDER BY id DESC LIMIT 1`, [cel])).rows[0];
  if (!a || !(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, now()::text) ON CONFLICT DO NOTHING RETURNING clave`, [clave])).rows.length) return null;
  const { texto } = await (await import('./anuncio_produccion.js')).mensajeListo(await pdb.porId(a.negocio_id), 'prueba');
  log(`[ensayo anuncio] al negocio le llegaría: ${texto.replace(/\n+/g, ' / ')}`);
  return texto;
}

/** Las seis páginas de un salón que no existe, con textos fijos y fotos de Pixabay: se ven de verdad sin gastar en IA ni usar a ningún negocio. Una vez por clave.
 * 1 (28-dic-2026, Sebastián: "Sí, salones"): hasta hoy solo se había probado completo con comida. 2: las seis primeras sin la de la ciudad y con un menú
 * que no repite el botón. 3: las que siguen en la lista, que entran cuando una de las primeras no pasa la revisión. */
export const MUESTRAS = [{ clave: 'anuncio_muestra_belleza_2' }, { clave: 'anuncio_muestra_belleza_3', desde: 6 }];
export async function muestraSalon({ clave, desde = 0 } = MUESTRAS[0], { crear = null, log = console.log } = {}) {
  await migrarAnuncio();
  if (!(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, now()::text) ON CONFLICT DO NOTHING RETURNING clave`, [clave])).rows.length) return null;
  const { armarBrief } = await import('./construir.js');
  const n = { nombre: 'Salón de Muestra', giro: 'belleza', tipo: 'Salón de belleza', folio: 'muestra', resenas: 0 }, g = { regularOpeningHours: { weekdayDescriptions: ['lunes: 10:00–19:00', 'martes: 10:00–19:00', 'miércoles: 10:00–19:00', 'jueves: 10:00–19:00', 'viernes: 10:00–19:00', 'sábado: 9:00–15:00', 'domingo: Cerrado'] } };
  const servicio = (nombre, descripcion_corta, destacado = false) => ({ nombre, descripcion_corta, destacado });
  const brief = armarBrief(n, g, { giro_texto: 'Salón de belleza', estilo: 'elegante', personalidad: ['cálido', 'cuidadoso', 'cercano'], diferenciador: 'La paciencia para explicar cada paso',
    items: [servicio('Corte de cabello', 'Platicamos qué te gusta y lo cortamos con calma.', true), servicio('Color', 'Elegimos el tono contigo antes de empezar.', true), servicio('Peinado', 'Para tu evento o porque sí.', true), servicio('Manicure', 'Escoge el color o trae tu diseño.'), servicio('Pedicure', 'Con cita, para que no esperes.')],
    faq: [{ pregunta: '¿Tengo que hacer cita?', respuesta: 'Sí, escríbenos por WhatsApp y te damos tu hora.' }, { pregunta: '¿Puedo llevar fotos de lo que quiero?', respuesta: 'Claro, así vemos juntas qué te queda.' }] });
  // En una muestra no va ningún teléfono ni dirección de nadie.
  brief.contacto.direccion = { ciudad: 'Mérida', estado: 'Yucatán' };
  const titulares = [['Tu cabello, con calma', 'Ven con tus dudas y salimos con un plan.'], ['Color que eliges tú', 'Vemos los tonos contigo antes de empezar.'], ['Uñas para cada semana', 'Manicure y pedicure con cita.'], ['Un rato para ti', 'Corte, color y peinado en el mismo lugar.'], ['Trae tus fotos y lo vemos', 'Aquí decides sin prisa.'], ['Lista para tu evento', 'Peinado y uñas en una sola cita.']];
  const { porLetraDeLaLista, crearPropuestasHTML } = await import('../generador/propuestas_html.js'), { mapaNuevo } = await import('../generador/giros/index.js'), todo = mapaNuevo(brief), mapa = { ...todo, lista: todo.lista.slice(desde) };
  const textos = { variantes: porLetraDeLaLista(titulares.map(([titular, subtitulo]) => ({ titular, subtitulo, cta: 'Agenda tu cita' })), mapa.lista), info: ['Con cita', 'Mérida'], sobre: 'Este es un salón de muestra. Aquí va la historia de tu salón.' };
  const mat = { logo: null, logos_extra: [], colores: [], hero: null, fundador: null, fotos: [], trabajos: [], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [], menu_texto: [] };
  const r = await (crear || crearPropuestasHTML)(brief, mat, textos, { mapa, desdeCero: true });
  log(`[ensayo anuncio] muestra de un salón: ${r.opciones.length} páginas · ${r.opciones.map((o) => `${o.letra} ${o.nombre} ${o.url}`).join(' · ')}`);
  return r;
}
