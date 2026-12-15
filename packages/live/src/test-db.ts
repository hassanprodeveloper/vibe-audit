import { PGlite } from "@electric-sql/pglite";

/** In-process Postgres for tests, with the Supabase roles the rules know about. Runs as a superuser, like PGlite always does. */
export async function testDb(setup = ""): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  `);
  if (setup) await db.exec(setup);
  return db;
}
