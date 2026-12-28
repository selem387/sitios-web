// Un revisor que aprueba todo, para las pruebas que no son del revisor (las suyas: mes_revisor*.test.mjs).
const si = async () => ({ aprobada: true, fallas: [], motivos: [], guion: false });
export const APRUEBA = { revisarGuion: si, revisarPieza: si };
