// El revisor de las publicaciones: qué pregunta, cuándo aprueba, cuándo rechaza y qué pasa si no contesta. La IA está simulada.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import * as V from '../src/mes/revisor.js';
import { hacerUna } from '../src/mes/generar.js';
import { APRUEBA } from './ayuda/revisor.mjs';

const m = { nombre: 'Burger Sol', giro: 'hamburguesas', fotos: [{ id: '1', nombre: 'hamburguesa doble', url: 'https://x.mx/1.jpg' }, { id: '2', que: 'papas', url: 'https://x.mx/2.jpg' }, { id: '3', url: 'https://x.mx/3.jpg' }], redes: {}, direccion: {} };
const pub = (x = {}) => ({ n: 1, dia: 1, estado: 'pendiente', intentos: 0, formato: 'cine', angulo: 'producto', tema: 'la doble', fuente: { cita: 'doble con queso' }, texto: 'La doble no se comparte.',
  escenas: [{ foto: '1', pantalla: 'La *doble* no se comparte', voz: 'Hay cosas que no se comparten.' }, { foto: '2', pantalla: 'Ni las papas', voz: 'Tampoco las papas.' }, { foto: '3', pantalla: 'Bueno, una', voz: 'Bueno, una sí.' }], cta: { titulo: 'Pide la tuya', accion: 'Escríbenos', voz: 'Escríbenos y pide la tuya.' }, ...x });
/** Contesta criterio por criterio; `mal`: { criterio: falla }. Guarda lo que se le preguntó. */
const deVoz = (o) => o.schema.properties.revision.items.properties.criterio?.enum?.includes('voz_sola');
const vozBien = { data: { revision: [{ criterio: 'voz_sola', cumple: true }] } };
/** A la voz se le pregunta aparte (oyó); las demás preguntas van en vio. */
const juez = (mal = {}, { cierta = true, lee = 'x' } = {}) => { const vio = [], oyo = []; return Object.assign(async (o) => { if (deVoz(o)) { oyo.push(o); if (!mal.voz_sola) return vozBien; } else vio.push(o); const claves = o.schema.properties.revision.items.properties.criterio?.enum;
  return { data: { revision: claves ? claves.map((k) => (mal[k] ? { criterio: k, cumple: false, cita: 'La doble', falla: mal[k] } : { criterio: k, cumple: true })) : Object.keys(mal).map((_, i) => ({ numero: i + 1, lee, cierta })) } }; }, { vio, oyo }); };

