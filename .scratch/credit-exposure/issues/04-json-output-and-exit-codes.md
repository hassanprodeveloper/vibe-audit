# 04 JSON output, `--fail-on`, and config

**Demo:** `scan --format json` emits the finding schema from the PRD (stable ordering); `--fail-on high` controls the exit code; exit 2 on tool error (unreadable path, SQL parse failure reported per statement).

**Blocked by:** 01
**Seams:** CLI as a subprocess.
