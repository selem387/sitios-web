// Base de datos propia para una prueba (PRUEBAS_PG_URL): las pruebas corren en paralelo y no deben pisarse.
import crypto from 'node:crypto';

export async function basePropia(nombre) {
  const pg = (await import('pg')).default;
  const raiz = new URL(process.env.PRUEBAS_PG_URL);
  const db = `prueba_${nombre}_${crypto.randomBytes(4).toString('hex')}`;
  const admin = new pg.Client({ connectionString: raiz.toString() });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${db}`);
  await admin.end();
  const u = new URL(raiz); u.pathname = `/${db}`;
  return {
    url: u.toString(), db,
    async borrar() {
      const a = new pg.Client({ connectionString: raiz.toString() });
      await a.connect();
      await a.query(`DROP DATABASE IF EXISTS ${db} WITH (FORCE)`).catch(() => {});
      await a.query(`DROP DATABASE IF EXISTS ${db}_entrevista WITH (FORCE)`).catch(() => {});
      await a.end();
    },
  };
}
