// Analizador de TimeWins para clientes (27-dic-2026, Sebastián por voz: "Sí, empieza por ese"). El cliente entra con su cuenta de timewins.ai, dice
// cuál es su negocio y ve qué le funciona a su competencia, qué anuncios de su giro llevan más tiempo activos, qué se hizo viral y con qué frase
// puede abrir su próxima publicación.
// - https://websites.timewins.ai/analizador. Cerrado a clientes hasta que Sebastián diga: interruptor 'analizador_clientes' (automaticos.js).
//   Mientras tanto solo entra el operador general, y quien abra /analizador/prueba/<llave> con su cuenta (28-dic-2026, para probarlo como cliente
//   sin abrirlo). Esa llave vale siete días y sale en el registro al arrancar.
// - Lee los estudios por giro ya guardados. No hace búsquedas en redes. Lo único que se paga aquí: buscar el negocio en Google cuando no está en
//   nuestra base (3.5 centavos de dólar, con tope al día) y escribirle sus frases (menos de un centavo).
// - /analizador/ejemplo/<llave>: el negocio de muestra. La llave se inventa una vez, vive en la base y sale en el registro.
import crypto from 'node:crypto';
import * as pdb from '../prospectos/db.js';
import { encendido } from '../prospectos/automaticos.js';
import * as D from './datos.js';
import { buscar, redesDe } from './lugares.js';
import { escribirFrases, VERSION } from './frases.js';
import * as V from './pagina.js';
import { giroPorClave, TODOS } from '../mes/estudio/giros.js';
import { estadoDe } from '../mes/estudio/lugar.js';
import { ciudadDe } from './lugares.js';

const SIN = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }, HOY = 'analizador_ejemplo';

/* ---------------- Negocio de muestra ---------------- */
// La segunda es de otro giro y otra ciudad (27-dic-2026): /analizador/ejemplo/<llave>?de=eventos
const MUESTRAS = { cafeteria: { place_id: 'ejemplo', nombre: 'Café de muestra', direccion: 'Centro, 97000 Mérida, Yuc., México', ciudad: 'Mérida', tipo: 'Cafetería', giro: 'cafeteria' },
  eventos: { place_id: 'ejemplo-eventos', nombre: 'Salón de muestra', direccion: 'Centro, 60000 Uruapan, Mich., México', ciudad: 'Uruapan', tipo: 'Salón de eventos', giro: 'eventos' } };
export async function ejemplo(cual = 'cafeteria') {
  const MUESTRA = MUESTRAS[cual] || MUESTRAS.cafeteria;
  await D.migrar();
  const llave = (await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor = prospeccion.config.valor RETURNING valor`, [HOY, crypto.randomBytes(15).toString('base64url')])).rows[0].valor;
  const leer = async () => (await pdb.q(`SELECT * FROM prospeccion.analizador WHERE place_id=$1 AND cuenta_id IS NULL ORDER BY id LIMIT 1`, [MUESTRA.place_id])).rows[0];
  const n = await leer() || (await pdb.q(`INSERT INTO prospeccion.analizador (place_id, nombre, direccion, ciudad, tipo, giro) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`, Object.values(MUESTRA))).rows[0];
  return { llave, n };
}
const igual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

/* ---------------- Pase de prueba ---------------- */
const PASE = 'analizador_prueba', DIAS_PASE = 7;
/** La llave de hoy; si ya venció, otra nueva. */
export async function pase() {
  const nueva = `${crypto.randomBytes(15).toString('base64url')}|${Date.now() + DIAS_PASE * 864e5}`;
  const r = await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE
    SET valor = CASE WHEN split_part(prospeccion.config.valor,'|',2)::bigint > $3::bigint THEN prospeccion.config.valor ELSE EXCLUDED.valor END RETURNING valor`, [PASE, nueva, Date.now()]);
  return r.rows[0].valor.split('|')[0];
}
const traePase = async (c) => { const m = new RegExp(`(?:^|;\\s*)${PASE}=([\\w-]{20})(?:;|$)`).exec(String(c.req.header('cookie') || '')); return Boolean(m) && igual(m[1], await pase()); };

