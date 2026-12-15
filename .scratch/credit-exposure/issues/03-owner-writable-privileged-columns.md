# 03 Flag owner-writable privileged columns (SUPA-009)

**Demo:** A table with `credits`/`plan`/`role` and an owner-scoped UPDATE policy is flagged Critical with a fix (column revoke, trigger, or pinned WITH CHECK). Four safe fixtures (trigger, pinned WITH CHECK, `USING (false)`, column-level REVOKE) produce no finding.

**Scope:** tables, columns, `CREATE POLICY` (FOR UPDATE/INSERT/ALL, USING, WITH CHECK), `auth.uid()` ownership detection, column-level grants, triggers that guard the column; final-state replay of policies (re-emitted, dropped).

**Blocked by:** 01
**Seams:** core `scan(path)` against fixture directories.
