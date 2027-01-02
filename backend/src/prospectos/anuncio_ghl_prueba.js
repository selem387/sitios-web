// Comprobar el pipeline del anuncio en el GoHighLevel de verdad (31-dic-2026): la llave solo existe en el servidor, así que se mira desde ahí y el resultado queda en el
// registro, con [anuncio ghl]. No depende del interruptor 'anuncio_ghl' ni lo enciende.
// - mirar: solo lee. Corre una vez por clave (MIRAR.clave), al arrancar.
// - crear: una vez, la primera que llega al servidor (pedirUnaVez), o cuando alguien pone 'crear' en prospeccion.config 'anuncio_ghl_prueba'. Crea el pipeline y los campos si faltan, y un contacto de
//   prueba sin teléfono ni correo que recorre las siete etapas; al final lo borra todo menos el pipeline y los campos, también si algo falla a la mitad. Si el servidor se
//   reinicia en medio, la siguiente vuelta borra lo que quedó. Al terminar deja escrito cómo salió; para repetirla se vuelve a poner 'crear'.
//     INSERT INTO prospeccion.config (clave, valor) VALUES ('anuncio_ghl_prueba','crear') ON CONFLICT (clave) DO UPDATE SET valor='crear', actualizado=now();
import crypto from 'node:crypto';
import * as pdb from './db.js';
import { ETAPAS, grupoDe } from './anuncio_etapas.js';
import { CAMPOS, FORMATOS, anuncioDe, lista as conLista, LOC, PIPELINE, api, campos, conCampos, hayLlave, limpio, noEsta, olvidar, pipeline } from './anuncio_ghl.js';

export const MIRAR = { clave: 'anuncio_ghl_mirar_1' }, PRUEBA = 'anuncio_ghl_prueba';
const DECIR = (t) => console.log(`[anuncio ghl] ${t}`);
const recortado = (id) => (id ? `${id.slice(0, 4)}…${id.slice(-2)}` : 'falta');
const espera = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/** Solo lee. → { pipelines, automatizaciones, campos, ... } con lo que se pudo leer */
export async function mirar({ llamar = api, decir = DECIR } = {}) {
  const out = {}, prueba = async (que, permiso, f) => { try { out[que] = await f(); } catch (e) { out[que] = null; decir(`mirar: ${que}: NO SE PUDO (${e.status === 401 || e.status === 403 ? `a la llave le falta el permiso ${permiso}` : 'otro error'}): ${e.message}`); } };
  decir(`mirar: subcuenta de TimeWins ${recortado(LOC())}; "Venta de páginas web" vive hoy en ${(await import('./ghl_embudo.js')).destino()}`);
  await prueba('pipelines', 'opportunities.readonly', async () => {
    const l = (await llamar('GET', `/opportunities/pipelines?locationId=${LOC()}`)).pipelines || [];
    decir(`mirar: ${l.length} pipelines${l.length ? '' : ' (ninguno)'}`); for (const p of l) decir(`mirar: pipeline "${limpio(p.name, 80)}": ${(p.stages || []).map((s) => limpio(s.name, 60)).join(' > ')}`);
    decir(`mirar: "${PIPELINE}" ${l.some((p) => p.name === PIPELINE) ? 'ya existe' : 'no existe todavía'}`); return l.length;
  });
  await prueba('oportunidades', 'opportunities.readonly', async () => { const j = await llamar('GET', `/opportunities/search?location_id=${LOC()}&limit=1`), n = j.meta?.total ?? j.opportunities?.length ?? 0; decir(`mirar: la llave alcanza para leer oportunidades; hay ${n}`); return n; });
  await prueba('automatizaciones', 'workflows.readonly', async () => {
    const l = (await llamar('GET', `/workflows/?locationId=${LOC()}`)).workflows || [], vivas = l.filter((w) => w.status === 'published');
    decir(`mirar: ${l.length} automatizaciones, ${vivas.length} publicadas`); for (const w of [...vivas, ...l.filter((w) => w.status !== 'published')]) decir(`mirar: automatización "${limpio(w.name, 100)}": ${w.status}`);
    return { total: l.length, publicadas: vivas.length };
  });
  await prueba('campos', 'locations/customFields.readonly', async () => { const l = ((await llamar('GET', `/locations/${LOC()}/customFields?model=opportunity`)).customFields || []).filter((x) => !x.model || x.model === 'opportunity'); decir(`mirar: ${l.length} campos de oportunidad${l.length ? `: ${l.map((x) => `"${limpio(x.name, 60)}" (${x.dataType})`).join(', ')}` : ''}`); return l.length; });
  decir('mirar: terminado. Para crear hacen falta además pipelines.create, opportunities.write, locations/customFields.write y contacts.write; eso solo se sabe al crear');
  return out;
}