/** Lo que le dice al operador antes de pedirlo: si ya está pedido, o cuánto puede gastar. */
async function costoDe(n) {
  const E = await import('../mes/estudio/index.js'), O = await import('../mes/estudio/objetivos.js'), o = n.giro ? await O.objetivoDe(n.giro, n.ciudad) : null;
  return o?.pedido ? 'Ya está pedido. Se hace en unos minutos.' : `Solo lo ves tú. Usa hasta ${E.CUESTA.mes + E.CUESTA.semana + 2} búsquedas.`;
}

/* ---------------- Rutas ---------------- */
export function registrarAnalizador(app, deps = {}) {
  const cuentaDe = deps.cuentaDe || (async (c) => (await import('../cuentas/index.js')).cuentaDe(c));
  const pideCuenta = deps.pideCuenta || (async (c) => (await import('../cuentas/index.js')).pideCuenta(c));
  const mismoSitio = deps.mismoSitio || (async (c) => (await import('../cuentas/salir.js')).mismoSitio(c));
  const abierto = deps.abierto || (() => encendido('analizador_clientes'));
  const hacerFrases = (n, ideas) => escribirFrases(n, ideas, { pedir: deps.pedir || null }).catch((e) => console.error('[analizador] frases', e.message));
  const html = (c, t, s = 200) => c.html(t, s, SIN), ir = (c, a) => c.redirect(a, 303);

  /** Quién es. → { cuenta } o { res } con lo que hay que contestarle. */
  const entra = async (c) => {
    if (!pdb.activo() || !await pideCuenta(c)) return { res: c.text('No encontrado', 404) };
    const cuenta = await cuentaDe(c);
    if (!cuenta) {
      const { loginUrl } = await import('../cuentas/index.js'), host = String(c.req.header('x-forwarded-host') || c.req.header('host') || '').split(':')[0];
      return { res: c.redirect(loginUrl(`https://${host}${c.req.method === 'GET' ? c.req.path : '/analizador'}`), 302) };
    }
    // Con el pase se ve como lo vería un cliente, aunque la cuenta sea de operador, también la general.
    if (await traePase(c)) return { cuenta: { ...cuenta, operador: null } };
    if (cuenta.operador === 'general' || await abierto()) return { cuenta };
    return { res: html(c, V.paginaCerrada()) };
  };
  const con = (hacer, { post = false } = {}) => async (c) => {
    try {
      const { res, cuenta } = await entra(c);
      if (res) return res;
      if (post && !await mismoSitio(c)) return c.text('Solicitud no válida.', 403);
      return await hacer(c, cuenta, post ? await c.req.parseBody({ all: true }) : null);
    } catch (e) {
      if (e.status === 503) return c.text(e.message, 503);
      console.error('[analizador]', c.req.method, c.req.path.replace(/ejemplo\/.*/, 'ejemplo'), e.message);
      return html(c, V.paginaEntrada({ falta: 'error' }), 500);
    }
  };
  const suyo = (hacer, o) => con(async (c, cuenta, b) => { const n = await D.miNegocio(cuenta, c.req.param('id')); return n ? hacer(c, n, cuenta, b) : html(c, V.paginaNoEsta(), 404); }, o);
  const nota = async (cuenta, conLista = false) => (cuenta.operador === 'general' ? V.notaOperador({ abierto: await abierto(), pendientes: conLista ? await D.porEstudiar() : [] }) : '');
  const uno = (x) => (Array.isArray(x) ? x[0] : x), textoDe = (x) => (typeof uno(x) === 'string' ? uno(x) : '');

  app.get('/analizador', con(async (c, cuenta) => {
    const l = await D.misNegocios(cuenta);
    if (!l.length || c.req.query('nuevo')) return html(c, V.paginaEntrada({ nota: await nota(cuenta, true) }));
    if (l.length > 1 || c.req.query('lista')) return html(c, V.paginaLista(l, await nota(cuenta, true)));
    return c.redirect(`/analizador/${l[0].id}`, 302);
  }));

  app.post('/analizador/buscar', con(async (c, cuenta, b) => {
    const entrada = textoDe(b.q).slice(0, 1200);
    let r;
    try { r = await buscar(entrada, { google: textoDe(b.google) === '1', permiso: () => D.puedeBuscar(cuenta), ...(deps.buscar || {}) }); } catch (e) { console.error('[analizador] buscar', e.message); r = { opciones: [], falta: 'error' }; }
    // La que no encontró nada también se guarda: Google ya la cobró y cuenta para el tope.
    const id = r.de ? await D.guardarBusqueda(cuenta, entrada, r) : null;
    if (!r.opciones.length) return html(c, V.paginaEntrada({ falta: r.falta || 'nombre', valor: entrada }), 422);
    return html(c, V.paginaCual({ id, opciones: r.opciones, entrada, de: r.de }));
  }, { post: true }));

  app.post('/analizador/elegir', con(async (c, cuenta, b) => {
    const s = await D.suBusqueda(cuenta, textoDe(b.b)), lugar = /^\d$/.test(textoDe(b.i)) ? s?.opciones?.[Number(textoDe(b.i))] : null;
    if (!lugar) return html(c, V.paginaEntrada({ falta: 'nombre' }), 422);
    const n = await D.elegir(cuenta, lugar, redesDe(s.entrada));
    return ir(c, n.preguntado ? `/analizador/${n.id}` : `/analizador/${n.id}/competencia`);
  }, { post: true }));

  app.get('/analizador/ejemplo/:llave', async (c) => {
    if (!pdb.activo()) return c.text('No encontrado', 404);
    const de = MUESTRAS[c.req.query('de')] ? c.req.query('de') : 'cafeteria', { llave, n } = await ejemplo(de);
    if (!igual(c.req.param('llave'), llave)) return html(c, V.paginaNoEsta(), 404);
    const a = await D.analisis(n);
    return html(c, V.paginaAnalisis(n, a, { muestra: true, ruta: `/analizador/ejemplo/${llave}/frases${de === 'cafeteria' ? '' : `?de=${de}`}` }));
  });
  app.get('/analizador/ejemplo/:llave/frases', async (c) => {
    if (!pdb.activo()) return c.json({}, 404);
    const { llave, n } = await ejemplo(c.req.query('de'));
    return igual(c.req.param('llave'), llave) ? c.json({ frases: n.frases, escribiendo: false }, 200, SIN) : c.json({}, 404);
  });

  app.get('/analizador/prueba/:llave', async (c) => {
    if (!pdb.activo() || !await pideCuenta(c)) return c.text('No encontrado', 404);
    // /analizador/prueba/salir: se quita el pase de este navegador.
    if (c.req.param('llave') === 'salir') { c.header('set-cookie', `${PASE}=; Path=/analizador; Max-Age=0; HttpOnly; Secure; SameSite=Lax`); return ir(c, '/analizador'); }
    if (!igual(c.req.param('llave'), await pase())) return html(c, V.paginaNoEsta(), 404);
    c.header('set-cookie', `${PASE}=${c.req.param('llave')}; Path=/analizador; Max-Age=${DIAS_PASE * 86400}; HttpOnly; Secure; SameSite=Lax`);
    return ir(c, '/analizador');
  });

  app.get('/analizador/:id{[0-9]+}', suyo(async (c, n, cuenta) => {
    const a = await D.analisis(n, { resultados: cuenta.operador === 'general' }), mios = await D.misNegocios(cuenta);
    await pdb.q('UPDATE prospeccion.analizador SET visto=now() WHERE id=$1', [n.id]);
    hacerFrases(n, a.ideas);
    return html(c, V.paginaAnalisis(n, a, { nota: await nota(cuenta), varios: Boolean(cuenta.operador) || mios.length > 1, estudiar: cuenta.operador === 'general' && n.ciudad ? await costoDe(n) : null }));
  }));
  // Solo el operador general: pide el estudio de ese giro en esa ciudad. Gasta búsquedas del tope del mes; un cliente no puede.
  app.post('/analizador/:id{[0-9]+}/estudiar', suyo(async (c, n, cuenta) => {
    if (cuenta.operador !== 'general') return html(c, V.paginaNoEsta(), 404);
    const E = await import('../mes/estudio/index.js'), O = await import('../mes/estudio/objetivos.js'), estado = estadoDe(ciudadDe(n.direccion).estado)?.nombre;
    if (n.giro && n.ciudad) {
      await O.ponerObjetivo({ giro: n.giro, ciudad: n.ciudad, estado, propia: n.redes?.instagram || undefined, ...((n.competidores || []).length ? { cuentas: n.competidores } : {}) });
      (async () => { for (let i = 0; i < 2; i++) await E.pasada(deps.estudio ? { deps: deps.estudio } : {}); })().catch((e) => console.error('[analizador] estudiar', e.message));
    }
    return ir(c, `/analizador/${n.id}`);
  }, { post: true }));
  app.get('/analizador/:id{[0-9]+}/giro', suyo(async (c, n) => { await D.migrar(); const g = TODOS(), suyo_ = n.giro && giroPorClave(n.giro); return html(c, V.paginaGiro({ n, giros: suyo_ && !g.some((x) => x.clave === suyo_.clave) ? [suyo_, ...g] : g })); }));
  app.post('/analizador/:id{[0-9]+}/giro', suyo(async (c, n, cuenta, b) => { if (TODOS().some((g) => g.clave === textoDe(b.giro)) || textoDe(b.giro) === n.giro) await D.cambiarGiro(n.id, textoDe(b.giro)); return ir(c, `/analizador/${n.id}`); }, { post: true }));
  app.get('/analizador/:id{[0-9]+}/frases', suyo(async (c, n) => {
    const { ideas } = await D.analisis(n), { INTENTOS } = await import('./frases.js');
    return c.json({ frases: n.frases, escribiendo: ideas.some((x) => !n.frases[x.id] && Number(n.intentos[x.id] || 0) < INTENTOS + 1) }, 200, SIN);
  }));
  app.get('/analizador/:id{[0-9]+}/competencia', suyo(async (c, n) => html(c, V.paginaCompetencia({ n, sugeridos: await D.sugeridos(n, deps.cuentas ? { cuentas: deps.cuentas } : {}) }))));
  app.post('/analizador/:id{[0-9]+}/competencia', suyo(async (c, n, cuenta, b) => {
    if (textoDe(b.saltar)) await pdb.q('UPDATE prospeccion.analizador SET preguntado=now() WHERE id=$1', [n.id]);
    else {
      const sugeridos = await D.sugeridos(n, deps.cuentas ? { cuentas: deps.cuentas } : {}), nombres = new Map(sugeridos.map((s) => [s.usuario, s.nombre])), marcadas = [b.c].flat().filter((x) => typeof x === 'string').map(D.usuarioIg).filter(Boolean);
      const otras = textoDe(b.otras).slice(0, 400), { cuentas, malas } = D.leerCuentas(otras), todas = [...new Set([...marcadas, ...cuentas])];
      // Si algo no se va a guardar, se le dice: no se pierde sin aviso.
      if (malas.length || todas.length > D.MAX_COMPETIDORES) return html(c, V.paginaCompetencia({ n, sugeridos, intento: { marcadas, otras, mala: malas[0] || '' } }), 422);
      await D.guardarCompetidores(n.id, todas.map((u) => ({ usuario: u, nombre: nombres.get(u) || '' })));
    }
    return ir(c, `/analizador/${n.id}`);
  }, { post: true }));
}

