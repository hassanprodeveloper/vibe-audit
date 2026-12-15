# Analyze the final state of replayed migrations, not individual statements

Lovable-style repos re-emit the same policy across many migrations and later drop or replace it, so statement-level checks produce false findings. We parse migrations with libpg-query and replay them in order into one Schema model (tables, columns, RLS, policies, grants, functions), and Rules read only that final state. The same model will be fed by live introspection later, so Rules do not care where the schema came from.