test('cada publicación tiene su objetivo escrito, según de qué es', () => {
  assert.match(V.objetivoDe(pub()), /se le antoje[\s\S]*Tema: la doble/);
  assert.match(V.objetivoDe(pub({ angulo: 'resena' })), /confíe/); assert.match(V.objetivoDe(pub({ angulo: 'horario' })), /duda/); assert.match(V.objetivoDe(pub({ angulo: 'fecha_local' })), /esa fecha/); assert.match(V.objetivoDe(pub({ angulo: 'comparacion' })), /escoja/);
  assert.match(V.objetivoDe(pub(), { belleza: true }), /hacerse algo así/);
});
test('el guion: se le pregunta contra su objetivo y por cada criterio; pasa solo si cumple todos', async () => {
  const si = juez(); assert.deepEqual(await V.revisarGuion(pub(), m, { pedir: si }), { aprobada: true, fallas: [], motivos: [] });
  assert.equal(si.vio.length, 1, 'si todo está bien no hay segunda lectura'); assert.equal(si.vio[0].chat, undefined, 'no es el modelo que escribe');
  assert.match(si.vio[0].contenido, /OBJETIVO DE ESTA PUBLICACIÓN: .*la doble/); assert.match(si.vio[0].contenido, /hamburguesa doble/); assert.match(si.vio[0].system, /Tú no las escribiste/);
  for (const k of Object.keys(V.CRITERIOS_GUION)) assert.ok(si.vio[0].system.includes(`- ${k}: `));
  const r = await V.revisarGuion(pub(), m, { pedir: juez({ gancho: 'serviría para cualquier negocio' }) });
  assert.equal(r.aprobada, false); assert.deepEqual(r.motivos, ['gancho: serviría para cualquier negocio ("La doble")']);
  assert.equal((await V.revisarGuion(pub(), m, { pedir: juez({ gancho: 'no me gusta' }, { cierta: false }) })).aprobada, true, 'lo que no se confirma no rechaza');
  assert.match((await (async () => { const j = juez(); await V.revisarGuion(pub({ fijo: true }), m, { pedir: j }); return j.vio[0].contenido; })()), /no lo juzgues/);
});
test('la voz se revisa a ciegas: sin la pantalla ni el texto, y lo que falla lo confirma otro modelo también a ciegas', async () => {
  const j = juez({ voz_sola: 'no se sabe quién es ella' }), p = pub({ escenas: [{ foto: '1', pantalla: 'Tania volvió', voz: 'Ella llevaba siete años sin venir.' }, { foto: '2', pantalla: 'Y pidió papas', voz: 'Pidió unas papas y se quedó.' }] }), r = await V.revisarGuion(p, m, { pedir: j });
  assert.equal(r.aprobada, false); assert.match(r.motivos[0], /voz_sola: no se sabe quién es ella/);
  assert.match(j.oyo[0].contenido, /1\. Ella llevaba siete años/); assert.doesNotMatch(j.oyo[0].contenido, /Tania|hamburguesa doble|no se comparte/); assert.match(j.oyo[0].system, /no ve la pantalla/);
  const otra = j.vio.find((o) => o.chat); assert.doesNotMatch(otra.contenido, /Tania/); assert.match(otra.system, /no ve la pantalla[\s\S]*voz_sola/);
  assert.equal((await V.revisarGuion(p, m, { pedir: juez({ voz_sola: 'x' }, { cierta: false }) })).aprobada, true);
});
test('se compara con las otras del mes: si dice lo mismo con otras palabras no pasa; sin otras no se pregunta', async () => {
  const j = juez({ distinta: 'es la misma que la del domingo' }), r = await V.revisarGuion(pub(), m, { pedir: j, otras: [pub({ n: 2, tema: 'domingo', escenas: [{ foto: '1', pantalla: 'x', voz: 'El domingo la doble tampoco se comparte.' }] })] });
  assert.deepEqual(r.motivos, ['distinta: es la misma que la del domingo ("La doble")']); assert.match(j.vio[0].contenido, /OTRAS PUBLICACIONES DEL MES[\s\S]*- domingo: El domingo la doble/);
  const sola = juez(); await V.revisarGuion(pub(), m, { pedir: sola }); assert.ok(!sola.vio[0].schema.properties.revision.items.properties.criterio.enum.includes('distinta'));
});
test('un letrero sobre una cara se arregla con otro estilo de video, no con otro guion', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'rev-')), c = path.join(dir, 'a.jpg'); await fs.writeFile(c, 'x');
  try { const r = await V.revisarPieza(pub(), [c], m, { pedir: juez({ cara: 'el título le tapa los ojos', gancho: 'no se entiende' }) }); assert.equal(r.aprobada, false); assert.match(r.motivos.join(), /tapa los ojos/); assert.equal(r.guion, false); } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