/** Al arrancar: deja lista la muestra, con sus frases escritas, y dice en el registro su enlace y si está abierto. */
export async function iniciarAnalizador({ pedir = null, base = 'https://websites.timewins.ai' } = {}) {
  if (!pdb.activo()) return null;
  await ejemplo();
  // Con instrucciones nuevas, la muestra estrena frases (unas milésimas de dólar, una vez por versión).
  const cambio = await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('analizador_muestra_frases',$1) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor WHERE prospeccion.config.valor <> EXCLUDED.valor RETURNING valor`, [VERSION]);
  // Las de los clientes se escriben otra vez cuando abran su análisis.
  if (cambio.rows.length) await pdb.q(`UPDATE prospeccion.analizador SET frases='{}', intentos='{}'`);
  const { llave, n } = await ejemplo(), a = await D.analisis(n);
  await escribirFrases(n, a.ideas, { pedir });
  const otra = await ejemplo('eventos'), b = await D.analisis(otra.n);
  if (b.ideas.length) await escribirFrases(otra.n, b.ideas, { pedir });
  const u = `${base}/analizador/ejemplo/${llave}`;
  console.log(`[analizador] clientes: ${await encendido('analizador_clientes') ? 'ABIERTO' : 'cerrado'}; muestra ${u} (${a.ideas.length} ideas, ${a.competencia.length} cuentas, ${a.anuncios.length} anuncios, ${a.virales.length} virales); la de eventos ${u}?de=eventos (${b.ideas.length} ideas, ${b.competencia.length} cuentas); para probarlo como cliente ${base}/analizador/prueba/${await pase()}`);
  return u;
}
