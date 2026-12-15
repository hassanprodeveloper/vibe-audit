# Live mode (`scan --db-url`)

Live mode reads the deployed Postgres schema, runs the same schema rules on it (findings carry `source: "live"`), and
reports drift between your migrations and the database (DRIFT-001 to DRIFT-004).

```
vibe-sentinel scan . --db-url "$VIBE_SENTINEL_DB_URL"
```

## Safety

- Only fixed catalog queries run, inside `BEGIN READ ONLY` with `SET LOCAL statement_timeout`. Read-only mode is a
  backstop, not the main control: the tool never runs user-provided SQL.
- The tool refuses to run as a superuser, a BYPASSRLS or CREATEROLE role, a member of `service_role`/`postgres`-like
  roles, or a role with INSERT/UPDATE/DELETE on any table. `--allow-privileged-role` overrides this.
- The connection string is never printed. Credentials are redacted from every error message.
- Nothing is uploaded. Point it at a local or staging database when you can.

## Create a read-only role

```sql
create role vibe_sentinel_ro login password '<generate one>';
grant usage on schema public to vibe_sentinel_ro;
-- No table privileges needed: the catalog queries only read pg_catalog.
```

Use that role's connection string (the pooler or direct host both work; prefer a direct or session connection).

## Vendored splinter lints

`packages/live/vendor/splinter/` holds lints from [supabase/splinter](https://github.com/supabase/splinter), used under the
PostgreSQL License (copyright Supabase; license text next to the files). They run read-only and surface as warnings
named `SPLINTER-<lint>`. The scan rules themselves are our own queries.
