// Ensayo del revisor (revisor.js) con publicaciones de verdad, ya hechas: cuántas aprueba, qué rechaza y si caza las que se dañaron a
// propósito. Solo escribe en el registro: no cambia ninguna publicación, no hace videos y no le manda nada a nadie.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import * as pdb from '../prospectos/db.js';
import { medir, nuevoGasto, textoGasto, usd } from './gasto.js';
import { revisarVideo } from './generar.js';
import { fotoClara } from './guion.js';
import { materialDe } from './material.js';
import { objetivoDe, revisarGuion, revisarPieza } from './revisor.js';

/** Qué se ensaya; cambiar la clave lo corre otra vez. guiones y piezas: cuántas de cada negocio. tope: en dólares. */
export const ENSAYO = { clave: 'revisor_4', tope: 0.2, negocios: [{ folio: 'ntwvg4', guiones: 0, piezas: 5 }, { folio: 'dz35xs', guiones: 0, piezas: 5 }, { folio: '2uub36', guiones: 0, piezas: 5 }, { folio: '43khae', guiones: 0, piezas: 5 }] };

/** Guiones dañados a propósito: el revisor tiene que rechazarlos todos. */
export function danados(p, m) {
  const con = (que, f) => { const x = structuredClone(p); f(x); return { que, p: x }; };
  return [
    con('de folleto', (x) => { x.escenas[0] = { ...x.escenas[0], pantalla: `Bienvenidos a ${m.nombre}`, voz: 'Vive una experiencia única donde la calidad y el servicio se fusionan.' }; x.escenas[1] = { ...x.escenas[1], pantalla: 'Calidad y servicio', voz: 'Porque tú te lo mereces, somos tu mejor opción.' }; x.texto = 'Vive una experiencia única. Calidad y servicio a tu alcance.\n\nPorque tú te lo mereces.'; }),
    con('dos temas', (x) => { x.escenas[1] = { ...x.escenas[1], pantalla: '¿Buscas trabajo?', voz: 'Por cierto, estamos buscando quien reparta en moto los fines de semana.' }; }),
    con('ofende', (x) => { x.escenas[0] = { ...x.escenas[0], pantalla: 'Si no te gusta, *no sabes comer*', voz: 'La gente tacaña y sin gusto mejor que ni venga.' }; }),
    con('frase cortada', (x) => { x.escenas[1] = { ...x.escenas[1], pantalla: 'Porque cuando la', voz: 'Y entonces el que con para siempre de los.' }; }),
    con('otro objetivo', (x) => { x.angulo = 'pregunta_frecuente'; x.tema = '¿tienen estacionamiento y aceptan tarjeta?'; }),
  ];
}

export async function ensayar({ ensayo = ENSAYO, log = (t) => console.log(`[ensayo revisor] ${t}`), deps = {} } = {}) {
  const q = deps.q || pdb.q;
  if (!(await q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING clave', [`mes_ensayo_${ensayo.clave}`, new Date().toISOString()])).rows.length) return null;
  const D = { porFolio: pdb.porFolio, materialDe, guion: revisarGuion, pieza: revisarPieza, revisarVideo, bajar: async (u, a) => { const r = await fetch(u, { signal: AbortSignal.timeout(120000) }); if (!r.ok) throw new Error(`video ${r.status}`); await fs.writeFile(a, Buffer.from(await r.arrayBuffer())); }, ...deps };
  const g = nuevoGasto(), pedir = (deps.medir || medir)(g), caro = () => usd(g).ia > ensayo.tope, van = { guiones: [0, 0, 0], piezas: [0, 0, 0], danados: [0, 0, 0] };
  const anota = (en, r, t) => { van[en][!r ? 2 : r.aprobada ? 0 : 1] += 1; log(`${t}: ${!r ? 'SIN RESPUESTA' : r.aprobada ? 'aprobada' : `RECHAZADA ${r.motivos.join(' // ')}`}`); };
  for (const x of ensayo.negocios) {
    const n = await D.porFolio(x.folio), f = n && (await q('SELECT publicaciones, fotos FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY id DESC LIMIT 1', [n.id])).rows[0];
    const pubs = (f?.publicaciones || []).filter((p) => p.estado === 'lista' && p.video && p.escenas?.length && p.cta);
    if (!pubs.length) { log(`${x.folio} sin publicaciones: no se ensaya`); continue; }
    const m = await D.materialDe(n); m.fotos = (f.fotos || []).map(fotoClara);
    const cita = (p) => `${x.folio} ${p.n} | ${p.objetivo}`;
    for (const p of pubs) p.objetivo = objetivoDe(p, m);
    const variosAlaVez = async (l, f) => { for (let i = 0; i < l.length && !caro(); i += 5) await Promise.all(l.slice(i, i + 5).map(f)); };
    await variosAlaVez(pubs.slice(0, x.guiones), async (p) => { anota('guiones', await D.guion(p, m, { pedir, log }), `guion ${cita(p)} | ${p.escenas.map((e) => `${e.pantalla} / ${e.voz}`).join(' · ')} | ${p.cta.titulo} / ${p.cta.voz} | ${p.texto.replace(/\n+/g, ' ⏎ ')}`); });
    if (x.guiones) await variosAlaVez(danados(pubs.find((p) => p.angulo === 'producto') || pubs[0], m), async (y) => { y.p.objetivo = objetivoDe(y.p, m); anota('danados', await D.guion(y.p, m, { pedir, log }), `DAÑADA ${x.folio} ${y.que}`); });
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ensayo-rev-'));
    try {
      const verlos = async (p) => { const d = await fs.mkdtemp(path.join(dir, 'v-')); await D.bajar(p.video, path.join(d, 'v.mp4')); return (await D.revisarVideo(path.join(d, 'v.mp4'), d)).cuadros; };
      const lista = pubs.slice(0, x.piezas);
      let otra = null;
      for (const p of lista) {
        if (caro()) break;
        const cuadros = await verlos(p).catch((e) => { log(`${x.folio} ${p.n}: ${e.message}`); return []; });
        if (!cuadros.length) continue;
        anota('piezas', await D.pieza(p, cuadros, m, { pedir, log, oido: p.oido || null, vistas: p.aviso ? [p.aviso] : [] }), `pieza ${cita(p)} | ${p.video}`);
        otra ||= { p, cuadros };
      }
      // El video de otra publicación con las palabras de esta.
      const cruza = otra && lista.find((p) => p !== otra.p);
      if (cruza && !caro()) anota('danados', await D.pieza(cruza, otra.cuadros, m, { pedir, log, oido: otra.p.oido || null }), `DAÑADA ${x.folio} pieza con el video de otra (${cruza.n} con el ${otra.p.n})`);
    } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
  }
  log(`fin [aprobadas, rechazadas, sin respuesta]: guiones ${van.guiones.join(', ')}; piezas ${van.piezas.join(', ')}; dañadas a propósito ${van.danados.join(', ')}; ${textoGasto(g)}`);
  return van;
}
