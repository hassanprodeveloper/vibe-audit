# Vendored: supabase/splinter lints

Source: https://github.com/supabase/splinter (commit cc529aa9d3eeffd2e64576c7591e60b22abd205c, `lints/`).
License: The PostgreSQL License, Copyright (c) 2024, Supabase. The license text is in `LICENSE` in this directory
and must stay with any copy of these files.

Files are unmodified. At run time `src/splinter.ts` drops the leading `create view lint."..." as` so each lint runs as a
plain read-only SELECT. Vendored: 0010, 0011, 0013, 0024, 0028, 0029.