const valorDe = (o, id) => { const x = (o.customFields || []).find((y) => y.id === id); return x ? x.fieldValue ?? x.fieldValueNumber ?? x.fieldValueString ?? x.field_value ?? x.value ?? null : null; };
/** Lo que lleva en cada paso: cuántas vio y su grupo. */
export const PASOS = ETAPAS.map((e, i) => ({ ...e, vio: [0, 0, 0, 4, 7, 29, 30][i] })).map((p) => ({ ...p, grupo: grupoDe(p.vio), anuncio: anuncioDe({ anuncio: '123456789', titulo: 'Prueba' }) }));

/** Borra lo de una prueba y comprueba que ya no está. nombre: el que se le puso, irrepetible; con él se encuentra también lo que se creó sin que llegara la respuesta. → ¿quedó limpio? */
export async function limpiar({ nombre, contacto = null, oportunidad = null }, { llamar = api, decir = DECIR, pausa = 3000, hallado = {} } = {}) {
  const cs = new Set([contacto].filter(Boolean)), os = new Set([oportunidad].filter(Boolean)), codigo = nombre.split(' ').at(-1); let limpio_ = true;
  // Solo lo que se llama exactamente igual: nada de alguien más.
  for (const [que, ruta, lista, s] of [['oportunidades', `/opportunities/search?location_id=${LOC()}&q=${codigo}&status=all&limit=20`, 'opportunities', os], ['contactos', `/contacts/?locationId=${LOC()}&query=${codigo}&limit=20`, 'contacts', cs]]) {
    try { for (const x of conLista(await llamar('GET', ruta), lista)) if ([x.name, x.contactName, `${x.firstName || ''} ${x.lastName || ''}`].some((y) => String(y || '').trim().toLowerCase() === nombre.toLowerCase())) s.add(x.id); }
    catch (e) { decir(`crear: no se pudieron buscar ${que} de la prueba: ${e.message}`); if (!s.size) limpio_ = false; }
  }
  hallado.oportunidad = os.size > 0;
  for (const [que, base, s] of [['oportunidad', '/opportunities/', os], ['contacto', '/contacts/', cs]]) for (const id of s) {
    let fuera = false, dijo = '';
    for (let i = 0; i < 4 && !fuera; i++) {
      if (i) await espera(pausa);
      await llamar('DELETE', `${base}${id}`).catch((e) => { if (!noEsta(e)) dijo = e.message; });
      try { const j = await llamar('GET', `${base}${id}`), x = j[que === 'contacto' ? 'contact' : 'opportunity'] ?? null; fuera = !x || x.deleted === true; if (!fuera) dijo ||= 'todavía aparece'; } catch (e) { if (noEsta(e)) fuera = true; else dijo = e.message; }
    }
    decir(fuera ? `crear: ${que} de prueba borrad${que === 'contacto' ? 'o' : 'a'}, comprobado` : `crear: OJO, no se pudo borrar ${que === 'contacto' ? 'el contacto' : 'la oportunidad'} de prueba (${dijo}). Bórrese a mano en GoHighLevel: se llama "${nombre}"`);
    limpio_ &&= fuera;
  }
  return limpio_;
}

