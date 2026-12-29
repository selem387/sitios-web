// Publicaciones programadas de un cliente fijo (29-dic-2026). Programa y publicador falsos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pasada, redesDe, valida, olvidar, PROGRAMAS } from '../src/referidos/programa_cliente.js';

const c = PROGRAMAS[0], H = 'a'.repeat(64), hora = new Date('2027-01-05T01:01:00Z');
const pub = (o = {}) => ({ dia: 1, solicitud_id: 'x-2027-01:01', sale: '2027-01-04T19:00:00-06:00', hasta: '2027-01-05T04:00:00.000Z', redes: ['facebook', 'instagram', 'youtube'], texto: 'Hola', medio: { url: `${c.medios}${H}.mp4`, tipo: 'video' }, ...o });
const FB = { id: 'c-fb', red: 'facebook', externo_id: '111', nombre: 'Salón', estado: 'activa' }, IG = { id: 'c-ig', red: 'instagram', externo_id: '222', usuario: 'salon', estado: 'activa' }, YT = { id: 'c-yt', red: 'youtube', externo_id: 'UC3', nombre: 'Canal', estado: 'activa' };
function montar({ conexiones = [FB, IG, YT], prog = {}, publicaciones = [pub()], cae = () => false } = {}) {
  olvidar(); const e = { filas: new Map(), llamadas: [], logs: [], bd: new Map(), viejo: new Set(), conexiones };
  e.programa = { clave: 'x-2027-01', activo: true, activar: false, cuentas: { facebook: '111', instagram: '222', youtube: null }, publicaciones, no_salen: [], ...prog };
  e.deps = { ahora: hora, leer: async () => e.programa, log: (l) => e.logs.push(l),
    toma: async (k) => { const v = e.bd.get(k); if (!v || (v === 'pendiente' && e.viejo.delete(k))) { e.bd.set(k, 'pendiente'); return 'nueva'; } return v === 'pendiente' ? 'espera' : v; }, cierra: async (k, id) => { e.bd.set(k, id); },
    pedir: async (ruta, b) => { e.llamadas.push({ ruta, b }); if (ruta.endsWith('/listar')) return { conexiones: e.conexiones }; if (ruta.endsWith('/activar')) { e.conexiones = e.conexiones.map((x) => ({ ...x, estado: b.conexion_ids.includes(x.id) ? 'activa' : 'inactiva' })); return {}; }
      if (cae(b, e)) throw new Error('caído'); const k = `${b.solicitud_id}/${b.conexion_ids[0]}`; if (!e.filas.has(k)) e.filas.set(k, { estado: 'aprobada', cuerpo: b }); return { publicaciones: [e.filas.get(k)] }; } };
  e.corre = (o = {}) => pasada(c, { ...e.deps, ...o }); e.pedidas = () => e.llamadas.filter((l) => l.ruta.endsWith('/publicaciones')); return e;
}

