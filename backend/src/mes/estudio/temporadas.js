// De qué toca hablar ahora (27-dic-2026). En un salón la gente aparta con meses: hablar de bodas de diciembre en diciembre llega tarde.
// Cada temporada dice de dónde sale su fecha y su anticipación. Lo que no tiene fuente va marcado como criterio nuestro.
const DIA = 86400e3;
const INEGI = 'https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/emat/EMAT2025_RR.pdf', BODAS = 'https://www.bodas.com.mx/articulos/organizacion-de-una-boda-datos-y-curiosidades-en-mexico--c10606';
const SALON = 'https://www.villaconstanza.com.mx/post/cu%C3%A1nto-tiempo-antes-debes-empezar-a-planear-tu-evento-gu%C3%ADa-para-bodas-xv-a%C3%B1os-graduaciones-y-pri', LUGARES = 'https://lugaresparaeventos.mx/checklist-evento';
const SEP = 'https://www.cronista.com/mexico/actualidad-mx/lo-confirma-el-acuerdo-de-la-sep-el-ciclo-2026-2027-mantiene-185-dias-efectivos-de-lunes-a-viernes-y-concluye-el-9-de-julio-de-2027/';
// desde/hasta: día del año en que ocurre ("MM-DD"). antes: entre cuántos meses antes conviene hablar de eso [de, a].
export const TEMPORADAS = {
  eventos: [
    { que: 'Bodas de fin de año', desde: '11-01', hasta: '12-31', antes: [12, 10], por_que: 'Noviembre y diciembre juntan casi el 20% de los matrimonios del año, y la boda se organiza con unos diez meses.', fuentes: [INEGI, BODAS] },
    { que: 'Bodas de febrero', desde: '02-01', hasta: '02-28', antes: [12, 10], por_que: 'Febrero es el mes con más matrimonios (14.5%). Muchos son bodas civiles colectivas o sencillas: no todas buscan salón.', fuentes: [INEGI, BODAS], criterio: 'Que muchas sean civiles es criterio nuestro' },
    { que: 'Quienes se acaban de comprometer', desde: '01-01', hasta: '02-14', antes: [0, 0], por_que: 'Diciembre es el mes en que más parejas se comprometen (13%): en enero empiezan a buscar lugar.', fuentes: [BODAS] },
    { que: 'Graduaciones de verano', desde: '06-15', hasta: '07-15', antes: [8, 6], por_que: 'Las clases de educación básica terminan el 9 de julio de 2027.', fuentes: [SEP, SALON] },
    { que: 'Primeras comuniones y bautizos de primavera', desde: '04-15', hasta: '06-15', antes: [5, 3], por_que: 'Las comuniones se apartan con tres a cinco meses.', fuentes: [SALON], criterio: 'Que se junten en primavera es criterio nuestro' },
    { que: 'Posadas y fiestas de empresa', desde: '12-01', hasta: '12-23', antes: [4, 2], por_que: 'Los eventos de empresa se apartan con unos tres meses.', fuentes: [LUGARES] },
    { que: 'XV años', desde: '01-01', hasta: '12-31', antes: [0, 0], por_que: 'Hay todo el año y se apartan con ocho a diez meses: conviene tener siempre algo de esto.', fuentes: [SALON, LUGARES], siempre: true },
  ],
};
// Fechas de todos los giros. La anticipación (de dos a cuatro semanas) es criterio nuestro.
const FIJAS = [['Día de Reyes', '01-06'], ['Amor y Amistad', '02-14'], ['Día del Niño', '04-30'], ['Día de las Madres', '05-10'], ['Fiestas patrias', '09-15'], ['Día de Muertos', '11-02'], ['Navidad', '12-24']];
const NO_VAN = { eventos: ['Día de Reyes'] };
const en = (mmdd, anio) => new Date(`${anio}-${mmdd}T18:00:00Z`), menos = (f, meses) => { const d = new Date(f); d.setUTCMonth(d.getUTCMonth() - meses); return d; };

/** Lo que toca publicar hoy y lo que sigue. → [{ que, ocurre, publicar_desde, publicar_hasta, ahora, por_que, fuentes, criterio }], lo de ahora primero */
export function temporadasDe(clave, { ahora = new Date(), meses = 2 } = {}) {
  const out = [], limite = new Date(+ahora + meses * 30 * DIA), pon = (x) => { if (x.publicar_hasta >= ahora && x.publicar_desde <= limite) out.push({ ...x, ahora: x.publicar_desde <= ahora }); };
  for (const anio of [ahora.getUTCFullYear(), ahora.getUTCFullYear() + 1, ahora.getUTCFullYear() + 2]) {
    for (const t of TEMPORADAS[clave] || []) {
      if (t.siempre) continue;
      const ini = en(t.desde, anio), fin = en(t.hasta, anio), seguido = !t.antes[0] && !t.antes[1];
      pon({ que: t.que, ocurre: ini, publicar_desde: seguido ? ini : menos(ini, t.antes[0]), publicar_hasta: seguido ? fin : menos(fin, t.antes[1]), por_que: t.por_que, fuentes: t.fuentes, criterio: t.criterio || null });
    }
    for (const [que, dia] of FIJAS) if (!(NO_VAN[clave] || []).includes(que)) { const f = en(dia, anio); pon({ que, ocurre: f, publicar_desde: new Date(+f - 28 * DIA), publicar_hasta: new Date(+f - 3 * DIA), por_que: '', fuentes: [], criterio: 'Empezar cuatro semanas antes es criterio nuestro' }); }
  }
  out.sort((a, b) => b.ahora - a.ahora || a.publicar_desde - b.publicar_desde);
  for (const t of (TEMPORADAS[clave] || []).filter((x) => x.siempre)) out.push({ que: t.que, siempre: true, ahora: true, por_que: t.por_que, fuentes: t.fuentes, criterio: null });
  return out.slice(0, 8);
}
