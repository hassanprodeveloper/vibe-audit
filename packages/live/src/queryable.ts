/** The only thing live mode needs from a database driver. Implemented by `pg` for real URLs and by PGlite in tests. */
export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}