test('sale una vez en cada cuenta del programa, con su texto y su archivo; en YouTube no, hasta saber cuál es el canal', async () => {
  const e = montar(); await e.corre(); await e.corre(); await e.corre();
  assert.deepEqual([...e.filas.keys()], ['x-2027-01:01/c-fb', 'x-2027-01:01/c-ig']);
  const b = e.pedidas()[0].b; assert.deepEqual([b.cliente_id, b.texto, b.medios, b.directa, b.guardar_medios], [c.empresa, 'Hola', [pub().medio], true, true]);
  assert.equal(e.pedidas().filter((l) => l.b.guardar_medios).length, 2);
  e.programa.cuentas.youtube = 'UC3'; await e.corre(); assert.ok(e.filas.has('x-2027-01:01/c-yt'));
});
test('deja en el registro cómo terminó cada una, una sola vez', async () => {
  const e = montar({ conexiones: [FB] }); await e.corre(); e.filas.get('x-2027-01:01/c-fb').estado = 'publicada'; e.filas.get('x-2027-01:01/c-fb').permalink = 'https://fb/1'; await e.corre(); const n = e.pedidas().length; await e.corre();
  assert.equal(e.logs.filter((l) => l.includes('día 1 facebook: publicada https://fb/1')).length, 1); assert.equal(e.pedidas().length, n);
});
test('nunca en otra cuenta, ni en una apagada', async () => {
  const e = montar({ conexiones: [{ ...FB, externo_id: '999' }, { ...IG, estado: 'inactiva' }] }); await e.corre();
  assert.equal(e.pedidas().length, 0); assert.ok(e.logs.some((l) => l.includes('por comprobar: Salón (999, activa)') && l.includes('conectada pero inactiva')));
});
test('solo enciende las cuentas del programa, y solo si el programa lo pide', async () => {
  const con = [{ ...FB, estado: 'inactiva' }, { ...IG, estado: 'inactiva' }, { ...FB, id: 'otra', externo_id: '999', estado: 'inactiva' }];
  const a = montar({ conexiones: con }); await a.corre(); assert.ok(!a.llamadas.some((l) => l.ruta.endsWith('/activar')));
  const b = montar({ conexiones: con, prog: { activar: true } }); await b.corre(); assert.deepEqual(b.llamadas.find((l) => l.ruta.endsWith('/activar')).b.conexion_ids, ['c-fb', 'c-ig']); assert.equal(b.filas.size, 2);
});
test('un interruptor que no sea verdadero de verdad no publica', async () => { const e = montar({ prog: { activo: 'false' } }); await e.corre(); assert.equal(e.pedidas().length, 0); });
test('detenido no publica; antes o después de su hora, o con datos raros, tampoco', async () => {
  const a = montar({ prog: { activo: false } }); await a.corre(); assert.equal(a.pedidas().length, 0);
  for (const o of [{ sale: '2027-01-04T19:02:00-06:00' }, { hasta: '2027-01-05T01:00:00Z' }, { hasta: '2027-02-05T01:00:00Z' }, { texto: ' ' }, { solicitud_id: 'x-2027-01:02' }, { medio: { url: `${c.medios}${H}.mp4`, tipo: 'imagen' } }, { medio: { url: `https://otro.mx/${H}.mp4`, tipo: 'video' } }, { medio: { url: `${c.medios}../x.mp4`, tipo: 'video' } }]) {
    const e = montar({ publicaciones: [pub(o)] }); await e.corre(); assert.equal(e.pedidas().length, 0, JSON.stringify(o)); assert.ok(e.logs.some((l) => l.includes('no pasó la revisión')));
  }
  assert.ok(valida(c, { clave: 'x-2027-01' }, pub(), hora));
});
test('si el publicador falla en una red, la otra sale, y se reintenta después sin repetir', async () => {
  let falla = true; const e = montar({ cae: (b) => falla && b.conexion_ids[0] === 'c-fb' }); await e.corre(); assert.deepEqual([...e.filas.keys()], ['x-2027-01:01/c-ig']);
  falla = false; await e.corre(); assert.equal(e.filas.size, 1); e.viejo.add('programa_x-2027-01:01:facebook'); await e.corre(); await e.corre(); assert.equal(e.filas.size, 2);
});
test('avisa cuando algo no sale: al llegar su hora y antes de que se pierda', async () => {
  const e = montar({ conexiones: [IG] }); await e.corre(); await e.corre(); await e.corre({ ahora: new Date('2027-01-05T03:52:00Z') }); await e.corre({ ahora: new Date('2027-01-05T03:55:00Z') });
  assert.deepEqual(e.logs.filter((l) => l.includes('ALERTA')).map((l) => l.split('] ')[1]), ['ALERTA día 1 facebook: no ha salido, sin conectar', 'ALERTA día 1 facebook: SE PIERDE, sin conectar']);
});
test('dos copias a la vez no piden la misma dos veces', async () => {
  const e = montar(); await Promise.all([e.corre(), e.corre()]); assert.equal(e.pedidas().filter((l) => l.b.guardar_medios).length, 2); assert.equal(e.pedidas().length, 2);
});
test('si la cuenta se reconecta con otro número interno, no sale otra vez', async () => {
  const e = montar({ conexiones: [FB] }); await e.corre(); e.conexiones = [{ ...FB, id: 'c-fb2' }]; await e.corre(); assert.deepEqual([...e.filas.keys()], ['x-2027-01:01/c-fb']);
});
test('sin nada que publicar consulta las cuentas cada 5 minutos y lo deja escrito al cambiar o cada hora', async () => {
  const e = montar({ conexiones: [], publicaciones: [] }), en = (min) => e.corre({ ahora: new Date(+hora + min * 60e3) }); for (const m of [0, 1, 2, 5, 10]) await en(m);
  assert.equal(e.llamadas.length, 3); assert.equal(e.logs.length, 1); assert.match(e.logs[0], /"facebook":"sin conectar","instagram":"sin conectar","youtube":"sin conectar"/);
  e.conexiones = [FB]; await en(15); assert.match(e.logs[1], /"facebook":"conectada"/); await en(71); assert.equal(e.logs.length, 3);
  assert.deepEqual(redesDe({ cuentas: { facebook: '111', youtube: null } }, [YT]).youtube, 'por comprobar: Canal (UC3, activa)');
});