test('la segunda lectura del guion la hace el modelo que razona más; si no está, el de siempre', async () => {
  const j = juez({ gancho: 'x' }); await V.revisarGuion(pub(), m, { pedir: j }); assert.deepEqual(j.vio.map((o) => o.chat), [undefined, 'qwen4-max']); assert.match(j.vio[1].system, /una sola idea/);
  const k = juez({ gancho: 'x' }, { cierta: false }), pide = async (o) => { if (o.chat) throw new Error('no está'); return k(o); }; assert.equal((await V.revisarGuion(pub(), m, { pedir: pide })).aprobada, true);
});
test('si se oye casi todo el guion, un número escrito de otra forma no rechaza la voz', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'rev-')), c = path.join(dir, 'a.jpg'); await fs.writeFile(c, 'x'); const mal = { pedir: juez({ voz: 'dice 10 y no diez' }) };
  try {
    assert.equal((await V.revisarPieza(pub(), [c], m, { ...mal, oido: 'Hay cosas que no se comparten. Tampoco las papas. Bueno, una sí. Escríbenos y pide la tuya.' })).aprobada, true);
    assert.equal((await V.revisarPieza(pub(), [c], m, { ...mal, oido: 'Hay cosas. Escríbenos.' })).aprobada, false);
    const otro = await V.revisarPieza(pub(), [c], m, { pedir: juez(), oido: 'Esa donde se habla de trabajo y de paso se arregla todo.' }); assert.equal(otro.aprobada, false, 'aunque la IA lo dé por bueno'); assert.match(otro.motivos[0], /se oye otra cosa/);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
test('sin respuesta, o con una a medias, no hay veredicto; si calla la segunda lectura, la falla se queda', async () => {
  let n = 0;
  assert.equal(await V.revisarGuion(pub(), m, { pedir: async () => { n++; throw new Error('429'); } }), null); assert.equal(n, 6, 'pregunta tres veces cada cosa');
  const partes = [['objetivo', 'gancho', 'una_idea', 'se_entiende'], Object.keys(V.CRITERIOS_GUION)]; let v = 0;
  assert.equal((await V.revisarGuion(pub(), m, { pedir: async (o) => (deVoz(o) ? vozBien : { data: { revision: partes[v++].map((criterio) => ({ criterio, cumple: true })) } }) })).aprobada, true, 'lo que faltó se pide otra vez');
  assert.equal(await V.revisarGuion(pub(), m, { pedir: async () => ({ data: { revision: [{ criterio: 'gancho', cumple: true }] } }) }), null, 'faltaron criterios');
  assert.equal(await V.revisarGuion(pub(), m, { pedir: async () => ({ data: {} }) }), null);
  // A un solo criterio a veces contesta el renglón suelto o solo la clave: también es una respuesta.
  for (const data of [{ criterio: 'voz_sola', cumple: true }, { revision: { criterio: 'voz_sola', cumple: true } }, { cumple: 'true' }, { voz_sola: true }, { voz_sola: { cumple: true } }, { revision: [{ criterio: 'Se entiende sola', cumple: true }] }, [{ criterio: 'voz_sola', cumple: true }]]) {
    let veces = 0; const si = juez(); assert.equal((await V.revisarGuion(pub(), m, { pedir: async (o) => (deVoz(o) ? (veces++, { data }) : si(o)) }))?.aprobada, true, JSON.stringify(data)); assert.equal(veces, 1);
  }
  const mala = V.renglones({ criterio: 'voz_sola', cumple: false, falla: 'no se entiende' }, ['voz_sola']); assert.deepEqual(mala, [{ criterio: 'voz_sola', cumple: false, falla: 'no se entiende' }]);
  // La respuesta llegó como texto roto: con comillas sin escapar dentro de la cita (2-ene-2027), cortada, o con varios criterios.
  const roto = (_texto) => ({ _texto });
  assert.deepEqual(V.renglones(roto('{"revision": [{"criterio": "voz_sola", "cumple": false, "cita": "Ella dijo "qué rico" y volvió", "falla": "No se ha mencionado quién es "ella"."}]}'), ['voz_sola']), [{ criterio: 'voz_sola', cumple: false, cita: 'Ella dijo "qué rico" y volvió', falla: 'No se ha mencionado quién es "ella".' }]);
  assert.deepEqual(V.renglones(roto('{"revision": [{"criterio": "voz_sola", "cumple": false, "cita": "a", "falla": "No se entiende por'), ['voz_sola']), [{ criterio: 'voz_sola', cumple: false, cita: 'a', falla: 'No se entiende por' }]);
  assert.deepEqual(V.renglones(roto('{"revision": [{"criterio": "gancho", "cumple": true}, {"criterio": "cuida", "cumple": false, "cita": "un "x"", "falla": "mal", "cuadro": 2}, {"criterio": "cierre", "cum'), ['gancho', 'cuida', 'cierre']), [{ criterio: 'gancho', cumple: true, cita: '', falla: '' }, { criterio: 'cuida', cumple: false, cita: 'un "x"', falla: 'mal', cuadro: 2 }]);
  assert.deepEqual(V.renglones(roto('{"revision":[{"criterio":"voz_sola","cumple":true}]}'), ['voz_sola']), [{ criterio: 'voz_sola', cumple: true }]); for (const t of ['', 'no sé', '{"revision": [{"criterio": "voz_sola"', '"cumple": true', '{"_texto":"x"}', 'null']) assert.deepEqual(V.renglones(roto(t), ['voz_sola']), [], t);
  // Nunca se adivina una aprobación: el valor antes que la clave, varias frases en vez del criterio, un valor dentro de la cita, dos respuestas o un valor que no es.
  for (const t of ['[{"cumple": false, "criterio": "voz_sola", "cita": "un "x""}, {"cumple": true, "criterio": "gancho"}]', '[{"criterio":"frase 1","cumple":true},{"criterio":"frase 2","cumple":fal', '[{"criterio": "voz_sola", "cita": "dice "cumple": true", "cumple": false}]',
    '[{"criterio":"voz_sola","cumple":"true o false"}, "x" y]', 'Ejemplo: {"criterio":"voz_sola","cumple":true}. Respuesta: {"criterio":"voz_sola","cumple":false}', '[{"criterio":"voz_sola","cumple":true,"cita":"","cumple":false} "', '[{"criterio":"gancho","cumple":true},{"criterio":"gancho","cumple":false', '[{"criterio":"gancho","cumple":true},{"criterio":"gancho","cita":"a "b"","cumple":false}]']) assert.deepEqual(V.renglones(roto(t), ['voz_sola', 'gancho']), [], t);
  { const t0 = Date.now(); V.renglones(roto(`{"criterio":"voz_sola","cumple":false,"cita":"${' '.repeat(60000)}`), ['voz_sola']); assert.ok(Date.now() - t0 < 1500); }
  for (const data of [{}, null, 'x', { revision: [] }, { cita: 'a' }]) assert.deepEqual(V.renglones(data, ['voz_sola']), [], JSON.stringify(data)); assert.ok(!V.renglones([{ criterio: 'frase 1', cumple: true }, { criterio: 'frase 2', cumple: 'no' }], ['voz_sola']).some((x) => x.criterio === 'voz_sola'), 'contestó por frases: no se sabe'); assert.deepEqual(V.renglones({ cumple: true }, ['a', 'b']), [{ cumple: true }], 'sin decir cuál, no cuenta para ninguno');
  const j = juez({ cuida: 'se burla' }); assert.equal((await V.revisarGuion(pub(), m, { pedir: async (o) => { if (/Otro revisor/.test(o.system)) throw new Error('x'); return j(o); } })).aprobada, false);
});
test('la pieza: ve los cuadros, lo que se oye y lo que notaron las otras revisiones; dice si se arregla con otro guion o con otro video', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'rev-')), c = path.join(dir, 'a.jpg'); await fs.writeFile(c, 'x');
  try {
    const j = juez(); assert.equal((await V.revisarPieza(pub(), [c, c], m, { pedir: j, oido: 'hay cosas que no se comparten, tampoco las papas', vistas: ['fíjate: dice papas'] })).aprobada, true);
    const [a, b, t] = j.vio[0].contenido; assert.equal(a.type, 'image'); assert.equal(b.type, 'image'); assert.match(t.text, /LO QUE SE OYE: hay cosas que/); assert.match(t.text, /fíjate: dice papas/); assert.match(t.text, /OBJETIVO/);
    const sin = juez(); await V.revisarPieza(pub(), [c], m, { pedir: sin }); assert.ok(!sin.vio[0].schema.properties.revision.items.properties.criterio.enum.includes('voz'), 'sin oírla no se le pregunta por la voz');
    assert.deepEqual([(await V.revisarPieza(pub(), [c], m, { pedir: juez({ foto: 'dice hamburguesa y se ve una pizza' }) })).guion, (await V.revisarPieza(pub(), [c], m, { pedir: juez({ imagen: 'rota' }) })).guion, (await V.revisarPieza(pub(), [c], m, { pedir: juez({ imagen: 'tapada', foto: 'no se ve' }) })).guion], [true, false, false]);
    assert.equal((await V.revisarPieza(pub(), [c], m, { pedir: juez({ legible: 'cortada' }, { lee: 'La doble no se comparte' }) })).aprobada, true, 'si al leerla está entera, no estaba cortada');
    assert.equal((await V.revisarPieza(pub(), [c], m, { pedir: juez({ legible: 'cortada' }, { lee: 'a doble no se compar' }) })).aprobada, false);
    assert.equal((await V.revisarPieza(pub(), [c], m, { pedir: juez({ legible: 'letras blancas sobre fondo blanco' }, { lee: 'La doble no se comparte' }) })).aprobada, false, 'que se puedan descifrar no quita que se pierdan con el fondo');
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
test('rechazar: se corrige la misma con el motivo y lo que pidió el equipo, el texto fijo se queda, y hay un límite', () => {
  const p = pub({ nota: 'que salga la terraza', objetivo: 'X', fijo: true });
  assert.equal(V.rechazar(p, ['gancho: genérico'], 'guion'), true);
  assert.equal(p.estado, 'reescribir'); assert.match(p.nota, /que salga la terraza[\s\S]*gancho: genérico/); assert.equal(p.queda, p.texto);
  V.rechazar(p, ['cierre: pide dos cosas'], 'guion'); assert.match(p.nota, /terraza/); assert.doesNotMatch(p.nota, /genérico/); assert.equal(p.nota.match(/El revisor/g).length, 1);
  assert.equal(V.rechazar(p, ['otra vez'], 'guion'), false); assert.equal(p.revisor.agotada, true); assert.equal(p.revisor.motivos.length, 3);
});
test('la pieza que el revisor no aprueba nunca queda lista: otro video, otro guion, el de antes o ninguna; sin respuesta espera sin perder el formato', async () => {
  const pedidos = [], base = { ...APRUEBA, pieza: async (n, ref) => { pedidos.push(ref); return { url: 'u' }; }, bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/x'], duracion: 12 }), oir: async () => null, guardarImagen: async () => 'i', mirar: async () => ({ ok: true, motivos: [] }) };
  const hacer = (p, q, o = {}) => hacerUna({ id: 1, folio: 'aaaa11', nombre: 'A' }, '2027-01', p, m, { deps: { ...base, revisarPieza: async () => q }, ...o });
  // Hasta el 31-dic-2026 decidía q.guion: otro video u otra publicación. Ahora decide la parte que falló, y la idea se queda.
  const no = (guion) => ({ aprobada: false, motivos: [guion ? 'foto: es otra cosa' : 'imagen: se ve cortada'], guion });
  const a = await hacer(pub(), no(false)); assert.equal(a.estado, 'pendiente'); assert.notEqual(a.formato, 'cine'); assert.equal(a.video, undefined); assert.deepEqual([a.tema, a.escenas, a.texto], [pub().tema, pub().escenas, pub().texto]);
  const b = await hacer(pub(), no(true)); assert.equal(b.estado, 'reescribir'); assert.match(b.nota, /es otra cosa/); assert.match(b.nota, /es la misma idea/); assert.equal(b.corrige.causa, 'foto'); assert.equal(b.video, undefined);
  assert.equal((await hacer(pub(), no(true), { aMano: true })).estado, 'pendiente', 'uno escrito a mano no se escribe otra vez');
  let c = pub(); for (let i = 0; i < 3; i++) c = await hacer(c, no(false)); assert.deepEqual([c.estado, c.apartada.causa], ['apartada', 'letras']); assert.equal(c.video, undefined);
  const d = await hacer(pub({ revisor: { guion_no: 0, pieza_no: 2, motivos: [] }, texto: 'nuevo', anterior: { texto: 'el de antes', video: 'viejo' } }), no(true)); assert.deepEqual([d.estado, d.texto, d.video], ['lista', 'el de antes', 'viejo']);
  pedidos.length = 0; const e = await hacer(pub(), null); assert.deepEqual([e.estado, e.formato, e.motivo], ['pendiente', 'cine', V.SIN_REVISOR]); e.intentos = 0; await hacer(e, null); assert.equal(new Set(pedidos).size, 1, 'pide el mismo video, que ya está hecho');
  const f = await hacer(pub(), { aprobada: true, motivos: [] }); assert.deepEqual([f.estado, f.video, f.revisor.pieza], ['lista', 'u', true]);
});
test('el ensayo solo escribe en el registro, una vez, y prueba con guiones dañados a propósito', async () => {
  const { ensayar, danados } = await import('../src/mes/ensayo_revisor.js'), hecho = [], dicho = []; let ya = false;
  const q = async (sql) => { hecho.push(sql); if (/INSERT INTO prospeccion.config/.test(sql)) { const r = ya ? [] : [{}]; ya = true; return { rows: r }; } return { rows: [{ fotos: m.fotos, publicaciones: [pub({ estado: 'lista', video: 'a' }), pub({ n: 2, estado: 'lista', video: 'b' })] }] }; };
  const mala = (p) => /Bienvenidos|trabajo|no sabes comer|Porque cuando la/.test(JSON.stringify(p.escenas)) || /estacionamiento/.test(p.objetivo);
  const o = { ensayo: { clave: 'c', tope: 1, negocios: [{ folio: 'aaa', guiones: 2, piezas: 2 }] }, log: (t) => dicho.push(t), deps: { q, porFolio: async () => ({ id: 1 }), materialDe: async () => ({ ...m }), medir: () => async () => ({}), bajar: async () => {}, revisarVideo: async () => ({ cuadros: ['x'] }), guion: async (p) => ({ aprobada: !mala(p), motivos: ['x'] }), pieza: async () => ({ aprobada: true, motivos: [] }) } };
  assert.deepEqual(await ensayar(o), { guiones: [2, 0, 0], piezas: [2, 0, 0], danados: [1, 5, 0] }); assert.equal(await ensayar(o), null);
  assert.equal(danados(pub(), m).length, 5); assert.ok(hecho.every((s) => !/UPDATE|DELETE/.test(s) && (!/INSERT/.test(s) || /config/.test(s))));
});
