# 02 Final-state replay with GRANT/REVOKE for functions

**Demo:** A fixture that creates a credit RPC in one migration and `REVOKE ... FROM anon, authenticated` in a later one is safe. A fixture that re-creates the function (CREATE OR REPLACE) after the REVOKE is vulnerable again. A function with an in-body `auth.uid()` check is safe.

**Scope:** migration ordering by filename, CREATE OR REPLACE, DROP FUNCTION, GRANT/REVOKE EXECUTE (including `PUBLIC` default privilege), in-body auth check recognition; "credit-like" function detection (name or body touches a Privileged column).

**Blocked by:** 01
**Seams:** core `scan(path)` against fixture directories.