/** Los ids de lo que se creó, por si el servidor se reinicia a la mitad: la búsqueda de GHL tarda en encontrar lo nuevo y podría contestar que no hay nada. */
const IDS = `${PRUEBA}_ids`, apunta = (x) => pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now()', [IDS, JSON.stringify(x)]);
const apuntados = async () => { try { return JSON.parse((await pdb.q('SELECT valor FROM prospeccion.config WHERE clave=$1', [IDS])).rows[0]?.valor || '{}'); } catch { return {}; } };
/** Recorre las siete etapas con un contacto de prueba. → { bien, limpio, falla? } */
export async function crear({ nombre = `Prueba del sistema ${crypto.randomBytes(5).toString('hex')}`, llamar = api, decir = DECIR, pausa = 3000 } = {}) {
  let contacto = null, oportunidad = null, falla = null, quedo = false, paso = 'empezar', pidio = false, pidioOp = false, duda = false, dudaOp = false; const hallado = {};
  try {
    paso = 'el pipeline'; const pipe = await pipeline({ llamar }); if (pipe.faltan.length) throw new Error(`al pipeline le faltan etapas: ${pipe.faltan.join(', ')}`);
    decir(`crear: pipeline "${PIPELINE}" listo, con sus ${ETAPAS.length} etapas`);
    paso = 'los campos'; const ids = await campos({ llamar }); decir(`crear: campos "${Object.values(CAMPOS).join('", "')}" listos`);
    paso = 'el contacto de prueba'; pidio = true; const c = await llamar('POST', '/contacts/', { locationId: LOC(), firstName: 'Prueba del sistema', lastName: nombre.split(' ').at(-1), name: nombre, source: 'Prueba (sitios-web)' }); contacto = c.contact?.id || c.id;
    if (!contacto) throw new Error('GHL no devolvió su id'); await apunta({ contacto }); decir('crear: contacto de prueba creado, sin teléfono ni correo');
    let formato = null;
    for (const [i, p] of PASOS.entries()) {
      paso = `la etapa "${p.nombre}"`; const status = p.clave === 'pago' ? 'won' : 'open', cual = formato === null ? [0, 1] : [formato]; let o, vio, grupo;
      for (const k of cual) {
        const F = FORMATOS[k], cuerpo = { name: nombre, pipelineStageId: pipe.etapas[p.clave], status, ...conCampos(ids, p, F) };
        if (!oportunidad) { pidioOp = true; const j = await llamar('POST', '/opportunities/', { ...cuerpo, pipelineId: pipe.id, locationId: LOC(), contactId: contacto }, { version: F.version }); oportunidad = j.opportunity?.id || j.id; if (!oportunidad) throw new Error('GHL no devolvió el id de la oportunidad'); await apunta({ contacto, oportunidad }); }
        else await llamar('PUT', `/opportunities/${oportunidad}`, cuerpo, { version: F.version });
        for (let t = 0; t < 3; t++) { // puede tardar en verse
          if (t) await espera(pausa);
          o = (await llamar('GET', `/opportunities/${oportunidad}`)).opportunity || {}; vio = valorDe(o, ids.vio); grupo = valorDe(o, ids.grupo);
          if (vio !== null && Number(vio) === p.vio && Number(grupo) === p.grupo && o.pipelineStageId === pipe.etapas[p.clave] && o.status === status) break;
        }
        if (vio !== null && Number(vio) === p.vio && grupo !== null && Number(grupo) === p.grupo) { if (formato === null) { formato = k; await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('anuncio_ghl_formato',$1) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now()`, [String(k)]); decir(`crear: los campos entran como ${F.nombre}, versión ${F.version}`); } break; }
      }
      const mal = [o.pipelineStageId !== pipe.etapas[p.clave] && 'no quedó en esa etapa', o.status !== status && `quedó como ${o.status}`, (vio === null || Number(vio) !== p.vio) && `"${CAMPOS.vio}" dice ${vio} y debía decir ${p.vio}`, (grupo === null || Number(grupo) !== p.grupo) && `"${CAMPOS.grupo}" dice ${grupo} y debía decir ${p.grupo}`, valorDe(o, ids.anuncio) !== p.anuncio && `"${CAMPOS.anuncio}" dice ${valorDe(o, ids.anuncio)}`].filter(Boolean);
      if (mal.length) throw new Error(mal.join('; '));
      decir(`crear: ${i + 1} de ${PASOS.length}, "${p.nombre}": etapa, estado ${status}, vio ${p.vio}, grupo ${p.grupo}, leído de vuelta: bien`);
    }
  } catch (e) { const claro = e.status >= 400 && e.status < 500; duda = pidio && !contacto && !claro; dudaOp = pidioOp && !oportunidad && !claro; falla = `en ${paso}: ${e.message}`; decir(`crear: FALLÓ ${falla}`); }
  finally { quedo = !pidio || await limpiar({ nombre, contacto, oportunidad }, { llamar, decir, pausa, hallado }).catch((e) => { decir(`crear: OJO, la limpieza falló: ${e.message}. Búsquese "${nombre}" en GoHighLevel`); return false; }); if (duda || (dudaOp && !hallado.oportunidad)) quedo = false; olvidar(); } // sin respuesta al crearlo: pudo quedar, y tarda en salir en la búsqueda
  decir(`crear: terminado. ${falla ? 'No pasó' : 'Pasó completo'}; ${quedo ? 'no quedó nada de la prueba' : 'pudo quedar algo de la prueba: se busca y se borra otra vez en un rato'}`);
  return { bien: !falla, limpio: quedo, ...(falla ? { falla } : {}) };
}

/** El pipeline que Sebastián pidió el 31-dic-2026 se crea y se comprueba una vez, al llegar al servidor. La única automatización publicada allá espera una etiqueta
 *  (correos.js) y el contacto de prueba no lleva ninguna, ni teléfono, ni correo. Si ya corrió o alguien la pidió a mano, no hace nada. */
export async function pedirUnaVez() {
  if (!hayLlave()) return;
  await pdb.q('CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())');
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,'crear') ON CONFLICT DO NOTHING`, [PRUEBA]);
}
/** Lo que toque. Se llama en cada vuelta: casi siempre son dos consultas y nada más. */
export async function comprobar({ llamar = api, decir = DECIR, pausa = 3000, ahora = new Date() } = {}) {
  const out = {}, pon = (v) => pdb.q('UPDATE prospeccion.config SET valor=$2, actualizado=now() WHERE clave=$1', [PRUEBA, v]);
  if (!hayLlave()) return out;
  await pdb.q('CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())');
  if ((await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING clave', [MIRAR.clave, ahora.toISOString()])).rows.length) out.mirar = await mirar({ llamar, decir });
  // Se quedó a la mitad: el servidor se reinició. Se borra lo que dejó y no se repite sola.
  const vieja = (await pdb.q(`UPDATE prospeccion.config SET valor='limpiando' || substr(valor, 10), actualizado=now() WHERE clave=$1 AND valor ~ '^(corriendo|limpiando) ' AND actualizado < $2::timestamptz - interval '15 minutes' RETURNING valor`, [PRUEBA, ahora])).rows[0];
  if (vieja) { const nombre = vieja.valor.slice(10); decir(`crear: la prueba se quedó a la mitad; se borra lo que dejó`); const ok = await limpiar({ nombre, ...await apuntados() }, { llamar, decir, pausa }); if (ok) await pon(`se quedó a la mitad ${ahora.toISOString()}, limpio`); out.limpiar = ok; return out; }
  const nombre = `Prueba del sistema ${crypto.randomBytes(5).toString('hex')}`;
  if (!(await pdb.q(`UPDATE prospeccion.config SET valor=$2, actualizado=now() WHERE clave=$1 AND valor='crear' RETURNING clave`, [PRUEBA, `corriendo ${nombre}`])).rows.length) return out;
  await apunta({}); out.crear = await crear({ nombre, llamar, decir, pausa });
  // Si quedó algo, se intenta borrar otra vez en un rato, con el mismo nombre.
  await pon(out.crear.limpio ? `${out.crear.bien ? 'pasó' : 'no pasó'} ${ahora.toISOString()}` : `corriendo ${nombre}`);
  return out;
}
