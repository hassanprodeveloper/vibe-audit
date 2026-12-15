# 01 Tracer: scan a repo and flag one exposed credit RPC (SUPA-008)

**Demo:** `vibe-sentinel scan ./fixtures/supa-008/vulnerable` prints one Critical finding naming the function, file and line, with a `REVOKE` fix, and exits 1. On `.../safe` it prints "no findings" and exits 0.

**Scope (thinnest path through every layer):** CLI `scan` command, project discovery of `supabase/migrations/*.sql`, parse with libpg-query for `CREATE FUNCTION ... SECURITY DEFINER`, a Schema model holding functions, the SUPA-008 rule, pretty output, exit code.

**Blocked by:** none
**Seams:** CLI (`scan` as a subprocess against fixture directories), core `scan(path)` returning findings.
